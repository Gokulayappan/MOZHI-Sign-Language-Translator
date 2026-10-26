/**
 * Technical Compatibility & Limitations Disclosure
 */

import React from 'react';
import { AlertCircle, Check, Info, AlertTriangle } from 'lucide-react';

export const LimitationsNotice: React.FC = () => {
  return (
    <section style={{ padding: '3.5rem 0', backgroundColor: 'var(--bg-main)' }}>
      <div className="container" style={{ maxWidth: '960px' }}>
        <div style={{
          backgroundColor: 'var(--surface-primary)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)',
          padding: '2rem',
          boxShadow: 'var(--shadow-sm)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.25rem' }}>
            <Info size={22} color="var(--accent-teal)" />
            <h2 style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.015em' }}>
              System Compatibility & Verified Scope
            </h2>
          </div>

          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: '1.5rem' }}>
            To ensure complete architectural integrity and explainability, AuraSign operates strictly on verified runtime components without fabricating model predictions or confidence scores.
          </p>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: '1.5rem'
          }}>
            {/* Verified Capabilities */}
            <div style={{
              backgroundColor: 'var(--surface-secondary)',
              padding: '1.25rem',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-subtle)'
            }}>
              <h3 style={{
                fontSize: '0.95rem',
                fontWeight: 600,
                color: 'var(--accent-forest)',
                marginBottom: '0.75rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem'
              }}>
                <Check size={16} />
                Verified Active Pipeline
              </h3>
              <ul style={{ listStyle: 'none', fontSize: '0.8125rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <li>• <strong>MediaPipe HandLandmarker Tasks</strong>: Verified 7.8 MB model asset tracking 42 3D landmarks for both hands.</li>
                <li>• <strong>Two-Hand Feature Extraction</strong>: Inter-wrist distance, relative elevation, fingertip contact, and symmetry.</li>
                <li>• <strong>Lexicon Scope</strong>: 54 gestures (ASL Alphabet A–Z, Numbers 0–9, 8 two-hand signs, 16 core words).</li>
                <li>• <strong>Grammar Translation</strong>: Topic-Comment to SVO sentence formation with contextual punctuation.</li>
              </ul>
            </div>

            {/* Hardware & Limitations */}
            <div style={{
              backgroundColor: 'var(--surface-secondary)',
              padding: '1.25rem',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-subtle)'
            }}>
              <h3 style={{
                fontSize: '0.95rem',
                fontWeight: 600,
                color: 'var(--status-warning-text)',
                marginBottom: '0.75rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem'
              }}>
                <AlertTriangle size={16} />
                Operating Requirements & Notes
              </h3>
              <ul style={{ listStyle: 'none', fontSize: '0.8125rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <li>• <strong>Lighting & Positioning</strong>: Requires clear webcam view of hands and upper chest in standard room lighting.</li>
                <li>• <strong>Signing Hold Duration</strong>: A 250ms hold (5 consecutive frames) is required to commit discrete signs.</li>
                <li>• <strong>Checkpoints Disclosure</strong>: Legacy deep models (`my_model` LSTM and `best.pt` ST-GCN) are missing from disk; the platform relies on verified biometric classification.</li>
                <li>• <strong>Browser Audio</strong>: Requires Web Speech API support (Google Chrome, Edge, Safari).</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
