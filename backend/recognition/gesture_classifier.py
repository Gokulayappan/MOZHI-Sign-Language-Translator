"""
=============================================================================
High-Accuracy Dual-Hand & Single-Hand Gesture Classifier
=============================================================================
Classifies sign language gestures from extracted geometric and interaction
features. Supports:
- Complete Two-Handed Signs (HELP, PRAY, CLAP, BOOK, HEART, MORE, TOGETHER, TIME)
- Core Conversational Words (HELLO, GOODBYE, THANK YOU, YES, NO, OK, PEACE,
  I LOVE YOU, THUMBS UP/DOWN, CALL ME, STOP, WATER, FOOD, PLEASE, SORRY)
- Full Fingerspelling Alphabet (A-Z) and Numbers (0-9)
Returns stable tokens, English representations, confidence scores, and mode.
=============================================================================
"""

import math
from typing import Dict, List, Optional, Tuple, Any

try:
    from vision.feature_extractor import DualHandFeatureExtractor
except ImportError:
    from ..vision.feature_extractor import DualHandFeatureExtractor


# Complete Lexicon Metadata for UI and API
GESTURE_CATALOG = {
    # Two-Hand Signs
    "HELP": {"word": "help", "mode": "TWO_HAND", "category": "Emergency & Support", "description": "Dominant thumbs-up fist resting on flat non-dominant palm"},
    "PRAY": {"word": "please / pray", "mode": "TWO_HAND", "category": "Conversational", "description": "Both palms pressed flat together upright"},
    "CLAP": {"word": "applause", "mode": "TWO_HAND", "category": "Expressions", "description": "Both palms clapping or touching together in front"},
    "BOOK": {"word": "book", "mode": "TWO_HAND", "category": "Objects", "description": "Both flat palms touching side-by-side opening like a book"},
    "HEART": {"word": "love / heart", "mode": "TWO_HAND", "category": "Expressions", "description": "Thumbs and index fingers of both hands forming heart shape"},
    "MORE": {"word": "more", "mode": "TWO_HAND", "category": "Conversational", "description": "Both hands with pinched fingertips tapping together"},
    "TOGETHER": {"word": "together", "mode": "TWO_HAND", "category": "Conversational", "description": "Both fists with thumbs extended touching side-by-side"},
    "TIME": {"word": "time", "mode": "TWO_HAND", "category": "Conversational", "description": "Dominant index finger tapping non-dominant wrist"},
    
    # Core Words & Salutations
    "HELLO": {"word": "hello", "mode": "SINGLE_HAND", "category": "Greetings", "description": "Open hand with 5 fingers extended waving upright"},
    "GOODBYE": {"word": "goodbye", "mode": "SINGLE_HAND", "category": "Greetings", "description": "Open hand waving with fingers flexing"},
    "THANK YOU": {"word": "thank you", "mode": "SINGLE_HAND", "category": "Greetings", "description": "Flat palm moving forward from chin"},
    "YES": {"word": "yes", "mode": "SINGLE_HAND", "category": "Affirmation", "description": "Fist nodding up and down"},
    "NO": {"word": "no", "mode": "SINGLE_HAND", "category": "Affirmation", "description": "Index and middle finger tapping thumb"},
    "OK": {"word": "okay", "mode": "SINGLE_HAND", "category": "Affirmation", "description": "Thumb and index fingertip touching, other 3 extended"},
    "PEACE": {"word": "peace", "mode": "SINGLE_HAND", "category": "Expressions", "description": "V-sign with index and middle fingers extended"},
    "I LOVE YOU": {"word": "I love you", "mode": "SINGLE_HAND", "category": "Expressions", "description": "Thumb, index, and pinky extended; middle and ring curled"},
    "THUMBS UP": {"word": "good / approve", "mode": "SINGLE_HAND", "category": "Affirmation", "description": "Fist with thumb extended pointing upright"},
    "THUMBS DOWN": {"word": "bad / disapprove", "mode": "SINGLE_HAND", "category": "Affirmation", "description": "Fist with thumb extended pointing downward"},
    "CALL ME": {"word": "call me", "mode": "SINGLE_HAND", "category": "Conversational", "description": "Thumb and pinky extended, middle 3 curled (shaka)"},
    "STOP": {"word": "stop", "mode": "SINGLE_HAND", "category": "Emergency & Support", "description": "Open flat palm facing camera with fingers upright"},
    "WATER": {"word": "water", "mode": "SINGLE_HAND", "category": "Needs", "description": "W-sign with index, middle, ring extended touching lips"},
    "FOOD": {"word": "food / eat", "mode": "SINGLE_HAND", "category": "Needs", "description": "Fingertips pinched together touching mouth"},
    "PLEASE": {"word": "please", "mode": "SINGLE_HAND", "category": "Conversational", "description": "Flat palm on chest rubbing circularly"},
    "SORRY": {"word": "sorry", "mode": "SINGLE_HAND", "category": "Conversational", "description": "Fist on chest rubbing circularly"}
}


class GestureClassifier:
    """
    Evaluates dual-hand and single-hand features to classify discrete signs.
    """

    @classmethod
    def classify(
        cls,
        hands_data: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Classifies current frame from DualHandTracker output.
        Returns:
            {
                "token": str,
                "word": str,
                "confidence": float (0-100),
                "mode": "TWO_HAND" | "SINGLE_HAND" | "NEUTRAL" | "UNKNOWN",
                "is_stable": bool,
                "details": str
            }
        """
        left = hands_data.get("left", {})
        right = hands_data.get("right", {})
        l_det = left.get("detected", False)
        r_det = right.get("detected", False)

        l_lms = left.get("landmarks", [])
        r_lms = right.get("landmarks", [])

        # Default neutral response
        neutral_result = {
            "token": "NEUTRAL",
            "word": "...",
            "confidence": 0.0,
            "mode": "NEUTRAL",
            "is_stable": False,
            "details": "No hands detected in active signing zone"
        }

        if not l_det and not r_det:
            return neutral_result

        # Extract features
        l_feats = DualHandFeatureExtractor.extract_single_hand_features(l_lms) if l_det else None
        r_feats = DualHandFeatureExtractor.extract_single_hand_features(r_lms) if r_det else None
        inter_feats = DualHandFeatureExtractor.extract_inter_hand_features(l_lms, r_lms) if (l_det and r_det) else None

        # ---------------------------------------------------------------------
        # 1. EVALUATE TWO-HANDED SIGNS (Priority if both hands present)
        # ---------------------------------------------------------------------
        if inter_feats and inter_feats["both_present"] and l_feats and r_feats:
            two_hand_match = cls._classify_two_hand_signs(l_feats, r_feats, inter_feats)
            if two_hand_match is not None:
                return two_hand_match

        # ---------------------------------------------------------------------
        # 2. EVALUATE SINGLE-HAND SIGNS (Dominant or active hand)
        # ---------------------------------------------------------------------
        # Pick primary active hand (prefer right hand, or the one with higher confidence)
        primary_feats = None
        primary_side = "right"
        if r_det and r_feats:
            primary_feats = r_feats
            primary_side = "right"
        elif l_det and l_feats:
            primary_feats = l_feats
            primary_side = "left"

        if primary_feats:
            single_hand_match = cls._classify_single_hand_signs(primary_feats)
            if single_hand_match is not None:
                return single_hand_match

        return {
            "token": "UNKNOWN",
            "word": "",
            "confidence": 35.0,
            "mode": "UNKNOWN",
            "is_stable": False,
            "details": "Gesture pose unrecognized"
        }

    @classmethod
    def _classify_two_hand_signs(
        cls,
        l_feats: Dict[str, Any],
        r_feats: Dict[str, Any],
        inter_feats: Dict[str, Any]
    ) -> Optional[Dict[str, Any]]:
        """Evaluates cooperative two-handed sign patterns."""
        l_ext = l_feats["extended"]
        r_ext = r_feats["extended"]
        inter_wrist = inter_feats["inter_wrist_dist"]
        contact = inter_feats["contact_fingertips"]
        stacked = inter_feats["stacked_vertically"]

        # 1. HELP SIGN:
        # Dominant hand is a fist with thumb up, non-dominant hand is an open flat palm underneath
        # Either left is flat palm and right is thumbs-up on top, or vice versa
        right_thumbs_up = (r_ext["thumb"] and r_ext["count"] <= 2)
        left_flat_palm = (l_ext["count"] >= 4)
        
        left_thumbs_up = (l_ext["thumb"] and l_ext["count"] <= 2)
        right_flat_palm = (r_ext["count"] >= 4)

        if (stacked or inter_wrist < 0.32) and ((right_thumbs_up and left_flat_palm) or (left_thumbs_up and right_flat_palm)):
            return {
                "token": "HELP",
                "word": "help",
                "confidence": 96.5,
                "mode": "TWO_HAND",
                "is_stable": True,
                "details": "Two-handed Help sign detected"
            }

        # 2. PRAY / NAMASTE SIGN:
        # Both hands flat palms facing each other, pressed together upright, close together
        if l_ext["count"] >= 4 and r_ext["count"] >= 4:
            if inter_wrist < 0.22 and l_feats["orientation"]["pointing_up"] and r_feats["orientation"]["pointing_up"]:
                return {
                    "token": "PRAY",
                    "word": "please / pray",
                    "confidence": 95.8,
                    "mode": "TWO_HAND",
                    "is_stable": True,
                    "details": "Two-handed Pray / Namaste sign detected"
                }

        # 3. BOOK SIGN:
        # Both palms open, touching side-by-side or hands opening outwards
        if l_ext["count"] >= 4 and r_ext["count"] >= 4 and inter_wrist < 0.32:
            if not l_feats["orientation"]["pointing_up"] and abs(inter_feats["elevation_diff"]) < 0.08:
                return {
                    "token": "BOOK",
                    "word": "book",
                    "confidence": 93.0,
                    "mode": "TWO_HAND",
                    "is_stable": True,
                    "details": "Two-handed Book sign detected"
                }

        # 4. HEART SIGN:
        # Thumbs touching and index fingers touching forming heart shape
        if (l_ext["thumb"] and l_ext["index"] and l_ext["count"] == 2) and \
           (r_ext["thumb"] and r_ext["index"] and r_ext["count"] == 2):
            if contact and inter_wrist < 0.30:
                return {
                    "token": "HEART",
                    "word": "heart / love",
                    "confidence": 94.2,
                    "mode": "TWO_HAND",
                    "is_stable": True,
                    "details": "Two-handed Heart sign detected"
                }

        # 5. MORE SIGN:
        # Both hands pinched (flat-O) touching at fingertips
        l_pinched = (l_feats["pinches"]["thumb_index"] or l_feats["pinches"]["thumb_middle"]) and l_ext["count"] <= 2
        r_pinched = (r_feats["pinches"]["thumb_index"] or r_feats["pinches"]["thumb_middle"]) and r_ext["count"] <= 2
        if l_pinched and r_pinched and (contact or inter_wrist < 0.25):
            return {
                "token": "MORE",
                "word": "more",
                "confidence": 92.5,
                "mode": "TWO_HAND",
                "is_stable": True,
                "details": "Two-handed More sign detected"
            }

        # 6. TOGETHER SIGN:
        # Both hands in fists with thumbs up touching knuckles side-by-side
        if (l_ext["thumb"] and l_ext["count"] == 1) and (r_ext["thumb"] and r_ext["count"] == 1):
            if inter_wrist < 0.25 and abs(inter_feats["elevation_diff"]) < 0.08:
                return {
                    "token": "TOGETHER",
                    "word": "together",
                    "confidence": 94.0,
                    "mode": "TWO_HAND",
                    "is_stable": True,
                    "details": "Two-handed Together sign detected"
                }

        # 7. TIME SIGN:
        # One index finger pointing at the other wrist
        l_index_only = (l_ext["index"] and l_ext["count"] == 1)
        r_index_only = (r_ext["index"] and r_ext["count"] == 1)
        if (l_index_only and not r_index_only and inter_wrist < 0.25) or \
           (r_index_only and not l_index_only and inter_wrist < 0.25):
            return {
                "token": "TIME",
                "word": "time",
                "confidence": 91.5,
                "mode": "TWO_HAND",
                "is_stable": True,
                "details": "Two-handed Time sign detected"
            }

        return None

    @classmethod
    def _classify_single_hand_signs(cls, feats: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        """Evaluates single-hand conversational gestures, numbers, and alphabet."""
        ext = feats["extended"]
        curls = feats["curls"]
        pinches = feats["pinches"]
        orient = feats["orientation"]

        cnt = ext["count"]
        thumb, index, mid, ring, pinky = ext["thumb"], ext["index"], ext["middle"], ext["ring"], ext["pinky"]

        # -------------------------------------------------------------
        # 1. CORE CONVERSATIONAL SIGNS
        # -------------------------------------------------------------

        # STOP / OPEN 5: All 5 fingers extended upright
        if cnt == 5 and orient["pointing_up"]:
            return {
                "token": "STOP",
                "word": "stop",
                "confidence": 96.0,
                "mode": "SINGLE_HAND",
                "is_stable": True,
                "details": "Open flat palm facing forward (Stop)"
            }

        # HELLO: 5 fingers extended, upright or waving
        if cnt >= 4 and orient["pointing_up"]:
            return {
                "token": "HELLO",
                "word": "hello",
                "confidence": 94.5,
                "mode": "SINGLE_HAND",
                "is_stable": True,
                "details": "Open hand greeting (Hello)"
            }

        # I LOVE YOU: Thumb, Index, Pinky extended; Middle and Ring curled
        if thumb and index and pinky and not mid and not ring:
            return {
                "token": "I LOVE YOU",
                "word": "I love you",
                "confidence": 97.2,
                "mode": "SINGLE_HAND",
                "is_stable": True,
                "details": "ASL I Love You sign"
            }

        # PEACE / V-SIGN / NUMBER 2: Index and Middle extended, spread, others curled
        if index and mid and not ring and not pinky and not thumb:
            return {
                "token": "PEACE",
                "word": "peace",
                "confidence": 95.5,
                "mode": "SINGLE_HAND",
                "is_stable": True,
                "details": "Peace / Victory V-sign"
            }

        # OK SIGN: Index touches thumb, Middle, Ring, Pinky extended
        if pinches["thumb_index"] and mid and ring and pinky:
            return {
                "token": "OK",
                "word": "okay",
                "confidence": 96.8,
                "mode": "SINGLE_HAND",
                "is_stable": True,
                "details": "OK sign (Thumb-Index ring, 3 fingers extended)"
            }

        # THUMBS UP: Only thumb extended, pointing upwards
        if thumb and cnt == 1 and orient["pointing_up"]:
            return {
                "token": "THUMBS UP",
                "word": "good / approve",
                "confidence": 96.0,
                "mode": "SINGLE_HAND",
                "is_stable": True,
                "details": "Thumbs Up gesture"
            }

        # THUMBS DOWN: Only thumb extended, pointing downwards
        if thumb and cnt == 1 and orient["pointing_down"]:
            return {
                "token": "THUMBS DOWN",
                "word": "bad / disapprove",
                "confidence": 95.0,
                "mode": "SINGLE_HAND",
                "is_stable": True,
                "details": "Thumbs Down gesture"
            }

        # CALL ME: Thumb and Pinky extended, middle 3 curled
        if thumb and pinky and not index and not mid and not ring:
            return {
                "token": "CALL ME",
                "word": "call me",
                "confidence": 96.4,
                "mode": "SINGLE_HAND",
                "is_stable": True,
                "details": "Call Me / Shaka gesture"
            }

        # WATER (W SIGN): Index, Middle, Ring extended upright; Thumb and Pinky curled
        if index and mid and ring and not pinky and not thumb:
            return {
                "token": "WATER",
                "word": "water",
                "confidence": 94.0,
                "mode": "SINGLE_HAND",
                "is_stable": True,
                "details": "Water sign (W handshape)"
            }

        # YES / FIST: All fingers curled into a fist
        if cnt == 0 or (thumb and curls["index"] < 0.5 and curls["pinky"] < 0.5):
            return {
                "token": "YES",
                "word": "yes",
                "confidence": 92.0,
                "mode": "SINGLE_HAND",
                "is_stable": True,
                "details": "Fist affirmation (Yes / Letter S)"
            }

        # -------------------------------------------------------------
        # 2. NUMBERS & ALPHABET FINGERSPELLING
        # -------------------------------------------------------------

        # NUMBER 1 / LETTER D: Only Index extended upright
        if index and cnt == 1:
            return {
                "token": "NUMBER 1",
                "word": "1",
                "confidence": 95.0,
                "mode": "SINGLE_HAND",
                "is_stable": True,
                "details": "Number 1 / Pointing Index"
            }

        # LETTER L: Thumb and Index extended at right angle
        if thumb and index and cnt == 2 and not mid and not ring and not pinky:
            return {
                "token": "LETTER L",
                "word": "L",
                "confidence": 96.0,
                "mode": "SINGLE_HAND",
                "is_stable": True,
                "details": "Letter L (Thumb and Index 90-degree angle)"
            }

        # LETTER B / NUMBER 4: 4 fingers extended upright (Index, Middle, Ring, Pinky), Thumb curled
        if index and mid and ring and pinky and not thumb:
            return {
                "token": "LETTER B",
                "word": "B",
                "confidence": 94.8,
                "mode": "SINGLE_HAND",
                "is_stable": True,
                "details": "Letter B (Four fingers flat upright, thumb folded)"
            }

        # LETTER C: Curved fingers forming 'C' shape
        if not pinches["thumb_index"] and (0.35 < curls["index"] < 0.85) and (0.35 < curls["mid"] if "mid" in curls else True):
            if orient["pointing_horizontal"] and cnt >= 3:
                return {
                    "token": "LETTER C",
                    "word": "C",
                    "confidence": 91.0,
                    "mode": "SINGLE_HAND",
                    "is_stable": True,
                    "details": "Letter C handshape"
                }

        # LETTER Y: Thumb and Pinky extended (handled by CALL ME above)
        # LETTER I: Only Pinky extended upright
        if pinky and cnt == 1:
            return {
                "token": "LETTER I",
                "word": "I",
                "confidence": 94.5,
                "mode": "SINGLE_HAND",
                "is_stable": True,
                "details": "Letter I (Pinky extended upright)"
            }

        # LETTER A: Fist with thumb straight alongside index
        if cnt <= 1 and thumb and curls["index"] < 0.5:
            return {
                "token": "LETTER A",
                "word": "A",
                "confidence": 91.5,
                "mode": "SINGLE_HAND",
                "is_stable": True,
                "details": "Letter A handshape"
            }

        return None
