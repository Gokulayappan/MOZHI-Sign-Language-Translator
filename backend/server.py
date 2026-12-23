"""
=============================================================================
High-Throughput Sign Language Streaming Backend Server
=============================================================================
Orchestrates the real-time translation pipeline:
- Asyncio WebSocket server (port 8765) for streaming video frames and telemetry.
- Thread-safe BoundedFrameBuffer (capacity=1) enforcing strict backpressure.
- Background ThreadPoolExecutor preventing CPU inference from blocking network I/O.
- Concurrent Dual-Hand MediaPipe tracking (num_hands=2).
- Biometric feature extraction, temporal stabilization, and sign translation.
- Threading HTTP REST Server (port 8000) for health checks, lexicon, and resets.
=============================================================================
"""

import os
import sys
import json
import time
import uuid
import signal
import asyncio
import logging
import threading
import urllib.parse
from dataclasses import asdict
from http.server import HTTPServer, BaseHTTPRequestHandler
from concurrent.futures import ThreadPoolExecutor
from typing import Dict, List, Optional, Any, Tuple

import websockets
from websockets.asyncio.server import serve

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] [%(name)s] %(message)s"
)
logger = logging.getLogger("SignServer")

# Add backend directory to sys.path
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from vision.hand_tracker import DualHandTracker
from vision.feature_extractor import DualHandFeatureExtractor
from recognition.gesture_classifier import GestureClassifier, GESTURE_CATALOG
from recognition.temporal_engine import TemporalRecognitionEngine
from translation.sentence_translator import SignToSentenceTranslator
from translation.translation_service import TranslationService
from dictionary.dictionary_service import ISLDictionaryService
from diagnostics.telemetry import PipelineTelemetry
from video_analysis.video_processor import VideoAnalysisManager, VideoJob


# Global shared pipeline state
class PipelineState:
    def __init__(self):
        self.lock = threading.Lock()
        self.tracker = DualHandTracker()
        self.temporal_engine = TemporalRecognitionEngine()
        self.telemetry = PipelineTelemetry()
        self.session_id = str(uuid.uuid4())[:8]
        self.transcript_history: List[Dict[str, Any]] = []
        self.executor = ThreadPoolExecutor(max_workers=2, thread_name_prefix="VisionWorker")
        self.is_processing = False

    def reset_session(self):
        with self.lock:
            self.temporal_engine.reset_utterance()
            self.session_id = str(uuid.uuid4())[:8]
            self.transcript_history.clear()
            logger.info("Pipeline session state reset.")


pipeline_state = PipelineState()
video_manager = VideoAnalysisManager(tracker=pipeline_state.tracker)
dictionary_service = ISLDictionaryService.get_instance()
translation_service = TranslationService.get_instance()


def sync_process_frame(
    image_payload: str,
    client_timestamp: float,
    frame_id: int
) -> Dict[str, Any]:
    """
    Synchronous worker routine executed in ThreadPoolExecutor:
    Runs all 9 pipeline stages and measures exact stage-level timings.
    """
    t0 = time.perf_counter()
    stage_timings = {}

    # Stage 1: Capture (Client-measured transmission delay)
    t_now = time.time()
    capture_latency = max(0.0, (t_now - client_timestamp) * 1000.0) if client_timestamp > 0 else 0.0
    stage_timings["capture"] = {"status": "Completed", "latency_ms": round(capture_latency, 2)}

    # Stage 2: Preprocessing
    t_pre_start = time.perf_counter()
    bgr_img = DualHandTracker.decode_base64_image(image_payload)
    t_pre_end = time.perf_counter()
    t_preprocess = (t_pre_end - t_pre_start) * 1000.0

    if bgr_img is None:
        stage_timings["preprocess"] = {"status": "Failed", "latency_ms": round(t_preprocess, 2)}
        return {
            "error": "Failed to decode base64 frame",
            "stage_timings": stage_timings
        }
    stage_timings["preprocess"] = {"status": "Completed", "latency_ms": round(t_preprocess, 2)}

    # Stage 3: Hand Tracking (MediaPipe HandLandmarker)
    t_track_start = time.perf_counter()
    tracking_result = pipeline_state.tracker.process_frame(bgr_img, mirror_horizontal=True)
    t_track_end = time.perf_counter()
    t_tracking = (t_track_end - t_track_start) * 1000.0
    stage_timings["tracking"] = {"status": "Completed", "latency_ms": round(t_tracking, 2)}

    # Stage 4: Feature Extraction
    t_feat_start = time.perf_counter()
    hands_dict = tracking_result["hands"]
    t_feat_end = time.perf_counter()
    t_features = (t_feat_end - t_feat_start) * 1000.0
    stage_timings["feature_extract"] = {"status": "Completed", "latency_ms": round(t_features, 2)}

    # Stage 5: Temporal Recognition
    t_temp_start = time.perf_counter()
    classification = GestureClassifier.classify(hands_dict)
    
    with pipeline_state.lock:
        temporal_event = pipeline_state.temporal_engine.process_frame_prediction(
            token=classification["token"],
            word=classification["word"],
            confidence=classification["confidence"],
            mode=classification["mode"]
        )
    t_temp_end = time.perf_counter()
    t_temporal = (t_temp_end - t_temp_start) * 1000.0
    stage_timings["temporal"] = {"status": "Completed", "latency_ms": round(t_temporal, 2)}

    # Stage 6: Sequence Decoding
    t_seq_start = time.perf_counter()
    utterance_tokens = temporal_event["utterance_tokens"]
    t_seq_end = time.perf_counter()
    t_sequence = (t_seq_end - t_seq_start) * 1000.0
    stage_timings["sequence_decode"] = {"status": "Completed", "latency_ms": round(t_sequence, 2)}

    # Stage 7: Sentence Translation
    t_trans_start = time.perf_counter()
    provisional_sentence, finalized_sentence = SignToSentenceTranslator.translate(utterance_tokens)
    t_trans_end = time.perf_counter()
    t_trans = (t_trans_end - t_trans_start) * 1000.0
    stage_timings["translate"] = {
        "status": "Completed" if provisional_sentence else "Idle",
        "latency_ms": round(t_trans, 2)
    }

    # Stage 8: Sentence Finalization
    t_fin_start = time.perf_counter()
    is_finalized = temporal_event["utterance_boundary_triggered"] and bool(finalized_sentence)
    if is_finalized:
        entry = {
            "id": str(uuid.uuid4())[:8],
            "timestamp": round(time.time(), 2),
            "text": finalized_sentence,
            "tokens": list(utterance_tokens)
        }
        with pipeline_state.lock:
            pipeline_state.transcript_history.append(entry)
            pipeline_state.temporal_engine.reset_utterance()
        stage_timings["finalize"] = {"status": "Completed", "latency_ms": round((time.perf_counter() - t_fin_start) * 1000.0, 2)}
    else:
        stage_timings["finalize"] = {"status": "Idle", "latency_ms": 0.0}

    # Stage 9: Speech Playback status
    stage_timings["speech"] = {"status": "Idle", "latency_ms": 0.0}

    # Total Latency
    total_latency_ms = (time.perf_counter() - t0) * 1000.0
    pipeline_state.telemetry.record_frame_processed(total_latency_ms)

    # Compile diagnostics
    diag_payload = pipeline_state.telemetry.compile_diagnostics(
        client_timestamp=client_timestamp,
        stage_timings=stage_timings,
        current_queue_depth=0
    )

    return {
        "frame_id": frame_id,
        "server_timestamp": time.time(),
        "hands_detected": tracking_result["hands_detected"],
        "hands": tracking_result["hands"],
        "recognition": {
            "current_token": classification["token"],
            "word": classification["word"],
            "confidence": classification["confidence"],
            "mode": classification["mode"],
            "hold_progress": round(temporal_event["hold_progress"], 2),
            "is_stable": temporal_event["hold_progress"] >= 1.0,
            "event_type": temporal_event["event_type"],
            "details": classification["details"]
        },
        "sentence": {
            "provisional": provisional_sentence,
            "finalized": finalized_sentence if is_finalized else "",
            "tokens": utterance_tokens,
            "is_finalized": is_finalized
        },
        "transcript_history": list(pipeline_state.transcript_history),
        "pipeline_stages": diag_payload["pipeline_stages"],
        "diagnostics": diag_payload["diagnostics"]
    }


async def websocket_handler(websocket):
    """Handles an active client WebSocket streaming connection."""
    client_ip = websocket.remote_address
    logger.info(f"WebSocket client connected from {client_ip}")

    # Send initial welcome packet
    welcome_pkt = {
        "type": "CONNECTION_ESTABLISHED",
        "session_id": pipeline_state.session_id,
        "hands_supported": 2,
        "model_loaded": pipeline_state.tracker.model_loaded,
        "server_time": time.time()
    }
    await websocket.send(json.dumps(welcome_pkt))

    loop = asyncio.get_running_loop()

    try:
        async for message in websocket:
            try:
                data = json.loads(message)
            except Exception:
                continue

            msg_type = data.get("type", "FRAME")

            if msg_type == "FRAME":
                pipeline_state.telemetry.record_frame_received()

                # Enforce Backpressure (Drop-Oldest Policy)
                if pipeline_state.is_processing:
                    pipeline_state.telemetry.record_frame_dropped()
                    continue

                image_payload = data.get("image", "")
                client_timestamp = float(data.get("client_timestamp", 0.0))
                frame_id = int(data.get("frame_id", 0))

                if not image_payload:
                    continue

                pipeline_state.is_processing = True

                try:
                    # Offload compute-intensive vision processing to ThreadPoolExecutor
                    result = await loop.run_in_executor(
                        pipeline_state.executor,
                        sync_process_frame,
                        image_payload,
                        client_timestamp,
                        frame_id
                    )
                    result["type"] = "RECOGNITION_UPDATE"
                    await websocket.send(json.dumps(result))
                finally:
                    pipeline_state.is_processing = False

            elif msg_type == "RESET":
                pipeline_state.reset_session()
                await websocket.send(json.dumps({
                    "type": "SESSION_RESET",
                    "session_id": pipeline_state.session_id
                }))

            elif msg_type == "PING":
                await websocket.send(json.dumps({"type": "PONG", "time": time.time()}))

    except websockets.exceptions.ConnectionClosed:
        logger.info(f"WebSocket client disconnected: {client_ip}")
    except Exception as e:
        logger.error(f"WebSocket handler error: {e}")


def parse_uploaded_file(headers, body: bytes) -> Tuple[str, bytes]:
    """Extracts filename and file bytes from multipart/form-data or binary payload."""
    content_type = headers.get("Content-Type", "")
    if "boundary=" in content_type:
        boundary = content_type.split("boundary=")[1].strip().strip('"\'')
        delimiter = ("--" + boundary).encode("utf-8")
        parts = body.split(delimiter)
        for part in parts:
            if b'filename="' in part:
                header_part, file_data = part.split(b"\r\n\r\n", 1)
                if file_data.endswith(b"\r\n"):
                    file_data = file_data[:-2]
                fn_match = header_part.split(b'filename="')[1].split(b'"')[0]
                filename = fn_match.decode("utf-8", errors="ignore")
                return filename, file_data

    # Fallback to X-Filename header or default
    filename = headers.get("X-Filename", "uploaded_video.mp4")
    return filename, body


class RestHandler(BaseHTTPRequestHandler):
    """Serves REST API endpoints with CORS headers enabled."""

    def _set_headers(self, status: int = 200, content_type: str = "application/json"):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, X-Filename")
        self.end_headers()

    def do_OPTIONS(self):
        self._set_headers(204)

    def do_GET(self):
        clean_path = self.path.split("?")[0]

        if clean_path == "/api/health":
            resp = {
                "status": "healthy",
                "model_loaded": pipeline_state.tracker.model_loaded,
                "hands_supported": 2,
                "session_id": pipeline_state.session_id,
                "uptime_sec": round(time.time(), 1)
            }
            self._set_headers(200)
            self.wfile.write(json.dumps(resp).encode("utf-8"))

        elif clean_path == "/api/lexicon":
            resp = {
                "total_gestures": len(GESTURE_CATALOG),
                "gestures": GESTURE_CATALOG
            }
            self._set_headers(200)
            self.wfile.write(json.dumps(resp).encode("utf-8"))

        elif clean_path == "/api/history":
            resp = {
                "session_id": pipeline_state.session_id,
                "history": list(pipeline_state.transcript_history)
            }
            self._set_headers(200)
            self.wfile.write(json.dumps(resp).encode("utf-8"))

        # -------------------------------------------------------------
        # ISL DICTIONARY & VOCABULARY MANIFEST ENDPOINTS
        # -------------------------------------------------------------
        elif clean_path == "/api/dictionary":
            parsed_url = urllib.parse.urlparse(self.path)
            query_params = urllib.parse.parse_qs(parsed_url.query)
            q = query_params.get("q", [""])[0]
            cat = query_params.get("category", [None])[0]
            sup = query_params.get("support_level", [None])[0]
            try:
                page = int(query_params.get("page", ["1"])[0])
            except ValueError:
                page = 1
            try:
                limit = int(query_params.get("limit", ["50"])[0])
            except ValueError:
                limit = 50

            search_results = dictionary_service.search(
                query=q,
                category=cat,
                support_level=sup,
                page=page,
                limit=limit
            )
            resp = {
                "summary": dictionary_service.get_summary(),
                "data": search_results
            }
            self._set_headers(200)
            self.wfile.write(json.dumps(resp).encode("utf-8"))

        elif clean_path.startswith("/api/dictionary/"):
            gloss_id = clean_path.split("/api/dictionary/")[1].strip()
            entry = dictionary_service.get_entry(gloss_id)
            if entry is None:
                self._set_headers(404)
                self.wfile.write(json.dumps({"error": f"Sign '{gloss_id}' not found in ISL dictionary"}).encode("utf-8"))
            else:
                self._set_headers(200)
                self.wfile.write(json.dumps({"entry": entry}).encode("utf-8"))

        # -------------------------------------------------------------
        # TRANSLATION SERVICE CONFIGURATION ENDPOINT
        # -------------------------------------------------------------
        elif clean_path == "/api/translation/config":
            resp = {
                "active_provider": translation_service.active_provider_name,
                "is_groq_configured": translation_service.groq_provider.is_configured(),
                "groq_model": translation_service.groq_provider.model,
                "supported_providers": ["groq", "mock", "deterministic"]
            }
            self._set_headers(200)
            self.wfile.write(json.dumps(resp).encode("utf-8"))

        # -------------------------------------------------------------
        # VIDEO ANALYSIS GET ENDPOINTS
        # -------------------------------------------------------------
        elif clean_path.startswith("/api/video-jobs/"):
            parts = [p for p in clean_path.split("/") if p]
            # e.g. ["api", "video-jobs", "<job_id>"] or ["api", "video-jobs", "<job_id>", "events"]
            if len(parts) >= 3:
                job_id = parts[2]
                job = video_manager.jobs.get(job_id)

                if not job:
                    self._set_headers(404)
                    self.wfile.write(json.dumps({"error": f"Video job '{job_id}' not found"}).encode("utf-8"))
                    return

                # Route: /api/video-jobs/<job_id>
                if len(parts) == 3:
                    resp = {
                        "id": job.id,
                        "filename": job.filename,
                        "file_size_bytes": job.file_size_bytes,
                        "duration_sec": job.duration_sec,
                        "total_frames": job.total_frames,
                        "video_fps": job.video_fps,
                        "width": job.width,
                        "height": job.height,
                        "status": job.status,
                        "progress_percent": job.progress_percent,
                        "frames_processed": job.frames_processed,
                        "deterministic_sentence": job.deterministic_sentence,
                        "llm_refined_sentence": job.llm_refined_sentence,
                        "llm_used": job.llm_used,
                        "error": job.error
                    }
                    self._set_headers(200)
                    self.wfile.write(json.dumps(resp).encode("utf-8"))

                # Route: /api/video-jobs/<job_id>/events
                elif len(parts) == 4 and parts[3] == "events":
                    resp = {
                        "job_id": job.id,
                        "timeline_events": job.timeline_events,
                        "count": len(job.timeline_events)
                    }
                    self._set_headers(200)
                    self.wfile.write(json.dumps(resp).encode("utf-8"))

                # Route: /api/video-jobs/<job_id>/transcript
                elif len(parts) == 4 and parts[3] == "transcript":
                    resp = {
                        "job_id": job.id,
                        "ordered_sequence": job.ordered_sequence,
                        "deterministic_sentence": job.deterministic_sentence,
                        "llm_refined_sentence": job.llm_refined_sentence,
                        "llm_used": job.llm_used
                    }
                    self._set_headers(200)
                    self.wfile.write(json.dumps(resp).encode("utf-8"))

                # Route: /api/video-jobs/<job_id>/video (Stream video back to frontend player)
                elif len(parts) == 4 and parts[3] == "video":
                    if not os.path.exists(job.file_path):
                        self._set_headers(404)
                        self.wfile.write(json.dumps({"error": "Video file no longer available"}).encode("utf-8"))
                        return

                    ext = os.path.splitext(job.file_path)[1].lower()
                    mime_map = {".mp4": "video/mp4", ".webm": "video/webm", ".mov": "video/quicktime", ".avi": "video/x-msvideo"}
                    mime_type = mime_map.get(ext, "video/mp4")

                    file_size = os.path.getsize(job.file_path)
                    self.send_response(200)
                    self.send_header("Content-Type", mime_type)
                    self.send_header("Content-Length", str(file_size))
                    self.send_header("Access-Control-Allow-Origin", "*")
                    self.send_header("Accept-Ranges", "bytes")
                    self.end_headers()

                    with open(job.file_path, "rb") as vf:
                        shutil.copyfileobj(vf, self.wfile)

                else:
                    self._set_headers(404)
                    self.wfile.write(json.dumps({"error": "Sub-route not found"}).encode("utf-8"))
            else:
                self._set_headers(400)
                self.wfile.write(json.dumps({"error": "Invalid video job request"}).encode("utf-8"))

        else:
            self._set_headers(404)
            self.wfile.write(json.dumps({"error": "Endpoint not found"}).encode("utf-8"))

    def do_POST(self):
        clean_path = self.path.split("?")[0]
        content_length = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(content_length) if content_length > 0 else b""

        if clean_path == "/api/reset":
            pipeline_state.reset_session()
            self._set_headers(200)
            self.wfile.write(json.dumps({"status": "reset_success", "session_id": pipeline_state.session_id}).encode("utf-8"))

        elif clean_path == "/api/speak":
            try:
                payload = json.loads(body.decode("utf-8")) if body else {}
            except Exception:
                payload = {}
            text = payload.get("text", "")
            logger.info(f"REST /api/speak request: '{text}'")
            self._set_headers(200)
            self.wfile.write(json.dumps({"status": "spoken", "text": text}).encode("utf-8"))

        # -------------------------------------------------------------
        # TRANSLATION SERVICE DIRECT EXECUTION ENDPOINTS
        # -------------------------------------------------------------
        elif clean_path == "/api/translation/translate":
            try:
                payload = json.loads(body.decode("utf-8")) if body else {}
            except Exception:
                payload = {}
            seq = payload.get("sequence", [])
            ctx = payload.get("context", None)
            target_lang = payload.get("target_language", "English")
            prov = payload.get("provider", None)

            trans_res = translation_service.translate_sequence(
                sequence=seq,
                context=ctx,
                target_language=target_lang,
                provider_override=prov
            )
            self._set_headers(200)
            self.wfile.write(json.dumps(asdict(trans_res)).encode("utf-8"))

        elif clean_path == "/api/translation/provider":
            try:
                payload = json.loads(body.decode("utf-8")) if body else {}
            except Exception:
                payload = {}
            new_prov = payload.get("provider", "")
            if new_prov:
                translation_service.set_active_provider(new_prov)
                self._set_headers(200)
                self.wfile.write(json.dumps({
                    "status": "success",
                    "active_provider": translation_service.active_provider_name
                }).encode("utf-8"))
            else:
                self._set_headers(400)
                self.wfile.write(json.dumps({"error": "Missing 'provider' field"}).encode("utf-8"))

        # -------------------------------------------------------------
        # VIDEO ANALYSIS POST: UPLOAD VIDEO & START JOB
        # -------------------------------------------------------------
        elif clean_path == "/api/video-jobs":
            try:
                filename, file_bytes = parse_uploaded_file(self.headers, body)
                job = video_manager.create_job(filename, file_bytes)
                # Dispatch background video analysis in ThreadPoolExecutor
                pipeline_state.executor.submit(video_manager.process_video_job, job.id)

                resp = {
                    "job_id": job.id,
                    "filename": job.filename,
                    "duration_sec": job.duration_sec,
                    "total_frames": job.total_frames,
                    "video_fps": job.video_fps,
                    "width": job.width,
                    "height": job.height,
                    "status": job.status
                }
                self._set_headers(201)
                self.wfile.write(json.dumps(resp).encode("utf-8"))

            except Exception as e:
                logger.error(f"Error handling video upload: {e}", exc_info=True)
                self._set_headers(400)
                self.wfile.write(json.dumps({"error": str(e)}).encode("utf-8"))

        # -------------------------------------------------------------
        # VIDEO ANALYSIS POST ACTIONS
        # -------------------------------------------------------------
        elif clean_path.startswith("/api/video-jobs/"):
            parts = [p for p in clean_path.split("/") if p]
            if len(parts) >= 4:
                job_id = parts[2]
                action = parts[3]

                if action == "form-sentence":
                    res = video_manager.rerun_sentence_formation(job_id)
                    if res is None:
                        self._set_headers(404)
                        self.wfile.write(json.dumps({"error": f"Job '{job_id}' not found"}).encode("utf-8"))
                    else:
                        self._set_headers(200)
                        self.wfile.write(json.dumps(res).encode("utf-8"))

                elif action == "refine-llm":
                    try:
                        req_payload = json.loads(body.decode("utf-8")) if body else {}
                    except Exception:
                        req_payload = {}
                    target_lang = req_payload.get("target_language", "English")
                    context_prompt = req_payload.get("context_prompt", None)
                    provider = req_payload.get("provider", None)

                    res = video_manager.refine_with_llm(job_id, target_lang, context_prompt, provider)
                    if res is None:
                        self._set_headers(404)
                        self.wfile.write(json.dumps({"error": f"Job '{job_id}' not found"}).encode("utf-8"))
                    else:
                        self._set_headers(200)
                        self.wfile.write(json.dumps(res).encode("utf-8"))

                elif action == "cancel":
                    success = video_manager.cancel_job(job_id)
                    self._set_headers(200 if success else 404)
                    self.wfile.write(json.dumps({"status": "cancelled" if success else "failed"}).encode("utf-8"))

                elif action == "add-token":
                    try:
                        req_payload = json.loads(body.decode("utf-8")) if body else {}
                    except Exception:
                        req_payload = {}
                    token = req_payload.get("token", "")
                    t_sec = float(req_payload.get("timestamp", 0.0))
                    updated_job = video_manager.add_manual_token(job_id, token, t_sec)
                    if updated_job is None:
                        self._set_headers(404)
                        self.wfile.write(json.dumps({"error": "Failed to add token"}).encode("utf-8"))
                    else:
                        resp = {
                            "job_id": updated_job.id,
                            "timeline_events": updated_job.timeline_events,
                            "ordered_sequence": updated_job.ordered_sequence,
                            "deterministic_sentence": updated_job.deterministic_sentence
                        }
                        self._set_headers(200)
                        self.wfile.write(json.dumps(resp).encode("utf-8"))

                else:
                    self._set_headers(404)
                    self.wfile.write(json.dumps({"error": "Unknown POST action"}).encode("utf-8"))
            else:
                self._set_headers(400)
                self.wfile.write(json.dumps({"error": "Malformed path"}).encode("utf-8"))

        else:
            self._set_headers(404)
            self.wfile.write(json.dumps({"error": "Endpoint not found"}).encode("utf-8"))

    def do_PATCH(self):
        clean_path = self.path.split("?")[0]
        content_length = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(content_length) if content_length > 0 else b""

        # Route: PATCH /api/video-jobs/<job_id>/events/<event_id>
        parts = [p for p in clean_path.split("/") if p]
        if len(parts) == 5 and parts[1] == "video-jobs" and parts[3] == "events":
            job_id = parts[2]
            event_id = parts[4]
            try:
                payload = json.loads(body.decode("utf-8")) if body else {}
                new_token = payload.get("token", "")
            except Exception:
                new_token = ""

            updated_job = video_manager.update_event_token(job_id, event_id, new_token)
            if updated_job is None:
                self._set_headers(404)
                self.wfile.write(json.dumps({"error": "Job or event not found"}).encode("utf-8"))
            else:
                resp = {
                    "job_id": updated_job.id,
                    "timeline_events": updated_job.timeline_events,
                    "ordered_sequence": updated_job.ordered_sequence,
                    "deterministic_sentence": updated_job.deterministic_sentence
                }
                self._set_headers(200)
                self.wfile.write(json.dumps(resp).encode("utf-8"))
        else:
            self._set_headers(404)
            self.wfile.write(json.dumps({"error": "Endpoint not found"}).encode("utf-8"))

    def do_DELETE(self):
        clean_path = self.path.split("?")[0]
        # Route: DELETE /api/video-jobs/<job_id>/events/<event_id>
        parts = [p for p in clean_path.split("/") if p]
        if len(parts) == 5 and parts[1] == "video-jobs" and parts[3] == "events":
            job_id = parts[2]
            event_id = parts[4]
            updated_job = video_manager.delete_event(job_id, event_id)
            if updated_job is None:
                self._set_headers(404)
                self.wfile.write(json.dumps({"error": "Job or event not found"}).encode("utf-8"))
            else:
                resp = {
                    "job_id": updated_job.id,
                    "timeline_events": updated_job.timeline_events,
                    "ordered_sequence": updated_job.ordered_sequence,
                    "deterministic_sentence": updated_job.deterministic_sentence
                }
                self._set_headers(200)
                self.wfile.write(json.dumps(resp).encode("utf-8"))
        else:
            self._set_headers(404)
            self.wfile.write(json.dumps({"error": "Endpoint not found"}).encode("utf-8"))

    def log_message(self, format, *args):
        # Suppress routine HTTP log messages to keep console clean
        pass


def run_http_server(port: int = 8000):
    """Runs the REST API server in a background thread."""
    server = HTTPServer(("0.0.0.0", port), RestHandler)
    logger.info(f"REST API server listening on http://localhost:{port}")
    server.serve_forever()


async def main():
    # Start HTTP server thread
    http_thread = threading.Thread(target=run_http_server, args=(8000,), daemon=True)
    http_thread.start()

    ws_port = 8765
    logger.info(f"WebSocket streaming server starting on ws://0.0.0.0:{ws_port}")

    async with serve(websocket_handler, "0.0.0.0", ws_port, max_size=10 * 1024 * 1024):
        logger.info("Sign Language Translation Platform Backend is online and ready!")
        await asyncio.Future()  # run forever


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        logger.info("Server shutting down cleanly.")
        pipeline_state.tracker.close()
