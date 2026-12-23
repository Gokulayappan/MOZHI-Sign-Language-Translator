/**
 * Final Sentence Panel Component for Video Lab
 * Displays deterministic rule-based sentence vs optional LLM-refined sentence,
 * provenance badges, generation methods, copy, and text-to-speech.
 */

import React, { useState } from 'react';
import { Volume2, Copy, Check, Sparkles, AlertCircle, Info, RefreshCw } from 'lucide-react';
import { speakBackend } from '../../services/api';

interface FinalSentenceCardProps {
  deterministicSentence: string;
  llmRefinedSentence?: string | null;
  llmUsed: boolean;
  generationMethod?: string;
  orderedSequence: string[];
  isRefiningLlm?: boolean;
  onRefineWithLlm: (targetLanguage: string, provider?: string) => Promise<void>;
  status?: string;
  uncertaintyNotes?: string | null;
}

export const FinalSentenceCard: React.FC<FinalSentenceCardProps> = ({
  deterministicSentence,
  llmRefinedSentence,
  llmUsed,
  generationMethod,
  orderedSequence,
  isRefiningLlm = false,
  onRefineWithLlm,
  status,
  uncertaintyNotes
}) => {
  const [copiedDet, setCopiedDet] = useState<boolean>(false);
  const [copiedLlm, setCopiedLlm] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [targetLanguage, setTargetLanguage] = useState<string>('English');
  const [selectedProvider, setSelectedProvider] = useState<string>('mock');

  const handleCopy = (text: string, isLlm: boolean) => {
    navigator.clipboard.writeText(text);
    if (isLlm) {
      setCopiedLlm(true);
      setTimeout(() => setCopiedLlm(false), 2000);
    } else {
      setCopiedDet(true);
      setTimeout(() => setCopiedDet(false), 2000);
    }
  };

  const handleSpeak = async (text: string) => {
    if (!text || isSpeaking) return;
    setIsSpeaking(true);

    // Browser SpeechSynthesis fallback
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.0;
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
    } else {
      // Backend TTS fallback
      await speakBackend(text);
      setIsSpeaking(false);
    }
  };

  const hasTokens = orderedSequence.length > 0;
  const isGroqKeyMissing = status === 'groq_key_required' || (generationMethod && generationMethod.includes('FALLBACK') && selectedProvider === 'groq');

  return (
    <div className="card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h3 style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
            Generated Natural Language Sentence
          </h3>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: '0.2rem 0 0 0' }}>
            Structured outputs derived from recognized token sequence.
          </p>
        </div>
      </div>

      {/* Input Sequence Summary Bar */}
      <div style={{
        padding: '0.5rem 0.75rem',
        backgroundColor: 'var(--surface-secondary)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-sm)',
        fontSize: '0.75rem',
        display: 'flex',
        alignItems: 'center',
        gap: '0.5rem',
        overflowX: 'auto'
      }}>
        <span style={{ fontWeight: 600, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
          Input Sequence:
        </span>
        {hasTokens ? (
          <span style={{ color: 'var(--text-primary)', fontFamily: 'monospace' }}>
            {orderedSequence.join(' → ')}
          </span>
        ) : (
          <span style={{ color: 'var(--text-muted)' }}>None</span>
        )}
      </div>

      {/* Primary: Deterministic Sentence Card */}
      <div style={{
        padding: '1rem',
        borderRadius: 'var(--radius-sm)',
        backgroundColor: 'var(--surface-secondary)',
        border: '1px solid var(--border-subtle)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span className="badge badge-success" style={{ fontSize: '0.6875rem' }}>
              Deterministic Rule-Based
            </span>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              Grammar Engine
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <button
              onClick={() => handleSpeak(deterministicSentence)}
              disabled={!deterministicSentence}
              className="btn btn-secondary"
              style={{ padding: '0.3rem 0.55rem', fontSize: '0.75rem' }}
              title="Speak sentence aloud"
            >
              <Volume2 size={14} />
              <span>Speak</span>
            </button>
            <button
              onClick={() => handleCopy(deterministicSentence, false)}
              disabled={!deterministicSentence}
              className="btn btn-secondary"
              style={{ padding: '0.3rem 0.55rem', fontSize: '0.75rem' }}
              title="Copy to clipboard"
            >
              {copiedDet ? <Check size={14} style={{ color: 'var(--accent-forest)' }} /> : <Copy size={14} />}
              <span>{copiedDet ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>

        <div style={{
          fontSize: '1.0625rem',
          fontWeight: 600,
          color: deterministicSentence ? 'var(--text-primary)' : 'var(--text-muted)',
          lineHeight: 1.5,
          minHeight: '2.5rem',
          display: 'flex',
          alignItems: 'center'
        }}>
          {deterministicSentence || 'Awaiting video analysis...'}
        </div>
      </div>

      {/* Optional: LLM-Assisted Refinement Card */}
      <div style={{
        padding: '1rem',
        borderRadius: 'var(--radius-sm)',
        backgroundColor: 'var(--surface-primary)',
        border: '1px solid var(--border-subtle)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span className="badge" style={{
              fontSize: '0.6875rem',
              backgroundColor: 'var(--accent-teal-subtle)',
              color: 'var(--accent-teal)'
            }}>
              <Sparkles size={11} style={{ marginRight: '0.25rem' }} />
              LLM Refinement
            </span>
            {generationMethod && (
              <span className={`badge ${generationMethod.includes('MOCK') ? 'badge-teal' : generationMethod.includes('GROQ') ? 'badge-success' : 'badge-neutral'}`} style={{ fontSize: '0.6875rem' }}>
                {generationMethod}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            {/* Provider Selector */}
            <select
              value={selectedProvider}
              onChange={(e) => setSelectedProvider(e.target.value)}
              style={{
                fontSize: '0.75rem',
                padding: '0.25rem 0.5rem',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-subtle)',
                backgroundColor: 'var(--surface-secondary)',
                color: 'var(--text-primary)'
              }}
            >
              <option value="mock">Mock LLM (Deterministic Simulation)</option>
              <option value="groq">Groq LLM (llama-3.3-70b)</option>
              <option value="deterministic">Deterministic Rules</option>
            </select>

            {llmRefinedSentence && (
              <>
                <button
                  onClick={() => handleSpeak(llmRefinedSentence)}
                  className="btn btn-secondary"
                  style={{ padding: '0.3rem 0.55rem', fontSize: '0.75rem' }}
                >
                  <Volume2 size={14} />
                  <span>Speak</span>
                </button>
                <button
                  onClick={() => handleCopy(llmRefinedSentence, true)}
                  className="btn btn-secondary"
                  style={{ padding: '0.3rem 0.55rem', fontSize: '0.75rem' }}
                >
                  {copiedLlm ? <Check size={14} style={{ color: 'var(--accent-forest)' }} /> : <Copy size={14} />}
                  <span>{copiedLlm ? 'Copied' : 'Copy'}</span>
                </button>
              </>
            )}

            <button
              onClick={() => onRefineWithLlm(targetLanguage, selectedProvider)}
              disabled={isRefiningLlm || !hasTokens}
              className="btn btn-primary"
              style={{ padding: '0.3rem 0.75rem', fontSize: '0.75rem' }}
            >
              <RefreshCw size={13} className={isRefiningLlm ? 'animate-spin' : ''} />
              <span>{isRefiningLlm ? 'Refining...' : 'Refine with LLM'}</span>
            </button>
          </div>
        </div>

        {/* Informational Alert if Groq Key is Missing */}
        {isGroqKeyMissing && (
          <div style={{
            marginBottom: '0.75rem',
            padding: '0.5rem 0.75rem',
            backgroundColor: 'var(--surface-secondary)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-sm)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: '0.75rem',
            color: 'var(--text-secondary)'
          }}>
            <AlertCircle size={14} color="var(--accent-forest)" style={{ flexShrink: 0 }} />
            <span>
              Groq API Key not yet configured in local environment. Translation safely used deterministic rule-based grammar.
            </span>
          </div>
        )}

        <div style={{
          fontSize: '1.0625rem',
          fontWeight: 500,
          color: llmRefinedSentence ? 'var(--text-primary)' : 'var(--text-muted)',
          lineHeight: 1.5,
          minHeight: '2.5rem',
          display: 'flex',
          alignItems: 'center'
        }}>
          {llmRefinedSentence || 'Click "Refine with LLM" to generate a polished grammatical translation.'}
        </div>

        {/* Linguistic Disclaimer */}
        <div style={{
          marginTop: '0.75rem',
          display: 'flex',
          alignItems: 'flex-start',
          gap: '0.4rem',
          fontSize: '0.6875rem',
          color: 'var(--text-secondary)',
          lineHeight: 1.4
        }}>
          <Info size={13} style={{ flexShrink: 0, marginTop: '1px' }} />
          <span>
            Linguistic Notice: The LLM normalizes word order from recognized tokens. It cannot recover uncaptured facial expressions or non-manual markers. Always review the input sequence.
          </span>
        </div>
      </div>
    </div>
  );
};

