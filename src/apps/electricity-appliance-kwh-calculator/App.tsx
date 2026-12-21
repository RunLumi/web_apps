import { useMemo, useRef, useState } from 'react';
import { IconHome, IconPlus, IconTrash } from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  APPLIANCE_CATEGORIES,
  APPLIANCE_LIBRARY,
  buildCsvReport,
  buildPresetAppliances,
  calculateLoadSummary,
  calculateUpgradePayback,
  CURRENCY_CODES,
  CURRENCY_DECIMALS,
  DEFAULT_TARIFF,
  DEFAULT_UPGRADE_INPUT,
  HOME_PRESETS,
  MAX_ACTIVE_WATTS,
  MAX_APPLIANCES,
  MAX_CARBON_INTENSITY,
  MAX_DAYS_PER_WEEK,
  MAX_HOURS_PER_DAY,
  MAX_NAME_LENGTH,
  MAX_QUANTITY,
  MAX_RATE,
  MAX_STANDBY_WATTS,
  MAX_UPGRADE_PRICE,
  RATE_PRESETS,
  type ApplianceCategory,
  type ApplianceItem,
  type CurrencyCode,
  type HomePresetId,
  type LibraryAppliance,
  type LoadSummary,
  type RatePresetId,
  type TariffConfig,
} from './electricity';

type ApplianceFormRow = {
  id: string;
  name: string;
  activeWatts: string;
  dutyCyclePct: string;
  standbyWatts: string;
  hoursPerDay: string;
  daysPerWeek: string;
  quantity: string;
};

type TariffForm = {
  currency: CurrencyCode;
  flatRate: string;
  touEnabled: boolean;
  peakRate: string;
  offPeakRate: string;
  peakSharePct: number;
  carbonIntensityGPerKwh: string;
};

type UpgradeForm = {
  oldWatts: string;
  oldDutyCyclePct: string;
  oldStandbyWatts: string;
  newWatts: string;
  newDutyCyclePct: string;
  newStandbyWatts: string;
  hoursPerDay: string;
  daysPerWeek: string;
  quantity: string;
  purchasePrice: string;
};

const COLOR_ACTIVE = '#2563eb';
const COLOR_STANDBY = '#d97706';
const COLOR_CARBON = '#059669';
const COLOR_TRACK = 'rgba(148, 163, 184, 0.22)';

function parseField(raw: string): number {
  const trimmed = raw.trim();
  return trimmed === '' ? Number.NaN : Number(trimmed);
}

function toFormRow(item: ApplianceItem): ApplianceFormRow {
  return {
    id: item.id,
    name: item.name,
    activeWatts: String(item.activeWatts),
    dutyCyclePct: String(item.dutyCyclePct),
    standbyWatts: String(item.standbyWatts),
    hoursPerDay: String(item.hoursPerDay),
    daysPerWeek: String(item.daysPerWeek),
    quantity: String(item.quantity),
  };
}

function toTariffForm(tariff: TariffConfig): TariffForm {
  return {
    currency: tariff.currency,
    flatRate: String(tariff.flatRate),
    touEnabled: tariff.touEnabled,
    peakRate: String(tariff.peakRate),
    offPeakRate: String(tariff.offPeakRate),
    peakSharePct: tariff.peakSharePct,
    carbonIntensityGPerKwh: String(tariff.carbonIntensityGPerKwh),
  };
}

function parseTariffForm(form: TariffForm): TariffConfig {
  return {
    currency: form.currency,
    flatRate: parseField(form.flatRate),
    touEnabled: form.touEnabled,
    peakRate: parseField(form.peakRate),
    offPeakRate: parseField(form.offPeakRate),
    peakSharePct: form.peakSharePct,
    carbonIntensityGPerKwh: parseField(form.carbonIntensityGPerKwh),
  };
}

function parseApplianceRows(rows: readonly ApplianceFormRow[]): ApplianceItem[] {
  return rows.map((row) => ({
    id: row.id,
    name: row.name.trim() || '-',
    activeWatts: parseField(row.activeWatts),
    dutyCyclePct: parseField(row.dutyCyclePct),
    standbyWatts: parseField(row.standbyWatts),
    hoursPerDay: parseField(row.hoursPerDay),
    daysPerWeek: parseField(row.daysPerWeek),
    quantity: parseField(row.quantity),
  }));
}

function formatMoney(lang: AppProps['lang'], value: number, currency: CurrencyCode): string {
  const decimals = CURRENCY_DECIMALS[currency];
  return formatNumber(lang, value, {
    style: 'currency',
    currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function formatRate(lang: AppProps['lang'], value: number, currency: CurrencyCode): string {
  const decimals = CURRENCY_DECIMALS[currency];
  return formatNumber(lang, value, {
    style: 'currency',
    currency,
    minimumFractionDigits: decimals === 0 ? 0 : 2,
    maximumFractionDigits: decimals === 0 ? 0 : 4,
  });
}

function truncateLabel(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, Math.max(1, maxLen - 1))}…`;
}

type ShareChartRow = {
  key: string;
  label: string;
  activeCost: number;
  standbyCost: number;
  totalCost: number;
  sharePct: number;
};

function ApplianceShareChart({
  lang,
  ui,
  summary,
  currency,
}: {
  lang: AppProps['lang'];
  ui: Record<string, string>;
  summary: LoadSummary;
  currency: CurrencyCode;
}) {
  const chartRows: ShareChartRow[] = useMemo(() => {
    const topLimit = 8;
    const head = summary.items.slice(0, topLimit).map((item) => ({
      key: item.id,
      label: item.quantity > 1 ? `${item.name} ×${item.quantity}` : item.name,
      activeCost: item.activeAnnualCost,
      standbyCost: item.standbyAnnualCost,
      totalCost: item.annualCost,
      sharePct: item.costSharePct,
    }));
    if (summary.items.length > topLimit) {
      const rest = summary.items.slice(topLimit);
      const activeCost = rest.reduce((acc, item) => acc + item.activeAnnualCost, 0);
      const standbyCost = rest.reduce((acc, item) => acc + item.standbyAnnualCost, 0);
      const totalCost = activeCost + standbyCost;
      const sharePct = rest.reduce((acc, item) => acc + item.costSharePct, 0);
      head.push({
        key: 'other-group',
        label: ui.otherGroupLabel,
        activeCost,
        standbyCost,
        totalCost,
        sharePct,
      });
    }
    return head;
  }, [summary, ui.otherGroupLabel]);

  if (chartRows.length === 0) return null;

  const maxCost = Math.max(
    ...chartRows.map((row) => row.totalCost),
    0.0001,
  );
  const width = 520;
  const padX = 12;
  const legendH = 26;
  const rowH = 40;
  const height = legendH + chartRows.length * rowH + 10;
  const barW = width - padX * 2;
  const barH = 12;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      role="img"
      aria-label={ui.chartShareAria}
      style={{ display: 'block', maxWidth: '100%', height: 'auto' }}
    >
      <rect x={padX} y={6} width={10} height={10} rx={2} fill={COLOR_ACTIVE} />
      <text
        x={padX + 16}
        y={15}
        fontSize={12}
        fill="currentColor"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {ui.activeLabel}
      </text>
      <rect x={padX + 140} y={6} width={10} height={10} rx={2} fill={COLOR_STANDBY} />
      <text
        x={padX + 156}
        y={15}
        fontSize={12}
        fill="currentColor"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {ui.standbyLabel}
      </text>

      {chartRows.map((row, idx) => {
        const y = legendH + idx * rowH;
        const totalW = Math.max(0, (row.totalCost / maxCost) * barW);
        const activeW = row.totalCost > 0 ? (row.activeCost / row.totalCost) * totalW : 0;
        const standbyW = Math.max(0, totalW - activeW);
        const metricText = `${formatMoney(lang, row.totalCost, currency)} (${formatPercent(lang, row.sharePct / 100)})`;
        return (
          <g key={row.key}>
            <text
              x={padX}
              y={y + 13}
              fontSize={12}
              fill="currentColor"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {truncateLabel(row.label, 34)}
            </text>
            <text
              x={width - padX}
              y={y + 13}
              fontSize={12}
              textAnchor="end"
              fill="currentColor"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {metricText}
            </text>
            <rect
              x={padX}
              y={y + 20}
              width={barW}
              height={barH}
              rx={4}
              fill={COLOR_TRACK}
            />
            {activeW > 0 && (
              <rect
                x={padX}
                y={y + 20}
                width={activeW}
                height={barH}
                rx={standbyW > 0.5 ? 2 : 4}
                fill={COLOR_ACTIVE}
              />
            )}
            {standbyW > 0.5 && (
              <rect
                x={padX + activeW}
                y={y + 20}
                width={standbyW}
                height={barH}
                rx={2}
                fill={COLOR_STANDBY}
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}

function PeriodCostChart({
  lang,
  ui,
  summary,
  currency,
}: {
  lang: AppProps['lang'];
  ui: Record<string, string>;
  summary: LoadSummary;
  currency: CurrencyCode;
}) {
  const periods = [
    {
      key: 'daily',
      label: ui.dailyLabel,
      kwh: summary.totalDailyKwh,
      activeCost: summary.activeDailyCost,
      standbyCost: summary.standbyDailyCost,
      totalCost: summary.totalDailyCost,
    },
    {
      key: 'monthly',
      label: ui.monthlyLabel,
      kwh: summary.totalMonthlyKwh,
      activeCost: summary.activeMonthlyCost,
      standbyCost: summary.standbyMonthlyCost,
      totalCost: summary.totalMonthlyCost,
    },
    {
      key: 'annual',
      label: ui.annualLabel,
      kwh: summary.totalAnnualKwh,
      activeCost: summary.activeAnnualCost,
      standbyCost: summary.standbyAnnualCost,
      totalCost: summary.totalAnnualCost,
    },
  ];

  const width = 520;
  const padX = 12;
  const barW = width - padX * 2;
  const height = 186;
  const fmtKwh = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtCo2 = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      role="img"
      aria-label={ui.chartPeriodAria}
      style={{ display: 'block', maxWidth: '100%', height: 'auto' }}
    >
      {periods.map((period, idx) => {
        const y = 10 + idx * 44;
        const activeW =
          period.totalCost > 0 ? (period.activeCost / period.totalCost) * barW : 0;
        const standbyW = Math.max(0, barW - activeW);
        const rightText = `${formatMoney(lang, period.totalCost, currency)} · ${fmtKwh(period.kwh)} ${ui.unitKwh}`;
        return (
          <g key={period.key}>
            <text
              x={padX}
              y={y + 12}
              fontSize={12}
              fontWeight={600}
              fill="currentColor"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {period.label}
            </text>
            <text
              x={width - padX}
              y={y + 12}
              fontSize={12}
              textAnchor="end"
              fill="currentColor"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {rightText}
            </text>
            <rect x={padX} y={y + 19} width={barW} height={14} rx={5} fill={COLOR_TRACK} />
            {period.totalCost > 0 && activeW > 0 && (
              <rect
                x={padX}
                y={y + 19}
                width={activeW}
                height={14}
                rx={standbyW > 0.5 ? 2 : 5}
                fill={COLOR_ACTIVE}
              />
            )}
            {period.totalCost > 0 && standbyW > 0.5 && (
              <rect
                x={padX + activeW}
                y={y + 19}
                width={standbyW}
                height={14}
                rx={2}
                fill={COLOR_STANDBY}
              />
            )}
          </g>
        );
      })}

      <g>
        <line
          x1={padX}
          y1={146}
          x2={width - padX}
          y2={146}
          stroke="currentColor"
          strokeOpacity={0.18}
          strokeWidth={1}
        />
        <rect x={padX} y={158} width={10} height={10} rx={2} fill={COLOR_CARBON} />
        <text
          x={padX + 16}
          y={167}
          fontSize={12}
          fill="currentColor"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {ui.chartCarbonLabel}
        </text>
        <text
          x={width - padX}
          y={167}
          fontSize={13}
          fontWeight={600}
          textAnchor="end"
          fill="currentColor"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {`${fmtCo2(summary.annualCo2Kg)} ${ui.unitKgCo2}`}
        </text>
      </g>
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const nextIdRef = useRef(1);
  const isRtl = getLocale(lang).dir === 'rtl';

  const makeNameLookup = (libraryId: string): string =>
    ui[`lib_${libraryId}`] || libraryId;

  const [activeHomePreset, setActiveHomePreset] = useState<HomePresetId | ''>('apartment-2br');
  const [activeRatePreset, setActiveRatePreset] = useState<RatePresetId | ''>('us-avg');
  const [tariffForm, setTariffForm] = useState<TariffForm>(() => toTariffForm(DEFAULT_TARIFF));
  const [rows, setRows] = useState<ApplianceFormRow[]>(() =>
    buildPresetAppliances('apartment-2br', (id) => ui[`lib_${id}`] || id).map(toFormRow),
  );
  const [selectedCategory, setSelectedCategory] = useState<ApplianceCategory | 'all'>('all');
  const [limitAlert, setLimitAlert] = useState(false);

  const [upgradeForm, setUpgradeForm] = useState<UpgradeForm>({
    oldWatts: String(DEFAULT_UPGRADE_INPUT.oldWatts),
    oldDutyCyclePct: String(DEFAULT_UPGRADE_INPUT.oldDutyCyclePct),
    oldStandbyWatts: String(DEFAULT_UPGRADE_INPUT.oldStandbyWatts),
    newWatts: String(DEFAULT_UPGRADE_INPUT.newWatts),
    newDutyCyclePct: String(DEFAULT_UPGRADE_INPUT.newDutyCyclePct),
    newStandbyWatts: String(DEFAULT_UPGRADE_INPUT.newStandbyWatts),
    hoursPerDay: String(DEFAULT_UPGRADE_INPUT.hoursPerDay),
    daysPerWeek: String(DEFAULT_UPGRADE_INPUT.daysPerWeek),
    quantity: String(DEFAULT_UPGRADE_INPUT.quantity),
    purchasePrice: String(DEFAULT_UPGRADE_INPUT.purchasePrice),
  });

  const tariff = useMemo(() => parseTariffForm(tariffForm), [tariffForm]);
  const parsedAppliances = useMemo(() => parseApplianceRows(rows), [rows]);

  const tariffValid =
    Number.isFinite(tariff.flatRate) &&
    tariff.flatRate >= 0 &&
    tariff.flatRate <= MAX_RATE &&
    Number.isFinite(tariff.carbonIntensityGPerKwh) &&
    tariff.carbonIntensityGPerKwh >= 0 &&
    tariff.carbonIntensityGPerKwh <= MAX_CARBON_INTENSITY &&
    (!tariff.touEnabled ||
      (Number.isFinite(tariff.peakRate) &&
        tariff.peakRate >= 0 &&
        tariff.peakRate <= MAX_RATE &&
        Number.isFinite(tariff.offPeakRate) &&
        tariff.offPeakRate >= 0 &&
        tariff.offPeakRate <= MAX_RATE &&
        Number.isFinite(tariff.peakSharePct) &&
        tariff.peakSharePct >= 0 &&
        tariff.peakSharePct <= 100));

  const summary = useMemo(
    () => (tariffValid ? calculateLoadSummary(parsedAppliances, tariff) : null),
    [parsedAppliances, tariff, tariffValid],
  );

  const upgradeResult = useMemo(() => {
    if (!summary) return null;
    return calculateUpgradePayback({
      oldWatts: parseField(upgradeForm.oldWatts),
      oldDutyCyclePct: parseField(upgradeForm.oldDutyCyclePct),
      oldStandbyWatts: parseField(upgradeForm.oldStandbyWatts),
      newWatts: parseField(upgradeForm.newWatts),
      newDutyCyclePct: parseField(upgradeForm.newDutyCyclePct),
      newStandbyWatts: parseField(upgradeForm.newStandbyWatts),
      hoursPerDay: parseField(upgradeForm.hoursPerDay),
      daysPerWeek: parseField(upgradeForm.daysPerWeek),
      quantity: parseField(upgradeForm.quantity),
      purchasePrice: parseField(upgradeForm.purchasePrice),
      ratePerKwh: summary.effectiveRate,
      carbonIntensityGPerKwh: tariff.carbonIntensityGPerKwh,
    });
  }, [summary, tariff.carbonIntensityGPerKwh, upgradeForm]);

  const applyHomePreset = (presetId: HomePresetId) => {
    setActiveHomePreset(presetId);
    setLimitAlert(false);
    setRows(buildPresetAppliances(presetId, makeNameLookup).map(toFormRow));
  };

  const applyRatePreset = (presetId: RatePresetId) => {
    const preset = RATE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActiveRatePreset(presetId);
    setTariffForm((prev) => ({
      ...prev,
      currency: preset.currency,
      flatRate: String(preset.flatRate),
      peakRate: String(preset.peakRate),
      offPeakRate: String(preset.offPeakRate),
      peakSharePct: preset.peakSharePct,
      carbonIntensityGPerKwh: String(preset.carbonIntensityGPerKwh),
    }));
  };

  const addLibraryAppliance = (lib: LibraryAppliance) => {
    if (rows.length >= MAX_APPLIANCES) {
      setLimitAlert(true);
      return;
    }
    setLimitAlert(false);
    setActiveHomePreset('');
    const seq = nextIdRef.current;
    nextIdRef.current += 1;
    setRows((prev) => [
      ...prev,
      toFormRow({
        id: `lib-${lib.id}-${seq}`,
        name: makeNameLookup(lib.id),
        activeWatts: lib.activeWatts,
        dutyCyclePct: lib.dutyCyclePct,
        standbyWatts: lib.standbyWatts,
        hoursPerDay: lib.hoursPerDay,
        daysPerWeek: lib.daysPerWeek,
        quantity: lib.quantity,
      }),
    ]);
  };

  const addCustomAppliance = () => {
    if (rows.length >= MAX_APPLIANCES) {
      setLimitAlert(true);
      return;
    }
    setLimitAlert(false);
    setActiveHomePreset('');
    const seq = nextIdRef.current;
    nextIdRef.current += 1;
    setRows((prev) => [
      ...prev,
      {
        id: `custom-${seq}`,
        name: `${ui.customApplianceName} ${seq}`,
        activeWatts: '100',
        dutyCyclePct: '100',
        standbyWatts: '2',
        hoursPerDay: '4',
        daysPerWeek: '7',
        quantity: '1',
      },
    ]);
  };

  const updateRow = (id: string, field: keyof ApplianceFormRow, value: string) => {
    setActiveHomePreset('');
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row)),
    );
  };

  const removeRow = (id: string) => {
    setLimitAlert(false);
    setActiveHomePreset('');
    setRows((prev) => prev.filter((row) => row.id !== id));
  };

  const clearAllRows = () => {
    setLimitAlert(false);
    setActiveHomePreset('');
    setRows([]);
  };

  const libraryItems: readonly LibraryAppliance[] = APPLIANCE_LIBRARY;
  const filteredLibrary =
    selectedCategory === 'all'
      ? libraryItems
      : libraryItems.filter((item) => item.category === selectedCategory);

  const fmtKwh = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtOne = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const fmtCo2 = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const fmtKw = (watts: number) =>
    formatNumber(lang, watts / 1000, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const summaryText = summary
    ? [
        ui.summaryTitle,
        `${ui.effectiveRateLabel}: ${formatRate(lang, summary.effectiveRate, tariffForm.currency)}${ui.unitPerKwh}`,
        `${ui.dailyLabel}: ${fmtKwh(summary.totalDailyKwh)} ${ui.unitKwh} (${formatMoney(lang, summary.totalDailyCost, tariffForm.currency)})`,
        `${ui.monthlyLabel}: ${fmtKwh(summary.totalMonthlyKwh)} ${ui.unitKwh} (${formatMoney(lang, summary.totalMonthlyCost, tariffForm.currency)})`,
        `${ui.annualLabel}: ${fmtKwh(summary.totalAnnualKwh)} ${ui.unitKwh} (${formatMoney(lang, summary.totalAnnualCost, tariffForm.currency)})`,
        `${ui.standbyVampireLabel}: ${fmtKwh(summary.standbyAnnualKwh)} ${ui.unitKwh} (${formatPercent(lang, summary.standbySharePct / 100)})`,
        `${ui.chartCarbonLabel}: ${fmtCo2(summary.annualCo2Kg)} ${ui.unitKgCo2}`,
        ...summary.items.map(
          (item) =>
            `- ${item.name} ×${item.quantity}: ${fmtKwh(item.monthlyKwh)} ${ui.unitKwh}/${ui.monthlyLabel} · ${formatMoney(lang, item.monthlyCost, tariffForm.currency)} (${formatPercent(lang, item.costSharePct / 100)})`,
        ),
      ].join('\n')
    : '';

  const csvText = summary
    ? buildCsvReport(summary, tariffForm.currency, {
        appliance: ui.csvAppliance,
        qty: ui.csvQty,
        activeW: ui.csvActiveW,
        dutyPct: ui.csvDutyPct,
        standbyW: ui.csvStandbyW,
        hoursDay: ui.csvHoursDay,
        daysWeek: ui.csvDaysWeek,
        dailyKwh: ui.csvDailyKwh,
        monthlyKwh: ui.csvMonthlyKwh,
        annualKwh: ui.csvAnnualKwh,
        monthlyCost: ui.csvMonthlyCost,
        annualCost: ui.csvAnnualCost,
        annualCo2Kg: ui.csvAnnualCo2Kg,
        sharePct: ui.csvSharePct,
        totalRow: ui.csvTotalRow,
      })
    : '';

  return (
    <div className="stack" dir={isRtl ? 'rtl' : undefined}>
      <div className="split">
        <div className="stack">
          <section className="stack">
            <h2>{ui.presetsHeading}</h2>
            <div className="actions" role="group" aria-label={ui.presetsHeading}>
              {HOME_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={activeHomePreset === preset.id ? 'btn primary' : 'btn'}
                  aria-pressed={activeHomePreset === preset.id}
                  onClick={() => applyHomePreset(preset.id)}
                >
                  <IconHome size={16} aria-hidden />
                  {ui[`preset_${preset.id}`]}
                </button>
              ))}
            </div>
          </section>

          <section className="panel stack">
            <h2>{ui.tariffHeading}</h2>

            <div className="stack">
              <span className="meta">{ui.ratePresetsHeading}</span>
              <div className="actions" role="group" aria-label={ui.ratePresetsHeading}>
                {RATE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={activeRatePreset === preset.id ? 'btn primary' : 'btn'}
                    aria-pressed={activeRatePreset === preset.id}
                    onClick={() => applyRatePreset(preset.id)}
                  >
                    {ui[`preset_${preset.id}`]}
                  </button>
                ))}
              </div>
            </div>

            <div className="pair">
              <label>
                {ui.currencyLabel}
                <select
                  value={tariffForm.currency}
                  onChange={(e) => {
                    setActiveRatePreset('');
                    setTariffForm((prev) => ({
                      ...prev,
                      currency: e.target.value as CurrencyCode,
                    }));
                  }}
                >
                  {CURRENCY_CODES.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {ui.flatRateLabel}
                <input
                  type="number"
                  min={0}
                  max={MAX_RATE}
                  step="any"
                  value={tariffForm.flatRate}
                  onChange={(e) => {
                    setActiveRatePreset('');
                    setTariffForm((prev) => ({ ...prev, flatRate: e.target.value }));
                  }}
                />
              </label>
            </div>

            <label>
              {ui.carbonIntensityLabel}
              <input
                type="number"
                min={0}
                max={MAX_CARBON_INTENSITY}
                step="any"
                value={tariffForm.carbonIntensityGPerKwh}
                onChange={(e) =>
                  setTariffForm((prev) => ({
                    ...prev,
                    carbonIntensityGPerKwh: e.target.value,
                  }))
                }
              />
            </label>

            <label className="row">
              <span>{ui.touToggleLabel}</span>
              <input
                type="checkbox"
                checked={tariffForm.touEnabled}
                onChange={(e) =>
                  setTariffForm((prev) => ({ ...prev, touEnabled: e.target.checked }))
                }
              />
            </label>

            {tariffForm.touEnabled && (
              <div className="stack">
                <div className="pair">
                  <label>
                    {ui.peakRateLabel}
                    <input
                      type="number"
                      min={0}
                      max={MAX_RATE}
                      step="any"
                      value={tariffForm.peakRate}
                      onChange={(e) =>
                        setTariffForm((prev) => ({ ...prev, peakRate: e.target.value }))
                      }
                    />
                  </label>
                  <label>
                    {ui.offPeakRateLabel}
                    <input
                      type="number"
                      min={0}
                      max={MAX_RATE}
                      step="any"
                      value={tariffForm.offPeakRate}
                      onChange={(e) =>
                        setTariffForm((prev) => ({ ...prev, offPeakRate: e.target.value }))
                      }
                    />
                  </label>
                </div>
                <Range
                  label={ui.peakShareLabel}
                  value={tariffForm.peakSharePct}
                  min={0}
                  max={100}
                  step={1}
                  unit={ui.unitPct}
                  onChange={(value) =>
                    setTariffForm((prev) => ({ ...prev, peakSharePct: value }))
                  }
                />
              </div>
            )}
          </section>

          <section className="panel stack">
            <div className="row">
              <h2>{ui.appliancesHeading}</h2>
              <span className="meta" dir="ltr">
                {`${rows.length} / ${MAX_APPLIANCES}`}
              </span>
            </div>

            <div className="actions">
              <button
                type="button"
                className="btn primary"
                onClick={addCustomAppliance}
                disabled={rows.length >= MAX_APPLIANCES}
              >
                <IconPlus size={16} aria-hidden />
                {ui.addCustomBtn}
              </button>
              <button
                type="button"
                className="btn"
                onClick={clearAllRows}
                disabled={rows.length === 0}
              >
                <IconTrash size={16} aria-hidden />
                {ui.clearAllBtn}
              </button>
            </div>

            {limitAlert && <p role="alert">{ui.maxAppliancesError}</p>}

            {rows.length === 0 ? (
              <p className="meta">{ui.emptyListNote}</p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colName}</th>
                      <th>{ui.colActiveW}</th>
                      <th>{ui.colDutyPct}</th>
                      <th>{ui.colStandbyW}</th>
                      <th>{ui.colHoursDay}</th>
                      <th>{ui.colDaysWeek}</th>
                      <th>{ui.colQty}</th>
                      <th>{ui.removeApplianceLabel}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.id}>
                        <td>
                          <input
                            type="text"
                            maxLength={MAX_NAME_LENGTH}
                            aria-label={ui.colName}
                            value={row.name}
                            onChange={(e) => updateRow(row.id, 'name', e.target.value)}
                            style={{ minWidth: '8rem' }}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min={0}
                            max={MAX_ACTIVE_WATTS}
                            step="any"
                            aria-label={`${row.name} ${ui.colActiveW}`}
                            value={row.activeWatts}
                            onChange={(e) => updateRow(row.id, 'activeWatts', e.target.value)}
                            style={{ width: '5.5rem' }}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step="any"
                            aria-label={`${row.name} ${ui.colDutyPct}`}
                            value={row.dutyCyclePct}
                            onChange={(e) => updateRow(row.id, 'dutyCyclePct', e.target.value)}
                            style={{ width: '4.5rem' }}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min={0}
                            max={MAX_STANDBY_WATTS}
                            step="any"
                            aria-label={`${row.name} ${ui.colStandbyW}`}
                            value={row.standbyWatts}
                            onChange={(e) => updateRow(row.id, 'standbyWatts', e.target.value)}
                            style={{ width: '4.5rem' }}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min={0}
                            max={MAX_HOURS_PER_DAY}
                            step="any"
                            aria-label={`${row.name} ${ui.colHoursDay}`}
                            value={row.hoursPerDay}
                            onChange={(e) => updateRow(row.id, 'hoursPerDay', e.target.value)}
                            style={{ width: '4.5rem' }}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min={0}
                            max={MAX_DAYS_PER_WEEK}
                            step="any"
                            aria-label={`${row.name} ${ui.colDaysWeek}`}
                            value={row.daysPerWeek}
                            onChange={(e) => updateRow(row.id, 'daysPerWeek', e.target.value)}
                            style={{ width: '4.25rem' }}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min={1}
                            max={MAX_QUANTITY}
                            step={1}
                            aria-label={`${row.name} ${ui.colQty}`}
                            value={row.quantity}
                            onChange={(e) => updateRow(row.id, 'quantity', e.target.value)}
                            style={{ width: '4rem' }}
                          />
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn"
                            aria-label={`${ui.removeApplianceLabel}: ${row.name}`}
                            onClick={() => removeRow(row.id)}
                          >
                            <IconTrash size={16} aria-hidden />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="panel stack">
            <h2>{ui.libraryHeading}</h2>
            <div className="actions" role="group" aria-label={ui.libraryHeading}>
              <button
                type="button"
                className={selectedCategory === 'all' ? 'btn primary' : 'btn'}
                aria-pressed={selectedCategory === 'all'}
                onClick={() => setSelectedCategory('all')}
              >
                {ui.libraryCategoryAll}
              </button>
              {APPLIANCE_CATEGORIES.map((category) => (
                <button
                  key={category}
                  type="button"
                  className={selectedCategory === category ? 'btn primary' : 'btn'}
                  aria-pressed={selectedCategory === category}
                  onClick={() => setSelectedCategory(category)}
                >
                  {ui[`cat_${category}`]}
                </button>
              ))}
            </div>
            <div className="actions">
              {filteredLibrary.map((lib) => (
                <button
                  key={lib.id}
                  type="button"
                  className="btn"
                  disabled={rows.length >= MAX_APPLIANCES}
                  onClick={() => addLibraryAppliance(lib)}
                >
                  <IconPlus size={14} aria-hidden />
                  <span>{ui[`lib_${lib.id}`]}</span>
                  <span className="meta" dir="ltr">
                    {`${lib.activeWatts}${ui.unitW}`}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>

        <div className="stack">
          <section className="panel stack">
            <h2>{ui.resultsHeading}</h2>

            {!tariffValid ? (
              <p role="alert">{ui.errorInvalidTariff}</p>
            ) : !summary ? (
              <p role="alert">{ui.errorInvalidAppliances}</p>
            ) : (
              <div className="stack" aria-live="polite">
                <div className="stack">
                  <span>{ui.estMonthlyCostLabel}</span>
                  <span className="stat" dir="ltr">
                    {formatMoney(lang, summary.totalMonthlyCost, tariffForm.currency)}
                  </span>
                  <span className="meta" dir="ltr">
                    {`${fmtKwh(summary.totalMonthlyKwh)} ${ui.unitKwh} · ${ui.effectiveRateLabel}: ${formatRate(lang, summary.effectiveRate, tariffForm.currency)}${ui.unitPerKwh}`}
                  </span>
                </div>

                <div className="stack">
                  <div className="row">
                    <span>{ui.dailyLabel}</span>
                    <strong dir="ltr">
                      {`${formatMoney(lang, summary.totalDailyCost, tariffForm.currency)} (${fmtKwh(summary.totalDailyKwh)} ${ui.unitKwh})`}
                    </strong>
                  </div>
                  <div className="row">
                    <span>{ui.annualLabel}</span>
                    <strong dir="ltr">
                      {`${formatMoney(lang, summary.totalAnnualCost, tariffForm.currency)} (${fmtKwh(summary.totalAnnualKwh)} ${ui.unitKwh})`}
                    </strong>
                  </div>
                  <div className="row">
                    <span>{ui.standbyVampireLabel}</span>
                    <strong dir="ltr">
                      {`${formatMoney(lang, summary.standbyAnnualCost, tariffForm.currency)} (${formatPercent(lang, summary.standbySharePct / 100)} ${ui.standbyShareNote})`}
                    </strong>
                  </div>
                  <div className="row">
                    <span>{ui.peakConnectedLabel}</span>
                    <strong dir="ltr">{`${fmtKw(summary.peakConnectedWatts)} ${ui.unitKw}`}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.chartCarbonLabel}</span>
                    <strong dir="ltr">{`${fmtCo2(summary.annualCo2Kg)} ${ui.unitKgCo2}`}</strong>
                  </div>
                </div>

                <div className="actions">
                  <Copy common={common} text={summaryText}>
                    {ui.copySummaryBtn}
                  </Copy>
                  <Download
                    common={common}
                    text={csvText}
                    name="electricity-audit.csv"
                    type="text/csv"
                  />
                </div>

                {summary.items.length > 0 && (
                  <div className="stack">
                    <h3>{ui.chartShareHeading}</h3>
                    <ApplianceShareChart
                      lang={lang}
                      ui={ui}
                      summary={summary}
                      currency={tariffForm.currency}
                    />
                  </div>
                )}

                <div className="stack">
                  <h3>{ui.chartPeriodHeading}</h3>
                  <PeriodCostChart
                    lang={lang}
                    ui={ui}
                    summary={summary}
                    currency={tariffForm.currency}
                  />
                </div>

                {summary.touEnabled && (
                  <div className="stack">
                    <h3>{ui.touComparisonHeading}</h3>
                    <div className="table-scroll">
                      <table>
                        <tbody>
                          <tr>
                            <td>{ui.touFlatAnnualLabel}</td>
                            <td dir="ltr">
                              {formatMoney(lang, summary.flatAnnualCost, tariffForm.currency)}
                            </td>
                          </tr>
                          <tr>
                            <td>{ui.touPeakPortionLabel}</td>
                            <td dir="ltr">
                              {formatMoney(lang, summary.touPeakAnnualCost, tariffForm.currency)}
                            </td>
                          </tr>
                          <tr>
                            <td>{ui.touOffPeakPortionLabel}</td>
                            <td dir="ltr">
                              {formatMoney(lang, summary.touOffPeakAnnualCost, tariffForm.currency)}
                            </td>
                          </tr>
                          <tr>
                            <td>
                              <strong>{ui.touTotalAnnualLabel}</strong>
                            </td>
                            <td dir="ltr">
                              <strong>
                                {formatMoney(lang, summary.totalAnnualCost, tariffForm.currency)}
                              </strong>
                            </td>
                          </tr>
                          <tr>
                            <td>
                              {summary.touVsFlatAnnualDiff < -0.001
                                ? ui.touSavingsLabel
                                : summary.touVsFlatAnnualDiff > 0.001
                                  ? ui.touExtraLabel
                                  : ui.touEqualLabel}
                            </td>
                            <td dir="ltr">
                              <strong>
                                {formatMoney(
                                  lang,
                                  Math.abs(summary.touVsFlatAnnualDiff),
                                  tariffForm.currency,
                                )}
                              </strong>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {summary && summary.items.length > 0 && (
            <section className="panel stack">
              <h2>{ui.breakdownHeading}</h2>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colAppliance}</th>
                      <th>{ui.colDailyKwh}</th>
                      <th>{ui.colMonthlyKwh}</th>
                      <th>{ui.colAnnualKwh}</th>
                      <th>{ui.colMonthlyCost}</th>
                      <th>{ui.colAnnualCost}</th>
                      <th>{ui.colCo2Kg}</th>
                      <th>{ui.colSharePct}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.items.map((item) => (
                      <tr key={item.id}>
                        <td>{item.quantity > 1 ? `${item.name} ×${item.quantity}` : item.name}</td>
                        <td dir="ltr">{fmtKwh(item.totalDailyKwh)}</td>
                        <td dir="ltr">{fmtKwh(item.monthlyKwh)}</td>
                        <td dir="ltr">{fmtKwh(item.annualKwh)}</td>
                        <td dir="ltr">
                          {formatMoney(lang, item.monthlyCost, tariffForm.currency)}
                        </td>
                        <td dir="ltr">
                          {formatMoney(lang, item.annualCost, tariffForm.currency)}
                        </td>
                        <td dir="ltr">{fmtCo2(item.annualCo2Kg)}</td>
                        <td dir="ltr">{formatPercent(lang, item.costSharePct / 100)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      </div>

      <section className="panel stack">
        <h2>{ui.upgradeHeading}</h2>
        <div className="split">
          <div className="stack">
            <div className="pair">
              <label>
                {ui.upgradeOldWatts}
                <input
                  type="number"
                  min={0}
                  max={MAX_ACTIVE_WATTS}
                  step="any"
                  value={upgradeForm.oldWatts}
                  onChange={(e) =>
                    setUpgradeForm((prev) => ({ ...prev, oldWatts: e.target.value }))
                  }
                />
              </label>
              <label>
                {ui.upgradeNewWatts}
                <input
                  type="number"
                  min={0}
                  max={MAX_ACTIVE_WATTS}
                  step="any"
                  value={upgradeForm.newWatts}
                  onChange={(e) =>
                    setUpgradeForm((prev) => ({ ...prev, newWatts: e.target.value }))
                  }
                />
              </label>
            </div>
            <div className="pair">
              <label>
                {ui.upgradeOldDuty}
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  value={upgradeForm.oldDutyCyclePct}
                  onChange={(e) =>
                    setUpgradeForm((prev) => ({ ...prev, oldDutyCyclePct: e.target.value }))
                  }
                />
              </label>
              <label>
                {ui.upgradeNewDuty}
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  value={upgradeForm.newDutyCyclePct}
                  onChange={(e) =>
                    setUpgradeForm((prev) => ({ ...prev, newDutyCyclePct: e.target.value }))
                  }
                />
              </label>
            </div>
            <div className="pair">
              <label>
                {ui.upgradeOldStandby}
                <input
                  type="number"
                  min={0}
                  max={MAX_STANDBY_WATTS}
                  step="any"
                  value={upgradeForm.oldStandbyWatts}
                  onChange={(e) =>
                    setUpgradeForm((prev) => ({ ...prev, oldStandbyWatts: e.target.value }))
                  }
                />
              </label>
              <label>
                {ui.upgradeNewStandby}
                <input
                  type="number"
                  min={0}
                  max={MAX_STANDBY_WATTS}
                  step="any"
                  value={upgradeForm.newStandbyWatts}
                  onChange={(e) =>
                    setUpgradeForm((prev) => ({ ...prev, newStandbyWatts: e.target.value }))
                  }
                />
              </label>
            </div>
            <div className="pair">
              <label>
                {ui.upgradeHoursDay}
                <input
                  type="number"
                  min={0}
                  max={MAX_HOURS_PER_DAY}
                  step="any"
                  value={upgradeForm.hoursPerDay}
                  onChange={(e) =>
                    setUpgradeForm((prev) => ({ ...prev, hoursPerDay: e.target.value }))
                  }
                />
              </label>
              <label>
                {ui.upgradeDaysWeek}
                <input
                  type="number"
                  min={0}
                  max={MAX_DAYS_PER_WEEK}
                  step="any"
                  value={upgradeForm.daysPerWeek}
                  onChange={(e) =>
                    setUpgradeForm((prev) => ({ ...prev, daysPerWeek: e.target.value }))
                  }
                />
              </label>
            </div>
            <div className="pair">
              <label>
                {ui.upgradeQty}
                <input
                  type="number"
                  min={1}
                  max={MAX_QUANTITY}
                  step={1}
                  value={upgradeForm.quantity}
                  onChange={(e) =>
                    setUpgradeForm((prev) => ({ ...prev, quantity: e.target.value }))
                  }
                />
              </label>
              <label>
                {`${ui.upgradePrice} (${tariffForm.currency})`}
                <input
                  type="number"
                  min={0}
                  max={MAX_UPGRADE_PRICE}
                  step="any"
                  value={upgradeForm.purchasePrice}
                  onChange={(e) =>
                    setUpgradeForm((prev) => ({ ...prev, purchasePrice: e.target.value }))
                  }
                />
              </label>
            </div>
          </div>

          <div className="stack" aria-live="polite">
            {!summary ? (
              <p className="meta">{ui.errorInvalidTariff}</p>
            ) : !upgradeResult ? (
              <p role="alert">{ui.errorInvalidUpgrade}</p>
            ) : (
              <div className="stack">
                <div className="stack">
                  <span>{ui.upgradePaybackLabel}</span>
                  <span className="stat" dir="ltr">
                    {upgradeResult.paybackMonths === 0
                      ? ui.upgradeInstantPayback
                      : upgradeResult.paybackMonths !== null &&
                          upgradeResult.paybackYears !== null
                        ? `${fmtOne(upgradeResult.paybackMonths)} ${ui.upgradeMonthsUnit}`
                        : ui.upgradeNoPayback}
                  </span>
                  {upgradeResult.paybackYears !== null && upgradeResult.paybackMonths !== 0 && (
                    <span className="meta" dir="ltr">
                      {`${fmtOne(upgradeResult.paybackYears)} ${ui.upgradeYearsUnit}`}
                    </span>
                  )}
                  {upgradeResult.status === 'same' && (
                    <span className="meta">{ui.upgradeSameNote}</span>
                  )}
                  {upgradeResult.status === 'costs-more' && (
                    <span className="meta">{ui.upgradeCostsMoreNote}</span>
                  )}
                </div>
                <div className="stack">
                  <div className="row">
                    <span>{ui.upgradeSavedKwh}</span>
                    <strong dir="ltr">{`${fmtKwh(upgradeResult.savedAnnualKwh)} ${ui.unitKwh}`}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.upgradeSavedMonthly}</span>
                    <strong dir="ltr">
                      {formatMoney(lang, upgradeResult.savedMonthlyCost, tariffForm.currency)}
                    </strong>
                  </div>
                  <div className="row">
                    <span>{ui.upgradeSavedAnnual}</span>
                    <strong dir="ltr">
                      {formatMoney(lang, upgradeResult.savedAnnualCost, tariffForm.currency)}
                    </strong>
                  </div>
                  <div className="row">
                    <span>{ui.upgradeSavedCo2}</span>
                    <strong dir="ltr">{`${fmtCo2(upgradeResult.savedAnnualCo2Kg)} ${ui.unitKgCo2}`}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.upgradeTenYearNet}</span>
                    <strong dir="ltr">
                      {formatMoney(lang, upgradeResult.tenYearNetSavings, tariffForm.currency)}
                    </strong>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
