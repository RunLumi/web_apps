import { useId, useMemo, useState, type PointerEvent } from 'react';
import {
  IconActivity,
  IconAdjustments,
  IconAlertTriangle,
  IconCircleCheck,
  IconClock,
  IconInfoCircle,
  IconMoon,
  IconPlus,
  IconRefresh,
  IconSparkles,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BEVERAGES,
  BOUNDS,
  buildCurveCsv,
  buildCutoffTable,
  buildScheduleSummaryText,
  DEFAULT_ENTRIES,
  DEFAULT_SETTINGS,
  formatClockTime,
  formatDayOffsetClock,
  HORIZON_MINUTES,
  matchMetabolizerProfile,
  METABOLIZER_PROFILES,
  parseTimeToMinutes,
  simulateCaffeineCurve,
  solveCutoff,
  totalCaffeineAt,
  validateEntry,
  validateSettings,
  ZONE_CAUTION_MG,
  ZONE_DEEP_SLEEP_MG,
  type BeverageId,
  type BeveragePreset,
  type CaffeineEntry,
  type CutoffEstimate,
  type MetabolizerProfileId,
  type PlannerSettings,
  type SleepZone,
  type ValidationErrorCode,
} from './caffeine';

const BEVERAGE_LABEL_KEYS: Record<BeverageId, string> = {
  'espresso-single': 'bevEspressoSingle',
  'espresso-double': 'bevEspressoDouble',
  'drip-coffee': 'bevDripCoffee',
  'cold-brew': 'bevColdBrew',
  'vietnamese-phin': 'bevVietnamesePhin',
  'matcha-latte': 'bevMatchaLatte',
  'green-tea': 'bevGreenTea',
  'black-tea': 'bevBlackTea',
  cola: 'bevCola',
  'energy-drink': 'bevEnergyDrink',
  'pre-workout': 'bevPreWorkout',
  'dark-chocolate': 'bevDarkChocolate',
};

const PROFILE_LABEL_KEYS: Record<MetabolizerProfileId, string> = {
  fast: 'profileFast',
  mild: 'profileMild',
  average: 'profileAverage',
  slow: 'profileSlow',
  oc: 'profileOc',
  pregnancy: 'profilePregnancy',
  custom: 'profileCustom',
};

const ERROR_LABEL_KEYS: Record<ValidationErrorCode, string> = {
  invalidHalfLife: 'errInvalidHalfLife',
  invalidOnset: 'errInvalidOnset',
  invalidBedtime: 'errInvalidBedtime',
  invalidThreshold: 'errInvalidThreshold',
  invalidDailyLimit: 'errInvalidDailyLimit',
  invalidDose: 'errInvalidDose',
  invalidTime: 'errInvalidTime',
  tooManyEntries: 'errTooManyEntries',
};

const ZONE_COLOR: Record<SleepZone, string> = {
  'deep-sleep': '#16a34a',
  caution: '#d97706',
  alert: '#dc2626',
};

function interpolate(template: string, values: Record<string, string | number>): string {
  let out = template;
  for (const [k, v] of Object.entries(values)) {
    out = out.replaceAll(`{${k}}`, String(v));
  }
  return out;
}

function fmtMg(lang: AppProps['lang'], value: number, digits = 1): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtInt(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, Math.round(value), { maximumFractionDigits: 0 });
}

function fmtHours(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

function formatOffsetLabel(
  minute: number,
  ui: Record<string, string>,
): string {
  const { hhmm, dayOffset } = formatDayOffsetClock(minute);
  if (dayOffset < 0) return `${hhmm} (${ui.cutoffPrevDay})`;
  if (dayOffset > 0) return `${hhmm} (${ui.cutoffNextDay})`;
  return hhmm;
}

function formatServing(preset: BeveragePreset, ui: Record<string, string>): string {
  if (preset.servingMl) return `${preset.servingMl} ${ui.servingMl}`;
  if (preset.servingGrams) return `${preset.servingGrams} ${ui.servingGrams}`;
  if (preset.servingScoops) return `${preset.servingScoops} ${ui.servingScoop}`;
  return '';
}

function getZoneLabel(zone: SleepZone, ui: Record<string, string>, short = false): string {
  if (zone === 'deep-sleep') return short ? ui.zoneDeepShort : ui.zoneDeepSleep;
  if (zone === 'caution') return short ? ui.zoneCautionShort : ui.zoneCaution;
  return short ? ui.zoneAlertShort : ui.zoneAlert;
}

function getZoneBadgeStyle(zone: SleepZone) {
  const color = ZONE_COLOR[zone];
  return {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.3rem',
    padding: '0.15rem 0.5rem',
    borderRadius: '999px',
    fontSize: '0.78rem',
    fontWeight: 600,
    color,
    backgroundColor:
      zone === 'deep-sleep'
        ? 'rgba(22, 163, 74, 0.14)'
        : zone === 'caution'
          ? 'rgba(217, 119, 6, 0.14)'
          : 'rgba(220, 38, 38, 0.14)',
    border: `1px solid ${
      zone === 'deep-sleep'
        ? 'rgba(22, 163, 74, 0.35)'
        : zone === 'caution'
          ? 'rgba(217, 119, 6, 0.35)'
          : 'rgba(220, 38, 38, 0.35)'
    }`,
    whiteSpace: 'nowrap' as const,
  };
}

function formatCutoffText(estimate: CutoffEstimate, ui: Record<string, string>): string {
  if (estimate.status === 'anytime') return ui.cutoffAnytime;
  if (estimate.status === 'already-over' || estimate.latestMinute === null) {
    return ui.cutoffAlreadyOver;
  }
  return formatOffsetLabel(estimate.latestMinute, ui);
}

type DecayChartProps = {
  lang: AppProps['lang'];
  ui: Record<string, string>;
  settings: PlannerSettings;
  entries: readonly CaffeineEntry[];
  peakMinute: number;
  peakMg: number;
  bedtimeMinute: number;
  bedtimeMg: number;
  curve: ReadonlyArray<{ minute: number; mg: number }>;
  scrubMinute: number;
  onScrub: (minute: number) => void;
};

function DecayChart({
  lang,
  ui,
  settings,
  entries,
  peakMinute,
  peakMg,
  bedtimeMinute,
  bedtimeMg,
  curve,
  scrubMinute,
  onScrub,
}: DecayChartProps) {
  const gradId = useId();
  const width = 760;
  const height = 310;
  const padLeft = 52;
  const padRight = 20;
  const padTop = 28;
  const padBottom = 42;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const yMaxRaw = Math.max(
    100,
    peakMg * 1.15,
    settings.sleepThresholdMg * 1.4,
    ZONE_CAUTION_MG * 1.6,
  );
  const yStep = yMaxRaw <= 120 ? 25 : yMaxRaw <= 250 ? 50 : yMaxRaw <= 500 ? 100 : 200;
  const yMax = Math.ceil(yMaxRaw / yStep) * yStep;

  const xOf = (minute: number) => padLeft + (Math.max(0, Math.min(HORIZON_MINUTES, minute)) / HORIZON_MINUTES) * innerW;
  const yOf = (mg: number) => padTop + innerH - (Math.max(0, Math.min(yMax, mg)) / yMax) * innerH;

  const linePath = curve
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xOf(pt.minute).toFixed(1)} ${yOf(pt.mg).toFixed(1)}`)
    .join(' ');
  const areaPath =
    curve.length > 0
      ? `${linePath} L ${xOf(curve[curve.length - 1].minute).toFixed(1)} ${yOf(0).toFixed(1)} L ${xOf(curve[0].minute).toFixed(1)} ${yOf(0).toFixed(1)} Z`
      : '';

  const yTicks: number[] = [];
  for (let v = 0; v <= yMax; v += yStep) {
    yTicks.push(v);
  }
  const xTickHours = [0, 6, 12, 18, 24, 30, 36, 42, 48];

  const scrubMg = totalCaffeineAt(
    entries,
    scrubMinute,
    settings.halfLifeHours,
    settings.modelMode,
    settings.onsetMinutes,
  );
  const scrubX = xOf(scrubMinute);
  const scrubY = yOf(scrubMg);
  const bedtimeX = xOf(bedtimeMinute);
  const bedtimeY = yOf(bedtimeMg);
  const peakX = xOf(peakMinute);
  const peakY = yOf(peakMg);

  const deepBandTop = yOf(Math.min(yMax, ZONE_DEEP_SLEEP_MG));
  const cautionBandTop = yOf(Math.min(yMax, ZONE_CAUTION_MG));
  const alertBandTop = padTop;

  const showCustomThreshold =
    settings.sleepThresholdMg !== ZONE_DEEP_SLEEP_MG &&
    settings.sleepThresholdMg !== ZONE_CAUTION_MG &&
    settings.sleepThresholdMg <= yMax;

  const handlePointer = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * width;
    const ratio = (svgX - padLeft) / innerW;
    const clamped = Math.max(0, Math.min(1, ratio));
    const snapped = Math.round((clamped * HORIZON_MINUTES) / 15) * 15;
    onScrub(snapped);
  };

  return (
    <div dir="ltr" style={{ width: '100%' }}>
      <svg
        role="img"
        aria-label={ui.chartAria}
        viewBox={`0 0 ${width} ${height}`}
        style={{
          width: '100%',
          height: 'auto',
          display: 'block',
          maxWidth: '100%',
          cursor: 'crosshair',
          touchAction: 'none',
          userSelect: 'none',
        }}
        onPointerMove={(e) => {
          if (e.pointerType === 'mouse' || e.buttons > 0) handlePointer(e);
        }}
        onPointerDown={handlePointer}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.34} />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity={0.04} />
          </linearGradient>
        </defs>

        {/* Sleep zone background bands */}
        {yMax > ZONE_CAUTION_MG && (
          <rect
            x={padLeft}
            y={alertBandTop}
            width={innerW}
            height={Math.max(0, cautionBandTop - alertBandTop)}
            fill="#dc2626"
            fillOpacity={0.05}
          />
        )}
        <rect
          x={padLeft}
          y={cautionBandTop}
          width={innerW}
          height={Math.max(0, deepBandTop - cautionBandTop)}
          fill="#d97706"
          fillOpacity={0.08}
        />
        <rect
          x={padLeft}
          y={deepBandTop}
          width={innerW}
          height={Math.max(0, yOf(0) - deepBandTop)}
          fill="#16a34a"
          fillOpacity={0.11}
        />

        {/* Day divider at 24h */}
        <line
          x1={xOf(1440)}
          y1={padTop}
          x2={xOf(1440)}
          y2={yOf(0)}
          stroke="currentColor"
          strokeOpacity={0.18}
          strokeDasharray="3 4"
        />

        {/* Horizontal grid + Y ticks */}
        {yTicks.map((tick) => {
          const y = yOf(tick);
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="currentColor"
                strokeOpacity={tick === 0 ? 0.3 : 0.1}
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                fill="currentColor"
                fillOpacity={0.68}
                fontSize={10.5}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {fmtInt(lang, tick)}
              </text>
            </g>
          );
        })}

        {/* Zone boundary lines */}
        <line
          x1={padLeft}
          y1={deepBandTop}
          x2={width - padRight}
          y2={deepBandTop}
          stroke="#16a34a"
          strokeOpacity={0.45}
          strokeDasharray="4 3"
        />
        <line
          x1={padLeft}
          y1={cautionBandTop}
          x2={width - padRight}
          y2={cautionBandTop}
          stroke="#d97706"
          strokeOpacity={0.45}
          strokeDasharray="4 3"
        />

        {/* Custom user sleep threshold line */}
        {showCustomThreshold && (
          <line
            x1={padLeft}
            y1={yOf(settings.sleepThresholdMg)}
            x2={width - padRight}
            y2={yOf(settings.sleepThresholdMg)}
            stroke="#7c3aed"
            strokeWidth={1.5}
            strokeDasharray="6 4"
          />
        )}

        {/* X axis ticks */}
        {xTickHours.map((hr) => {
          const x = xOf(hr * 60);
          const label = formatClockTime(hr * 60);
          return (
            <g key={hr}>
              <line
                x1={x}
                y1={yOf(0)}
                x2={x}
                y2={yOf(0) + 5}
                stroke="currentColor"
                strokeOpacity={0.3}
              />
              <text
                x={x}
                y={yOf(0) + 17}
                textAnchor="middle"
                fill="currentColor"
                fillOpacity={0.68}
                fontSize={10}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {label}
              </text>
            </g>
          );
        })}

        {/* Day labels */}
        <text
          x={xOf(720)}
          y={height - 6}
          textAnchor="middle"
          fill="currentColor"
          fillOpacity={0.58}
          fontSize={10.5}
          fontWeight={600}
        >
          {ui.chartDay1}
        </text>
        <text
          x={xOf(2160)}
          y={height - 6}
          textAnchor="middle"
          fill="currentColor"
          fillOpacity={0.58}
          fontSize={10.5}
          fontWeight={600}
        >
          {ui.chartDay2}
        </text>

        {/* Unit label */}
        <text
          x={padLeft - 8}
          y={padTop - 10}
          textAnchor="end"
          fill="currentColor"
          fillOpacity={0.6}
          fontSize={10}
          fontWeight={600}
        >
          {ui.mgUnit}
        </text>

        {/* Logged drink vertical spikes */}
        {entries.map((entry) => {
          const dx = xOf(entry.timeMinutes);
          const valAtDose = totalCaffeineAt(
            entries,
            entry.timeMinutes,
            settings.halfLifeHours,
            settings.modelMode,
            settings.onsetMinutes,
          );
          return (
            <g key={entry.id}>
              <line
                x1={dx}
                y1={yOf(0)}
                x2={dx}
                y2={yOf(valAtDose)}
                stroke="#2563eb"
                strokeOpacity={0.3}
                strokeWidth={1.5}
                strokeDasharray="2 2"
              />
              <circle
                cx={dx}
                cy={yOf(0)}
                r={3.5}
                fill="#2563eb"
              />
            </g>
          );
        })}

        {/* Bedtime vertical marker */}
        {bedtimeMinute >= 0 && bedtimeMinute <= HORIZON_MINUTES && (
          <g>
            <line
              x1={bedtimeX}
              y1={padTop - 6}
              x2={bedtimeX}
              y2={yOf(0)}
              stroke="#7c3aed"
              strokeWidth={1.75}
              strokeDasharray="5 3"
            />
            <text
              x={bedtimeX}
              y={padTop - 10}
              textAnchor="middle"
              fill="#7c3aed"
              fontSize={10.5}
              fontWeight={700}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {formatClockTime(bedtimeMinute)}
            </text>
          </g>
        )}

        {/* Decay area and curve */}
        {areaPath && <path d={areaPath} fill={`url(#${gradId})`} />}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke="#2563eb"
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {/* Peak marker */}
        {peakMg > 0 && peakMinute <= HORIZON_MINUTES && (
          <g>
            <circle cx={peakX} cy={peakY} r={4.5} fill="#0284c7" stroke="#fff" strokeWidth={1.5} />
            <text
              x={peakX}
              y={Math.max(padTop + 10, peakY - 9)}
              textAnchor={peakX > width - 85 ? 'end' : peakX < padLeft + 45 ? 'start' : 'middle'}
              fill="#0284c7"
              fontSize={10.5}
              fontWeight={700}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {`${fmtInt(lang, peakMg)} ${ui.mgUnit}`}
            </text>
          </g>
        )}

        {/* Bedtime intersection dot */}
        {bedtimeMinute >= 0 && bedtimeMinute <= HORIZON_MINUTES && (
          <circle
            cx={bedtimeX}
            cy={bedtimeY}
            r={5}
            fill="#7c3aed"
            stroke="#fff"
            strokeWidth={1.8}
          />
        )}

        {/* Scrubber cursor */}
        <line
          x1={scrubX}
          y1={padTop}
          x2={scrubX}
          y2={yOf(0)}
          stroke="currentColor"
          strokeOpacity={0.5}
          strokeWidth={1.2}
        />
        <circle
          cx={scrubX}
          cy={scrubY}
          r={5.5}
          fill="#2563eb"
          stroke="#fff"
          strokeWidth={2}
        />
      </svg>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const bedtimeId = useId();
  const drinkTimeId = useId();
  const customNameId = useId();
  const customDoseId = useId();
  const customThresholdId = useId();
  const customLimitId = useId();
  const cutoffCustomId = useId();
  const scrubId = useId();

  const [settings, setSettings] = useState<PlannerSettings>({ ...DEFAULT_SETTINGS });
  const [bedtimeText, setBedtimeText] = useState(formatClockTime(DEFAULT_SETTINGS.bedtimeMinutes));
  const [entries, setEntries] = useState<CaffeineEntry[]>(() =>
    DEFAULT_ENTRIES.map((e) => ({ ...e })),
  );
  const [quickDrinkTime, setQuickDrinkTime] = useState('10:00');
  const [customName, setCustomName] = useState('');
  const [customDoseText, setCustomDoseText] = useState('100');
  const [cutoffCustomText, setCutoffCustomText] = useState('150');
  const [scrubMinute, setScrubMinute] = useState(DEFAULT_SETTINGS.bedtimeMinutes);
  const [nextId, setNextId] = useState(100);
  const [entryError, setEntryError] = useState<ValidationErrorCode | null>(null);

  const settingsErrors = useMemo(() => validateSettings(settings), [settings]);

  const simulation = useMemo(
    () => simulateCaffeineCurve(entries, settings, 15),
    [entries, settings],
  );

  const cutoffRows = useMemo(
    () => buildCutoffTable(settings, simulation.bedtimeMg),
    [settings, simulation.bedtimeMg],
  );

  const customCutoffDose = Number(cutoffCustomText);
  const customCutoffValid =
    Number.isFinite(customCutoffDose) &&
    customCutoffDose >= BOUNDS.mgMin &&
    customCutoffDose <= BOUNDS.mgMax;
  const customCutoffResult = useMemo(
    () =>
      customCutoffValid
        ? solveCutoff(customCutoffDose, settings, simulation.bedtimeMg)
        : null,
    [customCutoffDose, customCutoffValid, settings, simulation.bedtimeMg],
  );

  const activeProfile = matchMetabolizerProfile(settings.halfLifeHours);

  const getEntryLabel = (entry: CaffeineEntry): string => {
    if (entry.beverageId === 'custom') {
      return entry.customLabel?.trim() || `${ui.customLabel} (${entry.mg} ${ui.mgUnit})`;
    }
    return ui[BEVERAGE_LABEL_KEYS[entry.beverageId]] ?? entry.beverageId;
  };

  const summaryText = useMemo(
    () =>
      buildScheduleSummaryText(settings, simulation, cutoffRows, {
        title: ui.summaryTitle,
        halfLifeLabel: ui.halfLifeSliderLabel,
        modelLabel:
          settings.modelMode === 'onset'
            ? interpolate(ui.summaryModelOnset, { onset: settings.onsetMinutes })
            : ui.summaryModelBolus,
        bedtimeLabel: ui.bedtimeLabel,
        thresholdLabel: ui.sleepThresholdLabel,
        dailyLimitLabel: ui.dailyLimitLabel,
        totalIntakeLabel: ui.kpiTotalTitle,
        peakLabel: ui.kpiPeakTitle,
        atBedtimeLabel: interpolate(ui.kpiBedtimeTitle, {
          time: formatClockTime(settings.bedtimeMinutes),
        }),
        nextMorningLabel: interpolate(ui.kpiMorningTitle, {
          time: formatClockTime(simulation.morningAfterMinute),
        }),
        scheduleHeading: ui.summaryScheduleHeading,
        emptySchedule: ui.emptySchedule,
        cutoffHeading: ui.summaryCutoffHeading,
        cutoffAnytime: ui.cutoffAnytime,
        cutoffAlreadyOver: ui.cutoffAlreadyOver,
        previousDaySuffix: ui.cutoffPrevDay,
        nextDaySuffix: ui.cutoffNextDay,
        mgUnit: ui.mgUnit,
        hourUnit: ui.hourUnit,
        disclaimer: ui.disclaimer,
        entryName: getEntryLabel,
        zoneName: (z) => getZoneLabel(z, ui, false),
        cutoffName: (row) =>
          row.beverageId === 'custom'
            ? ui.customLabel
            : (ui[BEVERAGE_LABEL_KEYS[row.beverageId]] ?? row.beverageId),
      }),
    [settings, simulation, cutoffRows, ui],
  );

  const csvText = useMemo(
    () =>
      buildCurveCsv(simulation.curve, {
        time: ui.csvColTime,
        elapsedHours: ui.csvColElapsed,
        day: ui.csvColDay,
        caffeineMg: ui.csvColMg,
        zone: ui.csvColZone,
      }),
    [simulation.curve, ui],
  );

  const inspectedMg = useMemo(
    () =>
      totalCaffeineAt(
        entries,
        scrubMinute,
        settings.halfLifeHours,
        settings.modelMode,
        settings.onsetMinutes,
      ),
    [entries, scrubMinute, settings],
  );
  const inspectedOffset = formatDayOffsetClock(scrubMinute);
  const inspectedDayLabel =
    inspectedOffset.dayOffset === 0
      ? ui.chartDay1
      : inspectedOffset.dayOffset === 1
        ? ui.chartDay2
        : ui.chartDay3;

  const handleAddPreset = (preset: BeveragePreset) => {
    const parsedTime = parseTimeToMinutes(quickDrinkTime);
    if (parsedTime === null) {
      setEntryError('invalidTime');
      return;
    }
    const errs = validateEntry({ mg: preset.mg, timeMinutes: parsedTime }, entries.length);
    if (errs.length > 0) {
      setEntryError(errs[0]);
      return;
    }
    setEntryError(null);
    setEntries((prev) => [
      ...prev,
      {
        id: `drink-${nextId}`,
        beverageId: preset.id,
        mg: preset.mg,
        timeMinutes: parsedTime,
      },
    ]);
    setNextId((n) => n + 1);
  };

  const handleAddCustom = () => {
    const parsedTime = parseTimeToMinutes(quickDrinkTime);
    if (parsedTime === null) {
      setEntryError('invalidTime');
      return;
    }
    const dose = Number(customDoseText);
    const errs = validateEntry({ mg: dose, timeMinutes: parsedTime }, entries.length);
    if (errs.length > 0) {
      setEntryError(errs[0]);
      return;
    }
    setEntryError(null);
    setEntries((prev) => [
      ...prev,
      {
        id: `custom-${nextId}`,
        beverageId: 'custom',
        customLabel: customName.trim() || undefined,
        mg: Math.round(dose),
        timeMinutes: parsedTime,
      },
    ]);
    setNextId((n) => n + 1);
    setCustomName('');
  };

  const handleUpdateEntryTime = (id: string, value: string) => {
    const parsed = parseTimeToMinutes(value);
    if (parsed === null) return;
    setEntries((prev) =>
      prev.map((entry) => (entry.id === id ? { ...entry, timeMinutes: parsed } : entry)),
    );
  };

  const handleRemoveEntry = (id: string) => {
    setEntries((prev) => prev.filter((entry) => entry.id !== id));
    setEntryError(null);
  };

  const handleBedtimeChange = (value: string) => {
    setBedtimeText(value);
    const parsed = parseTimeToMinutes(value);
    if (parsed !== null) {
      setSettings((prev) => ({ ...prev, bedtimeMinutes: parsed }));
    }
  };

  const handleLoadSample = () => {
    setSettings({ ...DEFAULT_SETTINGS });
    setBedtimeText(formatClockTime(DEFAULT_SETTINGS.bedtimeMinutes));
    setEntries(DEFAULT_ENTRIES.map((e) => ({ ...e })));
    setScrubMinute(DEFAULT_SETTINGS.bedtimeMinutes);
    setEntryError(null);
  };

  const handleClearAll = () => {
    setEntries([]);
    setEntryError(null);
  };

  const milestoneText = (milestone: { minute: number | null; neverExceeded: boolean }) => {
    if (milestone.neverExceeded) return ui.milestoneNeverExceeded;
    if (milestone.minute === null) return ui.milestoneBeyond72h;
    return formatOffsetLabel(milestone.minute, ui);
  };

  const showCustomMilestone =
    settings.sleepThresholdMg !== ZONE_DEEP_SLEEP_MG &&
    settings.sleepThresholdMg !== ZONE_CAUTION_MG;

  return (
    <div className="stack" dir={dir}>
      {/* Top KPI summary bar */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
          gap: '0.75rem',
        }}
      >
        <div className="panel stack" style={{ gap: '0.25rem' }}>
          <span className="meta">{ui.kpiTotalTitle}</span>
          <strong className="stat" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {fmtInt(lang, simulation.totalDailyMg)} {ui.mgUnit}
          </strong>
          <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {formatPercent(lang, simulation.budgetFraction)}{' '}
            {interpolate(ui.kpiOfLimit, { limit: fmtInt(lang, settings.dailyLimitMg) })}
          </span>
          {simulation.overDailyBudget && (
            <span
              role="alert"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
                fontSize: '0.78rem',
                color: '#dc2626',
                fontWeight: 600,
              }}
            >
              <IconAlertTriangle size={14} aria-hidden />
              {ui.kpiOverBudget}
            </span>
          )}
        </div>

        <div className="panel stack" style={{ gap: '0.25rem' }}>
          <span className="meta">{ui.kpiPeakTitle}</span>
          <strong className="stat" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {fmtInt(lang, simulation.peak.mg)} {ui.mgUnit}
          </strong>
          <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {simulation.peak.mg > 0
              ? interpolate(ui.kpiPeakAt, {
                  time: formatOffsetLabel(simulation.peak.minute, ui),
                })
              : '—'}
          </span>
        </div>

        <div className="panel stack" style={{ gap: '0.25rem' }}>
          <span className="meta">
            {interpolate(ui.kpiBedtimeTitle, {
              time: formatClockTime(settings.bedtimeMinutes),
            })}
          </span>
          <strong
            className="stat"
            style={{
              fontVariantNumeric: 'tabular-nums',
              color: ZONE_COLOR[simulation.bedtimeZone],
            }}
          >
            {fmtMg(lang, simulation.bedtimeMg, 1)} {ui.mgUnit}
          </strong>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', alignItems: 'center' }}>
            <span style={getZoneBadgeStyle(simulation.bedtimeZone)}>
              {getZoneLabel(simulation.bedtimeZone, ui, true)}
            </span>
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
              {simulation.meetsThresholdAtBedtime ? (
                <IconCircleCheck size={14} aria-hidden color="#16a34a" />
              ) : (
                <IconAlertTriangle size={14} aria-hidden color="#dc2626" />
              )}
              {interpolate(
                simulation.meetsThresholdAtBedtime ? ui.kpiWithinThreshold : ui.kpiAboveThreshold,
                { threshold: fmtInt(lang, settings.sleepThresholdMg) },
              )}
            </span>
          </div>
        </div>

        <div className="panel stack" style={{ gap: '0.25rem' }}>
          <span className="meta">
            {interpolate(ui.kpiMorningTitle, {
              time: formatClockTime(simulation.morningAfterMinute),
            })}
          </span>
          <strong className="stat" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {fmtMg(lang, simulation.morningAfterMg, 1)} {ui.mgUnit}
          </strong>
          <span className="meta">{ui.kpiMorningHint}</span>
        </div>
      </div>

      {/* Main split workspace: Controls left, Chart & insights right */}
      <div className="split">
        <div className="stack">
          {/* Metabolism & sleep settings */}
          <section className="panel stack" aria-label={ui.sectionSettings}>
            <div className="row" style={{ alignItems: 'center', gap: '0.5rem' }}>
              <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <IconAdjustments size={18} aria-hidden />
                {ui.sectionSettings}
              </h2>
            </div>

            {settingsErrors.length > 0 && (
              <div role="alert" className="panel" style={{ borderColor: '#dc2626', color: '#dc2626' }}>
                {settingsErrors.map((code) => (
                  <div key={code}>{ui[ERROR_LABEL_KEYS[code]]}</div>
                ))}
              </div>
            )}

            <div className="stack" style={{ gap: '0.4rem' }}>
              <span className="meta">{ui.metabolizerLabel}</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                {METABOLIZER_PROFILES.map((profile) => {
                  const selected = activeProfile === profile.id;
                  return (
                    <button
                      key={profile.id}
                      type="button"
                      className={selected ? 'btn primary' : 'btn'}
                      style={{ fontSize: '0.82rem', padding: '0.32rem 0.6rem' }}
                      aria-pressed={selected}
                      onClick={() =>
                        setSettings((prev) => ({ ...prev, halfLifeHours: profile.halfLifeHours }))
                      }
                    >
                      {ui[PROFILE_LABEL_KEYS[profile.id]]} ({fmtHours(lang, profile.halfLifeHours)}
                      {ui.hourUnit})
                    </button>
                  );
                })}
              </div>
              <Range
                label={`${ui.halfLifeSliderLabel} (${ui[PROFILE_LABEL_KEYS[activeProfile]]})`}
                value={settings.halfLifeHours}
                min={BOUNDS.halfLifeMin}
                max={BOUNDS.halfLifeMax}
                step={BOUNDS.halfLifeStep}
                unit={` ${ui.hourUnit}`}
                onChange={(halfLifeHours) =>
                  setSettings((prev) => ({ ...prev, halfLifeHours }))
                }
              />
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">{ui.modelModeLabel}</span>
              <div className="actions">
                <button
                  type="button"
                  className={settings.modelMode === 'onset' ? 'btn primary' : 'btn'}
                  aria-pressed={settings.modelMode === 'onset'}
                  onClick={() => setSettings((prev) => ({ ...prev, modelMode: 'onset' }))}
                >
                  {ui.modelOnset}
                </button>
                <button
                  type="button"
                  className={settings.modelMode === 'bolus' ? 'btn primary' : 'btn'}
                  aria-pressed={settings.modelMode === 'bolus'}
                  onClick={() => setSettings((prev) => ({ ...prev, modelMode: 'bolus' }))}
                >
                  {ui.modelBolus}
                </button>
              </div>
              {settings.modelMode === 'onset' && (
                <Range
                  label={ui.onsetSliderLabel}
                  value={settings.onsetMinutes}
                  min={BOUNDS.onsetMin}
                  max={BOUNDS.onsetMax}
                  step={5}
                  unit={` ${ui.minuteUnit}`}
                  onChange={(onsetMinutes) =>
                    setSettings((prev) => ({ ...prev, onsetMinutes }))
                  }
                />
              )}
            </div>

            <div className="pair">
              <label htmlFor={bedtimeId}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                  <IconMoon size={15} aria-hidden />
                  {ui.bedtimeLabel}
                </span>
                <input
                  id={bedtimeId}
                  type="time"
                  value={bedtimeText}
                  onChange={(e) => handleBedtimeChange(e.target.value)}
                />
              </label>

              <label htmlFor={customThresholdId}>
                {ui.sleepThresholdLabel} ({ui.mgUnit})
                <input
                  id={customThresholdId}
                  type="number"
                  min={BOUNDS.thresholdMin}
                  max={BOUNDS.thresholdMax}
                  step={5}
                  value={settings.sleepThresholdMg}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      sleepThresholdMg: Number(e.target.value),
                    }))
                  }
                />
              </label>
            </div>
            <p className="meta" style={{ margin: 0 }}>{ui.bedtimeHint}</p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
              {[
                { val: 25, label: ui.thresholdPresetDeep },
                { val: 50, label: ui.thresholdPresetModerate },
                { val: 75, label: ui.thresholdPresetRelaxed },
              ].map((preset) => (
                <button
                  key={preset.val}
                  type="button"
                  className={settings.sleepThresholdMg === preset.val ? 'btn primary' : 'btn'}
                  style={{ fontSize: '0.8rem', padding: '0.28rem 0.55rem' }}
                  onClick={() =>
                    setSettings((prev) => ({ ...prev, sleepThresholdMg: preset.val }))
                  }
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <label htmlFor={customLimitId}>
                {ui.dailyLimitLabel} ({ui.mgUnit})
                <input
                  id={customLimitId}
                  type="number"
                  min={BOUNDS.dailyLimitMin}
                  max={BOUNDS.dailyLimitMax}
                  step={25}
                  value={settings.dailyLimitMg}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      dailyLimitMg: Number(e.target.value),
                    }))
                  }
                />
              </label>
              <div className="actions">
                <button
                  type="button"
                  className={settings.dailyLimitMg === 400 ? 'btn primary' : 'btn'}
                  style={{ fontSize: '0.8rem', padding: '0.28rem 0.55rem' }}
                  onClick={() => setSettings((prev) => ({ ...prev, dailyLimitMg: 400 }))}
                >
                  {ui.limitPresetAdult}
                </button>
                <button
                  type="button"
                  className={settings.dailyLimitMg === 200 ? 'btn primary' : 'btn'}
                  style={{ fontSize: '0.8rem', padding: '0.28rem 0.55rem' }}
                  onClick={() => setSettings((prev) => ({ ...prev, dailyLimitMg: 200 }))}
                >
                  {ui.limitPresetPregnancy}
                </button>
              </div>
            </div>
          </section>

          {/* Add drink library */}
          <section className="panel stack" aria-label={ui.sectionAddDrink}>
            <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <IconPlus size={18} aria-hidden />
                {ui.sectionAddDrink}
              </h2>
              <label htmlFor={drinkTimeId} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
                <IconClock size={15} aria-hidden />
                <span className="meta">{ui.drinkTimeLabel}</span>
                <input
                  id={drinkTimeId}
                  type="time"
                  value={quickDrinkTime}
                  onChange={(e) => {
                    setQuickDrinkTime(e.target.value);
                    setEntryError(null);
                  }}
                />
              </label>
            </div>

            <span className="meta">{ui.quickAddLabel}</span>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(145px, 1fr))',
                gap: '0.4rem',
              }}
            >
              {BEVERAGES.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className="btn"
                  style={{
                    justifyContent: 'space-between',
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    padding: '0.45rem 0.6rem',
                    gap: '0.15rem',
                    textAlign: 'start',
                  }}
                  onClick={() => handleAddPreset(preset)}
                >
                  <span style={{ fontWeight: 600, fontSize: '0.84rem' }}>
                    {ui[BEVERAGE_LABEL_KEYS[preset.id]]}
                  </span>
                  <span className="meta" style={{ fontSize: '0.75rem', fontVariantNumeric: 'tabular-nums' }}>
                    {preset.mg} {ui.mgUnit} · {formatServing(preset, ui)}
                  </span>
                </button>
              ))}
            </div>

            <div className="pair">
              <label htmlFor={customNameId}>
                {ui.customDrinkNameLabel}
                <input
                  id={customNameId}
                  type="text"
                  maxLength={40}
                  placeholder={ui.customDrinkNamePlaceholder}
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                />
              </label>
              <label htmlFor={customDoseId}>
                {ui.customDoseLabel}
                <input
                  id={customDoseId}
                  type="number"
                  min={BOUNDS.mgMin}
                  max={BOUNDS.mgMax}
                  value={customDoseText}
                  onChange={(e) => {
                    setCustomDoseText(e.target.value);
                    setEntryError(null);
                  }}
                />
              </label>
            </div>
            <div className="actions">
              <button type="button" className="btn primary" onClick={handleAddCustom}>
                <IconPlus size={16} aria-hidden />
                {ui.addCustomBtn}
              </button>
            </div>

            {entryError && (
              <p role="alert" style={{ color: '#dc2626', margin: 0, fontWeight: 600 }}>
                {ui[ERROR_LABEL_KEYS[entryError]]}
              </p>
            )}
          </section>
        </div>

        {/* Right column: 48h curve + Schedule log */}
        <div className="stack">
          <section className="panel stack" aria-label={ui.sectionChart}>
            <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <IconActivity size={18} aria-hidden />
                {ui.sectionChart}
              </h2>
              <div className="actions">
                <button type="button" className="btn" onClick={handleLoadSample}>
                  <IconRefresh size={15} aria-hidden />
                  {ui.sampleDayBtn}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={entries.length === 0}
                  onClick={handleClearAll}
                >
                  <IconTrash size={15} aria-hidden />
                  {ui.clearAllBtn}
                </button>
              </div>
            </div>

            <DecayChart
              lang={lang}
              ui={ui}
              settings={settings}
              entries={simulation.sortedEntries}
              peakMinute={simulation.peak.minute}
              peakMg={simulation.peak.mg}
              bedtimeMinute={simulation.effectiveBedtimeMinute}
              bedtimeMg={simulation.bedtimeMg}
              curve={simulation.curve}
              scrubMinute={scrubMinute}
              onScrub={setScrubMinute}
            />

            {/* Legend */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem 1rem', fontSize: '0.8rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ width: 12, height: 3, background: '#2563eb', display: 'inline-block' }} />
                {ui.chartLegendCurve}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ width: 12, height: 3, background: '#7c3aed', display: 'inline-block' }} />
                {ui.chartLegendBedtime}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#2563eb', display: 'inline-block' }} />
                {ui.chartLegendDose}
              </span>
              {showCustomMilestone && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <span style={{ width: 12, height: 0, borderTop: '2px dashed #7c3aed', display: 'inline-block' }} />
                  {ui.chartLegendThreshold}
                </span>
              )}
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ width: 10, height: 10, borderRadius: 2, background: 'rgba(22,163,74,0.3)', border: '1px solid #16a34a', display: 'inline-block' }} />
                {ui.zoneDeepSleep}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ width: 10, height: 10, borderRadius: 2, background: 'rgba(217,119,6,0.28)', border: '1px solid #d97706', display: 'inline-block' }} />
                {ui.zoneCaution}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ width: 10, height: 10, borderRadius: 2, background: 'rgba(220,38,38,0.2)', border: '1px solid #dc2626', display: 'inline-block' }} />
                {ui.zoneAlert}
              </span>
            </div>

            {/* Interactive scrubber readout */}
            <div
              className="panel stack"
              style={{ gap: '0.45rem', padding: '0.7rem 0.85rem' }}
            >
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem 1.2rem', alignItems: 'center' }}>
                <div>
                  <span className="meta">{ui.chartReadoutTime}: </span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {inspectedOffset.hhmm} ({inspectedDayLabel})
                  </strong>
                </div>
                <div>
                  <span className="meta">{ui.chartReadoutLevel}: </span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {fmtMg(lang, inspectedMg, 1)} {ui.mgUnit}
                  </strong>
                </div>
                <div>
                  <span className="meta">{ui.chartReadoutElapsed}: </span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    +{fmtHours(lang, scrubMinute / 60)} {ui.hourUnit}
                  </strong>
                </div>
                <span style={getZoneBadgeStyle(inspectedMg < ZONE_DEEP_SLEEP_MG ? 'deep-sleep' : inspectedMg <= ZONE_CAUTION_MG ? 'caution' : 'alert')}>
                  {getZoneLabel(
                    inspectedMg < ZONE_DEEP_SLEEP_MG
                      ? 'deep-sleep'
                      : inspectedMg <= ZONE_CAUTION_MG
                        ? 'caution'
                        : 'alert',
                    ui,
                    true,
                  )}
                </span>
              </div>
              <label htmlFor={scrubId} className="range" style={{ margin: 0 }}>
                <span className="meta">{ui.chartScrubHint}</span>
                <input
                  id={scrubId}
                  type="range"
                  aria-label={ui.chartScrubLabel}
                  min={0}
                  max={HORIZON_MINUTES}
                  step={15}
                  value={scrubMinute}
                  onChange={(e) => setScrubMinute(Number(e.target.value))}
                />
              </label>
            </div>

            {/* Clearance milestones */}
            <div className="stack" style={{ gap: '0.35rem' }}>
              <h3 style={{ margin: 0 }}>{ui.milestoneHeading}</h3>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                  gap: '0.5rem',
                }}
              >
                <div className="panel" style={{ padding: '0.55rem 0.7rem' }}>
                  <div className="meta">{ui.milestoneBelow50}</div>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {milestoneText(simulation.clearanceBelow50)}
                  </strong>
                </div>
                <div className="panel" style={{ padding: '0.55rem 0.7rem' }}>
                  <div className="meta">{ui.milestoneBelow25}</div>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {milestoneText(simulation.clearanceBelow25)}
                  </strong>
                </div>
                {showCustomMilestone && (
                  <div className="panel" style={{ padding: '0.55rem 0.7rem' }}>
                    <div className="meta">
                      {interpolate(ui.milestoneBelowCustom, {
                        threshold: fmtInt(lang, settings.sleepThresholdMg),
                      })}
                    </div>
                    <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {milestoneText(simulation.clearanceBelowThreshold)}
                    </strong>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Daily caffeine schedule log */}
          <section className="panel stack" aria-label={ui.sectionSchedule}>
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconClock size={18} aria-hidden />
              {ui.sectionSchedule}
            </h2>

            {simulation.sortedEntries.length === 0 ? (
              <p className="meta" style={{ margin: 0 }}>{ui.emptySchedule}</p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colTime}</th>
                      <th>{ui.colDrink}</th>
                      <th>{ui.colDose}</th>
                      <th>{ui.colAtBedtime}</th>
                      <th>{ui.colActions}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {simulation.sortedEntries.map((entry) => {
                      const contrib = simulation.entryContributionsAtBedtime.find(
                        (c) => c.entryId === entry.id,
                      );
                      const remaining = contrib ? contrib.remainingMg : 0;
                      const sharePct = contrib ? contrib.shareOfBedtime : 0;
                      return (
                        <tr key={entry.id}>
                          <td>
                            <input
                              type="time"
                              aria-label={`${ui.editTimeAria}: ${getEntryLabel(entry)}`}
                              value={formatClockTime(entry.timeMinutes)}
                              onChange={(e) => handleUpdateEntryTime(entry.id, e.target.value)}
                              style={{ minWidth: '6.2rem' }}
                            />
                          </td>
                          <td>{getEntryLabel(entry)}</td>
                          <td style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                            {fmtInt(lang, entry.mg)} {ui.mgUnit}
                          </td>
                          <td style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                            <strong>{fmtMg(lang, remaining, 1)} {ui.mgUnit}</strong>
                            {simulation.bedtimeMg > 0 && (
                              <span className="meta"> ({formatPercent(lang, sharePct)})</span>
                            )}
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn"
                              aria-label={`${ui.removeAria}: ${getEntryLabel(entry)}`}
                              onClick={() => handleRemoveEntry(entry.id)}
                            >
                              <IconTrash size={15} aria-hidden />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Reverse "Last Safe Cup" cutoff solver */}
      <section className="panel stack" aria-label={ui.sectionCutoffs}>
        <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
          <IconSparkles size={18} aria-hidden />
          {ui.sectionCutoffs}
        </h2>
        <p className="meta" style={{ margin: 0 }}>
          {interpolate(ui.cutoffDesc, {
            threshold: fmtInt(lang, settings.sleepThresholdMg),
            bedtime: formatClockTime(settings.bedtimeMinutes),
          })}
        </p>

        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'flex-end' }}>
          <label htmlFor={cutoffCustomId} style={{ maxWidth: '14rem', margin: 0 }}>
            {ui.cutoffCustomLabel} ({ui.mgUnit})
            <input
              id={cutoffCustomId}
              type="number"
              min={BOUNDS.mgMin}
              max={BOUNDS.mgMax}
              value={cutoffCustomText}
              onChange={(e) => setCutoffCustomText(e.target.value)}
            />
          </label>
          {customCutoffResult && (
            <div className="row" style={{ flexWrap: 'wrap', gap: '1rem', fontVariantNumeric: 'tabular-nums' }}>
              <div>
                <span className="meta">{ui.cutoffColStandalone}: </span>
                <strong>{formatCutoffText(customCutoffResult.standalone, ui)}</strong>
              </div>
              <div>
                <span className="meta">{ui.cutoffColAdjusted}: </span>
                <strong>{formatCutoffText(customCutoffResult.adjusted, ui)}</strong>
              </div>
              {customCutoffResult.standalone.clearanceHours > 0 && (
                <div>
                  <span className="meta">{ui.cutoffColClearTime}: </span>
                  <strong>
                    {fmtHours(lang, customCutoffResult.standalone.clearanceHours)} {ui.hourUnit}
                  </strong>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.cutoffColDrink}</th>
                <th>{ui.colDose}</th>
                <th>{ui.cutoffColStandalone}</th>
                <th>{ui.cutoffColAdjusted}</th>
                <th>{ui.cutoffColClearTime}</th>
              </tr>
            </thead>
            <tbody>
              {cutoffRows.map((row) => (
                <tr key={row.beverageId}>
                  <td>
                    {row.beverageId === 'custom'
                      ? ui.customLabel
                      : ui[BEVERAGE_LABEL_KEYS[row.beverageId]]}
                  </td>
                  <td style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                    {fmtInt(lang, row.mg)} {ui.mgUnit}
                  </td>
                  <td style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', fontWeight: 600 }}>
                    {formatCutoffText(row.standalone, ui)}
                  </td>
                  <td style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                    {formatCutoffText(row.adjusted, ui)}
                  </td>
                  <td style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                    {row.standalone.clearanceHours > 0
                      ? `${fmtHours(lang, row.standalone.clearanceHours)} ${ui.hourUnit}`
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Summary copy & CSV export */}
      <section className="panel stack" aria-label={ui.sectionExport}>
        <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2 style={{ margin: 0 }}>{ui.sectionExport}</h2>
          <div className="actions">
            <Copy common={common} text={summaryText}>
              {ui.copySummaryBtn}
            </Copy>
            <Download
              common={common}
              text={csvText}
              name="caffeine-curve-48h.csv"
              type="text/csv"
            />
          </div>
        </div>
        <span className="meta">{ui.exportCsvNote}</span>
        <pre
          className="output"
          dir="ltr"
          aria-label={ui.summaryPreviewLabel}
          style={{ maxHeight: '14rem', overflow: 'auto', margin: 0 }}
        >
          {summaryText}
        </pre>
      </section>

      {/* Gentle educational disclaimer */}
      <p
        className="meta"
        style={{
          margin: 0,
          display: 'flex',
          alignItems: 'flex-start',
          gap: '0.4rem',
          fontSize: '0.84rem',
        }}
      >
        <IconInfoCircle size={16} aria-hidden style={{ flexShrink: 0, marginTop: '0.15rem' }} />
        <span>{ui.disclaimer}</span>
      </p>
    </div>
  );
}
