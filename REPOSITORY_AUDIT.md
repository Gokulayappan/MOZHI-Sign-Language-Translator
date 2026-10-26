# Repository & License Audit Report

**Date**: October 26, 2026  
**Auditor**: Repository Maintainer & Senior Software Engineer  
**Project**: MOZHI — AI-Based Real-Time Sign Language Translation Platform  
**Target Repository**: `https://github.com/Gokulayappan/MOZHI-Sign-Language-Translator.git`  
**Target Owner**: Gokulayappan (`iyappangokul2008@gmail.com`)  

---

## 1. Initial Repository State & Working Tree Audit

### 1.1 Working Directory Structure
The active workspace root at `c:\Users\gobika\OneDrive\Desktop\Gobika` contains:

| Directory / File | Description | Origin / Provenance |
| :--- | :--- | :--- |
| `backend/` | Python WebSocket & REST server, dual-hand 42-landmark tracking, 54-gesture classifier, temporal consensus engine, deterministic grammar translator, and Video Lab offline processing pipeline. | Original platform code developed for MOZHI. |
| `frontend/` | React 18 + Vite + TypeScript web application providing Live Webcam Translator, Video Lab workspace, Lexicon modal, and accessible light theme. | Original platform code developed for MOZHI. |
| `docs/` | System architecture specifications, audit reports, and implementation plans. | Original documentation for MOZHI. |
| `architecture.md` | Target system architecture and protocol contract specification. | Original documentation for MOZHI. |
| `isl-translator/` | ST-GCN + Transformer research codebase, INCLUDE dataset loaders, and Kaggle training notebooks. | Upstream clone from `https://github.com/Sid-V5/isl-translator.git`. |

### 1.2 Git State Prior to Migration
- **Root Directory (`Gobika/`)**: No Git repository was previously initialized at the workspace root.
- **Nested Directory (`isl-translator/`)**: Contained a local `.git` repository tracking upstream branch `main` at commit `a60eb49` (`Update README`). `git status -uall` confirmed a clean working tree with 0 uncommitted changes.
- **Destination Remote**: `https://github.com/Gokulayappan/MOZHI-Sign-Language-Translator.git` was initialized on GitHub with commit `7a5faac51f46089c62f3ec2357a4c36c3da87dcc` by `Gokul@08 <iyappangokul2008@gmail.com>` containing a basic 2-line `README.md`.

---

## 2. License Audit & Legal Compliance Analysis

### 2.1 Upstream Identification
1. **Component**: `isl-translator/`
   - **Upstream Repository**: `https://github.com/Sid-V5/isl-translator.git`
   - **Upstream Author**: Siddhant (`Sid-V5`) / `Legendx4060`
   - **Declared License**: MIT License (declared in `isl-translator/pyproject.toml` line 7: `license = { text = "MIT" }` and `isl-translator/README.md` lines 52–54).
   - **Standalone License File**: None. Inspection of the upstream repository confirmed that no standalone `LICENSE`, `COPYING`, or `NOTICE` file was ever committed upstream.

2. **Component**: MediaPipe HandLandmarker Tasks (`backend/models/hand_landmarker.task`, 7.8 MB)
   - **Upstream**: Google LLC (`https://github.com/google/mediapipe`)
   - **License**: Apache License 2.0
   - **Terms**: Permits free commercial and non-commercial redistribution with copyright notice and disclaimer retention.

### 2.2 License Obligations & Decision
- **Question**: Can the original license file be removed?
  - **Findings**: There was **no standalone license file** in `isl-translator/` to remove. The license declaration exists within `pyproject.toml` and `README.md`.
  - **Obligation**: Under the terms of the MIT License:
    > *"The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software."*
  - **Decision**: 
    1. Retain upstream `isl-translator/README.md` and `isl-translator/pyproject.toml` unchanged to preserve upstream attribution to Siddhant (`Sid-V5`).
    2. Maintain clear segregation between upstream research code in `isl-translator/` and the newly developed full-stack application in `backend/` and `frontend/`.
    3. Document third-party attributions in `THIRD_PARTY_NOTICES.md` acknowledging Google LLC (MediaPipe Tasks, Apache 2.0) and Siddhant (ISL ST-GCN, MIT).
    4. License the unified **MOZHI Sign Language Translator** platform under the MIT License, with copyright held by Gokulayappan.

---

## 3. Sanitization & Secrets Audit

### 3.1 Secrets & Sensitive Information
- Scanned all source files (`.py`, `.ts`, `.tsx`, `.json`, `.yaml`, `.bat`) for patterns matching OpenAI, Google, AWS, or private keys.
- **Result**: Zero hardcoded secrets, private tokens, passwords, or personal credentials detected.
- Verified that no `.env` files with live credentials exist. Provided `.env.example` with clean placeholders.

### 3.2 Temporary & Generated Artifacts Excluded
The following non-source artifacts were identified and purged/excluded via `.gitignore`:
1. `backend/temp_videos/*`: Test video uploads generated during API testing.
2. `**/__pycache__/**` & `*.pyc`: Python bytecode caches.
3. `frontend/node_modules/`: Package dependencies (re-installable via `npm install`).
4. `frontend/dist/`: Production build output (re-compilable via `npm run build`).
5. `.vscode/`, `.idea/`, `.DS_Store`, `Thumbs.db`: Local editor and OS files.
6. `isl-translator/.git/`: Nested Git metadata removed to permit `isl-translator` to be tracked as a standard source tree within the root MOZHI repository.

---

## 4. Verification & Validation Summary

| Check | Tool / Command | Result | Notes |
| :--- | :--- | :--- | :--- |
| **Backend Unit Tests** | `python backend/tests/run_all_tests.py` | **29 of 29 Passed** (100%) | 17 real-time pipeline tests + 12 video lab offline analysis tests. |
| **Frontend Compilation** | `npm run build` | **0 Errors** (Built in 1.03s) | Strict TypeScript typecheck and Vite production bundling verified. |
| **REST Health Check** | `GET /api/health` | **Healthy** (HTTP 200) | Dual-hand model loaded, session active. |
| **Video Job API** | `POST /api/video-jobs` & `GET` | **Verified** | Frame decoding, temporal consolidation, and sentence formation validated. |
| **Git Configuration** | `git config --local` | `user.name = Gokulayappan`<br/>`user.email = iyappangokul2008@gmail.com` | Verified repository-local identity. |

---

## 5. Authorship & Project Attribution

- **MOZHI Platform Lead & Author**: Gokulayappan (`Gokulayappan` / `iyappangokul2008@gmail.com`)
  - Real-Time Dual-Hand 42-Joint Tracker (`backend/vision/hand_tracker.py`)
  - 54-Gesture Biometric Classifier (`backend/recognition/gesture_classifier.py`)
  - Temporal Consensus & Boundary Engine (`backend/recognition/temporal_engine.py`)
  - Sign-to-English Deterministic Translator (`backend/translation/sentence_translator.py`)
  - Video Lab Offline Analysis Engine (`backend/video_analysis/video_processor.py`)
  - React + TypeScript User Interface & Design System (`frontend/`)
- **Upstream Contributions**:
  - `isl-translator/`: Siddhant (`Sid-V5`), ST-GCN + Transformer continuous ISL research prototype (MIT License).
  - MediaPipe Tasks: Google LLC, HandLandmarker model asset (Apache License 2.0).
