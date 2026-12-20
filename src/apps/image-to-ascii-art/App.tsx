import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconContrast,
  IconMoon,
  IconPhotoUp,
  IconRestore,
  IconSparkles,
  IconSun,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  ACCEPTED_MIME_TYPES,
  buildExportFilename,
  buildHtmlDocument,
  computeTargetGrid,
  convertRgbaToAscii,
  DEFAULT_ASPECT_CORRECTION,
  DEFAULT_BRAILLE_THRESHOLD,
  DEFAULT_FONT_SIZE,
  DEFAULT_OUTPUT_WIDTH,
  DEFAULT_RAMP_PRESET,
  getRampByPreset,
  MAX_ASPECT_CORRECTION,
  MAX_BRAILLE_THRESHOLD,
  MAX_BRIGHTNESS,
  MAX_CONTRAST,
  MAX_CUSTOM_RAMP_LENGTH,
  MAX_FONT_SIZE,
  MAX_OUTPUT_WIDTH,
  MIN_ASPECT_CORRECTION,
  MIN_BRAILLE_THRESHOLD,
  MIN_BRIGHTNESS,
  MIN_CONTRAST,
  MIN_FONT_SIZE,
  MIN_OUTPUT_WIDTH,
  validateImageDimensions,
  validateImageFileMeta,
  type AsciiOutput,
  type GridGeometry,
  type PreviewTheme,
  type RampPresetId,
  type RenderMode,
} from './ascii';

type SourceAsset = {
  source: CanvasImageSource;
  width: number;
  height: number;
  name: string;
  isSample: boolean;
  bitmap?: ImageBitmap;
};

const SAMPLE_WIDTH = 640;
const SAMPLE_HEIGHT = 400;
const DEFAULT_CUSTOM_RAMP = '@%#*+=-:. ';

function createSampleLandscapeCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = SAMPLE_WIDTH;
  canvas.height = SAMPLE_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const w = SAMPLE_WIDTH;
  const h = SAMPLE_HEIGHT;

  // Deep high-contrast night sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.7);
  sky.addColorStop(0, '#040712');
  sky.addColorStop(0.55, '#0f172a');
  sky.addColorStop(1, '#334155');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizon glow halo
  const horizonGlow = ctx.createRadialGradient(w * 0.5, h * 0.66, 12, w * 0.5, h * 0.66, 260);
  horizonGlow.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  horizonGlow.addColorStop(0.32, 'rgba(226, 232, 240, 0.42)');
  horizonGlow.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = horizonGlow;
  ctx.fillRect(0, 0, w, h * 0.75);

  // Crisp stars in upper sky
  const stars: readonly [number, number, number][] = [
    [68, 48, 3],
    [134, 92, 2.2],
    [210, 42, 2.5],
    [268, 124, 2],
    [340, 56, 3.2],
    [402, 108, 2],
    [548, 44, 3],
    [592, 118, 2.4],
    [52, 152, 2],
    [164, 162, 1.8],
    [462, 146, 2.2],
    [580, 178, 1.9],
  ];
  ctx.fillStyle = '#ffffff';
  for (const [sx, sy, sr] of stars) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Radiant crescent moon (upper-right)
  const moonX = w * 0.72;
  const moonY = h * 0.25;
  const moonR = 54;
  const moonHalo = ctx.createRadialGradient(moonX, moonY, moonR * 0.6, moonX, moonY, moonR * 2.1);
  moonHalo.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
  moonHalo.addColorStop(0.5, 'rgba(226, 232, 240, 0.16)');
  moonHalo.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = moonHalo;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR * 2.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#090f20';
  ctx.beginPath();
  ctx.arc(moonX + 20, moonY - 12, moonR * 0.88, 0, Math.PI * 2);
  ctx.fill();

  // Rising geometric sun disc behind mountains
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.66, 68, Math.PI, 0);
  ctx.closePath();
  ctx.fill();

  // Far mountain silhouette (bright moonlit rim + dark face)
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.68);
  ctx.lineTo(108, h * 0.42);
  ctx.lineTo(205, h * 0.58);
  ctx.lineTo(318, h * 0.34);
  ctx.lineTo(432, h * 0.57);
  ctx.lineTo(525, h * 0.40);
  ctx.lineTo(w, h * 0.62);
  ctx.lineTo(w, h * 0.72);
  ctx.lineTo(0, h * 0.72);
  ctx.closePath();
  ctx.fill();

  // Sunlit snow ridges on mountains
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(318, h * 0.34);
  ctx.lineTo(366, h * 0.45);
  ctx.lineTo(336, h * 0.44);
  ctx.lineTo(318, h * 0.50);
  ctx.lineTo(294, h * 0.43);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(525, h * 0.40);
  ctx.lineTo(564, h * 0.50);
  ctx.lineTo(536, h * 0.49);
  ctx.lineTo(520, h * 0.54);
  ctx.lineTo(494, h * 0.49);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(108, h * 0.42);
  ctx.lineTo(146, h * 0.51);
  ctx.lineTo(122, h * 0.50);
  ctx.lineTo(104, h * 0.56);
  ctx.lineTo(80, h * 0.50);
  ctx.closePath();
  ctx.fill();

  // Foreground darker ridge for depth contrast
  ctx.fillStyle = '#090e1c';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.70);
  ctx.lineTo(148, h * 0.55);
  ctx.lineTo(250, h * 0.66);
  ctx.lineTo(395, h * 0.59);
  ctx.lineTo(496, h * 0.67);
  ctx.lineTo(w, h * 0.56);
  ctx.lineTo(w, h * 0.72);
  ctx.lineTo(0, h * 0.72);
  ctx.closePath();
  ctx.fill();

  // Calm dark lake base
  const lake = ctx.createLinearGradient(0, h * 0.70, 0, h);
  lake.addColorStop(0, '#0f172a');
  lake.addColorStop(1, '#020617');
  ctx.fillStyle = lake;
  ctx.fillRect(0, h * 0.70, w, h * 0.30);

  // Shimmering horizon reflection ripples
  for (let i = 0; i < 11; i += 1) {
    const ry = h * 0.73 + i * 9;
    const halfSpan = Math.max(14, 118 - i * 8);
    const alpha = Math.max(0.18, 0.9 - i * 0.065);
    ctx.fillStyle = `rgba(248, 250, 252, ${alpha.toFixed(2)})`;
    ctx.fillRect(w * 0.5 - halfSpan, ry, halfSpan * 2, 3.5);
  }

  return canvas;
}

export default function App({ lang, ui, common }: AppProps) {
  const [asset, setAsset] = useState<SourceAsset | null>(null);
  const [over, setOver] = useState(false);
  const [fileError, setFileError] = useState('');

  const [mode, setMode] = useState<RenderMode>('ascii');
  const [rampPreset, setRampPreset] = useState<RampPresetId>(DEFAULT_RAMP_PRESET);
  const [customRamp, setCustomRamp] = useState(DEFAULT_CUSTOM_RAMP);
  const [brailleThreshold, setBrailleThreshold] = useState(DEFAULT_BRAILLE_THRESHOLD);

  const [outputWidth, setOutputWidth] = useState(DEFAULT_OUTPUT_WIDTH);
  const [aspectCorrection, setAspectCorrection] = useState(DEFAULT_ASPECT_CORRECTION);
  const [brightness, setBrightness] = useState(0);
  const [contrast, setContrast] = useState(0);
  const [invert, setInvert] = useState(true);

  const [previewTheme, setPreviewTheme] = useState<PreviewTheme>('dark');
  const [fontSize, setFontSize] = useState(DEFAULT_FONT_SIZE);

  const [asciiOutput, setAsciiOutput] = useState<AsciiOutput | null>(null);
  const [grid, setGrid] = useState<GridGeometry | null>(null);
  const [convertError, setConvertError] = useState('');

  const sourcePreviewRef = useRef<HTMLCanvasElement | null>(null);
  const assetRef = useRef<SourceAsset | null>(null);
  assetRef.current = asset;

  const numFmt = useMemo(() => new Intl.NumberFormat(lang), [lang]);

  const disposeAsset = useCallback((current: SourceAsset | null) => {
    current?.bitmap?.close();
  }, []);

  const loadSample = useCallback(() => {
    setFileError('');
    const sampleCanvas = createSampleLandscapeCanvas();
    setAsset((prev) => {
      disposeAsset(prev);
      return {
        source: sampleCanvas,
        width: sampleCanvas.width,
        height: sampleCanvas.height,
        name: 'moon-mountain-sample.png',
        isSample: true,
      };
    });
  }, [disposeAsset]);

  useEffect(() => {
    loadSample();
    return () => {
      disposeAsset(assetRef.current);
    };
  }, [loadSample, disposeAsset]);

  const handleFile = useCallback(
    async (file: File) => {
      setFileError('');
      const metaCheck = validateImageFileMeta(file.type, file.size);
      if (!metaCheck.ok) {
        setFileError(metaCheck.error === 'invalid_type' ? ui.errorType : ui.errorSize);
        return;
      }

      let bmp: ImageBitmap | undefined;
      try {
        bmp = await createImageBitmap(file);
        const dimCheck = validateImageDimensions(bmp.width, bmp.height);
        if (!dimCheck.ok) {
          bmp.close();
          setFileError(dimCheck.error === 'too_many_pixels' ? ui.errorPixels : ui.errorDimensions);
          return;
        }
        const loaded: SourceAsset = {
          source: bmp,
          width: dimCheck.value.width,
          height: dimCheck.value.height,
          name: file.name,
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
    [disposeAsset, ui.errorDecode, ui.errorDimensions, ui.errorPixels, ui.errorSize, ui.errorType],
  );

  // Draw thumbnail preview of the source image
  useEffect(() => {
    const canvas = sourcePreviewRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!asset) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const maxW = 320;
    const maxH = 180;
    const scale = Math.min(maxW / asset.width, maxH / asset.height, 1);
    const dw = Math.max(1, Math.round(asset.width * scale));
    const dh = Math.max(1, Math.round(asset.height * scale));
    canvas.width = dw;
    canvas.height = dh;
    ctx.clearRect(0, 0, dw, dh);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(asset.source, 0, 0, dw, dh);
  }, [asset]);

  // Run pixel sampling and ASCII/Braille conversion whenever asset or controls change
  useEffect(() => {
    if (!asset) {
      setAsciiOutput(null);
      setGrid(null);
      setConvertError('');
      return;
    }

    const gridCheck = computeTargetGrid(
      asset.width,
      asset.height,
      outputWidth,
      aspectCorrection,
      mode,
    );
    if (!gridCheck.ok) {
      setConvertError(ui.errorDimensions);
      return;
    }

    const target = gridCheck.value;
    setGrid(target);

    try {
      const sampleCanvas = document.createElement('canvas');
      sampleCanvas.width = target.sampleWidth;
      sampleCanvas.height = target.sampleHeight;
      const ctx = sampleCanvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        setConvertError(ui.errorConvert);
        return;
      }

      // Fill background before draw so transparent images blend cleanly with preview polarity
      ctx.fillStyle = invert ? '#000000' : '#ffffff';
      ctx.fillRect(0, 0, target.sampleWidth, target.sampleHeight);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(asset.source, 0, 0, target.sampleWidth, target.sampleHeight);

      const imageData = ctx.getImageData(0, 0, target.sampleWidth, target.sampleHeight);
      sampleCanvas.width = 0;
      sampleCanvas.height = 0;

      const ramp = getRampByPreset(rampPreset, customRamp);
      const result = convertRgbaToAscii(
        imageData.data,
        target.sampleWidth,
        target.sampleHeight,
        {
          mode,
          ramp,
          brightness,
          contrast,
          invert,
          brailleThreshold,
          backgroundLuminance: invert ? 0 : 255,
        },
      );

      if (!result.ok) {
        setAsciiOutput(null);
        setConvertError(result.error === 'invalid_ramp' ? ui.errorRamp : ui.errorConvert);
        return;
      }

      setConvertError('');
      setAsciiOutput(result.value);
    } catch {
      setAsciiOutput(null);
      setConvertError(ui.errorConvert);
    }
  }, [
    asset,
    aspectCorrection,
    brailleThreshold,
    brightness,
    contrast,
    customRamp,
    invert,
    mode,
    outputWidth,
    rampPreset,
    ui.errorConvert,
    ui.errorDimensions,
    ui.errorRamp,
  ]);

  const htmlExport = useMemo(() => {
    if (!asciiOutput) return '';
    return buildHtmlDocument(asciiOutput.text, {
      theme: previewTheme,
      fontSize,
      title: asset?.name || 'ASCII Art',
    });
  }, [asciiOutput, asset?.name, fontSize, previewTheme]);

  const txtFilename = useMemo(
    () => buildExportFilename(asset?.name || 'image', mode, 'txt'),
    [asset?.name, mode],
  );
  const htmlFilename = useMemo(
    () => buildExportFilename(asset?.name || 'image', mode, 'html'),
    [asset?.name, mode],
  );

  const handleResetControls = () => {
    setMode('ascii');
    setRampPreset(DEFAULT_RAMP_PRESET);
    setCustomRamp(DEFAULT_CUSTOM_RAMP);
    setBrailleThreshold(DEFAULT_BRAILLE_THRESHOLD);
    setOutputWidth(DEFAULT_OUTPUT_WIDTH);
    setAspectCorrection(DEFAULT_ASPECT_CORRECTION);
    setBrightness(0);
    setContrast(0);
    setInvert(true);
    setPreviewTheme('dark');
    setFontSize(DEFAULT_FONT_SIZE);
  };

  const handleClear = () => {
    setFileError('');
    setConvertError('');
    setAsciiOutput(null);
    setGrid(null);
    setAsset((prev) => {
      disposeAsset(prev);
      return null;
    });
  };

  const displayName = asset ? (asset.isSample ? ui.sampleLoaded : asset.name) : ui.dropPrompt;
  const activeError = fileError || convertError;
  const previewBg = previewTheme === 'dark' ? '#0b1120' : '#f8fafc';
  const previewFg = previewTheme === 'dark' ? '#e2e8f0' : '#0f172a';
  const modeLabel = mode === 'braille' ? ui.modeShortBraille : ui.modeShortAscii;
  const rampStatValue = asciiOutput
    ? asciiOutput.stats.mode === 'braille'
      ? ui.braillePatternValue
      : numFmt.format(asciiOutput.stats.rampLength)
    : '—';

  return (
    <div className="split">
      <div className="stack">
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
              <button type="button" className="btn" onClick={loadSample}>
                <IconSparkles size={17} aria-hidden />
                {ui.loadSample}
              </button>
            </div>
            <span className="meta">{ui.formatsHint}</span>
          </div>

          {asset && (
            <div className="stack" style={{ alignItems: 'center' }}>
              <span className="meta">{ui.sourcePreviewHeading}</span>
              <canvas
                ref={sourcePreviewRef}
                aria-label={ui.sourceCanvasAria}
                style={{
                  display: 'block',
                  maxWidth: '100%',
                  height: 'auto',
                  borderRadius: 8,
                  border: '1px solid var(--line, rgba(148,163,184,0.35))',
                }}
              />
            </div>
          )}
        </div>

        <div className="panel stack">
          <h2>{ui.modeHeading}</h2>
          <label>
            {ui.renderMode}
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as RenderMode)}
            >
              <option value="ascii">{ui.modeAscii}</option>
              <option value="braille">{ui.modeBraille}</option>
            </select>
          </label>

          {mode === 'ascii' ? (
            <>
              <label>
                {ui.rampPreset}
                <select
                  value={rampPreset}
                  onChange={(e) => setRampPreset(e.target.value as RampPresetId)}
                >
                  <option value="standard">{ui.rampStandard}</option>
                  <option value="detailed">{ui.rampDetailed}</option>
                  <option value="blocks">{ui.rampBlocks}</option>
                  <option value="minimal">{ui.rampMinimal}</option>
                  <option value="binary">{ui.rampBinary}</option>
                  <option value="custom">{ui.rampCustom}</option>
                </select>
              </label>

              {rampPreset === 'custom' && (
                <label>
                  {ui.customRampLabel}
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={MAX_CUSTOM_RAMP_LENGTH * 2}
                    placeholder={ui.customRampPlaceholder}
                    value={customRamp}
                    onChange={(e) => setCustomRamp(e.target.value)}
                  />
                  <span className="meta">{ui.customRampHint}</span>
                </label>
              )}
            </>
          ) : (
            <Range
              label={ui.brailleThreshold}
              min={MIN_BRAILLE_THRESHOLD}
              max={MAX_BRAILLE_THRESHOLD}
              step={1}
              value={brailleThreshold}
              onChange={setBrailleThreshold}
            />
          )}
        </div>

        <div className="panel stack">
          <h2>{ui.tuningHeading}</h2>
          <Range
            label={ui.outputWidth}
            min={MIN_OUTPUT_WIDTH}
            max={MAX_OUTPUT_WIDTH}
            step={2}
            value={outputWidth}
            unit={ui.charsUnit}
            onChange={setOutputWidth}
          />
          <Range
            label={ui.aspectCorrection}
            min={MIN_ASPECT_CORRECTION}
            max={MAX_ASPECT_CORRECTION}
            step={0.01}
            value={Number(aspectCorrection.toFixed(2))}
            onChange={setAspectCorrection}
          />
          <Range
            label={ui.brightness}
            min={MIN_BRIGHTNESS}
            max={MAX_BRIGHTNESS}
            step={1}
            value={brightness}
            onChange={setBrightness}
          />
          <Range
            label={ui.contrast}
            min={MIN_CONTRAST}
            max={MAX_CONTRAST}
            step={1}
            value={contrast}
            onChange={setContrast}
          />

          <label className="row" style={{ cursor: 'pointer', gap: 10 }}>
            <input
              type="checkbox"
              checked={invert}
              onChange={(e) => setInvert(e.target.checked)}
            />
            <span className="row" style={{ gap: 6, flex: 1 }}>
              <IconContrast size={17} aria-hidden />
              {ui.invertLuminance}
            </span>
          </label>

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button type="button" className="btn" onClick={handleResetControls}>
              <IconRestore size={17} aria-hidden />
              {ui.resetControls}
            </button>
            {asset && (
              <button type="button" className="btn" onClick={handleClear}>
                {ui.clearImage}
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="panel stack" aria-live="polite" style={{ minWidth: 0 }}>
        <h2>{ui.previewHeading}</h2>
        {activeError && <p role="alert">{activeError}</p>}

        {asset && asciiOutput ? (
          <>
            <div className="pair">
              <div className="stat">
                <span>{ui.statDimensions}</span>
                <strong dir="ltr">{`${asciiOutput.stats.width} × ${asciiOutput.stats.height}`}</strong>
              </div>
              <div className="stat">
                <span>{ui.statTotalChars}</span>
                <strong>{numFmt.format(asciiOutput.stats.totalChars)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statRenderMode}</span>
                <strong>{modeLabel}</strong>
              </div>
              <div className="stat">
                <span>{ui.statRampLength}</span>
                <strong dir="ltr">{rampStatValue}</strong>
              </div>
            </div>

            <div className="pair" style={{ alignItems: 'end' }}>
              <div className="stack" style={{ gap: 6 }}>
                <span className="meta">{ui.previewTheme}</span>
                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={'btn' + (previewTheme === 'dark' ? ' primary' : '')}
                    aria-pressed={previewTheme === 'dark'}
                    onClick={() => setPreviewTheme('dark')}
                  >
                    <IconMoon size={16} aria-hidden />
                    {ui.themeDark}
                  </button>
                  <button
                    type="button"
                    className={'btn' + (previewTheme === 'light' ? ' primary' : '')}
                    aria-pressed={previewTheme === 'light'}
                    onClick={() => setPreviewTheme('light')}
                  >
                    <IconSun size={16} aria-hidden />
                    {ui.themeLight}
                  </button>
                </div>
              </div>
              <Range
                label={ui.fontSize}
                min={MIN_FONT_SIZE}
                max={MAX_FONT_SIZE}
                step={1}
                value={fontSize}
                unit={ui.pxUnit}
                onChange={setFontSize}
              />
            </div>

            <div
              style={{
                width: '100%',
                minWidth: 0,
                borderRadius: 10,
                border: '1px solid var(--line, rgba(148,163,184,0.35))',
                background: previewBg,
                color: previewFg,
                overflowX: 'auto',
                padding: 12,
              }}
            >
              <pre
                className="output"
                dir="ltr"
                aria-label={ui.artAriaLabel}
                style={{
                  margin: 0,
                  padding: 0,
                  border: 0,
                  background: 'transparent',
                  color: previewFg,
                  fontFamily:
                    'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace',
                  fontSize: `${fontSize}px`,
                  lineHeight: mode === 'braille' ? 1.05 : 1.0,
                  letterSpacing: 0,
                  whiteSpace: 'pre',
                  overflowX: 'visible',
                  display: 'inline-block',
                  minWidth: 'max-content',
                }}
              >
                {asciiOutput.text}
              </pre>
            </div>

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <Copy text={asciiOutput.text} common={common} />
              <Download
                common={common}
                text={asciiOutput.text}
                name={txtFilename}
                type="text/plain"
              />
              <Download
                common={common}
                text={htmlExport}
                name={htmlFilename}
                type="text/html"
              />
            </div>

            <div className="stack">
              <h3>{ui.statsHeading}</h3>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.metricCol}</th>
                      <th>{ui.metricValue}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>{ui.metricSource}</td>
                      <td dir="ltr">{`${asset.width} × ${asset.height} px`}</td>
                    </tr>
                    {grid && (
                      <tr>
                        <td>{ui.metricSampleGrid}</td>
                        <td dir="ltr">{`${grid.sampleWidth} × ${grid.sampleHeight} px`}</td>
                      </tr>
                    )}
                    <tr>
                      <td>{ui.metricNonBlank}</td>
                      <td>{numFmt.format(asciiOutput.stats.nonBlankChars)}</td>
                    </tr>
                    <tr>
                      <td>{ui.metricLumRange}</td>
                      <td dir="ltr">{`${asciiOutput.stats.minLuminance} – ${asciiOutput.stats.maxLuminance}`}</td>
                    </tr>
                    <tr>
                      <td>{ui.metricMeanLum}</td>
                      <td dir="ltr">{`${asciiOutput.stats.meanLuminance} / 255`}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : (
          !asset && (
            <div className="preview stack" style={{ alignItems: 'center', textAlign: 'center' }}>
              <p>{ui.emptyPrompt}</p>
              <button type="button" className="btn primary" onClick={loadSample}>
                <IconSparkles size={17} aria-hidden />
                {ui.loadSample}
              </button>
            </div>
          )
        )}
      </div>
    </div>
  );
}
