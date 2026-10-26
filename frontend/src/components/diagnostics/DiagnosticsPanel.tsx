/**
 * Performance Diagnostics & Telemetry Panel
 * Renders measured FPS, latencies, queue depth, and memory consumption.
 */

import React, { useState } from 'react';
import { Activity, ChevronDown, ChevronUp, Cpu, Gauge, HardDrive, Layers, Server } from 'lucide-react';
import { DiagnosticsState } from '../../types';

interface DiagnosticsPanelProps {
  diagnostics: DiagnosticsState;
  previewFps: number;
}

export const DiagnosticsPanel: React.FC<DiagnosticsPanelProps> = ({ diagnostics, previewFps }) => {
  const [expanded, setExpanded] = useState<boolean>(false);

  const metrics = [
    { label: 'Preview FPS', value: `${previewFps.toFixed(1)} FPS`, status: previewFps > 20 ? 'good' : 'neutral' },
    { label: 'Stream FPS', value: `${diagnostics.fps_processing.toFixed(1)} FPS`, status: diagnostics.fps_processing > 10 ? 'good' : 'neutral' },
    { label: 'Avg Latency', value: `${diagnostics.total_latency_ms.toFixed(1)} ms`, status: diagnostics.total_latency_ms < 50 ? 'good' : 'warn' },
    { label: 'P95 Latency', value: `${diagnostics.p95_latency_ms.toFixed(1)} ms`, status: diagnostics.p95_latency_ms < 80 ? 'good' : 'warn' },
    { label: 'Frame Age', value: `${diagnostics.frame_age_ms.toFixed(1)} ms`, status: diagnostics.frame_age_ms < 60 ? 'good' : 'warn' },
    { label: 'Queue Depth', value: `${diagnostics.queue_depth}`, status: diagnostics.queue_depth <= 1 ? 'good' : 'error' },
    { label: 'Dropped Frames', value: `${diagnostics.dropped_frames}`, status: diagnostics.dropped_frames === 0 ? 'good' : 'warn' },
    { label: 'Server Memory', value: `${diagnostics.memory_mb.toFixed(0)} MB`, status: 'neutral' },
    { label: 'Server CPU', value: `${diagnostics.cpu_percent.toFixed(1)}%`, status: 'neutral' }
  ];

  return (
    <div className="card" style={{ padding: '1.25rem' }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        cursor: 'pointer'
      }}
      onClick={() => setExpanded(!expanded)}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Gauge size={18} color="var(--accent-forest)" />
          <h3 style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-primary)' }}>
            Real Performance Diagnostics
          </h3>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            {diagnostics.total_latency_ms.toFixed(1)}ms Latency • {diagnostics.fps_processing.toFixed(1)} FPS
          </span>
          <button className="btn btn-secondary" style={{ padding: '0.2rem 0.4rem', border: 'none' }}>
            {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>
      </div>

      {/* Primary KPI Bar */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
        gap: '0.75rem',
        marginTop: '1rem'
      }}>
        {metrics.slice(0, 4).map((m, idx) => (
          <div
            key={idx}
            style={{
              backgroundColor: 'var(--surface-secondary)',
              borderRadius: 'var(--radius-md)',
              padding: '0.65rem 0.85rem',
              border: '1px solid var(--border-subtle)'
            }}
          >
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600 }}>
              {m.label}
            </div>
            <div style={{
              fontSize: '1.15rem',
              fontWeight: 800,
              color: 'var(--text-primary)',
              fontFamily: 'var(--font-mono)',
              marginTop: '0.15rem'
            }}>
              {m.value}
            </div>
          </div>
        ))}
      </div>

      {/* Expanded Metrics */}
      {expanded && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
          gap: '0.75rem',
          marginTop: '0.75rem',
          paddingTop: '0.75rem',
          borderTop: '1px solid var(--border-subtle)'
        }}>
          {metrics.slice(4).map((m, idx) => (
            <div
              key={idx}
              style={{
                backgroundColor: 'var(--surface-secondary)',
                borderRadius: 'var(--radius-md)',
                padding: '0.65rem 0.85rem',
                border: '1px solid var(--border-subtle)'
              }}
            >
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                {m.label}
              </div>
              <div style={{
                fontSize: '1.05rem',
                fontWeight: 700,
                color: 'var(--text-primary)',
                fontFamily: 'var(--font-mono)',
                marginTop: '0.15rem'
              }}>
                {m.value}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
