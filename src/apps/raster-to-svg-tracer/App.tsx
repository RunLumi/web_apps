import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconPhotoUp,
  IconRestore,
  IconSparkles,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  ACCEPTED_MIME_TYPES,
  buildExportFilename,
  computeTraceDimensions,
  DEFAULT_BG_COLOR,
  DEFAULT_FILL_COLOR,
  DEFAULT_LAYERS,
  DEFAULT_PRECISION,
  DEFAULT_SAMPLE_NAME,
  DEFAULT_SMOOTHING,
  DEFAULT_SPECKLE_AREA,
  DEFAULT_THRESHOLD,
  DEFAULT_TOLERANCE,
  DEFAULT_TRACE_SIDE,
  formatByteSize,
  MAX_LAYERS,
  MAX_PRECISION,
  MAX_SMOOTHING,
  MAX_SPECKLE_AREA,
  MAX_THRESHOLD,
  MAX_TOLERANCE,
  MAX_TRACE_SIDE,
  MIN_LAYERS,
  MIN_PRECISION,
  MIN_SMOOTHING,
  MIN_SPECKLE_AREA,
  MIN_THRESHOLD,
  MIN_TOLERANCE,
  normalizeHexColor,
  traceRgbaToSvg,
  validateImageDimensions,
  validateImageFileMeta,
  type TraceMode,
  type TraceResult,
} from './tracer';

type SourceAsset = {
  source: CanvasImageSource;
  width: number;
  height: number;
  name: string;
  fileBytes: number;
  isSample: boolean;
  bitmap?: ImageBitmap;
};

const SAMPLE_SIZE = 160;
const MIN_TRACE_RES = 48;

const CHECKERBOARD_STYLE = {
  backgroundImage:
    'linear-gradient(45deg, rgba(148,163,184,0.22) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.22) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.22) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.22) 75%)',
  backgroundSize: '16px 16px',
  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
} as const;

/**
 * Generates a crisp procedural geometric botanical badge sample on a 160x160 canvas.
 * High-contrast bands and hollow cutouts showcase both monochrome and posterized tracing.
 */
function createBotanicalBadgeCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = SAMPLE_SIZE;
  canvas.height = SAMPLE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const cx = SAMPLE_SIZE / 2;
  const cy = SAMPLE_SIZE / 2;

  // Clean light backdrop
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, SAMPLE_SIZE, SAMPLE_SIZE);

  // Outer deep-navy circular seal
  ctx.fillStyle = '#1D3557';
  ctx.beginPath();
  ctx.arc(cx, cy, 68, 0, Math.PI * 2);
  ctx.fill();

  // Warm cream inner ring creating a clean hollow silhouette in monochrome mode
  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.arc(cx, cy, 56, 0, Math.PI * 2);
  ctx.fill();

  // Golden ochre mid disc
  ctx.fillStyle = '#E9C46A';
  ctx.beginPath();
  ctx.arc(cx, cy, 48, 0, Math.PI * 2);
  ctx.fill();

  // Deep teal arch base
  ctx.fillStyle = '#2A9D8F';
  ctx.beginPath();
  ctx.arc(cx, cy + 4, 34, 0, Math.PI * 2);
  ctx.fill();

  // Cream cutout behind botanical leaf cluster
  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.ellipse(cx, cy - 10, 8, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Center dark-navy stem & leaf crown
  ctx.fillStyle = '#1D3557';
  ctx.beginPath();
  ctx.ellipse(cx, cy - 12, 4.5, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Left petal cutout
  ctx.fillStyle = '#F8FAFC';
  ctx.save();
  ctx.translate(cx - 14, cy + 4);
  ctx.rotate(-0.68);
  ctx.beginPath();
  ctx.ellipse(0, 0, 7, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Right petal cutout
  ctx.fillStyle = '#F8FAFC';
  ctx.save();
  ctx.translate(cx + 14, cy + 4);
  ctx.rotate(0.68);
  ctx.beginPath();
  ctx.ellipse(0, 0, 7, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Small terracotta diamond accent below stem
  ctx.fillStyle = '#1D3557';
  ctx.beginPath();
  ctx.moveTo(cx, cy + 16);
  ctx.lineTo(cx + 7, cy + 23);
  ctx.lineTo(cx, cy + 30);
  ctx.lineTo(cx - 7, cy + 23);
  ctx.closePath();
  ctx.fill();

  // Cardinal notch dots around badge ring
  ctx.fillStyle = '#1D3557';
  const dotRadius = 4;
  ctx.beginPath();
  ctx.arc(cx, cy - 52, dotRadius, 0, Math.PI * 2);
  ctx.arc(cx, cy + 52, dotRadius, 0, Math.PI * 2);
  ctx.arc(cx - 52, cy, dotRadius, 0, Math.PI * 2);
  ctx.arc(cx + 52, cy, dotRadius, 0, Math.PI * 2);
  ctx.fill();

  return canvas;
}

export default function App({ lang, ui, common }: AppProps) {
  const [asset, setAsset] = useState<SourceAsset | null>(null);
  const [over, setOver] = useState<boolean>(false);
  const [fileError, setFileError] = useState<string>('');
  const [traceError, setTraceError] = useState<string>('');

  const [mode, setMode] = useState<TraceMode>('monochrome');
  const [threshold, setThreshold] = useState<number>(DEFAULT_THRESHOLD);
  const [invert, setInvert] = useState<boolean>(false);
  const [fillColor, setFillColor] = useState<string>(DEFAULT_FILL_COLOR);
  const [layerCount, setLayerCount] = useState<number>(DEFAULT_LAYERS);
  const [transparentBg, setTransparentBg] = useState<boolean>(true);
  const [bgColor, setBgColor] = useState<string>(DEFAULT_BG_COLOR);

  const [traceMaxSide, setTraceMaxSide] = useState<number>(DEFAULT_TRACE_SIDE);
  const [tolerance, setTolerance] = useState<number>(DEFAULT_TOLERANCE);
  const [smoothing, setSmoothing] = useState<number>(DEFAULT_SMOOTHING);
  const [minArea, setMinArea] = useState<number>(DEFAULT_SPECKLE_AREA);
  const [precision, setPrecision] = useState<number>(DEFAULT_PRECISION);

  const [traceResult, setTraceResult] = useState<TraceResult | null>(null);
  const [traceGridDims, setTraceGridDims] = useState<{ width: number; height: number }>({
    width: SAMPLE_SIZE,
    height: SAMPLE_SIZE,
  });
  const [svgObjectUrl, setSvgObjectUrl] = useState<string>('');

  const beforeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const assetRef = useRef<SourceAsset | null>(null);
  assetRef.current = asset;

  const intFmt = useMemo(() => new Intl.NumberFormat(lang), [lang]);
  const pctFmt = useMemo(
    () =>
      new Intl.NumberFormat(lang, {
        style: 'percent',
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }),
    [lang],
  );

  const disposeAsset = useCallback((current: SourceAsset | null) => {
    current?.bitmap?.close();
  }, []);

  const loadSample = useCallback(() => {
    setFileError('');
    setTraceError('');
    const sampleCanvas = createBotanicalBadgeCanvas();
    setAsset((prev) => {
      disposeAsset(prev);
      return {
        source: sampleCanvas,
        width: sampleCanvas.width,
        height: sampleCanvas.height,
        name: DEFAULT_SAMPLE_NAME,
        fileBytes: sampleCanvas.width * sampleCanvas.height * 4,
        isSample: true,
      };
    });
    // Measure actual PNG encoded byte size for an honest raster vs SVG byte comparison
    sampleCanvas.toBlob((blob) => {
      if (!blob) return;
      setAsset((prev) => {
        if (!prev || !prev.isSample) return prev;
        return { ...prev, fileBytes: blob.size };
      });
    }, 'image/png');
  }, [disposeAsset]);

  useEffect(() => {
    loadSample();
    return () => {
      disposeAsset(assetRef.current);
    };
  }, [disposeAsset, loadSample]);

  const handleFile = useCallback(
    async (file: File) => {
      setFileError('');
      setTraceError('');
      const metaCheck = validateImageFileMeta(file.type, file.size);
      if (!metaCheck.ok) {
        if (metaCheck.error === 'invalid_type') setFileError(ui.errorType);
        else if (metaCheck.error === 'empty') setFileError(ui.errorEmpty);
        else setFileError(ui.errorSize);
        return;
      }

      let bmp: ImageBitmap | undefined;
      try {
        bmp = await createImageBitmap(file);
        const dimCheck = validateImageDimensions(bmp.width, bmp.height);
        if (!dimCheck.ok) {
          bmp.close();
          setFileError(
            dimCheck.error === 'too_many_pixels' ? ui.errorPixels : ui.errorDimensions,
          );
          return;
        }
        const loaded: SourceAsset = {
          source: bmp,
          width: dimCheck.value.width,
          height: dimCheck.value.height,
          name: file.name,
          fileBytes: file.size,
          isSample: false,
          bitmap: bmp,
        };
        bmp = undefined;
        setAsset((prev) => {
          disposeAsset(prev);
          return loaded;
        });
      } catch {
        bmp?.close();
        setFileError(ui.errorDecode);
      }
    },
    [disposeAsset, ui.errorDecode, ui.errorDimensions, ui.errorEmpty, ui.errorPixels, ui.errorSize, ui.errorType],
  );

  // Render crisp raster preview on left comparison canvas
  useEffect(() => {
    const canvas = beforeCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!asset) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const previewMax = 280;
    const scale = Math.min(previewMax / asset.width, previewMax / asset.height, 2);
    const dw = Math.max(1, Math.round(asset.width * scale));
    const dh = Math.max(1, Math.round(asset.height * scale));
    canvas.width = dw;
    canvas.height = dh;
    ctx.clearRect(0, 0, dw, dh);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(asset.source, 0, 0, dw, dh);
  }, [asset]);

  // Extract RGBA pixels and run pure TS vector tracing
  useEffect(() => {
    if (!asset) {
      setTraceResult(null);
      setTraceError('');
      return;
    }

    try {
      const dims = computeTraceDimensions(asset.width, asset.height, traceMaxSide);
      setTraceGridDims(dims);

      const offscreen = document.createElement('canvas');
      offscreen.width = dims.width;
      offscreen.height = dims.height;
      const ctx = offscreen.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        setTraceResult(null);
        setTraceError(ui.errorTrace);
        return;
      }

      ctx.clearRect(0, 0, dims.width, dims.height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(asset.source, 0, 0, dims.width, dims.height);
      const imageData = ctx.getImageData(0, 0, dims.width, dims.height);
      offscreen.width = 0;
      offscreen.height = 0;

      const res = traceRgbaToSvg(imageData.data, dims.width, dims.height, {
        mode,
        threshold,
        invert,
        fillColor,
        transparentBg,
        backgroundColor: bgColor,
        layers: layerCount,
        tolerance,
        smoothing,
        minArea,
        precision,
      });

      if (!res.ok) {
        setTraceResult(null);
        setTraceError(res.error === 'empty_image' ? ui.errorEmptyImage : ui.errorTrace);
        return;
      }

      setTraceError('');
      setTraceResult(res.value);
    } catch {
      setTraceResult(null);
      setTraceError(ui.errorTrace);
    }
  }, [
    asset,
    bgColor,
    fillColor,
    invert,
    layerCount,
    minArea,
    mode,
    precision,
    smoothing,
    threshold,
    tolerance,
    traceMaxSide,
    transparentBg,
    ui.errorEmptyImage,
    ui.errorTrace,
  ]);

  // Create safe Blob URL for SVG preview <img> instead of injecting markup
  useEffect(() => {
    if (!traceResult?.svg) {
      setSvgObjectUrl('');
      return;
    }
    const blob = new Blob([traceResult.svg], { type: 'image/svg+xml;charset=utf-8' });
    const nextUrl = URL.createObjectURL(blob);
    setSvgObjectUrl(nextUrl);
    return () => {
      URL.revokeObjectURL(nextUrl);
    };
  }, [traceResult?.svg]);

  const handleReset = () => {
    setMode('monochrome');
    setThreshold(DEFAULT_THRESHOLD);
    setInvert(false);
    setFillColor(DEFAULT_FILL_COLOR);
    setLayerCount(DEFAULT_LAYERS);
    setTransparentBg(true);
    setBgColor(DEFAULT_BG_COLOR);
    setTraceMaxSide(DEFAULT_TRACE_SIDE);
    setTolerance(DEFAULT_TOLERANCE);
    setSmoothing(DEFAULT_SMOOTHING);
    setMinArea(DEFAULT_SPECKLE_AREA);
    setPrecision(DEFAULT_PRECISION);
  };

  const activeError = fileError || traceError;
  const exportFilename = useMemo(
    () => buildExportFilename(asset?.name || DEFAULT_SAMPLE_NAME),
    [asset?.name],
  );

  const byteDeltaText = useMemo(() => {
    if (!asset || !traceResult || asset.fileBytes <= 0) return '—';
    const diff = traceResult.svgBytes - asset.fileBytes;
    if (diff === 0) return ui.deltaSame;
    const ratio = Math.abs(diff) / asset.fileBytes;
    const suffix = diff < 0 ? ui.deltaSmaller : ui.deltaLarger;
    return `${pctFmt.format(ratio)} ${suffix}`;
  }, [asset, pctFmt, traceResult, ui.deltaLarger, ui.deltaSame, ui.deltaSmaller]);

  const displayName = asset
    ? asset.isSample
      ? ui.sampleName
      : asset.name
    : ui.dropPrompt;

  return (
    <div className="split">
      <div className="stack" style={{ minWidth: 0 }}>
        <div className="panel stack">
          <h2>{ui.sourceHeading}</h2>
          <div
            className={'drop' + (over ? ' over' : '')}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              if (e.dataTransfer.files.length) void handleFile(e.dataTransfer.files[0]);
            }}
          >
            <IconPhotoUp size={32} color="var(--blue)" aria-hidden />
            <p>{displayName}</p>
            <div className="actions" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
              <label>
                <span className="file-btn">
                  {asset && !asset.isSample ? ui.replaceImage : ui.chooseImage}
                  <input
                    type="file"
                    accept={ACCEPTED_MIME_TYPES.join(',')}
                    onChange={(e) => {
                      if (e.target.files?.length) void handleFile(e.target.files[0]);
                      e.target.value = '';
                    }}
                  />
                </span>
              </label>
              <button
                type="button"
                className="btn"
                onClick={loadSample}
              >
                <IconSparkles size={17} aria-hidden />
                {ui.loadSample}
              </button>
            </div>
            <span className="meta">{ui.formatsHint}</span>
          </div>

          {asset && (
            <div className="row" style={{ flexWrap: 'wrap', gap: 12 }}>
              <span className="meta" dir="ltr">
                {`${ui.sourceMetaPrefix}: ${asset.width} × ${asset.height} px`}
              </span>
              <span className="meta" dir="ltr">
                {`${ui.traceCanvasMetaPrefix}: ${traceGridDims.width} × ${traceGridDims.height} px`}
              </span>
            </div>
          )}
        </div>

        <div className="panel stack">
          <h2>{ui.modeHeading}</h2>
          <label>
            {ui.modeLabel}
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as TraceMode)}
            >
              <option value="monochrome">{ui.modeMonochrome}</option>
              <option value="posterized">{ui.modePosterized}</option>
            </select>
          </label>

          {mode === 'monochrome' ? (
            <>
              <Range
                label={ui.thresholdLabel}
                min={MIN_THRESHOLD}
                max={MAX_THRESHOLD}
                step={1}
                value={threshold}
                onChange={setThreshold}
              />
              <label className="row" style={{ justifyContent: 'flex-start', gap: 8 }}>
                <input
                  type="checkbox"
                  checked={invert}
                  onChange={(e) => setInvert(e.target.checked)}
                />
                <span>{ui.invertLabel}</span>
              </label>
              <label>
                {ui.fillColorLabel}
                <div className="row">
                  <input
                    type="color"
                    aria-label={ui.fillColorLabel}
                    value={normalizeHexColor(fillColor, DEFAULT_FILL_COLOR)}
                    onChange={(e) => setFillColor(e.target.value.toUpperCase())}
                  />
                  <input
                    type="text"
                    dir="ltr"
                    value={fillColor}
                    onChange={(e) => setFillColor(e.target.value)}
                    onBlur={() => setFillColor(normalizeHexColor(fillColor, DEFAULT_FILL_COLOR))}
                    style={{ maxWidth: 130, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}
                  />
                </div>
              </label>
            </>
          ) : (
            <Range
              label={ui.layerCountLabel}
              min={MIN_LAYERS}
              max={MAX_LAYERS}
              step={1}
              value={layerCount}
              onChange={setLayerCount}
            />
          )}

          <label className="row" style={{ justifyContent: 'flex-start', gap: 8 }}>
            <input
              type="checkbox"
              checked={transparentBg}
              onChange={(e) => setTransparentBg(e.target.checked)}
            />
            <span>{ui.transparentBgLabel}</span>
          </label>

          {!transparentBg && (
            <label>
              {ui.bgColorLabel}
              <div className="row">
                <input
                  type="color"
                  aria-label={ui.bgColorLabel}
                  value={normalizeHexColor(bgColor, DEFAULT_BG_COLOR)}
                  onChange={(e) => setBgColor(e.target.value.toUpperCase())}
                />
                <code className="output" dir="ltr">
                  {normalizeHexColor(bgColor, DEFAULT_BG_COLOR)}
                </code>
              </div>
            </label>
          )}
        </div>

        <div className="panel stack">
          <h2>{ui.tuningHeading}</h2>
          <Range
            label={ui.traceResolutionLabel}
            min={MIN_TRACE_RES}
            max={MAX_TRACE_SIDE}
            step={8}
            value={traceMaxSide}
            unit={ui.pxUnit}
            onChange={setTraceMaxSide}
          />
          <Range
            label={ui.toleranceLabel}
            min={MIN_TOLERANCE}
            max={MAX_TOLERANCE}
            step={0.1}
            value={tolerance}
            unit={ui.pxUnit}
            onChange={setTolerance}
          />
          <Range
            label={ui.smoothingLabel}
            min={MIN_SMOOTHING}
            max={MAX_SMOOTHING}
            step={1}
            value={smoothing}
            unit={ui.iterUnit}
            onChange={setSmoothing}
          />
          <Range
            label={ui.speckleLabel}
            min={MIN_SPECKLE_AREA}
            max={MAX_SPECKLE_AREA}
            step={1}
            value={minArea}
            unit={ui.areaUnit}
            onChange={setMinArea}
          />
          <Range
            label={ui.precisionLabel}
            min={MIN_PRECISION}
            max={MAX_PRECISION}
            step={1}
            value={precision}
            unit={ui.decimalsUnit}
            onChange={setPrecision}
          />

          <div className="actions">
            <button type="button" className="btn" onClick={handleReset}>
              <IconRestore size={17} aria-hidden />
              {ui.resetControls}
            </button>
          </div>
        </div>
      </div>

      <div className="stack panel" style={{ minWidth: 0 }} aria-live="polite">
        <h2>{ui.previewHeading}</h2>
        {activeError && <p role="alert">{activeError}</p>}

        <div className="pair">
          <div className="stack" style={{ gap: 6, minWidth: 0 }}>
            <span className="meta">{ui.beforeLabel}</span>
            <div
              style={{
                ...CHECKERBOARD_STYLE,
                borderRadius: 10,
                border: '1px solid var(--line, rgba(148,163,184,0.35))',
                minHeight: 190,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 10,
                overflow: 'hidden',
              }}
            >
              <canvas
                ref={beforeCanvasRef}
                role="img"
                aria-label={ui.beforeAria}
                style={{
                  display: 'block',
                  maxWidth: '100%',
                  maxHeight: 240,
                  width: 'auto',
                  height: 'auto',
                }}
              />
            </div>
          </div>

          <div className="stack" style={{ gap: 6, minWidth: 0 }}>
            <span className="meta">{ui.afterLabel}</span>
            <div
              style={{
                ...CHECKERBOARD_STYLE,
                borderRadius: 10,
                border: '1px solid var(--line, rgba(148,163,184,0.35))',
                minHeight: 190,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 10,
                overflow: 'hidden',
              }}
            >
              {svgObjectUrl && traceResult && traceResult.pathCount > 0 ? (
                <img
                  src={svgObjectUrl}
                  alt={ui.afterAria}
                  style={{
                    display: 'block',
                    maxWidth: '100%',
                    maxHeight: 240,
                    width: '100%',
                    height: 'auto',
                    objectFit: 'contain',
                  }}
                />
              ) : (
                <span className="meta" style={{ textAlign: 'center' }}>
                  {ui.emptyVectorState}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="pair">
          <div className="stat">
            <span>{ui.statPaths}</span>
            <strong dir="ltr">{traceResult ? intFmt.format(traceResult.pathCount) : '0'}</strong>
          </div>
          <div className="stat">
            <span>{ui.statVertices}</span>
            <strong dir="ltr">{traceResult ? intFmt.format(traceResult.vertexCount) : '0'}</strong>
          </div>
          <div className="stat">
            <span>{ui.statSvgSize}</span>
            <strong dir="ltr">{traceResult ? formatByteSize(traceResult.svgBytes) : '0 B'}</strong>
          </div>
          <div className="stat">
            <span>{ui.statMode}</span>
            <strong>{mode === 'monochrome' ? ui.modeBadgeMono : ui.modeBadgePoster}</strong>
          </div>
        </div>

        <div className="actions" style={{ flexWrap: 'wrap' }}>
          <Copy text={traceResult?.svg ?? ''} common={common}>
            {ui.copySvg}
          </Copy>
          <Download
            common={common}
            text={traceResult?.svg ?? ''}
            name={exportFilename}
            type="image/svg+xml"
          />
        </div>

        <div className="stack" style={{ gap: 6 }}>
          <h3>{ui.comparisonHeading}</h3>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colMetric}</th>
                  <th>{ui.colValue}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>{ui.metricRasterBytes}</td>
                  <td dir="ltr">{asset ? formatByteSize(asset.fileBytes) : '0 B'}</td>
                </tr>
                <tr>
                  <td>{ui.metricSvgBytes}</td>
                  <td dir="ltr">{traceResult ? formatByteSize(traceResult.svgBytes) : '0 B'}</td>
                </tr>
                <tr>
                  <td>{ui.metricByteDelta}</td>
                  <td dir="ltr">{byteDeltaText}</td>
                </tr>
                <tr>
                  <td>{ui.metricContours}</td>
                  <td dir="ltr">{traceResult ? intFmt.format(traceResult.contourCount) : '0'}</td>
                </tr>
                <tr>
                  <td>{ui.metricDimensions}</td>
                  <td dir="ltr">
                    {traceResult ? `0 0 ${traceResult.width} ${traceResult.height}` : '—'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {traceResult && traceResult.layers.length > 0 && (
          <div className="stack" style={{ gap: 6 }}>
            <h3>{ui.layersHeading}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colLayer}</th>
                    <th>{ui.colColor}</th>
                    <th>{ui.colContours}</th>
                    <th>{ui.colVertices}</th>
                  </tr>
                </thead>
                <tbody>
                  {traceResult.layers.map((layer, index) => (
                    <tr key={`${layer.color}-${index}`}>
                      <td dir="ltr">{`#${index + 1}`}</td>
                      <td dir="ltr">
                        <span className="row" style={{ justifyContent: 'flex-start', gap: 6 }}>
                          <span
                            aria-hidden="true"
                            style={{
                              display: 'inline-block',
                              width: 14,
                              height: 14,
                              borderRadius: 4,
                              backgroundColor: layer.color,
                              border: '1px solid rgba(15, 23, 42, 0.2)',
                              flexShrink: 0,
                            }}
                          />
                          <code className="output" dir="ltr">
                            {layer.color}
                          </code>
                        </span>
                      </td>
                      <td dir="ltr">{intFmt.format(layer.contourCount)}</td>
                      <td dir="ltr">{intFmt.format(layer.vertexCount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="stack" style={{ gap: 6 }}>
          <h3>{ui.markupHeading}</h3>
          <pre
            className="output"
            dir="ltr"
            style={{
              maxHeight: 240,
              overflow: 'auto',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-all',
              margin: 0,
              fontSize: 12,
            }}
          >
            {traceResult?.svg ?? ''}
          </pre>
        </div>
      </div>
    </div>
  );
}
