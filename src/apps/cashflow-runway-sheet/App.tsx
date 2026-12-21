import { useId, useMemo, useRef, useState, type ChangeEvent, type CSSProperties } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCircleCheck,
  IconDownload,
  IconPlus,
  IconRefresh,
  IconShieldLock,
  IconSparkles,
  IconTable,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BASELINE_SCENARIO,
  BOUNDS,
  CURRENCIES,
  FREQUENCIES,
  HORIZONS,
  INFLOW_CATEGORIES,
  OUTFLOW_CATEGORIES,
  addMonths,
  buildCsvProjection,
  calculateProjection,
  computeGroupedBarGeometry,
  computeRunwayCurveGeometry,
  createSampleDocument,
  exportDocumentJson,
  importDocumentJson,
  isValidMonth,
  validateCashflowItemInput,
  type CashflowCategory,
  type CashflowDocument,
  type CashflowItem,
  type CashflowSide,
  type CurrencyCode,
  type DefaultStatus,
  type Frequency,
  type HorizonMonths,
  type ImportErrorCode,
  type InflowCategory,
  type ItemValidationErrorCode,
  type MonthlyProjection,
  type OutflowCategory,
} from './cashflow';

const CATEGORY_LABEL_KEYS: Record<CashflowCategory, string> = {
  revenue: 'catRevenue',
  services: 'catServices',
  grant: 'catGrant',
  'other-inflow': 'catOtherInflow',
  payroll: 'catPayroll',
  cloud: 'catCloud',
  marketing: 'catMarketing',
  rent: 'catRent',
  tax: 'catTax',
  'other-outflow': 'catOtherOutflow',
};

const FREQUENCY_LABEL_KEYS: Record<Frequency, string> = {
  monthly: 'freqMonthly',
  quarterly: 'freqQuarterly',
  annual: 'freqAnnual',
  'one-time': 'freqOneTime',
};

const IMPORT_ERROR_KEYS: Record<ImportErrorCode, string> = {
  TOO_LARGE: 'errTooLarge',
  INVALID_JSON: 'errInvalidJson',
  INVALID_SCHEMA: 'errInvalidSchema',
  UNSUPPORTED_VERSION: 'errUnsupportedVersion',
  INVALID_CURRENCY: 'errInvalidCurrency',
  INVALID_HORIZON: 'errInvalidHorizon',
  INVALID_START_MONTH: 'errInvalidStartMonth',
  INVALID_STARTING_CASH: 'errInvalidStartingCash',
  INVALID_ITEMS: 'errInvalidItems',
  DUPLICATE_ITEM_ID: 'errDuplicateItemId',
  INVALID_ITEM: 'errInvalidItem',
  INVALID_SCENARIO: 'errInvalidScenario',
};

const ITEM_ERROR_KEYS: Record<ItemValidationErrorCode, string> = {
  NAME_REQUIRED: 'errNameRequired',
  NAME_TOO_LONG: 'errNameTooLong',
  AMOUNT_INVALID: 'errAmountInvalid',
  START_MONTH_INVALID: 'errStartMonthInvalid',
  END_MONTH_INVALID: 'errEndMonthInvalid',
  END_BEFORE_START: 'errEndBeforeStart',
  ITEM_LIMIT: 'errItemLimit',
};

function fmtMoney(lang: AppProps['lang'], value: number, currency: CurrencyCode): string {
  return formatNumber(lang, Math.round(value), {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

function fmtSignedMoney(lang: AppProps['lang'], value: number, currency: CurrencyCode): string {
  const rounded = Math.round(value);
  const absFormatted = fmtMoney(lang, Math.abs(rounded), currency);
  if (rounded > 0) return `+${absFormatted}`;
  if (rounded < 0) return `-${absFormatted}`;
  return absFormatted;
}

function fmtCompactMoney(lang: AppProps['lang'], value: number, currency: CurrencyCode): string {
  return formatNumber(lang, value, {
    style: 'currency',
    currency,
    notation: 'compact',
    maximumFractionDigits: Math.abs(value) >= 1_000_000 ? 2 : 1,
  });
}

function fmtSignedPercent(lang: AppProps['lang'], pctPoints: number): string {
  const formatted = formatPercent(lang, Math.abs(pctPoints) / 100);
  if (pctPoints > 0) return `+${formatted}`;
  if (pctPoints < 0) return `-${formatted}`;
  return formatted;
}

function fmtGrowthLabel(lang: AppProps['lang'], pctPoints: number): string {
  const formatted = formatNumber(lang, Math.abs(pctPoints), {
    minimumFractionDigits: pctPoints % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 1,
  });
  if (pctPoints > 0) return `+${formatted}%`;
  if (pctPoints < 0) return `-${formatted}%`;
  return `${formatted}%`;
}

function triggerFileDownload(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function statusColors(status: DefaultStatus): { fg: string; border: string; bg: string } {
  if (status === 'default-alive') {
    return { fg: '#166534', border: '#16a34a', bg: 'rgba(22, 163, 74, 0.1)' };
  }
  if (status === 'watch') {
    return { fg: '#92400e', border: '#d97706', bg: 'rgba(217, 119, 6, 0.12)' };
  }
  return { fg: '#991b1b', border: '#dc2626', bg: 'rgba(220, 38, 38, 0.1)' };
}

function statusText(status: DefaultStatus, ui: Record<string, string>): string {
  if (status === 'default-alive') return ui.statusDefaultAlive;
  if (status === 'watch') return ui.statusWatch;
  return ui.statusDefaultDead;
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const uid = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [doc, setDoc] = useState<CashflowDocument>(() => createSampleDocument());
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const [barsMode, setBarsMode] = useState<'scenario' | 'baseline'>('scenario');
  const [tableMode, setTableMode] = useState<'scenario' | 'baseline'>('scenario');
  const [hoveredCurveIdx, setHoveredCurveIdx] = useState<number | null>(null);
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);

  const [showBackup, setShowBackup] = useState(false);
  const [backupTab, setBackupTab] = useState<'json' | 'csv' | 'summary'>('json');

  // New inflow draft
  const [inName, setInName] = useState('');
  const [inCat, setInCat] = useState<InflowCategory>('revenue');
  const [inAmount, setInAmount] = useState('');
  const [inFreq, setInFreq] = useState<Frequency>('monthly');
  const [inStart, setInStart] = useState('2027-01');
  const [inEnd, setInEnd] = useState('');

  // New outflow draft
  const [outName, setOutName] = useState('');
  const [outCat, setOutCat] = useState<OutflowCategory>('payroll');
  const [outAmount, setOutAmount] = useState('');
  const [outFreq, setOutFreq] = useState<Frequency>('monthly');
  const [outStart, setOutStart] = useState('2027-01');
  const [outEnd, setOutEnd] = useState('');

  const numStyle: CSSProperties = {
    fontVariantNumeric: 'tabular-nums',
    direction: 'ltr',
  };

  const baseline = useMemo(
    () =>
      calculateProjection(doc, {
        ...BASELINE_SCENARIO,
        fundingMonth: doc.startMonth,
      }),
    [doc],
  );

  const scenario = useMemo(() => calculateProjection(doc), [doc]);

  const horizonMonthOptions: string[] = useMemo(() => {
    const start = isValidMonth(doc.startMonth) ? doc.startMonth : '2027-01';
    return Array.from({ length: doc.horizonMonths }, (_, i) => addMonths(start, i));
  }, [doc.startMonth, doc.horizonMonths]);

  const curveGeo = useMemo(
    () => computeRunwayCurveGeometry(baseline.rows, scenario.rows, doc.startingCash, 680, 270),
    [baseline.rows, scenario.rows, doc.startingCash],
  );

  const barSourceRows: MonthlyProjection[] =
    barsMode === 'scenario' ? scenario.rows : baseline.rows;
  const barGeo = useMemo(() => computeGroupedBarGeometry(barSourceRows, 680, 250), [barSourceRows]);

  const tableRows: MonthlyProjection[] =
    tableMode === 'scenario' ? scenario.rows : baseline.rows;
  const tableSummary = tableMode === 'scenario' ? scenario : baseline;

  const inflowItems: CashflowItem[] = useMemo(
    () => doc.items.filter((item) => item.side === 'inflow'),
    [doc.items],
  );
  const outflowItems: CashflowItem[] = useMemo(
    () => doc.items.filter((item) => item.side === 'outflow'),
    [doc.items],
  );

  const activeTroughPoint = useMemo(() => {
    const idx = scenario.rows.findIndex((r) => r.month === scenario.lowestCash.month);
    return idx >= 0 ? curveGeo.scenarioPoints[idx] : null;
  }, [scenario.rows, scenario.lowestCash.month, curveGeo.scenarioPoints]);

  const exportJsonText = useMemo(
    () =>
      exportDocumentJson({
        ...doc,
        exportedAt: new Date().toISOString().slice(0, 10),
      }),
    [doc],
  );

  const exportCsvText = useMemo(
    () => buildCsvProjection(baseline.rows, scenario.rows, doc.currency),
    [baseline.rows, scenario.rows, doc.currency],
  );

  const formatRunwayLabel = (
    proj: typeof scenario,
  ): string => {
    if (proj.runwayMonths !== null) {
      return `${formatNumber(lang, proj.runwayMonths, {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      })} ${ui.kpiMonthsUnit}`;
    }
    const lastRow = proj.rows[proj.rows.length - 1];
    if (lastRow && lastRow.netCashflow >= 0) {
      return ui.kpiCashflowPositive;
    }
    return `>${doc.horizonMonths} ${ui.kpiMonthsUnit}`;
  };

  const summaryText = useMemo(() => {
    const lines: string[] = [
      `${ui.sumTitle} (${doc.startMonth}, ${doc.horizonMonths} ${ui.horizonMonthsOption})`,
      `${ui.sumStartingCash}: ${fmtMoney(lang, doc.startingCash, doc.currency)}`,
      `${ui.sumScenario}: ${ui.sumGrowth} ${fmtGrowthLabel(lang, doc.scenario.monthlyRevenueGrowthPct)}, ${ui.sumExpenses} ${fmtSignedPercent(lang, doc.scenario.expenseAdjustPct)}, ${ui.sumFunding} ${fmtMoney(lang, doc.scenario.fundingInjection, doc.currency)} (${doc.scenario.fundingMonth})`,
      `${ui.sumBaselineRunway}: ${formatRunwayLabel(baseline)}${baseline.zeroCashMonth ? ` (${baseline.zeroCashMonth})` : ''}`,
      `${ui.sumScenarioRunway}: ${formatRunwayLabel(scenario)}${scenario.zeroCashMonth ? ` (${scenario.zeroCashMonth})` : ''}`,
      `${ui.sumStatus}: ${statusText(scenario.status, ui)}`,
      `${ui.sumLowestCash}: ${fmtMoney(lang, scenario.lowestCash.amount, doc.currency)} (${scenario.lowestCash.month})`,
      `${ui.sumEndingCash}: ${fmtMoney(lang, scenario.finalClosingCash, doc.currency)} (${ui.kpiBaselineLabel}: ${fmtMoney(lang, baseline.finalClosingCash, doc.currency)})`,
      `${ui.sumReconciled}: ${scenario.allReconciled && baseline.allReconciled ? ui.sumYes : ui.sumNo}`,
    ];
    return lines.join('\n');
  }, [doc, baseline, scenario, lang, ui]);

  const clearFeedback = () => {
    setErrorMsg('');
    setStatusMsg('');
  };

  const handleAddItem = (side: CashflowSide) => {
    clearFeedback();
    const res = validateCashflowItemInput(
      side === 'inflow'
        ? {
            name: inName,
            side: 'inflow',
            category: inCat,
            amountRaw: inAmount,
            frequency: inFreq,
            startMonth: inStart,
            endMonthRaw: inEnd,
          }
        : {
            name: outName,
            side: 'outflow',
            category: outCat,
            amountRaw: outAmount,
            frequency: outFreq,
            startMonth: outStart,
            endMonthRaw: outEnd,
          },
      doc.items.length,
    );

    if (!res.ok) {
      setErrorMsg(ui[ITEM_ERROR_KEYS[res.errorCode]]);
      return;
    }

    setDoc((prev) => ({
      ...prev,
      items: [...prev.items, res.item],
    }));

    if (side === 'inflow') {
      setInName('');
      setInAmount('');
      setInEnd('');
    } else {
      setOutName('');
      setOutAmount('');
      setOutEnd('');
    }
    setStatusMsg(ui.statusItemAdded);
  };

  const handleDeleteItem = (id: string) => {
    clearFeedback();
    setDoc((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.id !== id),
    }));
    setStatusMsg(ui.statusItemDeleted);
  };

  const handleResetSample = () => {
    clearFeedback();
    const sample = createSampleDocument();
    setDoc(sample);
    setInStart(sample.startMonth);
    setOutStart(sample.startMonth);
    setHoveredCurveIdx(null);
    setHoveredBarIdx(null);
    setStatusMsg(ui.statusReset);
  };

  const handleResetScenario = () => {
    clearFeedback();
    setDoc((prev) => ({
      ...prev,
      scenario: {
        monthlyRevenueGrowthPct: 0,
        expenseAdjustPct: 0,
        fundingInjection: 0,
        fundingMonth: prev.startMonth,
      },
    }));
    setStatusMsg(ui.statusScenarioReset);
  };

  const handleExportJson = () => {
    clearFeedback();
    triggerFileDownload(
      exportJsonText,
      `cashflow-runway-${doc.startMonth}.json`,
      'application/json',
    );
    setStatusMsg(ui.statusJsonExported);
  };

  const handleExportCsv = () => {
    clearFeedback();
    triggerFileDownload(exportCsvText, `cashflow-runway-${doc.startMonth}.csv`, 'text/csv');
    setStatusMsg(ui.statusCsvExported);
  };

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    clearFeedback();
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > BOUNDS.maxJsonBytes) {
      setErrorMsg(ui.errTooLarge);
      return;
    }
    try {
      const text = await file.text();
      const result = importDocumentJson(text);
      if (!result.ok) {
        setErrorMsg(ui[IMPORT_ERROR_KEYS[result.errorCode]]);
        return;
      }
      setDoc(result.document);
      setInStart(result.document.startMonth);
      setOutStart(result.document.startMonth);
      setHoveredCurveIdx(null);
      setHoveredBarIdx(null);
      setStatusMsg(ui.statusImported);
    } catch {
      setErrorMsg(ui.errFileRead);
    }
  };

  const allReconciled = baseline.allReconciled && scenario.allReconciled;
  const maxDelta = Math.max(baseline.reconciliationDelta, scenario.reconciliationDelta);
  const sColor = statusColors(scenario.status);

  const hoveredCurveRow =
    hoveredCurveIdx !== null ? scenario.rows[hoveredCurveIdx] ?? null : null;
  const hoveredBaseRow =
    hoveredCurveIdx !== null ? baseline.rows[hoveredCurveIdx] ?? null : null;
  const hoveredBarRow = hoveredBarIdx !== null ? barSourceRows[hoveredBarIdx] ?? null : null;

  return (
    <div className="stack" dir={dir} style={{ gap: '1.15rem', minWidth: 0 }}>
      {/* Toolbar & Setup Controls */}
      <section className="panel stack" style={{ gap: '0.85rem' }}>
        <div
          className="row"
          style={{
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.6rem',
          }}
        >
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <span
              className="meta"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.3rem 0.65rem',
                borderRadius: '999px',
                border: '1px solid var(--line, #cbd5e1)',
                fontSize: '0.8rem',
              }}
            >
              <IconShieldLock size={15} aria-hidden="true" />
              {ui.privacyBadge}
            </span>

            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.3rem 0.65rem',
                borderRadius: '999px',
                fontSize: '0.8rem',
                fontWeight: 600,
                border: `1px solid ${allReconciled ? '#16a34a' : '#dc2626'}`,
                color: allReconciled ? '#166534' : '#991b1b',
                background: allReconciled
                  ? 'rgba(22, 163, 74, 0.08)'
                  : 'rgba(220, 38, 38, 0.08)',
              }}
            >
              {allReconciled ? (
                <IconCircleCheck size={15} aria-hidden="true" />
              ) : (
                <IconAlertTriangle size={15} aria-hidden="true" />
              )}
              <span>
                {allReconciled ? ui.reconciledBadge : ui.reconciliationIssueBadge}
              </span>
              <span style={numStyle}>
                ({ui.reconciliationDeltaLabel}: {fmtMoney(lang, maxDelta, doc.currency)})
              </span>
            </span>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              style={{ display: 'none' }}
              aria-label={ui.importJson}
            />
            <button
              type="button"
              className="btn"
              onClick={() => fileInputRef.current?.click()}
            >
              <IconUpload size={16} aria-hidden="true" />
              {ui.importJson}
            </button>
            <button type="button" className="btn primary" onClick={handleExportJson}>
              <IconDownload size={16} aria-hidden="true" />
              {ui.exportJson}
            </button>
            <button type="button" className="btn" onClick={handleExportCsv}>
              <IconTable size={16} aria-hidden="true" />
              {ui.exportCsv}
            </button>
            <Copy text={summaryText} common={common}>
              {ui.copySummary}
            </Copy>
            <button type="button" className="btn" onClick={handleResetSample}>
              <IconRefresh size={16} aria-hidden="true" />
              {ui.resetSample}
            </button>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))',
            gap: '0.75rem',
          }}
        >
          <label className="stack" style={{ gap: '0.25rem' }}>
            <span className="meta">{ui.startingCashLabel}</span>
            <input
              type="number"
              min={0}
              max={BOUNDS.maxStartingCash}
              step="any"
              value={doc.startingCash}
              style={numStyle}
              onChange={(e) => {
                const raw = e.target.value.trim();
                const val = raw === '' ? 0 : Number(raw);
                if (Number.isFinite(val) && val >= 0 && val <= BOUNDS.maxStartingCash) {
                  setDoc((prev) => ({ ...prev, startingCash: val }));
                }
              }}
            />
          </label>

          <label className="stack" style={{ gap: '0.25rem' }}>
            <span className="meta">{ui.startMonthLabel}</span>
            <input
              type="month"
              value={doc.startMonth}
              style={numStyle}
              onChange={(e) => {
                const val = e.target.value.trim();
                if (isValidMonth(val)) {
                  setDoc((prev) => ({
                    ...prev,
                    startMonth: val,
                    scenario: {
                      ...prev.scenario,
                      fundingMonth: val,
                    },
                  }));
                }
              }}
            />
          </label>

          <label className="stack" style={{ gap: '0.25rem' }}>
            <span className="meta">{ui.horizonLabel}</span>
            <select
              value={doc.horizonMonths}
              onChange={(e) => {
                const next = Number(e.target.value) as HorizonMonths;
                if (HORIZONS.includes(next)) {
                  setDoc((prev) => ({ ...prev, horizonMonths: next }));
                }
              }}
            >
              {HORIZONS.map((h) => (
                <option key={h} value={h}>
                  {h} {ui.horizonMonthsOption}
                </option>
              ))}
            </select>
          </label>

          <label className="stack" style={{ gap: '0.25rem' }}>
            <span className="meta">{ui.currencyLabel}</span>
            <select
              value={doc.currency}
              onChange={(e) =>
                setDoc((prev) => ({ ...prev, currency: e.target.value as CurrencyCode }))
              }
            >
              {CURRENCIES.map((cur) => (
                <option key={cur} value={cur}>
                  {cur}
                </option>
              ))}
            </select>
          </label>
        </div>

        {errorMsg && (
          <div
            role="alert"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.6rem 0.85rem',
              borderRadius: '0.5rem',
              border: '1px solid #dc2626',
              color: '#991b1b',
              background: 'rgba(220, 38, 38, 0.08)',
              fontSize: '0.9rem',
            }}
          >
            <IconAlertTriangle size={17} aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {statusMsg && !errorMsg && (
          <div
            role="status"
            aria-live="polite"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.55rem 0.85rem',
              borderRadius: '0.5rem',
              border: '1px solid #16a34a',
              color: '#166534',
              background: 'rgba(22, 163, 74, 0.08)',
              fontSize: '0.88rem',
            }}
          >
            <IconCircleCheck size={16} aria-hidden="true" />
            <span>{statusMsg}</span>
          </div>
        )}
      </section>

      {/* Hero KPI Cards */}
      <section
        aria-label={ui.kpiSectionAria}
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
          gap: '0.75rem',
        }}
      >
        <div className="panel stat">
          <span className="meta">
            {scenario.currentNetCashflow >= 0 ? ui.kpiNetSurplus : ui.kpiNetBurn}
          </span>
          <strong
            style={{
              ...numStyle,
              fontSize: '1.3rem',
              color: scenario.currentNetCashflow >= 0 ? '#15803d' : '#b91c1c',
            }}
          >
            {fmtSignedMoney(lang, scenario.currentNetCashflow, doc.currency)}
          </strong>
          <span className="meta" style={numStyle}>
            {ui.kpiMonthOneSub}: {fmtCompactMoney(lang, scenario.currentMonthInflows, doc.currency)}{' '}
            / {fmtCompactMoney(lang, scenario.currentMonthOutflows, doc.currency)}
          </span>
        </div>

        <div className="panel stat" style={{ borderColor: 'var(--accent, #2563eb)' }}>
          <span className="meta">{ui.kpiRunway}</span>
          <strong style={{ ...numStyle, fontSize: '1.3rem' }}>
            {formatRunwayLabel(scenario)}
          </strong>
          <span className="meta" style={numStyle}>
            {ui.kpiBaselineLabel}: {formatRunwayLabel(baseline)}
          </span>
        </div>

        <div className="panel stat">
          <span className="meta">{ui.kpiZeroCashDate}</span>
          <strong style={{ ...numStyle, fontSize: '1.25rem' }}>
            {scenario.zeroCashMonth ?? ui.kpiNoZeroCash}
          </strong>
          <span className="meta" style={numStyle}>
            {ui.kpiBaselineLabel}: {baseline.zeroCashMonth ?? ui.kpiNoZeroCash}
          </span>
        </div>

        <div
          className="panel stat"
          style={{ borderColor: sColor.border, background: sColor.bg }}
        >
          <span className="meta" style={{ color: sColor.fg }}>
            {ui.kpiStatusLabel}
          </span>
          <strong style={{ fontSize: '1.08rem', color: sColor.fg }}>
            {statusText(scenario.status, ui)}
          </strong>
          <span className="meta" style={{ color: sColor.fg }}>
            {ui.kpiBreakEvenLabel}:{' '}
            <span style={numStyle}>
              {scenario.breakEvenMonth
                ? scenario.breakEvenMonth === doc.startMonth && scenario.currentNetCashflow >= 0
                  ? ui.kpiAlreadyPositive
                  : scenario.breakEvenMonth
                : ui.kpiNotReached}
            </span>
          </span>
        </div>

        <div className="panel stat">
          <span className="meta">{ui.kpiLowestCash}</span>
          <strong
            style={{
              ...numStyle,
              fontSize: '1.25rem',
              color: scenario.lowestCash.amount < 0 ? '#b91c1c' : undefined,
            }}
          >
            {fmtMoney(lang, scenario.lowestCash.amount, doc.currency)}
          </strong>
          <span className="meta" style={numStyle}>
            {scenario.lowestCash.month}
          </span>
        </div>

        <div className="panel stat">
          <span className="meta">{ui.kpiEndingCash}</span>
          <strong
            style={{
              ...numStyle,
              fontSize: '1.25rem',
              color: scenario.finalClosingCash < 0 ? '#b91c1c' : '#15803d',
            }}
          >
            {fmtMoney(lang, scenario.finalClosingCash, doc.currency)}
          </strong>
          <span className="meta" style={numStyle}>
            {ui.kpiBaselineLabel}: {fmtCompactMoney(lang, baseline.finalClosingCash, doc.currency)}
          </span>
        </div>
      </section>

      {/* What-If Scenario Levers */}
      <section className="panel stack" style={{ gap: '0.8rem' }}>
        <div
          className="row"
          style={{
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.5rem',
          }}
        >
          <div className="stack" style={{ gap: '0.15rem' }}>
            <h2
              style={{
                margin: 0,
                fontSize: '1.05rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
              }}
            >
              <IconAdjustments size={18} aria-hidden="true" />
              {ui.scenarioTitle}
            </h2>
            <span className="meta">{ui.scenarioSubtitle}</span>
          </div>
          <button type="button" className="btn" onClick={handleResetScenario}>
            <IconSparkles size={15} aria-hidden="true" />
            {ui.scenarioResetBtn}
          </button>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '1rem',
          }}
        >
          <label className="range">
            <span className="row" style={{ justifyContent: 'space-between' }}>
              <span>{ui.leverGrowthLabel}</span>
              <strong style={numStyle}>
                {fmtGrowthLabel(lang, doc.scenario.monthlyRevenueGrowthPct)}
              </strong>
            </span>
            <input
              type="range"
              aria-label={ui.leverGrowthLabel}
              min={BOUNDS.minRevenueGrowthPct}
              max={BOUNDS.maxRevenueGrowthPct}
              step={0.5}
              value={doc.scenario.monthlyRevenueGrowthPct}
              onChange={(e) =>
                setDoc((prev) => ({
                  ...prev,
                  scenario: {
                    ...prev.scenario,
                    monthlyRevenueGrowthPct: Number(e.target.value),
                  },
                }))
              }
            />
            <span className="meta">{ui.leverGrowthHint}</span>
          </label>

          <label className="range">
            <span className="row" style={{ justifyContent: 'space-between' }}>
              <span>{ui.leverExpenseLabel}</span>
              <strong style={numStyle}>
                {fmtSignedPercent(lang, doc.scenario.expenseAdjustPct)}
              </strong>
            </span>
            <input
              type="range"
              aria-label={ui.leverExpenseLabel}
              min={BOUNDS.minExpenseAdjustPct}
              max={BOUNDS.maxExpenseAdjustPct}
              step={1}
              value={doc.scenario.expenseAdjustPct}
              onChange={(e) =>
                setDoc((prev) => ({
                  ...prev,
                  scenario: {
                    ...prev.scenario,
                    expenseAdjustPct: Number(e.target.value),
                  },
                }))
              }
            />
            <span className="meta">{ui.leverExpenseHint}</span>
          </label>

          <div className="stack" style={{ gap: '0.35rem' }}>
            <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
              <label className="stack" style={{ gap: '0.2rem', flex: '1 1 120px' }}>
                <span className="meta">{ui.leverFundingLabel}</span>
                <input
                  type="number"
                  min={0}
                  max={BOUNDS.maxFundingInjection}
                  step="any"
                  value={doc.scenario.fundingInjection}
                  style={numStyle}
                  onChange={(e) => {
                    const raw = e.target.value.trim();
                    const val = raw === '' ? 0 : Number(raw);
                    if (Number.isFinite(val) && val >= 0 && val <= BOUNDS.maxFundingInjection) {
                      setDoc((prev) => ({
                        ...prev,
                        scenario: { ...prev.scenario, fundingInjection: val },
                      }));
                    }
                  }}
                />
              </label>
              <label className="stack" style={{ gap: '0.2rem', flex: '0 1 125px' }}>
                <span className="meta">{ui.leverFundingMonthLabel}</span>
                <select
                  value={
                    horizonMonthOptions.includes(doc.scenario.fundingMonth)
                      ? doc.scenario.fundingMonth
                      : horizonMonthOptions[0]
                  }
                  style={numStyle}
                  onChange={(e) =>
                    setDoc((prev) => ({
                      ...prev,
                      scenario: { ...prev.scenario, fundingMonth: e.target.value },
                    }))
                  }
                >
                  {horizonMonthOptions.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <span className="meta">{ui.leverFundingHint}</span>
          </div>
        </div>
      </section>

      {/* Interactive SVG Charts */}
      <div className="pair" style={{ gap: '1rem', alignItems: 'stretch' }}>
        {/* 1. Cash Balance & Runway Curve SVG */}
        <section className="panel stack" style={{ gap: '0.65rem', minWidth: 0 }}>
          <div
            className="row"
            style={{
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.45rem',
            }}
          >
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.chartCurveTitle}</h2>
            <div className="row" style={{ gap: '0.7rem', flexWrap: 'wrap', fontSize: '0.78rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: '14px',
                    height: '3px',
                    background: '#2563eb',
                    borderRadius: '2px',
                    display: 'inline-block',
                  }}
                />
                {ui.chartLegendScenario}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: '14px',
                    borderTop: '2px dashed #64748b',
                    display: 'inline-block',
                  }}
                />
                {ui.chartLegendBaseline}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: '14px',
                    borderTop: '2px dashed #dc2626',
                    display: 'inline-block',
                  }}
                />
                {ui.chartLegendZeroLine}
              </span>
            </div>
          </div>

          <div style={{ width: '100%', overflowX: 'auto' }}>
            <svg
              role="img"
              aria-label={ui.chartCurveAria}
              viewBox={`0 0 ${curveGeo.width} ${curveGeo.height}`}
              style={{
                width: '100%',
                minWidth: '280px',
                height: 'auto',
                display: 'block',
                direction: 'ltr',
              }}
              onMouseLeave={() => setHoveredCurveIdx(null)}
            >
              {/* Danger zone tint below $0 */}
              {curveGeo.dangerHeight > 0 && (
                <rect
                  x={curveGeo.pad.left}
                  y={curveGeo.zeroY}
                  width={curveGeo.plotW}
                  height={curveGeo.dangerHeight}
                  fill="#dc2626"
                  fillOpacity={0.07}
                />
              )}

              {/* Grid lines & Y labels */}
              {curveGeo.yTicks.map((tick) => (
                <g key={tick.value}>
                  <line
                    x1={curveGeo.pad.left}
                    y1={tick.pos}
                    x2={curveGeo.pad.left + curveGeo.plotW}
                    y2={tick.pos}
                    stroke={tick.value === 0 ? '#dc2626' : '#cbd5e1'}
                    strokeOpacity={tick.value === 0 ? 0.85 : 0.45}
                    strokeWidth={tick.value === 0 ? 1.5 : 1}
                    strokeDasharray={tick.value === 0 ? '5 4' : undefined}
                  />
                  <text
                    x={curveGeo.pad.left - 8}
                    y={tick.pos + 4}
                    textAnchor="end"
                    fontSize={11}
                    fill={tick.value === 0 ? '#b91c1c' : '#64748b'}
                    style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}
                  >
                    {fmtCompactMoney(lang, tick.value, doc.currency)}
                  </text>
                </g>
              ))}

              {/* X labels */}
              {curveGeo.xTicks.map((tick) => (
                <text
                  key={tick.index}
                  x={tick.x}
                  y={curveGeo.height - 10}
                  textAnchor="middle"
                  fontSize={11}
                  fill="#64748b"
                  style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}
                >
                  {tick.label}
                </text>
              ))}

              {/* Scenario soft area */}
              {curveGeo.scenarioAreaPath && (
                <path d={curveGeo.scenarioAreaPath} fill="#2563eb" fillOpacity={0.1} />
              )}

              {/* Baseline dashed curve */}
              <path
                d={curveGeo.baselinePath}
                fill="none"
                stroke="#64748b"
                strokeWidth={2}
                strokeDasharray="6 4"
                strokeLinejoin="round"
                strokeLinecap="round"
              />

              {/* Scenario solid curve */}
              <path
                d={curveGeo.scenarioPath}
                fill="none"
                stroke="#2563eb"
                strokeWidth={2.75}
                strokeLinejoin="round"
                strokeLinecap="round"
              />

              {/* Lowest trough marker */}
              {activeTroughPoint && (
                <circle
                  cx={activeTroughPoint.x}
                  cy={activeTroughPoint.y}
                  r={5}
                  fill="#f59e0b"
                  stroke="#ffffff"
                  strokeWidth={2}
                />
              )}

              {/* Hover guide & dots */}
              {hoveredCurveIdx !== null && curveGeo.scenarioPoints[hoveredCurveIdx] && (
                <g>
                  <line
                    x1={curveGeo.scenarioPoints[hoveredCurveIdx].x}
                    y1={curveGeo.pad.top}
                    x2={curveGeo.scenarioPoints[hoveredCurveIdx].x}
                    y2={curveGeo.pad.top + curveGeo.plotH}
                    stroke="#475569"
                    strokeOpacity={0.45}
                    strokeDasharray="3 3"
                  />
                  {curveGeo.baselinePoints[hoveredCurveIdx] && (
                    <circle
                      cx={curveGeo.baselinePoints[hoveredCurveIdx].x}
                      cy={curveGeo.baselinePoints[hoveredCurveIdx].y}
                      r={4}
                      fill="#64748b"
                      stroke="#ffffff"
                      strokeWidth={1.5}
                    />
                  )}
                  <circle
                    cx={curveGeo.scenarioPoints[hoveredCurveIdx].x}
                    cy={curveGeo.scenarioPoints[hoveredCurveIdx].y}
                    r={5}
                    fill="#2563eb"
                    stroke="#ffffff"
                    strokeWidth={2}
                  />
                </g>
              )}

              {/* Hit targets */}
              {curveGeo.scenarioPoints.map((pt) => {
                const sliceW =
                  curveGeo.scenarioPoints.length > 1
                    ? curveGeo.plotW / (curveGeo.scenarioPoints.length - 1)
                    : curveGeo.plotW;
                return (
                  <rect
                    key={pt.index}
                    x={pt.x - sliceW / 2}
                    y={curveGeo.pad.top}
                    width={sliceW}
                    height={curveGeo.plotH}
                    fill="transparent"
                    onMouseEnter={() => setHoveredCurveIdx(pt.index)}
                    onFocus={() => setHoveredCurveIdx(pt.index)}
                  />
                );
              })}
            </svg>
          </div>

          <div
            className="meta"
            style={{
              ...numStyle,
              minHeight: '1.35rem',
              fontSize: '0.82rem',
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.8rem',
            }}
          >
            {hoveredCurveRow && hoveredBaseRow ? (
              <>
                <strong>{hoveredCurveRow.month}</strong>
                <span>
                  {ui.chartLegendScenario}: {fmtMoney(lang, hoveredCurveRow.closingCash, doc.currency)}
                </span>
                <span>
                  {ui.chartLegendBaseline}: {fmtMoney(lang, hoveredBaseRow.closingCash, doc.currency)}
                </span>
                <span>
                  {ui.chartHoverNet}: {fmtSignedMoney(lang, hoveredCurveRow.netCashflow, doc.currency)}
                </span>
              </>
            ) : (
              <span>
                {ui.chartLegendTrough}: {fmtMoney(lang, scenario.lowestCash.amount, doc.currency)} (
                {scenario.lowestCash.month})
              </span>
            )}
          </div>
        </section>

        {/* 2. Monthly Inflows vs Outflows Grouped Bar SVG */}
        <section className="panel stack" style={{ gap: '0.65rem', minWidth: 0 }}>
          <div
            className="row"
            style={{
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.45rem',
            }}
          >
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.chartBarsTitle}</h2>
            <div className="row" style={{ gap: '0.4rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className={barsMode === 'scenario' ? 'btn primary' : 'btn'}
                style={{ padding: '0.25rem 0.6rem', fontSize: '0.78rem' }}
                onClick={() => setBarsMode('scenario')}
              >
                {ui.chartBarsModeScenario}
              </button>
              <button
                type="button"
                className={barsMode === 'baseline' ? 'btn primary' : 'btn'}
                style={{ padding: '0.25rem 0.6rem', fontSize: '0.78rem' }}
                onClick={() => setBarsMode('baseline')}
              >
                {ui.chartBarsModeBaseline}
              </button>
            </div>
          </div>

          <div className="row" style={{ gap: '0.85rem', fontSize: '0.78rem' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span
                aria-hidden="true"
                style={{
                  width: '10px',
                  height: '10px',
                  borderRadius: '2px',
                  background: '#16a34a',
                  display: 'inline-block',
                }}
              />
              {ui.chartLegendInflows}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span
                aria-hidden="true"
                style={{
                  width: '10px',
                  height: '10px',
                  borderRadius: '2px',
                  background: '#e11d48',
                  display: 'inline-block',
                }}
              />
              {ui.chartLegendOutflows}
            </span>
          </div>

          <div style={{ width: '100%', overflowX: 'auto' }}>
            <svg
              role="img"
              aria-label={ui.chartBarsAria}
              viewBox={`0 0 ${barGeo.width} ${barGeo.height}`}
              style={{
                width: '100%',
                minWidth: '280px',
                height: 'auto',
                display: 'block',
                direction: 'ltr',
              }}
              onMouseLeave={() => setHoveredBarIdx(null)}
            >
              {barGeo.yTicks.map((tick) => (
                <g key={tick.value}>
                  <line
                    x1={barGeo.pad.left}
                    y1={tick.pos}
                    x2={barGeo.pad.left + barGeo.plotW}
                    y2={tick.pos}
                    stroke="#cbd5e1"
                    strokeOpacity={0.45}
                  />
                  <text
                    x={barGeo.pad.left - 8}
                    y={tick.pos + 4}
                    textAnchor="end"
                    fontSize={11}
                    fill="#64748b"
                    style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}
                  >
                    {fmtCompactMoney(lang, tick.value, doc.currency)}
                  </text>
                </g>
              ))}

              {barGeo.bars.map((bar) => {
                const isHover = hoveredBarIdx === bar.index;
                return (
                  <g
                    key={bar.index}
                    onMouseEnter={() => setHoveredBarIdx(bar.index)}
                    onFocus={() => setHoveredBarIdx(bar.index)}
                  >
                    {isHover && (
                      <rect
                        x={bar.groupX}
                        y={barGeo.pad.top}
                        width={bar.groupW}
                        height={barGeo.plotH}
                        fill="#64748b"
                        fillOpacity={0.1}
                      />
                    )}
                    <rect
                      x={bar.inflowX}
                      y={bar.inflowY}
                      width={bar.barW}
                      height={bar.inflowH}
                      rx={1.5}
                      fill="#16a34a"
                      fillOpacity={isHover ? 1 : 0.85}
                    />
                    <rect
                      x={bar.outflowX}
                      y={bar.outflowY}
                      width={bar.barW}
                      height={bar.outflowH}
                      rx={1.5}
                      fill="#e11d48"
                      fillOpacity={isHover ? 1 : 0.8}
                    />
                    <rect
                      x={bar.groupX}
                      y={barGeo.pad.top}
                      width={bar.groupW}
                      height={barGeo.plotH}
                      fill="transparent"
                    />
                  </g>
                );
              })}

              {barGeo.xTicks.map((tick) => (
                <text
                  key={tick.index}
                  x={tick.x}
                  y={barGeo.height - 10}
                  textAnchor="middle"
                  fontSize={11}
                  fill="#64748b"
                  style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}
                >
                  {tick.label}
                </text>
              ))}
            </svg>
          </div>

          <div
            className="meta"
            style={{
              ...numStyle,
              minHeight: '1.35rem',
              fontSize: '0.82rem',
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.8rem',
            }}
          >
            {hoveredBarRow ? (
              <>
                <strong>{hoveredBarRow.month}</strong>
                <span>
                  {ui.chartLegendInflows}: {fmtMoney(lang, hoveredBarRow.inflows, doc.currency)}
                </span>
                <span>
                  {ui.chartLegendOutflows}: {fmtMoney(lang, hoveredBarRow.outflows, doc.currency)}
                </span>
                <span>
                  {ui.chartHoverNet}: {fmtSignedMoney(lang, hoveredBarRow.netCashflow, doc.currency)}
                </span>
              </>
            ) : (
              <span>
                {ui.chartHoverOpening}: {fmtMoney(lang, doc.startingCash, doc.currency)} ·{' '}
                {ui.chartHoverClosing}:{' '}
                {fmtMoney(
                  lang,
                  barsMode === 'scenario' ? scenario.finalClosingCash : baseline.finalClosingCash,
                  doc.currency,
                )}
              </span>
            )}
          </div>
        </section>
      </div>

      {/* Categorized Inflows & Outflows Ledger */}
      <section className="stack" style={{ gap: '0.75rem' }}>
        <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{ui.ledgerTitle}</h2>
        <div className="pair" style={{ gap: '1rem', alignItems: 'start' }}>
          {/* Inflows */}
          <div className="panel stack" style={{ gap: '0.75rem', minWidth: 0 }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1rem', color: '#15803d' }}>{ui.inflowsTitle}</h3>
              <span className="meta" style={numStyle}>
                {ui.monthlySubtotalLabel}: {inflowItems.length}
              </span>
            </div>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colName}</th>
                    <th>{ui.colCategory}</th>
                    <th>{ui.colFrequency}</th>
                    <th>{ui.colSchedule}</th>
                    <th style={{ textAlign: 'end' }}>{ui.colAmount}</th>
                    <th>{ui.colActions}</th>
                  </tr>
                </thead>
                <tbody>
                  {inflowItems.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="meta">
                        {ui.emptyInflows}
                      </td>
                    </tr>
                  ) : (
                    inflowItems.map((item) => (
                      <tr key={item.id}>
                        <td>{item.name}</td>
                        <td className="meta">{ui[CATEGORY_LABEL_KEYS[item.category]]}</td>
                        <td className="meta">{ui[FREQUENCY_LABEL_KEYS[item.frequency]]}</td>
                        <td className="meta" style={numStyle}>
                          {item.startMonth}
                          {item.frequency !== 'one-time'
                            ? ` → ${item.endMonth ?? ui.ongoingLabel}`
                            : ''}
                        </td>
                        <td style={{ ...numStyle, textAlign: 'end', fontWeight: 600 }}>
                          {fmtMoney(lang, item.amount, doc.currency)}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn"
                            aria-label={`${ui.deleteItemAria}: ${item.name}`}
                            style={{ padding: '0.25rem 0.45rem' }}
                            onClick={() => handleDeleteItem(item.id)}
                          >
                            <IconTrash size={14} aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <form
              className="stack"
              style={{
                gap: '0.5rem',
                paddingTop: '0.5rem',
                borderTop: '1px solid var(--line, #e2e8f0)',
              }}
              onSubmit={(e) => {
                e.preventDefault();
                handleAddItem('inflow');
              }}
            >
              <strong style={{ fontSize: '0.88rem' }}>{ui.addInflowHeading}</strong>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                  gap: '0.5rem',
                }}
              >
                <input
                  id={`${uid}-in-name`}
                  type="text"
                  maxLength={BOUNDS.maxNameLength}
                  placeholder={ui.itemNamePlaceholder}
                  aria-label={ui.itemNamePlaceholder}
                  value={inName}
                  onChange={(e) => setInName(e.target.value)}
                />
                <select
                  aria-label={ui.colCategory}
                  value={inCat}
                  onChange={(e) => setInCat(e.target.value as InflowCategory)}
                >
                  {INFLOW_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {ui[CATEGORY_LABEL_KEYS[c]]}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={0.01}
                  max={BOUNDS.maxAmount}
                  step="any"
                  placeholder={ui.itemAmountPlaceholder}
                  aria-label={ui.itemAmountPlaceholder}
                  value={inAmount}
                  style={numStyle}
                  onChange={(e) => setInAmount(e.target.value)}
                />
                <select
                  aria-label={ui.colFrequency}
                  value={inFreq}
                  onChange={(e) => setInFreq(e.target.value as Frequency)}
                >
                  {FREQUENCIES.map((f) => (
                    <option key={f} value={f}>
                      {ui[FREQUENCY_LABEL_KEYS[f]]}
                    </option>
                  ))}
                </select>
                <input
                  type="month"
                  aria-label={ui.itemStartPlaceholder}
                  value={inStart}
                  style={numStyle}
                  onChange={(e) => setInStart(e.target.value)}
                />
                <input
                  type="month"
                  aria-label={ui.itemEndPlaceholder}
                  title={ui.itemEndOptionalHint}
                  value={inEnd}
                  style={numStyle}
                  onChange={(e) => setInEnd(e.target.value)}
                />
              </div>
              <div>
                <button type="submit" className="btn primary">
                  <IconPlus size={15} aria-hidden="true" />
                  {ui.addInflowBtn}
                </button>
              </div>
            </form>
          </div>

          {/* Outflows */}
          <div className="panel stack" style={{ gap: '0.75rem', minWidth: 0 }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1rem', color: '#be123c' }}>{ui.outflowsTitle}</h3>
              <span className="meta" style={numStyle}>
                {ui.monthlySubtotalLabel}: {outflowItems.length}
              </span>
            </div>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colName}</th>
                    <th>{ui.colCategory}</th>
                    <th>{ui.colFrequency}</th>
                    <th>{ui.colSchedule}</th>
                    <th style={{ textAlign: 'end' }}>{ui.colAmount}</th>
                    <th>{ui.colActions}</th>
                  </tr>
                </thead>
                <tbody>
                  {outflowItems.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="meta">
                        {ui.emptyOutflows}
                      </td>
                    </tr>
                  ) : (
                    outflowItems.map((item) => (
                      <tr key={item.id}>
                        <td>{item.name}</td>
                        <td className="meta">{ui[CATEGORY_LABEL_KEYS[item.category]]}</td>
                        <td className="meta">{ui[FREQUENCY_LABEL_KEYS[item.frequency]]}</td>
                        <td className="meta" style={numStyle}>
                          {item.startMonth}
                          {item.frequency !== 'one-time'
                            ? ` → ${item.endMonth ?? ui.ongoingLabel}`
                            : ''}
                        </td>
                        <td style={{ ...numStyle, textAlign: 'end', fontWeight: 600 }}>
                          {fmtMoney(lang, item.amount, doc.currency)}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn"
                            aria-label={`${ui.deleteItemAria}: ${item.name}`}
                            style={{ padding: '0.25rem 0.45rem' }}
                            onClick={() => handleDeleteItem(item.id)}
                          >
                            <IconTrash size={14} aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <form
              className="stack"
              style={{
                gap: '0.5rem',
                paddingTop: '0.5rem',
                borderTop: '1px solid var(--line, #e2e8f0)',
              }}
              onSubmit={(e) => {
                e.preventDefault();
                handleAddItem('outflow');
              }}
            >
              <strong style={{ fontSize: '0.88rem' }}>{ui.addOutflowHeading}</strong>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                  gap: '0.5rem',
                }}
              >
                <input
                  id={`${uid}-out-name`}
                  type="text"
                  maxLength={BOUNDS.maxNameLength}
                  placeholder={ui.itemNamePlaceholder}
                  aria-label={ui.itemNamePlaceholder}
                  value={outName}
                  onChange={(e) => setOutName(e.target.value)}
                />
                <select
                  aria-label={ui.colCategory}
                  value={outCat}
                  onChange={(e) => setOutCat(e.target.value as OutflowCategory)}
                >
                  {OUTFLOW_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {ui[CATEGORY_LABEL_KEYS[c]]}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={0.01}
                  max={BOUNDS.maxAmount}
                  step="any"
                  placeholder={ui.itemAmountPlaceholder}
                  aria-label={ui.itemAmountPlaceholder}
                  value={outAmount}
                  style={numStyle}
                  onChange={(e) => setOutAmount(e.target.value)}
                />
                <select
                  aria-label={ui.colFrequency}
                  value={outFreq}
                  onChange={(e) => setOutFreq(e.target.value as Frequency)}
                >
                  {FREQUENCIES.map((f) => (
                    <option key={f} value={f}>
                      {ui[FREQUENCY_LABEL_KEYS[f]]}
                    </option>
                  ))}
                </select>
                <input
                  type="month"
                  aria-label={ui.itemStartPlaceholder}
                  value={outStart}
                  style={numStyle}
                  onChange={(e) => setOutStart(e.target.value)}
                />
                <input
                  type="month"
                  aria-label={ui.itemEndPlaceholder}
                  title={ui.itemEndOptionalHint}
                  value={outEnd}
                  style={numStyle}
                  onChange={(e) => setOutEnd(e.target.value)}
                />
              </div>
              <div>
                <button type="submit" className="btn primary">
                  <IconPlus size={15} aria-hidden="true" />
                  {ui.addOutflowBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* Double-Entry Monthly Cashflow Projection Table */}
      <section className="panel stack" style={{ gap: '0.75rem', minWidth: 0 }}>
        <div
          className="row"
          style={{
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.5rem',
          }}
        >
          <div className="stack" style={{ gap: '0.15rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.tableTitle}</h2>
            <span className="meta">{ui.tableSubtitle}</span>
          </div>
          <div className="row" style={{ gap: '0.4rem' }}>
            <button
              type="button"
              className={tableMode === 'scenario' ? 'btn primary' : 'btn'}
              style={{ padding: '0.25rem 0.65rem', fontSize: '0.8rem' }}
              onClick={() => setTableMode('scenario')}
            >
              {ui.tableToggleScenario}
            </button>
            <button
              type="button"
              className={tableMode === 'baseline' ? 'btn primary' : 'btn'}
              style={{ padding: '0.25rem 0.65rem', fontSize: '0.8rem' }}
              onClick={() => setTableMode('baseline')}
            >
              {ui.tableToggleBaseline}
            </button>
          </div>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colMonth}</th>
                <th style={{ textAlign: 'end' }}>{ui.colOpening}</th>
                <th style={{ textAlign: 'end' }}>{ui.colInflows}</th>
                <th style={{ textAlign: 'end' }}>{ui.colOutflows}</th>
                <th style={{ textAlign: 'end' }}>{ui.colNet}</th>
                <th style={{ textAlign: 'end' }}>{ui.colClosing}</th>
                <th style={{ textAlign: 'end' }}>{ui.colRunningChange}</th>
                <th style={{ textAlign: 'center' }}>{ui.colCheck}</th>
              </tr>
            </thead>
            <tbody>
              {tableRows.map((row) => (
                <tr key={row.month}>
                  <td style={{ ...numStyle, fontWeight: 500 }}>{row.month}</td>
                  <td style={{ ...numStyle, textAlign: 'end' }}>
                    {fmtMoney(lang, row.openingCash, doc.currency)}
                  </td>
                  <td style={{ ...numStyle, textAlign: 'end', color: '#15803d' }}>
                    {fmtMoney(lang, row.inflows, doc.currency)}
                  </td>
                  <td style={{ ...numStyle, textAlign: 'end', color: '#be123c' }}>
                    {fmtMoney(lang, row.outflows, doc.currency)}
                  </td>
                  <td
                    style={{
                      ...numStyle,
                      textAlign: 'end',
                      fontWeight: 600,
                      color: row.netCashflow >= 0 ? '#15803d' : '#b91c1c',
                    }}
                  >
                    {fmtSignedMoney(lang, row.netCashflow, doc.currency)}
                  </td>
                  <td
                    style={{
                      ...numStyle,
                      textAlign: 'end',
                      fontWeight: 600,
                      color: row.closingCash < 0 ? '#b91c1c' : undefined,
                    }}
                  >
                    {fmtMoney(lang, row.closingCash, doc.currency)}
                  </td>
                  <td
                    style={{
                      ...numStyle,
                      textAlign: 'end',
                      color: row.runningChange >= 0 ? '#15803d' : '#64748b',
                    }}
                  >
                    {fmtSignedMoney(lang, row.runningChange, doc.currency)}
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        padding: '0.15rem 0.45rem',
                        borderRadius: '999px',
                        color: row.reconciled ? '#166534' : '#991b1b',
                        background: row.reconciled
                          ? 'rgba(22, 163, 74, 0.14)'
                          : 'rgba(220, 38, 38, 0.14)',
                      }}
                    >
                      {row.reconciled ? ui.checkOk : ui.checkFail}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th>{ui.totalsRowLabel}</th>
                <th style={{ ...numStyle, textAlign: 'end' }}>
                  {fmtMoney(lang, tableSummary.startingCash, doc.currency)}
                </th>
                <th style={{ ...numStyle, textAlign: 'end', color: '#15803d' }}>
                  {fmtMoney(lang, tableSummary.totalInflows, doc.currency)}
                </th>
                <th style={{ ...numStyle, textAlign: 'end', color: '#be123c' }}>
                  {fmtMoney(lang, tableSummary.totalOutflows, doc.currency)}
                </th>
                <th
                  style={{
                    ...numStyle,
                    textAlign: 'end',
                    color: tableSummary.totalNetChange >= 0 ? '#15803d' : '#b91c1c',
                  }}
                >
                  {fmtSignedMoney(lang, tableSummary.totalNetChange, doc.currency)}
                </th>
                <th style={{ ...numStyle, textAlign: 'end' }}>
                  {fmtMoney(lang, tableSummary.finalClosingCash, doc.currency)}
                </th>
                <th style={{ ...numStyle, textAlign: 'end' }}>
                  {fmtSignedMoney(lang, tableSummary.totalNetChange, doc.currency)}
                </th>
                <th style={{ textAlign: 'center' }}>
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      color: tableSummary.allReconciled ? '#166534' : '#991b1b',
                    }}
                  >
                    {tableSummary.allReconciled ? ui.checkOk : ui.checkFail}
                  </span>
                </th>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Local Backup & Export Preview */}
      <section className="panel stack" style={{ gap: '0.65rem', minWidth: 0 }}>
        <div
          className="row"
          style={{
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.5rem',
          }}
        >
          <div className="stack" style={{ gap: '0.15rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.backupTitle}</h2>
            <span className="meta">{ui.backupHint}</span>
          </div>
          <button
            type="button"
            className="btn"
            onClick={() => setShowBackup((prev) => !prev)}
          >
            {showBackup ? ui.backupToggleHide : ui.backupToggleShow}
          </button>
        </div>

        {showBackup && (
          <div className="stack" style={{ gap: '0.65rem' }}>
            <div className="row" style={{ gap: '0.45rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className={backupTab === 'json' ? 'btn primary' : 'btn'}
                onClick={() => setBackupTab('json')}
              >
                {ui.backupJsonTab}
              </button>
              <button
                type="button"
                className={backupTab === 'csv' ? 'btn primary' : 'btn'}
                onClick={() => setBackupTab('csv')}
              >
                {ui.backupCsvTab}
              </button>
              <button
                type="button"
                className={backupTab === 'summary' ? 'btn primary' : 'btn'}
                onClick={() => setBackupTab('summary')}
              >
                {ui.backupSummaryTab}
              </button>
            </div>

            <pre
              dir="ltr"
              className="output"
              style={{
                maxHeight: '280px',
                overflow: 'auto',
                margin: 0,
                fontSize: '0.78rem',
                whiteSpace: 'pre',
              }}
            >
              {backupTab === 'json'
                ? exportJsonText
                : backupTab === 'csv'
                  ? exportCsvText
                  : summaryText}
            </pre>

            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <Copy
                common={common}
                text={
                  backupTab === 'json'
                    ? exportJsonText
                    : backupTab === 'csv'
                      ? exportCsvText
                      : summaryText
                }
              />
              {backupTab === 'json' && (
                <Download
                  common={common}
                  text={exportJsonText}
                  name={`cashflow-runway-${doc.startMonth}.json`}
                  type="application/json"
                />
              )}
              {backupTab === 'csv' && (
                <Download
                  common={common}
                  text={exportCsvText}
                  name={`cashflow-runway-${doc.startMonth}.csv`}
                  type="text/csv"
                />
              )}
              {backupTab === 'summary' && (
                <Download
                  common={common}
                  text={summaryText}
                  name={`cashflow-summary-${doc.startMonth}.txt`}
                  type="text/plain"
                />
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
