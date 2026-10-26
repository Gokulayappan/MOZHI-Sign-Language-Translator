/**
 * Live Camera Viewport with Real-Time Two-Hand Landmark HUD Canvas
 */

import React, { useEffect, useRef } from 'react';
import { Camera, CameraOff, Pause, Play, RefreshCw, Square, Video } from 'lucide-react';
import { HandsState, CameraStatus } from '../../types';

// MediaPipe 21 Hand Connections
const HAND_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],        // Thumb
  [0, 5], [5, 6], [6, 7], [7, 8],        // Index
  [5, 9], [9, 10], [10, 11], [11, 12],   // Middle
  [9, 13], [13, 14], [14, 15], [15, 16], // Ring
  [13, 17], [17, 18], [18, 19], [19, 20],// Pinky
  [0, 17]                                // Palm
];

interface CameraViewportProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  cameraStatus: CameraStatus;
  errorMessage: string | null;
  hands: HandsState;
  handsDetectedCount: number;
  onStart: () => void;
  onStop: () => void;
  onPause: () => void;
  onResume: () => void;
}

export const CameraViewport: React.FC<CameraViewportProps> = ({
  videoRef,
  cameraStatus,
  errorMessage,
  hands,
  handsDetectedCount,
  onStart,
  onStop,
  onPause,
  onResume
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Render hand landmark overlays on the canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = video.clientWidth || 640;
    const height = video.clientHeight || 480;

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    ctx.clearRect(0, 0, width, height);

    if (cameraStatus !== 'active') return;

    // Helper to draw a single hand
    const drawHand = (
      landmarks: { x: number; y: number; z: number }[],
      colorStroke: string,
      colorFill: string,
      label: string
    ) => {
      if (!landmarks || landmarks.length < 21) return;

      // 1. Draw connection bones
      ctx.lineWidth = 3;
      ctx.strokeStyle = colorStroke;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      for (const [p1, p2] of HAND_CONNECTIONS) {
        const pt1 = landmarks[p1];
        const pt2 = landmarks[p2];
        if (pt1 && pt2) {
          ctx.beginPath();
          ctx.moveTo(pt1.x * width, pt1.y * height);
          ctx.lineTo(pt2.x * width, pt2.y * height);
          ctx.stroke();
        }
      }

      // 2. Draw landmark joints
      for (let i = 0; i < landmarks.length; i++) {
        const pt = landmarks[i];
        const cx = pt.x * width;
        const cy = pt.y * height;

        ctx.beginPath();
        // Fingertip points are drawn larger
        const isTip = [4, 8, 12, 16, 20].includes(i);
        const radius = isTip ? 6 : 4;
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fillStyle = isTip ? '#FFFFFF' : colorFill;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = colorStroke;
        ctx.stroke();
      }

      // 3. Draw hand side label at wrist
      const wrist = landmarks[0];
      if (wrist) {
        ctx.font = '600 12px Inter, sans-serif';
        ctx.fillStyle = colorStroke;
        ctx.fillText(label, wrist.x * width - 15, wrist.y * height + 20);
      }
    };

    // Draw Left hand in Muted Teal (#347F7B)
    if (hands.left.detected) {
      drawHand(hands.left.landmarks, '#347F7B', '#5FA8A4', 'Left');
    }

    // Draw Right hand in Restrained Forest Green (#237A57)
    if (hands.right.detected) {
      drawHand(hands.right.landmarks, '#237A57', '#3EA67A', 'Right');
    }
  }, [hands, cameraStatus, videoRef]);

  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
      {/* Viewport Header */}
      <div style={{
        padding: '0.875rem 1.25rem',
        borderBottom: '1px solid var(--border-subtle)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: 'var(--surface-primary)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Video size={18} color="var(--accent-forest)" />
          <h2 style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-primary)' }}>
            Live Camera Workspace
          </h2>
        </div>

        {/* Status indicators */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {/* Hands detected count */}
          <span className={`badge ${handsDetectedCount > 0 ? 'badge-forest' : 'badge-neutral'}`}>
            {handsDetectedCount} {handsDetectedCount === 1 ? 'Hand Tracked' : 'Hands Tracked'}
          </span>

          {/* Camera state badge */}
          <span className={`badge ${
            cameraStatus === 'active' ? 'badge-success' :
            cameraStatus === 'paused' ? 'badge-warning' :
            cameraStatus === 'error' ? 'badge-error' : 'badge-neutral'
          }`}>
            {cameraStatus.toUpperCase()}
          </span>
        </div>
      </div>

      {/* Video Display Area with Canvas Overlay */}
      <div style={{
        position: 'relative',
        backgroundColor: '#1E2422',
        aspectRatio: '4 / 3',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}>
        {/* Actual Live Video Feed */}
        <video
          ref={videoRef}
          playsInline
          muted
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: 'scaleX(-1)', // Mirror display
            display: cameraStatus === 'active' || cameraStatus === 'paused' ? 'block' : 'none'
          }}
        />

        {/* 2D Landmark Overlay Canvas */}
        <canvas
          ref={canvasRef}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
            display: cameraStatus === 'active' || cameraStatus === 'paused' ? 'block' : 'none'
          }}
        />

        {/* Inactive or Error Empty State */}
        {(cameraStatus === 'idle' || cameraStatus === 'error' || cameraStatus === 'requesting') && (
          <div style={{
            textAlign: 'center',
            padding: '2rem',
            color: 'var(--text-inverse)',
            maxWidth: '380px'
          }}>
            <div style={{
              width: '3.5rem',
              height: '3.5rem',
              borderRadius: 'var(--radius-full)',
              backgroundColor: 'rgba(255, 255, 255, 0.1)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 1rem'
            }}>
              {cameraStatus === 'error' ? <CameraOff size={28} /> : <Camera size={28} />}
            </div>

            <h3 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '0.5rem' }}>
              {cameraStatus === 'error' ? 'Camera Access Required' :
               cameraStatus === 'requesting' ? 'Requesting Camera...' :
               'Webcam is Disconnected'}
            </h3>

            <p style={{ fontSize: '0.85rem', color: '#B5BEB9', lineHeight: 1.5, marginBottom: '1.5rem' }}>
              {errorMessage || 'Connect your webcam to start real-time two-hand tracking and sentence translation.'}
            </p>

            <button
              onClick={onStart}
              className="btn btn-primary"
              style={{ padding: '0.65rem 1.4rem' }}
              disabled={cameraStatus === 'requesting'}
            >
              <RefreshCw size={16} />
              <span>{cameraStatus === 'error' ? 'Retry Camera Permission' : 'Start Camera'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Hand Status Pills Bar */}
      <div style={{
        padding: '0.75rem 1.25rem',
        backgroundColor: 'var(--surface-secondary)',
        borderTop: '1px solid var(--border-subtle)',
        borderBottom: '1px solid var(--border-subtle)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        fontSize: '0.8125rem'
      }}>
        {/* Left Hand Indicator */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <div style={{
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            backgroundColor: hands.left.detected ? 'var(--accent-teal)' : 'var(--border-medium)'
          }} />
          <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Left Hand:</span>
          <span style={{ color: hands.left.detected ? 'var(--accent-teal)' : 'var(--text-muted)' }}>
            {hands.left.detected ? `Active (${Math.round(hands.left.confidence * 100)}%)` : 'Not In View'}
          </span>
        </div>

        {/* Right Hand Indicator */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <div style={{
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            backgroundColor: hands.right.detected ? 'var(--accent-forest)' : 'var(--border-medium)'
          }} />
          <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Right Hand:</span>
          <span style={{ color: hands.right.detected ? 'var(--accent-forest)' : 'var(--text-muted)' }}>
            {hands.right.detected ? `Active (${Math.round(hands.right.confidence * 100)}%)` : 'Not In View'}
          </span>
        </div>
      </div>

      {/* Camera Controls Bar */}
      <div style={{
        padding: '0.875rem 1.25rem',
        backgroundColor: 'var(--surface-primary)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.75rem',
        flexWrap: 'wrap'
      }}>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {cameraStatus === 'active' ? (
            <button onClick={onPause} className="btn btn-secondary" style={{ padding: '0.45rem 0.85rem' }}>
              <Pause size={15} />
              <span>Pause</span>
            </button>
          ) : cameraStatus === 'paused' ? (
            <button onClick={onResume} className="btn btn-primary" style={{ padding: '0.45rem 0.85rem' }}>
              <Play size={15} />
              <span>Resume</span>
            </button>
          ) : (
            <button onClick={onStart} className="btn btn-primary" style={{ padding: '0.45rem 0.85rem' }}>
              <Camera size={15} />
              <span>Start Camera</span>
            </button>
          )}

          {(cameraStatus === 'active' || cameraStatus === 'paused') && (
            <button onClick={onStop} className="btn btn-secondary" style={{ padding: '0.45rem 0.85rem' }}>
              <Square size={15} />
              <span>Stop</span>
            </button>
          )}
        </div>

        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
          Local 60 FPS Viewport • Subsampled 20 FPS Stream
        </span>
      </div>
    </div>
  );
};
