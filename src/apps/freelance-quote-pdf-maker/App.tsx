import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowDown,
  IconArrowUp,
  IconCalendar,
  IconCheck,
  IconCircleCheck,
  IconDownload,
  IconEraser,
  IconEye,
  IconFileText,
  IconFileTypePdf,
  IconInfoCircle,
  IconListDetails,
  IconPalette,
  IconPlus,
  IconPrinter,
  IconShieldCheck,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { getLocale, type AppProps } from '../../lib/model';
import { generateQuotePdf, type QuotePdfLabels } from './pdf';
import {
  ACCENT_COLOR_IDS,
  ACCENT_PALETTES,
  buildPlainTextSummary,
  buildSenderContactItems,
  calculateExpiryDate,
  calculateQuoteTotals,
  createEmptyQuote,
  createSampleQuote,
  CURRENCY_CODES,
  DISCOUNT_MODES,
  formatMoneyDisplay,
  formatTemplate,
  MAX_LINE_ITEMS,
  MAX_LONG_TEXT,
  MAX_MILESTONES,
  MAX_QUANTITY,
  MAX_RATE,
  MAX_SHORT_TEXT,
  MAX_TAX_RATE,
  PAPER_SIZE_IDS,
  PAPER_SPECS,
  parseQuoteDraft,
  reorderList,
  SAMPLE_IDS,
  sanitizeOutputBasename,
  serializeQuoteDraft,
  TEMPLATE_IDS,
  UNIT_TYPES,
  validateQuote,
  VALIDITY_DAYS_OPTIONS,
  type AccentColorId,
  type CurrencyCode,
  type DiscountMode,
  type PaperSizeId,
  type QuoteForm,
  type QuoteLineItem,
  type QuoteMilestone,
  type SampleId,
  type TemplateId,
  type UnitType,
  type ValidationIssue,
  type ValidityDays,
} from './quote';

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

function triggerBlobDownload(content: BlobPart, mimeType: string, filename: string): void {
  const blob = new Blob([content], { type: mimeType });
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
}

function getSampleLabel(id: SampleId, ui: Record<string, string>): string {
  switch (id) {
    case 'design_sprint':
      return ui.sampleDesignSprint;
    case 'fullstack_mvp':
      return ui.sampleFullstackMvp;
    case 'brand_identity':
      return ui.sampleBrandIdentity;
  }
}

function getTemplateMeta(
  id: TemplateId,
  ui: Record<string, string>,
): { name: string; desc: string } {
  switch (id) {
    case 'studio_minimal':
      return { name: ui.templateStudioMinimal, desc: ui.templateStudioMinimalDesc };
    case 'executive_split':
      return { name: ui.templateExecutiveSplit, desc: ui.templateExecutiveSplitDesc };
    case 'modern_agency':
      return { name: ui.templateModernAgency, desc: ui.templateModernAgencyDesc };
  }
}

function getAccentLabel(id: AccentColorId, ui: Record<string, string>): string {
  switch (id) {
    case 'slate':
      return ui.accentSlate;
    case 'navy':
      return ui.accentNavy;
    case 'forest':
      return ui.accentForest;
    case 'burgundy':
      return ui.accentBurgundy;
    case 'charcoal':
      return ui.accentCharcoal;
  }
}

function getUnitLabel(unit: UnitType, ui: Record<string, string>): string {
  switch (unit) {
    case 'hr':
      return ui.unitHr;
    case 'day':
      return ui.unitDay;
    case 'milestone':
      return ui.unitMilestone;
    case 'fixed':
      return ui.unitFixed;
    case 'page':
      return ui.unitPage;
  }
}

function getIssueMessage(issue: ValidationIssue, ui: Record<string, string>): string {
  switch (issue.code) {
    case 'studio_name_required':
      return ui.errStudioRequired;
    case 'client_company_required':
      return ui.errClientRequired;
    case 'project_title_required':
      return ui.errProjectRequired;
    case 'issue_date_invalid':
      return ui.errIssueDate;
    case 'sender_email_invalid':
      return ui.errSenderEmail;
    case 'client_email_invalid':
      return ui.errClientEmail;
    case 'no_base_items':
      return ui.errNoBaseItems;
    case 'invalid_line_item':
      return ui.errInvalidLineItem;
    case 'discount_out_of_range':
      return ui.errDiscountRange;
    case 'discount_exceeds_subtotal':
      return ui.errDiscountExceeds;
    case 'tax_out_of_range':
      return ui.errTaxRange;
    case 'deposit_out_of_range':
      return ui.errDepositRange;
    case 'milestones_sum_mismatch':
      return ui.errMilestonesSum;
    case 'optional_items_present':
      return ui.warnOptionalPresent;
    case 'no_deposit_configured':
      return ui.warnNoDeposit;
    case 'no_terms_provided':
      return ui.warnNoTerms;
  }
}

function makeUid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export default function App({ lang, ui, common }: AppProps) {
  const localeCode = getLocale(lang).code;
  const [form, setForm] = useState<QuoteForm>(() => createSampleQuote('design_sprint'));
  const [activeSample, setActiveSample] = useState<SampleId | null>('design_sprint');
  const [pdfBusy, setPdfBusy] = useState(false);
  const [status, setStatus] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const unitLabels = useMemo<Record<UnitType, string>>(
    () => ({
      hr: ui.unitHr,
      day: ui.unitDay,
      milestone: ui.unitMilestone,
      fixed: ui.unitFixed,
      page: ui.unitPage,
    }),
    [ui],
  );

  const totals = useMemo(() => calculateQuoteTotals(form), [form]);
  const issues = useMemo(() => validateQuote(form, totals), [form, totals]);
  const errors = useMemo(() => issues.filter((i) => i.severity === 'error'), [issues]);
  const warnings = useMemo(() => issues.filter((i) => i.severity === 'warning'), [issues]);
  const expiryDate = useMemo(
    () => calculateExpiryDate(form.issueDate, form.validityDays),
    [form.issueDate, form.validityDays],
  );
  const accent = ACCENT_PALETTES[form.accentId];
  const paper = PAPER_SPECS[form.paperSize];
  const contactItems = useMemo(() => buildSenderContactItems(form), [form]);

  const money = (value: number) => formatMoneyDisplay(value, form.currency, localeCode);

  const plainTextSummary = useMemo(
    () =>
      buildPlainTextSummary(
        form,
        totals,
        {
          quoteHeading: ui.estimateBadge,
          quoteNo: ui.quoteNoShort,
          issued: ui.issuedShort,
          validUntil: ui.validUntilShort,
          preparedFor: ui.preparedForShort,
          from: ui.fromShort,
          baseScope: ui.scopeHeading,
          optionalAddons: ui.optionalHeading,
          subtotal: ui.subtotalLabel,
          discount: ui.discountLineLabel,
          tax: ui.taxLineLabel,
          total: ui.totalEstimateLabel,
          deposit: ui.depositDueLabel,
          balance: ui.balanceDueLabel,
          optionalTotal: ui.optionalTotalLabel,
          combinedTotal: ui.totalWithOptionalLabel,
          milestonesHeading: ui.milestonesHeading,
          exclusionsHeading: ui.exclusionsHeading,
          termsHeading: ui.termsHeading,
          unitLabels,
        },
        localeCode,
      ),
    [form, totals, ui, unitLabels, localeCode],
  );

  const updateField = <K extends keyof QuoteForm>(key: K, value: QuoteForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setStatus(null);
  };

  const updateItem = (id: string, patch: Partial<QuoteLineItem>) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
    setStatus(null);
  };

  const addItem = () => {
    if (form.items.length >= MAX_LINE_ITEMS) return;
    setForm((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id: makeUid('item'),
          title: '',
          description: '',
          quantity: 1,
          unit: 'fixed',
          unitRate: 0,
          discountPct: 0,
          taxable: true,
          optional: false,
        },
      ],
    }));
    setStatus(null);
  };

  const removeItem = (id: string) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.id !== id),
    }));
    setStatus(null);
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    setForm((prev) => ({
      ...prev,
      items: reorderList(prev.items, index, direction),
    }));
  };

  const updateMilestone = (id: string, patch: Partial<QuoteMilestone>) => {
    setForm((prev) => ({
      ...prev,
      milestones: prev.milestones.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }));
    setStatus(null);
  };

  const addMilestone = () => {
    if (form.milestones.length >= MAX_MILESTONES) return;
    setForm((prev) => ({
      ...prev,
      milestones: [
        ...prev.milestones,
        { id: makeUid('ms'), label: '', percentage: 0, dueTrigger: '' },
      ],
    }));
    setStatus(null);
  };

  const removeMilestone = (id: string) => {
    setForm((prev) => ({
      ...prev,
      milestones: prev.milestones.filter((m) => m.id !== id),
    }));
    setStatus(null);
  };

  const handleLoadSample = (id: SampleId) => {
    setForm(createSampleQuote(id));
    setActiveSample(id);
    setStatus(null);
  };

  const handleClear = () => {
    const todayIso = new Date().toISOString().slice(0, 10);
    setForm(createEmptyQuote(todayIso));
    setActiveSample(null);
    setStatus(null);
  };

  const handleExportDraft = () => {
    const json = serializeQuoteDraft(form);
    const filename = `quote-draft-${sanitizeOutputBasename(form.quoteNumber || form.projectTitle)}.json`;
    triggerBlobDownload(json, 'application/json;charset=utf-8', filename);
  };

  const handleImportDraft = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const result = parseQuoteDraft(text);
      if (!result.ok) {
        setStatus({
          kind: 'error',
          message:
            result.error === 'invalid_json'
              ? ui.draftImportInvalidJson
              : ui.draftImportInvalidSchema,
        });
        return;
      }
      setForm(result.form);
      setActiveSample(null);
      setStatus({ kind: 'success', message: ui.draftImported });
    } catch {
      setStatus({ kind: 'error', message: ui.draftImportInvalidJson });
    }
  };

  const handleDownloadPdf = async () => {
    if (errors.length > 0 || pdfBusy) return;
    setPdfBusy(true);
    setStatus(null);
    try {
      const labels: QuotePdfLabels = {
        estimateBadge: ui.estimateBadge,
        quoteNumber: ui.quoteNoShort,
        issueDate: ui.issuedShort,
        validUntil: ui.validUntilShort,
        fromHeading: ui.fromShort,
        preparedForHeading: ui.preparedForShort,
        projectHeading: ui.projectShort,
        scopeHeading: ui.scopeHeading,
        optionalHeading: ui.optionalHeading,
        optionalTag: ui.optionalTag,
        colItem: ui.colItem,
        colQty: ui.colQty,
        colUnit: ui.colUnit,
        colRate: ui.colRate,
        colDisc: ui.colDisc,
        colTax: ui.colTax,
        colAmount: ui.colAmount,
        taxYes: ui.taxYes,
        taxNo: ui.taxNo,
        subtotal: ui.subtotalLabel,
        globalDiscount: ui.discountLineLabel,
        taxLabel: ui.taxLineLabel,
        totalEstimate: ui.totalEstimateLabel,
        depositDue: ui.depositDueLabel,
        balanceDue: ui.balanceDueLabel,
        optionalSubtotal: ui.optionalSubtotalLabel,
        optionalEstTax: ui.optionalEstTaxLabel,
        optionalTotal: ui.optionalTotalLabel,
        totalWithOptional: ui.totalWithOptionalLabel,
        milestonesHeading: ui.milestonesHeading,
        colMilestone: ui.colMilestone,
        colShare: ui.colShare,
        colTrigger: ui.colTrigger,
        exclusionsHeading: ui.exclusionsHeading,
        termsHeading: ui.termsHeading,
        acceptanceHeading: ui.acceptanceHeading,
        acceptanceText: ui.acceptanceText,
        clientSigLabel: ui.clientSigLabel,
        clientNameLabel: ui.clientNameLabel,
        clientDateLabel: ui.clientDateLabel,
        studioSigLabel: ui.studioSigLabel,
        pageIndicator: ui.pdfPageIndicator,
        creatorApp: ui.creatorApp,
        unitLabels,
      };
      const result = await generateQuotePdf(form, labels);
      const baseName = sanitizeOutputBasename(
        [form.quoteNumber, form.clientCompany, form.projectTitle].filter(Boolean).join('-'),
      );
      const filename = `quote-${baseName}.pdf`;
      const pdfBuffer = result.bytes.buffer.slice(
        result.bytes.byteOffset,
        result.bytes.byteOffset + result.bytes.byteLength,
      ) as ArrayBuffer;
      triggerBlobDownload(pdfBuffer, 'application/pdf', filename);
      setStatus({
        kind: 'success',
        message: formatTemplate(ui.pdfSuccess, {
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
      setStatus({ kind: 'error', message: ui.pdfError });
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <div className="stack fqpm-root">
      <style>{`
        .fqpm-swatches {
          display: flex;
          flex-wrap: wrap;
          gap: 0.45rem;
        }
        .fqpm-swatch {
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          padding: 0.35rem 0.65rem;
          border-radius: 999px;
          border: 1px solid var(--border, #cbd5e1);
          background: transparent;
          color: inherit;
          cursor: pointer;
          font-size: 0.85rem;
        }
        .fqpm-swatch[aria-pressed="true"] {
          border-width: 2px;
          font-weight: 600;
        }
        .fqpm-dot {
          width: 0.75rem;
          height: 0.75rem;
          border-radius: 999px;
          display: inline-block;
        }
        .fqpm-templates {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
          gap: 0.55rem;
        }
        .fqpm-template-btn {
          text-align: start;
          padding: 0.65rem 0.75rem;
          border-radius: 0.6rem;
          border: 1px solid var(--border, #cbd5e1);
          background: transparent;
          color: inherit;
          cursor: pointer;
          display: grid;
          gap: 0.2rem;
        }
        .fqpm-template-btn[aria-pressed="true"] {
          border-width: 2px;
          font-weight: 600;
        }
        .fqpm-item-card {
          border: 1px solid var(--border, #cbd5e1);
          border-radius: 0.65rem;
          padding: 0.75rem;
          display: grid;
          gap: 0.55rem;
        }
        .fqpm-item-card.is-optional {
          border-style: dashed;
        }
        .fqpm-item-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(84px, 1fr));
          gap: 0.5rem;
        }
        .fqpm-check-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.9rem;
        }
        .fqpm-check-label {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          font-size: 0.88rem;
          cursor: pointer;
        }
        .fqpm-preview-shell {
          position: sticky;
          top: 1rem;
        }
        .fqpm-paper {
          background: #ffffff;
          color: #1e293b;
          border-radius: 0.5rem;
          border: 1px solid #d1d5db;
          box-shadow: 0 12px 32px rgba(15, 23, 42, 0.12);
          overflow: hidden;
          font-family: ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
          font-size: clamp(0.68rem, 0.78vw, 0.8rem);
          line-height: 1.42;
        }
        .fqpm-paper-body {
          padding: 1.35rem 1.45rem;
          display: grid;
          gap: 1rem;
        }
        .fqpm-paper table {
          width: 100%;
          border-collapse: collapse;
          font-size: 0.88em;
        }
        .fqpm-paper th,
        .fqpm-paper td {
          padding: 0.38rem 0.35rem;
          border-bottom: 1px solid #e2e8f0;
          vertical-align: top;
        }
        .fqpm-paper th {
          font-size: 0.78em;
          letter-spacing: 0.04em;
          text-transform: uppercase;
        }
        .fqpm-num {
          text-align: end;
          white-space: nowrap;
        }
        .fqpm-badge {
          display: inline-block;
          font-size: 0.75em;
          font-weight: 700;
          padding: 0.1rem 0.45rem;
          border-radius: 999px;
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }
        .fqpm-sig-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1.25rem;
          margin-top: 0.45rem;
        }
        .fqpm-sig-line {
          border-bottom: 1px dashed #64748b;
          height: 1.9rem;
        }
        @media (max-width: 900px) {
          .fqpm-preview-shell {
            position: static;
          }
        }
        @media (max-width: 480px) {
          .fqpm-sig-grid {
            grid-template-columns: 1fr;
          }
          .fqpm-paper-body {
            padding: 1rem;
          }
        }
        @media print {
          body * {
            visibility: hidden !important;
          }
          .fqpm-paper,
          .fqpm-paper * {
            visibility: visible !important;
          }
          .fqpm-paper {
            position: fixed;
            inset: 0;
            width: 100%;
            box-shadow: none !important;
            border: none !important;
            border-radius: 0 !important;
          }
        }
      `}</style>

      {/* Starter Samples & Draft IO Bar */}
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.65rem', justifyContent: 'space-between' }}>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <span className="meta" style={{ fontWeight: 600 }}>
              {ui.samplesHeading}
            </span>
            {SAMPLE_IDS.map((sampleId) => (
              <button
                key={sampleId}
                type="button"
                className={activeSample === sampleId ? 'btn primary' : 'btn'}
                aria-pressed={activeSample === sampleId}
                onClick={() => handleLoadSample(sampleId)}
              >
                {getSampleLabel(sampleId, ui)}
              </button>
            ))}
          </div>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportDraft}
              style={{ display: 'none' }}
              aria-label={ui.importDraft}
            />
            <button
              type="button"
              className="btn"
              onClick={() => fileInputRef.current?.click()}
            >
              <IconUpload size={16} aria-hidden />
              {ui.importDraft}
            </button>
            <button type="button" className="btn" onClick={handleExportDraft}>
              <IconDownload size={16} aria-hidden />
              {ui.exportDraft}
            </button>
            <button type="button" className="btn" onClick={handleClear}>
              <IconEraser size={16} aria-hidden />
              {ui.clearQuote}
            </button>
          </div>
        </div>

        {/* Live KPI Strip */}
        <div className="pair" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
          <div className="stat">
            <span>{ui.statBaseTotal}</span>
            <strong dir="ltr">{money(totals.total)}</strong>
            <span className="meta">
              {formatTemplate(ui.statItemsCount, {
                base: totals.baseLines.length,
                opt: totals.optionalLines.length,
              })}
            </span>
          </div>
          <div className="stat">
            <span>{ui.statDepositDue}</span>
            <strong dir="ltr">{money(totals.depositAmount)}</strong>
            <span className="meta">
              {ui.statBalanceDue}: <span dir="ltr">{money(totals.balanceDue)}</span>
            </span>
          </div>
          <div className="stat">
            <span>{ui.statOptionalTotal}</span>
            <strong dir="ltr">
              {totals.optionalLines.length > 0 ? money(totals.optionalTotalWithTax) : ui.statNoOptional}
            </strong>
            {totals.optionalLines.length > 0 && (
              <span className="meta">
                {formatTemplate(ui.statCombined, { amount: money(totals.totalIfAllOptionalAccepted) })}
              </span>
            )}
          </div>
          <div className="stat">
            <span>{ui.statValidUntil}</span>
            <strong dir="ltr">{expiryDate || '-'}</strong>
            <span className="meta">{formatTemplate(ui.statDays, { days: form.validityDays })}</span>
          </div>
        </div>
      </div>

      {/* Main Split: Editor + Sticky Live Paper Preview */}
      <div className="split" style={{ alignItems: 'start' }}>
        {/* LEFT COLUMN: STRUCTURED FORM EDITOR */}
        <div className="stack">
          {/* 1. Template & Document Settings */}
          <section className="panel stack">
            <h2 className="row" style={{ margin: 0, gap: '0.45rem', justifyContent: 'flex-start' }}>
              <IconPalette size={19} aria-hidden />
              {ui.sectionDesign}
            </h2>

            <div>
              <span className="meta">{ui.templateLabel}</span>
              <div className="fqpm-templates" style={{ marginTop: '0.35rem' }}>
                {TEMPLATE_IDS.map((tpl) => {
                  const meta = getTemplateMeta(tpl, ui);
                  const active = form.templateId === tpl;
                  return (
                    <button
                      key={tpl}
                      type="button"
                      className="fqpm-template-btn"
                      aria-pressed={active}
                      style={active ? { borderColor: accent.hex, background: accent.tintHex } : undefined}
                      onClick={() => updateField('templateId', tpl)}
                    >
                      <span>{meta.name}</span>
                      <span className="meta">{meta.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="meta">{ui.accentColorLabel}</span>
              <div className="fqpm-swatches" style={{ marginTop: '0.35rem' }}>
                {ACCENT_COLOR_IDS.map((cid) => {
                  const sw = ACCENT_PALETTES[cid];
                  const active = form.accentId === cid;
                  return (
                    <button
                      key={cid}
                      type="button"
                      className="fqpm-swatch"
                      aria-pressed={active}
                      style={active ? { borderColor: sw.hex } : undefined}
                      onClick={() => updateField('accentId', cid)}
                    >
                      <span className="fqpm-dot" style={{ background: sw.hex }} aria-hidden />
                      {getAccentLabel(cid, ui)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pair">
              <label>
                {ui.paperSizeLabel}
                <select
                  value={form.paperSize}
                  onChange={(e) => updateField('paperSize', e.target.value as PaperSizeId)}
                >
                  {PAPER_SIZE_IDS.map((ps) => (
                    <option key={ps} value={ps}>
                      {ps === 'letter' ? ui.paperLetter : ui.paperA4}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {ui.currencyLabel}
                <select
                  value={form.currency}
                  onChange={(e) => updateField('currency', e.target.value as CurrencyCode)}
                >
                  {CURRENCY_CODES.map((cur) => (
                    <option key={cur} value={cur}>
                      {cur}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>

          {/* 2. Studio & Client Details */}
          <section className="panel stack">
            <h2 className="row" style={{ margin: 0, gap: '0.45rem', justifyContent: 'flex-start' }}>
              <IconFileText size={19} aria-hidden />
              {ui.sectionParties}
            </h2>

            <strong className="meta">{ui.studioHeading}</strong>
            <div className="pair">
              <label>
                {ui.studioNameLabel}
                <input
                  type="text"
                  maxLength={MAX_SHORT_TEXT}
                  value={form.studioName}
                  placeholder={ui.studioNamePlaceholder}
                  onChange={(e) => updateField('studioName', e.target.value)}
                />
              </label>
              <label>
                {ui.senderNameLabel}
                <input
                  type="text"
                  maxLength={MAX_SHORT_TEXT}
                  value={form.senderName}
                  placeholder={ui.senderNamePlaceholder}
                  onChange={(e) => updateField('senderName', e.target.value)}
                />
              </label>
            </div>
            <div className="pair">
              <label>
                {ui.senderRoleLabel}
                <input
                  type="text"
                  maxLength={MAX_SHORT_TEXT}
                  value={form.senderRole}
                  placeholder={ui.senderRolePlaceholder}
                  onChange={(e) => updateField('senderRole', e.target.value)}
                />
              </label>
              <label>
                {ui.senderEmailLabel}
                <input
                  type="email"
                  maxLength={MAX_SHORT_TEXT}
                  value={form.senderEmail}
                  placeholder={ui.senderEmailPlaceholder}
                  onChange={(e) => updateField('senderEmail', e.target.value)}
                />
              </label>
            </div>
            <div className="pair">
              <label>
                {ui.senderPhoneLabel}
                <input
                  type="text"
                  maxLength={MAX_SHORT_TEXT}
                  value={form.senderPhone}
                  placeholder={ui.senderPhonePlaceholder}
                  onChange={(e) => updateField('senderPhone', e.target.value)}
                />
              </label>
              <label>
                {ui.senderLocationLabel}
                <input
                  type="text"
                  maxLength={MAX_SHORT_TEXT}
                  value={form.senderLocation}
                  placeholder={ui.senderLocationPlaceholder}
                  onChange={(e) => updateField('senderLocation', e.target.value)}
                />
              </label>
            </div>
            <label>
              {ui.senderWebsiteLabel}
              <input
                type="text"
                maxLength={MAX_SHORT_TEXT}
                value={form.senderWebsite}
                placeholder={ui.senderWebsitePlaceholder}
                onChange={(e) => updateField('senderWebsite', e.target.value)}
              />
            </label>

            <strong className="meta" style={{ marginTop: '0.35rem' }}>{ui.clientHeading}</strong>
            <div className="pair">
              <label>
                {ui.clientCompanyLabel}
                <input
                  type="text"
                  maxLength={MAX_SHORT_TEXT}
                  value={form.clientCompany}
                  placeholder={ui.clientCompanyPlaceholder}
                  onChange={(e) => updateField('clientCompany', e.target.value)}
                />
              </label>
              <label>
                {ui.clientContactLabel}
                <input
                  type="text"
                  maxLength={MAX_SHORT_TEXT}
                  value={form.clientContact}
                  placeholder={ui.clientContactPlaceholder}
                  onChange={(e) => updateField('clientContact', e.target.value)}
                />
              </label>
            </div>
            <div className="pair">
              <label>
                {ui.clientEmailLabel}
                <input
                  type="email"
                  maxLength={MAX_SHORT_TEXT}
                  value={form.clientEmail}
                  placeholder={ui.clientEmailPlaceholder}
                  onChange={(e) => updateField('clientEmail', e.target.value)}
                />
              </label>
              <label>
                {ui.clientAddressLabel}
                <input
                  type="text"
                  maxLength={MAX_LONG_TEXT}
                  value={form.clientAddress}
                  placeholder={ui.clientAddressPlaceholder}
                  onChange={(e) => updateField('clientAddress', e.target.value)}
                />
              </label>
            </div>
          </section>

          {/* 3. Quote Reference & Project Brief */}
          <section className="panel stack">
            <h2 className="row" style={{ margin: 0, gap: '0.45rem', justifyContent: 'flex-start' }}>
              <IconCalendar size={19} aria-hidden />
              {ui.sectionMeta}
            </h2>
            <div className="pair" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))' }}>
              <label>
                {ui.quoteNumberLabel}
                <input
                  type="text"
                  maxLength={40}
                  value={form.quoteNumber}
                  placeholder={ui.quoteNumberPlaceholder}
                  onChange={(e) => updateField('quoteNumber', e.target.value)}
                />
              </label>
              <label>
                {ui.issueDateLabel}
                <input
                  type="date"
                  value={form.issueDate}
                  onChange={(e) => updateField('issueDate', e.target.value)}
                />
              </label>
              <label>
                {ui.validityLabel}
                <select
                  value={form.validityDays}
                  onChange={(e) => updateField('validityDays', Number(e.target.value) as ValidityDays)}
                >
                  {VALIDITY_DAYS_OPTIONS.map((days) => (
                    <option key={days} value={days}>
                      {formatTemplate(ui.validityDaysOption, { days })}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              {ui.projectTitleLabel}
              <input
                type="text"
                maxLength={MAX_SHORT_TEXT}
                value={form.projectTitle}
                placeholder={ui.projectTitlePlaceholder}
                onChange={(e) => updateField('projectTitle', e.target.value)}
              />
            </label>
            <label>
              {ui.projectSummaryLabel}
              <textarea
                rows={2}
                maxLength={MAX_LONG_TEXT}
                value={form.projectSummary}
                placeholder={ui.projectSummaryPlaceholder}
                onChange={(e) => updateField('projectSummary', e.target.value)}
              />
            </label>
          </section>

          {/* 4. Line Items & Optional Add-Ons */}
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 className="row" style={{ margin: 0, gap: '0.45rem', justifyContent: 'flex-start' }}>
                <IconListDetails size={19} aria-hidden />
                {ui.sectionItems}
              </h2>
              <button
                type="button"
                className="btn"
                disabled={form.items.length >= MAX_LINE_ITEMS}
                onClick={addItem}
              >
                <IconPlus size={16} aria-hidden />
                {ui.addItem}
              </button>
            </div>
            <p className="meta" style={{ margin: 0 }}>{ui.itemsHint}</p>

            <div className="stack">
              {form.items.map((item, idx) => {
                const netLine =
                  totals.baseLines.find((l) => l.item.id === item.id) ??
                  totals.optionalLines.find((l) => l.item.id === item.id);
                return (
                  <div
                    key={item.id}
                    className={item.optional ? 'fqpm-item-card is-optional' : 'fqpm-item-card'}
                  >
                    <div className="row" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
                      <strong dir="ltr" style={{ fontSize: '0.9rem' }}>
                        #{idx + 1} · {money(netLine?.net ?? 0)}
                      </strong>
                      <div className="actions" style={{ gap: '0.3rem' }}>
                        <button
                          type="button"
                          className="btn"
                          disabled={idx === 0}
                          aria-label={ui.moveUp}
                          title={ui.moveUp}
                          onClick={() => moveItem(idx, -1)}
                        >
                          <IconArrowUp size={15} aria-hidden />
                        </button>
                        <button
                          type="button"
                          className="btn"
                          disabled={idx === form.items.length - 1}
                          aria-label={ui.moveDown}
                          title={ui.moveDown}
                          onClick={() => moveItem(idx, 1)}
                        >
                          <IconArrowDown size={15} aria-hidden />
                        </button>
                        <button
                          type="button"
                          className="btn"
                          aria-label={ui.removeItem}
                          title={ui.removeItem}
                          onClick={() => removeItem(item.id)}
                        >
                          <IconTrash size={15} aria-hidden />
                        </button>
                      </div>
                    </div>

                    <input
                      type="text"
                      maxLength={MAX_SHORT_TEXT}
                      value={item.title}
                      placeholder={ui.itemTitlePlaceholder}
                      aria-label={ui.itemTitlePlaceholder}
                      onChange={(e) => updateItem(item.id, { title: e.target.value })}
                    />
                    <input
                      type="text"
                      maxLength={MAX_LONG_TEXT}
                      value={item.description}
                      placeholder={ui.itemDescPlaceholder}
                      aria-label={ui.itemDescPlaceholder}
                      onChange={(e) => updateItem(item.id, { description: e.target.value })}
                    />

                    <div className="fqpm-item-grid">
                      <label>
                        {ui.itemQtyLabel}
                        <input
                          type="number"
                          min={0}
                          max={MAX_QUANTITY}
                          step="any"
                          value={item.quantity}
                          onChange={(e) =>
                            updateItem(item.id, { quantity: Number(e.target.value) })
                          }
                        />
                      </label>
                      <label>
                        {ui.itemUnitLabel}
                        <select
                          value={item.unit}
                          onChange={(e) => updateItem(item.id, { unit: e.target.value as UnitType })}
                        >
                          {UNIT_TYPES.map((u) => (
                            <option key={u} value={u}>
                              {getUnitLabel(u, ui)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        {ui.itemRateLabel}
                        <input
                          type="number"
                          min={0}
                          max={MAX_RATE}
                          step="any"
                          value={item.unitRate}
                          onChange={(e) =>
                            updateItem(item.id, { unitRate: Number(e.target.value) })
                          }
                        />
                      </label>
                      <label>
                        {ui.itemDiscLabel}
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step="any"
                          value={item.discountPct}
                          onChange={(e) =>
                            updateItem(item.id, { discountPct: Number(e.target.value) })
                          }
                        />
                      </label>
                    </div>

                    <div className="fqpm-check-row">
                      <label className="fqpm-check-label">
                        <input
                          type="checkbox"
                          checked={item.taxable}
                          onChange={(e) => updateItem(item.id, { taxable: e.target.checked })}
                        />
                        {ui.itemTaxableLabel}
                      </label>
                      <label className="fqpm-check-label">
                        <input
                          type="checkbox"
                          checked={item.optional}
                          onChange={(e) => updateItem(item.id, { optional: e.target.checked })}
                        />
                        {ui.itemOptionalLabel}
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
            {form.items.length >= MAX_LINE_ITEMS && (
              <span className="meta">{formatTemplate(ui.maxItemsNote, { max: MAX_LINE_ITEMS })}</span>
            )}
          </section>

          {/* 5. Discounts, Tax & Deposit */}
          <section className="panel stack">
            <h2 className="row" style={{ margin: 0, gap: '0.45rem', justifyContent: 'flex-start' }}>
              <IconAdjustments size={19} aria-hidden />
              {ui.sectionPricing}
            </h2>
            <div className="pair">
              <label>
                {ui.discountModeLabel}
                <select
                  value={form.discountMode}
                  onChange={(e) => updateField('discountMode', e.target.value as DiscountMode)}
                >
                  {DISCOUNT_MODES.map((dm) => (
                    <option key={dm} value={dm}>
                      {dm === 'percent' ? ui.discountModePercent : ui.discountModeFixed}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {ui.discountValueLabel}
                <input
                  type="number"
                  min={0}
                  max={form.discountMode === 'percent' ? 100 : MAX_RATE}
                  step="any"
                  value={form.discountValue}
                  onChange={(e) => updateField('discountValue', Number(e.target.value))}
                />
              </label>
            </div>
            <div className="pair">
              <label>
                {ui.taxRateLabel}
                <input
                  type="number"
                  min={0}
                  max={MAX_TAX_RATE}
                  step="any"
                  value={form.taxRatePct}
                  onChange={(e) => updateField('taxRatePct', Number(e.target.value))}
                />
              </label>
              <label>
                {ui.depositPctLabel}
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  value={form.depositPct}
                  onChange={(e) => updateField('depositPct', Number(e.target.value))}
                />
              </label>
            </div>
          </section>

          {/* 6. Payment Milestones */}
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 className="row" style={{ margin: 0, gap: '0.45rem', justifyContent: 'flex-start' }}>
                <IconCircleCheck size={19} aria-hidden />
                {ui.sectionMilestones}
              </h2>
              <button
                type="button"
                className="btn"
                disabled={form.milestones.length >= MAX_MILESTONES}
                onClick={addMilestone}
              >
                <IconPlus size={16} aria-hidden />
                {ui.addMilestone}
              </button>
            </div>

            <label className="fqpm-check-label">
              <input
                type="checkbox"
                checked={form.showMilestones}
                onChange={(e) => updateField('showMilestones', e.target.checked)}
              />
              {ui.showMilestonesToggle}
            </label>

            {form.showMilestones && (
              <>
                <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
                  <span className="meta">{ui.milestoneTotalLabel}:</span>
                  <strong
                    style={{
                      color: totals.milestonesBalanced ? 'inherit' : '#b91c1c',
                      fontSize: '0.9rem',
                    }}
                  >
                    {totals.milestonesBalanced
                      ? ui.milestoneBalanced
                      : formatTemplate(ui.milestoneUnbalanced, { pct: totals.milestonePctTotal })}
                  </strong>
                </div>

                {form.milestones.map((ms) => {
                  const computed = totals.computedMilestones.find((c) => c.milestone.id === ms.id);
                  return (
                    <div key={ms.id} className="fqpm-item-card">
                      <div className="row" style={{ gap: '0.45rem', flexWrap: 'wrap' }}>
                        <strong dir="ltr" style={{ fontSize: '0.88rem' }}>
                          {money(computed?.amount ?? 0)}
                        </strong>
                        <button
                          type="button"
                          className="btn"
                          aria-label={ui.removeItem}
                          title={ui.removeItem}
                          onClick={() => removeMilestone(ms.id)}
                        >
                          <IconTrash size={15} aria-hidden />
                        </button>
                      </div>
                      <div className="pair" style={{ gridTemplateColumns: '2fr 1fr' }}>
                        <input
                          type="text"
                          maxLength={MAX_SHORT_TEXT}
                          value={ms.label}
                          placeholder={ui.milestoneLabelPlaceholder}
                          aria-label={ui.milestoneLabelPlaceholder}
                          onChange={(e) => updateMilestone(ms.id, { label: e.target.value })}
                        />
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step="any"
                          value={ms.percentage}
                          aria-label={ui.milestonePctLabel}
                          onChange={(e) =>
                            updateMilestone(ms.id, { percentage: Number(e.target.value) })
                          }
                        />
                      </div>
                      <input
                        type="text"
                        maxLength={MAX_SHORT_TEXT}
                        value={ms.dueTrigger}
                        placeholder={ui.milestoneTriggerPlaceholder}
                        aria-label={ui.milestoneTriggerPlaceholder}
                        onChange={(e) => updateMilestone(ms.id, { dueTrigger: e.target.value })}
                      />
                    </div>
                  );
                })}
                {form.milestones.length >= MAX_MILESTONES && (
                  <span className="meta">
                    {formatTemplate(ui.maxMilestonesNote, { max: MAX_MILESTONES })}
                  </span>
                )}
              </>
            )}
          </section>

          {/* 7. Scope Exclusions, Terms & Acceptance */}
          <section className="panel stack">
            <h2 className="row" style={{ margin: 0, gap: '0.45rem', justifyContent: 'flex-start' }}>
              <IconShieldCheck size={19} aria-hidden />
              {ui.sectionTerms}
            </h2>
            <label>
              {ui.exclusionsLabel}
              <textarea
                rows={3}
                maxLength={MAX_LONG_TEXT}
                value={form.scopeExclusions}
                placeholder={ui.exclusionsPlaceholder}
                onChange={(e) => updateField('scopeExclusions', e.target.value)}
              />
            </label>
            <label>
              {ui.termsLabel}
              <textarea
                rows={3}
                maxLength={MAX_LONG_TEXT}
                value={form.termsNotes}
                placeholder={ui.termsPlaceholder}
                onChange={(e) => updateField('termsNotes', e.target.value)}
              />
            </label>
            <label className="fqpm-check-label">
              <input
                type="checkbox"
                checked={form.includeAcceptance}
                onChange={(e) => updateField('includeAcceptance', e.target.checked)}
              />
              {ui.includeAcceptanceToggle}
            </label>
          </section>
        </div>

        {/* RIGHT COLUMN: ACTIONS, VALIDATION & STICKY PAPER PREVIEW */}
        <div className="stack fqpm-preview-shell">
          <div className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 className="row" style={{ margin: 0, gap: '0.45rem', justifyContent: 'flex-start' }}>
                <IconEye size={19} aria-hidden />
                {ui.previewHeading}
              </h2>
              <span className="meta">{paper.id === 'letter' ? ui.paperLetter : ui.paperA4}</span>
            </div>

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn primary"
                disabled={errors.length > 0 || pdfBusy}
                onClick={handleDownloadPdf}
              >
                <IconFileTypePdf size={18} aria-hidden />
                {pdfBusy ? ui.generatingPdf : ui.downloadPdf}
              </button>
              <Copy text={plainTextSummary} common={common}>
                {ui.copySummary}
              </Copy>
              <button type="button" className="btn" onClick={() => window.print()}>
                <IconPrinter size={18} aria-hidden />
                {ui.printPreview}
              </button>
            </div>

            {status && (
              <div
                role={status.kind === 'error' ? 'alert' : 'status'}
                className="row"
                style={{
                  justifyContent: 'flex-start',
                  gap: '0.45rem',
                  fontSize: '0.88rem',
                  color: status.kind === 'error' ? '#b91c1c' : '#166534',
                }}
              >
                {status.kind === 'error' ? (
                  <IconAlertTriangle size={16} aria-hidden />
                ) : (
                  <IconCheck size={16} aria-hidden />
                )}
                <span>{status.message}</span>
              </div>
            )}

            {errors.length > 0 && (
              <div role="alert" className="stack" style={{ gap: '0.25rem', fontSize: '0.86rem', color: '#b91c1c' }}>
                <strong className="row" style={{ justifyContent: 'flex-start', gap: '0.35rem' }}>
                  <IconAlertTriangle size={15} aria-hidden />
                  {ui.errorsHeading}
                </strong>
                <ul style={{ margin: 0, paddingInlineStart: '1.2rem' }}>
                  {errors.map((err) => (
                    <li key={err.code}>{getIssueMessage(err, ui)}</li>
                  ))}
                </ul>
              </div>
            )}

            {errors.length === 0 && warnings.length > 0 && (
              <div className="stack" style={{ gap: '0.25rem', fontSize: '0.84rem', opacity: 0.85 }}>
                <strong className="row" style={{ justifyContent: 'flex-start', gap: '0.35rem' }}>
                  <IconInfoCircle size={15} aria-hidden />
                  {ui.warningsHeading}
                </strong>
                <ul style={{ margin: 0, paddingInlineStart: '1.2rem' }}>
                  {warnings.map((w) => (
                    <li key={w.code}>{getIssueMessage(w, ui)}</li>
                  ))}
                </ul>
              </div>
            )}

            <p className="meta" style={{ margin: 0, fontSize: '0.8rem' }}>
              {ui.winAnsiNotice}
            </p>
          </div>

          {/* LIVE EDITORIAL PAPER PREVIEW */}
          <article className="fqpm-paper" aria-label={ui.previewHeading}>
            {/* Template-specific Header */}
            {form.templateId === 'executive_split' && (
              <>
                <header
                  style={{
                    background: accent.hex,
                    color: '#ffffff',
                    padding: '1.25rem 1.45rem',
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '1.45em', fontWeight: 800, lineHeight: 1.15 }}>
                      {form.studioName.trim() || ui.previewPlaceholderStudio}
                    </div>
                    {(form.senderName.trim() || form.senderRole.trim()) && (
                      <div style={{ fontSize: '0.88em', opacity: 0.9, marginTop: '0.2rem' }}>
                        {[form.senderName, form.senderRole].filter(Boolean).join(' · ')}
                      </div>
                    )}
                    {contactItems.length > 0 && (
                      <div style={{ fontSize: '0.78em', opacity: 0.82, marginTop: '0.25rem' }}>
                        {contactItems.join(' | ')}
                      </div>
                    )}
                  </div>
                  <div style={{ textAlign: 'end' }}>
                    <div style={{ fontSize: '0.85em', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', opacity: 0.86 }}>
                      {ui.estimateBadge}
                    </div>
                    <div dir="ltr" style={{ fontSize: '1.15em', fontWeight: 800 }}>
                      {form.quoteNumber || '-'}
                    </div>
                    <div style={{ fontSize: '0.78em', opacity: 0.88 }}>
                      {ui.validUntilShort}: <span dir="ltr">{expiryDate || '-'}</span>
                    </div>
                  </div>
                </header>
                <div
                  style={{
                    background: accent.tintHex,
                    padding: '0.45rem 1.45rem',
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                    fontSize: '0.82em',
                    fontWeight: 700,
                    color: accent.hex,
                  }}
                >
                  <span>
                    {ui.issuedShort}: <span dir="ltr">{form.issueDate || '-'}</span>
                  </span>
                  <span>
                    {ui.totalEstimateLabel}: <span dir="ltr">{money(totals.total)}</span>
                  </span>
                  {form.depositPct > 0 && (
                    <span>
                      {ui.depositDueLabel} ({form.depositPct}%): <span dir="ltr">{money(totals.depositAmount)}</span>
                    </span>
                  )}
                </div>
              </>
            )}

            {form.templateId === 'modern_agency' && (
              <header
                style={{
                  padding: '1.25rem 1.45rem 0.65rem',
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  gap: '0.9rem',
                  alignItems: 'flex-start',
                }}
              >
                <div style={{ borderInlineStart: `4px solid ${accent.hex}`, paddingInlineStart: '0.75rem' }}>
                  <div style={{ fontSize: '0.76em', fontWeight: 800, color: accent.hex, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                    {ui.estimateBadge}
                  </div>
                  <div style={{ fontSize: '1.45em', fontWeight: 800, color: '#0f172a', lineHeight: 1.15 }}>
                    {form.studioName.trim() || ui.previewPlaceholderStudio}
                  </div>
                  {contactItems.length > 0 && (
                    <div style={{ fontSize: '0.78em', color: '#64748b', marginTop: '0.25rem' }}>
                      {contactItems.join(' | ')}
                    </div>
                  )}
                </div>
                <div
                  style={{
                    background: accent.tintHex,
                    border: `1px solid ${accent.hex}`,
                    borderRadius: '0.35rem',
                    padding: '0.5rem 0.75rem',
                    minWidth: '140px',
                    fontSize: '0.82em',
                  }}
                >
                  <div style={{ color: accent.hex, fontWeight: 700, fontSize: '0.82em', textTransform: 'uppercase' }}>
                    {ui.quoteNoShort}
                  </div>
                  <div dir="ltr" style={{ fontWeight: 800, fontSize: '1.08em', color: '#0f172a' }}>
                    {form.quoteNumber || '-'}
                  </div>
                  <div style={{ color: '#475569' }}>
                    {ui.issuedShort}: <span dir="ltr">{form.issueDate || '-'}</span>
                  </div>
                  <div style={{ fontWeight: 600, color: '#1e293b' }}>
                    {ui.validUntilShort}: <span dir="ltr">{expiryDate || '-'}</span>
                  </div>
                </div>
              </header>
            )}

            {form.templateId === 'studio_minimal' && (
              <header style={{ padding: '1.3rem 1.45rem 0.25rem' }}>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                    borderBottom: `2px solid ${accent.hex}`,
                    paddingBottom: '0.75rem',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '1.45em', fontWeight: 800, color: '#0f172a', lineHeight: 1.15 }}>
                      {form.studioName.trim() || ui.previewPlaceholderStudio}
                    </div>
                    {(form.senderName.trim() || form.senderRole.trim()) && (
                      <div style={{ fontSize: '0.88em', color: accent.hex, fontWeight: 600, marginTop: '0.18rem' }}>
                        {[form.senderName, form.senderRole].filter(Boolean).join(', ')}
                      </div>
                    )}
                    {contactItems.length > 0 && (
                      <div style={{ fontSize: '0.78em', color: '#64748b', marginTop: '0.2rem' }}>
                        {contactItems.join(' | ')}
                      </div>
                    )}
                  </div>
                  <div style={{ textAlign: 'end' }}>
                    <div style={{ fontSize: '1.05em', fontWeight: 800, color: accent.hex, letterSpacing: '0.07em', textTransform: 'uppercase' }}>
                      {ui.estimateBadge}
                    </div>
                    <div style={{ fontWeight: 700, color: '#0f172a' }}>
                      {ui.quoteNoShort}: <span dir="ltr">{form.quoteNumber || '-'}</span>
                    </div>
                    <div style={{ fontSize: '0.8em', color: '#64748b' }}>
                      {ui.issuedShort}: <span dir="ltr">{form.issueDate || '-'}</span>
                    </div>
                    <div style={{ fontSize: '0.8em', color: '#64748b' }}>
                      {ui.validUntilShort}: <span dir="ltr">{expiryDate || '-'}</span>
                    </div>
                  </div>
                </div>
              </header>
            )}

            {/* Paper Body */}
            <div className="fqpm-paper-body">
              {/* Prepared For & Project Brief */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '1rem' }}>
                <div>
                  <div style={{ fontSize: '0.74em', fontWeight: 800, color: accent.hex, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    {ui.preparedForShort}
                  </div>
                  <div style={{ fontWeight: 700, color: '#0f172a', marginTop: '0.18rem' }}>
                    {form.clientCompany.trim() || ui.previewPlaceholderClient}
                  </div>
                  {form.clientContact.trim() && <div>{form.clientContact}</div>}
                  {form.clientEmail.trim() && <div style={{ color: '#64748b' }}>{form.clientEmail}</div>}
                  {form.clientAddress.trim() && <div style={{ color: '#64748b', fontSize: '0.9em' }}>{form.clientAddress}</div>}
                </div>
                <div>
                  <div style={{ fontSize: '0.74em', fontWeight: 800, color: accent.hex, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    {ui.projectShort}
                  </div>
                  <div style={{ fontWeight: 700, color: '#0f172a', marginTop: '0.18rem' }}>
                    {form.projectTitle.trim() || ui.previewPlaceholderProject}
                  </div>
                  {form.projectSummary.trim() && (
                    <div style={{ color: '#334155', fontSize: '0.9em', marginTop: '0.2rem' }}>
                      {form.projectSummary}
                    </div>
                  )}
                </div>
              </div>

              {/* Base Scope Table */}
              <div>
                <div style={{ fontSize: '0.76em', fontWeight: 800, color: accent.hex, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.35rem' }}>
                  {ui.scopeHeading}
                </div>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr
                        style={
                          form.templateId === 'studio_minimal'
                            ? { background: '#f8fafc', color: '#475569' }
                            : { background: accent.hex, color: '#ffffff' }
                        }
                      >
                        <th style={{ textAlign: 'start' }}>{ui.colItem}</th>
                        <th className="fqpm-num">{ui.colQty}</th>
                        <th style={{ textAlign: 'start' }}>{ui.colUnit}</th>
                        <th className="fqpm-num">{ui.colRate}</th>
                        <th className="fqpm-num">{ui.colAmount}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {totals.baseLines.map((line) => (
                        <tr key={line.item.id}>
                          <td>
                            <div style={{ fontWeight: 700, color: '#0f172a' }}>
                              {line.item.title || '-'}
                              {!line.item.taxable && (
                                <span style={{ marginInlineStart: '0.35rem', fontSize: '0.75em', color: '#64748b', fontWeight: 500 }}>
                                  ({ui.taxNo})
                                </span>
                              )}
                            </div>
                            {line.item.description.trim() && (
                              <div style={{ fontSize: '0.86em', color: '#64748b' }}>
                                {line.item.description}
                              </div>
                            )}
                            {line.item.discountPct > 0 && (
                              <div style={{ fontSize: '0.8em', color: accent.hex, fontWeight: 600 }}>
                                {ui.colDisc}: -{line.item.discountPct}%
                              </div>
                            )}
                          </td>
                          <td className="fqpm-num" dir="ltr">{line.item.quantity}</td>
                          <td>{getUnitLabel(line.item.unit, ui)}</td>
                          <td className="fqpm-num" dir="ltr">{money(line.item.unitRate)}</td>
                          <td className="fqpm-num" dir="ltr" style={{ fontWeight: 700, color: '#0f172a' }}>
                            {money(line.net)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Totals Box */}
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <div style={{ width: '100%', maxWidth: '255px', fontSize: '0.9em', display: 'grid', gap: '0.28rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475569' }}>
                    <span>{ui.subtotalLabel}</span>
                    <span dir="ltr">{money(totals.baseSubtotal)}</span>
                  </div>
                  {totals.globalDiscountAmount > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475569' }}>
                      <span>
                        {ui.discountLineLabel}
                        {form.discountMode === 'percent' ? ` (${form.discountValue}%)` : ''}
                      </span>
                      <span dir="ltr">-{money(totals.globalDiscountAmount)}</span>
                    </div>
                  )}
                  {form.taxRatePct > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475569' }}>
                      <span>{ui.taxLineLabel} ({form.taxRatePct}%)</span>
                      <span dir="ltr">{money(totals.taxAmount)}</span>
                    </div>
                  )}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      background: accent.hex,
                      color: '#ffffff',
                      padding: '0.45rem 0.65rem',
                      borderRadius: '0.25rem',
                      fontWeight: 800,
                      fontSize: '1.08em',
                      marginTop: '0.18rem',
                    }}
                  >
                    <span>{ui.totalEstimateLabel}</span>
                    <span dir="ltr">{money(totals.total)}</span>
                  </div>
                  {form.depositPct > 0 && (
                    <div
                      style={{
                        background: accent.tintHex,
                        border: '1px solid #cbd5e1',
                        borderRadius: '0.25rem',
                        padding: '0.4rem 0.65rem',
                        display: 'grid',
                        gap: '0.18rem',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, color: accent.hex }}>
                        <span>{ui.depositDueLabel} ({form.depositPct}%)</span>
                        <span dir="ltr">{money(totals.depositAmount)}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475569', fontSize: '0.92em' }}>
                        <span>{ui.balanceDueLabel}</span>
                        <span dir="ltr">{money(totals.balanceDue)}</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Optional Add-Ons Section */}
              {totals.optionalLines.length > 0 && (
                <div
                  style={{
                    border: `1px dashed ${accent.hex}`,
                    background: '#f8fafc',
                    borderRadius: '0.35rem',
                    padding: '0.7rem 0.8rem',
                    display: 'grid',
                    gap: '0.45rem',
                  }}
                >
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.35rem' }}>
                    <span style={{ fontSize: '0.76em', fontWeight: 800, color: accent.hex, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      {ui.optionalHeading}
                    </span>
                    <span className="fqpm-badge" style={{ background: accent.tintHex, color: accent.hex }}>
                      {ui.optionalBadge}
                    </span>
                  </div>
                  <div className="table-scroll">
                    <table>
                      <tbody>
                        {totals.optionalLines.map((line) => (
                          <tr key={line.item.id}>
                            <td>
                              <div style={{ fontWeight: 600, color: '#0f172a' }}>{line.item.title || '-'}</div>
                              {line.item.description.trim() && (
                                <div style={{ fontSize: '0.84em', color: '#64748b' }}>{line.item.description}</div>
                              )}
                            </td>
                            <td className="fqpm-num" dir="ltr" style={{ whiteSpace: 'nowrap' }}>
                              {line.item.quantity} {getUnitLabel(line.item.unit, ui)}
                            </td>
                            <td className="fqpm-num" dir="ltr" style={{ fontWeight: 700, color: '#0f172a' }}>
                              {money(line.net)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div style={{ fontSize: '0.84em', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.35rem', color: '#334155' }}>
                    <span>
                      {ui.optionalSubtotalLabel}: <strong dir="ltr">{money(totals.optionalSubtotal)}</strong> · {ui.optionalEstTaxLabel}: <strong dir="ltr">{money(totals.optionalTaxEstimate)}</strong>
                    </span>
                    <strong style={{ color: accent.hex }}>
                      {ui.totalWithOptionalLabel}: <span dir="ltr">{money(totals.totalIfAllOptionalAccepted)}</span>
                    </strong>
                  </div>
                </div>
              )}

              {/* Payment Milestones Preview */}
              {form.showMilestones && form.milestones.length > 0 && (
                <div>
                  <div style={{ fontSize: '0.76em', fontWeight: 800, color: accent.hex, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.28rem' }}>
                    {ui.milestonesHeading}
                  </div>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr style={{ background: '#f8fafc', color: '#475569' }}>
                          <th style={{ textAlign: 'start' }}>{ui.colMilestone}</th>
                          <th style={{ textAlign: 'start' }}>{ui.colTrigger}</th>
                          <th className="fqpm-num">{ui.colShare}</th>
                          <th className="fqpm-num">{ui.colAmount}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {totals.computedMilestones.map((cm) => (
                          <tr key={cm.milestone.id}>
                            <td style={{ fontWeight: 600, color: '#0f172a' }}>{cm.milestone.label || '-'}</td>
                            <td style={{ color: '#64748b' }}>{cm.milestone.dueTrigger || '-'}</td>
                            <td className="fqpm-num" dir="ltr">{cm.milestone.percentage}%</td>
                            <td className="fqpm-num" dir="ltr" style={{ fontWeight: 700, color: '#0f172a' }}>
                              {money(cm.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Exclusions & Terms */}
              {(form.scopeExclusions.trim() || form.termsNotes.trim()) && (
                <div style={{ display: 'grid', gap: '0.55rem', fontSize: '0.86em', color: '#334155' }}>
                  {form.scopeExclusions.trim() && (
                    <div>
                      <div style={{ fontSize: '0.84em', fontWeight: 800, color: accent.hex, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        {ui.exclusionsHeading}
                      </div>
                      <p style={{ margin: '0.15rem 0 0' }}>{form.scopeExclusions}</p>
                    </div>
                  )}
                  {form.termsNotes.trim() && (
                    <div>
                      <div style={{ fontSize: '0.84em', fontWeight: 800, color: accent.hex, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        {ui.termsHeading}
                      </div>
                      <p style={{ margin: '0.15rem 0 0' }}>{form.termsNotes}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Acceptance Signature Block */}
              {form.includeAcceptance && (
                <div style={{ borderTop: `1.5px solid ${accent.hex}`, paddingTop: '0.65rem', fontSize: '0.84em' }}>
                  <div style={{ fontWeight: 800, color: accent.hex, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    {ui.acceptanceHeading}
                  </div>
                  <p style={{ margin: '0.2rem 0 0', color: '#64748b', fontStyle: 'italic' }}>
                    {ui.acceptanceText}
                  </p>
                  <div className="fqpm-sig-grid">
                    <div>
                      <div className="fqpm-sig-line" />
                      <div style={{ color: '#64748b', fontSize: '0.88em', marginTop: '0.2rem' }}>{ui.clientSigLabel}</div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '0.6rem', marginTop: '0.45rem' }}>
                        <div>
                          <div style={{ borderBottom: '1px solid #cbd5e1', height: '1.35rem' }} />
                          <div style={{ color: '#64748b', fontSize: '0.82em', marginTop: '0.15rem' }}>{ui.clientNameLabel}</div>
                        </div>
                        <div>
                          <div style={{ borderBottom: '1px solid #cbd5e1', height: '1.35rem' }} />
                          <div style={{ color: '#64748b', fontSize: '0.82em', marginTop: '0.15rem' }}>{ui.clientDateLabel}</div>
                        </div>
                      </div>
                    </div>
                    <div>
                      <div className="fqpm-sig-line" />
                      <div style={{ color: '#64748b', fontSize: '0.88em', marginTop: '0.2rem' }}>{ui.studioSigLabel}</div>
                      <div style={{ marginTop: '0.45rem' }}>
                        <div style={{ borderBottom: '1px solid #cbd5e1', height: '1.35rem', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'flex-end', paddingBottom: '0.12rem' }}>
                          {form.senderName.trim() || form.studioName.trim()}
                        </div>
                        <div style={{ color: '#64748b', fontSize: '0.82em', marginTop: '0.15rem' }}>
                          {form.studioName.trim() || ui.previewPlaceholderStudio}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
