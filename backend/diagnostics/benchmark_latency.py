"""
=============================================================================
End-to-End Pipeline Latency & Throughput Benchmark
=============================================================================
Executes a repeatable benchmark against real and synthetic fixtures, measuring:
1. MediaPipe Dual-Hand Tracking Latency
2. Geometric Feature Extraction Latency
3. Biometric & Gesture Classification Latency
4. Temporal Stabilization & Event Decoding Latency
5. Deterministic Translation Latency
6. Mock LLM Translation Latency
7. End-to-End Pipeline Throughput (FPS), Mean, Median (P50), and P95 Latency.
=============================================================================
"""

import os
import sys
import time
import numpy as np
from typing import Dict, List, Any

# Ensure backend root is in sys.path
BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from vision.hand_tracker import DualHandTracker
from vision.feature_extractor import DualHandFeatureExtractor
from recognition.gesture_classifier import GestureClassifier
from recognition.biometric_recognizer import BiometricGeometricRecognizer
from recognition.temporal_engine import TemporalRecognitionEngine
from translation.translation_service import TranslationService, MockTranslationProvider, DeterministicTranslationProvider


def generate_synthetic_rgb_frame(width: int = 640, height: int = 480) -> np.ndarray:
    """Generates a standard 640x480 uint8 RGB image with gradient pattern."""
    frame = np.zeros((height, width, 3), dtype=np.uint8)
    # Background gradient
    frame[:, :, 0] = np.linspace(30, 80, width, dtype=np.uint8)
    frame[:, :, 1] = np.linspace(40, 90, height, dtype=np.uint8)[:, None]
    frame[:, :, 2] = 50
    return frame


def create_mock_hand_landmarks(wrist_x: float = 0.5, wrist_y: float = 0.6) -> List[Dict[str, float]]:
    """Generates 21 synthetic landmarks representing an extended hand."""
    landmarks = []
    for i in range(21):
        landmarks.append({
            "x": wrist_x + (i * 0.008),
            "y": wrist_y - (i * 0.015),
            "z": 0.005 * (i % 3)
        })
    return landmarks


def run_benchmark(iterations: int = 60) -> Dict[str, Any]:
    print(f"\n[BENCHMARK] Initializing benchmark pipeline ({iterations} sample iterations)...")

    tracker = DualHandTracker()
    biometric_recognizer = BiometricGeometricRecognizer()
    temporal_engine = TemporalRecognitionEngine(required_hold_frames=5)
    trans_service = TranslationService.get_instance()
    det_provider = DeterministicTranslationProvider()
    mock_provider = MockTranslationProvider()

    synthetic_frame = generate_synthetic_rgb_frame(640, 480)
    left_lms = create_mock_hand_landmarks(wrist_x=0.35, wrist_y=0.6)
    right_lms = create_mock_hand_landmarks(wrist_x=0.65, wrist_y=0.6)

    hands_data = {
        "left": {"detected": True, "confidence": 0.95, "landmarks": left_lms},
        "right": {"detected": True, "confidence": 0.95, "landmarks": right_lms}
    }

    # Warmup
    print("[BENCHMARK] Warming up inference engines...")
    for _ in range(5):
        tracker.process_frame(synthetic_frame)
        DualHandFeatureExtractor.extract_single_hand_features(left_lms)
        GestureClassifier.classify(hands_data)
        biometric_recognizer.recognize(hands_data)
        det_provider.translate(["HELP", "PLEASE"])
        mock_provider.translate(["HELP", "PLEASE"])

    # Latency storage
    latencies: Dict[str, List[float]] = {
        "tracking_ms": [],
        "feature_extraction_ms": [],
        "classification_ms": [],
        "biometric_recognizer_ms": [],
        "temporal_decoding_ms": [],
        "deterministic_translation_ms": [],
        "mock_llm_translation_ms": [],
        "end_to_end_frame_ms": []
    }

    print(f"[BENCHMARK] Executing {iterations} measured iterations...")
    total_start = time.perf_counter()

    for i in range(iterations):
        t0 = time.perf_counter()

        # 1. Tracker Latency
        s_track = time.perf_counter()
        tracker_res = tracker.process_frame(synthetic_frame)
        e_track = time.perf_counter()
        latencies["tracking_ms"].append((e_track - s_track) * 1000.0)

        # 2. Feature Extraction Latency
        s_feat = time.perf_counter()
        feats_left = DualHandFeatureExtractor.extract_single_hand_features(left_lms)
        feats_right = DualHandFeatureExtractor.extract_single_hand_features(right_lms)
        feats_inter = DualHandFeatureExtractor.extract_inter_hand_features(left_lms, right_lms)
        e_feat = time.perf_counter()
        latencies["feature_extraction_ms"].append((e_feat - s_feat) * 1000.0)

        # 3. Gesture Classification Latency
        s_class = time.perf_counter()
        class_res = GestureClassifier.classify(hands_data)
        e_class = time.perf_counter()
        latencies["classification_ms"].append((e_class - s_class) * 1000.0)

        # 4. Biometric Recognizer Latency
        s_bio = time.perf_counter()
        bio_res = biometric_recognizer.recognize(hands_data)
        e_bio = time.perf_counter()
        latencies["biometric_recognizer_ms"].append((e_bio - s_bio) * 1000.0)

        # 5. Temporal Engine Latency
        s_temp = time.perf_counter()
        evt = temporal_engine.process_frame_prediction("HELP", "help", 95.0, "TWO_HAND")
        e_temp = time.perf_counter()
        latencies["temporal_decoding_ms"].append((e_temp - s_temp) * 1000.0)

        t_end = time.perf_counter()
        latencies["end_to_end_frame_ms"].append((t_end - t0) * 1000.0)

        # 6. Periodic Translation Latency (sample every 5 frames)
        if i % 5 == 0:
            s_det = time.perf_counter()
            det_res = det_provider.translate(["NAME", "YOU", "WHAT"])
            e_det = time.perf_counter()
            latencies["deterministic_translation_ms"].append((e_det - s_det) * 1000.0)

            s_mock = time.perf_counter()
            mock_res = mock_provider.translate(["EMERGENCY", "DOCTOR", "CALL"])
            e_mock = time.perf_counter()
            latencies["mock_llm_translation_ms"].append((e_mock - s_mock) * 1000.0)

    total_duration = time.perf_counter() - total_start
    overall_fps = iterations / total_duration

    # Compute statistics
    stats: Dict[str, Dict[str, float]] = {}
    for stage, lats in latencies.items():
        arr = np.array(lats)
        stats[stage] = {
            "mean": float(np.mean(arr)),
            "median": float(np.median(arr)),
            "p95": float(np.percentile(arr, 95)),
            "min": float(np.min(arr)),
            "max": float(np.max(arr))
        }

    tracker.close()

    return {
        "iterations": iterations,
        "total_duration_sec": total_duration,
        "effective_fps": overall_fps,
        "stats": stats
    }


def print_markdown_report(results: Dict[str, Any]):
    print("\n" + "=" * 78)
    print("           BENCHMARK RESULTS & LATENCY PROFILE REPORT")
    print("=" * 78)
    print(f"Total Iterations: {results['iterations']}")
    print(f"Elapsed Time:     {results['total_duration_sec']:.2f} s")
    print(f"Effective Frame Throughput: {results['effective_fps']:.1f} FPS")
    print("-" * 78)
    print(f"{'Pipeline Stage':<32} | {'Mean (ms)':<9} | {'Median (ms)':<11} | {'P95 (ms)':<9}")
    print("-" * 78)
    for stage, metrics in results["stats"].items():
        stage_name = stage.replace("_", " ").replace("ms", "").strip().title()
        print(f"{stage_name:<32} | {metrics['mean']:>9.3f} | {metrics['median']:>11.3f} | {metrics['p95']:>9.3f}")
    print("=" * 78 + "\n")


if __name__ == "__main__":
    results = run_benchmark(iterations=60)
    print_markdown_report(results)
