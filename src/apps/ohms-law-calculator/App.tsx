import { useState } from 'react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps, LocaleId } from '../../lib/model';
import {
  buildWheelWedgePath,
  formatCleanNumber,
  formatQuantity,
  formatWattageLabel,
  MAX_LED_COUNT,
  OHMS_WHEEL_WEDGES,
  parseNumericInput,
  polarPoint,
  scaleToBase,
  SI_PREFIXES,
  SI_SYMBOL,
  solveLedResistor,
  solveOhmsLaw,
  solveResistorNetwork,
  UNIT_SYMBOL,
  type LedRecommendation,
  type OhmsErrorCode,
  type OhmsFormulaId,
  type QuantityKey,
  type SiPrefix,
} from './ohms';

type TabMode = 'ohms' | 'led' | 'network';

type OhmsPreset = {
  id: string;
  labelKey: string;
  pair: readonly [QuantityKey, QuantityKey];
  values: readonly [string, string];
  prefixes: readonly [SiPrefix, SiPrefix];
};

type LedColorPreset = {
  id: string;
  labelKey: string;
  vf: string;
};

type NetworkPreset = {
  id: string;
  labelKey: string;
  raw: string;
};

const QUANTITY_ORDER: readonly QuantityKey[] = ['V', 'I', 'R', 'P'];

const QTY_LABEL_KEY: Record<QuantityKey, string> = {
  V: 'qtyV',
  I: 'qtyI',
  R: 'qtyR',
  P: 'qtyP',
};

const QTY_SHORT_KEY: Record<QuantityKey, string> = {
  V: 'qtyShortV',
  I: 'qtyShortI',
  R: 'qtyShortR',
  P: 'qtyShortP',
};

const QUADRANT_COLOR: Record<QuantityKey, string> = {
  V: '#2563eb',
  I: '#0d9488',
  R: '#d97706',
  P: '#dc2626',
};

const OHMS_PRESETS: readonly OhmsPreset[] = [
  {
    id: 'bench-12v',
    labelKey: 'preset12v240',
    pair: ['V', 'R'],
    values: ['12', '240'],
    prefixes: ['', ''],
  },
  {
    id: 'usb-5v',
    labelKey: 'presetUsb',
    pair: ['V', 'I'],
    values: ['5', '500'],
    prefixes: ['', 'm'],
  },
  {
    id: 'heater-120v',
    labelKey: 'presetHeater',
    pair: ['V', 'P'],
    values: ['120', '1500'],
    prefixes: ['', ''],
  },
  {
    id: 'pullup-3v3',
    labelKey: 'presetPullup',
    pair: ['V', 'R'],
    values: ['3.3', '10'],
    prefixes: ['', 'k'],
  },
];

const LED_SUPPLY_PRESETS: readonly string[] = ['5', '9', '12', '24'];

const LED_COLOR_PRESETS: readonly LedColorPreset[] = [
  { id: 'red', labelKey: 'ledRed', vf: '1.8' },
  { id: 'amber', labelKey: 'ledAmber', vf: '2.0' },
  { id: 'green', labelKey: 'ledGreen', vf: '2.2' },
  { id: 'blue', labelKey: 'ledBlueWhite', vf: '3.2' },
];

const NETWORK_PRESETS: readonly NetworkPreset[] = [
  { id: 'default', labelKey: 'netPresetDefault', raw: '100, 220, 470' },
  { id: 'equal', labelKey: 'netPresetEqual', raw: '1k, 1k' },
  { id: 'divider', labelKey: 'netPresetDivider', raw: '10k, 4.7k' },
  { id: 'mixed', labelKey: 'netPresetMixed', raw: '470, 1.5k, 3.3k, 10k' },
];

const ERROR_KEY_MAP: Record<OhmsErrorCode, string> = {
  invalidNumber: 'errorInvalidNumber',
  nonPositive: 'errorNonPositive',
  outOfBounds: 'errorOutOfBounds',
  sameQuantity: 'errorSameQuantity',
  insufficientSupply: 'errorInsufficientSupply',
  invalidLedCount: 'errorInvalidLedCount',
  emptyNetwork: 'errorEmptyNetwork',
  tooManyResistors: 'errorTooManyResistors',
  invalidResistorValue: 'errorInvalidResistorValue',
};

function fillTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
}

function formatSignedPercent(lang: LocaleId, ratio: number): string {
  const formatted = formatNumber(lang, Math.abs(ratio), {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  if (Math.abs(ratio) < 0.0005) return '0.0%';
  return `${ratio > 0 ? '+' : '−'}${formatted}`;
}

function formatRatioPercent(lang: LocaleId, ratio: number): string {
  return formatNumber(lang, ratio, {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

function formatBaseWithSub(baseValue: number, unit: string): string {
  return `${formatCleanNumber(baseValue, 4)} ${unit}`;
}

function OhmsWheelSvg({
  primaryFormulas,
  checkFormulas,
  knownPair,
  ariaLabel,
}: {
  primaryFormulas: readonly [OhmsFormulaId, OhmsFormulaId];
  checkFormulas: readonly [OhmsFormulaId, OhmsFormulaId];
  knownPair: readonly [QuantityKey, QuantityKey];
  ariaLabel: string;
}) {
  const cx = 180;
  const cy = 180;
  const rInner = 42;
  const rMid = 92;
  const rOuter = 166;
  const primarySet = new Set<OhmsFormulaId>(primaryFormulas);
  const checkSet = new Set<OhmsFormulaId>(checkFormulas);

  const quadrants: readonly { qty: QuantityKey; startDeg: number; endDeg: number }[] = [
    { qty: 'V', startDeg: -90, endDeg: 0 },
    { qty: 'I', startDeg: 0, endDeg: 90 },
    { qty: 'R', startDeg: 90, endDeg: 180 },
    { qty: 'P', startDeg: 180, endDeg: 270 },
  ];

  return (
    <div dir="ltr" style={{ maxWidth: '100%' }}>
      <svg
        viewBox="0 0 360 360"
        role="img"
        aria-label={ariaLabel}
        style={{
          width: '100%',
          maxWidth: '340px',
          height: 'auto',
          display: 'block',
          margin: '0 auto',
          direction: 'ltr',
        }}
      >
        {quadrants.map((q) => {
          const midDeg = (q.startDeg + q.endDeg) / 2;
          const labelPos = polarPoint(cx, cy, (rInner + rMid) / 2, midDeg);
          const color = QUADRANT_COLOR[q.qty];
          const isKnown = knownPair[0] === q.qty || knownPair[1] === q.qty;
          return (
            <g key={q.qty}>
              <path
                d={buildWheelWedgePath(cx, cy, rInner, rMid, q.startDeg, q.endDeg)}
                fill={color}
                fillOpacity={isKnown ? 0.14 : 0.24}
                stroke={color}
                strokeOpacity={0.55}
                strokeWidth="1.5"
              />
              <text
                x={labelPos.x}
                y={labelPos.y}
                fill={color}
                fontSize="24"
                fontWeight="800"
                textAnchor="middle"
                dominantBaseline="central"
              >
                {q.qty}
              </text>
            </g>
          );
        })}

        {OHMS_WHEEL_WEDGES.map((wedge) => {
          const isPrimary = primarySet.has(wedge.id);
          const isCheck = checkSet.has(wedge.id);
          const color = QUADRANT_COLOR[wedge.target];
          const midDeg = (wedge.startDeg + wedge.endDeg) / 2;
          const pos = polarPoint(cx, cy, (rMid + rOuter) / 2, midDeg);

          let fill = 'transparent';
          let fillOpacity = 1;
          let stroke = 'currentColor';
          let strokeOpacity = 0.22;
          let strokeWidth = 1;
          let textFill = 'currentColor';
          let textOpacity = 0.62;
          let fontWeight = 500;

          if (isPrimary) {
            fill = color;
            fillOpacity = 0.94;
            stroke = color;
            strokeOpacity = 1;
            strokeWidth = 2.25;
            textFill = '#ffffff';
            textOpacity = 1;
            fontWeight = 700;
          } else if (isCheck) {
            fill = color;
            fillOpacity = 0.16;
            stroke = color;
            strokeOpacity = 0.85;
            strokeWidth = 1.75;
            textFill = color;
            textOpacity = 1;
            fontWeight = 700;
          }

          return (
            <g key={wedge.id}>
              <path
                d={buildWheelWedgePath(cx, cy, rMid, rOuter, wedge.startDeg, wedge.endDeg)}
                fill={fill}
                fillOpacity={fillOpacity}
                stroke={stroke}
                strokeOpacity={strokeOpacity}
                strokeWidth={strokeWidth}
              />
              <text
                x={pos.x}
                y={pos.y}
                fill={textFill}
                fillOpacity={textOpacity}
                fontSize={isPrimary ? '12.5' : '11.5'}
                fontWeight={fontWeight}
                textAnchor="middle"
                dominantBaseline="central"
              >
                {wedge.label}
              </text>
            </g>
          );
        })}

        <circle
          cx={cx}
          cy={cy}
          r={rInner - 2}
          fill="var(--surface, #ffffff)"
          stroke="currentColor"
          strokeOpacity="0.25"
          strokeWidth="1.5"
        />
        <text
          x={cx}
          y={cy - 8}
          fill="currentColor"
          fontSize="20"
          fontWeight="800"
          textAnchor="middle"
          dominantBaseline="central"
        >
          Ω
        </text>
        <text
          x={cx}
          y={cy + 14}
          fill="currentColor"
          fillOpacity="0.72"
          fontSize="12"
          fontWeight="700"
          textAnchor="middle"
          dominantBaseline="central"
        >
          {knownPair[0]}, {knownPair[1]}
        </text>
      </svg>
    </div>
  );
}

function LedCircuitSvg({
  vsText,
  rText,
  ledCount,
  ariaLabel,
}: {
  vsText: string;
  rText: string;
  ledCount: number;
  ariaLabel: string;
}) {
  const shownLeds = Math.min(ledCount, 3);
  const startX = 166;
  const stepX = 48;

  return (
    <div dir="ltr" style={{ maxWidth: '100%' }}>
      <svg
        viewBox="0 0 360 116"
        role="img"
        aria-label={ariaLabel}
        style={{
          width: '100%',
          maxWidth: '360px',
          height: 'auto',
          display: 'block',
          margin: '0 auto',
          direction: 'ltr',
        }}
      >
        {/* Outer loop */}
        <polyline
          points="36,44 36,24 88,24"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.7"
          strokeWidth="2"
        />
        <line x1="138" y1="24" x2="162" y2="24" stroke="currentColor" strokeOpacity="0.7" strokeWidth="2" />
        <polyline
          points={`${startX + (shownLeds - 1) * stepX + 24},24 328,24 328,92 36,92 36,72`}
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.7"
          strokeWidth="2"
        />

        {/* Voltage source */}
        <circle cx="36" cy="58" r="14" fill="none" stroke="#2563eb" strokeWidth="2" />
        <text x="36" y="53" fill="#2563eb" fontSize="11" fontWeight="700" textAnchor="middle" dominantBaseline="central">+</text>
        <text x="36" y="64" fill="#2563eb" fontSize="11" fontWeight="700" textAnchor="middle" dominantBaseline="central">−</text>
        <text x="36" y="106" fill="#2563eb" fontSize="11" fontWeight="700" textAnchor="middle">{vsText}</text>

        {/* Series resistor */}
        <rect x="88" y="15" width="50" height="18" rx="2" fill="none" stroke="#d97706" strokeWidth="2" />
        <text x="113" y="46" fill="#d97706" fontSize="11" fontWeight="700" textAnchor="middle">{rText}</text>

        {/* LED symbols */}
        {Array.from({ length: shownLeds }, (_, i) => {
          const x = startX + i * stepX;
          return (
            <g key={i}>
              {i > 0 && (
                <line x1={x - 24} y1="24" x2={x - 4} y2="24" stroke="currentColor" strokeOpacity="0.7" strokeWidth="2" />
              )}
              <polygon
                points={`${x},14 ${x},34 ${x + 16},24`}
                fill="#0d9488"
                fillOpacity="0.22"
                stroke="#0d9488"
                strokeWidth="1.8"
              />
              <line x1={x + 16} y1="14" x2={x + 16} y2="34" stroke="#0d9488" strokeWidth="2" />
              <line x1={x + 16} y1="24" x2={x + 24} y2="24" stroke="currentColor" strokeOpacity="0.7" strokeWidth="2" />
              {/* Light arrows */}
              <line x1={x + 6} y1="11" x2={x + 12} y2="4" stroke="#0d9488" strokeWidth="1.4" />
              <line x1={x + 13} y1="12" x2={x + 19} y2="5" stroke="#0d9488" strokeWidth="1.4" />
            </g>
          );
        })}

        <text
          x={startX + ((shownLeds - 1) * stepX) / 2 + 10}
          y="48"
          fill="#0d9488"
          fontSize="11"
          fontWeight="700"
          textAnchor="middle"
        >
          {ledCount > 1 ? `×${ledCount} LED` : 'LED'}
        </text>
      </svg>
    </div>
  );
}

function NetworkDiagramsSvg({
  labels,
  moreText,
  seriesAria,
  parallelAria,
  seriesTitle,
  parallelTitle,
}: {
  labels: readonly string[];
  moreText: string;
  seriesAria: string;
  parallelAria: string;
  seriesTitle: string;
  parallelTitle: string;
}) {
  const shown = labels.slice(0, 4);
  const hasMore = labels.length > 4;

  // Series horizontal geometry
  const boxW = 46;
  const gap = 16;
  const totalShown = shown.length;
  const totalW = totalShown * boxW + Math.max(0, totalShown - 1) * gap;
  const sStartX = (320 - totalW) / 2;

  // Parallel vertical branches geometry
  const pHeight = Math.max(96, shown.length * 26 + (hasMore ? 22 : 16));
  const branchCount = shown.length + (hasMore ? 1 : 0);

  return (
    <div className="pair">
      <div className="stack">
        <span className="meta">{seriesTitle}</span>
        <div dir="ltr" style={{ maxWidth: '100%' }}>
          <svg
            viewBox="0 0 320 76"
            role="img"
            aria-label={seriesAria}
            style={{ width: '100%', maxWidth: '320px', height: 'auto', display: 'block', direction: 'ltr' }}
          >
            <line x1="12" y1="34" x2={sStartX} y2="34" stroke="currentColor" strokeOpacity="0.65" strokeWidth="2" />
            <circle cx="12" cy="34" r="3" fill="#2563eb" />
            {shown.map((lbl, idx) => {
              const x = sStartX + idx * (boxW + gap);
              return (
                <g key={idx}>
                  <rect x={x} y="23" width={boxW} height="22" rx="2" fill="#2563eb" fillOpacity="0.1" stroke="#2563eb" strokeWidth="1.8" />
                  <text x={x + boxW / 2} y="34" fill="#2563eb" fontSize="9.5" fontWeight="700" textAnchor="middle" dominantBaseline="central">
                    {lbl}
                  </text>
                  {idx < shown.length - 1 && (
                    <line x1={x + boxW} y1="34" x2={x + boxW + gap} y2="34" stroke="currentColor" strokeOpacity="0.65" strokeWidth="2" />
                  )}
                </g>
              );
            })}
            <line x1={sStartX + totalW} y1="34" x2="308" y2="34" stroke="currentColor" strokeOpacity="0.65" strokeWidth="2" />
            <circle cx="308" cy="34" r="3" fill="#2563eb" />
            {hasMore && (
              <text x="160" y="64" fill="currentColor" fillOpacity="0.7" fontSize="10.5" textAnchor="middle">
                {moreText}
              </text>
            )}
          </svg>
        </div>
      </div>

      <div className="stack">
        <span className="meta">{parallelTitle}</span>
        <div dir="ltr" style={{ maxWidth: '100%' }}>
          <svg
            viewBox={`0 0 320 ${pHeight}`}
            role="img"
            aria-label={parallelAria}
            style={{ width: '100%', maxWidth: '320px', height: 'auto', display: 'block', direction: 'ltr' }}
          >
            {/* Left & Right rails */}
            <line x1="20" y1={pHeight / 2} x2="64" y2={pHeight / 2} stroke="currentColor" strokeOpacity="0.65" strokeWidth="2" />
            <circle cx="20" cy={pHeight / 2} r="3" fill="#0d9488" />
            <line x1="256" y1={pHeight / 2} x2="300" y2={pHeight / 2} stroke="currentColor" strokeOpacity="0.65" strokeWidth="2" />
            <circle cx="300" cy={pHeight / 2} r="3" fill="#0d9488" />

            {(() => {
              const yStep = pHeight / (branchCount + 1);
              const firstY = yStep;
              const lastY = yStep * branchCount;
              return (
                <>
                  {branchCount > 1 && (
                    <>
                      <line x1="64" y1={firstY} x2="64" y2={lastY} stroke="currentColor" strokeOpacity="0.65" strokeWidth="2" />
                      <line x1="256" y1={firstY} x2="256" y2={lastY} stroke="currentColor" strokeOpacity="0.65" strokeWidth="2" />
                    </>
                  )}
                  {shown.map((lbl, idx) => {
                    const y = yStep * (idx + 1);
                    return (
                      <g key={idx}>
                        <line x1="64" y1={y} x2="122" y2={y} stroke="currentColor" strokeOpacity="0.65" strokeWidth="1.8" />
                        <rect x="122" y={y - 9} width="76" height="18" rx="2" fill="#0d9488" fillOpacity="0.1" stroke="#0d9488" strokeWidth="1.6" />
                        <text x="160" y={y} fill="#0d9488" fontSize="9.5" fontWeight="700" textAnchor="middle" dominantBaseline="central">
                          {lbl}
                        </text>
                        <line x1="198" y1={y} x2="256" y2={y} stroke="currentColor" strokeOpacity="0.65" strokeWidth="1.8" />
                      </g>
                    );
                  })}
                  {hasMore && (
                    <g>
                      <line x1="64" y1={lastY} x2="122" y2={lastY} stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="3 3" />
                      <text x="160" y={lastY} fill="currentColor" fillOpacity="0.7" fontSize="10" textAnchor="middle" dominantBaseline="central">
                        {moreText}
                      </text>
                      <line x1="198" y1={lastY} x2="256" y2={lastY} stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="3 3" />
                    </g>
                  )}
                </>
              );
            })()}
          </svg>
        </div>
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [tab, setTab] = useState<TabMode>('ohms');

  // Mode 1: Ohm's Law Solver (default: V = 12 V, R = 240 Ω)
  const [pair, setPair] = useState<readonly [QuantityKey, QuantityKey]>(['V', 'R']);
  const [ohmsInputs, setOhmsInputs] = useState<Record<QuantityKey, string>>({
    V: '12',
    I: '50',
    R: '240',
    P: '0.6',
  });
  const [ohmsPrefixes, setOhmsPrefixes] = useState<Record<QuantityKey, SiPrefix>>({
    V: '',
    I: 'm',
    R: '',
    P: '',
  });

  // Mode 2: LED Series Resistor Finder (default: 5V, Red 1.8V, 20mA, 1 LED)
  const [ledSupply, setLedSupply] = useState<string>('5');
  const [ledVf, setLedVf] = useState<string>('1.8');
  const [ledIf, setLedIf] = useState<string>('20');
  const [ledCount, setLedCount] = useState<string>('1');

  // Mode 3: Series & Parallel Resistor Network (default: 100, 220, 470)
  const [networkRaw, setNetworkRaw] = useState<string>('100, 220, 470');

  const toggleQuantity = (qty: QuantityKey) => {
    setPair((prev) => {
      if (prev[0] === qty || prev[1] === qty) return prev;
      return [prev[1], qty];
    });
  };

  const handleOhmsPreset = (preset: OhmsPreset) => {
    const [q0, q1] = preset.pair;
    setPair(preset.pair);
    setOhmsInputs((prev) => ({
      ...prev,
      [q0]: preset.values[0],
      [q1]: preset.values[1],
    }));
    setOhmsPrefixes((prev) => ({
      ...prev,
      [q0]: preset.prefixes[0],
      [q1]: preset.prefixes[1],
    }));
  };

  // --- Compute Mode 1 ---
  const [qA, qB] = pair;
  const parsedA = parseNumericInput(ohmsInputs[qA]);
  const parsedB = parseNumericInput(ohmsInputs[qB]);
  const ohmsResult =
    parsedA === null || parsedB === null
      ? ({ ok: false, error: 'invalidNumber' } as const)
      : solveOhmsLaw(
          qA,
          scaleToBase(parsedA, ohmsPrefixes[qA]),
          qB,
          scaleToBase(parsedB, ohmsPrefixes[qB]),
        );

  const ohmsSolution = ohmsResult.ok ? ohmsResult.solution : null;
  const ohmsError = !ohmsResult.ok ? ui[ERROR_KEY_MAP[ohmsResult.error]] : '';

  const vFmt = ohmsSolution ? formatQuantity(ohmsSolution.voltage, 'V', 3) : null;
  const iFmt = ohmsSolution ? formatQuantity(ohmsSolution.current, 'A', 3) : null;
  const rFmt = ohmsSolution ? formatQuantity(ohmsSolution.resistance, 'Ω', 3) : null;
  const pFmt = ohmsSolution ? formatQuantity(ohmsSolution.power, 'W', 3) : null;
  const gFmt = ohmsSolution ? formatQuantity(ohmsSolution.conductance, 'S', 3) : null;

  const ohmsSummary =
    ohmsSolution && vFmt && iFmt && rFmt && pFmt && gFmt
      ? [
          `${ui.summaryTitleOhms} (${qA}, ${qB})`,
          `${ui.statVoltage}: ${vFmt.display} (${formatBaseWithSub(ohmsSolution.voltage, 'V')})`,
          `${ui.statCurrent}: ${iFmt.display} (${formatBaseWithSub(ohmsSolution.current, 'A')})`,
          `${ui.statResistance}: ${rFmt.display} (${formatBaseWithSub(ohmsSolution.resistance, 'Ω')})`,
          `${ui.statPower}: ${pFmt.display} (${formatBaseWithSub(ohmsSolution.power, 'W')})`,
          `${ui.conductanceLabel}: ${gFmt.display}`,
          ohmsSolution.wattageExceedsStandard
            ? fillTemplate(ui.wattageExceeds, {
                derated: formatQuantity(ohmsSolution.deratedPower, 'W', 3).display,
              })
            : fillTemplate(ui.wattageRecommend, {
                rating: formatWattageLabel(ohmsSolution.recommendedWattage),
              }),
        ].join('\n')
      : '';

  // --- Compute Mode 2 ---
  const parsedVs = parseNumericInput(ledSupply);
  const parsedVf = parseNumericInput(ledVf);
  const parsedIf = parseNumericInput(ledIf);
  const parsedCount = parseNumericInput(ledCount);
  const ledResult =
    parsedVs === null || parsedVf === null || parsedIf === null || parsedCount === null
      ? ({ ok: false, error: 'invalidNumber' } as const)
      : solveLedResistor(parsedVs, parsedVf, parsedIf, parsedCount);

  const ledSolution = ledResult.ok ? ledResult.solution : null;
  const ledError = !ledResult.ok ? ui[ERROR_KEY_MAP[ledResult.error]] : '';

  const ledRows: readonly { key: string; rec: LedRecommendation }[] = ledSolution
    ? [
        { key: 'ledRowE12Safe', rec: ledSolution.e12Safe },
        { key: 'ledRowE24Safe', rec: ledSolution.e24Safe },
        { key: 'ledRowE12Near', rec: ledSolution.e12Nearest },
        { key: 'ledRowE24Near', rec: ledSolution.e24Nearest },
      ]
    : [];

  const ledSummary = ledSolution
    ? [
        ui.summaryTitleLed,
        `${ui.ledSupplyLabel}: ${formatCleanNumber(ledSolution.supplyVoltage, 3)} V`,
        `${ui.ledVfLabel}: ${formatCleanNumber(ledSolution.forwardVoltage, 3)} V × ${ledSolution.ledCount}`,
        `${ui.ledIfLabel}: ${formatCleanNumber(ledSolution.targetCurrentMa, 3)} mA`,
        `${ui.ledStatExactR}: ${formatQuantity(ledSolution.exactResistanceOhms, 'Ω', 3).display}`,
        `${ui.ledRowE24Safe}: ${formatQuantity(ledSolution.e24Safe.resistanceOhms, 'Ω', 3).display} (${formatCleanNumber(ledSolution.e24Safe.actualCurrentMa, 2)} mA, ${formatQuantity(ledSolution.e24Safe.actualPowerW, 'W', 3).display}, ≥ ${formatWattageLabel(ledSolution.e24Safe.recommendedWattage)})`,
        `${ui.ledRowE12Safe}: ${formatQuantity(ledSolution.e12Safe.resistanceOhms, 'Ω', 3).display} (${formatCleanNumber(ledSolution.e12Safe.actualCurrentMa, 2)} mA, ${formatQuantity(ledSolution.e12Safe.actualPowerW, 'W', 3).display}, ≥ ${formatWattageLabel(ledSolution.e12Safe.recommendedWattage)})`,
      ].join('\n')
    : '';

  // --- Compute Mode 3 ---
  const networkResult = solveResistorNetwork(networkRaw);
  const networkSolution = networkResult.ok ? networkResult.solution : null;
  const networkError = !networkResult.ok ? ui[ERROR_KEY_MAP[networkResult.error]] : '';

  const networkSummary = networkSolution
    ? [
        ui.summaryTitleNetwork,
        `${ui.summaryCount}: ${networkSolution.resistors.length}`,
        `${ui.summarySeries}: ${formatQuantity(networkSolution.seriesOhms, 'Ω', 4).display} (E24: ${formatQuantity(networkSolution.seriesE24.nearest, 'Ω', 3).display})`,
        `${ui.summaryParallel}: ${formatQuantity(networkSolution.parallelOhms, 'Ω', 4).display} (E24: ${formatQuantity(networkSolution.parallelE24.nearest, 'Ω', 3).display})`,
      ].join('\n')
    : '';

  const wheelAriaLabel = ohmsSolution
    ? fillTemplate(ui.wheelAriaLabel, {
        f1: ohmsSolution.primaryFormulas[0],
        f2: ohmsSolution.primaryFormulas[1],
        f3: ohmsSolution.checkFormulas[0],
        f4: ohmsSolution.checkFormulas[1],
        pair: `${qA}, ${qB}`,
      })
    : '';

  return (
    <div className="stack">
      <div className="actions" role="tablist" aria-label={ui.tabsLabel}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'ohms'}
          className={tab === 'ohms' ? 'btn primary' : 'btn'}
          onClick={() => setTab('ohms')}
        >
          {ui.tabOhms}
        </button>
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
          aria-selected={tab === 'network'}
          className={tab === 'network' ? 'btn primary' : 'btn'}
          onClick={() => setTab('network')}
        >
          {ui.tabNetwork}
        </button>
      </div>

      {tab === 'ohms' && (
        <div className="split">
          <div className="stack">
            <div className="stack">
              <span className="meta">{ui.pairLabel}</span>
              <div className="actions" role="group" aria-label={ui.pairLabel}>
                {QUANTITY_ORDER.map((qty) => {
                  const active = pair[0] === qty || pair[1] === qty;
                  return (
                    <button
                      key={qty}
                      type="button"
                      className={active ? 'btn primary' : 'btn'}
                      aria-pressed={active}
                      onClick={() => toggleQuantity(qty)}
                    >
                      {ui[QTY_LABEL_KEY[qty]]}
                    </button>
                  );
                })}
              </div>
              <p className="meta">{ui.pairHint}</p>
            </div>

            <div className="stack">
              <h2>{ui.inputsHeading}</h2>
              {pair.map((qty) => {
                const labelName = ui[QTY_LABEL_KEY[qty]];
                const unit = UNIT_SYMBOL[qty];
                return (
                  <div className="pair" key={qty}>
                    <label>
                      {labelName}
                      <input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min={0}
                        dir="ltr"
                        value={ohmsInputs[qty]}
                        onChange={(e) =>
                          setOhmsInputs((prev) => ({ ...prev, [qty]: e.target.value }))
                        }
                      />
                    </label>
                    <label>
                      {fillTemplate(ui.prefixLabel, { name: ui[QTY_SHORT_KEY[qty]] })}
                      <select
                        dir="ltr"
                        value={ohmsPrefixes[qty]}
                        onChange={(e) =>
                          setOhmsPrefixes((prev) => ({
                            ...prev,
                            [qty]: e.target.value as SiPrefix,
                          }))
                        }
                      >
                        {SI_PREFIXES.map((pref) => (
                          <option key={pref || 'base'} value={pref}>
                            {pref === '' ? `${unit} (${ui.prefixBase})` : `${SI_SYMBOL[pref]}${unit}`}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                );
              })}
            </div>

            <div className="stack">
              <span className="meta">{ui.presetsLabel}</span>
              <div className="actions">
                {OHMS_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className="btn"
                    onClick={() => handleOhmsPreset(preset)}
                  >
                    {ui[preset.labelKey]}
                  </button>
                ))}
              </div>
            </div>

            <p className="meta">{ui.safetyGeneralNote}</p>
          </div>

          <div className="stack panel">
            <h2>{ui.resultHeading}</h2>
            {ohmsError || !ohmsSolution || !vFmt || !iFmt || !rFmt || !pFmt || !gFmt ? (
              <p role="alert">{ohmsError || ui.errorInvalidNumber}</p>
            ) : (
              <div className="stack" aria-live="polite">
                {ohmsSolution.safetyLevel === 'dangerDc' && (
                  <p role="alert">
                    {fillTemplate(ui.safetyDangerDc, { voltage: vFmt.display })}
                  </p>
                )}
                {ohmsSolution.safetyLevel === 'cautionAc' && (
                  <p role="alert">
                    {fillTemplate(ui.safetyCautionAc, { voltage: vFmt.display })}
                  </p>
                )}
                {ohmsSolution.highPowerWarning && (
                  <p className="meta">{ui.highPowerNote}</p>
                )}

                <div className="pair">
                  <div>
                    <p className="meta">{ui.statVoltage}</p>
                    <span className="stat" dir="ltr" style={{ overflowWrap: 'anywhere' }}>
                      {vFmt.display}
                    </span>
                    <p className="meta" dir="ltr">
                      {fillTemplate(ui.subBaseLabel, {
                        val: formatBaseWithSub(ohmsSolution.voltage, 'V'),
                      })}
                    </p>
                  </div>
                  <div>
                    <p className="meta">{ui.statCurrent}</p>
                    <span className="stat" dir="ltr" style={{ overflowWrap: 'anywhere' }}>
                      {iFmt.display}
                    </span>
                    <p className="meta" dir="ltr">
                      {fillTemplate(ui.subBaseLabel, {
                        val: formatBaseWithSub(ohmsSolution.current, 'A'),
                      })}
                    </p>
                  </div>
                </div>

                <div className="pair">
                  <div>
                    <p className="meta">{ui.statResistance}</p>
                    <span className="stat" dir="ltr" style={{ overflowWrap: 'anywhere' }}>
                      {rFmt.display}
                    </span>
                    <p className="meta" dir="ltr">
                      {fillTemplate(ui.subBaseLabel, {
                        val: formatBaseWithSub(ohmsSolution.resistance, 'Ω'),
                      })}
                    </p>
                  </div>
                  <div>
                    <p className="meta">{ui.statPower}</p>
                    <span className="stat" dir="ltr" style={{ overflowWrap: 'anywhere' }}>
                      {pFmt.display}
                    </span>
                    <p className="meta" dir="ltr">
                      {fillTemplate(ui.subBaseLabel, {
                        val: formatBaseWithSub(ohmsSolution.power, 'W'),
                      })}
                    </p>
                  </div>
                </div>

                <div className="row">
                  <span className="meta">{ui.conductanceLabel}</span>
                  <code className="output" dir="ltr">
                    {gFmt.display}
                  </code>
                </div>

                <div className="stack">
                  <h3>{ui.wattageHeading}</h3>
                  <p>
                    <strong>
                      {ohmsSolution.wattageExceedsStandard
                        ? fillTemplate(ui.wattageExceeds, {
                            derated: formatQuantity(ohmsSolution.deratedPower, 'W', 3).display,
                          })
                        : fillTemplate(ui.wattageRecommend, {
                            rating: formatWattageLabel(ohmsSolution.recommendedWattage),
                          })}
                    </strong>
                  </p>
                  <p className="meta">
                    {fillTemplate(ui.wattageDeratingNote, {
                      power: pFmt.display,
                      derated: formatQuantity(ohmsSolution.deratedPower, 'W', 3).display,
                    })}
                  </p>
                </div>

                <div className="stack">
                  <h3>{ui.wheelHeading}</h3>
                  <OhmsWheelSvg
                    primaryFormulas={ohmsSolution.primaryFormulas}
                    checkFormulas={ohmsSolution.checkFormulas}
                    knownPair={ohmsSolution.knownPair}
                    ariaLabel={wheelAriaLabel}
                  />
                  <div className="row">
                    <span className="meta">{ui.wheelLegendPrimary}</span>
                    <span className="meta">{ui.wheelLegendCheck}</span>
                  </div>
                </div>

                <div className="stack">
                  <h3>{ui.formulasHeading}</h3>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th scope="col">{ui.colFormula}</th>
                          <th scope="col">{ui.colRole}</th>
                          <th scope="col">{ui.colSubstitution}</th>
                          <th scope="col">{ui.colResult}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ohmsSolution.steps.map((step) => (
                          <tr key={step.id}>
                            <td>
                              <code className="output" dir="ltr">
                                {step.symbolic}
                              </code>
                            </td>
                            <td>{step.role === 'primary' ? ui.rolePrimary : ui.roleCheck}</td>
                            <td>
                              <code className="output" dir="ltr">
                                {step.substituted}
                              </code>
                            </td>
                            <td>
                              <code className="output" dir="ltr">
                                {step.resultText}
                              </code>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="actions">
                  <Copy text={ohmsSummary} common={common}>
                    {ui.summaryCopyLabel}
                  </Copy>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'led' && (
        <div className="split">
          <div className="stack">
            <h2>{ui.ledInputsHeading}</h2>
            <label>
              {ui.ledSupplyLabel}
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min={0}
                max={1000}
                dir="ltr"
                value={ledSupply}
                onChange={(e) => setLedSupply(e.target.value)}
              />
            </label>
            <div className="stack">
              <span className="meta">{ui.ledSupplyPresets}</span>
              <div className="actions">
                {LED_SUPPLY_PRESETS.map((v) => (
                  <button
                    key={v}
                    type="button"
                    className={ledSupply === v ? 'btn primary' : 'btn'}
                    dir="ltr"
                    onClick={() => setLedSupply(v)}
                  >
                    {v} V
                  </button>
                ))}
              </div>
            </div>

            <div className="pair">
              <label>
                {ui.ledVfLabel}
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min={0}
                  max={200}
                  dir="ltr"
                  value={ledVf}
                  onChange={(e) => setLedVf(e.target.value)}
                />
              </label>
              <label>
                {ui.ledIfLabel}
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min={0}
                  max={10000}
                  dir="ltr"
                  value={ledIf}
                  onChange={(e) => setLedIf(e.target.value)}
                />
              </label>
            </div>

            <div className="stack">
              <span className="meta">{ui.ledColorPresets}</span>
              <div className="actions">
                {LED_COLOR_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={ledVf === preset.vf ? 'btn primary' : 'btn'}
                    onClick={() => setLedVf(preset.vf)}
                  >
                    {ui[preset.labelKey]}
                  </button>
                ))}
              </div>
            </div>

            <label>
              {ui.ledCountLabel}
              <input
                type="number"
                inputMode="numeric"
                step={1}
                min={1}
                max={MAX_LED_COUNT}
                dir="ltr"
                value={ledCount}
                onChange={(e) => setLedCount(e.target.value)}
              />
            </label>

            {ledSolution && (
              <p className="meta">
                {fillTemplate(ui.ledMaxHint, {
                  vs: `${formatCleanNumber(ledSolution.supplyVoltage, 2)} V`,
                  max: String(ledSolution.maxLedsInSeries),
                })}
              </p>
            )}
          </div>

          <div className="stack panel">
            <h2>{ui.resultHeading}</h2>
            {ledError || !ledSolution ? (
              <p role="alert">{ledError || ui.errorInvalidNumber}</p>
            ) : (
              <div className="stack" aria-live="polite">
                {ledSolution.safetyLevel === 'dangerDc' && (
                  <p role="alert">
                    {fillTemplate(ui.safetyDangerDc, {
                      voltage: formatQuantity(ledSolution.supplyVoltage, 'V', 2).display,
                    })}
                  </p>
                )}
                {ledSolution.safetyLevel === 'cautionAc' && (
                  <p role="alert">
                    {fillTemplate(ui.safetyCautionAc, {
                      voltage: formatQuantity(ledSolution.supplyVoltage, 'V', 2).display,
                    })}
                  </p>
                )}

                <div className="pair">
                  <div>
                    <p className="meta">{ui.ledStatExactR}</p>
                    <span className="stat" dir="ltr" style={{ overflowWrap: 'anywhere' }}>
                      {formatQuantity(ledSolution.exactResistanceOhms, 'Ω', 2).display}
                    </span>
                  </div>
                  <div>
                    <p className="meta">{ui.ledStatE24}</p>
                    <span className="stat" dir="ltr" style={{ overflowWrap: 'anywhere' }}>
                      {formatQuantity(ledSolution.e24Safe.resistanceOhms, 'Ω', 2).display}
                    </span>
                  </div>
                </div>

                <div className="pair">
                  <div>
                    <p className="meta">{ui.ledStatActualI}</p>
                    <span className="stat" dir="ltr" style={{ overflowWrap: 'anywhere' }}>
                      {`${formatCleanNumber(ledSolution.e24Safe.actualCurrentMa, 2)} mA`}
                    </span>
                  </div>
                  <div>
                    <p className="meta">{ui.ledStatPowerR}</p>
                    <span className="stat" dir="ltr" style={{ overflowWrap: 'anywhere' }}>
                      {formatQuantity(ledSolution.e24Safe.actualPowerW, 'W', 3).display}
                    </span>
                  </div>
                </div>

                <p className="meta">
                  {fillTemplate(ui.ledDropLine, {
                    vf: `${formatCleanNumber(ledSolution.totalVf, 2)} V`,
                    vr: `${formatCleanNumber(ledSolution.resistorVoltage, 2)} V`,
                    eff: formatRatioPercent(lang, ledSolution.efficiencyRatio),
                  })}
                </p>

                <div className="stack">
                  <span className="meta">{ui.ledDiagramLabel}</span>
                  <LedCircuitSvg
                    vsText={`${formatCleanNumber(ledSolution.supplyVoltage, 2)} V`}
                    rText={formatQuantity(ledSolution.e24Safe.resistanceOhms, 'Ω', 2).display}
                    ledCount={ledSolution.ledCount}
                    ariaLabel={fillTemplate(ui.ledDiagramAlt, {
                      vs: `${formatCleanNumber(ledSolution.supplyVoltage, 2)} V`,
                      r: formatQuantity(ledSolution.e24Safe.resistanceOhms, 'Ω', 2).display,
                      count: String(ledSolution.ledCount),
                      vf: `${formatCleanNumber(ledSolution.totalVf, 2)} V`,
                      current: `${formatCleanNumber(ledSolution.e24Safe.actualCurrentMa, 2)} mA`,
                    })}
                  />
                </div>

                <div className="stack">
                  <h3>{ui.ledTableHeading}</h3>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th scope="col">{ui.colSeries}</th>
                          <th scope="col">{ui.colValue}</th>
                          <th scope="col">{ui.colActualI}</th>
                          <th scope="col">{ui.colPower}</th>
                          <th scope="col">{ui.colRating}</th>
                          <th scope="col">{ui.colDiff}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ledRows.map(({ key, rec }) => (
                          <tr key={key}>
                            <th scope="row">{ui[key]}</th>
                            <td>
                              <code className="output" dir="ltr">
                                {formatQuantity(rec.resistanceOhms, 'Ω', 2).display}
                              </code>
                            </td>
                            <td>
                              <code className="output" dir="ltr">
                                {formatCleanNumber(rec.actualCurrentMa, 2)} mA
                              </code>
                            </td>
                            <td>
                              <code className="output" dir="ltr">
                                {formatQuantity(rec.actualPowerW, 'W', 3).display}
                              </code>
                            </td>
                            <td dir="ltr">
                              {rec.wattageExceedsStandard
                                ? `≥ ${formatQuantity(rec.deratedPowerW, 'W', 2).display}`
                                : `≥ ${formatWattageLabel(rec.recommendedWattage)}`}
                            </td>
                            <td>
                              <code className="output" dir="ltr">
                                {formatSignedPercent(lang, rec.errorFromExactRatio)}
                              </code>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="actions">
                  <Copy text={ledSummary} common={common}>
                    {ui.summaryCopyLabel}
                  </Copy>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'network' && (
        <div className="split">
          <div className="stack">
            <h2>{ui.netInputsHeading}</h2>
            <label>
              {ui.netInputLabel}
              <textarea
                rows={4}
                dir="ltr"
                value={networkRaw}
                placeholder={ui.netInputPlaceholder}
                onChange={(e) => setNetworkRaw(e.target.value)}
              />
              <span className="meta">{ui.netInputHint}</span>
            </label>

            <div className="stack">
              <span className="meta">{ui.netPresetsLabel}</span>
              <div className="actions">
                {NETWORK_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className="btn"
                    dir="ltr"
                    onClick={() => setNetworkRaw(preset.raw)}
                  >
                    {ui[preset.labelKey]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="stack panel">
            <h2>{ui.resultHeading}</h2>
            {networkError || !networkSolution ? (
              <p role="alert">{networkError || ui.errorInvalidResistorValue}</p>
            ) : (
              <div className="stack" aria-live="polite">
                <div className="pair">
                  <div>
                    <p className="meta">{ui.netStatSeries}</p>
                    <span className="stat" dir="ltr" style={{ overflowWrap: 'anywhere' }}>
                      {formatQuantity(networkSolution.seriesOhms, 'Ω', 3).display}
                    </span>
                  </div>
                  <div>
                    <p className="meta">{ui.netStatParallel}</p>
                    <span className="stat" dir="ltr" style={{ overflowWrap: 'anywhere' }}>
                      {formatQuantity(networkSolution.parallelOhms, 'Ω', 3).display}
                    </span>
                  </div>
                </div>

                <div className="pair">
                  <div>
                    <p className="meta">{ui.netStatSeriesE24}</p>
                    <span className="stat" dir="ltr" style={{ overflowWrap: 'anywhere' }}>
                      {formatQuantity(networkSolution.seriesE24.nearest, 'Ω', 2).display}
                    </span>
                    <p className="meta" dir="ltr">
                      {formatSignedPercent(lang, networkSolution.seriesE24.nearestErrorRatio)}
                    </p>
                  </div>
                  <div>
                    <p className="meta">{ui.netStatParallelE24}</p>
                    <span className="stat" dir="ltr" style={{ overflowWrap: 'anywhere' }}>
                      {formatQuantity(networkSolution.parallelE24.nearest, 'Ω', 2).display}
                    </span>
                    <p className="meta" dir="ltr">
                      {formatSignedPercent(lang, networkSolution.parallelE24.nearestErrorRatio)}
                    </p>
                  </div>
                </div>

                <p className="meta">
                  {fillTemplate(ui.netConductanceLine, {
                    gp: formatQuantity(networkSolution.parallelConductanceS, 'S', 3).display,
                    gs: formatQuantity(networkSolution.seriesConductanceS, 'S', 3).display,
                  })}
                </p>
                <p className="meta">
                  {fillTemplate(ui.netStandardLine, {
                    se12: formatQuantity(networkSolution.seriesE12.nearest, 'Ω', 2).display,
                    se12Diff: formatSignedPercent(lang, networkSolution.seriesE12.nearestErrorRatio),
                    pe12: formatQuantity(networkSolution.parallelE12.nearest, 'Ω', 2).display,
                    pe12Diff: formatSignedPercent(lang, networkSolution.parallelE12.nearestErrorRatio),
                  })}
                </p>

                <div className="stack">
                  <span className="meta">{ui.netDiagramLabel}</span>
                  <NetworkDiagramsSvg
                    labels={networkSolution.resistors.map((b) =>
                      formatQuantity(b.ohms, 'Ω', 2).display.replace(/\s+/g, ''),
                    )}
                    moreText={fillTemplate(ui.netMoreResistors, {
                      n: String(Math.max(0, networkSolution.resistors.length - 4)),
                    })}
                    seriesTitle={ui.netDiagramSeries}
                    parallelTitle={ui.netDiagramParallel}
                    seriesAria={fillTemplate(ui.netDiagramSeriesAlt, {
                      count: String(networkSolution.resistors.length),
                      req: formatQuantity(networkSolution.seriesOhms, 'Ω', 3).display,
                    })}
                    parallelAria={fillTemplate(ui.netDiagramParallelAlt, {
                      count: String(networkSolution.resistors.length),
                      req: formatQuantity(networkSolution.parallelOhms, 'Ω', 3).display,
                    })}
                  />
                </div>

                <div className="stack">
                  <h3>{ui.netTableHeading}</h3>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th scope="col">{ui.colIndex}</th>
                          <th scope="col">{ui.colResistor}</th>
                          <th scope="col">{ui.colVShare}</th>
                          <th scope="col">{ui.colIShare}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {networkSolution.resistors.map((branch) => (
                          <tr key={branch.index}>
                            <td>
                              <code className="output" dir="ltr">
                                R{branch.index}
                              </code>
                            </td>
                            <td>
                              <code className="output" dir="ltr">
                                {formatQuantity(branch.ohms, 'Ω', 3).display}
                              </code>
                            </td>
                            <td>
                              <code className="output" dir="ltr">
                                {formatRatioPercent(lang, branch.seriesVoltageShare)}
                              </code>
                            </td>
                            <td>
                              <code className="output" dir="ltr">
                                {formatRatioPercent(lang, branch.parallelCurrentShare)}
                              </code>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="actions">
                  <Copy text={networkSummary} common={common}>
                    {ui.summaryCopyLabel}
                  </Copy>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
