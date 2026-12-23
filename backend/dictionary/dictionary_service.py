"""
=============================================================================
ISL Dictionary & Vocabulary Manifest Service
=============================================================================
Provides query, search, and provenance inspection over the official ISL
vocabulary manifest, distinguishing real-time recognized signs, model-trained
classes, and dictionary reference entries.
=============================================================================
"""

import os
import json
import logging
from typing import Dict, List, Optional, Any

logger = logging.getLogger("ISLDictionary")

MANIFEST_PATH = os.path.join(os.path.dirname(__file__), "isl_lexicon.json")


class ISLDictionaryService:
    """Singleton service providing ISL dictionary and manifest queries."""

    _instance: Optional["ISLDictionaryService"] = None

    def __init__(self, manifest_path: str = MANIFEST_PATH):
        self.manifest_path = manifest_path
        self._signs: Dict[str, Dict[str, Any]] = {}
        self._summary: Dict[str, Any] = {}
        self._load_manifest()

    @classmethod
    def get_instance(cls) -> "ISLDictionaryService":
        if cls._instance is None:
            cls._instance = ISLDictionaryService()
        return cls._instance

    def _load_manifest(self):
        """Loads and indexes the machine-readable ISL lexicon manifest."""
        if not os.path.exists(self.manifest_path):
            logger.warning(f"Manifest not found at {self.manifest_path}. Initializing empty.")
            self._signs = {}
            self._summary = {"total_signs": 0}
            return

        try:
            with open(self.manifest_path, "r", encoding="utf-8") as f:
                data = json.load(f)
            self._signs = data.get("signs", {})
            self._summary = data.get("summary", {})
            logger.info(f"Loaded {len(self._signs)} signs into ISL Dictionary Service.")
        except Exception as e:
            logger.error(f"Failed to load ISL manifest: {e}", exc_info=True)
            self._signs = {}
            self._summary = {}

    def get_summary(self) -> Dict[str, Any]:
        """Returns aggregate metrics across support tiers and categories."""
        return self._summary

    def get_entry(self, gloss_id: str) -> Optional[Dict[str, Any]]:
        """Retrieves sign details by canonical gloss ID or synonym."""
        norm = gloss_id.strip().upper()
        if norm in self._signs:
            return self._signs[norm]

        # Search synonyms
        for s in self._signs.values():
            if norm.lower() in [syn.lower() for syn in s.get("synonyms", [])]:
                return s
        return None

    def search(
        self,
        query: str = "",
        category: Optional[str] = None,
        support_level: Optional[str] = None,
        page: int = 1,
        limit: int = 50
    ) -> Dict[str, Any]:
        """
        Searches signs by gloss ID, display name, description, category, and support level.
        Returns paginated results.
        """
        results: List[Dict[str, Any]] = []
        q_clean = query.strip().lower()

        for s in self._signs.values():
            # Category filter
            if category and s.get("category", "").upper() != category.upper():
                continue

            # Support level filter (VALIDATED_REALTIME, TRAINED_MODEL, DICTIONARY_REFERENCE)
            if support_level and s.get("support_level", "").upper() != support_level.upper():
                continue

            # Text query match
            if q_clean:
                matches_id = q_clean in s.get("gloss_id", "").lower()
                matches_name = q_clean in s.get("display_name", "").lower()
                matches_desc = q_clean in s.get("description", "").lower()
                matches_syn = any(q_clean in syn.lower() for syn in s.get("synonyms", []))
                if not (matches_id or matches_name or matches_desc or matches_syn):
                    continue

            results.append(s)

        total_matches = len(results)
        start_idx = max(0, (page - 1) * limit)
        end_idx = start_idx + limit
        paged_results = results[start_idx:end_idx]

        return {
            "total": total_matches,
            "page": page,
            "limit": limit,
            "total_pages": max(1, (total_matches + limit - 1) // limit),
            "results": paged_results
        }

    def is_supported_realtime(self, gloss_id: str) -> bool:
        """Returns True if the sign is verified and active in the real-time detector."""
        entry = self.get_entry(gloss_id)
        return entry is not None and entry.get("support_level") == "VALIDATED_REALTIME"
