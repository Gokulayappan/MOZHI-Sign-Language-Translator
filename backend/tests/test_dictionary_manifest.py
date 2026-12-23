"""
=============================================================================
Unit Tests for ISL Dictionary Service & Vocabulary Manifest
=============================================================================
Validates:
1. Manifest loading and metric counts across support tiers.
2. Search query matching across gloss IDs, names, descriptions, and synonyms.
3. Filtering by category and support level (VALIDATED_REALTIME, TRAINED_MODEL, DICTIONARY_REFERENCE).
4. Direct entry lookup and real-time support checking.
=============================================================================
"""

import os
import sys
import unittest

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from dictionary.dictionary_service import ISLDictionaryService


class TestDictionaryManifest(unittest.TestCase):

    def setUp(self):
        self.service = ISLDictionaryService.get_instance()

    def test_manifest_summary_counts(self):
        """Verifies aggregate sign counts across all support tiers."""
        summary = self.service.get_summary()
        self.assertGreater(summary.get("total_signs", 0), 100)
        counts = summary.get("counts_by_support_level", {})
        self.assertGreaterEqual(counts.get("VALIDATED_REALTIME", 0), 54)
        self.assertGreaterEqual(counts.get("TRAINED_MODEL", 0), 25)
        self.assertGreaterEqual(counts.get("DICTIONARY_REFERENCE", 0), 20)

    def test_search_by_query(self):
        """Searches signs by free text query."""
        res = self.service.search(query="help")
        self.assertGreaterEqual(res["total"], 1)
        gloss_ids = [s["gloss_id"] for s in res["results"]]
        self.assertIn("HELP", gloss_ids)

    def test_search_by_support_level(self):
        """Filters exclusively by support level."""
        res = self.service.search(support_level="VALIDATED_REALTIME", limit=100)
        self.assertGreaterEqual(res["total"], 54)
        for s in res["results"]:
            self.assertEqual(s["support_level"], "VALIDATED_REALTIME")

    def test_search_by_category(self):
        """Filters signs by category."""
        res = self.service.search(category="EMERGENCY")
        self.assertGreaterEqual(res["total"], 2)
        for s in res["results"]:
            self.assertEqual(s["category"], "EMERGENCY")

    def test_entry_lookup_and_synonyms(self):
        """Looks up sign by canonical gloss and alternate synonym."""
        # By canonical ID
        entry = self.service.get_entry("WATER")
        self.assertIsNotNone(entry)
        self.assertEqual(entry["display_name"], "Water")

        # By synonym
        entry_syn = self.service.get_entry("drink")
        self.assertIsNotNone(entry_syn)
        self.assertEqual(entry_syn["gloss_id"], "WATER")

    def test_is_supported_realtime(self):
        """Distinguishes live real-time signs from dictionary reference signs."""
        self.assertTrue(self.service.is_supported_realtime("HELP"))
        self.assertTrue(self.service.is_supported_realtime("LETTER A"))
        self.assertFalse(self.service.is_supported_realtime("CONSTITUTION"))


if __name__ == "__main__":
    unittest.main()
