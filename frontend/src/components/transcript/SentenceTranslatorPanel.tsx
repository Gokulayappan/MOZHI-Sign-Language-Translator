/**
 * Sentence Translator Panel with Provisional/Finalized text, Transcript History,
 * Inline Sentence Editing with "User-Edited" badge, and Speech Controls.
 */

import React, { useState, useEffect } from 'react';
import { Check, Copy, Edit3, MessageSquare, Play, RotateCcw, Trash2, Volume2, VolumeX } from 'lucide-react';
import { SentenceState, TranscriptItem } from '../../types';

interface SentenceTranslatorPanelProps {
  sentence: SentenceState;
  transcriptHistory: TranscriptItem[];
  isSpeaking: boolean;
  onSpeak: (text: string) => void;
  onStopSpeech: () => void;
  onClear: () => void;
  onUpdateHistoryItem?: (id: string, newText: string) => void;
}

export const SentenceTranslatorPanel: React.FC<SentenceTranslatorPanelProps> = ({
  sentence,
  transcriptHistory,
  isSpeaking,
  onSpeak,
  onStopSpeech,
  onClear
}) => {
  // Current active sentence state
  const [activeText, setActiveText] = useState<string>('');
  const [isUserEdited, setIsUserEdited] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  // Sync with model output when new finalized sentence arrives
  useEffect(() => {
    if (sentence.finalized) {
      setActiveText(sentence.finalized);
      setIsUserEdited(false);
    } else if (sentence.provisional && !isUserEdited) {
      setActiveText(sentence.provisional);
    }
  }, [sentence.finalized, sentence.provisional, isUserEdited]);

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setActiveText(e.target.value);
    setIsUserEdited(true);
  };

  const handleCopy = () => {
    if (!activeText.trim()) return;
    navigator.clipboard.writeText(activeText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSpeakClick = () => {
    if (isSpeaking) {
      onStopSpeech();
    } else if (activeText.trim()) {
      onSpeak(activeText.trim());
    }
  };

  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
      {/* Panel Header */}
      <div style={{
        padding: '0.875rem 1.25rem',
        borderBottom: '1px solid var(--border-subtle)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: 'var(--surface-primary)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <MessageSquare size={18} color="var(--accent-forest)" />
          <h2 style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-primary)' }}>
            Natural Language Sentence Translation
          </h2>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {isUserEdited && (
            <span className="badge badge-warning" style={{ fontSize: '0.7rem' }}>
              <Edit3 size={11} />
              <span>User-Edited</span>
            </span>
          )}
          {sentence.is_finalized && !isUserEdited && (
            <span className="badge badge-success" style={{ fontSize: '0.7rem' }}>
              <Check size={11} />
              <span>Model Finalized</span>
            </span>
          )}
        </div>
      </div>

      {/* Prominent Sentence Reading & Editing Workspace */}
      <div style={{ padding: '1.25rem', backgroundColor: 'var(--surface-primary)' }}>
        <div style={{ position: 'relative' }}>
          <textarea
            value={activeText}
            onChange={handleTextChange}
            placeholder="Translated English sentences appear here in real time as you sign..."
            rows={3}
            style={{
              width: '100%',
              fontSize: '1.25rem',
              fontWeight: 600,
              color: 'var(--text-primary)',
              lineHeight: 1.5,
              padding: '0.85rem 1rem',
              borderRadius: 'var(--radius-md)',
              border: isUserEdited ? '1px solid var(--status-warning-border)' : '1px solid var(--border-subtle)',
              backgroundColor: isUserEdited ? 'var(--status-warning-bg)' : 'var(--surface-secondary)',
              resize: 'none',
              outline: 'none',
              transition: 'border-color 0.15s ease'
            }}
          />
        </div>

        {/* Action Controls for Sentence */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginTop: '0.875rem',
          flexWrap: 'wrap',
          gap: '0.5rem'
        }}>
          {/* Audio Controls */}
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              onClick={handleSpeakClick}
              disabled={!activeText.trim()}
              className={`btn ${isSpeaking ? 'btn-danger' : 'btn-primary'}`}
              style={{ padding: '0.5rem 1rem' }}
              title={isSpeaking ? 'Stop current speech playback' : 'Speak sentence with browser voice'}
            >
              {isSpeaking ? <VolumeX size={16} /> : <Volume2 size={16} />}
              <span>{isSpeaking ? 'Stop Speech' : 'Speak Sentence'}</span>
            </button>

            <button
              onClick={handleCopy}
              disabled={!activeText.trim()}
              className="btn btn-secondary"
              style={{ padding: '0.5rem 0.85rem' }}
              title="Copy translated text to clipboard"
            >
              {copied ? <Check size={16} color="var(--accent-forest)" /> : <Copy size={16} />}
              <span>{copied ? 'Copied!' : 'Copy'}</span>
            </button>
          </div>

          {/* Reset / Clear */}
          <button
            onClick={() => {
              setActiveText('');
              setIsUserEdited(false);
              onClear();
            }}
            className="btn btn-secondary"
            style={{ padding: '0.5rem 0.85rem' }}
            title="Clear transcript history and reset session"
          >
            <RotateCcw size={15} />
            <span>Reset Utterance</span>
          </button>
        </div>
      </div>

      {/* Transcript History Header */}
      <div style={{
        padding: '0.65rem 1.25rem',
        backgroundColor: 'var(--surface-secondary)',
        borderTop: '1px solid var(--border-subtle)',
        borderBottom: '1px solid var(--border-subtle)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        fontSize: '0.8125rem'
      }}>
        <span style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>
          Conversation Transcript History ({transcriptHistory.length})
        </span>
        {transcriptHistory.length > 0 && (
          <button
            onClick={onClear}
            style={{
              fontSize: '0.75rem',
              color: 'var(--text-muted)',
              display: 'flex',
              alignItems: 'center',
              gap: '0.25rem'
            }}
          >
            <Trash2 size={13} />
            <span>Clear Log</span>
          </button>
        )}
      </div>

      {/* Transcript History List */}
      <div style={{
        padding: '0.75rem 1.25rem',
        maxHeight: '220px',
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.65rem'
      }}>
        {transcriptHistory.length > 0 ? (
          transcriptHistory.slice().reverse().map((item) => (
            <div
              key={item.id}
              style={{
                padding: '0.75rem',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--surface-secondary)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem'
              }}
            >
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                  {item.text}
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                  Signs: {item.tokens.join(' • ')}
                </div>
              </div>

              <button
                onClick={() => onSpeak(item.text)}
                className="btn btn-secondary"
                style={{ padding: '0.35rem 0.55rem' }}
                title="Speak this sentence"
              >
                <Volume2 size={14} />
              </button>
            </div>
          ))
        ) : (
          <div style={{
            textAlign: 'center',
            padding: '1.5rem',
            color: 'var(--text-muted)',
            fontSize: '0.8125rem'
          }}>
            Completed sign utterances will be recorded here automatically.
          </div>
        )}
      </div>
    </div>
  );
};
