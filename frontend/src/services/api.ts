/**
 * REST API Client for AuraSign Backend (Port 8000)
 */

import { LexiconResponse, TranscriptItem } from '../types';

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
  targetLanguage: string = 'English'
): Promise<{ success: boolean; llm_refined_sentence: string; generation_method: string }> {
  try {
    const res = await fetch(`${API_BASE_URL}/video-jobs/${jobId}/refine-llm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target_language: targetLanguage })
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

