/**
 * Recognition Timeline Component for Video Lab
 * Displays chronological sign recognition segments, timestamps,
 * confidence scores, hand mode indicators, and triggers video seek.
 */

import React from 'react';
import { Clock, AlertTriangle, Layers, UserCheck } from 'lucide-react';
import { TimelineEventItem } from '../../types';

interface RecognitionTimelineProps {
  events: TimelineEventItem[];
  activeTime?: number;
  onSelectEvent: (event: TimelineEventItem) => void;
}

export const RecognitionTimeline: React.FC<RecognitionTimelineProps> = ({
  events,
  activeTime = 0,
  onSelectEvent
}) => {
  const formatTimeRange = (start: number, end: number): string => {
    const sMin = Math.floor(start / 60);
    const sSec = Math.floor(start % 60);
    const sMs = Math.floor((start % 1) * 10);

    const eMin = Math.floor(end / 60);
    const eSec = Math.floor(end % 60);
    const eMs = Math.floor((end % 1) * 10);

    return `${String(sMin).padStart(2, '0')}:${String(sSec).padStart(2, '0')}.${sMs} – ${String(eMin).padStart(2, '0')}:${String(eSec).padStart(2, '0')}.${eMs}`;
  };

  return (
    <div className="card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
        <div>
          <h3 style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
            Chronological Recognition Timeline
          </h3>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: '0.2rem 0 0 0' }}>
            Consolidated sign events. Click any segment to jump video playback.
          </p>
        </div>
        <span className="badge badge-neutral" style={{ fontSize: '0.75rem' }}>
          {events.length} {events.length === 1 ? 'Event' : 'Events'}
        </span>
      </div>

      {/* Events List */}
      <div style={{
        flex: 1,
        overflowY: 'auto',
        maxHeight: '380px',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.5rem',
        paddingRight: '0.25rem'
      }}>
        {events.length === 0 ? (
          <div style={{
            padding: '2.5rem 1rem',
            textAlign: 'center',
            color: 'var(--text-muted)',
            fontSize: '0.8125rem'
          }}>
            No stable signs recognized yet. Upload and analyze a video above.
          </div>
        ) : (
          events.map((ev) => {
            const isActive = activeTime >= ev.start_time && activeTime <= ev.end_time;
            const isUncertain = ev.confidence < 0.85 || !!ev.uncertainty_warning;

            return (
              <div
                key={ev.id}
                onClick={() => onSelectEvent(ev)}
                style={{
                  padding: '0.75rem',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: isActive
                    ? 'var(--accent-teal-subtle)'
                    : 'var(--surface-secondary)',
                  border: `1px solid ${isActive ? 'var(--accent-teal)' : 'var(--border-subtle)'}`,
                  cursor: 'pointer',
                  transition: 'border-color 0.15s ease, background-color 0.15s ease',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem'
                }}
              >
                {/* Left: Token & Mode */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <div style={{
                    width: '2rem',
                    height: '2rem',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: ev.mode === 'TWO_HAND' ? 'var(--accent-forest)' : 'var(--accent-teal)',
                    color: 'var(--text-inverse)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 700,
                    fontSize: '0.75rem'
                  }}>
                    {ev.token.slice(0, 2)}
                  </div>

                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <span style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--text-primary)' }}>
                        {ev.word}
                      </span>
                      {ev.is_user_edited && (
                        <span className="badge badge-warning" style={{ fontSize: '0.625rem', padding: '0.1rem 0.35rem' }}>
                          Edited
                        </span>
                      )}
                      {ev.is_user_added && (
                        <span className="badge badge-success" style={{ fontSize: '0.625rem', padding: '0.1rem 0.35rem' }}>
                          Added
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.6875rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                        <Clock size={11} />
                        {formatTimeRange(ev.start_time, ev.end_time)}
                      </span>
                      <span>•</span>
                      <span>{ev.frame_count} frames</span>
                      <span>•</span>
                      <span>{ev.mode === 'TWO_HAND' ? '2-Hand' : '1-Hand'}</span>
                    </div>
                  </div>
                </div>

                {/* Right: Confidence Score & Warnings */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  {isUncertain && (
                    <span
                      title={ev.uncertainty_warning || 'Low confidence prediction'}
                      style={{ color: 'var(--color-warning)', display: 'flex', alignItems: 'center' }}
                    >
                      <AlertTriangle size={15} />
                    </span>
                  )}
                  <span style={{
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    color: isUncertain ? 'var(--color-warning)' : 'var(--accent-forest)',
                    fontFamily: 'monospace'
                  }}>
                    {(ev.confidence * 100).toFixed(0)}%
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
