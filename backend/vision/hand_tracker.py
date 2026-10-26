"""
=============================================================================
MediaPipe Dual-Hand Tracker & Joint Extractor
=============================================================================
Initializes Google MediaPipe HandLandmarker Tasks with num_hands=2.
Performs simultaneous tracking of Left and Right hands, preserves handedness
identities, and returns canonical 3D normalized coordinates for all 42 joints.
=============================================================================
"""

import os
import base64
import time
import logging
from typing import Dict, List, Optional, Tuple, Any

import cv2
import numpy as np

try:
    import mediapipe as mp
    from mediapipe.tasks import python
    from mediapipe.tasks.python import vision
    MEDIAPIPE_AVAILABLE = True
except Exception as e:
    mp = None
    MEDIAPIPE_AVAILABLE = False

logger = logging.getLogger("HandTracker")

# 21 MediaPipe hand landmark connection pairs for rendering
HAND_CONNECTIONS = [
    (0, 1), (1, 2), (2, 3), (3, 4),        # Thumb
    (0, 5), (5, 6), (6, 7), (7, 8),        # Index
    (5, 9), (9, 10), (10, 11), (11, 12),   # Middle
    (9, 13), (13, 14), (14, 15), (15, 16), # Ring
    (13, 17), (17, 18), (18, 19), (19, 20),# Pinky
    (0, 17)                                # Palm base
]


class DualHandTracker:
    """
    Tracks up to two hands concurrently using Google MediaPipe HandLandmarker.
    Maintains clean separation of Left and Right hands.
    """

    def __init__(self, model_path: Optional[str] = None):
        self.detector = None
        self.model_loaded = False
        self._init_detector(model_path)

    def _init_detector(self, model_path: Optional[str] = None):
        if not MEDIAPIPE_AVAILABLE:
            logger.error("MediaPipe is not installed in the environment.")
            return

        if model_path is None:
            # Resolve relative to backend/models/hand_landmarker.task
            base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
            model_path = os.path.join(base_dir, "models", "hand_landmarker.task")

        if not os.path.exists(model_path):
            # Fallback path if running from root
            alt_path = os.path.join("backend", "models", "hand_landmarker.task")
            if os.path.exists(alt_path):
                model_path = alt_path
            else:
                logger.error(f"MediaPipe model asset not found at {model_path}")
                return

        try:
            base_options = python.BaseOptions(model_asset_path=model_path)
            options = vision.HandLandmarkerOptions(
                base_options=base_options,
                num_hands=2,
                min_hand_detection_confidence=0.55,
                min_tracking_confidence=0.50
            )
            self.detector = vision.HandLandmarker.create_from_options(options)
            self.model_loaded = True
            logger.info("MediaPipe HandLandmarker initialized successfully for 2 hands.")
        except Exception as e:
            logger.error(f"Failed to initialize MediaPipe HandLandmarker: {e}")
            self.model_loaded = False

    @staticmethod
    def decode_base64_image(base64_str: str) -> Optional[np.ndarray]:
        """Converts base64 image payload to OpenCV BGR array."""
        try:
            if "," in base64_str:
                base64_str = base64_str.split(",", 1)[1]
            img_bytes = base64.b64decode(base64_str)
            nparr = np.frombuffer(img_bytes, np.uint8)
            img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            return img
        except Exception as e:
            logger.warning(f"Error decoding base64 image: {e}")
            return None

    def process_frame(
        self,
        image_input: Any,
        mirror_horizontal: bool = True
    ) -> Dict[str, Any]:
        """
        Processes a BGR numpy array or base64 string.
        Returns:
            {
                "hands_detected": int (0, 1, or 2),
                "hands": {
                    "left": {"detected": bool, "confidence": float, "landmarks": [...]},
                    "right": {"detected": bool, "confidence": float, "landmarks": [...]}
                },
                "latency_ms": float
            }
        """
        t_start = time.perf_counter()

        if isinstance(image_input, str):
            bgr_frame = self.decode_base64_image(image_input)
        elif isinstance(image_input, np.ndarray):
            bgr_frame = image_input
        else:
            bgr_frame = None

        empty_result = {
            "hands_detected": 0,
            "hands": {
                "left": {"detected": False, "confidence": 0.0, "landmarks": []},
                "right": {"detected": False, "confidence": 0.0, "landmarks": []}
            },
            "latency_ms": (time.perf_counter() - t_start) * 1000.0,
            "error": "No valid frame"
        }

        if bgr_frame is None or not self.model_loaded or self.detector is None:
            return empty_result

        # Optional horizontal mirroring so the camera behaves like a natural mirror
        if mirror_horizontal:
            bgr_frame = cv2.flip(bgr_frame, 1)

        # Convert BGR to RGB for MediaPipe
        rgb_frame = cv2.cvtColor(bgr_frame, cv2.COLOR_BGR2RGB)
        mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)

        try:
            detection_result = self.detector.detect(mp_image)
        except Exception as e:
            logger.error(f"Inference error in HandLandmarker: {e}")
            empty_result["latency_ms"] = (time.perf_counter() - t_start) * 1000.0
            empty_result["error"] = str(e)
            return empty_result

        t_detect = (time.perf_counter() - t_start) * 1000.0

        left_hand_data = {"detected": False, "confidence": 0.0, "landmarks": []}
        right_hand_data = {"detected": False, "confidence": 0.0, "landmarks": []}

        num_found = len(detection_result.hand_landmarks) if detection_result.hand_landmarks else 0

        if num_found > 0:
            for idx, hand_lms in enumerate(detection_result.hand_landmarks):
                # Retrieve handedness if available
                handedness_label = "Right"  # default
                hand_conf = 0.85
                if detection_result.handedness and idx < len(detection_result.handedness):
                    categories = detection_result.handedness[idx]
                    if categories and len(categories) > 0:
                        handedness_label = categories[0].category_name
                        hand_conf = float(categories[0].score)

                # If mirror_horizontal was applied, invert handedness to reflect user's perspective
                if mirror_horizontal:
                    # In a mirrored selfie feed, MediaPipe's "Left" hand corresponds to user's Left hand
                    # MediaPipe labels relative to image space, so mirror inverts perception
                    display_side = "left" if handedness_label.lower() == "left" else "right"
                else:
                    display_side = "left" if handedness_label.lower() == "left" else "right"

                # Extract 21 landmarks
                points = []
                for lm in hand_lms:
                    points.append({
                        "x": float(lm.x),
                        "y": float(lm.y),
                        "z": float(lm.z)
                    })

                target = left_hand_data if display_side == "left" else right_hand_data
                # If target already filled, assign to the other if empty
                if target["detected"]:
                    other = right_hand_data if display_side == "left" else left_hand_data
                    other["detected"] = True
                    other["confidence"] = hand_conf
                    other["landmarks"] = points
                else:
                    target["detected"] = True
                    target["confidence"] = hand_conf
                    target["landmarks"] = points

        actual_count = (1 if left_hand_data["detected"] else 0) + (1 if right_hand_data["detected"] else 0)

        return {
            "hands_detected": actual_count,
            "hands": {
                "left": left_hand_data,
                "right": right_hand_data
            },
            "latency_ms": t_detect,
            "error": None
        }

    def close(self):
        """Releases underlying MediaPipe detector."""
        if self.detector is not None:
            try:
                self.detector.close()
            except Exception:
                pass
            self.detector = None
            self.model_loaded = False
