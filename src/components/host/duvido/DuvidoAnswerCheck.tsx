import React, { useEffect, useRef, useState } from 'react';
import { Check, X, Search } from 'lucide-react';
import { sounds } from '../../../utils/soundEffects';
import { normalizeDuvidoAnswer } from '../../../utils/duvidoScoring';

export interface DuvidoCheckVerdict {
  answer: string;
  canonicalAnswer?: string;
  verdict: 'valid' | 'invalid' | 'uncertain' | 'duplicate';
  explanation: string;
}

interface DuvidoAnswerCheckProps {
  category: string;
  ruleTip?: string;
  examples?: string[];
  query: string;
  onChangeQuery: (val: string) => void;
  result: DuvidoCheckVerdict | null;
  onResult: (res: DuvidoCheckVerdict | null) => void;
  acceptedItems?: (string | null)[];
  compact?: boolean;
}

export const DuvidoAnswerCheck: React.FC<DuvidoAnswerCheckProps> = ({
  category,
  ruleTip,
  examples = [],
  query,
  onChangeQuery,
  result,
  onResult,
  acceptedItems,
  compact = false
}) => {
  const [checking, setChecking] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  const handleCheck = async () => {
    const clean = query.trim();
    const normAnswer = normalizeDuvidoAnswer(clean);
    if (!normAnswer || pending.current) return;
    if (acceptedItems?.includes(normAnswer)) {
      sounds.playTick();
      onResult({ answer: clean, verdict: 'duplicate', explanation: 'Este item já foi contado na rodada.' });
      return;
    }
    const localMatch = examples.find((ex) => normalizeDuvidoAnswer(ex) === normAnswer);

    if (localMatch) {
      sounds.playSuccess();
      onResult({
        answer: clean,
        verdict: 'valid',
        explanation: `Válido — consta no gabarito (${localMatch}).`
      });
      return;
    }

    const request = new AbortController();
    pending.current = request;
    setChecking(true);
    try {
      const res = await fetch('/api/duvido-check', {
        method: 'POST',
        signal: request.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, ruleTip, examples, answer: clean })
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (request.signal.aborted) return;
      const verdict: DuvidoCheckVerdict['verdict'] =
        data?.verdict === 'valid' || data?.verdict === 'invalid' ? data.verdict : 'uncertain';
      const canonicalAnswer = typeof data?.canonicalAnswer === 'string' && normalizeDuvidoAnswer(data.canonicalAnswer)
        ? data.canonicalAnswer : clean;
      if (verdict === 'valid' && acceptedItems?.includes(normalizeDuvidoAnswer(canonicalAnswer))) {
        sounds.playTick();
        onResult({ answer: clean, verdict: 'duplicate', explanation: 'Este item já foi contado na rodada.' });
        return;
      }
      if (verdict === 'valid') sounds.playSuccess();
      else if (verdict === 'invalid') sounds.playBuzzer();
      else sounds.playTick();

      onResult({
        answer: clean,
        canonicalAnswer,
        verdict,
        explanation: String(data?.explanation || 'O árbitro decide.')
      });
    } catch {
      if (request.signal.aborted) return;
      sounds.playTick();
      onResult({
        answer: clean,
        verdict: 'uncertain',
        explanation: 'Não consta no gabarito da rodada — o árbitro decide.'
      });
    } finally {
      pending.current = null;
      if (!request.signal.aborted) setChecking(false);
    }
  };

  return (
    <div
      data-testid="duvido-answer-check"
      className={'rdb-duv-check' + (compact ? ' is-compact' : '')}
    >
      <div className="rdb-duv-check-row">
        <input
          type="text"
          data-testid="duvido-check-input"
          value={query}
          disabled={checking}
          onChange={(e) => {
            onChangeQuery(e.target.value);
            onResult(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleCheck();
            }
          }}
          placeholder="Checar item citado (ex.: filósofo, país...)"
          aria-label="Checar item citado no Duvido"
          autoComplete="off"
        />
        <button
          type="button"
          data-testid="duvido-check-btn"
          className="rdb-btn rdb-duv-check-btn"
          onClick={handleCheck}
          disabled={!normalizeDuvidoAnswer(query) || checking}
        >
          <Search size={14} />
          <span>{checking ? 'Checando...' : 'Checar'}</span>
        </button>
      </div>
      {result && (
        <div
          data-testid="duvido-check-result"
          className={`rdb-duv-check-res is-${result.verdict === 'duplicate' ? 'uncertain' : result.verdict}`}
          role="status"
        >
          <span className="rdb-duv-check-badge">
            {result.verdict === 'valid' ? (
              <Check size={13} strokeWidth={3} />
            ) : result.verdict === 'invalid' ? (
              <X size={13} strokeWidth={3} />
            ) : null}
            {result.verdict === 'valid'
              ? 'Válido'
              : result.verdict === 'invalid'
              ? 'Inválido'
              : result.verdict === 'duplicate' ? 'Repetido' : 'Dúvida'}
          </span>
          <span className="rdb-duv-check-msg">
            <strong>{result.answer}:</strong> {result.explanation}
          </span>
        </div>
      )}
    </div>
  );
};
