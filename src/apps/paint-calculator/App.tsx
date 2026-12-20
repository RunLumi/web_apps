import { useMemo, useState } from 'react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildPaintCsv,
  buildShoppingListText,
  calculatePaint,
  convertArea,
  convertCoverage,
  convertLength,
  DEFAULT_CONTAINER_PRICES,
  DEFAULT_PAINT_INPUT,
  DEFAULT_PRIMER_COVERAGE,
  MAX_COATS,
  MAX_OPENINGS,
  MAX_WALLS,
  MAX_WASTE_PCT,
  STANDARD_DOOR_SQ_FT,
  STANDARD_DOOR_SQ_M,
  STANDARD_WINDOW_SQ_FT,
  STANDARD_WINDOW_SQ_M,
  SURFACE_COVERAGE_PRESETS,
  type ContainerId,
  type ContainerPrices,
  type PaintCalculation,
  type PaintErrorCode,
  type PaintInput,
  type RoomMode,
  type SurfacePresetId,
  type UnitSystem,
} from './paint';

interface WallForm {
  id: string;
  label: string;
  width: string;
  height: string;
}

interface PriceForm {
  large: string;
  medium: string;
  small: string;
}

interface FormState {
  units: UnitSystem;
  mode: RoomMode;
  length: string;
  width: string;
  height: string;
  includeCeiling: boolean;
  walls: WallForm[];
  nextWallSeq: number;
  doors: string;
  doorArea: string;
  windows: string;
  windowArea: string;
  customCutout: string;
  surface: SurfacePresetId;
  customCoverage: string;
  coats: number;
  includePrimer: boolean;
  primerCoverage: string;
  wastePct: number;
  imperialPrices: PriceForm;
  metricPrices: PriceForm;
}

function toPriceForm(prices: ContainerPrices): PriceForm {
  return {
    large: String(prices.large),
    medium: String(prices.medium),
    small: String(prices.small),
  };
}

function createInitialForm(): FormState {
  return {
    units: DEFAULT_PAINT_INPUT.units,
    mode: DEFAULT_PAINT_INPUT.mode,
    length: String(DEFAULT_PAINT_INPUT.length),
    width: String(DEFAULT_PAINT_INPUT.width),
    height: String(DEFAULT_PAINT_INPUT.height),
    includeCeiling: DEFAULT_PAINT_INPUT.includeCeiling,
    walls: DEFAULT_PAINT_INPUT.walls.map((w) => ({
      id: w.id,
      label: w.label,
      width: String(w.width),
      height: String(w.height),
    })),
    nextWallSeq: DEFAULT_PAINT_INPUT.walls.length + 1,
    doors: String(DEFAULT_PAINT_INPUT.doors),
    doorArea: String(DEFAULT_PAINT_INPUT.doorArea),
    windows: String(DEFAULT_PAINT_INPUT.windows),
    windowArea: String(DEFAULT_PAINT_INPUT.windowArea),
    customCutout: String(DEFAULT_PAINT_INPUT.customCutout),
    surface: DEFAULT_PAINT_INPUT.surface,
    customCoverage: String(DEFAULT_PAINT_INPUT.customCoverage),
    coats: DEFAULT_PAINT_INPUT.coats,
    includePrimer: DEFAULT_PAINT_INPUT.includePrimer,
    primerCoverage: String(DEFAULT_PAINT_INPUT.primerCoverage),
    wastePct: DEFAULT_PAINT_INPUT.wastePct,
    imperialPrices: toPriceForm(DEFAULT_CONTAINER_PRICES.imperial),
    metricPrices: toPriceForm(DEFAULT_CONTAINER_PRICES.metric),
  };
}

function parseNum(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed === '') return Number.NaN;
  return Number(trimmed);
}

function parseNonNegOrZero(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed === '') return 0;
  return Number(trimmed);
}

function convertStr(raw: string, fn: (n: number) => number): string {
  const n = parseNum(raw);
  if (!Number.isFinite(n) || n <= 0) return raw;
  const converted = fn(n);
  return Number.isFinite(converted) && converted > 0 ? String(converted) : raw;
}

function getErrorText(code: PaintErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'invalid_room_dimensions':
      return ui.errorInvalidRoom;
    case 'invalid_walls':
      return ui.errorInvalidWalls;
    case 'invalid_deductions':
      return ui.errorInvalidDeductions;
    case 'deductions_exceed_area':
      return ui.errorDeductionsExceed;
    case 'invalid_coverage':
      return ui.errorInvalidCoverage;
    case 'invalid_coats':
      return ui.errorInvalidCoats;
    case 'invalid_primer_coverage':
      return ui.errorInvalidPrimerCoverage;
    case 'invalid_waste':
      return ui.errorInvalidWaste;
    case 'invalid_prices':
      return ui.errorInvalidPrices;
    default:
      return ui.errorInvalidRoom;
  }
}

interface PlacedRect {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
}

interface OpeningRect {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'door' | 'window';
}

function WallElevationPreview({
  data,
  doors,
  windows,
  ui,
  lang,
}: {
  data: PaintCalculation;
  doors: number;
  windows: number;
  ui: Record<string, string>;
  lang: AppProps['lang'];
}) {
  const maxShownWalls = 12;
  const shownWalls = data.wallBreakdown.slice(0, maxShownWalls);
  const hiddenCount = Math.max(0, data.wallBreakdown.length - maxShownWalls);
  const lenUnit = data.units === 'imperial' ? ui.unitFt : ui.unitM;

  const viewW = 600;
  const viewH = 176;
  const padX = 20;
  const padTop = 22;
  const padBottom = 38;
  const gap = shownWalls.length > 1 ? 6 : 0;

  const totalWidth = shownWalls.reduce((sum, w) => sum + w.width, 0);
  const maxHeight = Math.max(...shownWalls.map((w) => w.height), 1);

  const availW = Math.max(40, viewW - padX * 2 - gap * Math.max(0, shownWalls.length - 1));
  const availH = viewH - padTop - padBottom;

  const scaleW = totalWidth > 0 ? availW / totalWidth : 1;
  const scaleH = availH / maxHeight;
  const scale = Math.min(scaleW, scaleH);

  const contentW = totalWidth * scale + gap * Math.max(0, shownWalls.length - 1);
  let cursorX = (viewW - contentW) / 2;
  const baselineY = padTop + availH;

  const rects: PlacedRect[] = [];
  for (const wall of shownWalls) {
    const rw = Math.max(12, wall.width * scale);
    const rh = Math.max(18, wall.height * scale);
    const ry = baselineY - rh;
    rects.push({
      x: cursorX,
      y: ry,
      w: rw,
      h: rh,
      label: `${wall.label} · ${formatNumber(lang, wall.width, { maximumFractionDigits: 1 })}×${formatNumber(lang, wall.height, { maximumFractionDigits: 1 })}${lenUnit}`,
    });
    cursorX += rw + gap;
  }

  // Distribute doors and windows visually across the shown walls
  const openings: OpeningRect[] = [];
  const visualDoors = Math.min(Math.max(0, Math.floor(doors)), 8);
  const visualWindows = Math.min(Math.max(0, Math.floor(windows)), 12);

  const itemsByWall: ('door' | 'window')[][] = rects.map(() => []);
  for (let d = 0; d < visualDoors; d++) {
    itemsByWall[d % rects.length].push('door');
  }
  for (let w = 0; w < visualWindows; w++) {
    const targetWall = (w + (visualDoors > 0 ? 1 : 0)) % rects.length;
    itemsByWall[targetWall].push('window');
  }

  for (let i = 0; i < rects.length; i++) {
    const wallRect = rects[i];
    const items = itemsByWall[i];
    if (items.length === 0) continue;

    const slotW = wallRect.w / (items.length + 0.4);
    for (let j = 0; j < items.length; j++) {
      const kind = items[j];
      const cx = wallRect.x + slotW * (j + 0.7);
      if (kind === 'door') {
        const dw = Math.min(wallRect.w * 0.34, Math.max(7, slotW * 0.56));
        const dh = Math.min(wallRect.h * 0.76, dw * 2.1);
        openings.push({
          x: Math.max(wallRect.x + 2, Math.min(cx - dw / 2, wallRect.x + wallRect.w - dw - 2)),
          y: wallRect.y + wallRect.h - dh,
          w: dw,
          h: dh,
          kind: 'door',
        });
      } else {
        const ww = Math.min(wallRect.w * 0.38, Math.max(7, slotW * 0.6));
        const wh = Math.min(wallRect.h * 0.46, ww * 1.15);
        const wy = wallRect.y + wallRect.h * 0.22;
        openings.push({
          x: Math.max(wallRect.x + 2, Math.min(cx - ww / 2, wallRect.x + wallRect.w - ww - 2)),
          y: wy,
          w: ww,
          h: wh,
          kind: 'window',
        });
      }
    }
  }

  return (
    <div className="stack">
      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
        role="img"
        aria-label={ui.previewAriaLabel}
        style={{ direction: 'ltr', width: '100%', height: 'auto', display: 'block' }}
      >
        <line
          x1={padX / 2}
          y1={baselineY + 1}
          x2={viewW - padX / 2}
          y2={baselineY + 1}
          stroke="currentColor"
          strokeOpacity="0.28"
          strokeWidth="1.5"
        />

        {rects.map((r, idx) => (
          <g key={`${r.label}-${idx}`}>
            <rect
              x={r.x}
              y={r.y}
              width={r.w}
              height={r.h}
              rx={3}
              fill="var(--accent, #2563eb)"
              fillOpacity="0.14"
              stroke="var(--accent, #2563eb)"
              strokeOpacity="0.72"
              strokeWidth="1.5"
            />
            {r.w >= 46 && (
              <text
                x={r.x + r.w / 2}
                y={baselineY + 18}
                textAnchor="middle"
                fontSize="10"
                fill="currentColor"
                fillOpacity="0.82"
              >
                {r.label}
              </text>
            )}
          </g>
        ))}

        {openings.map((op, idx) =>
          op.kind === 'door' ? (
            <g key={`door-${idx}`}>
              <rect
                x={op.x}
                y={op.y}
                width={op.w}
                height={op.h}
                rx={1.5}
                fill="currentColor"
                fillOpacity="0.18"
                stroke="currentColor"
                strokeOpacity="0.72"
                strokeWidth="1.2"
              />
              <circle
                cx={op.x + op.w * 0.78}
                cy={op.y + op.h * 0.56}
                r={Math.min(1.6, Math.max(0.8, op.w * 0.08))}
                fill="currentColor"
                fillOpacity="0.75"
              />
            </g>
          ) : (
            <g key={`win-${idx}`}>
              <rect
                x={op.x}
                y={op.y}
                width={op.w}
                height={op.h}
                rx={1.5}
                fill="var(--bg, #ffffff)"
                fillOpacity="0.85"
                stroke="currentColor"
                strokeOpacity="0.65"
                strokeWidth="1.2"
              />
              <line
                x1={op.x + op.w / 2}
                y1={op.y}
                x2={op.x + op.w / 2}
                y2={op.y + op.h}
                stroke="currentColor"
                strokeOpacity="0.45"
                strokeWidth="1"
              />
              <line
                x1={op.x}
                y1={op.y + op.h / 2}
                x2={op.x + op.w}
                y2={op.y + op.h / 2}
                stroke="currentColor"
                strokeOpacity="0.45"
                strokeWidth="1"
              />
            </g>
          ),
        )}
      </svg>

      <div className="meta">
        <span>{`${ui.previewDoorLegend}: ${doors}`}</span>
        <span>{`${ui.previewWindowLegend}: ${windows}`}</span>
        {hiddenCount > 0 && <span>{`+${hiddenCount} ${ui.previewMoreWalls}`}</span>}
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(createInitialForm);

  const activePrices = form.units === 'imperial' ? form.imperialPrices : form.metricPrices;
  const lenUnit = form.units === 'imperial' ? ui.unitFt : ui.unitM;
  const areaUnit = form.units === 'imperial' ? ui.unitSqFt : ui.unitSqM;
  const areaAltUnit = form.units === 'imperial' ? ui.unitSqM : ui.unitSqFt;
  const volUnit = form.units === 'imperial' ? ui.unitGal : ui.unitL;
  const volAltUnit = form.units === 'imperial' ? ui.unitL : ui.unitGal;
  const covUnit = form.units === 'imperial' ? ui.unitSqFtGal : ui.unitSqML;
  const currency = ui.currencySymbol;

  const containerLabel = (id: ContainerId): string => {
    if (form.units === 'imperial') {
      if (id === 'large') return ui.can5Gal;
      if (id === 'medium') return ui.can1Gal;
      return ui.can1Qt;
    }
    if (id === 'large') return ui.can18L;
    if (id === 'medium') return ui.can5L;
    return ui.can1L;
  };

  const setUnits = (nextUnits: UnitSystem) => {
    setForm((prev) => {
      if (prev.units === nextUnits) return prev;
      const doorStdPrev = prev.units === 'imperial' ? STANDARD_DOOR_SQ_FT : STANDARD_DOOR_SQ_M;
      const doorStdNext = nextUnits === 'imperial' ? STANDARD_DOOR_SQ_FT : STANDARD_DOOR_SQ_M;
      const winStdPrev = prev.units === 'imperial' ? STANDARD_WINDOW_SQ_FT : STANDARD_WINDOW_SQ_M;
      const winStdNext = nextUnits === 'imperial' ? STANDARD_WINDOW_SQ_FT : STANDARD_WINDOW_SQ_M;

      const doorAreaNum = parseNum(prev.doorArea);
      const nextDoorArea =
        Math.abs(doorAreaNum - doorStdPrev) < 0.01
          ? String(doorStdNext)
          : convertStr(prev.doorArea, (n) => convertArea(n, nextUnits));

      const winAreaNum = parseNum(prev.windowArea);
      const nextWinArea =
        Math.abs(winAreaNum - winStdPrev) < 0.01
          ? String(winStdNext)
          : convertStr(prev.windowArea, (n) => convertArea(n, nextUnits));

      const nextCustomCoverage =
        prev.surface === 'custom'
          ? convertStr(prev.customCoverage, (n) => convertCoverage(n, nextUnits))
          : String(SURFACE_COVERAGE_PRESETS[prev.surface][nextUnits]);

      const primerNum = parseNum(prev.primerCoverage);
      const nextPrimerCoverage =
        Math.abs(primerNum - DEFAULT_PRIMER_COVERAGE[prev.units]) < 0.01
          ? String(DEFAULT_PRIMER_COVERAGE[nextUnits])
          : convertStr(prev.primerCoverage, (n) => convertCoverage(n, nextUnits));

      return {
        ...prev,
        units: nextUnits,
        length: convertStr(prev.length, (n) => convertLength(n, nextUnits)),
        width: convertStr(prev.width, (n) => convertLength(n, nextUnits)),
        height: convertStr(prev.height, (n) => convertLength(n, nextUnits)),
        walls: prev.walls.map((w) => ({
          ...w,
          width: convertStr(w.width, (n) => convertLength(n, nextUnits)),
          height: convertStr(w.height, (n) => convertLength(n, nextUnits)),
        })),
        doorArea: nextDoorArea,
        windowArea: nextWinArea,
        customCutout: convertStr(prev.customCutout, (n) => convertArea(n, nextUnits)),
        customCoverage: nextCustomCoverage,
        primerCoverage: nextPrimerCoverage,
      };
    });
  };

  const setPrice = (id: ContainerId, value: string) => {
    setForm((prev) => {
      if (prev.units === 'imperial') {
        return { ...prev, imperialPrices: { ...prev.imperialPrices, [id]: value } };
      }
      return { ...prev, metricPrices: { ...prev.metricPrices, [id]: value } };
    });
  };

  const addWall = () => {
    setForm((prev) => {
      if (prev.walls.length >= MAX_WALLS) return prev;
      const defaultW = prev.units === 'imperial' ? '12' : '3.6';
      const defaultH = prev.units === 'imperial' ? '9' : '2.7';
      return {
        ...prev,
        walls: [
          ...prev.walls,
          {
            id: `wall-${prev.nextWallSeq}`,
            label: String(prev.nextWallSeq),
            width: prev.walls[prev.walls.length - 1]?.width || defaultW,
            height: prev.walls[prev.walls.length - 1]?.height || defaultH,
          },
        ],
        nextWallSeq: prev.nextWallSeq + 1,
      };
    });
  };

  const removeWall = (id: string) => {
    setForm((prev) => {
      if (prev.walls.length <= 1) return prev;
      return {
        ...prev,
        walls: prev.walls.filter((w) => w.id !== id),
      };
    });
  };

  const updateWall = (id: string, field: 'width' | 'height', value: string) => {
    setForm((prev) => ({
      ...prev,
      walls: prev.walls.map((w) => (w.id === id ? { ...w, [field]: value } : w)),
    }));
  };

  const handleSurfaceChange = (nextSurface: SurfacePresetId) => {
    setForm((prev) => ({
      ...prev,
      surface: nextSurface,
      customCoverage:
        nextSurface === 'custom'
          ? prev.customCoverage
          : String(SURFACE_COVERAGE_PRESETS[nextSurface][prev.units]),
    }));
  };

  const parsedInput: PaintInput = useMemo(
    () => ({
      units: form.units,
      mode: form.mode,
      length: parseNum(form.length),
      width: parseNum(form.width),
      height: parseNum(form.height),
      includeCeiling: form.includeCeiling,
      walls: form.walls.map((w) => ({
        id: w.id,
        label: w.label,
        width: parseNum(w.width),
        height: parseNum(w.height),
      })),
      doors: parseNonNegOrZero(form.doors),
      doorArea: parseNonNegOrZero(form.doorArea),
      windows: parseNonNegOrZero(form.windows),
      windowArea: parseNonNegOrZero(form.windowArea),
      customCutout: parseNonNegOrZero(form.customCutout),
      surface: form.surface,
      customCoverage: parseNum(form.customCoverage),
      coats: form.coats,
      includePrimer: form.includePrimer,
      primerCoverage: parseNum(form.primerCoverage),
      wastePct: form.wastePct,
      prices: {
        large: parseNonNegOrZero(activePrices.large),
        medium: parseNonNegOrZero(activePrices.medium),
        small: parseNonNegOrZero(activePrices.small),
      },
    }),
    [form, activePrices],
  );

  const result = useMemo(() => calculatePaint(parsedInput), [parsedInput]);
  const csv = result.ok ? buildPaintCsv(result.data, ui) : '';
  const shoppingList = result.ok ? buildShoppingListText(result.data, ui) : '';

  const fmtArea = (n: number) =>
    formatNumber(lang, n, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const fmtVol = (n: number) =>
    formatNumber(lang, n, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtMoney = (n: number) =>
    `${currency}${formatNumber(lang, n, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const fmtInt = (n: number) => formatNumber(lang, n, { maximumFractionDigits: 0 });

  const formatMixSummary = (mix: PaintCalculation['paintMix']): string => {
    const parts = mix.items
      .filter((item) => item.count > 0)
      .map((item) => `${fmtInt(item.count)} × ${containerLabel(item.id)}`);
    return parts.join(' + ');
  };

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.inputsHeading}</h2>

        <div className="stack">
          <span>{ui.unitsLabel}</span>
          <div className="actions" role="group" aria-label={ui.unitsLabel}>
            <button
              type="button"
              className="btn"
              aria-pressed={form.units === 'imperial'}
              onClick={() => setUnits('imperial')}
            >
              {ui.unitsImperial}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={form.units === 'metric'}
              onClick={() => setUnits('metric')}
            >
              {ui.unitsMetric}
            </button>
          </div>
        </div>

        <div className="stack">
          <span>{ui.modeLabel}</span>
          <div className="actions" role="group" aria-label={ui.modeLabel}>
            <button
              type="button"
              className="btn"
              aria-pressed={form.mode === 'room'}
              onClick={() => setForm((prev) => ({ ...prev, mode: 'room' }))}
            >
              {ui.modeRoom}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={form.mode === 'walls'}
              onClick={() => setForm((prev) => ({ ...prev, mode: 'walls' }))}
            >
              {ui.modeWalls}
            </button>
          </div>
        </div>

        {form.mode === 'room' ? (
          <div className="stack">
            <div className="pair">
              <label>
                {`${ui.lengthLabel} (${lenUnit})`}
                <input
                  type="number"
                  min={0.1}
                  max={form.units === 'imperial' ? 500 : 150}
                  step="any"
                  value={form.length}
                  onChange={(e) => setForm((prev) => ({ ...prev, length: e.target.value }))}
                />
              </label>
              <label>
                {`${ui.widthLabel} (${lenUnit})`}
                <input
                  type="number"
                  min={0.1}
                  max={form.units === 'imperial' ? 500 : 150}
                  step="any"
                  value={form.width}
                  onChange={(e) => setForm((prev) => ({ ...prev, width: e.target.value }))}
                />
              </label>
            </div>
            <label>
              {`${ui.heightLabel} (${lenUnit})`}
              <input
                type="number"
                min={0.1}
                max={form.units === 'imperial' ? 500 : 150}
                step="any"
                value={form.height}
                onChange={(e) => setForm((prev) => ({ ...prev, height: e.target.value }))}
              />
            </label>
            <label className="row">
              <input
                type="checkbox"
                checked={form.includeCeiling}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, includeCeiling: e.target.checked }))
                }
              />
              <span>{ui.includeCeiling}</span>
            </label>
          </div>
        ) : (
          <div className="stack">
            <h3>{ui.wallsListHeading}</h3>
            {form.walls.map((wall, idx) => (
              <div key={wall.id} className="panel stack">
                <div className="row">
                  <strong>{`${ui.wallLabelPrefix} ${idx + 1}`}</strong>
                  <button
                    type="button"
                    className="btn"
                    disabled={form.walls.length <= 1}
                    onClick={() => removeWall(wall.id)}
                  >
                    {ui.removeWall}
                  </button>
                </div>
                <div className="pair">
                  <label>
                    {`${ui.wallWidthLabel} (${lenUnit})`}
                    <input
                      type="number"
                      min={0.1}
                      max={form.units === 'imperial' ? 500 : 150}
                      step="any"
                      value={wall.width}
                      onChange={(e) => updateWall(wall.id, 'width', e.target.value)}
                    />
                  </label>
                  <label>
                    {`${ui.wallHeightLabel} (${lenUnit})`}
                    <input
                      type="number"
                      min={0.1}
                      max={form.units === 'imperial' ? 500 : 150}
                      step="any"
                      value={wall.height}
                      onChange={(e) => updateWall(wall.id, 'height', e.target.value)}
                    />
                  </label>
                </div>
              </div>
            ))}
            <div className="actions">
              <button
                type="button"
                className="btn"
                disabled={form.walls.length >= MAX_WALLS}
                onClick={addWall}
              >
                {ui.addWall}
              </button>
            </div>
          </div>
        )}

        <h3>{ui.deductionsHeading}</h3>
        <div className="pair">
          <label>
            {ui.doorsCountLabel}
            <input
              type="number"
              min={0}
              max={MAX_OPENINGS}
              step={1}
              value={form.doors}
              onChange={(e) => setForm((prev) => ({ ...prev, doors: e.target.value }))}
            />
          </label>
          <label>
            {`${ui.doorAreaLabel} (${areaUnit})`}
            <input
              type="number"
              min={0}
              step="any"
              value={form.doorArea}
              onChange={(e) => setForm((prev) => ({ ...prev, doorArea: e.target.value }))}
            />
          </label>
        </div>
        <div className="pair">
          <label>
            {ui.windowsCountLabel}
            <input
              type="number"
              min={0}
              max={MAX_OPENINGS}
              step={1}
              value={form.windows}
              onChange={(e) => setForm((prev) => ({ ...prev, windows: e.target.value }))}
            />
          </label>
          <label>
            {`${ui.windowAreaLabel} (${areaUnit})`}
            <input
              type="number"
              min={0}
              step="any"
              value={form.windowArea}
              onChange={(e) => setForm((prev) => ({ ...prev, windowArea: e.target.value }))}
            />
          </label>
        </div>
        <label>
          {`${ui.customCutoutLabel} (${areaUnit})`}
          <input
            type="number"
            min={0}
            step="any"
            value={form.customCutout}
            onChange={(e) => setForm((prev) => ({ ...prev, customCutout: e.target.value }))}
          />
        </label>

        <h3>{ui.surfaceHeading}</h3>
        <label>
          {ui.surfacePresetLabel}
          <select
            value={form.surface}
            onChange={(e) => handleSurfaceChange(e.target.value as SurfacePresetId)}
          >
            <option value="smooth">
              {`${ui.surfaceSmooth} (${SURFACE_COVERAGE_PRESETS.smooth[form.units]} ${covUnit})`}
            </option>
            <option value="light_texture">
              {`${ui.surfaceLight} (${SURFACE_COVERAGE_PRESETS.light_texture[form.units]} ${covUnit})`}
            </option>
            <option value="heavy_texture">
              {`${ui.surfaceHeavy} (${SURFACE_COVERAGE_PRESETS.heavy_texture[form.units]} ${covUnit})`}
            </option>
            <option value="bare_drywall">
              {`${ui.surfaceBare} (${SURFACE_COVERAGE_PRESETS.bare_drywall[form.units]} ${covUnit})`}
            </option>
            <option value="masonry">
              {`${ui.surfaceMasonry} (${SURFACE_COVERAGE_PRESETS.masonry[form.units]} ${covUnit})`}
            </option>
            <option value="custom">{ui.surfaceCustom}</option>
          </select>
        </label>

        {form.surface === 'custom' && (
          <label>
            {`${ui.customCoverageLabel} (${covUnit})`}
            <input
              type="number"
              min={0.5}
              step="any"
              value={form.customCoverage}
              onChange={(e) => setForm((prev) => ({ ...prev, customCoverage: e.target.value }))}
            />
          </label>
        )}

        <Range
          label={ui.coatsLabel}
          value={form.coats}
          min={1}
          max={MAX_COATS}
          step={1}
          onChange={(coats) => setForm((prev) => ({ ...prev, coats }))}
        />

        <label className="row">
          <input
            type="checkbox"
            checked={form.includePrimer}
            onChange={(e) => setForm((prev) => ({ ...prev, includePrimer: e.target.checked }))}
          />
          <span>{ui.includePrimer}</span>
        </label>

        {form.includePrimer && (
          <label>
            {`${ui.primerCoverageLabel} (${covUnit})`}
            <input
              type="number"
              min={0.5}
              step="any"
              value={form.primerCoverage}
              onChange={(e) => setForm((prev) => ({ ...prev, primerCoverage: e.target.value }))}
            />
          </label>
        )}

        <Range
          label={ui.wasteLabel}
          value={form.wastePct}
          min={0}
          max={MAX_WASTE_PCT}
          step={1}
          unit="%"
          onChange={(wastePct) => setForm((prev) => ({ ...prev, wastePct }))}
        />

        <h3>{ui.pricesHeading}</h3>
        <div className="pair">
          <label>
            {`${containerLabel('large')} (${currency})`}
            <input
              type="number"
              min={0}
              step="any"
              value={activePrices.large}
              onChange={(e) => setPrice('large', e.target.value)}
            />
          </label>
          <label>
            {`${containerLabel('medium')} (${currency})`}
            <input
              type="number"
              min={0}
              step="any"
              value={activePrices.medium}
              onChange={(e) => setPrice('medium', e.target.value)}
            />
          </label>
        </div>
        <label>
          {`${containerLabel('small')} (${currency})`}
          <input
            type="number"
            min={0}
            step="any"
            value={activePrices.small}
            onChange={(e) => setPrice('small', e.target.value)}
          />
        </label>

        <div className="actions">
          <button type="button" className="btn" onClick={() => setForm(createInitialForm())}>
            {ui.resetDefaults}
          </button>
        </div>
      </div>

      <div className="panel stack">
        <h2>{ui.resultsHeading}</h2>

        {!result.ok ? (
          <p role="alert">{getErrorText(result.error, ui)}</p>
        ) : (
          <div className="stack" aria-live="polite">
            <div className="pair">
              <div className="stack">
                <span className="meta">{ui.statPaintableArea}</span>
                <span className="stat" dir="ltr">
                  {`${fmtArea(result.data.totalPaintableArea)} ${areaUnit}`}
                </span>
                <span className="meta" dir="ltr">
                  {`${fmtArea(result.data.totalPaintableAreaAlt)} ${areaAltUnit}`}
                </span>
              </div>
              <div className="stack">
                <span className="meta">{ui.statPaintNeeded}</span>
                <span className="stat" dir="ltr">
                  {`${fmtVol(result.data.paintVolume)} ${volUnit}`}
                </span>
                <span className="meta" dir="ltr">
                  {`${fmtVol(result.data.paintVolumeAlt)} ${volAltUnit}`}
                </span>
              </div>
            </div>

            <div className="pair">
              <div className="stack">
                <span className="meta">{ui.statOptimalCans}</span>
                <span className="stat" dir="ltr">
                  {`${fmtInt(result.data.paintMix.totalCans)} ${ui.unitCans}`}
                </span>
                <span className="meta" dir="ltr">
                  {formatMixSummary(result.data.paintMix)}
                </span>
              </div>
              <div className="stack">
                <span className="meta">{ui.statEstimatedCost}</span>
                <span className="stat" dir="ltr">
                  {fmtMoney(result.data.paintMix.totalCost)}
                </span>
                <span className="meta" dir="ltr">
                  {`${ui.leftoverVolume}: ${fmtVol(result.data.paintMix.leftoverVolume)} ${volUnit}`}
                </span>
              </div>
            </div>

            <h3>{ui.previewHeading}</h3>
            <WallElevationPreview
              data={result.data}
              doors={Math.max(0, Math.round(parsedInput.doors))}
              windows={Math.max(0, Math.round(parsedInput.windows))}
              ui={ui}
              lang={lang}
            />

            <h3>{ui.paintMixTitle}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colContainer}</th>
                    <th>{ui.colQty}</th>
                    <th>{ui.colUnitPrice}</th>
                    <th>{ui.colSubtotal}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.data.paintMix.items.map((item) => (
                    <tr key={item.id}>
                      <td>{containerLabel(item.id)}</td>
                      <td dir="ltr">
                        <strong>{fmtInt(item.count)}</strong>
                      </td>
                      <td dir="ltr">{fmtMoney(item.unitPrice)}</td>
                      <td dir="ltr">{fmtMoney(item.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {result.data.includePrimer && result.data.primerMix && (
              <div className="stack">
                <h3>{ui.primerMixTitle}</h3>
                <div className="row">
                  <span>{ui.primerNeeded}</span>
                  <strong dir="ltr">
                    {`${fmtVol(result.data.primerVolume)} ${volUnit} (${fmtVol(result.data.primerVolumeAlt)} ${volAltUnit})`}
                  </strong>
                </div>
                <div className="meta" dir="ltr">
                  {formatMixSummary(result.data.primerMix)}
                </div>
              </div>
            )}

            <h3>{ui.breakdownHeading}</h3>
            <div className="stack">
              <div className="row">
                <span>{ui.grossWallArea}</span>
                <strong dir="ltr">{`${fmtArea(result.data.grossWallArea)} ${areaUnit}`}</strong>
              </div>
              <div className="row">
                <span>{ui.doorDeduction}</span>
                <strong dir="ltr">{`-${fmtArea(result.data.doorDeductionArea)} ${areaUnit}`}</strong>
              </div>
              <div className="row">
                <span>{ui.windowDeduction}</span>
                <strong dir="ltr">{`-${fmtArea(result.data.windowDeductionArea)} ${areaUnit}`}</strong>
              </div>
              {result.data.customCutoutArea > 0 && (
                <div className="row">
                  <span>{ui.customCutoutLabel}</span>
                  <strong dir="ltr">{`-${fmtArea(result.data.customCutoutArea)} ${areaUnit}`}</strong>
                </div>
              )}
              <div className="row">
                <span>{ui.netWallArea}</span>
                <strong dir="ltr">{`${fmtArea(result.data.netWallArea)} ${areaUnit}`}</strong>
              </div>
              {result.data.ceilingArea > 0 && (
                <div className="row">
                  <span>{ui.ceilingArea}</span>
                  <strong dir="ltr">{`${fmtArea(result.data.ceilingArea)} ${areaUnit}`}</strong>
                </div>
              )}
              <div className="row">
                <span>{ui.coatedArea}</span>
                <strong dir="ltr">{`${fmtArea(result.data.coatedArea)} ${areaUnit}`}</strong>
              </div>
              <div className="row">
                <span>{ui.areaWithBuffer}</span>
                <strong dir="ltr">{`${fmtArea(result.data.totalAreaWithBuffer)} ${areaUnit}`}</strong>
              </div>
              <div className="row">
                <span>{ui.coverageRateLabel}</span>
                <strong dir="ltr">{`${fmtArea(result.data.coverageRate)} ${covUnit}`}</strong>
              </div>
              <div className="row">
                <span>{ui.purchasedVolume}</span>
                <strong dir="ltr">{`${fmtVol(result.data.paintMix.totalVolume)} ${volUnit}`}</strong>
              </div>
              <div className="row">
                <span>{ui.leftoverVolume}</span>
                <strong dir="ltr">{`${fmtVol(result.data.paintMix.leftoverVolume)} ${volUnit}`}</strong>
              </div>
            </div>

            <div className="actions">
              <Copy common={common} text={shoppingList}>
                {ui.copyShoppingList}
              </Copy>
              <Download
                common={common}
                text={'\ufeff' + csv}
                name="paint-estimate.csv"
                type="text/csv"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
