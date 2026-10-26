"""
=============================================================================
Dual-Hand Geometric & Interaction Feature Extractor
=============================================================================
Computes scale-invariant biometric features from 3D hand landmarks:
- Individual finger extension, curl, and pinch states.
- 3D palm coordinate framing and orientation angles.
- Inter-hand interaction features: inter-wrist distance, relative elevation,
  fingertip contact, palm facing orientation, and bilateral symmetry.
=============================================================================
"""

import math
from typing import Dict, List, Optional, Tuple, Any


class DualHandFeatureExtractor:
    """
    Extracts geometric and interaction features from detected hand landmarks.
    """

    @staticmethod
    def dist_2d(p1: Dict[str, float], p2: Dict[str, float]) -> float:
        """Euclidean distance in 2D camera plane."""
        return math.hypot(p1["x"] - p2["x"], p1["y"] - p2["y"])

    @staticmethod
    def dist_3d(p1: Dict[str, float], p2: Dict[str, float]) -> float:
        """3D Euclidean distance incorporating relative depth z."""
        dx = p1["x"] - p2["x"]
        dy = p1["y"] - p2["y"]
        dz = p1.get("z", 0.0) - p2.get("z", 0.0)
        return math.sqrt(dx * dx + dy * dy + dz * dz)

    @classmethod
    def extract_single_hand_features(cls, landmarks: List[Dict[str, float]]) -> Optional[Dict[str, Any]]:
        """
        Calculates finger extensions, pinches, and pose angles for 1 hand (21 landmarks).
        """
        if not landmarks or len(landmarks) < 21:
            return None

        # Key anatomical joints
        wrist = landmarks[0]
        thumb_cmc, thumb_mcp, thumb_ip, thumb_tip = landmarks[1], landmarks[2], landmarks[3], landmarks[4]
        index_mcp, index_pip, index_dip, index_tip = landmarks[5], landmarks[6], landmarks[7], landmarks[8]
        mid_mcp, mid_pip, mid_dip, mid_tip = landmarks[9], landmarks[10], landmarks[11], landmarks[12]
        ring_mcp, ring_pip, ring_dip, ring_tip = landmarks[13], landmarks[14], landmarks[15], landmarks[16]
        pinky_mcp, pinky_pip, pinky_dip, pinky_tip = landmarks[17], landmarks[18], landmarks[19], landmarks[20]

        # Palm scale metric: distance from wrist to middle MCP
        palm_size = cls.dist_2d(wrist, mid_mcp)
        if palm_size < 0.001:
            palm_size = 0.001

        # Palm center reference
        palm_center = {
            "x": (wrist["x"] + mid_mcp["x"]) * 0.5,
            "y": (wrist["y"] + mid_mcp["y"]) * 0.5,
            "z": (wrist.get("z", 0.0) + mid_mcp.get("z", 0.0)) * 0.5
        }

        # Extension evaluation: compare distance from wrist to tip vs wrist to PIP
        # If tip is significantly further from wrist than PIP is, finger is extended
        index_ext = cls.dist_2d(wrist, index_tip) > (cls.dist_2d(wrist, index_pip) * 1.15)
        middle_ext = cls.dist_2d(wrist, mid_tip) > (cls.dist_2d(wrist, mid_pip) * 1.15)
        ring_ext = cls.dist_2d(wrist, ring_tip) > (cls.dist_2d(wrist, ring_pip) * 1.15)
        pinky_ext = cls.dist_2d(wrist, pinky_tip) > (cls.dist_2d(wrist, pinky_pip) * 1.15)

        # Thumb extension: tip distance from pinky MCP vs IP distance
        thumb_ext = cls.dist_2d(thumb_tip, pinky_mcp) > (cls.dist_2d(thumb_ip, pinky_mcp) * 1.12)

        # Curl evaluation: distance to palm center normalized by palm size
        index_curl = cls.dist_2d(index_tip, palm_center) / palm_size
        middle_curl = cls.dist_2d(mid_tip, palm_center) / palm_size
        ring_curl = cls.dist_2d(ring_tip, palm_center) / palm_size
        pinky_curl = cls.dist_2d(pinky_tip, palm_center) / palm_size
        thumb_curl = cls.dist_2d(thumb_tip, palm_center) / palm_size

        # Pinch detection (normalized by palm size)
        pinch_thumb_index = (cls.dist_2d(thumb_tip, index_tip) / palm_size) < 0.40
        pinch_thumb_middle = (cls.dist_2d(thumb_tip, mid_tip) / palm_size) < 0.40
        pinch_thumb_ring = (cls.dist_2d(thumb_tip, ring_tip) / palm_size) < 0.40
        pinch_thumb_pinky = (cls.dist_2d(thumb_tip, pinky_tip) / palm_size) < 0.40

        # Hand direction vector (wrist to middle MCP)
        dx = mid_mcp["x"] - wrist["x"]
        dy = mid_mcp["y"] - wrist["y"]
        angle_deg = math.degrees(math.atan2(-dy, dx))  # -dy because y increases downwards

        is_pointing_up = -dy > 0.05 and abs(dx) < 0.15
        is_pointing_down = dy > 0.05 and abs(dx) < 0.15
        is_pointing_horizontal = abs(dx) > abs(dy)

        # Count total extended fingers
        extended_count = sum([thumb_ext, index_ext, middle_ext, ring_ext, pinky_ext])

        return {
            "palm_center": palm_center,
            "palm_size": palm_size,
            "extended": {
                "thumb": thumb_ext,
                "index": index_ext,
                "middle": middle_ext,
                "ring": ring_ext,
                "pinky": pinky_ext,
                "count": extended_count
            },
            "curls": {
                "thumb": thumb_curl,
                "index": index_curl,
                "middle": middle_curl,
                "ring": ring_curl,
                "pinky": pinky_curl
            },
            "pinches": {
                "thumb_index": pinch_thumb_index,
                "thumb_middle": pinch_thumb_middle,
                "thumb_ring": pinch_thumb_ring,
                "thumb_pinky": pinch_thumb_pinky
            },
            "orientation": {
                "angle_deg": angle_deg,
                "pointing_up": is_pointing_up,
                "pointing_down": is_pointing_down,
                "pointing_horizontal": is_pointing_horizontal
            }
        }

    @classmethod
    def extract_inter_hand_features(
        cls,
        left_landmarks: Optional[List[Dict[str, float]]],
        right_landmarks: Optional[List[Dict[str, float]]]
    ) -> Dict[str, Any]:
        """
        Calculates spatial interaction metrics between Left and Right hands.
        """
        result = {
            "both_present": False,
            "inter_wrist_dist": 0.0,
            "inter_palm_dist": 0.0,
            "elevation_diff": 0.0,
            "contact_fingertips": False,
            "palms_facing": False,
            "stacked_vertically": False,
            "mirror_symmetry": False
        }

        if not left_landmarks or not right_landmarks or len(left_landmarks) < 21 or len(right_landmarks) < 21:
            return result

        l_wrist, r_wrist = left_landmarks[0], right_landmarks[0]
        l_index, r_index = left_landmarks[8], right_landmarks[8]
        l_thumb, r_thumb = left_landmarks[4], right_landmarks[4]
        l_mid, r_mid = left_landmarks[12], right_landmarks[12]

        inter_wrist = cls.dist_2d(l_wrist, r_wrist)
        inter_index = cls.dist_2d(l_index, r_index)
        inter_thumb = cls.dist_2d(l_thumb, r_thumb)

        # Elevation difference: positive if left hand is lower (higher y), negative if left hand is higher (lower y)
        elevation_diff = l_wrist["y"] - r_wrist["y"]

        # Contact check: fingertips in close proximity
        contact_tips = (inter_index < 0.10) or (inter_thumb < 0.10)

        # Stacked check (one hand resting on or positioned directly above the other)
        # Horizontal alignment within 0.15 and vertical separation > 0.08
        horiz_diff = abs(l_wrist["x"] - r_wrist["x"])
        vert_diff = abs(elevation_diff)
        stacked = (horiz_diff < 0.18) and (0.05 < vert_diff < 0.35)

        # Mirror symmetry: y coordinates close, x coordinates mirrored across midline
        symmetry = (abs(elevation_diff) < 0.10) and (inter_wrist < 0.50)

        result.update({
            "both_present": True,
            "inter_wrist_dist": inter_wrist,
            "inter_index_dist": inter_index,
            "inter_thumb_dist": inter_thumb,
            "elevation_diff": elevation_diff,
            "contact_fingertips": contact_tips,
            "stacked_vertically": stacked,
            "mirror_symmetry": symmetry
        })

        return result
