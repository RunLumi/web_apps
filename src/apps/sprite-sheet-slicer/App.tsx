import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
} from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconCode,
  IconDownload,
  IconEye,
  IconFileCode,
  IconLayoutGrid,
  IconPhoto,
  IconPhotoUp,
  IconPlayerPause,
  IconPlayerPlay,
  IconRefresh,
  IconScissors,
  IconSparkles,
  IconStack2,
  IconUpload,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ACCEPTED_SHEET_EXTENSIONS,
  ACCEPTED_SHEET_MIMES,
  analyzeFramePixels,
  buildAtlasManifest,
  buildPlaybackSequence,
  clampInt,
  computeSliceGrid,
  createZipStore,
  dedupeFrameNames,
  DEFAULT_FPS,
  DEFAULT_PATTERN,
  DEFAULT_PREFIX,
  DEFAULT_SETTINGS,
  DEMO_SHEET_HEIGHT,
  DEMO_SHEET_NAME,
  DEMO_SHEET_WIDTH,
  deriveBasePrefixFromFilename,
  formatByteSize,
  formatFrameName,
  generateDemoRobotSheetRgba,
  getPlaybackFrameIndex,
  MAX_ALPHA_THRESHOLD,
  MAX_DIMENSION_PX,
  MAX_FPS,
  MAX_GRID_COUNT,
  MAX_MARGIN_PX,
  MAX_PATTERN_LENGTH,
  MAX_PREFIX_LENGTH,
  MAX_SPACING_PX,
  MIN_FPS,
  PATTERN_PRESETS,
  PREVIEW_SCALES,
  sanitizePrefix,
  validateSheetFileMeta,
  type FrameRect,
  type PlaybackMode,
  type PreviewBg,
  type PreviewScale,
  type SliceGridError,
  type SlicerSettings,
  type TrimBounds,
  type ZipEntry,
} from './slicer';

type SheetSource = {
  name: string;
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
  canvas: HTMLCanvasElement;
  dataUrl: string;
  isDemo: boolean;
};

type AnalyzedFrame = {
  rect: FrameRect;
  trim: TrimBounds;
  excludedByUser: boolean;
  skippedEmpty: boolean;
  included: boolean;
  filename: string;
  thumbUrl: string;
};

function getBackdropStyle(bg: PreviewBg): CSSProperties {
  if (bg === 'light') {
    return { backgroundColor: '#f8fafc', color: '#0f172a' };
  }
  if (bg === 'dark') {
    return { backgroundColor: '#0f172a', color: '#f8fafc' };
  }
  return {
    backgroundColor: '#e2e8f0',
    backgroundImage:
      'linear-gradient(45deg, rgba(148,163,184,0.34) 25%, transparent 25%),' +
      'linear-gradient(-45deg, rgba(148,163,184,0.34) 25%, transparent 25%),' +
      'linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.34) 75%),' +
      'linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.34) 75%)',
    backgroundSize: '16px 16px',
    backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
  };
}

function buildDemoSheet(): SheetSource {
  const rgba = generateDemoRobotSheetRgba();
  const canvas = document.createElement('canvas');
  canvas.width = DEMO_SHEET_WIDTH;
  canvas.height = DEMO_SHEET_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const imgData = new ImageData(
      new Uint8ClampedArray(rgba),
      DEMO_SHEET_WIDTH,
      DEMO_SHEET_HEIGHT,
    );
    ctx.putImageData(imgData, 0, 0);
  }
  return {
    name: DEMO_SHEET_NAME,
    width: DEMO_SHEET_WIDTH,
    height: DEMO_SHEET_HEIGHT,
    rgba,
    canvas,
    dataUrl: canvas.toDataURL('image/png'),
    isDemo: true,
  };
}

function loadSheetFromFile(file: File): Promise<SheetSource> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        if (w < 1 || h < 1 || w > MAX_DIMENSION_PX || h > MAX_DIMENSION_PX) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('invalid_dimensions'));
          return;
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('decode_failed'));
          return;
        }
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/png');
        URL.revokeObjectURL(objectUrl);
        resolve({
          name: file.name,
          width: w,
          height: h,
          rgba: new Uint8ClampedArray(imageData.data),
          canvas,
          dataUrl,
          isDemo: false,
        });
      } catch {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('decode_failed'));
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('decode_failed'));
    };
    img.src = objectUrl;
  });
}

function renderFrameToCanvas(
  sourceCanvas: HTMLCanvasElement,
  rect: FrameRect,
  trim: TrimBounds,
  useTrim: boolean,
): HTMLCanvasElement {
  const sx = useTrim && !trim.empty ? trim.x : rect.x;
  const sy = useTrim && !trim.empty ? trim.y : rect.y;
  const sw = useTrim && !trim.empty ? Math.max(1, trim.w) : rect.w;
  const sh = useTrim && !trim.empty ? Math.max(1, trim.h) : rect.h;

  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
  }
  return canvas;
}

function canvasToPngBytes(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      async (blob) => {
        if (!blob) {
          reject(new Error('png_encode_failed'));
          return;
        }
        try {
          const buf = await blob.arrayBuffer();
          resolve(new Uint8Array(buf));
        } catch {
          reject(new Error('png_encode_failed'));
        }
      },
      'image/png',
    );
  });
}

function triggerDownload(blob: Blob, filename: string): void {
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(href), 20000);
}

function gridErrorMessage(error: SliceGridError, ui: Record<string, string>): string {
  switch (error) {
    case 'invalid_dimensions':
      return ui.errorInvalidDimensions;
    case 'invalid_grid':
      return ui.errorInvalidGrid;
    case 'margin_overflow':
      return ui.errorMarginOverflow;
    case 'frame_too_large':
      return ui.errorFrameTooLarge;
    default:
      return ui.errorZeroFrames;
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const isRtl = getLocale(lang).dir === 'rtl';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const playerCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [sheet, setSheet] = useState<SheetSource | null>(null);
  const [settings, setSettings] = useState<SlicerSettings>(DEFAULT_SETTINGS);
  const [excludedIds, setExcludedIds] = useState<Set<string>>(() => new Set());
  const [dragOver, setDragOver] = useState<boolean>(false);

  const [previewBg, setPreviewBg] = useState<PreviewBg>('checker');
  const [previewScale, setPreviewScale] = useState<PreviewScale>(4);
  const [playbackMode, setPlaybackMode] = useState<PlaybackMode>('loop');
  const [fps, setFps] = useState<number>(DEFAULT_FPS);
  const [playing, setPlaying] = useState<boolean>(true);
  const [playStep, setPlayStep] = useState<number>(0);

  const [alertMessage, setAlertMessage] = useState<string>('');
  const [packaging, setPackaging] = useState<boolean>(false);
  const [lastExportInfo, setLastExportInfo] = useState<{
    filename: string;
    fileCount: number;
    sizeBytes: number;
  } | null>(null);

  useEffect(() => {
    setSheet(buildDemoSheet());
  }, []);

  const updateSetting = useCallback(
    <K extends keyof SlicerSettings>(key: K, value: SlicerSettings[K]) => {
      setSettings((prev) => ({ ...prev, [key]: value }));
      setAlertMessage('');
    },
    [],
  );

  const handleLoadDemo = useCallback(() => {
    const demo = buildDemoSheet();
    setSheet(demo);
    setSettings(DEFAULT_SETTINGS);
    setExcludedIds(new Set());
    setPlayStep(0);
    setPlaying(true);
    setAlertMessage('');
    setLastExportInfo(null);
  }, []);

  const handleReset = useCallback(() => {
    setSettings((prev) => ({
      ...DEFAULT_SETTINGS,
      prefix: sheet ? deriveBasePrefixFromFilename(sheet.name) : DEFAULT_PREFIX,
    }));
    setExcludedIds(new Set());
    setFps(DEFAULT_FPS);
    setPlaybackMode('loop');
    setPreviewScale(4);
    setPreviewBg('checker');
    setPlayStep(0);
    setAlertMessage('');
  }, [sheet]);

  const handleFile = useCallback(
    async (file: File | null) => {
      if (!file) return;
      setAlertMessage('');
      const meta = validateSheetFileMeta(file.name, file.type, file.size);
      if (!meta.ok) {
        if (meta.error === 'empty') setAlertMessage(ui.errorFileEmpty);
        else if (meta.error === 'too_large') setAlertMessage(ui.errorFileTooLarge);
        else setAlertMessage(ui.errorFileType);
        return;
      }
      try {
        const loaded = await loadSheetFromFile(file);
        setSheet(loaded);
        setExcludedIds(new Set());
        setPlayStep(0);
        setLastExportInfo(null);
        setSettings((prev) => ({
          ...prev,
          prefix: deriveBasePrefixFromFilename(loaded.name),
        }));
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg === 'invalid_dimensions') setAlertMessage(ui.errorInvalidDimensions);
        else setAlertMessage(ui.errorFileDecode);
      }
    },
    [ui.errorFileDecode, ui.errorFileEmpty, ui.errorFileTooLarge, ui.errorFileType, ui.errorInvalidDimensions],
  );

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files?.[0] ?? null;
      void handleFile(file);
    },
    [handleFile],
  );

  const sliceGrid = useMemo(() => {
    if (!sheet) {
      return {
        frames: [] as FrameRect[],
        cols: 0,
        rows: 0,
        cellWidth: 0,
        cellHeight: 0,
        remainderX: 0,
        remainderY: 0,
        truncated: false,
        error: null as SliceGridError | null,
      };
    }
    return computeSliceGrid(sheet.width, sheet.height, settings);
  }, [sheet, settings]);

  const analyzedFrames = useMemo<AnalyzedFrame[]>(() => {
    if (!sheet || sliceGrid.error || sliceGrid.frames.length === 0) return [];

    const rawAnalysis = sliceGrid.frames.map((rect) => {
      const trim = analyzeFramePixels(sheet.rgba, sheet.width, rect, settings.alphaThreshold);
      const excludedByUser = excludedIds.has(rect.id);
      const skippedEmpty = settings.skipEmpty && trim.empty;
      const included = !excludedByUser && !skippedEmpty;
      return { rect, trim, excludedByUser, skippedEmpty, included };
    });

    const includedRawNames: string[] = [];
    let exportIdx = 0;
    const rawNamesByFrame: string[] = rawAnalysis.map((item) => {
      if (!item.included) {
        return formatFrameName(
          settings.pattern,
          settings.prefix,
          item.rect.row,
          item.rect.col,
          item.rect.index,
          settings.startIndex,
        );
      }
      const name = formatFrameName(
        settings.pattern,
        settings.prefix,
        item.rect.row,
        item.rect.col,
        exportIdx,
        settings.startIndex,
      );
      exportIdx++;
      includedRawNames.push(name);
      return name;
    });

    const dedupedIncluded = dedupeFrameNames(includedRawNames);
    let dedupeCursor = 0;

    return rawAnalysis.map((item, i) => {
      const filename = item.included ? dedupedIncluded[dedupeCursor++] : rawNamesByFrame[i];
      const useTrim = settings.trimTransparent && !item.trim.empty;
      const thumbCanvas = renderFrameToCanvas(sheet.canvas, item.rect, item.trim, useTrim);
      return {
        ...item,
        filename,
        thumbUrl: thumbCanvas.toDataURL('image/png'),
      };
    });
  }, [
    sheet,
    sliceGrid,
    excludedIds,
    settings.alphaThreshold,
    settings.skipEmpty,
    settings.trimTransparent,
    settings.pattern,
    settings.prefix,
    settings.startIndex,
  ]);

  const includedFrames = useMemo(
    () => analyzedFrames.filter((f) => f.included),
    [analyzedFrames],
  );

  const emptyFrameCount = useMemo(
    () => analyzedFrames.filter((f) => f.trim.empty).length,
    [analyzedFrames],
  );

  const skippedEmptyCount = useMemo(
    () => analyzedFrames.filter((f) => f.skippedEmpty).length,
    [analyzedFrames],
  );

  const trimSavingsPct = useMemo(() => {
    if (includedFrames.length === 0) return 0;
    let rawArea = 0;
    let trimmedArea = 0;
    for (const f of includedFrames) {
      rawArea += f.rect.w * f.rect.h;
      trimmedArea += f.trim.empty ? 0 : f.trim.w * f.trim.h;
    }
    if (rawArea <= 0) return 0;
    return Math.max(0, Math.round(((rawArea - trimmedArea) / rawArea) * 100));
  }, [includedFrames]);

  const playbackSequence = useMemo(
    () => buildPlaybackSequence(includedFrames.length, playbackMode),
    [includedFrames.length, playbackMode],
  );

  const activeSequenceIndex = useMemo(() => {
    if (includedFrames.length === 0) return -1;
    return getPlaybackFrameIndex(playStep, includedFrames.length, playbackMode);
  }, [playStep, includedFrames.length, playbackMode]);

  const activeFrame =
    activeSequenceIndex >= 0 ? includedFrames[activeSequenceIndex] ?? null : null;

  useEffect(() => {
    if (!playing || playbackSequence.length <= 1) return;
    const safeFps = clampInt(fps, MIN_FPS, MAX_FPS, DEFAULT_FPS);
    const intervalMs = Math.max(16, Math.round(1000 / safeFps));
    const timer = window.setInterval(() => {
      setPlayStep((prev) => (prev + 1) % playbackSequence.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [playing, fps, playbackSequence.length]);

  useEffect(() => {
    const canvas = playerCanvasRef.current;
    if (!canvas || !sheet) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!activeFrame) {
      canvas.width = 64;
      canvas.height = 64;
      ctx.clearRect(0, 0, 64, 64);
      return;
    }

    // Keep player stage consistent at full cell dimensions so bouncing sprites never jitter
    const cellW = activeFrame.rect.w;
    const cellH = activeFrame.rect.h;
    canvas.width = cellW;
    canvas.height = cellH;
    ctx.clearRect(0, 0, cellW, cellH);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      sheet.canvas,
      activeFrame.rect.x,
      activeFrame.rect.y,
      cellW,
      cellH,
      0,
      0,
      cellW,
      cellH,
    );
  }, [sheet, activeFrame]);

  const atlasManifest = useMemo(() => {
    if (!sheet) return null;
    return buildAtlasManifest(
      sheet.name,
      sheet.width,
      sheet.height,
      settings,
      sliceGrid.cols,
      sliceGrid.rows,
      includedFrames.map((f) => ({
        filename: f.filename,
        rect: f.rect,
        trim: f.trim,
      })),
    );
  }, [sheet, settings, sliceGrid.cols, sliceGrid.rows, includedFrames]);

  const atlasJson = useMemo(
    () => (atlasManifest ? JSON.stringify(atlasManifest, null, 2) : ''),
    [atlasManifest],
  );

  const toggleFrameIncluded = useCallback((frameId: string) => {
    setExcludedIds((prev) => {
      const next = new Set(prev);
      if (next.has(frameId)) next.delete(frameId);
      else next.add(frameId);
      return next;
    });
  }, []);

  const handleSelectAll = useCallback(() => {
    setExcludedIds(new Set());
  }, []);

  const handleSelectNone = useCallback(() => {
    setExcludedIds(new Set(analyzedFrames.map((f) => f.rect.id)));
  }, [analyzedFrames]);

  const handleDownloadSingleFrame = useCallback(
    async (frame: AnalyzedFrame) => {
      if (!sheet) return;
      try {
        const useTrim = settings.trimTransparent && !frame.trim.empty;
        const canvas = renderFrameToCanvas(sheet.canvas, frame.rect, frame.trim, useTrim);
        const bytes = await canvasToPngBytes(canvas);
        triggerDownload(new Blob([bytes.slice()], { type: 'image/png' }), frame.filename);
      } catch {
        setAlertMessage(ui.errorZipBuild);
      }
    },
    [sheet, settings.trimTransparent, ui.errorZipBuild],
  );

  const handleDownloadAtlas = useCallback(() => {
    if (!atlasJson) return;
    const prefix = sanitizePrefix(settings.prefix);
    triggerDownload(
      new Blob([atlasJson], { type: 'application/json;charset=utf-8' }),
      `${prefix}_atlas.json`,
    );
  }, [atlasJson, settings.prefix]);

  const handleDownloadZip = useCallback(async () => {
    if (!sheet) return;
    if (includedFrames.length === 0) {
      setAlertMessage(ui.errorNoSelectedFrames);
      return;
    }
    setAlertMessage('');
    setPackaging(true);
    try {
      const entries: ZipEntry[] = [];
      for (const frame of includedFrames) {
        const useTrim = settings.trimTransparent && !frame.trim.empty;
        const canvas = renderFrameToCanvas(sheet.canvas, frame.rect, frame.trim, useTrim);
        const pngBytes = await canvasToPngBytes(canvas);
        entries.push({ name: frame.filename, data: pngBytes });
      }
      if (settings.includeAtlasJson && atlasJson) {
        entries.push({
          name: 'atlas.json',
          data: new TextEncoder().encode(atlasJson),
        });
      }
      const zipBytes = createZipStore(entries);
      const zipName = `${sanitizePrefix(settings.prefix)}_frames.zip`;
      triggerDownload(new Blob([zipBytes.slice()], { type: 'application/zip' }), zipName);
      setLastExportInfo({
        filename: zipName,
        fileCount: entries.length,
        sizeBytes: zipBytes.byteLength,
      });
    } catch {
      setAlertMessage(ui.errorZipBuild);
    } finally {
      setPackaging(false);
    }
  }, [
    sheet,
    includedFrames,
    settings.trimTransparent,
    settings.includeAtlasJson,
    settings.prefix,
    atlasJson,
    ui.errorNoSelectedFrames,
    ui.errorZipBuild,
  ]);

  // Compute crisp integer-friendly preview display scale for the sprite sheet overlay
  const sheetDisplayScale = useMemo(() => {
    if (!sheet) return 1;
    const maxW = 620;
    const fit = maxW / Math.max(1, sheet.width);
    if (fit >= 4) return 4;
    if (fit >= 3) return 3;
    if (fit >= 2) return 2;
    return Math.max(0.25, Math.min(1, fit));
  }, [sheet]);

  const sheetRenderW = sheet ? Math.round(sheet.width * sheetDisplayScale) : 0;
  const sheetRenderH = sheet ? Math.round(sheet.height * sheetDisplayScale) : 0;
  const activeError =
    alertMessage || (sliceGrid.error ? gridErrorMessage(sliceGrid.error, ui) : '');

  const PrevIcon = isRtl ? IconChevronRight : IconChevronLeft;
  const NextIcon = isRtl ? IconChevronLeft : IconChevronRight;

  return (
    <div className="stack">
      {/* Top KPI summary bar */}
      <div
        className="pair"
        style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem' }}
      >
        <div className="stat">
          <span className="meta">{ui.statSheetSize}</span>
          <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
            {sheet ? `${sheet.width} × ${sheet.height}${ui.pxUnit}` : '—'}
          </strong>
        </div>
        <div className="stat">
          <span className="meta">{ui.statGridSize}</span>
          <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
            {sliceGrid.cols > 0 ? `${sliceGrid.cols} × ${sliceGrid.rows}` : '—'}
          </strong>
        </div>
        <div className="stat">
          <span className="meta">{ui.statFrameSize}</span>
          <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
            {sliceGrid.cellWidth > 0
              ? `${sliceGrid.cellWidth} × ${sliceGrid.cellHeight}${ui.pxUnit}`
              : '—'}
          </strong>
        </div>
        <div className="stat">
          <span className="meta">{ui.statExportCount}</span>
          <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
            {`${includedFrames.length} / ${analyzedFrames.length}`}
            {skippedEmptyCount > 0 ? ` (${skippedEmptyCount} ${ui.statEmptySkipped})` : ''}
          </strong>
        </div>
        <div className="stat">
          <span className="meta">{ui.statTrimSavings}</span>
          <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
            {`${trimSavingsPct}%`}
          </strong>
        </div>
      </div>

      {activeError && (
        <div
          className="panel"
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            borderColor: 'var(--accent, #dc2626)',
          }}
        >
          <IconAlertTriangle size={18} aria-hidden />
          <span>{activeError}</span>
        </div>
      )}

      {/* Main workspace split */}
      <div className="split">
        {/* Left column: controls */}
        <div className="stack" style={{ minWidth: 0 }}>
          {/* Source sheet panel */}
          <section className="panel stack">
            <div className="row">
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconPhotoUp size={18} aria-hidden />
                {ui.sourceHeading}
              </strong>
              {sheet?.isDemo && (
                <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                  <IconSparkles size={14} aria-hidden />
                  {ui.demoBadge}
                </span>
              )}
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              style={{
                border: dragOver
                  ? '2px dashed #0d9488'
                  : '1.5px dashed currentColor',
                borderRadius: '10px',
                padding: '1rem',
                textAlign: 'center',
                cursor: 'pointer',
                opacity: dragOver ? 1 : 0.88,
                transition: 'border-color 120ms ease, opacity 120ms ease',
              }}
            >
              <IconUpload size={22} aria-hidden style={{ marginBottom: '0.35rem' }} />
              <div style={{ fontWeight: 600 }}>{ui.dropPrompt}</div>
              <div className="meta">{ui.dropHint}</div>
              {sheet && (
                <div className="meta" dir="ltr" style={{ marginTop: '0.35rem', fontVariantNumeric: 'tabular-nums' }}>
                  {`${sheet.name} · ${sheet.width}×${sheet.height}${ui.pxUnit}`}
                </div>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept={[...ACCEPTED_SHEET_MIMES, ...ACCEPTED_SHEET_EXTENSIONS].join(',')}
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                void handleFile(file);
                e.target.value = '';
              }}
            />

            <div className="actions">
              <button
                type="button"
                className="btn"
                onClick={() => fileInputRef.current?.click()}
              >
                <IconPhoto size={16} aria-hidden />
                {ui.uploadButton}
              </button>
              <button type="button" className="btn" onClick={handleLoadDemo}>
                <IconSparkles size={16} aria-hidden />
                {ui.reloadDemoButton}
              </button>
            </div>
          </section>

          {/* Slicing grid panel */}
          <section className="panel stack">
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconLayoutGrid size={18} aria-hidden />
              {ui.gridHeading}
            </strong>

            <div className="actions">
              <button
                type="button"
                className={`btn${settings.mode === 'grid' ? ' primary' : ''}`}
                aria-pressed={settings.mode === 'grid'}
                onClick={() => updateSetting('mode', 'grid')}
              >
                {ui.modeGrid}
              </button>
              <button
                type="button"
                className={`btn${settings.mode === 'size' ? ' primary' : ''}`}
                aria-pressed={settings.mode === 'size'}
                onClick={() => updateSetting('mode', 'size')}
              >
                {ui.modeSize}
              </button>
            </div>

            {settings.mode === 'grid' ? (
              <div className="pair">
                <label>
                  {ui.colsLabel}
                  <input
                    type="number"
                    min={1}
                    max={MAX_GRID_COUNT}
                    value={settings.cols}
                    onChange={(e) =>
                      updateSetting(
                        'cols',
                        clampInt(Number(e.target.value), 1, MAX_GRID_COUNT, 1),
                      )
                    }
                  />
                </label>
                <label>
                  {ui.rowsLabel}
                  <input
                    type="number"
                    min={1}
                    max={MAX_GRID_COUNT}
                    value={settings.rows}
                    onChange={(e) =>
                      updateSetting(
                        'rows',
                        clampInt(Number(e.target.value), 1, MAX_GRID_COUNT, 1),
                      )
                    }
                  />
                </label>
              </div>
            ) : (
              <div className="pair">
                <label>
                  {ui.frameWidthLabel}
                  <input
                    type="number"
                    min={1}
                    max={MAX_DIMENSION_PX}
                    value={settings.frameWidth}
                    onChange={(e) =>
                      updateSetting(
                        'frameWidth',
                        clampInt(Number(e.target.value), 1, MAX_DIMENSION_PX, 1),
                      )
                    }
                  />
                </label>
                <label>
                  {ui.frameHeightLabel}
                  <input
                    type="number"
                    min={1}
                    max={MAX_DIMENSION_PX}
                    value={settings.frameHeight}
                    onChange={(e) =>
                      updateSetting(
                        'frameHeight',
                        clampInt(Number(e.target.value), 1, MAX_DIMENSION_PX, 1),
                      )
                    }
                  />
                </label>
              </div>
            )}

            <div className="pair">
              <label>
                {ui.marginXLabel}
                <input
                  type="number"
                  min={0}
                  max={MAX_MARGIN_PX}
                  value={settings.marginX}
                  onChange={(e) =>
                    updateSetting(
                      'marginX',
                      clampInt(Number(e.target.value), 0, MAX_MARGIN_PX, 0),
                    )
                  }
                />
              </label>
              <label>
                {ui.marginYLabel}
                <input
                  type="number"
                  min={0}
                  max={MAX_MARGIN_PX}
                  value={settings.marginY}
                  onChange={(e) =>
                    updateSetting(
                      'marginY',
                      clampInt(Number(e.target.value), 0, MAX_MARGIN_PX, 0),
                    )
                  }
                />
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.spacingXLabel}
                <input
                  type="number"
                  min={0}
                  max={MAX_SPACING_PX}
                  value={settings.spacingX}
                  onChange={(e) =>
                    updateSetting(
                      'spacingX',
                      clampInt(Number(e.target.value), 0, MAX_SPACING_PX, 0),
                    )
                  }
                />
              </label>
              <label>
                {ui.spacingYLabel}
                <input
                  type="number"
                  min={0}
                  max={MAX_SPACING_PX}
                  value={settings.spacingY}
                  onChange={(e) =>
                    updateSetting(
                      'spacingY',
                      clampInt(Number(e.target.value), 0, MAX_SPACING_PX, 0),
                    )
                  }
                />
              </label>
            </div>

            {!sliceGrid.error && sliceGrid.cellWidth > 0 && (
              <div className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {settings.mode === 'grid'
                  ? `${ui.computedCellPrefix}: ${sliceGrid.cellWidth} × ${sliceGrid.cellHeight}${ui.pxUnit}`
                  : `${ui.computedGridPrefix}: ${sliceGrid.cols} × ${sliceGrid.rows}`}
                {(sliceGrid.remainderX > 0 || sliceGrid.remainderY > 0) &&
                  ` · ${ui.remainderNote}: ${sliceGrid.remainderX}${ui.pxUnit} / ${sliceGrid.remainderY}${ui.pxUnit}`}
              </div>
            )}

            {sliceGrid.truncated && (
              <div className="meta" style={{ color: '#b45309' }}>
                {ui.truncatedWarning}
              </div>
            )}
          </section>

          {/* Filtering & naming panel */}
          <section className="panel stack">
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconAdjustments size={18} aria-hidden />
              {ui.filterHeading}
            </strong>

            <label className="row" style={{ justifyContent: 'flex-start', gap: '0.6rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={settings.skipEmpty}
                onChange={(e) => updateSetting('skipEmpty', e.target.checked)}
              />
              <span>
                <strong>{ui.skipEmptyLabel}</strong>
                <span className="meta" style={{ display: 'block' }}>
                  {ui.skipEmptyHint}{' '}
                  {emptyFrameCount === 0
                    ? `(${ui.emptySummaryNone})`
                    : `(${emptyFrameCount} ${ui.emptySummaryFound})`}
                </span>
              </span>
            </label>

            <label className="row" style={{ justifyContent: 'flex-start', gap: '0.6rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={settings.trimTransparent}
                onChange={(e) => updateSetting('trimTransparent', e.target.checked)}
              />
              <span>
                <strong>{ui.trimTransparentLabel}</strong>
                <span className="meta" style={{ display: 'block' }}>
                  {ui.trimTransparentHint}
                </span>
              </span>
            </label>

            <Range
              label={ui.alphaThresholdLabel}
              value={settings.alphaThreshold}
              min={0}
              max={MAX_ALPHA_THRESHOLD}
              onChange={(val) => updateSetting('alphaThreshold', val)}
            />

            <div className="pair">
              <label>
                {ui.prefixLabel}
                <input
                  type="text"
                  maxLength={MAX_PREFIX_LENGTH}
                  value={settings.prefix}
                  placeholder={ui.prefixPlaceholder}
                  dir="ltr"
                  onChange={(e) => updateSetting('prefix', e.target.value)}
                />
              </label>
              <label>
                {ui.startIndexLabel}
                <select
                  value={settings.startIndex}
                  onChange={(e) =>
                    updateSetting('startIndex', Number(e.target.value) === 1 ? 1 : 0)
                  }
                >
                  <option value={0}>{ui.startIndexZero}</option>
                  <option value={1}>{ui.startIndexOne}</option>
                </select>
              </label>
            </div>

            <label>
              {ui.patternLabel}
              <input
                type="text"
                maxLength={MAX_PATTERN_LENGTH}
                value={settings.pattern}
                placeholder={ui.patternPlaceholder}
                dir="ltr"
                onChange={(e) => updateSetting('pattern', e.target.value)}
              />
            </label>
            <div className="actions">
              {PATTERN_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`btn${settings.pattern === preset ? ' primary' : ''}`}
                  dir="ltr"
                  style={{ fontFamily: 'monospace', fontSize: '0.82rem' }}
                  onClick={() => updateSetting('pattern', preset)}
                >
                  {preset}
                </button>
              ))}
            </div>
            <div className="meta" dir="ltr">
              {ui.patternHint}
            </div>

            <label className="row" style={{ justifyContent: 'flex-start', gap: '0.6rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={settings.includeAtlasJson}
                onChange={(e) => updateSetting('includeAtlasJson', e.target.checked)}
              />
              <span>{ui.includeAtlasLabel}</span>
            </label>
          </section>

          {/* Export panel */}
          <section className="panel stack">
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconStack2 size={18} aria-hidden />
              {ui.exportHeading}
            </strong>

            <div className="actions">
              <button
                type="button"
                className="btn primary"
                disabled={packaging || includedFrames.length === 0}
                onClick={() => void handleDownloadZip()}
              >
                <IconDownload size={18} aria-hidden />
                {packaging ? ui.packagingStatus : ui.downloadZipButton}
              </button>
              <button
                type="button"
                className="btn"
                disabled={!atlasJson}
                onClick={handleDownloadAtlas}
              >
                <IconFileCode size={17} aria-hidden />
                {ui.downloadAtlasButton}
              </button>
              <button type="button" className="btn" onClick={handleReset}>
                <IconRefresh size={16} aria-hidden />
                {ui.resetButton}
              </button>
            </div>

            {lastExportInfo && (
              <div
                className="meta"
                aria-live="polite"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontVariantNumeric: 'tabular-nums' }}
              >
                <IconCheck size={15} aria-hidden />
                {`${ui.exportReadyPrefix}: ${lastExportInfo.filename} · ${lastExportInfo.fileCount} ${ui.exportFramesUnit} · ${formatByteSize(lastExportInfo.sizeBytes)}`}
              </div>
            )}

            <div className="meta">{ui.privacyNote}</div>
          </section>
        </div>

        {/* Right column: visual sheet overlay + live animation player + frames gallery */}
        <div className="stack" style={{ minWidth: 0 }}>
          {/* Interactive sprite sheet grid overlay */}
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconScissors size={18} aria-hidden />
                {ui.sheetHeading}
              </strong>
              <div className="actions">
                <span className="meta">{ui.bgLabel}</span>
                {(['checker', 'light', 'dark'] as const).map((bg) => (
                  <button
                    key={bg}
                    type="button"
                    className={`btn${previewBg === bg ? ' primary' : ''}`}
                    aria-pressed={previewBg === bg}
                    onClick={() => setPreviewBg(bg)}
                  >
                    {bg === 'checker' ? ui.bgChecker : bg === 'light' ? ui.bgLight : ui.bgDark}
                  </button>
                ))}
              </div>
            </div>

            <div className="meta">{ui.sheetOverlayHint}</div>

            <div
              className="table-scroll"
              style={{
                borderRadius: '10px',
                padding: '0.85rem',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                minHeight: '140px',
                ...getBackdropStyle(previewBg),
              }}
            >
              {sheet && (
                <div
                  style={{
                    position: 'relative',
                    width: `${sheetRenderW}px`,
                    height: `${sheetRenderH}px`,
                    flexShrink: 0,
                  }}
                >
                  <img
                    src={sheet.dataUrl}
                    alt={ui.sheetAria}
                    width={sheetRenderW}
                    height={sheetRenderH}
                    draggable={false}
                    style={{
                      display: 'block',
                      width: `${sheetRenderW}px`,
                      height: `${sheetRenderH}px`,
                      imageRendering: 'pixelated',
                    }}
                  />
                  <svg
                    role="group"
                    aria-label={ui.sheetAria}
                    viewBox={`0 0 ${sheet.width} ${sheet.height}`}
                    width={sheetRenderW}
                    height={sheetRenderH}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      width: '100%',
                      height: '100%',
                      pointerEvents: 'auto',
                    }}
                  >
                    {analyzedFrames.map((frame) => {
                      const isActive = activeFrame?.rect.id === frame.rect.id;
                      const stroke = isActive
                        ? '#f59e0b'
                        : frame.included
                          ? '#0d9488'
                          : frame.skippedEmpty
                            ? '#94a3b8'
                            : '#ef4444';
                      const fill = frame.included
                        ? isActive
                          ? 'rgba(245, 158, 11, 0.14)'
                          : 'rgba(13, 148, 136, 0.06)'
                        : 'rgba(15, 23, 42, 0.45)';
                      const strokeWidth = Math.max(0.4, 1.4 / Math.max(0.5, sheetDisplayScale));
                      const fontSize = Math.max(
                        4,
                        Math.min(10, Math.min(frame.rect.w, frame.rect.h) * 0.28),
                      );
                      return (
                        <g
                          key={frame.rect.id}
                          role="button"
                          tabIndex={0}
                          aria-label={`${ui.toggleFrameAria} #${frame.rect.index + settings.startIndex}`}
                          aria-pressed={frame.included}
                          style={{ cursor: 'pointer' }}
                          onClick={() => toggleFrameIncluded(frame.rect.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              toggleFrameIncluded(frame.rect.id);
                            }
                          }}
                        >
                          <rect
                            x={frame.rect.x}
                            y={frame.rect.y}
                            width={frame.rect.w}
                            height={frame.rect.h}
                            fill={fill}
                            stroke={stroke}
                            strokeWidth={strokeWidth}
                            strokeDasharray={frame.skippedEmpty ? `${strokeWidth * 2} ${strokeWidth * 1.5}` : undefined}
                          />
                          <text
                            x={frame.rect.x + strokeWidth * 1.4}
                            y={frame.rect.y + fontSize + strokeWidth * 0.6}
                            fontSize={fontSize}
                            fontWeight={700}
                            fill={stroke}
                            style={{ fontVariantNumeric: 'tabular-nums', userSelect: 'none' }}
                          >
                            {frame.rect.index + settings.startIndex}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              )}
            </div>

            <div className="actions meta" style={{ gap: '0.9rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ width: 10, height: 10, border: '2px solid #0d9488', display: 'inline-block' }} />
                {ui.legendIncluded}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ width: 10, height: 10, border: '2px solid #ef4444', display: 'inline-block' }} />
                {ui.legendExcluded}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ width: 10, height: 10, border: '2px dashed #94a3b8', display: 'inline-block' }} />
                {ui.legendEmpty}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ width: 10, height: 10, border: '2px solid #f59e0b', display: 'inline-block' }} />
                {ui.legendActive}
              </span>
            </div>
          </section>

          {/* Live animation preview player */}
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconEye size={18} aria-hidden />
                {ui.playerHeading}
              </strong>
              {activeFrame && (
                <span className="meta" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {`${ui.playerFramePrefix} ${activeFrame.rect.index + settings.startIndex} · ${activeFrame.filename} · ${activeFrame.trim.w}×${activeFrame.trim.h}${ui.pxUnit}`}
                </span>
              )}
            </div>

            <div
              style={{
                borderRadius: '10px',
                padding: '1.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: '176px',
                overflow: 'auto',
                ...getBackdropStyle(previewBg),
              }}
            >
              {activeFrame ? (
                <canvas
                  ref={playerCanvasRef}
                  aria-label={ui.playerCanvasAria}
                  style={{
                    width: `${Math.min(320, Math.max(24, activeFrame.rect.w * previewScale))}px`,
                    height: `${Math.min(320, Math.max(24, activeFrame.rect.h * previewScale))}px`,
                    objectFit: 'contain',
                    imageRendering: 'pixelated',
                  }}
                />
              ) : (
                <span className="meta">{ui.playerEmpty}</span>
              )}
            </div>

            <div className="actions" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  aria-label={ui.prevFrameAria}
                  disabled={playbackSequence.length === 0}
                  onClick={() => {
                    setPlaying(false);
                    setPlayStep((prev) =>
                      playbackSequence.length === 0
                        ? 0
                        : (prev - 1 + playbackSequence.length) % playbackSequence.length,
                    );
                  }}
                >
                  <PrevIcon size={17} aria-hidden />
                </button>
                <button
                  type="button"
                  className="btn primary"
                  disabled={playbackSequence.length === 0}
                  onClick={() => setPlaying((p) => !p)}
                >
                  {playing ? <IconPlayerPause size={17} aria-hidden /> : <IconPlayerPlay size={17} aria-hidden />}
                  {playing ? ui.pauseButton : ui.playButton}
                </button>
                <button
                  type="button"
                  className="btn"
                  aria-label={ui.nextFrameAria}
                  disabled={playbackSequence.length === 0}
                  onClick={() => {
                    setPlaying(false);
                    setPlayStep((prev) =>
                      playbackSequence.length === 0 ? 0 : (prev + 1) % playbackSequence.length,
                    );
                  }}
                >
                  <NextIcon size={17} aria-hidden />
                </button>
              </div>

              <div className="actions" role="group" aria-label={ui.playbackModeLabel}>
                <span className="meta">{ui.playbackModeLabel}</span>
                <button
                  type="button"
                  className={`btn${playbackMode === 'loop' ? ' primary' : ''}`}
                  aria-pressed={playbackMode === 'loop'}
                  onClick={() => {
                    setPlaybackMode('loop');
                    setPlayStep(0);
                  }}
                >
                  {ui.modeLoop}
                </button>
                <button
                  type="button"
                  className={`btn${playbackMode === 'pingpong' ? ' primary' : ''}`}
                  aria-pressed={playbackMode === 'pingpong'}
                  onClick={() => {
                    setPlaybackMode('pingpong');
                    setPlayStep(0);
                  }}
                >
                  {ui.modePingPong}
                </button>
              </div>
            </div>

            <div className="pair" style={{ alignItems: 'center' }}>
              <Range
                label={ui.fpsLabel}
                value={fps}
                min={MIN_FPS}
                max={MAX_FPS}
                unit={ui.fpsUnit}
                onChange={setFps}
              />
              <div className="stack" style={{ gap: '0.35rem' }}>
                <span className="meta">{ui.scaleLabel}</span>
                <div className="actions">
                  {PREVIEW_SCALES.map((scale) => (
                    <button
                      key={scale}
                      type="button"
                      className={`btn${previewScale === scale ? ' primary' : ''}`}
                      aria-pressed={previewScale === scale}
                      onClick={() => setPreviewScale(scale)}
                    >
                      {`${scale}×`}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Sliced frame thumbnail gallery */}
      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconLayoutGrid size={18} aria-hidden />
            {`${ui.galleryHeading} (${includedFrames.length}/${analyzedFrames.length})`}
          </strong>
          <div className="actions">
            <button type="button" className="btn" onClick={handleSelectAll}>
              {ui.selectAllButton}
            </button>
            <button type="button" className="btn" onClick={handleSelectNone}>
              {ui.deselectAllButton}
            </button>
          </div>
        </div>

        {analyzedFrames.length === 0 ? (
          <div className="meta">{ui.galleryEmpty}</div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
              gap: '0.75rem',
            }}
          >
            {analyzedFrames.map((frame) => {
              const isPlaying = activeFrame?.rect.id === frame.rect.id;
              const useTrim = settings.trimTransparent && !frame.trim.empty && frame.trim.trimmed;
              const statusLabel = frame.skippedEmpty
                ? ui.badgeEmpty
                : frame.excludedByUser
                  ? ui.badgeExcluded
                  : useTrim
                    ? ui.badgeTrimmed
                    : ui.badgeReady;

              return (
                <div
                  key={frame.rect.id}
                  style={{
                    border: isPlaying
                      ? '2px solid #f59e0b'
                      : frame.included
                        ? '1px solid var(--border, #cbd5e1)'
                        : '1px dashed var(--border, #94a3b8)',
                    borderRadius: '10px',
                    padding: '0.6rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.45rem',
                    opacity: frame.included ? 1 : 0.62,
                    minWidth: 0,
                  }}
                >
                  <div
                    style={{
                      height: '88px',
                      borderRadius: '8px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      overflow: 'hidden',
                      ...getBackdropStyle(previewBg),
                    }}
                  >
                    <img
                      src={frame.thumbUrl}
                      alt={frame.filename}
                      draggable={false}
                      style={{
                        maxWidth: '92%',
                        maxHeight: '92%',
                        width: 'auto',
                        height: 'auto',
                        minWidth: '40%',
                        objectFit: 'contain',
                        imageRendering: 'pixelated',
                      }}
                    />
                  </div>

                  <label
                    className="row"
                    style={{ justifyContent: 'flex-start', gap: '0.4rem', cursor: 'pointer', minWidth: 0 }}
                  >
                    <input
                      type="checkbox"
                      checked={frame.included}
                      aria-label={`${ui.toggleFrameAria} ${frame.filename}`}
                      onChange={() => toggleFrameIncluded(frame.rect.id)}
                    />
                    <span
                      dir="ltr"
                      style={{
                        fontFamily: 'monospace',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {frame.filename}
                    </span>
                  </label>

                  <div className="meta" dir="ltr" style={{ fontSize: '0.75rem', fontVariantNumeric: 'tabular-nums' }}>
                    {`r${frame.rect.row} c${frame.rect.col} · (${frame.rect.x},${frame.rect.y})`}
                    <br />
                    {useTrim
                      ? `${frame.rect.w}×${frame.rect.h} → ${frame.trim.w}×${frame.trim.h}${ui.pxUnit}`
                      : `${frame.rect.w}×${frame.rect.h}${ui.pxUnit}`}
                  </div>

                  <div className="row" style={{ marginTop: 'auto', gap: '0.35rem' }}>
                    <span className="meta" style={{ fontSize: '0.74rem', fontWeight: 600 }}>
                      {statusLabel}
                    </span>
                    <button
                      type="button"
                      className="btn"
                      aria-label={`${ui.downloadFrameAria}: ${frame.filename}`}
                      disabled={frame.trim.empty}
                      style={{ padding: '0.25rem 0.5rem', fontSize: '0.76rem' }}
                      onClick={() => void handleDownloadSingleFrame(frame)}
                    >
                      <IconDownload size={14} aria-hidden />
                      {ui.downloadFrameButton}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Live atlas.json manifest preview */}
      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconCode size={18} aria-hidden />
            {ui.atlasHeading}
          </strong>
          <div className="actions">
            <Copy text={atlasJson} common={common} />
            <button
              type="button"
              className="btn"
              disabled={!atlasJson}
              onClick={handleDownloadAtlas}
            >
              <IconDownload size={16} aria-hidden />
              {ui.downloadAtlasButton}
            </button>
          </div>
        </div>
        <div className="meta">{ui.atlasHint}</div>
        <pre
          className="output"
          dir="ltr"
          style={{
            maxHeight: '280px',
            overflow: 'auto',
            margin: 0,
            fontSize: '0.78rem',
            lineHeight: 1.45,
          }}
        >
          {atlasJson}
        </pre>
      </section>
    </div>
  );
}
