import { useState } from 'react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildSpecSheet,
  calculateGeometry,
  convertLength,
  convertVolume,
  DEFAULT_DIMENSIONS,
  fmtCalcNum,
  getActiveDimensionKeys,
  MATERIAL_DENSITY_KG_M3,
  MATERIAL_ORDER,
  MAX_DENSITY,
  MAX_DIMENSION,
  MAX_TARGET_VOLUME,
  resolveDensity,
  REVERSE_TARGETS,
  SHAPE_ORDER,
  solveDimensionFromVolume,
  UNIT_ORDER,
  type DimensionKey,
  type GeometryCalculation,
  type GeometryErrorCode,
  type LengthUnit,
  type MaterialPreset,
  type Result,
  type ShapeDimensions,
  type ShapeId,
  type SolveMode,
} from './geometry3d';

const SHAPE_LABEL_KEYS: Readonly<Record<ShapeId, string>> = {
  cylinder: 'shapeCylinder',
  cone: 'shapeCone',
  sphere: 'shapeSphere',
  box: 'shapeBox',
  frustum: 'shapeFrustum',
  torus: 'shapeTorus',
  'hollow-cylinder': 'shapeHollowCylinder',
};

const MATERIAL_OPTION_KEYS: Readonly<Record<MaterialPreset, string>> = {
  water: 'materialWater',
  concrete: 'materialConcrete',
  steel: 'materialSteel',
  aluminum: 'materialAluminum',
  oak: 'materialOak',
  custom: 'materialCustom',
};

const MATERIAL_NAME_KEYS: Readonly<Record<MaterialPreset, string>> = {
  water: 'materialNameWater',
  concrete: 'materialNameConcrete',
  steel: 'materialNameSteel',
  aluminum: 'materialNameAluminum',
  oak: 'materialNameOak',
  custom: 'materialNameCustom',
};

const ERROR_LABEL_KEYS: Readonly<Record<GeometryErrorCode, string>> = {
  invalidNumber: 'errorInvalidNumber',
  mustBePositive: 'errorMustBePositive',
  dimensionOutOfRange: 'errorDimensionOutOfRange',
  volumeOutOfRange: 'errorVolumeOutOfRange',
  densityOutOfRange: 'errorDensityOutOfRange',
  torusMinorTooLarge: 'errorTorusMinorTooLarge',
  innerRadiusTooLarge: 'errorInnerRadiusTooLarge',
  overflow: 'errorOverflow',
};

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function getDimLabelKey(shape: ShapeId, key: DimensionKey): string {
  if (key === 'h') return 'dimHeight';
  if (key === 'l') return 'dimLength';
  if (key === 'w') return 'dimWidth';
  if (key === 'R') {
    if (shape === 'torus') return 'dimTorusMajor';
    return 'dimRadiusOuter';
  }
  if (shape === 'torus') return 'dimTorusMinor';
  if (shape === 'frustum' || shape === 'hollow-cylinder') return 'dimRadiusInner';
  return 'dimRadius';
}

function dimsToStrings(dims: ShapeDimensions): Record<DimensionKey, string> {
  return {
    r: String(dims.r),
    R: String(dims.R),
    h: String(dims.h),
    l: String(dims.l),
    w: String(dims.w),
  };
}

function stringsToDims(raw: Record<DimensionKey, string>): ShapeDimensions {
  return {
    r: parseField(raw.r),
    R: parseField(raw.R),
    h: parseField(raw.h),
    l: parseField(raw.l),
    w: parseField(raw.w),
  };
}

function IsometricWireframe({
  calc,
  ariaLabel,
}: {
  calc: GeometryCalculation;
  ariaLabel: string;
}) {
  const { shape, dims, unit, slantHeight, spaceDiagonal, wallThickness } = calc;
  const cx = 160;
  const accent = 'var(--accent, #0f766e)';
  const stroke = 'var(--ink, currentColor)';
  const muted = 'var(--muted, #64748b)';
  const fillSoft = 'color-mix(in srgb, var(--accent, #0f766e) 12%, transparent)';
  const fillTop = 'color-mix(in srgb, var(--accent, #0f766e) 22%, transparent)';

  const labelStyle = {
    fontSize: '11px',
    fontWeight: 600,
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  };

  if (shape === 'cylinder') {
    const ratio = Math.min(2.6, Math.max(0.55, dims.h / (2 * dims.r)));
    const rx = Math.round(Math.min(72, Math.max(42, 62 / Math.sqrt(ratio))));
    const ry = Math.round(rx * 0.3);
    const hPx = Math.round(Math.min(120, Math.max(48, 2 * rx * ratio * 0.72)));
    const topY = Math.round(108 - hPx / 2);
    const botY = topY + hPx;

    return (
      <svg
        viewBox="0 0 320 220"
        width="100%"
        role="img"
        aria-label={ariaLabel}
        style={{ display: 'block', maxWidth: '380px', marginInline: 'auto' }}
      >
        <path
          d={`M ${cx - rx} ${topY} L ${cx - rx} ${botY} A ${rx} ${ry} 0 0 0 ${cx + rx} ${botY} L ${cx + rx} ${topY} Z`}
          fill={fillSoft}
          stroke={stroke}
          strokeWidth="1.6"
        />
        <path
          d={`M ${cx - rx} ${botY} A ${rx} ${ry} 0 0 1 ${cx + rx} ${botY}`}
          fill="none"
          stroke={muted}
          strokeWidth="1.3"
          strokeDasharray="4 4"
        />
        <ellipse
          cx={cx}
          cy={topY}
          rx={rx}
          ry={ry}
          fill={fillTop}
          stroke={stroke}
          strokeWidth="1.6"
        />
        <line x1={cx} y1={topY} x2={cx + rx} y2={topY} stroke={accent} strokeWidth="2" />
        <circle cx={cx} cy={topY} r="2.5" fill={accent} />
        <line
          x1={cx + rx + 14}
          y1={topY}
          x2={cx + rx + 14}
          y2={botY}
          stroke={accent}
          strokeWidth="1.5"
        />
        <line
          x1={cx + rx + 9}
          y1={topY}
          x2={cx + rx + 19}
          y2={topY}
          stroke={accent}
          strokeWidth="1.5"
        />
        <line
          x1={cx + rx + 9}
          y1={botY}
          x2={cx + rx + 19}
          y2={botY}
          stroke={accent}
          strokeWidth="1.5"
        />
        <text
          x={cx + rx / 2}
          y={topY - 7}
          textAnchor="middle"
          fill={accent}
          style={labelStyle}
        >
          {`r=${fmtCalcNum(dims.r, 2)} ${unit}`}
        </text>
        <text
          x={cx + rx + 24}
          y={(topY + botY) / 2 + 4}
          textAnchor="start"
          fill={accent}
          style={labelStyle}
        >
          {`h=${fmtCalcNum(dims.h, 2)} ${unit}`}
        </text>
      </svg>
    );
  }

  if (shape === 'cone') {
    const ratio = Math.min(2.6, Math.max(0.55, dims.h / (2 * dims.r)));
    const rx = Math.round(Math.min(76, Math.max(44, 68 / Math.sqrt(ratio))));
    const ry = Math.round(rx * 0.28);
    const hPx = Math.round(Math.min(130, Math.max(58, 2 * rx * ratio * 0.78)));
    const apexY = Math.round(116 - hPx / 2);
    const baseY = apexY + hPx;

    return (
      <svg
        viewBox="0 0 320 220"
        width="100%"
        role="img"
        aria-label={ariaLabel}
        style={{ display: 'block', maxWidth: '380px', marginInline: 'auto' }}
      >
        <path
          d={`M ${cx} ${apexY} L ${cx - rx} ${baseY} A ${rx} ${ry} 0 0 0 ${cx + rx} ${baseY} Z`}
          fill={fillSoft}
          stroke={stroke}
          strokeWidth="1.6"
        />
        <path
          d={`M ${cx - rx} ${baseY} A ${rx} ${ry} 0 0 1 ${cx + rx} ${baseY}`}
          fill="none"
          stroke={muted}
          strokeWidth="1.3"
          strokeDasharray="4 4"
        />
        <line
          x1={cx}
          y1={apexY}
          x2={cx}
          y2={baseY}
          stroke={accent}
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />
        <line x1={cx} y1={baseY} x2={cx + rx} y2={baseY} stroke={accent} strokeWidth="2" />
        <circle cx={cx} cy={baseY} r="2.5" fill={accent} />
        <text
          x={cx - 6}
          y={(apexY + baseY) / 2}
          textAnchor="end"
          fill={accent}
          style={labelStyle}
        >
          {`h=${fmtCalcNum(dims.h, 2)} ${unit}`}
        </text>
        <text
          x={cx + rx / 2}
          y={baseY + ry + 16}
          textAnchor="middle"
          fill={accent}
          style={labelStyle}
        >
          {`r=${fmtCalcNum(dims.r, 2)} ${unit}`}
        </text>
        {slantHeight !== null && (
          <text
            x={cx + rx * 0.56 + 10}
            y={(apexY + baseY) / 2 - 4}
            textAnchor="start"
            fill={stroke}
            style={labelStyle}
          >
            {`s=${fmtCalcNum(slantHeight, 2)}`}
          </text>
        )}
      </svg>
    );
  }

  if (shape === 'sphere') {
    const cy = 110;
    const rad = 74;

    return (
      <svg
        viewBox="0 0 320 220"
        width="100%"
        role="img"
        aria-label={ariaLabel}
        style={{ display: 'block', maxWidth: '380px', marginInline: 'auto' }}
      >
        <circle cx={cx} cy={cy} r={rad} fill={fillSoft} stroke={stroke} strokeWidth="1.7" />
        <path
          d={`M ${cx - rad} ${cy} A ${rad} ${Math.round(rad * 0.28)} 0 0 0 ${cx + rad} ${cy}`}
          fill="none"
          stroke={stroke}
          strokeWidth="1.3"
        />
        <path
          d={`M ${cx - rad} ${cy} A ${rad} ${Math.round(rad * 0.28)} 0 0 1 ${cx + rad} ${cy}`}
          fill="none"
          stroke={muted}
          strokeWidth="1.2"
          strokeDasharray="4 4"
        />
        <ellipse
          cx={cx}
          cy={cy}
          rx={Math.round(rad * 0.34)}
          ry={rad}
          fill="none"
          stroke={muted}
          strokeWidth="1.1"
          strokeDasharray="4 4"
        />
        <line x1={cx} y1={cy} x2={cx + rad} y2={cy} stroke={accent} strokeWidth="2.1" />
        <circle cx={cx} cy={cy} r="2.8" fill={accent} />
        <text
          x={cx + rad / 2}
          y={cy - 9}
          textAnchor="middle"
          fill={accent}
          style={labelStyle}
        >
          {`r=${fmtCalcNum(dims.r, 2)} ${unit}`}
        </text>
        <text
          x={cx}
          y={cy + rad + 18}
          textAnchor="middle"
          fill={muted}
          style={labelStyle}
        >
          {`d=${fmtCalcNum(2 * dims.r, 2)} ${unit}`}
        </text>
      </svg>
    );
  }

  if (shape === 'box') {
    const maxDim = Math.max(dims.l, dims.w, dims.h, 1e-6);
    const L = Math.round(48 + (dims.l / maxDim) * 66);
    const W = Math.round(30 + (dims.w / maxDim) * 44);
    const H = Math.round(40 + (dims.h / maxDim) * 58);

    const dx = Math.round(W * 0.72);
    const dy = Math.round(-W * 0.44);

    const bl = { x: Math.round(cx - (L + dx) / 2), y: Math.round(124 + H / 2 - dy / 2) };
    const br = { x: bl.x + L, y: bl.y };
    const tl = { x: bl.x, y: bl.y - H };
    const tr = { x: br.x, y: br.y - H };

    const bbl = { x: bl.x + dx, y: bl.y + dy };
    const bbr = { x: br.x + dx, y: br.y + dy };
    const btl = { x: tl.x + dx, y: tl.y + dy };
    const btr = { x: tr.x + dx, y: tr.y + dy };

    return (
      <svg
        viewBox="0 0 320 220"
        width="100%"
        role="img"
        aria-label={ariaLabel}
        style={{ display: 'block', maxWidth: '380px', marginInline: 'auto' }}
      >
        <polygon
          points={`${bl.x},${bl.y} ${br.x},${br.y} ${tr.x},${tr.y} ${tl.x},${tl.y}`}
          fill={fillSoft}
          stroke={stroke}
          strokeWidth="1.6"
        />
        <polygon
          points={`${tl.x},${tl.y} ${tr.x},${tr.y} ${btr.x},${btr.y} ${btl.x},${btl.y}`}
          fill={fillTop}
          stroke={stroke}
          strokeWidth="1.6"
        />
        <polygon
          points={`${br.x},${br.y} ${bbr.x},${bbr.y} ${btr.x},${btr.y} ${tr.x},${tr.y}`}
          fill={fillSoft}
          stroke={stroke}
          strokeWidth="1.6"
        />
        <line
          x1={bl.x}
          y1={bl.y}
          x2={bbl.x}
          y2={bbl.y}
          stroke={muted}
          strokeWidth="1.2"
          strokeDasharray="4 4"
        />
        <line
          x1={bbl.x}
          y1={bbl.y}
          x2={bbr.x}
          y2={bbr.y}
          stroke={muted}
          strokeWidth="1.2"
          strokeDasharray="4 4"
        />
        <line
          x1={bbl.x}
          y1={bbl.y}
          x2={btl.x}
          y2={btl.y}
          stroke={muted}
          strokeWidth="1.2"
          strokeDasharray="4 4"
        />
        <line
          x1={bl.x}
          y1={bl.y}
          x2={btr.x}
          y2={btr.y}
          stroke={accent}
          strokeWidth="1.7"
          strokeDasharray="5 3"
        />
        <text
          x={(bl.x + br.x) / 2}
          y={bl.y + 16}
          textAnchor="middle"
          fill={accent}
          style={labelStyle}
        >
          {`l=${fmtCalcNum(dims.l, 2)} ${unit}`}
        </text>
        <text
          x={(br.x + bbr.x) / 2 + 8}
          y={(br.y + bbr.y) / 2 + 10}
          textAnchor="start"
          fill={accent}
          style={labelStyle}
        >
          {`w=${fmtCalcNum(dims.w, 2)} ${unit}`}
        </text>
        <text
          x={bbr.x + 8}
          y={(bbr.y + btr.y) / 2 + 4}
          textAnchor="start"
          fill={accent}
          style={labelStyle}
        >
          {`h=${fmtCalcNum(dims.h, 2)} ${unit}`}
        </text>
        {spaceDiagonal !== null && (
          <text
            x={btl.x}
            y={btl.y - 8}
            textAnchor="middle"
            fill={stroke}
            style={labelStyle}
          >
            {`d=${fmtCalcNum(spaceDiagonal, 2)} ${unit}`}
          </text>
        )}
      </svg>
    );
  }

  if (shape === 'frustum') {
    const maxR = Math.max(dims.R, dims.r, 1e-6);
    const botRx = Math.round(Math.max(24, (dims.R / maxR) * 72));
    const topRx = Math.round(Math.max(18, (dims.r / maxR) * 72));
    const botRy = Math.round(botRx * 0.28);
    const topRy = Math.round(topRx * 0.28);
    const hPx = 94;
    const topY = 58;
    const botY = topY + hPx;

    return (
      <svg
        viewBox="0 0 320 220"
        width="100%"
        role="img"
        aria-label={ariaLabel}
        style={{ display: 'block', maxWidth: '380px', marginInline: 'auto' }}
      >
        <path
          d={`M ${cx - topRx} ${topY} L ${cx - botRx} ${botY} A ${botRx} ${botRy} 0 0 0 ${cx + botRx} ${botY} L ${cx + topRx} ${topY} Z`}
          fill={fillSoft}
          stroke={stroke}
          strokeWidth="1.6"
        />
        <path
          d={`M ${cx - botRx} ${botY} A ${botRx} ${botRy} 0 0 1 ${cx + botRx} ${botY}`}
          fill="none"
          stroke={muted}
          strokeWidth="1.3"
          strokeDasharray="4 4"
        />
        <ellipse
          cx={cx}
          cy={topY}
          rx={topRx}
          ry={topRy}
          fill={fillTop}
          stroke={stroke}
          strokeWidth="1.6"
        />
        <line x1={cx} y1={topY} x2={cx + topRx} y2={topY} stroke={accent} strokeWidth="1.9" />
        <line x1={cx} y1={botY} x2={cx + botRx} y2={botY} stroke={accent} strokeWidth="1.9" />
        <line
          x1={cx}
          y1={topY}
          x2={cx}
          y2={botY}
          stroke={muted}
          strokeWidth="1.2"
          strokeDasharray="4 3"
        />
        <text
          x={cx + topRx / 2}
          y={topY - topRy - 8}
          textAnchor="middle"
          fill={accent}
          style={labelStyle}
        >
          {`r=${fmtCalcNum(dims.r, 2)} ${unit}`}
        </text>
        <text
          x={cx + botRx / 2}
          y={botY + botRy + 16}
          textAnchor="middle"
          fill={accent}
          style={labelStyle}
        >
          {`R=${fmtCalcNum(dims.R, 2)} ${unit}`}
        </text>
        <text
          x={cx - Math.max(botRx, topRx) - 10}
          y={(topY + botY) / 2 + 4}
          textAnchor="end"
          fill={accent}
          style={labelStyle}
        >
          {`h=${fmtCalcNum(dims.h, 2)}`}
        </text>
        {slantHeight !== null && (
          <text
            x={cx + Math.max(botRx, topRx) + 10}
            y={(topY + botY) / 2 + 4}
            textAnchor="start"
            fill={stroke}
            style={labelStyle}
          >
            {`s=${fmtCalcNum(slantHeight, 2)}`}
          </text>
        )}
      </svg>
    );
  }

  if (shape === 'torus') {
    const cy = 112;
    const outerRx = 92;
    const tubeRatio = Math.min(0.45, Math.max(0.16, dims.r / dims.R));
    const holeRx = Math.round(outerRx * (1 - 2 * tubeRatio));
    const outerRy = 42;
    const holeRy = Math.round(holeRx * 0.42);
    const tubeR = Math.round((outerRx - holeRx) / 2);

    return (
      <svg
        viewBox="0 0 320 220"
        width="100%"
        role="img"
        aria-label={ariaLabel}
        style={{ display: 'block', maxWidth: '380px', marginInline: 'auto' }}
      >
        <ellipse
          cx={cx}
          cy={cy}
          rx={outerRx}
          ry={outerRy}
          fill={fillSoft}
          stroke={stroke}
          strokeWidth="1.7"
        />
        <ellipse
          cx={cx}
          cy={cy - 2}
          rx={holeRx}
          ry={holeRy}
          fill="var(--bg, #ffffff)"
          stroke={stroke}
          strokeWidth="1.6"
        />
        <ellipse
          cx={cx}
          cy={cy}
          rx={holeRx + tubeR}
          ry={Math.round((outerRy + holeRy) / 2)}
          fill="none"
          stroke={accent}
          strokeWidth="1.3"
          strokeDasharray="4 4"
        />
        <line
          x1={cx}
          y1={cy}
          x2={cx + holeRx + tubeR}
          y2={cy}
          stroke={accent}
          strokeWidth="2"
        />
        <circle cx={cx} cy={cy} r="2.5" fill={accent} />
        <line
          x1={cx - holeRx - tubeR}
          y1={cy}
          x2={cx - holeRx - tubeR}
          y2={cy - tubeR}
          stroke={stroke}
          strokeWidth="1.8"
        />
        <text
          x={cx + (holeRx + tubeR) / 2}
          y={cy + outerRy + 20}
          textAnchor="middle"
          fill={accent}
          style={labelStyle}
        >
          {`R=${fmtCalcNum(dims.R, 2)} ${unit}`}
        </text>
        <text
          x={cx - holeRx - tubeR}
          y={cy - outerRy - 8}
          textAnchor="middle"
          fill={stroke}
          style={labelStyle}
        >
          {`r=${fmtCalcNum(dims.r, 2)} ${unit}`}
        </text>
      </svg>
    );
  }

  // hollow-cylinder (pipe/tube)
  const ratio = Math.min(2.6, Math.max(0.55, dims.h / (2 * dims.R)));
  const outerRx = Math.round(Math.min(72, Math.max(46, 62 / Math.sqrt(ratio))));
  const innerRx = Math.round(Math.min(outerRx - 10, Math.max(12, outerRx * (dims.r / dims.R))));
  const outerRy = Math.round(outerRx * 0.3);
  const innerRy = Math.round(innerRx * 0.3);
  const hPx = Math.round(Math.min(118, Math.max(54, 2 * outerRx * ratio * 0.72)));
  const topY = Math.round(108 - hPx / 2);
  const botY = topY + hPx;

  return (
    <svg
      viewBox="0 0 320 220"
      width="100%"
      role="img"
      aria-label={ariaLabel}
      style={{ display: 'block', maxWidth: '380px', marginInline: 'auto' }}
    >
      <path
        d={`M ${cx - outerRx} ${topY} L ${cx - outerRx} ${botY} A ${outerRx} ${outerRy} 0 0 0 ${cx + outerRx} ${botY} L ${cx + outerRx} ${topY} Z`}
        fill={fillSoft}
        stroke={stroke}
        strokeWidth="1.6"
      />
      <path
        d={`M ${cx - outerRx} ${botY} A ${outerRx} ${outerRy} 0 0 1 ${cx + outerRx} ${botY}`}
        fill="none"
        stroke={muted}
        strokeWidth="1.2"
        strokeDasharray="4 4"
      />
      <line
        x1={cx - innerRx}
        y1={topY}
        x2={cx - innerRx}
        y2={botY}
        stroke={muted}
        strokeWidth="1.1"
        strokeDasharray="3 4"
      />
      <line
        x1={cx + innerRx}
        y1={topY}
        x2={cx + innerRx}
        y2={botY}
        stroke={muted}
        strokeWidth="1.1"
        strokeDasharray="3 4"
      />
      <ellipse
        cx={cx}
        cy={topY}
        rx={outerRx}
        ry={outerRy}
        fill={fillTop}
        stroke={stroke}
        strokeWidth="1.6"
      />
      <ellipse
        cx={cx}
        cy={topY}
        rx={innerRx}
        ry={innerRy}
        fill="var(--bg, #ffffff)"
        stroke={stroke}
        strokeWidth="1.5"
      />
      <line x1={cx} y1={topY} x2={cx + innerRx} y2={topY} stroke={accent} strokeWidth="1.9" />
      <line
        x1={cx + outerRx + 14}
        y1={topY}
        x2={cx + outerRx + 14}
        y2={botY}
        stroke={accent}
        strokeWidth="1.5"
      />
      <text
        x={cx + innerRx / 2}
        y={topY - outerRy - 10}
        textAnchor="middle"
        fill={accent}
        style={labelStyle}
      >
        {`R=${fmtCalcNum(dims.R, 2)} / r=${fmtCalcNum(dims.r, 2)} ${unit}`}
      </text>
      <text
        x={cx + outerRx + 22}
        y={(topY + botY) / 2 + 4}
        textAnchor="start"
        fill={accent}
        style={labelStyle}
      >
        {`h=${fmtCalcNum(dims.h, 2)} ${unit}`}
      </text>
      {wallThickness !== null && (
        <text
          x={cx}
          y={botY + outerRy + 18}
          textAnchor="middle"
          fill={muted}
          style={labelStyle}
        >
          {`t=${fmtCalcNum(wallThickness, 2)} ${unit}`}
        </text>
      )}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [shape, setShape] = useState<ShapeId>('cylinder');
  const [mode, setMode] = useState<SolveMode>('dimensions');
  const [unit, setUnit] = useState<LengthUnit>('cm');
  const [dimsRaw, setDimsRaw] = useState<Record<DimensionKey, string>>(() =>
    dimsToStrings(DEFAULT_DIMENSIONS.cylinder),
  );
  const [solveFor, setSolveFor] = useState<DimensionKey>('h');
  const [targetVolumeRaw, setTargetVolumeRaw] = useState<string>('785.3982');
  const [material, setMaterial] = useState<MaterialPreset>('water');
  const [customDensityRaw, setCustomDensityRaw] = useState<string>('1000');

  const formatNum = (value: number, maxDecimals = 4): string =>
    formatNumber(lang, value, {
      minimumFractionDigits: 0,
      maximumFractionDigits: maxDecimals,
    });

  const handleShapeChange = (nextShape: ShapeId) => {
    setShape(nextShape);
    const defaults = DEFAULT_DIMENSIONS[nextShape];
    const scaled: ShapeDimensions = {
      r: Number(fmtCalcNum(convertLength(defaults.r, 'cm', unit), 4)),
      R: Number(fmtCalcNum(convertLength(defaults.R, 'cm', unit), 4)),
      h: Number(fmtCalcNum(convertLength(defaults.h, 'cm', unit), 4)),
      l: Number(fmtCalcNum(convertLength(defaults.l, 'cm', unit), 4)),
      w: Number(fmtCalcNum(convertLength(defaults.w, 'cm', unit), 4)),
    };
    setDimsRaw(dimsToStrings(scaled));
    const allowedTargets = REVERSE_TARGETS[nextShape];
    setSolveFor(allowedTargets[0]);

    const preview = calculateGeometry(nextShape, scaled, unit, MATERIAL_DENSITY_KG_M3.water);
    if (preview.ok) {
      setTargetVolumeRaw(fmtCalcNum(preview.value.volume, 4));
    }
  };

  const handleUnitChange = (nextUnit: LengthUnit) => {
    if (nextUnit === unit) return;
    const nextDims: Record<DimensionKey, string> = {
      r: dimsRaw.r,
      R: dimsRaw.R,
      h: dimsRaw.h,
      l: dimsRaw.l,
      w: dimsRaw.w,
    };
    const keys: readonly DimensionKey[] = ['r', 'R', 'h', 'l', 'w'];
    for (const key of keys) {
      const parsed = parseField(dimsRaw[key]);
      if (Number.isFinite(parsed) && parsed > 0) {
        nextDims[key] = fmtCalcNum(convertLength(parsed, unit, nextUnit), 4);
      }
    }
    setDimsRaw(nextDims);

    const parsedVol = parseField(targetVolumeRaw);
    if (Number.isFinite(parsedVol) && parsedVol > 0) {
      setTargetVolumeRaw(fmtCalcNum(convertVolume(parsedVol, unit, nextUnit), 4));
    }
    setUnit(nextUnit);
  };

  const handleModeChange = (nextMode: SolveMode) => {
    if (nextMode === 'reverse' && mode === 'dimensions') {
      const densityCheck = resolveDensity(material, parseField(customDensityRaw));
      const d = densityCheck.ok ? densityCheck.value : MATERIAL_DENSITY_KG_M3.water;
      const current = calculateGeometry(shape, stringsToDims(dimsRaw), unit, d);
      if (current.ok) {
        setTargetVolumeRaw(fmtCalcNum(current.value.volume, 4));
      }
    }
    setMode(nextMode);
  };

  const handleReset = () => {
    const defaults = DEFAULT_DIMENSIONS[shape];
    const scaled: ShapeDimensions = {
      r: Number(fmtCalcNum(convertLength(defaults.r, 'cm', unit), 4)),
      R: Number(fmtCalcNum(convertLength(defaults.R, 'cm', unit), 4)),
      h: Number(fmtCalcNum(convertLength(defaults.h, 'cm', unit), 4)),
      l: Number(fmtCalcNum(convertLength(defaults.l, 'cm', unit), 4)),
      w: Number(fmtCalcNum(convertLength(defaults.w, 'cm', unit), 4)),
    };
    setDimsRaw(dimsToStrings(scaled));
    const preview = calculateGeometry(shape, scaled, unit, MATERIAL_DENSITY_KG_M3.water);
    if (preview.ok) {
      setTargetVolumeRaw(fmtCalcNum(preview.value.volume, 4));
    }
    setMaterial('water');
    setCustomDensityRaw('1000');
  };

  const densityResult = resolveDensity(material, parseField(customDensityRaw));
  const dimsNumeric = stringsToDims(dimsRaw);
  const reverseTargets = REVERSE_TARGETS[shape];
  const activeSolveFor: DimensionKey = reverseTargets.includes(solveFor)
    ? solveFor
    : reverseTargets[0];

  let calculation: Result<GeometryCalculation>;
  if (!densityResult.ok) {
    calculation = densityResult;
  } else if (mode === 'dimensions') {
    calculation = calculateGeometry(shape, dimsNumeric, unit, densityResult.value);
  } else {
    calculation = solveDimensionFromVolume(
      shape,
      parseField(targetVolumeRaw),
      activeSolveFor,
      dimsNumeric,
      unit,
      densityResult.value,
    );
  }

  const activeKeys = getActiveDimensionKeys(shape);
  const u2 = `${unit}²`;
  const u3 = `${unit}³`;

  const specSheet = calculation.ok
    ? buildSpecSheet(calculation.value, {
        shapeName: ui[SHAPE_LABEL_KEYS[shape]],
        modeLabel: mode === 'dimensions' ? ui.modeDimensions : ui.modeReverse,
        solvedLabel: ui.solvedBadge,
        volumeLabel: ui.volumeLabel,
        totalAreaLabel: ui.totalAreaLabel,
        lateralAreaLabel: ui.lateralAreaLabel,
        baseAreaLabel: ui.baseAreaLabel,
        topBaseAreaLabel: ui.topBaseAreaLabel,
        crossSectionLabel: ui.crossSectionLabel,
        slantHeightLabel: ui.slantHeightLabel,
        spaceDiagonalLabel: ui.spaceDiagonalLabel,
        innerVolumeLabel: ui.innerVolumeLabel,
        wallThicknessLabel: ui.wallThicknessLabel,
        diameterLabel: ui.diameterLabel,
        circumferenceLabel: ui.circumferenceLabel,
        litersLabel: ui.litersLabel,
        gallonsLabel: ui.gallonsLabel,
        densityLabel: ui.densityLabel,
        weightLabel: ui.weightLabel,
        materialName: ui[MATERIAL_NAME_KEYS[material]],
        formulasHeading: ui.formulasHeading,
        unitLiters: ui.unitLiters,
        unitGallons: ui.unitGallons,
        unitKg: ui.unitKg,
        unitLb: ui.unitLb,
        unitDensity: ui.unitDensity,
      })
    : '';

  return (
    <div className="stack">
      <div className="stack">
        <span className="meta">{ui.shapeLabel}</span>
        <div className="actions" role="tablist" aria-label={ui.shapeLabel}>
          {SHAPE_ORDER.map((shapeId) => (
            <button
              key={shapeId}
              type="button"
              role="tab"
              aria-selected={shape === shapeId}
              className={shape === shapeId ? 'btn primary' : 'btn'}
              onClick={() => handleShapeChange(shapeId)}
            >
              {ui[SHAPE_LABEL_KEYS[shapeId]]}
            </button>
          ))}
        </div>
      </div>

      <div className="pair">
        <div className="stack">
          <span className="meta">{ui.modeLabel}</span>
          <div className="actions" role="group" aria-label={ui.modeLabel}>
            <button
              type="button"
              className={mode === 'dimensions' ? 'btn primary' : 'btn'}
              aria-pressed={mode === 'dimensions'}
              onClick={() => handleModeChange('dimensions')}
            >
              {ui.modeDimensions}
            </button>
            <button
              type="button"
              className={mode === 'reverse' ? 'btn primary' : 'btn'}
              aria-pressed={mode === 'reverse'}
              onClick={() => handleModeChange('reverse')}
            >
              {ui.modeReverse}
            </button>
          </div>
        </div>

        <div className="stack">
          <span className="meta">{ui.unitLabel}</span>
          <div className="actions" role="group" aria-label={ui.unitLabel}>
            {UNIT_ORDER.map((unitKey) => (
              <button
                key={unitKey}
                type="button"
                className={unit === unitKey ? 'btn primary' : 'btn'}
                aria-pressed={unit === unitKey}
                onClick={() => handleUnitChange(unitKey)}
              >
                <span dir="ltr">{unitKey}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="split">
        <div className="stack">
          <h2>{ui.inputsHeading}</h2>

          {mode === 'reverse' && (
            <div className="stack">
              <label>
                {`${ui.targetVolumeLabel} (${u3})`}
                <input
                  type="number"
                  min="0"
                  max={MAX_TARGET_VOLUME}
                  step="any"
                  value={targetVolumeRaw}
                  onChange={(e) => setTargetVolumeRaw(e.target.value)}
                />
              </label>

              {reverseTargets.length > 1 && (
                <div className="stack">
                  <span className="meta">{ui.solveForLabel}</span>
                  <div className="actions" role="group" aria-label={ui.solveForLabel}>
                    {reverseTargets.map((key) => (
                      <button
                        key={key}
                        type="button"
                        className={activeSolveFor === key ? 'btn primary' : 'btn'}
                        aria-pressed={activeSolveFor === key}
                        onClick={() => setSolveFor(key)}
                      >
                        {ui[getDimLabelKey(shape, key)]}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="stack">
            {activeKeys.map((key) => {
              const isSolvedTarget = mode === 'reverse' && key === activeSolveFor;
              return (
                <label key={key}>
                  <span>
                    {`${ui[getDimLabelKey(shape, key)]} (${unit})`}
                    {isSolvedTarget ? ` — ${ui.solvedBadge}` : ''}
                  </span>
                  <input
                    type="number"
                    min="0"
                    max={MAX_DIMENSION}
                    step="any"
                    readOnly={isSolvedTarget}
                    aria-readonly={isSolvedTarget}
                    value={
                      isSolvedTarget && calculation.ok
                        ? fmtCalcNum(calculation.value.dims[key], 4)
                        : isSolvedTarget
                          ? ''
                          : dimsRaw[key]
                    }
                    onChange={(e) => {
                      const val = e.target.value;
                      setDimsRaw((prev) => ({ ...prev, [key]: val }));
                    }}
                  />
                </label>
              );
            })}
          </div>

          {shape === 'torus' && <span className="meta">{ui.torusHint}</span>}
          {shape === 'hollow-cylinder' && <span className="meta">{ui.pipeHint}</span>}
          {shape === 'frustum' && <span className="meta">{ui.frustumHint}</span>}

          <label>
            {ui.materialLabel}
            <select
              value={material}
              onChange={(e) => setMaterial(e.target.value as MaterialPreset)}
            >
              {MATERIAL_ORDER.map((preset) => (
                <option key={preset} value={preset}>
                  {ui[MATERIAL_OPTION_KEYS[preset]]}
                </option>
              ))}
            </select>
          </label>

          {material === 'custom' && (
            <label>
              {ui.customDensityLabel}
              <input
                type="number"
                min="0"
                max={MAX_DENSITY}
                step="any"
                value={customDensityRaw}
                onChange={(e) => setCustomDensityRaw(e.target.value)}
              />
            </label>
          )}

          <div className="actions">
            <button type="button" className="btn" onClick={handleReset}>
              {ui.resetDefaults}
            </button>
          </div>
        </div>

        <div className="panel stack">
          <h2>{ui.resultsHeading}</h2>

          {calculation.ok ? (
            <div className="stack" aria-live="polite">
              <div className="pair">
                <div className="stack">
                  <span className="meta">{ui.volumeLabel}</span>
                  <span className="stat" dir="ltr">
                    {`${formatNum(calculation.value.volume, 4)} ${u3}`}
                  </span>
                </div>
                <div className="stack">
                  <span className="meta">{ui.totalAreaLabel}</span>
                  <span className="stat" dir="ltr">
                    {`${formatNum(calculation.value.totalSurfaceArea, 4)} ${u2}`}
                  </span>
                </div>
              </div>

              {calculation.value.solvedKey !== null && (
                <div className="row">
                  <span className="meta">
                    {`${ui.solvedBadge}: ${ui[getDimLabelKey(shape, calculation.value.solvedKey)]}`}
                  </span>
                  <strong dir="ltr">
                    {`${formatNum(calculation.value.dims[calculation.value.solvedKey], 4)} ${unit}`}
                  </strong>
                </div>
              )}

              <div className="stack">
                <span className="meta">{ui.diagramHeading}</span>
                <IsometricWireframe
                  calc={calculation.value}
                  ariaLabel={`${ui.diagramAriaPrefix} ${ui[SHAPE_LABEL_KEYS[shape]]}`}
                />
              </div>

              <div className="actions">
                <Copy common={common} text={specSheet}>
                  {ui.copySpecSheet}
                </Copy>
              </div>
            </div>
          ) : (
            <p role="alert">{ui[ERROR_LABEL_KEYS[calculation.error]]}</p>
          )}
        </div>
      </div>

      {calculation.ok && (
        <div className="split">
          <div className="panel stack">
            <h2>{ui.derivedHeading}</h2>
            <div className="table-scroll">
              <table>
                <tbody>
                  <tr>
                    <td>{ui.lateralAreaLabel}</td>
                    <td dir="ltr">
                      <strong>{`${formatNum(calculation.value.lateralSurfaceArea, 4)} ${u2}`}</strong>
                    </td>
                  </tr>
                  {calculation.value.baseArea !== null && (
                    <tr>
                      <td>{ui.baseAreaLabel}</td>
                      <td dir="ltr">
                        <strong>{`${formatNum(calculation.value.baseArea, 4)} ${u2}`}</strong>
                      </td>
                    </tr>
                  )}
                  {calculation.value.topBaseArea !== null && shape === 'frustum' && (
                    <tr>
                      <td>{ui.topBaseAreaLabel}</td>
                      <td dir="ltr">
                        <strong>{`${formatNum(calculation.value.topBaseArea, 4)} ${u2}`}</strong>
                      </td>
                    </tr>
                  )}
                  {calculation.value.crossSectionArea !== null && (
                    <tr>
                      <td>{ui.crossSectionLabel}</td>
                      <td dir="ltr">
                        <strong>{`${formatNum(calculation.value.crossSectionArea, 4)} ${u2}`}</strong>
                      </td>
                    </tr>
                  )}
                  {calculation.value.slantHeight !== null && (
                    <tr>
                      <td>{ui.slantHeightLabel}</td>
                      <td dir="ltr">
                        <strong>{`${formatNum(calculation.value.slantHeight, 4)} ${unit}`}</strong>
                      </td>
                    </tr>
                  )}
                  {calculation.value.spaceDiagonal !== null && (
                    <tr>
                      <td>{ui.spaceDiagonalLabel}</td>
                      <td dir="ltr">
                        <strong>{`${formatNum(calculation.value.spaceDiagonal, 4)} ${unit}`}</strong>
                      </td>
                    </tr>
                  )}
                  {calculation.value.innerCavityVolume !== null && (
                    <tr>
                      <td>{ui.innerVolumeLabel}</td>
                      <td dir="ltr">
                        <strong>{`${formatNum(calculation.value.innerCavityVolume, 4)} ${u3}`}</strong>
                      </td>
                    </tr>
                  )}
                  {calculation.value.wallThickness !== null && (
                    <tr>
                      <td>{ui.wallThicknessLabel}</td>
                      <td dir="ltr">
                        <strong>{`${formatNum(calculation.value.wallThickness, 4)} ${unit}`}</strong>
                      </td>
                    </tr>
                  )}
                  {calculation.value.diameter !== null && (
                    <tr>
                      <td>{ui.diameterLabel}</td>
                      <td dir="ltr">
                        <strong>{`${formatNum(calculation.value.diameter, 4)} ${unit}`}</strong>
                      </td>
                    </tr>
                  )}
                  {calculation.value.circumference !== null && (
                    <tr>
                      <td>{ui.circumferenceLabel}</td>
                      <td dir="ltr">
                        <strong>{`${formatNum(calculation.value.circumference, 4)} ${unit}`}</strong>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel stack">
            <h2>{ui.capacityHeading}</h2>
            <div className="table-scroll">
              <table>
                <tbody>
                  <tr>
                    <td>{ui.litersLabel}</td>
                    <td dir="ltr">
                      <strong>{`${formatNum(calculation.value.liters, 4)} ${ui.unitLiters}`}</strong>
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.gallonsLabel}</td>
                    <td dir="ltr">
                      <strong>{`${formatNum(calculation.value.usGallons, 4)} ${ui.unitGallons}`}</strong>
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.volumeM3Note}</td>
                    <td dir="ltr">
                      <strong>{`${formatNum(calculation.value.volumeM3, 6)} ${ui.unitM3}`}</strong>
                    </td>
                  </tr>
                  <tr>
                    <td>{`${ui.densityLabel} (${ui[MATERIAL_NAME_KEYS[material]]})`}</td>
                    <td dir="ltr">
                      <strong>{`${formatNum(calculation.value.densityKgM3, 2)} ${ui.unitDensity}`}</strong>
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.weightLabel}</td>
                    <td dir="ltr">
                      <strong>
                        {`${formatNum(calculation.value.weightKg, 4)} ${ui.unitKg} / ${formatNum(calculation.value.weightLb, 4)} ${ui.unitLb}`}
                      </strong>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {calculation.ok && (
        <div className="panel stack">
          <h2>{ui.formulasHeading}</h2>
          <pre className="output" dir="ltr">
            {calculation.value.formulas.join('\n')}
          </pre>
        </div>
      )}
    </div>
  );
}
