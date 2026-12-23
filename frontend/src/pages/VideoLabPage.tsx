/**
 * Video Lab Page (/video-lab)
 * Offline signing video testing, frame-by-frame prediction analysis,
 * temporal consensus inspection, word sequence editing, and sentence formation.
 */

import React, { useState, useEffect, useRef } from 'react';
import { Navbar } from '../components/navigation/Navbar';
import { VideoUploader } from '../components/video-lab/VideoUploader';
import { VideoPlayerView, VideoPlayerRef } from '../components/video-lab/VideoPlayerView';
import { RecognitionTimeline } from '../components/video-lab/RecognitionTimeline';
import { SequenceEditor } from '../components/video-lab/SequenceEditor';
import { FinalSentenceCard } from '../components/video-lab/FinalSentenceCard';
import {
  uploadVideoJob,
  fetchVideoJob,
  fetchVideoEvents,
  fetchVideoTranscript,
  updateVideoEvent,
  deleteVideoEvent,
  addManualVideoToken,
  rerunVideoSentence,
  refineVideoWithLlm,
  cancelVideoJob
} from '../services/api';
import { VideoJobState, TimelineEventItem, VideoTranscriptResponse } from '../types';
import { FlaskConical, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

interface VideoLabPageProps {
  isWsConnected?: boolean;
}

export const VideoLabPage: React.FC<VideoLabPageProps> = ({ isWsConnected = false }) => {
  const [activeJob, setActiveJob] = useState<VideoJobState | null>(null);
  const [events, setEvents] = useState<TimelineEventItem[]>([]);
  const [transcript, setTranscript] = useState<VideoTranscriptResponse | null>(null);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [isRefiningLlm, setIsRefiningLlm] = useState<boolean>(false);
  const [isProcessingEditor, setIsProcessingEditor] = useState<boolean>(false);
  const [currentPlaybackTime, setCurrentPlaybackTime] = useState<number>(0);

  const videoPlayerRef = useRef<VideoPlayerRef>(null);
  const pollingRef = useRef<number | null>(null);

  // Clear polling on unmount
  useEffect(() => {
    return () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
      }
    };
  }, []);

  // Poll job status until complete or failed
  const startPollingJob = (jobId: string) => {
    if (pollingRef.current) clearInterval(pollingRef.current);

    pollingRef.current = window.setInterval(async () => {
      const job = await fetchVideoJob(jobId);
      if (!job) return;

      setActiveJob(job);

      if (job.status === 'completed') {
        if (pollingRef.current) clearInterval(pollingRef.current);
        // Load events & transcript
        const [evs, tr] = await Promise.all([
          fetchVideoEvents(jobId),
          fetchVideoTranscript(jobId)
        ]);
        setEvents(evs);
        setTranscript(tr);
      } else if (job.status === 'failed' || job.status === 'cancelled') {
        if (pollingRef.current) clearInterval(pollingRef.current);
      }
    }, 800);
  };

  const handleUpload = async (file: File) => {
    setIsUploading(true);
    setEvents([]);
    setTranscript(null);

    try {
      const res = await uploadVideoJob(file);
      if (res && res.job_id) {
        // Fetch initial job state
        const job = await fetchVideoJob(res.job_id);
        setActiveJob(job);
        startPollingJob(res.job_id);
      }
    } finally {
      setIsUploading(false);
    }
  };

  const handleCancelJob = async () => {
    if (!activeJob) return;
    await cancelVideoJob(activeJob.id);
    const updated = await fetchVideoJob(activeJob.id);
    if (updated) setActiveJob(updated);
    if (pollingRef.current) clearInterval(pollingRef.current);
  };

  const handleReset = () => {
    if (pollingRef.current) clearInterval(pollingRef.current);
    setActiveJob(null);
    setEvents([]);
    setTranscript(null);
  };

  const handleSelectEvent = (event: TimelineEventItem) => {
    videoPlayerRef.current?.seekTo(event.start_time);
  };

  const handleUpdateToken = async (eventId: string, newToken: string) => {
    if (!activeJob) return;
    setIsProcessingEditor(true);
    try {
      await updateVideoEvent(activeJob.id, eventId, newToken);
      const [evs, tr] = await Promise.all([
        fetchVideoEvents(activeJob.id),
        fetchVideoTranscript(activeJob.id)
      ]);
      setEvents(evs);
      setTranscript(tr);
    } finally {
      setIsProcessingEditor(false);
    }
  };

  const handleDeleteEvent = async (eventId: string) => {
    if (!activeJob) return;
    setIsProcessingEditor(true);
    try {
      await deleteVideoEvent(activeJob.id, eventId);
      const [evs, tr] = await Promise.all([
        fetchVideoEvents(activeJob.id),
        fetchVideoTranscript(activeJob.id)
      ]);
      setEvents(evs);
      setTranscript(tr);
    } finally {
      setIsProcessingEditor(false);
    }
  };

  const handleAddToken = async (token: string) => {
    if (!activeJob) return;
    setIsProcessingEditor(true);
    try {
      await addManualVideoToken(activeJob.id, token, currentPlaybackTime);
      const [evs, tr] = await Promise.all([
        fetchVideoEvents(activeJob.id),
        fetchVideoTranscript(activeJob.id)
      ]);
      setEvents(evs);
      setTranscript(tr);
    } finally {
      setIsProcessingEditor(false);
    }
  };

  const handleRerunSentence = async () => {
    if (!activeJob) return;
    setIsProcessingEditor(true);
    try {
      await rerunVideoSentence(activeJob.id);
      const tr = await fetchVideoTranscript(activeJob.id);
      setTranscript(tr);
    } finally {
      setIsProcessingEditor(false);
    }
  };

  const [refineStatus, setRefineStatus] = useState<string | undefined>(undefined);
  const [refineUncertainty, setRefineUncertainty] = useState<string | null | undefined>(undefined);

  const handleRefineWithLlm = async (targetLang: string, provider?: string) => {
    if (!activeJob) return;
    setIsRefiningLlm(true);
    try {
      const res = await refineVideoWithLlm(activeJob.id, targetLang, provider);
      if (res) {
        setRefineStatus(res.status);
        setRefineUncertainty(res.uncertainty_notes);
      }
      const tr = await fetchVideoTranscript(activeJob.id);
      setTranscript(tr);
    } finally {
      setIsRefiningLlm(false);
    }
  };

  const isCompleted = activeJob?.status === 'completed';

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--surface-canvas)' }}>
      <Navbar isWsConnected={isWsConnected} />

      <main className="container" style={{ flex: 1, padding: '2rem 1rem' }}>
        {/* Page Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
              <div style={{
                width: '1.85rem',
                height: '1.85rem',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--accent-teal-subtle)',
                color: 'var(--accent-teal)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <FlaskConical size={18} />
              </div>
              <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                Video Lab & Pipeline Testing
              </h1>
            </div>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', margin: 0 }}>
              Prerecorded video analysis, frame-by-frame sign validation, chronological event timeline, and sentence reconstruction.
            </p>
          </div>

          <Link to="/translator" className="btn btn-secondary" style={{ padding: '0.45rem 0.95rem' }}>
            <ArrowLeft size={16} />
            <span>Live Webcam Translator</span>
          </Link>
        </div>

        {/* Section 1: Uploader */}
        <VideoUploader
          onUpload={handleUpload}
          isUploading={isUploading}
          activeJob={activeJob}
          onCancelJob={handleCancelJob}
          onReset={handleReset}
        />

        {/* Coordinated 4-Section Workspace */}
        {activeJob && (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1.15fr) minmax(0, 1fr)',
            gap: '1.5rem',
            alignItems: 'start'
          }}>
            {/* Left Column: Synchronized Video Player & Word Sequence Editor */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <VideoPlayerView
                ref={videoPlayerRef}
                jobId={activeJob.id}
                filename={activeJob.filename}
                events={events}
                onTimeUpdate={(t) => setCurrentPlaybackTime(t)}
              />

              <SequenceEditor
                events={events}
                onUpdateToken={handleUpdateToken}
                onDeleteEvent={handleDeleteEvent}
                onAddToken={handleAddToken}
                onRerunSentence={handleRerunSentence}
                onSelectEvent={handleSelectEvent}
                isProcessing={isProcessingEditor}
              />
            </div>

            {/* Right Column: Recognition Timeline & Final Sentence Panel */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <RecognitionTimeline
                events={events}
                activeTime={currentPlaybackTime}
                onSelectEvent={handleSelectEvent}
              />

              <FinalSentenceCard
                deterministicSentence={transcript?.deterministic_sentence || activeJob.deterministic_sentence || ''}
                llmRefinedSentence={transcript?.llm_refined_sentence || activeJob.llm_refined_sentence}
                llmUsed={transcript?.llm_used ?? activeJob.llm_used}
                generationMethod={transcript?.generation_method || activeJob.generation_method}
                orderedSequence={transcript?.ordered_sequence || []}
                isRefiningLlm={isRefiningLlm}
                onRefineWithLlm={handleRefineWithLlm}
                status={refineStatus}
                uncertaintyNotes={refineUncertainty}
              />
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
