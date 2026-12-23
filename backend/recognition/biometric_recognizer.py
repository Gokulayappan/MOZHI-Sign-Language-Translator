"""
=============================================================================
Biometric Geometric Sign Recognizer Implementation
=============================================================================
Concretely implements BaseSignRecognizer using dual-hand 42-joint spatial
and interaction geometry with missing-hand masking and fixed-dimension padding.
=============================================================================
"""

import os
import sys
from typing import Dict, List, Optional, Tuple, Any

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from recognition.recognizer_interface import BaseSignRecognizer, RecognitionResult
from recognition.gesture_classifier import GestureClassifier, GESTURE_CATALOG


class BiometricGeometricRecognizer(BaseSignRecognizer):
    """
    Real-time recognizer operating on dual-hand 3D landmarks, finger extension
    vectors, and bilateral interaction metrics.
    """

    def __init__(self, model_version: str = "mozhi-biometric-v2.1"):
        self.model_version = model_version
        self._supported_classes = list(GESTURE_CATALOG.keys())

    def _extract_padded_landmarks(
        self,
        hands_data: Dict[str, Any]
    ) -> Tuple[List[float], Tuple[bool, bool]]:
        """
        Builds a canonical 126-dimensional landmark vector [Left 63 + Right 63].
        Applies zero-padding and returns a missing-hand mask tuple: (left_missing, right_missing).
        """
        left = hands_data.get("left", {})
        right = hands_data.get("right", {})

        left_detected = bool(left.get("detected", False))
        right_detected = bool(right.get("detected", False))

        left_vector: List[float] = []
        if left_detected and left.get("landmarks"):
            for lm in left["landmarks"][:21]:
                left_vector.extend([float(lm.get("x", 0.0)), float(lm.get("y", 0.0)), float(lm.get("z", 0.0))])
        if len(left_vector) < 63:
            left_vector = left_vector + [0.0] * (63 - len(left_vector))

        right_vector: List[float] = []
        if right_detected and right.get("landmarks"):
            for lm in right["landmarks"][:21]:
                right_vector.extend([float(lm.get("x", 0.0)), float(lm.get("y", 0.0)), float(lm.get("z", 0.0))])
        if len(right_vector) < 63:
            right_vector = right_vector + [0.0] * (63 - len(right_vector))

        canonical_126 = left_vector + right_vector
        mask = (not left_detected, not right_detected)
        return canonical_126, mask

    def recognize(
        self,
        hands_data: Dict[str, Any],
        temporal_buffer: Optional[List[Any]] = None
    ) -> RecognitionResult:
        """
        Classifies current dual-hand frame using biometric interaction logic.
        """
        feature_vector, missing_mask = self._extract_padded_landmarks(hands_data)
        cls_output = GestureClassifier.classify(hands_data)

        # Scale confidence from percentage [0-100] or float [0-1] to float in [0.0, 1.0]
        raw_conf = cls_output.get("confidence", 0.0)
        conf_float = raw_conf / 100.0 if raw_conf > 1.0 else raw_conf
        conf_float = max(0.0, min(1.0, round(conf_float, 2)))

        return RecognitionResult(
            token=cls_output.get("token", "NEUTRAL"),
            word=cls_output.get("word", ""),
            confidence=conf_float,
            mode=cls_output.get("mode", "NEUTRAL"),
            details=cls_output.get("details", ""),
            model_version=self.model_version,
            missing_hand_mask=missing_mask,
            raw_feature_vector=feature_vector
        )

    def get_supported_classes(self) -> List[str]:
        return self._supported_classes

    def get_model_info(self) -> Dict[str, Any]:
        return {
            "name": "Biometric Geometric Dual-Hand Recognizer",
            "version": self.model_version,
            "architecture": "Deterministic Spatial Graph & Biometric Heuristic",
            "feature_dim": 126,
            "hands_supported": 2,
            "total_classes": len(self._supported_classes),
            "latency_ms": 1.2,
            "provenance": "Engineered for zero-lag CPU execution with MediaPipe Tasks"
        }
