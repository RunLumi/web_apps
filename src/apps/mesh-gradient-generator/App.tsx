import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import {
  IconDownload,
  IconEye,
  IconEyeOff,
  IconPlus,
  IconRefresh,
  IconRestore,
  IconArrowsExchange,
  IconTrash,
  IconWand,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  BLUR_MAX,
  BLUR_MIN,
  COORD_MAX,
  COORD_MIN,
  DEFAULT_CONFIG,
  HARMONY_MODES,
  MAX_POINTS,
  MESH_PRESETS,
  MIN_POINTS,
  OPACITY_MAX,
  OPACITY_MIN,
  RADIUS_MAX,
  RADIUS_MIN,
  SEED_MAX,
  SEED_MIN,
  WALLPAPER_RESOLUTIONS,
  addMeshPoint,
  buildCssBackgroundImage,
  buildPngFilename,
  clamp,
  clonePreset,
  createRng,
  generateHarmonyMesh,
  generateMeshExport,
  getResolution,
  hexToRgbaString,
  isLightColor,
  nextSeed,
  normalizeHexColor,
  removeMeshPoint,
  round1,
  shuffleHarmonyPositions,
  type ExportTab,
  type HarmonyMode,
  type MeshConfig,
  type MeshErrorCode,
  type MeshPoint,
  type PresetId,
  type ResolutionId,
  type WallpaperResolution,
} from './mesh';

const PRESET_UI_KEYS: Record<PresetId, string> = {
  aurora: 'presetAurora',
  sunset: 'presetSunset',
  cyber: 'presetCyber',
  matcha: 'presetMatcha',
  coral: 'presetCoral',
  lavender: 'presetLavender',
  amber: 'presetAmber',
  arctic: 'presetArctic',
};

const HARMONY_UI_KEYS: Record<HarmonyMode, string> = {
  analogous: 'harmonyAnalogous',
  triadic: 'harmonyTriadic',
  warm: 'harmonyWarm',
  cool: 'harmonyCool',
  pastel: 'harmonyPastel',
};

const RESOLUTION_UI_KEYS: Record<ResolutionId, string> = {
  desktop: 'resDesktop',
  qhd: 'resQhd',
  mobile: 'resMobile',
  og: 'resOg',
  square: 'resSquare',
};

const ERROR_UI_KEYS: Record<MeshErrorCode, string> = {
  INVALID_SEED: 'errInvalidSeed',
  INVALID_POINTS_COUNT: 'errInvalidPointsCount',
  INVALID_COLOR: 'errInvalidColor',
  INVALID_COORD: 'errInvalidCoord',
  INVALID_RADIUS: 'errInvalidRadius',
  INVALID_OPACITY: 'errInvalidOpacity',
  INVALID_BLUR: 'errInvalidBlur',
};

function buildGrainTileDataUrl(): string {
  const size = 128;
  const tile = document.createElement('canvas');
  tile.width = size;
  tile.height = size;
  const ctx = tile.getContext('2d');
  if (!ctx) return '';

  const img = ctx.createImageData(size, size);
  const rng = createRng(918273);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.floor(rng() * 256);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return tile.toDataURL('image/png');
}

function renderMeshToPngBlob(
  config: MeshConfig,
  resolution: WallpaperResolution,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    const { width, height } = resolution;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      resolve(null);
      return;
    }

    const baseHex = normalizeHexColor(config.baseColor) ?? '#0b1026';
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, width, height);

    const blobCanvas = document.createElement('canvas');
    blobCanvas.width = width;
    blobCanvas.height = height;
    const bCtx = blobCanvas.getContext('2d');

    if (bCtx) {
      const maxDim = Math.max(width, height);
      const blurBoost = (clamp(config.blur, BLUR_MIN, BLUR_MAX) / BLUR_MAX) * 0.24;

      for (const pt of config.points) {
        const hex = normalizeHexColor(pt.color) ?? '#6366f1';
        const cx = (clamp(pt.x, COORD_MIN, COORD_MAX) / 100) * width;
        const cy = (clamp(pt.y, COORD_MIN, COORD_MAX) / 100) * height;
        const r = (clamp(pt.radius, RADIUS_MIN, RADIUS_MAX) / 100) * maxDim * (0.68 + blurBoost);

        const grad = bCtx.createRadialGradient(cx, cy, 0, cx, cy, r);
        grad.addColorStop(0, hexToRgbaString(hex, pt.opacity));
        grad.addColorStop(1, hexToRgbaString(hex, 0));

        bCtx.fillStyle = grad;
        bCtx.fillRect(0, 0, width, height);
      }

      const blurPx = Math.round((clamp(config.blur, BLUR_MIN, BLUR_MAX) / 120) * (maxDim * 0.05));
      ctx.save();
      if (blurPx > 0 && 'filter' in ctx) {
        ctx.filter = `blur(${blurPx}px)`;
      }
      ctx.drawImage(blobCanvas, 0, 0);
      ctx.restore();
    }

    if (config.grain) {
      const tileSize = 128;
      const tile = document.createElement('canvas');
      tile.width = tileSize;
      tile.height = tileSize;
      const tCtx = tile.getContext('2d');
      if (tCtx) {
        const img = tCtx.createImageData(tileSize, tileSize);
        const rng = createRng(config.seed + 4099);
        for (let i = 0; i < img.data.length; i += 4) {
          const v = Math.floor(rng() * 256);
          img.data[i] = v;
          img.data[i + 1] = v;
          img.data[i + 2] = v;
          img.data[i + 3] = 255;
        }
        tCtx.putImageData(img, 0, 0);
        const pattern = ctx.createPattern(tile, 'repeat');
        if (pattern) {
          ctx.save();
          ctx.globalAlpha = 0.055;
          ctx.fillStyle = pattern;
          ctx.fillRect(0, 0, width, height);
          ctx.restore();
        }
      }
    }

    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

export default function App({ lang, ui, common }: AppProps) {
  const [activePreset, setActivePreset] = useState<PresetId | null>('aurora');
  const [config, setConfig] = useState<MeshConfig>(() => ({
    ...DEFAULT_CONFIG,
    points: DEFAULT_CONFIG.points.map((p) => ({ ...p })),
  }));
  const [seedInput, setSeedInput] = useState<string>(String(DEFAULT_CONFIG.seed));
  const [selectedPointId, setSelectedPointId] = useState<string>(DEFAULT_CONFIG.points[0].id);
  const [showHandles, setShowHandles] = useState<boolean>(true);
  const [exportTab, setExportTab] = useState<ExportTab>('css');
  const [resolutionId, setResolutionId] = useState<ResolutionId>('desktop');
  const [pngStatus, setPngStatus] = useState<{
    kind: 'idle' | 'rendering' | 'ready' | 'error';
    filename?: string;
  }>({ kind: 'idle' });
  const [grainDataUrl, setGrainDataUrl] = useState<string>('');

  const stageRef = useRef<HTMLDivElement | null>(null);
  const draggingIdRef = useRef<string | null>(null);

  useEffect(() => {
    setGrainDataUrl(buildGrainTileDataUrl());
  }, []);

  const result = useMemo(() => generateMeshExport(config, 1600, 900), [config]);
  const generated = result.ok ? result.value : null;

  const selectedPoint: MeshPoint = useMemo(() => {
    return config.points.find((p) => p.id === selectedPointId) ?? config.points[0];
  }, [config.points, selectedPointId]);

  const selectedIndex = useMemo(() => {
    const idx = config.points.findIndex((p) => p.id === selectedPoint.id);
    return idx >= 0 ? idx : 0;
  }, [config.points, selectedPoint.id]);

  const safeBaseHex = normalizeHexColor(config.baseColor) ?? DEFAULT_CONFIG.baseColor;
  const safePointHex = normalizeHexColor(selectedPoint.color) ?? '#6366f1';
  const stageBgImage = useMemo(() => buildCssBackgroundImage(config), [config]);
  const activeResolution = useMemo(() => getResolution(resolutionId), [resolutionId]);

  const handleSelectPreset = (presetId: PresetId) => {
    const found = MESH_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    const next = clonePreset(found);
    setActivePreset(found.id);
    setConfig(next);
    setSeedInput(String(next.seed));
    setSelectedPointId(next.points[0].id);
    setPngStatus({ kind: 'idle' });
  };

  const handleReset = () => {
    const targetId = activePreset ?? 'aurora';
    handleSelectPreset(targetId);
  };

  const handleSeedChange = (raw: string) => {
    setSeedInput(raw);
    const parsed = raw.trim() === '' ? Number.NaN : Number(raw);
    setActivePreset(null);
    setConfig((prev) => ({ ...prev, seed: parsed }));
  };

  const handleGenerateHarmony = (harmonyOverride?: HarmonyMode) => {
    const targetHarmony = harmonyOverride ?? config.harmony;
    const newSeed = nextSeed(config.seed);
    const next = generateHarmonyMesh(newSeed, targetHarmony, config.points.length, {
      blur: config.blur,
      grain: config.grain,
    });
    setActivePreset(null);
    setConfig(next);
    setSeedInput(String(newSeed));
    setSelectedPointId(next.points[0].id);
    setPngStatus({ kind: 'idle' });
  };

  const handleShufflePositions = () => {
    const newSeed = nextSeed(config.seed + 17);
    setActivePreset(null);
    setConfig((prev) => shuffleHarmonyPositions(prev, newSeed));
    setSeedInput(String(newSeed));
    setPngStatus({ kind: 'idle' });
  };

  const handleAddNode = () => {
    if (config.points.length >= MAX_POINTS) return;
    setActivePreset(null);
    setConfig((prev) => {
      const next = addMeshPoint(prev);
      const added = next.points[next.points.length - 1];
      if (added) setSelectedPointId(added.id);
      return next;
    });
  };

  const handleRemoveNode = (idToRemove: string) => {
    if (config.points.length <= MIN_POINTS) return;
    setActivePreset(null);
    setConfig((prev) => {
      const next = removeMeshPoint(prev, idToRemove);
      if (selectedPointId === idToRemove && next.points.length > 0) {
        setSelectedPointId(next.points[0].id);
      }
      return next;
    });
  };

  const updatePoint = (pointId: string, patch: Partial<MeshPoint>) => {
    setActivePreset(null);
    setConfig((prev) => ({
      ...prev,
      points: prev.points.map((pt) => (pt.id === pointId ? { ...pt, ...patch } : pt)),
    }));
  };

  const updatePointFromPointer = (pointId: string, clientX: number, clientY: number) => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = round1(clamp(((clientX - rect.left) / rect.width) * 100, COORD_MIN, COORD_MAX));
    const y = round1(clamp(((clientY - rect.top) / rect.height) * 100, COORD_MIN, COORD_MAX));
    updatePoint(pointId, { x, y });
  };

  const handleHandlePointerDown = (pointId: string, e: PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    draggingIdRef.current = pointId;
    setSelectedPointId(pointId);
    e.currentTarget.setPointerCapture(e.pointerId);
    updatePointFromPointer(pointId, e.clientX, e.clientY);
  };

  const handleHandlePointerMove = (pointId: string, e: PointerEvent<HTMLButtonElement>) => {
    if (draggingIdRef.current !== pointId) return;
    e.preventDefault();
    updatePointFromPointer(pointId, e.clientX, e.clientY);
  };

  const handleHandlePointerUp = (pointId: string, e: PointerEvent<HTMLButtonElement>) => {
    if (draggingIdRef.current !== pointId) return;
    draggingIdRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleHandleKeyDown = (point: MeshPoint, e: KeyboardEvent<HTMLButtonElement>) => {
    const step = e.shiftKey ? 5 : 2;
    let dx = 0;
    let dy = 0;
    if (e.key === 'ArrowLeft') dx = -step;
    else if (e.key === 'ArrowRight') dx = step;
    else if (e.key === 'ArrowUp') dy = -step;
    else if (e.key === 'ArrowDown') dy = step;
    else return;
    e.preventDefault();
    setSelectedPointId(point.id);
    updatePoint(point.id, {
      x: round1(clamp(point.x + dx, COORD_MIN, COORD_MAX)),
      y: round1(clamp(point.y + dy, COORD_MIN, COORD_MAX)),
    });
  };

  const handleDownloadPng = async () => {
    if (!generated) return;
    setPngStatus({ kind: 'rendering' });
    const blob = await renderMeshToPngBlob(config, activeResolution);
    if (!blob) {
      setPngStatus({ kind: 'error' });
      return;
    }
    const label = activePreset ?? `seed-${config.seed}`;
    const filename = buildPngFilename(label, activeResolution);
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = filename;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
    setPngStatus({ kind: 'ready', filename });
  };

  const aspectRatioCss = `${activeResolution.width} / ${activeResolution.height}`;
  const isStageLight = isLightColor(safeBaseHex);
  const handleBorderColor = isStageLight ? 'rgba(15, 23, 42, 0.85)' : 'rgba(255, 255, 255, 0.92)';

  return (
    <div className="split">
      <div className="stack">
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="meta">{ui.presetsLabel}</span>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRestore size={16} aria-hidden />
              {ui.resetBtn}
            </button>
          </div>
          <div className="pair" role="group" aria-label={ui.presetsLabel}>
            {MESH_PRESETS.map((preset) => {
              const selected = activePreset === preset.id;
              const swatchBg = buildCssBackgroundImage(preset);
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={selected ? 'btn primary' : 'btn'}
                  aria-pressed={selected}
                  onClick={() => handleSelectPreset(preset.id)}
                  style={{ justifyContent: 'flex-start', gap: 8, paddingInline: 10 }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      width: 18,
                      height: 18,
                      borderRadius: 999,
                      flexShrink: 0,
                      backgroundColor: preset.baseColor,
                      backgroundImage: swatchBg,
                      border: '1px solid rgba(128, 128, 128, 0.35)',
                    }}
                  />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {ui[PRESET_UI_KEYS[preset.id]]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="panel stack">
          <span className="meta">{ui.harmonySectionLabel}</span>
          <div className="pair" style={{ alignItems: 'flex-end' }}>
            <label>
              {ui.harmonyModeLabel}
              <select
                value={config.harmony}
                onChange={(e) => {
                  const mode = e.target.value as HarmonyMode;
                  handleGenerateHarmony(mode);
                }}
              >
                {HARMONY_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {ui[HARMONY_UI_KEYS[mode]]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {ui.seedLabel}
              <input
                type="number"
                dir="ltr"
                min={SEED_MIN}
                max={SEED_MAX}
                step={1}
                value={seedInput}
                onChange={(e) => handleSeedChange(e.target.value)}
              />
            </label>
          </div>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button type="button" className="btn primary" onClick={() => handleGenerateHarmony()}>
              <IconWand size={16} aria-hidden />
              {ui.generateBtn}
            </button>
            <button type="button" className="btn" onClick={handleShufflePositions}>
              <IconArrowsExchange size={16} aria-hidden />
              {ui.shuffleBtn}
            </button>
          </div>
        </div>

        <div className="panel stack">
          <span className="meta">{ui.canvasControlsLabel}</span>
          <label>
            {ui.baseColorLabel}
            <div className="row" style={{ gap: 8 }}>
              <input
                type="color"
                aria-label={ui.baseColorLabel}
                value={safeBaseHex}
                onChange={(e) => {
                  setActivePreset(null);
                  setConfig((prev) => ({ ...prev, baseColor: e.target.value }));
                }}
                style={{ width: 42, height: 36, padding: 2, flexShrink: 0 }}
              />
              <input
                type="text"
                dir="ltr"
                maxLength={7}
                value={config.baseColor}
                onChange={(e) => {
                  setActivePreset(null);
                  setConfig((prev) => ({ ...prev, baseColor: e.target.value }));
                }}
                style={{ minWidth: 0, flex: 1 }}
              />
            </div>
          </label>

          <Range
            label={ui.blurLabel}
            min={BLUR_MIN}
            max={BLUR_MAX}
            step={1}
            unit={ui.unitPx}
            value={config.blur}
            onChange={(value) => {
              setActivePreset(null);
              setConfig((prev) => ({ ...prev, blur: value }));
            }}
          />

          <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <input
              type="checkbox"
              checked={config.grain}
              onChange={(e) => {
                setActivePreset(null);
                setConfig((prev) => ({ ...prev, grain: e.target.checked }));
              }}
            />
            <span>{ui.grainToggle}</span>
          </label>
        </div>

        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="meta">{ui.nodesSectionLabel}</span>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn"
                disabled={config.points.length >= MAX_POINTS}
                onClick={handleAddNode}
              >
                <IconPlus size={16} aria-hidden />
                {ui.addNodeBtn}
              </button>
              <button
                type="button"
                className="btn"
                disabled={config.points.length <= MIN_POINTS}
                onClick={() => handleRemoveNode(selectedPoint.id)}
              >
                <IconTrash size={16} aria-hidden />
                {ui.removeNodeBtn}
              </button>
            </div>
          </div>

          <div
            className="actions"
            role="group"
            aria-label={ui.nodesSectionLabel}
            style={{ flexWrap: 'wrap' }}
          >
            {config.points.map((pt, idx) => {
              const isSelected = pt.id === selectedPoint.id;
              const safeDot = normalizeHexColor(pt.color) ?? '#6366f1';
              return (
                <button
                  key={pt.id}
                  type="button"
                  className={isSelected ? 'btn primary' : 'btn'}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedPointId(pt.id)}
                  style={{ gap: 6, padding: '6px 10px' }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      width: 12,
                      height: 12,
                      borderRadius: 999,
                      background: safeDot,
                      border: '1px solid rgba(255,255,255,0.65)',
                      flexShrink: 0,
                    }}
                  />
                  <span>{`${ui.nodeLabelPrefix} ${idx + 1}`}</span>
                </button>
              );
            })}
          </div>

          <label>
            {`${ui.nodeColorLabel} (${ui.nodeLabelPrefix} ${selectedIndex + 1})`}
            <div className="row" style={{ gap: 8 }}>
              <input
                type="color"
                aria-label={ui.nodeColorLabel}
                value={safePointHex}
                onChange={(e) => updatePoint(selectedPoint.id, { color: e.target.value })}
                style={{ width: 42, height: 36, padding: 2, flexShrink: 0 }}
              />
              <input
                type="text"
                dir="ltr"
                maxLength={7}
                value={selectedPoint.color}
                onChange={(e) => updatePoint(selectedPoint.id, { color: e.target.value })}
                style={{ minWidth: 0, flex: 1 }}
              />
            </div>
          </label>

          <div className="pair">
            <Range
              label={ui.nodeXLabel}
              min={COORD_MIN}
              max={COORD_MAX}
              step={0.5}
              unit="%"
              value={selectedPoint.x}
              onChange={(value) => updatePoint(selectedPoint.id, { x: value })}
            />
            <Range
              label={ui.nodeYLabel}
              min={COORD_MIN}
              max={COORD_MAX}
              step={0.5}
              unit="%"
              value={selectedPoint.y}
              onChange={(value) => updatePoint(selectedPoint.id, { y: value })}
            />
          </div>

          <div className="pair">
            <Range
              label={ui.nodeRadiusLabel}
              min={RADIUS_MIN}
              max={RADIUS_MAX}
              step={1}
              unit="%"
              value={selectedPoint.radius}
              onChange={(value) => updatePoint(selectedPoint.id, { radius: value })}
            />
            <Range
              label={ui.nodeOpacityLabel}
              min={OPACITY_MIN}
              max={OPACITY_MAX}
              step={0.01}
              value={selectedPoint.opacity}
              onChange={(value) => updatePoint(selectedPoint.id, { opacity: value })}
            />
          </div>
        </div>

        {!result.ok && <p role="alert">{ui[ERROR_UI_KEYS[result.error]]}</p>}
      </div>

      <div className="stack">
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="meta">{ui.stageLabel}</span>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn"
                onClick={() => handleGenerateHarmony()}
              >
                <IconRefresh size={16} aria-hidden />
                {ui.generateBtn}
              </button>
              <button
                type="button"
                className="btn"
                aria-pressed={!showHandles}
                onClick={() => setShowHandles((prev) => !prev)}
              >
                {showHandles ? <IconEyeOff size={16} aria-hidden /> : <IconEye size={16} aria-hidden />}
                {showHandles ? ui.hideHandlesBtn : ui.showHandlesBtn}
              </button>
            </div>
          </div>

          <div
            ref={stageRef}
            dir="ltr"
            role="img"
            aria-label={ui.stageAriaLabel}
            style={{
              position: 'relative',
              width: '100%',
              aspectRatio: '16 / 10',
              minHeight: 220,
              borderRadius: 14,
              overflow: 'hidden',
              backgroundColor: safeBaseHex,
              backgroundImage: stageBgImage,
              border: '1px solid rgba(128, 128, 128, 0.28)',
              boxShadow: '0 14px 34px rgba(15, 23, 42, 0.16)',
              touchAction: 'none',
              userSelect: 'none',
            }}
          >
            {config.grain && grainDataUrl && (
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: 0,
                  backgroundImage: `url(${grainDataUrl})`,
                  backgroundRepeat: 'repeat',
                  opacity: 0.06,
                  pointerEvents: 'none',
                }}
              />
            )}

            {showHandles &&
              config.points.map((pt, idx) => {
                const isSelected = pt.id === selectedPoint.id;
                const safeDot = normalizeHexColor(pt.color) ?? '#6366f1';
                return (
                  <button
                    key={pt.id}
                    type="button"
                    aria-label={`${ui.nodeHandleAria} ${idx + 1}`}
                    onPointerDown={(e) => handleHandlePointerDown(pt.id, e)}
                    onPointerMove={(e) => handleHandlePointerMove(pt.id, e)}
                    onPointerUp={(e) => handleHandlePointerUp(pt.id, e)}
                    onPointerCancel={(e) => handleHandlePointerUp(pt.id, e)}
                    onKeyDown={(e) => handleHandleKeyDown(pt, e)}
                    onClick={() => setSelectedPointId(pt.id)}
                    style={{
                      position: 'absolute',
                      left: `${clamp(pt.x, COORD_MIN, COORD_MAX)}%`,
                      top: `${clamp(pt.y, COORD_MIN, COORD_MAX)}%`,
                      transform: 'translate(-50%, -50%)',
                      width: isSelected ? 34 : 26,
                      height: isSelected ? 34 : 26,
                      borderRadius: 999,
                      border: `2px solid ${handleBorderColor}`,
                      backgroundColor: safeDot,
                      color: isLightColor(safeDot) ? '#0f172a' : '#f8fafc',
                      boxShadow: isSelected
                        ? '0 0 0 4px rgba(255, 255, 255, 0.35), 0 6px 16px rgba(0, 0, 0, 0.35)'
                        : '0 3px 10px rgba(0, 0, 0, 0.28)',
                      cursor: 'grab',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 12,
                      fontWeight: 700,
                      padding: 0,
                      zIndex: isSelected ? 3 : 2,
                    }}
                  >
                    {idx + 1}
                  </button>
                );
              })}
          </div>

          <p className="meta" style={{ margin: 0, fontSize: 12.5 }}>
            {ui.stageHint}
          </p>
        </div>

        {generated && (
          <div className="panel">
            <div className="pair">
              <div className="stat">
                <span>{ui.statNodes}</span>
                <strong dir="ltr">{formatNumber(lang, generated.layerCount)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statBlur}</span>
                <strong dir="ltr">{`${formatNumber(lang, generated.blur)} ${ui.unitPx}`}</strong>
              </div>
              <div className="stat">
                <span>{ui.statGrain}</span>
                <strong>{generated.grain ? ui.grainOn : ui.grainOff}</strong>
              </div>
              <div className="stat">
                <span>{ui.statBase}</span>
                <strong dir="ltr">{generated.baseColor}</strong>
              </div>
              <div className="stat">
                <span>{ui.statCssBytes}</span>
                <strong dir="ltr">{`${formatNumber(lang, generated.cssBytes)} ${ui.unitBytes}`}</strong>
              </div>
              <div className="stat">
                <span>{ui.statSvgBytes}</span>
                <strong dir="ltr">{`${formatNumber(lang, generated.svgBytes)} ${ui.unitBytes}`}</strong>
              </div>
            </div>
          </div>
        )}

        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="meta">{ui.exportLabel}</span>
            <div className="actions" role="tablist" aria-label={ui.exportLabel} style={{ flexWrap: 'wrap' }}>
              {(
                [
                  { id: 'css', label: ui.tabCss },
                  { id: 'svg', label: ui.tabSvg },
                  { id: 'png', label: ui.tabPng },
                ] as readonly { id: ExportTab; label: string }[]
              ).map((tab) => {
                const selected = exportTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    className={selected ? 'btn primary' : 'btn'}
                    onClick={() => setExportTab(tab.id)}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {exportTab === 'css' && (
            <>
              <pre
                className="output"
                dir="ltr"
                style={{
                  margin: 0,
                  maxHeight: 260,
                  overflow: 'auto',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  fontSize: 12.5,
                  lineHeight: 1.5,
                }}
              >
                <code dir="ltr">{generated?.css ?? ''}</code>
              </pre>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <Copy common={common} text={generated?.css ?? ''}>
                  {ui.copyCssBtn}
                </Copy>
              </div>
            </>
          )}

          {exportTab === 'svg' && (
            <>
              <pre
                className="output"
                dir="ltr"
                style={{
                  margin: 0,
                  maxHeight: 260,
                  overflow: 'auto',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-all',
                  fontSize: 12.5,
                  lineHeight: 1.5,
                }}
              >
                <code dir="ltr">{generated?.svg ?? ''}</code>
              </pre>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <Copy common={common} text={generated?.svg ?? ''}>
                  {ui.copySvgBtn}
                </Copy>
                <Download
                  common={common}
                  text={generated?.svg ?? ''}
                  name={generated?.downloadNameSvg ?? 'mesh-gradient.svg'}
                  type="image/svg+xml"
                />
              </div>
            </>
          )}

          {exportTab === 'png' && (
            <div className="stack">
              <label>
                {ui.resolutionLabel}
                <select
                  value={resolutionId}
                  onChange={(e) => {
                    setResolutionId(e.target.value as ResolutionId);
                    setPngStatus({ kind: 'idle' });
                  }}
                >
                  {WALLPAPER_RESOLUTIONS.map((res) => (
                    <option key={res.id} value={res.id}>
                      {ui[RESOLUTION_UI_KEYS[res.id]]}
                    </option>
                  ))}
                </select>
              </label>

              <div className="stack" style={{ gap: 6 }}>
                <span className="meta" style={{ fontSize: 12.5 }}>
                  {`${ui.pngPreviewLabel} (${activeResolution.width} × ${activeResolution.height})`}
                </span>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    padding: 12,
                    borderRadius: 10,
                    background: 'rgba(128, 128, 128, 0.08)',
                    border: '1px solid rgba(128, 128, 128, 0.2)',
                  }}
                >
                  <div
                    aria-hidden="true"
                    style={{
                      position: 'relative',
                      width: activeResolution.height > activeResolution.width ? 140 : '100%',
                      maxWidth: 320,
                      aspectRatio: aspectRatioCss,
                      borderRadius: 8,
                      overflow: 'hidden',
                      backgroundColor: safeBaseHex,
                      backgroundImage: stageBgImage,
                      border: '1px solid rgba(128, 128, 128, 0.35)',
                    }}
                  >
                    {config.grain && grainDataUrl && (
                      <div
                        style={{
                          position: 'absolute',
                          inset: 0,
                          backgroundImage: `url(${grainDataUrl})`,
                          backgroundRepeat: 'repeat',
                          opacity: 0.06,
                        }}
                      />
                    )}
                  </div>
                </div>
              </div>

              <p className="meta" style={{ margin: 0, fontSize: 12.5 }}>
                {ui.pngNote}
              </p>

              <div className="actions" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
                <button
                  type="button"
                  className="btn primary"
                  disabled={!generated || pngStatus.kind === 'rendering'}
                  onClick={handleDownloadPng}
                >
                  <IconDownload size={18} aria-hidden />
                  {pngStatus.kind === 'rendering' ? ui.renderingPng : ui.downloadPngBtn}
                </button>
                {pngStatus.kind === 'ready' && pngStatus.filename && (
                  <span className="meta" dir="ltr" role="status">
                    {`${ui.pngReadyMsg} ${pngStatus.filename}`}
                  </span>
                )}
              </div>

              {pngStatus.kind === 'error' && <p role="alert">{ui.pngErrorMsg}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
