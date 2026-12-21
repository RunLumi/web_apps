import { useId, useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsExchange,
  IconCalendar,
  IconCircleCheck,
  IconClock,
  IconInfoCircle,
  IconPrinter,
  IconRefresh,
  IconSparkles,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  buildPrintableSummary,
  calculateRoastSchedule,
  convertWeight,
  CUT_ORDER,
  CUT_SPECS,
  DEFAULT_INPUT,
  formatDuration,
  PREP_BOUNDS,
  PRESET_ORDER,
  PRESETS,
  roundWeight,
  timestampToParts,
  validateInput,
  weightBoundsForUnit,
  type BeefDoneness,
  type CutId,
  type DateTimeParts,
  type PresetId,
  type RoastCalculation,
  type RoastInput,
  type StuffingMode,
  type ThawMethod,
  type TimelineBarSegment,
  type TimelineStepId,
  type UnitSystem,
} from './roastMath';

const CUT_LABEL_KEYS: Record<CutId, string> = {
  'whole-turkey': 'cutWholeTurkey',
  'turkey-breast': 'cutTurkeyBreast',
  'prime-rib': 'cutPrimeRib',
  'pork-roast': 'cutPorkRoast',
  'leg-of-lamb': 'cutLegOfLamb',
  'whole-chicken': 'cutWholeChicken',
  'ham-bone-in': 'cutHamBoneIn',
};

const PRESET_LABEL_KEYS: Record<PresetId, string> = {
  'thanksgiving-turkey': 'presetThanksgiving',
  'christmas-prime-rib': 'presetPrimeRib',
  'sunday-roast-chicken': 'presetSundayChicken',
  'easter-bone-in-ham': 'presetEasterHam',
};

const THAW_LABEL_KEYS: Record<ThawMethod, string> = {
  fridge: 'thawFridge',
  'cold-water': 'thawColdWater',
  fresh: 'thawFresh',
};

const STEP_LABEL_KEYS: Record<TimelineStepId, string> = {
  'thaw-start': 'stepThawStart',
  'prep-preheat': 'stepPrepPreheat',
  'oven-in': 'stepOvenIn',
  'temp-check': 'stepTempCheck',
  'remove-rest': 'stepRemoveRest',
  serve: 'stepServe',
};

const SEGMENT_COLORS: Record<'thaw' | 'prep' | 'cook' | 'rest', string> = {
  thaw: '#0284c7',
  prep: '#f59e0b',
  cook: '#dc2626',
  rest: '#16a34a',
};

const SEGMENT_LABEL_KEYS: Record<'thaw' | 'prep' | 'cook' | 'rest', string> = {
  thaw: 'legendThaw',
  prep: 'legendPrep',
  cook: 'legendCook',
  rest: 'legendRest',
};

function formatIsoDateLocalized(lang: AppProps['lang'], isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return isoDate;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 12, 0));
  try {
    return new Intl.DateTimeFormat(getLocale(lang).code, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(d);
  } catch {
    return isoDate;
  }
}

function formatShortDateLocalized(lang: AppProps['lang'], isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return isoDate;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 12, 0));
  try {
    return new Intl.DateTimeFormat(getLocale(lang).code, {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(d);
  } catch {
    return isoDate;
  }
}

function formatClock24(parts: DateTimeParts): string {
  return parts.time24;
}

function formatTempPair(unitSystem: UnitSystem, tempF: number, tempC: number): string {
  return unitSystem === 'imperial' ? `${tempF}°F (${tempC}°C)` : `${tempC}°C (${tempF}°F)`;
}

function formatTempPrimary(unitSystem: UnitSystem, tempF: number, tempC: number): string {
  return unitSystem === 'imperial' ? `${tempF}°F` : `${tempC}°C`;
}

function formatDayOffsetBadge(dayOffset: number, ui: Record<string, string>): string {
  if (dayOffset === 0) return ui.stepDaySame;
  if (dayOffset === -1) return ui.stepDayMinusOne;
  if (dayOffset < -1) return `${Math.abs(dayOffset)} ${ui.stepDayMinusPrefix}`;
  return `${dayOffset} ${ui.stepDayPlusPrefix}`;
}

function TimelineBarSvg({
  segments,
  ariaLabel,
  showProbeMarker,
  probeLeadMinutes,
  cookMidMinutes,
  startClock,
  endClock,
  ui,
  durLabels,
}: {
  segments: TimelineBarSegment[];
  ariaLabel: string;
  showProbeMarker?: boolean;
  probeLeadMinutes?: number;
  cookMidMinutes?: number;
  startClock: string;
  endClock: string;
  ui: Record<string, string>;
  durLabels: { days: string; hours: string; minutes: string };
}) {
  const viewW = 640;
  const viewH = showProbeMarker ? 86 : 66;
  const padX = 12;
  const barW = viewW - padX * 2;
  const barY = showProbeMarker ? 22 : 16;
  const barH = 26;

  let probeX: number | null = null;
  if (showProbeMarker && probeLeadMinutes && cookMidMinutes) {
    const cookSeg = segments.find((s) => s.id === 'cook');
    if (cookSeg && cookMidMinutes > 0) {
      const fracWithinCook = Math.max(0.05, Math.min(0.95, 1 - probeLeadMinutes / cookMidMinutes));
      const pct = cookSeg.startPct + cookSeg.widthPct * fracWithinCook;
      probeX = padX + (pct / 100) * barW;
    }
  }

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      role="img"
      aria-label={ariaLabel}
      style={{
        width: '100%',
        height: 'auto',
        display: 'block',
        direction: 'ltr',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <rect
        x={padX}
        y={barY}
        width={barW}
        height={barH}
        rx={6}
        fill="var(--surface-2, rgba(148, 163, 184, 0.2))"
      />
      {segments.map((seg) => {
        const x = padX + (seg.startPct / 100) * barW;
        const w = Math.max(2, (seg.widthPct / 100) * barW);
        const label = formatDuration(seg.minutes, durLabels);
        const showInnerLabel = w >= 68;
        return (
          <g key={seg.id}>
            <rect
              x={x}
              y={barY}
              width={w}
              height={barH}
              rx={4}
              fill={SEGMENT_COLORS[seg.id]}
              stroke="var(--bg, #ffffff)"
              strokeWidth={1.5}
            />
            {showInnerLabel && (
              <text
                x={x + w / 2}
                y={barY + barH / 2 + 4}
                textAnchor="middle"
                fill="#ffffff"
                fontSize="11"
                fontWeight="600"
              >
                {label}
              </text>
            )}
          </g>
        );
      })}
      {probeX !== null && (
        <g>
          <line
            x1={probeX}
            y1={barY - 6}
            x2={probeX}
            y2={barY + barH + 2}
            stroke="#1e293b"
            strokeWidth={2}
            strokeDasharray="3 2"
          />
          <circle cx={probeX} cy={barY - 7} r={3.5} fill="#1e293b" />
          <text
            x={Math.min(viewW - 44, Math.max(44, probeX))}
            y={12}
            textAnchor="middle"
            fill="currentColor"
            fontSize="10"
            fontWeight="600"
          >
            {ui.legendCheck}
          </text>
        </g>
      )}
      <text
        x={padX}
        y={barY + barH + 17}
        textAnchor="start"
        fill="currentColor"
        fontSize="11"
        opacity="0.78"
      >
        {startClock}
      </text>
      <text
        x={viewW - padX}
        y={barY + barH + 17}
        textAnchor="end"
        fill="currentColor"
        fontSize="11"
        opacity="0.78"
      >
        {endClock}
      </text>
    </svg>
  );
}

function getStepDetail(
  stepId: TimelineStepId,
  input: RoastInput,
  calc: RoastCalculation,
  durLabels: { days: string; hours: string; minutes: string },
  ui: Record<string, string>,
): string {
  switch (stepId) {
    case 'thaw-start':
      return input.thawMethod === 'cold-water'
        ? ui.stepThawStartDetailWater
        : ui.stepThawStartDetailFridge;
    case 'prep-preheat':
      return `${ui.stepPrepPreheatDetail} ${formatTempPair(input.unitSystem, calc.ovenTempF, calc.ovenTempC)}.`;
    case 'oven-in':
      return `${ui.stepOvenInDetail} ${formatDuration(calc.cookLowMinutes, durLabels)} – ${formatDuration(calc.cookHighMinutes, durLabels)}.`;
    case 'temp-check':
      return `${ui.stepTempCheckDetail} ${formatTempPair(input.unitSystem, calc.pullTempF, calc.pullTempC)}.`;
    case 'remove-rest':
      return `${ui.stepRemoveRestDetail} (${formatDuration(calc.restMinutes, durLabels)})`;
    case 'serve':
      return ui.stepServeDetail;
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const cutSelectId = useId();
  const weightInputId = useId();
  const serveDateId = useId();
  const serveTimeId = useId();
  const prepInputId = useId();

  const [activePreset, setActivePreset] = useState<PresetId>('thanksgiving-turkey');
  const [input, setInput] = useState<RoastInput>({ ...DEFAULT_INPUT });
  const [weightText, setWeightText] = useState<string>(String(DEFAULT_INPUT.weight));
  const [prepText, setPrepText] = useState<string>(String(DEFAULT_INPUT.prepMinutes));
  const [showWaterChecklist, setShowWaterChecklist] = useState<boolean>(false);

  const durLabels = useMemo(
    () => ({
      days: ui.unitDaysShort,
      hours: ui.unitHoursShort,
      minutes: ui.unitMinutesShort,
    }),
    [ui.unitDaysShort, ui.unitHoursShort, ui.unitMinutesShort],
  );

  const errors = useMemo(() => validateInput(input), [input]);
  const calc = useMemo(() => calculateRoastSchedule(input), [input]);
  const cutSpec = CUT_SPECS[input.cut];
  const bounds = useMemo(
    () => weightBoundsForUnit(input.cut, input.unitSystem),
    [input.cut, input.unitSystem],
  );

  const applyPreset = (presetId: PresetId) => {
    const base = PRESETS[presetId];
    const nextWeight =
      input.unitSystem === base.unitSystem
        ? base.weight
        : convertWeight(base.weight, base.unitSystem, input.unitSystem);
    const nextInput: RoastInput = {
      ...base,
      unitSystem: input.unitSystem,
      weight: nextWeight,
    };
    setActivePreset(presetId);
    setInput(nextInput);
    setWeightText(String(nextWeight));
    setPrepText(String(nextInput.prepMinutes));
  };

  const handleCutChange = (nextCut: CutId) => {
    const spec = CUT_SPECS[nextCut];
    const nextWeight =
      input.unitSystem === 'imperial'
        ? spec.defaultLb
        : roundWeight(convertWeight(spec.defaultLb, 'imperial', 'metric'));
    setInput((prev) => ({
      ...prev,
      cut: nextCut,
      weight: nextWeight,
      prepMinutes: spec.defaultPrepMinutes,
      stuffing: spec.supportsStuffing ? prev.stuffing : 'unstuffed',
    }));
    setWeightText(String(nextWeight));
    setPrepText(String(spec.defaultPrepMinutes));
  };

  const handleUnitToggle = (nextUnit: UnitSystem) => {
    if (nextUnit === input.unitSystem) return;
    const rawCurrent = Number.isFinite(input.weight)
      ? input.weight
      : CUT_SPECS[input.cut].defaultLb;
    const converted = convertWeight(rawCurrent, input.unitSystem, nextUnit);
    setInput((prev) => ({
      ...prev,
      unitSystem: nextUnit,
      weight: converted,
    }));
    setWeightText(String(converted));
  };

  const handleWeightChange = (raw: string) => {
    setWeightText(raw);
    const trimmed = raw.trim();
    const parsed = trimmed === '' ? Number.NaN : Number(trimmed);
    setInput((prev) => ({ ...prev, weight: parsed }));
  };

  const handlePrepChange = (raw: string) => {
    setPrepText(raw);
    const trimmed = raw.trim();
    const parsed = trimmed === '' ? Number.NaN : Number(trimmed);
    setInput((prev) => ({ ...prev, prepMinutes: parsed }));
  };

  const waterChecklist = useMemo(() => {
    if (!calc || input.thawMethod !== 'cold-water' || calc.coldWaterIntervals <= 0) {
      return [];
    }
    const thawStep = calc.steps.find((s) => s.id === 'thaw-start');
    if (!thawStep) return [];
    const rows: { index: number; parts: DateTimeParts; kind: 'start' | 'refill' | 'done' }[] = [];
    for (let i = 0; i <= calc.coldWaterIntervals; i += 1) {
      const ts = thawStep.timestampMs + i * 30 * 60_000;
      const kind = i === 0 ? 'start' : i === calc.coldWaterIntervals ? 'done' : 'refill';
      rows.push({
        index: i + 1,
        parts: timestampToParts(ts),
        kind,
      });
    }
    return rows;
  }, [calc, input.thawMethod]);

  const printableSummary = useMemo(() => {
    if (!calc) return '';
    return buildPrintableSummary(calc, input, {
      heading: ui.summaryHeading,
      cutLine: ui.summaryCut,
      cutName: ui[CUT_LABEL_KEYS[input.cut]],
      weightLine: ui.summaryWeight,
      ovenLine: ui.summaryOven,
      thawMethodLine: ui.summaryThawMethod,
      thawMethodName: ui[THAW_LABEL_KEYS[input.thawMethod]],
      thawDurationLine: ui.summaryThawDuration,
      waterChangeLine: ui.summaryWaterChanges,
      cookRangeLine: ui.summaryCookRange,
      pullTempLine: ui.summaryPullTemp,
      targetTempLine: ui.summaryTargetTemp,
      restLine: ui.summaryRest,
      fridgeHoldLine: ui.summaryFridgeHold,
      scheduleHeading: ui.summaryScheduleHeading,
      stepLabels: {
        'thaw-start': ui.stepThawStart,
        'prep-preheat': ui.stepPrepPreheat,
        'oven-in': ui.stepOvenIn,
        'temp-check': ui.stepTempCheck,
        'remove-rest': ui.stepRemoveRest,
        serve: ui.stepServe,
      },
      disclaimer: ui.disclaimerBody,
      unitLb: ui.unitLb,
      unitKg: ui.unitKg,
      unitHoursShort: ui.unitHoursShort,
      unitMinutesShort: ui.unitMinutesShort,
      unitDaysShort: ui.unitDaysShort,
      waterChangesSuffix: ui.waterChangesSuffix,
      waterRefillsSuffix: ui.waterRefillsSuffix,
      dayLabel: (isoDate) => formatIsoDateLocalized(lang, isoDate),
      formatClock: formatClock24,
    });
  }, [calc, input, lang, ui]);

  const probeSpotText = useMemo(() => {
    if (input.cut === 'whole-turkey' && input.stuffing === 'stuffed') {
      return ui.usdaCheckSpotPoultryStuffed;
    }
    if (cutSpec.usdaCategory === 'poultry') {
      return ui.usdaCheckSpotPoultry;
    }
    return ui.usdaCheckSpotRoast;
  }, [cutSpec.usdaCategory, input.cut, input.stuffing, ui]);

  const unitWeightLabel = input.unitSystem === 'imperial' ? ui.unitLb : ui.unitKg;

  return (
    <div className="stack" dir={dir}>
      <style>{`
        @media print {
          .no-print { display: none !important; }
          .kitchen-print-card {
            border: 1px solid #111827 !important;
            box-shadow: none !important;
            break-inside: avoid;
          }
          body { background: #ffffff !important; color: #111827 !important; }
        }
      `}</style>

      {/* Presets & unit toggle bar */}
      <section className="panel stack no-print">
        <div
          className="row"
          style={{
            flexWrap: 'wrap',
            gap: '0.75rem',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div className="stack" style={{ gap: '0.35rem' }}>
            <span
              className="meta"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <IconSparkles size={15} aria-hidden />
              {ui.presetsLabel}
            </span>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
              {PRESET_ORDER.map((presetId) => (
                <button
                  key={presetId}
                  type="button"
                  className={`btn ${activePreset === presetId ? 'primary' : ''}`}
                  aria-pressed={activePreset === presetId}
                  onClick={() => applyPreset(presetId)}
                >
                  {ui[PRESET_LABEL_KEYS[presetId]]}
                </button>
              ))}
            </div>
          </div>

          <div
            className="actions"
            style={{ flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}
          >
            <div
              role="group"
              aria-label={ui.unitSystemLabel}
              className="actions"
              style={{ gap: '0.3rem', alignItems: 'center' }}
            >
              <IconArrowsExchange size={16} aria-hidden />
              <button
                type="button"
                className={`btn ${input.unitSystem === 'imperial' ? 'primary' : ''}`}
                aria-pressed={input.unitSystem === 'imperial'}
                onClick={() => handleUnitToggle('imperial')}
              >
                {ui.unitImperial}
              </button>
              <button
                type="button"
                className={`btn ${input.unitSystem === 'metric' ? 'primary' : ''}`}
                aria-pressed={input.unitSystem === 'metric'}
                onClick={() => handleUnitToggle('metric')}
              >
                {ui.unitMetric}
              </button>
            </div>
            <button type="button" className="btn" onClick={() => applyPreset(activePreset)}>
              <IconRefresh size={16} aria-hidden />
              {ui.resetDefaults}
            </button>
          </div>
        </div>
      </section>

      {errors.length > 0 && (
        <div className="panel" role="alert" style={{ borderColor: 'var(--bad, #dc2626)' }}>
          <div
            className="row"
            style={{ gap: '0.5rem', justifyContent: 'flex-start', alignItems: 'center' }}
          >
            <IconAlertTriangle size={18} aria-hidden />
            <strong>{ui.fixErrorsTitle}</strong>
          </div>
          <ul style={{ margin: '0.5rem 0 0', paddingInlineStart: '1.25rem' }}>
            {errors.map((errKey) => (
              <li key={errKey}>{ui[errKey]}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Main split workbench */}
      <div className="split">
        {/* Left: Controls */}
        <div className="stack no-print">
          <section className="panel stack">
            <h2
              style={{
                margin: 0,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                fontSize: '1.08rem',
              }}
            >
              <IconAdjustments size={19} aria-hidden />
              {ui.inputsHeading}
            </h2>

            <label htmlFor={cutSelectId} className="stack" style={{ gap: '0.3rem' }}>
              <span>{ui.cutLabel}</span>
              <select
                id={cutSelectId}
                value={input.cut}
                onChange={(e) => handleCutChange(e.target.value as CutId)}
              >
                {CUT_ORDER.map((id) => (
                  <option key={id} value={id}>
                    {ui[CUT_LABEL_KEYS[id]]}
                  </option>
                ))}
              </select>
            </label>

            {cutSpec.supportsStuffing && (
              <div className="stack" style={{ gap: '0.35rem' }}>
                <span className="meta">{ui.stuffingLabel}</span>
                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                  {(['unstuffed', 'stuffed'] as StuffingMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      className={`btn ${input.stuffing === mode ? 'primary' : ''}`}
                      aria-pressed={input.stuffing === mode}
                      onClick={() => setInput((prev) => ({ ...prev, stuffing: mode }))}
                    >
                      {mode === 'unstuffed' ? ui.stuffingUnstuffed : ui.stuffingStuffed}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {cutSpec.supportsDoneness && (
              <div className="stack" style={{ gap: '0.35rem' }}>
                <span className="meta">{ui.donenessLabel}</span>
                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                  {(
                    [
                      ['rare', 'donenessRare'],
                      ['medium-rare', 'donenessMediumRare'],
                      ['medium', 'donenessMedium'],
                    ] as [BeefDoneness, string][]
                  ).map(([level, labelKey]) => (
                    <button
                      key={level}
                      type="button"
                      className={`btn ${input.doneness === level ? 'primary' : ''}`}
                      aria-pressed={input.doneness === level}
                      onClick={() => setInput((prev) => ({ ...prev, doneness: level }))}
                    >
                      {ui[labelKey]}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <label htmlFor={weightInputId} className="stack" style={{ gap: '0.3rem' }}>
              <span>
                {ui.weightLabel} ({unitWeightLabel})
              </span>
              <input
                id={weightInputId}
                type="number"
                inputMode="decimal"
                step={0.1}
                min={bounds.min}
                max={bounds.max}
                value={weightText}
                onChange={(e) => handleWeightChange(e.target.value)}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              />
              <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {ui.weightRangeHint}{' '}
                {formatNumber(lang, bounds.min, { maximumFractionDigits: 1 })}–
                {formatNumber(lang, bounds.max, { maximumFractionDigits: 1 })} {unitWeightLabel}
              </span>
            </label>
          </section>

          <section className="panel stack">
            <h2
              style={{
                margin: 0,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                fontSize: '1.08rem',
              }}
            >
              <IconClock size={19} aria-hidden />
              {ui.thawHeading}
            </h2>
            <div className="stack" style={{ gap: '0.45rem' }}>
              {(
                [
                  ['fridge', 'thawFridge', 'thawFridgeHint'],
                  ['cold-water', 'thawColdWater', 'thawColdWaterHint'],
                  ['fresh', 'thawFresh', 'thawFreshHint'],
                ] as [ThawMethod, string, string][]
              ).map(([method, titleKey, hintKey]) => {
                const selected = input.thawMethod === method;
                return (
                  <button
                    key={method}
                    type="button"
                    className={`btn ${selected ? 'primary' : ''}`}
                    aria-pressed={selected}
                    onClick={() => {
                      setInput((prev) => ({ ...prev, thawMethod: method }));
                      if (method !== 'cold-water') setShowWaterChecklist(false);
                    }}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      textAlign: 'start',
                      gap: '0.15rem',
                      padding: '0.65rem 0.85rem',
                      width: '100%',
                    }}
                  >
                    <strong>{ui[titleKey]}</strong>
                    <span
                      style={{
                        fontSize: '0.82rem',
                        opacity: selected ? 0.92 : 0.78,
                        fontWeight: 400,
                      }}
                    >
                      {ui[hintKey]}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="panel stack">
            <h2
              style={{
                margin: 0,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                fontSize: '1.08rem',
              }}
            >
              <IconCalendar size={19} aria-hidden />
              {ui.serveHeading}
            </h2>

            <div className="pair">
              <label htmlFor={serveDateId} className="stack" style={{ gap: '0.3rem' }}>
                <span>{ui.serveDateLabel}</span>
                <input
                  id={serveDateId}
                  type="date"
                  value={input.serveDate}
                  onChange={(e) => setInput((prev) => ({ ...prev, serveDate: e.target.value }))}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                />
              </label>

              <label htmlFor={serveTimeId} className="stack" style={{ gap: '0.3rem' }}>
                <span>{ui.serveTimeLabel}</span>
                <input
                  id={serveTimeId}
                  type="time"
                  value={input.serveTime}
                  onChange={(e) => setInput((prev) => ({ ...prev, serveTime: e.target.value }))}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                />
              </label>
            </div>

            <label htmlFor={prepInputId} className="stack" style={{ gap: '0.3rem' }}>
              <span>{ui.prepMinutesLabel}</span>
              <input
                id={prepInputId}
                type="number"
                inputMode="numeric"
                min={PREP_BOUNDS.min}
                max={PREP_BOUNDS.max}
                step={5}
                value={prepText}
                onChange={(e) => handlePrepChange(e.target.value)}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              />
              <span className="meta">{ui.prepMinutesHint}</span>
            </label>
          </section>
        </div>

        {/* Right: Results, Timeline & Printable Cheat-Sheet */}
        <div className="stack kitchen-print-card">
          {calc && (
            <>
              <section className="panel stack">
                <div
                  className="row"
                  style={{
                    flexWrap: 'wrap',
                    gap: '0.5rem',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <h2 style={{ margin: 0, fontSize: '1.08rem' }}>{ui.resultsHeading}</h2>
                  <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {ui[CUT_LABEL_KEYS[input.cut]]} ·{' '}
                    {input.unitSystem === 'imperial'
                      ? `${formatNumber(lang, roundWeight(calc.weightLb), { maximumFractionDigits: 1 })} ${ui.unitLb}`
                      : `${formatNumber(lang, roundWeight(calc.weightKg), { maximumFractionDigits: 1 })} ${ui.unitKg}`}
                  </span>
                </div>

                <div className="pair">
                  <div className="stat">
                    <span>{ui.statOvenTemp}</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatTempPrimary(input.unitSystem, calc.ovenTempF, calc.ovenTempC)}
                    </strong>
                    <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {input.unitSystem === 'imperial' ? `${calc.ovenTempC}°C` : `${calc.ovenTempF}°F`}
                    </span>
                  </div>

                  <div className="stat">
                    <span>{ui.statCookWindow}</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatDuration(calc.cookLowMinutes, durLabels)} –{' '}
                      {formatDuration(calc.cookHighMinutes, durLabels)}
                    </strong>
                    <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {ui.statCookMid} {formatDuration(calc.cookMidMinutes, durLabels)}
                    </span>
                  </div>
                </div>

                <div className="pair">
                  <div className="stat">
                    <span>{ui.statTargetTemp}</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatTempPrimary(input.unitSystem, calc.targetTempF, calc.targetTempC)}
                    </strong>
                    <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {ui.statPullTemp}{' '}
                      {formatTempPrimary(input.unitSystem, calc.pullTempF, calc.pullTempC)}
                      {calc.carryoverRiseF > 0
                        ? ` (+${input.unitSystem === 'imperial' ? `${calc.carryoverRiseF}°F` : `${calc.carryoverRiseC}°C`})`
                        : ''}
                    </span>
                  </div>

                  <div className="stat">
                    <span>{ui.statThawTime}</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {calc.thawPlannedMinutes > 0
                        ? formatDuration(calc.thawPlannedMinutes, durLabels)
                        : ui.statNoThaw}
                    </strong>
                    <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {input.thawMethod === 'fridge'
                        ? `${ui.statThawRange} ${formatDuration(calc.thawMinMinutes, durLabels)} – ${formatDuration(calc.thawMaxMinutes, durLabels)}`
                        : `${ui.statRestTime}: ${formatDuration(calc.restMinutes, durLabels)}`}
                    </span>
                  </div>
                </div>

                <div
                  className="row"
                  style={{
                    flexWrap: 'wrap',
                    gap: '0.5rem',
                    fontSize: '0.9rem',
                    justifyContent: 'space-between',
                  }}
                >
                  <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {ui.statTotalKitchen}{' '}
                    <strong>{formatDuration(calc.totalKitchenMinutes, durLabels)}</strong>
                  </span>
                  <span className="meta">
                    {ui.checkSpotLabel} <strong>{probeSpotText}</strong>
                  </span>
                </div>

                {calc.belowUsdaMinimum && (
                  <div
                    role="note"
                    style={{
                      display: 'flex',
                      gap: '0.55rem',
                      alignItems: 'flex-start',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '8px',
                      border: '1px solid #d97706',
                      background: 'rgba(245, 158, 11, 0.1)',
                      fontSize: '0.88rem',
                    }}
                  >
                    <IconAlertTriangle size={18} aria-hidden style={{ flexShrink: 0, marginTop: 2 }} />
                    <div>
                      <strong>{ui.belowUsdaWarningTitle}:</strong> {ui.belowUsdaWarningBody}
                    </div>
                  </div>
                )}

                {input.thawMethod === 'fridge' && (
                  <div
                    style={{
                      display: 'flex',
                      gap: '0.55rem',
                      alignItems: 'flex-start',
                      padding: '0.6rem 0.85rem',
                      borderRadius: '8px',
                      border: '1px solid rgba(2, 132, 199, 0.35)',
                      background: 'rgba(2, 132, 199, 0.08)',
                      fontSize: '0.88rem',
                    }}
                  >
                    <IconInfoCircle size={18} aria-hidden style={{ flexShrink: 0, marginTop: 2 }} />
                    <div>
                      <strong>{ui.fridgeHoldNoteTitle}:</strong> {ui.fridgeHoldNoteBody}{' '}
                      <strong>
                        {calc.safeHoldDaysMin}–{calc.safeHoldDaysMax} {ui.unitDaysShort}
                      </strong>{' '}
                      {ui.fridgeHoldAfterDays}
                    </div>
                  </div>
                )}

                {input.thawMethod === 'cold-water' && (
                  <div
                    className="stack"
                    style={{
                      gap: '0.55rem',
                      padding: '0.7rem 0.85rem',
                      borderRadius: '8px',
                      border: '1px solid rgba(2, 132, 199, 0.4)',
                      background: 'rgba(2, 132, 199, 0.09)',
                      fontSize: '0.88rem',
                    }}
                  >
                    <div
                      className="row"
                      style={{
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '0.45rem',
                      }}
                    >
                      <strong style={{ display: 'inline-flex', gap: '0.35rem', alignItems: 'center' }}>
                        <IconCircleCheck size={17} aria-hidden />
                        {ui.coldWaterBannerTitle}
                      </strong>
                      <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>
                        {calc.coldWaterIntervals} {ui.coldWaterSessionsLabel} ·{' '}
                        {calc.coldWaterRefills} {ui.coldWaterRefillsLabel}
                      </span>
                    </div>
                    <span>{ui.coldWaterBannerBody}</span>
                    <div className="no-print">
                      <button
                        type="button"
                        className="btn"
                        aria-expanded={showWaterChecklist}
                        onClick={() => setShowWaterChecklist((v) => !v)}
                      >
                        {showWaterChecklist
                          ? ui.waterChangeTableHide
                          : ui.waterChangeTableToggle}
                      </button>
                    </div>
                    {showWaterChecklist && waterChecklist.length > 0 && (
                      <div className="table-scroll">
                        <table>
                          <thead>
                            <tr>
                              <th>{ui.waterChangeColStep}</th>
                              <th>{ui.waterChangeColTime}</th>
                              <th>{ui.waterChangeColAction}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {waterChecklist.map((item) => (
                              <tr key={item.index}>
                                <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                                  #{item.index}
                                </td>
                                <td style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                                  {formatShortDateLocalized(lang, item.parts.isoDate)}{' '}
                                  {formatClock24(item.parts)}
                                </td>
                                <td>
                                  {item.kind === 'start'
                                    ? ui.waterChangeActionStart
                                    : item.kind === 'done'
                                      ? ui.waterChangeActionDone
                                      : ui.waterChangeActionRefill}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* Backwards Timeline SVG */}
              <section className="panel stack">
                <h2 style={{ margin: 0, fontSize: '1.08rem' }}>{ui.timelineHeading}</h2>

                {calc.thawPlannedMinutes > 0 && (
                  <div className="stack" style={{ gap: '0.25rem' }}>
                    <span className="meta">{ui.timelineFullLabel}</span>
                    <TimelineBarSvg
                      segments={calc.fullTimelineSegments}
                      ariaLabel={ui.timelineFullAria}
                      startClock={`${formatShortDateLocalized(lang, calc.steps[0].parts.isoDate)} ${formatClock24(calc.steps[0].parts)}`}
                      endClock={`${formatShortDateLocalized(lang, calc.steps[calc.steps.length - 1].parts.isoDate)} ${formatClock24(calc.steps[calc.steps.length - 1].parts)}`}
                      ui={ui}
                      durLabels={durLabels}
                    />
                  </div>
                )}

                <div className="stack" style={{ gap: '0.25rem' }}>
                  <span className="meta">{ui.timelineCookDayLabel}</span>
                  <TimelineBarSvg
                    segments={calc.cookDaySegments}
                    ariaLabel={ui.timelineCookDayAria}
                    showProbeMarker
                    probeLeadMinutes={calc.probeLeadMinutes}
                    cookMidMinutes={calc.cookMidMinutes}
                    startClock={formatClock24(
                      (calc.steps.find((s) => s.id === 'prep-preheat') ?? calc.steps[0]).parts,
                    )}
                    endClock={formatClock24(calc.steps[calc.steps.length - 1].parts)}
                    ui={ui}
                    durLabels={durLabels}
                  />
                </div>

                <div
                  className="actions"
                  style={{ flexWrap: 'wrap', gap: '0.75rem', fontSize: '0.84rem' }}
                >
                  {(['thaw', 'prep', 'cook', 'rest'] as const)
                    .filter((segId) => segId !== 'thaw' || calc.thawPlannedMinutes > 0)
                    .map((segId) => (
                      <span
                        key={segId}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                      >
                        <span
                          aria-hidden="true"
                          style={{
                            width: 11,
                            height: 11,
                            borderRadius: 3,
                            background: SEGMENT_COLORS[segId],
                            display: 'inline-block',
                          }}
                        />
                        {ui[SEGMENT_LABEL_KEYS[segId]]}
                      </span>
                    ))}
                </div>
              </section>

              {/* Backwards Countdown Schedule */}
              <section className="panel stack">
                <div
                  className="row"
                  style={{
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.5rem',
                  }}
                >
                  <h2 style={{ margin: 0, fontSize: '1.08rem' }}>{ui.scheduleHeading}</h2>
                  <span className="meta">{ui.printSubtitle}</span>
                </div>

                <ol
                  style={{
                    listStyle: 'none',
                    margin: 0,
                    padding: 0,
                    display: 'grid',
                    gap: '0.65rem',
                  }}
                >
                  {calc.steps.map((step, idx) => {
                    const isServe = step.id === 'serve';
                    const isCheck = step.id === 'temp-check';
                    return (
                      <li
                        key={step.id}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'minmax(112px, auto) 1fr',
                          gap: '0.75rem',
                          alignItems: 'start',
                          padding: '0.65rem 0.75rem',
                          borderRadius: '8px',
                          border: isServe
                            ? '1.5px solid #16a34a'
                            : isCheck
                              ? '1px solid #d97706'
                              : '1px solid var(--border, rgba(148, 163, 184, 0.35))',
                          background: isServe ? 'rgba(22, 163, 74, 0.08)' : undefined,
                        }}
                      >
                        <div className="stack" style={{ gap: '0.1rem' }}>
                          <strong
                            style={{
                              fontSize: '1.08rem',
                              fontVariantNumeric: 'tabular-nums',
                              direction: 'ltr',
                              display: 'inline-block',
                            }}
                          >
                            {formatClock24(step.parts)}
                          </strong>
                          <span className="meta" style={{ fontSize: '0.78rem' }}>
                            {formatShortDateLocalized(lang, step.parts.isoDate)}
                          </span>
                          <span className="meta" style={{ fontSize: '0.75rem', opacity: 0.8 }}>
                            {formatDayOffsetBadge(step.dayOffsetFromServe, ui)}
                          </span>
                        </div>
                        <div className="stack" style={{ gap: '0.18rem' }}>
                          <strong>
                            {idx + 1}. {ui[STEP_LABEL_KEYS[step.id]]}
                          </strong>
                          <span className="meta" style={{ fontSize: '0.86rem' }}>
                            {getStepDetail(step.id, input, calc, durLabels, ui)}
                          </span>
                          {isCheck && (
                            <span className="meta" style={{ fontSize: '0.78rem' }}>
                              ({calc.probeLeadMinutes} {ui.probeLeadBefore})
                            </span>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </section>

              {/* Export & Print Cheat-Sheet */}
              <section className="panel stack no-print">
                <h2 style={{ margin: 0, fontSize: '1.08rem' }}>{ui.actionsHeading}</h2>
                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => window.print()}
                  >
                    <IconPrinter size={18} aria-hidden />
                    {ui.printButton}
                  </button>
                  <Copy text={printableSummary} common={common}>
                    {ui.copyScheduleButton}
                  </Copy>
                  <Download
                    common={common}
                    text={printableSummary}
                    name={ui.downloadFilename}
                    type="text/plain"
                  />
                </div>
                <pre
                  className="output"
                  dir="ltr"
                  style={{
                    whiteSpace: 'pre-wrap',
                    fontSize: '0.82rem',
                    margin: 0,
                    maxHeight: '14rem',
                    overflow: 'auto',
                  }}
                >
                  {printableSummary}
                </pre>
              </section>

              {/* Food safety disclaimer */}
              <section
                className="panel"
                style={{
                  display: 'flex',
                  gap: '0.6rem',
                  alignItems: 'flex-start',
                  fontSize: '0.86rem',
                }}
              >
                <IconInfoCircle size={18} aria-hidden style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong>{ui.disclaimerTitle}:</strong> {ui.disclaimerBody}
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
