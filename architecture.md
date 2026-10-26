# System Architecture & Technical Specification

**System**: AI Sign Language Translation Suite  
**Auditor**: Principal Computer Vision Engineer, ML Systems Architect & Software Auditor  
**Audit Date**: October 2026  
**Audited Roots**: 
- Primary Web & Desktop Runtime: `c:\Users\gobika\OneDrive\Desktop\new`
- Upstream Computer Vision Clone: `c:\Users\gobika\OneDrive\Desktop\new\Sign-Language-Translator`
- Native Desktop Application Studio: `c:\Users\gobika\OneDrive\Desktop\new\SignLanguage_Translator_Project`
- Sibling Continuous ISL Repository: `c:\Users\gobika\OneDrive\Desktop\Gobika\isl-translator`

---

## 1. System Context & Topology

The audited workspace contains three distinct, loosely coupled implementations that have evolved across multiple development iterations. The table below outlines the runtime topology:

```mermaid
graph TD
    subgraph Client Layer
        Browser["Modern Web Browser (Chrome/Edge)<br/>HTML5 + WebRTC Video + Canvas HUD"]
        TkinterGUI["Native Desktop GUI (Tkinter)<br/>cv2 DirectShow + Canvas Viewport"]
        CVWindow["OpenCV HighGUI Window<br/>cv2.imshow('Sign-Language-Translator')"]
    end

    subgraph Runtime Engines
        FlaskServer["Flask REST API Server (port 5000)<br/>Python 3.11.9, Werkzeug WSGI"]
        DesktopEngine["Desktop Vision Engine<br/>CameraWorker + LatestFrameBuffer"]
        CVMainLoop["Monolithic OpenCV Loop<br/>Sign-Language-Translator/main.py"]
    end

    subgraph Vision & AI
        MediaPipeTasks["Google MediaPipe Tasks HandLandmarker<br/>(hand_landmarker.task - 7.8 MB)"]
        RuleClassifier["Geometric / Heuristic Landmark Classifier<br/>(21 points, single hand)"]
        FallbackModel["FallbackSignModel (2-class hash fallback)<br/>actions: ['a', 'b']"]
    end

    subgraph Synthesis & Audio
        WebSpeech["Web Speech API<br/>SpeechSynthesisUtterance"]
        WindowsSAPI["Windows PowerShell SpVoice<br/>COM Object (SAPI.SpVoice)"]
        SentenceSynth["SentenceSynthesizer<br/>Token aggregation & punctuation"]
        LangTool["LanguageTool English Grammar API<br/>(language_tool_python)"]
    end

    Browser -->|HTTP POST /api/translate| FlaskServer
    Browser -->|Client MediaPipe Hands| WebSpeech
    FlaskServer --> MediaPipeTasks
    MediaPipeTasks --> RuleClassifier
    RuleClassifier --> SentenceSynth

    TkinterGUI --> DesktopEngine
    DesktopEngine --> MediaPipeTasks
    DesktopEngine --> RuleClassifier
    DesktopEngine --> WindowsSAPI

    CVWindow --> CVMainLoop
    CVMainLoop --> MediaPipeTasks
    CVMainLoop --> FallbackModel
    CVMainLoop --> LangTool
```

---

## 2. Component Responsibilities & Runtime Boundaries

| Component | Physical Path | Primary Responsibility | Execution Model |
| :--- | :--- | :--- | :--- |
| **Flask Web App** | `new/app.py` | Serves web UI, REST API endpoints (`/api/translate`, `/api/synthesize-sentence`, `/api/history`, `/api/lexicon`), routes database requests. | Multithreaded Werkzeug WSGI server (port 5000). |
| **Web Frontend** | `new/static/js/translator.js` | Acquires camera stream (`getUserMedia`), performs canvas overlay drawing, handles temporal gesture debouncing, formats sentence, calls Web Speech API. | Single-threaded JavaScript event loop (browser UI thread). |
| **AI Landmark Classifier** | `new/ai/gesture_recognition.py` | Ingests base64 image or raw BGR frame, runs MediaPipe HandLandmarker, classifies 21 landmarks via geometric finger extension heuristics. | Synchronous execution on Flask worker thread. |
| **Sentence Synthesizer** | `new/ai/gesture_recognition.py` (`SentenceSynthesizer`) | Merges fingerspelled letters, queries compound sentence dictionaries, adds capitalization and contextual terminal punctuation (`?`, `!`, `.`). | Deterministic in-memory string processing. |
| **Database Layer** | `new/database/database.py` | Manages SQLite database `translations.db` (lexicon tables and translation history logs). | File-backed SQLite3 (new connection per request). |
| **Desktop Application** | `new/SignLanguage_Translator_Project/desktop_app.py` | Native desktop wrapper launching Tkinter UI (`ui_app.py`). | Main thread Tkinter GUI event loop. |
| **Desktop Vision Pipeline** | `new/SignLanguage_Translator_Project/desktop/vision_pipeline.py` | Captures camera frames via OpenCV DirectShow, maintains single-slot frame buffer, runs MediaPipe tasks. | Dedicated background thread (`CameraWorker`). |
| **Desktop Recognition** | `new/SignLanguage_Translator_Project/desktop/recognition_engine.py` | Frame-level temporal stabilization, hold agreement filter (5 frames), duplicate cooldown (1.2 s). | Main controller update cycle (30 Hz timer). |
| **Desktop Speech** | `new/SignLanguage_Translator_Project/desktop/speech_service.py` | Asynchronous TTS using Windows SAPI through PowerShell COM invocations. | Dedicated daemon thread with `queue.Queue(maxsize=20)`. |
| **Upstream CV Pipeline** | `new/Sign-Language-Translator/main.py` | Legacy desktop script capturing frames from webcam, accumulating 10 frames of keypoints, predicting action, checking grammar with LanguageTool. | Monolithic single thread (synchronous blocking). |

---

## 3. End-to-End Data Flow: Camera to Sentence and TTS

### A. Web Application Pipeline (`new/app.py` + `translator.js`)

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Cam as Browser Camera (getUserMedia)
    participant JS as translator.js (Client Event Loop)
    participant CDN as MediaPipe Hands (CDN / WASM)
    participant Flask as Flask Server (/api/translate)
    participant MP as MediaPipe Task HandLandmarker
    participant Synth as SentenceSynthesizer
    participant TTS as Browser Web Speech API

    User->>Cam: Hands gestured in front of webcam
    Cam->>JS: Raw video stream (640x480 @ 30 FPS)
    loop Every 100ms (10 FPS Interval)
        alt Client MediaPipe Available
            JS->>CDN: Send video frame
            CDN-->>JS: multiHandLandmarks[]
            Note over JS: Discards all except multiHandLandmarks[0]
            JS->>JS: classifyLandmarksLocally(landmarks[0])
        else Fallback to Backend
            JS->>Flask: POST /api/translate (base64 JPEG)
            Flask->>MP: detect(mp_image)
            MP-->>Flask: HandLandmarkerResult
            Note over Flask: Discards all except hand_landmarks[0]
            Flask->>Flask: classify_landmarks(landmarks[0])
            Flask-->>JS: JSON {detected, gesture, confidence, landmarks}
        end
        JS->>JS: Temporal Hold Meter Filter (7 frames required)
        opt Sign Held >= 7 Frames (~700ms)
            JS->>JS: Commit sign token to state.sentenceTokens
            JS->>Flask: POST /api/synthesize-sentence
            Flask->>Synth: synthesize(tokens)
            Synth-->>Flask: Formatted Sentence String
            Flask-->>JS: JSON {sentence}
            JS->>User: Render sentence in UI Output
            opt User clicks Speak or Auto-Speak enabled
                JS->>TTS: window.speechSynthesis.speak(utterance)
                TTS-->>User: Spoken audio through OS audio device
            end
        end
    end
```

### B. Native Desktop Application Pipeline (`SignLanguage_Translator_Project`)

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Cam as OpenCV VideoCapture (DirectShow)
    participant CW as CameraWorker Thread
    participant LFB as LatestFrameBuffer (Single Slot)
    participant Ctrl as AppController (Tkinter Timer @ 30 Hz)
    participant MP as MediaPipe HandLandmarker (Task)
    participant RE as RecognitionEngine (Debouncer)
    participant SS as SpeechService (Thread)
    participant SAPI as Windows SpVoice (PowerShell)

    User->>Cam: User gestures in camera frame
    loop Continuous Camera Thread
        Cam->>CW: cap.read() (raw BGR frame)
        CW->>LFB: set_frame(frame, timestamp) [Overwrites obsolete frame]
    end
    loop UI Poll Timer (every 33ms)
        Ctrl->>LFB: get_latest()
        LFB-->>Ctrl: frame_bgr, t_cap, seq
        Ctrl->>MP: process_frame(frame_bgr)
        Note over MP: Discards hand_landmarks[1..N]
        MP-->>Ctrl: {gesture, confidence, landmarks}
        Ctrl->>RE: process_frame(gesture, confidence)
        alt Hold >= 5 Frames and Cooldown Passed
            RE->>RE: Commit token, synthesize sentence
            RE-->>Ctrl: RecognitionEvent(ACCEPTED, sentence)
            Ctrl->>SS: speak(sentence)
            SS->>SS: queue.put(sentence)
        end
    end
    loop Speech Worker Thread
        SS->>SAPI: powershell -Command "New-Object -ComObject SAPI.SpVoice..."
        SAPI-->>User: Audible synthesized speech
    end
```

---

## 4. Model Input/Output Contracts & Data Structures

### A. MediaPipe HandLandmarker Tasks API (`models/hand_landmarker.task`)
- **Framework**: TensorFlow Lite via Google MediaPipe Tasks Python API (`mediapipe.tasks.python.vision.HandLandmarker`).
- **Input Contract**:
  - Image Format: `mp.ImageFormat.SRGB`
  - Dimensions: Any RGB uint8 array (typically 640x480x3).
- **Output Contract**:
  - `HandLandmarkerResult`:
    - `hand_landmarks`: `List[List[NormalizedLandmark]]` (up to `num_hands=2`).
    - Each landmark contains: `x` (float in `[0.0, 1.0]`), `y` (float in `[0.0, 1.0]`), `z` (float relative depth in palm coordinates), `visibility` / `presence`.
    - `handedness`: `List[List[Category]]` (`category_name` in `{"Left", "Right"}`, `score` float).

### B. Geometric Gesture Classifier Contract (`new/ai/gesture_recognition.py`)
- **Input**:
  - `landmarks`: `List[Dict[str, float]]` of length exactly 21, corresponding to single-hand joints:
    - 0: Wrist
    - 1-4: Thumb (CMC, MCP, IP, TIP)
    - 5-8: Index (MCP, PIP, DIP, TIP)
    - 9-12: Middle (MCP, PIP, DIP, TIP)
    - 13-16: Ring (MCP, PIP, DIP, TIP)
    - 17-20: Pinky (MCP, PIP, DIP, TIP)
- **Output**:
  - Tuple `(gesture_token: str, confidence: float, translated_word: str)`:
    - Example: `("HELLO", 97.5, "Hello")`, `("YES", 92.5, "yes")`.

### C. Upstream LSTM Keras Contract (`new/Sign-Language-Translator/model.py`)
- **Architecture**: 3-Layer LSTM (`LSTM(32)` -> `LSTM(64)` -> `LSTM(32)` -> `Dense(32)` -> `Dense(actions)`).
- **Input Tensor**: `(batch_size, 10, 126)` with `dtype=float32`.
  - 10 frames sequence window.
  - 126 keypoint features per frame (63 left hand: 21x3 `[x,y,z]`, 63 right hand: 21x3 `[x,y,z]`).
- **Output Tensor**: `(batch_size, num_actions)` with `softmax` probabilities.
- **Current Runtime Status**:
  - **NON-FUNCTIONAL / MISSING CHECKPOINT**. Model weights `my_model` do not exist on disk.
  - Replaced at runtime by `FallbackSignModel` returning synthetic hashes over mean keypoint coordinates.

---

## 5. Thread Topology & Concurrency Model

```
Process: python.exe (PID 112 / app.py)
│
├── Thread 1: Main Thread (Flask Werkzeug HTTP Listener)
│   └── Dispatches HTTP worker requests
│
├── Thread 2: Flask Worker Thread (Handling /api/translate)
│   ├── Decodes base64 JPEG
│   ├── Executes MediaPipe HandLandmarker inference (synchronous C++ TFLite engine)
│   └── Executes rule-based landmark classifier
│
└── Thread 3: Werkzeug File Watcher (StatReloaderThread)
```

```
Process: python.exe (SignLanguage_Translator_Project/desktop_app.py)
│
├── Thread 1: Main GUI Thread (Tkinter mainloop)
│   ├── Renders canvas item configurations
│   ├── Dispatches 33ms poll timer
│   └── Executes RecognitionEngine state updates
│
├── Thread 2: CameraWorker Thread (Daemon)
│   ├── cv2.VideoCapture(0, cv2.CAP_DSHOW).read() loop
│   └── Writes newest frame into LatestFrameBuffer
│
└── Thread 3: SpeechWorkerThread (Daemon)
    ├── Reads text items from queue.Queue(maxsize=20)
    └── Executes subprocess.Popen(["powershell.exe", ...]) for SpVoice
```

---

## 6. Known Architectural Limitations & Missing Components

1. **Missing Neural Machine Translation (NMT)**:
   There is no continuous sign recognition engine (such as ST-GCN, CTC, or Transformer) active in the running system. Sign-to-sentence translation is handled exclusively by token concatenation and static compound dictionaries.
2. **Missing Keras Checkpoint**:
   The upstream 126-feature LSTM model (`my_model`) is completely missing from disk.
3. **Single-Hand Truncation in Feature Pipeline**:
   The MediaPipe detector extracts 2 hands, but all downstream classification modules immediately index `landmarks[0]`, discarding the second hand and handedness metadata.
4. **Subprocess TTS Overhead**:
   The desktop TTS spawns a separate `powershell.exe` process for every speech utterance, introducing a 200–500 ms invocation penalty.
