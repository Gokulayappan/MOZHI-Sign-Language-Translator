/**
 * Visual Preview of the End-to-End Translation Workflow
 */

import React from 'react';
import { Camera, Cpu, Layers, MessageSquare, Volume2 } from 'lucide-react';

export const WorkflowPreview: React.FC = () => {
  const steps = [
    {
      num: '01',
      icon: <Camera size={22} color="var(--accent-forest)" />,
      title: 'Local High-FPS Capture',
      desc: 'Browser captures 60 FPS video locally for zero-lag display, streaming subsampled frames (15–20 FPS) over WebSockets with backpressure.'
    },
    {
      num: '02',
      icon: <Cpu size={22} color="var(--accent-teal)" />,
      title: 'Dual-Hand 3D Tracking',
      desc: 'MediaPipe HandLandmarker tracks 42 3D landmarks concurrently, separating Left and Right hands with wrist-relative normalization.'
    },
    {
      num: '03',
      icon: <Layers size={22} color="var(--accent-forest)" />,
      title: 'Temporal Stabilization',
      desc: 'Sliding 15-frame buffer filters out motion artifacts, requiring sustained hold agreement before committing discrete sign tokens.'
    },
    {
      num: '04',
      icon: <Volume2 size={22} color="var(--accent-teal)" />,
      title: 'SVO Translation & Speech',
      desc: 'Converts sign glosses into grammatical English sentences with copulas, punctuation, and non-blocking speech playback.'
    }
  ];

  return (
    <section style={{ padding: '3.5rem 0', backgroundColor: 'var(--bg-main)' }}>
      <div className="container">
        <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
          <h2 style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
            How the Real-Time Translation Pipeline Works
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', marginTop: '0.5rem' }}>
            A decoupled, observable architecture from raw camera frames to synthesized spoken sentences.
          </p>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: '1.25rem'
        }}>
          {steps.map((step) => (
            <div
              key={step.num}
              className="card"
              style={{
                padding: '1.5rem',
                position: 'relative',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between'
              }}
            >
              <div>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '1rem'
                }}>
                  <div style={{
                    width: '2.75rem',
                    height: '2.75rem',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--surface-secondary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}>
                    {step.icon}
                  </div>
                  <span style={{
                    fontSize: '1.15rem',
                    fontWeight: 800,
                    color: 'var(--text-muted)',
                    fontFamily: 'var(--font-mono)'
                  }}>
                    {step.num}
                  </span>
                </div>

                <h3 style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.5rem' }}>
                  {step.title}
                </h3>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                  {step.desc}
                </p>
              </div>

              <div style={{
                marginTop: '1.25rem',
                height: '3px',
                backgroundColor: 'var(--surface-secondary)',
                borderRadius: 'var(--radius-full)',
                overflow: 'hidden'
              }}>
                <div style={{
                  width: '100%',
                  height: '100%',
                  backgroundColor: step.num === '01' || step.num === '03' ? 'var(--accent-forest)' : 'var(--accent-teal)'
                }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
