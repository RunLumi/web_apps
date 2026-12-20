import { useState } from 'react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps, LocaleId } from '../../lib/model';
import {
  analyzeVoltageDivider,
  formatCleanNumber,
  formatCurrentMa,
  formatPowerMw,
  formatResistance,
  formatWattageLabel,
  LED_PRESETS,
  MAX_LEDS_PER_STRING,
  MAX_PARALLEL_STRINGS,
  parseNumericInput,
  scaleResistance,
  SI_PREFIXES,
  solveDividerE24Pairs,
  solveLedCircuit,
  SUPPLY_PRESETS_V,
  type CircuitErrorCode,
  type ColorBandId,
  type DecadeRangeId,
  type LedPresetId,
  type LedResistorOption,
  type LedTopology,
  type ParallelWiring,
  type ResistorColorCode,
  type SiPrefix,
} from './circuits';

type WorkbenchTab = 'led' | 'divider';
type DividerMode = 'analyze' | 'solve';
type BandPreviewChoice = 'e24' | 'e12';

const TYPICAL_IF_MA: readonly number[] = [2, 5, 10, 20, 30];

const ERROR_KEY_MAP: Record<CircuitErrorCode, string> = {
  invalidNumber: 'errInvalidNumber',
  nonPositive: 'errNonPositive',
  outOfBounds: 'errOutOfBounds',
  insufficientSupply: 'errInsufficientSupply',
  invalidLedCount: 'errInvalidLedCount',
  invalidStringCount: 'errInvalidStringCount',
  voutOutOfRange: 'errVoutOutOfRange',
  invalidLoadResistance: 'errInvalidLoadResistance',
};

const BAND_NAME_KEY: Record<ColorBandId, string> = {
  black: 'bandBlack',
  brown: 'bandBrown',
  red: 'bandRed',
  orange: 'bandOrange',
  yellow: 'bandYellow',
  green: 'bandGreen',
  blue: 'bandBlue',
  violet: 'bandViolet',
  grey: 'bandGrey',
  white: 'bandWhite',
  gold: 'bandGold',
  silver: 'bandSilver',
};

const OPTION_LABEL_KEY: Record<LedResistorOption['key'], string> = {
  e12Safe: 'optE12Safe',
  e24Safe: 'optE24Safe',
  e12Nearest: 'optE12Nearest',
  e24Nearest: 'optE24Nearest',
};

type DividerPreset = {
  id: string;
  labelKey: string;
  vin: string;
  r1: string;
  r1Prefix: SiPrefix;
  r2: string;
  r2Prefix: SiPrefix;
  rl: string;
  rlPrefix: SiPrefix;
};

const DIVIDER_PRESETS: readonly DividerPreset[] = [
  {
    id: '5to3v3',
    labelKey: 'divPreset5to3v3',
    vin: '5',
    r1: '10',
    r1Prefix: 'k',
    r2: '20',
    r2Prefix: 'k',
    rl: '100',
    rlPrefix: 'k',
  },
  {
    id: '12to5',
    labelKey: 'divPreset12to5',
    vin: '12',
    r1: '18',
    r1Prefix: 'k',
    r2: '13',
    r2Prefix: 'k',
    rl: '',
    rlPrefix: 'k',
  },
  {
    id: '9to4v5',
    labelKey: 'divPreset9to4v5',
    vin: '9',
    r1: '10',
    r1Prefix: 'k',
    r2: '10',
    r2Prefix: 'k',
    rl: '50',
    rlPrefix: 'k',
  },
];

function fill(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
}

function formatSignedPercent(lang: LocaleId, ratio: number, digits = 2): string {
  if (Math.abs(ratio) < 0.00005) {
    return formatNumber(lang, 0, {
      style: 'percent',
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
  }
  const formatted = formatNumber(lang, Math.abs(ratio), {
    style: 'percent',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return `${ratio > 0 ? '+' : '−'}${formatted}`;
}

function formatVolts(value: number, maxDecimals = 3): string {
  return `${formatCleanNumber(value, maxDecimals)} V`;
}

function prefixUnit(prefix: SiPrefix): string {
  return `${prefix}Ω`;
}

function ResistorColorBandSvg({
  code,
  ui,
  heading,
  gradientId,
}: {
  code: ResistorColorCode;
  ui: Record<string, string>;
  heading: string;
  gradientId: string;
}) {
  const b1Name = ui[BAND_NAME_KEY[code.digit1.id]];
  const b2Name = ui[BAND_NAME_KEY[code.digit2.id]];
  const b3Name = ui[BAND_NAME_KEY[code.multiplier.id]];
  const b4Name = ui[BAND_NAME_KEY[code.tolerance.id]];

  const ariaLabel = fill(ui.resistorSvgAlt, {
    value: formatResistance(code.roundedOhms),
    b1: b1Name,
    b2: b2Name,
    b3: b3Name,
    b4: b4Name,
  });

  const bandSpecs: readonly { x: number; w: number; roleKey: string; name: string; value: string; hex: string; stroke: string; text: string }[] = [
    {
      x: 112,
      w: 16,
      roleKey: 'bandRoleDigit1',
      name: b1Name,
      value: code.digit1.valueLabel,
      hex: code.digit1.hex,
      stroke: code.digit1.strokeHex,
      text: code.digit1.textHex,
    },
    {
      x: 142,
      w: 16,
      roleKey: 'bandRoleDigit2',
      name: b2Name,
      value: code.digit2.valueLabel,
      hex: code.digit2.hex,
      stroke: code.digit2.strokeHex,
      text: code.digit2.textHex,
    },
    {
      x: 172,
      w: 16,
      roleKey: 'bandRoleMultiplier',
      name: b3Name,
      value: code.multiplier.valueLabel,
      hex: code.multiplier.hex,
      stroke: code.multiplier.strokeHex,
      text: code.multiplier.textHex,
    },
    {
      x: 224,
      w: 16,
      roleKey: 'bandRoleTolerance',
      name: b4Name,
      value: code.tolerance.valueLabel,
      hex: code.tolerance.hex,
      stroke: code.tolerance.strokeHex,
      text: code.tolerance.textHex,
    },
  ];

  const bodyGradId = `${gradientId}-body`;
  const leadGradId = `${gradientId}-lead`;

  return (
    <div className="stack">
      <div className="row">
        <span className="meta">{heading}</span>
        <strong dir="ltr">{formatResistance(code.roundedOhms)} ({code.tolerance.valueLabel})</strong>
      </div>
      <div dir="ltr" style={{ maxWidth: '100%' }}>
        <svg
          viewBox="0 0 360 88"
          role="img"
          aria-label={ariaLabel}
          style={{ width: '100%', maxWidth: '360px', height: 'auto', display: 'block', margin: '0 auto' }}
        >
          <defs>
            <linearGradient id={bodyGradId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#f3dfb6" />
              <stop offset="28%" stopColor="#e6c88d" />
              <stop offset="72%" stopColor="#cfa766" />
              <stop offset="100%" stopColor="#9f7a3f" />
            </linearGradient>
            <linearGradient id={leadGradId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#e2e8f0" />
              <stop offset="45%" stopColor="#94a3b8" />
              <stop offset="100%" stopColor="#475569" />
            </linearGradient>
          </defs>

          {/* Axial metallic leads */}
          <rect x="12" y="39" width="66" height="10" rx="2" fill={`url(#${leadGradId})`} />
          <rect x="282" y="39" width="66" height="10" rx="2" fill={`url(#${leadGradId})`} />

          {/* Ceramic resistor body (peanut contour) */}
          <path
            d="M78,24 Q78,14 96,14 L112,14 Q124,14 134,19 L226,19 Q236,14 248,14 L264,14 Q282,14 282,24 L282,64 Q282,74 264,74 L248,74 Q236,74 226,69 L134,69 Q124,74 112,74 L96,74 Q78,74 78,64 Z"
            fill={`url(#${bodyGradId})`}
            stroke="#785a28"
            strokeWidth="1.5"
          />

          {/* 4 Color bands */}
          {bandSpecs.map((b, idx) => {
            const isEdgeBand = idx === 0;
            const yTop = isEdgeBand ? 14.8 : 19.8;
            const height = isEdgeBand ? 58.4 : 48.4;
            return (
              <rect
                key={b.roleKey}
                x={b.x}
                y={yTop}
                width={b.w}
                height={height}
                fill={b.hex}
                stroke={b.stroke}
                strokeWidth="0.6"
              />
            );
          })}

          {/* Specular cylindrical sheen */}
          <path
            d="M90,22 L270,22 L270,29 L90,29 Z"
            fill="#ffffff"
            fillOpacity="0.22"
            pointerEvents="none"
          />
        </svg>
      </div>

      <div className="table-scroll">
        <table>
          <tbody>
            <tr>
              {bandSpecs.map((b) => (
                <td key={b.roleKey} style={{ textAlign: 'center', padding: '0.4rem 0.5rem' }}>
                  <span
                    style={{
                      display: 'inline-block',
                      padding: '0.15rem 0.45rem',
                      borderRadius: '0.35rem',
                      backgroundColor: b.hex,
                      color: b.text,
                      border: `1px solid ${b.stroke}`,
                      fontWeight: 700,
                      fontSize: '0.8rem',
                    }}
                  >
                    {b.value}
                  </span>
                  <div className="meta" style={{ marginTop: '0.2rem' }}>{b.name}</div>
                  <div className="meta" style={{ fontSize: '0.72rem' }}>{ui[b.roleKey]}</div>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

function LedSchematicSvg({
  topology,
  wiring,
  vsText,
  rText,
  vfText,
  ifText,
  ledsPerString,
  parallelStrings,
  ledColorHex,
  ledGlowHex,
  ariaLabel,
}: {
  topology: LedTopology;
  wiring: ParallelWiring;
  vsText: string;
  rText: string;
  vfText: string;
  ifText: string;
  ledsPerString: number;
  parallelStrings: number;
  ledColorHex: string;
  ledGlowHex: string;
  ariaLabel: string;
}) {
  const shownLeds = topology === 'single' ? 1 : Math.min(ledsPerString, 3);
  const shownStrings = topology === 'parallel' ? Math.min(parallelStrings, 3) : 1;
  const isShared = topology === 'parallel' && wiring === 'shared';

  const branchSpacing = 54;
  const topY = 44;
  const bottomY = topY + (shownStrings - 1) * branchSpacing + 52;
  const svgH = bottomY + 24;
  const srcMidY = (topY + bottomY) / 2;

  return (
    <div dir="ltr" style={{ maxWidth: '100%' }}>
      <svg
        viewBox={`0 0 380 ${svgH}`}
        role="img"
        aria-label={ariaLabel}
        style={{ width: '100%', maxWidth: '380px', height: 'auto', display: 'block', margin: '0 auto' }}
      >
        {/* Left & bottom return rails */}
        <line x1="40" y1={srcMidY - 16} x2="40" y2={topY} stroke="currentColor" strokeOpacity="0.7" strokeWidth="2" />
        <line x1="40" y1={srcMidY + 16} x2="40" y2={bottomY} stroke="currentColor" strokeOpacity="0.7" strokeWidth="2" />
        <line x1="40" y1={bottomY} x2="342" y2={bottomY} stroke="currentColor" strokeOpacity="0.7" strokeWidth="2" />

        {/* Supply voltage source */}
        <circle cx="40" cy={srcMidY} r="16" fill="none" stroke="#2563eb" strokeWidth="2" />
        <text x="40" y={srcMidY - 5} fill="#2563eb" fontSize="12" fontWeight="700" textAnchor="middle" dominantBaseline="central">+</text>
        <text x="40" y={srcMidY + 7} fill="#2563eb" fontSize="12" fontWeight="700" textAnchor="middle" dominantBaseline="central">−</text>
        <text x="40" y={srcMidY + 30} fill="#2563eb" fontSize="10.5" fontWeight="700" textAnchor="middle">{vsText}</text>

        {/* Optional shared resistor on top rail before parallel split */}
        {isShared ? (
          <g>
            <line x1="40" y1={topY} x2="66" y2={topY} stroke="currentColor" strokeOpacity="0.7" strokeWidth="2" />
            <rect x="66" y={topY - 9} width="46" height="18" rx="2" fill="#d97706" fillOpacity="0.14" stroke="#d97706" strokeWidth="2" />
            <text x="89" y={topY - 16} fill="#d97706" fontSize="10" fontWeight="700" textAnchor="middle">{rText}</text>
            <line x1="112" y1={topY} x2="136" y2={topY} stroke="currentColor" strokeOpacity="0.7" strokeWidth="2" />
          </g>
        ) : (
          <line x1="40" y1={topY} x2="78" y2={topY} stroke="currentColor" strokeOpacity="0.7" strokeWidth="2" />
        )}

        {/* Vertical distribution rails for parallel strings */}
        {shownStrings > 1 && (
          <>
            <line
              x1={isShared ? 136 : 78}
              y1={topY}
              x2={isShared ? 136 : 78}
              y2={topY + (shownStrings - 1) * branchSpacing}
              stroke="currentColor"
              strokeOpacity="0.7"
              strokeWidth="2"
            />
            <line
              x1="342"
              y1={topY}
              x2="342"
              y2={bottomY}
              stroke="currentColor"
              strokeOpacity="0.7"
              strokeWidth="2"
            />
          </>
        )}
        {shownStrings === 1 && (
          <line x1="342" y1={topY} x2="342" y2={bottomY} stroke="currentColor" strokeOpacity="0.7" strokeWidth="2" />
        )}

        {/* Render each branch */}
        {Array.from({ length: shownStrings }, (_, sIdx) => {
          const y = topY + sIdx * branchSpacing;
          const ledAreaStart = isShared ? 172 : 162;
          const ledStep = shownLeds === 1 ? 0 : shownLeds === 2 ? 64 : 48;
          const firstLedX = ledAreaStart + (shownLeds === 1 ? 42 : shownLeds === 2 ? 12 : 0);

          return (
            <g key={sIdx}>
              {/* Per-string resistor */}
              {!isShared ? (
                <g>
                  <line x1="78" y1={y} x2="90" y2={y} stroke="currentColor" strokeOpacity="0.7" strokeWidth="2" />
                  <rect x="90" y={y - 9} width="48" height="18" rx="2" fill="#d97706" fillOpacity="0.14" stroke="#d97706" strokeWidth="2" />
                  <text x="114" y={y - 15} fill="#d97706" fontSize="9.5" fontWeight="700" textAnchor="middle">{rText}</text>
                  <line x1="138" y1={y} x2={firstLedX} y2={y} stroke="currentColor" strokeOpacity="0.7" strokeWidth="2" />
                </g>
              ) : (
                <line x1="136" y1={y} x2={firstLedX} y2={y} stroke="currentColor" strokeOpacity="0.7" strokeWidth="2" />
              )}

              {/* LED diode symbols */}
              {Array.from({ length: shownLeds }, (_, lIdx) => {
                const x = firstLedX + lIdx * ledStep;
                const nextStart = firstLedX + (lIdx + 1) * ledStep;
                return (
                  <g key={lIdx}>
                    <polygon
                      points={`${x},${y - 10} ${x},${y + 10} ${x + 17},${y}`}
                      fill={ledGlowHex}
                      fillOpacity="0.45"
                      stroke={ledColorHex}
                      strokeWidth="1.9"
                    />
                    <line x1={x + 17} y1={y - 10} x2={x + 17} y2={y + 10} stroke={ledColorHex} strokeWidth="2.1" />
                    {/* Emitted light arrows */}
                    <line x1={x + 5} y1={y - 13} x2={x + 12} y2={y - 20} stroke={ledColorHex} strokeWidth="1.4" />
                    <line x1={x + 12} y1={y - 12} x2={x + 19} y2={y - 19} stroke={ledColorHex} strokeWidth="1.4" />
                    {lIdx < shownLeds - 1 && (
                      <line x1={x + 17} y1={y} x2={nextStart} y2={y} stroke="currentColor" strokeOpacity="0.7" strokeWidth="2" />
                    )}
                  </g>
                );
              })}

              <line
                x1={firstLedX + (shownLeds - 1) * ledStep + 17}
                y1={y}
                x2="342"
                y2={y}
                stroke="currentColor"
                strokeOpacity="0.7"
                strokeWidth="2"
              />

              {/* Branch summary label */}
              {sIdx === 0 && (
                <text x="238" y={y + 21} fill={ledColorHex} fontSize="10" fontWeight="700" textAnchor="middle">
                  {ledsPerString > 1 ? `×${ledsPerString} (${vfText})` : vfText}
                </text>
              )}
            </g>
          );
        })}

        {/* Current annotation & count badge on return rail */}
        <text x="190" y={bottomY - 8} fill="#0d9488" fontSize="10.5" fontWeight="700" textAnchor="middle">
          {parallelStrings > 1 ? `×${parallelStrings} · ${ifText}` : ifText}
        </text>
        {/* Ground symbol */}
        <line x1="184" y1={bottomY + 6} x2="196" y2={bottomY + 6} stroke="currentColor" strokeOpacity="0.55" strokeWidth="2" />
        <line x1="187" y1={bottomY + 10} x2="193" y2={bottomY + 10} stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.8" />
        <line x1="189" y1={bottomY + 14} x2="191" y2={bottomY + 14} stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.6" />
      </svg>
    </div>
  );
}

function VoltageDividerSvg({
  vinText,
  r1Text,
  r2Text,
  voutText,
  rlText,
  loaded,
  sagText,
  ariaLabel,
}: {
  vinText: string;
  r1Text: string;
  r2Text: string;
  voutText: string;
  rlText: string | null;
  loaded: boolean;
  sagText: string | null;
  ariaLabel: string;
}) {
  return (
    <div dir="ltr" style={{ maxWidth: '100%' }}>
      <svg
        viewBox="0 0 360 220"
        role="img"
        aria-label={ariaLabel}
        style={{ width: '100%', maxWidth: '360px', height: 'auto', display: 'block', margin: '0 auto' }}
      >
        {/* Vin input terminal */}
        <circle cx="118" cy="24" r="5" fill="#2563eb" />
        <text x="104" y="24" fill="#2563eb" fontSize="12" fontWeight="700" textAnchor="end" dominantBaseline="central">
          Vin = {vinText}
        </text>
        <line x1="118" y1="29" x2="118" y2="52" stroke="currentColor" strokeOpacity="0.72" strokeWidth="2" />

        {/* R1 body */}
        <rect x="104" y="52" width="28" height="46" rx="3" fill="#d97706" fillOpacity="0.14" stroke="#d97706" strokeWidth="2" />
        <text x="94" y="71" fill="#d97706" fontSize="11" fontWeight="700" textAnchor="end">R1</text>
        <text x="94" y="85" fill="currentColor" fillOpacity="0.82" fontSize="10.5" fontWeight="600" textAnchor="end">{r1Text}</text>

        {/* Midpoint tap node */}
        <line x1="118" y1="98" x2="118" y2="128" stroke="currentColor" strokeOpacity="0.72" strokeWidth="2" />
        <circle cx="118" cy="113" r="4" fill="#0d9488" />
        <line x1="118" y1="113" x2="236" y2="113" stroke="#0d9488" strokeWidth="2" />

        {/* Vout label / node */}
        <circle cx="236" cy="113" r="4" fill="#0d9488" />
        <text x="248" y={loaded ? 105 : 113} fill="#0d9488" fontSize="11.5" fontWeight="700" dominantBaseline="central">
          Vout = {voutText}
        </text>
        {loaded && sagText && (
          <text x="248" y="121" fill="#dc2626" fontSize="10" fontWeight="700" dominantBaseline="central">
            {sagText}
          </text>
        )}

        {/* R2 body */}
        <rect x="104" y="128" width="28" height="46" rx="3" fill="#2563eb" fillOpacity="0.12" stroke="#2563eb" strokeWidth="2" />
        <text x="94" y="147" fill="#2563eb" fontSize="11" fontWeight="700" textAnchor="end">R2</text>
        <text x="94" y="161" fill="currentColor" fillOpacity="0.82" fontSize="10.5" fontWeight="600" textAnchor="end">{r2Text}</text>

        {/* Ground under R2 */}
        <line x1="118" y1="174" x2="118" y2="192" stroke="currentColor" strokeOpacity="0.72" strokeWidth="2" />
        <line x1="104" y1="192" x2="132" y2="192" stroke="currentColor" strokeOpacity="0.72" strokeWidth="2" />
        <line x1="109" y1="198" x2="127" y2="198" stroke="currentColor" strokeOpacity="0.72" strokeWidth="2" />
        <line x1="114" y1="204" x2="122" y2="204" stroke="currentColor" strokeOpacity="0.72" strokeWidth="2" />

        {/* Optional Load RL branch */}
        {loaded && rlText && (
          <g>
            <line x1="210" y1="113" x2="210" y2="128" stroke="#dc2626" strokeWidth="2" strokeDasharray="4 2" />
            <rect x="196" y="128" width="28" height="46" rx="3" fill="#dc2626" fillOpacity="0.12" stroke="#dc2626" strokeWidth="2" />
            <text x="234" y="147" fill="#dc2626" fontSize="11" fontWeight="700">RL</text>
            <text x="234" y="161" fill="currentColor" fillOpacity="0.82" fontSize="10.5" fontWeight="600">{rlText}</text>
            <line x1="210" y1="174" x2="210" y2="192" stroke="#dc2626" strokeWidth="2" strokeDasharray="4 2" />
            <line x1="196" y1="192" x2="224" y2="192" stroke="#dc2626" strokeWidth="2" />
            <line x1="201" y1="198" x2="219" y2="198" stroke="#dc2626" strokeWidth="2" />
            <line x1="206" y1="204" x2="214" y2="204" stroke="#dc2626" strokeWidth="2" />
          </g>
        )}
      </svg>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [tab, setTab] = useState<WorkbenchTab>('led');

  // --- Mode 1: LED Series Resistor Calculator (default: 5V, Red 1.8V, 20mA, Single) ---
  const [topology, setTopology] = useState<LedTopology>('single');
  const [wiring, setWiring] = useState<ParallelWiring>('perString');
  const [supplyInput, setSupplyInput] = useState<string>('5');
  const [selectedPreset, setSelectedPreset] = useState<LedPresetId>('red');
  const [vfInput, setVfInput] = useState<string>('1.8');
  const [ifInput, setIfInput] = useState<string>('20');
  const [ledsPerStringInput, setLedsPerStringInput] = useState<string>('3');
  const [parallelStringsInput, setParallelStringsInput] = useState<string>('3');
  const [bandPreview, setBandPreview] = useState<BandPreviewChoice>('e24');

  // --- Mode 2: Voltage Divider Calculator ---
  const [divMode, setDivMode] = useState<DividerMode>('analyze');
  const [vinInput, setVinInput] = useState<string>('5');
  const [r1Input, setR1Input] = useState<string>('10');
  const [r1Prefix, setR1Prefix] = useState<SiPrefix>('k');
  const [r2Input, setR2Input] = useState<string>('20');
  const [r2Prefix, setR2Prefix] = useState<SiPrefix>('k');
  const [rlInput, setRlInput] = useState<string>('100');
  const [rlPrefix, setRlPrefix] = useState<SiPrefix>('k');

  const [solveVinInput, setSolveVinInput] = useState<string>('5');
  const [solveTargetInput, setSolveTargetInput] = useState<string>('3.3');
  const [solveRange, setSolveRange] = useState<DecadeRangeId>('mid');

  // Compute LED Circuit
  const activePreset = LED_PRESETS.find((p) => p.id === selectedPreset) ?? LED_PRESETS[0];
  const parsedVs = parseNumericInput(supplyInput);
  const parsedVf = parseNumericInput(vfInput);
  const parsedIf = parseNumericInput(ifInput);
  const parsedLedsPerStr = topology === 'single' ? 1 : parseNumericInput(ledsPerStringInput);
  const parsedStrings = topology === 'parallel' ? parseNumericInput(parallelStringsInput) : 1;

  const ledResult =
    parsedVs === null ||
    parsedVf === null ||
    parsedIf === null ||
    parsedLedsPerStr === null ||
    parsedStrings === null
      ? ({ ok: false, error: 'invalidNumber' } as const)
      : solveLedCircuit({
          topology,
          wiring,
          supplyVoltageV: parsedVs,
          forwardVoltageV: parsedVf,
          targetCurrentMa: parsedIf,
          ledsPerString: parsedLedsPerStr,
          parallelStrings: parsedStrings,
        });

  const ledSol = ledResult.ok ? ledResult.solution : null;
  const ledErr = !ledResult.ok ? ui[ERROR_KEY_MAP[ledResult.error]] : '';
  const previewOpt = ledSol ? (bandPreview === 'e24' ? ledSol.e24Safe : ledSol.e12Safe) : null;

  const ledRows: readonly LedResistorOption[] = ledSol
    ? [ledSol.e24Safe, ledSol.e12Safe, ledSol.e24Nearest, ledSol.e12Nearest]
    : [];

  const ledSummary = ledSol
    ? [
        ui.summaryLedTitle,
        `${ui.supplyLabel}: ${formatVolts(ledSol.supplyVoltageV, 2)}`,
        `${ui.vfLabel}: ${formatVolts(ledSol.forwardVoltageV, 2)} × ${ledSol.ledsPerString} (${ledSol.parallelStrings}×)`,
        `${ui.ifLabel}: ${formatCurrentMa(ledSol.targetCurrentMa)}`,
        `${ui.statExactR}: ${formatResistance(ledSol.exactResistanceOhms)}`,
        `${ui.optE24Safe}: ${formatResistance(ledSol.e24Safe.resistanceOhms)} (${formatCurrentMa(ledSol.e24Safe.ledCurrentMa)}, ${formatPowerMw(ledSol.e24Safe.resistorPowerMw)}, ≥ ${formatWattageLabel(ledSol.e24Safe.recommendedWattageW)})`,
        `${ui.optE12Safe}: ${formatResistance(ledSol.e12Safe.resistanceOhms)} (${formatCurrentMa(ledSol.e12Safe.ledCurrentMa)}, ${formatPowerMw(ledSol.e12Safe.resistorPowerMw)}, ≥ ${formatWattageLabel(ledSol.e12Safe.recommendedWattageW)})`,
        `${ui.statEfficiency}: ${formatPercent(lang, ledSol.e24Safe.efficiencyRatio)}`,
      ].join('\n')
    : '';

  // Compute Voltage Divider Analysis
  const parsedVin = parseNumericInput(vinInput);
  const parsedR1 = parseNumericInput(r1Input);
  const parsedR2 = parseNumericInput(r2Input);
  const rlTrimmed = rlInput.trim();
  const parsedRl = rlTrimmed === '' ? null : parseNumericInput(rlInput);

  const dividerResult =
    parsedVin === null || parsedR1 === null || parsedR2 === null || (rlTrimmed !== '' && parsedRl === null)
      ? ({ ok: false, error: 'invalidNumber' } as const)
      : analyzeVoltageDivider({
          vinV: parsedVin,
          r1Ohms: scaleResistance(parsedR1, r1Prefix),
          r2Ohms: scaleResistance(parsedR2, r2Prefix),
          loadOhms: parsedRl === null ? null : scaleResistance(parsedRl, rlPrefix),
        });

  const divSol = dividerResult.ok ? dividerResult.solution : null;
  const divErr = !dividerResult.ok ? ui[ERROR_KEY_MAP[dividerResult.error]] : '';

  const divSummary = divSol
    ? [
        divSol.loaded ? ui.divLoadedSummaryTitle : ui.divSummaryTitle,
        `${ui.vinLabel}: ${formatVolts(divSol.vinV, 3)}`,
        `R1: ${formatResistance(divSol.r1Ohms)} · R2: ${formatResistance(divSol.r2Ohms)}`,
        `${ui.statUnloadedVout}: ${formatVolts(divSol.unloadedVoutV, 3)} (${formatPercent(lang, divSol.ratio)})`,
        ...(divSol.loaded
          ? [
              `RL: ${formatResistance(divSol.loaded.loadOhms)}`,
              `${ui.statLoadedVout}: ${formatVolts(divSol.loaded.loadedVoutV, 3)} (${formatSignedPercent(lang, divSol.loaded.sagErrorRatio)})`,
            ]
          : []),
        `${ui.statThevenin}: ${formatResistance(divSol.theveninOhms)} · ${ui.statQuiescentI}: ${formatCurrentMa(divSol.quiescentCurrentMa)}`,
      ].join('\n')
    : '';

  // Compute Voltage Divider E24 Pair Solver
  const parsedSolveVin = parseNumericInput(solveVinInput);
  const parsedSolveTarget = parseNumericInput(solveTargetInput);
  const solverResult =
    parsedSolveVin === null || parsedSolveTarget === null
      ? ({ ok: false, error: 'invalidNumber' } as const)
      : solveDividerE24Pairs({
          vinV: parsedSolveVin,
          targetVoutV: parsedSolveTarget,
          rangeId: solveRange,
          limit: 8,
        });

  const solverErr = !solverResult.ok ? ui[ERROR_KEY_MAP[solverResult.error]] : '';

  const solverSummary = solverResult.ok
    ? [
        ui.divSolveSummaryTitle,
        `${ui.vinLabel}: ${formatVolts(solverResult.vinV, 3)} → ${formatVolts(solverResult.targetVoutV, 3)}`,
        ...solverResult.candidates.slice(0, 5).map(
          (c) =>
            `${formatResistance(c.r1Ohms)} / ${formatResistance(c.r2Ohms)} → ${formatVolts(c.actualVoutV, 3)} (${formatSignedPercent(lang, c.errorRatio)})`,
        ),
      ].join('\n')
    : '';

  const handleLoadPair = (r1Ohms: number, r2Ohms: number) => {
    const toInput = (ohms: number): { val: string; pref: SiPrefix } => {
      if (ohms >= 1_000_000) return { val: formatCleanNumber(ohms / 1_000_000, 3), pref: 'M' };
      if (ohms >= 1_000) return { val: formatCleanNumber(ohms / 1_000, 3), pref: 'k' };
      return { val: formatCleanNumber(ohms, 2), pref: '' };
    };
    const r1p = toInput(r1Ohms);
    const r2p = toInput(r2Ohms);
    setVinInput(solveVinInput);
    setR1Input(r1p.val);
    setR1Prefix(r1p.pref);
    setR2Input(r2p.val);
    setR2Prefix(r2p.pref);
    setDivMode('analyze');
  };

  const applyDividerPreset = (preset: DividerPreset) => {
    setVinInput(preset.vin);
    setR1Input(preset.r1);
    setR1Prefix(preset.r1Prefix);
    setR2Input(preset.r2);
    setR2Prefix(preset.r2Prefix);
    setRlInput(preset.rl);
    setRlPrefix(preset.rlPrefix);
  };

  return (
    <div className="stack">
      {/* Main Workbench Mode Tabs */}
      <div className="actions" role="tablist" aria-label={ui.tabsLabel}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'led'}
          className={tab === 'led' ? 'btn primary' : 'btn'}
          onClick={() => setTab('led')}
        >
          {ui.tabLed}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'divider'}
          className={tab === 'divider' ? 'btn primary' : 'btn'}
          onClick={() => setTab('divider')}
        >
          {ui.tabDivider}
        </button>
      </div>

      {/* ================= TAB 1: LED SERIES RESISTOR ================= */}
      {tab === 'led' && (
        <div className="stack">
          <div className="split">
            <div className="stack panel">
              <h2>{ui.ledInputsHeading}</h2>

              {/* Topology selector */}
              <div className="stack">
                <span className="meta">{ui.topologyLabel}</span>
                <div className="actions" role="group" aria-label={ui.topologyLabel}>
                  {(
                    [
                      ['single', 'topoSingle'],
                      ['series', 'topoSeries'],
                      ['parallel', 'topoParallel'],
                    ] as const
                  ).map(([id, key]) => (
                    <button
                      key={id}
                      type="button"
                      className={topology === id ? 'btn primary' : 'btn'}
                      aria-pressed={topology === id}
                      onClick={() => setTopology(id)}
                    >
                      {ui[key]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Parallel resistor wiring toggle */}
              {topology === 'parallel' && (
                <div className="stack">
                  <span className="meta">{ui.wiringLabel}</span>
                  <div className="actions" role="group" aria-label={ui.wiringLabel}>
                    <button
                      type="button"
                      className={wiring === 'perString' ? 'btn primary' : 'btn'}
                      aria-pressed={wiring === 'perString'}
                      onClick={() => setWiring('perString')}
                    >
                      {ui.wiringPerString}
                    </button>
                    <button
                      type="button"
                      className={wiring === 'shared' ? 'btn primary' : 'btn'}
                      aria-pressed={wiring === 'shared'}
                      onClick={() => setWiring('shared')}
                    >
                      {ui.wiringShared}
                    </button>
                  </div>
                </div>
              )}

              {/* Supply voltage + presets */}
              <div className="stack">
                <label>
                  {ui.supplyLabel}
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0"
                    dir="ltr"
                    value={supplyInput}
                    onChange={(e) => setSupplyInput(e.target.value)}
                  />
                </label>
                <div className="actions" role="group" aria-label={ui.supplyPresetsLabel}>
                  {SUPPLY_PRESETS_V.map((v) => (
                    <button
                      key={v}
                      type="button"
                      className={supplyInput === String(v) ? 'btn primary' : 'btn'}
                      aria-pressed={supplyInput === String(v)}
                      onClick={() => setSupplyInput(String(v))}
                    >
                      {v} V
                    </button>
                  ))}
                </div>
              </div>

              {/* LED chemistry / color presets */}
              <div className="stack">
                <span className="meta">{ui.ledPresetsLabel}</span>
                <div className="actions" role="group" aria-label={ui.ledPresetsLabel}>
                  {LED_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      className={selectedPreset === preset.id && vfInput === String(preset.vf) ? 'btn primary' : 'btn'}
                      aria-pressed={selectedPreset === preset.id && vfInput === String(preset.vf)}
                      onClick={() => {
                        setSelectedPreset(preset.id);
                        setVfInput(String(preset.vf));
                      }}
                    >
                      <span
                        aria-hidden
                        style={{
                          display: 'inline-block',
                          width: '0.65rem',
                          height: '0.65rem',
                          borderRadius: '999px',
                          backgroundColor: preset.colorHex,
                          border: '1px solid rgba(0,0,0,0.2)',
                        }}
                      />
                      {ui[preset.labelKey]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Vf & If inputs */}
              <div className="pair">
                <label>
                  {ui.vfLabel}
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0"
                    dir="ltr"
                    value={vfInput}
                    onChange={(e) => setVfInput(e.target.value)}
                  />
                </label>
                <label>
                  {ui.ifLabel}
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0"
                    dir="ltr"
                    value={ifInput}
                    onChange={(e) => setIfInput(e.target.value)}
                  />
                </label>
              </div>
              <div className="actions" role="group" aria-label={ui.ifPresetsLabel}>
                {TYPICAL_IF_MA.map((ma) => (
                  <button
                    key={ma}
                    type="button"
                    className={ifInput === String(ma) ? 'btn primary' : 'btn'}
                    aria-pressed={ifInput === String(ma)}
                    onClick={() => setIfInput(String(ma))}
                  >
                    {ma} mA
                  </button>
                ))}
              </div>

              {/* Series / Parallel counts */}
              {topology !== 'single' && (
                <div className="pair">
                  <label>
                    {ui.ledsPerStringLabel}
                    <input
                      type="number"
                      inputMode="numeric"
                      step="1"
                      min="1"
                      max={MAX_LEDS_PER_STRING}
                      dir="ltr"
                      value={ledsPerStringInput}
                      onChange={(e) => setLedsPerStringInput(e.target.value)}
                    />
                  </label>
                  {topology === 'parallel' && (
                    <label>
                      {ui.parallelStringsLabel}
                      <input
                        type="number"
                        inputMode="numeric"
                        step="1"
                        min="1"
                        max={MAX_PARALLEL_STRINGS}
                        dir="ltr"
                        value={parallelStringsInput}
                        onChange={(e) => setParallelStringsInput(e.target.value)}
                      />
                    </label>
                  )}
                </div>
              )}

              {parsedVs !== null && parsedVs > 0 && parsedVf !== null && parsedVf > 0 && (
                <p className="meta">
                  {fill(ui.maxSeriesHint, {
                    vs: formatVolts(parsedVs, 2),
                    max: String(Math.max(0, Math.floor((parsedVs - 1e-9) / parsedVf))),
                  })}
                </p>
              )}

              {ledErr && (
                <p role="alert" className="meta" style={{ color: '#dc2626', fontWeight: 600 }}>
                  {ledErr}
                </p>
              )}

              {ledSol?.sharedResistorWarning && (
                <p role="alert" className="meta" style={{ color: '#b45309', fontWeight: 600 }}>
                  {ui.sharedWarning}
                </p>
              )}
            </div>

            {/* Right panel: Results + 4-band resistor color code */}
            <div className="stack panel">
              <div className="row">
                <h2>{ui.ledResultsHeading}</h2>
                <Copy text={ledSummary} common={common}>
                  {ui.copySummary}
                </Copy>
              </div>

              {ledSol && previewOpt && (
                <>
                  <div className="pair">
                    <div className="stat">
                      <span className="meta">{ui.statExactR}</span>
                      <strong dir="ltr">{formatResistance(ledSol.exactResistanceOhms)}</strong>
                    </div>
                    <div className="stat">
                      <span className="meta">{ui.statE24Safe}</span>
                      <strong dir="ltr">{formatResistance(ledSol.e24Safe.resistanceOhms)}</strong>
                    </div>
                    <div className="stat">
                      <span className="meta">{ui.statActualI}</span>
                      <strong dir="ltr">{formatCurrentMa(previewOpt.ledCurrentMa)}</strong>
                    </div>
                    <div className="stat">
                      <span className="meta">{ui.statPowerR}</span>
                      <strong dir="ltr">{formatPowerMw(previewOpt.resistorPowerMw)}</strong>
                    </div>
                    <div className="stat">
                      <span className="meta">{ui.statWattage}</span>
                      <strong dir="ltr">≥ {formatWattageLabel(previewOpt.recommendedWattageW)}</strong>
                    </div>
                    <div className="stat">
                      <span className="meta">{ui.statEfficiency}</span>
                      <strong dir="ltr">{formatPercent(lang, previewOpt.efficiencyRatio)}</strong>
                    </div>
                  </div>

                  <p className="meta">
                    {fill(ui.ledDropSummary, {
                      vf: formatVolts(ledSol.stringForwardVoltageV, 2),
                      vr: formatVolts(ledSol.resistorVoltageV, 2),
                      total: String(ledSol.totalLeds),
                    })}
                  </p>
                  <p className="meta">
                    {fill(ui.ledTotalSummary, {
                      count: String(ledSol.resistorCount),
                      itot: formatCurrentMa(previewOpt.totalCurrentMa),
                      ptot: formatPowerMw(previewOpt.totalSourcePowerMw),
                    })}
                  </p>
                  <p className="meta">
                    {fill(ui.deratingNote, {
                      power: formatPowerMw(previewOpt.resistorPowerMw),
                      derated: formatPowerMw(previewOpt.deratedPowerW * 1000),
                    })}
                  </p>

                  {previewOpt.exceedsStandardRating && (
                    <p role="alert" className="meta" style={{ color: '#dc2626', fontWeight: 600 }}>
                      {fill(ui.wattageExceeds, {
                        derated: formatPowerMw(previewOpt.deratedPowerW * 1000),
                      })}
                    </p>
                  )}

                  {/* Color code E24 / E12 toggle */}
                  <div className="actions" role="group" aria-label={ui.colorCodeSwitchLabel}>
                    <button
                      type="button"
                      className={bandPreview === 'e24' ? 'btn primary' : 'btn'}
                      aria-pressed={bandPreview === 'e24'}
                      onClick={() => setBandPreview('e24')}
                    >
                      {fill(ui.colorCodeShowE24, { val: formatResistance(ledSol.e24Safe.resistanceOhms) })}
                    </button>
                    <button
                      type="button"
                      className={bandPreview === 'e12' ? 'btn primary' : 'btn'}
                      aria-pressed={bandPreview === 'e12'}
                      onClick={() => setBandPreview('e12')}
                    >
                      {fill(ui.colorCodeShowE12, { val: formatResistance(ledSol.e12Safe.resistanceOhms) })}
                    </button>
                  </div>

                  {previewOpt.colorCode && (
                    <ResistorColorBandSvg
                      code={previewOpt.colorCode}
                      ui={ui}
                      heading={ui.colorBandHeading}
                      gradientId="led-res"
                    />
                  )}
                </>
              )}
            </div>
          </div>

          {/* Annotated LED schematic + E12/E24 comparison table */}
          {ledSol && previewOpt && (
            <div className="split">
              <div className="stack panel">
                <h3>{ui.ledDiagramHeading}</h3>
                <LedSchematicSvg
                  topology={ledSol.topology}
                  wiring={ledSol.wiring}
                  vsText={formatVolts(ledSol.supplyVoltageV, 2)}
                  rText={formatResistance(previewOpt.resistanceOhms)}
                  vfText={formatVolts(ledSol.stringForwardVoltageV, 2)}
                  ifText={formatCurrentMa(previewOpt.ledCurrentMa)}
                  ledsPerString={ledSol.ledsPerString}
                  parallelStrings={ledSol.parallelStrings}
                  ledColorHex={activePreset.colorHex}
                  ledGlowHex={activePreset.glowHex}
                  ariaLabel={
                    ledSol.topology === 'single'
                      ? fill(ui.ledDiagramAltSingle, {
                          vs: formatVolts(ledSol.supplyVoltageV, 2),
                          r: formatResistance(previewOpt.resistanceOhms),
                          vf: formatVolts(ledSol.stringForwardVoltageV, 2),
                          current: formatCurrentMa(previewOpt.ledCurrentMa),
                        })
                      : ledSol.topology === 'series'
                        ? fill(ui.ledDiagramAltSeries, {
                            vs: formatVolts(ledSol.supplyVoltageV, 2),
                            r: formatResistance(previewOpt.resistanceOhms),
                            leds: String(ledSol.ledsPerString),
                            vf: formatVolts(ledSol.stringForwardVoltageV, 2),
                            current: formatCurrentMa(previewOpt.ledCurrentMa),
                          })
                        : fill(ui.ledDiagramAltParallel, {
                            vs: formatVolts(ledSol.supplyVoltageV, 2),
                            strings: String(ledSol.parallelStrings),
                            leds: String(ledSol.ledsPerString),
                            r: formatResistance(previewOpt.resistanceOhms),
                          })
                  }
                />
              </div>

              <div className="stack panel">
                <h3>{ui.ledTableHeading}</h3>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colSelection}</th>
                        <th>{ui.colResistor}</th>
                        <th>{ui.colLedI}</th>
                        <th>{ui.colPower}</th>
                        <th>{ui.colRating}</th>
                        <th>{ui.colDelta}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ledRows.map((row) => (
                        <tr key={row.key}>
                          <td>{ui[OPTION_LABEL_KEY[row.key]]}</td>
                          <td dir="ltr"><strong>{formatResistance(row.resistanceOhms)}</strong></td>
                          <td dir="ltr">{formatCurrentMa(row.ledCurrentMa)}</td>
                          <td dir="ltr">{formatPowerMw(row.resistorPowerMw)}</td>
                          <td dir="ltr">≥ {formatWattageLabel(row.recommendedWattageW)}</td>
                          <td dir="ltr">{formatSignedPercent(lang, row.deltaRatio, 1)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 2: VOLTAGE DIVIDER ================= */}
      {tab === 'divider' && (
        <div className="stack">
          <div className="actions" role="group" aria-label={ui.dividerModeLabel}>
            <button
              type="button"
              className={divMode === 'analyze' ? 'btn primary' : 'btn'}
              aria-pressed={divMode === 'analyze'}
              onClick={() => setDivMode('analyze')}
            >
              {ui.divModeAnalyze}
            </button>
            <button
              type="button"
              className={divMode === 'solve' ? 'btn primary' : 'btn'}
              aria-pressed={divMode === 'solve'}
              onClick={() => setDivMode('solve')}
            >
              {ui.divModeSolve}
            </button>
          </div>

          {divMode === 'analyze' && (
            <div className="stack">
              <div className="split">
                <div className="stack panel">
                  <h2>{ui.divInputsHeading}</h2>

                  <div className="stack">
                    <span className="meta">{ui.divPresetsLabel}</span>
                    <div className="actions" role="group" aria-label={ui.divPresetsLabel}>
                      {DIVIDER_PRESETS.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          className="btn"
                          onClick={() => applyDividerPreset(p)}
                        >
                          {ui[p.labelKey]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label>
                    {ui.vinLabel}
                    <input
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min="0"
                      dir="ltr"
                      value={vinInput}
                      onChange={(e) => setVinInput(e.target.value)}
                    />
                  </label>

                  <div className="pair">
                    <label>
                      {ui.r1Label}
                      <input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min="0"
                        dir="ltr"
                        value={r1Input}
                        onChange={(e) => setR1Input(e.target.value)}
                      />
                    </label>
                    <label>
                      {fill(ui.prefixLabel, { name: 'R1' })}
                      <select
                        dir="ltr"
                        value={r1Prefix}
                        onChange={(e) => setR1Prefix(e.target.value as SiPrefix)}
                      >
                        {SI_PREFIXES.map((pref) => (
                          <option key={pref || 'base'} value={pref}>
                            {pref === '' ? `Ω (${ui.prefixBase})` : prefixUnit(pref)}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="pair">
                    <label>
                      {ui.r2Label}
                      <input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min="0"
                        dir="ltr"
                        value={r2Input}
                        onChange={(e) => setR2Input(e.target.value)}
                      />
                    </label>
                    <label>
                      {fill(ui.prefixLabel, { name: 'R2' })}
                      <select
                        dir="ltr"
                        value={r2Prefix}
                        onChange={(e) => setR2Prefix(e.target.value as SiPrefix)}
                      >
                        {SI_PREFIXES.map((pref) => (
                          <option key={pref || 'base'} value={pref}>
                            {pref === '' ? `Ω (${ui.prefixBase})` : prefixUnit(pref)}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="pair">
                    <label>
                      {ui.rlLabel}
                      <input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min="0"
                        dir="ltr"
                        placeholder={ui.rlPlaceholder}
                        value={rlInput}
                        onChange={(e) => setRlInput(e.target.value)}
                      />
                    </label>
                    <label>
                      {fill(ui.prefixLabel, { name: 'RL' })}
                      <select
                        dir="ltr"
                        value={rlPrefix}
                        onChange={(e) => setRlPrefix(e.target.value as SiPrefix)}
                      >
                        {SI_PREFIXES.map((pref) => (
                          <option key={pref || 'base'} value={pref}>
                            {pref === '' ? `Ω (${ui.prefixBase})` : prefixUnit(pref)}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <p className="meta">{ui.rlHint}</p>

                  {divErr && (
                    <p role="alert" className="meta" style={{ color: '#dc2626', fontWeight: 600 }}>
                      {divErr}
                    </p>
                  )}
                </div>

                <div className="stack panel">
                  <div className="row">
                    <h2>{ui.divResultsHeading}</h2>
                    <Copy text={divSummary} common={common}>
                      {ui.copySummary}
                    </Copy>
                  </div>

                  {divSol && (
                    <>
                      <div className="pair">
                        <div className="stat">
                          <span className="meta">{ui.statUnloadedVout}</span>
                          <strong dir="ltr">{formatVolts(divSol.unloadedVoutV, 3)}</strong>
                        </div>
                        <div className="stat">
                          <span className="meta">{ui.statRatio}</span>
                          <strong dir="ltr">{formatPercent(lang, divSol.ratio)}</strong>
                        </div>
                        {divSol.loaded && (
                          <>
                            <div className="stat">
                              <span className="meta">{ui.statLoadedVout}</span>
                              <strong dir="ltr">{formatVolts(divSol.loaded.loadedVoutV, 3)}</strong>
                            </div>
                            <div className="stat">
                              <span className="meta">{ui.statSagError}</span>
                              <strong dir="ltr" style={{ color: divSol.loaded.sagMagnitudeRatio > 0.05 ? '#dc2626' : '#0d9488' }}>
                                {formatSignedPercent(lang, divSol.loaded.sagErrorRatio)}
                              </strong>
                            </div>
                          </>
                        )}
                        <div className="stat">
                          <span className="meta">{ui.statThevenin}</span>
                          <strong dir="ltr">{formatResistance(divSol.theveninOhms)}</strong>
                        </div>
                        <div className="stat">
                          <span className="meta">{ui.statQuiescentI}</span>
                          <strong dir="ltr">{formatCurrentMa(divSol.quiescentCurrentMa)}</strong>
                        </div>
                      </div>

                      <p className="meta">
                        {fill(ui.divPowerLine, {
                          p1: formatPowerMw(divSol.r1PowerMw),
                          w1: formatWattageLabel(divSol.r1RecommendedWattageW),
                          p2: formatPowerMw(divSol.r2PowerMw),
                          w2: formatWattageLabel(divSol.r2RecommendedWattageW),
                          pt: formatPowerMw(divSol.totalPowerMw),
                        })}
                      </p>

                      {divSol.loaded && (
                        <>
                          <p className="meta">
                            {fill(ui.divLoadedLine, {
                              il: formatCurrentMa(divSol.loaded.loadCurrentMa),
                              i1: formatCurrentMa(divSol.loaded.r1CurrentMa),
                              i2: formatCurrentMa(divSol.loaded.r2CurrentMa),
                              sag: formatVolts(divSol.loaded.sagVolts, 3),
                            })}
                          </p>
                          <p
                            className="meta"
                            style={{
                              fontWeight: 600,
                              color:
                                divSol.loaded.stiffnessRatio >= 100
                                  ? '#0d9488'
                                  : divSol.loaded.stiffnessRatio >= 10
                                    ? '#b45309'
                                    : '#dc2626',
                            }}
                          >
                            {fill(
                              divSol.loaded.stiffnessRatio >= 100
                                ? ui.divStiffGood
                                : divSol.loaded.stiffnessRatio >= 10
                                  ? ui.divStiffWarn
                                  : ui.divStiffBad,
                              { ratio: formatCleanNumber(divSol.loaded.stiffnessRatio, 1) },
                            )}
                          </p>
                        </>
                      )}

                      <h3>{ui.divDiagramHeading}</h3>
                      <VoltageDividerSvg
                        vinText={formatVolts(divSol.vinV, 2)}
                        r1Text={formatResistance(divSol.r1Ohms)}
                        r2Text={formatResistance(divSol.r2Ohms)}
                        voutText={formatVolts(divSol.loaded ? divSol.loaded.loadedVoutV : divSol.unloadedVoutV, 3)}
                        rlText={divSol.loaded ? formatResistance(divSol.loaded.loadOhms) : null}
                        loaded={divSol.loaded !== null}
                        sagText={divSol.loaded ? formatSignedPercent(lang, divSol.loaded.sagErrorRatio) : null}
                        ariaLabel={
                          divSol.loaded
                            ? fill(ui.divDiagramAltLoaded, {
                                vin: formatVolts(divSol.vinV, 2),
                                r1: formatResistance(divSol.r1Ohms),
                                r2: formatResistance(divSol.r2Ohms),
                                rl: formatResistance(divSol.loaded.loadOhms),
                                vout: formatVolts(divSol.loaded.loadedVoutV, 3),
                              })
                            : fill(ui.divDiagramAltUnloaded, {
                                vin: formatVolts(divSol.vinV, 2),
                                r1: formatResistance(divSol.r1Ohms),
                                r2: formatResistance(divSol.r2Ohms),
                                vout: formatVolts(divSol.unloadedVoutV, 3),
                              })
                        }
                      />
                    </>
                  )}
                </div>
              </div>

              {divSol && (divSol.r1ColorCode || divSol.r2ColorCode) && (
                <div className="split">
                  {divSol.r1ColorCode && (
                    <div className="panel">
                      <ResistorColorBandSvg
                        code={divSol.r1ColorCode}
                        ui={ui}
                        heading={fill(ui.divBandR1Label, { val: formatResistance(divSol.r1Ohms) })}
                        gradientId="div-r1"
                      />
                    </div>
                  )}
                  {divSol.r2ColorCode && (
                    <div className="panel">
                      <ResistorColorBandSvg
                        code={divSol.r2ColorCode}
                        ui={ui}
                        heading={fill(ui.divBandR2Label, { val: formatResistance(divSol.r2Ohms) })}
                        gradientId="div-r2"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {divMode === 'solve' && (
            <div className="split">
              <div className="stack panel">
                <h2>{ui.divSolveHeading}</h2>
                <label>
                  {ui.vinLabel}
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0"
                    dir="ltr"
                    value={solveVinInput}
                    onChange={(e) => setSolveVinInput(e.target.value)}
                  />
                </label>
                <label>
                  {ui.targetVoutLabel}
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0"
                    dir="ltr"
                    value={solveTargetInput}
                    onChange={(e) => setSolveTargetInput(e.target.value)}
                  />
                </label>
                <div className="stack">
                  <span className="meta">{ui.decadeRangeLabel}</span>
                  <div className="actions" role="group" aria-label={ui.decadeRangeLabel}>
                    {(
                      [
                        ['low', 'rangeLow'],
                        ['mid', 'rangeMid'],
                        ['high', 'rangeHigh'],
                      ] as const
                    ).map(([id, key]) => (
                      <button
                        key={id}
                        type="button"
                        className={solveRange === id ? 'btn primary' : 'btn'}
                        aria-pressed={solveRange === id}
                        onClick={() => setSolveRange(id)}
                      >
                        {ui[key]}
                      </button>
                    ))}
                  </div>
                </div>

                {solverErr && (
                  <p role="alert" className="meta" style={{ color: '#dc2626', fontWeight: 600 }}>
                    {solverErr}
                  </p>
                )}
              </div>

              <div className="stack panel">
                <div className="row">
                  <h2>{ui.solveTableHeading}</h2>
                  <Copy text={solverSummary} common={common}>
                    {ui.copySummary}
                  </Copy>
                </div>
                <p className="meta">{ui.solveTableHint}</p>

                {solverResult.ok && (
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>{ui.colPair}</th>
                          <th>{ui.colActualVout}</th>
                          <th>{ui.colError}</th>
                          <th>{ui.colIq}</th>
                          <th>{ui.colRth}</th>
                          <th>{ui.colAction}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {solverResult.candidates.map((cand) => (
                          <tr key={`${cand.r1Ohms}-${cand.r2Ohms}`}>
                            <td dir="ltr">
                              <strong>
                                {formatResistance(cand.r1Ohms)} / {formatResistance(cand.r2Ohms)}
                              </strong>
                            </td>
                            <td dir="ltr">{formatVolts(cand.actualVoutV, 3)}</td>
                            <td dir="ltr">{formatSignedPercent(lang, cand.errorRatio)}</td>
                            <td dir="ltr">{formatCurrentMa(cand.quiescentCurrentMa)}</td>
                            <td dir="ltr">{formatResistance(cand.theveninOhms)}</td>
                            <td>
                              <button
                                type="button"
                                className="btn"
                                onClick={() => handleLoadPair(cand.r1Ohms, cand.r2Ohms)}
                              >
                                {ui.loadPairBtn}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
