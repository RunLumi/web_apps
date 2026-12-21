import { useMemo, useState } from 'react';
import {
  IconAlertTriangle,
  IconArrowsExchange,
  IconCircleCheck,
  IconClock,
  IconInfoCircle,
  IconListDetails,
  IconRestore,
  IconTable,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  CM2_PER_IN2,
  DEFAULT_FILL_RATIO,
  DEFAULT_TEMP_F,
  DEFAULT_TIME_MIN,
  DEFAULT_VANILLA_SPONGE_RECIPE,
  MAX_DEPTH_IN,
  MAX_DIM_IN,
  MAX_FILL_RATIO,
  MAX_QTY,
  MAX_RECIPE_CHARS,
  MAX_TEMP_F,
  MAX_TIME_MIN,
  MAX_WELLS,
  MIN_DEPTH_IN,
  MIN_DIM_IN,
  MIN_FILL_RATIO,
  MIN_QTY,
  MIN_TEMP_F,
  MIN_TIME_MIN,
  MIN_WELLS,
  PAN_PRESETS,
  PAN_SHAPES,
  SUBSTITUTION_PRESETS,
  buildSubstitutionCheatSheet,
  cToF,
  cmToIn,
  comparePans,
  displayLengthFromIn,
  fToC,
  findPreset,
  formatDimSummary,
  getRecipePreset,
  inToCm,
  matchPresetId,
  roundTempC,
  roundTempF,
  scaleIngredients,
  validatePan,
  type FillStatus,
  type GuidanceKey,
  type PanComparison,
  type PanPresetId,
  type PanShape,
  type PanSpec,
  type PanValidationError,
  type ScaleMode,
  type UnitSystem,
} from './baking';

function formatTpl(template: string, values: Record<string, string | number>): string {
  let out = template;
  for (const [k, v] of Object.entries(values)) {
    out = out.replaceAll(`{${k}}`, String(v));
  }
  return out;
}

function getShapeLabel(ui: Record<string, string>, shape: PanShape): string {
  switch (shape) {
    case 'round':
      return ui.shapeRound;
    case 'springform':
      return ui.shapeSpringform;
    case 'square':
      return ui.shapeSquare;
    case 'rectangular':
      return ui.shapeRectangular;
    case 'loaf':
      return ui.shapeLoaf;
    case 'bundt':
      return ui.shapeBundt;
    case 'tart':
      return ui.shapeTart;
    case 'muffin':
      return ui.shapeMuffin;
  }
}

function getValidationMessage(
  ui: Record<string, string>,
  error: PanValidationError,
  unit: UnitSystem,
): string {
  const minD = displayLengthFromIn(MIN_DIM_IN, unit);
  const maxD = displayLengthFromIn(MAX_DIM_IN, unit);
  const minH = displayLengthFromIn(MIN_DEPTH_IN, unit);
  const maxH = displayLengthFromIn(MAX_DEPTH_IN, unit);
  switch (error) {
    case 'invalid-diameter':
      return formatTpl(ui.errDiameter, { min: minD, max: maxD, unit });
    case 'invalid-inner-diameter':
      return ui.errInnerDiameter;
    case 'invalid-length':
      return formatTpl(ui.errLength, { min: minD, max: maxD, unit });
    case 'invalid-width':
      return formatTpl(ui.errWidth, { min: minD, max: maxD, unit });
    case 'invalid-depth':
      return formatTpl(ui.errDepth, { min: minH, max: maxH, unit });
    case 'invalid-wells':
      return formatTpl(ui.errWells, { min: MIN_WELLS, max: MAX_WELLS });
    case 'invalid-quantity':
      return formatTpl(ui.errQuantity, { min: MIN_QTY, max: MAX_QTY });
  }
}

function getFillStatusInfo(
  ui: Record<string, string>,
  status: FillStatus,
): { title: string; detail: string; color: string; bg: string; isAlert: boolean } {
  switch (status) {
    case 'rim-overflow':
      return {
        title: ui.statusRimOverflowTitle,
        detail: ui.statusRimOverflowDetail,
        color: '#b91c1c',
        bg: 'rgba(220, 38, 38, 0.12)',
        isAlert: true,
      };
    case 'overflow':
      return {
        title: ui.statusOverflowTitle,
        detail: ui.statusOverflowDetail,
        color: '#b91c1c',
        bg: 'rgba(220, 38, 38, 0.10)',
        isAlert: true,
      };
    case 'slightly-high':
      return {
        title: ui.statusSlightlyHighTitle,
        detail: ui.statusSlightlyHighDetail,
        color: '#b45309',
        bg: 'rgba(217, 119, 6, 0.12)',
        isAlert: true,
      };
    case 'optimal':
      return {
        title: ui.statusOptimalTitle,
        detail: ui.statusOptimalDetail,
        color: '#15803d',
        bg: 'rgba(34, 197, 94, 0.12)',
        isAlert: false,
      };
    case 'too-thin':
      return {
        title: ui.statusTooThinTitle,
        detail: ui.statusTooThinDetail,
        color: '#1d4ed8',
        bg: 'rgba(37, 99, 235, 0.10)',
        isAlert: true,
      };
  }
}

function getGuidanceText(ui: Record<string, string>, key: GuidanceKey): string {
  switch (key) {
    case 'muffin-shorter':
      return ui.guideMuffinShorter;
    case 'much-deeper':
      return ui.guideMuchDeeper;
    case 'slightly-deeper':
      return ui.guideSlightlyDeeper;
    case 'similar':
      return ui.guideSimilar;
    case 'slightly-thinner':
      return ui.guideSlightlyThinner;
    case 'much-thinner':
      return ui.guideMuchThinner;
  }
}

type PanDraft = {
  diameter: string;
  innerDiameter: string;
  length: string;
  width: string;
  depth: string;
  wells: string;
  quantity: string;
};

function specToDraft(spec: PanSpec, unit: UnitSystem): PanDraft {
  return {
    diameter: displayLengthFromIn(spec.diameter, unit),
    innerDiameter: displayLengthFromIn(spec.innerDiameter, unit),
    length: displayLengthFromIn(spec.length, unit),
    width: displayLengthFromIn(spec.width, unit),
    depth: displayLengthFromIn(spec.depth, unit),
    wells: String(spec.wells),
    quantity: String(spec.quantity),
  };
}

function parseDraftNumber(raw: string, unit: UnitSystem): number {
  const trimmed = raw.trim();
  if (!trimmed) return Number.NaN;
  const val = Number(trimmed);
  if (!Number.isFinite(val)) return Number.NaN;
  return unit === 'cm' ? cmToIn(val) : val;
}

function draftToSpec(shape: PanShape, draft: PanDraft, unit: UnitSystem): PanSpec {
  const wellsNum = draft.wells.trim() === '' ? Number.NaN : Number(draft.wells);
  const qtyNum = draft.quantity.trim() === '' ? Number.NaN : Number(draft.quantity);
  return {
    shape,
    diameter: parseDraftNumber(draft.diameter, unit),
    innerDiameter: parseDraftNumber(draft.innerDiameter, unit),
    length: parseDraftNumber(draft.length, unit),
    width: parseDraftNumber(draft.width, unit),
    depth: parseDraftNumber(draft.depth, unit),
    wells: wellsNum,
    quantity: qtyNum,
  };
}

function PanEditor({
  heading,
  presetId,
  spec,
  draft,
  unit,
  error,
  ui,
  idPrefix,
  onSelectPreset,
  onChangeShape,
  onChangeField,
}: {
  heading: string;
  presetId: PanPresetId | '';
  spec: PanSpec;
  draft: PanDraft;
  unit: UnitSystem;
  error: PanValidationError | null;
  ui: Record<string, string>;
  idPrefix: string;
  onSelectPreset: (id: PanPresetId) => void;
  onChangeShape: (shape: PanShape) => void;
  onChangeField: (field: keyof PanDraft, value: string) => void;
}) {
  const showDiameter =
    spec.shape === 'round' ||
    spec.shape === 'springform' ||
    spec.shape === 'tart' ||
    spec.shape === 'bundt' ||
    spec.shape === 'muffin';
  const showInnerDiameter = spec.shape === 'bundt';
  const showLength = spec.shape === 'square' || spec.shape === 'rectangular' || spec.shape === 'loaf';
  const showWidth = spec.shape === 'rectangular' || spec.shape === 'loaf';
  const showWells = spec.shape === 'muffin';

  const unitTag = ` (${unit})`;
  const stepVal = unit === 'cm' ? '0.1' : '0.25';

  return (
    <div className="panel stack">
      <h3>{heading}</h3>

      <label>
        {ui.presetLabel}
        <select
          id={`${idPrefix}-preset`}
          value={presetId}
          onChange={(e) => {
            if (e.target.value) onSelectPreset(e.target.value as PanPresetId);
          }}
        >
          <option value="">{ui.presetCustom}</option>
          {PAN_PRESETS.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {ui[preset.labelKey]}
            </option>
          ))}
        </select>
      </label>

      <div className="pair">
        <label>
          {ui.shapeLabel}
          <select
            id={`${idPrefix}-shape`}
            value={spec.shape}
            onChange={(e) => onChangeShape(e.target.value as PanShape)}
          >
            {PAN_SHAPES.map((s) => (
              <option key={s} value={s}>
                {getShapeLabel(ui, s)}
              </option>
            ))}
          </select>
        </label>

        <label>
          {ui.quantityLabel}
          <input
            id={`${idPrefix}-qty`}
            type="number"
            min={MIN_QTY}
            max={MAX_QTY}
            step={1}
            value={draft.quantity}
            onChange={(e) => onChangeField('quantity', e.target.value)}
          />
        </label>
      </div>

      <div className="pair">
        {showDiameter && (
          <label>
            {(spec.shape === 'muffin'
              ? ui.wellDiameterLabel
              : spec.shape === 'bundt'
                ? ui.outerDiameterLabel
                : ui.diameterLabel) + unitTag}
            <input
              id={`${idPrefix}-diameter`}
              type="number"
              step={stepVal}
              min={0.1}
              value={draft.diameter}
              onChange={(e) => onChangeField('diameter', e.target.value)}
            />
          </label>
        )}

        {showInnerDiameter && (
          <label>
            {ui.innerDiameterLabel + unitTag}
            <input
              id={`${idPrefix}-inner`}
              type="number"
              step={stepVal}
              min={0.1}
              value={draft.innerDiameter}
              onChange={(e) => onChangeField('innerDiameter', e.target.value)}
            />
          </label>
        )}

        {showLength && (
          <label>
            {(spec.shape === 'square' ? ui.sideLabel : ui.lengthLabel) + unitTag}
            <input
              id={`${idPrefix}-length`}
              type="number"
              step={stepVal}
              min={0.1}
              value={draft.length}
              onChange={(e) => onChangeField('length', e.target.value)}
            />
          </label>
        )}

        {showWidth && (
          <label>
            {ui.widthLabel + unitTag}
            <input
              id={`${idPrefix}-width`}
              type="number"
              step={stepVal}
              min={0.1}
              value={draft.width}
              onChange={(e) => onChangeField('width', e.target.value)}
            />
          </label>
        )}

        {showWells && (
          <label>
            {ui.wellsLabel}
            <input
              id={`${idPrefix}-wells`}
              type="number"
              min={MIN_WELLS}
              max={MAX_WELLS}
              step={1}
              value={draft.wells}
              onChange={(e) => onChangeField('wells', e.target.value)}
            />
          </label>
        )}

        <label>
          {(spec.shape === 'muffin' ? ui.wellDepthLabel : ui.depthLabel) + unitTag}
          <input
            id={`${idPrefix}-depth`}
            type="number"
            step={stepVal}
            min={0.1}
            value={draft.depth}
            onChange={(e) => onChangeField('depth', e.target.value)}
          />
        </label>
      </div>

      {error && (
        <p role="alert" className="meta" style={{ color: '#b91c1c' }}>
          {getValidationMessage(ui, error, unit)}
        </p>
      )}
    </div>
  );
}

function getPanFootprintSize(spec: PanSpec): { w: number; h: number } {
  switch (spec.shape) {
    case 'round':
    case 'springform':
    case 'tart':
    case 'bundt':
      return { w: spec.diameter, h: spec.diameter };
    case 'square':
      return { w: spec.length, h: spec.length };
    case 'rectangular':
    case 'loaf':
      return { w: spec.length, h: spec.width };
    case 'muffin': {
      const cols = spec.wells <= 6 ? 3 : spec.wells <= 12 ? 4 : 6;
      const rows = Math.ceil(spec.wells / cols);
      const pitch = spec.diameter * 1.25;
      return { w: cols * pitch + 0.8, h: rows * pitch + 0.8 };
    }
  }
}

function renderFootprint(
  spec: PanSpec,
  cx: number,
  cy: number,
  scale: number,
  strokeColor: string,
  fillColor: string,
  holeFill: string,
  keyPrefix: string,
) {
  const count = Math.min(spec.quantity, 3);
  const { w, h } = getPanFootprintSize(spec);
  const pxW = w * scale;
  const pxH = h * scale;
  const offset = count > 1 ? 8 : 0;

  const items = [];
  for (let i = count - 1; i >= 0; i--) {
    const dx = (i - (count - 1) / 2) * offset;
    const dy = (i - (count - 1) / 2) * (offset * 0.7);
    const ox = cx + dx;
    const oy = cy + dy;

    if (spec.shape === 'round' || spec.shape === 'springform' || spec.shape === 'tart') {
      const r = (spec.diameter / 2) * scale;
      items.push(
        <g key={`${keyPrefix}-${i}`}>
          <circle
            cx={ox}
            cy={oy}
            r={Math.max(4, r)}
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth={spec.shape === 'springform' ? 2.5 : 1.75}
            strokeDasharray={spec.shape === 'tart' ? '4 2' : undefined}
          />
        </g>,
      );
    } else if (spec.shape === 'bundt') {
      const rOut = Math.max(8, (spec.diameter / 2) * scale);
      const rIn = Math.max(3, Math.min(rOut - 4, (spec.innerDiameter / 2) * scale));
      items.push(
        <g key={`${keyPrefix}-${i}`}>
          <circle cx={ox} cy={oy} r={rOut} fill={fillColor} stroke={strokeColor} strokeWidth={2} />
          <circle
            cx={ox}
            cy={oy}
            r={rIn}
            fill={holeFill}
            stroke={strokeColor}
            strokeWidth={1.5}
            strokeDasharray="3 2"
          />
        </g>,
      );
    } else if (spec.shape === 'muffin') {
      const cols = spec.wells <= 6 ? 3 : spec.wells <= 12 ? 4 : 6;
      const rows = Math.ceil(spec.wells / cols);
      const pitch = spec.diameter * 1.25 * scale;
      const trayW = cols * pitch + 0.8 * scale;
      const trayH = rows * pitch + 0.8 * scale;
      const wellR = Math.max(2, (spec.diameter / 2) * scale * 0.92);
      const startX = ox - trayW / 2 + 0.4 * scale + pitch / 2;
      const startY = oy - trayH / 2 + 0.4 * scale + pitch / 2;
      const wells = [];
      for (let wi = 0; wi < Math.min(spec.wells, 24); wi++) {
        const col = wi % cols;
        const row = Math.floor(wi / cols);
        wells.push(
          <circle
            key={`${keyPrefix}-${i}-w-${wi}`}
            cx={startX + col * pitch}
            cy={startY + row * pitch}
            r={wellR}
            fill="rgba(230, 169, 75, 0.35)"
            stroke={strokeColor}
            strokeWidth={1}
          />,
        );
      }
      items.push(
        <g key={`${keyPrefix}-${i}`}>
          <rect
            x={ox - trayW / 2}
            y={oy - trayH / 2}
            width={Math.max(12, trayW)}
            height={Math.max(10, trayH)}
            rx={4}
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth={1.5}
          />
          {wells}
        </g>,
      );
    } else {
      items.push(
        <rect
          key={`${keyPrefix}-${i}`}
          x={ox - pxW / 2}
          y={oy - pxH / 2}
          width={Math.max(10, pxW)}
          height={Math.max(10, pxH)}
          rx={spec.shape === 'loaf' ? 4 : 2}
          fill={fillColor}
          stroke={strokeColor}
          strokeWidth={1.75}
        />,
      );
    }
  }

  return items;
}

function PanComparisonSvg({
  source,
  target,
  cmp,
  unit,
  lang,
  ui,
}: {
  source: PanSpec;
  target: PanSpec;
  cmp: PanComparison;
  unit: UnitSystem;
  lang: AppProps['lang'];
  ui: Record<string, string>;
}) {
  const sFoot = getPanFootprintSize(source);
  const tFoot = getPanFootprintSize(target);
  const maxSpan = Math.max(sFoot.w, sFoot.h, tFoot.w, tFoot.h, 8);
  const footScale = 96 / maxSpan;

  const maxDepth = Math.max(source.depth, target.depth, 2);
  const crossMaxH = 72;
  const depthScale = crossMaxH / maxDepth;

  const srcWallH = Math.max(18, source.depth * depthScale);
  const tgtWallH = Math.max(18, target.depth * depthScale);
  const crossBaseY = 250;
  const crossW = 148;

  const srcFillH = Math.min(srcWallH, Math.max(2, cmp.sourceBatterDepthIn * depthScale));
  const rawTgtFillH = Math.max(2, cmp.targetBatterDepthIn * depthScale);
  const tgtFillH = Math.min(tgtWallH, rawTgtFillH);
  const isSpilling = cmp.targetFillRatio > 1.0;

  const statusColor =
    cmp.fillStatus === 'rim-overflow' || cmp.fillStatus === 'overflow'
      ? '#dc2626'
      : cmp.fillStatus === 'slightly-high'
        ? '#d97706'
        : cmp.fillStatus === 'too-thin'
          ? '#2563eb'
          : '#16a34a';

  const statusFill =
    cmp.fillStatus === 'rim-overflow' || cmp.fillStatus === 'overflow'
      ? 'rgba(220, 38, 38, 0.42)'
      : cmp.fillStatus === 'slightly-high'
        ? 'rgba(217, 119, 6, 0.42)'
        : cmp.fillStatus === 'too-thin'
          ? 'rgba(37, 99, 235, 0.32)'
          : 'rgba(234, 179, 8, 0.48)';

  const fmtDepth = (inches: number) =>
    formatNumber(lang, unit === 'cm' ? inToCm(inches) : inches, {
      minimumFractionDigits: 1,
      maximumFractionDigits: unit === 'cm' ? 1 : 2,
    });

  return (
    <svg
      viewBox="0 0 600 292"
      width="100%"
      role="img"
      aria-label={ui.svgAriaLabel}
      style={{ display: 'block', maxWidth: '100%', height: 'auto' }}
    >
      <rect
        x={1}
        y={1}
        width={598}
        height={290}
        rx={12}
        fill="var(--surface-2, #f8fafc)"
        stroke="var(--border, #e2e8f0)"
      />

      {/* Column headers */}
      <text
        x={150}
        y={24}
        textAnchor="middle"
        fontSize={12}
        fontWeight={600}
        fill="var(--ink, #0f172a)"
      >
        {ui.sourcePanHeading}
      </text>
      <text
        x={450}
        y={24}
        textAnchor="middle"
        fontSize={12}
        fontWeight={600}
        fill="var(--ink, #0f172a)"
      >
        {ui.targetPanHeading}
      </text>

      {/* Subtle arrow between footprints */}
      <line
        x1={276}
        y1={86}
        x2={318}
        y2={86}
        stroke="var(--muted, #64748b)"
        strokeWidth={2}
      />
      <polygon points="318,80 328,86 318,92" fill="var(--muted, #64748b)" />

      {/* Section label */}
      <text
        x={300}
        y={144}
        textAnchor="middle"
        fontSize={10.5}
        fill="var(--muted, #64748b)"
      >
        {ui.svgCrossSectionLabel}
      </text>

      {/* Top-down footprints */}
      {renderFootprint(
        source,
        150,
        86,
        footScale,
        '#475569',
        'rgba(148, 163, 184, 0.22)',
        'var(--surface-2, #f8fafc)',
        'src',
      )}
      {renderFootprint(
        target,
        450,
        86,
        footScale,
        statusColor,
        'rgba(148, 163, 184, 0.16)',
        'var(--surface-2, #f8fafc)',
        'tgt',
      )}

      {/* Quantity badges if > 1 */}
      {source.quantity > 1 && (
        <text
          x={150}
          y={142}
          textAnchor="middle"
          fontSize={10.5}
          fontWeight={600}
          fill="var(--muted, #475569)"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {`×${source.quantity}`}
        </text>
      )}
      {target.quantity > 1 && (
        <text
          x={450}
          y={142}
          textAnchor="middle"
          fontSize={10.5}
          fontWeight={600}
          fill={statusColor}
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {`×${target.quantity}`}
        </text>
      )}

      {/* Baseline */}
      <line
        x1={44}
        y1={crossBaseY}
        x2={556}
        y2={crossBaseY}
        stroke="var(--border, #cbd5e1)"
        strokeWidth={1.5}
      />

      {/* Source cross-section */}
      <g>
        <rect
          x={150 - crossW / 2}
          y={crossBaseY - srcFillH}
          width={crossW}
          height={srcFillH}
          fill="rgba(234, 179, 8, 0.45)"
        />
        {/* 50% and 75% dashed lines inside source */}
        <line
          x1={150 - crossW / 2}
          y1={crossBaseY - srcWallH * 0.75}
          x2={150 + crossW / 2}
          y2={crossBaseY - srcWallH * 0.75}
          stroke="#64748b"
          strokeWidth={1}
          strokeDasharray="4 3"
          opacity={0.5}
        />
        {/* U-shaped pan wall */}
        <polyline
          points={`${150 - crossW / 2},${crossBaseY - srcWallH} ${150 - crossW / 2},${crossBaseY} ${150 + crossW / 2},${crossBaseY} ${150 + crossW / 2},${crossBaseY - srcWallH}`}
          fill="none"
          stroke="#334155"
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
        <text
          x={150}
          y={crossBaseY + 18}
          textAnchor="middle"
          fontSize={11}
          fontWeight={600}
          fill="var(--ink, #0f172a)"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {`${fmtDepth(cmp.sourceBatterDepthIn)} ${unit} · ${formatPercent(lang, cmp.sourceFillRatio)}`}
        </text>
        <text
          x={150}
          y={crossBaseY + 33}
          textAnchor="middle"
          fontSize={10}
          fill="var(--muted, #64748b)"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {formatDimSummary(source, unit)}
        </text>
      </g>

      {/* Target cross-section */}
      <g>
        <rect
          x={450 - crossW / 2}
          y={crossBaseY - tgtFillH}
          width={crossW}
          height={tgtFillH}
          fill={statusFill}
        />
        {isSpilling && (
          <path
            d={`M ${450 - crossW / 2 - 8} ${crossBaseY - tgtWallH} Q ${450} ${crossBaseY - tgtWallH - Math.min(20, rawTgtFillH - tgtWallH + 6)} ${450 + crossW / 2 + 8} ${crossBaseY - tgtWallH}`}
            fill="rgba(220, 38, 38, 0.35)"
            stroke="#dc2626"
            strokeWidth={1.5}
            strokeDasharray="4 2"
          />
        )}
        {/* 50% and 75% safe-fill guide lines */}
        <line
          x1={450 - crossW / 2}
          y1={crossBaseY - tgtWallH * 0.5}
          x2={450 + crossW / 2}
          y2={crossBaseY - tgtWallH * 0.5}
          stroke="#16a34a"
          strokeWidth={1}
          strokeDasharray="4 3"
          opacity={0.55}
        />
        <line
          x1={450 - crossW / 2}
          y1={crossBaseY - tgtWallH * 0.75}
          x2={450 + crossW / 2}
          y2={crossBaseY - tgtWallH * 0.75}
          stroke="#dc2626"
          strokeWidth={1}
          strokeDasharray="4 3"
          opacity={0.65}
        />
        <text
          x={450 + crossW / 2 + 6}
          y={crossBaseY - tgtWallH * 0.75 + 3}
          fontSize={9.5}
          fill="#dc2626"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          75%
        </text>
        <text
          x={450 + crossW / 2 + 6}
          y={crossBaseY - tgtWallH * 0.5 + 3}
          fontSize={9.5}
          fill="#16a34a"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          50%
        </text>
        {/* U-shaped pan wall */}
        <polyline
          points={`${450 - crossW / 2},${crossBaseY - tgtWallH} ${450 - crossW / 2},${crossBaseY} ${450 + crossW / 2},${crossBaseY} ${450 + crossW / 2},${crossBaseY - tgtWallH}`}
          fill="none"
          stroke={statusColor}
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
        <text
          x={450}
          y={crossBaseY + 18}
          textAnchor="middle"
          fontSize={11}
          fontWeight={600}
          fill={statusColor}
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {`${fmtDepth(cmp.targetBatterDepthIn)} ${unit} · ${formatPercent(lang, cmp.targetFillRatio)}`}
        </text>
        <text
          x={450}
          y={crossBaseY + 33}
          textAnchor="middle"
          fontSize={10}
          fill="var(--muted, #64748b)"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {formatDimSummary(target, unit)}
        </text>
      </g>
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const initialSource = findPreset('round-8-x2').spec;
  const initialTarget = findPreset('rect-9x13').spec;

  const [unit, setUnit] = useState<UnitSystem>('in');
  const [sourceShape, setSourceShape] = useState<PanShape>(initialSource.shape);
  const [sourceDraft, setSourceDraft] = useState<PanDraft>(() => specToDraft(initialSource, 'in'));
  const [targetShape, setTargetShape] = useState<PanShape>(initialTarget.shape);
  const [targetDraft, setTargetDraft] = useState<PanDraft>(() => specToDraft(initialTarget, 'in'));
  const [scaleMode, setScaleMode] = useState<ScaleMode>('keep-recipe');
  const [fillPct, setFillPct] = useState<number>(Math.round(DEFAULT_FILL_RATIO * 100));
  const [baseTempInput, setBaseTempInput] = useState<string>(String(DEFAULT_TEMP_F));
  const [baseTimeInput, setBaseTimeInput] = useState<string>(String(DEFAULT_TIME_MIN));
  const [recipeText, setRecipeText] = useState<string>(DEFAULT_VANILLA_SPONGE_RECIPE);

  const sourceSpec = useMemo(
    () => draftToSpec(sourceShape, sourceDraft, unit),
    [sourceShape, sourceDraft, unit],
  );
  const targetSpec = useMemo(
    () => draftToSpec(targetShape, targetDraft, unit),
    [targetShape, targetDraft, unit],
  );

  const sourceError = validatePan(sourceSpec);
  const targetError = validatePan(targetSpec);

  const sourcePresetId = sourceError ? '' : matchPresetId(sourceSpec);
  const targetPresetId = targetError ? '' : matchPresetId(targetSpec);

  const parsedTemp = baseTempInput.trim() === '' ? Number.NaN : Number(baseTempInput);
  const baseTempF = Number.isFinite(parsedTemp)
    ? unit === 'cm'
      ? cToF(parsedTemp)
      : parsedTemp
    : DEFAULT_TEMP_F;
  const validTemp =
    Number.isFinite(parsedTemp) && baseTempF >= MIN_TEMP_F && baseTempF <= MAX_TEMP_F;

  const parsedTime = baseTimeInput.trim() === '' ? Number.NaN : Number(baseTimeInput);
  const baseTimeMin = Number.isFinite(parsedTime) ? parsedTime : DEFAULT_TIME_MIN;
  const validTime =
    Number.isFinite(parsedTime) && baseTimeMin >= MIN_TIME_MIN && baseTimeMin <= MAX_TIME_MIN;

  const comparison = useMemo(
    () =>
      comparePans(sourceSpec, targetSpec, {
        mode: scaleMode,
        sourceFillRatio: fillPct / 100,
        baseTempF: validTemp ? baseTempF : DEFAULT_TEMP_F,
        baseTimeMin: validTime ? baseTimeMin : DEFAULT_TIME_MIN,
      }),
    [sourceSpec, targetSpec, scaleMode, fillPct, validTemp, baseTempF, validTime, baseTimeMin],
  );

  const activeFactor = comparison ? comparison.activeFactor : 1;
  const scaledRecipe = useMemo(
    () => scaleIngredients(recipeText, activeFactor),
    [recipeText, activeFactor],
  );

  const cheatSheet = useMemo(() => buildSubstitutionCheatSheet(), []);

  // Re-sync drafts smoothly when switching unit system (in ↔ cm)
  const switchUnit = (nextUnit: UnitSystem) => {
    if (nextUnit === unit) return;
    if (!sourceError) setSourceDraft(specToDraft(sourceSpec, nextUnit));
    if (!targetError) setTargetDraft(specToDraft(targetSpec, nextUnit));
    if (validTemp) {
      const nextTemp = nextUnit === 'cm' ? roundTempC(fToC(baseTempF)) : roundTempF(baseTempF);
      setBaseTempInput(String(nextTemp));
    } else {
      setBaseTempInput(String(nextUnit === 'cm' ? 175 : DEFAULT_TEMP_F));
    }
    setUnit(nextUnit);
  };

  const applyPanPreset = (side: 'source' | 'target', id: PanPresetId) => {
    const spec = findPreset(id).spec;
    if (side === 'source') {
      setSourceShape(spec.shape);
      setSourceDraft(specToDraft(spec, unit));
    } else {
      setTargetShape(spec.shape);
      setTargetDraft(specToDraft(spec, unit));
    }
  };

  const changePanShape = (side: 'source' | 'target', nextShape: PanShape) => {
    const current = side === 'source' ? sourceSpec : targetSpec;
    const adjusted: PanSpec = {
      ...current,
      shape: nextShape,
      diameter: Number.isFinite(current.diameter) ? current.diameter : 8,
      innerDiameter:
        nextShape === 'bundt'
          ? Number.isFinite(current.innerDiameter) && current.innerDiameter < current.diameter - 0.5
            ? current.innerDiameter
            : 3.5
          : current.innerDiameter,
      depth:
        nextShape === 'bundt' && current.depth < 3
          ? 4
          : nextShape === 'muffin' && current.depth > 2
            ? 1.4
            : nextShape === 'tart' && current.depth > 1.5
              ? 1.1
              : Number.isFinite(current.depth)
                ? current.depth
                : 2,
      wells: nextShape === 'muffin' ? (Number.isInteger(current.wells) ? current.wells : 12) : current.wells,
      quantity: Number.isInteger(current.quantity) ? current.quantity : 1,
    };
    if (side === 'source') {
      setSourceShape(nextShape);
      setSourceDraft(specToDraft(adjusted, unit));
    } else {
      setTargetShape(nextShape);
      setTargetDraft(specToDraft(adjusted, unit));
    }
  };

  const swapPans = () => {
    const prevSrcShape = sourceShape;
    const prevSrcDraft = sourceDraft;
    setSourceShape(targetShape);
    setSourceDraft(targetDraft);
    setTargetShape(prevSrcShape);
    setTargetDraft(prevSrcDraft);
  };

  const applySubstitutionPreset = (presetIdx: number) => {
    const preset = SUBSTITUTION_PRESETS[presetIdx];
    if (!preset) return;
    setSourceShape(preset.source.shape);
    setSourceDraft(specToDraft(preset.source, unit));
    setTargetShape(preset.target.shape);
    setTargetDraft(specToDraft(preset.target, unit));
    setScaleMode(preset.mode);
  };

  const resetAll = () => {
    setUnit('in');
    setSourceShape(initialSource.shape);
    setSourceDraft(specToDraft(initialSource, 'in'));
    setTargetShape(initialTarget.shape);
    setTargetDraft(specToDraft(initialTarget, 'in'));
    setScaleMode('keep-recipe');
    setFillPct(Math.round(DEFAULT_FILL_RATIO * 100));
    setBaseTempInput(String(DEFAULT_TEMP_F));
    setBaseTimeInput(String(DEFAULT_TIME_MIN));
    setRecipeText(DEFAULT_VANILLA_SPONGE_RECIPE);
  };

  const areaUnitLabel = unit === 'cm' ? 'cm²' : 'in²';
  const displayArea = (in2: number) =>
    formatNumber(lang, unit === 'cm' ? in2 * CM2_PER_IN2 : in2, {
      maximumFractionDigits: unit === 'cm' ? 0 : 1,
    });
  const displayDepth = (inches: number) =>
    formatNumber(lang, unit === 'cm' ? inToCm(inches) : inches, {
      minimumFractionDigits: 1,
      maximumFractionDigits: unit === 'cm' ? 1 : 2,
    });

  const statusInfo = comparison ? getFillStatusInfo(ui, comparison.fillStatus) : null;
  const copyRecipeText = comparison
    ? `${formatTpl(ui.copyHeaderTpl, {
        factor: formatNumber(lang, comparison.activeFactor, { maximumFractionDigits: 2 }),
        source: formatDimSummary(sourceSpec, unit),
        target: formatDimSummary(targetSpec, unit),
      })}\n${scaledRecipe.outputText}`
    : scaledRecipe.outputText;

  return (
    <div className="stack" dir={dir}>
      {/* Top toolbar: Unit toggle + Quick substitution presets */}
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
          <div className="actions" role="group" aria-label={ui.unitSystemLabel}>
            <button
              type="button"
              className={unit === 'in' ? 'btn primary' : 'btn'}
              aria-pressed={unit === 'in'}
              onClick={() => switchUnit('in')}
            >
              {ui.unitImperial}
            </button>
            <button
              type="button"
              className={unit === 'cm' ? 'btn primary' : 'btn'}
              aria-pressed={unit === 'cm'}
              onClick={() => switchUnit('cm')}
            >
              {ui.unitMetric}
            </button>
          </div>

          <div className="actions">
            <button type="button" className="btn" onClick={swapPans}>
              <IconArrowsExchange size={18} aria-hidden />
              {ui.swapButton}
            </button>
            <button type="button" className="btn" onClick={resetAll}>
              <IconRestore size={18} aria-hidden />
              {common.reset}
            </button>
          </div>
        </div>

        <div className="stack" style={{ gap: '0.4rem' }}>
          <span className="meta">{ui.quickSubstitutionsLabel}</span>
          <div className="actions" role="group" aria-label={ui.quickSubstitutionsLabel}>
            {SUBSTITUTION_PRESETS.map((preset, idx) => (
              <button
                key={preset.id}
                type="button"
                className="btn"
                onClick={() => applySubstitutionPreset(idx)}
              >
                {ui[preset.labelKey]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main split workspace */}
      <div className="split">
        {/* Left column: Pan Editors + Bake settings */}
        <div className="stack">
          <PanEditor
            heading={ui.sourcePanHeading}
            presetId={sourcePresetId}
            spec={sourceSpec}
            draft={sourceDraft}
            unit={unit}
            error={sourceError}
            ui={ui}
            idPrefix="src"
            onSelectPreset={(id) => applyPanPreset('source', id)}
            onChangeShape={(s) => changePanShape('source', s)}
            onChangeField={(field, value) =>
              setSourceDraft((prev) => ({ ...prev, [field]: value }))
            }
          />

          <PanEditor
            heading={ui.targetPanHeading}
            presetId={targetPresetId}
            spec={targetSpec}
            draft={targetDraft}
            unit={unit}
            error={targetError}
            ui={ui}
            idPrefix="tgt"
            onSelectPreset={(id) => applyPanPreset('target', id)}
            onChangeShape={(s) => changePanShape('target', s)}
            onChangeField={(field, value) =>
              setTargetDraft((prev) => ({ ...prev, [field]: value }))
            }
          />

          <div className="panel stack">
            <h3>{ui.bakeSettingsHeading}</h3>

            <label>
              {ui.scaleModeLabel}
              <select
                value={scaleMode}
                onChange={(e) => setScaleMode(e.target.value as ScaleMode)}
              >
                <option value="keep-recipe">{ui.modeKeepRecipe}</option>
                <option value="match-area">{ui.modeMatchArea}</option>
                <option value="match-volume">{ui.modeMatchVolume}</option>
              </select>
            </label>

            <Range
              label={ui.sourceFillLabel}
              value={fillPct}
              min={Math.round(MIN_FILL_RATIO * 100)}
              max={Math.round(MAX_FILL_RATIO * 100)}
              step={1}
              unit="%"
              onChange={setFillPct}
            />

            <div className="pair">
              <label>
                {unit === 'cm' ? ui.baseTempCLabel : ui.baseTempFLabel}
                <input
                  type="number"
                  step={5}
                  value={baseTempInput}
                  onChange={(e) => setBaseTempInput(e.target.value)}
                />
              </label>

              <label>
                {ui.baseTimeLabel}
                <input
                  type="number"
                  min={MIN_TIME_MIN}
                  max={MAX_TIME_MIN}
                  step={1}
                  value={baseTimeInput}
                  onChange={(e) => setBaseTimeInput(e.target.value)}
                />
              </label>
            </div>

            {(!validTemp || !validTime) && (
              <p role="alert" className="meta" style={{ color: '#b91c1c' }}>
                {!validTemp
                  ? formatTpl(ui.errTemp, {
                      min: unit === 'cm' ? roundTempC(fToC(MIN_TEMP_F)) : MIN_TEMP_F,
                      max: unit === 'cm' ? roundTempC(fToC(MAX_TEMP_F)) : MAX_TEMP_F,
                      unit: unit === 'cm' ? '°C' : '°F',
                    })
                  : formatTpl(ui.errTime, { min: MIN_TIME_MIN, max: MAX_TIME_MIN })}
              </p>
            )}
          </div>
        </div>

        {/* Right column: Visual diagram + Metrics + Safety Alert + Oven Guidance */}
        <div className="stack">
          <div className="panel stack">
            <h2>{ui.resultsHeading}</h2>

            {!comparison || !statusInfo ? (
              <p role="alert" className="meta" style={{ color: '#b91c1c' }}>
                {ui.fixPanErrors}
              </p>
            ) : (
              <>
                {/* Key metric stats */}
                <div className="pair" aria-live="polite">
                  <div>
                    <div className="meta">{ui.areaMultiplierLabel}</div>
                    <span className="stat" dir="ltr">
                      {`${formatNumber(lang, comparison.areaRatio, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}×`}
                    </span>
                  </div>
                  <div>
                    <div className="meta">{ui.volumeMultiplierLabel}</div>
                    <span className="stat" dir="ltr">
                      {`${formatNumber(lang, comparison.volumeRatio, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}×`}
                    </span>
                  </div>
                </div>

                <div className="pair" aria-live="polite">
                  <div>
                    <div className="meta">{ui.targetBatterDepthLabel}</div>
                    <span className="stat" dir="ltr">
                      {`${displayDepth(comparison.targetBatterDepthIn)} ${unit}`}
                    </span>
                    <div className="meta" dir="ltr">
                      {formatTpl(ui.fillOfPanTpl, {
                        pct: formatPercent(lang, comparison.targetFillRatio),
                      })}
                    </div>
                  </div>
                  <div>
                    <div className="meta">{ui.activeFactorLabel}</div>
                    <span className="stat" dir="ltr">
                      {`${formatNumber(lang, comparison.activeFactor, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}×`}
                    </span>
                    <div className="meta" dir="ltr">
                      {`${formatNumber(lang, comparison.targetBatterVolumeCups, {
                        maximumFractionDigits: 1,
                      })} ${ui.cupsUnit} · ${formatNumber(lang, comparison.targetBatterVolumeMl, {
                        maximumFractionDigits: 0,
                      })} mL`}
                    </div>
                  </div>
                </div>

                {/* Fill-depth safety alert banner */}
                <div
                  role={statusInfo.isAlert ? 'alert' : 'status'}
                  style={{
                    background: statusInfo.bg,
                    borderInlineStart: `4px solid ${statusInfo.color}`,
                    padding: '0.75rem 0.9rem',
                    borderRadius: '8px',
                  }}
                >
                  <div
                    className="row"
                    style={{
                      justifyContent: 'flex-start',
                      gap: '0.5rem',
                      color: statusInfo.color,
                      fontWeight: 600,
                    }}
                  >
                    {statusInfo.isAlert ? (
                      <IconAlertTriangle size={18} aria-hidden />
                    ) : (
                      <IconCircleCheck size={18} aria-hidden />
                    )}
                    <span>{statusInfo.title}</span>
                  </div>
                  <p className="meta" style={{ margin: '0.25rem 0 0' }}>
                    {statusInfo.detail}
                  </p>
                </div>

                {/* Scaled Top-Down & Cross-Section SVG */}
                <PanComparisonSvg
                  source={sourceSpec}
                  target={targetSpec}
                  cmp={comparison}
                  unit={unit}
                  lang={lang}
                  ui={ui}
                />

                {/* Baking time & temp guidance card */}
                <div className="panel stack" style={{ gap: '0.4rem' }}>
                  <div
                    className="row"
                    style={{ justifyContent: 'flex-start', gap: '0.45rem', fontWeight: 600 }}
                  >
                    <IconClock size={18} aria-hidden />
                    <span>{ui.ovenGuidanceHeading}</span>
                  </div>
                  <div className="pair">
                    <div>
                      <span className="meta">{ui.suggestedTempLabel}</span>
                      <div dir="ltr" style={{ fontWeight: 700, fontSize: '1.15rem' }}>
                        {unit === 'cm'
                          ? `${comparison.guidance.suggestedTempC}°C (${comparison.guidance.suggestedTempF}°F)`
                          : `${comparison.guidance.suggestedTempF}°F (${comparison.guidance.suggestedTempC}°C)`}
                      </div>
                      {comparison.guidance.tempDeltaF !== 0 && (
                        <div className="meta" dir="ltr">
                          {unit === 'cm'
                            ? `${comparison.guidance.tempDeltaC > 0 ? '+' : ''}${comparison.guidance.tempDeltaC}°C (${comparison.guidance.tempDeltaF}°F)`
                            : `${comparison.guidance.tempDeltaF > 0 ? '+' : ''}${comparison.guidance.tempDeltaF}°F (${comparison.guidance.tempDeltaC}°C)`}
                        </div>
                      )}
                    </div>
                    <div>
                      <span className="meta">{ui.suggestedTimeLabel}</span>
                      <div dir="ltr" style={{ fontWeight: 700, fontSize: '1.15rem' }}>
                        {formatTpl(ui.timeRangeTpl, {
                          min: comparison.guidance.minTimeMin,
                          max: comparison.guidance.maxTimeMin,
                        })}
                      </div>
                    </div>
                  </div>
                  <p className="meta" style={{ margin: 0 }}>
                    {getGuidanceText(ui, comparison.guidance.key)}
                  </p>
                  {comparison.guidance.isBundtBonus && (
                    <p className="meta" style={{ margin: 0 }}>
                      {ui.guideBundtBonus}
                    </p>
                  )}
                </div>

                {/* Geometry breakdown table */}
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colMetric}</th>
                        <th>{ui.sourcePanHeading}</th>
                        <th>{ui.targetPanHeading}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>{`${ui.rowSurfaceArea} (${areaUnitLabel})`}</td>
                        <td dir="ltr">{displayArea(comparison.source.totalAreaIn2)}</td>
                        <td dir="ltr">{displayArea(comparison.target.totalAreaIn2)}</td>
                      </tr>
                      <tr>
                        <td>{ui.rowCapacityVol}</td>
                        <td dir="ltr">
                          {`${formatNumber(lang, comparison.source.totalVolumeCups, {
                            maximumFractionDigits: 1,
                          })} ${ui.cupsUnit} (${formatNumber(lang, comparison.source.totalVolumeMl, {
                            maximumFractionDigits: 0,
                          })} mL)`}
                        </td>
                        <td dir="ltr">
                          {`${formatNumber(lang, comparison.target.totalVolumeCups, {
                            maximumFractionDigits: 1,
                          })} ${ui.cupsUnit} (${formatNumber(lang, comparison.target.totalVolumeMl, {
                            maximumFractionDigits: 0,
                          })} mL)`}
                        </td>
                      </tr>
                      {(sourceSpec.shape === 'bundt' || targetSpec.shape === 'bundt') && (
                        <tr>
                          <td>{`${ui.rowTubeHole} (${areaUnitLabel})`}</td>
                          <td dir="ltr">
                            {sourceSpec.shape === 'bundt'
                              ? `−${displayArea(comparison.source.holeAreaIn2 * sourceSpec.quantity)}`
                              : ui.notAvailable}
                          </td>
                          <td dir="ltr">
                            {targetSpec.shape === 'bundt'
                              ? `−${displayArea(comparison.target.holeAreaIn2 * targetSpec.quantity)}`
                              : ui.notAvailable}
                          </td>
                        </tr>
                      )}
                      <tr>
                        <td>{`${ui.rowBatterDepth} (${unit})`}</td>
                        <td dir="ltr">{displayDepth(comparison.sourceBatterDepthIn)}</td>
                        <td dir="ltr">{displayDepth(comparison.targetBatterDepthIn)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                {(sourceSpec.shape === 'muffin' || targetSpec.shape === 'muffin') && (
                  <p className="meta" style={{ margin: 0 }}>
                    {ui.muffinGeometryNote}
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Live Ingredient Multiplier Panel */}
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2 className="row" style={{ gap: '0.45rem', margin: 0 }}>
            <IconListDetails size={20} aria-hidden />
            {ui.ingredientsHeading}
          </h2>
          <div className="actions">
            <button
              type="button"
              className="btn"
              onClick={() => setRecipeText(getRecipePreset('vanilla-sponge'))}
            >
              {ui.sampleSpongeButton}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setRecipeText(getRecipePreset('fudge-brownie'))}
            >
              {ui.sampleBrownieButton}
            </button>
          </div>
        </div>

        <div className="split">
          <label>
            {ui.recipeInputLabel}
            <textarea
              rows={9}
              maxLength={MAX_RECIPE_CHARS}
              placeholder={ui.recipePlaceholder}
              value={recipeText}
              onChange={(e) => setRecipeText(e.target.value)}
            />
          </label>

          <div className="stack">
            <span className="meta">
              {formatTpl(ui.scaledRecipeSubheadingTpl, {
                factor: formatNumber(lang, activeFactor, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                }),
              })}
            </span>

            {scaledRecipe.outputText ? (
              <>
                <pre className="output" dir="ltr">
                  {scaledRecipe.outputText}
                </pre>

                {scaledRecipe.eggAdvices.map((advice, idx) => (
                  <div
                    key={idx}
                    style={{
                      background: 'rgba(37, 99, 235, 0.08)',
                      borderInlineStart: '4px solid #2563eb',
                      padding: '0.6rem 0.8rem',
                      borderRadius: '8px',
                    }}
                  >
                    <div
                      className="row"
                      style={{ justifyContent: 'flex-start', gap: '0.4rem', fontWeight: 600 }}
                    >
                      <IconInfoCircle size={17} aria-hidden />
                      <span>{ui.eggAdviceHeading}</span>
                    </div>
                    <p className="meta" style={{ margin: '0.25rem 0 0' }}>
                      {advice.preferRoundUp
                        ? formatTpl(ui.eggAdviceRoundUpTpl, {
                            exact: formatNumber(lang, advice.exact, {
                              minimumFractionDigits: 1,
                              maximumFractionDigits: 2,
                            }),
                            roundTo: advice.wholeUp,
                            wholeDown: advice.wholeDown,
                            pct: advice.extraPercent,
                            grams: advice.extraGrams,
                          })
                        : formatTpl(ui.eggAdviceSplitTpl, {
                            exact: formatNumber(lang, advice.exact, {
                              minimumFractionDigits: 1,
                              maximumFractionDigits: 2,
                            }),
                            wholeDown: advice.wholeDown,
                            pct: advice.extraPercent,
                            grams: advice.extraGrams,
                            roundTo: advice.wholeUp,
                          })}
                    </p>
                  </div>
                ))}

                <div className="actions">
                  <Copy common={common} text={copyRecipeText}>
                    {ui.copyScaledRecipeButton}
                  </Copy>
                </div>
              </>
            ) : (
              <p className="meta">{ui.emptyRecipeState}</p>
            )}
          </div>
        </div>
      </div>

      {/* Quick Substitution Cheat-Sheet Table */}
      <div className="panel stack">
        <h2 className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem', margin: 0 }}>
          <IconTable size={20} aria-hidden />
          {ui.cheatSheetHeading}
        </h2>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colFromPan}</th>
                <th>{ui.colToPan}</th>
                <th>{ui.colAreaRatio}</th>
                <th>{ui.colVolumeRatio}</th>
                <th>{ui.colFillAtUnscaled}</th>
              </tr>
            </thead>
            <tbody>
              {cheatSheet.map((row) => (
                <tr key={row.id}>
                  <td>{ui[row.sourceKey]}</td>
                  <td>{ui[row.targetKey]}</td>
                  <td dir="ltr">
                    {`${formatNumber(lang, row.areaRatio, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}×`}
                  </td>
                  <td dir="ltr">
                    {`${formatNumber(lang, row.volumeRatio, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}×`}
                  </td>
                  <td dir="ltr">{formatPercent(lang, row.targetFillAtKeep)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
