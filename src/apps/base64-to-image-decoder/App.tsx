import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconCode,
  IconDownload,
  IconInfoCircle,
  IconMaximize,
  IconMinimize,
  IconMoon,
  IconPhoto,
  IconRefresh,
  IconSparkles,
  IconSun,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  buildDownloadFilename,
  decodeImageInput,
  formatByteSize,
  MAX_TXT_FILE_BYTES,
  SAMPLE_CSS_URL,
  SAMPLE_MISMATCH_URI,
  SAMPLE_PNG_DATA_URI,
  SAMPLE_SVG_DATA_URI,
  truncateTextForPreview,
  type SourceWrapper,
} from './base64Decode';

type BackdropMode = 'checker' | 'light' | 'dark';

const CHECKERBOARD_STYLE = {
  backgroundColor: '#e2e8f0',
  backgroundImage:
    'linear-gradient(45deg, rgba(100,116,139,0.28) 25%, transparent 25%), linear-gradient(-45deg, rgba(100,116,139,0.28) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(100,116,139,0.28) 75%), linear-gradient(-45deg, transparent 75%, rgba(100,116,139,0.28) 75%)',
  backgroundSize: '18px 18px',
  backgroundPosition: '0 0, 0 9px, 9px -9px, -9px 0px',
} as const;

const BACKDROP_STYLES = {
  checker: CHECKERBOARD_STYLE,
  light: { backgroundColor: '#ffffff', backgroundImage: 'none' },
  dark: { backgroundColor: '#0f172a', backgroundImage: 'none' },
} as const;

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const [input, setInput] = useState<string>(SAMPLE_PNG_DATA_URI);
  const [filenameBase, setFilenameBase] = useState<string>('');
  const [backdrop, setBackdrop] = useState<BackdropMode>('checker');
  const [actualSize, setActualSize] = useState<boolean>(false);
  const [fileError, setFileError] = useState<string>('');
  const [blobPreviewUrl, setBlobPreviewUrl] = useState<string>('');

  const decodeResult = useMemo(() => {
    if (input.length === 0) return null;
    return decodeImageInput(input, filenameBase || ui.filenamePlaceholder);
  }, [input, filenameBase, ui.filenamePlaceholder]);

  const decoded = decodeResult && decodeResult.ok ? decodeResult.value : null;

  // Manage Blob URL safely for binary raster previews (SVGs render via charset=utf-8 Data URI)
  useEffect(() => {
    if (!decoded || !decoded.isSafeForPreview || decoded.detectedFormat === 'svg') {
      setBlobPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return '';
      });
      return;
    }

    const blob = new Blob([new Uint8Array(decoded.bytes)], {
      type: decoded.detectedMime,
    });
    const nextUrl = URL.createObjectURL(blob);
    setBlobPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return nextUrl;
    });

    return () => {
      URL.revokeObjectURL(nextUrl);
    };
  }, [decoded]);

  const previewSrc = useMemo(() => {
    if (!decoded || !decoded.isSafeForPreview) return '';
    if (decoded.detectedFormat === 'svg') return decoded.previewDataUri;
    return blobPreviewUrl;
  }, [decoded, blobPreviewUrl]);

  const downloadFilename = useMemo(() => {
    const ext = decoded ? decoded.detectedExt : 'bin';
    const base = filenameBase.trim() || ui.filenamePlaceholder;
    return buildDownloadFilename(base, ext);
  }, [decoded, filenameBase, ui.filenamePlaceholder]);

  const errorMessage = useMemo(() => {
    if (fileError) return fileError;
    if (!decodeResult || decodeResult.ok) return '';
    switch (decodeResult.error) {
      case 'empty':
        return ui.errorEmpty;
      case 'too_large':
        return ui.errorTooLarge;
      case 'invalid_base64':
        return ui.errorInvalidBase64;
      case 'invalid_svg':
        return ui.errorInvalidSvg;
      case 'not_image_data':
        return ui.errorNotImage;
    }
  }, [
    fileError,
    decodeResult,
    ui.errorEmpty,
    ui.errorInvalidBase64,
    ui.errorInvalidSvg,
    ui.errorNotImage,
    ui.errorTooLarge,
  ]);

  const wrapperLabels: Record<SourceWrapper, string> = useMemo(
    () => ({
      raw: ui.wrapperRaw,
      'data-uri': ui.wrapperDataUri,
      'css-url': ui.wrapperCssUrl,
      'html-img': ui.wrapperHtmlImg,
      'json-string': ui.wrapperJsonString,
      'svg-uri': ui.wrapperSvgUri,
    }),
    [
      ui.wrapperCssUrl,
      ui.wrapperDataUri,
      ui.wrapperHtmlImg,
      ui.wrapperJsonString,
      ui.wrapperRaw,
      ui.wrapperSvgUri,
    ],
  );

  const repairDetails = useMemo(() => {
    if (!decoded) return [] as string[];
    const items: string[] = [];
    if (decoded.urlSafeConverted) items.push(ui.repairUrlSafe);
    if (decoded.paddingAdded > 0) {
      items.push(ui.repairPadding.replace('{count}', String(decoded.paddingAdded)));
    }
    if (decoded.whitespaceStripped) items.push(ui.repairWhitespace);
    return items;
  }, [decoded, ui.repairPadding, ui.repairUrlSafe, ui.repairWhitespace]);

  const normalizedPreview = useMemo(() => {
    if (!decoded) return null;
    return truncateTextForPreview(decoded.normalizedDataUri);
  }, [decoded]);

  const handleUploadTxt = useCallback(
    async (file: File) => {
      setFileError('');
      if (file.size > MAX_TXT_FILE_BYTES) {
        setFileError(ui.errorFileTooLarge);
        return;
      }
      try {
        const text = await file.text();
        setInput(text);
        const suggestedBase = file.name.replace(/\.[^.]+$/, '').trim();
        if (suggestedBase) setFilenameBase(suggestedBase);
      } catch {
        setFileError(ui.errorFileRead);
      }
    },
    [ui.errorFileRead, ui.errorFileTooLarge],
  );

  const handleDownload = useCallback(() => {
    if (!decoded) return;
    const blob = new Blob([new Uint8Array(decoded.bytes)], {
      type: decoded.detectedMime,
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = downloadFilename;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  }, [decoded, downloadFilename]);

  const handleLoadSample = useCallback((value: string) => {
    setFileError('');
    setInput(value);
  }, []);

  const handleClear = useCallback(() => {
    setFileError('');
    setInput('');
  }, []);

  const handleReset = useCallback(() => {
    setFileError('');
    setInput(SAMPLE_PNG_DATA_URI);
    setFilenameBase('');
    setBackdrop('checker');
    setActualSize(false);
  }, []);

  const dimensionsLabel = decoded
    ? decoded.width !== null && decoded.height !== null
      ? `${formatNumber(lang, decoded.width)} × ${formatNumber(lang, decoded.height)} ${ui.pxUnit}`
      : ui.dimensionsUnavailable
    : '—';

  const overheadBytes = decoded ? decoded.base64Length - decoded.byteLength : 0;
  const overheadPrefix = overheadBytes >= 0 ? '+' : '';
  const overheadPercentStr = decoded ? formatPercent(lang, decoded.overheadFraction) : '—';

  const sigCheckLabel = useMemo(() => {
    if (!decoded) return '';
    if (!decoded.isSupportedImage) return ui.sigUnknown;
    if (decoded.mimeMismatch) return ui.sigMismatch;
    if (decoded.declaredMime) return ui.sigMatch;
    return ui.sigRaw;
  }, [decoded, ui.sigMatch, ui.sigMismatch, ui.sigRaw, ui.sigUnknown]);

  const showNeutralEmpty = input.length === 0 && !fileError;

  return (
    <div className="stack" dir={dir}>
      <div className="split">
        <div className="stack">
          <div className="panel stack">
            <h2>{ui.inputHeading}</h2>

            <div className="stack" style={{ gap: 8 }}>
              <span className="meta">{ui.presetsLabel}</span>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={input === SAMPLE_PNG_DATA_URI ? 'btn primary' : 'btn'}
                  onClick={() => handleLoadSample(SAMPLE_PNG_DATA_URI)}
                >
                  <IconPhoto size={16} aria-hidden="true" />
                  {ui.samplePng}
                </button>
                <button
                  type="button"
                  className={input === SAMPLE_SVG_DATA_URI ? 'btn primary' : 'btn'}
                  onClick={() => handleLoadSample(SAMPLE_SVG_DATA_URI)}
                >
                  <IconSparkles size={16} aria-hidden="true" />
                  {ui.sampleSvg}
                </button>
                <button
                  type="button"
                  className={input === SAMPLE_CSS_URL ? 'btn primary' : 'btn'}
                  onClick={() => handleLoadSample(SAMPLE_CSS_URL)}
                >
                  <IconCode size={16} aria-hidden="true" />
                  {ui.sampleCss}
                </button>
                <button
                  type="button"
                  className={input === SAMPLE_MISMATCH_URI ? 'btn primary' : 'btn'}
                  onClick={() => handleLoadSample(SAMPLE_MISMATCH_URI)}
                >
                  <IconAlertTriangle size={16} aria-hidden="true" />
                  {ui.sampleMismatch}
                </button>
              </div>
            </div>

            <label>
              {ui.inputLabel}
              <textarea
                rows={7}
                spellCheck={false}
                value={input}
                placeholder={ui.inputPlaceholder}
                onChange={(e) => {
                  setFileError('');
                  setInput(e.target.value);
                }}
                style={{
                  direction: 'ltr',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                  fontSize: '0.85rem',
                  wordBreak: 'break-all',
                }}
              />
            </label>

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <label>
                <span className="file-btn">
                  <IconUpload size={16} aria-hidden="true" />
                  {ui.uploadTxt}
                  <input
                    type="file"
                    accept=".txt,.b64,.uri,.svg,text/plain"
                    onChange={(e) => {
                      if (e.target.files?.length) void handleUploadTxt(e.target.files[0]);
                      e.target.value = '';
                    }}
                  />
                </span>
              </label>
              <button
                type="button"
                className="btn"
                onClick={handleClear}
                disabled={!input && !fileError}
              >
                <IconTrash size={16} aria-hidden="true" />
                {ui.clearInput}
              </button>
              <button type="button" className="btn" onClick={handleReset}>
                <IconRefresh size={16} aria-hidden="true" />
                {common.reset}
              </button>
            </div>

            <span className="meta">{ui.inputHint}</span>

            {errorMessage && (
              <p role="alert" style={{ color: 'var(--red, #dc2626)', fontWeight: 500 }}>
                {errorMessage}
              </p>
            )}
          </div>

          <div className="panel stack">
            <h2>{ui.downloadHeading}</h2>

            <label>
              {ui.filenameLabel}
              <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                <input
                  type="text"
                  value={filenameBase}
                  placeholder={ui.filenamePlaceholder}
                  onChange={(e) => setFilenameBase(e.target.value)}
                  style={{ flex: 1, minWidth: 0 }}
                />
                <span
                  className="meta"
                  style={{
                    direction: 'ltr',
                    fontVariantNumeric: 'tabular-nums',
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                    paddingInline: 10,
                    paddingBlock: 8,
                    borderRadius: 8,
                    border: '1px solid var(--line, rgba(148,163,184,0.35))',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {decoded ? `.${decoded.detectedExt}` : '.bin'}
                </span>
              </div>
            </label>

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn primary"
                disabled={!decoded}
                onClick={handleDownload}
              >
                <IconDownload size={18} aria-hidden="true" />
                {decoded ? `${ui.downloadButton} .${decoded.detectedExt}` : ui.downloadButton}
              </button>
              <Copy text={decoded ? decoded.normalizedDataUri : ''} common={common}>
                {ui.copyDataUri}
              </Copy>
              <Copy text={decoded ? decoded.rawBase64 : ''} common={common}>
                {ui.copyRawBase64}
              </Copy>
            </div>

            <p className="meta">{ui.privacyNote}</p>
          </div>
        </div>

        <div className="stack" aria-live="polite">
          <div className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: 10 }}>
              <h2 style={{ margin: 0 }}>{ui.previewHeading}</h2>
              <div
                className="actions"
                role="group"
                aria-label={ui.backdropAria}
                style={{ flexWrap: 'wrap', gap: 6 }}
              >
                <button
                  type="button"
                  className={backdrop === 'checker' ? 'btn primary' : 'btn'}
                  aria-pressed={backdrop === 'checker'}
                  onClick={() => setBackdrop('checker')}
                >
                  <IconPhoto size={15} aria-hidden="true" />
                  {ui.backdropChecker}
                </button>
                <button
                  type="button"
                  className={backdrop === 'light' ? 'btn primary' : 'btn'}
                  aria-pressed={backdrop === 'light'}
                  onClick={() => setBackdrop('light')}
                >
                  <IconSun size={15} aria-hidden="true" />
                  {ui.backdropLight}
                </button>
                <button
                  type="button"
                  className={backdrop === 'dark' ? 'btn primary' : 'btn'}
                  aria-pressed={backdrop === 'dark'}
                  onClick={() => setBackdrop('dark')}
                >
                  <IconMoon size={15} aria-hidden="true" />
                  {ui.backdropDark}
                </button>
                {decoded && decoded.isSafeForPreview && (
                  <button
                    type="button"
                    className="btn"
                    aria-pressed={actualSize}
                    onClick={() => setActualSize((v) => !v)}
                    title={actualSize ? ui.zoomFit : ui.zoomActual}
                  >
                    {actualSize ? (
                      <IconMinimize size={15} aria-hidden="true" />
                    ) : (
                      <IconMaximize size={15} aria-hidden="true" />
                    )}
                    {actualSize ? ui.zoomFit : ui.zoomActual}
                  </button>
                )}
              </div>
            </div>

            {decoded && decoded.mimeMismatch && (
              <div
                role="alert"
                style={{
                  display: 'flex',
                  gap: 10,
                  alignItems: 'flex-start',
                  padding: 12,
                  borderRadius: 10,
                  border: '1px solid rgba(220, 38, 38, 0.45)',
                  backgroundColor: 'rgba(220, 38, 38, 0.08)',
                }}
              >
                <IconAlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  {ui.warnMimeMismatch
                    .replace('{declared}', decoded.declaredMime ?? '')
                    .replace('{detected}', decoded.detectedMime)
                    .replace('{ext}', `.${decoded.detectedExt}`)}
                </span>
              </div>
            )}

            {decoded && decoded.warnings.includes('svg_script_stripped') && (
              <div
                role="status"
                style={{
                  display: 'flex',
                  gap: 10,
                  alignItems: 'flex-start',
                  padding: 12,
                  borderRadius: 10,
                  border: '1px solid rgba(217, 119, 6, 0.45)',
                  backgroundColor: 'rgba(217, 119, 6, 0.08)',
                }}
              >
                <IconInfoCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{ui.warnSvgScript}</span>
              </div>
            )}

            {decoded && repairDetails.length > 0 && (
              <div
                role="status"
                style={{
                  display: 'flex',
                  gap: 10,
                  alignItems: 'flex-start',
                  padding: 10,
                  borderRadius: 10,
                  border: '1px solid rgba(37, 99, 235, 0.35)',
                  backgroundColor: 'rgba(37, 99, 235, 0.08)',
                }}
              >
                <IconInfoCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{ui.warnRepaired.replace('{details}', repairDetails.join(' · '))}</span>
              </div>
            )}

            <div
              style={{
                ...BACKDROP_STYLES[backdrop],
                minHeight: 220,
                maxHeight: 420,
                borderRadius: 12,
                border: '1px solid var(--line, rgba(148,163,184,0.35))',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 20,
                overflow: 'auto',
              }}
            >
              {showNeutralEmpty && (
                <p
                  className="meta"
                  style={{
                    textAlign: 'center',
                    maxWidth: 340,
                    padding: '8px 12px',
                    borderRadius: 8,
                    backgroundColor:
                      backdrop === 'dark' ? 'rgba(15,23,42,0.82)' : 'rgba(255,255,255,0.86)',
                    color: backdrop === 'dark' ? '#e2e8f0' : '#334155',
                  }}
                >
                  {ui.emptyState}
                </p>
              )}

              {decoded && decoded.isSafeForPreview && previewSrc && (
                <img
                  src={previewSrc}
                  alt={ui.previewAlt}
                  style={
                    actualSize
                      ? {
                          maxWidth: 'none',
                          maxHeight: 'none',
                          display: 'block',
                          imageRendering:
                            decoded.width !== null && decoded.width <= 96 ? 'pixelated' : 'auto',
                        }
                      : {
                          width:
                            decoded.width !== null && decoded.height !== null && Math.max(decoded.width, decoded.height) <= 96
                              ? 160
                              : 'auto',
                          height: 'auto',
                          maxWidth: '100%',
                          maxHeight: 340,
                          objectFit: 'contain',
                          display: 'block',
                          imageRendering:
                            decoded.width !== null && decoded.width <= 96 ? 'pixelated' : 'auto',
                        }
                  }
                />
              )}

              {decoded && !decoded.isSafeForPreview && (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 8,
                    textAlign: 'center',
                    maxWidth: 360,
                    padding: 16,
                    borderRadius: 10,
                    backgroundColor:
                      backdrop === 'dark' ? 'rgba(15,23,42,0.85)' : 'rgba(255,255,255,0.9)',
                    color: backdrop === 'dark' ? '#e2e8f0' : '#334155',
                  }}
                >
                  <IconAlertTriangle size={28} aria-hidden="true" />
                  <span>{ui.previewUnavailable}</span>
                </div>
              )}
            </div>

            {decoded && (
              <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                <span
                  className="meta"
                  style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                >
                  {`${decoded.detectedFormat.toUpperCase()} · ${dimensionsLabel} · ${formatByteSize(decoded.byteLength)}`}
                </span>
                {decoded.frameCount !== null && (
                  <span className="meta">
                    {ui.icoFramesBadge.replace('{count}', formatNumber(lang, decoded.frameCount))}
                  </span>
                )}
              </div>
            )}
          </div>

          {decoded && (
            <>
              <div className="panel stack">
                <h2>{ui.statsHeading}</h2>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                    gap: 12,
                  }}
                >
                  <div className="stat">
                    <span>{ui.statFormat}</span>
                    <strong style={{ direction: 'ltr' }}>
                      {decoded.detectedFormat.toUpperCase()}
                    </strong>
                    <span className="meta" style={{ direction: 'ltr' }}>
                      {decoded.detectedMime}
                    </span>
                  </div>
                  <div className="stat">
                    <span>{ui.statDimensions}</span>
                    <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {dimensionsLabel}
                    </strong>
                  </div>
                  <div className="stat">
                    <span>{ui.statDecodedBytes}</span>
                    <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {formatByteSize(decoded.byteLength)}
                    </strong>
                  </div>
                  <div className="stat">
                    <span>{ui.statBase64Chars}</span>
                    <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {formatNumber(lang, decoded.base64Length)}
                    </strong>
                  </div>
                  <div className="stat">
                    <span>{ui.statOverhead}</span>
                    <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {`${overheadPrefix}${overheadPercentStr}`}
                    </strong>
                  </div>
                  <div className="stat">
                    <span>{ui.statCrc32}</span>
                    <strong
                      style={{
                        direction: 'ltr',
                        fontVariantNumeric: 'tabular-nums',
                        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                      }}
                    >
                      {decoded.crc32Hex}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="panel stack">
                <h2>{ui.forensicsHeading}</h2>

                {decoded.warnings.includes('unknown_signature') && (
                  <p role="status" className="meta">
                    {ui.warnUnknownSig}
                  </p>
                )}

                {decoded.warnings.includes('missing_dimensions') && (
                  <p role="status" className="meta">
                    {ui.warnMissingDims}
                  </p>
                )}

                <div className="stack" style={{ gap: 6 }}>
                  <span className="meta">
                    {ui.magicBytesLabel.replace('{count}', String(decoded.magicByteCount))}
                  </span>
                  <code
                    className="output"
                    style={{
                      direction: 'ltr',
                      fontVariantNumeric: 'tabular-nums',
                      wordBreak: 'break-word',
                    }}
                  >
                    {decoded.magicBytesHex}
                  </code>
                </div>

                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colProperty}</th>
                        <th>{ui.colValue}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>{ui.rowSourceWrapper}</td>
                        <td>{wrapperLabels[decoded.sourceWrapper]}</td>
                      </tr>
                      <tr>
                        <td>{ui.rowDeclaredMime}</td>
                        <td style={{ direction: 'ltr' }}>{decoded.declaredMime ?? ui.noneLabel}</td>
                      </tr>
                      <tr>
                        <td>{ui.rowDetectedMime}</td>
                        <td style={{ direction: 'ltr' }}>{decoded.detectedMime}</td>
                      </tr>
                      <tr>
                        <td>{ui.rowSignatureCheck}</td>
                        <td>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                            }}
                          >
                            {decoded.mimeMismatch || !decoded.isSupportedImage ? (
                              <IconAlertTriangle size={15} aria-hidden="true" />
                            ) : (
                              <IconCircleCheck size={15} aria-hidden="true" />
                            )}
                            {sigCheckLabel}
                          </span>
                        </td>
                      </tr>
                      <tr>
                        <td>{ui.rowInputChars}</td>
                        <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                          {`${formatNumber(lang, decoded.inputLength)} ${ui.charsUnit}`}
                        </td>
                      </tr>
                      <tr>
                        <td>{ui.rowBase64Chars}</td>
                        <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                          {`${formatNumber(lang, decoded.base64Length)} ${ui.charsUnit}`}
                        </td>
                      </tr>
                      <tr>
                        <td>{ui.rowDecodedBytes}</td>
                        <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                          {`${formatNumber(lang, decoded.byteLength)} ${ui.bytesUnit} (${formatByteSize(decoded.byteLength)})`}
                        </td>
                      </tr>
                      <tr>
                        <td>{ui.rowOverhead}</td>
                        <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                          {`${overheadPrefix}${formatNumber(lang, overheadBytes)} ${ui.bytesUnit} (${overheadPrefix}${overheadPercentStr})`}
                        </td>
                      </tr>
                      <tr>
                        <td>{ui.rowCrc32}</td>
                        <td
                          style={{
                            direction: 'ltr',
                            fontVariantNumeric: 'tabular-nums',
                            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                          }}
                        >
                          {decoded.crc32Hex}
                        </td>
                      </tr>
                      {decoded.frameCount !== null && (
                        <tr>
                          <td>{ui.rowFrames}</td>
                          <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                            {formatNumber(lang, decoded.frameCount)}
                          </td>
                        </tr>
                      )}
                      <tr>
                        <td>{ui.rowNormalization}</td>
                        <td>{repairDetails.length > 0 ? repairDetails.join(' · ') : ui.noneLabel}</td>
                      </tr>
                      <tr>
                        <td>{ui.rowFilename}</td>
                        <td style={{ direction: 'ltr' }}>{downloadFilename}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {normalizedPreview && (
                  <div className="stack" style={{ gap: 8 }}>
                    <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                      <span className="meta">{ui.normalizedUriLabel}</span>
                      <Copy text={decoded.normalizedDataUri} common={common}>
                        {ui.copyDataUri}
                      </Copy>
                    </div>
                    <code
                      className="output"
                      style={{
                        direction: 'ltr',
                        maxHeight: 110,
                        overflow: 'auto',
                        wordBreak: 'break-all',
                      }}
                    >
                      {normalizedPreview.text}
                    </code>
                    {normalizedPreview.truncated && (
                      <span className="meta">
                        {ui.truncatedNotice
                          .replace('{shown}', formatNumber(lang, normalizedPreview.shown))
                          .replace('{total}', formatNumber(lang, normalizedPreview.total))}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
