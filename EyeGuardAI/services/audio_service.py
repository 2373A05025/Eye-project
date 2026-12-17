"""
EyeGuard AI: Native Windows Audio Alert Service
Synthesizes crisp, professional, non-intrusive sound alerts using Windows native winsound.
Runs strictly in non-blocking background threads with volume, category controls, and anti-spam debouncing.
"""

import sys
import time
import threading

# Windows native sound module
try:
    import winsound
    HAS_WINSOUND = True
except ImportError:
    HAS_WINSOUND = False


class WindowsAudioService:
    def __init__(self):
        self.enabled = True
        self.volume = 75  # 0 to 100
        self.sound_distance = True
        self.sound_low_blink = True
        self.sound_screen_break = True
        self.sound_202020 = True
        self.sound_face_not_detected = True
        self.sound_camera_issue = True

        # Last played timestamps for anti-spam debouncing
        self.last_sound_times = {}
        self._lock = threading.Lock()
        self._stop_event = threading.Event()

    def stop_all_audio(self):
        """Immediately signals running audio worker threads to abort."""
        with self._lock:
            self._stop_event.set()
            # Reset event after small delay so future requested sounds can work
            def _reset_stop():
                time.sleep(0.3)
                self._stop_event.clear()
            threading.Thread(target=_reset_stop, daemon=True).start()

    def _play_tones_async(self, tones: list):
        """
        Executes a sequence of (frequency_hz, duration_ms, pause_ms) in a background thread.
        """
        def _worker():
            if not HAS_WINSOUND:
                return
            for item in tones:
                if self._stop_event.is_set():
                    break
                freq = int(item[0])
                dur = int(item[1])
                pause = float(item[2]) if len(item) > 2 else 0.0
                try:
                    winsound.Beep(freq, dur)
                    if pause > 0 and not self._stop_event.is_set():
                        time.sleep(pause)
                except Exception:
                    pass

        t = threading.Thread(target=_worker, daemon=True)
        t.start()

    def update_settings(self, settings_dict: dict):
        """Updates sound preferences from user settings dictionary."""
        if not settings_dict:
            return
        with self._lock:
            if 'alertSoundsEnabled' in settings_dict:
                self.enabled = bool(settings_dict['alertSoundsEnabled'])
            if 'soundVolume' in settings_dict:
                self.volume = max(0, min(100, int(settings_dict['soundVolume'])))
            if 'distanceAudioAlert' in settings_dict:
                self.sound_distance = bool(settings_dict['distanceAudioAlert'])
            if 'soundDistanceWarning' in settings_dict:
                self.sound_distance = bool(settings_dict['soundDistanceWarning'])
            if 'soundLowBlink' in settings_dict:
                self.sound_low_blink = bool(settings_dict['soundLowBlink'])
            if 'soundScreenBreak' in settings_dict:
                self.sound_screen_break = bool(settings_dict['soundScreenBreak'])
            if 'sound202020' in settings_dict:
                self.sound_202020 = bool(settings_dict['sound202020'])
            if 'soundFaceNotDetected' in settings_dict:
                self.sound_face_not_detected = bool(settings_dict['soundFaceNotDetected'])

    def _can_play(self, category: str, cooldown_seconds: float = 3.0) -> bool:
        if not self.enabled or self.volume <= 0 or not HAS_WINSOUND:
            return False
        now = time.time()
        last = self.last_sound_times.get(category, 0)
        if now - last < cooldown_seconds:
            return False
        self.last_sound_times[category] = now
        return True

    def play_distance_warning(self, force: bool = False):
        """Urgent double-pulse tone (A5 -> C6) for viewing distance warning (<45cm)."""
        if not force and not self.sound_distance:
            return
        if not force and not self._can_play('distance', cooldown_seconds=5.0):
            return
        # (880Hz for 120ms, 40ms pause, 1046Hz for 160ms)
        self._play_tones_async([(880, 120, 0.04), (1046, 160, 0)])

    def play_low_blink_reminder(self, force: bool = False):
        """Gentle ascending 2-tone chime (F5 -> A5) for low blink activity (<10 BPM)."""
        if not force and not self.sound_low_blink:
            return
        if not force and not self._can_play('low_blink', cooldown_seconds=10.0):
            return
        # (698Hz for 140ms, 30ms pause, 880Hz for 180ms)
        self._play_tones_async([(698, 140, 0.03), (880, 180, 0)])

    def play_screen_break_alert(self, force: bool = False):
        """Melodic 3-tone chime (E5 -> G#5 -> B5) when continuous screen session target reached."""
        if not force and not self.sound_screen_break:
            return
        if not force and not self._can_play('screen_break', cooldown_seconds=15.0):
            return
        # (659Hz for 120ms, 831Hz for 120ms, 988Hz for 220ms)
        self._play_tones_async([(659, 120, 0.02), (831, 120, 0.02), (988, 220, 0)])

    def play_202020_reminder(self, force: bool = False):
        """Harmonious 3-tone chord (C5 -> E5 -> G5) for 20-20-20 rule reminder."""
        if not force and not self.sound_202020:
            return
        if not force and not self._can_play('202020', cooldown_seconds=10.0):
            return
        # (523Hz for 110ms, 659Hz for 110ms, 784Hz for 240ms)
        self._play_tones_async([(523, 110, 0.02), (659, 110, 0.02), (784, 240, 0)])

    def play_face_not_detected(self, force: bool = False):
        """Subtle 2-tone descending chime (G5 -> D5) when face is not detected for >60s."""
        if not force and not self.sound_face_not_detected:
            return
        if not force and not self._can_play('face_not_detected', cooldown_seconds=15.0):
            return
        # (784Hz for 140ms, 30ms pause, 587Hz for 180ms)
        self._play_tones_async([(784, 140, 0.03), (587, 180, 0)])

    def play_camera_interrupted(self, force: bool = False):
        """Cautionary tone (A4 -> F#4) when camera feed is interrupted."""
        if not force and not self.sound_camera_issue:
            return
        if not force and not self._can_play('camera_interrupted', cooldown_seconds=10.0):
            return
        # (440Hz for 140ms, 30ms pause, 370Hz for 180ms)
        self._play_tones_async([(440, 140, 0.03), (370, 180, 0)])

    def play_test_sound(self, category: str):
        """Plays test audio preview for specified sound category."""
        category = category.lower().strip()
        if category in ['distance', 'too_close', 'viewing_distance']:
            self.play_distance_warning(force=True)
        elif category in ['low_blink', 'blink', 'lowblink']:
            self.play_low_blink_reminder(force=True)
        elif category in ['screen_break', 'long_session', 'screenbreak']:
            self.play_screen_break_alert(force=True)
        elif category in ['202020', 'break', 'break202020', 'break_20_20_20']:
            self.play_202020_reminder(force=True)
        elif category in ['no_face', 'noface', 'face_not_detected']:
            self.play_face_not_detected(force=True)
        elif category in ['camera', 'camera_issue', 'camera_interrupted']:
            self.play_camera_interrupted(force=True)
        else:
            self.play_202020_reminder(force=True)


audio_service = WindowsAudioService()
