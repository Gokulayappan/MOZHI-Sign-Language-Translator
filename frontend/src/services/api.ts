/**
 * REST API Client for MOZHI Backend (Port 8000)
 */

import {
  LexiconResponse,
  TranscriptItem,
  ISLDictionaryResponse,
  ISLSignEntry,
  TranslationConfigResponse,
  TranslationResultResponse,
  TranslationProviderType
} from '../types';

const API_BASE_URL = 'http://localhost:8000/api';

export interface HealthResponse {
  status: string;
  model_loaded: boolean;
  hands_supported: number;
  session_id: string;
  uptime_sec: number;
}

export async function fetchHealth(): Promise<HealthResponse | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/health`, { method: 'GET' });
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    console.warn('[API] Health check unreachable:', err);
    return null;
  }
}

export async function fetchLexicon(): Promise<LexiconResponse | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/lexicon`, { method: 'GET' });
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    console.warn('[API] Failed to fetch lexicon:', err);
    return null;
  }
}

export async function fetchHistory(): Promise<TranscriptItem[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/history`, { method: 'GET' });
    if (!res.ok) return [];
    const data = await res.json();
    return data.history || [];
  } catch (err) {
    console.warn('[API] Failed to fetch history:', err);
    return [];
  }
}

export async function resetSession(): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/reset`, { method: 'POST' });
    return res.ok;
  } catch (err) {
    console.warn('[API] Failed to reset session:', err);
    return false;
  }
}

export async function speakBackend(text: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/speak`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text })
    });
    return res.ok;
  } catch (err) {
    console.warn('[API] Speech backend error:', err);
    return false;
  }
}

// -------------------------------------------------------------
// Video Lab API Endpoints
// -------------------------------------------------------------

export async function uploadVideoJob(file: File): Promise<{ job_id: string; filename: string } | null> {
  try {
    // Send binary directly with X-Filename header
    const res = await fetch(`${API_BASE_URL}/video-jobs`, {
      method: 'POST',
      headers: {
        'X-Filename': encodeURIComponent(file.name),
        'Content-Type': file.type || 'video/mp4'
      },
      body: file
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || `Upload failed with HTTP ${res.status}`);
    }

    return await res.json();
  } catch (err) {
    console.error('[API] uploadVideoJob failed:', err);
    throw err;
  }
}

export async function fetchVideoJob(jobId: string): Promise<import('../types').VideoJobState | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/video-jobs/${jobId}`);
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    console.warn('[API] fetchVideoJob error:', err);
    return null;
  }
}

export async function fetchVideoEvents(jobId: string): Promise<import('../types').TimelineEventItem[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/video-jobs/${jobId}/events`);
    if (!res.ok) return [];
    const data = await res.json();
    return data.events || [];
  } catch (err) {
    console.warn('[API] fetchVideoEvents error:', err);
    return [];
  }
}

export async function fetchVideoTranscript(jobId: string): Promise<import('../types').VideoTranscriptResponse | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/video-jobs/${jobId}/transcript`);
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    console.warn('[API] fetchVideoTranscript error:', err);
    return null;
  }
}

export async function updateVideoEvent(
  jobId: string,
  eventId: string,
  newToken: string
): Promise<{ success: boolean; deterministic_sentence?: string }> {
  try {
    const res = await fetch(`${API_BASE_URL}/video-jobs/${jobId}/events/${eventId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: newToken })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('[API] updateVideoEvent error:', err);
    throw err;
  }
}

export async function deleteVideoEvent(
  jobId: string,
  eventId: string
): Promise<{ success: boolean; deterministic_sentence?: string }> {
  try {
    const res = await fetch(`${API_BASE_URL}/video-jobs/${jobId}/events/${eventId}`, {
      method: 'DELETE'
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('[API] deleteVideoEvent error:', err);
    throw err;
  }
}

export async function addManualVideoToken(
  jobId: string,
  token: string,
  timestamp?: number
): Promise<{ success: boolean; deterministic_sentence?: string }> {
  try {
    const res = await fetch(`${API_BASE_URL}/video-jobs/${jobId}/add-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, timestamp: timestamp ?? 0 })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('[API] addManualVideoToken error:', err);
    throw err;
  }
}

export async function rerunVideoSentence(
  jobId: string
): Promise<{ success: boolean; deterministic_sentence: string }> {
  try {
    const res = await fetch(`${API_BASE_URL}/video-jobs/${jobId}/form-sentence`, {
      method: 'POST'
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('[API] rerunVideoSentence error:', err);
    throw err;
  }
}

export async function refineVideoWithLlm(
  jobId: string,
  targetLanguage: string = 'English',
  provider?: string
): Promise<{ success: boolean; llm_refined_sentence: string; generation_method: string; status?: string; uncertainty_notes?: string }> {
  try {
    const payload: Record<string, any> = { target_language: targetLanguage };
    if (provider) payload.provider = provider;

    const res = await fetch(`${API_BASE_URL}/video-jobs/${jobId}/refine-llm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('[API] refineVideoWithLlm error:', err);
    throw err;
  }
}

export async function cancelVideoJob(jobId: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/video-jobs/${jobId}/cancel`, {
      method: 'POST'
    });
    return res.ok;
  } catch (err) {
    console.error('[API] cancelVideoJob error:', err);
    return false;
  }
}

export function getVideoMediaUrl(jobId: string): string {
  return `${API_BASE_URL}/video-jobs/${jobId}/video`;
}

// -------------------------------------------------------------
// ISL Dictionary & Lexicon Manifest API
// -------------------------------------------------------------

export async function fetchISLDictionary(params: {
  q?: string;
  category?: string;
  support_level?: string;
  page?: number;
  limit?: number;
} = {}): Promise<ISLDictionaryResponse | null> {
  try {
    const url = new URL(`${API_BASE_URL}/dictionary`);
    if (params.q) url.searchParams.set('q', params.q);
    if (params.category) url.searchParams.set('category', params.category);
    if (params.support_level) url.searchParams.set('support_level', params.support_level);
    if (params.page) url.searchParams.set('page', params.page.toString());
    if (params.limit) url.searchParams.set('limit', params.limit.toString());

    const res = await fetch(url.toString(), { method: 'GET' });
    if (!res.ok) return null;
    const raw = await res.json();
    if (raw && raw.data && Array.isArray(raw.data.results)) {
      return {
        total: raw.data.total,
        page: raw.data.page,
        limit: raw.data.limit,
        results: raw.data.results,
        query: params.q,
        category: params.category,
        support_level: params.support_level
      };
    }
    return raw;
  } catch (err) {
    console.error('[API] fetchISLDictionary error:', err);
    return null;
  }
}

export async function fetchISLSign(glossId: string): Promise<ISLSignEntry | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/dictionary/${encodeURIComponent(glossId)}`, { method: 'GET' });
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    console.error('[API] fetchISLSign error:', err);
    return null;
  }
}

// -------------------------------------------------------------
// Natural Language Translation API
// -------------------------------------------------------------

export async function fetchTranslationConfig(): Promise<TranslationConfigResponse | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/translation/config`, { method: 'GET' });
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    console.error('[API] fetchTranslationConfig error:', err);
    return null;
  }
}

export async function setTranslationProvider(provider: TranslationProviderType): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/translation/provider`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider })
    });
    return res.ok;
  } catch (err) {
    console.error('[API] setTranslationProvider error:', err);
    return false;
  }
}

export async function translateSequence(
  sequence: string[],
  provider?: TranslationProviderType,
  context?: string
): Promise<TranslationResultResponse | null> {
  try {
    const payload: Record<string, any> = { sequence };
    if (provider) payload.provider = provider;
    if (context) payload.context = context;

    const res = await fetch(`${API_BASE_URL}/translation/translate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    console.error('[API] translateSequence error:', err);
    return null;
  }
}


