import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCircleCheck,
  IconDownload,
  IconInfoCircle,
  IconPhoto,
  IconPhotoUp,
  IconRefresh,
  IconSparkles,
  IconTable,
} from '@tabler/icons-react';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  DEFAULT_MAX_QUALITY,
  DEFAULT_MAX_RESIZE_STEPS,
  DEFAULT_MIN_DIMENSION_PX,
  DEFAULT_MIN_QUALITY,
  DEFAULT_QUALITY_ITERATIONS,
  DEFAULT_SCALE_FACTOR,
  MATTE_PRESETS,
  MAX_TARGET_KB,
  MIN_TARGET_KB,
  TARGET_KB_PRESETS,
  bytesToKb,
  formatOutputFilename,
  isValidMatteColor,
  kbToBytes,
  solveTargetFileSize,
  validateImageDimensions,
  validateImageFile,
  validateTargetKb,
  type CompressionAttempt,
  type OutputFormat,
} from './targetSize';

type SourceAsset = {
  blob: Blob;
  url: string;
  name: string;
  width: number;
  height: number;
  bytes: number;
  isSample: boolean;
};

type CompressedOutput = {
  url: string;
  blob: Blob;
  format: OutputFormat;
  bytes: number;
  width: number;
  height: number;
  scale: number;
  quality: number;
  resizeStep: number;
  metTarget: boolean;
  targetBytes: number;
  savingsFraction: number;
  attempts: CompressionAttempt[];
  bestAttemptIndex: number;
};

const LTR_NUM_STYLE = {
  direction: 'ltr' as const,
  fontVariantNumeric: 'tabular-nums' as const,
  unicodeBidi: 'isolate' as const,
};

function fillTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ''));
}

function formatKbSize(lang: AppProps['lang'], bytes: number): string {
  const kb = bytesToKb(Math.max(0, bytes));
  if (kb >= 1024) {
    return (
      formatNumber(lang, kb / 1024, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }) + ' MB'
    );
  }
  return (
    formatNumber(lang, kb, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }) + ' KB'
  );
}

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** Creates a high-detail photographic sample canvas locally so users see real compression right away. */
async function createSamplePhotoBlob(): Promise<Blob> {
  const width = 1600;
  const height = 1067;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const rand = seededRandom(202604);

  // Twilight sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, height * 0.68);
  sky.addColorStop(0, '#0f2747');
  sky.addColorStop(0.32, '#245286');
  sky.addColorStop(0.62, '#c86f5c');
  sky.addColorStop(0.84, '#f2b166');
  sky.addColorStop(1, '#fce6b3');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height * 0.68);

  // Atmospheric sun glow
  const sunX = width * 0.62;
  const sunY = height * 0.48;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 16, sunX, sunY, 420);
  sunGlow.addColorStop(0, 'rgba(255, 250, 224, 0.98)');
  sunGlow.addColorStop(0.18, 'rgba(255, 224, 150, 0.72)');
  sunGlow.addColorStop(0.5, 'rgba(244, 152, 92, 0.24)');
  sunGlow.addColorStop(1, 'rgba(244, 152, 92, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, width, height * 0.72);

  // Crisp sun disc
  ctx.beginPath();
  ctx.arc(sunX, sunY, 72, 0, Math.PI * 2);
  ctx.fillStyle = '#fff6d6';
  ctx.fill();

  // Layered cloud streaks
  for (let i = 0; i < 24; i++) {
    const cx = rand() * width;
    const cy = 60 + rand() * (height * 0.36);
    const cw = 180 + rand() * 360;
    const ch = 10 + rand() * 22;
    const grad = ctx.createLinearGradient(cx - cw / 2, cy, cx + cw / 2, cy);
    grad.addColorStop(0, 'rgba(255, 222, 185, 0)');
    grad.addColorStop(0.5, `rgba(255, 222, 185, ${0.08 + rand() * 0.16})`);
    grad.addColorStop(1, 'rgba(255, 222, 185, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw / 2, ch / 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Multi-ridge mountain ranges for crisp edges & high-frequency texture
  const ridges = [
    { baseY: height * 0.61, amp: 145, color: '#3b4f73', freq: 0.0042, offset: 0.7 },
    { baseY: height * 0.64, amp: 112, color: '#273a5c', freq: 0.0059, offset: 2.1 },
    { baseY: height * 0.67, amp: 84, color: '#17263f', freq: 0.0081, offset: 4.3 },
  ];

  for (const ridge of ridges) {
    ctx.beginPath();
    ctx.moveTo(0, height * 0.72);
    for (let x = 0; x <= width; x += 8) {
      const wave =
        Math.sin(x * ridge.freq + ridge.offset) * ridge.amp * 0.52 +
        Math.sin(x * ridge.freq * 2.3 + ridge.offset * 1.8) * ridge.amp * 0.28 +
        Math.cos(x * ridge.freq * 5.7 + ridge.offset) * ridge.amp * 0.14 +
        (rand() - 0.5) * 9;
      ctx.lineTo(x, ridge.baseY - Math.abs(wave));
    }
    ctx.lineTo(width, height * 0.72);
    ctx.closePath();
    ctx.fillStyle = ridge.color;
    ctx.fill();
  }

  // Reflective alpine lake
  const waterTop = height * 0.66;
  const waterGrad = ctx.createLinearGradient(0, waterTop, 0, height);
  waterGrad.addColorStop(0, '#1e3a5c');
  waterGrad.addColorStop(0.28, '#2d4b6e');
  waterGrad.addColorStop(0.65, '#192a42');
  waterGrad.addColorStop(1, '#0d1626');
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, waterTop, width, height - waterTop);

  // Shimmering sunlight ripples on the lake
  for (let row = 0; row < 120; row++) {
    const t = row / 120;
    const y = waterTop + t * (height - waterTop);
    const spread = 46 + t * 240;
    const alpha = (1 - t * 0.72) * (0.28 + rand() * 0.45);
    const segW = 20 + rand() * spread;
    const segX = sunX + (rand() - 0.5) * spread * 0.9 - segW / 2;
    ctx.fillStyle = `rgba(255, 214, 148, ${alpha.toFixed(3)})`;
    ctx.fillRect(segX, y, segW, 1.5 + t * 2.8);
  }

  // Fine horizontal water texture lines
  for (let i = 0; i < 240; i++) {
    const y = waterTop + rand() * (height - waterTop);
    const w = 40 + rand() * 280;
    const x = rand() * (width - w);
    ctx.fillStyle = `rgba(200, 224, 255, ${(0.03 + rand() * 0.06).toFixed(3)})`;
    ctx.fillRect(x, y, w, 1.2);
  }

  // Foreground shoreline pines (left & right framing)
  const drawPineCluster = (startX: number, endX: number, density: number) => {
    for (let i = 0; i < density; i++) {
      const tx = startX + rand() * (endX - startX);
      const treeH = 75 + rand() * 195;
      const baseY = height * (0.76 + rand() * 0.14);
      const treeW = 20 + rand() * 34;
      ctx.fillStyle = '#09111d';
      ctx.beginPath();
      ctx.moveTo(tx, baseY - treeH);
      ctx.lineTo(tx - treeW, baseY);
      ctx.lineTo(tx + treeW, baseY);
      ctx.closePath();
      ctx.fill();
      // Branch tiers
      for (let tier = 0; tier < 4; tier++) {
        const ty = baseY - treeH * (0.25 + tier * 0.18);
        const tw = treeW * (1 - tier * 0.16);
        ctx.beginPath();
        ctx.moveTo(tx, ty - 34);
        ctx.lineTo(tx - tw * 1.15, ty + 16);
        ctx.lineTo(tx + tw * 1.15, ty + 16);
        ctx.closePath();
        ctx.fill();
      }
    }
  };
  drawPineCluster(-10, 310, 28);
  drawPineCluster(width - 310, width + 10, 28);

  // Subtle geometric lens bokeh orbs for photographic realism
  for (let i = 0; i < 18; i++) {
    const bx = rand() * width;
    const by = rand() * height * 0.85;
    const br = 12 + rand() * 44;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 240, 205, ${(0.03 + rand() * 0.05).toFixed(3)})`;
    ctx.fill();
  }

  // Deterministic photographic grain overlay so encoder bytes behave like a real camera photo
  const imgData = ctx.getImageData(0, 0, width, height);
  const pixels = imgData.data;
  for (let i = 0; i < pixels.length; i += 4) {
    const n = (rand() - 0.5) * 18;
    pixels[i] = Math.max(0, Math.min(255, pixels[i] + n));
    pixels[i + 1] = Math.max(0, Math.min(255, pixels[i + 1] + n));
    pixels[i + 2] = Math.max(0, Math.min(255, pixels[i + 2] + n));
  }
  ctx.putImageData(imgData, 0, 0);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.96),
  );
  canvas.width = 0;
  canvas.height = 0;
  if (!blob) throw new Error('Failed to encode sample photo');
  return blob;
}

export default function App({ lang, ui }: AppProps) {
  const dir = getLocale(lang).dir;

  const [source, setSource] = useState<SourceAsset | null>(null);
  const [sampleLoading, setSampleLoading] = useState(true);
  const [dragOver, setDragOver] = useState(false);

  const [targetInput, setTargetInput] = useState('100');
  const [format, setFormat] = useState<OutputFormat>('image/jpeg');
  const [matteColor, setMatteColor] = useState('#ffffff');
  const [allowResize, setAllowResize] = useState(true);
  const [runNonce, setRunNonce] = useState(0);

  const [compressing, setCompressing] = useState(false);
  const [result, setResult] = useState<CompressedOutput | null>(null);
  const [error, setError] = useState('');

  const sourceUrlRef = useRef<string | null>(null);
  const resultUrlRef = useRef<string | null>(null);

  const revokeUrl = (url: string | null) => {
    if (url) URL.revokeObjectURL(url);
  };

  const replaceSource = useCallback((next: SourceAsset | null) => {
    if (sourceUrlRef.current && sourceUrlRef.current !== next?.url) {
      revokeUrl(sourceUrlRef.current);
    }
    sourceUrlRef.current = next?.url ?? null;
    setSource(next);
  }, []);

  const replaceResult = useCallback((next: CompressedOutput | null) => {
    if (resultUrlRef.current && resultUrlRef.current !== next?.url) {
      revokeUrl(resultUrlRef.current);
    }
    resultUrlRef.current = next?.url ?? null;
    setResult(next);
  }, []);

  useEffect(() => {
    return () => {
      revokeUrl(sourceUrlRef.current);
      revokeUrl(resultUrlRef.current);
    };
  }, []);

  const loadSample = useCallback(async () => {
    setSampleLoading(true);
    setError('');
    try {
      const blob = await createSamplePhotoBlob();
      const url = URL.createObjectURL(blob);
      replaceSource({
        blob,
        url,
        name: ui.sampleName,
        width: 1600,
        height: 1067,
        bytes: blob.size,
        isSample: true,
      });
    } catch {
      setError(ui.errorEncode);
    } finally {
      setSampleLoading(false);
    }
  }, [replaceSource, ui.errorEncode, ui.sampleName]);

  useEffect(() => {
    void loadSample();
  }, [loadSample]);

  const handleFile = useCallback(
    async (file: File) => {
      setError('');
      const fileCheck = validateImageFile(file.type, file.size);
      if (!fileCheck.ok) {
        setError(fileCheck.error === 'format' ? ui.errorFormat : ui.errorFileSize);
        return;
      }

      let bmp: ImageBitmap | undefined;
      try {
        bmp = await createImageBitmap(file);
        const dimCheck = validateImageDimensions(bmp.width, bmp.height);
        if (!dimCheck.ok) {
          setError(ui.errorDimensions);
          return;
        }
        const url = URL.createObjectURL(file);
        replaceSource({
          blob: file,
          url,
          name: file.name,
          width: bmp.width,
          height: bmp.height,
          bytes: file.size,
          isSample: false,
        });
      } catch {
        setError(ui.errorDecode);
      } finally {
        bmp?.close();
      }
    },
    [replaceSource, ui.errorDecode, ui.errorDimensions, ui.errorFileSize, ui.errorFormat],
  );

  const targetValidation = useMemo(() => validateTargetKb(targetInput), [targetInput]);
  const matteValid = format !== 'image/jpeg' || isValidMatteColor(matteColor);

  const validationError = !targetValidation.ok
    ? targetValidation.error === 'empty'
      ? ui.errorEmptyTarget
      : targetValidation.error === 'invalid'
        ? ui.errorInvalidTarget
        : ui.errorRangeTarget
    : !matteValid
      ? ui.errorMatte
      : '';

  const targetKb = targetValidation.ok ? targetValidation.value : null;

  useEffect(() => {
    if (!source || targetKb === null || !matteValid) {
      replaceResult(null);
      setCompressing(false);
      return;
    }

    let cancelled = false;
    setCompressing(true);
    setError('');

    const timer = setTimeout(async () => {
      let bitmap: ImageBitmap | undefined;
      const canvas = document.createElement('canvas');
      try {
        bitmap = await createImageBitmap(source.blob);
        if (cancelled) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas unavailable');

        const targetBytes = kbToBytes(targetKb);
        const safeMatte = isValidMatteColor(matteColor) ? matteColor : '#ffffff';

        const solved = await solveTargetFileSize<Blob>(
          targetBytes,
          async ({ width, height, quality }) => {
            canvas.width = width;
            canvas.height = height;
            ctx.clearRect(0, 0, width, height);
            if (format === 'image/jpeg') {
              ctx.fillStyle = safeMatte;
              ctx.fillRect(0, 0, width, height);
            }
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(bitmap!, 0, 0, width, height);

            const blob = await new Promise<Blob | null>((resolve) =>
              canvas.toBlob(resolve, format, quality),
            );
            if (!blob || blob.type !== format) {
              throw new Error('Encode format unsupported');
            }
            return { bytes: blob.size, data: blob };
          },
          {
            originalWidth: source.width,
            originalHeight: source.height,
            originalBytes: source.bytes,
            minQuality: DEFAULT_MIN_QUALITY,
            maxQuality: DEFAULT_MAX_QUALITY,
            qualityIterations: DEFAULT_QUALITY_ITERATIONS,
            allowResize,
            scaleFactor: DEFAULT_SCALE_FACTOR,
            maxResizeSteps: DEFAULT_MAX_RESIZE_STEPS,
            minDimensionPx: DEFAULT_MIN_DIMENSION_PX,
            shouldAbort: () => cancelled,
          },
        );

        if (cancelled) return;
        const outputUrl = URL.createObjectURL(solved.data);
        replaceResult({
          url: outputUrl,
          blob: solved.data,
          format,
          bytes: solved.bytes,
          width: solved.width,
          height: solved.height,
          scale: solved.scale,
          quality: solved.quality,
          resizeStep: solved.resizeStep,
          metTarget: solved.metTarget,
          targetBytes: solved.targetBytes,
          savingsFraction: solved.savingsFraction ?? 0,
          attempts: solved.attempts,
          bestAttemptIndex: solved.bestAttemptIndex,
        });
      } catch (err) {
        if (!cancelled) {
          const message = err instanceof Error ? err.message : '';
          if (message !== 'Compression aborted.') {
            setError(ui.errorEncode);
          }
          replaceResult(null);
        }
      } finally {
        canvas.width = 0;
        canvas.height = 0;
        bitmap?.close();
        if (!cancelled) setCompressing(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [source, targetKb, format, matteColor, matteValid, allowResize, runNonce, replaceResult, ui.errorEncode]);

  const downloadName = useMemo(() => {
    const baseName = source?.name ?? ui.sampleName;
    const kb = targetKb ?? 100;
    return formatOutputFilename(baseName, kb, format);
  }, [source, targetKb, format, ui.sampleName]);

  const matteOptions = useMemo(
    () => [
      { hex: MATTE_PRESETS[0], label: ui.mattePresetWhite },
      { hex: MATTE_PRESETS[1], label: ui.mattePresetGray },
      { hex: MATTE_PRESETS[2], label: ui.mattePresetBlack },
      { hex: MATTE_PRESETS[3], label: ui.mattePresetSky },
    ],
    [ui.mattePresetWhite, ui.mattePresetGray, ui.mattePresetBlack, ui.mattePresetSky],
  );

  const outputFormatShort = format === 'image/jpeg' ? 'JPEG' : 'WebP';

  return (
    <div dir={dir} className="stack">
      <div className="split">
        {/* Left column: Source & Controls */}
        <div className="stack">
          <div className="panel stack">
            <div className="row">
              <h2 className="row" style={{ gap: '0.45rem', margin: 0 }}>
                <IconPhotoUp size={20} aria-hidden="true" />
                {ui.sourceSectionTitle}
              </h2>
              {source && (
                <span className="meta">
                  {source.isSample ? ui.sampleBadge : ui.uploadedBadge}
                </span>
              )}
            </div>

            <div
              className={'drop' + (dragOver ? ' over' : '')}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                if (e.dataTransfer.files.length) {
                  void handleFile(e.dataTransfer.files[0]);
                }
              }}
            >
              <IconPhoto size={32} color="var(--blue)" aria-hidden="true" />
              <p style={{ wordBreak: 'break-word', margin: 0 }}>
                {source ? source.name : ui.dropPrompt}
              </p>
              {source && (
                <span className="meta" style={LTR_NUM_STYLE}>
                  {source.width} × {source.height} px · {formatKbSize(lang, source.bytes)}
                </span>
              )}
              <div className="actions" style={{ justifyContent: 'center' }}>
                <label>
                  <span className="file-btn">
                    {source ? ui.replaceImage : ui.chooseImage}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif,image/bmp"
                      onChange={(e) => {
                        if (e.target.files?.length) {
                          void handleFile(e.target.files[0]);
                        }
                        e.target.value = '';
                      }}
                    />
                  </span>
                </label>
                <button
                  type="button"
                  className="btn"
                  disabled={sampleLoading}
                  onClick={() => void loadSample()}
                >
                  <IconSparkles size={17} aria-hidden="true" />
                  {ui.loadSample}
                </button>
              </div>
              <span className="meta">{ui.uploadMeta}</span>
            </div>
          </div>

          <div className="panel stack">
            <h2 className="row" style={{ gap: '0.45rem', margin: 0 }}>
              <IconAdjustments size={20} aria-hidden="true" />
              {ui.controlsTitle}
            </h2>

            <div className="stack" style={{ gap: '0.45rem' }}>
              <span className="meta">{ui.targetSizeLabel}</span>
              <div
                className="actions"
                role="group"
                aria-label={ui.presetGroupAria}
                style={{ flexWrap: 'wrap', gap: '0.4rem' }}
              >
                {TARGET_KB_PRESETS.map((preset) => {
                  const active = targetKb === preset;
                  const label =
                    preset === 1024 ? ui.presetOneMb : `${formatNumber(lang, preset)} KB`;
                  return (
                    <button
                      key={preset}
                      type="button"
                      className={'btn' + (active ? ' primary' : '')}
                      aria-pressed={active}
                      style={{ minHeight: '2.2rem', padding: '0.35rem 0.7rem' }}
                      onClick={() => setTargetInput(String(preset))}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pair">
              <label>
                {ui.customTargetLabel}
                <input
                  type="number"
                  min={MIN_TARGET_KB}
                  max={MAX_TARGET_KB}
                  step={1}
                  inputMode="numeric"
                  placeholder={ui.customTargetPlaceholder}
                  value={targetInput}
                  aria-invalid={!targetValidation.ok}
                  style={LTR_NUM_STYLE}
                  onChange={(e) => setTargetInput(e.target.value)}
                />
              </label>

              <label>
                {ui.outputFormatLabel}
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as OutputFormat)}
                >
                  <option value="image/jpeg">JPEG</option>
                  <option value="image/webp">WebP</option>
                </select>
              </label>
            </div>

            {targetKb !== null && (
              <p className="meta" style={{ margin: 0 }}>
                {fillTemplate(ui.targetBudgetHint, {
                  kb: formatNumber(lang, targetKb),
                  bytes: formatNumber(lang, kbToBytes(targetKb)),
                })}
              </p>
            )}

            {format === 'image/jpeg' && (
              <div className="stack" style={{ gap: '0.45rem' }}>
                <span className="meta">{ui.matteColorLabel}</span>
                <div
                  className="actions"
                  style={{ flexWrap: 'wrap', alignItems: 'center', gap: '0.45rem' }}
                >
                  {matteOptions.map((preset) => {
                    const selected = matteColor.toLowerCase() === preset.hex;
                    return (
                      <button
                        key={preset.hex}
                        type="button"
                        className="btn"
                        aria-pressed={selected}
                        title={preset.label}
                        onClick={() => setMatteColor(preset.hex)}
                        style={{
                          minHeight: '2.1rem',
                          padding: '0.25rem 0.6rem',
                          borderColor: selected ? 'var(--blue)' : undefined,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                        }}
                      >
                        <span
                          aria-hidden="true"
                          style={{
                            width: '0.9rem',
                            height: '0.9rem',
                            borderRadius: '50%',
                            background: preset.hex,
                            border: '1px solid var(--border)',
                            display: 'inline-block',
                          }}
                        />
                        {preset.label}
                      </button>
                    );
                  })}
                  <label
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      margin: 0,
                    }}
                  >
                    <input
                      type="color"
                      aria-label={ui.matteColorAria}
                      value={isValidMatteColor(matteColor) ? matteColor : '#ffffff'}
                      onChange={(e) => setMatteColor(e.target.value)}
                      style={{ width: '2.4rem', height: '2.1rem', padding: '0.1rem' }}
                    />
                    <code style={LTR_NUM_STYLE}>{matteColor.toUpperCase()}</code>
                  </label>
                </div>
              </div>
            )}

            <label
              className="row"
              style={{
                justifyContent: 'flex-start',
                alignItems: 'flex-start',
                gap: '0.6rem',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={allowResize}
                onChange={(e) => setAllowResize(e.target.checked)}
                style={{ width: 'auto', marginTop: '0.2rem' }}
              />
              <span className="stack" style={{ gap: '0.15rem' }}>
                <strong>{ui.allowSmartResizeLabel}</strong>
                <span className="meta">{ui.allowSmartResizeHint}</span>
              </span>
            </label>

            <p className="row meta" style={{ justifyContent: 'flex-start', gap: '0.4rem', margin: 0 }}>
              <IconInfoCircle size={16} aria-hidden="true" style={{ flexShrink: 0 }} />
              <span>{ui.searchRangeHint}</span>
            </p>
          </div>
        </div>

        {/* Right column: Results, KPIs & Actions */}
        <div className="panel stack" aria-live="polite">
          <div className="row">
            <h2 style={{ margin: 0 }}>{ui.resultsTitle}</h2>
            {result && (
              <span className="meta" style={LTR_NUM_STYLE}>
                {outputFormatShort} · {formatPercent(lang, result.quality)}
              </span>
            )}
          </div>

          {validationError || error ? (
            <div
              role="alert"
              style={{
                display: 'flex',
                gap: '0.55rem',
                alignItems: 'flex-start',
                padding: '0.85rem',
                borderRadius: '0.65rem',
                border: '1px solid var(--border)',
              }}
            >
              <IconAlertTriangle size={20} aria-hidden="true" style={{ flexShrink: 0 }} />
              <span>{validationError || error}</span>
            </div>
          ) : sampleLoading ? (
            <div className="preview">
              <p>{ui.preparingSample}</p>
            </div>
          ) : compressing ? (
            <div className="preview">
              <p>{ui.compressing}</p>
            </div>
          ) : result && source ? (
            <>
              <div
                role={result.metTarget ? 'status' : 'alert'}
                style={{
                  display: 'flex',
                  gap: '0.6rem',
                  alignItems: 'flex-start',
                  padding: '0.8rem 0.9rem',
                  borderRadius: '0.65rem',
                  border: result.metTarget
                    ? '1px solid color-mix(in srgb, var(--blue) 45%, var(--border))'
                    : '1px solid var(--border)',
                  background: result.metTarget
                    ? 'color-mix(in srgb, var(--blue) 8%, transparent)'
                    : 'color-mix(in srgb, #f59e0b 10%, transparent)',
                }}
              >
                {result.metTarget ? (
                  <IconCircleCheck
                    size={20}
                    aria-hidden="true"
                    style={{ flexShrink: 0, marginTop: '0.1rem' }}
                  />
                ) : (
                  <IconAlertTriangle
                    size={20}
                    aria-hidden="true"
                    style={{ flexShrink: 0, marginTop: '0.1rem' }}
                  />
                )}
                <div className="stack" style={{ gap: '0.15rem' }}>
                  <strong>
                    {result.metTarget ? ui.statusUnderBudget : ui.statusOverBudget}
                  </strong>
                  <span className="meta">
                    {result.metTarget
                      ? fillTemplate(ui.statusUnderBudgetDetail, {
                          headroom: formatKbSize(lang, result.targetBytes - result.bytes),
                          target: formatKbSize(lang, result.targetBytes),
                        })
                      : fillTemplate(ui.statusOverBudgetDetail, {
                          target: formatKbSize(lang, result.targetBytes),
                          excess: formatKbSize(lang, result.bytes - result.targetBytes),
                        })}
                  </span>
                </div>
              </div>

              <div className="pair" style={{ gap: '0.65rem' }}>
                <div className="stat">
                  <span>{ui.kpiOutputSize}</span>
                  <strong style={LTR_NUM_STYLE}>{formatKbSize(lang, result.bytes)}</strong>
                  <span className="meta" style={LTR_NUM_STYLE}>
                    {formatNumber(lang, result.bytes)} B
                  </span>
                </div>

                <div className="stat">
                  <span>{ui.kpiReduction}</span>
                  <strong style={LTR_NUM_STYLE}>
                    {result.bytes === source.bytes
                      ? ui.noSaving
                      : result.savingsFraction > 0
                        ? fillTemplate(ui.reductionValue, {
                            percent: formatPercent(lang, result.savingsFraction),
                          })
                        : fillTemplate(ui.increaseValue, {
                            percent: formatPercent(lang, Math.abs(result.savingsFraction)),
                          })}
                  </strong>
                  <span className="meta" style={LTR_NUM_STYLE}>
                    {formatKbSize(lang, source.bytes)} → {formatKbSize(lang, result.bytes)}
                  </span>
                </div>

                <div className="stat">
                  <span>{ui.kpiQuality}</span>
                  <strong style={LTR_NUM_STYLE}>{formatPercent(lang, result.quality)}</strong>
                  <span className="meta">
                    {outputFormatShort}
                  </span>
                </div>

                <div className="stat">
                  <span>{ui.kpiDimensions}</span>
                  <strong style={LTR_NUM_STYLE}>
                    {result.width} × {result.height}
                  </strong>
                  <span className="meta">
                    {result.resizeStep === 0
                      ? ui.nativeScale
                      : fillTemplate(ui.resizedScale, {
                          percent: formatPercent(lang, result.scale),
                        })}
                  </span>
                </div>
              </div>

              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <a href={result.url} download={downloadName} className="btn primary">
                  <IconDownload size={18} aria-hidden="true" />
                  {ui.downloadImage}
                </a>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setRunNonce((n) => n + 1)}
                >
                  <IconRefresh size={18} aria-hidden="true" />
                  {ui.rerun}
                </button>
              </div>
              <p className="meta" style={{ margin: 0, wordBreak: 'break-all', ...LTR_NUM_STYLE }}>
                {downloadName}
              </p>
            </>
          ) : null}
        </div>
      </div>

      {/* Side-by-side comparison */}
      {source && result && (
        <div className="panel stack">
          <h2 style={{ margin: 0 }}>{ui.comparisonTitle}</h2>
          <div className="pair" style={{ gap: '0.85rem' }}>
            <div className="stack" style={{ gap: '0.45rem', minWidth: 0 }}>
              <div className="row">
                <strong>{ui.originalLabel}</strong>
                <span className="meta" style={LTR_NUM_STYLE}>
                  {source.width} × {source.height} px · {formatKbSize(lang, source.bytes)}
                </span>
              </div>
              <div className="preview" style={{ padding: '0.5rem' }}>
                <img
                  src={source.url}
                  alt={ui.originalAlt}
                  style={{ maxWidth: '100%', maxHeight: '340px', objectFit: 'contain' }}
                />
              </div>
            </div>

            <div className="stack" style={{ gap: '0.45rem', minWidth: 0 }}>
              <div className="row">
                <strong>{ui.compressedLabel}</strong>
                <span className="meta" style={LTR_NUM_STYLE}>
                  {result.width} × {result.height} px · {formatKbSize(lang, result.bytes)}
                </span>
              </div>
              <div className="preview" style={{ padding: '0.5rem' }}>
                <img
                  src={result.url}
                  alt={ui.compressedAlt}
                  style={{ maxWidth: '100%', maxHeight: '340px', objectFit: 'contain' }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Transparent Compression Search Log Table */}
      {result && result.attempts.length > 0 && (
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            <h2 className="row" style={{ gap: '0.45rem', margin: 0 }}>
              <IconTable size={20} aria-hidden="true" />
              {ui.searchLogTitle}
            </h2>
            <span className="meta">
              {fillTemplate(ui.searchLogSummary, {
                count: formatNumber(lang, result.attempts.length),
              })}
            </span>
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colIteration}</th>
                  <th>{ui.colDimensions}</th>
                  <th>{ui.colQuality}</th>
                  <th>{ui.colOutputSize}</th>
                  <th>{ui.colStatus}</th>
                </tr>
              </thead>
              <tbody>
                {result.attempts.map((attempt) => {
                  const isBest = attempt.status === 'bestFit';
                  const statusLabel =
                    attempt.status === 'bestFit'
                      ? ui.statusBestFit
                      : attempt.status === 'fits'
                        ? ui.statusFits
                        : ui.statusTooLarge;
                  return (
                    <tr
                      key={attempt.iteration}
                      style={
                        isBest
                          ? {
                              background: 'color-mix(in srgb, var(--blue) 12%, transparent)',
                              fontWeight: 600,
                            }
                          : undefined
                      }
                    >
                      <td style={LTR_NUM_STYLE}>#{attempt.iteration}</td>
                      <td style={LTR_NUM_STYLE}>
                        {attempt.width} × {attempt.height} px
                      </td>
                      <td style={LTR_NUM_STYLE}>{formatPercent(lang, attempt.quality)}</td>
                      <td style={LTR_NUM_STYLE}>{formatKbSize(lang, attempt.bytes)}</td>
                      <td>{statusLabel}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
