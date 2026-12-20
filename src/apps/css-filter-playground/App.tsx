import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  IconDownload,
  IconPhoto,
  IconRestore,
  IconUpload,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DROP_SHADOW_BOUNDS,
  FILTER_MODES,
  FILTER_SPECS,
  OUTPUT_TABS,
  PRESETS,
  SPLIT_DEFAULT,
  SPLIT_MAX,
  SPLIT_MIN,
  buildCssDeclaration,
  buildFilterValue,
  buildOutputForTab,
  clampNumber,
  cloneFilterState,
  createDefaultPreset,
  createNeutralState,
  formatNumberCompact,
  getDropShadowPadding,
  getFilterStats,
  isDropShadowActive,
  isValidColorString,
  normalizeHex6,
  parseFilterCss,
  type FilterMode,
  type FilterPreset,
  type FilterState,
  type NumericFilterKey,
  type OutputTab,
  type ParseErrorCode,
  type PresetId,
} from './filters';

const SAMPLE_WIDTH = 1200;
const SAMPLE_HEIGHT = 750;
const MAX_FILE_BYTES = 15 * 1024 * 1024;
const MAX_EXPORT_SIDE = 3840;

const OUTPUT_TAB_LABEL_KEYS: Record<OutputTab, string> = {
  css: 'tabCss',
  tailwind: 'tabTailwind',
  html: 'tabHtml',
};

const PARSE_ERROR_KEYS: Record<ParseErrorCode, string> = {
  empty: 'errorImportEmpty',
  'no-functions': 'errorImportNoFunctions',
  'unknown-function': 'errorImportUnknownFunction',
  'invalid-value': 'errorImportInvalidValue',
};

function drawSampleLandscape(canvas: HTMLCanvasElement) {
  canvas.width = SAMPLE_WIDTH;
  canvas.height = SAMPLE_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = SAMPLE_WIDTH;
  const h = SAMPLE_HEIGHT;
  const horizon = h * 0.59;

  // 1. Layered sunrise sky
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#172554');
  sky.addColorStop(0.28, '#3b2f63');
  sky.addColorStop(0.55, '#a84f67');
  sky.addColorStop(0.78, '#eb8258');
  sky.addColorStop(1, '#fde68a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon + 4);

  // Subtle high cloud bands
  ctx.save();
  const drawCloud = (cx: number, cy: number, rx: number, ry: number, alpha: number) => {
    const cg = ctx.createRadialGradient(cx, cy, ry * 0.1, cx, cy, rx);
    cg.addColorStop(0, `rgba(255, 240, 214, ${alpha})`);
    cg.addColorStop(1, 'rgba(255, 210, 180, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  drawCloud(w * 0.24, h * 0.21, 210, 26, 0.24);
  drawCloud(w * 0.72, h * 0.17, 260, 30, 0.2);
  drawCloud(w * 0.48, h * 0.34, 300, 34, 0.26);
  drawCloud(w * 0.85, h * 0.31, 180, 22, 0.22);
  ctx.restore();

  // 2. Sun disc & atmospheric halo
  const sunX = w * 0.62;
  const sunY = h * 0.44;
  const halo = ctx.createRadialGradient(sunX, sunY, 20, sunX, sunY, 320);
  halo.addColorStop(0, 'rgba(255, 250, 220, 0.96)');
  halo.addColorStop(0.16, 'rgba(254, 215, 130, 0.72)');
  halo.addColorStop(0.45, 'rgba(249, 115, 82, 0.28)');
  halo.addColorStop(1, 'rgba(249, 115, 82, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, horizon + 10);

  ctx.fillStyle = '#fffbeb';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 54, 0, Math.PI * 2);
  ctx.fill();

  // 3. Distant atmospheric mountain range
  const drawRidge = (
    points: readonly (readonly [number, number])[],
    topColor: string,
    bottomColor: string,
  ) => {
    const grad = ctx.createLinearGradient(0, h * 0.3, 0, horizon + 10);
    grad.addColorStop(0, topColor);
    grad.addColorStop(1, bottomColor);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, horizon + 4);
    for (const [px, py] of points) {
      ctx.lineTo(px * w, py * h);
    }
    ctx.lineTo(w, horizon + 4);
    ctx.closePath();
    ctx.fill();
  };

  drawRidge(
    [
      [0, 0.47],
      [0.09, 0.41],
      [0.18, 0.45],
      [0.28, 0.35],
      [0.39, 0.44],
      [0.5, 0.39],
      [0.59, 0.48],
      [0.72, 0.42],
      [0.83, 0.36],
      [0.93, 0.44],
      [1, 0.4],
    ],
    '#6b4e71',
    '#4c3a5e',
  );

  // Mid mountain ridge with sunlit rim
  drawRidge(
    [
      [0, 0.54],
      [0.12, 0.45],
      [0.22, 0.49],
      [0.34, 0.4],
      [0.46, 0.51],
      [0.56, 0.55],
      [0.68, 0.49],
      [0.79, 0.42],
      [0.89, 0.48],
      [1, 0.44],
    ],
    '#3e3352',
    '#23243b',
  );

  // Subtle sunlit snow cap / ridge highlights on peak 1 & peak 2
  ctx.fillStyle = 'rgba(253, 212, 146, 0.34)';
  ctx.beginPath();
  ctx.moveTo(0.34 * w, 0.4 * h);
  ctx.lineTo(0.41 * w, 0.465 * h);
  ctx.lineTo(0.365 * w, 0.462 * h);
  ctx.lineTo(0.34 * w, 0.43 * h);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0.79 * w, 0.42 * h);
  ctx.lineTo(0.84 * w, 0.46 * h);
  ctx.lineTo(0.77 * w, 0.46 * h);
  ctx.closePath();
  ctx.fill();

  // 4. Calm lake reflection
  const water = ctx.createLinearGradient(0, horizon, 0, h);
  water.addColorStop(0, '#c07169');
  water.addColorStop(0.24, '#5a4364');
  water.addColorStop(0.58, '#23314d');
  water.addColorStop(1, '#0f172a');
  ctx.fillStyle = water;
  ctx.fillRect(0, horizon, w, h - horizon);

  // Reflected sun column shimmer
  const shimmerGrad = ctx.createLinearGradient(sunX, horizon, sunX, h * 0.94);
  shimmerGrad.addColorStop(0, 'rgba(255, 240, 190, 0.85)');
  shimmerGrad.addColorStop(0.4, 'rgba(251, 146, 60, 0.45)');
  shimmerGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');
  ctx.fillStyle = shimmerGrad;
  for (let i = 0; i < 34; i += 1) {
    const t = i / 34;
    const ry = horizon + 4 + t * (h * 0.36);
    const halfW = 48 * (1 - t * 0.35) + Math.sin(i * 1.9) * 28;
    const barH = 2 + t * 3.5;
    ctx.globalAlpha = 0.72 * (1 - t * 0.72);
    ctx.fillRect(sunX - halfW, ry, halfW * 2, barH);
  }
  ctx.globalAlpha = 1;

  // Fine water horizontal ripples
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  for (let i = 0; i < 22; i += 1) {
    const y = horizon + 14 + i * 13;
    const rx = ((i * 197) % (w - 180)) + 20;
    const rw = 80 + ((i * 53) % 140);
    ctx.fillRect(rx, y, rw, 1.5);
  }

  // 5. Left foreground pine-topped headland
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, horizon - 12);
  ctx.lineTo(w * 0.14, horizon - 4);
  ctx.lineTo(w * 0.25, horizon + 16);
  ctx.lineTo(w * 0.31, horizon + 34);
  ctx.lineTo(0, horizon + 36);
  ctx.closePath();
  ctx.fill();

  const drawPine = (px: number, baseY: number, height: number, spread: number) => {
    ctx.fillStyle = '#0b1220';
    ctx.beginPath();
    ctx.moveTo(px, baseY - height);
    ctx.lineTo(px + spread, baseY);
    ctx.lineTo(px - spread, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(px, baseY - height * 0.72);
    ctx.lineTo(px + spread * 1.25, baseY + height * 0.08);
    ctx.lineTo(px - spread * 1.25, baseY + height * 0.08);
    ctx.closePath();
    ctx.fill();
  };
  drawPine(w * 0.04, horizon - 6, 62, 16);
  drawPine(w * 0.08, horizon - 2, 48, 13);
  drawPine(w * 0.12, horizon + 2, 56, 15);
  drawPine(w * 0.165, horizon + 8, 38, 11);

  // 6. Crisp modernist architectural pavilion on the left pier
  const pierY = h * 0.71;
  ctx.fillStyle = '#111827';
  ctx.fillRect(w * 0.05, pierY, w * 0.38, h * 0.045);

  // Cantilevered roof deck
  ctx.fillStyle = '#0b1120';
  ctx.fillRect(w * 0.07, h * 0.565, w * 0.34, 16);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(w * 0.07, h * 0.565 + 16, w * 0.34, 3);

  // Warm illuminated interior glass room
  const roomGrad = ctx.createLinearGradient(w * 0.1, h * 0.585, w * 0.34, pierY);
  roomGrad.addColorStop(0, '#fef3c7');
  roomGrad.addColorStop(0.55, '#fbbf24');
  roomGrad.addColorStop(1, '#d97706');
  ctx.fillStyle = roomGrad;
  ctx.fillRect(w * 0.1, h * 0.585, w * 0.25, pierY - h * 0.585);

  // Architectural mullions & vertical columns
  ctx.fillStyle = '#0f172a';
  const cols = [0.1, 0.16, 0.23, 0.3, 0.35];
  for (const cx of cols) {
    ctx.fillRect(cx * w, h * 0.585, 8, pierY - h * 0.585);
  }
  ctx.fillRect(w * 0.385, h * 0.585, 10, pierY - h * 0.585);

  // Soft warm reflection of pavilion window on lake
  const winRefl = ctx.createLinearGradient(0, pierY + h * 0.045, 0, h * 0.94);
  winRefl.addColorStop(0, 'rgba(251, 191, 36, 0.42)');
  winRefl.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = winRefl;
  ctx.fillRect(w * 0.11, pierY + h * 0.045, w * 0.23, h * 0.19);

  // Geometric floating brass/white sphere sculpture on terrace edge
  const orbGrad = ctx.createRadialGradient(w * 0.4, h * 0.675, 4, w * 0.405, h * 0.682, 22);
  orbGrad.addColorStop(0, '#ffffff');
  orbGrad.addColorStop(0.45, '#fde68a');
  orbGrad.addColorStop(1, '#9a3412');
  ctx.fillStyle = orbGrad;
  ctx.beginPath();
  ctx.arc(w * 0.405, h * 0.682, 20, 0, Math.PI * 2);
  ctx.fill();

  // 7. Color-grading calibration swatch bar (bottom right corner)
  const swatches = [
    '#ffffff',
    '#94a3b8',
    '#1e293b',
    '#ef4444',
    '#f59e0b',
    '#10b981',
    '#06b6d4',
    '#3b82f6',
  ];
  const sw = 24;
  const sh = 14;
  const gap = 4;
  const totalW = swatches.length * sw + (swatches.length - 1) * gap;
  const startX = w - totalW - 22;
  const startY = h - sh - 20;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.62)';
  ctx.beginPath();
  ctx.roundRect(startX - 8, startY - 8, totalW + 16, sh + 16, 8);
  ctx.fill();

  swatches.forEach((hex, idx) => {
    ctx.fillStyle = hex;
    ctx.beginPath();
    ctx.roundRect(startX + idx * (sw + gap), startY, sw, sh, 3);
    ctx.fill();
  });
}

function getNumericUnit(key: NumericFilterKey): string {
  const spec = FILTER_SPECS.find((item) => item.key === key);
  return spec ? spec.unit : '';
}

export default function App({ lang, ui, common }: AppProps) {
  const defaultPreset = createDefaultPreset();

  const [mode, setMode] = useState<FilterMode>(defaultPreset.mode);
  const [filterState, setFilterState] = useState<FilterState>(() =>
    cloneFilterState(defaultPreset.state),
  );
  const [activePresetId, setActivePresetId] = useState<PresetId | null>(defaultPreset.id);
  const [outputTab, setOutputTab] = useState<OutputTab>('css');
  const [verboseCss, setVerboseCss] = useState(false);
  const [splitPercent, setSplitPercent] = useState<number>(SPLIT_DEFAULT);

  const [shadowColorInput, setShadowColorInput] = useState<string>(
    defaultPreset.state.dropShadow.color,
  );
  const [importInput, setImportInput] = useState('');
  const [importError, setImportError] = useState<ParseErrorCode | null>(null);
  const [importStatus, setImportStatus] = useState<{ count: number } | null>(null);

  const [sampleDataUrl, setSampleDataUrl] = useState<string>('');
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const [uploadedName, setUploadedName] = useState<string | null>(null);
  const [mediaErrorKey, setMediaErrorKey] = useState<string | null>(null);
  const [draggingSplit, setDraggingSplit] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Build built-in procedural landscape once on mount
  useEffect(() => {
    const canvas = document.createElement('canvas');
    drawSampleLandscape(canvas);
    setSampleDataUrl(canvas.toDataURL('image/png'));
  }, []);

  // Revoke custom object URLs cleanly on change or unmount
  useEffect(() => {
    return () => {
      if (uploadedUrl) {
        URL.revokeObjectURL(uploadedUrl);
      }
    };
  }, [uploadedUrl]);

  const activeImageUrl = uploadedUrl || sampleDataUrl;
  const shadowColorValid = isValidColorString(shadowColorInput);
  const cssValue = buildFilterValue(filterState, { verbose: verboseCss });
  const liveCssValue = buildFilterValue(filterState, { verbose: false });
  const cssDeclaration = buildCssDeclaration(filterState, mode, { verbose: verboseCss });
  const outputText = buildOutputForTab(filterState, mode, outputTab, { verbose: verboseCss });
  const stats = getFilterStats(filterState, mode, splitPercent, { verbose: verboseCss });
  const shadowActiveInFilter = mode === 'filter' && isDropShadowActive(filterState.dropShadow);
  const shadowPadding = shadowActiveInFilter ? getDropShadowPadding(filterState.dropShadow) : 0;

  function applyPreset(preset: FilterPreset) {
    setActivePresetId(preset.id);
    setMode(preset.mode);
    const next = cloneFilterState(preset.state);
    setFilterState(next);
    setShadowColorInput(next.dropShadow.color);
    setImportError(null);
    setImportStatus(null);
  }

  function updateNumericFilter(key: NumericFilterKey, patch: { enabled?: boolean; value?: number }) {
    setActivePresetId(null);
    setFilterState((prev) => ({
      ...prev,
      [key]: {
        enabled: patch.enabled ?? prev[key].enabled,
        value: patch.value ?? prev[key].value,
      },
    }));
  }

  function resetSingleNumeric(key: NumericFilterKey) {
    const spec = FILTER_SPECS.find((item) => item.key === key);
    if (!spec) return;
    setActivePresetId(null);
    setFilterState((prev) => ({
      ...prev,
      [key]: { enabled: true, value: spec.defaultValue },
    }));
  }

  function updateDropShadow(
    patch: Partial<{
      enabled: boolean;
      offsetX: number;
      offsetY: number;
      blur: number;
      color: string;
    }>,
  ) {
    setActivePresetId(null);
    setFilterState((prev) => ({
      ...prev,
      dropShadow: { ...prev.dropShadow, ...patch },
    }));
  }

  function resetDropShadow() {
    setActivePresetId(null);
    setShadowColorInput(DROP_SHADOW_BOUNDS.defaultColor);
    setFilterState((prev) => ({
      ...prev,
      dropShadow: {
        enabled: false,
        offsetX: DROP_SHADOW_BOUNDS.offsetX.defaultValue,
        offsetY: DROP_SHADOW_BOUNDS.offsetY.defaultValue,
        blur: DROP_SHADOW_BOUNDS.blur.defaultValue,
        color: DROP_SHADOW_BOUNDS.defaultColor,
      },
    }));
  }

  function handleShadowColorText(raw: string) {
    setShadowColorInput(raw);
    if (isValidColorString(raw)) {
      updateDropShadow({ color: raw.trim() });
    }
  }

  function handleShadowColorPicker(raw: string) {
    const hex = normalizeHex6(raw, filterState.dropShadow.color);
    setShadowColorInput(hex);
    updateDropShadow({ color: hex });
  }

  function handleLoadCss() {
    const result = parseFilterCss(importInput);
    if (!result.ok) {
      setImportError(result.error);
      setImportStatus(null);
      return;
    }
    setImportError(null);
    setImportStatus({ count: result.value.parsedCount });
    setActivePresetId(null);
    setFilterState(cloneFilterState(result.value.state));
    setShadowColorInput(result.value.state.dropShadow.color);
    if (result.value.mode) {
      setMode(result.value.mode);
    }
  }

  function handleResetAll() {
    setActivePresetId('original');
    setMode('filter');
    const neutral = createNeutralState();
    setFilterState(neutral);
    setShadowColorInput(neutral.dropShadow.color);
    setSplitPercent(SPLIT_DEFAULT);
    setImportError(null);
    setImportStatus(null);
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setMediaErrorKey('errorFileType');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setMediaErrorKey('errorFileSize');
      return;
    }

    setMediaErrorKey(null);
    const nextUrl = URL.createObjectURL(file);
    setUploadedUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return nextUrl;
    });
    setUploadedName(file.name.replace(/\.[^.]+$/, ''));
  }

  function handleUseSample() {
    setMediaErrorKey(null);
    setUploadedUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setUploadedName(null);
  }

  function updateSplitFromClientX(clientX: number) {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplitPercent(Math.round(clampNumber(pct, SPLIT_MIN, SPLIT_MAX)));
  }

  function handleStagePointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingSplit(true);
    updateSplitFromClientX(e.clientX);
  }

  function handleStagePointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (!draggingSplit) return;
    updateSplitFromClientX(e.clientX);
  }

  function handleStagePointerUp(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDraggingSplit(false);
  }

  function handleExportPng() {
    if (!activeImageUrl) return;
    setMediaErrorKey(null);

    const img = new Image();
    img.onload = () => {
      const naturalW = img.naturalWidth || SAMPLE_WIDTH;
      const naturalH = img.naturalHeight || SAMPLE_HEIGHT;
      const longest = Math.max(naturalW, naturalH);
      const scale = longest > MAX_EXPORT_SIDE ? MAX_EXPORT_SIDE / longest : 1;
      const drawW = Math.max(1, Math.round(naturalW * scale));
      const drawH = Math.max(1, Math.round(naturalH * scale));
      const pad =
        mode === 'filter' && isDropShadowActive(filterState.dropShadow)
          ? Math.round(getDropShadowPadding(filterState.dropShadow) * 2)
          : 0;

      const canvas = document.createElement('canvas');
      canvas.width = drawW + pad * 2;
      canvas.height = drawH + pad * 2;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setMediaErrorKey('errorExportFailed');
        return;
      }

      if (mode === 'filter') {
        ctx.filter = liveCssValue === 'none' ? 'none' : liveCssValue;
        ctx.drawImage(img, pad, pad, drawW, drawH);
      } else {
        // Export crisp background with frosted glass card centered
        ctx.drawImage(img, 0, 0, drawW, drawH);
        const cardW = Math.round(drawW * 0.62);
        const cardH = Math.round(drawH * 0.42);
        const cardX = Math.round((drawW - cardW) / 2);
        const cardY = Math.round((drawH - cardH) / 2);
        const radius = Math.max(12, Math.round(Math.min(cardW, cardH) * 0.08));

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(cardX, cardY, cardW, cardH, radius);
        ctx.clip();
        ctx.filter = liveCssValue === 'none' ? 'none' : liveCssValue;
        ctx.drawImage(img, 0, 0, drawW, drawH);
        ctx.filter = 'none';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.fillRect(cardX, cardY, cardW, cardH);
        ctx.restore();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
        ctx.lineWidth = Math.max(1.5, Math.round(drawW / 600));
        ctx.beginPath();
        ctx.roundRect(cardX, cardY, cardW, cardH, radius);
        ctx.stroke();
      }

      canvas.toBlob((blob) => {
        if (!blob) {
          setMediaErrorKey('errorExportFailed');
          return;
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const baseName = uploadedName ? `${uploadedName}-filtered` : 'css-filter-preview';
        a.href = url;
        a.download = `${baseName}.png`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
      }, 'image/png');
    };
    img.onerror = () => {
      setMediaErrorKey('errorExportFailed');
    };
    img.src = activeImageUrl;
  }

  return (
    <div className="split">
      <div className="stack">
        {/* Mode Switch */}
        <div className="panel stack">
          <strong className="meta">{ui.modeGroup}</strong>
          <div className="actions">
            {FILTER_MODES.map((item) => (
              <button
                key={item}
                type="button"
                className={mode === item ? 'btn primary' : 'btn'}
                aria-pressed={mode === item}
                dir="ltr"
                onClick={() => setMode(item)}
              >
                {item === 'filter' ? ui.modeFilter : ui.modeBackdrop}
              </button>
            ))}
          </div>
        </div>

        {/* 10 Curated Presets */}
        <div className="panel stack">
          <strong className="meta">{ui.presetsGroup}</strong>
          <div className="actions">
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={activePresetId === preset.id ? 'btn primary' : 'btn'}
                aria-pressed={activePresetId === preset.id}
                onClick={() => applyPreset(preset)}
              >
                {ui[preset.labelKey]}
              </button>
            ))}
          </div>
        </div>

        {/* All 10 CSS Filter Controls */}
        <div className="panel stack">
          <div className="row">
            <strong className="meta">{ui.filtersGroup}</strong>
            <button type="button" className="btn" onClick={handleResetAll}>
              <IconRestore size={16} aria-hidden />
              {ui.resetAll}
            </button>
          </div>

          <div className="stack" style={{ gap: 10 }}>
            {FILTER_SPECS.map((spec) => {
              const entry = filterState[spec.key];
              const isModified = entry.enabled && entry.value !== spec.defaultValue;
              const unit = getNumericUnit(spec.key);
              const label = ui[spec.labelKey];

              return (
                <div
                  key={spec.key}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 10,
                    border: isModified
                      ? '1px solid var(--accent, #2563eb)'
                      : '1px solid var(--line, rgba(148, 163, 184, 0.28))',
                    opacity: entry.enabled ? 1 : 0.62,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                        margin: 0,
                        fontWeight: 600,
                        fontSize: 13,
                        cursor: 'pointer',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={entry.enabled}
                        aria-label={`${label} ${ui.enableFilterSuffix}`}
                        onChange={(e) =>
                          updateNumericFilter(spec.key, { enabled: e.target.checked })
                        }
                      />
                      <span>{label}</span>
                    </label>

                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <strong dir="ltr" style={{ fontSize: 13, fontVariantNumeric: 'tabular-nums' }}>
                        {formatNumberCompact(entry.value)}
                        {unit}
                      </strong>
                      <button
                        type="button"
                        className="btn"
                        aria-label={`${ui.resetFilterPrefix} ${label}`}
                        onClick={() => resetSingleNumeric(spec.key)}
                        style={{ padding: '4px 6px', minHeight: 0 }}
                      >
                        <IconRestore size={14} aria-hidden />
                      </button>
                    </div>
                  </div>

                  <input
                    type="range"
                    aria-label={label}
                    min={spec.min}
                    max={spec.max}
                    step={spec.step}
                    value={entry.value}
                    disabled={!entry.enabled}
                    onChange={(e) =>
                      updateNumericFilter(spec.key, { value: Number(e.target.value) })
                    }
                    style={{ width: '100%', margin: 0 }}
                  />
                </div>
              );
            })}

            {/* Drop Shadow Control */}
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                border: isDropShadowActive(filterState.dropShadow)
                  ? '1px solid var(--accent, #2563eb)'
                  : '1px solid var(--line, rgba(148, 163, 184, 0.28))',
                opacity: filterState.dropShadow.enabled ? 1 : 0.72,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    margin: 0,
                    fontWeight: 600,
                    fontSize: 13,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={filterState.dropShadow.enabled}
                    aria-label={`${ui.filterDropShadow} ${ui.enableFilterSuffix}`}
                    onChange={(e) => updateDropShadow({ enabled: e.target.checked })}
                  />
                  <span>{ui.filterDropShadow}</span>
                </label>

                <button
                  type="button"
                  className="btn"
                  aria-label={`${ui.resetFilterPrefix} ${ui.filterDropShadow}`}
                  onClick={resetDropShadow}
                  style={{ padding: '4px 6px', minHeight: 0 }}
                >
                  <IconRestore size={14} aria-hidden />
                </button>
              </div>

              <div className="pair">
                <label className="range">
                  <span className="row">
                    {ui.shadowOffsetX}
                    <strong dir="ltr">{filterState.dropShadow.offsetX}px</strong>
                  </span>
                  <input
                    type="range"
                    aria-label={ui.shadowOffsetX}
                    min={DROP_SHADOW_BOUNDS.offsetX.min}
                    max={DROP_SHADOW_BOUNDS.offsetX.max}
                    step={DROP_SHADOW_BOUNDS.offsetX.step}
                    value={filterState.dropShadow.offsetX}
                    disabled={!filterState.dropShadow.enabled}
                    onChange={(e) => updateDropShadow({ offsetX: Number(e.target.value) })}
                  />
                </label>

                <label className="range">
                  <span className="row">
                    {ui.shadowOffsetY}
                    <strong dir="ltr">{filterState.dropShadow.offsetY}px</strong>
                  </span>
                  <input
                    type="range"
                    aria-label={ui.shadowOffsetY}
                    min={DROP_SHADOW_BOUNDS.offsetY.min}
                    max={DROP_SHADOW_BOUNDS.offsetY.max}
                    step={DROP_SHADOW_BOUNDS.offsetY.step}
                    value={filterState.dropShadow.offsetY}
                    disabled={!filterState.dropShadow.enabled}
                    onChange={(e) => updateDropShadow({ offsetY: Number(e.target.value) })}
                  />
                </label>
              </div>

              <label className="range">
                <span className="row">
                  {ui.shadowBlur}
                  <strong dir="ltr">{filterState.dropShadow.blur}px</strong>
                </span>
                <input
                  type="range"
                  aria-label={ui.shadowBlur}
                  min={DROP_SHADOW_BOUNDS.blur.min}
                  max={DROP_SHADOW_BOUNDS.blur.max}
                  step={DROP_SHADOW_BOUNDS.blur.step}
                  value={filterState.dropShadow.blur}
                  disabled={!filterState.dropShadow.enabled}
                  onChange={(e) => updateDropShadow({ blur: Number(e.target.value) })}
                />
              </label>

              <div className="stack" style={{ gap: 6 }}>
                <span className="meta">{ui.shadowColor}</span>
                <div className="row" style={{ gap: 8 }}>
                  <input
                    type="color"
                    aria-label={ui.shadowColor}
                    value={normalizeHex6(filterState.dropShadow.color)}
                    disabled={!filterState.dropShadow.enabled}
                    onChange={(e) => handleShadowColorPicker(e.target.value)}
                  />
                  <input
                    type="text"
                    dir="ltr"
                    aria-label={ui.shadowColorHexLabel}
                    aria-invalid={!shadowColorValid}
                    value={shadowColorInput}
                    placeholder={ui.shadowColorPlaceholder}
                    disabled={!filterState.dropShadow.enabled}
                    onChange={(e) => handleShadowColorText(e.target.value)}
                    style={{ flex: 1, minWidth: 100 }}
                  />
                </div>
                {!shadowColorValid && <p role="alert">{ui.errorColor}</p>}
              </div>

              {mode === 'backdrop-filter' && filterState.dropShadow.enabled && (
                <p className="meta" style={{ margin: 0 }}>
                  {ui.shadowBackdropNote}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Import CSS Panel */}
        <div className="panel stack">
          <strong className="meta">{ui.importGroup}</strong>
          <label>
            {ui.importLabel}
            <textarea
              dir="ltr"
              rows={2}
              value={importInput}
              placeholder={ui.importPlaceholder}
              aria-invalid={importError !== null}
              onChange={(e) => {
                setImportInput(e.target.value);
                if (importError) setImportError(null);
              }}
              style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 13 }}
            />
          </label>
          <div className="actions">
            <button type="button" className="btn primary" onClick={handleLoadCss}>
              {ui.importButton}
            </button>
          </div>
          {importError && <p role="alert">{ui[PARSE_ERROR_KEYS[importError]]}</p>}
          {importStatus && (
            <p role="status" className="meta" style={{ margin: 0 }}>
              {importStatus.count === 0
                ? ui.importSuccessNone
                : `${ui.importSuccessPrefix} ${importStatus.count}`}
            </p>
          )}
        </div>
      </div>

      {/* Right Column: Live Split Stage + Stats + Code Output */}
      <div className="stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
          <strong className="meta">{ui.previewGroup}</strong>
          <div className="actions">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              style={{ display: 'none' }}
            />
            <button
              type="button"
              className="btn"
              onClick={() => fileInputRef.current?.click()}
            >
              <IconUpload size={16} aria-hidden />
              {ui.uploadPhoto}
            </button>
            {uploadedUrl && (
              <button type="button" className="btn" onClick={handleUseSample}>
                <IconPhoto size={16} aria-hidden />
                {ui.useSampleScene}
              </button>
            )}
            <button
              type="button"
              className="btn primary"
              disabled={!activeImageUrl}
              onClick={handleExportPng}
            >
              <IconDownload size={16} aria-hidden />
              {ui.exportPng}
            </button>
          </div>
        </div>

        {mediaErrorKey && <p role="alert">{ui[mediaErrorKey]}</p>}

        {/* Interactive Before / After Split Stage */}
        <div
          ref={stageRef}
          dir="ltr"
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onPointerCancel={handleStagePointerUp}
          style={{
            position: 'relative',
            width: '100%',
            aspectRatio: '16 / 10',
            borderRadius: 16,
            overflow: 'hidden',
            cursor: 'ew-resize',
            userSelect: 'none',
            touchAction: 'none',
            border: '1px solid var(--line, rgba(148, 163, 184, 0.3))',
            backgroundImage:
              shadowActiveInFilter
                ? 'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)'
                : undefined,
            backgroundColor: shadowActiveInFilter ? '#f1f5f9' : '#0f172a',
            backgroundSize: shadowActiveInFilter ? '20px 20px' : undefined,
            backgroundPosition: shadowActiveInFilter ? '0 0, 0 10px, 10px -10px, -10px 0' : undefined,
          }}
        >
          {activeImageUrl && mode === 'filter' && (
            <>
              {/* Before (unfiltered base) */}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  padding: shadowPadding,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <img
                  src={activeImageUrl}
                  alt={ui.beforeLabel}
                  draggable={false}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: shadowActiveInFilter ? 'contain' : 'cover',
                    borderRadius: shadowActiveInFilter ? 8 : 0,
                    pointerEvents: 'none',
                  }}
                />
              </div>

              {/* After (filtered clipped layer) */}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  padding: shadowPadding,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  clipPath: `inset(0 0 0 ${splitPercent}%)`,
                }}
              >
                <img
                  src={activeImageUrl}
                  alt={ui.afterLabel}
                  draggable={false}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: shadowActiveInFilter ? 'contain' : 'cover',
                    borderRadius: shadowActiveInFilter ? 8 : 0,
                    filter: liveCssValue === 'none' ? undefined : liveCssValue,
                    pointerEvents: 'none',
                  }}
                />
              </div>
            </>
          )}

          {activeImageUrl && mode === 'backdrop-filter' && (
            <>
              {/* Full crisp background */}
              <img
                src={activeImageUrl}
                alt={ui.beforeLabel}
                draggable={false}
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  pointerEvents: 'none',
                }}
              />

              {/* Centered Frosted Glass Card split at splitPercent */}
              <div
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '50%',
                  transform: 'translate(-50%, -50%)',
                  width: 'min(82%, 420px)',
                  minHeight: 'min(58%, 220px)',
                  borderRadius: 18,
                  overflow: 'hidden',
                  border: '1px solid rgba(255, 255, 255, 0.42)',
                  boxShadow: '0 20px 50px rgba(15, 23, 42, 0.35)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  padding: 24,
                  pointerEvents: 'none',
                }}
              >
                {/* Unfiltered tint (Before) */}
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    backgroundColor: 'rgba(255, 255, 255, 0.14)',
                  }}
                />
                {/* Filtered glass (After) */}
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    backgroundColor: 'rgba(255, 255, 255, 0.16)',
                    backdropFilter: liveCssValue === 'none' ? undefined : liveCssValue,
                    WebkitBackdropFilter: liveCssValue === 'none' ? undefined : liveCssValue,
                    clipPath: `inset(0 0 0 ${clampNumber(
                      ((splitPercent - 20) / 60) * 100,
                      0,
                      100,
                    )}%)`,
                  }}
                />
                {/* Crisp readable card copy */}
                <div style={{ position: 'relative', zIndex: 1, color: '#ffffff' }}>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      letterSpacing: '0.08em',
                      textTransform: 'uppercase',
                      textShadow: '0 1px 4px rgba(15, 23, 42, 0.55)',
                      marginBottom: 6,
                    }}
                  >
                    {ui.glassCardBadge}
                  </div>
                  <div
                    style={{
                      fontSize: 22,
                      fontWeight: 700,
                      lineHeight: 1.2,
                      textShadow: '0 1px 8px rgba(15, 23, 42, 0.6)',
                    }}
                  >
                    {ui.glassCardTitle}
                  </div>
                  <div
                    style={{
                      fontSize: 13,
                      lineHeight: 1.45,
                      marginTop: 8,
                      textShadow: '0 1px 6px rgba(15, 23, 42, 0.6)',
                      opacity: 0.95,
                    }}
                  >
                    {ui.glassCardBody}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Before / After Corner Badges */}
          <span
            style={{
              position: 'absolute',
              top: 12,
              left: 12,
              padding: '4px 10px',
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 600,
              color: '#f8fafc',
              background: 'rgba(15, 23, 42, 0.68)',
              pointerEvents: 'none',
            }}
          >
            {ui.beforeLabel}
          </span>
          <span
            style={{
              position: 'absolute',
              top: 12,
              right: 12,
              padding: '4px 10px',
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 600,
              color: '#f8fafc',
              background: 'rgba(15, 23, 42, 0.68)',
              pointerEvents: 'none',
            }}
          >
            {ui.afterLabel}
          </span>

          {/* Split Divider Handle */}
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: `${splitPercent}%`,
              width: 2,
              transform: 'translateX(-1px)',
              backgroundColor: 'rgba(255, 255, 255, 0.92)',
              boxShadow: '0 0 8px rgba(15, 23, 42, 0.55)',
              pointerEvents: 'none',
            }}
          >
            <div
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                width: 30,
                height: 30,
                borderRadius: '50%',
                backgroundColor: '#ffffff',
                color: '#0f172a',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 2px 10px rgba(15, 23, 42, 0.45)',
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              ‹›
            </div>
          </div>
        </div>

        {/* Accessible keyboard split slider */}
        <label className="range" style={{ marginTop: -4 }}>
          <span className="row">
            <span className="meta">{ui.splitSliderLabel}</span>
            <strong dir="ltr">{formatPercent(lang, splitPercent / 100)}</strong>
          </span>
          <input
            type="range"
            aria-label={ui.splitSliderLabel}
            min={SPLIT_MIN}
            max={SPLIT_MAX}
            step={1}
            value={splitPercent}
            onChange={(e) => setSplitPercent(Number(e.target.value))}
          />
        </label>

        {/* Stats */}
        <div className="pair">
          <div className="stat">
            <span>{ui.statActiveFilters}</span>
            <strong dir="ltr">{stats.activeCount}</strong>
          </div>
          <div className="stat">
            <span>{ui.statMode}</span>
            <strong dir="ltr">{stats.mode}</strong>
          </div>
          <div className="stat">
            <span>{ui.statCssSize}</span>
            <strong dir="ltr">
              {stats.cssBytes} {ui.bytesUnit}
            </strong>
          </div>
          <div className="stat">
            <span>{ui.statSplitPos}</span>
            <strong dir="ltr">{formatPercent(lang, stats.splitPercent / 100)}</strong>
          </div>
        </div>

        {/* Generated Output Panel */}
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <strong className="meta">{ui.outputGroup}</strong>
            <div className="actions">
              {OUTPUT_TABS.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  className={outputTab === tab ? 'btn primary' : 'btn'}
                  aria-pressed={outputTab === tab}
                  onClick={() => setOutputTab(tab)}
                >
                  {ui[OUTPUT_TAB_LABEL_KEYS[tab]]}
                </button>
              ))}
            </div>
          </div>

          {outputTab !== 'tailwind' && (
            <div className="actions">
              <button
                type="button"
                className={!verboseCss ? 'btn primary' : 'btn'}
                aria-pressed={!verboseCss}
                onClick={() => setVerboseCss(false)}
              >
                {ui.verbosityClean}
              </button>
              <button
                type="button"
                className={verboseCss ? 'btn primary' : 'btn'}
                aria-pressed={verboseCss}
                onClick={() => setVerboseCss(true)}
              >
                {ui.verbosityVerbose}
              </button>
            </div>
          )}

          <pre
            className="output"
            dir="ltr"
            style={{
              margin: 0,
              whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere',
              maxHeight: 260,
              overflowY: 'auto',
            }}
          >
            {outputText}
          </pre>

          <div className="actions">
            <Copy common={common} text={outputText}>
              {ui.copyCode}
            </Copy>
            <Download
              common={common}
              text={cssDeclaration}
              name="css-filter.css"
              type="text/css"
            />
          </div>
        </div>

        {/* Quick live CSS preview value chip */}
        <code className="output" dir="ltr" style={{ fontSize: 12, overflowWrap: 'anywhere' }}>
          {mode}: {cssValue};
        </code>
      </div>
    </div>
  );
}
