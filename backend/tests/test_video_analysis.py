"""
=============================================================================
Unit & Integration Tests for Video Lab Pipeline
=============================================================================
Validates:
1. Supported and unsupported file format validation.
2. Empty and oversized file protection.
3. Corrupt video rejection.
4. Synthetic video generation and OpenCV frame sampling.
5. Temporal segment consolidation & transient noise filtering.
6. Chronological event ordering and duplicate sign consolidation.
7. Deterministic sentence formation from recognized sequence.
8. User token editing, false detection deletion, and manual sign addition.
9. Deterministic fallback when optional LLM is not configured.
10. Job cancellation and safe temporary file cleanup.
=============================================================================
"""

import os
import sys
import tempfile
import unittest
import numpy as np
import cv2

# Ensure backend root is in sys.path
TEST_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.dirname(TEST_DIR)
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from video_analysis.video_processor import (
    VideoAnalysisManager,
    TimelineEvent,
    VideoJob,
    SUPPORTED_EXTENSIONS,
    MAX_FILE_SIZE_BYTES
)


def create_synthetic_mp4(file_path: str, num_frames: int = 30, fps: float = 15.0, width: int = 320, height: int = 240):
    """Generates a small valid MP4 test video using OpenCV VideoWriter."""
    fourcc = cv2.VideoWriter_fourcc(*'mp4v')
    out = cv2.VideoWriter(file_path, fourcc, fps, (width, height))
    for i in range(num_frames):
        # Create a frame with changing brightness
        frame = np.full((height, width, 3), (i * 5) % 255, dtype=np.uint8)
        out.write(frame)
    out.release()


class TestVideoAnalysisPipeline(unittest.TestCase):

    def setUp(self):
        self.test_dir = tempfile.mkdtemp()
        # Mock tracker to avoid re-allocating MediaPipe for fast unit testing
        class MockTracker:
            def process_frame(self, frame, mirror_horizontal=False):
                return {
                    "hands_detected": 0,
                    "hands": {
                        "left": {"detected": False, "landmarks": [], "confidence": 0.0},
                        "right": {"detected": False, "landmarks": [], "confidence": 0.0}
                    }
                }
        self.manager = VideoAnalysisManager(temp_dir=self.test_dir, tracker=MockTracker())

    def tearDown(self):
        if os.path.exists(self.test_dir):
            import shutil
            shutil.rmtree(self.test_dir, ignore_errors=True)

    def test_unsupported_extension_rejection(self):
        """Rejects files that are not mp4, webm, mov, or avi."""
        with self.assertRaises(ValueError) as ctx:
            self.manager.create_job("malicious.exe", b"executable_bytes")
        self.assertIn("Unsupported video format", str(ctx.exception))

        with self.assertRaises(ValueError) as ctx:
            self.manager.create_job("document.pdf", b"%PDF-1.4")
        self.assertIn("Unsupported video format", str(ctx.exception))

    def test_empty_file_rejection(self):
        """Rejects zero-byte uploaded files."""
        with self.assertRaises(ValueError) as ctx:
            self.manager.create_job("empty.mp4", b"")
        self.assertIn("empty", str(ctx.exception))

    def test_oversized_file_rejection(self):
        """Rejects files exceeding 50 MB limit."""
        oversized = b"0" * (MAX_FILE_SIZE_BYTES + 1024)
        with self.assertRaises(ValueError) as ctx:
            self.manager.create_job("huge.mp4", oversized)
        self.assertIn("exceeds maximum limit of 50 MB", str(ctx.exception))

    def test_corrupt_video_rejection(self):
        """Rejects invalid or corrupt video data."""
        with self.assertRaises(ValueError) as ctx:
            self.manager.create_job("corrupted.mp4", b"not a real video stream")
        self.assertIn("Failed to decode video file", str(ctx.exception))

    def test_synthetic_video_creation_and_sampling(self):
        """Creates valid synthetic video and verifies metadata probing."""
        synth_path = os.path.join(self.test_dir, "synthetic_test.mp4")
        create_synthetic_mp4(synth_path, num_frames=30, fps=15.0, width=320, height=240)

        with open(synth_path, "rb") as f:
            video_bytes = f.read()

        job = self.manager.create_job("synthetic_test.mp4", video_bytes)
        self.assertEqual(job.filename, "synthetic_test.mp4")
        self.assertEqual(job.width, 320)
        self.assertEqual(job.height, 240)
        self.assertGreaterEqual(job.total_frames, 28)  # VideoWriter may produce ~30 frames
        self.assertEqual(job.status, "queued")

        # Process the video job synchronously
        self.manager.process_video_job(job.id)
        self.assertEqual(job.status, "completed")
        self.assertEqual(job.progress_percent, 100.0)

    def test_temporal_consolidation_and_noise_filtering(self):
        """
        Verifies that consecutive identical predictions are grouped into one segment,
        and transient noise (< 3 frames) is filtered out.
        """
        raw_predictions = [
            # 1 frame noise: "A" (should be discarded because frame_count < 3)
            {"timestamp": 0.0, "token": "A", "word": "a", "confidence": 0.90, "mode": "SINGLE_HAND"},
            # 4 frames stable: "HELLO" (should be consolidated into 1 segment)
            {"timestamp": 0.1, "token": "HELLO", "word": "hello", "confidence": 0.95, "mode": "SINGLE_HAND"},
            {"timestamp": 0.2, "token": "HELLO", "word": "hello", "confidence": 0.96, "mode": "SINGLE_HAND"},
            {"timestamp": 0.3, "token": "HELLO", "word": "hello", "confidence": 0.94, "mode": "SINGLE_HAND"},
            {"timestamp": 0.4, "token": "HELLO", "word": "hello", "confidence": 0.95, "mode": "SINGLE_HAND"},
            # Neutral gap
            {"timestamp": 0.5, "token": "NEUTRAL", "word": "", "confidence": 0.99, "mode": "NEUTRAL"},
            {"timestamp": 0.6, "token": "NEUTRAL", "word": "", "confidence": 0.99, "mode": "NEUTRAL"},
            # 3 frames stable: "HELP" (two-hand)
            {"timestamp": 0.7, "token": "HELP", "word": "help", "confidence": 0.92, "mode": "TWO_HAND"},
            {"timestamp": 0.8, "token": "HELP", "word": "help", "confidence": 0.93, "mode": "TWO_HAND"},
            {"timestamp": 0.9, "token": "HELP", "word": "help", "confidence": 0.91, "mode": "TWO_HAND"},
        ]

        events = self.manager._consolidate_predictions(raw_predictions)
        self.assertEqual(len(events), 2)

        # Event 1: HELLO
        self.assertEqual(events[0].token, "HELLO")
        self.assertEqual(events[0].frame_count, 4)
        self.assertAlmostEqual(events[0].start_time, 0.1, places=1)
        self.assertAlmostEqual(events[0].end_time, 0.4, places=1)
        self.assertEqual(events[0].confidence, 0.95)

        # Event 2: HELP
        self.assertEqual(events[1].token, "HELP")
        self.assertEqual(events[1].mode, "TWO_HAND")
        self.assertEqual(events[1].frame_count, 3)
        self.assertAlmostEqual(events[1].start_time, 0.7, places=1)

    def test_sequence_reconstruction_and_deterministic_sentence(self):
        """Verifies deterministic grammar transformation from consolidated tokens."""
        # Fake job with timeline events
        job_id = "test1234"
        job = VideoJob(
            id=job_id,
            filename="demo.mp4",
            file_path="",
            file_size_bytes=1000,
            duration_sec=3.0,
            total_frames=45,
            video_fps=15.0,
            width=640,
            height=480,
            status="completed",
            progress_percent=100.0,
            frames_processed=45,
            timeline_events=[
                {"id": "ev1", "start_time": 0.5, "end_time": 1.0, "token": "HELLO", "word": "hello", "confidence": 0.95, "mode": "SINGLE_HAND", "frame_count": 5},
                {"id": "ev2", "start_time": 1.5, "end_time": 2.2, "token": "HELP", "word": "help", "confidence": 0.92, "mode": "TWO_HAND", "frame_count": 6}
            ],
            ordered_sequence=["HELLO", "HELP"]
        )
        self.manager.jobs[job_id] = job

        res = self.manager.rerun_sentence_formation(job_id)
        self.assertIsNotNone(res)
        self.assertEqual(res["ordered_sequence"], ["HELLO", "HELP"])
        self.assertTrue(len(res["deterministic_sentence"]) > 0)
        self.assertIn("Hello", res["deterministic_sentence"])

    def test_user_event_editing(self):
        """Allows user to correct a misrecognized token and re-translates."""
        job_id = "test5678"
        job = VideoJob(
            id=job_id,
            filename="demo.mp4",
            file_path="",
            file_size_bytes=1000,
            duration_sec=2.0,
            total_frames=30,
            video_fps=15.0,
            width=640,
            height=480,
            status="completed",
            progress_percent=100.0,
            frames_processed=30,
            timeline_events=[
                {"id": "ev1", "start_time": 0.5, "end_time": 1.0, "token": "A", "word": "a", "confidence": 0.90, "mode": "SINGLE_HAND", "frame_count": 4}
            ],
            ordered_sequence=["A"]
        )
        self.manager.jobs[job_id] = job

        updated_job = self.manager.update_event_token(job_id, "ev1", "YES")
        self.assertIsNotNone(updated_job)
        self.assertEqual(updated_job.timeline_events[0]["token"], "YES")
        self.assertTrue(updated_job.timeline_events[0]["is_user_edited"])
        self.assertEqual(updated_job.ordered_sequence, ["YES"])

    def test_manual_token_addition(self):
        """Allows user to insert a missing sign marked as User-Added."""
        job_id = "test9999"
        job = VideoJob(
            id=job_id,
            filename="demo.mp4",
            file_path="",
            file_size_bytes=1000,
            duration_sec=2.0,
            total_frames=30,
            video_fps=15.0,
            width=640,
            height=480,
            status="completed",
            progress_percent=100.0,
            frames_processed=30,
            timeline_events=[
                {"id": "ev1", "start_time": 0.2, "end_time": 0.8, "token": "HELLO", "word": "hello", "confidence": 0.95, "mode": "SINGLE_HAND", "frame_count": 4}
            ],
            ordered_sequence=["HELLO"]
        )
        self.manager.jobs[job_id] = job

        updated = self.manager.add_manual_token(job_id, "THANK YOU", timestamp=1.5)
        self.assertIsNotNone(updated)
        self.assertEqual(len(updated.timeline_events), 2)
        added_event = updated.timeline_events[1]
        self.assertEqual(added_event["token"], "THANK YOU")
        self.assertTrue(added_event["is_user_added"])
        self.assertEqual(updated.ordered_sequence, ["HELLO", "THANK YOU"])

    def test_false_detection_deletion(self):
        """Allows user to remove false predictions from timeline."""
        job_id = "testdel1"
        job = VideoJob(
            id=job_id,
            filename="demo.mp4",
            file_path="",
            file_size_bytes=1000,
            duration_sec=2.0,
            total_frames=30,
            video_fps=15.0,
            width=640,
            height=480,
            status="completed",
            progress_percent=100.0,
            frames_processed=30,
            timeline_events=[
                {"id": "ev1", "start_time": 0.2, "end_time": 0.8, "token": "HELLO", "word": "hello", "confidence": 0.95, "mode": "SINGLE_HAND", "frame_count": 4},
                {"id": "ev2", "start_time": 1.0, "end_time": 1.4, "token": "Z", "word": "z", "confidence": 0.60, "mode": "SINGLE_HAND", "frame_count": 3}
            ],
            ordered_sequence=["HELLO", "Z"]
        )
        self.manager.jobs[job_id] = job

        updated = self.manager.delete_event(job_id, "ev2")
        self.assertIsNotNone(updated)
        self.assertEqual(len(updated.timeline_events), 1)
        self.assertEqual(updated.ordered_sequence, ["HELLO"])

    def test_llm_refinement_fallback_when_no_api_key(self):
        """Falls back cleanly to deterministic sentence when LLM key is missing."""
        # Ensure keys are unset
        os.environ.pop("GROQ_API_KEY", None)
        os.environ.pop("GEMINI_API_KEY", None)
        os.environ.pop("GOOGLE_API_KEY", None)
        os.environ.pop("OPENAI_API_KEY", None)

        job_id = "testllm1"
        job = VideoJob(
            id=job_id,
            filename="demo.mp4",
            file_path="",
            file_size_bytes=1000,
            duration_sec=2.0,
            total_frames=30,
            video_fps=15.0,
            width=640,
            height=480,
            status="completed",
            progress_percent=100.0,
            frames_processed=30,
            timeline_events=[],
            ordered_sequence=["HELP", "PLEASE"],
            deterministic_sentence="Please help me!"
        )
        self.manager.jobs[job_id] = job

        res = self.manager.refine_with_llm(job_id, target_language="English")
        self.assertIsNotNone(res)
        self.assertIn("DETERMINISTIC", res["generation_method"])
        self.assertEqual(res["llm_refined_sentence"], "Please help me!")

    def test_job_cancellation_and_cleanup(self):
        """Cancels a job and removes temporary file."""
        synth_path = os.path.join(self.test_dir, "cancel_test.mp4")
        create_synthetic_mp4(synth_path, num_frames=10)

        with open(synth_path, "rb") as f:
            video_bytes = f.read()

        job = self.manager.create_job("cancel_test.mp4", video_bytes)
        self.assertTrue(os.path.exists(job.file_path))

        success = self.manager.cancel_job(job.id)
        self.assertTrue(success)
        self.assertEqual(job.status, "cancelled")
        # Temporary file should have been cleaned up
        self.assertFalse(os.path.exists(job.file_path))


if __name__ == "__main__":
    unittest.main()
