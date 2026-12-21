import { useId, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCalendar,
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
  ASSET_CATEGORIES,
  BOUNDS,
  buildCsvLedger,
  calculateMilestones,
  calculateRunwayMonths,
  calculateSnapshotSeries,
  calculateTimelineMetrics,
  computeDonutArcs,
  computeTrajectoryGeometry,
  createSampleDocument,
  CURRENCIES,
  defaultLiquidityForCategory,
  exportDocumentJson,
  importDocumentJson,
  isValidIsoDate,
  LIABILITY_CATEGORIES,
  LIQUIDITY_LEVELS,
  makeId,
  normalizeMilestones,
  sortSnapshotsAscending,
  validateItemInput,
  type AssetCategory,
  type BalanceItem,
  type CurrencyCode,
  type ImportErrorCode,
  type ItemCategory,
  type ItemSide,
  type LiabilityCategory,
  type Liquidity,
  type NetWorthDocument,
  type Snapshot,
  type SnapshotSummary,
} from './netWorth';

const CATEGORY_LABEL_KEYS: Record<ItemCategory, string> = {
  cash: 'catCash',
  retirement: 'catRetirement',
  brokerage: 'catBrokerage',
  'real-estate': 'catRealEstate',
  vehicles: 'catVehicles',
  crypto: 'catCrypto',
  mortgage: 'catMortgage',
  'auto-loan': 'catAutoLoan',
  'student-loans': 'catStudentLoans',
  'credit-cards': 'catCreditCards',
  'other-debt': 'catOtherDebt',
};

const LIQUIDITY_LABEL_KEYS: Record<Liquidity, string> = {
  liquid: 'liqLiquid',
  'semi-liquid': 'liqSemiLiquid',
  illiquid: 'liqIlliquid',
};

const IMPORT_ERROR_KEYS: Record<ImportErrorCode, string> = {
  TOO_LARGE: 'errTooLarge',
  INVALID_JSON: 'errInvalidJson',
  INVALID_SCHEMA: 'errInvalidSchema',
  UNSUPPORTED_VERSION: 'errUnsupportedVersion',
  INVALID_CURRENCY: 'errInvalidCurrency',
  INVALID_EXPENSES: 'errInvalidExpenses',
  INVALID_MILESTONES: 'errInvalidMilestones',
  INVALID_SNAPSHOTS: 'errInvalidSnapshots',
  DUPLICATE_SNAPSHOT_ID: 'errDuplicateSnapshotId',
  INVALID_DATE: 'errInvalidDate',
  INVALID_ITEM: 'errInvalidItem',
  DUPLICATE_ITEM_ID: 'errDuplicateItemId',
  INVALID_ACTIVE_SNAPSHOT: 'errInvalidActiveSnapshot',
};

function currencyFractionDigits(currency: CurrencyCode): number {
  return currency === 'VND' || currency === 'JPY' ? 0 : 0;
}

function fmtMoney(lang: AppProps['lang'], value: number, currency: CurrencyCode): string {
  const digits = currencyFractionDigits(currency);
  return formatNumber(lang, Math.round(value), {
    style: 'currency',
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtSignedMoney(lang: AppProps['lang'], value: number, currency: CurrencyCode): string {
  const formatted = fmtMoney(lang, Math.abs(value), currency);
  if (value > 0) return `+${formatted}`;
  if (value < 0) return `-${formatted}`;
  return formatted;
}

function fmtCompactMoney(lang: AppProps['lang'], value: number, currency: CurrencyCode): string {
  return formatNumber(lang, value, {
    style: 'currency',
    currency,
    notation: 'compact',
    maximumFractionDigits: Math.abs(value) >= 1_000_000 ? 2 : 1,
  });
}

function fmtRatio(lang: AppProps['lang'], fraction: number, signed = false): string {
  const formatted = formatNumber(lang, Math.abs(fraction), {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  if (!signed) return fraction < 0 ? `-${formatted}` : formatted;
  if (fraction > 0) return `+${formatted}`;
  if (fraction < 0) return `-${formatted}`;
  return formatted;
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

function suggestNextDate(latestIso: string): string {
  if (!isValidIsoDate(latestIso)) return '2027-01-01';
  const [y, m] = latestIso.split('-').map(Number);
  const nextMonth = m === 12 ? 1 : m + 1;
  const nextYear = m === 12 ? y + 1 : y;
  return `${nextYear}-${String(nextMonth).padStart(2, '0')}-01`;
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const uid = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [doc, setDoc] = useState<NetWorthDocument>(() => createSampleDocument());
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string>('');

  const [selectedAssetFilter, setSelectedAssetFilter] = useState<'all' | AssetCategory>('all');
  const [selectedLiabilityFilter, setSelectedLiabilityFilter] = useState<'all' | LiabilityCategory>('all');
  const [hoveredDonut, setHoveredDonut] = useState<AssetCategory | null>(null);
  const [hoveredSnapId, setHoveredSnapId] = useState<string | null>(null);

  const [newAssetName, setNewAssetName] = useState('');
  const [newAssetCategory, setNewAssetCategory] = useState<AssetCategory>('cash');
  const [newAssetLiquidity, setNewAssetLiquidity] = useState<Liquidity>('liquid');
  const [newAssetValue, setNewAssetValue] = useState('');

  const [newLiabilityName, setNewLiabilityName] = useState('');
  const [newLiabilityCategory, setNewLiabilityCategory] = useState<LiabilityCategory>('credit-cards');
  const [newLiabilityLiquidity, setNewLiabilityLiquidity] = useState<Liquidity>('liquid');
  const [newLiabilityValue, setNewLiabilityValue] = useState('');

  const [newSnapDate, setNewSnapDate] = useState(() => suggestNextDate('2026-12-01'));
  const [newSnapLabel, setNewSnapLabel] = useState('');
  const [newMilestoneRaw, setNewMilestoneRaw] = useState('');

  const [showBackup, setShowBackup] = useState(false);
  const [backupTab, setBackupTab] = useState<'json' | 'csv'>('json');

  const sortedSnapshots = useMemo(() => sortSnapshotsAscending(doc.snapshots), [doc.snapshots]);
  const series = useMemo(() => calculateSnapshotSeries(sortedSnapshots), [sortedSnapshots]);

  const activeSnapshot: Snapshot = useMemo(
    () =>
      sortedSnapshots.find((s) => s.id === doc.activeSnapshotId) ??
      sortedSnapshots[sortedSnapshots.length - 1],
    [sortedSnapshots, doc.activeSnapshotId],
  );

  const activeSummary: SnapshotSummary = useMemo(
    () => series.find((s) => s.id === activeSnapshot.id) ?? series[series.length - 1],
    [series, activeSnapshot.id],
  );

  const metrics = useMemo(() => {
    const uptoActiveIdx = series.findIndex((s) => s.id === activeSummary.id);
    const slice = uptoActiveIdx >= 0 ? series.slice(0, uptoActiveIdx + 1) : series;
    return calculateTimelineMetrics(slice);
  }, [series, activeSummary.id]);

  const runwayMonths = useMemo(
    () => calculateRunwayMonths(activeSummary.totals.liquidAssets, doc.monthlyExpenses),
    [activeSummary.totals.liquidAssets, doc.monthlyExpenses],
  );

  const milestones = useMemo(
    () => calculateMilestones(activeSummary.totals.netWorth, doc.milestones),
    [activeSummary.totals.netWorth, doc.milestones],
  );

  const donutArcs = useMemo(
    () => computeDonutArcs(activeSummary.totals.assetByCategory, 110, 110, 82),
    [activeSummary.totals.assetByCategory],
  );

  const trajectory = useMemo(() => computeTrajectoryGeometry(series, 640, 260), [series]);

  const assetItems: BalanceItem[] = useMemo(
    () => activeSnapshot.items.filter((item) => item.side === 'asset'),
    [activeSnapshot.items],
  );
  const liabilityItems: BalanceItem[] = useMemo(
    () => activeSnapshot.items.filter((item) => item.side === 'liability'),
    [activeSnapshot.items],
  );

  const visibleAssets: BalanceItem[] = useMemo(
    () =>
      selectedAssetFilter === 'all'
        ? assetItems
        : assetItems.filter((item) => item.category === selectedAssetFilter),
    [assetItems, selectedAssetFilter],
  );

  const visibleLiabilities: BalanceItem[] = useMemo(
    () =>
      selectedLiabilityFilter === 'all'
        ? liabilityItems
        : liabilityItems.filter((item) => item.category === selectedLiabilityFilter),
    [liabilityItems, selectedLiabilityFilter],
  );

  const exportJsonText = useMemo(
    () =>
      exportDocumentJson({
        ...doc,
        exportedAt: new Date().toISOString().slice(0, 10),
      }),
    [doc],
  );

  const exportCsvText = useMemo(
    () => buildCsvLedger(sortedSnapshots, doc.currency),
    [sortedSnapshots, doc.currency],
  );

  const numStyle = { direction: 'ltr' as const, fontVariantNumeric: 'tabular-nums' as const };

  function clearFeedback() {
    setErrorMsg('');
    setStatusMsg('');
  }

  function updateActiveSnapshot(updater: (snap: Snapshot) => Snapshot) {
    setDoc((prev) => ({
      ...prev,
      snapshots: prev.snapshots.map((snap) =>
        snap.id === activeSnapshot.id ? updater(snap) : snap,
      ),
    }));
  }

  function handleUpdateItem(itemId: string, patch: Partial<BalanceItem>) {
    updateActiveSnapshot((snap) => ({
      ...snap,
      items: snap.items.map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
    }));
  }

  function handleDeleteItem(itemId: string) {
    clearFeedback();
    updateActiveSnapshot((snap) => ({
      ...snap,
      items: snap.items.filter((item) => item.id !== itemId),
    }));
    setStatusMsg(ui.statusItemDeleted);
  }

  function handleAddItem(side: ItemSide) {
    clearFeedback();
    const rawName = side === 'asset' ? newAssetName : newLiabilityName;
    const rawVal = side === 'asset' ? newAssetValue : newLiabilityValue;
    const category: ItemCategory = side === 'asset' ? newAssetCategory : newLiabilityCategory;
    const liquidity: Liquidity = side === 'asset' ? newAssetLiquidity : newLiabilityLiquidity;
    const numericValue = rawVal.trim() === '' ? NaN : Number(rawVal);

    const validation = validateItemInput({
      name: rawName,
      side,
      category,
      value: numericValue,
      liquidity,
    });

    if (validation === 'NAME_REQUIRED') {
      setErrorMsg(ui.errItemNameRequired);
      return;
    }
    if (validation === 'NAME_TOO_LONG') {
      setErrorMsg(ui.errItemNameTooLong);
      return;
    }
    if (validation !== 'ok') {
      setErrorMsg(ui.errItemValueInvalid);
      return;
    }
    if (activeSnapshot.items.length >= BOUNDS.maxItemsPerSnapshot) {
      setErrorMsg(ui.errInvalidItem);
      return;
    }

    const nextItem: BalanceItem = {
      id: makeId(side === 'asset' ? 'asset' : 'debt'),
      name: rawName.trim(),
      side,
      category,
      value: numericValue,
      liquidity,
    };

    updateActiveSnapshot((snap) => ({
      ...snap,
      items: [...snap.items, nextItem],
    }));

    if (side === 'asset') {
      setNewAssetName('');
      setNewAssetValue('');
    } else {
      setNewLiabilityName('');
      setNewLiabilityValue('');
    }
    setStatusMsg(ui.statusItemAdded);
  }

  function handleAddSnapshot() {
    clearFeedback();
    if (doc.snapshots.length >= BOUNDS.maxSnapshots) {
      setErrorMsg(ui.errSnapshotLimit);
      return;
    }
    const trimmedDate = newSnapDate.trim();
    if (!isValidIsoDate(trimmedDate)) {
      setErrorMsg(ui.errSnapshotDateInvalid);
      return;
    }
    const newId = makeId('snap');
    const label = newSnapLabel.trim().slice(0, BOUNDS.maxLabelLength) || trimmedDate;
    const clonedItems: BalanceItem[] = activeSnapshot.items.map((item) => ({
      ...item,
      id: makeId(item.side === 'asset' ? 'asset' : 'debt'),
    }));
    const nextSnap: Snapshot = {
      id: newId,
      date: trimmedDate,
      label,
      items: clonedItems,
    };
    setDoc((prev) => ({
      ...prev,
      activeSnapshotId: newId,
      snapshots: sortSnapshotsAscending([...prev.snapshots, nextSnap]),
    }));
    setNewSnapDate(suggestNextDate(trimmedDate));
    setNewSnapLabel('');
    setStatusMsg(ui.statusSnapshotAdded);
  }

  function handleDeleteSnapshot(snapId: string) {
    clearFeedback();
    if (doc.snapshots.length <= 1) {
      setErrorMsg(ui.errSnapshotMinOne);
      return;
    }
    setDoc((prev) => {
      const remaining = prev.snapshots.filter((s) => s.id !== snapId);
      const nextActive =
        prev.activeSnapshotId === snapId
          ? remaining[remaining.length - 1].id
          : prev.activeSnapshotId;
      return {
        ...prev,
        activeSnapshotId: nextActive,
        snapshots: remaining,
      };
    });
    setStatusMsg(ui.statusSnapshotDeleted);
  }

  function handleAddMilestone() {
    clearFeedback();
    if (doc.milestones.length >= BOUNDS.maxMilestones) {
      setErrorMsg(ui.errMilestoneLimit);
      return;
    }
    const parsed = Number(newMilestoneRaw.trim());
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > BOUNDS.maxValue) {
      setErrorMsg(ui.errMilestoneInvalid);
      return;
    }
    setDoc((prev) => ({
      ...prev,
      milestones: normalizeMilestones([...prev.milestones, parsed]),
    }));
    setNewMilestoneRaw('');
    setStatusMsg(ui.statusMilestoneAdded);
  }

  function handleRemoveMilestone(target: number) {
    clearFeedback();
    setDoc((prev) => ({
      ...prev,
      milestones: prev.milestones.filter((m) => m !== target),
    }));
  }

  function handleExportJson() {
    clearFeedback();
    const stamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload(exportJsonText, `net-worth-${stamp}.json`, 'application/json');
    setStatusMsg(ui.statusBackupExported);
  }

  function handleExportCsv() {
    clearFeedback();
    const stamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload(exportCsvText, `net-worth-ledger-${stamp}.csv`, 'text/csv');
    setStatusMsg(ui.statusCsvExported);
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
      const result = importDocumentJson(content);
      if (!result.ok) {
        setErrorMsg(ui[IMPORT_ERROR_KEYS[result.errorCode]]);
        return;
      }
      setDoc(result.doc);
      setSelectedAssetFilter('all');
      setSelectedLiabilityFilter('all');
      const latestImported = result.doc.snapshots[result.doc.snapshots.length - 1];
      setNewSnapDate(suggestNextDate(latestImported.date));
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
    setSelectedAssetFilter('all');
    setSelectedLiabilityFilter('all');
    setNewSnapDate(suggestNextDate('2026-12-01'));
    setStatusMsg(ui.statusReset);
  }

  const hoveredPoint = hoveredSnapId
    ? trajectory.points.find((p) => p.id === hoveredSnapId) ?? null
    : null;

  const activeDonutArc = hoveredDonut
    ? donutArcs.find((a) => a.category === hoveredDonut) ?? null
    : null;

  const deltaTone = (v: number | null) =>
    v === null ? 'var(--muted, #64748b)' : v >= 0 ? '#15803d' : '#b91c1c';

  return (
    <div className="stack" dir={dir} style={{ gap: '1.25rem' }}>
      {/* Workspace Toolbar */}
      <section className="panel stack" style={{ gap: '0.9rem' }}>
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

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '0.75rem',
          }}
        >
          <label className="stack" style={{ gap: '0.25rem' }}>
            <span className="meta">{ui.currencyLabel}</span>
            <select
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

          <label className="stack" style={{ gap: '0.25rem' }}>
            <span className="meta">{ui.activeSnapshotLabel}</span>
            <select
              value={activeSnapshot.id}
              onChange={(e) =>
                setDoc((prev) => ({ ...prev, activeSnapshotId: e.target.value }))
              }
            >
              {sortedSnapshots.map((snap) => (
                <option key={snap.id} value={snap.id}>
                  {snap.label} ({snap.date})
                </option>
              ))}
            </select>
          </label>

          <label className="stack" style={{ gap: '0.25rem' }}>
            <span className="meta">{ui.monthlyExpensesLabel}</span>
            <input
              type="number"
              min={0}
              max={BOUNDS.maxValue}
              step="any"
              value={doc.monthlyExpenses}
              style={numStyle}
              onChange={(e) => {
                const raw = e.target.value.trim();
                const val = raw === '' ? 0 : Number(raw);
                if (Number.isFinite(val) && val >= 0 && val <= BOUNDS.maxValue) {
                  setDoc((prev) => ({ ...prev, monthlyExpenses: val }));
                }
              }}
            />
          </label>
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

      {/* Hero KPI Overview */}
      <section
        aria-label={ui.kpiNetWorth}
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
          gap: '0.75rem',
        }}
      >
        <div className="panel stat" style={{ borderColor: 'var(--accent, #2563eb)' }}>
          <span className="meta">{ui.kpiNetWorth}</span>
          <strong style={{ ...numStyle, fontSize: '1.45rem' }}>
            {fmtMoney(lang, activeSummary.totals.netWorth, doc.currency)}
          </strong>
          {metrics.momChange !== null && (
            <span
              className="meta"
              style={{ ...numStyle, color: deltaTone(metrics.momChange), fontWeight: 600 }}
            >
              {fmtSignedMoney(lang, metrics.momChange, doc.currency)}
              {metrics.momChangePct !== null
                ? ` (${fmtRatio(lang, metrics.momChangePct, true)})`
                : ''}
            </span>
          )}
        </div>

        <div className="panel stat">
          <span className="meta">{ui.kpiAssets}</span>
          <strong style={{ ...numStyle, fontSize: '1.25rem' }}>
            {fmtMoney(lang, activeSummary.totals.totalAssets, doc.currency)}
          </strong>
          <span className="meta" style={numStyle}>
            {ui.kpiLiquidAssetsNote}: {fmtCompactMoney(lang, activeSummary.totals.liquidAssets, doc.currency)}
          </span>
        </div>

        <div className="panel stat">
          <span className="meta">{ui.kpiLiabilities}</span>
          <strong style={{ ...numStyle, fontSize: '1.25rem' }}>
            {fmtMoney(lang, activeSummary.totals.totalLiabilities, doc.currency)}
          </strong>
          <span className="meta" style={numStyle}>
            {activeSummary.label}
          </span>
        </div>

        <div className="panel stat">
          <span className="meta">{ui.kpiDebtRatio}</span>
          <strong style={{ ...numStyle, fontSize: '1.25rem' }}>
            {activeSummary.totals.debtToAssetRatio !== null
              ? fmtRatio(lang, activeSummary.totals.debtToAssetRatio)
              : ui.kpiNoAssets}
          </strong>
          <span className="meta">{activeSnapshot.date}</span>
        </div>

        <div className="panel stat">
          <span className="meta">{ui.kpiLiquidNetWorth}</span>
          <strong style={{ ...numStyle, fontSize: '1.25rem' }}>
            {fmtMoney(lang, activeSummary.totals.liquidNetWorth, doc.currency)}
          </strong>
          <span className="meta" style={numStyle}>
            {ui.liqLiquid}
          </span>
        </div>

        <div className="panel stat">
          <span className="meta">{ui.kpiRunway}</span>
          <strong style={{ ...numStyle, fontSize: '1.25rem' }}>
            {runwayMonths !== null
              ? `${formatNumber(lang, runwayMonths, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${ui.kpiMonthsUnit}`
              : ui.kpiNoExpenses}
          </strong>
          <span className="meta" style={numStyle}>
            {doc.monthlyExpenses > 0
              ? `${fmtCompactMoney(lang, doc.monthlyExpenses, doc.currency)} / ${ui.kpiMonthsUnit}`
              : ui.monthlyExpensesHint}
          </span>
        </div>
      </section>

      {/* Interactive SVG Charts */}
      <div className="pair" style={{ gap: '1rem', alignItems: 'stretch' }}>
        {/* Trajectory Line + Bar Overlay */}
        <section className="panel stack" style={{ gap: '0.75rem', minWidth: 0 }}>
          <div
            className="row"
            style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}
          >
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.chartTrajectoryTitle}</h2>
            <div className="row" style={{ gap: '0.75rem', flexWrap: 'wrap', fontSize: '0.78rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <span
                  aria-hidden="true"
                  style={{ width: 10, height: 10, borderRadius: 2, background: '#93c5fd' }}
                />
                {ui.chartLegendAssets}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <span
                  aria-hidden="true"
                  style={{ width: 10, height: 10, borderRadius: 2, background: '#fca5a5' }}
                />
                {ui.chartLegendLiabilities}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <span
                  aria-hidden="true"
                  style={{ width: 14, height: 3, borderRadius: 2, background: '#1d4ed8' }}
                />
                {ui.chartLegendNetWorth}
              </span>
            </div>
          </div>

          <div style={{ width: '100%', overflowX: 'auto' }}>
            <svg
              viewBox={`0 0 ${trajectory.width} ${trajectory.height}`}
              role="img"
              aria-label={ui.chartTrajectoryAria}
              style={{ width: '100%', height: 'auto', minWidth: 300, display: 'block' }}
            >
              {trajectory.ticks.map((tick) => (
                <g key={tick.value}>
                  <line
                    x1={trajectory.plotLeft}
                    x2={trajectory.plotRight}
                    y1={tick.y}
                    y2={tick.y}
                    stroke={tick.value === 0 ? 'var(--ink, #334155)' : 'var(--line, #e2e8f0)'}
                    strokeOpacity={tick.value === 0 ? 0.45 : 0.7}
                    strokeDasharray={tick.value === 0 ? undefined : '3 3'}
                  />
                  <text
                    x={trajectory.plotLeft - 8}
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

              {trajectory.points.map((pt) => {
                const isSelected = pt.id === activeSnapshot.id;
                const assetBarH = Math.max(0, trajectory.zeroY - pt.assetsY);
                const liabBarH = Math.max(0, trajectory.zeroY - pt.liabilitiesY);
                return (
                  <g
                    key={pt.id}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setHoveredSnapId(pt.id)}
                    onMouseLeave={() => setHoveredSnapId(null)}
                    onClick={() =>
                      setDoc((prev) => ({ ...prev, activeSnapshotId: pt.id }))
                    }
                  >
                    {isSelected && (
                      <rect
                        x={pt.x - pt.barWidth - 8}
                        y={trajectory.plotTop}
                        width={pt.barWidth * 2 + 18}
                        height={trajectory.plotBottom - trajectory.plotTop}
                        rx={6}
                        fill="var(--accent, #2563eb)"
                        fillOpacity={0.07}
                      />
                    )}
                    <rect
                      x={pt.assetBarX}
                      y={pt.assetsY}
                      width={pt.barWidth}
                      height={assetBarH}
                      rx={3}
                      fill="#93c5fd"
                      fillOpacity={isSelected ? 0.95 : 0.7}
                    />
                    <rect
                      x={pt.liabilityBarX}
                      y={pt.liabilitiesY}
                      width={pt.barWidth}
                      height={liabBarH}
                      rx={3}
                      fill="#fca5a5"
                      fillOpacity={isSelected ? 0.95 : 0.7}
                    />
                    <text
                      x={pt.x}
                      y={trajectory.plotBottom + 18}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight={isSelected ? 700 : 400}
                      fill={isSelected ? 'var(--ink, #0f172a)' : 'var(--muted, #64748b)'}
                      style={numStyle}
                    >
                      {pt.label.length > 9 ? pt.date.slice(0, 7) : pt.label}
                    </text>
                  </g>
                );
              })}

              {trajectory.points.length > 1 && (
                <path
                  d={trajectory.linePath}
                  fill="none"
                  stroke="#1d4ed8"
                  strokeWidth={2.5}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )}

              {trajectory.points.map((pt) => {
                const isSelected = pt.id === activeSnapshot.id;
                const isHovered = pt.id === hoveredSnapId;
                return (
                  <circle
                    key={`dot-${pt.id}`}
                    cx={pt.x}
                    cy={pt.netWorthY}
                    r={isSelected || isHovered ? 5.5 : 4}
                    fill={isSelected ? '#1d4ed8' : '#ffffff'}
                    stroke="#1d4ed8"
                    strokeWidth={2.2}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setHoveredSnapId(pt.id)}
                    onMouseLeave={() => setHoveredSnapId(null)}
                    onClick={() =>
                      setDoc((prev) => ({ ...prev, activeSnapshotId: pt.id }))
                    }
                  />
                );
              })}
            </svg>
          </div>

          {hoveredPoint && (
            <div
              className="meta"
              style={{
                ...numStyle,
                fontSize: '0.82rem',
                display: 'flex',
                flexWrap: 'wrap',
                gap: '0.75rem',
                paddingTop: '0.2rem',
              }}
            >
              <strong>{hoveredPoint.label}</strong>
              <span>
                {ui.chartLegendAssets}: {fmtMoney(lang, hoveredPoint.totalAssets, doc.currency)}
              </span>
              <span>
                {ui.chartLegendLiabilities}: {fmtMoney(lang, hoveredPoint.totalLiabilities, doc.currency)}
              </span>
              <span>
                {ui.chartLegendNetWorth}: {fmtMoney(lang, hoveredPoint.netWorth, doc.currency)}
              </span>
            </div>
          )}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
              gap: '0.5rem',
              borderTop: '1px solid var(--line, #e2e8f0)',
              paddingTop: '0.7rem',
            }}
          >
            <div>
              <div className="meta" style={{ fontSize: '0.76rem' }}>{ui.kpiMomLabel}</div>
              <div style={{ ...numStyle, fontWeight: 700, color: deltaTone(metrics.momChange) }}>
                {metrics.momChange !== null
                  ? fmtSignedMoney(lang, metrics.momChange, doc.currency)
                  : ui.kpiNotApplicable}
              </div>
            </div>
            <div>
              <div className="meta" style={{ fontSize: '0.76rem' }}>{ui.kpiPeriodLabel}</div>
              <div style={{ ...numStyle, fontWeight: 700, color: deltaTone(metrics.periodChange) }}>
                {metrics.periodChange !== null
                  ? fmtSignedMoney(lang, metrics.periodChange, doc.currency)
                  : ui.kpiNotApplicable}
              </div>
            </div>
            <div>
              <div className="meta" style={{ fontSize: '0.76rem' }}>{ui.kpiMonthlyPace}</div>
              <div style={{ ...numStyle, fontWeight: 700, color: deltaTone(metrics.monthlyPace) }}>
                {metrics.monthlyPace !== null
                  ? `${fmtSignedMoney(lang, metrics.monthlyPace, doc.currency)}`
                  : ui.kpiNotApplicable}
              </div>
            </div>
            <div>
              <div className="meta" style={{ fontSize: '0.76rem' }}>{ui.kpiCagr}</div>
              <div style={{ ...numStyle, fontWeight: 700, color: deltaTone(metrics.cagr) }}>
                {metrics.cagr !== null
                  ? fmtRatio(lang, metrics.cagr, true)
                  : ui.kpiNotApplicable}
              </div>
            </div>
          </div>
        </section>

        {/* Asset Allocation Donut SVG */}
        <section className="panel stack" style={{ gap: '0.75rem', minWidth: 0 }}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.chartDonutTitle}</h2>
            <span className="meta">{activeSummary.label}</span>
          </div>

          {donutArcs.length === 0 ? (
            <p className="meta" style={{ margin: '1rem 0' }}>
              {ui.chartDonutEmpty}
            </p>
          ) : (
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '1.25rem',
              }}
            >
              <svg
                viewBox="0 0 220 220"
                role="img"
                aria-label={ui.chartDonutAria}
                style={{ width: 200, height: 200, flexShrink: 0 }}
              >
                <circle
                  cx={110}
                  cy={110}
                  r={82}
                  fill="none"
                  stroke="var(--line, #e2e8f0)"
                  strokeWidth={24}
                  strokeOpacity={0.35}
                />
                {donutArcs.map((arc) => {
                  const isActive =
                    hoveredDonut === arc.category || selectedAssetFilter === arc.category;
                  return (
                    <path
                      key={arc.category}
                      d={arc.path}
                      fill="none"
                      stroke={arc.color}
                      strokeWidth={isActive ? 28 : 24}
                      strokeLinecap="butt"
                      style={{ cursor: 'pointer', transition: 'stroke-width 140ms ease' }}
                      onMouseEnter={() => setHoveredDonut(arc.category)}
                      onMouseLeave={() => setHoveredDonut(null)}
                      onClick={() =>
                        setSelectedAssetFilter((prev) =>
                          prev === arc.category ? 'all' : arc.category,
                        )
                      }
                    />
                  );
                })}
                <text
                  x={110}
                  y={104}
                  textAnchor="middle"
                  fontSize="11"
                  fill="var(--muted, #64748b)"
                >
                  {activeDonutArc
                    ? formatPercent(lang, activeDonutArc.share)
                    : ui.chartDonutCenter}
                </text>
                <text
                  x={110}
                  y={124}
                  textAnchor="middle"
                  fontSize="15"
                  fontWeight={700}
                  fill="var(--ink, #0f172a)"
                  style={numStyle}
                >
                  {fmtCompactMoney(
                    lang,
                    activeDonutArc ? activeDonutArc.value : activeSummary.totals.totalAssets,
                    doc.currency,
                  )}
                </text>
              </svg>

              <ul
                style={{
                  listStyle: 'none',
                  margin: 0,
                  padding: 0,
                  flex: '1 1 200px',
                  display: 'grid',
                  gap: '0.45rem',
                }}
              >
                {donutArcs.map((arc) => {
                  const isSelected = selectedAssetFilter === arc.category;
                  return (
                    <li key={arc.category}>
                      <button
                        type="button"
                        onMouseEnter={() => setHoveredDonut(arc.category)}
                        onMouseLeave={() => setHoveredDonut(null)}
                        onClick={() =>
                          setSelectedAssetFilter((prev) =>
                            prev === arc.category ? 'all' : arc.category,
                          )
                        }
                        style={{
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.5rem',
                          padding: '0.35rem 0.5rem',
                          borderRadius: '0.4rem',
                          border: isSelected
                            ? `1px solid ${arc.color}`
                            : '1px solid transparent',
                          background: isSelected
                            ? 'rgba(37, 99, 235, 0.06)'
                            : 'transparent',
                          color: 'inherit',
                          cursor: 'pointer',
                          textAlign: 'start',
                          fontSize: '0.84rem',
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', minWidth: 0 }}>
                          <span
                            aria-hidden="true"
                            style={{
                              width: 10,
                              height: 10,
                              borderRadius: '999px',
                              background: arc.color,
                              flexShrink: 0,
                            }}
                          />
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {ui[CATEGORY_LABEL_KEYS[arc.category]]}
                          </span>
                        </span>
                        <span style={{ ...numStyle, whiteSpace: 'nowrap', fontWeight: 600 }}>
                          {formatPercent(lang, arc.share)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>
      </div>

      {/* Milestones Tracker */}
      <section className="panel stack" style={{ gap: '0.85rem' }}>
        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}
        >
          <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <IconSparkles size={18} aria-hidden="true" />
            {ui.milestonesTitle}
          </h2>
          <div className="row" style={{ gap: '0.45rem', flexWrap: 'wrap' }}>
            <input
              type="number"
              min={1}
              max={BOUNDS.maxValue}
              step="any"
              value={newMilestoneRaw}
              placeholder={ui.milestoneAddPlaceholder}
              aria-label={ui.milestoneAddLabel}
              onChange={(e) => setNewMilestoneRaw(e.target.value)}
              style={{ ...numStyle, width: 150 }}
            />
            <button type="button" className="btn" onClick={handleAddMilestone}>
              <IconPlus size={16} aria-hidden="true" />
              {ui.milestoneAddButton}
            </button>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
            gap: '0.7rem',
          }}
        >
          {milestones.map((ms) => (
            <div
              key={ms.target}
              style={{
                padding: '0.65rem 0.75rem',
                borderRadius: '0.5rem',
                border: ms.reached
                  ? '1px solid #16a34a'
                  : ms.isNext
                    ? '1px solid var(--accent, #2563eb)'
                    : '1px solid var(--line, #e2e8f0)',
                display: 'grid',
                gap: '0.4rem',
              }}
            >
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                <strong style={{ ...numStyle, fontSize: '0.96rem' }}>
                  {fmtCompactMoney(lang, ms.target, doc.currency)}
                </strong>
                <div className="row" style={{ gap: '0.35rem', alignItems: 'center' }}>
                  <span
                    className="meta"
                    style={{
                      fontSize: '0.74rem',
                      color: ms.reached ? '#15803d' : ms.isNext ? '#1d4ed8' : undefined,
                      fontWeight: ms.reached || ms.isNext ? 600 : 400,
                    }}
                  >
                    {ms.reached
                      ? ui.milestoneReached
                      : ms.isNext
                        ? ui.milestoneNext
                        : formatPercent(lang, ms.progress)}
                  </span>
                  <button
                    type="button"
                    className="btn"
                    aria-label={`${ui.milestoneRemoveAria} ${fmtCompactMoney(lang, ms.target, doc.currency)}`}
                    onClick={() => handleRemoveMilestone(ms.target)}
                    style={{ padding: '0.2rem 0.35rem', minHeight: 'auto' }}
                  >
                    <IconTrash size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div
                aria-hidden="true"
                style={{
                  height: 7,
                  borderRadius: 999,
                  background: 'var(--line, #e2e8f0)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${Math.round(ms.progress * 100)}%`,
                    height: '100%',
                    borderRadius: 999,
                    background: ms.reached ? '#16a34a' : '#2563eb',
                    transition: 'width 180ms ease',
                  }}
                />
              </div>

              <div className="meta" style={{ ...numStyle, fontSize: '0.76rem' }}>
                {ms.reached
                  ? formatPercent(lang, 1)
                  : `${fmtCompactMoney(lang, ms.remaining, doc.currency)} ${ui.milestoneRemaining}`}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Multi-Period Snapshots Timeline */}
      <section className="panel stack" style={{ gap: '0.85rem' }}>
        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}
        >
          <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <IconCalendar size={18} aria-hidden="true" />
            {ui.snapshotsTitle}
          </h2>

          <div className="row" style={{ gap: '0.45rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              type="date"
              value={newSnapDate}
              aria-label={ui.snapshotNewDateLabel}
              onChange={(e) => setNewSnapDate(e.target.value)}
              style={numStyle}
            />
            <input
              type="text"
              maxLength={BOUNDS.maxLabelLength}
              value={newSnapLabel}
              placeholder={ui.snapshotNewNamePlaceholder}
              aria-label={ui.snapshotNewNameLabel}
              onChange={(e) => setNewSnapLabel(e.target.value)}
              style={{ width: 150 }}
            />
            <button type="button" className="btn primary" onClick={handleAddSnapshot}>
              <IconPlus size={16} aria-hidden="true" />
              {ui.snapshotAddButton}
            </button>
          </div>
        </div>

        {/* Inline rename / re-date for active snapshot */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '0.65rem',
          }}
        >
          <label className="stack" style={{ gap: '0.2rem' }}>
            <span className="meta">{ui.snapshotEditDate}</span>
            <input
              type="date"
              value={activeSnapshot.date}
              style={numStyle}
              onChange={(e) => {
                const next = e.target.value;
                if (isValidIsoDate(next)) {
                  updateActiveSnapshot((snap) => ({ ...snap, date: next }));
                }
              }}
            />
          </label>
          <label className="stack" style={{ gap: '0.2rem' }}>
            <span className="meta">{ui.snapshotEditLabel}</span>
            <input
              type="text"
              maxLength={BOUNDS.maxLabelLength}
              value={activeSnapshot.label}
              onChange={(e) =>
                updateActiveSnapshot((snap) => ({ ...snap, label: e.target.value }))
              }
            />
          </label>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.snapshotColDate}</th>
                <th>{ui.snapshotColLabel}</th>
                <th style={{ textAlign: 'end' }}>{ui.snapshotColAssets}</th>
                <th style={{ textAlign: 'end' }}>{ui.snapshotColLiabilities}</th>
                <th style={{ textAlign: 'end' }}>{ui.snapshotColNetWorth}</th>
                <th style={{ textAlign: 'end' }}>{ui.snapshotColDelta}</th>
                <th style={{ textAlign: 'end' }}>{ui.snapshotColActions}</th>
              </tr>
            </thead>
            <tbody>
              {series.map((row, idx) => {
                const isActive = row.id === activeSnapshot.id;
                const prev = idx > 0 ? series[idx - 1] : null;
                const delta = prev ? row.totals.netWorth - prev.totals.netWorth : null;
                return (
                  <tr
                    key={row.id}
                    style={{
                      background: isActive ? 'rgba(37, 99, 235, 0.06)' : undefined,
                    }}
                  >
                    <td style={numStyle}>{row.date}</td>
                    <td>
                      <strong>{row.label}</strong>
                    </td>
                    <td style={{ ...numStyle, textAlign: 'end' }}>
                      {fmtMoney(lang, row.totals.totalAssets, doc.currency)}
                    </td>
                    <td style={{ ...numStyle, textAlign: 'end' }}>
                      {fmtMoney(lang, row.totals.totalLiabilities, doc.currency)}
                    </td>
                    <td style={{ ...numStyle, textAlign: 'end', fontWeight: 700 }}>
                      {fmtMoney(lang, row.totals.netWorth, doc.currency)}
                    </td>
                    <td
                      style={{
                        ...numStyle,
                        textAlign: 'end',
                        color: deltaTone(delta),
                        fontWeight: delta !== null ? 600 : 400,
                      }}
                    >
                      {delta !== null
                        ? fmtSignedMoney(lang, delta, doc.currency)
                        : '—'}
                    </td>
                    <td style={{ textAlign: 'end', whiteSpace: 'nowrap' }}>
                      <div
                        className="row"
                        style={{ justifyContent: 'flex-end', gap: '0.35rem' }}
                      >
                        <button
                          type="button"
                          className={isActive ? 'btn primary' : 'btn'}
                          onClick={() =>
                            setDoc((prevDoc) => ({ ...prevDoc, activeSnapshotId: row.id }))
                          }
                          style={{ padding: '0.28rem 0.6rem', minHeight: 'auto', fontSize: '0.8rem' }}
                        >
                          {isActive ? ui.snapshotActive : ui.snapshotSelect}
                        </button>
                        <button
                          type="button"
                          className="btn"
                          disabled={series.length <= 1}
                          aria-label={`${ui.snapshotDeleteAria} ${row.label}`}
                          onClick={() => handleDeleteSnapshot(row.id)}
                          style={{ padding: '0.28rem 0.45rem', minHeight: 'auto' }}
                        >
                          <IconTrash size={15} aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Categorized Balance Sheet Editor */}
      <section className="stack" style={{ gap: '1rem' }}>
        <h2 style={{ margin: 0, fontSize: '1.1rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
          <IconAdjustments size={19} aria-hidden="true" />
          {ui.balanceSheetTitle} — {activeSummary.label}
        </h2>

        {/* Assets Panel */}
        <div className="panel stack" style={{ gap: '0.85rem' }}>
          <div
            className="row"
            style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}
          >
            <div className="row" style={{ gap: '0.6rem', alignItems: 'baseline' }}>
              <h3 style={{ margin: 0, fontSize: '1rem' }}>{ui.assetsSectionTitle}</h3>
              <strong style={{ ...numStyle, color: '#15803d' }}>
                {fmtMoney(lang, activeSummary.totals.totalAssets, doc.currency)}
              </strong>
            </div>

            <label className="row" style={{ gap: '0.4rem', alignItems: 'center' }}>
              <span className="meta" style={{ fontSize: '0.82rem' }}>{ui.filterCategoryLabel}</span>
              <select
                value={selectedAssetFilter}
                onChange={(e) =>
                  setSelectedAssetFilter(e.target.value as 'all' | AssetCategory)
                }
              >
                <option value="all">{ui.filterAll}</option>
                {ASSET_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {ui[CATEGORY_LABEL_KEYS[cat]]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colItemName}</th>
                  <th>{ui.colCategory}</th>
                  <th>{ui.colLiquidity}</th>
                  <th style={{ textAlign: 'end' }}>{ui.colValue}</th>
                  <th style={{ textAlign: 'end' }}>{ui.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {visibleAssets.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="meta">
                      {ui.emptyItems}
                    </td>
                  </tr>
                ) : (
                  visibleAssets.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <input
                          type="text"
                          value={item.name}
                          maxLength={BOUNDS.maxNameLength}
                          aria-label={ui.colItemName}
                          onChange={(e) =>
                            handleUpdateItem(item.id, { name: e.target.value })
                          }
                          style={{ width: '100%', minWidth: 140 }}
                        />
                      </td>
                      <td>
                        <select
                          value={item.category}
                          aria-label={ui.colCategory}
                          onChange={(e) =>
                            handleUpdateItem(item.id, {
                              category: e.target.value as AssetCategory,
                            })
                          }
                        >
                          {ASSET_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {ui[CATEGORY_LABEL_KEYS[cat]]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <select
                          value={item.liquidity}
                          aria-label={ui.colLiquidity}
                          onChange={(e) =>
                            handleUpdateItem(item.id, {
                              liquidity: e.target.value as Liquidity,
                            })
                          }
                        >
                          {LIQUIDITY_LEVELS.map((lvl) => (
                            <option key={lvl} value={lvl}>
                              {ui[LIQUIDITY_LABEL_KEYS[lvl]]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td style={{ textAlign: 'end' }}>
                        <input
                          type="number"
                          min={0}
                          max={BOUNDS.maxValue}
                          step="any"
                          value={item.value}
                          aria-label={ui.colValue}
                          onChange={(e) => {
                            const num = e.target.value === '' ? 0 : Number(e.target.value);
                            if (Number.isFinite(num) && num >= 0 && num <= BOUNDS.maxValue) {
                              handleUpdateItem(item.id, { value: num });
                            }
                          }}
                          style={{ ...numStyle, width: 120, textAlign: 'end' }}
                        />
                      </td>
                      <td style={{ textAlign: 'end' }}>
                        <button
                          type="button"
                          className="btn"
                          aria-label={`${ui.deleteItemAria} ${item.name}`}
                          onClick={() => handleDeleteItem(item.id)}
                          style={{ padding: '0.3rem 0.45rem', minHeight: 'auto' }}
                        >
                          <IconTrash size={15} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Add Asset Form */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
              gap: '0.5rem',
              paddingTop: '0.6rem',
              borderTop: '1px solid var(--line, #e2e8f0)',
              alignItems: 'end',
            }}
          >
            <label className="stack" style={{ gap: '0.2rem' }}>
              <span className="meta" style={{ fontSize: '0.78rem' }}>{ui.addAssetHeading}</span>
              <input
                id={`${uid}-asset-name`}
                type="text"
                maxLength={BOUNDS.maxNameLength}
                value={newAssetName}
                placeholder={ui.itemNamePlaceholder}
                onChange={(e) => setNewAssetName(e.target.value)}
              />
            </label>
            <label className="stack" style={{ gap: '0.2rem' }}>
              <span className="meta" style={{ fontSize: '0.78rem' }}>{ui.colCategory}</span>
              <select
                value={newAssetCategory}
                onChange={(e) => {
                  const cat = e.target.value as AssetCategory;
                  setNewAssetCategory(cat);
                  setNewAssetLiquidity(defaultLiquidityForCategory(cat));
                }}
              >
                {ASSET_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {ui[CATEGORY_LABEL_KEYS[cat]]}
                  </option>
                ))}
              </select>
            </label>
            <label className="stack" style={{ gap: '0.2rem' }}>
              <span className="meta" style={{ fontSize: '0.78rem' }}>{ui.colLiquidity}</span>
              <select
                value={newAssetLiquidity}
                onChange={(e) => setNewAssetLiquidity(e.target.value as Liquidity)}
              >
                {LIQUIDITY_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {ui[LIQUIDITY_LABEL_KEYS[lvl]]}
                  </option>
                ))}
              </select>
            </label>
            <label className="stack" style={{ gap: '0.2rem' }}>
              <span className="meta" style={{ fontSize: '0.78rem' }}>{ui.colValue}</span>
              <input
                type="number"
                min={0}
                max={BOUNDS.maxValue}
                step="any"
                value={newAssetValue}
                placeholder={ui.itemValuePlaceholder}
                style={numStyle}
                onChange={(e) => setNewAssetValue(e.target.value)}
              />
            </label>
            <button
              type="button"
              className="btn primary"
              onClick={() => handleAddItem('asset')}
            >
              <IconPlus size={16} aria-hidden="true" />
              {ui.addAssetButton}
            </button>
          </div>
        </div>

        {/* Liabilities Panel */}
        <div className="panel stack" style={{ gap: '0.85rem' }}>
          <div
            className="row"
            style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}
          >
            <div className="row" style={{ gap: '0.6rem', alignItems: 'baseline' }}>
              <h3 style={{ margin: 0, fontSize: '1rem' }}>{ui.liabilitiesSectionTitle}</h3>
              <strong style={{ ...numStyle, color: '#b91c1c' }}>
                {fmtMoney(lang, activeSummary.totals.totalLiabilities, doc.currency)}
              </strong>
            </div>

            <label className="row" style={{ gap: '0.4rem', alignItems: 'center' }}>
              <span className="meta" style={{ fontSize: '0.82rem' }}>{ui.filterCategoryLabel}</span>
              <select
                value={selectedLiabilityFilter}
                onChange={(e) =>
                  setSelectedLiabilityFilter(e.target.value as 'all' | LiabilityCategory)
                }
              >
                <option value="all">{ui.filterAll}</option>
                {LIABILITY_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {ui[CATEGORY_LABEL_KEYS[cat]]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colItemName}</th>
                  <th>{ui.colCategory}</th>
                  <th>{ui.colLiquidity}</th>
                  <th style={{ textAlign: 'end' }}>{ui.colValue}</th>
                  <th style={{ textAlign: 'end' }}>{ui.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {visibleLiabilities.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="meta">
                      {ui.emptyItems}
                    </td>
                  </tr>
                ) : (
                  visibleLiabilities.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <input
                          type="text"
                          value={item.name}
                          maxLength={BOUNDS.maxNameLength}
                          aria-label={ui.colItemName}
                          onChange={(e) =>
                            handleUpdateItem(item.id, { name: e.target.value })
                          }
                          style={{ width: '100%', minWidth: 140 }}
                        />
                      </td>
                      <td>
                        <select
                          value={item.category}
                          aria-label={ui.colCategory}
                          onChange={(e) =>
                            handleUpdateItem(item.id, {
                              category: e.target.value as LiabilityCategory,
                            })
                          }
                        >
                          {LIABILITY_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {ui[CATEGORY_LABEL_KEYS[cat]]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <select
                          value={item.liquidity}
                          aria-label={ui.colLiquidity}
                          onChange={(e) =>
                            handleUpdateItem(item.id, {
                              liquidity: e.target.value as Liquidity,
                            })
                          }
                        >
                          {LIQUIDITY_LEVELS.map((lvl) => (
                            <option key={lvl} value={lvl}>
                              {ui[LIQUIDITY_LABEL_KEYS[lvl]]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td style={{ textAlign: 'end' }}>
                        <input
                          type="number"
                          min={0}
                          max={BOUNDS.maxValue}
                          step="any"
                          value={item.value}
                          aria-label={ui.colValue}
                          onChange={(e) => {
                            const num = e.target.value === '' ? 0 : Number(e.target.value);
                            if (Number.isFinite(num) && num >= 0 && num <= BOUNDS.maxValue) {
                              handleUpdateItem(item.id, { value: num });
                            }
                          }}
                          style={{ ...numStyle, width: 120, textAlign: 'end' }}
                        />
                      </td>
                      <td style={{ textAlign: 'end' }}>
                        <button
                          type="button"
                          className="btn"
                          aria-label={`${ui.deleteItemAria} ${item.name}`}
                          onClick={() => handleDeleteItem(item.id)}
                          style={{ padding: '0.3rem 0.45rem', minHeight: 'auto' }}
                        >
                          <IconTrash size={15} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Add Liability Form */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
              gap: '0.5rem',
              paddingTop: '0.6rem',
              borderTop: '1px solid var(--line, #e2e8f0)',
              alignItems: 'end',
            }}
          >
            <label className="stack" style={{ gap: '0.2rem' }}>
              <span className="meta" style={{ fontSize: '0.78rem' }}>{ui.addLiabilityHeading}</span>
              <input
                id={`${uid}-debt-name`}
                type="text"
                maxLength={BOUNDS.maxNameLength}
                value={newLiabilityName}
                placeholder={ui.itemNamePlaceholder}
                onChange={(e) => setNewLiabilityName(e.target.value)}
              />
            </label>
            <label className="stack" style={{ gap: '0.2rem' }}>
              <span className="meta" style={{ fontSize: '0.78rem' }}>{ui.colCategory}</span>
              <select
                value={newLiabilityCategory}
                onChange={(e) => {
                  const cat = e.target.value as LiabilityCategory;
                  setNewLiabilityCategory(cat);
                  setNewLiabilityLiquidity(defaultLiquidityForCategory(cat));
                }}
              >
                {LIABILITY_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {ui[CATEGORY_LABEL_KEYS[cat]]}
                  </option>
                ))}
              </select>
            </label>
            <label className="stack" style={{ gap: '0.2rem' }}>
              <span className="meta" style={{ fontSize: '0.78rem' }}>{ui.colLiquidity}</span>
              <select
                value={newLiabilityLiquidity}
                onChange={(e) => setNewLiabilityLiquidity(e.target.value as Liquidity)}
              >
                {LIQUIDITY_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {ui[LIQUIDITY_LABEL_KEYS[lvl]]}
                  </option>
                ))}
              </select>
            </label>
            <label className="stack" style={{ gap: '0.2rem' }}>
              <span className="meta" style={{ fontSize: '0.78rem' }}>{ui.colValue}</span>
              <input
                type="number"
                min={0}
                max={BOUNDS.maxValue}
                step="any"
                value={newLiabilityValue}
                placeholder={ui.itemValuePlaceholder}
                style={numStyle}
                onChange={(e) => setNewLiabilityValue(e.target.value)}
              />
            </label>
            <button
              type="button"
              className="btn primary"
              onClick={() => handleAddItem('liability')}
            >
              <IconPlus size={16} aria-hidden="true" />
              {ui.addLiabilityButton}
            </button>
          </div>
        </div>
      </section>

      {/* Collapsible Backup Preview */}
      <section className="panel stack" style={{ gap: '0.75rem' }}>
        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.backupTitle}</h2>
            <p className="meta" style={{ margin: '0.2rem 0 0', fontSize: '0.84rem' }}>
              {ui.backupHint}
            </p>
          </div>
          <button
            type="button"
            className="btn"
            aria-expanded={showBackup}
            onClick={() => setShowBackup((v) => !v)}
          >
            {showBackup ? ui.backupToggleHide : ui.backupToggleShow}
          </button>
        </div>

        {showBackup && (
          <div className="stack" style={{ gap: '0.65rem' }}>
            <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'space-between' }}>
              <div className="row" style={{ gap: '0.4rem' }}>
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
              </div>
              <div className="actions" style={{ gap: '0.45rem' }}>
                <Copy
                  common={common}
                  text={backupTab === 'json' ? exportJsonText : exportCsvText}
                />
                <Download
                  common={common}
                  text={backupTab === 'json' ? exportJsonText : exportCsvText}
                  name={backupTab === 'json' ? 'net-worth-backup.json' : 'net-worth-ledger.csv'}
                  type={backupTab === 'json' ? 'application/json' : 'text/csv'}
                />
              </div>
            </div>

            <pre
              dir="ltr"
              className="output"
              style={{
                maxHeight: 280,
                overflow: 'auto',
                margin: 0,
                fontSize: '0.78rem',
                lineHeight: 1.45,
                ...numStyle,
              }}
            >
              {backupTab === 'json' ? exportJsonText : exportCsvText}
            </pre>
          </div>
        )}
      </section>
    </div>
  );
}
