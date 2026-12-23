"""
=============================================================================
Unit & Integration Tests for Translation Service & Providers
=============================================================================
Validates:
1. Deterministic SVO translation & fingerspelling assembly.
2. MockTranslationProvider deterministic LLM behavior for pre-API tests.
3. GroqTranslationProvider behavior when API key is missing (graceful fallback).
4. Secret redaction from logs and error strings.
5. TranslationService dynamic provider routing and configuration.
=============================================================================
"""

import os
import sys
import unittest

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from translation.translation_service import (
    TranslationService,
    DeterministicTranslationProvider,
    MockTranslationProvider,
    GroqTranslationProvider,
    redact_secrets
)


class TestTranslationService(unittest.TestCase):

    def setUp(self):
        self.service = TranslationService.get_instance()
        self.det_provider = DeterministicTranslationProvider()
        self.mock_provider = MockTranslationProvider()
        self.groq_provider = GroqTranslationProvider(api_key="")

    def test_deterministic_translation_fingerspelling(self):
        """Assembles individual letters and punctuation deterministically."""
        sequence = ["LETTER H", "LETTER E", "LETTER L", "LETTER L", "LETTER O", "HELP"]
        res = self.det_provider.translate(sequence)
        self.assertEqual(res.status, "completed")
        self.assertIn("Hello", res.sentence)
        self.assertEqual(res.generation_method, "DETERMINISTIC_RULE_BASED")

    def test_deterministic_question_inversion(self):
        """Converts Topic-Comment question signs into grammatical interrogatives."""
        sequence = ["NAME", "YOU", "WHAT"]
        res = self.det_provider.translate(sequence)
        self.assertEqual(res.sentence, "What is your name?")

    def test_mock_provider_deterministic_behavior(self):
        """Exercises MockTranslationProvider without any network calls."""
        sequence = ["EMERGENCY", "DOCTOR"]
        res = self.mock_provider.translate(sequence)
        self.assertEqual(res.status, "completed")
        self.assertEqual(res.generation_method, "MOCK_LLM")
        self.assertIn("emergency", res.sentence.lower())
        self.assertIn("doctor", res.sentence.lower())

    def test_groq_provider_unconfigured_fallback(self):
        """
        When GROQ_API_KEY is not configured, Groq provider MUST NOT raise
        unhandled exceptions; it must return a fallback with groq_key_required status.
        """
        unconfigured_groq = GroqTranslationProvider(api_key="")
        self.assertFalse(unconfigured_groq.is_configured())

        res = unconfigured_groq.translate(["WATER", "DRINK", "WANT"])
        self.assertEqual(res.status, "groq_key_required")
        self.assertIn("DETERMINISTIC_FALLBACK", res.generation_method)
        self.assertTrue(len(res.sentence) > 0)
        self.assertIn("water", res.sentence.lower())
        self.assertIsNotNone(res.uncertainty_notes)
        self.assertIn("Groq API key not configured", res.uncertainty_notes)

    def test_secret_redaction(self):
        """Verifies that API keys matching gsk_... or generic tokens are redacted."""
        sensitive_log = "Error with key gsk_1234567890abcdefghijklmnopqrstuvwxyz during call"
        clean = redact_secrets(sensitive_log)
        self.assertNotIn("gsk_1234567890abcdefghijklmnopqrstuvwxyz", clean)
        self.assertIn("gsk_REDACTED", clean)

    def test_translation_service_routing(self):
        """Routes translations dynamically across mock and deterministic providers."""
        seq = ["HELP", "PLEASE"]

        # 1. Mock routing
        mock_res = self.service.translate_sequence(seq, provider_override="mock")
        self.assertEqual(mock_res.generation_method, "MOCK_LLM")
        self.assertIn("help", mock_res.sentence.lower())

        # 2. Deterministic routing
        det_res = self.service.translate_sequence(seq, provider_override="deterministic")
        self.assertEqual(det_res.generation_method, "DETERMINISTIC_RULE_BASED")
        self.assertIn("help", det_res.sentence.lower())


if __name__ == "__main__":
    unittest.main()
