"""
=============================================================================
Unit Tests for Dual-Hand Landmark Integrity & Missing-Hand Padding
=============================================================================
Validates:
1. Synthetic dual-hand landmark generation.
2. Canonical 126-dimensional vectorization (Left 63 + Right 63).
3. Missing-hand mask accuracy when left, right, or both hands are absent.
4. BiometricGeometricRecognizer prediction contract compliance.
=============================================================================
"""

import os
import sys
import unittest

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from recognition.biometric_recognizer import BiometricGeometricRecognizer
from recognition.recognizer_interface import RecognitionResult


def create_synthetic_hand_landmarks(wrist_x: float = 0.5, wrist_y: float = 0.5):
    """Creates a valid 21-joint landmark structure."""
    landmarks = []
    for i in range(21):
        landmarks.append({
            "x": wrist_x + (i * 0.01),
            "y": wrist_y - (i * 0.02),
            "z": 0.01 * (i % 3)
        })
    return landmarks


class TestLandmarkIntegrity(unittest.TestCase):

    def setUp(self):
        self.recognizer = BiometricGeometricRecognizer()

    def test_canonical_vector_both_hands(self):
        """When both hands are present, produces 126 features and mask (False, False)."""
        left_lms = create_synthetic_hand_landmarks(wrist_x=0.3, wrist_y=0.6)
        right_lms = create_synthetic_hand_landmarks(wrist_x=0.7, wrist_y=0.6)

        hands_data = {
            "left": {"detected": True, "confidence": 0.95, "landmarks": left_lms},
            "right": {"detected": True, "confidence": 0.95, "landmarks": right_lms}
        }

        vector, mask = self.recognizer._extract_padded_landmarks(hands_data)
        self.assertEqual(len(vector), 126)
        self.assertEqual(mask, (False, False))
        # Left wrist x
        self.assertAlmostEqual(vector[0], 0.3, places=2)
        # Right wrist x at offset 63
        self.assertAlmostEqual(vector[63], 0.7, places=2)

    def test_canonical_vector_left_only(self):
        """When right hand is missing, pads right 63 dimensions with 0.0 and flags mask (False, True)."""
        left_lms = create_synthetic_hand_landmarks(wrist_x=0.3, wrist_y=0.6)

        hands_data = {
            "left": {"detected": True, "confidence": 0.92, "landmarks": left_lms},
            "right": {"detected": False, "confidence": 0.0, "landmarks": []}
        }

        vector, mask = self.recognizer._extract_padded_landmarks(hands_data)
        self.assertEqual(len(vector), 126)
        self.assertEqual(mask, (False, True))
        # Right side (indices 63 to 125) must be strictly 0.0
        self.assertEqual(vector[63:], [0.0] * 63)

    def test_canonical_vector_right_only(self):
        """When left hand is missing, pads left 63 dimensions with 0.0 and flags mask (True, False)."""
        right_lms = create_synthetic_hand_landmarks(wrist_x=0.7, wrist_y=0.6)

        hands_data = {
            "left": {"detected": False, "confidence": 0.0, "landmarks": []},
            "right": {"detected": True, "confidence": 0.92, "landmarks": right_lms}
        }

        vector, mask = self.recognizer._extract_padded_landmarks(hands_data)
        self.assertEqual(len(vector), 126)
        self.assertEqual(mask, (True, False))
        # Left side (indices 0 to 62) must be strictly 0.0
        self.assertEqual(vector[:63], [0.0] * 63)

    def test_recognizer_output_contract(self):
        """Ensures BiometricGeometricRecognizer returns valid RecognitionResult with valid confidence."""
        hands_data = {
            "left": {"detected": False, "landmarks": []},
            "right": {"detected": False, "landmarks": []}
        }
        res = self.recognizer.recognize(hands_data)
        self.assertIsInstance(res, RecognitionResult)
        self.assertEqual(res.token, "NEUTRAL")
        self.assertEqual(res.mode, "NEUTRAL")
        self.assertEqual(len(res.raw_feature_vector), 126)
        self.assertTrue(0.0 <= res.confidence <= 1.0)


if __name__ == "__main__":
    unittest.main()
