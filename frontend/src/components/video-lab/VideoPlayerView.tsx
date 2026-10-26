/**
 * Video Player View Component for Video Lab
 * Provides synchronized playback, seek-to-timestamp capability,
 * speed adjustment, and current-sign overlay.
 */

import React, { useRef, useEffect, useState, forwardRef, useImperativeHandle } from 'react';
import { Play, Pause, RotateCcw, Volume2, VolumeX, Maximize, Clock } from 'lucide-react';
import { TimelineEventItem } from '../../types';
import { getVideoMediaUrl } from '../../services/api';

export interface VideoPlayerRef {
  seekTo: (seconds: number) => void;
  play: () => void;
  pause: () => void;
}

interface VideoPlayerViewProps {
  jobId: string;
  filename: string;
  events: TimelineEventItem[];
  onTimeUpdate?: (currentTime: number) => void;
}

export const VideoPlayerView = forwardRef<VideoPlayerRef, VideoPlayerViewProps>(({
  jobId,
  filename,
  events,
  onTimeUpdate
}, ref) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(true);
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);
  const [activeEvent, setActiveEvent] = useState<TimelineEventItem | null>(null);

  useImperativeHandle(ref, () => ({
    seekTo: (seconds: number) => {
      if (videoRef.current) {
        videoRef.current.currentTime = Math.max(0, Math.min(seconds, duration || 9999));
        videoRef.current.play().catch(() => {});
        setIsPlaying(true);
      }
    },
    play: () => {
      videoRef.current?.play().catch(() => {});
      setIsPlaying(true);
    },
    pause: () => {
      videoRef.current?.pause();
      setIsPlaying(false);
    }
  }));

  const handleTimeUpdate = () => {
    if (!videoRef.current) return;
    const time = videoRef.current.currentTime;
    setCurrentTime(time);
    onTimeUpdate?.(time);

    // Find if an event is active at this timestamp
    const active = events.find(ev => time >= ev.start_time && time <= ev.end_time);
    setActiveEvent(active || null);
  };

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      videoRef.current.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = parseFloat(e.target.value);
    if (videoRef.current) {
      videoRef.current.currentTime = newTime;
      setCurrentTime(newTime);
    }
  };

  const handleSpeedChange = (speed: number) => {
    setPlaybackRate(speed);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
  };

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 10);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${ms}`;
  };

  const videoUrl = getVideoMediaUrl(jobId);

  return (
    <div className="card" style={{ padding: '1.25rem', overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
        <h3 style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
          Synchronized Video Player
        </h3>
        <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
          {filename}
        </span>
      </div>

      {/* Video Container with Sign Overlay */}
      <div style={{
        position: 'relative',
        backgroundColor: '#0F1311',
        borderRadius: 'var(--radius-md)',
        overflow: 'hidden',
        aspectRatio: '16/9',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}>
        <video
          ref={videoRef}
          src={videoUrl}
          playsInline
          muted={isMuted}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={() => {
            if (videoRef.current) setDuration(videoRef.current.duration);
          }}
          onEnded={() => setIsPlaying(false)}
          onClick={togglePlay}
          style={{ width: '100%', height: '100%', objectFit: 'contain', cursor: 'pointer' }}
        />

        {/* Live Detected Sign Overlay at Current Timestamp */}
        {activeEvent && (
          <div style={{
            position: 'absolute',
            bottom: '1rem',
            left: '1rem',
            backgroundColor: 'rgba(255, 255, 255, 0.95)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-sm)',
            padding: '0.4rem 0.75rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            boxShadow: 'var(--shadow-md)',
            animation: 'fadeIn 0.2s ease'
          }}>
            <span style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              backgroundColor: 'var(--accent-forest)'
            }} />
            <span style={{
              fontWeight: 700,
              fontSize: '0.875rem',
              color: 'var(--accent-forest)',
              letterSpacing: '0.03em'
            }}>
              {activeEvent.word}
            </span>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              ({(activeEvent.confidence * 100).toFixed(0)}%)
            </span>
          </div>
        )}
      </div>

      {/* Playback Controls & Progress Scrubber */}
      <div style={{ marginTop: '0.75rem' }}>
        {/* Scrubber slider */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
          <input
            type="range"
            min={0}
            max={duration || 100}
            step={0.05}
            value={currentTime}
            onChange={handleSeek}
            style={{
              flex: 1,
              accentColor: 'var(--accent-teal)',
              height: '4px',
              cursor: 'pointer'
            }}
          />
          <div style={{
            fontSize: '0.75rem',
            color: 'var(--text-secondary)',
            fontFamily: 'monospace',
            whiteSpace: 'nowrap'
          }}>
            {formatTime(currentTime)} / {formatTime(duration)}
          </div>
        </div>

        {/* Toolbar Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <button
              onClick={togglePlay}
              className="btn btn-secondary"
              style={{ padding: '0.35rem 0.65rem' }}
              title={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? <Pause size={15} /> : <Play size={15} />}
            </button>

            <button
              onClick={() => {
                if (videoRef.current) {
                  videoRef.current.currentTime = 0;
                  setCurrentTime(0);
                }
              }}
              className="btn btn-secondary"
              style={{ padding: '0.35rem 0.65rem' }}
              title="Restart"
            >
              <RotateCcw size={15} />
            </button>

            <button
              onClick={() => {
                const newMute = !isMuted;
                setIsMuted(newMute);
                if (videoRef.current) videoRef.current.muted = newMute;
              }}
              className="btn btn-secondary"
              style={{ padding: '0.35rem 0.65rem' }}
              title={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
          </div>

          {/* Speed Presets */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginRight: '0.25rem' }}>Speed:</span>
            {[0.5, 0.75, 1.0, 1.25, 1.5].map((speed) => (
              <button
                key={speed}
                onClick={() => handleSpeedChange(speed)}
                style={{
                  padding: '0.2rem 0.45rem',
                  fontSize: '0.6875rem',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-subtle)',
                  backgroundColor: playbackRate === speed ? 'var(--accent-teal)' : 'var(--surface-secondary)',
                  color: playbackRate === speed ? 'var(--text-inverse)' : 'var(--text-secondary)',
                  cursor: 'pointer',
                  fontWeight: playbackRate === speed ? 600 : 400
                }}
              >
                {speed}x
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
});

VideoPlayerView.displayName = 'VideoPlayerView';
