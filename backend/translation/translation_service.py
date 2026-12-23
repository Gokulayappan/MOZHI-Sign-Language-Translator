"""
=============================================================================
Provider-Independent Natural Language Translation Service
=============================================================================
Orchestrates sign sequence translation across:
1. MockTranslationProvider: Local, deterministic LLM simulation for pre-API testing.
2. GroqTranslationProvider: Production-grade Groq LLM integration with structured schema,
   strict anti-hallucination prompts, timeout/retry backoff, and secret redaction.
3. DeterministicTranslationProvider: Conservative rule-based SVO grammar fallback.
=============================================================================
"""

import os
import sys
import json
import time
import logging
import re
import urllib.request
import urllib.error
from abc import ABC, abstractmethod
from dataclasses import dataclass, field, asdict
from typing import Dict, List, Optional, Any

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from translation.sentence_translator import SignToSentenceTranslator

logger = logging.getLogger("TranslationService")


@dataclass
class TranslationResponse:
    """Standardized natural language translation output packet."""
    sentence: str
    source_glosses: List[str]
    uncertainty_notes: Optional[str] = None
    status: str = "completed"                  # "completed" | "fallback" | "unsupported" | "groq_key_required"
    generation_method: str = "DETERMINISTIC"   # "GROQ_LLM" | "MOCK_LLM" | "DETERMINISTIC_RULE_BASED"
    model_used: Optional[str] = None
    latency_ms: float = 0.0


def redact_secrets(text: str) -> str:
    """Sanitizes potential API keys or tokens from logs and error strings."""
    if not text:
        return text
    # Redact Groq keys (gsk_...) and generic keys
    redacted = re.sub(r"gsk_[a-zA-Z0-9]{20,}", "gsk_REDACTED", text)
    redacted = re.sub(r"(AIza|sk-)[a-zA-Z0-9_\-]{20,}", r"\1REDACTED", redacted)
    return redacted


class TranslationProvider(ABC):
    """Abstract interface for natural language translation providers."""

    @abstractmethod
    def translate(
        self,
        sequence: List[str],
        context: Optional[str] = None,
        target_language: str = "English"
    ) -> TranslationResponse:
        """Translates an ordered gloss sequence into natural language."""
        pass


class DeterministicTranslationProvider(TranslationProvider):
    """Conservative rule-based SVO grammar and fingerspelling translator."""

    def translate(
        self,
        sequence: List[str],
        context: Optional[str] = None,
        target_language: str = "English"
    ) -> TranslationResponse:
        t0 = time.perf_counter()
        if not sequence:
            return TranslationResponse(
                sentence="",
                source_glosses=[],
                uncertainty_notes="No sign tokens provided.",
                status="completed",
                generation_method="DETERMINISTIC_RULE_BASED",
                latency_ms=0.0
            )

        prov, finalized = SignToSentenceTranslator.translate(sequence)
        dt = round((time.perf_counter() - t0) * 1000, 2)

        return TranslationResponse(
            sentence=finalized if finalized else prov,
            source_glosses=sequence,
            uncertainty_notes=None,
            status="completed",
            generation_method="DETERMINISTIC_RULE_BASED",
            model_used="mozhi-grammar-engine-v2",
            latency_ms=dt
        )


class MockTranslationProvider(TranslationProvider):
    """
    Deterministic, local LLM provider simulation.
    Exercises the structured schema and natural language expansion interface
    without making external network or API calls.
    """

    def __init__(self, model_name: str = "mock-groq-llama-3.3-70b"):
        self.model_name = model_name

    def translate(
        self,
        sequence: List[str],
        context: Optional[str] = None,
        target_language: str = "English"
    ) -> TranslationResponse:
        t0 = time.perf_counter()
        if not sequence:
            return TranslationResponse(
                sentence="",
                source_glosses=[],
                uncertainty_notes="Input sequence is empty.",
                status="completed",
                generation_method="MOCK_LLM",
                model_used=self.model_name
            )

        # First assemble fingerspelling
        assembled = SignToSentenceTranslator.assemble_fingerspelling(sequence)

        # Mock intelligent LLM mapping for diverse sign patterns
        upper_tokens = [t.upper() for t in assembled]

        if "HELP" in upper_tokens and "PLEASE" in upper_tokens:
            sentence = "Please help me."
        elif "NAME" in upper_tokens and "YOU" in upper_tokens and "WHAT" in upper_tokens:
            sentence = "What is your name?"
        elif "EMERGENCY" in upper_tokens and "DOCTOR" in upper_tokens:
            sentence = "Call a doctor immediately, this is an emergency!"
        elif "WATER" in upper_tokens and "DRINK" in upper_tokens:
            sentence = "I would like to drink water."
        elif "HOSPITAL" in upper_tokens and ("GO" in upper_tokens or "NEED" in upper_tokens):
            sentence = "I need to go to the hospital right away."
        elif "THANK YOU" in upper_tokens or "THANKS" in upper_tokens:
            sentence = "Thank you very much."
        elif "HELLO" in upper_tokens and len(upper_tokens) == 1:
            sentence = "Hello! Nice to meet you."
        else:
            # General simulated SVO expansion
            _, base_sentence = SignToSentenceTranslator.translate(sequence)
            sentence = base_sentence if base_sentence else " ".join(assembled).capitalize() + "."

        dt = round((time.perf_counter() - t0) * 1000, 2)
        return TranslationResponse(
            sentence=sentence,
            source_glosses=sequence,
            uncertainty_notes=None,
            status="completed",
            generation_method="MOCK_LLM",
            model_used=self.model_name,
            latency_ms=dt
        )


class GroqTranslationProvider(TranslationProvider):
    """
    Production-grade Groq LLM integration.
    Reads GROQ_API_KEY from environment. Disabled and falls back gracefully
    when the key is absent, unconfigured, or invalid.
    """

    GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"
    DEFAULT_MODEL = "llama-3.3-70b-versatile"

    def __init__(
        self,
        api_key: Optional[str] = None,
        model: Optional[str] = None,
        timeout_sec: float = 6.0,
        max_retries: int = 1
    ):
        self.api_key = api_key or os.environ.get("GROQ_API_KEY", "").strip()
        self.model = model or os.environ.get("GROQ_MODEL", self.DEFAULT_MODEL)
        self.timeout_sec = timeout_sec
        self.max_retries = max_retries
        self._fallback_provider = DeterministicTranslationProvider()

    def is_configured(self) -> bool:
        """Returns True if a valid non-empty Groq API key is present."""
        return bool(self.api_key and len(self.api_key) > 5)

    def translate(
        self,
        sequence: List[str],
        context: Optional[str] = None,
        target_language: str = "English"
    ) -> TranslationResponse:
        t0 = time.perf_counter()

        # Step 1: Pre-validation — If no key is configured, invoke clean fallback immediately
        if not self.is_configured():
            logger.info("Groq API key not configured. Using deterministic rule-based fallback.")
            fallback_res = self._fallback_provider.translate(sequence, context, target_language)
            return TranslationResponse(
                sentence=fallback_res.sentence,
                source_glosses=sequence,
                uncertainty_notes="Groq API key not configured in environment (GROQ_API_KEY). Deterministic fallback applied.",
                status="groq_key_required",
                generation_method="DETERMINISTIC_FALLBACK (GROQ_KEY_REQUIRED)",
                model_used=None,
                latency_ms=fallback_res.latency_ms
            )

        if not sequence:
            return TranslationResponse(
                sentence="",
                source_glosses=[],
                uncertainty_notes="Input sequence is empty.",
                status="completed",
                generation_method="GROQ_LLM",
                model_used=self.model
            )

        # Step 2: Assemble structured strict anti-hallucination prompt
        system_prompt = (
            "You are a certified professional Indian Sign Language (ISL) interpreter. "
            "Convert the user's recognized sign language gloss sequence into a grammatically correct, "
            f"natural {target_language} sentence.\n"
            "CRITICAL INSTRUCTIONS:\n"
            "1. Base your translation ONLY on the signs provided in the gloss sequence.\n"
            "2. DO NOT invent unmentioned people, actions, items, times, or medical facts.\n"
            "3. If consecutive signs represent fingerspelling, assemble them into proper words.\n"
            "4. Return strict JSON matching: {\"sentence\": \"...\", \"uncertainty_notes\": null or \"...\"}."
        )

        user_content = json.dumps({
            "gloss_sequence": sequence,
            "target_language": target_language,
            "context": context or "Everyday dialogue"
        })

        payload = {
            "model": self.model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_content}
            ],
            "temperature": 0.1,
            "max_tokens": 150,
            "response_format": {"type": "json_object"}
        }

        # Step 3: Execute request with bounded retries and timeout
        req_bytes = json.dumps(payload).encode("utf-8")
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {self.api_key}",
            "User-Agent": "MOZHI-Sign-Translator/2.1"
        }

        last_err: Optional[str] = None
        for attempt in range(self.max_retries + 1):
            try:
                req = urllib.request.Request(self.GROQ_API_URL, data=req_bytes, headers=headers, method="POST")
                with urllib.request.urlopen(req, timeout=self.timeout_sec) as resp:
                    resp_data = json.loads(resp.read().decode("utf-8"))

                # Parse choice content
                content_str = resp_data["choices"][0]["message"]["content"]
                parsed = json.loads(content_str)
                sentence = parsed.get("sentence", "").strip()
                notes = parsed.get("uncertainty_notes")

                dt = round((time.perf_counter() - t0) * 1000, 2)
                return TranslationResponse(
                    sentence=sentence,
                    source_glosses=sequence,
                    uncertainty_notes=notes,
                    status="completed",
                    generation_method="GROQ_LLM",
                    model_used=self.model,
                    latency_ms=dt
                )

            except urllib.error.HTTPError as e:
                err_body = ""
                try:
                    err_body = e.read().decode("utf-8")
                except Exception:
                    pass
                last_err = f"HTTP {e.code}: {redact_secrets(err_body or str(e))}"
                logger.warning(f"Groq API HTTP Error (attempt {attempt+1}/{self.max_retries+1}): {last_err}")
                if e.code in [401, 403]:
                    # Bad auth key: don't retry, fallback directly
                    break
            except Exception as e:
                last_err = redact_secrets(str(e))
                logger.warning(f"Groq API connection error: {last_err}")

            if attempt < self.max_retries:
                time.sleep(0.5)

        # Step 4: Graceful fallback on network/timeout failure
        dt = round((time.perf_counter() - t0) * 1000, 2)
        fallback_res = self._fallback_provider.translate(sequence, context, target_language)
        return TranslationResponse(
            sentence=fallback_res.sentence,
            source_glosses=sequence,
            uncertainty_notes=f"Groq call failed ({last_err}). Reverted to deterministic translation.",
            status="fallback",
            generation_method="DETERMINISTIC_FALLBACK (API_UNAVAILABLE)",
            model_used=self.model,
            latency_ms=dt
        )


class TranslationService:
    """
    Unified manager routing translation requests according to environment
    or explicit runtime configuration.
    """

    _instance: Optional["TranslationService"] = None

    def __init__(self):
        self.deterministic_provider = DeterministicTranslationProvider()
        self.mock_provider = MockTranslationProvider()
        self.groq_provider = GroqTranslationProvider()
        self.active_provider_name = os.environ.get("TRANSLATION_PROVIDER", "groq").lower()

    @classmethod
    def get_instance(cls) -> "TranslationService":
        if cls._instance is None:
            cls._instance = TranslationService()
        return cls._instance

    def set_active_provider(self, provider_name: str):
        """Switches active translation provider at runtime ('groq', 'mock', 'deterministic')."""
        self.active_provider_name = provider_name.lower().strip()
        logger.info(f"Translation provider set to '{self.active_provider_name}'.")

    def translate_sequence(
        self,
        sequence: List[str],
        context: Optional[str] = None,
        target_language: str = "English",
        provider_override: Optional[str] = None
    ) -> TranslationResponse:
        """Routes translation request through selected provider with automatic fallback."""
        provider_choice = (provider_override or self.active_provider_name).lower()

        if provider_choice == "mock":
            return self.mock_provider.translate(sequence, context, target_language)
        elif provider_choice == "deterministic":
            return self.deterministic_provider.translate(sequence, context, target_language)
        elif provider_choice == "groq":
            return self.groq_provider.translate(sequence, context, target_language)
        else:
            logger.warning(f"Unknown provider '{provider_choice}', using deterministic fallback.")
            return self.deterministic_provider.translate(sequence, context, target_language)
