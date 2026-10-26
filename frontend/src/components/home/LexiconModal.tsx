/**
 * Modal displaying the full catalog of supported sign language gestures
 */

import React, { useState } from 'react';
import { BookOpen, Hand, Search, X } from 'lucide-react';

interface LexiconModalProps {
  isOpen: boolean;
  onClose: () => void;
}

// Fallback catalog definition for client bundle
const LOCAL_CATALOG: Record<string, { word: string; mode: string; category: string; description: string }> = {
  "HELP": { word: "help", mode: "TWO_HAND", category: "Emergency & Support", description: "Dominant thumbs-up fist resting on flat non-dominant palm" },
  "PRAY": { word: "please / pray", mode: "TWO_HAND", category: "Conversational", description: "Both palms pressed flat together upright" },
  "CLAP": { word: "applause", mode: "TWO_HAND", category: "Expressions", description: "Both palms clapping or touching together in front" },
  "BOOK": { word: "book", mode: "TWO_HAND", category: "Objects", description: "Both flat palms touching side-by-side opening like a book" },
  "HEART": { word: "love / heart", mode: "TWO_HAND", category: "Expressions", description: "Thumbs and index fingers of both hands forming heart shape" },
  "MORE": { word: "more", mode: "TWO_HAND", category: "Conversational", description: "Both hands with pinched fingertips tapping together" },
  "TOGETHER": { word: "together", mode: "TWO_HAND", category: "Conversational", description: "Both fists with thumbs extended touching side-by-side" },
  "TIME": { word: "time", mode: "TWO_HAND", category: "Conversational", description: "Dominant index finger tapping non-dominant wrist" },
  "HELLO": { word: "hello", mode: "SINGLE_HAND", category: "Greetings", description: "Open hand with 5 fingers extended waving upright" },
  "GOODBYE": { word: "goodbye", mode: "SINGLE_HAND", category: "Greetings", description: "Open hand waving with fingers flexing" },
  "THANK YOU": { word: "thank you", mode: "SINGLE_HAND", category: "Greetings", description: "Flat palm moving forward from chin" },
  "YES": { word: "yes", mode: "SINGLE_HAND", category: "Affirmation", description: "Fist nodding up and down" },
  "NO": { word: "no", mode: "SINGLE_HAND", category: "Affirmation", description: "Index and middle finger tapping thumb" },
  "OK": { word: "okay", mode: "SINGLE_HAND", category: "Affirmation", description: "Thumb and index fingertip touching, other 3 extended" },
  "PEACE": { word: "peace", mode: "SINGLE_HAND", category: "Expressions", description: "V-sign with index and middle fingers extended" },
  "I LOVE YOU": { word: "I love you", mode: "SINGLE_HAND", category: "Expressions", description: "Thumb, index, and pinky extended; middle and ring curled" },
  "THUMBS UP": { word: "good / approve", mode: "SINGLE_HAND", category: "Affirmation", description: "Fist with thumb extended pointing upright" },
  "THUMBS DOWN": { word: "bad / disapprove", mode: "SINGLE_HAND", category: "Affirmation", description: "Fist with thumb extended pointing downward" },
  "CALL ME": { word: "call me", mode: "SINGLE_HAND", category: "Conversational", description: "Thumb and pinky extended, middle 3 curled (shaka)" },
  "STOP": { word: "stop", mode: "SINGLE_HAND", category: "Emergency & Support", description: "Open flat palm facing camera with fingers upright" },
  "WATER": { word: "water", mode: "SINGLE_HAND", category: "Needs", description: "W-sign with index, middle, ring extended touching lips" },
  "FOOD": { word: "food / eat", mode: "SINGLE_HAND", category: "Needs", description: "Fingertips pinched together touching mouth" },
  "PLEASE": { word: "please", mode: "SINGLE_HAND", category: "Conversational", description: "Flat palm on chest rubbing circularly" },
  "SORRY": { word: "sorry", mode: "SINGLE_HAND", category: "Conversational", description: "Fist on chest rubbing circularly" },
  "LETTER A": { word: "A", mode: "SINGLE_HAND", category: "Alphabet", description: "Fist with thumb straight alongside index" },
  "LETTER B": { word: "B", mode: "SINGLE_HAND", category: "Alphabet", description: "Four fingers flat upright, thumb folded over palm" },
  "LETTER C": { word: "C", mode: "SINGLE_HAND", category: "Alphabet", description: "Curved fingers forming a 'C' shape" },
  "LETTER D": { word: "D", mode: "SINGLE_HAND", category: "Alphabet", description: "Index pointing up, thumb touching other three fingers" },
  "LETTER I": { word: "I", mode: "SINGLE_HAND", category: "Alphabet", description: "Pinky extended upright, other fingers curled" },
  "LETTER L": { word: "L", mode: "SINGLE_HAND", category: "Alphabet", description: "Thumb and index extended at a 90-degree angle" },
  "NUMBER 1": { word: "1", mode: "SINGLE_HAND", category: "Numbers", description: "Index finger extended upright" },
  "NUMBER 2": { word: "2", mode: "SINGLE_HAND", category: "Numbers", description: "Index and middle fingers extended upright" }
};

export const LexiconModal: React.FC<LexiconModalProps> = ({ isOpen, onClose }) => {
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'ALL' | 'TWO_HAND' | 'SINGLE_HAND'>('ALL');

  if (!isOpen) return null;

  const items = Object.entries(LOCAL_CATALOG).filter(([key, val]) => {
    const matchesSearch = key.toLowerCase().includes(search.toLowerCase()) ||
                          val.word.toLowerCase().includes(search.toLowerCase()) ||
                          val.description.toLowerCase().includes(search.toLowerCase());
    const matchesMode = filterMode === 'ALL' || val.mode === filterMode;
    return matchesSearch && matchesMode;
  });

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.4)',
      backdropFilter: 'blur(2px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 100,
      padding: '1.5rem'
    }}>
      <div style={{
        backgroundColor: 'var(--surface-primary)',
        borderRadius: 'var(--radius-lg)',
        width: '100%',
        maxWidth: '780px',
        maxHeight: '85vh',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: 'var(--shadow-lg)',
        border: '1px solid var(--border-subtle)',
        overflow: 'hidden'
      }}>
        {/* Modal Header */}
        <div style={{
          padding: '1.25rem 1.5rem',
          borderBottom: '1px solid var(--border-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <BookOpen size={20} color="var(--accent-forest)" />
            <h3 style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              Supported Sign Lexicon
            </h3>
            <span className="badge badge-neutral" style={{ fontSize: '0.75rem' }}>
              {Object.keys(LOCAL_CATALOG).length} Signs
            </span>
          </div>
          <button onClick={onClose} className="btn btn-secondary" style={{ padding: '0.35rem 0.6rem' }}>
            <X size={18} />
          </button>
        </div>

        {/* Search & Filter Bar */}
        <div style={{
          padding: '1rem 1.5rem',
          borderBottom: '1px solid var(--border-subtle)',
          backgroundColor: 'var(--surface-secondary)',
          display: 'flex',
          gap: '1rem',
          alignItems: 'center',
          flexWrap: 'wrap'
        }}>
          <div style={{
            flex: 1,
            minWidth: '220px',
            position: 'relative',
            display: 'flex',
            alignItems: 'center'
          }}>
            <Search size={16} color="var(--text-muted)" style={{ position: 'absolute', left: '0.75rem' }} />
            <input
              type="text"
              placeholder="Search signs, words, or gestures..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                width: '100%',
                padding: '0.5rem 0.75rem 0.5rem 2.25rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-subtle)',
                backgroundColor: 'var(--surface-primary)',
                fontSize: '0.875rem'
              }}
            />
          </div>

          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              onClick={() => setFilterMode('ALL')}
              className={`btn ${filterMode === 'ALL' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '0.4rem 0.8rem', fontSize: '0.75rem' }}
            >
              All Signs
            </button>
            <button
              onClick={() => setFilterMode('TWO_HAND')}
              className={`btn ${filterMode === 'TWO_HAND' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '0.4rem 0.8rem', fontSize: '0.75rem' }}
            >
              Two-Hand Only
            </button>
            <button
              onClick={() => setFilterMode('SINGLE_HAND')}
              className={`btn ${filterMode === 'SINGLE_HAND' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '0.4rem 0.8rem', fontSize: '0.75rem' }}
            >
              Single-Hand
            </button>
          </div>
        </div>

        {/* Gesture Grid List */}
        <div style={{
          padding: '1.25rem 1.5rem',
          overflowY: 'auto',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
          gap: '1rem'
        }}>
          {items.map(([key, val]) => (
            <div
              key={key}
              style={{
                padding: '0.9rem',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--surface-primary)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between'
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                  <span style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)' }}>
                    {key}
                  </span>
                  <span className={`badge ${val.mode === 'TWO_HAND' ? 'badge-teal' : 'badge-neutral'}`} style={{ fontSize: '0.65rem' }}>
                    {val.mode === 'TWO_HAND' ? '2-Hand' : '1-Hand'}
                  </span>
                </div>
                <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--accent-forest)', marginBottom: '0.4rem' }}>
                  "{val.word}"
                </div>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  {val.description}
                </p>
              </div>
            </div>
          ))}

          {items.length === 0 && (
            <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
              No signs matched your search criteria.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
