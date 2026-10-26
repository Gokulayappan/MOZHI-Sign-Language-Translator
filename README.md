# MOZHI — AI-Based Indian Sign Language Translator

[![License: MIT](https://img.shields.io/badge/License-MIT-teal.svg)](LICENSE)
[![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-forestgreen.svg)](https://www.python.org/)
[![React 18](https://img.shields.io/badge/Frontend-React%2018%20%2B%20TypeScript-blue.svg)](frontend/)
[![MediaPipe Tasks](https://img.shields.io/badge/Vision-MediaPipe%20Dual--Hand-orange.svg)](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker)
[![Tests Passing](https://img.shields.io/badge/Tests-29%2F29%20Passed-brightgreen.svg)](backend/tests/)

**MOZHI** (மொழி — "Language") is an open-source, dual-hand real-time sign language translation platform and video analysis laboratory. It bridges the communication gap between the Deaf and Hard-of-Hearing community and hearing individuals by transforming continuous signing gestures into coherent natural English sentences with real-time audio readout.

---

## Key Features

### 1. Live Webcam Translator (`/translator`)
- **Zero-Lag Dual-Hand Tracking**: Real-time 42-joint localization (21 landmarks per hand) using Google MediaPipe HandLandmarker Tasks.
- **Biometric Landmark HUD**: Distinct left-hand (Teal `#347F7B`) and right-hand (Forest Green `#237A57`) skeletal overlays on an HTML5 `<canvas>`.
- **Temporal Stabilization**: 15-frame rolling consensus with 5-frame hold verification to eliminate transient gesture noise and duplicate triggers.
- **Utterance Boundary Detection**: Automatically recognizes conversational pauses and hand lowering to assemble completed sentences.
- **Natural Language Translation**: Topic-Comment / SOV sign syntax restructured into grammatical English SVO format with punctuation.
- **Browser Text-to-Speech (TTS)**: Immediate audio playback using the Web Speech Synthesis API.
- **Full Pipeline Diagnostics**: Real-time FPS, P95 processing latencies, dropped-frame counters, and queue telemetry.

### 2. Video Lab & Pipeline Inspection (`/video-lab`)
- **Prerecorded Video Testing**: Drag-and-drop video upload (MP4, WEBM, MOV, AVI up to 50 MB) with background job queueing.
- **Streaming Frame Decoder**: Bounded OpenCV frame sampling at 15 FPS without loading the entire video into RAM.
- **Chronological Recognition Timeline**: Interactive segment timeline with confidence scores, hand modes, and click-to-seek video sync.
- **Word-Sequence Editor**: Review consolidated sign tokens, edit labels inline, delete false detections, and manually insert missing signs (`User-Added`).
- **Two-Stage Sentence Formation**:
  - **Stage B (Deterministic)**: Rule-based fingerspelling assembly and grammar translation.
  - **Stage C (Optional LLM Refinement)**: Context-aware grammatical polishing without sign hallucination. Clean fallback to deterministic output when no API key is provided.

---

## Architecture Overview

```mermaid
graph TD
    subgraph Client ["Frontend Layer (React 18 + Vite + TypeScript)"]
        LiveCam["Live Camera Viewport<br/>640x480 @ 30 FPS"]
        HUD["Canvas 2D HUD<br/>Left: Teal | Right: Forest Green"]
        VideoLabUI["Video Lab Workspace<br/>Player + Timeline + Editor + Sentences"]
        TTS["Web Speech Synthesis<br/>Zero-Latency Browser Audio"]
    end

    subgraph Transport ["Network Layer"]
        WS["WebSocket Stream (ws://localhost:8765)<br/>Binary Video Frames & JSON Telemetry"]
        REST["REST API (http://localhost:8000)<br/>Health, Lexicon, Video Jobs, TTS"]
    end

    subgraph Backend ["Python Core Backend Engine"]
        Ingest["Bounded Buffer<br/>Queue Depth <= 1 (Drop Oldest)"]
        Tracker["DualHandTracker<br/>MediaPipe Tasks (num_hands=2)"]
        FeatureExtract["DualHandFeatureExtractor<br/>Extension, Curl, Pinch, Symmetry"]
        Classifier["GestureClassifier<br/>54 Gestures (Alphabets, Numbers, Bilateral)"]
        Temporal["TemporalRecognitionEngine<br/>Rolling Window Consensus & Hold Lock"]
        Translator["SignToSentenceTranslator<br/>SOV -> SVO Natural English Restructuring"]
        VideoManager["VideoAnalysisManager<br/>Async Job Queue & Sequence Reconstructor"]
    end

    LiveCam --> HUD
    LiveCam --> WS
    WS --> Ingest
    Ingest --> Tracker
    Tracker --> FeatureExtract
    FeatureExtract --> Classifier
    Classifier --> Temporal
    Temporal --> Translator
    Translator --> WS
    WS --> Client
    Translator --> TTS

    VideoLabUI <--> REST
    REST <--> VideoManager
    VideoManager --> Tracker
```

---

## Supported Lexicon (54 Discrete Gestures)

MOZHI recognizes 54 discrete sign gestures across single-hand and dual-hand categories:

| Category | Gestures | Description |
| :--- | :--- | :--- |
| **Bilateral Two-Hand Signs** | `HELP`, `PRAY` / `NAMASTE`, `CLAP`, `BOOK`, `HEART`, `MORE`, `TOGETHER`, `TIME` | Evaluates inter-wrist distance, spatial stacking, fingertip contact, and mirror symmetry. |
| **Conversational Core Signs** | `HELLO`, `YES`, `NO`, `THANK YOU`, `PLEASE`, `I LOVE YOU`, `PEACE`, `STOP`, `THUMBS UP`, `WATER`, `EAT`, `EMERGENCY` | Full semantic signs for essential everyday communication. |
| **Fingerspelling Alphabet** | `A`, `B`, `C`, `D`, `E`, `F`, `G`, `H`, `I`, `J`, `K`, `L`, `M`, `N`, `O`, `P`, `Q`, `R`, `S`, `T`, `U`, `V`, `W`, `X`, `Y`, `Z` | Automated aggregation into fingerspelled words (e.g., `["H","E","L","L","O"]` $\to$ `"HELLO"`). |
| **Numeric Signs** | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8`, `9` | Numerical digit recognition for counting and measurements. |

---

## Directory Structure

```
MOZHI-Sign-Language-Translator/
├── backend/                        # Python Real-Time Vision & Translation Server
│   ├── diagnostics/                # Telemetry, FPS, latency, and memory tracking
│   ├── models/                     # MediaPipe HandLandmarker Tasks model asset
│   ├── recognition/                # Gesture classifier & temporal consensus engine
│   ├── tests/                      # 29 unit & integration tests
│   ├── translation/                # Deterministic sentence grammar translator
│   ├── video_analysis/             # Video Lab offline analysis pipeline
│   ├── vision/                     # Dual-hand tracking & biometric feature extraction
│   └── server.py                   # Asyncio WebSocket (8765) & REST API (8000)
├── frontend/                       # React 18 + Vite + TypeScript Application
│   ├── src/
│   │   ├── components/
│   │   │   ├── camera/             # Camera HUD & landmark renderer
│   │   │   ├── diagnostics/        # 9-stage pipeline timing visualizer
│   │   │   ├── navigation/         # Header & Lexicon modal
│   │   │   ├── recognition/        # Gesture consensus indicators
│   │   │   ├── translation/        # Sentence card with edit & TTS
│   │   │   └── video-lab/          # Video player, timeline, sequence editor
│   │   ├── pages/                  # HomePage, TranslatorPage, VideoLabPage
│   │   ├── services/               # WebSocket streaming client & REST API client
│   │   └── types/                  # Typed frontend/backend contracts
│   └── index.html                  # Accessible light theme entrypoint
├── docs/                           # Architecture, audit reports, and design specs
├── isl-translator/                 # Upstream ST-GCN + Transformer research models
├── architecture.md                 # System technical specifications
├── REPOSITORY_AUDIT.md             # Repository & legal license audit report
├── THIRD_PARTY_NOTICES.md          # Open-source attributions
├── .env.example                    # Environment configuration template
├── .gitignore                      # Exclusion rules for caches, builds, and videos
└── LICENSE                         # MIT License
```

---

## Getting Started

### Prerequisites
- **Python**: Version 3.11 or newer
- **Node.js**: Version 20.18 or newer (with npm)
- **Webcam**: Standard 720p or 1080p camera

### 1. Backend Setup
```bash
# Clone the repository
git clone https://github.com/Gokulayappan/MOZHI-Sign-Language-Translator.git
cd MOZHI-Sign-Language-Translator

# Create and activate a Python virtual environment
python -m venv .venv
# On Windows:
.venv\Scripts\activate
# On Linux/macOS:
source .venv/bin/activate

# Install backend dependencies
pip install websockets opencv-python mediapipe numpy

# Run all 29 automated tests
python backend/tests/run_all_tests.py

# Start the backend server (WebSocket on 8765, REST on 8000)
python backend/server.py
```

### 2. Frontend Setup
In a separate terminal:
```bash
cd frontend

# Install frontend dependencies
npm install

# Build production bundle to verify types
npm run build

# Start the Vite development server
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser:
- **Overview**: `http://localhost:5173/#/`
- **Live Translator**: `http://localhost:5173/#/translator`
- **Video Lab**: `http://localhost:5173/#/video-lab`

---

## Testing & Verification

The test suite validates both real-time stream processing and offline video analysis:

```powershell
python backend/tests/run_all_tests.py
```

```
=======================================================
RUNNING AUTOMATED TEST SUITE: SIGN LANGUAGE PLATFORM
=======================================================

test_classify_i_love_you_sign ... ok
test_classify_peace_sign ... ok
test_classify_stop_sign ... ok
test_classify_two_hand_help_sign ... ok
test_classify_two_hand_pray_sign ... ok
test_duplicate_cooldown ... ok
test_feature_extractor_fist ... ok
test_feature_extractor_open_hand ... ok
test_fingerspelling_assembly ... ok
test_inter_hand_features ... ok
test_medical_emergency_translation ... ok
test_needs_sentence_translation ... ok
test_question_sentence_translation ... ok
test_telemetry_metrics ... ok
test_temporal_hold_requirement ... ok
test_tracker_empty_frame ... ok
test_tracker_initialization ... ok
test_corrupt_video_rejection ... ok
test_empty_file_rejection ... ok
test_false_detection_deletion ... ok
test_job_cancellation_and_cleanup ... ok
test_llm_refinement_fallback_when_no_api_key ... ok
test_manual_token_addition ... ok
test_oversized_file_rejection ... ok
test_sequence_reconstruction_and_deterministic_sentence ... ok
test_synthetic_video_creation_and_sampling ... ok
test_temporal_consolidation_and_noise_filtering ... ok
test_unsupported_extension_rejection ... ok
test_user_event_editing ... ok

----------------------------------------------------------------------
Ran 29 tests in 6.436s

OK

>>> ALL 29 TESTS PASSED SUCCESSFULLY! <<<
```

---

## Authorship & Attribution

- **Lead Architect & Author**: Gokulayappan ([@Gokulayappan](https://github.com/Gokulayappan))
  - Real-Time Dual-Hand 42-Joint Tracker
  - 54-Gesture Biometric Classifier
  - Temporal Consensus & Utterance Boundary Engine
  - Deterministic Natural Language Translator
  - Video Lab Offline Analysis Engine
  - React + TypeScript User Interface
- **Third-Party Open Source Components**:
  - `isl-translator/`: Siddhant ([@Sid-V5](https://github.com/Sid-V5)), ST-GCN + Transformer research prototype (MIT License).
  - MediaPipe Tasks: Google LLC, HandLandmarker model asset (Apache License 2.0).

For full third-party notices, please refer to [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.
