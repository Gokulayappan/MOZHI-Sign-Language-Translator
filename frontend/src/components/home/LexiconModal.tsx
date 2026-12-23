/**
 * Modal displaying the full catalog of supported sign language gestures
 */

import React, { useState, useEffect } from 'react';
import { BookOpen, Search, X, CheckCircle, Database, Bookmark, Layers } from 'lucide-react';
import { fetchISLDictionary } from '../../services/api';
import { ISLSignEntry, ISLSupportLevel } from '../../types';

interface LexiconModalProps {
  isOpen: boolean;
  onClose: () => void;
}

// Fallback catalog definition for client bundle when offline
const FALLBACK_SIGNS: ISLSignEntry[] = [
  { gloss_id: "HELP", display_name: "Help", category: "EMERGENCY", support_level: "VALIDATED_REALTIME", dataset_source: "INCLUDE & ISLRTC", handedness: "TWO_HAND", description: "Dominant thumbs-up fist resting on flat non-dominant palm", synonyms: ["aid", "assist"] },
  { gloss_id: "PRAY", display_name: "Pray / Please", category: "CONVERSATIONAL", support_level: "VALIDATED_REALTIME", dataset_source: "ISLRTC", handedness: "TWO_HAND", description: "Both palms pressed flat together upright in front of chest", synonyms: ["namaste", "please"] },
  { gloss_id: "CLAP", display_name: "Applause", category: "EXPRESSION", support_level: "VALIDATED_REALTIME", dataset_source: "INCLUDE", handedness: "TWO_HAND", description: "Both palms clapping or touching together in front", synonyms: ["cheer"] },
  { gloss_id: "BOOK", display_name: "Book", category: "EDUCATION", support_level: "VALIDATED_REALTIME", dataset_source: "INCLUDE & ISLRTC", handedness: "TWO_HAND", description: "Both flat palms touching side-by-side opening outward like a book", synonyms: ["textbook"] },
  { gloss_id: "HEART", display_name: "Heart", category: "EMOTION", support_level: "VALIDATED_REALTIME", dataset_source: "ISLRTC", handedness: "TWO_HAND", description: "Thumbs and index fingers of both hands touching to form a heart shape", synonyms: ["love"] },
  { gloss_id: "MORE", display_name: "More", category: "CONVERSATIONAL", support_level: "VALIDATED_REALTIME", dataset_source: "INCLUDE & ISLRTC", handedness: "TWO_HAND", description: "Both hands with pinched fingertips tapping together repeatedly", synonyms: ["additional"] },
  { gloss_id: "TOGETHER", display_name: "Together", category: "CONVERSATIONAL", support_level: "VALIDATED_REALTIME", dataset_source: "ISLRTC", handedness: "TWO_HAND", description: "Both fists with thumbs extended touching side-by-side moving in unison", synonyms: ["jointly"] },
  { gloss_id: "TIME", display_name: "Time", category: "TIME", support_level: "VALIDATED_REALTIME", dataset_source: "INCLUDE", handedness: "TWO_HAND", description: "Dominant index finger tapping non-dominant wrist repeatedly", synonyms: ["clock"] },
  { gloss_id: "HELLO", display_name: "Hello", category: "GREETING", support_level: "VALIDATED_REALTIME", dataset_source: "INCLUDE & ISLRTC", handedness: "SINGLE_HAND", description: "Open hand with 5 fingers extended waving upright beside temple", synonyms: ["hi", "namaste"] },
  { gloss_id: "STOP", display_name: "Stop", category: "EMERGENCY", support_level: "VALIDATED_REALTIME", dataset_source: "INCLUDE & ISLRTC", handedness: "SINGLE_HAND", description: "Open flat palm facing camera with fingers upright and arm forward", synonyms: ["halt"] },
  { gloss_id: "WATER", display_name: "Water", category: "NEEDS", support_level: "VALIDATED_REALTIME", dataset_source: "INCLUDE & ISLRTC", handedness: "SINGLE_HAND", description: "W-sign with index, middle, ring extended tapping the chin/lips", synonyms: ["drink"] },
  { gloss_id: "FOOD", display_name: "Food", category: "NEEDS", support_level: "VALIDATED_REALTIME", dataset_source: "INCLUDE & ISLRTC", handedness: "SINGLE_HAND", description: "Fingertips pinched together repeatedly touching mouth", synonyms: ["eat", "meal"] },
  { gloss_id: "HOSPITAL", display_name: "Hospital", category: "HEALTHCARE", support_level: "TRAINED_MODEL", dataset_source: "INCLUDE", handedness: "TWO_HAND", description: "Index finger drawing cross shape on upper opposite arm", synonyms: ["clinic"] },
  { gloss_id: "DOCTOR", display_name: "Doctor", category: "HEALTHCARE", support_level: "TRAINED_MODEL", dataset_source: "INCLUDE & ISLRTC", handedness: "TWO_HAND", description: "Fingertips tapping wrist as if taking pulse", synonyms: ["physician"] }
];

export const LexiconModal: React.FC<LexiconModalProps> = ({ isOpen, onClose }) => {
  const [search, setSearch] = useState<string>('');
  const [selectedTier, setSelectedTier] = useState<string>('ALL');
  const [signs, setSigns] = useState<ISLSignEntry[]>(FALLBACK_SIGNS);
  const [totalCount, setTotalCount] = useState<number>(FALLBACK_SIGNS.length);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    const loadDictionary = async () => {
      setIsLoading(true);
      try {
        const res = await fetchISLDictionary({
          q: search.trim() || undefined,
          support_level: selectedTier !== 'ALL' ? selectedTier : undefined,
          limit: 150
        });

        if (isMounted && res && res.results) {
          setSigns(res.results);
          setTotalCount(res.total);
        }
      } catch (err) {
        console.warn('[LexiconModal] Falling back to local catalog:', err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    loadDictionary();

    return () => {
      isMounted = false;
    };
  }, [isOpen, search, selectedTier]);

  if (!isOpen) return null;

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
        maxWidth: '850px',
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
            <div>
              <h3 style={{ fontSize: '1.125rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                Indian Sign Language (ISL) Lexicon & Manifest
              </h3>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: '0.15rem 0 0 0' }}>
                Curated vocabulary cross-referenced with ISLRTC and AI4Bharat INCLUDE datasets.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="btn btn-secondary" style={{ padding: '0.35rem 0.6rem' }}>
            <X size={18} />
          </button>
        </div>

        {/* Search & Support-Level Filter Bar */}
        <div style={{
          padding: '1rem 1.5rem',
          borderBottom: '1px solid var(--border-subtle)',
          backgroundColor: 'var(--surface-secondary)',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem'
        }}>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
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
                placeholder="Search by sign, English meaning, or description..."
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

            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              <button
                onClick={() => setSelectedTier('ALL')}
                className={`btn ${selectedTier === 'ALL' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem' }}
              >
                All Signs ({totalCount})
              </button>
              <button
                onClick={() => setSelectedTier('VALIDATED_REALTIME')}
                className={`btn ${selectedTier === 'VALIDATED_REALTIME' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem' }}
                title="Tested and validated for real-time camera tracking"
              >
                <CheckCircle size={12} style={{ marginRight: '0.25rem' }} />
                Real-Time Validated
              </button>
              <button
                onClick={() => setSelectedTier('TRAINED_MODEL')}
                className={`btn ${selectedTier === 'TRAINED_MODEL' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem' }}
                title="Represented in deep learning training benchmarks"
              >
                <Layers size={12} style={{ marginRight: '0.25rem' }} />
                INCLUDE Model
              </button>
              <button
                onClick={() => setSelectedTier('DICTIONARY_REFERENCE')}
                className={`btn ${selectedTier === 'DICTIONARY_REFERENCE' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem' }}
                title="Standard ISLRTC benchmark reference signs"
              >
                <Bookmark size={12} style={{ marginRight: '0.25rem' }} />
                ISLRTC Reference
              </button>
            </div>
          </div>
        </div>

        {/* Gesture Grid List */}
        <div style={{
          padding: '1.25rem 1.5rem',
          overflowY: 'auto',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
          gap: '1rem'
        }}>
          {signs.map((sign) => {
            const isRealtime = sign.support_level === 'VALIDATED_REALTIME';
            const isTrained = sign.support_level === 'TRAINED_MODEL';

            return (
              <div
                key={sign.gloss_id}
                style={{
                  padding: '1rem',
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
                    <span style={{ fontWeight: 700, fontSize: '0.9375rem', color: 'var(--text-primary)' }}>
                      {sign.display_name}
                    </span>
                    <span className={`badge ${sign.handedness === 'TWO_HAND' ? 'badge-teal' : 'badge-neutral'}`} style={{ fontSize: '0.65rem' }}>
                      {sign.handedness === 'TWO_HAND' ? '2-Hand' : '1-Hand'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.45rem', flexWrap: 'wrap' }}>
                    <span
                      className={`badge ${isRealtime ? 'badge-success' : isTrained ? 'badge-teal' : 'badge-neutral'}`}
                      style={{ fontSize: '0.625rem' }}
                    >
                      {isRealtime ? 'Live Ready' : isTrained ? 'Model Ready' : 'ISLRTC Dict'}
                    </span>
                    <span style={{ fontSize: '0.6875rem', color: 'var(--text-secondary)' }}>
                      Gloss: <code style={{ fontSize: '0.6875rem', color: 'var(--accent-forest)' }}>{sign.gloss_id}</code>
                    </span>
                  </div>

                  <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.45, margin: '0 0 0.5rem 0' }}>
                    {sign.description}
                  </p>
                </div>

                <div style={{
                  paddingTop: '0.5rem',
                  borderTop: '1px solid var(--border-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '0.6875rem',
                  color: 'var(--text-muted)'
                }}>
                  <span>Source: {sign.dataset_source}</span>
                  <span style={{ textTransform: 'capitalize' }}>{sign.category.toLowerCase()}</span>
                </div>
              </div>
            );
          })}

          {signs.length === 0 && !isLoading && (
            <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '2.5rem', color: 'var(--text-secondary)' }}>
              No signs matched your search criteria.
            </div>
          )}

          {isLoading && (
            <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '2.5rem', color: 'var(--text-muted)' }}>
              Loading dictionary manifest...
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

