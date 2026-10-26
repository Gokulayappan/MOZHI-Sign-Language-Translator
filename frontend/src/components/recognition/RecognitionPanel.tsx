/**
 * Recognition Panel displaying stable token, hold progress, and model confidence
 */

import React from 'react';
import { Award, CheckCircle2, Hand, HelpCircle, Layers, Sparkles } from 'lucide-react';
import { RecognitionState } from '../../types';

interface RecognitionPanelProps {
  recognition: RecognitionState;
}

export const RecognitionPanel: React.FC<RecognitionPanelProps> = ({ recognition }) => {
  const isNeutral = recognition.current_token === 'NEUTRAL' || recognition.current_token === 'UNKNOWN' || !recognition.current_token;
  const holdPercent = Math.round((recognition.hold_progress || 0) * 100);

  return (
    <div className="card" style={{ padding: '1.25rem' }}>
      {/* Header */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: '1rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Layers size={18} color="var(--accent-forest)" />
          <h3 style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-primary)' }}>
            Real-Time Recognition State
          </h3>
        </div>

        {/* Mode badge */}
        {!isNeutral && (
          <span className={`badge ${recognition.mode === 'TWO_HAND' ? 'badge-teal' : 'badge-forest'}`}>
            <Hand size={12} />
            <span>{recognition.mode === 'TWO_HAND' ? 'Two-Hand Gesture' : 'Single-Hand Sign'}</span>
          </span>
        )}
      </div>

      {/* Main Token & Translation Display */}
      <div style={{
        backgroundColor: 'var(--surface-secondary)',
        borderRadius: 'var(--radius-md)',
        padding: '1.15rem 1.25rem',
        border: '1px solid var(--border-subtle)',
        marginBottom: '1rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between'
      }}>
        <div>
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Recognized Sign Token
          </div>
          <div style={{
            fontSize: isNeutral ? '1.25rem' : '1.75rem',
            fontWeight: 800,
            color: isNeutral ? 'var(--text-muted)' : 'var(--text-primary)',
            letterSpacing: '-0.02em',
            marginTop: '0.15rem'
          }}>
            {isNeutral ? 'Waiting for Sign...' : recognition.current_token}
          </div>
          {!isNeutral && recognition.word && (
            <div style={{ fontSize: '0.9rem', color: 'var(--accent-forest)', fontWeight: 600, marginTop: '0.2rem' }}>
              Meaning: "{recognition.word}"
            </div>
          )}
        </div>

        {/* Real Model Confidence */}
        {!isNeutral && recognition.confidence > 0 && (
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>
              Model Fit Confidence
            </div>
            <div style={{
              fontSize: '1.5rem',
              fontWeight: 800,
              color: recognition.confidence > 85 ? 'var(--status-success-text)' : 'var(--status-warning-text)',
              fontFamily: 'var(--font-mono)'
            }}>
              {recognition.confidence.toFixed(1)}%
            </div>
          </div>
        )}
      </div>

      {/* Temporal Hold Stabilization Progress */}
      <div style={{ marginBottom: '0.85rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: '0.35rem' }}>
          <span style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>
            Temporal Hold Consensus:
          </span>
          <span style={{
            fontWeight: 700,
            color: holdPercent >= 100 ? 'var(--status-success-text)' : 'var(--text-secondary)'
          }}>
            {holdPercent}% ({recognition.event_type})
          </span>
        </div>

        {/* Progress Bar */}
        <div style={{
          width: '100%',
          height: '6px',
          backgroundColor: 'var(--surface-secondary)',
          borderRadius: 'var(--radius-full)',
          overflow: 'hidden'
        }}>
          <div style={{
            width: `${holdPercent}%`,
            height: '100%',
            backgroundColor: holdPercent >= 100 ? 'var(--accent-forest)' : 'var(--accent-teal)',
            transition: 'width 0.15s ease'
          }} />
        </div>
      </div>

      {/* Uncertainty or Explanatory Details */}
      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
        <HelpCircle size={14} color="var(--text-muted)" />
        <span>{recognition.details || 'Position hands steadily to commit sign event.'}</span>
      </div>
    </div>
  );
};
