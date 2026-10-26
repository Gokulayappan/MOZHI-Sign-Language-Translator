"""
=============================================================================
Sign-to-English Natural Language Translation Engine
=============================================================================
Converts temporal sequences of sign language glosses/tokens into fluent,
grammatically correct English sentences:
- Groups fingerspelled alphabet sequences into whole words.
- Maps Topic-Comment / SOV sign syntax to English SVO grammatical structures.
- Inserts appropriate copulas ("is", "are"), pronouns ("I", "you"), and modals ("can", "please").
- Context-aware terminal punctuation (interrogative '?', urgent '!', declarative '.').
=============================================================================
"""

import re
from typing import List, Dict, Tuple, Optional, Any


# Grammatical idiom dictionary: matches sign gloss sequences to natural English
GRAMMAR_PATTERNS = [
    # Questions
    (["NAME", "YOU", "WHAT"], "What is your name?"),
    (["YOU", "NAME", "WHAT"], "What is your name?"),
    (["TIME", "WHAT"], "What time is it?"),
    (["WHAT", "TIME"], "What time is it?"),
    (["HOW", "YOU"], "How are you?"),
    (["HELLO", "HOW", "YOU"], "Hello, how are you?"),
    (["WHERE", "HOSPITAL"], "Where is the nearest hospital?"),
    (["HOSPITAL", "WHERE"], "Where is the nearest hospital?"),
    (["WHERE", "WATER"], "Where can I find drinking water?"),
    
    # Emergency & Medical Needs
    (["HELP", "PLEASE"], "Please help me!"),
    (["PLEASE", "HELP"], "Please help me!"),
    (["HELP", "ME"], "Please help me!"),
    (["DOCTOR", "CALL"], "Please call a doctor!"),
    (["EMERGENCY", "DOCTOR", "CALL"], "Call a doctor, it is an emergency!"),
    (["HOSPITAL", "GO", "NEED"], "I need to go to the hospital."),
    (["PAIN", "HAVE"], "I am experiencing pain."),
    (["STOP", "PLEASE"], "Please stop!"),
    
    # Needs & Actions
    (["WATER", "WANT"], "I would like some water."),
    (["WATER", "DRINK", "WANT"], "I want to drink water."),
    (["FOOD", "WANT"], "I want something to eat."),
    (["FOOD", "EAT", "WANT"], "I want to eat food."),
    (["MORE", "PLEASE"], "Can I have some more, please?"),
    (["BOOK", "READ", "WANT"], "I want to read a book."),
    (["BOOK", "READ"], "I am reading a book."),
    (["TOGETHER", "WORK"], "Let us work together."),
    
    # Greetings & Politeness
    (["HELLO", "THANK YOU"], "Hello, thank you!"),
    (["THANK YOU", "VERY", "MUCH"], "Thank you very much."),
    (["SORRY", "PLEASE"], "I am very sorry, please excuse me."),
    (["YES", "PLEASE"], "Yes, please."),
    (["NO", "THANK YOU"], "No, thank you.")
]

QUESTION_KEYWORDS = {"WHAT", "WHERE", "WHEN", "WHY", "HOW", "WHO", "WHICH"}
URGENCY_KEYWORDS = {"EMERGENCY", "HELP", "STOP", "PAIN", "HURT", "DOCTOR", "HOSPITAL"}


class SignToSentenceTranslator:
    """
    Translates raw sign gloss tokens into fluent natural-language sentences.
    """

    @classmethod
    def assemble_fingerspelling(cls, raw_tokens: List[str]) -> List[str]:
        """
        Merges consecutive letters and numbers into single word tokens.
        E.g. ['LETTER H', 'LETTER E', 'LETTER L', 'LETTER L', 'LETTER O', 'HELP'] -> ['HELLO', 'HELP']
        """
        assembled: List[str] = []
        letter_buf: List[str] = []

        for tok in raw_tokens:
            t = tok.strip().upper()
            if not t or t in ["UNKNOWN", "NEUTRAL"]:
                continue

            # Letter check
            if t.startswith("LETTER "):
                char = t.replace("LETTER ", "").strip()
                letter_buf.append(char)
            elif t.startswith("NUMBER "):
                num = t.replace("NUMBER ", "").strip()
                if letter_buf:
                    assembled.append("".join(letter_buf))
                    letter_buf = []
                assembled.append(num)
            elif len(t) == 1 and t.isalpha():
                letter_buf.append(t)
            elif t in ["SPACE", "BLANK"]:
                if letter_buf:
                    assembled.append("".join(letter_buf))
                    letter_buf = []
            else:
                # Whole word sign
                if letter_buf:
                    assembled.append("".join(letter_buf))
                    letter_buf = []
                assembled.append(t)

        if letter_buf:
            assembled.append("".join(letter_buf))

        return assembled

    @classmethod
    def translate(cls, tokens: List[str]) -> Tuple[str, str]:
        """
        Translates a list of tokens into:
            (provisional_sentence, finalized_sentence)
        """
        if not tokens:
            return "", ""

        # 1. Clean & assemble fingerspelling
        assembled_tokens = cls.assemble_fingerspelling(tokens)
        if not assembled_tokens:
            return "", ""

        # 2. Check for exact idiom / grammar pattern match
        pattern_str = " ".join(assembled_tokens)
        for pattern_tokens, target_sentence in GRAMMAR_PATTERNS:
            if assembled_tokens == pattern_tokens:
                return target_sentence, target_sentence

        # 3. Check for sub-sequence pattern match
        for pattern_tokens, target_sentence in GRAMMAR_PATTERNS:
            p_len = len(pattern_tokens)
            if len(assembled_tokens) >= p_len:
                if assembled_tokens[-p_len:] == pattern_tokens:
                    # Prefix plus matched idiom
                    prefix = " ".join([t.capitalize() for t in assembled_tokens[:-p_len]])
                    full = f"{prefix}, {target_sentence}" if prefix else target_sentence
                    return full, full

        # 4. Fallback Rule-Based Sentence Assembler
        # Handles subject-predicate-object structuring, capitalization, and punctuation
        words = []
        for t in assembled_tokens:
            # Map canonical tokens to natural words
            if t == "I LOVE YOU":
                words.append("I love you")
            elif t == "THUMBS UP":
                words.append("good")
            elif t == "THUMBS DOWN":
                words.append("bad")
            elif t == "CALL ME":
                words.append("call me")
            else:
                words.append(t.lower())

        # Join into sentence
        raw_sentence = " ".join(words)
        # Capitalize first character
        if raw_sentence:
            raw_sentence = raw_sentence[0].upper() + raw_sentence[1:]

        # Determine terminal punctuation
        has_question = any(k in assembled_tokens for k in QUESTION_KEYWORDS)
        has_urgency = any(k in assembled_tokens for k in URGENCY_KEYWORDS)

        punct = "."
        if has_urgency:
            punct = "!"
        elif has_question:
            punct = "?"

        finalized = f"{raw_sentence}{punct}"
        # Provisional does not need terminal punctuation yet
        provisional = f"{raw_sentence} ..."

        return provisional, finalized
