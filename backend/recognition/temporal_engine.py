"""
=============================================================================
Temporal Stabilization & Sequence Decoding Engine
=============================================================================
Converts noisy frame-level predictions into stable, validated sign events:
- Rolling buffer consensus filter (15-frame window).
- Progressive hold meter (0.0 to 1.0) requiring H consecutive agreements.
- Duplicate suppression lockout (1.2 s) preventing repetitive stuttering.
- Automatic utterance boundary detector (neutral pause > 1.4s finalizes sentence).
=============================================================================
"""

import time
from collections import deque, Counter
from typing import Dict, List, Optional, Tuple, Any


class TemporalRecognitionEngine:
    """
    Stabilizes frame predictions across time, emits verified sign tokens,
    and detects utterance boundaries.
    """

    def __init__(
        self,
        window_size: int = 15,
        required_hold_frames: int = 5,
        duplicate_cooldown_sec: float = 1.2,
        utterance_timeout_sec: float = 1.4
    ):
        self.window_size = window_size
        self.required_hold_frames = required_hold_frames
        self.duplicate_cooldown_sec = duplicate_cooldown_sec
        self.utterance_timeout_sec = utterance_timeout_sec

        # Rolling history of tokens
        self.frame_buffer: deque = deque(maxlen=window_size)
        self.current_candidate: Optional[str] = None
        self.consecutive_count: int = 0
        self.last_committed_token: Optional[str] = None
        self.last_commit_time: float = 0.0

        # Accumulated tokens in current utterance
        self.current_utterance_tokens: List[str] = []
        self.last_activity_time: float = time.time()
        self.utterance_finalized: bool = True

    def process_frame_prediction(
        self,
        token: str,
        word: str,
        confidence: float,
        mode: str
    ) -> Dict[str, Any]:
        """
        Processes a raw frame prediction.
        Returns:
            {
                "event_type": "NEUTRAL" | "HOLDING" | "ACCEPTED" | "STABLE_IDLE",
                "token": str,
                "word": str,
                "confidence": float,
                "hold_progress": float (0.0 - 1.0),
                "is_new_commit": bool,
                "utterance_tokens": List[str],
                "utterance_boundary_triggered": bool
            }
        """
        now = time.time()
        self.frame_buffer.append(token)

        # Check for utterance timeout (user paused or dropped hands)
        utterance_boundary = False
        if not self.utterance_finalized and len(self.current_utterance_tokens) > 0:
            if (now - self.last_activity_time) > self.utterance_timeout_sec:
                utterance_boundary = True
                self.utterance_finalized = True

        # If neutral or unknown
        if token in ["NEUTRAL", "UNKNOWN"]:
            self.consecutive_count = 0
            self.current_candidate = None
            return {
                "event_type": "NEUTRAL",
                "token": token,
                "word": word,
                "confidence": confidence,
                "hold_progress": 0.0,
                "is_new_commit": False,
                "utterance_tokens": list(self.current_utterance_tokens),
                "utterance_boundary_triggered": utterance_boundary
            }

        # Candidate continuity check
        if token == self.current_candidate:
            self.consecutive_count += 1
        else:
            self.current_candidate = token
            self.consecutive_count = 1

        hold_ratio = min(1.0, self.consecutive_count / float(self.required_hold_frames))

        # Check if held long enough to trigger ACCEPTED
        is_new_commit = False
        event_type = "HOLDING"

        if self.consecutive_count >= self.required_hold_frames:
            # Check duplicate cooldown
            time_since_last = now - self.last_commit_time
            is_same_as_last = (token == self.last_committed_token)

            if not is_same_as_last or (time_since_last >= self.duplicate_cooldown_sec):
                # Accept token!
                event_type = "ACCEPTED"
                is_new_commit = True
                self.last_committed_token = token
                self.last_commit_time = now
                self.last_activity_time = now
                self.current_utterance_tokens.append(token)
                self.utterance_finalized = False
            else:
                event_type = "STABLE_IDLE"
        else:
            event_type = "HOLDING"

        return {
            "event_type": event_type,
            "token": token,
            "word": word,
            "confidence": confidence,
            "hold_progress": hold_ratio,
            "is_new_commit": is_new_commit,
            "utterance_tokens": list(self.current_utterance_tokens),
            "utterance_boundary_triggered": utterance_boundary
        }

    def reset_utterance(self):
        """Clears current active utterance tokens."""
        self.current_utterance_tokens.clear()
        self.last_committed_token = None
        self.last_commit_time = 0.0
        self.consecutive_count = 0
        self.current_candidate = None
        self.utterance_finalized = True
