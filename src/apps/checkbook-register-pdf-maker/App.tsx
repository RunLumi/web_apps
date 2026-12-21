import { useMemo, useRef, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCalculator,
  IconCheck,
  IconDownload,
  IconFileText,
  IconFileTypePdf,
  IconInfoCircle,
  IconPlus,
  IconPrinter,
  IconRefresh,
  IconTable,
  IconTrash,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import { generateRegisterPdf } from './pdf';
import {
  addEntryRow,
  BLANK_TEMPLATE_COLUMNS,
  BLANK_TEMPLATE_IDS,
  buildLedgerCsv,
  buildSummaryText,
  CATEGORY_IDS,
  computeCategoryBreakdown,
  computeLedgerSummary,
  computeReconciliation,
  createEmptyForm,
  createEntryId,
  createSampleForm,
  CURRENCY_CODES,
  estimateBlankRowsPerPage,
  formatCents,
  MAX_ACCOUNT_LENGTH,
  MAX_BLANK_PAGES,
  MAX_ENTRIES,
  MAX_PAYEE_LENGTH,
  MAX_PERIOD_LENGTH,
  MAX_REF_LENGTH,
  MIN_BLANK_PAGES,
  moveEntryRow,
  ORIENTATION_IDS,
  PAPER_SIZE_IDS,
  removeEntryRow,
  ROW_HEIGHT_IDS,
  ROW_HEIGHT_SPECS,
  sanitizeOutputFilename,
  THEME_IDS,
  THEME_PALETTES,
  validateRegisterForm,
  type BlankTemplateId,
  type CategoryId,
  type CurrencyCode,
  type LedgerEntry,
  type OrientationId,
  type PaperSizeId,
  type RegisterForm,
  type RegisterMode,
  type RowHeightId,
  type ThemeId,
  type ValidationIssue,
} from './register';

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  );
}

function formatFileSize(
  bytes: number,
  lang: AppProps['lang'],
  units: { b: string; kb: string; mb: string },
): string {
  const fmt = new Intl.NumberFormat(getLocale(lang).code, { maximumFractionDigits: 1 });
  if (bytes < 1024) return `${fmt.format(bytes)} ${units.b}`;
  if (bytes < 1024 * 1024) return `${fmt.format(bytes / 1024)} ${units.kb}`;
  return `${fmt.format(bytes / (1024 * 1024))} ${units.mb}`;
}

function triggerBlobDownload(data: BlobPart, filename: string, mimeType: string): void {
  const blob = new Blob([data], { type: mimeType });
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
}

function getThemeLabel(id: ThemeId, ui: Record<string, string>): string {
  switch (id) {
    case 'ledger_green':
      return ui.themeLedgerGreen;
    case 'slate_blue':
      return ui.themeSlateBlue;
    case 'crisp_mono':
      return ui.themeCrispMono;
    case 'warm_charcoal':
      return ui.themeWarmCharcoal;
  }
}

function getRowHeightLabel(id: RowHeightId, ui: Record<string, string>): string {
  switch (id) {
    case 'compact':
      return ui.rowCompact;
    case 'standard':
      return ui.rowStandard;
    case 'large':
      return ui.rowLarge;
  }
}

function getBlankTemplateLabel(id: BlankTemplateId, ui: Record<string, string>): string {
  switch (id) {
    case 'classic_checkbook':
      return ui.tplClassic;
    case 'compact_pocket':
      return ui.tplPocket;
    case 'monthly_budget':
      return ui.tplBudget;
    case 'business_expense':
      return ui.tplExpense;
  }
}

function getCategoryLabels(ui: Record<string, string>): Record<CategoryId, string> {
  return {
    income: ui.catIncome,
    housing: ui.catHousing,
    groceries: ui.catGroceries,
    utilities: ui.catUtilities,
    transportation: ui.catTransportation,
    dining: ui.catDining,
    healthcare: ui.catHealthcare,
    savings: ui.catSavings,
    subscriptions: ui.catSubscriptions,
    other: ui.catOther,
  };
}

function resolveIssueText(issue: ValidationIssue, ui: Record<string, string>): string {
  const base = ui[issue.code] ?? issue.code;
  return issue.rowNumber !== undefined
    ? formatTemplate(base, { num: issue.rowNumber })
    : base;
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<RegisterForm>(() => createSampleForm());
  const [busyPdf, setBusyPdf] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const nextSeedRef = useRef(100);

  const categoryLabels = useMemo(() => getCategoryLabels(ui), [ui]);

  const summary = useMemo(
    () => computeLedgerSummary(form.openingBalance, form.entries),
    [form.openingBalance, form.entries],
  );

  const reconciliation = useMemo(
    () => computeReconciliation(form.statementBalance, summary),
    [form.statementBalance, summary],
  );

  const categories = useMemo(() => computeCategoryBreakdown(form.entries), [form.entries]);

  const issues = useMemo(
    () => validateRegisterForm(form, reconciliation),
    [form, reconciliation],
  );

  const errors = useMemo(() => issues.filter((i) => i.severity === 'error'), [issues]);
  const warnings = useMemo(() => issues.filter((i) => i.severity === 'warning'), [issues]);

  const palette = THEME_PALETTES[form.theme];

  const rowsPerBlankFirstPage = useMemo(
    () =>
      estimateBlankRowsPerPage(
        form.paperSize,
        form.orientation,
        form.blank.rowHeight,
        form.blank.includeReconciliationBox,
        true,
      ),
    [
      form.paperSize,
      form.orientation,
      form.blank.rowHeight,
      form.blank.includeReconciliationBox,
    ],
  );

  const rowsPerBlankNextPage = useMemo(
    () =>
      estimateBlankRowsPerPage(
        form.paperSize,
        form.orientation,
        form.blank.rowHeight,
        form.blank.includeReconciliationBox,
        false,
      ),
    [
      form.paperSize,
      form.orientation,
      form.blank.rowHeight,
      form.blank.includeReconciliationBox,
    ],
  );

  const totalBlankRows = useMemo(() => {
    const pages = Math.max(MIN_BLANK_PAGES, Math.min(MAX_BLANK_PAGES, form.blank.pages || 1));
    return rowsPerBlankFirstPage + Math.max(0, pages - 1) * rowsPerBlankNextPage;
  }, [form.blank.pages, rowsPerBlankFirstPage, rowsPerBlankNextPage]);

  const summaryText = useMemo(
    () =>
      buildSummaryText(form, summary, reconciliation, {
        title: ui.summaryTitle,
        account: ui.accountNameLabel,
        period: ui.periodLabel,
        openingBalance: ui.openingBalanceLabel,
        totalDeposits: ui.statTotalDeposits,
        totalPayments: ui.statTotalPayments,
        endingBalance: ui.registerBalanceLabel,
        statementBalance: ui.statementBalanceLabel,
        outstandingDeposits: ui.plusOutstandingDeposits,
        outstandingChecks: ui.minusOutstandingChecks,
        adjustedStatement: ui.adjustedStatementLabel,
        difference: ui.differenceLabel,
        balanced: ui.statusBalanced,
        unbalanced: ui.statusUnbalanced,
        entriesCount: ui.entriesCountLabel,
      }),
    [form, summary, reconciliation, ui],
  );

  const setMode = (mode: RegisterMode) => {
    setStatusMsg(null);
    setForm((prev) => ({ ...prev, mode }));
  };

  const updateField = <K extends keyof RegisterForm>(key: K, value: RegisterForm[K]) => {
    setStatusMsg(null);
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const updateBlank = <K extends keyof RegisterForm['blank']>(
    key: K,
    value: RegisterForm['blank'][K],
  ) => {
    setStatusMsg(null);
    setForm((prev) => ({
      ...prev,
      blank: { ...prev.blank, [key]: value },
    }));
  };

  const updateEntry = <K extends keyof LedgerEntry>(
    id: string,
    key: K,
    value: LedgerEntry[K],
  ) => {
    setStatusMsg(null);
    setForm((prev) => ({
      ...prev,
      entries: prev.entries.map((row) => (row.id === id ? { ...row, [key]: value } : row)),
    }));
  };

  const handleAddRow = () => {
    nextSeedRef.current += 1;
    setStatusMsg(null);
    setForm((prev) => ({
      ...prev,
      entries: addEntryRow(prev.entries, createEntryId(nextSeedRef.current)),
    }));
  };

  const handleRemoveRow = (id: string) => {
    setStatusMsg(null);
    setForm((prev) => ({
      ...prev,
      entries: removeEntryRow(prev.entries, id),
    }));
  };

  const handleMoveRow = (index: number, direction: -1 | 1) => {
    setStatusMsg(null);
    setForm((prev) => ({
      ...prev,
      entries: moveEntryRow(prev.entries, index, direction),
    }));
  };

  const handleLoadSample = () => {
    setStatusMsg(null);
    setForm((prev) => {
      const sample = createSampleForm();
      return { ...sample, mode: prev.mode };
    });
  };

  const handleClearEntries = () => {
    setStatusMsg(null);
    setForm((prev) => {
      const empty = createEmptyForm();
      return {
        ...empty,
        mode: prev.mode,
        accountName: prev.accountName || empty.accountName,
        currency: prev.currency,
        paperSize: prev.paperSize,
        orientation: prev.orientation,
        theme: prev.theme,
      };
    });
  };

  const handleDownloadCsv = () => {
    const csv = buildLedgerCsv(summary, categoryLabels, {
      ref: ui.colRef,
      date: ui.colDate,
      payee: ui.colPayee,
      category: ui.colCategory,
      cleared: ui.colCleared,
      payment: ui.colPayment,
      deposit: ui.colDeposit,
      balance: ui.colBalance,
      openingBalance: ui.openingBalanceLabel,
      yes: ui.csvYes,
      no: ui.csvNo,
    });
    const baseName = sanitizeOutputFilename(
      `${form.accountName}-${form.periodLabel}`,
      'checkbook-register',
    );
    const filename = `${baseName}.csv`;
    triggerBlobDownload(csv, filename, 'text/csv;charset=utf-8');
    setStatusMsg({
      kind: 'ok',
      text: formatTemplate(ui.csvSuccess, { filename, count: summary.rows.length }),
    });
  };

  const handleDownloadPdf = async () => {
    if (errors.length > 0) {
      setStatusMsg({ kind: 'err', text: ui.fixErrorsNotice });
      return;
    }
    setBusyPdf(true);
    setStatusMsg(null);
    try {
      const result = await generateRegisterPdf(
        form,
        summary,
        reconciliation,
        categories,
        categoryLabels,
        {
          docTitleRegister: ui.docTitleRegister,
          docTitleBlank: ui.docTitleBlank,
          accountLabel: ui.accountNameLabel,
          accountRefLabel: ui.accountRefLabel,
          periodLabel: ui.periodLabel,
          currencyLabel: ui.currencyLabel,
          openingBalanceLabel: ui.openingBalanceLabel,
          endingBalanceLabel: ui.registerBalanceLabel,
          totalDepositsLabel: ui.statTotalDeposits,
          totalPaymentsLabel: ui.statTotalPayments,
          colRef: ui.colRef,
          colDate: ui.colDate,
          colPayee: ui.colPayee,
          colCategory: ui.colCategory,
          colPayment: ui.colPayment,
          colCleared: ui.colClearedShort,
          colDeposit: ui.colDeposit,
          colBalance: ui.colBalance,
          colAmount: ui.colAmount,
          colPlanned: ui.colPlanned,
          colActual: ui.colActual,
          colDifference: ui.colDifference,
          colDueDate: ui.colDueDate,
          colPaid: ui.colPaid,
          colReceipt: ui.colReceipt,
          colVendor: ui.colVendor,
          colMethod: ui.colMethod,
          colTax: ui.colTax,
          reconHeading: ui.reconHeading,
          statementBalanceLabel: ui.statementBalanceLabel,
          statementDateLabel: ui.statementDateLabel,
          plusOutstandingDeposits: ui.plusOutstandingDeposits,
          minusOutstandingChecks: ui.minusOutstandingChecks,
          adjustedStatementLabel: ui.adjustedStatementLabel,
          registerBalanceLabel: ui.registerBalanceLabel,
          differenceLabel: ui.differenceLabel,
          statusBalanced: ui.statusBalanced,
          statusUnbalanced: ui.statusUnbalanced,
          categoryHeading: ui.categoryHeading,
          continuedLabel: ui.continuedLabel,
          notProvided: ui.notProvided,
          pageLabel: ui.pdfPageIndicator,
          footerNote: ui.pdfFooterNote,
          blankTemplateTitle: getBlankTemplateLabel(form.blank.template, ui),
          beginningBalanceFill: ui.beginningBalanceFill,
          endingBalanceFill: ui.endingBalanceFill,
          writeInStatementBal: ui.writeInStatementBal,
          writeInPlusDeposits: ui.writeInPlusDeposits,
          writeInMinusChecks: ui.writeInMinusChecks,
          writeInAdjustedBal: ui.writeInAdjustedBal,
          writeInCheckbookBal: ui.writeInCheckbookBal,
          writeInDifference: ui.writeInDifference,
          sheetTotalsLabel: ui.sheetTotalsLabel,
          notesLineLabel: ui.notesLineLabel,
        },
      );

      const baseSlug = sanitizeOutputFilename(
        form.mode === 'blank'
          ? `${form.blank.template}-${form.accountName || 'blank-register'}`
          : `${form.accountName}-${form.periodLabel || 'register'}`,
        form.mode === 'blank' ? 'printable-ledger-pack' : 'checkbook-register',
      );
      const filename = `${baseSlug}.pdf`;
      const pdfBlobPart = new Uint8Array(result.bytes);
      triggerBlobDownload(pdfBlobPart, filename, 'application/pdf');
      setStatusMsg({
        kind: 'ok',
        text: formatTemplate(ui.pdfSuccess, {
          filename,
          pages: result.pageCount,
          size: formatFileSize(result.bytes.byteLength, lang, {
            b: ui.unitBytes,
            kb: ui.unitKb,
            mb: ui.unitMb,
          }),
        }),
      });
    } catch {
      setStatusMsg({ kind: 'err', text: ui.pdfError });
    } finally {
      setBusyPdf(false);
    }
  };

  const money = (cents: number) => formatCents(cents, form.currency, false);

  const blankColumnLabels: Record<string, string> = {
    colRef: ui.colRef,
    colDate: ui.colDate,
    colPayee: ui.colPayee,
    colPayment: ui.colPayment,
    colCleared: ui.colClearedShort,
    colDeposit: ui.colDeposit,
    colBalance: ui.colBalance,
    colAmount: ui.colAmount,
    colCategory: ui.colCategory,
    colPlanned: ui.colPlanned,
    colActual: ui.colActual,
    colDifference: ui.colDifference,
    colDueDate: ui.colDueDate,
    colPaid: ui.colPaid,
    colReceipt: ui.colReceipt,
    colVendor: ui.colVendor,
    colMethod: ui.colMethod,
    colTax: ui.colTax,
  };

  const previewRows = summary.rows.slice(0, 14);
  const extraPreviewCount = Math.max(0, summary.rows.length - previewRows.length);

  // Stacked SVG category spend bar geometry
  const barWidth = 520;
  const barHeight = 20;
  let stackedX = 0;

  return (
    <div className="stack">
      {/* Mode switcher & quick actions */}
      <div className="panel">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <div className="actions" role="tablist" aria-label={ui.modeLabel}>
            {(['register', 'blank'] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={form.mode === m}
                className={form.mode === m ? 'btn primary' : 'btn'}
                onClick={() => setMode(m)}
              >
                {m === 'register' ? (
                  <IconTable size={18} aria-hidden />
                ) : (
                  <IconFileText size={18} aria-hidden />
                )}
                {m === 'register' ? ui.modeRegister : ui.modeBlank}
              </button>
            ))}
          </div>

          <div className="actions">
            <button type="button" className="btn" onClick={handleLoadSample}>
              <IconRefresh size={17} aria-hidden />
              {ui.loadSample}
            </button>
            {form.mode === 'register' && (
              <button type="button" className="btn" onClick={handleClearEntries}>
                <IconTrash size={17} aria-hidden />
                {ui.startBlank}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* KPI Summary Bar */}
      {form.mode === 'register' ? (
        <div
          className="pair"
          style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem' }}
        >
          <div className="panel stat">
            <span className="meta">{ui.statEndingBalance}</span>
            <strong dir="ltr">{money(summary.endingBalanceCents)}</strong>
          </div>
          <div className="panel stat">
            <span className="meta">{ui.statTotalDeposits}</span>
            <strong dir="ltr">+{money(summary.totalDepositsCents)}</strong>
          </div>
          <div className="panel stat">
            <span className="meta">{ui.statTotalPayments}</span>
            <strong dir="ltr">−{money(summary.totalPaymentsCents)}</strong>
          </div>
          <div className="panel stat">
            <span className="meta">{ui.statReconDiff}</span>
            <strong dir="ltr" style={{ color: reconciliation.isBalanced ? '#15803D' : '#B91C1C' }}>
              {money(reconciliation.differenceCents)}
            </strong>
          </div>
        </div>
      ) : (
        <div
          className="pair"
          style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem' }}
        >
          <div className="panel stat">
            <span className="meta">{ui.blankTemplateLabel}</span>
            <strong style={{ fontSize: '0.95rem' }}>
              {getBlankTemplateLabel(form.blank.template, ui)}
            </strong>
          </div>
          <div className="panel stat">
            <span className="meta">{ui.rowsPerPageLabel}</span>
            <strong dir="ltr">{rowsPerBlankFirstPage}</strong>
          </div>
          <div className="panel stat">
            <span className="meta">{ui.totalBlankRowsLabel}</span>
            <strong dir="ltr">{totalBlankRows}</strong>
          </div>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="split">
        {/* LEFT COLUMN: Controls & Editor */}
        <div className="stack">
          {/* Account & Print Setup */}
          <section className="panel stack">
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
              <IconAdjustments size={19} aria-hidden />
              {ui.sectionPrintSetup}
            </h2>

            <div className="pair">
              <label>
                {ui.accountNameLabel}
                <input
                  type="text"
                  maxLength={MAX_ACCOUNT_LENGTH}
                  value={form.accountName}
                  placeholder={ui.accountNamePlaceholder}
                  onChange={(e) => updateField('accountName', e.target.value)}
                />
              </label>
              <label>
                {ui.accountRefLabel}
                <input
                  type="text"
                  maxLength={MAX_REF_LENGTH}
                  value={form.accountRef}
                  placeholder={ui.accountRefPlaceholder}
                  onChange={(e) => updateField('accountRef', e.target.value)}
                />
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.periodLabel}
                <input
                  type="text"
                  maxLength={MAX_PERIOD_LENGTH}
                  value={form.periodLabel}
                  placeholder={ui.periodPlaceholder}
                  onChange={(e) => updateField('periodLabel', e.target.value)}
                />
              </label>
              <label>
                {ui.currencyLabel}
                <select
                  value={form.currency}
                  onChange={(e) => updateField('currency', e.target.value as CurrencyCode)}
                >
                  {CURRENCY_CODES.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.paperSizeLabel}
                <select
                  value={form.paperSize}
                  onChange={(e) => updateField('paperSize', e.target.value as PaperSizeId)}
                >
                  {PAPER_SIZE_IDS.map((pid) => (
                    <option key={pid} value={pid}>
                      {pid === 'letter' ? ui.paperLetter : ui.paperA4}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {ui.orientationLabel}
                <select
                  value={form.orientation}
                  onChange={(e) => updateField('orientation', e.target.value as OrientationId)}
                >
                  {ORIENTATION_IDS.map((oid) => (
                    <option key={oid} value={oid}>
                      {oid === 'portrait' ? ui.orientPortrait : ui.orientLandscape}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.themeLabel}
                <select
                  value={form.theme}
                  onChange={(e) => updateField('theme', e.target.value as ThemeId)}
                >
                  {THEME_IDS.map((tid) => (
                    <option key={tid} value={tid}>
                      {getThemeLabel(tid, ui)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {ui.rowHeightLabel}
                <select
                  value={form.mode === 'blank' ? form.blank.rowHeight : form.rowHeight}
                  onChange={(e) => {
                    const val = e.target.value as RowHeightId;
                    if (form.mode === 'blank') {
                      updateBlank('rowHeight', val);
                    } else {
                      updateField('rowHeight', val);
                    }
                  }}
                >
                  {ROW_HEIGHT_IDS.map((rid) => (
                    <option key={rid} value={rid}>
                      {getRowHeightLabel(rid, ui)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
              <input
                type="checkbox"
                checked={form.mode === 'blank' ? form.blank.zebraTint : form.zebraTint}
                onChange={(e) => {
                  if (form.mode === 'blank') {
                    updateBlank('zebraTint', e.target.checked);
                  } else {
                    updateField('zebraTint', e.target.checked);
                  }
                }}
              />
              <span>{ui.zebraTintLabel}</span>
            </label>
          </section>

          {form.mode === 'register' ? (
            <>
              {/* Opening Balance & Bank Statement Reconciliation Inputs */}
              <section className="panel stack">
                <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
                  <IconCalculator size={19} aria-hidden />
                  {ui.sectionBalances}
                </h2>
                <div className="pair">
                  <label>
                    {ui.openingBalanceLabel}
                    <input
                      type="text"
                      inputMode="decimal"
                      dir="ltr"
                      value={form.openingBalance}
                      placeholder={ui.amountPlaceholder}
                      onChange={(e) => updateField('openingBalance', e.target.value)}
                    />
                  </label>
                  <label>
                    {ui.statementBalanceLabel}
                    <input
                      type="text"
                      inputMode="decimal"
                      dir="ltr"
                      value={form.statementBalance}
                      placeholder={ui.amountPlaceholder}
                      onChange={(e) => updateField('statementBalance', e.target.value)}
                    />
                  </label>
                </div>
                <label>
                  {ui.statementDateLabel}
                  <input
                    type="date"
                    dir="ltr"
                    value={form.statementDate}
                    onChange={(e) => updateField('statementDate', e.target.value)}
                  />
                </label>
              </section>

              {/* Transaction Ledger Table Editor */}
              <section className="panel stack">
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                  <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
                    <IconTable size={19} aria-hidden />
                    {ui.sectionTransactions} ({form.entries.length}/{MAX_ENTRIES})
                  </h2>
                  <button
                    type="button"
                    className="btn primary"
                    disabled={form.entries.length >= MAX_ENTRIES}
                    onClick={handleAddRow}
                  >
                    <IconPlus size={17} aria-hidden />
                    {ui.addRow}
                  </button>
                </div>

                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colRef}</th>
                        <th>{ui.colDate}</th>
                        <th>{ui.colPayee}</th>
                        <th>{ui.colCategory}</th>
                        <th style={{ textAlign: 'right' }}>{ui.colPayment}</th>
                        <th style={{ textAlign: 'center' }}>{ui.colClearedShort}</th>
                        <th style={{ textAlign: 'right' }}>{ui.colDeposit}</th>
                        <th style={{ textAlign: 'right' }}>{ui.colBalance}</th>
                        <th style={{ textAlign: 'center' }}>{ui.colActions}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.rows.map((computed, idx) => {
                        const row = computed.entry;
                        return (
                          <tr key={row.id}>
                            <td>
                              <input
                                type="text"
                                dir="ltr"
                                maxLength={MAX_REF_LENGTH}
                                value={row.refNumber}
                                placeholder={ui.refPlaceholder}
                                aria-label={`${ui.colRef} ${idx + 1}`}
                                style={{ width: '4.5rem' }}
                                onChange={(e) => updateEntry(row.id, 'refNumber', e.target.value)}
                              />
                            </td>
                            <td>
                              <input
                                type="text"
                                dir="ltr"
                                maxLength={10}
                                value={row.date}
                                placeholder="2026-03-20"
                                aria-label={`${ui.colDate} ${idx + 1}`}
                                style={{ width: '6.8rem' }}
                                onChange={(e) => updateEntry(row.id, 'date', e.target.value)}
                              />
                            </td>
                            <td>
                              <input
                                type="text"
                                maxLength={MAX_PAYEE_LENGTH}
                                value={row.payee}
                                placeholder={ui.payeePlaceholder}
                                aria-label={`${ui.colPayee} ${idx + 1}`}
                                style={{ width: '12rem' }}
                                onChange={(e) => updateEntry(row.id, 'payee', e.target.value)}
                              />
                            </td>
                            <td>
                              <select
                                value={row.category}
                                aria-label={`${ui.colCategory} ${idx + 1}`}
                                style={{ width: '8rem' }}
                                onChange={(e) =>
                                  updateEntry(row.id, 'category', e.target.value as CategoryId)
                                }
                              >
                                {CATEGORY_IDS.map((cid) => (
                                  <option key={cid} value={cid}>
                                    {categoryLabels[cid]}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <input
                                type="text"
                                inputMode="decimal"
                                dir="ltr"
                                value={row.payment}
                                placeholder={ui.amountPlaceholder}
                                aria-label={`${ui.colPayment} ${idx + 1}`}
                                style={{ width: '5.5rem', textAlign: 'right' }}
                                onChange={(e) => updateEntry(row.id, 'payment', e.target.value)}
                              />
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              <input
                                type="checkbox"
                                checked={row.cleared}
                                aria-label={`${ui.clearedAria} ${idx + 1}`}
                                onChange={(e) => updateEntry(row.id, 'cleared', e.target.checked)}
                              />
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <input
                                type="text"
                                inputMode="decimal"
                                dir="ltr"
                                value={row.deposit}
                                placeholder={ui.amountPlaceholder}
                                aria-label={`${ui.colDeposit} ${idx + 1}`}
                                style={{ width: '5.5rem', textAlign: 'right' }}
                                onChange={(e) => updateEntry(row.id, 'deposit', e.target.value)}
                              />
                            </td>
                            <td
                              dir="ltr"
                              style={{
                                textAlign: 'right',
                                fontWeight: 600,
                                whiteSpace: 'nowrap',
                                color: computed.runningBalanceCents < 0 ? '#B91C1C' : 'inherit',
                              }}
                            >
                              {money(computed.runningBalanceCents)}
                            </td>
                            <td style={{ whiteSpace: 'nowrap' }}>
                              <div className="actions" style={{ gap: '0.25rem', justifyContent: 'center' }}>
                                <button
                                  type="button"
                                  className="btn"
                                  disabled={idx === 0}
                                  aria-label={ui.moveUp}
                                  style={{ padding: '0.2rem 0.45rem' }}
                                  onClick={() => handleMoveRow(idx, -1)}
                                >
                                  ↑
                                </button>
                                <button
                                  type="button"
                                  className="btn"
                                  disabled={idx === summary.rows.length - 1}
                                  aria-label={ui.moveDown}
                                  style={{ padding: '0.2rem 0.45rem' }}
                                  onClick={() => handleMoveRow(idx, 1)}
                                >
                                  ↓
                                </button>
                                <button
                                  type="button"
                                  className="btn"
                                  aria-label={ui.removeRow}
                                  style={{ padding: '0.2rem 0.45rem' }}
                                  onClick={() => handleRemoveRow(row.id)}
                                >
                                  <IconTrash size={14} aria-hidden />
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
            </>
          ) : (
            /* Blank Printable Pack Settings */
            <section className="panel stack">
              <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
                <IconFileText size={19} aria-hidden />
                {ui.sectionBlankPack}
              </h2>

              <label>
                {ui.blankTemplateLabel}
                <select
                  value={form.blank.template}
                  onChange={(e) => updateBlank('template', e.target.value as BlankTemplateId)}
                >
                  {BLANK_TEMPLATE_IDS.map((tid) => (
                    <option key={tid} value={tid}>
                      {getBlankTemplateLabel(tid, ui)}
                    </option>
                  ))}
                </select>
              </label>

              <div className="pair">
                <label>
                  {ui.blankPagesLabel}
                  <input
                    type="number"
                    min={MIN_BLANK_PAGES}
                    max={MAX_BLANK_PAGES}
                    step={1}
                    dir="ltr"
                    value={form.blank.pages}
                    onChange={(e) => updateBlank('pages', Number(e.target.value))}
                  />
                </label>
                <label>
                  {ui.beginningBalanceNoteLabel}
                  <input
                    type="text"
                    maxLength={24}
                    value={form.blank.beginningBalanceNote}
                    placeholder={ui.beginningBalanceNotePlaceholder}
                    onChange={(e) => updateBlank('beginningBalanceNote', e.target.value)}
                  />
                </label>
              </div>

              <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  checked={form.blank.includeReconciliationBox}
                  onChange={(e) => updateBlank('includeReconciliationBox', e.target.checked)}
                />
                <span>{ui.includeReconBoxLabel}</span>
              </label>
            </section>
          )}

          {/* Validation Alerts & Warnings */}
          {errors.length > 0 && (
            <div className="panel" role="alert" style={{ borderColor: '#DC2626', background: '#FEF2F2' }}>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start', color: '#991B1B' }}>
                <IconAlertTriangle size={18} aria-hidden />
                <ul style={{ margin: 0, paddingInlineStart: '1.1rem' }}>
                  {errors.map((err, i) => (
                    <li key={`${err.field}-${i}`}>{resolveIssueText(err, ui)}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {warnings.length > 0 && errors.length === 0 && (
            <div className="panel" role="status" style={{ borderColor: '#D97706', background: '#FFFBEB' }}>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start', color: '#92400E' }}>
                <IconInfoCircle size={18} aria-hidden />
                <ul style={{ margin: 0, paddingInlineStart: '1.1rem' }}>
                  {warnings.map((w, i) => (
                    <li key={`${w.field}-${i}`}>{resolveIssueText(w, ui)}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Export Actions */}
          <section className="panel stack">
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn primary"
                disabled={busyPdf || errors.length > 0}
                onClick={handleDownloadPdf}
              >
                <IconFileTypePdf size={18} aria-hidden />
                {busyPdf ? ui.generatingPdf : ui.downloadPdf}
              </button>

              {form.mode === 'register' && (
                <>
                  <button type="button" className="btn" onClick={handleDownloadCsv}>
                    <IconDownload size={18} aria-hidden />
                    {ui.downloadCsv}
                  </button>
                  <Copy text={summaryText} common={common}>
                    {ui.copySummary}
                  </Copy>
                </>
              )}

              <button type="button" className="btn" onClick={() => window.print()}>
                <IconPrinter size={18} aria-hidden />
                {ui.printSheet}
              </button>
            </div>

            {statusMsg && (
              <p
                role={statusMsg.kind === 'err' ? 'alert' : 'status'}
                aria-live="polite"
                style={{
                  margin: 0,
                  fontWeight: 600,
                  color: statusMsg.kind === 'err' ? '#B91C1C' : '#15803D',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                }}
              >
                {statusMsg.kind === 'ok' ? (
                  <IconCheck size={16} aria-hidden />
                ) : (
                  <IconAlertTriangle size={16} aria-hidden />
                )}
                {statusMsg.text}
              </p>
            )}

            <p className="meta" style={{ margin: 0 }}>
              {ui.winAnsiNotice}
            </p>
          </section>
        </div>

        {/* RIGHT COLUMN: Live Reconciliation, Category Chart & Paper Preview */}
        <div className="stack">
          {form.mode === 'register' && (
            <>
              {/* Bank Statement Reconciliation Box */}
              <section className="panel stack">
                <div className="row" style={{ alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <h2 style={{ margin: 0 }}>{ui.reconHeading}</h2>
                  <span
                    style={{
                      padding: '0.2rem 0.6rem',
                      borderRadius: '999px',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      background: reconciliation.isBalanced ? '#DCFCE7' : '#FEE2E2',
                      color: reconciliation.isBalanced ? '#166534' : '#991B1B',
                      border: `1px solid ${reconciliation.isBalanced ? '#86EFAC' : '#FCA5A5'}`,
                    }}
                  >
                    {reconciliation.isBalanced ? ui.statusBalanced : ui.statusUnbalanced}
                  </span>
                </div>

                <div className="stack" style={{ gap: '0.45rem' }}>
                  <div className="row">
                    <span>
                      {ui.statementBalanceLabel}
                      {form.statementDate ? ` (${form.statementDate})` : ''}
                    </span>
                    <strong dir="ltr">{money(reconciliation.statementBalanceCents)}</strong>
                  </div>
                  <div className="row">
                    <span>
                      {ui.plusOutstandingDeposits}{' '}
                      <span className="meta">
                        ({formatTemplate(ui.outstandingCountLabel, { count: summary.outstandingDepositCount })})
                      </span>
                    </span>
                    <span dir="ltr" style={{ color: '#15803D', fontWeight: 600 }}>
                      +{money(reconciliation.outstandingDepositsCents)}
                    </span>
                  </div>
                  <div className="row">
                    <span>
                      {ui.minusOutstandingChecks}{' '}
                      <span className="meta">
                        ({formatTemplate(ui.outstandingCountLabel, { count: summary.outstandingPaymentCount })})
                      </span>
                    </span>
                    <span dir="ltr" style={{ color: '#B91C1C', fontWeight: 600 }}>
                      −{money(reconciliation.outstandingChecksCents)}
                    </span>
                  </div>
                  <hr style={{ border: 0, borderTop: '1px solid currentColor', opacity: 0.15, margin: '0.2rem 0' }} />
                  <div className="row">
                    <strong>{ui.adjustedStatementLabel}</strong>
                    <strong dir="ltr">{money(reconciliation.adjustedStatementBalanceCents)}</strong>
                  </div>
                  <div className="row">
                    <strong>{ui.registerBalanceLabel}</strong>
                    <strong dir="ltr">{money(reconciliation.registerBalanceCents)}</strong>
                  </div>
                  <div
                    className="row"
                    style={{
                      padding: '0.45rem 0.65rem',
                      borderRadius: '0.45rem',
                      background: reconciliation.isBalanced ? '#ECFDF5' : '#FEF2F2',
                      color: reconciliation.isBalanced ? '#065F46' : '#991B1B',
                    }}
                  >
                    <strong>{ui.differenceLabel}</strong>
                    <strong dir="ltr">{money(reconciliation.differenceCents)}</strong>
                  </div>
                </div>
              </section>

              {/* Category Spend Breakdown SVG Bar */}
              <section className="panel stack">
                <h2 style={{ margin: 0 }}>{ui.categoryHeading}</h2>
                {categories.length === 0 ? (
                  <p className="meta" style={{ margin: 0 }}>
                    {ui.noSpendingData}
                  </p>
                ) : (
                  <>
                    <svg
                      viewBox={`0 0 ${barWidth} ${barHeight}`}
                      width="100%"
                      height={barHeight}
                      role="img"
                      aria-label={ui.chartAriaLabel}
                      style={{ display: 'block', borderRadius: '6px', overflow: 'hidden' }}
                    >
                      {categories.map((cat) => {
                        const segW = Math.max(2, cat.share * barWidth);
                        const x = stackedX;
                        stackedX += segW;
                        return (
                          <rect
                            key={cat.category}
                            x={x}
                            y={0}
                            width={segW}
                            height={barHeight}
                            fill={cat.colorHex}
                          />
                        );
                      })}
                    </svg>

                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                        gap: '0.4rem 0.9rem',
                        fontSize: '0.84rem',
                      }}
                    >
                      {categories.map((cat) => (
                        <div key={cat.category} className="row" style={{ gap: '0.35rem' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                            <span
                              style={{
                                width: '0.65rem',
                                height: '0.65rem',
                                borderRadius: '2px',
                                background: cat.colorHex,
                                display: 'inline-block',
                              }}
                            />
                            {categoryLabels[cat.category]}
                          </span>
                          <span dir="ltr" className="meta">
                            {money(cat.amountCents)} ({formatPercent(lang, cat.share)})
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </section>
            </>
          )}

          {/* Live HTML/CSS Paper Preview */}
          <section className="panel stack">
            <div className="row" style={{ alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 style={{ margin: 0 }}>{ui.previewHeading}</h2>
              <span className="meta">
                {formatTemplate(ui.previewPageBadge, {
                  paper: form.paperSize === 'letter' ? 'US Letter' : 'A4',
                  orient: form.orientation === 'portrait' ? ui.orientPortrait : ui.orientLandscape,
                })}
              </span>
            </div>

            <div
              style={{
                background: '#FFFFFF',
                color: '#111827',
                border: `1px solid ${palette.borderHex}`,
                borderTop: `5px solid ${palette.accentHex}`,
                borderRadius: '4px',
                padding: '1rem',
                fontSize: '0.78rem',
                overflow: 'hidden',
              }}
            >
              {/* Preview Header */}
              <div
                className="row"
                style={{
                  alignItems: 'flex-start',
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                  marginBottom: '0.75rem',
                }}
              >
                <div>
                  <div
                    style={{
                      fontWeight: 800,
                      fontSize: '1rem',
                      color: palette.accentDarkHex,
                      letterSpacing: '0.03em',
                      textTransform: 'uppercase',
                    }}
                  >
                    {form.mode === 'blank'
                      ? getBlankTemplateLabel(form.blank.template, ui)
                      : ui.docTitleRegister}
                  </div>
                  <div style={{ fontWeight: 700 }}>
                    {form.accountName || ui.notProvided}
                    {form.accountRef ? ` (${form.accountRef})` : ''}
                  </div>
                  <div style={{ color: '#4B5563', fontSize: '0.72rem' }}>
                    {form.periodLabel || '—'} · {form.currency}
                  </div>
                </div>
                <div
                  style={{
                    background: palette.tintHex,
                    border: `1px solid ${palette.borderHex}`,
                    padding: '0.4rem 0.65rem',
                    borderRadius: '3px',
                    minWidth: '140px',
                    textAlign: 'right',
                  }}
                >
                  <div style={{ fontSize: '0.68rem', color: palette.accentHex, fontWeight: 700 }}>
                    {form.mode === 'blank' ? ui.beginningBalanceFill : ui.registerBalanceLabel}
                  </div>
                  <div dir="ltr" style={{ fontWeight: 800, fontSize: '0.95rem' }}>
                    {form.mode === 'blank'
                      ? form.blank.beginningBalanceNote || '_____________'
                      : money(summary.endingBalanceCents)}
                  </div>
                </div>
              </div>

              {/* Preview Table */}
              <div className="table-scroll">
                {form.mode === 'register' ? (
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.74rem' }}>
                    <thead>
                      <tr style={{ background: palette.accentHex, color: '#FFFFFF' }}>
                        <th style={{ padding: '0.3rem 0.35rem', textAlign: 'left' }}>{ui.colRef}</th>
                        <th style={{ padding: '0.3rem 0.35rem', textAlign: 'left' }}>{ui.colDate}</th>
                        <th style={{ padding: '0.3rem 0.35rem', textAlign: 'left' }}>{ui.colPayee}</th>
                        <th style={{ padding: '0.3rem 0.35rem', textAlign: 'right' }}>{ui.colPayment}</th>
                        <th style={{ padding: '0.3rem 0.35rem', textAlign: 'center' }}>{ui.colClearedShort}</th>
                        <th style={{ padding: '0.3rem 0.35rem', textAlign: 'right' }}>{ui.colDeposit}</th>
                        <th style={{ padding: '0.3rem 0.35rem', textAlign: 'right' }}>{ui.colBalance}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr style={{ background: palette.tintHex, fontWeight: 700 }}>
                        <td colSpan={6} style={{ padding: '0.28rem 0.35rem' }}>
                          {ui.openingBalanceLabel}
                        </td>
                        <td dir="ltr" style={{ padding: '0.28rem 0.35rem', textAlign: 'right' }}>
                          {money(summary.openingBalanceCents)}
                        </td>
                      </tr>
                      {previewRows.map((row, idx) => (
                        <tr
                          key={row.entry.id}
                          style={{
                            background:
                              form.zebraTint && idx % 2 === 1 ? palette.zebraHex : '#FFFFFF',
                            borderBottom: `1px solid ${palette.borderHex}`,
                          }}
                        >
                          <td dir="ltr" style={{ padding: '0.26rem 0.35rem', color: '#4B5563' }}>
                            {row.entry.refNumber}
                          </td>
                          <td dir="ltr" style={{ padding: '0.26rem 0.35rem', whiteSpace: 'nowrap' }}>
                            {row.entry.date}
                          </td>
                          <td style={{ padding: '0.26rem 0.35rem' }}>
                            {row.entry.payee || '—'}
                          </td>
                          <td
                            dir="ltr"
                            style={{ padding: '0.26rem 0.35rem', textAlign: 'right', color: '#B91C1C' }}
                          >
                            {row.paymentCents > 0 ? money(row.paymentCents) : ''}
                          </td>
                          <td style={{ padding: '0.26rem 0.35rem', textAlign: 'center', color: palette.accentHex }}>
                            {row.entry.cleared ? '✓' : '○'}
                          </td>
                          <td
                            dir="ltr"
                            style={{ padding: '0.26rem 0.35rem', textAlign: 'right', color: '#15803D' }}
                          >
                            {row.depositCents > 0 ? money(row.depositCents) : ''}
                          </td>
                          <td
                            dir="ltr"
                            style={{
                              padding: '0.26rem 0.35rem',
                              textAlign: 'right',
                              fontWeight: 600,
                              color: row.runningBalanceCents < 0 ? '#B91C1C' : '#111827',
                            }}
                          >
                            {money(row.runningBalanceCents)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.72rem' }}>
                    <thead>
                      <tr style={{ background: palette.accentHex, color: '#FFFFFF' }}>
                        {BLANK_TEMPLATE_COLUMNS[form.blank.template].map((col) => (
                          <th
                            key={col.key}
                            style={{
                              padding: '0.32rem 0.35rem',
                              textAlign: col.align,
                              width: `${Math.round(col.widthRatio * 100)}%`,
                            }}
                          >
                            {blankColumnLabels[col.key] ?? col.key}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {Array.from({ length: Math.min(10, rowsPerBlankFirstPage) }).map((_, rIdx) => (
                        <tr
                          key={rIdx}
                          style={{
                            height: `${ROW_HEIGHT_SPECS[form.blank.rowHeight].previewPx}px`,
                            background:
                              form.blank.zebraTint && rIdx % 2 === 1 ? palette.zebraHex : '#FFFFFF',
                            borderBottom: `1px solid ${palette.borderHex}`,
                          }}
                        >
                          {BLANK_TEMPLATE_COLUMNS[form.blank.template].map((col) => (
                            <td
                              key={col.key}
                              style={{
                                borderInlineEnd: `1px solid ${palette.borderHex}`,
                                textAlign: col.align,
                              }}
                            >
                              {col.key === 'colCleared' ||
                              col.key === 'colPaid' ||
                              col.key === 'colTax'
                                ? '□'
                                : ''}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              {form.mode === 'register' && extraPreviewCount > 0 && (
                <p style={{ margin: '0.45rem 0 0', fontSize: '0.72rem', color: '#4B5563' }}>
                  {formatTemplate(ui.previewMoreRows, { count: extraPreviewCount })}
                </p>
              )}

              {form.mode === 'blank' && form.blank.includeReconciliationBox && (
                <div
                  style={{
                    marginTop: '0.6rem',
                    background: palette.tintHex,
                    border: `1px dashed ${palette.borderHex}`,
                    padding: '0.45rem 0.6rem',
                    fontSize: '0.7rem',
                    color: '#374151',
                  }}
                >
                  <strong style={{ color: palette.accentDarkHex }}>{ui.reconHeading}</strong>
                  <div className="pair" style={{ marginTop: '0.25rem', gap: '0.2rem 1rem' }}>
                    <span>{ui.writeInStatementBal} ______</span>
                    <span>{ui.writeInAdjustedBal} ______</span>
                    <span>{ui.writeInPlusDeposits} ______</span>
                    <span>{ui.writeInCheckbookBal} ______</span>
                    <span>{ui.writeInMinusChecks} ______</span>
                    <span>{ui.writeInDifference} ______</span>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
