# Target System Architecture & Technical Specification

**System**: Real-Time Sign Language Translation Platform  
**Architecture Version**: 2.0  
**Date**: October 26, 2026  

---

## 1. System Topology & Logical Processing Pipeline

The platform decouples high-frame-rate user display from vision inference, temporal sequence decoding, and natural language translation.

```mermaid
graph TD
    subgraph Client ["Client Layer (React 18 + TypeScript + Vite)"]
        Cam["Browser Camera (getUserMedia)<br/>640x480 @ 30-60 FPS"]
        LocalCanvas["Local Viewport (Canvas 2D HUD)<br/>Zero-Lag Local Video Preview"]
        CaptureLoop["Adaptive Capture Worker<br/>Subsamples to 15-20 FPS with Backpressure"]
        WSClient["WebSocket Client Manager<br/>Automatic Reconnect & Heartbeat"]
        SpeechSynth["Web Speech Synthesis API<br/>Zero-Latency Browser TTS"]
        StateStore["Translator State Store<br/>Transcripts, Stage Timings, Diagnostics"]
    end

    subgraph Transport ["Bi-directional Transport (port 8765)"]
        WS["WebSocket Stream (/ws/translate)<br/>JSON Frames & Real-Time Event Protocol"]
        REST["REST API (/api/...)<br/>Session, Lexicon, History, Health"]
    end

    subgraph Backend ["Python Modular Vision & Translation Server"]
        WSServer["Asyncio WebSocket Server<br/>Thread-Safe Connection Manager"]
        FrameIngest["Bounded Ingestion Worker<br/>Drop-Oldest Policy (Queue Depth <= 1)"]
        Preproc["Preprocessing & Color Conversion<br/>BGR/RGB & Resizing"]
        
        subgraph VisionEngine ["Vision & Feature Extraction (Worker Thread)"]
            MPTasks["MediaPipe HandLandmarker Tasks<br/>hand_landmarker.task (num_hands=2)"]
            HandAlign["Handedness Classifier & Canonicalizer<br/>Left & Right Hand Segregation"]
            GeomExtract["Dual-Hand Spatial & Interaction Extractor<br/>Finger States, Palms, Wrist Distance, Mirroring"]
        end

        subgraph RecognitionEngine ["Temporal Sequence & Translation Engine"]
            TempTracker["Temporal Buffer & Motion Filter<br/>Sliding Window (15 frames)"]
            SignClassifier["Two-Hand & Single-Hand Sign Recognizer<br/>Alphabets, Numbers, Core & Conversational Signs"]
            SeqDecoder["Sequence & Utterance Boundary Decoder<br/>Hold Verification, Cooldown, Transition Suppression"]
            NLGTranslator["Sign-to-English Natural Language Translator<br/>Topic-Comment / SOV -> English SVO Restructuring"]
        end

        DiagCollector["Telemetry & Diagnostics Engine<br/>Stage Timers, FPS, Queue Depth, Memory"]
    end

    Cam --> LocalCanvas
    Cam --> CaptureLoop
    CaptureLoop -->|Backpressure Gate| WSClient
    WSClient <-->|JSON Stream| WS
    WS <--> WSServer
    WSServer --> FrameIngest
    FrameIngest --> Preproc
    Preproc --> MPTasks
    MPTasks --> HandAlign
    HandAlign --> GeomExtract
    GeomExtract --> TempTracker
    TempTracker --> SignClassifier
    SignClassifier --> SeqDecoder
    SeqDecoder --> NLGTranslator
    NLGTranslator --> DiagCollector
    DiagCollector --> WSServer
    WSServer --> WSClient
    WSClient --> StateStore
    StateStore --> LocalCanvas
    StateStore --> SpeechSynth
```

---

## 2. Component Boundaries & Execution Model

| Layer | Component | Implementation | Threading / Concurrency |
| :--- | :--- | :--- | :--- |
| **Frontend** | Browser Camera Viewport | HTML5 `<video>` + `<canvas>` | Browser Compositor Thread (60 FPS local display). |
| **Frontend** | Network Streamer | TypeScript `WebSocket` Client | JavaScript Event Loop; backpressure flag `isProcessing` drops camera frames when backend is busy. |
| **Frontend** | Application Core | React 18 Router (`/`, `/translator`) | React Virtual DOM, lightweight state updates without full-tree rerenders. |
| **Backend** | Streaming Gateway | `websockets` + `asyncio` Server | Asyncio Event Loop running on main server thread. |
| **Backend** | Ingestion Buffer | `BoundedFrameBuffer(capacity=1)` | Thread-safe single-slot buffer preventing queue accumulation. |
| **Backend** | Detection Engine | MediaPipe Tasks HandLandmarker (`hand_landmarker.task`) | Offloaded to background `ThreadPoolExecutor` worker so async event loop is never blocked. |
| **Backend** | Spatial Feature Extractor | `DualHandFeatureExtractor` | Vectorized NumPy & math calculations for left, right, and inter-hand relations. |
| **Backend** | Temporal Recognizer | `TemporalRecognitionEngine` | Sliding 15-frame window with hold consensus, velocity check, and duplicate suppression. |
| **Backend** | Sentence Translator | `SignToSentenceTranslator` | Deterministic grammatical transformation pipeline converting sign gloss sequences into natural English. |
| **Backend** | Diagnostics Monitor | `DiagnosticsTracker` | High-resolution monotonic timers recording stage latencies (`t_capture`, `t_preprocess`, `t_detect`, `t_classify`, `t_translate`). |

---

## 3. Communication Protocol & API Contracts

### 3.1 WebSocket Protocol (`/ws/translate`)

#### Client to Server: Frame Packet
```json
{
  "type": "FRAME",
  "client_timestamp": 1730000000.123,
  "frame_id": 1042,
  "image": "data:image/jpeg;base64,...",
  "config": {
    "hold_threshold": 5,
    "confidence_threshold": 0.65
  }
}
```

#### Server to Client: Recognition & Tracking Event
```json
{
  "type": "RECOGNITION_UPDATE",
  "frame_id": 1042,
  "server_timestamp": 1730000000.145,
  "hands_detected": 2,
  "hands": {
    "left": {
      "detected": true,
      "confidence": 0.94,
      "landmarks": [{"x": 0.32, "y": 0.45, "z": -0.02}, "... 21 items ..."]
    },
    "right": {
      "detected": true,
      "confidence": 0.97,
      "landmarks": [{"x": 0.68, "y": 0.44, "z": -0.01}, "... 21 items ..."]
    }
  },
  "recognition": {
    "current_token": "HELP",
    "word": "help",
    "is_stable": true,
    "confidence": 95.4,
    "hold_progress": 1.0,
    "mode": "TWO_HAND"
  },
  "sentence": {
    "provisional": "Can you please help me?",
    "finalized": "Hello, can you please help me?",
    "tokens": ["HELLO", "HELP"],
    "utterance_id": "utt_8f91a"
  },
  "pipeline_stages": {
    "capture": {"status": "Completed", "latency_ms": 2.1},
    "preprocess": {"status": "Completed", "latency_ms": 3.4},
    "tracking": {"status": "Completed", "latency_ms": 18.2},
    "feature_extract": {"status": "Completed", "latency_ms": 1.1},
    "temporal": {"status": "Completed", "latency_ms": 0.8},
    "sequence_decode": {"status": "Completed", "latency_ms": 0.4},
    "translate": {"status": "Completed", "latency_ms": 1.2},
    "finalize": {"status": "Idle", "latency_ms": 0.0},
    "speech": {"status": "Idle", "latency_ms": 0.0}
  },
  "diagnostics": {
    "fps_capture": 20.0,
    "fps_processing": 19.5,
    "total_latency_ms": 27.2,
    "frame_age_ms": 22.1,
    "queue_depth": 0,
    "dropped_frames": 0,
    "cpu_percent": 14.2,
    "memory_mb": 118.5
  }
}
```

---

## 4. Two-Hand Tracking & Landmark Data Model

Each hand is tracked using the standard 21-landmark topology:
- **0**: Wrist
- **1–4**: Thumb (CMC, MCP, IP, TIP)
- **5–8**: Index Finger (MCP, PIP, DIP, TIP)
- **9–12**: Middle Finger (MCP, PIP, DIP, TIP)
- **13–16**: Ring Finger (MCP, PIP, DIP, TIP)
- **17–20**: Pinky Finger (MCP, PIP, DIP, TIP)

### Canonical Hand Sorting:
1. `results.handedness` is evaluated for each detected hand.
2. If MediaPipe identifies `"Left"`, it is assigned to `left_hand`; `"Right"` is assigned to `right_hand`.
3. If mirror mode is active, handedness tags are inverted to match the user's egocentric perspective.
4. When both hands are present, the system calculates:
   - **Inter-Wrist Distance**: $\Delta_{wrist} = \|\mathbf{w}_{left} - \mathbf{w}_{right}\|_2$
   - **Fingertip Distances**: Contact detection between index-to-index, thumb-to-thumb, and palms.
   - **Elevation Difference**: $\Delta y = y_{left} - y_{right}$ to recognize dominant/non-dominant hand roles.
   - **Mirror Symmetry**: Verifies bilateral signing (e.g., PRAY, BOOK, CLAP, TOGETHER).

---

## 5. Continuous Temporal Recognition & Translation Pipeline

### 5.1 Temporal Stabilization Algorithm
1. **Frame Prediction**: Compute single-frame candidate token $T_t$ and confidence $C_t$.
2. **Rolling Window Consensus**: Maintain buffer of last $K=15$ frames. If a token accounts for $\ge 70\%$ of the active frames, it enters the `HOLDING` state.
3. **Acceptance Threshold**: Once held for $H \ge 5$ consecutive frames (~250 ms at 20 FPS), the token is committed as an `ACCEPTED` sign event.
4. **Duplicate Cooldown**: Enforces a 1.2-second lockout before the same discrete sign token can be committed again, unless interrupted by a `NEUTRAL` or transition pose.
5. **Utterance Boundary Detection**: If both hands drop below chest level or leave the frame for $> 1.5$ seconds, the current token sequence is finalized into a completed sentence.

### 5.2 Sign-to-English Translation Pipeline
1. **Fingerspelling Aggregation**: Groups sequences of individual letters (`["LETTER H", "LETTER E", "LETTER L", "LETTER L", "LETTER O"]`) into discrete words (`"Hello"`).
2. **Grammar Restructuring**:
   - Converts sign language Topic-Comment syntax (e.g., `"BOOK READ WANT"`) into natural English SVO (`"I want to read a book"`).
   - Inverts question structures: Signs ending in question markers (`"NAME YOU WHAT"`) are translated to interrogative sentences (`"What is your name?"`).
   - Inserts auxiliary verbs, copulas, and polite particles (`"HELP ME"` $\to$ `"Please help me"`).
3. **Terminal Punctuation**: Contextually appends `?` for interrogative clauses, `!` for urgency signs (`EMERGENCY`, `STOP`), and `.` for declarative sentences.

---

## 6. Video Lab & Offline Pipeline Architecture

### 6.1 Purpose & Coexistence
The **Video Lab** (`/video-lab`) enables non-realtime, in-depth evaluation of the sign language recognition pipeline on recorded media. It allows users to upload prerecorded signing videos, observe frame-by-frame predictions, inspect consolidated temporal segments, edit or correct recognition tokens, and compare deterministic rule-based sentence translations with optional LLM refinements.

The Video Lab and the Live Translator share the underlying `DualHandTracker` model instance to eliminate duplicate memory consumption, while running completely independent processing pipelines so that a video job never introduces lag or state corruption into live camera translation.

### 6.2 Offline Pipeline Stages
```mermaid
graph TD
    Upload["Uploaded Video (MP4, WEBM, MOV, AVI <= 50MB)"]
    Validation["File Validation & Safe Temporary Storage"]
    Sampling["OpenCV Frame Sampling (15 FPS, Bounded Memory)"]
    Tracking["Dual-Hand Tracking (MediaPipe Tasks, 42 landmarks)"]
    Classification["Gesture & Sign Classifier (54 gestures)"]
    Consolidation["Temporal Consolidation (>= 3 consecutive frames)"]
    SequenceRecon["Chronological Word-Sequence Reconstruction"]
    DetTranslation["Stage B: Deterministic SVO Grammar Engine"]
    LLMRefinement["Stage C: Optional LLM Refinement (No Hallucinated Signs)"]
    UI["Frontend Coordinated 4-Section Workspace"]

    Upload --> Validation
    Validation --> Sampling
    Sampling --> Tracking
    Tracking --> Classification
    Classification --> Consolidation
    Consolidation --> SequenceRecon
    SequenceRecon --> DetTranslation
    DetTranslation --> LLMRefinement
    LLMRefinement --> UI
```

1. **Validation & Storage**: Enforces strict format checking (`.mp4`, `.webm`, `.mov`, `.avi`) and size bounding ($\le 50\text{ MB}$). Video files are placed in an isolated temporary directory with sanitized identifiers.
2. **Streaming Frame Decoding**: Frames are sampled at 15 FPS using OpenCV `VideoCapture` generators, preventing unbounded memory consumption.
3. **Dual-Hand Tracking**: Detects left and right hand landmarks in natural coordinates (`mirror_horizontal=False` preserves authentic recorded signing orientation).
4. **Temporal Segment Consolidation**: Raw frame predictions are consolidated into discrete `TimelineEvent` records requiring $\ge 3$ consecutive frames (~200ms) to filter out transient motion noise.
5. **Ordered Sequence Reconstruction**: Gathers valid non-neutral signs chronologically and preserves intentional repetitions separated by transitions.
6. **Sentence Formation**:
   - **Stage B (Deterministic)**: Fingerspelling assembly, Topic-Comment to SVO reordering, copula insertion, and punctuation.
   - **Stage C (Optional LLM)**: Receives only the structured token sequence (never raw frames). Produces grammatical spoken language translations without inventing unsupported signs. If no API key is configured or a timeout occurs, the system falls back to the deterministic rule-based sentence and explicitly annotates the method.

### 6.3 Video Lab REST API Contracts

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/video-jobs` | Upload video binary (or multipart) with `X-Filename`. Returns job ID and metadata. |
| `GET` | `/api/video-jobs/{id}` | Polls job processing status, progress percentage, frame count, and duration. |
| `GET` | `/api/video-jobs/{id}/events` | Retrieves chronological `TimelineEvent` segments with timestamps and confidences. |
| `GET` | `/api/video-jobs/{id}/transcript` | Retrieves ordered token sequence, deterministic sentence, and LLM translation. |
| `GET` | `/api/video-jobs/{id}/video` | Streams uploaded video file with byte-range support for HTML5 `<video>` scrubbing. |
| `PATCH` | `/api/video-jobs/{id}/events/{event_id}` | Applies user token corrections (`is_user_edited: true`) and triggers re-translation. |
| `DELETE` | `/api/video-jobs/{id}/events/{event_id}` | Deletes false positive predictions and updates sentence formation. |
| `POST` | `/api/video-jobs/{id}/add-token` | Manually inserts missing sign token (`is_user_added: true`) at specified timestamp. |
| `POST` | `/api/video-jobs/{id}/form-sentence` | Re-runs deterministic sentence grammar engine with current token sequence. |
| `POST` | `/api/video-jobs/{id}/refine-llm` | Runs optional LLM refinement with target language parameter. |
| `POST` | `/api/video-jobs/{id}/cancel` | Flags job as cancelled and safely removes temporary video file from disk. |
