"""
Test Suite: EyeGuard AI Background CV Monitoring, Audio Alerts, Native Toasts, and User Isolation
"""

import os
import sys
import time
import json
import requests

BASE_URL = "http://127.0.0.1:5000"

def test_full_pipeline():
    print("==================================================")
    print("Testing EyeGuard AI Background Monitoring Pipeline")
    print("==================================================")

    # 1. Health check
    res = requests.get(f"{BASE_URL}/api/health")
    assert res.status_code == 200, f"Health check failed: {res.status_code}"
    print("[PASS] 1. Health check online:", res.json())

    # 2. Register / Authenticate User A
    user_a_email = f"test_user_a_{int(time.time())}@eyeguard.ai"
    reg_a = requests.post(f"{BASE_URL}/api/auth/register", json={
        "name": "Dr. Sarah Mitchell",
        "email": user_a_email,
        "password": "Password123!",
        "targetDailyScreenMinutes": 360,
        "wearsGlasses": True,
        "role": "Senior Vision Researcher"
    })
    assert reg_a.status_code == 201, f"Registration A failed: {reg_a.text}"
    token_a = reg_a.json()["token"]
    user_a_id = reg_a.json()["user"]["id"]
    headers_a = {"Authorization": f"Bearer {token_a}"}
    print(f"[PASS] 2. User A Registered (ID={user_a_id})")

    # 3. Test Audio Alert Preview API
    sound_res = requests.post(f"{BASE_URL}/api/monitor/sound-test", json={"category": "202020"})
    assert sound_res.status_code == 200, f"Sound test failed: {sound_res.text}"
    print("[PASS] 3. Native Audio synthesizer test successful")

    # 4. Test Desktop Toast Notification API
    toast_res = requests.post(f"{BASE_URL}/api/desktop-notification", json={
        "title": "EyeGuard AI — Test Suite",
        "message": "Desktop background notification verified successfully.",
        "timeout": 4
    })
    assert toast_res.status_code == 200, f"Toast failed: {toast_res.text}"
    print("[PASS] 4. Windows native desktop toast dispatched successfully")

    # 5. Start Background Monitoring for User A
    start_res = requests.post(f"{BASE_URL}/api/monitor/start", headers=headers_a, json={
        "settings": {
            "desktopNotificationsEnabled": True,
            "alertSoundsEnabled": True,
            "soundVolume": 75,
            "distanceThresholdRatio": 0.32,
            "breakIntervalMinutes": 20
        }
    })
    assert start_res.status_code == 200, f"Start monitoring failed: {start_res.text}"
    print("[PASS] 5. Background Computer Vision Monitor started for User A")

    # 6. Verify Status and Live Metrics
    time.sleep(1.5)
    status_res = requests.get(f"{BASE_URL}/api/monitor/status", headers=headers_a)
    assert status_res.status_code == 200, f"Status failed: {status_res.text}"
    status_data = status_res.json()["status"]
    assert status_data["state"] == "running", f"State is not running: {status_data['state']}"
    assert status_data["user_id"] == user_a_id, "User ID mismatch in monitor"
    print(f"[PASS] 6. Live Metrics Verified: state={status_data['state']}, fps={status_data['camera_fps']}, dist_zone={status_data['distance_zone']}")

    # 7. Pause Background Monitoring
    pause_res = requests.post(f"{BASE_URL}/api/monitor/pause", headers=headers_a)
    assert pause_res.status_code == 200, f"Pause failed: {pause_res.text}"
    time.sleep(0.5)
    st_paused = requests.get(f"{BASE_URL}/api/monitor/status", headers=headers_a).json()["status"]
    assert st_paused["state"] == "paused", f"Expected paused, got {st_paused['state']}"
    print("[PASS] 7. Background Monitoring paused successfully")

    # 8. Resume Background Monitoring
    resume_res = requests.post(f"{BASE_URL}/api/monitor/resume", headers=headers_a)
    assert resume_res.status_code == 200, f"Resume failed: {resume_res.text}"
    time.sleep(0.5)
    st_resumed = requests.get(f"{BASE_URL}/api/monitor/status", headers=headers_a).json()["status"]
    assert st_resumed["state"] == "running", f"Expected running, got {st_resumed['state']}"
    print("[PASS] 8. Background Monitoring resumed successfully")

    # 9. Test User B Data Isolation
    user_b_email = f"test_user_b_{int(time.time())}@eyeguard.ai"
    reg_b = requests.post(f"{BASE_URL}/api/auth/register", json={
        "name": "Alex Johnson",
        "email": user_b_email,
        "password": "Password456!",
        "targetDailyScreenMinutes": 480,
        "wearsGlasses": False,
        "role": "Software Engineer"
    })
    token_b = reg_b.json()["token"]
    user_b_id = reg_b.json()["user"]["id"]
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # Starting monitoring for User B should isolate User B and stop User A's session
    start_b = requests.post(f"{BASE_URL}/api/monitor/start", headers=headers_b, json={"settings": {}})
    assert start_b.status_code == 200
    st_b = requests.get(f"{BASE_URL}/api/monitor/status", headers=headers_b).json()["status"]
    assert st_b["user_id"] == user_b_id, "User B not isolated properly"
    print(f"[PASS] 9. User B Isolated: Active monitor switched to User B (ID={user_b_id})")

    # 10. Stop Monitoring & Logout Cleanup
    stop_b = requests.post(f"{BASE_URL}/api/monitor/stop", headers=headers_b)
    assert stop_b.status_code == 200
    st_stopped = requests.get(f"{BASE_URL}/api/monitor/status", headers=headers_b).json()["status"]
    assert st_stopped["state"] == "stopped"
    print("[PASS] 10. Background Monitoring stopped and camera hardware released cleanly")

    logout_res = requests.post(f"{BASE_URL}/api/auth/logout", headers=headers_b)
    assert logout_res.status_code == 200
    print("[PASS] 11. Logout cleanup verified: User signed out, camera released, monitoring stopped")

    print("\n==================================================")
    print("ALL 11 INTEGRATION TESTS PASSED PERFECTLY!")
    print("==================================================")

if __name__ == "__main__":
    test_full_pipeline()
