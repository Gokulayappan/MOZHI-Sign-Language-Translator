/**
 * Core Data Models & API Contracts for Sign Language Translation Platform
 */

export interface Landmark3D {
  x: number;
  y: number;
  z: number;
}

export interface HandData {
  detected: boolean;
  confidence: number;
  landmarks: Landmark3D[];
}

export interface HandsState {
  left: HandData;
  right: HandData;
}

export interface RecognitionState {
  current_token: string;
  word: string;
  confidence: number;
  mode: 'TWO_HAND' | 'SINGLE_HAND' | 'NEUTRAL' | 'UNKNOWN';
  hold_progress: number;
  is_stable: boolean;
  event_type: 'NEUTRAL' | 'HOLDING' | 'ACCEPTED' | 'STABLE_IDLE';
  details: string;
}

export interface SentenceState {
  provisional: string;
  finalized: string;
  tokens: string[];
  is_finalized: boolean;
}

export interface TranscriptItem {
  id: string;
  timestamp: number;
  text: string;
  tokens: string[];
  isEdited?: boolean;
}

export type StageStatus = 'Idle' | 'Processing' | 'Completed' | 'Warning' | 'Failed';

export interface StageTiming {
  status: StageStatus;
  latency_ms: number;
}

export interface PipelineStages {
  capture: StageTiming;
  preprocess: StageTiming;
  tracking: StageTiming;
  feature_extract: StageTiming;
  temporal: StageTiming;
  sequence_decode: StageTiming;
  translate: StageTiming;
  finalize: StageTiming;
  speech: StageTiming;
}

export interface DiagnosticsState {
  fps_processing: number;
  total_latency_ms: number;
  p95_latency_ms: number;
  frame_age_ms: number;
  queue_depth: number;
  dropped_frames: number;
  frames_processed: number;
  cpu_percent: number;
  memory_mb: number;
}

export interface ServerUpdatePacket {
  type: 'RECOGNITION_UPDATE';
  frame_id: number;
  server_timestamp: number;
  hands_detected: number;
  hands: HandsState;
  recognition: RecognitionState;
  sentence: SentenceState;
  transcript_history: TranscriptItem[];
  pipeline_stages: PipelineStages;
  diagnostics: DiagnosticsState;
}

export interface ServerWelcomePacket {
  type: 'CONNECTION_ESTABLISHED';
  session_id: string;
  hands_supported: number;
  model_loaded: boolean;
  server_time: number;
}

export interface GestureCatalogItem {
  word: string;
  mode: 'TWO_HAND' | 'SINGLE_HAND';
  category: string;
  description: string;
}

export interface LexiconResponse {
  total_gestures: number;
  gestures: Record<string, GestureCatalogItem>;
}

export type CameraStatus = 'idle' | 'requesting' | 'active' | 'paused' | 'error';

// -------------------------------------------------------------
// Video Lab & Offline Pipeline Contracts
// -------------------------------------------------------------

export interface TimelineEventItem {
  id: string;
  start_time: number;
  end_time: number;
  token: string;
  word: string;
  confidence: number;
  mode: 'TWO_HAND' | 'SINGLE_HAND' | 'UNKNOWN';
  frame_count: number;
  is_stable: boolean;
  is_user_edited?: boolean;
  is_user_added?: boolean;
  uncertainty_warning?: string | null;
}

export interface VideoJobState {
  id: string;
  filename: string;
  file_size_bytes: number;
  duration_sec: number;
  total_frames: number;
  video_fps: number;
  width: number;
  height: number;
  status: 'queued' | 'processing' | 'completed' | 'failed' | 'cancelled';
  progress_percent: number;
  frames_processed: number;
  deterministic_sentence: string;
  llm_refined_sentence?: string | null;
  llm_used: boolean;
  generation_method?: string;
  created_at: number;
  completed_at?: number | null;
  error?: string | null;
}

export interface VideoTranscriptResponse {
  job_id: string;
  ordered_sequence: string[];
  token_details: Array<{
    token: string;
    word: string;
    start_time: number;
    end_time: number;
    confidence: number;
    is_user_edited?: boolean;
    is_user_added?: boolean;
  }>;
  deterministic_sentence: string;
  llm_refined_sentence?: string | null;
  llm_used: boolean;
  generation_method: string;
}

// -------------------------------------------------------------
// ISL Dictionary & Lexicon Manifest Contracts
// -------------------------------------------------------------

export type ISLSupportLevel = 'VALIDATED_REALTIME' | 'TRAINED_MODEL' | 'DICTIONARY_REFERENCE';

export interface ISLSignEntry {
  gloss_id: string;
  display_name: string;
  category: string;
  support_level: ISLSupportLevel;
  dataset_source: string;
  handedness: 'TWO_HAND' | 'SINGLE_HAND' | 'AMBIDEXTROUS';
  description: string;
  synonyms: string[];
}

export interface ISLDictionaryResponse {
  query?: string;
  category?: string;
  support_level?: string;
  page: number;
  limit: number;
  total: number;
  results: ISLSignEntry[];
}

export interface ISLDictionarySummary {
  total_signs: number;
  counts_by_support_level: Record<string, number>;
  categories: string[];
}

// -------------------------------------------------------------
// Translation Provider & Config Contracts
// -------------------------------------------------------------

export type TranslationProviderType = 'groq' | 'mock' | 'deterministic';

export interface TranslationConfigResponse {
  active_provider: TranslationProviderType;
  is_groq_configured: boolean;
  groq_model: string;
  available_providers: TranslationProviderType[];
}

export interface TranslationResultResponse {
  sentence: string;
  source_glosses: string[];
  uncertainty_notes?: string | null;
  generation_method: string;
  status: string;
}


