/**
 * Hero Section for Home Page
 */

import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, CheckCircle, ShieldCheck } from 'lucide-react';

interface HeroProps {
  onOpenLexicon: () => void;
}

export const Hero: React.FC<HeroProps> = ({ onOpenLexicon }) => {
  return (
    <section style={{
      padding: '4.5rem 0 3.5rem',
      backgroundColor: 'var(--surface-primary)',
      borderBottom: '1px solid var(--border-subtle)'
    }}>
      <div className="container" style={{ textAlign: 'center', maxWidth: '840px' }}>
        {/* Verification badge */}
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.5rem',
          backgroundColor: 'var(--accent-forest-light)',
          color: 'var(--accent-forest)',
          padding: '0.35rem 0.85rem',
          borderRadius: 'var(--radius-full)',
          fontSize: '0.8125rem',
          fontWeight: 600,
          marginBottom: '1.5rem',
          border: '1px solid rgba(35, 122, 87, 0.2)'
        }}>
          <ShieldCheck size={16} />
          <span>Real-Time Biometric & Two-Hand Computer Vision Engine</span>
        </div>

        {/* Main Headline */}
        <h1 style={{
          fontSize: '2.75rem',
          fontWeight: 800,
          letterSpacing: '-0.03em',
          lineHeight: 1.15,
          color: 'var(--text-primary)',
          marginBottom: '1.25rem'
        }}>
          Continuous Sign Language Translation into Fluent Natural English
        </h1>

        {/* Subtitle */}
        <p style={{
          fontSize: '1.125rem',
          lineHeight: 1.6,
          color: 'var(--text-secondary)',
          marginBottom: '2.25rem',
          maxWidth: '720px',
          margin: '0 auto 2.25rem'
        }}>
          Track both hands in real time, stabilize sign sequences through temporal consensus, and translate signing into structured, grammatically complete sentences with instant speech output.
        </p>

        {/* Primary Call to Action */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '1rem',
          flexWrap: 'wrap'
        }}>
          <Link
            to="/translator"
            className="btn btn-primary"
            style={{
              fontSize: '1rem',
              padding: '0.75rem 1.75rem',
              borderRadius: 'var(--radius-md)'
            }}
          >
            <span>Open Translator</span>
            <ArrowRight size={18} />
          </Link>

          <button
            onClick={onOpenLexicon}
            className="btn btn-secondary"
            style={{
              fontSize: '1rem',
              padding: '0.75rem 1.5rem',
              borderRadius: 'var(--radius-md)'
            }}
          >
            <BookOpen size={18} />
            <span>Explore Supported Signs</span>
          </button>
        </div>

        {/* Bullet Trust Factors */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '2rem',
          marginTop: '2.5rem',
          fontSize: '0.875rem',
          color: 'var(--text-secondary)',
          flexWrap: 'wrap'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <CheckCircle size={16} color="var(--accent-forest)" />
            <span>Dual-Hand Landmark Tracking</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <CheckCircle size={16} color="var(--accent-forest)" />
            <span>Sub-30ms Latency Streaming</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <CheckCircle size={16} color="var(--accent-forest)" />
            <span>Zero Server Frame Queues</span>
          </div>
        </div>
      </div>
    </section>
  );
};
