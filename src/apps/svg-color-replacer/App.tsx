import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  IconArrowsExchange,
  IconBrightnessHalf,
  IconContrast,
  IconPalette,
  IconRestore,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_SAMPLE_SVG,
  MAX_SVG_BYTES,
  applySvgRecolor,
  buildCurrentColorMap,
  buildGrayscaleMap,
  buildInvertMap,
  buildSwapMap,
  getByteLength,
  isValidReplacementValue,
  parseColorToken,
  sanitizeSvgForPreview,
} from './recolor';

const CHECKER_BG =
  'repeating-conic-gradient(rgba(128,128,128,0.16) 0% 25%, transparent 0% 50%) 0 0 / 16px 16px';

function toPickerHex(value: string, fallback: string): string {
  const parsed = parseColorToken(value);
  if (parsed) return parsed.key;
  return /^#[0-9a-f]{6}$/i.test(fallback) ? fallback.toLowerCase() : '#000000';
}

function formatKb(bytes: number): string {
  if (bytes < 1024) return (bytes / 1024).toFixed(2);
  return (bytes / 1024).toFixed(1);
}

function stripExtension(name: string): string {
  return name.replace(/\.svg$/i, '').trim() || 'recolored';
}

export default function App({ ui, common }: AppProps) {
  const [svgInput, setSvgInput] = useState<string>(DEFAULT_SAMPLE_SVG);
  const [fileName, setFileName] = useState<string>('badge-recolored.svg');
  const [uploadError, setUploadError] = useState<string>('');
  const [replacements, setReplacements] = useState<Record<string, string>>({});
  const [draftInputs, setDraftInputs] = useState<Record<string, string>>({});
  const [invalidKeys, setInvalidKeys] = useState<Record<string, boolean>>({});
  const [swapA, setSwapA] = useState<string>('');
  const [swapB, setSwapB] = useState<string>('');
  const [swapError, setSwapError] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const recolorResult = useMemo(
    () => applySvgRecolor(svgInput, replacements),
    [svgInput, replacements],
  );

  const detectedColors = recolorResult.ok ? recolorResult.colors : [];
  const byteLength = recolorResult.byteLength;

  // Keep swap selectors synchronized with currently detected colors
  useEffect(() => {
    if (detectedColors.length < 2) {
      setSwapA('');
      setSwapB('');
      setSwapError('');
      return;
    }
    const keys = new Set(detectedColors.map((c) => c.key));
    const nextA = keys.has(swapA) ? swapA : detectedColors[0].key;
    const fallbackB = detectedColors.find((c) => c.key !== nextA)?.key ?? '';
    const nextB = keys.has(swapB) && swapB !== nextA ? swapB : fallbackB;
    if (nextA !== swapA) setSwapA(nextA);
    if (nextB !== swapB) setSwapB(nextB);
  }, [detectedColors, swapA, swapB]);

  // Safe Blob URL previews (never use dangerouslySetInnerHTML)
  const [beforeUrl, setBeforeUrl] = useState<string>('');
  const [afterUrl, setAfterUrl] = useState<string>('');

  useEffect(() => {
    if (!recolorResult.ok) {
      setBeforeUrl('');
      setAfterUrl('');
      return;
    }
    const safeBefore = sanitizeSvgForPreview(svgInput);
    const safeAfter = sanitizeSvgForPreview(recolorResult.svg);
    const nextBeforeUrl = URL.createObjectURL(new Blob([safeBefore], { type: 'image/svg+xml' }));
    const nextAfterUrl = URL.createObjectURL(new Blob([safeAfter], { type: 'image/svg+xml' }));
    setBeforeUrl(nextBeforeUrl);
    setAfterUrl(nextAfterUrl);

    return () => {
      URL.revokeObjectURL(nextBeforeUrl);
      URL.revokeObjectURL(nextAfterUrl);
    };
  }, [recolorResult, svgInput]);

  function resetMappings() {
    setReplacements({});
    setDraftInputs({});
    setInvalidKeys({});
    setSwapError('');
  }

  function applyBulkMap(nextMap: Record<string, string>) {
    setReplacements(nextMap);
    setDraftInputs(nextMap);
    setInvalidKeys({});
    setSwapError('');
  }

  function handleTextChange(value: string) {
    setUploadError('');
    setSvgInput(value);
  }

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const looksSvg =
      file.name.toLowerCase().endsWith('.svg') ||
      file.type === 'image/svg+xml' ||
      file.type === '';
    if (!looksSvg) {
      setUploadError(ui.errorFileType);
      return;
    }
    if (file.size > MAX_SVG_BYTES) {
      setUploadError(ui.errorTooLarge);
      return;
    }

    const text = await file.text();
    if (getByteLength(text) > MAX_SVG_BYTES) {
      setUploadError(ui.errorTooLarge);
      return;
    }

    setUploadError('');
    setSvgInput(text);
    setFileName(`${stripExtension(file.name)}-recolored.svg`);
    resetMappings();
  }

  function handleLoadSample() {
    setUploadError('');
    setSvgInput(DEFAULT_SAMPLE_SVG);
    setFileName('badge-recolored.svg');
    resetMappings();
  }

  function handleClear() {
    setUploadError('');
    setSvgInput('');
    resetMappings();
  }

  function handlePickerChange(key: string, hexValue: string) {
    const normalized = hexValue.toLowerCase();
    setDraftInputs((prev) => ({ ...prev, [key]: normalized }));
    setInvalidKeys((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setReplacements((prev) => {
      const next = { ...prev };
      if (normalized === key) delete next[key];
      else next[key] = normalized;
      return next;
    });
  }

  function handleHexInputChange(key: string, raw: string) {
    setDraftInputs((prev) => ({ ...prev, [key]: raw }));
    const trimmed = raw.trim();
    if (trimmed === '') {
      setInvalidKeys((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      setReplacements((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      return;
    }

    if (isValidReplacementValue(trimmed)) {
      const parsed = parseColorToken(trimmed);
      setInvalidKeys((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      setReplacements((prev) => {
        const next = { ...prev };
        if (parsed && parsed.alpha === null && parsed.key === key) {
          delete next[key];
        } else {
          next[key] = trimmed.toLowerCase() === 'currentcolor' ? 'currentColor' : trimmed;
        }
        return next;
      });
    } else {
      setInvalidKeys((prev) => ({ ...prev, [key]: true }));
    }
  }

  function handleResetRow(key: string) {
    setReplacements((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setDraftInputs((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setInvalidKeys((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function handleSwapColors() {
    if (!swapA || !swapB || swapA === swapB) {
      setSwapError(ui.errorSameSwap);
      return;
    }
    setSwapError('');
    const nextMap = buildSwapMap(replacements, detectedColors, swapA, swapB);
    applyBulkMap(nextMap);
  }

  const inputErrorMessage = !recolorResult.ok
    ? recolorResult.code === 'empty'
      ? ui.errorEmpty
      : recolorResult.code === 'tooLarge'
        ? ui.errorTooLarge
        : ui.errorInvalidSvg
    : '';

  const hasInvalidDraft = Object.keys(invalidKeys).length > 0;
  const outputSvg = recolorResult.ok ? recolorResult.svg : '';

  return (
    <div className="split">
      <div className="stack">
        <div className="panel stack">
          <div className="row">
            <strong className="meta">{ui.inputHeading}</strong>
            <span className="meta" dir="ltr">
              {formatKb(byteLength)} / 500 {ui.unitKb}
            </span>
          </div>

          <div className="actions">
            <button
              type="button"
              className="btn primary"
              onClick={() => fileInputRef.current?.click()}
            >
              <IconUpload size={18} aria-hidden />
              {ui.uploadLabel}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".svg,image/svg+xml"
              aria-label={ui.uploadLabel}
              onChange={handleFileUpload}
              style={{ display: 'none' }}
            />
            <button type="button" className="btn" onClick={handleLoadSample}>
              <IconPalette size={18} aria-hidden />
              {ui.loadSample}
            </button>
            <button type="button" className="btn" onClick={handleClear}>
              <IconTrash size={18} aria-hidden />
              {ui.clearInput}
            </button>
          </div>
          <span className="meta">{ui.uploadHint}</span>

          {uploadError && <p role="alert">{uploadError}</p>}

          <label>
            {ui.svgLabel}
            <textarea
              dir="ltr"
              rows={8}
              value={svgInput}
              placeholder={ui.svgPlaceholder}
              spellCheck={false}
              aria-invalid={!recolorResult.ok}
              onChange={(e) => handleTextChange(e.target.value)}
              style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' }}
            />
          </label>

          {inputErrorMessage && <p role="alert">{inputErrorMessage}</p>}
        </div>

        <div className="panel stack">
          <strong className="meta">{ui.quickActionsHeading}</strong>
          <div className="actions">
            <button
              type="button"
              className="btn"
              disabled={detectedColors.length === 0}
              onClick={() => applyBulkMap(buildCurrentColorMap(detectedColors))}
            >
              <IconPalette size={18} aria-hidden />
              {ui.actionCurrentColor}
            </button>
            <button
              type="button"
              className="btn"
              disabled={detectedColors.length === 0}
              onClick={() => applyBulkMap(buildGrayscaleMap(detectedColors))}
            >
              <IconBrightnessHalf size={18} aria-hidden />
              {ui.actionGrayscale}
            </button>
            <button
              type="button"
              className="btn"
              disabled={detectedColors.length === 0}
              onClick={() => applyBulkMap(buildInvertMap(detectedColors))}
            >
              <IconContrast size={18} aria-hidden />
              {ui.actionInvert}
            </button>
            <button
              type="button"
              className="btn"
              disabled={Object.keys(replacements).length === 0 && !hasInvalidDraft}
              onClick={resetMappings}
            >
              <IconRestore size={18} aria-hidden />
              {ui.actionResetColors}
            </button>
          </div>

          {detectedColors.length >= 2 && (
            <div className="stack">
              <strong className="meta">{ui.swapHeading}</strong>
              <div className="pair">
                <label>
                  {ui.swapFromLabel}
                  <select
                    dir="ltr"
                    value={swapA}
                    onChange={(e) => {
                      setSwapA(e.target.value);
                      setSwapError('');
                    }}
                  >
                    {detectedColors.map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.key} ({c.count})
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {ui.swapToLabel}
                  <select
                    dir="ltr"
                    value={swapB}
                    onChange={(e) => {
                      setSwapB(e.target.value);
                      setSwapError('');
                    }}
                  >
                    {detectedColors.map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.key} ({c.count})
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="actions">
                <button type="button" className="btn" onClick={handleSwapColors}>
                  <IconArrowsExchange size={18} aria-hidden />
                  {ui.swapButton}
                </button>
              </div>
              {swapError && <p role="alert">{swapError}</p>}
            </div>
          )}
        </div>

        <div className="panel stack">
          <div className="row">
            <strong className="meta">{ui.paletteHeading}</strong>
            <span className="meta">{detectedColors.length}</span>
          </div>

          {recolorResult.ok && detectedColors.length === 0 && (
            <p className="meta">{ui.noColorsMessage}</p>
          )}

          {detectedColors.length > 0 && (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colOriginal}</th>
                    <th>{ui.colCount}</th>
                    <th>{ui.colReplacement}</th>
                    <th>{ui.colActions}</th>
                  </tr>
                </thead>
                <tbody>
                  {detectedColors.map((color) => {
                    const effective = replacements[color.key] ?? color.key;
                    const inputVal =
                      draftInputs[color.key] !== undefined
                        ? draftInputs[color.key]
                        : effective;
                    const isModified =
                      replacements[color.key] !== undefined &&
                      replacements[color.key] !== color.key;
                    const isInvalid = Boolean(invalidKeys[color.key]);
                    return (
                      <tr key={color.key}>
                        <td>
                          <div className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
                            <span
                              aria-hidden
                              style={{
                                display: 'inline-block',
                                width: 18,
                                height: 18,
                                borderRadius: 4,
                                flexShrink: 0,
                                border: '1px solid rgba(128,128,128,0.45)',
                                backgroundColor: color.key,
                              }}
                            />
                            <code dir="ltr">{color.key}</code>
                            {color.hasAlpha && (
                              <span className="meta">{ui.hasAlphaTag}</span>
                            )}
                          </div>
                        </td>
                        <td dir="ltr">{color.count}</td>
                        <td>
                          <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                            <input
                              type="color"
                              aria-label={`${ui.colorPickerLabel} ${color.key}`}
                              value={toPickerHex(effective, color.key)}
                              onChange={(e) => handlePickerChange(color.key, e.target.value)}
                              style={{
                                width: 34,
                                height: 32,
                                padding: 2,
                                flexShrink: 0,
                                cursor: 'pointer',
                              }}
                            />
                            <input
                              type="text"
                              dir="ltr"
                              aria-label={`${ui.colorHexLabel} ${color.key}`}
                              aria-invalid={isInvalid}
                              value={inputVal}
                              placeholder={ui.colorHexPlaceholder}
                              onChange={(e) => handleHexInputChange(color.key, e.target.value)}
                              style={{ minWidth: 112 }}
                            />
                          </div>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn"
                            disabled={!isModified && !isInvalid}
                            onClick={() => handleResetRow(color.key)}
                          >
                            {ui.resetRow}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {hasInvalidDraft && <p role="alert">{ui.errorColorValue}</p>}
        </div>
      </div>

      <div className="stack">
        <div className="pair">
          <div className="panel stack">
            <span className="meta">{ui.previewBefore}</span>
            <div
              className="preview"
              style={{
                minHeight: 200,
                padding: 16,
                display: 'grid',
                placeItems: 'center',
                background: CHECKER_BG,
                borderRadius: 8,
                overflow: 'hidden',
              }}
            >
              {beforeUrl ? (
                <img
                  src={beforeUrl}
                  alt={ui.previewBefore}
                  style={{ maxWidth: '100%', maxHeight: 220, objectFit: 'contain', display: 'block' }}
                />
              ) : (
                <span className="meta">{ui.previewEmpty}</span>
              )}
            </div>
          </div>

          <div className="panel stack">
            <span className="meta">{ui.previewAfter}</span>
            <div
              className="preview"
              style={{
                minHeight: 200,
                padding: 16,
                display: 'grid',
                placeItems: 'center',
                background: CHECKER_BG,
                borderRadius: 8,
                overflow: 'hidden',
              }}
            >
              {afterUrl ? (
                <img
                  src={afterUrl}
                  alt={ui.previewAfter}
                  style={{ maxWidth: '100%', maxHeight: 220, objectFit: 'contain', display: 'block' }}
                />
              ) : (
                <span className="meta">{ui.previewEmpty}</span>
              )}
            </div>
          </div>
        </div>

        <div className="pair">
          <div className="stat">
            <span className="meta">{ui.statsColors}</span>
            <strong dir="ltr">{recolorResult.ok ? recolorResult.colors.length : 0}</strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statsOccurrences}</span>
            <strong dir="ltr">{recolorResult.ok ? recolorResult.totalOccurrences : 0}</strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statsReplaced}</span>
            <strong dir="ltr">{recolorResult.ok ? recolorResult.replacedCount : 0}</strong>
          </div>
        </div>

        <div className="panel stack">
          <div className="row">
            <strong className="meta">{ui.outputHeading}</strong>
            <div className="actions">
              <Copy common={common} text={outputSvg}>
                {ui.copySvg}
              </Copy>
              <Download
                common={common}
                text={outputSvg}
                name={fileName}
                type="image/svg+xml"
              />
            </div>
          </div>

          <pre
            className="output"
            dir="ltr"
            style={{
              margin: 0,
              maxHeight: 360,
              overflow: 'auto',
              whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere',
            }}
          >
            {outputSvg}
          </pre>
        </div>
      </div>
    </div>
  );
}
