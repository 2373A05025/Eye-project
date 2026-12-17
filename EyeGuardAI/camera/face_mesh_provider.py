"""
EyeGuard AI: Unified MediaPipe Face Mesh Provider
Supports both:
1. Modern MediaPipe Tasks API (mediapipe.tasks.python.vision.FaceLandmarker) for MediaPipe >= 0.10.30 / 1.x (Python 3.10 - 3.14+).
2. Legacy MediaPipe Solutions API (mediapipe.solutions.face_mesh) for MediaPipe < 0.10.30 (Python 3.9 - 3.12).

Maintains a single lazily-initialized, thread-safe model instance per process so TFLite/XNNPACK
is not repeatedly initialized and frames can share one landmark extraction pass.
"""

import os
import sys
import threading
import cv2
import mediapipe as mp


def _resolve_face_landmarker_model_path():
    """Resolves path to face_landmarker.task across source tree and PyInstaller bundles."""
    candidates = []
    if hasattr(sys, "_MEIPASS"):
        candidates.append(os.path.join(sys._MEIPASS, "EyeGuardAI", "models", "face_landmarker.task"))
        candidates.append(os.path.join(sys._MEIPASS, "models", "face_landmarker.task"))

    eyeguard_root = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    candidates.append(os.path.join(eyeguard_root, "models", "face_landmarker.task"))
    candidates.append(os.path.join(os.path.dirname(__file__), "face_landmarker.task"))

    env_path = os.environ.get("EYEGUARD_FACE_LANDMARKER_MODEL")
    if env_path:
        candidates.insert(0, os.path.abspath(env_path))

    for path in candidates:
        if path and os.path.isfile(path):
            return path
    return candidates[0] if candidates else None


class FaceMeshProvider:
    """Thread-safe singleton wrapper around MediaPipe FaceMesh / FaceLandmarker."""

    def __init__(self, min_detection_confidence=0.5, min_tracking_confidence=0.5):
        self._lock = threading.Lock()
        self.min_detection_confidence = min_detection_confidence
        self.min_tracking_confidence = min_tracking_confidence

        self.backend = "unavailable"
        self.model_path = None
        self.last_error = None
        self._landmarker = None
        self._solutions_mesh = None
        self._initialized = False

    def _ensure_initialized(self):
        if self._initialized:
            return
        with self._lock:
            if self._initialized:
                return
            self._init_backend()
            self._initialized = True

    def _init_backend(self):
        # 1. Prefer legacy solutions.face_mesh if installed (MediaPipe < 0.10.30)
        mp_face_mesh = None
        try:
            import mediapipe.python.solutions.face_mesh as legacy_fm
            mp_face_mesh = legacy_fm
        except (ImportError, AttributeError):
            try:
                mp_face_mesh = mp.solutions.face_mesh
            except AttributeError:
                mp_face_mesh = None

        if mp_face_mesh is not None:
            try:
                self._solutions_mesh = mp_face_mesh.FaceMesh(
                    max_num_faces=1,
                    refine_landmarks=True,
                    min_detection_confidence=self.min_detection_confidence,
                    min_tracking_confidence=self.min_tracking_confidence,
                )
                self.backend = "solutions"
                self.last_error = None
                return
            except Exception as exc:
                self.last_error = str(exc)
                self._solutions_mesh = None

        # 2. Modern MediaPipe Tasks API (MediaPipe >= 0.10.30 / 1.x on Python 3.10 - 3.14)
        try:
            from mediapipe.tasks import python as mp_python
            from mediapipe.tasks.python import vision as mp_vision

            model_path = _resolve_face_landmarker_model_path()
            self.model_path = model_path
            if not model_path or not os.path.isfile(model_path):
                self.backend = "unavailable"
                self.last_error = f"FaceLandmarker model file not found at {model_path}"
                return

            options = mp_vision.FaceLandmarkerOptions(
                base_options=mp_python.BaseOptions(model_asset_path=model_path),
                running_mode=mp_vision.RunningMode.IMAGE,
                num_faces=1,
                min_face_detection_confidence=self.min_detection_confidence,
                min_face_presence_confidence=self.min_detection_confidence,
                min_tracking_confidence=self.min_tracking_confidence,
            )
            self._landmarker = mp_vision.FaceLandmarker.create_from_options(options)
            self.backend = "tasks"
            self.last_error = None
        except Exception as exc:
            self.backend = "unavailable"
            self.last_error = str(exc)
            self._landmarker = None

    @property
    def is_available(self):
        self._ensure_initialized()
        return self.backend in ("solutions", "tasks")

    def get_status(self):
        self._ensure_initialized()
        return {
            "available": self.backend in ("solutions", "tasks"),
            "backend": self.backend,
            "model_path": self.model_path,
            "last_error": self.last_error,
        }

    def detect_landmarks(self, bgr_frame):
        """
        Detects facial landmarks for the primary face in a BGR OpenCV frame.
        Returns a sequence of landmark objects with `.x`, `.y`, `.z` normalized [0..1] attributes,
        or None if no face is detected or the detector is unavailable.
        """
        if bgr_frame is None or bgr_frame.size == 0:
            return None

        self._ensure_initialized()
        if self.backend == "unavailable":
            return None

        rgb_frame = cv2.cvtColor(bgr_frame, cv2.COLOR_BGR2RGB)

        with self._lock:
            if self.backend == "solutions" and self._solutions_mesh is not None:
                results = self._solutions_mesh.process(rgb_frame)
                if results and results.multi_face_landmarks:
                    return results.multi_face_landmarks[0].landmark
                return None

            if self.backend == "tasks" and self._landmarker is not None:
                mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)
                results = self._landmarker.detect(mp_image)
                if results and results.face_landmarks:
                    return results.face_landmarks[0]
                return None

        return None

    def close(self):
        with self._lock:
            if self._solutions_mesh is not None:
                try:
                    self._solutions_mesh.close()
                except Exception:
                    pass
                self._solutions_mesh = None
            if self._landmarker is not None:
                try:
                    self._landmarker.close()
                except Exception:
                    pass
                self._landmarker = None
            self._initialized = False
            self.backend = "unavailable"


# Shared singleton instance to prevent repeated TFLite/XNNPACK model initialization
shared_face_mesh_provider = FaceMeshProvider()
