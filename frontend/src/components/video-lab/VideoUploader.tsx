/**
 * Video Uploader Component for Video Lab
 * Supports drag-and-drop, format validation, size limit checks,
 * and live job analysis progress indicators.
 */

import React, { useState, useRef } from 'react';
import { UploadCloud, FileVideo, AlertCircle, CheckCircle, XCircle, Loader2 } from 'lucide-react';
import { VideoJobState } from '../../types';

interface VideoUploaderProps {
  onUpload: (file: File) => Promise<void>;
  isUploading: boolean;
  activeJob: VideoJobState | null;
  onCancelJob: () => void;
  onReset: () => void;
}

const ALLOWED_EXTENSIONS = ['mp4', 'webm', 'mov', 'avi'];
const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50MB

export const VideoUploader: React.FC<VideoUploaderProps> = ({
  onUpload,
  isUploading,
  activeJob,
  onCancelJob,
  onReset
}) => {
  const [dragActive, setDragActive] = useState<boolean>(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateFile = (file: File): boolean => {
    setValidationError(null);

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      setValidationError(`Unsupported format (.${ext}). Only MP4, WEBM, MOV, and AVI are supported.`);
      return false;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      setValidationError(`File size (${sizeMb} MB) exceeds maximum allowed limit of 50 MB.`);
      return false;
    }

    return true;
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (validateFile(file)) {
        setSelectedFile(file);
      }
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (validateFile(file)) {
        setSelectedFile(file);
      }
    }
  };

  const handleStartAnalysis = async () => {
    if (!selectedFile) return;
    try {
      await onUpload(selectedFile);
    } catch (err: any) {
      setValidationError(err.message || 'Failed to analyze video');
    }
  };

  const isProcessing = activeJob?.status === 'processing' || activeJob?.status === 'queued';
  const isCompleted = activeJob?.status === 'completed';

  return (
    <div className="card" style={{ padding: '1.5rem', marginBottom: '1.5rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
        <div>
          <h2 style={{ fontSize: '1.125rem', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
            Upload Signing Video
          </h2>
          <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', margin: '0.2rem 0 0 0' }}>
            Inspect dual-hand tracking, sign consensus events, and sentence formation from recorded video.
          </p>
        </div>
        {(selectedFile || activeJob) && (
          <button
            onClick={() => {
              setSelectedFile(null);
              setValidationError(null);
              onReset();
            }}
            className="btn btn-secondary"
            style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem' }}
            disabled={isProcessing}
          >
            Reset Upload
          </button>
        )}
      </div>

      {/* Drag & Drop Area */}
      {!selectedFile && !activeJob && (
        <div
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          style={{
            border: `2px dashed ${dragActive ? 'var(--accent-teal)' : 'var(--border-subtle)'}`,
            borderRadius: 'var(--radius-md)',
            backgroundColor: dragActive ? 'var(--surface-primary)' : 'var(--surface-secondary)',
            padding: '2.5rem 1.5rem',
            textAlign: 'center',
            cursor: 'pointer',
            transition: 'border-color 0.15s ease, background-color 0.15s ease'
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".mp4,.webm,.mov,.avi,video/mp4,video/webm,video/quicktime,video/x-msvideo"
            onChange={handleFileInput}
            style={{ display: 'none' }}
          />
          <div style={{
            width: '3.25rem',
            height: '3.25rem',
            borderRadius: '50%',
            backgroundColor: 'var(--surface-primary)',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 1rem auto',
            color: 'var(--accent-forest)'
          }}>
            <UploadCloud size={24} />
          </div>
          <div style={{ fontWeight: 600, fontSize: '0.9375rem', color: 'var(--text-primary)', marginBottom: '0.35rem' }}>
            Click or drag & drop a signing video here
          </div>
          <div style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>
            Supported formats: MP4, WEBM, MOV, AVI (Max 50 MB)
          </div>
        </div>
      )}

      {/* Selected File Metadata & Actions */}
      {selectedFile && !activeJob && (
        <div style={{
          backgroundColor: 'var(--surface-secondary)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-md)',
          padding: '1.25rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.875rem' }}>
            <div style={{
              width: '2.5rem',
              height: '2.5rem',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--accent-teal-subtle)',
              color: 'var(--accent-teal)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <FileVideo size={20} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {selectedFile.name}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • {selectedFile.type || 'Video file'}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button
              onClick={handleStartAnalysis}
              disabled={isUploading}
              className="btn btn-primary"
              style={{ padding: '0.5rem 1.25rem' }}
            >
              {isUploading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Uploading video...</span>
                </>
              ) : (
                <>
                  <UploadCloud size={16} />
                  <span>Start Pipeline Analysis</span>
                </>
              )}
            </button>
            <button
              onClick={() => setSelectedFile(null)}
              disabled={isUploading}
              className="btn btn-secondary"
              style={{ padding: '0.5rem 1rem' }}
            >
              Choose Different File
            </button>
          </div>
        </div>
      )}

      {/* Active Processing / Completed Progress Banner */}
      {activeJob && (
        <div style={{
          backgroundColor: 'var(--surface-secondary)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-md)',
          padding: '1.25rem'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              {isProcessing && <Loader2 size={16} className="animate-spin" style={{ color: 'var(--accent-teal)' }} />}
              {isCompleted && <CheckCircle size={16} style={{ color: 'var(--accent-forest)' }} />}
              {activeJob.status === 'failed' && <XCircle size={16} style={{ color: 'var(--color-error)' }} />}
              {activeJob.status === 'cancelled' && <AlertCircle size={16} style={{ color: 'var(--color-warning)' }} />}
              <span style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--text-primary)' }}>
                {activeJob.status === 'queued' && 'Queued for Analysis...'}
                {activeJob.status === 'processing' && `Analyzing Frames (${activeJob.frames_processed} / ${activeJob.total_frames})...`}
                {activeJob.status === 'completed' && 'Analysis Completed'}
                {activeJob.status === 'failed' && 'Analysis Failed'}
                {activeJob.status === 'cancelled' && 'Analysis Cancelled'}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <span style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                {activeJob.progress_percent}%
              </span>
              {isProcessing && (
                <button
                  onClick={onCancelJob}
                  className="btn btn-secondary"
                  style={{ padding: '0.25rem 0.65rem', fontSize: '0.75rem', color: 'var(--color-error)' }}
                >
                  Cancel
                </button>
              )}
            </div>
          </div>

          {/* Progress Bar */}
          <div style={{
            width: '100%',
            height: '6px',
            backgroundColor: 'var(--border-subtle)',
            borderRadius: '3px',
            overflow: 'hidden',
            marginBottom: '0.75rem'
          }}>
            <div style={{
              width: `${activeJob.progress_percent}%`,
              height: '100%',
              backgroundColor: isCompleted ? 'var(--accent-forest)' : 'var(--accent-teal)',
              transition: 'width 0.3s ease'
            }} />
          </div>

          {/* Video Metadata Pills */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
            <span className="badge">File: {activeJob.filename}</span>
            <span className="badge">{(activeJob.file_size_bytes / (1024 * 1024)).toFixed(2)} MB</span>
            <span className="badge">{activeJob.duration_sec.toFixed(1)}s duration</span>
            <span className="badge">{activeJob.width}x{activeJob.height} @ {activeJob.video_fps.toFixed(1)} FPS</span>
            <span className="badge">{activeJob.total_frames} total frames</span>
          </div>

          {activeJob.error && (
            <div style={{
              marginTop: '0.75rem',
              padding: '0.5rem 0.75rem',
              backgroundColor: 'rgba(217, 83, 79, 0.08)',
              border: '1px solid rgba(217, 83, 79, 0.25)',
              borderRadius: 'var(--radius-sm)',
              fontSize: '0.8125rem',
              color: 'var(--color-error)'
            }}>
              Error: {activeJob.error}
            </div>
          )}
        </div>
      )}

      {/* Validation Error Banner */}
      {validationError && (
        <div style={{
          marginTop: '1rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          padding: '0.65rem 0.85rem',
          backgroundColor: 'rgba(217, 83, 79, 0.08)',
          border: '1px solid rgba(217, 83, 79, 0.25)',
          borderRadius: 'var(--radius-sm)',
          fontSize: '0.8125rem',
          color: 'var(--color-error)'
        }}>
          <AlertCircle size={16} />
          <span>{validationError}</span>
        </div>
      )}
    </div>
  );
};
