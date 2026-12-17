"""
EyeGuard AI: Screen Distance Detection Module
Uses OpenCV and MediaPipe Face Mesh / FaceLandmarker for real-time facial distance estimation.
"""

import cv2

from camera.face_mesh_provider import shared_face_mesh_provider


class DistanceDetector:
    def __init__(self, sensitivity_ratio=0.32, provider=None):
        """
        Initializes distance calibration parameters and binds to shared MediaPipe provider.
        :param sensitivity_ratio: Ratio of face bounding box height to camera frame height.
                                  Values above threshold indicate user is too close (< 50cm).
        :param provider: Optional FaceMeshProvider instance (defaults to shared singleton).
        """
        self.sensitivity_ratio = sensitivity_ratio
        self.provider = provider or shared_face_mesh_provider

        # Standard average human face height (~19-20 cm) and focal length constant
        self.KNOWN_FACE_HEIGHT_CM = 19.5
        self.FOCAL_LENGTH_PIXELS = 620.0  # Calibrated for standard 720p webcam

    def set_sensitivity(self, new_ratio):
        """Updates the distance threshold sensitivity."""
        self.sensitivity_ratio = max(0.20, min(0.50, float(new_ratio)))

    def process_frame(self, frame, landmarks=None):
        """
        Processes a single BGR image frame from webcam.
        Accepts optional pre-extracted `landmarks` to avoid duplicate model inference per frame.
        Returns:
            processed_frame: BGR frame with visual overlays (mesh/bounding box)
            metrics: Dictionary containing distance status, estimated cm, and warning flags.
        """
        if frame is None or frame.size == 0:
            return frame, {
                'face_detected': False,
                'status': 'no_face',
                'status_text': 'Invalid Frame',
                'estimated_distance_cm': 0.0,
                'face_ratio': 0.0,
                'warning': False,
                'color_bgr': (128, 128, 128),
            }

        if not self.provider.is_available:
            return frame, {
                'face_detected': False,
                'status': 'no_face',
                'status_text': 'No Face Detector',
                'estimated_distance_cm': 0.0,
                'face_ratio': 0.0,
                'warning': False,
                'color_bgr': (128, 128, 128),
            }

        h, w, _ = frame.shape
        if landmarks is None:
            landmarks = self.provider.detect_landmarks(frame)

        metrics = {
            'face_detected': False,
            'status': 'no_face',
            'status_text': 'No Face Detected',
            'estimated_distance_cm': 0.0,
            'face_ratio': 0.0,
            'warning': False,
            'color_bgr': (128, 128, 128),
        }

        if landmarks and len(landmarks) >= 468:
            metrics['face_detected'] = True

            x_coords = [lm.x * w for lm in landmarks]
            y_coords = [lm.y * h for lm in landmarks]

            min_x, max_x = max(0, int(min(x_coords))), min(w - 1, int(max(x_coords)))
            min_y, max_y = max(0, int(min(y_coords))), min(h - 1, int(max(y_coords)))

            face_height = max(1, max_y - min_y)
            face_ratio = face_height / float(h)
            metrics['face_ratio'] = round(face_ratio, 3)

            # Pinhole Camera Distance Approximation: D = (Face_Height_Real * Focal_Length) / Face_Height_Pixels
            estimated_distance = (self.KNOWN_FACE_HEIGHT_CM * self.FOCAL_LENGTH_PIXELS) / face_height
            metrics['estimated_distance_cm'] = round(estimated_distance, 1)

            # Unified 5-Zone Distance Classification:
            # < 45cm: TOO CLOSE | 45-50cm: CAUTION | 50-70cm: IDEAL | 70-85cm: FAR | > 85cm: TOO FAR
            if estimated_distance < 45.0:
                metrics['status'] = 'too_close'
                metrics['status_text'] = 'Too Close (< 45cm)'
                metrics['warning'] = True
                metrics['color_bgr'] = (0, 0, 255)
            elif estimated_distance < 50.0:
                metrics['status'] = 'caution'
                metrics['status_text'] = 'Caution (45 - 50cm)'
                metrics['warning'] = True
                metrics['color_bgr'] = (0, 165, 255)
            elif estimated_distance <= 70.0:
                metrics['status'] = 'ideal'
                metrics['status_text'] = 'Ideal (50 - 70cm)'
                metrics['warning'] = False
                metrics['color_bgr'] = (0, 220, 100)
            elif estimated_distance <= 85.0:
                metrics['status'] = 'far'
                metrics['status_text'] = 'Acceptable / Far (70 - 85cm)'
                metrics['warning'] = False
                metrics['color_bgr'] = (255, 200, 50)
            else:
                metrics['status'] = 'too_far'
                metrics['status_text'] = 'Too Far (> 85cm)'
                metrics['warning'] = True
                metrics['color_bgr'] = (0, 140, 255)

            # Draw sleek bounding box and HUD text
            cv2.rectangle(frame, (min_x, min_y), (max_x, max_y), metrics['color_bgr'], 2)

            banner_top = max(0, min_y - 35)
            overlay = frame.copy()
            cv2.rectangle(overlay, (min_x, banner_top), (max_x, min_y), metrics['color_bgr'], -1)
            cv2.addWeighted(overlay, 0.6, frame, 0.4, 0, frame)

            cv2.putText(
                frame,
                f"{metrics['status_text']} | ~{metrics['estimated_distance_cm']}cm",
                (min_x + 6, max(18, min_y - 10)),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.55,
                (255, 255, 255),
                2,
                cv2.LINE_AA,
            )

        return frame, metrics
