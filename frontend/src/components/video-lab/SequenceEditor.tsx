/**
 * Word Sequence Editor Component for Video Lab
 * Allows user to review, edit token labels inline, remove false predictions,
 * insert missing tokens ("User-Added"), and re-run sentence formation.
 */

import React, { useState } from 'react';
import { Edit2, Trash2, Plus, RefreshCw, Check, X, Clock, HelpCircle } from 'lucide-react';
import { TimelineEventItem } from '../../types';

interface SequenceEditorProps {
  events: TimelineEventItem[];
  onUpdateToken: (eventId: string, newToken: string) => Promise<void>;
  onDeleteEvent: (eventId: string) => Promise<void>;
  onAddToken: (token: string) => Promise<void>;
  onRerunSentence: () => Promise<void>;
  onSelectEvent: (event: TimelineEventItem) => void;
  isProcessing?: boolean;
}

export const SequenceEditor: React.FC<SequenceEditorProps> = ({
  events,
  onUpdateToken,
  onDeleteEvent,
  onAddToken,
  onRerunSentence,
  onSelectEvent,
  isProcessing = false
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState<string>('');
  const [newTokenText, setNewTokenText] = useState<string>('');
  const [showAddForm, setShowAddForm] = useState<boolean>(false);

  const startEdit = (ev: TimelineEventItem) => {
    setEditingId(ev.id);
    setEditText(ev.token);
  };

  const saveEdit = async (eventId: string) => {
    if (!editText.trim()) return;
    await onUpdateToken(eventId, editText.trim().toUpperCase());
    setEditingId(null);
  };

  const handleAddNewToken = async () => {
    if (!newTokenText.trim()) return;
    await onAddToken(newTokenText.trim().toUpperCase());
    setNewTokenText('');
    setShowAddForm(false);
  };

  return (
    <div className="card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
        <div>
          <h3 style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
            Word-Sequence Reconstruction & Editor
          </h3>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: '0.2rem 0 0 0' }}>
            Consolidated tokens passed to sentence formation. Modify, delete, or add missing signs.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="btn btn-secondary"
            style={{ padding: '0.35rem 0.65rem', fontSize: '0.75rem' }}
            title="Add missing sign token"
          >
            <Plus size={14} />
            <span>Add Sign</span>
          </button>

          <button
            onClick={onRerunSentence}
            disabled={isProcessing}
            className="btn btn-primary"
            style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem' }}
            title="Re-run deterministic grammar engine with updated sequence"
          >
            <RefreshCw size={13} className={isProcessing ? 'animate-spin' : ''} />
            <span>Form Sentence</span>
          </button>
        </div>
      </div>

      {/* Manual Add Token Form */}
      {showAddForm && (
        <div style={{
          backgroundColor: 'var(--surface-secondary)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-sm)',
          padding: '0.75rem',
          marginBottom: '0.75rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem'
        }}>
          <input
            type="text"
            placeholder="e.g. HELLO, THANK YOU, A-Z..."
            value={newTokenText}
            onChange={(e) => setNewTokenText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAddNewToken()}
            style={{
              flex: 1,
              padding: '0.4rem 0.65rem',
              fontSize: '0.8125rem',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-subtle)',
              textTransform: 'uppercase'
            }}
          />
          <button
            onClick={handleAddNewToken}
            className="btn btn-primary"
            style={{ padding: '0.4rem 0.75rem', fontSize: '0.75rem' }}
          >
            Add Token
          </button>
          <button
            onClick={() => setShowAddForm(false)}
            className="btn btn-secondary"
            style={{ padding: '0.4rem 0.65rem', fontSize: '0.75rem' }}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Sequence Badges List */}
      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '0.5rem',
        padding: '0.75rem',
        backgroundColor: 'var(--surface-secondary)',
        borderRadius: 'var(--radius-sm)',
        border: '1px solid var(--border-subtle)',
        minHeight: '80px',
        alignItems: 'center'
      }}>
        {events.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: '0.8125rem', width: '100%', textAlign: 'center' }}>
            No recognized tokens in sequence.
          </div>
        ) : (
          events.map((ev, idx) => {
            const isEditing = editingId === ev.id;

            return (
              <div
                key={ev.id}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.35rem 0.6rem',
                  backgroundColor: 'var(--surface-primary)',
                  border: `1px solid ${ev.is_user_edited ? 'var(--color-warning)' : ev.is_user_added ? 'var(--accent-forest)' : 'var(--border-subtle)'}`,
                  borderRadius: 'var(--radius-sm)',
                  boxShadow: 'var(--shadow-sm)'
                }}
              >
                {/* Index pill */}
                <span style={{ fontSize: '0.6875rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                  {idx + 1}.
                </span>

                {isEditing ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                    <input
                      type="text"
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') saveEdit(ev.id);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      autoFocus
                      style={{
                        padding: '0.15rem 0.35rem',
                        fontSize: '0.75rem',
                        width: '80px',
                        textTransform: 'uppercase',
                        borderRadius: '2px',
                        border: '1px solid var(--accent-teal)'
                      }}
                    />
                    <button
                      onClick={() => saveEdit(ev.id)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent-forest)' }}
                      title="Save"
                    >
                      <Check size={14} />
                    </button>
                    <button
                      onClick={() => setEditingId(null)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}
                      title="Cancel"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ) : (
                  <>
                    <span
                      onClick={() => onSelectEvent(ev)}
                      title={`Jump to ${ev.start_time.toFixed(1)}s`}
                      style={{
                        fontWeight: 700,
                        fontSize: '0.8125rem',
                        color: 'var(--text-primary)',
                        cursor: 'pointer'
                      }}
                    >
                      {ev.word}
                    </span>

                    {/* Status Pill */}
                    {ev.is_user_edited && (
                      <span style={{ fontSize: '0.625rem', color: 'var(--color-warning)', fontWeight: 600 }}>
                        (edited)
                      </span>
                    )}
                    {ev.is_user_added && (
                      <span style={{ fontSize: '0.625rem', color: 'var(--accent-forest)', fontWeight: 600 }}>
                        (added)
                      </span>
                    )}

                    {/* Edit button */}
                    <button
                      onClick={() => startEdit(ev)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', padding: '0 2px' }}
                      title="Edit label"
                    >
                      <Edit2 size={12} />
                    </button>

                    {/* Delete button */}
                    <button
                      onClick={() => onDeleteEvent(ev.id)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-error)', padding: '0 2px' }}
                      title="Remove false prediction"
                    >
                      <Trash2 size={12} />
                    </button>
                  </>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
