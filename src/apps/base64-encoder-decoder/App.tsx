import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { IconArrowsExchange, IconDownload, IconUpload } from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_SAMPLE_BASE64,
  DEFAULT_SAMPLE_TEXT,
  MAX_FILE_BYTES,
  decodeToBytes,
  decodeToText,
  encodeBytes,
  encodeText,
  formatHexDump,
  sniffFileType,
  type Base64Variant,
  type DecodeErrorCode,
  type WrapMode,
} from './base64';

type Mode = 'encode-text' | 'decode-text' | 'file-to-b64' | 'b64-to-file';

const HEX_PREVIEW_LIMIT = 256;

const IMAGE_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp']);

// 1x1 transparent PNG in Base64 so users can try Base64 → File immediately.
const SAMPLE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

function getDecodeErrorText(code: DecodeErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'limit':
      return ui.errorLimit;
    case 'mixed-alphabet':
      return ui.errorMixedAlphabet;
    case 'invalid-char':
      return ui.errorInvalidChar;
    case 'invalid-length':
      return ui.errorInvalidLength;
    case 'invalid-padding':
      return ui.errorInvalidPadding;
    case 'invalid-non-canonical':
      return ui.errorNonCanonical;
    case 'invalid-utf8':
      return ui.errorInvalidUtf8;
    default:
      return ui.errorInvalidChar;
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<Mode>('encode-text');
  const [variant, setVariant] = useState<Base64Variant>('standard');
  const [stripPadding, setStripPadding] = useState(false);
  const [wrap, setWrap] = useState<WrapMode>('none');
  const [ignoreWhitespace, setIgnoreWhitespace] = useState(true);
  const [strict, setStrict] = useState(true);

  const [textToEncode, setTextToEncode] = useState(DEFAULT_SAMPLE_TEXT);
  const [textToDecode, setTextToDecode] = useState(DEFAULT_SAMPLE_BASE64);
  const [fileBase64Input, setFileBase64Input] = useState(SAMPLE_PNG_BASE64);

  const [uploadedFileName, setUploadedFileName] = useState('');
  const [uploadedBytes, setUploadedBytes] = useState<Uint8Array | null>(null);
  const [fileError, setFileError] = useState<'' | 'limit' | 'read'>('');
  const [decodedPreviewUrl, setDecodedPreviewUrl] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const effectiveStripPadding = variant === 'url' ? stripPadding : false;

  const encodeTextResult = useMemo(() => {
    if (mode !== 'encode-text') return null;
    return encodeText(textToEncode, {
      variant,
      stripPadding: effectiveStripPadding,
      wrap,
    });
  }, [mode, textToEncode, variant, effectiveStripPadding, wrap]);

  const decodeTextResult = useMemo(() => {
    if (mode !== 'decode-text') return null;
    return decodeToText(textToDecode, { variant, ignoreWhitespace, strict });
  }, [mode, textToDecode, variant, ignoreWhitespace, strict]);

  const encodeFileResult = useMemo(() => {
    if (mode !== 'file-to-b64' || !uploadedBytes) return null;
    return encodeBytes(uploadedBytes, {
      variant,
      stripPadding: effectiveStripPadding,
      wrap,
    });
  }, [mode, uploadedBytes, variant, effectiveStripPadding, wrap]);

  const decodeFileResult = useMemo(() => {
    if (mode !== 'b64-to-file') return null;
    return decodeToBytes(fileBase64Input, { variant, ignoreWhitespace, strict });
  }, [mode, fileBase64Input, variant, ignoreWhitespace, strict]);

  const sniffedType = useMemo(() => {
    if (!decodeFileResult || !decodeFileResult.ok || decodeFileResult.bytes.length === 0) {
      return null;
    }
    return sniffFileType(decodeFileResult.bytes);
  }, [decodeFileResult]);

  const hexDump = useMemo(() => {
    if (!decodeFileResult || !decodeFileResult.ok || decodeFileResult.bytes.length === 0) {
      return '';
    }
    return formatHexDump(decodeFileResult.bytes, { maxBytes: HEX_PREVIEW_LIMIT });
  }, [decodeFileResult]);

  useEffect(() => {
    if (
      mode !== 'b64-to-file' ||
      !decodeFileResult ||
      !decodeFileResult.ok ||
      !sniffedType ||
      !IMAGE_MIME_TYPES.has(sniffedType.mime)
    ) {
      setDecodedPreviewUrl(null);
      return;
    }
    const nextUrl = URL.createObjectURL(
      new Blob([new Uint8Array(decodeFileResult.bytes)], { type: sniffedType.mime }),
    );
    setDecodedPreviewUrl(nextUrl);
    return () => {
      URL.revokeObjectURL(nextUrl);
    };
  }, [mode, decodeFileResult, sniffedType]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileError('');
    if (file.size > MAX_FILE_BYTES) {
      setUploadedFileName(file.name);
      setUploadedBytes(null);
      setFileError('limit');
      return;
    }
    try {
      const buffer = await file.arrayBuffer();
      setUploadedFileName(file.name);
      setUploadedBytes(new Uint8Array(buffer));
    } catch {
      setUploadedFileName('');
      setUploadedBytes(null);
      setFileError('read');
    }
  };

  const handleDownloadBinary = () => {
    if (!decodeFileResult || !decodeFileResult.ok || decodeFileResult.bytes.length === 0) return;
    const typeInfo = sniffedType ?? sniffFileType(decodeFileResult.bytes);
    const blob = new Blob([new Uint8Array(decodeFileResult.bytes)], { type: typeInfo.mime });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = `decoded.${typeInfo.extension}`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
  };

  const handleSwap = () => {
    if (mode === 'encode-text' && encodeTextResult?.ok) {
      setTextToDecode(encodeTextResult.value);
      setMode('decode-text');
    } else if (mode === 'decode-text' && decodeTextResult?.ok) {
      setTextToEncode(decodeTextResult.text);
      setMode('encode-text');
    } else if (mode === 'file-to-b64' && encodeFileResult?.ok) {
      setFileBase64Input(encodeFileResult.value);
      setMode('b64-to-file');
    }
  };

  const isEncodeMode = mode === 'encode-text' || mode === 'file-to-b64';

  let statsInputBytes = 0;
  let statsOutputBytes = 0;
  let statsOverheadRatio = 0;
  let hasStats = false;

  if (mode === 'encode-text' && encodeTextResult?.ok) {
    statsInputBytes = encodeTextResult.inputBytes;
    statsOutputBytes = encodeTextResult.outputBytes;
    statsOverheadRatio = encodeTextResult.overheadRatio;
    hasStats = true;
  } else if (mode === 'decode-text' && decodeTextResult?.ok) {
    statsInputBytes = decodeTextResult.inputBytes;
    statsOutputBytes = decodeTextResult.outputBytes;
    statsOverheadRatio = decodeTextResult.overheadRatio;
    hasStats = true;
  } else if (mode === 'file-to-b64' && encodeFileResult?.ok) {
    statsInputBytes = encodeFileResult.inputBytes;
    statsOutputBytes = encodeFileResult.outputBytes;
    statsOverheadRatio = encodeFileResult.overheadRatio;
    hasStats = true;
  } else if (mode === 'b64-to-file' && decodeFileResult?.ok) {
    statsInputBytes = decodeFileResult.inputBytes;
    statsOutputBytes = decodeFileResult.outputBytes;
    statsOverheadRatio = decodeFileResult.overheadRatio;
    hasStats = true;
  }

  const activeVariantLabel = variant === 'url' ? ui.variantUrlShort : ui.variantStandardShort;

  const canSwap =
    (mode === 'encode-text' && Boolean(encodeTextResult?.ok && encodeTextResult.value)) ||
    (mode === 'decode-text' && Boolean(decodeTextResult?.ok && decodeTextResult.text)) ||
    (mode === 'file-to-b64' && Boolean(encodeFileResult?.ok && encodeFileResult.value));

  return (
    <div className="split">
      <div className="stack">
        <div className="actions" role="tablist" aria-label={ui.modeGroupLabel}>
          <button
            type="button"
            role="tab"
            className={mode === 'encode-text' ? 'btn primary' : 'btn'}
            aria-selected={mode === 'encode-text'}
            onClick={() => setMode('encode-text')}
          >
            {ui.tabEncodeText}
          </button>
          <button
            type="button"
            role="tab"
            className={mode === 'decode-text' ? 'btn primary' : 'btn'}
            aria-selected={mode === 'decode-text'}
            onClick={() => setMode('decode-text')}
          >
            {ui.tabDecodeText}
          </button>
          <button
            type="button"
            role="tab"
            className={mode === 'file-to-b64' ? 'btn primary' : 'btn'}
            aria-selected={mode === 'file-to-b64'}
            onClick={() => setMode('file-to-b64')}
          >
            {ui.tabFileToBase64}
          </button>
          <button
            type="button"
            role="tab"
            className={mode === 'b64-to-file' ? 'btn primary' : 'btn'}
            aria-selected={mode === 'b64-to-file'}
            onClick={() => setMode('b64-to-file')}
          >
            {ui.tabBase64ToFile}
          </button>
        </div>

        <div className="pair">
          <label>
            {ui.variantLabel}
            <select
              value={variant}
              onChange={(e) => setVariant(e.target.value as Base64Variant)}
            >
              <option value="standard">{ui.variantStandard}</option>
              <option value="url">{ui.variantUrl}</option>
            </select>
          </label>

          {isEncodeMode && (
            <label>
              {ui.wrapLabel}
              <select value={wrap} onChange={(e) => setWrap(e.target.value as WrapMode)}>
                <option value="none">{ui.wrapNone}</option>
                <option value="pem64">{ui.wrapPem64}</option>
                <option value="mime76">{ui.wrapMime76}</option>
              </select>
            </label>
          )}
        </div>

        {isEncodeMode && variant === 'url' && (
          <label className="check">
            <input
              type="checkbox"
              checked={stripPadding}
              onChange={(e) => setStripPadding(e.target.checked)}
            />
            {ui.stripPaddingLabel}
          </label>
        )}

        {!isEncodeMode && (
          <div className="stack">
            <label className="check">
              <input
                type="checkbox"
                checked={ignoreWhitespace}
                onChange={(e) => setIgnoreWhitespace(e.target.checked)}
              />
              {ui.ignoreWhitespaceLabel}
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={strict}
                onChange={(e) => setStrict(e.target.checked)}
              />
              {ui.strictLabel}
            </label>
          </div>
        )}

        {mode === 'encode-text' && (
          <div className="stack">
            <div className="row">
              <label htmlFor="b64-encode-input">{ui.encodeInputLabel}</label>
              <button
                type="button"
                className="btn"
                onClick={() => setTextToEncode(textToEncode ? '' : DEFAULT_SAMPLE_TEXT)}
              >
                {textToEncode ? ui.clear : ui.loadSample}
              </button>
            </div>
            <textarea
              id="b64-encode-input"
              rows={6}
              spellCheck={false}
              placeholder={ui.encodeInputPlaceholder}
              value={textToEncode}
              onChange={(e) => setTextToEncode(e.target.value)}
            />
          </div>
        )}

        {mode === 'decode-text' && (
          <div className="stack">
            <div className="row">
              <label htmlFor="b64-decode-input">{ui.decodeInputLabel}</label>
              <button
                type="button"
                className="btn"
                onClick={() => setTextToDecode(textToDecode ? '' : DEFAULT_SAMPLE_BASE64)}
              >
                {textToDecode ? ui.clear : ui.loadSample}
              </button>
            </div>
            <textarea
              id="b64-decode-input"
              dir="ltr"
              rows={6}
              spellCheck={false}
              placeholder={ui.decodeInputPlaceholder}
              value={textToDecode}
              onChange={(e) => setTextToDecode(e.target.value)}
            />
          </div>
        )}

        {mode === 'file-to-b64' && (
          <div className="stack">
            <label htmlFor="b64-file-upload">{ui.fileInputLabel}</label>
            <input
              ref={fileInputRef}
              id="b64-file-upload"
              type="file"
              onChange={handleFileChange}
              style={{
                position: 'absolute',
                width: '1px',
                height: '1px',
                overflow: 'hidden',
                clip: 'rect(0 0 0 0)',
                whiteSpace: 'nowrap',
              }}
            />
            <div className="actions">
              <button
                type="button"
                className="btn"
                onClick={() => fileInputRef.current?.click()}
              >
                <IconUpload size={18} aria-hidden />
                {ui.chooseFile}
              </button>
              {uploadedFileName && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setUploadedFileName('');
                    setUploadedBytes(null);
                    setFileError('');
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                >
                  {ui.clear}
                </button>
              )}
            </div>
            <p className="meta">{ui.fileLimitNote}</p>
            {uploadedFileName && !fileError && (
              <p className="meta">
                {ui.selectedFileLabel}: <strong dir="ltr">{uploadedFileName}</strong>
              </p>
            )}
            {fileError === 'limit' && <p role="alert">{ui.errorFileLimit}</p>}
            {fileError === 'read' && <p role="alert">{ui.errorFileRead}</p>}
          </div>
        )}

        {mode === 'b64-to-file' && (
          <div className="stack">
            <div className="row">
              <label htmlFor="b64-file-decode-input">{ui.fileDecodeInputLabel}</label>
              <button
                type="button"
                className="btn"
                onClick={() =>
                  setFileBase64Input(fileBase64Input ? '' : SAMPLE_PNG_BASE64)
                }
              >
                {fileBase64Input ? ui.clear : ui.loadSamplePng}
              </button>
            </div>
            <textarea
              id="b64-file-decode-input"
              dir="ltr"
              rows={6}
              spellCheck={false}
              placeholder={ui.fileDecodeInputPlaceholder}
              value={fileBase64Input}
              onChange={(e) => setFileBase64Input(e.target.value)}
            />
          </div>
        )}

        <div className="actions">
          <button
            type="button"
            className="btn"
            disabled={!canSwap}
            onClick={handleSwap}
          >
            <IconArrowsExchange size={18} aria-hidden />
            {ui.swapLabel}
          </button>
        </div>

        <p className="meta">{ui.privacyNote}</p>
      </div>

      <div className="panel stack" aria-live="polite">
        <div className="pair">
          <div className="stat">
            <span>{ui.statInputBytes}</span>
            <strong>{hasStats ? formatNumber(lang, statsInputBytes) : '—'}</strong>
          </div>
          <div className="stat">
            <span>{ui.statOutputBytes}</span>
            <strong>{hasStats ? formatNumber(lang, statsOutputBytes) : '—'}</strong>
          </div>
          <div className="stat">
            <span>{ui.statOverhead}</span>
            <strong dir="ltr">
              {hasStats
                ? formatNumber(lang, statsOverheadRatio, {
                    style: 'percent',
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                    signDisplay: 'exceptZero',
                  })
                : '—'}
            </strong>
          </div>
          <div className="stat">
            <span>{ui.statVariant}</span>
            <strong>{activeVariantLabel}</strong>
          </div>
        </div>

        {mode === 'encode-text' && encodeTextResult && (
          <div className="stack">
            <h2>{ui.outputEncodedHeading}</h2>
            {!encodeTextResult.ok ? (
              <p role="alert">{ui.errorLimit}</p>
            ) : !encodeTextResult.value ? (
              <p className="meta">{ui.emptyPrompt}</p>
            ) : wrap === 'none' ? (
              <code className="output" dir="ltr">
                {encodeTextResult.value}
              </code>
            ) : (
              <pre dir="ltr" style={{ overflowX: 'auto' }}>
                {encodeTextResult.value}
              </pre>
            )}
            <div className="actions">
              <Copy
                common={common}
                text={encodeTextResult.ok ? encodeTextResult.value : ''}
              />
              <Download
                common={common}
                text={encodeTextResult.ok ? encodeTextResult.value : ''}
                name="base64-output.txt"
              />
            </div>
          </div>
        )}

        {mode === 'decode-text' && decodeTextResult && (
          <div className="stack">
            <h2>{ui.outputDecodedHeading}</h2>
            {!decodeTextResult.ok ? (
              <p role="alert">{getDecodeErrorText(decodeTextResult.error, ui)}</p>
            ) : !textToDecode.trim() ? (
              <p className="meta">{ui.emptyPrompt}</p>
            ) : (
              <code className="output">{decodeTextResult.text}</code>
            )}
            <div className="actions">
              <Copy
                common={common}
                text={decodeTextResult.ok ? decodeTextResult.text : ''}
              />
              <Download
                common={common}
                text={decodeTextResult.ok ? decodeTextResult.text : ''}
                name="decoded-text.txt"
              />
            </div>
          </div>
        )}

        {mode === 'file-to-b64' && (
          <div className="stack">
            <h2>{ui.outputEncodedHeading}</h2>
            {!uploadedBytes ? (
              <p className="meta">{ui.fileEmptyPrompt}</p>
            ) : encodeFileResult && !encodeFileResult.ok ? (
              <p role="alert">{ui.errorFileLimit}</p>
            ) : encodeFileResult ? (
              <>
                {wrap === 'none' ? (
                  <code className="output" dir="ltr">
                    {encodeFileResult.value}
                  </code>
                ) : (
                  <pre dir="ltr" style={{ overflowX: 'auto' }}>
                    {encodeFileResult.value}
                  </pre>
                )}
                <div className="actions">
                  <Copy common={common} text={encodeFileResult.value} />
                  <Download
                    common={common}
                    text={encodeFileResult.value}
                    name="file-base64.txt"
                  />
                </div>
              </>
            ) : null}
          </div>
        )}

        {mode === 'b64-to-file' && decodeFileResult && (
          <div className="stack">
            <h2>{ui.outputFileHeading}</h2>
            {!decodeFileResult.ok ? (
              <p role="alert">{getDecodeErrorText(decodeFileResult.error, ui)}</p>
            ) : decodeFileResult.bytes.length === 0 ? (
              <p className="meta">{ui.fileDecodeEmptyPrompt}</p>
            ) : (
              <>
                {sniffedType && (
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th scope="col">{ui.tableField}</th>
                          <th scope="col">{ui.tableValue}</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td>{ui.detectedFormat}</td>
                          <td>
                            <strong dir="ltr">
                              {sniffedType.kind === 'unknown'
                                ? ui.unknownBinaryLabel
                                : sniffedType.label}
                            </strong>
                          </td>
                        </tr>
                        <tr>
                          <td>{ui.detectedMime}</td>
                          <td>
                            <code dir="ltr">{sniffedType.mime}</code>
                          </td>
                        </tr>
                        <tr>
                          <td>{ui.detectedExtension}</td>
                          <td>
                            <code dir="ltr">.{sniffedType.extension}</code>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}

                {decodedPreviewUrl && (
                  <div className="stack">
                    <h3>{ui.imagePreviewHeading}</h3>
                    <img
                      src={decodedPreviewUrl}
                      alt={ui.imagePreviewAlt}
                      style={{
                        maxWidth: '100%',
                        maxHeight: '180px',
                        objectFit: 'contain',
                        alignSelf: 'flex-start',
                        borderRadius: 'var(--radius)',
                        border: '1px solid var(--line)',
                        padding: '0.5rem',
                      }}
                    />
                  </div>
                )}

                <div className="stack">
                  <h3>{ui.hexDumpHeading}</h3>
                  <pre dir="ltr" style={{ overflowX: 'auto' }}>
                    {hexDump}
                  </pre>
                  {decodeFileResult.bytes.length > HEX_PREVIEW_LIMIT && (
                    <p className="meta">
                      {ui.hexTruncatedNote.replace(
                        '{count}',
                        formatNumber(lang, HEX_PREVIEW_LIMIT),
                      )}
                    </p>
                  )}
                </div>

                <div className="actions">
                  <button
                    type="button"
                    className="btn primary"
                    onClick={handleDownloadBinary}
                  >
                    <IconDownload size={18} aria-hidden />
                    {common.download} .{sniffedType?.extension ?? 'bin'}
                  </button>
                  <Copy common={common} text={hexDump}>
                    {ui.copyHex}
                  </Copy>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
