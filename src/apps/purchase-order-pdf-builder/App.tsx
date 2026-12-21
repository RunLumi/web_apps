import { useMemo, useRef, useState } from 'react';
import {
  IconAlertTriangle,
  IconArrowDown,
  IconArrowUp,
  IconCheck,
  IconDownload,
  IconFileText,
  IconFileTypePdf,
  IconInfoCircle,
  IconPlus,
  IconRefresh,
  IconTable,
  IconTrash,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { getLocale, type AppProps } from '../../lib/model';
import {
  addLineItem,
  buildItemsCsv,
  buildPlainTextSummary,
  computePoTotals,
  createBlankForm,
  createSampleForm,
  CURRENCY_CODES,
  formatMoney,
  formatQuantity,
  INCOTERM_IDS,
  MAX_ADDRESS_LENGTH,
  MAX_DESC_LENGTH,
  MAX_FIELD_LENGTH,
  MAX_LINE_ITEMS,
  MAX_NAME_LENGTH,
  MAX_NOTES_LENGTH,
  moveLineItem,
  PAPER_SIZE_IDS,
  PAYMENT_TERM_IDS,
  PRESET_IDS,
  removeLineItem,
  sanitizeOutputFilename,
  SHIPPING_METHOD_IDS,
  TERMS_PRESET_IDS,
  THEME_IDS,
  THEME_PALETTES,
  UNIT_IDS,
  validatePoForm,
  type CurrencyCode,
  type IncotermId,
  type PaperSizeId,
  type PartyInfo,
  type PaymentTermId,
  type PoForm,
  type PoLineItem,
  type PresetId,
  type ShippingMethodId,
  type TermsPresetId,
  type ThemeId,
  type UnitId,
  type ValidationIssue,
} from './po';
import { generatePurchaseOrderPdf } from './pdf';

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

function getPresetLabel(id: PresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'it_hardware':
      return ui.presetHardware;
    case 'packaging_supplies':
      return ui.presetPackaging;
    case 'creative_agency':
      return ui.presetAgency;
  }
}

function getThemeLabel(id: ThemeId, ui: Record<string, string>): string {
  switch (id) {
    case 'slate':
      return ui.themeSlate;
    case 'navy':
      return ui.themeNavy;
    case 'forest':
      return ui.themeForest;
    case 'charcoal':
      return ui.themeCharcoal;
  }
}

function getPaymentTermLabel(
  id: PaymentTermId,
  customText: string,
  ui: Record<string, string>,
): string {
  switch (id) {
    case 'net_15':
      return ui.termNet15;
    case 'net_30':
      return ui.termNet30;
    case 'net_60':
      return ui.termNet60;
    case 'due_on_receipt':
      return ui.termDueReceipt;
    case 'deposit_50_50':
      return ui.termDeposit5050;
    case 'custom':
      return customText.trim() || ui.termCustom;
  }
}

function getShippingMethodLabel(id: ShippingMethodId, ui: Record<string, string>): string {
  switch (id) {
    case 'ground':
      return ui.shipGround;
    case 'express':
      return ui.shipExpress;
    case 'freight':
      return ui.shipFreight;
    case 'pickup':
      return ui.shipPickup;
  }
}

function getTermsPresetLabel(id: TermsPresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'standard_goods':
      return ui.termsGoods;
    case 'custom_manufacturing':
      return ui.termsManufacturing;
    case 'services':
      return ui.termsServices;
  }
}

function getTermsPresetBody(id: TermsPresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'standard_goods':
      return ui.termsGoodsBody;
    case 'custom_manufacturing':
      return ui.termsManufacturingBody;
    case 'services':
      return ui.termsServicesBody;
  }
}

function getIssueMessage(issue: ValidationIssue, ui: Record<string, string>): string {
  const num = issue.itemIndex !== undefined ? issue.itemIndex + 1 : 0;
  switch (issue.code) {
    case 'po_number_required':
      return ui.errPoNumber;
    case 'issue_date_invalid':
      return ui.errIssueDate;
    case 'delivery_date_invalid':
      return ui.errDeliveryDate;
    case 'delivery_before_issue':
      return ui.errDeliveryBeforeIssue;
    case 'buyer_company_required':
      return ui.errBuyerCompany;
    case 'vendor_company_required':
      return ui.errVendorCompany;
    case 'no_line_items':
      return ui.errNoItems;
    case 'too_many_line_items':
      return ui.errTooManyItems;
    case 'item_desc_required':
      return formatTemplate(ui.errItemDesc, { num });
    case 'item_qty_invalid':
      return formatTemplate(ui.errItemQty, { num });
    case 'item_price_invalid':
      return formatTemplate(ui.errItemPrice, { num });
    case 'item_discount_invalid':
      return formatTemplate(ui.errItemDiscount, { num });
    case 'tax_rate_invalid':
      return ui.errTaxRate;
    case 'shipping_fee_invalid':
      return ui.errShippingFee;
    case 'other_fee_invalid':
      return ui.errOtherFee;
    case 'custom_terms_recommended':
      return ui.warnCustomTerms;
    case 'email_format_warning':
      return ui.warnEmailFormat;
  }
}

function PartyFields({
  idPrefix,
  heading,
  party,
  disabled,
  ui,
  onChange,
}: {
  idPrefix: string;
  heading: string;
  party: PartyInfo;
  disabled: boolean;
  ui: Record<string, string>;
  onChange: (key: keyof PartyInfo, value: string) => void;
}) {
  return (
    <div className="stack" style={{ gap: '0.5rem' }}>
      <span style={{ fontWeight: 700, fontSize: '0.88rem' }}>{heading}</span>
      <label htmlFor={`${idPrefix}-company`}>
        {ui.companyLabel}
        <input
          id={`${idPrefix}-company`}
          type="text"
          maxLength={MAX_NAME_LENGTH}
          value={party.company}
          placeholder={ui.companyPlaceholder}
          disabled={disabled}
          onChange={(e) => onChange('company', e.target.value)}
        />
      </label>
      <label htmlFor={`${idPrefix}-contact`}>
        {ui.contactLabel}
        <input
          id={`${idPrefix}-contact`}
          type="text"
          maxLength={MAX_NAME_LENGTH}
          value={party.contactName}
          placeholder={ui.contactPlaceholder}
          disabled={disabled}
          onChange={(e) => onChange('contactName', e.target.value)}
        />
      </label>
      <label htmlFor={`${idPrefix}-addr`}>
        {ui.addressLabel}
        <input
          id={`${idPrefix}-addr`}
          type="text"
          maxLength={MAX_ADDRESS_LENGTH}
          value={party.address}
          placeholder={ui.addressPlaceholder}
          disabled={disabled}
          onChange={(e) => onChange('address', e.target.value)}
        />
      </label>
      <label htmlFor={`${idPrefix}-csz`}>
        {ui.cityStateZipLabel}
        <input
          id={`${idPrefix}-csz`}
          type="text"
          maxLength={MAX_ADDRESS_LENGTH}
          value={party.cityStateZip}
          placeholder={ui.cityStateZipPlaceholder}
          disabled={disabled}
          onChange={(e) => onChange('cityStateZip', e.target.value)}
        />
      </label>
      <div className="pair">
        <label htmlFor={`${idPrefix}-phone`}>
          {ui.phoneLabel}
          <input
            id={`${idPrefix}-phone`}
            type="tel"
            maxLength={MAX_FIELD_LENGTH}
            value={party.phone}
            placeholder={ui.phonePlaceholder}
            disabled={disabled}
            onChange={(e) => onChange('phone', e.target.value)}
          />
        </label>
        <label htmlFor={`${idPrefix}-email`}>
          {ui.emailLabel}
          <input
            id={`${idPrefix}-email`}
            type="email"
            maxLength={MAX_FIELD_LENGTH}
            value={party.email}
            placeholder={ui.emailPlaceholder}
            disabled={disabled}
            onChange={(e) => onChange('email', e.target.value)}
          />
        </label>
      </div>
      <label htmlFor={`${idPrefix}-taxid`}>
        {ui.taxIdLabel}
        <input
          id={`${idPrefix}-taxid`}
          type="text"
          maxLength={MAX_FIELD_LENGTH}
          value={party.taxId}
          placeholder={ui.taxIdPlaceholder}
          disabled={disabled}
          onChange={(e) => onChange('taxId', e.target.value)}
        />
      </label>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<PoForm>(() => createSampleForm('it_hardware'));
  const [activePreset, setActivePreset] = useState<PresetId | null>('it_hardware');
  const [exporting, setExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const rowCounterRef = useRef(10);

  const unitLabels: Record<UnitId, string> = useMemo(
    () => ({
      ea: ui.unitEa,
      box: ui.unitBox,
      pack: ui.unitPack,
      hr: ui.unitHr,
      kg: ui.unitKg,
      set: ui.unitSet,
    }),
    [ui.unitEa, ui.unitBox, ui.unitPack, ui.unitHr, ui.unitKg, ui.unitSet],
  );

  const totals = useMemo(() => computePoTotals(form), [form]);
  const issues = useMemo(() => validatePoForm(form), [form]);
  const errors = useMemo(() => issues.filter((i) => i.severity === 'error'), [issues]);
  const warnings = useMemo(() => issues.filter((i) => i.severity === 'warning'), [issues]);

  const palette = THEME_PALETTES[form.theme];
  const paymentTermsText = getPaymentTermLabel(form.paymentTerms, form.customPaymentTerms, ui);
  const shippingMethodText = getShippingMethodLabel(form.shippingMethod, ui);
  const termsPresetBody = getTermsPresetBody(form.termsPreset, ui);
  const activeTermsText = form.customTerms.trim() || termsPresetBody;

  const pdfFilename = useMemo(() => sanitizeOutputFilename(form.poNumber, 'pdf'), [form.poNumber]);
  const csvFilename = useMemo(() => sanitizeOutputFilename(form.poNumber, 'csv'), [form.poNumber]);

  const sizeUnits = useMemo(
    () => ({ b: ui.unitBytes, kb: ui.unitKb, mb: ui.unitMb }),
    [ui.unitBytes, ui.unitKb, ui.unitMb],
  );

  const plainSummary = useMemo(
    () =>
      buildPlainTextSummary(form, totals, paymentTermsText, shippingMethodText, unitLabels, {
        docTitle: ui.docTitle,
        poNumberLabel: ui.poNumberLabel,
        issueDateLabel: ui.issueDateLabel,
        deliveryDateLabel: ui.deliveryDateLabel,
        paymentTermsLabel: ui.paymentTermsLabel,
        shippingMethodLabel: ui.shippingMethodLabel,
        incotermsLabel: ui.incotermsLabel,
        buyerHeading: ui.buyerHeading,
        vendorHeading: ui.vendorHeading,
        shipToHeading: ui.shipToHeading,
        sameAsBillTo: ui.sameAsBillToShort,
        itemsHeading: ui.sectionItems,
        skuLabel: ui.colSku,
        qtyLabel: ui.colQty,
        unitPriceLabel: ui.colUnitPrice,
        discountLabel: ui.colDiscount,
        taxableBadge: ui.colTax,
        subtotalLabel: ui.subtotalLabel,
        discountTotalLabel: ui.discountTotalLabel,
        taxLabel: ui.taxLabel,
        shippingFeeLabel: ui.shippingFeeLabel,
        otherFeeLabel: ui.otherFeeLabel,
        grandTotalLabel: ui.grandTotalLabel,
        notesHeading: ui.vendorNotesLabel,
        deliveryNotesHeading: ui.deliveryNotesLabel,
        approvalsHeading: ui.sectionApprovals,
        requestedByLabel: ui.requestedByLabel,
        approvedByLabel: ui.approvedByLabel,
        notProvided: ui.notProvided,
      }),
    [form, totals, paymentTermsText, shippingMethodText, unitLabels, ui],
  );

  function clearFeedback() {
    setErrorMsg('');
    setSuccessMsg('');
  }

  function updateField<K extends keyof PoForm>(key: K, value: PoForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    clearFeedback();
  }

  function updateParty(role: 'buyer' | 'vendor' | 'shipTo', key: keyof PartyInfo, value: string) {
    setForm((prev) => ({
      ...prev,
      [role]: { ...prev[role], [key]: value },
    }));
    clearFeedback();
  }

  function updateItem<K extends keyof PoLineItem>(id: string, key: K, value: PoLineItem[K]) {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === id ? { ...item, [key]: value } : item)),
    }));
    clearFeedback();
  }

  function handleLoadPreset(preset: PresetId) {
    setForm(createSampleForm(preset));
    setActivePreset(preset);
    clearFeedback();
  }

  function handleResetBlank() {
    setForm(createBlankForm());
    setActivePreset(null);
    clearFeedback();
  }

  function handleAddRow() {
    rowCounterRef.current += 1;
    const newId = `row-${rowCounterRef.current}`;
    setForm((prev) => ({ ...prev, items: addLineItem(prev.items, newId) }));
    clearFeedback();
  }

  function handleRemoveRow(id: string) {
    setForm((prev) => ({ ...prev, items: removeLineItem(prev.items, id) }));
    clearFeedback();
  }

  function handleMoveRow(index: number, direction: 'up' | 'down') {
    setForm((prev) => ({ ...prev, items: moveLineItem(prev.items, index, direction) }));
    clearFeedback();
  }

  function handleExportCsv() {
    clearFeedback();
    const csv = buildItemsCsv(
      form,
      totals,
      {
        poNumber: ui.poNumberLabel,
        sku: ui.colSku,
        description: ui.colDescription,
        unit: ui.colUnit,
        quantity: ui.colQty,
        unitPrice: ui.colUnitPrice,
        discountPct: ui.colDiscount,
        taxable: ui.colTax,
        lineTotal: ui.colAmount,
        currency: ui.currencyLabel,
        yes: ui.csvYes,
        no: ui.csvNo,
      },
      unitLabels,
    );
    triggerBlobDownload(csv, csvFilename, 'text/csv;charset=utf-8');
    setSuccessMsg(
      formatTemplate(ui.csvSuccess, { filename: csvFilename, count: form.items.length }),
    );
  }

  async function handleExportPdf() {
    clearFeedback();
    if (errors.length > 0) {
      setErrorMsg(ui.fixErrorsNotice);
      return;
    }

    setExporting(true);
    try {
      const result = await generatePurchaseOrderPdf(
        form,
        totals,
        paymentTermsText,
        shippingMethodText,
        activeTermsText,
        unitLabels,
        {
          docTitle: ui.docTitle,
          poNumberLabel: ui.poNumberLabel,
          issueDateLabel: ui.issueDateLabel,
          deliveryDateLabel: ui.deliveryDateLabel,
          paymentTermsLabel: ui.paymentTermsLabel,
          shippingMethodLabel: ui.shippingMethodLabel,
          incotermsLabel: ui.incotermsLabel,
          currencyLabel: ui.currencyLabel,
          departmentLabel: ui.departmentLabel,
          buyerHeading: ui.buyerHeading,
          vendorHeading: ui.vendorHeading,
          shipToHeading: ui.shipToHeading,
          sameAsBillTo: ui.sameAsBillToShort,
          attnLabel: ui.attnLabel,
          taxIdLabel: ui.taxIdLabel,
          colSku: ui.colSku,
          colDescription: ui.colDescription,
          colQty: ui.colQty,
          colUnit: ui.colUnit,
          colUnitPrice: ui.colUnitPrice,
          colDiscount: ui.colDiscount,
          colTax: ui.colTax,
          colAmount: ui.colAmount,
          taxYes: ui.taxYes,
          taxNo: ui.taxNo,
          subtotalLabel: ui.subtotalLabel,
          discountTotalLabel: ui.discountTotalLabel,
          taxableSubtotalLabel: ui.taxableSubtotalLabel,
          taxLabel: ui.taxLabel,
          shippingFeeLabel: ui.shippingFeeLabel,
          otherFeeLabel: ui.otherFeeLabel,
          grandTotalLabel: ui.grandTotalLabel,
          notesHeading: ui.vendorNotesLabel,
          deliveryNotesHeading: ui.deliveryNotesLabel,
          termsHeading: ui.termsPresetLabel,
          approvalsHeading: ui.sectionApprovals,
          requestedByLabel: ui.requestedByLabel,
          approvedByLabel: ui.approvedByLabel,
          authorizedSigLabel: ui.authorizedSigLabel,
          signatureDateLabel: ui.signatureDateLabel,
          footerNote: ui.pdfFooterNote,
          pageLabel: ui.pdfPageIndicator,
          notProvided: ui.notProvided,
          continuedLabel: ui.continuedLabel,
        },
      );

      triggerBlobDownload(result.bytes.slice(), pdfFilename, 'application/pdf');
      setSuccessMsg(
        formatTemplate(ui.pdfSuccess, {
          filename: pdfFilename,
          pages: result.pageCount,
          size: formatFileSize(result.bytes.byteLength, lang, sizeUnits),
        }),
      );
    } catch {
      setErrorMsg(ui.pdfError);
    } finally {
      setExporting(false);
    }
  }

  const pfx = 'po';
  const money = (v: number) => formatMoney(v, form.currency, false);

  return (
    <div className="split">
      {/* LEFT COLUMN — PROCUREMENT EDITOR */}
      <div className="stack">
        {/* 1. Industry Presets & Theme */}
        <section className="panel stack" aria-label={ui.sectionPresets}>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong>{ui.sectionPresets}</strong>
            <button
              type="button"
              className="btn"
              disabled={exporting}
              onClick={handleResetBlank}
              style={{ fontSize: '0.8rem', padding: '0.3rem 0.6rem' }}
            >
              <IconRefresh size={15} aria-hidden />
              {ui.resetBlank}
            </button>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            {PRESET_IDS.map((preset) => {
              const active = activePreset === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  aria-pressed={active}
                  disabled={exporting}
                  onClick={() => handleLoadPreset(preset)}
                  style={{ fontSize: '0.82rem', padding: '0.35rem 0.65rem' }}
                >
                  <IconFileText size={15} aria-hidden />
                  {getPresetLabel(preset, ui)}
                </button>
              );
            })}
          </div>

          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta" style={{ margin: 0, fontWeight: 600 }}>
              {ui.themeLabel}
            </span>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              {THEME_IDS.map((tId) => {
                const pal = THEME_PALETTES[tId];
                const active = form.theme === tId;
                return (
                  <button
                    key={tId}
                    type="button"
                    className={active ? 'btn primary' : 'btn'}
                    aria-pressed={active}
                    disabled={exporting}
                    onClick={() => updateField('theme', tId)}
                    style={{
                      fontSize: '0.8rem',
                      padding: '0.3rem 0.6rem',
                      gap: '0.4rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                    }}
                  >
                    <span
                      aria-hidden
                      style={{
                        width: '10px',
                        height: '10px',
                        borderRadius: '999px',
                        background: pal.accentHex,
                        border: '1px solid rgba(255,255,255,0.65)',
                        flexShrink: 0,
                      }}
                    />
                    {getThemeLabel(tId, ui)}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* 2. PO Metadata */}
        <section className="panel stack" aria-label={ui.sectionMetadata}>
          <strong>{ui.sectionMetadata}</strong>

          <div className="pair">
            <label htmlFor={`${pfx}-number`}>
              {ui.poNumberLabel}
              <input
                id={`${pfx}-number`}
                type="text"
                maxLength={MAX_FIELD_LENGTH}
                value={form.poNumber}
                placeholder={ui.poNumberPlaceholder}
                disabled={exporting}
                onChange={(e) => updateField('poNumber', e.target.value)}
              />
            </label>
            <label htmlFor={`${pfx}-dept`}>
              {ui.departmentLabel}
              <input
                id={`${pfx}-dept`}
                type="text"
                maxLength={MAX_FIELD_LENGTH}
                value={form.department}
                placeholder={ui.departmentPlaceholder}
                disabled={exporting}
                onChange={(e) => updateField('department', e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label htmlFor={`${pfx}-issue-date`}>
              {ui.issueDateLabel}
              <input
                id={`${pfx}-issue-date`}
                type="date"
                value={form.issueDate}
                disabled={exporting}
                onChange={(e) => updateField('issueDate', e.target.value)}
              />
            </label>
            <label htmlFor={`${pfx}-delivery-date`}>
              {ui.deliveryDateLabel}
              <input
                id={`${pfx}-delivery-date`}
                type="date"
                value={form.deliveryDate}
                disabled={exporting}
                onChange={(e) => updateField('deliveryDate', e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label htmlFor={`${pfx}-terms`}>
              {ui.paymentTermsLabel}
              <select
                id={`${pfx}-terms`}
                value={form.paymentTerms}
                disabled={exporting}
                onChange={(e) => updateField('paymentTerms', e.target.value as PaymentTermId)}
              >
                {PAYMENT_TERM_IDS.map((term) => (
                  <option key={term} value={term}>
                    {getPaymentTermLabel(term, '', ui)}
                  </option>
                ))}
              </select>
            </label>
            <label htmlFor={`${pfx}-currency`}>
              {ui.currencyLabel}
              <select
                id={`${pfx}-currency`}
                value={form.currency}
                disabled={exporting}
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

          {form.paymentTerms === 'custom' && (
            <label htmlFor={`${pfx}-custom-pay`}>
              {ui.customTermsLabel}
              <input
                id={`${pfx}-custom-pay`}
                type="text"
                maxLength={MAX_FIELD_LENGTH}
                value={form.customPaymentTerms}
                placeholder={ui.customTermsPlaceholder}
                disabled={exporting}
                onChange={(e) => updateField('customPaymentTerms', e.target.value)}
              />
            </label>
          )}

          <div className="pair">
            <label htmlFor={`${pfx}-paper`}>
              {ui.paperSizeLabel}
              <select
                id={`${pfx}-paper`}
                value={form.paperSize}
                disabled={exporting}
                onChange={(e) => updateField('paperSize', e.target.value as PaperSizeId)}
              >
                {PAPER_SIZE_IDS.map((ps) => (
                  <option key={ps} value={ps}>
                    {ps === 'letter' ? ui.paperLetter : ui.paperA4}
                  </option>
                ))}
              </select>
            </label>
            <label htmlFor={`${pfx}-ship-method`}>
              {ui.shippingMethodLabel}
              <select
                id={`${pfx}-ship-method`}
                value={form.shippingMethod}
                disabled={exporting}
                onChange={(e) => updateField('shippingMethod', e.target.value as ShippingMethodId)}
              >
                {SHIPPING_METHOD_IDS.map((sm) => (
                  <option key={sm} value={sm}>
                    {getShippingMethodLabel(sm, ui)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label htmlFor={`${pfx}-incoterms`}>
            {ui.incotermsLabel}
            <select
              id={`${pfx}-incoterms`}
              value={form.incoterms}
              disabled={exporting}
              onChange={(e) => updateField('incoterms', e.target.value as IncotermId)}
            >
              {INCOTERM_IDS.map((inc) => (
                <option key={inc} value={inc}>
                  {inc === 'none' ? ui.incoNone : inc}
                </option>
              ))}
            </select>
          </label>
        </section>

        {/* 3. Vendor, Buyer & Ship-To */}
        <section className="panel stack" aria-label={ui.sectionParties}>
          <strong>{ui.sectionParties}</strong>

          <div className="pair" style={{ alignItems: 'start' }}>
            <PartyFields
              idPrefix={`${pfx}-vendor`}
              heading={ui.vendorHeading}
              party={form.vendor}
              disabled={exporting}
              ui={ui}
              onChange={(k, v) => updateParty('vendor', k, v)}
            />
            <PartyFields
              idPrefix={`${pfx}-buyer`}
              heading={ui.buyerHeading}
              party={form.buyer}
              disabled={exporting}
              ui={ui}
              onChange={(k, v) => updateParty('buyer', k, v)}
            />
          </div>

          <div
            className="stack"
            style={{
              gap: '0.5rem',
              paddingTop: '0.6rem',
              borderTop: '1px solid var(--border, #e2e8f0)',
            }}
          >
            <label
              htmlFor={`${pfx}-same-shipto`}
              className="row"
              style={{ justifyContent: 'flex-start', gap: '0.5rem', cursor: 'pointer' }}
            >
              <input
                id={`${pfx}-same-shipto`}
                type="checkbox"
                checked={form.shipToSameAsBillTo}
                disabled={exporting}
                onChange={(e) => updateField('shipToSameAsBillTo', e.target.checked)}
                style={{ width: 'auto' }}
              />
              <span>{ui.sameAsBillToLabel}</span>
            </label>

            {!form.shipToSameAsBillTo && (
              <PartyFields
                idPrefix={`${pfx}-shipto`}
                heading={ui.shipToHeading}
                party={form.shipTo}
                disabled={exporting}
                ui={ui}
                onChange={(k, v) => updateParty('shipTo', k, v)}
              />
            )}
          </div>
        </section>

        {/* 4. Dynamic Line Items */}
        <section className="panel stack" aria-label={ui.sectionItems}>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong>
              {ui.sectionItems} ({form.items.length})
            </strong>
            <button
              type="button"
              className="btn"
              disabled={exporting || form.items.length >= MAX_LINE_ITEMS}
              onClick={handleAddRow}
              style={{ fontSize: '0.82rem', padding: '0.32rem 0.65rem' }}
            >
              <IconPlus size={15} aria-hidden />
              {ui.addItem}
            </button>
          </div>

          <div className="stack" style={{ gap: '0.65rem' }}>
            {form.items.map((item, idx) => {
              const computed = totals.lines[idx];
              return (
                <div
                  key={item.id}
                  className="stack"
                  style={{
                    gap: '0.45rem',
                    padding: '0.65rem',
                    borderRadius: '8px',
                    border: '1px solid var(--border, #cbd5e1)',
                    background: 'var(--bg-soft, #f8fafc)',
                  }}
                >
                  <div className="row" style={{ gap: '0.4rem', flexWrap: 'wrap' }}>
                    <span className="meta" style={{ margin: 0, fontWeight: 700 }}>
                      {formatTemplate(ui.itemRowLabel, { num: idx + 1 })}
                    </span>
                    <div className="actions" style={{ gap: '0.25rem' }}>
                      <button
                        type="button"
                        className="btn"
                        aria-label={ui.moveUp}
                        title={ui.moveUp}
                        disabled={exporting || idx === 0}
                        onClick={() => handleMoveRow(idx, 'up')}
                        style={{ padding: '0.22rem 0.4rem' }}
                      >
                        <IconArrowUp size={14} aria-hidden />
                      </button>
                      <button
                        type="button"
                        className="btn"
                        aria-label={ui.moveDown}
                        title={ui.moveDown}
                        disabled={exporting || idx === form.items.length - 1}
                        onClick={() => handleMoveRow(idx, 'down')}
                        style={{ padding: '0.22rem 0.4rem' }}
                      >
                        <IconArrowDown size={14} aria-hidden />
                      </button>
                      <button
                        type="button"
                        className="btn"
                        aria-label={ui.removeRow}
                        title={ui.removeRow}
                        disabled={exporting || form.items.length <= 1}
                        onClick={() => handleRemoveRow(item.id)}
                        style={{ padding: '0.22rem 0.4rem' }}
                      >
                        <IconTrash size={14} aria-hidden />
                      </button>
                    </div>
                  </div>

                  <div className="pair">
                    <label htmlFor={`${pfx}-sku-${item.id}`}>
                      {ui.colSku}
                      <input
                        id={`${pfx}-sku-${item.id}`}
                        type="text"
                        maxLength={40}
                        value={item.sku}
                        placeholder={ui.skuPlaceholder}
                        disabled={exporting}
                        onChange={(e) => updateItem(item.id, 'sku', e.target.value)}
                      />
                    </label>
                    <label htmlFor={`${pfx}-unit-${item.id}`}>
                      {ui.colUnit}
                      <select
                        id={`${pfx}-unit-${item.id}`}
                        value={item.unit}
                        disabled={exporting}
                        onChange={(e) => updateItem(item.id, 'unit', e.target.value as UnitId)}
                      >
                        {UNIT_IDS.map((u) => (
                          <option key={u} value={u}>
                            {unitLabels[u]}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label htmlFor={`${pfx}-desc-${item.id}`}>
                    {ui.colDescription}
                    <input
                      id={`${pfx}-desc-${item.id}`}
                      type="text"
                      maxLength={MAX_DESC_LENGTH}
                      value={item.description}
                      placeholder={ui.descPlaceholder}
                      disabled={exporting}
                      onChange={(e) => updateItem(item.id, 'description', e.target.value)}
                    />
                  </label>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(92px, 1fr))',
                      gap: '0.45rem',
                      alignItems: 'end',
                    }}
                  >
                    <label htmlFor={`${pfx}-qty-${item.id}`}>
                      {ui.colQty}
                      <input
                        id={`${pfx}-qty-${item.id}`}
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="any"
                        value={item.quantity}
                        disabled={exporting}
                        onChange={(e) => updateItem(item.id, 'quantity', e.target.value)}
                      />
                    </label>
                    <label htmlFor={`${pfx}-price-${item.id}`}>
                      {ui.colUnitPrice}
                      <input
                        id={`${pfx}-price-${item.id}`}
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="0.01"
                        value={item.unitPrice}
                        disabled={exporting}
                        onChange={(e) => updateItem(item.id, 'unitPrice', e.target.value)}
                      />
                    </label>
                    <label htmlFor={`${pfx}-disc-${item.id}`}>
                      {ui.colDiscount}
                      <input
                        id={`${pfx}-disc-${item.id}`}
                        type="number"
                        inputMode="decimal"
                        min="0"
                        max="100"
                        step="0.1"
                        value={item.discountPct}
                        disabled={exporting}
                        onChange={(e) => updateItem(item.id, 'discountPct', e.target.value)}
                      />
                    </label>
                  </div>

                  <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                    <label
                      htmlFor={`${pfx}-taxable-${item.id}`}
                      className="row"
                      style={{
                        justifyContent: 'flex-start',
                        gap: '0.4rem',
                        cursor: 'pointer',
                        fontSize: '0.84rem',
                      }}
                    >
                      <input
                        id={`${pfx}-taxable-${item.id}`}
                        type="checkbox"
                        checked={item.taxable}
                        aria-label={ui.taxableAria}
                        disabled={exporting}
                        onChange={(e) => updateItem(item.id, 'taxable', e.target.checked)}
                        style={{ width: 'auto' }}
                      />
                      <span>{ui.taxableAria}</span>
                    </label>
                    <strong dir="ltr" style={{ fontSize: '0.9rem' }}>
                      {money(computed ? computed.net : 0)}
                    </strong>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 5. Tax, Shipping & Other Fees */}
        <section className="panel stack" aria-label={ui.sectionTotals}>
          <strong>{ui.sectionTotals}</strong>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
              gap: '0.55rem',
            }}
          >
            <label htmlFor={`${pfx}-tax-rate`}>
              {ui.taxRateLabel}
              <input
                id={`${pfx}-tax-rate`}
                type="number"
                inputMode="decimal"
                min="0"
                max="100"
                step="0.01"
                value={form.taxRatePct}
                disabled={exporting}
                onChange={(e) => updateField('taxRatePct', e.target.value)}
              />
            </label>
            <label htmlFor={`${pfx}-ship-fee`}>
              {ui.shippingFeeLabel}
              <input
                id={`${pfx}-ship-fee`}
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={form.shippingFee}
                disabled={exporting}
                onChange={(e) => updateField('shippingFee', e.target.value)}
              />
            </label>
            <label htmlFor={`${pfx}-other-fee`}>
              {ui.otherFeeLabel}
              <input
                id={`${pfx}-other-fee`}
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={form.otherFee}
                disabled={exporting}
                onChange={(e) => updateField('otherFee', e.target.value)}
              />
            </label>
          </div>
        </section>

        {/* 6. Approvals, Notes & Terms */}
        <section className="panel stack" aria-label={ui.sectionApprovals}>
          <strong>{ui.sectionApprovals}</strong>
          <div className="pair">
            <label htmlFor={`${pfx}-req-by`}>
              {ui.requestedByLabel}
              <input
                id={`${pfx}-req-by`}
                type="text"
                maxLength={MAX_NAME_LENGTH}
                value={form.requestedBy}
                placeholder={ui.requestedByPlaceholder}
                disabled={exporting}
                onChange={(e) => updateField('requestedBy', e.target.value)}
              />
            </label>
            <label htmlFor={`${pfx}-app-by`}>
              {ui.approvedByLabel}
              <input
                id={`${pfx}-app-by`}
                type="text"
                maxLength={MAX_NAME_LENGTH}
                value={form.approvedBy}
                placeholder={ui.approvedByPlaceholder}
                disabled={exporting}
                onChange={(e) => updateField('approvedBy', e.target.value)}
              />
            </label>
          </div>

          <label htmlFor={`${pfx}-vendor-notes`}>
            {ui.vendorNotesLabel}
            <textarea
              id={`${pfx}-vendor-notes`}
              rows={2}
              maxLength={MAX_NOTES_LENGTH}
              value={form.vendorNotes}
              placeholder={ui.vendorNotesPlaceholder}
              disabled={exporting}
              onChange={(e) => updateField('vendorNotes', e.target.value)}
            />
          </label>

          <label htmlFor={`${pfx}-delivery-notes`}>
            {ui.deliveryNotesLabel}
            <textarea
              id={`${pfx}-delivery-notes`}
              rows={2}
              maxLength={MAX_NOTES_LENGTH}
              value={form.deliveryInstructions}
              placeholder={ui.deliveryNotesPlaceholder}
              disabled={exporting}
              onChange={(e) => updateField('deliveryInstructions', e.target.value)}
            />
          </label>

          <label htmlFor={`${pfx}-terms-preset`}>
            {ui.termsPresetLabel}
            <select
              id={`${pfx}-terms-preset`}
              value={form.termsPreset}
              disabled={exporting}
              onChange={(e) => updateField('termsPreset', e.target.value as TermsPresetId)}
            >
              {TERMS_PRESET_IDS.map((tp) => (
                <option key={tp} value={tp}>
                  {getTermsPresetLabel(tp, ui)}
                </option>
              ))}
            </select>
          </label>

          <label htmlFor={`${pfx}-terms-custom`}>
            {ui.customTermsBodyLabel}
            <textarea
              id={`${pfx}-terms-custom`}
              rows={3}
              maxLength={MAX_NOTES_LENGTH}
              value={form.customTerms}
              placeholder={termsPresetBody}
              disabled={exporting}
              onChange={(e) => updateField('customTerms', e.target.value)}
            />
          </label>
        </section>
      </div>

      {/* RIGHT COLUMN — STATS, EXPORT ACTIONS & LIVE PAPER PREVIEW */}
      <div className="stack">
        {/* Summary Stats */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
            gap: '0.55rem',
          }}
        >
          <div className="stat">
            <span>{ui.statGrandTotal}</span>
            <strong dir="ltr">{money(totals.grandTotal)}</strong>
          </div>
          <div className="stat">
            <span>{ui.statLines}</span>
            <strong dir="ltr">{totals.lineCount}</strong>
          </div>
          <div className="stat">
            <span>{ui.statUnits}</span>
            <strong dir="ltr">{formatQuantity(totals.totalUnits)}</strong>
          </div>
          <div className="stat">
            <span>{ui.statStatus}</span>
            <strong style={{ fontSize: '0.92rem' }}>
              {errors.length === 0
                ? ui.statusReady
                : formatTemplate(ui.statusIssues, { count: errors.length })}
            </strong>
          </div>
        </div>

        {/* Validation Alerts */}
        {errors.length > 0 && (
          <div className="panel stack" role="alert" style={{ gap: '0.35rem', borderColor: '#dc2626' }}>
            {errors.slice(0, 6).map((issue, idx) => (
              <div
                key={`${issue.code}-${issue.itemIndex ?? 'g'}-${idx}`}
                className="row"
                style={{ justifyContent: 'flex-start', gap: '0.45rem', color: '#b91c1c' }}
              >
                <IconAlertTriangle size={16} aria-hidden style={{ flexShrink: 0 }} />
                <span style={{ fontSize: '0.84rem' }}>{getIssueMessage(issue, ui)}</span>
              </div>
            ))}
          </div>
        )}

        {warnings.length > 0 && errors.length === 0 && (
          <div className="panel stack" style={{ gap: '0.3rem' }}>
            {warnings.map((issue, idx) => (
              <div
                key={`${issue.code}-${idx}`}
                className="row"
                style={{ justifyContent: 'flex-start', gap: '0.45rem' }}
              >
                <IconInfoCircle size={15} aria-hidden style={{ flexShrink: 0 }} />
                <span className="meta" style={{ margin: 0, fontSize: '0.82rem' }}>
                  {getIssueMessage(issue, ui)}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Export Actions */}
        <section className="panel stack" style={{ gap: '0.55rem' }}>
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn primary"
              disabled={exporting || errors.length > 0}
              onClick={handleExportPdf}
            >
              <IconFileTypePdf size={18} aria-hidden />
              {exporting ? ui.generatingPdf : ui.downloadPdf}
            </button>
            <button
              type="button"
              className="btn"
              disabled={exporting || form.items.length === 0}
              onClick={handleExportCsv}
            >
              <IconTable size={18} aria-hidden />
              {ui.downloadCsv}
            </button>
            <Copy text={plainSummary} common={common}>
              {ui.copySummary}
            </Copy>
          </div>

          <p className="meta" style={{ margin: 0, fontSize: '0.78rem' }}>
            {ui.winAnsiNotice}
          </p>

          {errorMsg && (
            <div
              role="alert"
              className="row"
              style={{ justifyContent: 'flex-start', gap: '0.4rem', color: '#b91c1c' }}
            >
              <IconAlertTriangle size={16} aria-hidden />
              <span style={{ fontSize: '0.84rem' }}>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="row"
              style={{ justifyContent: 'flex-start', gap: '0.4rem', color: '#15803d' }}
            >
              <IconCheck size={16} aria-hidden />
              <span style={{ fontSize: '0.84rem' }}>{successMsg}</span>
            </div>
          )}

          <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            <span className="meta" style={{ margin: 0, fontSize: '0.76rem' }}>
              <IconDownload size={13} aria-hidden style={{ verticalAlign: 'text-bottom' }} />{' '}
              <code dir="ltr">{pdfFilename}</code>
            </span>
          </div>
        </section>

        {/* Live Paper Preview */}
        <section className="panel stack" aria-label={ui.previewHeading} style={{ gap: '0.55rem' }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            <strong>{ui.previewHeading}</strong>
            <span className="meta" style={{ margin: 0, fontSize: '0.78rem' }}>
              {form.paperSize === 'letter' ? ui.paperLetter : ui.paperA4}
            </span>
          </div>

          <div
            style={{
              background: '#ffffff',
              color: '#18181b',
              border: `1px solid ${palette.borderHex}`,
              borderTop: `6px solid ${palette.accentHex}`,
              borderRadius: '6px',
              padding: 'clamp(0.85rem, 2.2vw, 1.5rem)',
              boxShadow: '0 6px 24px rgba(15, 23, 42, 0.08)',
              fontSize: '0.78rem',
              lineHeight: 1.4,
            }}
          >
            {/* Masthead */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                gap: '0.75rem',
                paddingBottom: '0.75rem',
                borderBottom: `1px solid ${palette.borderHex}`,
              }}
            >
              <div style={{ minWidth: '160px', flex: '1 1 200px' }}>
                <div
                  style={{
                    fontSize: '1.18rem',
                    fontWeight: 800,
                    letterSpacing: '0.03em',
                    color: palette.accentDarkHex,
                    textTransform: 'uppercase',
                  }}
                >
                  {ui.docTitle}
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.88rem', marginTop: '0.18rem' }}>
                  {form.buyer.company.trim() || ui.notProvided}
                </div>
                {form.department.trim() && (
                  <div style={{ color: '#64748b', fontSize: '0.74rem' }}>
                    {ui.departmentLabel}: {form.department.trim()}
                  </div>
                )}
              </div>

              <div
                style={{
                  background: palette.tintHex,
                  border: `1px solid ${palette.borderHex}`,
                  borderRadius: '4px',
                  padding: '0.45rem 0.65rem',
                  minWidth: '190px',
                  flex: '0 1 230px',
                  fontSize: '0.73rem',
                }}
              >
                <div className="row" style={{ gap: '0.5rem' }}>
                  <span style={{ color: '#64748b', fontWeight: 600 }}>{ui.poNumberLabel}</span>
                  <strong dir="ltr" style={{ color: palette.accentDarkHex }}>
                    {form.poNumber.trim() || ui.notProvided}
                  </strong>
                </div>
                <div className="row" style={{ gap: '0.5rem' }}>
                  <span style={{ color: '#64748b', fontWeight: 600 }}>{ui.issueDateLabel}</span>
                  <span dir="ltr">{form.issueDate.trim() || ui.notProvided}</span>
                </div>
                {form.deliveryDate.trim() && (
                  <div className="row" style={{ gap: '0.5rem' }}>
                    <span style={{ color: '#64748b', fontWeight: 600 }}>{ui.deliveryDateLabel}</span>
                    <span dir="ltr">{form.deliveryDate.trim()}</span>
                  </div>
                )}
                <div className="row" style={{ gap: '0.5rem' }}>
                  <span style={{ color: '#64748b', fontWeight: 600 }}>{ui.paymentTermsLabel}</span>
                  <span>{paymentTermsText}</span>
                </div>
                <div className="row" style={{ gap: '0.5rem' }}>
                  <span style={{ color: '#64748b', fontWeight: 600 }}>{ui.shippingMethodLabel}</span>
                  <span>
                    {form.incoterms !== 'none'
                      ? `${shippingMethodText} (${form.incoterms})`
                      : shippingMethodText}
                  </span>
                </div>
              </div>
            </div>

            {/* 3-Party Grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
                gap: '0.55rem',
                marginTop: '0.75rem',
              }}
            >
              {[
                { heading: ui.vendorHeading, party: form.vendor, same: false },
                { heading: ui.buyerHeading, party: form.buyer, same: false },
                { heading: ui.shipToHeading, party: form.shipTo, same: form.shipToSameAsBillTo },
              ].map((block) => (
                <div
                  key={block.heading}
                  style={{
                    border: `1px solid ${palette.borderHex}`,
                    borderRadius: '4px',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      background: palette.tintHex,
                      borderBottom: `1px solid ${palette.borderHex}`,
                      padding: '0.2rem 0.45rem',
                      fontSize: '0.66rem',
                      fontWeight: 800,
                      letterSpacing: '0.04em',
                      color: palette.accentHex,
                      textTransform: 'uppercase',
                    }}
                  >
                    {block.heading}
                  </div>
                  <div style={{ padding: '0.4rem 0.45rem', fontSize: '0.72rem' }}>
                    {block.same ? (
                      <span style={{ color: '#64748b', fontStyle: 'italic' }}>
                        {ui.sameAsBillToShort}
                      </span>
                    ) : (
                      <>
                        <div style={{ fontWeight: 700 }}>
                          {block.party.company.trim() || ui.notProvided}
                        </div>
                        {block.party.contactName.trim() && (
                          <div>
                            {ui.attnLabel}: {block.party.contactName.trim()}
                          </div>
                        )}
                        {block.party.address.trim() && <div>{block.party.address.trim()}</div>}
                        {block.party.cityStateZip.trim() && (
                          <div>{block.party.cityStateZip.trim()}</div>
                        )}
                        {block.party.phone.trim() && <div dir="ltr">{block.party.phone.trim()}</div>}
                        {block.party.email.trim() && <div dir="ltr">{block.party.email.trim()}</div>}
                        {block.party.taxId.trim() && (
                          <div style={{ color: '#64748b' }}>
                            {ui.taxIdLabel}: {block.party.taxId.trim()}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Line Items Table */}
            <div className="table-scroll" style={{ marginTop: '0.85rem' }}>
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  fontSize: '0.72rem',
                  minWidth: '460px',
                }}
              >
                <thead>
                  <tr style={{ background: palette.accentHex, color: '#ffffff' }}>
                    <th style={{ textAlign: 'start', padding: '0.35rem 0.4rem' }}>{ui.colSku}</th>
                    <th style={{ textAlign: 'start', padding: '0.35rem 0.4rem' }}>
                      {ui.colDescription}
                    </th>
                    <th style={{ textAlign: 'start', padding: '0.35rem 0.35rem' }}>{ui.colUnit}</th>
                    <th style={{ textAlign: 'end', padding: '0.35rem 0.35rem' }}>{ui.colQty}</th>
                    <th style={{ textAlign: 'end', padding: '0.35rem 0.35rem' }}>
                      {ui.colUnitPrice}
                    </th>
                    <th style={{ textAlign: 'end', padding: '0.35rem 0.35rem' }}>
                      {ui.colDiscount}
                    </th>
                    <th style={{ textAlign: 'center', padding: '0.35rem 0.3rem' }}>{ui.colTax}</th>
                    <th style={{ textAlign: 'end', padding: '0.35rem 0.4rem' }}>{ui.colAmount}</th>
                  </tr>
                </thead>
                <tbody>
                  {form.items.map((item, idx) => {
                    const c = totals.lines[idx];
                    return (
                      <tr
                        key={item.id}
                        style={{
                          borderBottom: `1px solid ${palette.borderHex}`,
                          background: idx % 2 === 1 ? '#f8fafc' : '#ffffff',
                        }}
                      >
                        <td style={{ padding: '0.32rem 0.4rem', color: '#64748b' }} dir="ltr">
                          {item.sku.trim() || '—'}
                        </td>
                        <td style={{ padding: '0.32rem 0.4rem', fontWeight: 500 }}>
                          {item.description.trim() || ui.notProvided}
                        </td>
                        <td style={{ padding: '0.32rem 0.35rem' }}>{unitLabels[item.unit]}</td>
                        <td style={{ textAlign: 'end', padding: '0.32rem 0.35rem' }} dir="ltr">
                          {formatQuantity(c ? c.quantity : 0)}
                        </td>
                        <td style={{ textAlign: 'end', padding: '0.32rem 0.35rem' }} dir="ltr">
                          {money(c ? c.unitPrice : 0)}
                        </td>
                        <td
                          style={{ textAlign: 'end', padding: '0.32rem 0.35rem', color: '#64748b' }}
                          dir="ltr"
                        >
                          {c && c.discountPct > 0 ? `${c.discountPct}%` : '—'}
                        </td>
                        <td style={{ textAlign: 'center', padding: '0.32rem 0.3rem' }}>
                          {item.taxable ? ui.taxYes : ui.taxNo}
                        </td>
                        <td
                          style={{ textAlign: 'end', padding: '0.32rem 0.4rem', fontWeight: 700 }}
                          dir="ltr"
                        >
                          {money(c ? c.net : 0)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Notes & Totals */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                gap: '0.8rem',
                marginTop: '0.85rem',
                alignItems: 'flex-start',
              }}
            >
              <div className="stack" style={{ gap: '0.45rem', flex: '1 1 210px' }}>
                {form.vendorNotes.trim() && (
                  <div
                    style={{
                      border: `1px solid ${palette.borderHex}`,
                      background: '#f8fafc',
                      borderRadius: '4px',
                      padding: '0.4rem 0.55rem',
                      fontSize: '0.7rem',
                    }}
                  >
                    <div
                      style={{
                        fontWeight: 800,
                        color: palette.accentHex,
                        textTransform: 'uppercase',
                        fontSize: '0.64rem',
                      }}
                    >
                      {ui.vendorNotesLabel}
                    </div>
                    <div>{form.vendorNotes.trim()}</div>
                  </div>
                )}
                {form.deliveryInstructions.trim() && (
                  <div
                    style={{
                      border: `1px solid ${palette.borderHex}`,
                      background: '#f8fafc',
                      borderRadius: '4px',
                      padding: '0.4rem 0.55rem',
                      fontSize: '0.7rem',
                    }}
                  >
                    <div
                      style={{
                        fontWeight: 800,
                        color: palette.accentHex,
                        textTransform: 'uppercase',
                        fontSize: '0.64rem',
                      }}
                    >
                      {ui.deliveryNotesLabel}
                    </div>
                    <div>{form.deliveryInstructions.trim()}</div>
                  </div>
                )}
              </div>

              <div className="stack" style={{ gap: '0.22rem', minWidth: '195px', flex: '0 1 240px' }}>
                <div className="row" style={{ fontSize: '0.73rem' }}>
                  <span style={{ color: '#475569' }}>{ui.subtotalLabel}</span>
                  <strong dir="ltr">{money(totals.grossSubtotal)}</strong>
                </div>
                {totals.discountTotal > 0 && (
                  <div className="row" style={{ fontSize: '0.73rem' }}>
                    <span style={{ color: '#475569' }}>{ui.discountTotalLabel}</span>
                    <strong dir="ltr">-{money(totals.discountTotal)}</strong>
                  </div>
                )}
                <div className="row" style={{ fontSize: '0.7rem', color: '#64748b' }}>
                  <span>{ui.taxableSubtotalLabel}</span>
                  <span dir="ltr">{money(totals.taxableSubtotal)}</span>
                </div>
                <div className="row" style={{ fontSize: '0.73rem' }}>
                  <span style={{ color: '#475569' }}>
                    {ui.taxLabel} ({totals.taxRatePct}%)
                  </span>
                  <strong dir="ltr">{money(totals.taxAmount)}</strong>
                </div>
                {totals.shippingFee > 0 && (
                  <div className="row" style={{ fontSize: '0.73rem' }}>
                    <span style={{ color: '#475569' }}>{ui.shippingFeeLabel}</span>
                    <strong dir="ltr">{money(totals.shippingFee)}</strong>
                  </div>
                )}
                {totals.otherFee > 0 && (
                  <div className="row" style={{ fontSize: '0.73rem' }}>
                    <span style={{ color: '#475569' }}>{ui.otherFeeLabel}</span>
                    <strong dir="ltr">{money(totals.otherFee)}</strong>
                  </div>
                )}
                <div
                  className="row"
                  style={{
                    marginTop: '0.25rem',
                    padding: '0.4rem 0.55rem',
                    background: palette.accentHex,
                    color: '#ffffff',
                    borderRadius: '4px',
                    fontWeight: 800,
                    fontSize: '0.84rem',
                  }}
                >
                  <span>{ui.grandTotalLabel}</span>
                  <span dir="ltr">{money(totals.grandTotal)}</span>
                </div>
              </div>
            </div>

            {/* Approvals */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                gap: '0.75rem',
                marginTop: '1rem',
                paddingTop: '0.65rem',
                borderTop: `1px solid ${palette.borderHex}`,
              }}
            >
              {[
                { label: ui.requestedByLabel, value: form.requestedBy.trim() },
                { label: ui.approvedByLabel, value: form.approvedBy.trim() },
                { label: ui.authorizedSigLabel, value: '' },
              ].map((sig) => (
                <div key={sig.label}>
                  <div
                    style={{
                      minHeight: '1.3rem',
                      borderBottom: '1px solid #64748b',
                      fontWeight: 700,
                      fontSize: '0.74rem',
                      paddingBottom: '0.15rem',
                    }}
                  >
                    {sig.value}
                  </div>
                  <div style={{ fontSize: '0.65rem', color: '#64748b', marginTop: '0.18rem' }}>
                    {sig.label}
                  </div>
                </div>
              ))}
            </div>

            {/* Terms & Conditions */}
            {activeTermsText && (
              <div
                style={{
                  marginTop: '0.85rem',
                  paddingTop: '0.5rem',
                  borderTop: `1px solid ${palette.borderHex}`,
                  fontSize: '0.64rem',
                  color: '#64748b',
                  lineHeight: 1.4,
                }}
              >
                <div
                  style={{
                    fontWeight: 800,
                    color: palette.accentHex,
                    textTransform: 'uppercase',
                    marginBottom: '0.15rem',
                  }}
                >
                  {ui.termsPresetLabel}
                </div>
                <div>{activeTermsText}</div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
