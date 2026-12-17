"""
EyeGuard AI: Background Computer Vision & Desktop Monitoring Engine
Runs continuously in background OS threads even when EyeGuard AI is minimized or in the background.
Performs real-time webcam frame acquisition, MediaPipe Face Mesh landmark tracking, Eye Aspect Ratio (EAR)
blink analysis, pinhole screen distance estimation, screen-time accounting, 20-20-20 reminders,
Comfort Risk evaluation, native Windows Desktop toasts, and audio alarms with strict anti-spam debouncing.
"""

import os
import sys
import cv2
import time
import json
import threading
from datetime import datetime, date, timedelta
from collections import deque

from camera.distance_detection import DistanceDetector
from camera.blink_detection import BlinkDetector
from camera.face_mesh_provider import shared_face_mesh_provider
from services.desktop_notifier import send_desktop_toast
from services.audio_service import audio_service
from services.eye_comfort_risk import evaluate_eye_comfort_risk

# DB operations imported inside functions to guarantee clean thread-local SQLite handles
from database.db_manager import (
    start_or_restore_screen_session, heartbeat_screen_session,
    finalize_screen_session, log_distance_warning, log_blink_telemetry,
    log_comfort_risk, calculate_dynamic_wellness_score, get_user_by_id,
    get_screen_time_stats
)


class BackgroundMonitorEngine:
    def __init__(self):
        self.lock = threading.RLock()
        self.state = 'stopped'  # 'stopped', 'running', 'paused', 'camera_error'
        self.user_id = None
        self.user_settings = {}
        
        # Detector instances
        self.distance_detector = DistanceDetector(sensitivity_ratio=0.32)
        self.blink_detector = BlinkDetector(ear_threshold=0.21)

        # Worker thread
        self.worker_thread = None
        self.stop_requested = threading.Event()
        self.pause_requested = threading.Event()

        # Shared frame buffer for web video streaming
        self.latest_jpeg_frame = None
        self.frame_lock = threading.Lock()

        # Telemetry & metrics cache
        self.metrics_cache = {
            'state': 'stopped',
            'user_id': None,
            'face_detected': False,
            'estimated_distance_cm': 0.0,
            'face_ratio': 0.0,
            'distance_status': 'no_face',
            'distance_zone': 'no_face',
            'distance_warning': False,
            'blink_count': 0,
            'blinks_per_minute': 0,
            'is_blinking': False,
            'avg_ear': 0.0,
            'eye_state': 'unknown',
            'continuous_screen_seconds': 0,
            'continuous_screen_minutes': 0,
            'today_total_minutes': 0,
            'breaks_taken': 0,
            'distance_warnings_count': 0,
            'comfort_risk_level': 'Low Risk',
            'comfort_risk_score': 15,
            'wellness_score': 95,
            'session_start_time': None,
            'camera_fps': 0.0,
            'last_updated': time.time()
        }

        # Timers & Sustained Condition Trackers
        self.session_start_time = None
        self.continuous_start_time = None
        self.last_heartbeat_time = 0
        self.last_comfort_eval_time = 0
        self.last_telemetry_log_time = 0

        # Sustained trigger timestamps
        self.too_close_start_time = 0
        self.too_far_start_time = 0
        self.no_face_start_time = 0
        self.low_blink_start_time = 0

        # Anti-spam Cooldown Timestamps (per category)
        self.last_toast_times = {
            'TOO_CLOSE': 0,
            'TOO_FAR': 0,
            'LOW_BLINK': 0,
            'SCREEN_BREAK': 0,
            'BREAK_20_20_20': 0,
            'NO_FACE': 0,
            'CAMERA_ISSUE': 0,
        }

        # 20-20-20 reminder interval tracking (in seconds)
        self.next_202020_due_seconds = 20 * 60

    def start(self, user_id: int, settings: dict = None) -> dict:
        """
        Starts real-time background webcam monitoring for authenticated user.
        Guarantees single pipeline per session and total user data isolation.
        """
        with self.lock:
            # If already running for a different user, stop and switch cleanly
            if self.state in ('running', 'paused') and self.user_id != user_id:
                self.stop()

            # If already running for same user, update settings and return
            if self.state == 'running' and self.user_id == user_id:
                if settings:
                    self.update_settings(settings)
                return {'success': True, 'state': 'running', 'message': 'Monitoring is already active'}

            # Setup user state
            self.user_id = user_id
            self.user_settings = settings or {}
            if settings:
                audio_service.update_settings(settings)

            # Reuse existing detector instances & shared FaceMeshProvider (only reset per-session counters)
            self.blink_detector.reset()
            self.distance_detector.set_sensitivity(float(self.user_settings.get('distanceThresholdRatio', 0.32)))

            # Reset sustained condition & alert timers
            self.too_close_start_time = 0
            self.too_far_start_time = 0
            self.no_face_start_time = 0
            self.low_blink_start_time = 0

            # Start or restore active SQLite session
            active_sess = start_or_restore_screen_session(user_id)
            now = time.time()
            self.session_start_time = now
            self.continuous_start_time = now
            self.last_heartbeat_time = now
            self.last_comfort_eval_time = now
            self.last_telemetry_log_time = now
            self.next_202020_due_seconds = int(self.user_settings.get('breakIntervalMinutes', 20)) * 60

            # Reset flags
            self.stop_requested.clear()
            self.pause_requested.clear()
            self.state = 'running'

            # Launch dedicated background worker thread
            self.worker_thread = threading.Thread(target=self._monitoring_loop, daemon=True, name=f"EyeGuard-CV-User-{user_id}")
            self.worker_thread.start()

            print(f"[EyeGuard Background Monitor] Started active CV monitoring for user {user_id}")
            return {'success': True, 'state': 'running', 'session': active_sess}

    def pause(self) -> dict:
        """Pauses active AI detection and alert generation without resetting session duration."""
        with self.lock:
            if self.state == 'running':
                self.state = 'paused'
                self.pause_requested.set()
                audio_service.stop_all_audio()
                self.metrics_cache['state'] = 'paused'
                self.metrics_cache['is_blinking'] = False
                print(f"[EyeGuard Background Monitor] Paused monitoring for user {self.user_id}")
                return {'success': True, 'state': 'paused'}
            return {'success': False, 'state': self.state, 'message': 'Monitor is not running'}

    def resume(self) -> dict:
        """Resumes active AI detection safely without duplicate loops."""
        with self.lock:
            if self.state == 'paused':
                self.state = 'running'
                self.pause_requested.clear()
                self.metrics_cache['state'] = 'running'
                print(f"[EyeGuard Background Monitor] Resumed monitoring for user {self.user_id}")
                return {'success': True, 'state': 'running'}
            return {'success': False, 'state': self.state, 'message': 'Monitor is not paused'}

    def stop(self) -> dict:
        """Stops background webcam capture, releases hardware device, and terminates worker thread."""
        with self.lock:
            audio_service.stop_all_audio()
            if self.state in ('running', 'paused', 'camera_error'):
                self.stop_requested.set()
                self.pause_requested.clear()

                if self.worker_thread and self.worker_thread.is_alive():
                    # Wait for clean thread exit (max 2 seconds)
                    self.worker_thread.join(timeout=2.0)

                # Finalize session in SQLite
                if self.user_id:
                    try:
                        elapsed_mins = int((time.time() - (self.session_start_time or time.time())) / 60)
                        finalize_screen_session(self.user_id, final_duration=elapsed_mins)
                    except Exception as e:
                        print(f"[EyeGuard Background Monitor] Error finalizing session on stop: {e}")

                self.state = 'stopped'
                self.metrics_cache['state'] = 'stopped'
                self.metrics_cache['face_detected'] = False
                self.metrics_cache['is_blinking'] = False
                print(f"[EyeGuard Background Monitor] Stopped monitoring for user {self.user_id}. Camera released.")
                return {'success': True, 'state': 'stopped'}
            return {'success': True, 'state': 'stopped'}

    def sign_out(self, user_id: int = None):
        """Immediately stops monitoring and purges user state on sign out."""
        with self.lock:
            self.stop()
            self.user_id = None
            self.user_settings = {}
            with self.frame_lock:
                self.latest_jpeg_frame = None

    def update_settings(self, new_settings: dict):
        """Updates user settings live during monitoring."""
        with self.lock:
            self.user_settings.update(new_settings)
            audio_service.update_settings(new_settings)
            if 'distanceThresholdRatio' in new_settings:
                self.distance_detector.set_sensitivity(float(new_settings['distanceThresholdRatio']))
            if 'breakIntervalMinutes' in new_settings:
                self.next_202020_due_seconds = int(new_settings['breakIntervalMinutes']) * 60

    def get_status(self, requesting_user_id: int = None) -> dict:
        """Returns live metrics dictionary with current CV readings, scoped to requesting user."""
        with self.lock:
            metrics = dict(self.metrics_cache)
            if requesting_user_id is not None and self.user_id != requesting_user_id:
                # Total user data isolation: not currently monitored for this user
                return {
                    'state': 'stopped',
                    'user_id': requesting_user_id,
                    'face_detected': False,
                    'estimated_distance_cm': 0.0,
                    'face_ratio': 0.0,
                    'distance_status': 'no_face',
                    'distance_zone': 'no_face',
                    'distance_warning': False,
                    'blink_count': 0,
                    'blinks_per_minute': 0,
                    'is_blinking': False,
                    'avg_ear': 0.0,
                    'eye_state': 'unknown',
                    'continuous_screen_seconds': 0,
                    'continuous_screen_minutes': 0,
                    'comfort_risk_level': 'Low Risk',
                    'comfort_risk_score': 15,
                    'wellness_score': 95,
                    'camera_fps': 0.0,
                    'last_updated': time.time()
                }
            metrics['state'] = self.state
            metrics['user_id'] = self.user_id
            return metrics

    def get_latest_frame_bytes(self):
        """Returns most recent processed JPEG bytes for /video_feed route."""
        with self.frame_lock:
            return self.latest_jpeg_frame

    # ------------------------------------------------------------- #
    #                  INTERNAL NOTIFICATION DISPATCH               #
    # ------------------------------------------------------------- #

    def _can_send_toast(self, category: str, cooldown_seconds: float) -> bool:
        if not self.user_settings.get('desktopNotificationsEnabled', True):
            return False
        now = time.time()
        last = self.last_toast_times.get(category, 0)
        if now - last < cooldown_seconds:
            return False
        self.last_toast_times[category] = now
        return True

    def _dispatch_alert(self, category: str, title: str, message: str, cooldown_seconds: float = 60.0, sound_fn=None):
        """Dispatches native Windows Desktop Toast and optional Windows audio alert."""
        if not self._can_send_toast(category, cooldown_seconds):
            return

        # 1. Play sound
        if sound_fn and self.user_settings.get('alertSoundsEnabled', True):
            try:
                sound_fn()
            except Exception as e:
                print(f"[EyeGuard Audio] Error playing {category} sound: {e}")

        # 2. Send Windows Native Desktop Toast
        try:
            send_desktop_toast(title, message, timeout_seconds=5)
        except Exception as e:
            print(f"[EyeGuard Toast] Failed to send {category} toast: {e}")

    # ------------------------------------------------------------- #
    #                     BACKGROUND CV WORKER LOOP                 #
    # ------------------------------------------------------------- #

    def _monitoring_loop(self):
        """
        Continuous Computer Vision Loop running in background OS thread.
        Never throttled when Windows window is minimized!
        """
        cap = None
        retry_count = 0
        max_retries = 3

        # Open webcam capture with backend fallback (CAP_DSHOW -> CAP_ANY on Windows)
        backends = [cv2.CAP_DSHOW, cv2.CAP_ANY] if sys.platform == 'win32' else [cv2.CAP_ANY]
        while not self.stop_requested.is_set() and retry_count < max_retries:
            for backend in backends:
                if self.stop_requested.is_set():
                    break
                candidate = cv2.VideoCapture(0, backend)
                if candidate and candidate.isOpened():
                    cap = candidate
                    cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
                    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
                    cap.set(cv2.CAP_PROP_FPS, 30)
                    break
                if candidate:
                    candidate.release()
            if cap and cap.isOpened():
                break
            retry_count += 1
            if not self.stop_requested.is_set():
                time.sleep(0.6)

        if self.stop_requested.is_set():
            if cap:
                cap.release()
            return

        if not cap or not cap.isOpened():
            print(f"[EyeGuard Background Monitor] Camera initialization failed after {retry_count} attempts.")
            with self.lock:
                self.state = 'camera_error'
                self.metrics_cache['state'] = 'camera_error'
                self.metrics_cache['face_detected'] = False
            self._dispatch_alert(
                'CAMERA_ISSUE',
                'EyeGuard AI\nMonitoring Interrupted',
                'Camera monitoring was interrupted. Please check your camera connection.',
                cooldown_seconds=120.0,
                sound_fn=audio_service.play_camera_interrupted
            )
            return

        fps_counter = 0
        fps_timer = time.time()
        fps_val = 0.0
        consecutive_frame_failures = 0

        try:
            while not self.stop_requested.is_set():
                # Handle paused state
                if self.pause_requested.is_set():
                    time.sleep(0.2)
                    continue

                loop_start = time.time()
                ret, frame = cap.read()

                if not ret or frame is None:
                    consecutive_frame_failures += 1
                    if consecutive_frame_failures >= 10:
                        with self.lock:
                            self.state = 'camera_error'
                            self.metrics_cache['state'] = 'camera_error'
                            self.metrics_cache['face_detected'] = False
                    self._dispatch_alert(
                        'CAMERA_ISSUE',
                        'EyeGuard AI\nMonitoring Interrupted',
                        'Camera monitoring was interrupted. Please check your camera.',
                        cooldown_seconds=120.0,
                        sound_fn=audio_service.play_camera_interrupted
                    )
                    if consecutive_frame_failures >= 15:
                        break
                    time.sleep(0.5)
                    continue

                consecutive_frame_failures = 0

                # Flip horizontally for natural mirror view
                frame = cv2.flip(frame, 1)

                # 1. Single shared MediaPipe landmark extraction pass per frame
                landmarks = shared_face_mesh_provider.detect_landmarks(frame)
                frame, dist_metrics = self.distance_detector.process_frame(frame, landmarks=landmarks)
                frame, blink_metrics = self.blink_detector.process_frame(frame, landmarks=landmarks)

                now = time.time()
                fps_counter += 1
                if now - fps_timer >= 1.0:
                    fps_val = round(fps_counter / (now - fps_timer), 1)
                    fps_counter = 0
                    fps_timer = now

                face_detected = dist_metrics['face_detected']
                distance_cm = dist_metrics['estimated_distance_cm']
                face_ratio = dist_metrics['face_ratio']
                dist_zone = dist_metrics['status']
                is_too_close = (dist_zone == 'too_close')

                blink_count = blink_metrics['blink_count']
                blinks_per_minute = blink_metrics['blinks_per_minute']
                is_blinking = blink_metrics['is_blinking']
                avg_ear = blink_metrics['avg_ear']
                eye_state = 'closed' if self.blink_detector.is_eye_closed else 'open'

                # Screen-time accounting
                continuous_secs = int(now - (self.continuous_start_time or now))
                continuous_mins = continuous_secs // 60

                # 2. Condition Evaluations & Sustained Trigger Logic

                # A. Viewing Distance Alert (< 45cm sustained for >= 1.0s)
                if face_detected and distance_cm > 0:
                    if distance_cm < 45.0:
                        self.too_far_start_time = 0
                        if self.too_close_start_time == 0:
                            self.too_close_start_time = now
                        elif (now - self.too_close_start_time) >= 1.0:
                            if self._can_send_toast('TOO_CLOSE', cooldown_seconds=60.0):
                                self._dispatch_alert(
                                    'TOO_CLOSE',
                                    'EyeGuard AI\nViewing Distance Alert',
                                    'You appear to be sitting too close to the screen.',
                                    cooldown_seconds=0,  # Already checked
                                    sound_fn=audio_service.play_distance_warning
                                )
                                # Log distance warning to SQLite
                                if self.user_id:
                                    try:
                                        log_distance_warning(self.user_id, distance_cm=distance_cm, face_ratio=face_ratio)
                                    except Exception:
                                        pass
                    elif distance_cm > 85.0:
                        self.too_close_start_time = 0
                        if self.too_far_start_time == 0:
                            self.too_far_start_time = now
                        elif (now - self.too_far_start_time) >= 2.0:
                            self._dispatch_alert(
                                'TOO_FAR',
                                'EyeGuard AI\nDistance Advisory',
                                'You are sitting farther than 85cm from the screen.',
                                cooldown_seconds=90.0,
                                sound_fn=None
                            )
                    else:
                        self.too_close_start_time = 0
                        self.too_far_start_time = 0
                else:
                    self.too_close_start_time = 0
                    self.too_far_start_time = 0

                # B. Low Blink Activity Alert (< 10 BPM sustained for >= 15s)
                if face_detected and blink_count >= 2:
                    if 0 < blinks_per_minute < 10:
                        if self.low_blink_start_time == 0:
                            self.low_blink_start_time = now
                        elif (now - self.low_blink_start_time) >= 15.0:
                            self._dispatch_alert(
                                'LOW_BLINK',
                                'EyeGuard AI\nBlink Activity Reminder',
                                'Your recent blink activity is low. Try blinking naturally.',
                                cooldown_seconds=120.0,
                                sound_fn=audio_service.play_low_blink_reminder
                            )
                    else:
                        self.low_blink_start_time = 0
                else:
                    self.low_blink_start_time = 0

                # C. Face Not Detected Alert (no face for >= 60s while active)
                if not face_detected:
                    if self.no_face_start_time == 0:
                        self.no_face_start_time = now
                    elif (now - self.no_face_start_time) >= 60.0:
                        self._dispatch_alert(
                            'NO_FACE',
                            'EyeGuard AI\nFace Not Detected',
                            'Please check your camera position.',
                            cooldown_seconds=120.0,
                            sound_fn=audio_service.play_face_not_detected
                        )
                else:
                    self.no_face_start_time = 0

                # D. 20-20-20 Rule Reminder (every configured breakIntervalMinutes)
                if continuous_secs >= self.next_202020_due_seconds:
                    self._dispatch_alert(
                        'BREAK_20_20_20',
                        'EyeGuard AI\n20-20-20 Reminder',
                        'Look at something farther away for 20 seconds.',
                        cooldown_seconds=300.0,
                        sound_fn=audio_service.play_202020_reminder
                    )
                    # Next 20-min cycle
                    interval_sec = int(self.user_settings.get('breakIntervalMinutes', 20)) * 60
                    self.next_202020_due_seconds = continuous_secs + interval_sec

                # E. Screen Break Recommended (when continuous session >= 60 mins or daily target exceeded)
                target_mins = int(self.user_settings.get('targetDailyScreenMinutes', 480))
                if continuous_mins >= 60 or continuous_mins >= target_mins:
                    self._dispatch_alert(
                        'SCREEN_BREAK',
                        'EyeGuard AI\nScreen Break Recommended',
                        'You have been using the screen continuously for a while. Consider taking a short break.',
                        cooldown_seconds=600.0,
                        sound_fn=audio_service.play_screen_break_alert
                    )

                # 3. Periodic Database Sync (Telemetry, Heartbeat, Comfort Risk)

                # Heartbeat session in SQLite every 60s
                if now - self.last_heartbeat_time >= 60.0:
                    self.last_heartbeat_time = now
                    if self.user_id:
                        try:
                            heartbeat_screen_session(self.user_id, additional_minutes=1)
                        except Exception as e:
                            print(f"[EyeGuard Background Monitor] Heartbeat error: {e}")

                # Log blink telemetry on every blink or every 15s
                if is_blinking or (now - self.last_telemetry_log_time >= 15.0):
                    self.last_telemetry_log_time = now
                    if self.user_id and face_detected:
                        try:
                            log_blink_telemetry(self.user_id, bpm=blinks_per_minute, ear=avg_ear, is_blinking=is_blinking)
                        except Exception:
                            pass

                # Evaluate Comfort Risk every 15s
                comfort_level = self.metrics_cache.get('comfort_risk_level', 'Low Risk')
                comfort_score = self.metrics_cache.get('comfort_risk_score', 15)
                if now - self.last_comfort_eval_time >= 15.0:
                    self.last_comfort_eval_time = now
                    if self.user_id:
                        try:
                            sess_stats = get_screen_time_stats(self.user_id)
                            active_sess = sess_stats.get('activeSession') or {}
                            breaks_so_far = int(active_sess.get('breaks_taken') or 0)
                            risk_res = evaluate_eye_comfort_risk(
                                user_id=self.user_id,
                                blink_rate=blinks_per_minute if blink_count >= 2 else 15.0,
                                distance_cm=distance_cm if face_detected else 55.0,
                                face_ratio=face_ratio if face_detected else 0.28,
                                continuous_mins=continuous_mins,
                                breaks_taken=breaks_so_far
                            )
                            comfort_level = risk_res['risk_level']
                            comfort_score = risk_res['risk_score']
                            log_comfort_risk(
                                self.user_id,
                                risk_level=comfort_level,
                                risk_score=comfort_score,
                                primary_reason=risk_res['primary_reason'],
                                factors_json=json.dumps(risk_res['contributing_factors'])
                            )
                        except Exception:
                            pass

                # Update live metrics cache
                with self.lock:
                    self.metrics_cache.update({
                        'state': 'running',
                        'user_id': self.user_id,
                        'face_detected': face_detected,
                        'estimated_distance_cm': distance_cm,
                        'face_ratio': face_ratio,
                        'distance_status': dist_zone,
                        'distance_zone': dist_zone,
                        'distance_warning': is_too_close,
                        'blink_count': blink_count,
                        'blinks_per_minute': blinks_per_minute,
                        'is_blinking': is_blinking,
                        'avg_ear': avg_ear,
                        'eye_state': eye_state,
                        'continuous_screen_seconds': continuous_secs,
                        'continuous_screen_minutes': continuous_mins,
                        'comfort_risk_level': comfort_level,
                        'comfort_risk_score': comfort_score,
                        'camera_fps': fps_val,
                        'last_updated': now
                    })

                # Encode processed JPEG frame for live UI MJPEG streaming
                ret_enc, buffer = cv2.imencode('.jpg', frame, [cv2.IMWRITE_JPEG_QUALITY, 70])
                if ret_enc:
                    with self.frame_lock:
                        self.latest_jpeg_frame = buffer.tobytes()

                # Target ~15-20 FPS loop to keep CPU load low and background performance smooth
                elapsed = time.time() - loop_start
                target_frame_time = 0.055  # ~18 FPS
                if elapsed < target_frame_time:
                    time.sleep(target_frame_time - elapsed)

        except Exception as err:
            print(f"[EyeGuard Background Monitor] Exception in monitoring loop: {err}")
        finally:
            if cap:
                cap.release()
            print("[EyeGuard Background Monitor] Worker thread exited. Camera released cleanly.")


# Global singleton instance
background_monitor = BackgroundMonitorEngine()
