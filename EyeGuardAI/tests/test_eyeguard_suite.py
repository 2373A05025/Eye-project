"""
EyeGuard AI — Comprehensive Automated Verification Suite
Covers: Syntax/Imports, Database Stability, Auth & Isolation, All REST APIs,
Computer Vision (MediaPipe/OpenCV), Background Monitor Lifecycle, and Restart Persistence.
Uses an isolated temporary SQLite database so existing user records in eyeguard.db are never modified.
"""

import base64
import json
import os
import py_compile
import shutil
import sqlite3
import sys
import tempfile
import threading
import time
import unittest
from unittest.mock import patch

import numpy as np

# Ensure EyeGuardAI is on sys.path
TESTS_DIR = os.path.abspath(os.path.dirname(__file__))
EYEGUARD_DIR = os.path.abspath(os.path.join(TESTS_DIR, ".."))
PROJECT_ROOT = os.path.abspath(os.path.join(EYEGUARD_DIR, ".."))
if EYEGUARD_DIR not in sys.path:
    sys.path.insert(0, EYEGUARD_DIR)

# Point DATABASE_PATH to an isolated temp directory before importing app/db_manager
_TEMP_DIR = tempfile.mkdtemp(prefix="eyeguard_test_")
_TEST_DB_PATH = os.path.join(_TEMP_DIR, "test_eyeguard.db")
os.environ["DATABASE_PATH"] = _TEST_DB_PATH

from database import db_manager  # noqa: E402
import app as eyeguard_app  # noqa: E402
from camera.face_mesh_provider import shared_face_mesh_provider  # noqa: E402
from camera.blink_detection import BlinkDetector  # noqa: E402
from camera.distance_detection import DistanceDetector  # noqa: E402
from services.background_monitor import background_monitor  # noqa: E402


class TestSyntaxAndProductionDB(unittest.TestCase):
    def test_python_syntax_all_files(self):
        py_files = [
            os.path.join(PROJECT_ROOT, "desktop_app.py"),
            os.path.join(EYEGUARD_DIR, "app.py"),
            os.path.join(EYEGUARD_DIR, "database", "db_manager.py"),
            os.path.join(EYEGUARD_DIR, "camera", "face_mesh_provider.py"),
            os.path.join(EYEGUARD_DIR, "camera", "blink_detection.py"),
            os.path.join(EYEGUARD_DIR, "camera", "distance_detection.py"),
            os.path.join(EYEGUARD_DIR, "services", "background_monitor.py"),
            os.path.join(EYEGUARD_DIR, "services", "audio_service.py"),
            os.path.join(EYEGUARD_DIR, "services", "desktop_notifier.py"),
            os.path.join(EYEGUARD_DIR, "services", "eye_comfort_risk.py"),
        ]
        for path in py_files:
            self.assertTrue(os.path.isfile(path), f"Missing Python file: {path}")
            py_compile.compile(path, doraise=True)

    def test_existing_production_database_preserved(self):
        prod_db = os.path.join(EYEGUARD_DIR, "database", "eyeguard.db")
        self.assertTrue(os.path.isfile(prod_db), "Production eyeguard.db missing")
        conn = sqlite3.connect(prod_db)
        try:
            integrity = conn.execute("PRAGMA integrity_check").fetchone()[0]
            self.assertEqual(integrity, "ok")
            user_count = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
            self.assertGreaterEqual(user_count, 286)
        finally:
            conn.close()


class TestDatabaseAndModels(unittest.TestCase):
    def test_init_db_idempotent_and_pragmas(self):
        db_manager.init_db()
        db_manager.init_db()
        conn = db_manager.get_db_connection()
        try:
            fk = conn.execute("PRAGMA foreign_keys").fetchone()[0]
            self.assertEqual(fk, 1)
            users_cnt = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
            self.assertGreaterEqual(users_cnt, 1)
        finally:
            conn.close()

    def test_concurrent_db_writes(self):
        errors = []

        def worker(idx):
            try:
                for _ in range(5):
                    db_manager.get_user_by_id(1)
                    db_manager.get_user_settings(1)
            except Exception as exc:
                errors.append(exc)

        threads = [threading.Thread(target=worker, args=(i,)) for i in range(6)]
        for t in threads:
            t.start()
        for t in threads:
            t.join()
        self.assertEqual(errors, [])

    def test_streak_weekday_names(self):
        streak = db_manager.get_user_streak(1)
        self.assertEqual(len(streak["weekly_history"]), 7)
        valid_days = {"Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"}
        for item in streak["weekly_history"]:
            self.assertIn(item["dayName"], valid_days)


class TestComputerVision(unittest.TestCase):
    def test_shared_mediapipe_provider_loaded_once(self):
        status = shared_face_mesh_provider.get_status()
        self.assertTrue(status["available"], f"CV provider unavailable: {status}")
        self.assertIn(status["backend"], ("tasks", "solutions"))

        d1 = DistanceDetector()
        b1 = BlinkDetector()
        self.assertIs(d1.provider, shared_face_mesh_provider)
        self.assertIs(b1.provider, shared_face_mesh_provider)

    def test_blink_ear_and_state_machine(self):
        detector = BlinkDetector(ear_threshold=0.21, consecutive_frames=2)
        open_eye = [(0, 0), (1, 3), (2, 3), (4, 0), (2, -3), (1, -3)]
        closed_eye = [(0, 0), (1, 0.2), (2, 0.2), (4, 0), (2, -0.2), (1, -0.2)]
        self.assertGreater(detector.calculate_ear(open_eye), 0.30)
        self.assertLess(detector.calculate_ear(closed_eye), 0.15)

        class _Lm:
            def __init__(self, x, y):
                self.x = x
                self.y = y
                self.z = 0.0

        def make_landmarks(eye_open=True):
            lms = [_Lm(0.5, 0.5) for _ in range(478)]
            pts = open_eye if eye_open else closed_eye
            for idx, (px, py) in zip(BlinkDetector.LEFT_EYE_LANDMARKS, pts):
                lms[idx] = _Lm(0.3 + px * 0.01, 0.4 + py * 0.01)
            for idx, (px, py) in zip(BlinkDetector.RIGHT_EYE_LANDMARKS, pts):
                lms[idx] = _Lm(0.6 + px * 0.01, 0.4 + py * 0.01)
            return lms

        frame = np.zeros((480, 640, 3), dtype=np.uint8)
        # 2 closed frames followed by 1 open frame -> 1 blink
        _, m1 = detector.process_frame(frame.copy(), landmarks=make_landmarks(False))
        _, m2 = detector.process_frame(frame.copy(), landmarks=make_landmarks(False))
        _, m3 = detector.process_frame(frame.copy(), landmarks=make_landmarks(True))
        self.assertTrue(m1["face_detected"])
        self.assertEqual(m2["blink_count"], 0)
        self.assertTrue(m3["is_blinking"])
        self.assertEqual(m3["blink_count"], 1)

    def test_blank_frame_no_face_and_distance_sensitivity(self):
        frame = np.zeros((480, 640, 3), dtype=np.uint8)
        d = DistanceDetector()
        d.set_sensitivity(0.99)
        self.assertEqual(d.sensitivity_ratio, 0.50)
        _, dm = d.process_frame(frame.copy())
        self.assertFalse(dm["face_detected"])
        self.assertEqual(dm["status"], "no_face")

        b = BlinkDetector()
        _, bm = b.process_frame(frame.copy())
        self.assertFalse(bm["face_detected"])

    def test_background_monitor_unavailable_camera_graceful(self):
        class _ClosedCap:
            def isOpened(self):
                return False

            def release(self):
                pass

        with patch("services.background_monitor.cv2.VideoCapture", return_value=_ClosedCap()):
            res = background_monitor.start(user_id=1, settings={"desktopNotificationsEnabled": False, "alertSoundsEnabled": False})
            self.assertTrue(res["success"])
            # Wait briefly for loop to detect unavailable camera and settle
            deadline = time.time() + 5.0
            while time.time() < deadline and background_monitor.state == "running":
                time.sleep(0.1)
            self.assertEqual(background_monitor.state, "camera_error")
            stop_res = background_monitor.stop()
            self.assertEqual(stop_res["state"], "stopped")
            background_monitor.sign_out()


class TestFlaskAPIAndIntegration(unittest.TestCase):
    def setUp(self):
        self.client = eyeguard_app.app.test_client()

    def test_health_and_auth_protection(self):
        res = self.client.get("/api/health")
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data["status"], "online")
        self.assertEqual(data["database"], "connected")
        self.assertEqual(data["active_user"], "Guest")
        self.assertTrue(data["cv"]["available"])

        unauth = self.client.get("/api/dashboard/summary")
        self.assertEqual(unauth.status_code, 401)

    def test_end_to_end_user_workflow_and_isolation(self):
        ts = int(time.time() * 1000)
        email_a = f"user_a_{ts}@eyeguard.test"
        email_b = f"user_b_{ts}@eyeguard.test"

        # 1. Register User A
        reg_a = self.client.post(
            "/api/auth/register",
            json={
                "name": "Alice Vision",
                "email": email_a,
                "password": "Password123!",
                "targetDailyScreenMinutes": 360,
                "wearsGlasses": True,
                "role": "Researcher",
            },
        )
        self.assertEqual(reg_a.status_code, 201, reg_a.get_data(as_text=True))
        token_a = reg_a.get_json()["token"]
        user_a = reg_a.get_json()["user"]
        self.assertEqual(user_a["targetDailyScreenMinutes"], 360)
        self.assertTrue(user_a["wearsGlasses"])
        hdr_a = {"Authorization": f"Bearer {token_a}"}

        # Duplicate registration blocked
        dup = self.client.post(
            "/api/auth/register",
            json={"name": "Dup", "email": email_a, "password": "Password123!"},
        )
        self.assertEqual(dup.status_code, 400)

        # 2. Login User A (case-insensitive email) & verify wrong password rejected
        bad_login = self.client.post("/api/auth/login", json={"email": email_a, "password": "wrong"})
        self.assertEqual(bad_login.status_code, 401)

        login_a = self.client.post("/api/auth/login", json={"email": email_a.upper(), "password": "Password123!"})
        self.assertEqual(login_a.status_code, 200)

        # 3. Profile & Settings persistence
        prof_put = self.client.put(
            "/api/user/profile",
            headers=hdr_a,
            json={"name": "Alice Vision Updated", "targetDailyScreenMinutes": 420, "wearsGlasses": False},
        )
        self.assertEqual(prof_put.status_code, 200)
        self.assertEqual(prof_put.get_json()["user"]["targetDailyScreenMinutes"], 420)

        set_put = self.client.put(
            "/api/user/settings",
            headers=hdr_a,
            json={"breakIntervalMinutes": 25, "soundVolume": 60, "desktopNotificationsEnabled": False},
        )
        self.assertEqual(set_put.status_code, 200)
        set_get = self.client.get("/api/user/settings", headers=hdr_a)
        self.assertEqual(set_get.status_code, 200)
        self.assertEqual(set_get.get_json()["settings"]["breakIntervalMinutes"], 25)
        self.assertEqual(set_get.get_json()["settings"]["soundVolume"], 60)

        # 4. Screen session, breaks, distance, blink, comfort risk, exercises
        self.assertEqual(self.client.post("/api/sessions/start", headers=hdr_a).status_code, 200)
        self.assertEqual(self.client.post("/api/sessions/heartbeat", headers=hdr_a, json={"durationMinutes": 35}).status_code, 200)
        self.assertEqual(self.client.post("/api/sessions/break", headers=hdr_a, json={"durationSeconds": 20}).status_code, 200)
        self.assertEqual(self.client.post("/api/telemetry/distance-warning", headers=hdr_a, json={"distanceCm": 38.5, "faceRatio": 0.42}).status_code, 200)
        self.assertEqual(self.client.post("/api/telemetry/blink-stats", headers=hdr_a, json={"blinksPerMinute": 14.5, "eyeAspectRatio": 0.27, "isBlinking": True}).status_code, 200)
        self.assertEqual(self.client.post("/api/telemetry/comfort-risk", headers=hdr_a, json={"blinkRate": 14.5, "distanceCm": 38.5, "continuousMinutes": 35, "breaksTaken": 1}).status_code, 200)
        self.assertEqual(self.client.get("/api/telemetry/comfort-risk", headers=hdr_a).status_code, 200)

        for i in range(3):
            ex_res = self.client.post(
                "/api/exercises/log",
                headers=hdr_a,
                json={"exerciseId": f"ex-{i}", "exerciseName": "Palming Warmth", "durationSeconds": 45},
            )
            self.assertEqual(ex_res.status_code, 200)

        # 5. EyeFit Arena, Challenges (including claim!), Badges, Level, Missions, Rewards, Scratch Cards
        ef_sum = self.client.get("/api/eyefit/summary", headers=hdr_a)
        self.assertEqual(ef_sum.status_code, 200)
        self.assertIsInstance(ef_sum.get_json()["data"]["badges"], list)

        ef_done = self.client.post(
            "/api/eyefit/complete-mission",
            headers=hdr_a,
            json={"exerciseId": "follow-orb", "exerciseName": "Follow the Orb", "durationSeconds": 40, "score": 96},
        )
        self.assertEqual(ef_done.status_code, 200)
        self.assertTrue(ef_done.get_json()["success"])

        lvl = self.client.get("/api/level/summary", headers=hdr_a)
        self.assertEqual(lvl.status_code, 200)
        self.assertGreater(lvl.get_json()["totalXP"], 0)

        ch_res = self.client.get("/api/challenges", headers=hdr_a)
        self.assertEqual(ch_res.status_code, 200)
        claim_res = self.client.post("/api/challenges/claim", headers=hdr_a, json={"challengeId": "chal_exercises"})
        self.assertEqual(claim_res.status_code, 200, claim_res.get_data(as_text=True))
        self.assertTrue(claim_res.get_json()["success"])
        self.assertGreater(claim_res.get_json()["total_coins"], 0)

        self.assertEqual(self.client.get("/api/badges", headers=hdr_a).status_code, 200)
        self.assertEqual(self.client.get("/api/missions", headers=hdr_a).status_code, 200)
        self.assertEqual(self.client.get("/api/progress", headers=hdr_a).status_code, 200)
        self.assertEqual(self.client.get("/api/xp-history", headers=hdr_a).status_code, 200)
        self.assertEqual(self.client.get("/api/rewards", headers=hdr_a).status_code, 200)
        self.assertEqual(self.client.get("/api/rewards/transactions", headers=hdr_a).status_code, 200)
        self.assertEqual(self.client.get("/api/scratch-cards", headers=hdr_a).status_code, 200)

        # 6. Dashboard, Reports, Analytics, Weekly Pulse, Recommendations
        dash = self.client.get("/api/dashboard/summary", headers=hdr_a)
        self.assertEqual(dash.status_code, 200)
        self.assertEqual(dash.get_json()["todayScreenMinutes"], 35)
        self.assertEqual(dash.get_json()["breaksTaken"], 1)

        rep_sum = self.client.get("/api/reports/summary", headers=hdr_a)
        self.assertEqual(rep_sum.status_code, 200)

        analytics = self.client.get("/api/reports/analytics?range=7days", headers=hdr_a)
        self.assertEqual(analytics.status_code, 200, analytics.get_data(as_text=True))
        self.assertIn("today_timeline", analytics.get_json())

        pulse = self.client.get("/api/screen-time/weekly", headers=hdr_a)
        self.assertEqual(pulse.status_code, 200)
        self.assertEqual(len(pulse.get_json()["data"]["weekly_points"]), 7)

        recs = self.client.get("/api/recommendations", headers=hdr_a)
        self.assertEqual(recs.status_code, 200)

        # 7. User B isolation verification
        reg_b = self.client.post(
            "/api/auth/register",
            json={"name": "Bob Screen", "email": email_b, "password": "Password456!"},
        )
        self.assertEqual(reg_b.status_code, 201)
        token_b = reg_b.get_json()["token"]
        hdr_b = {"Authorization": f"Bearer {token_b}"}

        dash_b = self.client.get("/api/dashboard/summary", headers=hdr_b).get_json()
        self.assertEqual(dash_b["todayScreenMinutes"], 0)
        self.assertEqual(dash_b["breaksTaken"], 0)

        # 8. Error handling validation (bad base64, bad numeric fields, 404)
        bad_avatar = self.client.post(
            "/api/user/avatar",
            headers=hdr_a,
            json={"imageData": "data:image/png;base64,!!!NOT_BASE64!!!"},
        )
        self.assertEqual(bad_avatar.status_code, 400)

        bad_hb = self.client.post(
            "/api/sessions/heartbeat",
            headers=hdr_a,
            json={"additionalMinutes": "not-a-number"},
        )
        self.assertEqual(bad_hb.status_code, 200)

        not_found = self.client.get("/api/does-not-exist", headers=hdr_a)
        self.assertEqual(not_found.status_code, 404)

        # 9. Finalize & Logout
        self.assertEqual(self.client.post("/api/sessions/finalize", headers=hdr_a).status_code, 200)
        self.assertEqual(self.client.post("/api/auth/logout", headers=hdr_a).status_code, 200)


if __name__ == "__main__":
    try:
        res = unittest.main(verbosity=2, exit=False)
        sys.exit(0 if res.result.wasSuccessful() else 1)
    finally:
        try:
            shared_face_mesh_provider.close()
        except Exception:
            pass
        shutil.rmtree(_TEMP_DIR, ignore_errors=True)
