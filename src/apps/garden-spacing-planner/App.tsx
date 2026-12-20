import { useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  BED_PRESETS,
  buildGardenCsv,
  calculateGardenPlan,
  CM_PER_IN,
  CROP_PRESETS,
  DEFAULT_GARDEN_INPUT,
  getCropColor,
  IN_PER_FT,
  LIMITS,
  M_PER_FT,
  type BedPreset,
  type CropId,
  type GardenErrorCode,
  type GardenInput,
  type GardenPlan,
  type PlantingPattern,
  type UnitSystem,
} from './garden';

type FormState = {
  units: UnitSystem;
  width: string;
  length: string;
  depth: string;
  spacing: string;
  crop: CropId;
  pattern: PlantingPattern;
};

const CROP_UI_KEY: Record<CropId, string> = {
  tomatoes: 'cropTomatoes',
  peppers: 'cropPeppers',
  lettuce: 'cropLettuce',
  carrots: 'cropCarrots',
  radishes: 'cropRadishes',
  spinach: 'cropSpinach',
  bushBeans: 'cropBushBeans',
  basil: 'cropBasil',
  cucumbers: 'cropCucumbers',
  broccoli: 'cropBroccoli',
  onions: 'cropOnions',
  strawberries: 'cropStrawberries',
  custom: 'cropCustom',
};

const PRESET_UI_KEY: Record<BedPreset['id'], string> = {
  '4x4': 'preset4x4',
  '4x8': 'preset4x8',
  '2x6': 'preset2x6',
  '120x240cm': 'preset120x240',
};

const ERROR_UI_KEY: Record<GardenErrorCode, string> = {
  invalidBedSize: 'errorInvalidBedSize',
  invalidDepth: 'errorInvalidDepth',
  invalidSpacing: 'errorInvalidSpacing',
  spacingTooLarge: 'errorSpacingTooLarge',
};

function toFormState(input: GardenInput): FormState {
  return {
    units: input.units,
    width: String(input.width),
    length: String(input.length),
    depth: String(input.depth),
    spacing: String(input.spacing),
    crop: input.crop,
    pattern: input.pattern,
  };
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function convertValue(raw: string, factor: number, decimals: number): string {
  const num = parseField(raw);
  if (!Number.isFinite(num) || num <= 0) return raw;
  const scale = 10 ** decimals;
  const rounded = Math.round(num * factor * scale) / scale;
  return String(rounded > 0 ? rounded : num * factor);
}

function BedLayoutSvg({
  plan,
  lang,
  ui,
}: {
  plan: GardenPlan;
  lang: AppProps['lang'];
  ui: Record<string, string>;
}) {
  const viewW = 640;
  const padX = 54;
  const padTop = 36;
  const padBottom = 42;
  const maxInnerW = viewW - padX * 2;
  const maxInnerH = 340;
  const minInnerH = 110;

  const aspect = plan.lengthIn / plan.widthIn;
  let innerW = maxInnerW;
  let innerH = innerW / aspect;
  if (innerH > maxInnerH) {
    innerH = maxInnerH;
    innerW = innerH * aspect;
  } else if (innerH < minInnerH && aspect > 0) {
    innerH = minInnerH;
    innerW = Math.min(maxInnerW, innerH * aspect);
  }

  const bedX = (viewW - innerW) / 2;
  const bedY = padTop;
  const viewH = Math.ceil(bedY + innerH + padBottom);
  const scaleX = innerW / plan.lengthIn;
  const scaleY = innerH / plan.widthIn;
  const canopyRadius = Math.max(
    2.5,
    Math.min(plan.spacingIn * 0.44 * Math.min(scaleX, scaleY), 46),
  );
  const dotRadius = Math.max(1.2, Math.min(canopyRadius * 0.24, 5));
  const color = getCropColor(plan.crop);

  const lengthVal =
    plan.units === 'imperial'
      ? plan.lengthIn / IN_PER_FT
      : (plan.lengthIn / IN_PER_FT) * M_PER_FT;
  const widthVal =
    plan.units === 'imperial'
      ? plan.widthIn / IN_PER_FT
      : (plan.widthIn / IN_PER_FT) * M_PER_FT;
  const lenUnit = plan.units === 'imperial' ? ui.unitFt : ui.unitM;
  const spacingVal =
    plan.units === 'imperial' ? plan.spacingIn : plan.spacingIn * CM_PER_IN;
  const spacingUnit = plan.units === 'imperial' ? ui.unitIn : ui.unitCm;

  const fmtDim = (v: number) =>
    formatNumber(lang, v, { maximumFractionDigits: plan.units === 'imperial' ? 2 : 2 });

  const frameThickness = 8;

  // Grid guides for rectangular pattern
  const showRectGuides =
    plan.active.pattern === 'rectangular' &&
    !plan.active.pointsTruncated &&
    plan.active.rows <= 18 &&
    plan.active.cols <= 36;

  return (
    <div style={{ width: '100%', overflow: 'hidden' }}>
      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
        role="img"
        aria-label={ui.mapAriaLabel}
        style={{ width: '100%', height: 'auto', display: 'block', maxHeight: '420px' }}
      >
        {/* Outer raised bed wood frame */}
        <rect
          x={bedX - frameThickness}
          y={bedY - frameThickness}
          width={innerW + frameThickness * 2}
          height={innerH + frameThickness * 2}
          rx={6}
          fill="#92400e"
          stroke="#78350f"
          strokeWidth={1.5}
        />

        {/* Soil interior */}
        <rect
          x={bedX}
          y={bedY}
          width={innerW}
          height={innerH}
          rx={2}
          fill="#fef3c7"
          stroke="#b45309"
          strokeWidth={1}
        />

        {/* Subtle spacing guide lines for rectangular grids */}
        {showRectGuides &&
          Array.from({ length: Math.max(0, plan.active.cols - 1) }, (_, idx) => {
            const x = bedX + ((idx + 1) * innerW) / plan.active.cols;
            return (
              <line
                key={`v-${idx}`}
                x1={x}
                y1={bedY}
                x2={x}
                y2={bedY + innerH}
                stroke="#d97706"
                strokeOpacity={0.25}
                strokeWidth={1}
                strokeDasharray="3 3"
              />
            );
          })}
        {showRectGuides &&
          Array.from({ length: Math.max(0, plan.active.rows - 1) }, (_, idx) => {
            const y = bedY + ((idx + 1) * innerH) / plan.active.rows;
            return (
              <line
                key={`h-${idx}`}
                x1={bedX}
                y1={y}
                x2={bedX + innerW}
                y2={y}
                stroke="#d97706"
                strokeOpacity={0.25}
                strokeWidth={1}
                strokeDasharray="3 3"
              />
            );
          })}

        {/* Plant canopies and center markers */}
        {!plan.active.pointsTruncated &&
          plan.active.points.map((pt, index) => {
            const cx = bedX + pt.xIn * scaleX;
            const cy = bedY + pt.yIn * scaleY;
            return (
              <g key={`${pt.row}-${pt.col}-${index}`}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={canopyRadius}
                  fill={color}
                  fillOpacity={0.2}
                  stroke={color}
                  strokeWidth={1.25}
                  strokeOpacity={0.85}
                />
                <circle cx={cx} cy={cy} r={dotRadius} fill={color} />
              </g>
            );
          })}

        {/* Top length dimension label */}
        <text
          x={bedX + innerW / 2}
          y={bedY - frameThickness - 10}
          textAnchor="middle"
          fontSize="13"
          fontWeight="600"
          fill="currentColor"
        >
          {`${fmtDim(lengthVal)} ${lenUnit}`}
        </text>

        {/* Left width dimension label */}
        <text
          x={bedX - frameThickness - 12}
          y={bedY + innerH / 2}
          textAnchor="middle"
          fontSize="13"
          fontWeight="600"
          fill="currentColor"
          transform={`rotate(-90 ${bedX - frameThickness - 12} ${bedY + innerH / 2})`}
        >
          {`${fmtDim(widthVal)} ${lenUnit}`}
        </text>

        {/* Bottom legend text */}
        <text
          x={bedX + innerW / 2}
          y={bedY + innerH + frameThickness + 22}
          textAnchor="middle"
          fontSize="12"
          fill="currentColor"
          opacity={0.85}
        >
          {`${ui.mapLegendSpacing}: ${fmtDim(spacingVal)} ${spacingUnit} · ${formatNumber(lang, plan.active.totalPlants, { maximumFractionDigits: 0 })} ${ui.unitPlants}`}
        </text>
      </svg>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_GARDEN_INPUT));

  const setUnits = (nextUnits: UnitSystem) => {
    setForm((prev) => {
      if (prev.units === nextUnits) return prev;
      const bedFactor = nextUnits === 'metric' ? M_PER_FT : 1 / M_PER_FT;
      const smallFactor = nextUnits === 'metric' ? CM_PER_IN : 1 / CM_PER_IN;

      return {
        ...prev,
        units: nextUnits,
        width: convertValue(prev.width, bedFactor, 3),
        length: convertValue(prev.length, bedFactor, 3),
        depth: convertValue(prev.depth, smallFactor, 2),
        spacing: convertValue(prev.spacing, smallFactor, 2),
      };
    });
  };

  const applyPreset = (preset: BedPreset) => {
    setForm((prev) => {
      const cropPreset =
        prev.crop !== 'custom' ? CROP_PRESETS.find((c) => c.id === prev.crop) : undefined;
      const nextSpacing = cropPreset
        ? String(preset.units === 'imperial' ? cropPreset.spacingIn : cropPreset.spacingCm)
        : prev.units === preset.units
          ? prev.spacing
          : convertValue(
              prev.spacing,
              preset.units === 'metric' ? CM_PER_IN : 1 / CM_PER_IN,
              2,
            );
      return {
        ...prev,
        units: preset.units,
        width: String(preset.width),
        length: String(preset.length),
        depth: String(preset.depth),
        spacing: nextSpacing,
      };
    });
  };

  const selectCrop = (cropId: CropId) => {
    setForm((prev) => {
      if (cropId === 'custom') return { ...prev, crop: 'custom' };
      const preset = CROP_PRESETS.find((c) => c.id === cropId);
      if (!preset) return prev;
      const spacing = prev.units === 'imperial' ? preset.spacingIn : preset.spacingCm;
      return {
        ...prev,
        crop: cropId,
        spacing: String(spacing),
      };
    });
  };

  const updateDimension =
    (field: 'width' | 'length' | 'depth') => (value: string) => {
      setForm((prev) => ({ ...prev, [field]: value }));
    };

  const updateSpacing = (value: string) => {
    setForm((prev) => ({ ...prev, spacing: value, crop: 'custom' }));
  };

  const setPattern = (pattern: PlantingPattern) => {
    setForm((prev) => ({ ...prev, pattern }));
  };

  const reset = () => {
    setForm(toFormState(DEFAULT_GARDEN_INPUT));
  };

  const input: GardenInput = {
    units: form.units,
    width: parseField(form.width),
    length: parseField(form.length),
    depth: parseField(form.depth),
    spacing: parseField(form.spacing),
    crop: form.crop,
    pattern: form.pattern,
  };

  const result = calculateGardenPlan(input);
  const lenUnit = form.units === 'imperial' ? ui.unitFt : ui.unitM;
  const smallUnit = form.units === 'imperial' ? ui.unitIn : ui.unitCm;

  const minBed = form.units === 'imperial' ? LIMITS.minBedFt : LIMITS.minBedM;
  const maxBed = form.units === 'imperial' ? LIMITS.maxBedFt : LIMITS.maxBedM;
  const minDepth = form.units === 'imperial' ? LIMITS.minDepthIn : LIMITS.minDepthCm;
  const maxDepth = form.units === 'imperial' ? LIMITS.maxDepthIn : LIMITS.maxDepthCm;
  const minSpacing = form.units === 'imperial' ? LIMITS.minSpacingIn : LIMITS.minSpacingCm;
  const maxSpacing = form.units === 'imperial' ? LIMITS.maxSpacingIn : LIMITS.maxSpacingCm;

  const cropLabel = ui[CROP_UI_KEY[form.crop]] ?? form.crop;
  const patternLabel =
    form.pattern === 'triangular' ? ui.patternTriangular : ui.patternRectangular;

  const csv = result.ok ? buildGardenCsv(result.value, cropLabel, patternLabel, ui) : '';

  const fmtInt = (v: number) => formatNumber(lang, v, { maximumFractionDigits: 0 });
  const fmt1 = (v: number) =>
    formatNumber(lang, v, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const fmt2 = (v: number) =>
    formatNumber(lang, v, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const formatGridSummary = (rows: number, evenCols: number, oddCols: number, isTri: boolean) => {
    if (!isTri || evenCols === oddCols) return `${fmtInt(rows)} × ${fmtInt(evenCols)}`;
    return `${fmtInt(rows)} ${ui.unitRows} (${fmtInt(evenCols)}/${fmtInt(oddCols)} ${ui.unitEvenOdd})`;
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
          <span>{ui.bedPresetsLabel}</span>
          <div className="actions" role="group" aria-label={ui.bedPresetsLabel}>
            {BED_PRESETS.map((preset) => {
              const isActive =
                form.units === preset.units &&
                Number(form.width) === preset.width &&
                Number(form.length) === preset.length &&
                Number(form.depth) === preset.depth;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className="btn"
                  aria-pressed={isActive}
                  onClick={() => applyPreset(preset)}
                >
                  {ui[PRESET_UI_KEY[preset.id]]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pair">
          <label>
            {`${ui.widthLabel} (${lenUnit})`}
            <input
              type="number"
              min={minBed}
              max={maxBed}
              step="any"
              value={form.width}
              onChange={(e) => updateDimension('width')(e.target.value)}
            />
          </label>
          <label>
            {`${ui.lengthLabel} (${lenUnit})`}
            <input
              type="number"
              min={minBed}
              max={maxBed}
              step="any"
              value={form.length}
              onChange={(e) => updateDimension('length')(e.target.value)}
            />
          </label>
        </div>

        <div className="pair">
          <label>
            {`${ui.depthLabel} (${smallUnit})`}
            <input
              type="number"
              min={minDepth}
              max={maxDepth}
              step="any"
              value={form.depth}
              onChange={(e) => updateDimension('depth')(e.target.value)}
            />
          </label>
          <label>
            {`${ui.spacingLabel} (${smallUnit})`}
            <input
              type="number"
              min={minSpacing}
              max={maxSpacing}
              step="any"
              value={form.spacing}
              onChange={(e) => updateSpacing(e.target.value)}
            />
          </label>
        </div>

        <div className="stack">
          <span>{ui.patternLabel}</span>
          <div className="actions" role="group" aria-label={ui.patternLabel}>
            <button
              type="button"
              className="btn"
              aria-pressed={form.pattern === 'rectangular'}
              onClick={() => setPattern('rectangular')}
            >
              {ui.patternRectangular}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={form.pattern === 'triangular'}
              onClick={() => setPattern('triangular')}
            >
              {ui.patternTriangular}
            </button>
          </div>
        </div>

        <div className="stack">
          <span>{ui.cropLabel}</span>
          <div
            role="group"
            aria-label={ui.cropLabel}
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(128px, 1fr))',
              gap: '0.5rem',
            }}
          >
            {CROP_PRESETS.map((crop) => {
              const spacingDisplay =
                form.units === 'imperial'
                  ? `${crop.spacingIn} ${ui.unitIn}`
                  : `${crop.spacingCm} ${ui.unitCm}`;
              return (
                <button
                  key={crop.id}
                  type="button"
                  className="btn"
                  aria-pressed={form.crop === crop.id}
                  onClick={() => selectCrop(crop.id)}
                  style={{
                    justifyContent: 'space-between',
                    paddingInline: '0.65rem',
                    fontSize: '0.9rem',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                    <span
                      aria-hidden="true"
                      style={{
                        width: '0.6rem',
                        height: '0.6rem',
                        borderRadius: '999px',
                        backgroundColor: crop.color,
                        flexShrink: 0,
                      }}
                    />
                    <span>{ui[CROP_UI_KEY[crop.id]]}</span>
                  </span>
                  <span className="meta" dir="ltr">
                    {spacingDisplay}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              className="btn"
              aria-pressed={form.crop === 'custom'}
              onClick={() => selectCrop('custom')}
              style={{ justifyContent: 'center', fontSize: '0.9rem' }}
            >
              {ui.cropCustom}
            </button>
          </div>
        </div>

        <div className="actions">
          <button type="button" className="btn" onClick={reset}>
            {ui.resetDefaults}
          </button>
        </div>
      </div>

      <div className="panel stack">
        <h2>{ui.resultsHeading}</h2>

        {result.ok ? (
          <div className="stack" aria-live="polite">
            <div className="pair">
              <div className="stack">
                <span>{ui.plantsFitLabel}</span>
                <span className="stat" dir="ltr">
                  {fmtInt(result.value.active.totalPlants)}
                </span>
                <span className="meta" dir="ltr">
                  {`${cropLabel} · ${patternLabel}`}
                </span>
              </div>

              <div className="stack">
                <span>{ui.soilVolumeLabel}</span>
                <span className="stat" dir="ltr">
                  {form.units === 'imperial'
                    ? `${fmt2(result.value.soil.cuFt)} ${ui.unitCuFt}`
                    : `${fmt1(result.value.soil.liters)} ${ui.unitL}`}
                </span>
                <span className="meta" dir="ltr">
                  {form.units === 'imperial'
                    ? `${fmt2(result.value.soil.cuYd)} ${ui.unitCuYd} · ${fmt1(result.value.soil.liters)} ${ui.unitL}`
                    : `${fmt2(result.value.soil.cuFt)} ${ui.unitCuFt} · ${fmt1(result.value.soil.usGal)} ${ui.unitGal}`}
                </span>
              </div>
            </div>

            <div className="stack">
              <div className="row">
                <span>{ui.soilBagsLabel}</span>
                <strong dir="ltr">
                  {form.units === 'imperial'
                    ? `${fmtInt(result.value.soil.bags15CuFt)} ${ui.unitBags} (${ui.bag15CuFt})`
                    : `${fmtInt(result.value.soil.bags40L)} ${ui.unitBags} (${ui.bag40L})`}
                </strong>
              </div>
              <div className="row">
                <span>{ui.bedAreaLabel}</span>
                <strong dir="ltr">
                  {form.units === 'imperial'
                    ? `${fmt2(result.value.areaSqFt)} ${ui.unitSqFt} (${fmt2(result.value.areaSqM)} ${ui.unitSqM})`
                    : `${fmt2(result.value.areaSqM)} ${ui.unitSqM} (${fmt2(result.value.areaSqFt)} ${ui.unitSqFt})`}
                </strong>
              </div>
              <div className="row">
                <span>{ui.gridLayoutLabel}</span>
                <strong dir="ltr">
                  {formatGridSummary(
                    result.value.active.rows,
                    result.value.active.evenRowCols,
                    result.value.active.oddRowCols,
                    result.value.active.pattern === 'triangular',
                  )}
                </strong>
              </div>
              <div className="row">
                <span>{ui.densityLabel}</span>
                <strong dir="ltr">
                  {form.units === 'imperial'
                    ? `${fmt2(result.value.active.plantsPerSqFt)} ${ui.unitPerSqFt}`
                    : `${fmt2(result.value.active.plantsPerSqM)} ${ui.unitPerSqM}`}
                </strong>
              </div>
              <div className="row">
                <span>{ui.extraPlantsLabel}</span>
                <strong dir="ltr">
                  {result.value.extraPlantsTriangular > 0
                    ? `+${fmtInt(result.value.extraPlantsTriangular)} ${ui.extraPlantsSuffix} (+${fmt1(result.value.efficiencyGainPct)}%)`
                    : ui.sameCountNote}
                </strong>
              </div>
            </div>

            <h3>{ui.mapHeading}</h3>
            {result.value.active.pointsTruncated ? (
              <p className="meta">{ui.mapTruncatedNote}</p>
            ) : (
              <BedLayoutSvg plan={result.value} lang={lang} ui={ui} />
            )}

            <h3>{ui.comparisonHeading}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.tableMetricHeader}</th>
                    <th>{ui.tableValueHeader}</th>
                    <th>{ui.tableNoteHeader}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>{ui.rowRectLabel}</td>
                    <td dir="ltr">
                      <strong>{`${fmtInt(result.value.rectangular.totalPlants)} ${ui.unitPlants}`}</strong>
                    </td>
                    <td>{`${formatGridSummary(result.value.rectangular.rows, result.value.rectangular.evenRowCols, result.value.rectangular.oddRowCols, false)} · ${ui.rowRectNote}`}</td>
                  </tr>
                  <tr>
                    <td>{ui.rowTriLabel}</td>
                    <td dir="ltr">
                      <strong>{`${fmtInt(result.value.triangular.totalPlants)} ${ui.unitPlants}`}</strong>
                    </td>
                    <td>{`${formatGridSummary(result.value.triangular.rows, result.value.triangular.evenRowCols, result.value.triangular.oddRowCols, true)} · ${ui.rowTriNote}`}</td>
                  </tr>
                  <tr>
                    <td>{ui.rowGainLabel}</td>
                    <td dir="ltr">
                      <strong>{`+${fmtInt(result.value.extraPlantsTriangular)} (+${fmt1(result.value.efficiencyGainPct)}%)`}</strong>
                    </td>
                    <td>{ui.rowGainNote}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <h3>{ui.soilTableHeading}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.soilUnitHeader}</th>
                    <th>{ui.soilQtyHeader}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>{ui.soilCuFtRow}</td>
                    <td dir="ltr">{`${fmt2(result.value.soil.cuFt)} ${ui.unitCuFt}`}</td>
                  </tr>
                  <tr>
                    <td>{ui.soilCuYdRow}</td>
                    <td dir="ltr">{`${fmt2(result.value.soil.cuYd)} ${ui.unitCuYd}`}</td>
                  </tr>
                  <tr>
                    <td>{ui.soilLitersRow}</td>
                    <td dir="ltr">{`${fmt1(result.value.soil.liters)} ${ui.unitL}`}</td>
                  </tr>
                  <tr>
                    <td>{ui.soilUsGalRow}</td>
                    <td dir="ltr">{`${fmt1(result.value.soil.usGal)} ${ui.unitGal}`}</td>
                  </tr>
                  <tr>
                    <td>{ui.bag15CuFt}</td>
                    <td dir="ltr">
                      <strong>{`${fmtInt(result.value.soil.bags15CuFt)} ${ui.unitBags}`}</strong>
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.bag2CuFt}</td>
                    <td dir="ltr">
                      <strong>{`${fmtInt(result.value.soil.bags2CuFt)} ${ui.unitBags}`}</strong>
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.bag40L}</td>
                    <td dir="ltr">
                      <strong>{`${fmtInt(result.value.soil.bags40L)} ${ui.unitBags}`}</strong>
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.bag50L}</td>
                    <td dir="ltr">
                      <strong>{`${fmtInt(result.value.soil.bags50L)} ${ui.unitBags}`}</strong>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="actions">
              <Copy common={common} text={csv} />
              <Download
                common={common}
                text={'\ufeff' + csv}
                name="garden-spacing-plan.csv"
                type="text/csv"
              />
            </div>
          </div>
        ) : (
          <p role="alert">{ui[ERROR_UI_KEY[result.error]]}</p>
        )}
      </div>
    </div>
  );
}
