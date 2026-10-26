"""
=============================================================================
Diagnostics & Telemetry Monitor
=============================================================================
Measures high-resolution latencies across all 9 pipeline stages:
1. Capture
2. Preprocessing
3. Hand Tracking
4. Feature Extraction
5. Temporal Recognition
6. Sequence Decoding
7. Sentence Translation
8. Sentence Finalization
9. Speech Playback
Maintains rolling FPS, frame age, queue depth, dropped frames, and memory consumption.
=============================================================================
"""

import time
import os
from collections import deque
from typing import Dict, List, Optional, Any

try:
    import psutil
    PSUTIL_AVAILABLE = True
except ImportError:
    PSUTIL_AVAILABLE = False


class PipelineTelemetry:
    """
    High-precision performance diagnostics monitor for the translation pipeline.
    """

    def __init__(self, fps_window: int = 30):
        self.fps_window = fps_window
        self.frame_timestamps: deque = deque(maxlen=fps_window)
        self.latencies: deque = deque(maxlen=fps_window)
        
        self.total_frames_received: int = 0
        self.total_frames_processed: int = 0
        self.dropped_frames: int = 0
        self.queue_depth: int = 0

        self.process = psutil.Process(os.getpid()) if PSUTIL_AVAILABLE else None

    def record_frame_received(self):
        """Called when a client frame is ingested."""
        self.total_frames_received += 1

    def record_frame_dropped(self):
        """Called when a frame is dropped due to bounded buffer backpressure."""
        self.dropped_frames += 1

    def record_frame_processed(self, total_latency_ms: float):
        """Called when end-to-end frame processing completes."""
        now = time.perf_counter()
        self.frame_timestamps.append(now)
        self.latencies.append(total_latency_ms)
        self.total_frames_processed += 1

    def get_fps(self) -> float:
        """Calculates current processing frames per second."""
        if len(self.frame_timestamps) < 2:
            return 0.0
        duration = self.frame_timestamps[-1] - self.frame_timestamps[0]
        if duration <= 0.0:
            return 0.0
        return (len(self.frame_timestamps) - 1) / duration

    def get_p95_latency(self) -> float:
        """Returns 95th percentile latency in milliseconds."""
        if not self.latencies:
            return 0.0
        sorted_lats = sorted(self.latencies)
        idx = int(0.95 * len(sorted_lats))
        return sorted_lats[min(idx, len(sorted_lats) - 1)]

    def get_system_metrics(self) -> Dict[str, float]:
        """Returns CPU usage and memory RSS in MB."""
        cpu_percent = 0.0
        memory_mb = 0.0
        if self.process is not None:
            try:
                cpu_percent = self.process.cpu_percent(interval=None)
                memory_mb = self.process.memory_info().rss / (1024.0 * 1024.0)
            except Exception:
                pass
        return {"cpu_percent": round(cpu_percent, 1), "memory_mb": round(memory_mb, 1)}

    def compile_diagnostics(
        self,
        client_timestamp: Optional[float],
        stage_timings: Dict[str, Dict[str, Any]],
        current_queue_depth: int = 0
    ) -> Dict[str, Any]:
        """
        Compiles the full diagnostics and stage status payload.
        """
        now = time.time()
        frame_age_ms = 0.0
        if client_timestamp and client_timestamp > 0:
            # Client sent epoch timestamp in seconds
            frame_age_ms = max(0.0, (now - client_timestamp) * 1000.0)

        sys_metrics = self.get_system_metrics()
        fps = round(self.get_fps(), 1)
        avg_lat = round(sum(self.latencies) / len(self.latencies), 1) if self.latencies else 0.0

        return {
            "pipeline_stages": stage_timings,
            "diagnostics": {
                "fps_processing": fps,
                "total_latency_ms": avg_lat,
                "p95_latency_ms": round(self.get_p95_latency(), 1),
                "frame_age_ms": round(frame_age_ms, 1),
                "queue_depth": current_queue_depth,
                "dropped_frames": self.dropped_frames,
                "frames_processed": self.total_frames_processed,
                "cpu_percent": sys_metrics["cpu_percent"],
                "memory_mb": sys_metrics["memory_mb"]
            }
        }
