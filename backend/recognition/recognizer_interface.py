"""
=============================================================================
Model-Agnostic Sign Recognition Interface & Contract
=============================================================================
Defines standard interfaces for sign language gesture and sequence recognition,
allowing geometric rule-based classifiers and deep sequence neural networks
(ST-GCN, Transformer, BiLSTM) to be interchanged transparently.
=============================================================================
"""

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple, Any


@dataclass
class RecognitionResult:
    """Standardized prediction packet emitted by any sign recognizer."""
    token: str                                 # Canonical sign token (e.g. "HELP", "WATER")
    word: str                                  # Display word representation
    confidence: float                          # Metric score in range [0.0, 1.0]
    mode: str                                  # "TWO_HAND" | "SINGLE_HAND" | "NEUTRAL"
    details: str                               # Qualitative evidence or geometry explanation
    model_version: str = "mozhi-biometric-v2"
    missing_hand_mask: Tuple[bool, bool] = (False, False)  # (left_missing, right_missing)
    raw_feature_vector: Optional[List[float]] = None        # Canonical 126-dim padded feature vector


class BaseSignRecognizer(ABC):
    """Abstract base class for all sign language recognizers."""

    @abstractmethod
    def recognize(
        self,
        hands_data: Dict[str, Any],
        temporal_buffer: Optional[List[Any]] = None
    ) -> RecognitionResult:
        """
        Processes tracked hand landmarks and optional temporal context to
        produce a normalized RecognitionResult.
        """
        pass

    @abstractmethod
    def get_supported_classes(self) -> List[str]:
        """Returns list of canonical gloss IDs supported by this model."""
        pass

    @abstractmethod
    def get_model_info(self) -> Dict[str, Any]:
        """Returns metadata regarding model type, parameters, and training provenance."""
        pass
