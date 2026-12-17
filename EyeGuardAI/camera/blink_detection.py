"""
EyeGuard AI: Blink Monitoring Module
Uses MediaPipe Face Mesh / FaceLandmarker eye landmarks and Eye Aspect Ratio (EAR) for blink detection.
"""

import time
from collections import deque
import cv2
import numpy as np

from camera.face_mesh_provider import shared_face_mesh_provider


class BlinkDetector:
    # 6 landmark indices per eye in MediaPipe Face Mesh (compatible with 468 & 478 landmark models):
    # Left eye: P1(33), P2(160), P3(158), P4(133), P5(153), P6(144)
    LEFT_EYE_LANDMARKS = [33, 160, 158, 133, 153, 144]
    # Right eye: P1(362), P2(385), P3(387), P4(263), P5(373), P6(380)
    RIGHT_EYE_LANDMARKS = [362, 385, 387, 263, 373, 380]

    def __init__(self, ear_threshold=0.21, consecutive_frames=2, provider=None):
        """
        :param ear_threshold: Eye Aspect Ratio threshold below which eye is marked closed.
        :param consecutive_frames: Number of consecutive frames eye must be closed to count a blink.
        :param provider: Optional FaceMeshProvider instance (defaults to shared singleton).
        """
        self.EAR_THRESHOLD = ear_threshold
        self.CONSEC_FRAMES = consecutive_frames
        self.provider = provider or shared_face_mesh_provider

        self.blink_count = 0
        self.frame_counter = 0
        self.blink_timestamps = deque()
        self.is_eye_closed = False

    def reset(self):
        """Resets blink session counters without re-initializing the underlying CV model."""
        self.blink_count = 0
        self.frame_counter = 0
        self.blink_timestamps.clear()
        self.is_eye_closed = False

    def _euclidean_distance(self, p1, p2):
        return float(np.linalg.norm(np.array(p1) - np.array(p2)))

    def calculate_ear(self, eye_points):
        """
        Computes Eye Aspect Ratio:
        EAR = (||p2 - p6|| + ||p3 - p5||) / (2 * ||p1 - p4||)
        """
        p1, p2, p3, p4, p5, p6 = eye_points
        dist_v1 = self._euclidean_distance(p2, p6)
        dist_v2 = self._euclidean_distance(p3, p5)
        dist_h = self._euclidean_distance(p1, p4)

        if dist_h == 0:
            return 0.0
        return (dist_v1 + dist_v2) / (2.0 * dist_h)

    def process_frame(self, frame, landmarks=None):
        """
        Analyzes video frame for eye landmarks and computes blink metrics.
        Accepts optional pre-extracted `landmarks` to avoid duplicate model inference per frame.
        """
        if frame is None or frame.size == 0:
            return frame, {
                'face_detected': False,
                'left_ear': 0.0,
                'right_ear': 0.0,
                'avg_ear': 0.0,
                'blink_count': self.blink_count,
                'blinks_per_minute': len(self.blink_timestamps),
                'blink_health_status': 'Invalid Frame',
                'is_blinking': False,
            }

        if not self.provider.is_available:
            return frame, {
                'face_detected': False,
                'left_ear': 0.0,
                'right_ear': 0.0,
                'avg_ear': 0.0,
                'blink_count': self.blink_count,
                'blinks_per_minute': len(self.blink_timestamps),
                'blink_health_status': 'No Detector',
                'is_blinking': False,
            }

        h, w, _ = frame.shape
        if landmarks is None:
            landmarks = self.provider.detect_landmarks(frame)

        current_time = time.time()
        # Remove timestamps older than 60 seconds
        while self.blink_timestamps and (current_time - self.blink_timestamps[0] > 60):
            self.blink_timestamps.popleft()

        metrics = {
            'face_detected': False,
            'left_ear': 0.0,
            'right_ear': 0.0,
            'avg_ear': 0.0,
            'blink_count': self.blink_count,
            'blinks_per_minute': len(self.blink_timestamps),
            'blink_health_status': 'Normal',
            'is_blinking': False,
        }

        if landmarks and len(landmarks) >= 468:
            metrics['face_detected'] = True

            left_pts = [(landmarks[idx].x * w, landmarks[idx].y * h) for idx in self.LEFT_EYE_LANDMARKS]
            right_pts = [(landmarks[idx].x * w, landmarks[idx].y * h) for idx in self.RIGHT_EYE_LANDMARKS]

            left_ear = self.calculate_ear(left_pts)
            right_ear = self.calculate_ear(right_pts)
            avg_ear = (left_ear + right_ear) / 2.0

            metrics['left_ear'] = round(left_ear, 3)
            metrics['right_ear'] = round(right_ear, 3)
            metrics['avg_ear'] = round(avg_ear, 3)

            # Blink detection state machine
            if avg_ear < self.EAR_THRESHOLD:
                self.frame_counter += 1
                self.is_eye_closed = True
            else:
                if 2 <= self.frame_counter <= 8 or (self.CONSEC_FRAMES <= self.frame_counter <= 8):
                    self.blink_count += 1
                    self.blink_timestamps.append(current_time)
                    metrics['is_blinking'] = True
                self.frame_counter = 0
                self.is_eye_closed = False

            metrics['blink_count'] = self.blink_count
            metrics['blinks_per_minute'] = len(self.blink_timestamps)

            bpm = metrics['blinks_per_minute']
            if bpm < 10 and len(self.blink_timestamps) > 0:
                metrics['blink_health_status'] = 'Low (Dry Eye Risk - Blink More!)'
            elif bpm > 25:
                metrics['blink_health_status'] = 'High (Fatigue / Eye Irritation)'
            else:
                metrics['blink_health_status'] = 'Healthy (12-18 bpm normal)'

            # Draw eye contour highlights
            for pt in left_pts + right_pts:
                cv2.circle(frame, (int(pt[0]), int(pt[1])), 1, (0, 255, 255), -1)

        return frame, metrics
