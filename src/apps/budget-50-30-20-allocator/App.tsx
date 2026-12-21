import { useId, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCalculator,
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
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  adjustCustomSplit,
  BOUNDS,
  BUCKET_COLORS,
  BUCKET_IDS,
  buildBudgetCsv,
  buildSummaryText,
  calculateBudgetSummary,
  calculateGrowthSeries,
  computeBarChartGeometry,
  computeDonutSlices,
  createSampleDocument,
  CURRENCIES,
  exportBudgetJson,
  getActiveSplit,
  importBudgetJson,
  makeId,
  PAY_FREQUENCIES,
  PRESET_IDS,
  PRESET_SPLITS,
  validateItemInput,
  type BudgetDocument,
  type BudgetItem,
  type BucketId,
  type CurrencyCode,
  type ImportErrorCode,
  type PayFrequency,
  type PresetId,
} from './budget';

const IMPORT_ERROR_KEYS: Record<ImportErrorCode, string> = {
  TOO_LARGE: 'errTooLarge',
  INVALID_JSON: 'errInvalidJson',
  INVALID_SCHEMA: 'errInvalidSchema',
  UNSUPPORTED_VERSION: 'errUnsupportedVersion',
  INVALID_CURRENCY: 'errInvalidCurrency',
  INVALID_FREQUENCY: 'errInvalidFrequency',
  INVALID_INCOME: 'errInvalidIncome',
  INVALID_PRESET: 'errInvalidPreset',
  INVALID_SPLIT: 'errInvalidSplit',
  INVALID_RETURN: 'errInvalidReturn',
  INVALID_ITEMS: 'errInvalidItems',
  DUPLICATE_ITEM_ID: 'errDuplicateItemId',
};

const FREQ_LABEL_KEYS: Record<PayFrequency, string> = {
  monthly: 'freqMonthly',
  biweekly: 'freqBiweekly',
  weekly: 'freqWeekly',
  annual: 'freqAnnual',
};

const PRESET_LABEL_KEYS: Record<PresetId, string> = {
  classic: 'presetClassic',
  'high-cost': 'presetHighCost',
  'debt-payoff': 'presetDebtPayoff',
  aggressive: 'presetAggressive',
  custom: 'presetCustom',
};

const BUCKET_LABEL_KEYS: Record<BucketId, string> = {
  needs: 'bucketNeeds',
  wants: 'bucketWants',
  savings: 'bucketSavings',
};

const BUCKET_DESC_KEYS: Record<BucketId, string> = {
  needs: 'bucketNeedsDesc',
  wants: 'bucketWantsDesc',
  savings: 'bucketSavingsDesc',
};

const SPLIT_LABEL_KEYS: Record<BucketId, string> = {
  needs: 'splitNeedsLabel',
  wants: 'splitWantsLabel',
  savings: 'splitSavingsLabel',
};

function fmtMoney(lang: AppProps['lang'], value: number, currency: CurrencyCode): string {
  return formatNumber(lang, Math.round(value), {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

function fmtCompactMoney(lang: AppProps['lang'], value: number, currency: CurrencyCode): string {
  return formatNumber(lang, value, {
    style: 'currency',
    currency,
    notation: 'compact',
    maximumFractionDigits: Math.abs(value) >= 1_000_000 ? 2 : 1,
  });
}

function triggerFileDownload(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const link = document.createElement('a');
  const objectUrl = URL.createObjectURL(blob);
  link.href = objectUrl;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const uid = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [doc, setDoc] = useState<BudgetDocument>(() => createSampleDocument());
  const [incomeDraft, setIncomeDraft] = useState<string>('5000');
  const [returnDraft, setReturnDraft] = useState<string>('7');
  const [bucketFilter, setBucketFilter] = useState<'all' | BucketId>('all');
  const [hoveredBarBucket, setHoveredBarBucket] = useState<BucketId | null>(null);
  const [hoveredDonutBucket, setHoveredDonutBucket] = useState<BucketId | null>(null);

  const [newName, setNewName] = useState<string>('');
  const [newBucket, setNewBucket] = useState<BucketId>('needs');
  const [newAmount, setNewAmount] = useState<string>('');

  const [errorMsg, setErrorMsg] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string>('');

  const activeSplit = useMemo(
    () => getActiveSplit(doc.preset, doc.customSplit),
    [doc.preset, doc.customSplit],
  );

  const summary = useMemo(
    () => calculateBudgetSummary(doc.incomeInput, doc.frequency, activeSplit, doc.items),
    [doc.incomeInput, doc.frequency, activeSplit, doc.items],
  );

  const savingsPlanned = useMemo(() => {
    const found = summary.buckets.find((b) => b.bucket === 'savings');
    return found ? found.plannedAmount : 0;
  }, [summary.buckets]);

  const growthSeries = useMemo(
    () => calculateGrowthSeries(savingsPlanned, doc.expectedReturnPct),
    [savingsPlanned, doc.expectedReturnPct],
  );

  const barChart = useMemo(() => computeBarChartGeometry(summary, 560, 250), [summary]);
  const donutSlices = useMemo(() => computeDonutSlices(summary, 74), [summary]);

  const visibleItems: BudgetItem[] = useMemo(() => {
    const allItems: BudgetItem[] = doc.items;
    return bucketFilter === 'all'
      ? allItems
      : allItems.filter((item) => item.bucket === bucketFilter);
  }, [doc.items, bucketFilter]);

  const summaryText = useMemo(
    () =>
      buildSummaryText(
        summary,
        growthSeries,
        `${activeSplit.needs}/${activeSplit.wants}/${activeSplit.savings} (${ui[PRESET_LABEL_KEYS[doc.preset]]})`,
        doc.expectedReturnPct,
        {
          heading: ui.summaryTitle,
          monthlyIncome: ui.kpiMonthlyIncome,
          rule: ui.presetLabel,
          totalPlanned: ui.kpiTotalPlanned,
          unallocated: ui.kpiUnallocated,
          savingsRate: ui.kpiSavingsRate,
          target: ui.targetLabel,
          planned: ui.plannedLabel,
          remaining: ui.remainingLabel,
          overBy: ui.overByLabel,
          growthHeading: ui.growthTitle,
          yearsUnit: ui.yearsUnit,
          bucketNames: {
            needs: ui.bucketNeeds,
            wants: ui.bucketWants,
            savings: ui.bucketSavings,
          },
          formatMoney: (value) => fmtMoney(lang, value, doc.currency),
          formatPct: (fraction) => formatPercent(lang, fraction),
        },
      ),
    [summary, growthSeries, activeSplit, doc.preset, doc.expectedReturnPct, doc.currency, lang, ui],
  );

  const numStyle = { direction: 'ltr' as const, fontVariantNumeric: 'tabular-nums' as const };

  function clearFeedback() {
    setErrorMsg('');
    setStatusMsg('');
  }

  function handleIncomeChange(raw: string) {
    setIncomeDraft(raw);
    clearFeedback();
    const trimmed = raw.trim();
    if (trimmed === '') {
      setDoc((prev) => ({ ...prev, incomeInput: 0 }));
      return;
    }
    const val = Number(trimmed);
    if (!Number.isFinite(val) || val < 0 || val > BOUNDS.maxIncome) {
      setErrorMsg(ui.errIncomeInvalid);
      return;
    }
    setDoc((prev) => ({ ...prev, incomeInput: val }));
  }

  function handleReturnChange(raw: string) {
    setReturnDraft(raw);
    clearFeedback();
    const trimmed = raw.trim();
    if (trimmed === '') {
      setDoc((prev) => ({ ...prev, expectedReturnPct: 0 }));
      return;
    }
    const val = Number(trimmed);
    if (!Number.isFinite(val) || val < BOUNDS.minReturnPct || val > BOUNDS.maxReturnPct) {
      setErrorMsg(ui.errReturnInvalid);
      return;
    }
    setDoc((prev) => ({ ...prev, expectedReturnPct: val }));
  }

  function handleSelectPreset(preset: PresetId) {
    clearFeedback();
    setDoc((prev) => ({
      ...prev,
      preset,
      customSplit: preset === 'custom' ? getActiveSplit(prev.preset, prev.customSplit) : PRESET_SPLITS[preset],
    }));
  }

  function handleSplitSlider(bucket: BucketId, rawValue: number) {
    clearFeedback();
    setDoc((prev) => {
      const baseSplit = getActiveSplit(prev.preset, prev.customSplit);
      return {
        ...prev,
        preset: 'custom',
        customSplit: adjustCustomSplit(baseSplit, bucket, rawValue),
      };
    });
  }

  function handleAddItem() {
    clearFeedback();
    if (doc.items.length >= BOUNDS.maxItems) {
      setErrorMsg(ui.errItemLimit);
      return;
    }
    const parsedAmount = newAmount.trim() === '' ? NaN : Number(newAmount.trim());
    const validation = validateItemInput(newName, parsedAmount);
    if (validation === 'NAME_REQUIRED') {
      setErrorMsg(ui.errItemNameRequired);
      return;
    }
    if (validation === 'NAME_TOO_LONG') {
      setErrorMsg(ui.errItemNameTooLong);
      return;
    }
    if (validation === 'AMOUNT_INVALID') {
      setErrorMsg(ui.errItemAmountInvalid);
      return;
    }

    const nextItem: BudgetItem = {
      id: makeId('item'),
      name: newName.trim(),
      bucket: newBucket,
      amount: parsedAmount,
    };
    setDoc((prev) => ({ ...prev, items: [...prev.items, nextItem] }));
    setNewName('');
    setNewAmount('');
    setStatusMsg(ui.statusItemAdded);
  }

  function handleUpdateItem(itemId: string, patch: Partial<BudgetItem>) {
    setDoc((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
    }));
  }

  function handleRemoveItem(itemId: string) {
    clearFeedback();
    setDoc((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.id !== itemId),
    }));
    setStatusMsg(ui.statusItemDeleted);
  }

  function handleExportJson() {
    clearFeedback();
    const stamp = new Date().toISOString().slice(0, 10);
    const jsonText = exportBudgetJson({ ...doc, exportedAt: stamp });
    triggerFileDownload(jsonText, `budget-50-30-20-${stamp}.json`, 'application/json');
    setStatusMsg(ui.statusExportedJson);
  }

  function handleExportCsv() {
    clearFeedback();
    const stamp = new Date().toISOString().slice(0, 10);
    const csvText = buildBudgetCsv(doc, summary);
    triggerFileDownload(csvText, `budget-50-30-20-${stamp}.csv`, 'text/csv');
    setStatusMsg(ui.statusExportedCsv);
  }

  function handleImportFile(e: ChangeEvent<HTMLInputElement>) {
    clearFeedback();
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > BOUNDS.maxImportChars) {
      setErrorMsg(ui.errTooLarge);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const result = importBudgetJson(content);
      if (!result.ok) {
        setErrorMsg(ui[IMPORT_ERROR_KEYS[result.errorCode]]);
        return;
      }
      setDoc(result.doc);
      setIncomeDraft(String(result.doc.incomeInput));
      setReturnDraft(String(result.doc.expectedReturnPct));
      setBucketFilter('all');
      setStatusMsg(ui.statusImported);
    };
    reader.onerror = () => {
      setErrorMsg(ui.errFileRead);
    };
    reader.readAsText(file, 'utf-8');
  }

  function handleResetSample() {
    clearFeedback();
    const sample = createSampleDocument();
    setDoc(sample);
    setIncomeDraft(String(sample.incomeInput));
    setReturnDraft(String(sample.expectedReturnPct));
    setBucketFilter('all');
    setStatusMsg(ui.statusReset);
  }

  const activeDonutSlice = hoveredDonutBucket
    ? donutSlices.find((s) => s.bucket === hoveredDonutBucket) ?? null
    : null;

  const activeBarSummary = hoveredBarBucket
    ? summary.buckets.find((b) => b.bucket === hoveredBarBucket) ?? null
    : null;

  const unallocatedTone =
    summary.unallocated < -0.5
      ? '#b91c1c'
      : summary.unallocated > 0.5
        ? '#15803d'
        : 'var(--ink, #0f172a)';

  return (
    <div className="stack" dir={dir} style={{ gap: '1.25rem' }}>
      {/* Privacy & Backup Toolbar */}
      <section className="panel stack" style={{ gap: '0.85rem' }}>
        <div
          className="row"
          style={{
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem',
          }}
        >
          <span
            className="meta"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.3rem 0.65rem',
              borderRadius: '999px',
              border: '1px solid var(--line, #cbd5e1)',
              fontSize: '0.82rem',
            }}
          >
            <IconShieldLock size={15} aria-hidden="true" />
            {ui.privacyBadge}
          </span>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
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
              <IconUpload size={17} aria-hidden="true" />
              {ui.importJson}
            </button>
            <button type="button" className="btn primary" onClick={handleExportJson}>
              <IconDownload size={17} aria-hidden="true" />
              {ui.exportJson}
            </button>
            <button type="button" className="btn" onClick={handleExportCsv}>
              <IconTable size={17} aria-hidden="true" />
              {ui.exportCsv}
            </button>
            <button type="button" className="btn" onClick={handleResetSample}>
              <IconRefresh size={17} aria-hidden="true" />
              {ui.resetSample}
            </button>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.65rem 0.85rem',
              borderRadius: '0.5rem',
              border: '1px solid #dc2626',
              color: '#991b1b',
              background: 'rgba(220, 38, 38, 0.08)',
              fontSize: '0.9rem',
            }}
          >
            <IconAlertTriangle size={18} aria-hidden="true" />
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
            <IconCircleCheck size={17} aria-hidden="true" />
            <span>{statusMsg}</span>
          </div>
        )}
      </section>

      {/* Income & Rule Controls */}
      <div className="pair" style={{ gap: '1rem', alignItems: 'stretch' }}>
        <section className="panel stack" style={{ gap: '0.85rem', minWidth: 0 }}>
          <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <IconCalculator size={18} aria-hidden="true" />
            {ui.incomeSectionTitle}
          </h2>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
              gap: '0.75rem',
            }}
          >
            <label className="stack" style={{ gap: '0.25rem' }} htmlFor={`${uid}-income`}>
              <span className="meta">{ui.incomeLabel}</span>
              <input
                id={`${uid}-income`}
                type="number"
                min={0}
                max={BOUNDS.maxIncome}
                step="any"
                value={incomeDraft}
                style={numStyle}
                onChange={(e) => handleIncomeChange(e.target.value)}
              />
            </label>

            <label className="stack" style={{ gap: '0.25rem' }} htmlFor={`${uid}-frequency`}>
              <span className="meta">{ui.frequencyLabel}</span>
              <select
                id={`${uid}-frequency`}
                value={doc.frequency}
                onChange={(e) => {
                  clearFeedback();
                  setDoc((prev) => ({ ...prev, frequency: e.target.value as PayFrequency }));
                }}
              >
                {PAY_FREQUENCIES.map((freq) => (
                  <option key={freq} value={freq}>
                    {ui[FREQ_LABEL_KEYS[freq]]}
                  </option>
                ))}
              </select>
            </label>

            <label className="stack" style={{ gap: '0.25rem' }} htmlFor={`${uid}-currency`}>
              <span className="meta">{ui.currencyLabel}</span>
              <select
                id={`${uid}-currency`}
                value={doc.currency}
                onChange={(e) => {
                  clearFeedback();
                  setDoc((prev) => ({ ...prev, currency: e.target.value as CurrencyCode }));
                }}
              >
                {CURRENCIES.map((cur) => (
                  <option key={cur} value={cur}>
                    {cur}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: '0.65rem',
              paddingTop: '0.25rem',
              borderTop: '1px solid var(--line, #e2e8f0)',
            }}
          >
            <div className="stack" style={{ gap: '0.15rem' }}>
              <span className="meta">{ui.monthlyEquivalentLabel}</span>
              <strong style={{ ...numStyle, fontSize: '1.1rem' }}>
                {fmtMoney(lang, summary.monthlyIncome, doc.currency)}
              </strong>
            </div>
            <div className="stack" style={{ gap: '0.15rem' }}>
              <span className="meta">{ui.annualEquivalentLabel}</span>
              <strong style={{ ...numStyle, fontSize: '1.1rem' }}>
                {fmtMoney(lang, summary.annualIncome, doc.currency)}
              </strong>
            </div>
          </div>
        </section>

        <section className="panel stack" style={{ gap: '0.85rem', minWidth: 0 }}>
          <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <IconAdjustments size={18} aria-hidden="true" />
            {ui.ruleSectionTitle}
          </h2>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
            {PRESET_IDS.map((preset) => {
              const selected = doc.preset === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  className={selected ? 'btn primary' : 'btn'}
                  aria-pressed={selected}
                  onClick={() => handleSelectPreset(preset)}
                  style={{ fontSize: '0.85rem', padding: '0.35rem 0.7rem' }}
                >
                  {ui[PRESET_LABEL_KEYS[preset]]}
                </button>
              );
            })}
          </div>

          <div className="stack" style={{ gap: '0.55rem' }}>
            {BUCKET_IDS.map((bucket) => (
              <label key={bucket} className="stack" style={{ gap: '0.15rem' }}>
                <span className="row" style={{ justifyContent: 'space-between', fontSize: '0.86rem' }}>
                  <span>{ui[SPLIT_LABEL_KEYS[bucket]]}</span>
                  <strong style={{ ...numStyle, color: BUCKET_COLORS[bucket].actual }}>
                    {formatPercent(lang, activeSplit[bucket] / 100)}
                  </strong>
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={activeSplit[bucket]}
                  aria-label={ui[SPLIT_LABEL_KEYS[bucket]]}
                  onChange={(e) => handleSplitSlider(bucket, Number(e.target.value))}
                />
              </label>
            ))}
            <span className="meta" style={{ fontSize: '0.8rem' }}>
              {ui.splitLockedHint}
            </span>
          </div>
        </section>
      </div>

      {/* KPI Strip */}
      <section
        aria-label={ui.kpiMonthlyIncome}
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
          gap: '0.75rem',
        }}
      >
        <div className="panel stat" style={{ borderColor: 'var(--accent, #2563eb)' }}>
          <span className="meta">{ui.kpiMonthlyIncome}</span>
          <strong style={{ ...numStyle, fontSize: '1.35rem' }}>
            {fmtMoney(lang, summary.monthlyIncome, doc.currency)}
          </strong>
          <span className="meta" style={numStyle}>
            {fmtCompactMoney(lang, summary.annualIncome, doc.currency)} {ui.kpiAnnualizedNote}
          </span>
        </div>

        <div className="panel stat">
          <span className="meta">{ui.kpiTotalPlanned}</span>
          <strong style={{ ...numStyle, fontSize: '1.35rem' }}>
            {fmtMoney(lang, summary.totalPlanned, doc.currency)}
          </strong>
          <span className="meta" style={numStyle}>
            {formatPercent(lang, summary.totalPlannedPctOfIncome)} {ui.kpiAllocatedNote}
          </span>
        </div>

        <div className="panel stat">
          <span className="meta">{ui.kpiUnallocated}</span>
          <strong style={{ ...numStyle, fontSize: '1.35rem', color: unallocatedTone }}>
            {fmtMoney(lang, summary.unallocated, doc.currency)}
          </strong>
          <span className="meta">
            {summary.unallocated < -0.5
              ? ui.kpiOverAllocatedNote
              : summary.unallocated > 0.5
                ? ui.remainingLabel
                : ui.kpiBalancedNote}
          </span>
        </div>

        <div className="panel stat">
          <span className="meta">{ui.kpiSavingsRate}</span>
          <strong style={{ ...numStyle, fontSize: '1.35rem', color: BUCKET_COLORS.savings.actual }}>
            {formatPercent(lang, summary.savingsRatePct)}
          </strong>
          <span className="meta" style={numStyle}>
            {fmtMoney(lang, savingsPlanned, doc.currency)}
          </span>
        </div>
      </section>

      {/* Bucket Target vs Planned Cards */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '0.85rem',
        }}
      >
        {summary.buckets.map((b) => {
          const colors = BUCKET_COLORS[b.bucket];
          const progressRatio = b.targetAmount > 0 ? Math.min(1, b.plannedAmount / b.targetAmount) : 0;
          const badgeText =
            b.status === 'over'
              ? ui.statusOver
              : b.status === 'under'
                ? ui.statusUnder
                : ui.statusOnTrack;
          const badgeColor =
            b.status === 'over' ? '#b91c1c' : b.status === 'on-track' ? '#15803d' : '#475569';

          return (
            <div key={b.bucket} className="panel stack" style={{ gap: '0.55rem' }}>
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                <strong style={{ fontSize: '1rem' }}>
                  {ui[BUCKET_LABEL_KEYS[b.bucket]]} ({formatPercent(lang, b.targetPct / 100)})
                </strong>
                <span
                  className="meta"
                  style={{
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    color: badgeColor,
                    padding: '0.15rem 0.5rem',
                    borderRadius: '999px',
                    border: `1px solid ${badgeColor}`,
                  }}
                >
                  {badgeText}
                </span>
              </div>

              <span className="meta" style={{ fontSize: '0.82rem' }}>
                {ui[BUCKET_DESC_KEYS[b.bucket]]}
              </span>

              <span className="meta" style={{ ...numStyle, fontSize: '0.78rem' }}>
                {b.itemCount} {ui.itemsCountSuffix} · {formatPercent(lang, b.actualPctOfIncome)} {ui.ofIncomeSuffix}
              </span>

              <div
                style={{
                  width: '100%',
                  height: 8,
                  borderRadius: 999,
                  background: 'var(--line, #e2e8f0)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${Math.round(progressRatio * 100)}%`,
                    height: '100%',
                    borderRadius: 999,
                    background: b.status === 'over' ? '#dc2626' : colors.actual,
                  }}
                />
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                  gap: '0.4rem',
                  fontSize: '0.84rem',
                }}
              >
                <div className="stack" style={{ gap: '0.1rem' }}>
                  <span className="meta">{ui.targetLabel}</span>
                  <strong style={numStyle}>{fmtMoney(lang, b.targetAmount, doc.currency)}</strong>
                </div>
                <div className="stack" style={{ gap: '0.1rem' }}>
                  <span className="meta">{ui.plannedLabel}</span>
                  <strong style={numStyle}>{fmtMoney(lang, b.plannedAmount, doc.currency)}</strong>
                </div>
                <div className="stack" style={{ gap: '0.1rem' }}>
                  <span className="meta">{b.remaining < 0 ? ui.overByLabel : ui.remainingLabel}</span>
                  <strong
                    style={{
                      ...numStyle,
                      color: b.remaining < 0 ? '#b91c1c' : '#15803d',
                    }}
                  >
                    {fmtMoney(lang, Math.abs(b.remaining), doc.currency)}
                  </strong>
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Interactive SVG Charts */}
      <div className="pair" style={{ gap: '1rem', alignItems: 'stretch' }}>
        {/* Grouped Bar SVG */}
        <section className="panel stack" style={{ gap: '0.75rem', minWidth: 0 }}>
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.chartBarTitle}</h2>
            <div className="row" style={{ gap: '0.7rem', flexWrap: 'wrap', fontSize: '0.78rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 2, background: '#cbd5e1' }} />
                {ui.chartLegendTarget}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 2, background: '#2563eb' }} />
                {ui.chartLegendActual}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 2, background: '#dc2626' }} />
                {ui.chartLegendOver}
              </span>
            </div>
          </div>

          <div style={{ width: '100%', overflowX: 'auto' }}>
            <svg
              viewBox={`0 0 ${barChart.width} ${barChart.height}`}
              role="img"
              aria-label={ui.chartBarAria}
              style={{ width: '100%', height: 'auto', minWidth: 290, display: 'block' }}
            >
              {barChart.ticks.map((tick) => (
                <g key={tick.value}>
                  <line
                    x1={barChart.plotLeft}
                    x2={barChart.plotRight}
                    y1={tick.y}
                    y2={tick.y}
                    stroke={tick.value === 0 ? 'var(--ink, #334155)' : 'var(--line, #e2e8f0)'}
                    strokeOpacity={tick.value === 0 ? 0.45 : 0.7}
                    strokeDasharray={tick.value === 0 ? undefined : '3 3'}
                  />
                  <text
                    x={barChart.plotLeft - 8}
                    y={tick.y + 4}
                    textAnchor="end"
                    fontSize="11"
                    fill="var(--muted, #64748b)"
                    style={numStyle}
                  >
                    {fmtCompactMoney(lang, tick.value, doc.currency)}
                  </text>
                </g>
              ))}

              {barChart.groups.map((group) => {
                const colors = BUCKET_COLORS[group.bucket];
                const isHovered = hoveredBarBucket === group.bucket;
                return (
                  <g
                    key={group.bucket}
                    onMouseEnter={() => setHoveredBarBucket(group.bucket)}
                    onMouseLeave={() => setHoveredBarBucket(null)}
                    style={{ cursor: 'pointer' }}
                  >
                    <rect
                      x={group.targetX}
                      y={group.targetY}
                      width={group.barWidth}
                      height={Math.max(0, group.targetHeight)}
                      rx={4}
                      fill={colors.target}
                      opacity={hoveredBarBucket && !isHovered ? 0.5 : 0.95}
                    />
                    <rect
                      x={group.actualX}
                      y={group.actualY}
                      width={group.barWidth}
                      height={Math.max(0, group.actualHeight)}
                      rx={4}
                      fill={group.isOver ? '#dc2626' : colors.actual}
                      opacity={hoveredBarBucket && !isHovered ? 0.5 : 1}
                    />
                    <text
                      x={group.centerX}
                      y={barChart.plotBottom + 20}
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight={isHovered ? 700 : 500}
                      fill="var(--ink, #1e293b)"
                    >
                      {ui[BUCKET_LABEL_KEYS[group.bucket]]}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="meta" style={{ fontSize: '0.82rem', minHeight: '1.3em', ...numStyle }}>
            {activeBarSummary
              ? `${ui[BUCKET_LABEL_KEYS[activeBarSummary.bucket]]}: ${ui.targetLabel} ${fmtMoney(lang, activeBarSummary.targetAmount, doc.currency)} · ${ui.plannedLabel} ${fmtMoney(lang, activeBarSummary.plannedAmount, doc.currency)} · ${activeBarSummary.remaining < 0 ? ui.overByLabel : ui.remainingLabel} ${fmtMoney(lang, Math.abs(activeBarSummary.remaining), doc.currency)}`
              : `${ui.kpiMonthlyIncome}: ${fmtMoney(lang, summary.monthlyIncome, doc.currency)} · ${ui.kpiTotalPlanned}: ${fmtMoney(lang, summary.totalPlanned, doc.currency)}`}
          </div>
        </section>

        {/* Actual Allocation Donut SVG */}
        <section className="panel stack" style={{ gap: '0.75rem', minWidth: 0 }}>
          <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.chartDonutTitle}</h2>

          {donutSlices.length === 0 ? (
            <p className="meta" style={{ margin: '1rem 0' }}>{ui.chartDonutEmpty}</p>
          ) : (
            <div
              className="row"
              style={{
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '1.25rem',
              }}
            >
              <svg
                viewBox="0 0 210 210"
                role="img"
                aria-label={ui.chartDonutAria}
                style={{ width: 200, height: 200, maxWidth: '100%', flexShrink: 0 }}
              >
                <g transform="rotate(-90 105 105)">
                  <circle
                    cx={105}
                    cy={105}
                    r={74}
                    fill="none"
                    stroke="var(--line, #e2e8f0)"
                    strokeWidth={24}
                  />
                  {donutSlices.map((slice) => {
                    const isHovered = hoveredDonutBucket === slice.bucket;
                    return (
                      <circle
                        key={slice.bucket}
                        cx={105}
                        cy={105}
                        r={74}
                        fill="none"
                        stroke={slice.color}
                        strokeWidth={isHovered ? 28 : 24}
                        strokeDasharray={slice.dasharray}
                        strokeDashoffset={slice.dashoffset}
                        opacity={hoveredDonutBucket && !isHovered ? 0.45 : 1}
                        onMouseEnter={() => setHoveredDonutBucket(slice.bucket)}
                        onMouseLeave={() => setHoveredDonutBucket(null)}
                        style={{ cursor: 'pointer' }}
                      />
                    );
                  })}
                </g>
                <text
                  x={105}
                  y={98}
                  textAnchor="middle"
                  fontSize="12"
                  fill="var(--muted, #64748b)"
                >
                  {activeDonutSlice ? ui[BUCKET_LABEL_KEYS[activeDonutSlice.bucket]] : ui.chartDonutCenter}
                </text>
                <text
                  x={105}
                  y={120}
                  textAnchor="middle"
                  fontSize="16"
                  fontWeight={700}
                  fill="var(--ink, #0f172a)"
                  style={numStyle}
                >
                  {activeDonutSlice
                    ? formatPercent(lang, activeDonutSlice.fraction)
                    : fmtCompactMoney(lang, summary.totalPlanned, doc.currency)}
                </text>
              </svg>

              <div className="stack" style={{ gap: '0.55rem', minWidth: 165, flex: '1 1 165px' }}>
                {summary.buckets.map((b) => (
                  <button
                    key={b.bucket}
                    type="button"
                    onMouseEnter={() => setHoveredDonutBucket(b.bucket)}
                    onMouseLeave={() => setHoveredDonutBucket(null)}
                    onClick={() => setBucketFilter(bucketFilter === b.bucket ? 'all' : b.bucket)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '0.6rem',
                      padding: '0.45rem 0.6rem',
                      borderRadius: '0.5rem',
                      border: `1px solid ${hoveredDonutBucket === b.bucket ? BUCKET_COLORS[b.bucket].actual : 'var(--line, #e2e8f0)'}`,
                      background: hoveredDonutBucket === b.bucket ? BUCKET_COLORS[b.bucket].soft : 'transparent',
                      cursor: 'pointer',
                      textAlign: 'start',
                      color: 'inherit',
                      font: 'inherit',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.88rem' }}>
                      <span
                        aria-hidden="true"
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: '50%',
                          background: BUCKET_COLORS[b.bucket].actual,
                          flexShrink: 0,
                        }}
                      />
                      <span>{ui[BUCKET_LABEL_KEYS[b.bucket]]}</span>
                    </span>
                    <span style={{ ...numStyle, fontSize: '0.86rem', fontWeight: 600 }}>
                      {formatPercent(lang, b.actualPctOfPlanned)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Line-Item Tracker */}
      <section className="panel stack" style={{ gap: '0.9rem' }}>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.05rem' }}>
            {ui.lineItemsTitle} ({doc.items.length})
          </h2>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            <button
              type="button"
              className={bucketFilter === 'all' ? 'btn primary' : 'btn'}
              onClick={() => setBucketFilter('all')}
              style={{ fontSize: '0.82rem', padding: '0.3rem 0.65rem' }}
            >
              {ui.filterAll}
            </button>
            {BUCKET_IDS.map((bucket) => (
              <button
                key={bucket}
                type="button"
                className={bucketFilter === bucket ? 'btn primary' : 'btn'}
                onClick={() => setBucketFilter(bucket)}
                style={{ fontSize: '0.82rem', padding: '0.3rem 0.65rem' }}
              >
                {ui[BUCKET_LABEL_KEYS[bucket]]}
              </button>
            ))}
          </div>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colItem}</th>
                <th>{ui.colBucket}</th>
                <th>{ui.colAmount}</th>
                <th>{ui.colShare}</th>
                <th>{ui.colActions}</th>
              </tr>
            </thead>
            <tbody>
              {visibleItems.length === 0 ? (
                <tr>
                  <td colSpan={5} className="meta">
                    {ui.emptyItemsMessage}
                  </td>
                </tr>
              ) : (
                visibleItems.map((item) => {
                  const share = summary.monthlyIncome > 0 ? item.amount / summary.monthlyIncome : 0;
                  return (
                    <tr key={item.id}>
                      <td>
                        <input
                          type="text"
                          value={item.name}
                          maxLength={BOUNDS.maxNameLength}
                          aria-label={`${ui.itemNameAria} ${item.name}`}
                          onChange={(e) => handleUpdateItem(item.id, { name: e.target.value })}
                          style={{ minWidth: 140 }}
                        />
                      </td>
                      <td>
                        <select
                          value={item.bucket}
                          aria-label={`${ui.itemBucketAria} ${item.name}`}
                          onChange={(e) =>
                            handleUpdateItem(item.id, { bucket: e.target.value as BucketId })
                          }
                        >
                          {BUCKET_IDS.map((bucket) => (
                            <option key={bucket} value={bucket}>
                              {ui[BUCKET_LABEL_KEYS[bucket]]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <input
                          type="number"
                          min={0}
                          max={BOUNDS.maxAmount}
                          step="any"
                          value={item.amount}
                          aria-label={`${ui.itemAmountAria} ${item.name}`}
                          style={{ ...numStyle, minWidth: 100 }}
                          onChange={(e) => {
                            const raw = e.target.value.trim();
                            const val = raw === '' ? 0 : Number(raw);
                            if (Number.isFinite(val) && val >= 0 && val <= BOUNDS.maxAmount) {
                              handleUpdateItem(item.id, { amount: val });
                            }
                          }}
                        />
                      </td>
                      <td style={numStyle}>{formatPercent(lang, share)}</td>
                      <td>
                        <button
                          type="button"
                          className="btn"
                          aria-label={`${ui.removeItemAria}: ${item.name}`}
                          onClick={() => handleRemoveItem(item.id)}
                          style={{ padding: '0.3rem 0.5rem' }}
                        >
                          <IconTrash size={16} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Add Item Row */}
        <div
          style={{
            paddingTop: '0.75rem',
            borderTop: '1px solid var(--line, #e2e8f0)',
          }}
          className="stack"
        >
          <h3 style={{ margin: 0, fontSize: '0.95rem' }}>{ui.addItemTitle}</h3>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: '0.65rem',
              alignItems: 'end',
            }}
          >
            <label className="stack" style={{ gap: '0.2rem' }} htmlFor={`${uid}-new-name`}>
              <span className="meta">{ui.itemNameLabel}</span>
              <input
                id={`${uid}-new-name`}
                type="text"
                maxLength={BOUNDS.maxNameLength}
                placeholder={ui.itemNamePlaceholder}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
            </label>

            <label className="stack" style={{ gap: '0.2rem' }} htmlFor={`${uid}-new-bucket`}>
              <span className="meta">{ui.itemBucketLabel}</span>
              <select
                id={`${uid}-new-bucket`}
                value={newBucket}
                onChange={(e) => setNewBucket(e.target.value as BucketId)}
              >
                {BUCKET_IDS.map((bucket) => (
                  <option key={bucket} value={bucket}>
                    {ui[BUCKET_LABEL_KEYS[bucket]]}
                  </option>
                ))}
              </select>
            </label>

            <label className="stack" style={{ gap: '0.2rem' }} htmlFor={`${uid}-new-amount`}>
              <span className="meta">{ui.itemAmountLabel}</span>
              <input
                id={`${uid}-new-amount`}
                type="number"
                min={0}
                max={BOUNDS.maxAmount}
                step="any"
                placeholder={ui.itemAmountPlaceholder}
                value={newAmount}
                style={numStyle}
                onChange={(e) => setNewAmount(e.target.value)}
              />
            </label>

            <button type="button" className="btn primary" onClick={handleAddItem}>
              <IconPlus size={17} aria-hidden="true" />
              {ui.addItemButton}
            </button>
          </div>
        </div>
      </section>

      {/* Compound Growth Preview */}
      <section className="panel stack" style={{ gap: '0.85rem' }}>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'flex-end' }}>
          <div className="stack" style={{ gap: '0.2rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconSparkles size={18} aria-hidden="true" />
              {ui.growthTitle}
            </h2>
            <span className="meta" style={{ fontSize: '0.84rem' }}>
              {ui.growthSubtitle} · {ui.monthlyContributionNote}:{' '}
              <strong style={numStyle}>{fmtMoney(lang, savingsPlanned, doc.currency)}</strong>
            </span>
          </div>

          <label className="stack" style={{ gap: '0.2rem', minWidth: 185 }} htmlFor={`${uid}-return`}>
            <span className="meta">{ui.expectedReturnLabel}</span>
            <input
              id={`${uid}-return`}
              type="number"
              min={BOUNDS.minReturnPct}
              max={BOUNDS.maxReturnPct}
              step="0.5"
              value={returnDraft}
              style={numStyle}
              onChange={(e) => handleReturnChange(e.target.value)}
            />
          </label>
        </div>

        {savingsPlanned <= 0 ? (
          <p className="meta" style={{ margin: 0 }}>{ui.growthEmptyHint}</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colHorizon}</th>
                  <th>{ui.colContributed}</th>
                  <th>{ui.colInvestmentGrowth}</th>
                  <th>{ui.colProjectedValue}</th>
                </tr>
              </thead>
              <tbody>
                {growthSeries.map((proj) => (
                  <tr key={proj.years}>
                    <td style={numStyle}>
                      <strong>
                        {proj.years} {ui.yearsUnit}
                      </strong>
                    </td>
                    <td style={numStyle}>{fmtMoney(lang, proj.contributed, doc.currency)}</td>
                    <td style={{ ...numStyle, color: BUCKET_COLORS.savings.actual }}>
                      {fmtMoney(lang, proj.growth, doc.currency)}
                    </td>
                    <td style={numStyle}>
                      <strong>{fmtMoney(lang, proj.futureValue, doc.currency)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Copyable Summary */}
      <section className="panel stack" style={{ gap: '0.7rem' }}>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <div className="stack" style={{ gap: '0.15rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.summaryTitle}</h2>
            <span className="meta" style={{ fontSize: '0.84rem' }}>{ui.summaryHint}</span>
          </div>
          <Copy text={summaryText} common={common}>
            {ui.copySummaryLabel}
          </Copy>
        </div>

        <pre
          className="output"
          dir="ltr"
          style={{
            margin: 0,
            whiteSpace: 'pre-wrap',
            overflowX: 'auto',
            fontSize: '0.84rem',
            lineHeight: 1.5,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {summaryText}
        </pre>
      </section>
    </div>
  );
}
