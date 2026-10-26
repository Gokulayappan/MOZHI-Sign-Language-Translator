/**
 * Dedicated Translator Workspace Page (Route: /translator)
 * Two-column desktop layout orchestrating real-time camera streaming,
 * dual-hand tracking overlays, sentence translation, pipeline status, and diagnostics.
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Navbar } from '../components/navigation/Navbar';
import { CameraViewport } from '../components/translator/CameraViewport';
import { RecognitionPanel } from '../components/recognition/RecognitionPanel';
import { SentenceTranslatorPanel } from '../components/transcript/SentenceTranslatorPanel';
import { ProcessingPipeline } from '../components/diagnostics/ProcessingPipeline';
import { DiagnosticsPanel } from '../components/diagnostics/DiagnosticsPanel';
import { LexiconModal } from '../components/home/LexiconModal';
import { Footer } from '../components/home/Footer';
import { useCamera } from '../hooks/useCamera';
import { useSpeechSynthesis } from '../hooks/useSpeechSynthesis';
import { TranslationStreamClient } from '../services/websocket';
import {
  HandsState,
  RecognitionState,
  SentenceState,
  TranscriptItem,
  PipelineStages,
  DiagnosticsState,
  ServerUpdatePacket
} from '../types';

interface TranslatorPageProps {
  streamClient: TranslationStreamClient;
  isWsConnected: boolean;
}

const DEFAULT_HANDS: HandsState = {
  left: { detected: false, confidence: 0.0, landmarks: [] },
  right: { detected: false, confidence: 0.0, landmarks: [] }
};

const DEFAULT_RECOGNITION: RecognitionState = {
  current_token: 'NEUTRAL',
  word: '',
  confidence: 0.0,
  mode: 'NEUTRAL',
  hold_progress: 0.0,
  is_stable: false,
  event_type: 'NEUTRAL',
  details: 'Waiting for camera activation and hand gestures'
};

const DEFAULT_SENTENCE: SentenceState = {
  provisional: '',
  finalized: '',
  tokens: [],
  is_finalized: false
};

const DEFAULT_STAGES: PipelineStages = {
  capture: { status: 'Idle', latency_ms: 0 },
  preprocess: { status: 'Idle', latency_ms: 0 },
  tracking: { status: 'Idle', latency_ms: 0 },
  feature_extract: { status: 'Idle', latency_ms: 0 },
  temporal: { status: 'Idle', latency_ms: 0 },
  sequence_decode: { status: 'Idle', latency_ms: 0 },
  translate: { status: 'Idle', latency_ms: 0 },
  finalize: { status: 'Idle', latency_ms: 0 },
  speech: { status: 'Idle', latency_ms: 0 }
};

const DEFAULT_DIAGNOSTICS: DiagnosticsState = {
  fps_processing: 0.0,
  total_latency_ms: 0.0,
  p95_latency_ms: 0.0,
  frame_age_ms: 0.0,
  queue_depth: 0,
  dropped_frames: 0,
  frames_processed: 0,
  cpu_percent: 0.0,
  memory_mb: 0.0
};

export const TranslatorPage: React.FC<TranslatorPageProps> = ({ streamClient, isWsConnected }) => {
  const [lexiconOpen, setLexiconOpen] = useState<boolean>(false);

  // Subsystem hooks
  const {
    videoRef,
    status: cameraStatus,
    errorMessage: cameraError,
    startCamera,
    stopCamera,
    pauseCamera,
    resumeCamera,
    captureFrameBase64
  } = useCamera();

  const { isSpeaking, speak, stopSpeech } = useSpeechSynthesis();

  // State from backend updates
  const [hands, setHands] = useState<HandsState>(DEFAULT_HANDS);
  const [handsDetectedCount, setHandsDetectedCount] = useState<number>(0);
  const [recognition, setRecognition] = useState<RecognitionState>(DEFAULT_RECOGNITION);
  const [sentence, setSentence] = useState<SentenceState>(DEFAULT_SENTENCE);
  const [transcriptHistory, setTranscriptHistory] = useState<TranscriptItem[]>([]);
  const [pipelineStages, setPipelineStages] = useState<PipelineStages>(DEFAULT_STAGES);
  const [diagnostics, setDiagnostics] = useState<DiagnosticsState>(DEFAULT_DIAGNOSTICS);

  // Local preview FPS calculation
  const [previewFps, setPreviewFps] = useState<number>(0.0);
  const frameCountRef = useRef<number>(0);
  const lastFpsCalcTimeRef = useRef<number>(performance.now());

  // WebSocket message handler
  const handleServerMessage = useCallback((packet: ServerUpdatePacket) => {
    setHands(packet.hands);
    setHandsDetectedCount(packet.hands_detected);
    setRecognition(packet.recognition);
    setSentence(packet.sentence);
    if (packet.transcript_history) {
      setTranscriptHistory(packet.transcript_history);
    }
    setPipelineStages(packet.pipeline_stages);
    setDiagnostics(packet.diagnostics);

    // Optional auto-speak on newly finalized sentence
    if (packet.sentence.is_finalized && packet.sentence.finalized) {
      speak(packet.sentence.finalized);
    }
  }, [speak]);

  // Connect to WebSocket on mount
  useEffect(() => {
    streamClient.connect(handleServerMessage);
    return () => {
      // Do not necessarily disconnect on unmount, or clean up
    };
  }, [streamClient, handleServerMessage]);

  // Continuous Camera Streaming Loop (subsampled to 20 FPS = 50ms interval)
  useEffect(() => {
    if (cameraStatus !== 'active') return;

    let timer: number | null = null;
    let isMounted = true;

    const streamLoop = () => {
      if (!isMounted || cameraStatus !== 'active') return;

      const base64Img = captureFrameBase64();
      if (base64Img && isWsConnected) {
        streamClient.sendFrame(base64Img);
      }

      // Track preview FPS
      frameCountRef.current++;
      const now = performance.now();
      const elapsed = now - lastFpsCalcTimeRef.current;
      if (elapsed >= 1000) {
        setPreviewFps((frameCountRef.current * 1000) / elapsed);
        frameCountRef.current = 0;
        lastFpsCalcTimeRef.current = now;
      }

      timer = window.setTimeout(streamLoop, 50); // 20 FPS
    };

    timer = window.setTimeout(streamLoop, 50);

    return () => {
      isMounted = false;
      if (timer) clearTimeout(timer);
    };
  }, [cameraStatus, isWsConnected, captureFrameBase64, streamClient]);

  const handleClearTranscript = () => {
    setSentence(DEFAULT_SENTENCE);
    setTranscriptHistory([]);
    streamClient.resetSession();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', backgroundColor: 'var(--bg-main)' }}>
      <Navbar
        isWsConnected={isWsConnected}
        onOpenLexicon={() => setLexiconOpen(true)}
      />

      <main style={{ flex: 1, padding: '1.5rem 0 3rem' }}>
        <div className="container">
          {/* Page Title & Breadcrumb */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '1.25rem',
            flexWrap: 'wrap',
            gap: '0.75rem'
          }}>
            <div>
              <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
                Sign Language Translation Studio
              </h1>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                Concurrent dual-hand tracking, continuous temporal recognition, and natural sentence synthesis.
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <span className={`badge ${isWsConnected ? 'badge-success' : 'badge-warning'}`}>
                {isWsConnected ? 'WebSocket: Connected (8765)' : 'WebSocket: Offline'}
              </span>
            </div>
          </div>

          {/* Two-Column Primary Workspace Grid */}
          <div className="translator-grid">
            {/* Left Column: Live Camera & Recognition */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <CameraViewport
                videoRef={videoRef}
                cameraStatus={cameraStatus}
                errorMessage={cameraError}
                hands={hands}
                handsDetectedCount={handsDetectedCount}
                onStart={startCamera}
                onStop={stopCamera}
                onPause={pauseCamera}
                onResume={resumeCamera}
              />

              <RecognitionPanel recognition={recognition} />
            </div>

            {/* Right Column: Sentence Translator, Pipeline Status, Diagnostics */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <SentenceTranslatorPanel
                sentence={sentence}
                transcriptHistory={transcriptHistory}
                isSpeaking={isSpeaking}
                onSpeak={speak}
                onStopSpeech={stopSpeech}
                onClear={handleClearTranscript}
              />

              <ProcessingPipeline stages={pipelineStages} />

              <DiagnosticsPanel diagnostics={diagnostics} previewFps={previewFps} />
            </div>
          </div>
        </div>
      </main>

      <Footer />

      <LexiconModal
        isOpen={lexiconOpen}
        onClose={() => setLexiconOpen(false)}
      />
    </div>
  );
};
