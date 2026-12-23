/**
 * Restrained Footer Component
 */

import React from 'react';
import { Link } from 'react-router-dom';

export const Footer: React.FC = () => {
  return (
    <footer style={{
      backgroundColor: 'var(--surface-primary)',
      borderTop: '1px solid var(--border-subtle)',
      padding: '2.5rem 0 2rem',
      color: 'var(--text-secondary)',
      fontSize: '0.85rem'
    }}>
      <div className="container" style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '1.5rem'
      }}>
        <div>
          <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.25rem' }}>
            MOZHI Platform
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Indian Sign Language Translator & Dual-Hand Continuous Translation
          </div>
        </div>

        <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center' }}>
          <Link to="/" style={{ color: 'var(--text-secondary)' }}>Home</Link>
          <Link to="/translator" style={{ color: 'var(--text-secondary)' }}>Translator Workspace</Link>
          <span style={{ color: 'var(--border-medium)' }}>|</span>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            MediaPipe Tasks & ST-GCN Architecture
          </span>
        </div>
      </div>
    </footer>
  );
};
