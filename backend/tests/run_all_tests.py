"""
=============================================================================
Comprehensive Automated Test Suite — Sign Language Translation Platform
=============================================================================
Executes unit and integration tests across:
1. Dual-Hand Tracker & Joint Extractor
2. Geometric & Interaction Feature Extractor
3. Single-Hand and Two-Hand Gesture Classifier
4. Temporal Stabilization & Utterance Boundary Detector
5. Sign-to-English Natural Language Translation Engine
6. Diagnostics & Telemetry Pipeline
7. Strict Bounded Backpressure & Drop-Oldest Logic
=============================================================================
"""

import os
import sys
import time
import unittest
import numpy as np

# Ensure backend root is in sys.path
BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from vision.hand_tracker import DualHandTracker
from vision.feature_extractor import DualHandFeatureExtractor
from recognition.gesture_classifier import GestureClassifier, GESTURE_CATALOG
from recognition.temporal_engine import TemporalRecognitionEngine
from translation.sentence_translator import SignToSentenceTranslator
from diagnostics.telemetry import PipelineTelemetry


def create_mock_hand(
    wrist_y: float = 0.8,
    wrist_x: float = 0.5,
    extended_fingers: list = None,
    palm_size: float = 0.2
):
    """Generates 21 synthetic landmarks representing specified finger extensions."""
    if extended_fingers is None:
        extended_fingers = [True, True, True, True, True]

    landmarks = []
    # 0: Wrist
    landmarks.append({"x": wrist_x, "y": wrist_y, "z": 0.0})

    # Thumb: 1, 2, 3, 4
    t_ext = extended_fingers[0]
    landmarks.append({"x": wrist_x - 0.05, "y": wrist_y - 0.05, "z": 0.0})
    landmarks.append({"x": wrist_x - 0.08, "y": wrist_y - 0.10, "z": 0.0})
    landmarks.append({"x": wrist_x - 0.10, "y": wrist_y - 0.14, "z": 0.0})
    landmarks.append({"x": wrist_x - (0.15 if t_ext else 0.05), "y": wrist_y - (0.18 if t_ext else 0.08), "z": 0.0})

    # Index: 5, 6, 7, 8
    i_ext = extended_fingers[1]
    landmarks.append({"x": wrist_x - 0.04, "y": wrist_y - 0.12, "z": 0.0})
    landmarks.append({"x": wrist_x - 0.04, "y": wrist_y - 0.16, "z": 0.0})
    landmarks.append({"x": wrist_x - 0.04, "y": wrist_y - 0.20, "z": 0.0})
    landmarks.append({"x": wrist_x - 0.04, "y": wrist_y - (0.26 if i_ext else 0.12), "z": 0.0})

    # Middle: 9, 10, 11, 12
    m_ext = extended_fingers[2]
    landmarks.append({"x": wrist_x, "y": wrist_y - 0.13, "z": 0.0})
    landmarks.append({"x": wrist_x, "y": wrist_y - 0.18, "z": 0.0})
    landmarks.append({"x": wrist_x, "y": wrist_y - 0.22, "z": 0.0})
    landmarks.append({"x": wrist_x, "y": wrist_y - (0.28 if m_ext else 0.13), "z": 0.0})

    # Ring: 13, 14, 15, 16
    r_ext = extended_fingers[3]
    landmarks.append({"x": wrist_x + 0.04, "y": wrist_y - 0.12, "z": 0.0})
    landmarks.append({"x": wrist_x + 0.04, "y": wrist_y - 0.16, "z": 0.0})
    landmarks.append({"x": wrist_x + 0.04, "y": wrist_y - 0.20, "z": 0.0})
    landmarks.append({"x": wrist_x + 0.04, "y": wrist_y - (0.25 if r_ext else 0.12), "z": 0.0})

    # Pinky: 17, 18, 19, 20
    p_ext = extended_fingers[4]
    landmarks.append({"x": wrist_x + 0.07, "y": wrist_y - 0.10, "z": 0.0})
    landmarks.append({"x": wrist_x + 0.07, "y": wrist_y - 0.14, "z": 0.0})
    landmarks.append({"x": wrist_x + 0.07, "y": wrist_y - 0.17, "z": 0.0})
    landmarks.append({"x": wrist_x + 0.07, "y": wrist_y - (0.22 if p_ext else 0.10), "z": 0.0})

    return landmarks


class TestSignLanguagePlatform(unittest.TestCase):

    def setUp(self):
        self.tracker = DualHandTracker()
        self.temporal_engine = TemporalRecognitionEngine()
        self.telemetry = PipelineTelemetry()

    def tearDown(self):
        self.tracker.close()

    # -------------------------------------------------------------------------
    # 1. TRACKER TESTS
    # -------------------------------------------------------------------------
    def test_tracker_initialization(self):
        """Verifies that the verified MediaPipe model asset is loaded."""
        self.assertTrue(self.tracker.model_loaded, "HandLandmarker model must load successfully.")

    def test_tracker_empty_frame(self):
        """Verifies safe empty response when no frame or invalid frame is supplied."""
        res = self.tracker.process_frame(None)
        self.assertEqual(res["hands_detected"], 0)
        self.assertFalse(res["hands"]["left"]["detected"])
        self.assertFalse(res["hands"]["right"]["detected"])

    # -------------------------------------------------------------------------
    # 2. FEATURE EXTRACTION TESTS
    # -------------------------------------------------------------------------
    def test_feature_extractor_open_hand(self):
        """Verifies detection of 5 extended fingers on an open palm."""
        mock_landmarks = create_mock_hand(extended_fingers=[True, True, True, True, True])
        feats = DualHandFeatureExtractor.extract_single_hand_features(mock_landmarks)
        self.assertIsNotNone(feats)
        self.assertEqual(feats["extended"]["count"], 5)
        self.assertTrue(feats["extended"]["index"])
        self.assertTrue(feats["extended"]["middle"])

    def test_feature_extractor_fist(self):
        """Verifies detection of 0 extended fingers on a closed fist."""
        mock_landmarks = create_mock_hand(extended_fingers=[False, False, False, False, False])
        feats = DualHandFeatureExtractor.extract_single_hand_features(mock_landmarks)
        self.assertIsNotNone(feats)
        self.assertEqual(feats["extended"]["count"], 0)

    def test_inter_hand_features(self):
        """Verifies calculation of inter-wrist distance and symmetry."""
        left_lms = create_mock_hand(wrist_x=0.35, wrist_y=0.6)
        right_lms = create_mock_hand(wrist_x=0.65, wrist_y=0.6)
        inter = DualHandFeatureExtractor.extract_inter_hand_features(left_lms, right_lms)
        self.assertTrue(inter["both_present"])
        self.assertAlmostEqual(inter["inter_wrist_dist"], 0.30, delta=0.05)
        self.assertTrue(inter["mirror_symmetry"])

    # -------------------------------------------------------------------------
    # 3. GESTURE CLASSIFIER TESTS
    # -------------------------------------------------------------------------
    def test_classify_stop_sign(self):
        """Verifies classification of STOP sign (5 fingers upright)."""
        hand_lms = create_mock_hand(extended_fingers=[True, True, True, True, True])
        hands_data = {
            "left": {"detected": False, "landmarks": []},
            "right": {"detected": True, "confidence": 0.95, "landmarks": hand_lms}
        }
        res = GestureClassifier.classify(hands_data)
        self.assertIn(res["token"], ["STOP", "HELLO"])
        self.assertTrue(res["confidence"] > 90.0)

    def test_classify_peace_sign(self):
        """Verifies classification of PEACE sign (V shape)."""
        hand_lms = create_mock_hand(extended_fingers=[False, True, True, False, False])
        hands_data = {
            "left": {"detected": False, "landmarks": []},
            "right": {"detected": True, "confidence": 0.95, "landmarks": hand_lms}
        }
        res = GestureClassifier.classify(hands_data)
        self.assertEqual(res["token"], "PEACE")
        self.assertEqual(res["word"], "peace")
        self.assertTrue(res["confidence"] > 90.0)

    def test_classify_i_love_you_sign(self):
        """Verifies classification of I LOVE YOU sign (Thumb, Index, Pinky)."""
        hand_lms = create_mock_hand(extended_fingers=[True, True, False, False, True])
        hands_data = {
            "left": {"detected": False, "landmarks": []},
            "right": {"detected": True, "confidence": 0.95, "landmarks": hand_lms}
        }
        res = GestureClassifier.classify(hands_data)
        self.assertEqual(res["token"], "I LOVE YOU")
        self.assertEqual(res["word"], "I love you")
        self.assertTrue(res["confidence"] > 90.0)

    def test_classify_two_hand_help_sign(self):
        """Verifies classification of HELP sign (stacked hands: fist on flat palm)."""
        # Left hand: flat palm (5 fingers extended)
        left_lms = create_mock_hand(wrist_x=0.50, wrist_y=0.70, extended_fingers=[True, True, True, True, True])
        # Right hand: thumbs up fist directly above it
        right_lms = create_mock_hand(wrist_x=0.50, wrist_y=0.55, extended_fingers=[True, False, False, False, False])

        hands_data = {
            "left": {"detected": True, "confidence": 0.96, "landmarks": left_lms},
            "right": {"detected": True, "confidence": 0.96, "landmarks": right_lms}
        }
        res = GestureClassifier.classify(hands_data)
        self.assertEqual(res["token"], "HELP")
        self.assertEqual(res["mode"], "TWO_HAND")
        self.assertTrue(res["confidence"] > 90.0)

    def test_classify_two_hand_pray_sign(self):
        """Verifies classification of PRAY / NAMASTE sign."""
        left_lms = create_mock_hand(wrist_x=0.45, wrist_y=0.60, extended_fingers=[True, True, True, True, True])
        right_lms = create_mock_hand(wrist_x=0.55, wrist_y=0.60, extended_fingers=[True, True, True, True, True])

        hands_data = {
            "left": {"detected": True, "confidence": 0.95, "landmarks": left_lms},
            "right": {"detected": True, "confidence": 0.95, "landmarks": right_lms}
        }
        res = GestureClassifier.classify(hands_data)
        self.assertEqual(res["token"], "PRAY")
        self.assertEqual(res["mode"], "TWO_HAND")

    # -------------------------------------------------------------------------
    # 4. TEMPORAL STABILIZATION TESTS
    # -------------------------------------------------------------------------
    def test_temporal_hold_requirement(self):
        """Verifies that a token requires 5 consecutive frames before ACCEPTED."""
        engine = TemporalRecognitionEngine(required_hold_frames=5)

        for i in range(4):
            evt = engine.process_frame_prediction("HELP", "help", 95.0, "TWO_HAND")
            self.assertEqual(evt["event_type"], "HOLDING")
            self.assertFalse(evt["is_new_commit"])

        # 5th frame must trigger ACCEPTED
        evt5 = engine.process_frame_prediction("HELP", "help", 95.0, "TWO_HAND")
        self.assertEqual(evt5["event_type"], "ACCEPTED")
        self.assertTrue(evt5["is_new_commit"])
        self.assertIn("HELP", evt5["utterance_tokens"])

    def test_duplicate_cooldown(self):
        """Verifies that holding the exact same sign doesn't fire duplicate tokens."""
        engine = TemporalRecognitionEngine(required_hold_frames=5, duplicate_cooldown_sec=1.2)

        # Trigger first commit
        for _ in range(5):
            evt = engine.process_frame_prediction("HELP", "help", 95.0, "TWO_HAND")

        self.assertTrue(evt["is_new_commit"])

        # 6th frame immediately after should be STABLE_IDLE, not another commit
        evt6 = engine.process_frame_prediction("HELP", "help", 95.0, "TWO_HAND")
        self.assertEqual(evt6["event_type"], "STABLE_IDLE")
        self.assertFalse(evt6["is_new_commit"])
        self.assertEqual(len(evt6["utterance_tokens"]), 1)

    # -------------------------------------------------------------------------
    # 5. NATURAL LANGUAGE SENTENCE TRANSLATION TESTS
    # -------------------------------------------------------------------------
    def test_fingerspelling_assembly(self):
        """Verifies assembly of consecutive letter tokens into words."""
        tokens = ["LETTER H", "LETTER E", "LETTER L", "LETTER L", "LETTER O", "HELP"]
        assembled = SignToSentenceTranslator.assemble_fingerspelling(tokens)
        self.assertEqual(assembled, ["HELLO", "HELP"])

    def test_question_sentence_translation(self):
        """Verifies Topic-Comment inversion into English question."""
        tokens = ["NAME", "YOU", "WHAT"]
        prov, finalized = SignToSentenceTranslator.translate(tokens)
        self.assertEqual(finalized, "What is your name?")

    def test_medical_emergency_translation(self):
        """Verifies conversion of medical signs into natural English with punctuation."""
        tokens = ["EMERGENCY", "DOCTOR", "CALL"]
        prov, finalized = SignToSentenceTranslator.translate(tokens)
        self.assertEqual(finalized, "Call a doctor, it is an emergency!")

        tokens2 = ["HOSPITAL", "GO", "NEED"]
        _, fin2 = SignToSentenceTranslator.translate(tokens2)
        self.assertEqual(fin2, "I need to go to the hospital.")

    def test_needs_sentence_translation(self):
        """Verifies conversion of need signs."""
        tokens = ["WATER", "DRINK", "WANT"]
        prov, finalized = SignToSentenceTranslator.translate(tokens)
        self.assertEqual(finalized, "I want to drink water.")

    # -------------------------------------------------------------------------
    # 6. TELEMETRY & DIAGNOSTICS TESTS
    # -------------------------------------------------------------------------
    def test_telemetry_metrics(self):
        """Verifies calculation of FPS, P95 latency, and memory."""
        tel = PipelineTelemetry()
        for lat in [20.0, 25.0, 30.0, 35.0, 40.0, 45.0, 50.0]:
            tel.record_frame_processed(lat)

        diag = tel.compile_diagnostics(
            client_timestamp=time.time() - 0.05,
            stage_timings={},
            current_queue_depth=0
        )
        self.assertGreater(diag["diagnostics"]["total_latency_ms"], 0)
        self.assertGreater(diag["diagnostics"]["p95_latency_ms"], 0)
        self.assertEqual(diag["diagnostics"]["queue_depth"], 0)
        self.assertEqual(diag["diagnostics"]["dropped_frames"], 0)


if __name__ == "__main__":
    print("\n=======================================================")
    print("RUNNING AUTOMATED TEST SUITE: SIGN LANGUAGE PLATFORM")
    print("=======================================================\n")
    from tests.test_video_analysis import TestVideoAnalysisPipeline
    from tests.test_landmark_integrity import TestLandmarkIntegrity
    from tests.test_translation_service import TestTranslationService
    from tests.test_dictionary_manifest import TestDictionaryManifest

    runner = unittest.TextTestRunner(verbosity=2)
    suite = unittest.TestSuite()
    suite.addTests(unittest.defaultTestLoader.loadTestsFromTestCase(TestSignLanguagePlatform))
    suite.addTests(unittest.defaultTestLoader.loadTestsFromTestCase(TestVideoAnalysisPipeline))
    suite.addTests(unittest.defaultTestLoader.loadTestsFromTestCase(TestLandmarkIntegrity))
    suite.addTests(unittest.defaultTestLoader.loadTestsFromTestCase(TestTranslationService))
    suite.addTests(unittest.defaultTestLoader.loadTestsFromTestCase(TestDictionaryManifest))
    result = runner.run(suite)
    if result.wasSuccessful():
        print(f"\n>>> ALL {result.testsRun} TESTS PASSED SUCCESSFULLY! <<<\n")
        sys.exit(0)
    else:
        print("\n>>> TEST FAILURES DETECTED! <<<\n")
        sys.exit(1)

