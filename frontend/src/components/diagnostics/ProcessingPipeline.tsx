/**
 * 9-Stage Visual Pipeline Component
 * Accurately renders real stage statuses and measured execution timings.
 */

import React from 'react';
import { CheckCircle2, Clock, Cpu, GitCommit, Layers, Mic, Sliders, Timer, Zap } from 'lucide-react';
import { PipelineStages, StageStatus } from '../../types';

interface ProcessingPipelineProps {
  stages: PipelineStages;
}

const STAGE_CONFIG: {
  key: keyof PipelineStages;
  label: string;
  desc: string;
  icon: React.ReactNode;
}[] = [
  { key: 'capture', label: '1. Capture', desc: 'Frame acquisition & timestamping', icon: <CameraIcon size={14} /> },
  { key: 'preprocess', label: '2. Preprocess', desc: 'Color convert & canonical framing', icon: <Sliders size={14} /> },
  { key: 'tracking', label: '3. Hand Tracking', desc: 'MediaPipe 42-joint 3D localization', icon: <Cpu size={14} /> },
  { key: 'feature_extract', label: '4. Feature Extraction', desc: 'Finger states & inter-hand metrics', icon: <Layers size={14} /> },
  { key: 'temporal', label: '5. Temporal Recog', desc: 'Sliding window consensus & hold', icon: <Timer size={14} /> },
  { key: 'sequence_decode', label: '6. Sequence Decode', desc: 'Boundary filter & duplicate cooldown', icon: <GitCommit size={14} /> },
  { key: 'translate', label: '7. Translation', desc: 'SOV to English SVO restructuring', icon: <Zap size={14} /> },
  { key: 'finalize', label: '8. Finalization', desc: 'Utterance boundary & punctuation', icon: <CheckCircle2 size={14} /> },
  { key: 'speech', label: '9. Speech Playback', desc: 'Web Speech audio synthesis', icon: <Mic size={14} /> }
];

function CameraIcon(props: any) {
  return <Clock {...props} />;
}

export const ProcessingPipeline: React.FC<ProcessingPipelineProps> = ({ stages }) => {
  const getStatusBadge = (status: StageStatus, latency_ms: number) => {
    switch (status) {
      case 'Completed':
        return (
          <span className="badge badge-success" style={{ fontSize: '0.7rem' }}>
            {latency_ms > 0 ? `${latency_ms.toFixed(1)}ms` : 'Active'}
          </span>
        );
      case 'Processing':
        return (
          <span className="badge badge-teal" style={{ fontSize: '0.7rem' }}>
            Processing
          </span>
        );
      case 'Warning':
        return (
          <span className="badge badge-warning" style={{ fontSize: '0.7rem' }}>
            Warning
          </span>
        );
      case 'Failed':
        return (
          <span className="badge badge-error" style={{ fontSize: '0.7rem' }}>
            Failed
          </span>
        );
      case 'Idle':
      default:
        return (
          <span className="badge badge-neutral" style={{ fontSize: '0.7rem' }}>
            Idle
          </span>
        );
    }
  };

  return (
    <div className="card" style={{ padding: '1.25rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Layers size={18} color="var(--accent-teal)" />
          <h3 style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-primary)' }}>
            Logical Processing Pipeline (9 Stages)
          </h3>
        </div>
        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
          Real Timings & Statuses
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem' }}>
        {STAGE_CONFIG.map(({ key, label, desc, icon }) => {
          const stage = stages[key] || { status: 'Idle', latency_ms: 0 };
          return (
            <div
              key={key}
              style={{
                backgroundColor: 'var(--surface-secondary)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-md)',
                padding: '0.75rem',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                <span style={{ fontWeight: 600, fontSize: '0.8125rem', color: 'var(--text-primary)' }}>
                  {label}
                </span>
                {getStatusBadge(stage.status, stage.latency_ms)}
              </div>
              <p style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                {desc}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
};
