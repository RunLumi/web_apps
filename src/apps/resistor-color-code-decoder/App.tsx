import { useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsExchange,
  IconCheck,
  IconInfoCircle,
  IconPalette,
  IconRefresh,
  IconSparkles,
  IconTable,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  BENCH_PRESETS,
  COLOR_DEFS,
  COLOR_ORDER,
  convertBandCount,
  decodeColorBands,
  decodeSmdCode,
  DIGIT_COLORS,
  encodeResistance,
  FIRST_DIGIT_COLORS,
  formatEuroNotation,
  formatMultiplier,
  formatOhms,
  formatSignedError,
  formatTolerance,
  MULTIPLIER_COLORS,
  parseResistanceInput,
  TCR_COLORS,
  TOLERANCE_COLORS,
  type BandCount,
  type ColorId,
  type DecodedResistor,
  type DecoderMode,
  type ESeriesId,
  type NearestStandard,
  type ResistorErrorCode,
  type SmdDecoded,
} from './resistor';

type Lang = AppProps['lang'];

const COLOR_UI_KEY: Readonly<Record<ColorId, string>> = {
  black: 'colorBlack',
  brown: 'colorBrown',
  red: 'colorRed',
  orange: 'colorOrange',
  yellow: 'colorYellow',
  green: 'colorGreen',
  blue: 'colorBlue',
  violet: 'colorViolet',
  grey: 'colorGrey',
  white: 'colorWhite',
  gold: 'colorGold',
  silver: 'colorSilver',
};

const ERROR_UI_KEY: Readonly<Record<ResistorErrorCode, string>> = {
  invalidBandCount: 'errInvalidBandCount',
  invalidFirstBand: 'errInvalidFirstBand',
  invalidDigitBand: 'errInvalidDigitBand',
  invalidMultiplierBand: 'errInvalidMultiplierBand',
  invalidToleranceBand: 'errInvalidToleranceBand',
  invalidTcrBand: 'errInvalidTcrBand',
  emptyValue: 'errEmptyValue',
  invalidValue: 'errInvalidValue',
  outOfRange: 'errOutOfRange',
  emptySmd: 'errEmptySmd',
  invalidSmd: 'errInvalidSmd',
  invalidEia96Index: 'errInvalidEia96Index',
};

const SMD_QUICK_CODES: readonly string[] = [
  '472',
  '103',
  '1002',
  '4701',
  '4R7',
  '0R22',
  '01A',
  '68C',
  '000',
];

const SERIES_LIST: readonly ESeriesId[] = ['E12', 'E24', 'E96'];

const DEFAULT_4BAND: [ColorId, ColorId, ColorId, ColorId] = ['yellow', 'violet', 'red', 'gold'];

function fill(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
}

function bandRole(bandCount: BandCount, index: number): 'd1' | 'd2' | 'd3' | 'mult' | 'tol' | 'tcr' {
  if (index === 0) return 'd1';
  if (index === 1) return 'd2';
  if (bandCount === 4) {
    return index === 2 ? 'mult' : 'tol';
  }
  if (index === 2) return 'd3';
  if (index === 3) return 'mult';
  if (index === 4) return 'tol';
  return 'tcr';
}

function bandRoleLabel(ui: Record<string, string>, role: ReturnType<typeof bandRole>): string {
  switch (role) {
    case 'd1':
      return ui.bandLabel1;
    case 'd2':
      return ui.bandLabel2;
    case 'd3':
      return ui.bandLabel3;
    case 'mult':
      return ui.bandLabelMult;
    case 'tol':
      return ui.bandLabelTol;
    case 'tcr':
      return ui.bandLabelTcr;
  }
}

function bandRoleShort(ui: Record<string, string>, role: ReturnType<typeof bandRole>): string {
  switch (role) {
    case 'd1':
      return ui.bandShort1;
    case 'd2':
      return ui.bandShort2;
    case 'd3':
      return ui.bandShort3;
    case 'mult':
      return ui.bandShortMult;
    case 'tol':
      return ui.bandShortTol;
    case 'tcr':
      return ui.bandShortTcr;
  }
}

function allowedColorsForRole(role: ReturnType<typeof bandRole>): readonly ColorId[] {
  switch (role) {
    case 'd1':
      return FIRST_DIGIT_COLORS;
    case 'd2':
    case 'd3':
      return DIGIT_COLORS;
    case 'mult':
      return MULTIPLIER_COLORS;
    case 'tol':
      return TOLERANCE_COLORS;
    case 'tcr':
      return TCR_COLORS;
  }
}

function badgeForRole(color: ColorId, role: ReturnType<typeof bandRole>): string {
  const def = COLOR_DEFS[color];
  if (role === 'd1' || role === 'd2' || role === 'd3') {
    return def.digit !== null ? String(def.digit) : '—';
  }
  if (role === 'mult') {
    return def.multiplier !== null ? formatMultiplier(def.multiplier) : '—';
  }
  if (role === 'tol') {
    return def.tolerancePct !== null ? formatTolerance(def.tolerancePct) : '—';
  }
  return def.tcrPpm !== null ? `${def.tcrPpm}` : '—';
}

function formatBandFormula(decoded: DecodedResistor): string {
  const digitCount = decoded.bandCount === 4 ? 2 : 3;
  const sig = decoded.bands
    .slice(0, digitCount)
    .map((c) => COLOR_DEFS[c].digit ?? 0)
    .join('');
  const multDef = COLOR_DEFS[decoded.bands[digitCount]];
  const multText = multDef.multiplier !== null ? formatMultiplier(multDef.multiplier).slice(1) : '1';
  return `${sig} × ${multText} = ${decoded.formatted}`;
}

function buildPlainSummary(
  decoded: DecodedResistor,
  ui: Record<string, string>,
  lang: Lang,
): string {
  const bandNames = decoded.bands.map((c) => ui[COLOR_UI_KEY[c]]).join(' – ');
  const lines = [
    ui.summaryTitle,
    `${ui.bandCountLabel}: ${decoded.bandCount}`,
    `${ui.resultNominal}: ${decoded.formatted} (${decoded.euroFormatted})`,
    `${ui.resultTolerance}: ${formatTolerance(decoded.tolerancePct)}`,
    `${ui.resultRange}: ${decoded.minFormatted} – ${decoded.maxFormatted}`,
    `${ui.resultBandsSeq}: ${bandNames}`,
    `${ui.resultFormula}: ${formatBandFormula(decoded)}`,
  ];
  if (decoded.tcrPpm !== null) {
    lines.push(`${ui.resultTcr}: ${fill(ui.tcrUnit, { ppm: formatNumber(lang, decoded.tcrPpm) })}`);
  }
  const e24 = decoded.nearest.E24;
  const e96 = decoded.nearest.E96;
  lines.push(
    `E24: ${e24.formatted} (${formatSignedError(e24.errorPct)}) | E96: ${e96.formatted} (${formatSignedError(e96.errorPct)})`,
  );
  return lines.join('\n');
}

function buildSmdSummary(smd: SmdDecoded, ui: Record<string, string>): string {
  const fmtName =
    smd.format === '3-digit'
      ? ui.smdFmt3Digit
      : smd.format === '4-digit'
        ? ui.smdFmt4Digit
        : smd.format === 'r-notation'
          ? ui.smdFmtR
          : smd.format === 'eia-96'
            ? ui.smdFmtEia96
            : ui.smdFmtJumper;
  const lines = [
    ui.summarySmdTitle,
    `${ui.smdCodeLabel}: ${smd.code}`,
    `${ui.smdFormatLabel}: ${fmtName}`,
    `${ui.resultNominal}: ${smd.formatted} (${smd.euroFormatted})`,
  ];
  if (smd.tolerancePct !== null && smd.minFormatted && smd.maxFormatted) {
    lines.push(`${ui.resultTolerance}: ${formatTolerance(smd.tolerancePct)}`);
    lines.push(`${ui.resultRange}: ${smd.minFormatted} – ${smd.maxFormatted}`);
  }
  return lines.join('\n');
}

function AxialResistorSvg({
  decoded,
  ui,
  idPrefix,
}: {
  decoded: DecodedResistor;
  ui: Record<string, string>;
  idPrefix: string;
}) {
  const isMetal = decoded.bodyStyle === 'metal';
  const bandPositions: readonly { x: number; w: number; hTop: number; hBot: number }[] =
    decoded.bandCount === 4
      ? [
          { x: 156, w: 22, hTop: 46, hBot: 134 },
          { x: 204, w: 20, hTop: 51, hBot: 129 },
          { x: 248, w: 20, hTop: 51, hBot: 129 },
          { x: 356, w: 20, hTop: 47, hBot: 133 },
        ]
      : decoded.bandCount === 5
        ? [
            { x: 150, w: 18, hTop: 46, hBot: 134 },
            { x: 190, w: 17, hTop: 51, hBot: 129 },
            { x: 224, w: 17, hTop: 51, hBot: 129 },
            { x: 258, w: 17, hTop: 51, hBot: 129 },
            { x: 358, w: 18, hTop: 47, hBot: 133 },
          ]
        : [
            { x: 146, w: 16, hTop: 46, hBot: 134 },
            { x: 182, w: 15, hTop: 51, hBot: 129 },
            { x: 212, w: 15, hTop: 51, hBot: 129 },
            { x: 242, w: 15, hTop: 51, hBot: 129 },
            { x: 316, w: 15, hTop: 51, hBot: 129 },
            { x: 362, w: 16, hTop: 46, hBot: 134 },
          ];

  const bandsText = decoded.bands.map((c) => ui[COLOR_UI_KEY[c]]).join(', ');
  const bodyDesc = isMetal ? ui.bodyMetalShort : ui.bodyCarbonShort;
  const aria = fill(ui.diagramAria, {
    count: String(decoded.bandCount),
    body: bodyDesc,
    value: decoded.formatted,
    tol: formatTolerance(decoded.tolerancePct),
    bands: bandsText,
  });

  const bodyPath =
    'M 134 50 C 134 40 156 38 176 46 C 194 52 214 52 268 52 C 322 52 342 52 360 46 C 380 38 402 40 402 50 L 402 130 C 402 140 380 142 360 134 C 342 128 322 128 268 128 C 214 128 194 128 176 134 C 156 142 134 140 134 130 Z';

  return (
    <div style={{ width: '100%', overflowX: 'auto' }}>
      <svg
        viewBox="0 0 536 204"
        role="img"
        aria-label={aria}
        style={{ width: '100%', maxWidth: '580px', height: 'auto', display: 'block', margin: '0 auto' }}
      >
        <defs>
          <linearGradient id={`${idPrefix}-lead`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#64748b" />
            <stop offset="30%" stopColor="#f1f5f9" />
            <stop offset="58%" stopColor="#94a3b8" />
            <stop offset="100%" stopColor="#475569" />
          </linearGradient>

          <linearGradient id={`${idPrefix}-body-carbon`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#a68152" />
            <stop offset="22%" stopColor="#f2e1be" />
            <stop offset="52%" stopColor="#dec192" />
            <stop offset="82%" stopColor="#b99361" />
            <stop offset="100%" stopColor="#856337" />
          </linearGradient>

          <linearGradient id={`${idPrefix}-body-metal`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1b548a" />
            <stop offset="22%" stopColor="#8ac6f5" />
            <stop offset="52%" stopColor="#357ec2" />
            <stop offset="82%" stopColor="#1d5f9c" />
            <stop offset="100%" stopColor="#123a61" />
          </linearGradient>

          <clipPath id={`${idPrefix}-body-clip`}>
            <path d={bodyPath} />
          </clipPath>

          <linearGradient id={`${idPrefix}-sheen`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>

          {decoded.bands.map((colorId, idx) => {
            const def = COLOR_DEFS[colorId];
            return (
              <linearGradient
                key={`${idPrefix}-bg-${idx}`}
                id={`${idPrefix}-band-${idx}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor={def.hex} />
                <stop offset="26%" stopColor={def.hexLight} />
                <stop offset="62%" stopColor={def.hex} />
                <stop offset="100%" stopColor={def.hex} stopOpacity="0.92" />
              </linearGradient>
            );
          })}
        </defs>

        <g transform="translate(0, 10)">
          {/* Ground shadow */}
          <ellipse cx="268" cy="150" rx="134" ry="8" fill="#0f172a" opacity="0.14" />

          {/* Axial metal leads */}
          <rect x="20" y="83" width="122" height="14" rx="4" fill={`url(#${idPrefix}-lead)`} />
          <rect x="394" y="83" width="122" height="14" rx="4" fill={`url(#${idPrefix}-lead)`} />
          {/* Lead crimps near body */}
          <rect x="128" y="80" width="9" height="20" rx="2" fill={`url(#${idPrefix}-lead)`} opacity="0.9" />
          <rect x="399" y="80" width="9" height="20" rx="2" fill={`url(#${idPrefix}-lead)`} opacity="0.9" />

          {/* Ceramic body */}
          <path
            d={bodyPath}
            fill={`url(#${idPrefix}-${isMetal ? 'body-metal' : 'body-carbon'})`}
            stroke={isMetal ? '#15436e' : '#7a5a32'}
            strokeWidth="1.2"
          />

          {/* Color bands clipped inside body */}
          <g clipPath={`url(#${idPrefix}-body-clip)`}>
            {decoded.bands.map((colorId, idx) => {
              const pos = bandPositions[idx];
              const def = COLOR_DEFS[colorId];
              return (
                <rect
                  key={`${idPrefix}-b-${idx}`}
                  x={pos.x}
                  y="34"
                  width={pos.w}
                  height="112"
                  fill={`url(#${idPrefix}-band-${idx})`}
                  stroke={def.id === 'white' ? '#94a3b8' : 'rgba(0,0,0,0.16)'}
                  strokeWidth={def.id === 'white' ? '0.9' : '0.4'}
                />
              );
            })}

            {/* Glossy curved highlight across body and bands */}
            <rect x="134" y="54" width="268" height="18" rx="8" fill={`url(#${idPrefix}-sheen)`} />
            {/* Lower ambient darkening */}
            <rect x="134" y="114" width="268" height="30" fill="#000000" opacity="0.16" />
          </g>

          {/* Live 2-line band callouts for zero overlap across EN/VI */}
          {decoded.bands.map((colorId, idx) => {
            const pos = bandPositions[idx];
            const cx = pos.x + pos.w / 2;
            const isTop = idx % 2 === 0;
            const role = bandRole(decoded.bandCount, idx);
            const roleShort = bandRoleShort(ui, role);
            const colorName = ui[COLOR_UI_KEY[colorId]];
            const lineY1 = isTop ? 38 : 141;
            const lineY2 = isTop ? 26 : 156;
            const labelY1 = isTop ? 9 : 169;
            const labelY2 = isTop ? 21 : 181;
            return (
              <g key={`${idPrefix}-call-${idx}`}>
                <line
                  x1={cx}
                  y1={lineY1}
                  x2={cx}
                  y2={lineY2}
                  stroke="currentColor"
                  strokeOpacity="0.45"
                  strokeWidth="1.1"
                />
                <circle cx={cx} cy={lineY1} r="2.2" fill={COLOR_DEFS[colorId].hex} stroke="#fff" strokeWidth="0.8" />
                <text
                  x={cx}
                  y={labelY1}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="700"
                  fill="currentColor"
                  opacity="0.72"
                >
                  {roleShort}
                </text>
                <text
                  x={cx}
                  y={labelY2}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="600"
                  fill="currentColor"
                  opacity="0.95"
                >
                  {colorName}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}

function SmdChipSvg({ smd, ui }: { smd: SmdDecoded; ui: Record<string, string> }) {
  const aria = fill(ui.smdChipAria, { code: smd.code });
  return (
    <svg
      viewBox="0 0 320 132"
      role="img"
      aria-label={aria}
      style={{ width: '100%', maxWidth: '320px', height: 'auto', display: 'block', margin: '0 auto' }}
    >
      <defs>
        <linearGradient id="smd-term-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#94a3b8" />
          <stop offset="28%" stopColor="#f8fafc" />
          <stop offset="65%" stopColor="#cbd5e1" />
          <stop offset="100%" stopColor="#64748b" />
        </linearGradient>
        <linearGradient id="smd-body-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="20%" stopColor="#1e293b" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
      </defs>

      {/* Contact shadow */}
      <ellipse cx="160" cy="112" rx="116" ry="8" fill="#0f172a" opacity="0.2" />

      {/* Solder terminations */}
      <rect x="44" y="24" width="46" height="80" rx="8" fill="url(#smd-term-grad)" stroke="#64748b" strokeWidth="1" />
      <rect x="230" y="24" width="46" height="80" rx="8" fill="url(#smd-term-grad)" stroke="#64748b" strokeWidth="1" />

      {/* Ceramic top body */}
      <rect x="78" y="20" width="164" height="88" rx="4" fill="url(#smd-body-grad)" stroke="#475569" strokeWidth="1.2" />
      <rect x="86" y="26" width="148" height="76" rx="2" fill="none" stroke="#64748b" strokeOpacity="0.35" strokeWidth="1" />

      {/* Printed silkscreen code */}
      <text
        x="160"
        y="76"
        textAnchor="middle"
        fontSize={smd.code.length >= 4 ? '38' : '44'}
        fontWeight="700"
        fontFamily="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
        letterSpacing="3"
        fill="#f8fafc"
      >
        {smd.code}
      </text>
    </svg>
  );
}

function ToleranceRangeBar({
  decoded,
  ui,
}: {
  decoded: DecodedResistor;
  ui: Record<string, string>;
}) {
  const aria = fill(ui.rangeBarAria, {
    min: decoded.minFormatted,
    max: decoded.maxFormatted,
    nom: decoded.formatted,
  });

  // Bar visually maps tolerance width cleanly on a 0..100 scale centered at 50
  const halfSpan = Math.min(44, Math.max(12, decoded.tolerancePct * 3.8 + 12));
  const left = 50 - halfSpan;
  const width = halfSpan * 2;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
      <div className="row" style={{ justifyContent: 'space-between', fontSize: '0.85rem' }}>
        <span className="meta">{ui.rangeBarLabel}</span>
        <strong dir="ltr">{formatTolerance(decoded.tolerancePct)}</strong>
      </div>
      <div
        role="img"
        aria-label={aria}
        style={{
          position: 'relative',
          height: '14px',
          borderRadius: '999px',
          background: 'rgba(148, 163, 184, 0.22)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            insetInlineStart: `${left}%`,
            width: `${width}%`,
            background:
              decoded.bodyStyle === 'metal'
                ? 'linear-gradient(90deg, #0284c7, #0ea5e9, #0284c7)'
                : 'linear-gradient(90deg, #d97706, #f59e0b, #d97706)',
            borderRadius: '999px',
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            insetInlineStart: 'calc(50% - 1.5px)',
            width: '3px',
            background: '#ffffff',
            boxShadow: '0 0 0 1px rgba(15,23,42,0.4)',
          }}
        />
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr 1fr',
          fontSize: '0.8rem',
          gap: '0.25rem',
        }}
      >
        <div>
          <span className="meta">{ui.rangeMin}: </span>
          <strong dir="ltr">{decoded.minFormatted}</strong>
        </div>
        <div style={{ textAlign: 'center' }}>
          <span className="meta">{ui.rangeNom}: </span>
          <strong dir="ltr">{decoded.formatted}</strong>
        </div>
        <div style={{ textAlign: 'end' }}>
          <span className="meta">{ui.rangeMax}: </span>
          <strong dir="ltr">{decoded.maxFormatted}</strong>
        </div>
      </div>
    </div>
  );
}

function NearestSeriesTable({
  nearest,
  ui,
}: {
  nearest: Record<ESeriesId, NearestStandard>;
  ui: Record<string, string>;
}) {
  return (
    <div className="panel stack">
      <h3 style={{ margin: 0, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
        <IconSparkles size={18} aria-hidden />
        {ui.seriesHeading}
      </h3>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>{ui.seriesColSeries}</th>
              <th>{ui.seriesColValue}</th>
              <th>{ui.seriesColRkm}</th>
              <th>{ui.seriesColError}</th>
            </tr>
          </thead>
          <tbody>
            {SERIES_LIST.map((seriesId) => {
              const row = nearest[seriesId];
              return (
                <tr key={seriesId}>
                  <td>
                    <strong>{seriesId}</strong>
                  </td>
                  <td dir="ltr">{row.formatted}</td>
                  <td>
                    <code className="output" dir="ltr">
                      {row.euroFormatted}
                    </code>
                  </td>
                  <td dir="ltr">
                    {row.isExact ? (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.25rem',
                          color: '#059669',
                          fontWeight: 600,
                        }}
                      >
                        <IconCheck size={15} aria-hidden />
                        {ui.seriesExact}
                      </span>
                    ) : (
                      formatSignedError(row.errorPct)
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function BandSequencePills({
  bands,
  bandCount,
  ui,
}: {
  bands: readonly ColorId[];
  bandCount: BandCount;
  ui: Record<string, string>;
}) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
      {bands.map((colorId, idx) => {
        const def = COLOR_DEFS[colorId];
        const role = bandRole(bandCount, idx);
        return (
          <span
            key={`${idx}-${colorId}`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.38rem',
              padding: '0.28rem 0.62rem',
              borderRadius: '999px',
              border: '1px solid rgba(148, 163, 184, 0.45)',
              fontSize: '0.82rem',
              fontWeight: 600,
            }}
          >
            <span
              aria-hidden
              style={{
                width: '12px',
                height: '12px',
                borderRadius: '50%',
                background: def.hex,
                border: colorId === 'white' ? '1px solid #94a3b8' : '1px solid rgba(0,0,0,0.2)',
                flexShrink: 0,
              }}
            />
            <span>{bandRoleShort(ui, role)}:</span>
            <span>{ui[COLOR_UI_KEY[colorId]]}</span>
          </span>
        );
      })}
    </div>
  );
}

function ColorSwatchPicker({
  role,
  selected,
  onSelect,
  ui,
}: {
  role: ReturnType<typeof bandRole>;
  selected: ColorId;
  onSelect: (color: ColorId) => void;
  ui: Record<string, string>;
}) {
  const options = allowedColorsForRole(role);
  const label = bandRoleLabel(ui, role);
  return (
    <fieldset
      style={{
        border: '1px solid rgba(148, 163, 184, 0.28)',
        borderRadius: '10px',
        padding: '0.65rem 0.75rem',
        margin: 0,
      }}
    >
      <legend
        style={{
          fontSize: '0.85rem',
          fontWeight: 600,
          padding: '0 0.35rem',
        }}
      >
        {label}:{' '}
        <span style={{ fontWeight: 700 }}>
          {ui[COLOR_UI_KEY[selected]]} ({badgeForRole(selected, role)})
        </span>
      </legend>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.38rem' }}>
        {options.map((colorId) => {
          const def = COLOR_DEFS[colorId];
          const active = selected === colorId;
          const colorName = ui[COLOR_UI_KEY[colorId]];
          const badge = badgeForRole(colorId, role);
          return (
            <button
              key={colorId}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(colorId)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.3rem 0.52rem',
                borderRadius: '8px',
                border: active ? '2px solid #0ea5e9' : '1px solid rgba(148, 163, 184, 0.45)',
                background: active ? 'rgba(14, 165, 233, 0.14)' : 'transparent',
                color: 'inherit',
                cursor: 'pointer',
                fontSize: '0.8rem',
                fontWeight: active ? 700 : 500,
                lineHeight: 1.2,
              }}
            >
              <span
                aria-hidden
                style={{
                  width: '13px',
                  height: '13px',
                  borderRadius: '3px',
                  background: def.hex,
                  border:
                    colorId === 'white'
                      ? '1px solid #64748b'
                      : '1px solid rgba(0, 0, 0, 0.25)',
                  flexShrink: 0,
                }}
              />
              <span>{colorName}</span>
              <span className="meta" dir="ltr" style={{ fontSize: '0.75rem' }}>
                {badge}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<DecoderMode>('bands');

  // Mode 1: Color Bands → Ω
  const [bandCount, setBandCount] = useState<BandCount>(4);
  const [bands, setBands] = useState<ColorId[]>([...DEFAULT_4BAND]);

  // Mode 2: Ω → Color Bands (Reverse encoder)
  const [encodeInput, setEncodeInput] = useState<string>('4.7k');
  const [encodeBandCount, setEncodeBandCount] = useState<BandCount>(4);
  const [encodeTolColor, setEncodeTolColor] = useState<ColorId>('gold');
  const [encodeTcrColor, setEncodeTcrColor] = useState<ColorId>('brown');

  // Mode 3: SMD Code Decoder
  const [smdInput, setSmdInput] = useState<string>('472');

  const decodedResult = useMemo(() => decodeColorBands(bandCount, bands), [bandCount, bands]);

  const encodedResult = useMemo(() => {
    const parsed = parseResistanceInput(encodeInput);
    if (!parsed.ok) return parsed;
    return encodeResistance(parsed.value, encodeBandCount, encodeTolColor, encodeTcrColor);
  }, [encodeInput, encodeBandCount, encodeTolColor, encodeTcrColor]);

  const smdResult = useMemo(() => decodeSmdCode(smdInput), [smdInput]);

  const handleBandCountChange = (next: BandCount) => {
    if (next === bandCount) return;
    if (decodedResult.ok) {
      setBands(convertBandCount(decodedResult.value, next));
    } else if (next === 4) {
      setBands([...DEFAULT_4BAND]);
    } else if (next === 5) {
      setBands(['yellow', 'violet', 'black', 'brown', 'brown']);
    } else {
      setBands(['yellow', 'violet', 'black', 'brown', 'brown', 'brown']);
    }
    setBandCount(next);
  };

  const handleBandSelect = (index: number, color: ColorId) => {
    setBands((prev) => prev.map((c, idx) => (idx === index ? color : c)));
  };

  const handlePresetClick = (presetBands4: readonly [ColorId, ColorId, ColorId, ColorId]) => {
    setMode('bands');
    const baseDecoded = decodeColorBands(4, presetBands4);
    if (bandCount === 4 || !baseDecoded.ok) {
      setBandCount(4);
      setBands([...presetBands4]);
    } else {
      setBands(convertBandCount(baseDecoded.value, bandCount));
    }
  };

  const handleResetBands = () => {
    setBandCount(4);
    setBands([...DEFAULT_4BAND]);
  };

  const renderDecodedStats = (decoded: DecodedResistor) => {
    const formula = formatBandFormula(decoded);
    const e24Ratio = decoded.nearest.E24.isExact ? 1 : Math.max(0, 1 - Math.abs(decoded.nearest.E24.errorPct) / 100);
    return (
      <>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
            gap: '0.65rem',
          }}
        >
          <div className="stat">
            <span className="meta">{ui.resultNominal}</span>
            <strong dir="ltr">{decoded.formatted}</strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.resultEuro}</span>
            <strong dir="ltr">{decoded.euroFormatted}</strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.resultTolerance}</span>
            <strong dir="ltr">{formatTolerance(decoded.tolerancePct)}</strong>
          </div>
          {decoded.tcrPpm !== null && (
            <div className="stat">
              <span className="meta">{ui.resultTcr}</span>
              <strong dir="ltr">
                {fill(ui.tcrUnit, { ppm: formatNumber(lang, decoded.tcrPpm) })}
              </strong>
            </div>
          )}
        </div>

        <ToleranceRangeBar decoded={decoded} ui={ui} />

        <div className="stack" style={{ gap: '0.4rem' }}>
          <span className="meta">{ui.resultBandsSeq}</span>
          <BandSequencePills bands={decoded.bands} bandCount={decoded.bandCount} ui={ui} />
        </div>

        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <span className="meta">{ui.resultFormula}:</span>
          <code className="output" dir="ltr">
            {formula}
          </code>
          <span className="meta" dir="ltr">
            ({ui.seriesColSeries} E24: {formatPercent(lang, e24Ratio)})
          </span>
        </div>

        <div className="actions">
          <Copy text={buildPlainSummary(decoded, ui, lang)} common={common}>
            {ui.copySpecs}
          </Copy>
          {mode === 'bands' && (
            <button type="button" className="btn" onClick={handleResetBands}>
              <IconRefresh size={18} aria-hidden />
              {ui.resetBands}
            </button>
          )}
        </div>
      </>
    );
  };

  return (
    <div className="stack">
      {/* Mode switcher */}
      <div
        role="tablist"
        aria-label={ui.tabsLabel}
        style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'bands'}
          className={`btn${mode === 'bands' ? ' primary' : ''}`}
          onClick={() => setMode('bands')}
        >
          <IconPalette size={18} aria-hidden />
          {ui.tabBands}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'encode'}
          className={`btn${mode === 'encode' ? ' primary' : ''}`}
          onClick={() => setMode('encode')}
        >
          <IconArrowsExchange size={18} aria-hidden />
          {ui.tabEncode}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'smd'}
          className={`btn${mode === 'smd' ? ' primary' : ''}`}
          onClick={() => setMode('smd')}
        >
          <IconAdjustments size={18} aria-hidden />
          {ui.tabSmd}
        </button>
      </div>

      {/* Mode 1: Color Bands → Resistance */}
      {mode === 'bands' && (
        <div className="stack">
          <div className="split">
            <div className="panel stack">
              <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem' }}>
                <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.diagramHeading}</h2>
                {decodedResult.ok && (
                  <span className="meta">
                    {decodedResult.value.bodyStyle === 'metal' ? ui.bodyMetal : ui.bodyCarbon}
                  </span>
                )}
              </div>

              {decodedResult.ok ? (
                <>
                  <AxialResistorSvg
                    decoded={decodedResult.value}
                    ui={ui}
                    idPrefix="res-dec"
                  />
                  {renderDecodedStats(decodedResult.value)}
                </>
              ) : (
                <div role="alert" className="row" style={{ color: '#dc2626', gap: '0.45rem' }}>
                  <IconAlertTriangle size={18} aria-hidden />
                  <span>{ui[ERROR_UI_KEY[decodedResult.error]]}</span>
                </div>
              )}
            </div>

            <div className="panel stack">
              <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem' }}>
                <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.bandControlsHeading}</h2>
                <div role="group" aria-label={ui.bandCountLabel} style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                  {([4, 5, 6] as const).map((count) => (
                    <button
                      key={count}
                      type="button"
                      aria-pressed={bandCount === count}
                      className={`btn${bandCount === count ? ' primary' : ''}`}
                      onClick={() => handleBandCountChange(count)}
                    >
                      {count === 4 ? ui.bandCount4 : count === 5 ? ui.bandCount5 : ui.bandCount6}
                    </button>
                  ))}
                </div>
              </div>

              <div className="stack" style={{ gap: '0.55rem' }}>
                {bands.map((colorId, idx) => (
                  <ColorSwatchPicker
                    key={`${bandCount}-${idx}`}
                    role={bandRole(bandCount, idx)}
                    selected={colorId}
                    onSelect={(nextColor) => handleBandSelect(idx, nextColor)}
                    ui={ui}
                  />
                ))}
              </div>
            </div>
          </div>

          {decodedResult.ok && <NearestSeriesTable nearest={decodedResult.value.nearest} ui={ui} />}
        </div>
      )}

      {/* Mode 2: Resistance → Color Bands (Reverse Encoder) */}
      {mode === 'encode' && (
        <div className="stack">
          <div className="split">
            <div className="panel stack">
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.encodeHeading}</h2>

              <label className="stack" style={{ gap: '0.3rem' }}>
                <span>{ui.encodeValueLabel}</span>
                <input
                  type="text"
                  dir="ltr"
                  value={encodeInput}
                  placeholder={ui.encodeValuePlaceholder}
                  onChange={(e) => setEncodeInput(e.target.value)}
                />
                <span className="meta" style={{ fontSize: '0.82rem' }}>
                  <IconInfoCircle size={14} aria-hidden style={{ verticalAlign: 'middle', marginInlineEnd: '0.25rem' }} />
                  {ui.encodeValueHint}
                </span>
              </label>

              <div className="stack" style={{ gap: '0.35rem' }}>
                <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>{ui.bandCountLabel}</span>
                <div role="group" aria-label={ui.bandCountLabel} style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                  {([4, 5, 6] as const).map((count) => (
                    <button
                      key={count}
                      type="button"
                      aria-pressed={encodeBandCount === count}
                      className={`btn${encodeBandCount === count ? ' primary' : ''}`}
                      onClick={() => setEncodeBandCount(count)}
                    >
                      {count === 4 ? ui.bandCount4 : count === 5 ? ui.bandCount5 : ui.bandCount6}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pair">
                <label className="stack" style={{ gap: '0.3rem' }}>
                  <span>{ui.encodeToleranceLabel}</span>
                  <select
                    value={encodeTolColor}
                    onChange={(e) => setEncodeTolColor(e.target.value as ColorId)}
                  >
                    {TOLERANCE_COLORS.map((colorId) => (
                      <option key={colorId} value={colorId}>
                        {ui[COLOR_UI_KEY[colorId]]} ({formatTolerance(COLOR_DEFS[colorId].tolerancePct!)})
                      </option>
                    ))}
                  </select>
                </label>

                {encodeBandCount === 6 && (
                  <label className="stack" style={{ gap: '0.3rem' }}>
                    <span>{ui.encodeTcrLabel}</span>
                    <select
                      value={encodeTcrColor}
                      onChange={(e) => setEncodeTcrColor(e.target.value as ColorId)}
                    >
                      {TCR_COLORS.map((colorId) => (
                        <option key={colorId} value={colorId}>
                          {ui[COLOR_UI_KEY[colorId]]} ({fill(ui.tcrUnit, { ppm: String(COLOR_DEFS[colorId].tcrPpm!) })})
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              {!encodedResult.ok && (
                <div role="alert" className="row" style={{ color: '#dc2626', gap: '0.45rem' }}>
                  <IconAlertTriangle size={18} aria-hidden />
                  <span>{ui[ERROR_UI_KEY[encodedResult.error]]}</span>
                </div>
              )}

              {encodedResult.ok && (
                <div
                  style={{
                    padding: '0.6rem 0.8rem',
                    borderRadius: '8px',
                    border: encodedResult.value.exactMatch
                      ? '1px solid rgba(5, 150, 105, 0.4)'
                      : '1px solid rgba(217, 119, 6, 0.45)',
                    background: encodedResult.value.exactMatch
                      ? 'rgba(5, 150, 105, 0.08)'
                      : 'rgba(217, 119, 6, 0.08)',
                    fontSize: '0.88rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.2rem',
                  }}
                >
                  <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    {encodedResult.value.exactMatch ? (
                      <>
                        <IconCheck size={16} aria-hidden />
                        {ui.encodeExactBadge}
                      </>
                    ) : (
                      <>
                        <IconAlertTriangle size={16} aria-hidden />
                        {fill(ui.encodeRoundedBadge, {
                          err: formatSignedError(encodedResult.value.encodingErrorPct),
                        })}
                      </>
                    )}
                  </strong>
                  <span className="meta" dir="ltr">
                    {fill(ui.encodeTargetLine, {
                      target: formatOhms(encodedResult.value.targetOhms),
                      encoded: encodedResult.value.formatted,
                    })}
                  </span>
                </div>
              )}
            </div>

            <div className="panel stack">
              <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem' }}>
                <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.diagramHeading}</h2>
                {encodedResult.ok && (
                  <span className="meta">
                    {encodedResult.value.bodyStyle === 'metal' ? ui.bodyMetal : ui.bodyCarbon}
                  </span>
                )}
              </div>

              {encodedResult.ok ? (
                <>
                  <AxialResistorSvg
                    decoded={encodedResult.value}
                    ui={ui}
                    idPrefix="res-enc"
                  />
                  {renderDecodedStats(encodedResult.value)}
                </>
              ) : (
                <div className="meta">{ui.encodeValuePlaceholder}</div>
              )}
            </div>
          </div>

          {encodedResult.ok && <NearestSeriesTable nearest={encodedResult.value.nearest} ui={ui} />}
        </div>
      )}

      {/* Mode 3: SMD Code Decoder */}
      {mode === 'smd' && (
        <div className="stack">
          <div className="split">
            <div className="panel stack">
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.smdHeading}</h2>

              <label className="stack" style={{ gap: '0.3rem' }}>
                <span>{ui.smdCodeLabel}</span>
                <input
                  type="text"
                  dir="ltr"
                  value={smdInput}
                  maxLength={8}
                  placeholder={ui.smdCodePlaceholder}
                  onChange={(e) => setSmdInput(e.target.value)}
                  style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', fontWeight: 700 }}
                />
                <span className="meta" style={{ fontSize: '0.82rem' }}>
                  <IconInfoCircle size={14} aria-hidden style={{ verticalAlign: 'middle', marginInlineEnd: '0.25rem' }} />
                  {ui.smdCodeHint}
                </span>
              </label>

              <div className="stack" style={{ gap: '0.35rem' }}>
                <span className="meta">{ui.smdQuickHeading}</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                  {SMD_QUICK_CODES.map((code) => (
                    <button
                      key={code}
                      type="button"
                      dir="ltr"
                      className={`btn${smdInput.trim().toUpperCase() === code ? ' primary' : ''}`}
                      onClick={() => setSmdInput(code)}
                      style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' }}
                    >
                      {code}
                    </button>
                  ))}
                </div>
              </div>

              {!smdResult.ok && (
                <div role="alert" className="row" style={{ color: '#dc2626', gap: '0.45rem' }}>
                  <IconAlertTriangle size={18} aria-hidden />
                  <span>{ui[ERROR_UI_KEY[smdResult.error]]}</span>
                </div>
              )}
            </div>

            <div className="panel stack">
              {smdResult.ok ? (
                <>
                  <SmdChipSvg smd={smdResult.value} ui={ui} />

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                      gap: '0.65rem',
                    }}
                  >
                    <div className="stat">
                      <span className="meta">{ui.resultNominal}</span>
                      <strong dir="ltr">{smdResult.value.formatted}</strong>
                    </div>
                    <div className="stat">
                      <span className="meta">{ui.resultEuro}</span>
                      <strong dir="ltr">{smdResult.value.euroFormatted}</strong>
                    </div>
                    <div className="stat">
                      <span className="meta">{ui.resultTolerance}</span>
                      <strong dir="ltr">
                        {smdResult.value.tolerancePct !== null
                          ? formatTolerance(smdResult.value.tolerancePct)
                          : ui.tcrNone}
                      </strong>
                    </div>
                  </div>

                  <div className="stack" style={{ gap: '0.35rem', fontSize: '0.9rem' }}>
                    <div>
                      <span className="meta">{ui.smdFormatLabel}: </span>
                      <strong>
                        {smdResult.value.format === '3-digit'
                          ? ui.smdFmt3Digit
                          : smdResult.value.format === '4-digit'
                            ? ui.smdFmt4Digit
                            : smdResult.value.format === 'r-notation'
                              ? ui.smdFmtR
                              : smdResult.value.format === 'eia-96'
                                ? ui.smdFmtEia96
                                : ui.smdFmtJumper}
                      </strong>
                    </div>

                    <div>
                      <span className="meta">{ui.smdBreakdownLabel}: </span>
                      <code className="output" dir="ltr">
                        {smdResult.value.format === 'eia-96'
                          ? fill(ui.smdBreakdownEia, {
                              idx: String(smdResult.value.eia96Index).padStart(2, '0'),
                              sig: String(smdResult.value.significand),
                              mult: formatMultiplier(smdResult.value.multiplier),
                              letter: smdResult.value.eia96Letter ?? '',
                              val: smdResult.value.formatted,
                            })
                          : smdResult.value.format === 'r-notation'
                            ? fill(ui.smdBreakdownR, { val: smdResult.value.formatted })
                            : smdResult.value.format === 'jumper'
                              ? ui.smdBreakdownJumper
                              : fill(ui.smdBreakdown3, {
                                  sig: String(smdResult.value.significand),
                                  mult: formatMultiplier(smdResult.value.multiplier),
                                  val: smdResult.value.formatted,
                                })}
                      </code>
                    </div>

                    {smdResult.value.minFormatted && smdResult.value.maxFormatted && (
                      <div dir="ltr">
                        <span className="meta">{ui.resultRange}: </span>
                        <strong>
                          {smdResult.value.minFormatted} – {smdResult.value.maxFormatted}
                        </strong>
                      </div>
                    )}

                    <div className="meta" style={{ fontSize: '0.82rem' }}>
                      {smdResult.value.format === 'eia-96'
                        ? ui.smdTolFixedNote
                        : smdResult.value.toleranceIsTypical
                          ? ui.smdTolTypicalNote
                          : smdResult.value.format === 'r-notation'
                            ? ui.smdTolUnspecNote
                            : ui.smdFmtJumper}
                    </div>
                  </div>

                  <div className="actions">
                    <Copy text={buildSmdSummary(smdResult.value, ui)} common={common}>
                      {ui.copySpecs}
                    </Copy>
                  </div>
                </>
              ) : (
                <div className="meta">{ui.smdCodePlaceholder}</div>
              )}
            </div>
          </div>

          {smdResult.ok && smdResult.value.nearest && (
            <NearestSeriesTable nearest={smdResult.value.nearest} ui={ui} />
          )}
        </div>
      )}

      {/* Common Bench Resistor Quick Picks */}
      <div className="panel stack">
        <h3 style={{ margin: 0, fontSize: '1rem' }}>{ui.presetsHeading}</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
          {BENCH_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="btn"
              onClick={() => handlePresetClick(preset.bands4)}
              style={{ gap: '0.45rem' }}
            >
              <span aria-hidden style={{ display: 'inline-flex', gap: '2px' }}>
                {preset.bands4.slice(0, 3).map((colorId, idx) => (
                  <span
                    key={idx}
                    style={{
                      width: '7px',
                      height: '14px',
                      borderRadius: '1px',
                      background: COLOR_DEFS[colorId].hex,
                    }}
                  />
                ))}
              </span>
              <span dir="ltr">{preset.label}</span>
              <span className="meta" dir="ltr" style={{ fontSize: '0.78rem' }}>
                {formatEuroNotation(preset.ohms)}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Full IEC 60062 Color Reference Table */}
      <div className="panel stack">
        <h3 style={{ margin: 0, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <IconTable size={18} aria-hidden />
          {ui.refHeading}
        </h3>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.refColColor}</th>
                <th>{ui.refColDigit}</th>
                <th>{ui.refColMult}</th>
                <th>{ui.refColTol}</th>
                <th>{ui.refColTcr}</th>
                <th>{ui.refColCode}</th>
              </tr>
            </thead>
            <tbody>
              {COLOR_ORDER.map((colorId) => {
                const def = COLOR_DEFS[colorId];
                return (
                  <tr key={colorId}>
                    <td>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                        <span
                          aria-hidden
                          style={{
                            width: '14px',
                            height: '14px',
                            borderRadius: '3px',
                            background: def.hex,
                            border: colorId === 'white' ? '1px solid #64748b' : '1px solid rgba(0,0,0,0.2)',
                            flexShrink: 0,
                          }}
                        />
                        <strong>{ui[COLOR_UI_KEY[colorId]]}</strong>
                      </span>
                    </td>
                    <td dir="ltr">{def.digit !== null ? def.digit : ui.tcrNone}</td>
                    <td dir="ltr">
                      {def.multiplier !== null ? formatMultiplier(def.multiplier) : ui.tcrNone}
                    </td>
                    <td dir="ltr">
                      {def.tolerancePct !== null ? formatTolerance(def.tolerancePct) : ui.tcrNone}
                    </td>
                    <td dir="ltr">
                      {def.tcrPpm !== null
                        ? fill(ui.tcrUnit, { ppm: formatNumber(lang, def.tcrPpm) })
                        : ui.tcrNone}
                    </td>
                    <td dir="ltr">{def.iecLetter || ui.tcrNone}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
