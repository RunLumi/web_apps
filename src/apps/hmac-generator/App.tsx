import { useEffect, useState } from 'react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  computeHmac,
  constantTimeEqual,
  type HmacAlgo,
  type OutputFormat,
} from './hmac';

const SAMPLE_MESSAGE = 'The quick brown fox jumps over the lazy dog';
const SAMPLE_SECRET = 'key';

const ALGO_BITS: Record<HmacAlgo, number> = {
  'SHA-1': 160,
  'SHA-256': 256,
  'SHA-384': 384,
  'SHA-512': 512,
};

export default function App({ lang, ui, common }: AppProps) {
  const [message, setMessage] = useState(SAMPLE_MESSAGE);
  const [secret, setSecret] = useState(SAMPLE_SECRET);
  const [showSecret, setShowSecret] = useState(false);
  const [algo, setAlgo] = useState<HmacAlgo>('SHA-256');
  const [format, setFormat] = useState<OutputFormat>('hex');
  const [expected, setExpected] = useState('');
  const [signature, setSignature] = useState('');
  const [error, setError] = useState<'' | 'empty-secret' | 'limit' | 'unsupported'>('');

  useEffect(() => {
    let cancelled = false;
    setError('');
    setSignature('');
    if (!secret) {
      setError('empty-secret');
      return;
    }
    computeHmac(message, secret, algo, format)
      .then((digest) => {
        if (!cancelled) setSignature(digest);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const code = err instanceof Error ? err.message : 'unsupported';
        if (code === 'empty-secret' || code === 'limit' || code === 'unsupported') {
          setError(code);
        } else {
          setError('unsupported');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [message, secret, algo, format]);

  const expectedTrimmed = expected.trim();
  const isMatch =
    Boolean(signature) && expectedTrimmed.length > 0
      ? constantTimeEqual(
          signature,
          format === 'hex' ? expectedTrimmed.toLowerCase() : expectedTrimmed,
        )
      : null;

  const errorMessage =
    error === 'empty-secret'
      ? ui.errorEmptySecret
      : error === 'limit'
        ? ui.errorLimit
        : error === 'unsupported'
          ? ui.errorUnsupported
          : '';

  return (
    <div className="split">
      <div className="stack">
        <div className="row">
          <h2>{ui.inputHeading}</h2>
          <button
            type="button"
            className="btn"
            onClick={() => {
              if (message || secret) {
                setMessage('');
                setSecret('');
                setExpected('');
              } else {
                setMessage(SAMPLE_MESSAGE);
                setSecret(SAMPLE_SECRET);
                setExpected('');
              }
            }}
          >
            {message || secret ? ui.clear : ui.loadExample}
          </button>
        </div>

        <label>
          {ui.messageLabel}
          <textarea
            aria-label={ui.messageLabel}
            rows={5}
            spellCheck={false}
            placeholder={ui.messagePlaceholder}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </label>

        <div className="stack">
          <div className="row">
            <label htmlFor="hmac-secret">{ui.secretLabel}</label>
            <button
              type="button"
              className="plain"
              onClick={() => setShowSecret((prev) => !prev)}
            >
              {showSecret ? ui.hideSecret : ui.showSecret}
            </button>
          </div>
          <input
            id="hmac-secret"
            type={showSecret ? 'text' : 'password'}
            autoComplete="off"
            spellCheck={false}
            placeholder={ui.secretPlaceholder}
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
          />
        </div>

        <div className="pair">
          <label>
            {ui.algorithmLabel}
            <select value={algo} onChange={(e) => setAlgo(e.target.value as HmacAlgo)}>
              <option value="SHA-256">{ui.algoSha256}</option>
              <option value="SHA-512">{ui.algoSha512}</option>
              <option value="SHA-384">{ui.algoSha384}</option>
              <option value="SHA-1">{ui.algoSha1}</option>
            </select>
          </label>
          <label>
            {ui.formatLabel}
            <select value={format} onChange={(e) => setFormat(e.target.value as OutputFormat)}>
              <option value="hex">{ui.formatHex}</option>
              <option value="base64">{ui.formatBase64}</option>
              <option value="base64url">{ui.formatBase64Url}</option>
            </select>
          </label>
        </div>

        {algo === 'SHA-1' && <p role="alert">{ui.sha1Warning}</p>}

        <label>
          {ui.verifyLabel}
          <input
            type="text"
            dir="ltr"
            autoComplete="off"
            spellCheck={false}
            placeholder={ui.verifyPlaceholder}
            value={expected}
            onChange={(e) => setExpected(e.target.value)}
          />
        </label>
      </div>

      <div className="panel stack" aria-live="polite">
        <h2>{ui.outputHeading}</h2>
        {errorMessage ? (
          <p role="alert">{errorMessage}</p>
        ) : (
          <>
            <p className="meta">
              HMAC-{algo} · {formatNumber(lang, ALGO_BITS[algo])} {ui.bitsUnit} ·{' '}
              {formatNumber(lang, signature.length)} {ui.charsUnit}
            </p>
            <code className="output" dir="ltr">
              {signature}
            </code>
            {isMatch !== null && (
              <p
                className="meta"
                role="status"
                style={{ color: isMatch ? 'var(--green)' : 'var(--risk)', fontWeight: 600 }}
              >
                {isMatch ? ui.verifyMatch : ui.verifyMismatch}
              </p>
            )}
          </>
        )}
        <div className="actions">
          <Copy common={common} text={signature} />
        </div>
        <p className="meta">{ui.privacyNote}</p>
      </div>
    </div>
  );
}
