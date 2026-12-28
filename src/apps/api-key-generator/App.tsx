import { useCallback, useEffect, useState } from 'react';
import { IconRefresh, IconShieldLock, IconTrash } from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_BYTES,
  DEFAULT_COUNT,
  DEFAULT_CUSTOM_LENGTH,
  DEFAULT_NANOID_LENGTH,
  DEFAULT_PREFIX,
  MAX_ALPHABET_SIZE,
  MAX_BYTES,
  MAX_COUNT,
  MAX_LENGTH,
  MAX_PREFIX_LENGTH,
  MIN_ALPHABET_SIZE,
  MIN_BYTES,
  MIN_COUNT,
  MIN_LENGTH,
  formatCollision,
  generateKeys,
  type ApiKeyEncoding,
  type KeyFormat,
  type KeyGenErrorCode,
  type KeyGenResult,
} from './keygen';

const DEFAULT_CUSTOM_ALPHABET =
  '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

const FORMAT_ORDER: readonly KeyFormat[] = [
  'nanoid',
  'api-key',
  'hex',
  'base64url',
  'custom',
];

const ENCODING_ORDER: readonly ApiKeyEncoding[] = [
  'base64url',
  'base62',
  'hex',
];

function fillTemplate(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    Object.prototype.hasOwnProperty.call(values, key)
      ? String(values[key])
      : '',
  );
}

function parseStrictInt(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed || !/^-?\d+$/.test(trimmed)) return Number.NaN;
  return Number(trimmed);
}

function getFormatLabel(format: KeyFormat, ui: Record<string, string>): string {
  switch (format) {
    case 'nanoid':
      return ui.formatNanoid;
    case 'api-key':
      return ui.formatApiKey;
    case 'hex':
      return ui.formatHex;
    case 'base64url':
      return ui.formatBase64url;
    case 'custom':
      return ui.formatCustom;
  }
}

function getEncodingLabel(
  encoding: ApiKeyEncoding,
  ui: Record<string, string>,
): string {
  switch (encoding) {
    case 'base64url':
      return ui.encodingBase64url;
    case 'base62':
      return ui.encodingBase62;
    case 'hex':
      return ui.encodingHex;
  }
}

function getErrorMessage(
  code: KeyGenErrorCode,
  ui: Record<string, string>,
  lang: AppProps['lang'],
): string {
  switch (code) {
    case 'invalid-format':
      return ui.errorInvalidFormat;
    case 'invalid-encoding':
      return ui.errorInvalidEncoding;
    case 'invalid-length':
      return fillTemplate(ui.errorInvalidLength, {
        min: formatNumber(lang, MIN_LENGTH),
        max: formatNumber(lang, MAX_LENGTH),
      });
    case 'invalid-bytes':
      return fillTemplate(ui.errorInvalidBytes, {
        min: formatNumber(lang, MIN_BYTES),
        max: formatNumber(lang, MAX_BYTES),
      });
    case 'invalid-count':
      return fillTemplate(ui.errorInvalidCount, {
        min: formatNumber(lang, MIN_COUNT),
        max: formatNumber(lang, MAX_COUNT),
      });
    case 'invalid-prefix':
      return fillTemplate(ui.errorInvalidPrefix, {
        max: formatNumber(lang, MAX_PREFIX_LENGTH),
      });
    case 'invalid-alphabet':
      return fillTemplate(ui.errorInvalidAlphabet, {
        min: formatNumber(lang, MIN_ALPHABET_SIZE),
        max: formatNumber(lang, MAX_ALPHABET_SIZE),
      });
    case 'rng-unavailable':
      return ui.errorRngUnavailable;
    case 'rng-failed':
      return ui.errorRngFailed;
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const [format, setFormat] = useState<KeyFormat>('nanoid');
  const [encoding, setEncoding] = useState<ApiKeyEncoding>('base64url');
  const [lengthInput, setLengthInput] = useState<string>(
    String(DEFAULT_NANOID_LENGTH),
  );
  const [bytesInput, setBytesInput] = useState<string>(String(DEFAULT_BYTES));
  const [countInput, setCountInput] = useState<string>(String(DEFAULT_COUNT));
  const [prefix, setPrefix] = useState<string>(DEFAULT_PREFIX);
  const [customAlphabet, setCustomAlphabet] = useState<string>(
    DEFAULT_CUSTOM_ALPHABET,
  );
  const [regenTick, setRegenTick] = useState<number>(0);
  const [result, setResult] = useState<KeyGenResult | null>(null);

  const usesLength = format === 'nanoid' || format === 'custom';
  const usesBytes =
    format === 'api-key' || format === 'hex' || format === 'base64url';

  const handleSelectFormat = useCallback((next: KeyFormat) => {
    setFormat(next);
    if (next === 'nanoid') {
      setLengthInput(String(DEFAULT_NANOID_LENGTH));
    } else if (next === 'custom') {
      setLengthInput(String(DEFAULT_CUSTOM_LENGTH));
    }
  }, []);

  useEffect(() => {
    const res = generateKeys({
      format,
      encoding,
      length: parseStrictInt(lengthInput),
      bytes: parseStrictInt(bytesInput),
      count: parseStrictInt(countInput),
      prefix,
      customAlphabet,
    });
    setResult(res);
  }, [
    format,
    encoding,
    lengthInput,
    bytesInput,
    countInput,
    prefix,
    customAlphabet,
    regenTick,
  ]);

  const keysText = result && result.ok ? result.keys.join('\n') : '';
  const errorText =
    result && !result.ok ? getErrorMessage(result.error, ui, lang) : '';

  return (
    <div className="stack">
      <div
        className="panel row"
        role="note"
        style={{
          gap: '0.65rem',
          alignItems: 'flex-start',
          borderInlineStart: '4px solid var(--green, #15803d)',
        }}
      >
        <IconShieldLock
          size={20}
          aria-hidden
          style={{ flexShrink: 0, marginTop: '0.1rem' }}
        />
        <p className="meta" style={{ margin: 0 }}>
          {ui.privacyBanner}
        </p>
      </div>

      <div className="split">
        <div className="stack" style={{ minWidth: 0 }}>
          <h2>{ui.controlsHeading}</h2>

          <div className="stack" style={{ gap: '0.45rem' }}>
            <span className="meta" id="akg-format-label">
              {ui.formatLabel}
            </span>
            <div
              role="tablist"
              aria-labelledby="akg-format-label"
              className="actions"
              style={{ flexWrap: 'wrap', gap: '0.4rem' }}
            >
              {FORMAT_ORDER.map((item) => {
                const active = format === item;
                return (
                  <button
                    key={item}
                    type="button"
                    role="tab"
                    id={`akg-tab-${item}`}
                    aria-selected={active}
                    aria-controls="akg-output-panel"
                    className={active ? 'btn primary' : 'btn'}
                    onClick={() => handleSelectFormat(item)}
                  >
                    {getFormatLabel(item, ui)}
                  </button>
                );
              })}
            </div>
          </div>

          {format === 'api-key' && (
            <div className="stack" style={{ gap: '0.35rem' }}>
              <label htmlFor="akg-encoding">{ui.encodingLabel}</label>
              <select
                id="akg-encoding"
                value={encoding}
                onChange={(e) => setEncoding(e.target.value as ApiKeyEncoding)}
              >
                {ENCODING_ORDER.map((enc) => (
                  <option key={enc} value={enc}>
                    {getEncodingLabel(enc, ui)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {format === 'api-key' && (
            <div className="stack" style={{ gap: '0.35rem' }}>
              <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
                <label htmlFor="akg-prefix">{ui.prefixLabel}</label>
                <button
                  type="button"
                  className="plain"
                  disabled={!prefix}
                  onClick={() => setPrefix('')}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.25rem',
                  }}
                >
                  <IconTrash size={15} aria-hidden />
                  {ui.clearPrefix}
                </button>
              </div>
              <input
                id="akg-prefix"
                type="text"
                dir="ltr"
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder={ui.prefixPlaceholder}
                value={prefix}
                onChange={(e) => setPrefix(e.target.value)}
              />
              <span className="meta">
                {fillTemplate(ui.prefixHint, {
                  max: formatNumber(lang, MAX_PREFIX_LENGTH),
                })}
              </span>
            </div>
          )}

          <div className="pair">
            {usesLength && (
              <div className="stack" style={{ gap: '0.35rem', minWidth: 0 }}>
                <label htmlFor="akg-length">{ui.lengthLabel}</label>
                <input
                  id="akg-length"
                  type="number"
                  inputMode="numeric"
                  dir="ltr"
                  min={MIN_LENGTH}
                  max={MAX_LENGTH}
                  step={1}
                  value={lengthInput}
                  onChange={(e) => setLengthInput(e.target.value)}
                />
                <span className="meta">
                  {fillTemplate(ui.lengthHint, {
                    min: formatNumber(lang, MIN_LENGTH),
                    max: formatNumber(lang, MAX_LENGTH),
                  })}
                </span>
              </div>
            )}

            {usesBytes && (
              <div className="stack" style={{ gap: '0.35rem', minWidth: 0 }}>
                <label htmlFor="akg-bytes">{ui.bytesLabel}</label>
                <input
                  id="akg-bytes"
                  type="number"
                  inputMode="numeric"
                  dir="ltr"
                  min={MIN_BYTES}
                  max={MAX_BYTES}
                  step={1}
                  value={bytesInput}
                  onChange={(e) => setBytesInput(e.target.value)}
                />
                <span className="meta">
                  {fillTemplate(ui.bytesHint, {
                    min: formatNumber(lang, MIN_BYTES),
                    max: formatNumber(lang, MAX_BYTES),
                  })}
                </span>
              </div>
            )}

            <div className="stack" style={{ gap: '0.35rem', minWidth: 0 }}>
              <label htmlFor="akg-count">{ui.countLabel}</label>
              <input
                id="akg-count"
                type="number"
                inputMode="numeric"
                dir="ltr"
                min={MIN_COUNT}
                max={MAX_COUNT}
                step={1}
                value={countInput}
                onChange={(e) => setCountInput(e.target.value)}
              />
              <span className="meta">
                {fillTemplate(ui.countHint, {
                  min: formatNumber(lang, MIN_COUNT),
                  max: formatNumber(lang, MAX_COUNT),
                })}
              </span>
            </div>
          </div>

          {format === 'custom' && (
            <div className="stack" style={{ gap: '0.35rem', minWidth: 0 }}>
              <label htmlFor="akg-alphabet">{ui.customAlphabetLabel}</label>
              <textarea
                id="akg-alphabet"
                dir="ltr"
                rows={3}
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder={ui.customAlphabetPlaceholder}
                value={customAlphabet}
                onChange={(e) => setCustomAlphabet(e.target.value)}
              />
              <span className="meta">{ui.customAlphabetHint}</span>
              {result &&
                result.ok &&
                result.format === 'custom' &&
                result.removedDuplicates > 0 && (
                  <span className="meta">
                    {fillTemplate(ui.dedupedNotice, {
                      removed: formatNumber(lang, result.removedDuplicates),
                      size: formatNumber(lang, result.alphabetSize),
                    })}
                  </span>
                )}
            </div>
          )}

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn"
              onClick={() => setRegenTick((t) => t + 1)}
            >
              <IconRefresh size={18} aria-hidden />
              {ui.regenerate}
            </button>
          </div>
        </div>

        <div
          id="akg-output-panel"
          role="tabpanel"
          aria-labelledby={`akg-tab-${format}`}
          className="panel stack"
          aria-live="polite"
          style={{ minWidth: 0 }}
        >
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2>{ui.outputHeading}</h2>
            {result && result.ok && (
              <span className="meta">
                {fillTemplate(ui.keysGenerated, {
                  count: formatNumber(lang, result.keys.length),
                })}
              </span>
            )}
          </div>

          {!result ? (
            <p className="meta">{ui.generatingPlaceholder}</p>
          ) : !result.ok ? (
            <p role="alert">{errorText}</p>
          ) : (
            <>
              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.entropyLabel}</span>
                  <strong>
                    {formatNumber(lang, result.entropyBits, {
                      maximumFractionDigits: 2,
                    })}{' '}
                    {ui.bitsUnit}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.alphabetSizeLabel}</span>
                  <strong>{formatNumber(lang, result.alphabetSize)}</strong>
                </div>
              </div>

              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.secretLengthLabel}</span>
                  <strong>
                    {formatNumber(lang, result.secretLength)} {ui.charsUnit}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.collisionLabel}</span>
                  <strong dir="ltr">{formatCollision(result.collision1Pct, lang)}</strong>
                </div>
              </div>

              <p className="meta" style={{ margin: 0 }}>
                {fillTemplate(ui.collisionNote, {
                  value: formatCollision(result.collision1Pct, lang),
                })}
              </p>

              <pre
                className="output"
                dir="ltr"
                style={{
                  margin: 0,
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-all',
                  overflowWrap: 'anywhere',
                }}
              >
                {keysText}
              </pre>

              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <Copy text={keysText} common={common} />
                <Download
                  common={common}
                  text={keysText}
                  name={ui.downloadFilename}
                />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
