/**
 * Features Section detailing Engineering Capabilities
 */

import React from 'react';
import { Activity, Gauge, Hand, MessageSquareCheck, Mic, ShieldAlert, Sparkles, Zap } from 'lucide-react';

export const FeaturesGrid: React.FC = () => {
  const features = [
    {
      icon: <Hand size={20} color="var(--accent-forest)" />,
      title: 'Simultaneous Two-Hand Tracking',
      desc: 'Tracks Left and Right hands concurrently with 42 3D anatomical landmarks, maintaining strict handedness identity and spatial interaction metrics.'
    },
    {
      icon: <Zap size={20} color="var(--accent-teal)" />,
      title: 'Bounded WebSocket Streaming',
      desc: 'Adaptive streaming with strict drop-oldest backpressure ensures server queue depth is always <= 1, completely eliminating frame buffering lag.'
    },
    {
      icon: <MessageSquareCheck size={20} color="var(--accent-forest)" />,
      title: 'Linguistic Sentence Translation',
      desc: 'Restructures Topic-Comment and SOV sign grammar into natural English SVO syntax with copulas ("is", "are"), pronouns, and punctuation.'
    },
    {
      icon: <Mic size={20} color="var(--accent-teal)" />,
      title: 'Non-Blocking Instant Speech',
      desc: 'Integrates browser Web Speech API for instantaneous verbal output without the 300–500ms process cold-start penalty of legacy desktop TTS.'
    },
    {
      icon: <Activity size={20} color="var(--accent-forest)" />,
      title: 'Real 9-Stage Telemetry',
      desc: 'Measures exact latencies for capture, tracking, features, temporal decoding, and translation. Never shows fabricated metrics.'
    },
    {
      icon: <Gauge size={20} color="var(--accent-teal)" />,
      title: 'Transcript Management & Editing',
      desc: 'Inspect previous utterances, copy translated text, and edit sentences directly in-line with automatic "User-Edited" provenance tracking.'
    }
  ];

  return (
    <section style={{ padding: '3.5rem 0', backgroundColor: 'var(--surface-primary)', borderTop: '1px solid var(--border-subtle)', borderBottom: '1px solid var(--border-subtle)' }}>
      <div className="container">
        <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
          <h2 style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
            Built for Explainable Accuracy & Responsiveness
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', marginTop: '0.5rem' }}>
            Engineered to overcome the demonstrated defects of previous sign language prototypes.
          </p>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '1.5rem'
        }}>
          {features.map((item, idx) => (
            <div
              key={idx}
              className="card"
              style={{
                padding: '1.5rem',
                border: '1px solid var(--border-subtle)',
                backgroundColor: 'var(--surface-primary)'
              }}
            >
              <div style={{
                width: '2.5rem',
                height: '2.5rem',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--surface-secondary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '1rem'
              }}>
                {item.icon}
              </div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.4rem' }}>
                {item.title}
              </h3>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
