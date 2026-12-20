import { useState } from 'react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  applyStylePreset,
  bomItemLabel,
  buildFenceCsv,
  buildShoppingListText,
  calculateFence,
  convertFenceInputUnits,
  DEFAULT_FENCE_INPUT,
  type BagType,
  type FenceErrorCode,
  type FenceEstimate,
  type FenceInput,
  type FenceStyle,
  type UnitSystem,
} from './fence';

type RunFormState = {
  id: string;
  label: string;
  length: string;
  gates: string;
  gateWidth: string;
  connectedToPrev: boolean;
};

type PricesFormState = {
  post: string;
  rail: string;
  picket: string;
  concreteBag: string;
  gateHardware: string;
  screwBox: string;
};

type FormState = {
  units: UnitSystem;
  style: FenceStyle;
  runs: RunFormState[];
  closedLoop: boolean;
  height: string;
  postSpacing: string;
  railStockLength: string;
  railsPerBay: string;
  picketWidth: string;
  picketSpacing: string;
  includeGatePickets: boolean;
  postWidth: string;
  holeDiameter: string;
  holeDepth: string;
  bagType: BagType;
  wastePct: number;
  prices: PricesFormState;
};

function toFormState(input: FenceInput, runPrefix: string): FormState {
  return {
    units: input.units,
    style: input.style,
    runs: input.runs.map((run, idx) => ({
      id: run.id,
      label: idx === 0 && run.label === 'Run 1' ? `${runPrefix} 1` : run.label,
      length: String(run.length),
      gates: String(run.gates),
      gateWidth: String(run.gateWidth),
      connectedToPrev: run.connectedToPrev,
    })),
    closedLoop: input.closedLoop,
    height: String(input.height),
    postSpacing: String(input.postSpacing),
    railStockLength: String(input.railStockLength),
    railsPerBay: String(input.railsPerBay),
    picketWidth: String(input.picketWidth),
    picketSpacing: String(input.picketSpacing),
    includeGatePickets: input.includeGatePickets,
    postWidth: String(input.postWidth),
    holeDiameter: String(input.holeDiameter),
    holeDepth: String(input.holeDepth),
    bagType: input.bagType,
    wastePct: input.wastePct,
    prices: {
      post: String(input.prices.post),
      rail: String(input.prices.rail),
      picket: String(input.prices.picket),
      concreteBag: String(input.prices.concreteBag),
      gateHardware: String(input.prices.gateHardware),
      screwBox: String(input.prices.screwBox),
    },
  };
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function toFenceInput(form: FormState): FenceInput {
  return {
    units: form.units,
    style: form.style,
    runs: form.runs.map((run) => ({
      id: run.id,
      label: run.label,
      length: parseField(run.length),
      gates: parseField(run.gates),
      gateWidth: parseField(run.gateWidth),
      connectedToPrev: run.connectedToPrev,
    })),
    closedLoop: form.closedLoop,
    height: parseField(form.height),
    postSpacing: parseField(form.postSpacing),
    railStockLength: parseField(form.railStockLength),
    railsPerBay: parseField(form.railsPerBay),
    picketWidth: parseField(form.picketWidth),
    picketSpacing: parseField(form.picketSpacing),
    includeGatePickets: form.includeGatePickets,
    postWidth: parseField(form.postWidth),
    holeDiameter: parseField(form.holeDiameter),
    holeDepth: parseField(form.holeDepth),
    bagType: form.bagType,
    wastePct: form.wastePct,
    prices: {
      post: parseField(form.prices.post),
      rail: parseField(form.prices.rail),
      picket: parseField(form.prices.picket),
      concreteBag: parseField(form.prices.concreteBag),
      gateHardware: parseField(form.prices.gateHardware),
      screwBox: parseField(form.prices.screwBox),
    },
  };
}

function errorMessage(code: FenceErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'noRuns':
      return ui.errorNoRuns;
    case 'invalidRun':
      return ui.errorInvalidRun;
    case 'gateExceedsRun':
      return ui.errorGateExceedsRun;
    case 'invalidDimensions':
      return ui.errorInvalidDimensions;
    case 'invalidPicketSpacing':
      return ui.errorInvalidPicketSpacing;
    case 'holeTooSmall':
      return ui.errorHoleTooSmall;
    case 'invalidWaste':
      return ui.errorInvalidWaste;
    case 'invalidPrice':
      return ui.errorInvalidPrice;
    default:
      return ui.errorInvalidDimensions;
  }
}

function BayPreviewSvg({
  input,
  estimate,
  ui,
}: {
  input: FenceInput;
  estimate: FenceEstimate;
  ui: Record<string, string>;
}) {
  const width = 420;
  const height = 250;
  const smallPerMajor = input.units === 'imperial' ? 12 : 1000;
  const lenUnit = input.units === 'imperial' ? ui.unitFt : ui.unitM;
  const smallUnit = input.units === 'imperial' ? ui.unitIn : ui.unitMm;

  const bayLen = Math.max(1, input.postSpacing);
  const fenceH = Math.max(0.5, input.height);
  const depthMajor = Math.max(0.2, input.holeDepth / smallPerMajor);
  const postWidthMajor = Math.max(0.05, input.postWidth / smallPerMajor);
  const holeDiamMajor = Math.max(postWidthMajor * 1.5, input.holeDiameter / smallPerMajor);

  const totalVertical = fenceH + depthMajor;
  const drawLeft = 58;
  const drawRight = 352;
  const drawTop = 28;
  const drawBottom = 212;
  const availW = drawRight - drawLeft;
  const availH = drawBottom - drawTop;

  // Use balanced scale so bay width & height stay clearly legible
  const scaleX = availW / (bayLen + holeDiamMajor);
  const scaleY = availH / totalVertical;
  const scale = Math.min(scaleX * 1.15, scaleY);

  const pxBay = Math.min(availW - 44, Math.max(150, bayLen * scale));
  const pxFenceH = Math.max(66, Math.min(126, (fenceH / totalVertical) * availH));
  const pxDepth = Math.max(38, Math.min(82, (depthMajor / totalVertical) * availH));

  const centerX = (drawLeft + drawRight) / 2;
  const post1X = centerX - pxBay / 2;
  const post2X = centerX + pxBay / 2;
  const gradeY = drawTop + 14 + pxFenceH;
  const topY = gradeY - pxFenceH;
  const holeBottomY = gradeY + pxDepth;

  const pxPostW = Math.max(7, Math.min(16, (postWidthMajor / bayLen) * pxBay * 1.4));
  const pxHoleW = Math.max(pxPostW + 12, Math.min(44, (holeDiamMajor / bayLen) * pxBay * 1.45));

  // Horizontal rails positions
  const railCount = Math.max(1, Math.min(8, Math.round(input.railsPerBay)));
  const railH = 7;
  const railYs: number[] = [];
  if (railCount === 1) {
    railYs.push(topY + pxFenceH * 0.5 - railH / 2);
  } else {
    const padTop = input.style === 'split-rail' ? pxFenceH * 0.14 : pxFenceH * 0.14;
    const padBottom = input.style === 'split-rail' ? pxFenceH * 0.2 : pxFenceH * 0.12;
    const spanY = pxFenceH - padTop - padBottom - railH;
    for (let i = 0; i < railCount; i += 1) {
      railYs.push(topY + padTop + (spanY * i) / (railCount - 1));
    }
  }

  // Pickets geometry across bay (clipped to span between post outer faces)
  const pickets: { x: number; w: number; alt: boolean }[] = [];
  if (input.style !== 'split-rail' && estimate.picketEffectivePitch > 0) {
    const innerStart = post1X + pxPostW / 2;
    const innerEnd = post2X - pxPostW / 2;
    const innerSpanPx = innerEnd - innerStart;
    const baySmall = bayLen * smallPerMajor;
    const pxPerSmall = innerSpanPx / baySmall;
    const picketW = Math.max(3, input.picketWidth * pxPerSmall);
    const pitchPx = Math.max(4, estimate.picketEffectivePitch * pxPerSmall);
    const maxPickets = 80;

    let idx = 0;
    for (let x = innerStart; x < innerEnd - 0.5 && idx < maxPickets; x += pitchPx) {
      const clampedW = Math.min(picketW, innerEnd - x);
      if (clampedW > 0.5) {
        pickets.push({ x, w: clampedW, alt: idx % 2 === 1 });
      }
      idx += 1;
    }
  }

  const fenceDimX = post2X + pxHoleW / 2 + 18;
  const depthDimX = fenceDimX;

  return (
    <div dir="ltr" style={{ width: '100%', overflow: 'hidden' }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={ui.previewAria}
        style={{
          display: 'block',
          width: '100%',
          maxWidth: '460px',
          height: 'auto',
          margin: '0 auto',
          color: 'inherit',
        }}
      >
        {/* Below-grade earth strip */}
        <rect
          x={14}
          y={gradeY}
          width={width - 28}
          height={holeBottomY - gradeY + 20}
          rx={6}
          fill="currentColor"
          fillOpacity={0.07}
        />

        {/* Grade line */}
        <line
          x1={14}
          y1={gradeY}
          x2={width - 14}
          y2={gradeY}
          stroke="currentColor"
          strokeOpacity={0.45}
          strokeWidth={1.5}
          strokeDasharray="6 4"
        />
        <text
          x={18}
          y={gradeY - 5}
          fill="currentColor"
          fillOpacity={0.72}
          fontSize={10}
          fontWeight={600}
        >
          {ui.previewGrade}
        </text>

        {/* Concrete footings */}
        {[post1X, post2X].map((px, i) => (
          <g key={`footing-${i}`}>
            <rect
              x={px - pxHoleW / 2}
              y={gradeY}
              width={pxHoleW}
              height={pxDepth}
              rx={3}
              fill="#64748b"
              fillOpacity={0.4}
              stroke="#475569"
              strokeWidth={1.2}
            />
          </g>
        ))}

        {/* Horizontal rails (behind pickets) */}
        {railYs.map((ry, i) => (
          <rect
            key={`rail-${i}`}
            x={post1X}
            y={ry}
            width={pxBay}
            height={railH}
            fill="#b45309"
            fillOpacity={input.style === 'split-rail' ? 0.85 : 0.45}
            stroke="#92400e"
            strokeWidth={0.9}
          />
        ))}

        {/* Fence pickets */}
        {pickets.map((p, i) => {
          const ear = input.style === 'classic-picket' ? Math.min(4, p.w * 0.45) : Math.min(2.5, p.w * 0.25);
          const pts =
            input.style === 'classic-picket'
              ? `${p.x},${topY + ear} ${p.x + p.w / 2},${topY} ${p.x + p.w},${topY + ear} ${p.x + p.w},${gradeY - 3} ${p.x},${gradeY - 3}`
              : `${p.x},${topY + ear} ${p.x + ear},${topY} ${p.x + p.w - ear},${topY} ${p.x + p.w},${topY + ear} ${p.x + p.w},${gradeY - 3} ${p.x},${gradeY - 3}`;

          const isBoardOverlap = input.style === 'board-on-board';
          const fill = isBoardOverlap ? (p.alt ? '#d97706' : '#b45309') : '#c2813f';
          const fillOpacity = isBoardOverlap ? (p.alt ? 0.72 : 0.88) : 0.74;

          return (
            <polygon
              key={`picket-${i}`}
              points={pts}
              fill={fill}
              fillOpacity={fillOpacity}
              stroke="#78350f"
              strokeWidth={0.65}
            />
          );
        })}

        {/* Vertical posts (drawn foreground below grade so footing cutaway is legible) */}
        {[post1X, post2X].map((px, i) => (
          <rect
            key={`post-${i}`}
            x={px - pxPostW / 2}
            y={topY - 2}
            width={pxPostW}
            height={holeBottomY - topY + 2}
            rx={1.5}
            fill="#92400e"
            fillOpacity={0.92}
            stroke="#451a03"
            strokeWidth={1}
          />
        ))}

        {/* Dashed rail visibility cue behind pickets */}
        {input.style !== 'split-rail' &&
          railYs.map((ry, i) => (
            <line
              key={`rail-cue-${i}`}
              x1={post1X + pxPostW / 2}
              y1={ry + railH / 2}
              x2={post2X - pxPostW / 2}
              y2={ry + railH / 2}
              stroke="currentColor"
              strokeOpacity={0.4}
              strokeWidth={0.9}
              strokeDasharray="3 3"
            />
          ))}

        {/* Top bay spacing dimension */}
        <line
          x1={post1X}
          y1={topY - 14}
          x2={post2X}
          y2={topY - 14}
          stroke="currentColor"
          strokeOpacity={0.7}
          strokeWidth={1.1}
        />
        <line x1={post1X} y1={topY - 19} x2={post1X} y2={topY - 9} stroke="currentColor" strokeOpacity={0.7} strokeWidth={1.1} />
        <line x1={post2X} y1={topY - 19} x2={post2X} y2={topY - 9} stroke="currentColor" strokeOpacity={0.7} strokeWidth={1.1} />
        <text
          x={centerX}
          y={topY - 19}
          textAnchor="middle"
          fill="currentColor"
          fontSize={10.5}
          fontWeight={600}
        >
          {`${input.postSpacing} ${lenUnit} ${ui.previewSpanTag} · ${railCount} ${ui.previewRailsTag}`}
        </text>

        {/* Right fence height dimension */}
        <line
          x1={fenceDimX}
          y1={topY}
          x2={fenceDimX}
          y2={gradeY}
          stroke="currentColor"
          strokeOpacity={0.7}
          strokeWidth={1.1}
        />
        <line x1={fenceDimX - 4} y1={topY} x2={fenceDimX + 4} y2={topY} stroke="currentColor" strokeOpacity={0.7} strokeWidth={1.1} />
        <line x1={fenceDimX - 4} y1={gradeY} x2={fenceDimX + 4} y2={gradeY} stroke="currentColor" strokeOpacity={0.7} strokeWidth={1.1} />
        <text
          x={fenceDimX + 7}
          y={(topY + gradeY) / 2 + 4}
          fill="currentColor"
          fontSize={10.5}
          fontWeight={600}
        >
          {`${input.height} ${lenUnit}`}
        </text>

        {/* Right hole depth dimension */}
        <line
          x1={depthDimX}
          y1={gradeY}
          x2={depthDimX}
          y2={holeBottomY}
          stroke="currentColor"
          strokeOpacity={0.7}
          strokeWidth={1.1}
        />
        <line x1={depthDimX - 4} y1={holeBottomY} x2={depthDimX + 4} y2={holeBottomY} stroke="currentColor" strokeOpacity={0.7} strokeWidth={1.1} />
        <text
          x={depthDimX + 7}
          y={(gradeY + holeBottomY) / 2 + 4}
          fill="currentColor"
          fontSize={10}
          fillOpacity={0.85}
        >
          {`${input.holeDepth} ${smallUnit}`}
        </text>

        {/* Hole diameter callout under left footing */}
        <line
          x1={post1X - pxHoleW / 2}
          y1={holeBottomY + 8}
          x2={post1X + pxHoleW / 2}
          y2={holeBottomY + 8}
          stroke="currentColor"
          strokeOpacity={0.65}
          strokeWidth={1}
        />
        <text
          x={post1X}
          y={holeBottomY + 20}
          textAnchor="middle"
          fill="currentColor"
          fontSize={10}
          fillOpacity={0.82}
        >
          {`Ø ${input.holeDiameter} ${smallUnit}`}
        </text>

        {/* Post width callout under right footing */}
        <text
          x={post2X}
          y={holeBottomY + 20}
          textAnchor="middle"
          fill="currentColor"
          fontSize={10}
          fillOpacity={0.82}
        >
          {`${input.postWidth}×${input.postWidth} ${smallUnit}`}
        </text>
      </svg>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() =>
    toFormState(DEFAULT_FENCE_INPUT, ui.runDefaultPrefix),
  );

  const parsedInput = toFenceInput(form);
  const result = calculateFence(parsedInput);
  const estimate = result.ok ? result.value : null;

  const lenUnit = form.units === 'imperial' ? ui.unitFt : ui.unitM;
  const smallUnit = form.units === 'imperial' ? ui.unitIn : ui.unitMm;
  const volUnit = form.units === 'imperial' ? ui.unitCuFt : ui.unitCuM;

  const fmtInt = (n: number) => formatNumber(lang, n, { maximumFractionDigits: 0 });
  const fmtMoney = (n: number) =>
    formatNumber(lang, n, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtDec = (n: number, digits: number = 2) =>
    formatNumber(lang, n, { minimumFractionDigits: digits, maximumFractionDigits: digits });

  const switchUnits = (nextUnits: UnitSystem) => {
    if (form.units === nextUnits) return;
    const current = toFenceInput(form);
    const hasInvalid =
      !Number.isFinite(current.height) ||
      !Number.isFinite(current.postSpacing) ||
      current.runs.some((r) => !Number.isFinite(r.length));
    if (hasInvalid) {
      setForm((prev) => ({
        ...prev,
        units: nextUnits,
        bagType: nextUnits === 'metric' ? '25kg' : '80lb',
      }));
      return;
    }
    const converted = convertFenceInputUnits(current, nextUnits);
    setForm(toFormState(converted, ui.runDefaultPrefix));
  };

  const selectStyle = (style: FenceStyle) => {
    const current = toFenceInput(form);
    const safeInput: FenceInput = {
      ...current,
      height: Number.isFinite(current.height) ? current.height : DEFAULT_FENCE_INPUT.height,
      railsPerBay: Number.isFinite(current.railsPerBay)
        ? current.railsPerBay
        : DEFAULT_FENCE_INPUT.railsPerBay,
      picketWidth: Number.isFinite(current.picketWidth)
        ? current.picketWidth
        : DEFAULT_FENCE_INPUT.picketWidth,
      picketSpacing: Number.isFinite(current.picketSpacing)
        ? current.picketSpacing
        : DEFAULT_FENCE_INPUT.picketSpacing,
      holeDepth: Number.isFinite(current.holeDepth)
        ? current.holeDepth
        : DEFAULT_FENCE_INPUT.holeDepth,
    };
    const updated = applyStylePreset(safeInput, style);
    setForm((prev) => ({
      ...prev,
      style,
      height: String(updated.height),
      railsPerBay: String(updated.railsPerBay),
      picketWidth: String(updated.picketWidth),
      picketSpacing: String(updated.picketSpacing),
      holeDepth: String(updated.holeDepth),
    }));
  };

  const addRun = () => {
    setForm((prev) => {
      const nextNum = prev.runs.length + 1;
      const defaultLen = prev.units === 'imperial' ? '40' : '12';
      const defaultGateW = prev.units === 'imperial' ? '4' : '1.2';
      return {
        ...prev,
        runs: [
          ...prev.runs,
          {
            id: `run-${Date.now()}-${nextNum}`,
            label: `${ui.runDefaultPrefix} ${nextNum}`,
            length: defaultLen,
            gates: '0',
            gateWidth: defaultGateW,
            connectedToPrev: true,
          },
        ],
      };
    });
  };

  const removeRun = (id: string) => {
    setForm((prev) => {
      if (prev.runs.length <= 1) return prev;
      const nextRuns = prev.runs.filter((r) => r.id !== id);
      return {
        ...prev,
        runs: nextRuns.map((r, i) => (i === 0 ? { ...r, connectedToPrev: false } : r)),
        closedLoop: nextRuns.length < 2 ? false : prev.closedLoop,
      };
    });
  };

  const updateRun = (
    id: string,
    patch: Partial<Pick<RunFormState, 'label' | 'length' | 'gates' | 'gateWidth' | 'connectedToPrev'>>,
  ) => {
    setForm((prev) => ({
      ...prev,
      runs: prev.runs.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  };

  const updatePrice = (key: keyof PricesFormState, value: string) => {
    setForm((prev) => ({
      ...prev,
      prices: { ...prev.prices, [key]: value },
    }));
  };

  const resetDefaults = () => {
    setForm(toFormState(DEFAULT_FENCE_INPUT, ui.runDefaultPrefix));
  };

  const csv = estimate ? buildFenceCsv(estimate, ui) : '';
  const shoppingList = estimate ? buildShoppingListText(estimate, ui) : '';

  const styleOptions: { id: FenceStyle; label: string }[] = [
    { id: 'privacy', label: ui.stylePrivacy },
    { id: 'semi-privacy', label: ui.styleSemiPrivacy },
    { id: 'classic-picket', label: ui.styleClassicPicket },
    { id: 'board-on-board', label: ui.styleBoardOnBoard },
    { id: 'split-rail', label: ui.styleSplitRail },
  ];

  const bagOptions: { id: BagType; label: string }[] =
    form.units === 'imperial'
      ? [
          { id: '80lb', label: ui.bag80lb },
          { id: '60lb', label: ui.bag60lb },
        ]
      : [
          { id: '25kg', label: ui.bag25kg },
          { id: '20kg', label: ui.bag20kg },
        ];

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.sectionProject}</h2>

        <div className="stack">
          <span>{ui.unitsLabel}</span>
          <div className="actions" role="group" aria-label={ui.unitsLabel}>
            <button
              type="button"
              className="btn"
              aria-pressed={form.units === 'imperial'}
              onClick={() => switchUnits('imperial')}
            >
              {ui.unitsImperial}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={form.units === 'metric'}
              onClick={() => switchUnits('metric')}
            >
              {ui.unitsMetric}
            </button>
          </div>
        </div>

        <div className="stack">
          <span>{ui.styleLabel}</span>
          <div className="actions" role="group" aria-label={ui.styleLabel}>
            {styleOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className="btn"
                aria-pressed={form.style === opt.id}
                onClick={() => selectStyle(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <h3>{ui.runsHeading}</h3>
        <div className="stack">
          {form.runs.map((run, idx) => (
            <div key={run.id} className="panel stack">
              <div className="row">
                <label style={{ flex: 1, minWidth: '120px' }}>
                  {ui.runLabelField}
                  <input
                    type="text"
                    maxLength={40}
                    value={run.label}
                    onChange={(e) => updateRun(run.id, { label: e.target.value })}
                  />
                </label>
                {form.runs.length > 1 && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => removeRun(run.id)}
                  >
                    {ui.removeRun}
                  </button>
                )}
              </div>

              <div className="pair">
                <label>
                  {`${ui.runLengthField} (${lenUnit})`}
                  <input
                    type="number"
                    min={0.1}
                    max={50000}
                    step="any"
                    value={run.length}
                    onChange={(e) => updateRun(run.id, { length: e.target.value })}
                  />
                </label>
                <label>
                  {ui.runGatesField}
                  <input
                    type="number"
                    min={0}
                    max={50}
                    step={1}
                    value={run.gates}
                    onChange={(e) => updateRun(run.id, { gates: e.target.value })}
                  />
                </label>
              </div>

              <label>
                {`${ui.runGateWidthField} (${lenUnit})`}
                <input
                  type="number"
                  min={0}
                  max={500}
                  step="any"
                  value={run.gateWidth}
                  onChange={(e) => updateRun(run.id, { gateWidth: e.target.value })}
                />
              </label>

              {idx > 0 && (
                <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
                  <input
                    type="checkbox"
                    checked={run.connectedToPrev}
                    onChange={(e) => updateRun(run.id, { connectedToPrev: e.target.checked })}
                  />
                  <span>{ui.runConnectedLabel}</span>
                </label>
              )}
            </div>
          ))}

          <div className="actions">
            <button type="button" className="btn" onClick={addRun}>
              {ui.addRun}
            </button>
          </div>

          {form.runs.length >= 2 && (
            <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
              <input
                type="checkbox"
                checked={form.closedLoop}
                onChange={(e) => setForm((prev) => ({ ...prev, closedLoop: e.target.checked }))}
              />
              <span>{ui.closedLoopLabel}</span>
            </label>
          )}
        </div>

        <h3>{ui.dimensionsHeading}</h3>
        <div className="pair">
          <label>
            {`${ui.heightLabel} (${lenUnit})`}
            <input
              type="number"
              min={0.5}
              max={100}
              step="any"
              value={form.height}
              onChange={(e) => setForm((prev) => ({ ...prev, height: e.target.value }))}
            />
          </label>
          <label>
            {`${ui.postSpacingLabel} (${lenUnit})`}
            <input
              type="number"
              min={0.5}
              max={100}
              step="any"
              value={form.postSpacing}
              onChange={(e) => setForm((prev) => ({ ...prev, postSpacing: e.target.value }))}
            />
          </label>
        </div>

        <div className="pair">
          <label>
            {`${ui.railStockLengthLabel} (${lenUnit})`}
            <input
              type="number"
              min={0.5}
              max={100}
              step="any"
              value={form.railStockLength}
              onChange={(e) => setForm((prev) => ({ ...prev, railStockLength: e.target.value }))}
            />
          </label>
          <label>
            {ui.railsPerBayLabel}
            <input
              type="number"
              min={1}
              max={8}
              step={1}
              value={form.railsPerBay}
              onChange={(e) => setForm((prev) => ({ ...prev, railsPerBay: e.target.value }))}
            />
          </label>
        </div>

        {form.style === 'split-rail' ? (
          <p className="meta">{ui.splitRailNote}</p>
        ) : (
          <>
            <div className="pair">
              <label>
                {`${ui.picketWidthLabel} (${smallUnit})`}
                <input
                  type="number"
                  min={0.1}
                  max={1000}
                  step="any"
                  value={form.picketWidth}
                  onChange={(e) => setForm((prev) => ({ ...prev, picketWidth: e.target.value }))}
                />
              </label>
              <label>
                {`${form.style === 'board-on-board' ? ui.picketOverlapLabel : ui.picketGapLabel} (${smallUnit})`}
                <input
                  type="number"
                  min={0}
                  max={1000}
                  step="any"
                  value={form.picketSpacing}
                  onChange={(e) => setForm((prev) => ({ ...prev, picketSpacing: e.target.value }))}
                />
              </label>
            </div>
            <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
              <input
                type="checkbox"
                checked={form.includeGatePickets}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, includeGatePickets: e.target.checked }))
                }
              />
              <span>{ui.includeGatePicketsLabel}</span>
            </label>
          </>
        )}

        <h3>{ui.footingHeading}</h3>
        <div className="pair">
          <label>
            {`${ui.postWidthLabel} (${smallUnit})`}
            <input
              type="number"
              min={0.5}
              max={1000}
              step="any"
              value={form.postWidth}
              onChange={(e) => setForm((prev) => ({ ...prev, postWidth: e.target.value }))}
            />
          </label>
          <label>
            {`${ui.holeDiameterLabel} (${smallUnit})`}
            <input
              type="number"
              min={1}
              max={2000}
              step="any"
              value={form.holeDiameter}
              onChange={(e) => setForm((prev) => ({ ...prev, holeDiameter: e.target.value }))}
            />
          </label>
        </div>

        <div className="pair">
          <label>
            {`${ui.holeDepthLabel} (${smallUnit})`}
            <input
              type="number"
              min={1}
              max={5000}
              step="any"
              value={form.holeDepth}
              onChange={(e) => setForm((prev) => ({ ...prev, holeDepth: e.target.value }))}
            />
          </label>
          <label>
            {ui.bagTypeLabel}
            <select
              value={form.bagType}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, bagType: e.target.value as BagType }))
              }
            >
              {bagOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <Range
          label={ui.wasteLabel}
          value={form.wastePct}
          min={0}
          max={30}
          step={1}
          unit="%"
          onChange={(wastePct) => setForm((prev) => ({ ...prev, wastePct }))}
        />

        <h3>{ui.pricingHeading}</h3>
        <div className="pair">
          <label>
            {ui.pricePost}
            <input
              type="number"
              min={0}
              step="any"
              value={form.prices.post}
              onChange={(e) => updatePrice('post', e.target.value)}
            />
          </label>
          <label>
            {ui.priceRail}
            <input
              type="number"
              min={0}
              step="any"
              value={form.prices.rail}
              onChange={(e) => updatePrice('rail', e.target.value)}
            />
          </label>
        </div>
        <div className="pair">
          <label>
            {ui.pricePicket}
            <input
              type="number"
              min={0}
              step="any"
              value={form.prices.picket}
              onChange={(e) => updatePrice('picket', e.target.value)}
            />
          </label>
          <label>
            {ui.priceConcreteBag}
            <input
              type="number"
              min={0}
              step="any"
              value={form.prices.concreteBag}
              onChange={(e) => updatePrice('concreteBag', e.target.value)}
            />
          </label>
        </div>
        <div className="pair">
          <label>
            {ui.priceGateHardware}
            <input
              type="number"
              min={0}
              step="any"
              value={form.prices.gateHardware}
              onChange={(e) => updatePrice('gateHardware', e.target.value)}
            />
          </label>
          <label>
            {ui.priceScrewBox}
            <input
              type="number"
              min={0}
              step="any"
              value={form.prices.screwBox}
              onChange={(e) => updatePrice('screwBox', e.target.value)}
            />
          </label>
        </div>

        <div className="actions">
          <button type="button" className="btn" onClick={resetDefaults}>
            {ui.resetDefaults}
          </button>
        </div>
      </div>

      <div className="panel stack">
        <h2>{ui.summaryTitle}</h2>

        {!result.ok ? (
          <p role="alert">{errorMessage(result.error, ui)}</p>
        ) : (
          estimate && (
            <div className="stack" aria-live="polite">
              <div className="pair">
                <div className="stack">
                  <span className="meta">{ui.statPosts}</span>
                  <span className="stat" dir="ltr">
                    {fmtInt(estimate.totalPosts)}
                  </span>
                </div>
                <div className="stack">
                  <span className="meta">{ui.statRails}</span>
                  <span className="stat" dir="ltr">
                    {fmtInt(estimate.orderRails)}
                  </span>
                </div>
                <div className="stack">
                  <span className="meta">{ui.statPickets}</span>
                  <span className="stat" dir="ltr">
                    {fmtInt(estimate.orderPickets)}
                  </span>
                </div>
                <div className="stack">
                  <span className="meta">{ui.statConcrete}</span>
                  <span className="stat" dir="ltr">
                    {`${fmtInt(estimate.concreteBagsOrder)} ${ui.unitBags}`}
                  </span>
                </div>
              </div>

              <div className="stack">
                <span className="meta">{ui.statTotalCost}</span>
                <span className="stat" dir="ltr">
                  {fmtMoney(estimate.totalCost)}
                </span>
              </div>

              <h3>{ui.previewHeading}</h3>
              <BayPreviewSvg input={parsedInput} estimate={estimate} ui={ui} />

              <h3>{ui.postBreakdownHeading}</h3>
              <div className="stack">
                <div className="row">
                  <span>{ui.totalLengthLabel}</span>
                  <strong dir="ltr">{`${fmtDec(estimate.totalGrossLength)} ${lenUnit}`}</strong>
                </div>
                <div className="row">
                  <span>{ui.netSpanLabel}</span>
                  <strong dir="ltr">{`${fmtDec(estimate.totalNetSpan)} ${lenUnit}`}</strong>
                </div>
                <div className="row">
                  <span>{ui.totalBaysLabel}</span>
                  <strong dir="ltr">{`${fmtInt(estimate.totalBays)} ${ui.unitBays}`}</strong>
                </div>
                <div className="row">
                  <span>{ui.linePostsLabel}</span>
                  <strong dir="ltr">{fmtInt(estimate.linePosts)}</strong>
                </div>
                <div className="row">
                  <span>{ui.endCornerPostsLabel}</span>
                  <strong dir="ltr">{fmtInt(estimate.endCornerPosts)}</strong>
                </div>
                <div className="row">
                  <span>{ui.gatePostsLabel}</span>
                  <strong dir="ltr">{fmtInt(estimate.gatePosts)}</strong>
                </div>
                {estimate.sharedCorners > 0 && (
                  <div className="row">
                    <span>{ui.sharedCornersLabel}</span>
                    <strong dir="ltr">{fmtInt(estimate.sharedCorners)}</strong>
                  </div>
                )}
                <div className="row">
                  <span>{ui.recommendedPostLabel}</span>
                  <strong dir="ltr">{`${estimate.recommendedPostLength} ${lenUnit}`}</strong>
                </div>
                <div className="row">
                  <span>{ui.railBracketsLabel}</span>
                  <strong dir="ltr">{fmtInt(estimate.railBrackets)}</strong>
                </div>
                {estimate.style !== 'split-rail' && (
                  <>
                    <div className="row">
                      <span>{ui.picketPitchLabel}</span>
                      <strong dir="ltr">{`${fmtDec(estimate.picketEffectivePitch)} ${smallUnit}`}</strong>
                    </div>
                    <div className="row">
                      <span>{ui.fastenersLabel}</span>
                      <strong dir="ltr">{`${fmtInt(estimate.orderFasteners)} ${ui.unitScrews}`}</strong>
                    </div>
                  </>
                )}
              </div>

              <h3>{ui.concreteHeading}</h3>
              <div className="stack">
                <div className="row">
                  <span>{ui.holeGrossVolLabel}</span>
                  <strong dir="ltr">{`${fmtDec(estimate.holeVolumeMajor, 4)} ${volUnit}`}</strong>
                </div>
                <div className="row">
                  <span>{ui.postDisplacedLabel}</span>
                  <strong dir="ltr">{`−${fmtDec(estimate.postDisplacedMajor, 4)} ${volUnit}`}</strong>
                </div>
                <div className="row">
                  <span>{ui.concretePerHoleLabel}</span>
                  <strong dir="ltr">{`${fmtDec(estimate.concretePerHoleMajor, 4)} ${volUnit}`}</strong>
                </div>
                <div className="row">
                  <span>{ui.bagsPerHoleLabel}</span>
                  <strong dir="ltr">{`${fmtDec(estimate.concreteBagsPerHoleNet, 2)} ${ui.unitBags}`}</strong>
                </div>
                <div className="row">
                  <span>{ui.concreteTotalOrderLabel}</span>
                  <strong dir="ltr">
                    {`${fmtDec(estimate.concreteTotalOrderMajor, 2)} ${volUnit} · ${fmtDec(estimate.concreteTotalCuYd, 3)} ${ui.unitCuYd} · ${fmtDec(estimate.concreteTotalCuM, 3)} ${ui.unitCuM}`}
                  </strong>
                </div>
              </div>

              <h3>{ui.bomHeading}</h3>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.csvItem}</th>
                      <th>{ui.csvNetQty}</th>
                      <th>{ui.csvOrderQty}</th>
                      <th>{ui.csvUnitPrice}</th>
                      <th>{ui.csvSubtotal}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {estimate.bom.map((item) => (
                      <tr key={item.key}>
                        <td>
                          {bomItemLabel(item.key, ui)}
                          {!item.usesWaste && (
                            <span className="meta"> ({ui.exactCountBadge})</span>
                          )}
                        </td>
                        <td dir="ltr">{fmtInt(item.netQty)}</td>
                        <td dir="ltr">
                          <strong>{fmtInt(item.orderQty)}</strong>
                        </td>
                        <td dir="ltr">{fmtMoney(item.unitPrice)}</td>
                        <td dir="ltr">{fmtMoney(item.subtotal)}</td>
                      </tr>
                    ))}
                    <tr>
                      <td colSpan={4}>
                        <strong>{ui.totalCostLabel}</strong>
                      </td>
                      <td dir="ltr">
                        <strong>{fmtMoney(estimate.totalCost)}</strong>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {estimate.runBreakdowns.length > 1 && (
                <>
                  <h3>{ui.runBreakdownHeading}</h3>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>{ui.colRun}</th>
                          <th>{ui.colGross}</th>
                          <th>{ui.colNet}</th>
                          <th>{ui.colBays}</th>
                          <th>{ui.colGates}</th>
                          <th>{ui.colRails}</th>
                          <th>{ui.colPickets}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {estimate.runBreakdowns.map((rb) => (
                          <tr key={rb.id}>
                            <td>{rb.label}</td>
                            <td dir="ltr">{`${fmtDec(rb.grossLength)} ${lenUnit}`}</td>
                            <td dir="ltr">{`${fmtDec(rb.netSpan)} ${lenUnit}`}</td>
                            <td dir="ltr">{fmtInt(rb.bays)}</td>
                            <td dir="ltr">{fmtInt(rb.gates)}</td>
                            <td dir="ltr">{fmtInt(rb.railsNet)}</td>
                            <td dir="ltr">{fmtInt(rb.picketsNet)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              <div className="actions">
                <Copy common={common} text={shoppingList}>
                  {ui.copyShoppingList}
                </Copy>
                <Download
                  common={common}
                  text={'\ufeff' + csv}
                  name="fence-material-estimate.csv"
                  type="text/csv"
                />
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
}
