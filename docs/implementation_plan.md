# Implementation Plan — Real-Time Sign Language Translation Platform

**Target Completion**: October 26, 2026  
**Execution Strategy**: Test-Driven, Dependency-Ordered Implementation  

---

## 1. Roadmap & Phase Execution

```mermaid
graph LR
    P1[Phase 1: Audit & Discovery] --> P2[Phase 2: Target Architecture]
    P2 --> P3[Phase 3: High-Performance Backend]
    P3 --> P4[Phase 4: Two-Hand Vision Engine]
    P4 --> P5[Phase 5: Temporal & Translation Engine]
    P5 --> P6[Phase 6: React + Vite Frontend]
    P6 --> P7[Phase 7: End-to-End Testing & Benchmarks]
```

---

## 2. Work Breakdown Structure

### Module 1: High-Throughput Python Backend (`backend/`)
- [x] Copy and verify official MediaPipe `hand_landmarker.task` (7.8 MB).
- [ ] Create `backend/server.py`:
  - Asyncio WebSocket server running on port 8765.
  - HTTP REST handlers for health check (`/api/health`), lexicon (`/api/lexicon`), session reset (`/api/reset`).
  - ThreadPoolExecutor for offloading CPU-intensive MediaPipe inference without blocking WebSocket ping/pong.
  - Bounded frame buffer with drop-oldest policy to eliminate frame queues.
- [ ] Create `backend/vision/hand_tracker.py`:
  - MediaPipe Tasks HandLandmarker with `num_hands=2`.
  - Canonical handedness sorting (`left_hand` vs `right_hand`).
  - Graceful handling of single left, single right, dual hands, and missing hands.
- [ ] Create `backend/vision/feature_extractor.py`:
  - 3D landmark normalization (palm-relative scale invariance).
  - Finger extension calculation (Thumb, Index, Middle, Ring, Pinky).
  - Inter-hand interaction metrics (wrist distance, palm facing, symmetry, contact).
- [ ] Create `backend/recognition/gesture_classifier.py`:
  - Single-hand alphabet (A-Z) and numbers (0-9).
  - Core single-hand signs (HELLO, GOODBYE, YES, NO, OK, PEACE, I LOVE YOU, THUMBS UP/DOWN, CALL ME, STOP, WATER, FOOD).
  - True two-hand signs (HELP, PRAY/NAMASTE, CLAP, BOOK, HEART, LOVE, MORE, TOGETHER, OPEN, CLOSE, TIME, WAIT, PLEASE, SORRY).
- [ ] Create `backend/recognition/temporal_engine.py`:
  - Rolling window debouncer with hold progress (0.0 to 1.0).
  - Neutral pose detection and duplicate suppression with 1.2s cooldown.
  - Utterance boundary detector.
- [ ] Create `backend/translation/sentence_translator.py`:
  - Fingerspelling word assembler.
  - Sign-to-English grammatical reordering (Topic-Comment / SOV to English SVO).
  - Auxiliary verbs, copulas, and terminal punctuation formatting.
- [ ] Create `backend/diagnostics/telemetry.py`:
  - Precision timers for all 9 pipeline stages.
  - FPS, latency, frame age, and memory tracking.

### Module 2: React 18 + Vite + TypeScript Frontend (`frontend/`)
- [ ] Initialize React + Vite + TypeScript project in `frontend/`.
- [ ] Establish Clean Light Theme Design System:
  - Background: `#F7F8F6`, Surfaces: `#FFFFFF` / `#F0F2EF`, Text: `#252B29` / `#68716D`, Borders: `#E1E5E1`, Accents: `#237A57` (Forest Green) & `#347F7B` (Muted Teal).
  - Zero purple, pink, neon glow, or glare effects.
- [ ] Build Page 1: Home Page (`/`):
  - Brand header with clear identity.
  - Headline explaining real-time continuous sign translation.
  - Visual preview of translation workflow.
  - Feature highlights (live dual tracking, sentence translation, speech).
  - System compatibility and technical limitations disclosure.
  - Prominent "Open Translator" navigation button.
- [ ] Build Page 2: Translator Workspace (`/translator`):
  - Two-column responsive desktop layout (camera left, translation right).
  - Live Camera Workspace:
    - Real `getUserMedia` stream.
    - Real-time 2D Canvas overlay rendering left hand (teal) and right hand (forest green) landmarks.
    - Left/Right hand tracking pills and detected hands badge.
    - Camera permission handling and controls (Start, Pause, Resume, Stop).
  - Recognition Panel:
    - Stable sign token and english word.
    - Provisional vs Finalized indicator.
    - Model confidence percentage.
    - Tracking uncertainty alerts.
  - Sentence Translator Panel:
    - Large comfortable reading area for finalized & provisional sentences.
    - Transcript history with timestamps.
    - Inline sentence editor with "User-Edited" badge.
    - Copy, Clear, Speak (TTS), and Stop Speech controls.
  - Processing Pipeline Visualizer:
    - 9 discrete stages with real status (`Idle`, `Processing`, `Completed`, `Warning`, `Failed`) and latency (ms).
  - Performance Diagnostics:
    - Capture FPS, Preview FPS, Processing Latency, Recognition Latency, Frame Age, Dropped Frames.

### Module 3: Verification, Testing & Benchmarking
- [ ] Automated Backend Unit & Integration Tests:
  - `test_hand_tracker.py`: verifies 1-hand, 2-hand, and missing-hand responses.
  - `test_gesture_classifier.py`: verifies alphabet, two-hand signs, and confidence scores.
  - `test_temporal_engine.py`: verifies hold progression, duplicate cooldown, and utterance boundary.
  - `test_sentence_translator.py`: verifies SOV to SVO translation, question formatting, and punctuation.
  - `test_backpressure.py`: verifies bounded queue behavior under rapid frame delivery.
- [ ] Automated Frontend Build & Typecheck.
- [ ] Real Browser Execution Validation:
  - Navigate between `/` and `/translator`.
  - Validate camera permissions, controls, canvas HUD, and speech synthesis.
- [ ] Document before-and-after performance benchmarks and execution instructions.
