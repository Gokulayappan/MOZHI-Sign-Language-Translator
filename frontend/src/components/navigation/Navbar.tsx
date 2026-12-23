/**
 * Navigation Bar Component
 */

import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Activity, BookOpen, Camera, FlaskConical, Radio } from 'lucide-react';

interface NavbarProps {
  isWsConnected: boolean;
  onOpenLexicon?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ isWsConnected, onOpenLexicon }) => {
  const location = useLocation();
  const isTranslator = location.pathname === '/translator';
  const isVideoLab = location.pathname === '/video-lab';

  return (
    <header style={{
      backgroundColor: 'var(--surface-primary)',
      borderBottom: '1px solid var(--border-subtle)',
      position: 'sticky',
      top: 0,
      zIndex: 50,
      boxShadow: 'var(--shadow-sm)'
    }}>
      <div className="container" style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        height: '4.25rem'
      }}>
        {/* Brand */}
        <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{
            width: '2.35rem',
            height: '2.35rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--accent-forest)',
            color: 'var(--text-inverse)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 800,
            fontSize: '1.25rem',
            letterSpacing: '-0.02em'
          }}>
            M
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: '1.15rem', color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
              MOZHI
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.1 }}>
              Indian Sign Language Translator
            </div>
          </div>
        </Link>

        {/* Center Navigation Links */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Link
            to="/translator"
            className={`btn ${isTranslator ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '0.4rem 0.85rem', fontSize: '0.8125rem' }}
          >
            <Camera size={15} />
            <span>Live Translator</span>
          </Link>

          <Link
            to="/video-lab"
            className={`btn ${isVideoLab ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '0.4rem 0.85rem', fontSize: '0.8125rem' }}
          >
            <FlaskConical size={15} />
            <span>Video Lab</span>
          </Link>
        </div>

        {/* Right Links & Status */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          {/* Connection Status Pill */}
          <div
            className={`badge ${isWsConnected ? 'badge-success' : 'badge-warning'}`}
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.75rem' }}
            title={isWsConnected ? 'Connected to translation backend' : 'Connecting to ws://localhost:8765...'}
          >
            <Radio size={12} style={{ animation: isWsConnected ? 'none' : 'pulse 2s infinite' }} />
            <span>{isWsConnected ? 'Engine Online' : 'Connecting...'}</span>
          </div>

          {/* Lexicon Trigger */}
          {onOpenLexicon && (
            <button
              onClick={onOpenLexicon}
              className="btn btn-secondary"
              style={{ padding: '0.4rem 0.75rem', fontSize: '0.8125rem' }}
              title="View all supported two-hand and single-hand signs"
            >
              <BookOpen size={14} />
              <span>Signs</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
