import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  IconCopy,
  IconDownload,
  IconFileDownload,
  IconFileUpload,
  IconPlus,
  IconRestore,
  IconSparkles,
  IconTrash,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ACCENT_PRESETS,
  buildInvoiceFilename,
  buildInvoiceTextSummary,
  computeDueDate,
  computeInvoice,
  createDefaultInvoice,
  createSampleInvoice,
  CURRENCY_PRESETS,
  DISCOUNT_TYPES,
  formatMoney,
  INVOICE_THEMES,
  ITEM_UNITS,
  MAX_CUSTOM_CURRENCY_LENGTH,
  MAX_FIELD_LENGTH,
  MAX_ITEMS,
  MAX_LONG_TEXT_LENGTH,
  MAX_TAX_LABEL_LENGTH,
  MIN_ITEMS,
  PAPER_SIZES,
  parseInvoiceDraft,
  PAYMENT_TERMS,
  serializeInvoiceDraft,
  type CurrencyPreset,
  type DiscountType,
  type InvoiceDraftErrorCode,
  type InvoiceError,
  type InvoiceInput,
  type InvoiceItemInput,
  type InvoiceStatus,
  type InvoiceTheme,
  type ItemUnit,
  type PaperSizeId,
  type PartyInfo,
  type PaymentTerms,
} from './invoice';

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  );
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function themeLabel(theme: InvoiceTheme, ui: Record<string, string>): string {
  switch (theme) {
    case 'minimal':
      return ui.themeMinimal;
    case 'modern':
      return ui.themeModern;
    case 'classic':
      return ui.themeClassic;
  }
}

function paperLabel(size: PaperSizeId, ui: Record<string, string>): string {
  return size === 'letter' ? ui.paperLetter : ui.paperA4;
}

function accentPresetLabel(
  id: (typeof ACCENT_PRESETS)[number]['id'],
  ui: Record<string, string>,
): string {
  switch (id) {
    case 'slate':
      return ui.accentSlate;
    case 'navy':
      return ui.accentNavy;
    case 'emerald':
      return ui.accentEmerald;
    case 'burgundy':
      return ui.accentBurgundy;
    case 'teal':
      return ui.accentTeal;
  }
}

function paymentTermsLabel(terms: PaymentTerms, ui: Record<string, string>): string {
  switch (terms) {
    case 'dueOnReceipt':
      return ui.termsDueOnReceipt;
    case 'net7':
      return ui.termsNet7;
    case 'net15':
      return ui.termsNet15;
    case 'net30':
      return ui.termsNet30;
    case 'net60':
      return ui.termsNet60;
    case 'custom':
      return ui.termsCustom;
  }
}

function currencyLabel(preset: CurrencyPreset, ui: Record<string, string>): string {
  switch (preset) {
    case 'USD':
      return ui.currencyUsd;
    case 'EUR':
      return ui.currencyEur;
    case 'GBP':
      return ui.currencyGbp;
    case 'VND':
      return ui.currencyVnd;
    case 'JPY':
      return ui.currencyJpy;
    case 'custom':
      return ui.currencyCustom;
  }
}

function unitLabelMap(ui: Record<string, string>): Record<ItemUnit, string> {
  return {
    hr: ui.unitHr,
    ea: ui.unitEa,
    day: ui.unitDay,
    fixed: ui.unitFixed,
  };
}

function statusLabel(status: InvoiceStatus, ui: Record<string, string>): string {
  switch (status) {
    case 'paid':
      return ui.statusPaid;
    case 'partial':
      return ui.statusPartial;
    case 'unpaid':
      return ui.statusUnpaid;
  }
}

function mapInvoiceError(error: InvoiceError, ui: Record<string, string>): string {
  switch (error.code) {
    case 'invalidTheme':
      return ui.errorInvalidTheme;
    case 'invalidPaperSize':
      return ui.errorInvalidPaperSize;
    case 'invalidPaymentTerms':
      return ui.errorInvalidPaymentTerms;
    case 'invalidCurrency':
      return formatTemplate(ui.errorInvalidCurrency, {
        max: error.max ?? MAX_CUSTOM_CURRENCY_LENGTH,
      });
    case 'invalidColor':
      return ui.errorInvalidColor;
    case 'invalidDate':
      return ui.errorInvalidDate;
    case 'invalidItemsCount':
      return formatTemplate(ui.errorInvalidItemsCount, {
        min: error.min ?? MIN_ITEMS,
        max: error.max ?? MAX_ITEMS,
      });
    case 'invalidUnit':
      return formatTemplate(ui.errorInvalidUnit, { row: error.row ?? 1 });
    case 'invalidQty':
      return formatTemplate(ui.errorInvalidQty, {
        row: error.row ?? 1,
        min: error.min ?? 0,
        max: error.max ?? 0,
      });
    case 'invalidRate':
      return formatTemplate(ui.errorInvalidRate, {
        row: error.row ?? 1,
        min: error.min ?? 0,
        max: error.max ?? 0,
      });
    case 'invalidDiscountPercent':
      return formatTemplate(ui.errorInvalidDiscountPercent, {
        min: error.min ?? 0,
        max: error.max ?? 100,
      });
    case 'invalidDiscountFixed':
      return formatTemplate(ui.errorInvalidDiscountFixed, {
        min: error.min ?? 0,
        max: error.max ?? 0,
      });
    case 'invalidTax':
      return formatTemplate(ui.errorInvalidTax, {
        min: error.min ?? 0,
        max: error.max ?? 100,
      });
    case 'invalidShipping':
      return formatTemplate(ui.errorInvalidShipping, {
        min: error.min ?? 0,
        max: error.max ?? 0,
      });
    case 'invalidAmountPaid':
      return formatTemplate(ui.errorInvalidAmountPaid, {
        min: error.min ?? 0,
        max: error.max ?? 0,
      });
    case 'fieldTooLong':
      return formatTemplate(ui.errorFieldTooLong, { max: error.max ?? MAX_FIELD_LENGTH });
    case 'taxLabelTooLong':
      return formatTemplate(ui.errorTaxLabelTooLong, { max: error.max ?? MAX_TAX_LABEL_LENGTH });
    case 'longTextTooLong':
      return formatTemplate(ui.errorLongTextTooLong, { max: error.max ?? MAX_LONG_TEXT_LENGTH });
  }
}

function mapDraftError(code: InvoiceDraftErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'draftTooLarge':
      return ui.errorDraftTooLarge;
    case 'invalidJson':
      return ui.errorDraftInvalidJson;
    case 'invalidSchema':
      return ui.errorDraftInvalidSchema;
    case 'unsupportedVersion':
      return ui.errorDraftUnsupportedVersion;
    case 'invalidInvoiceData':
      return ui.errorDraftInvalidData;
  }
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const nextIdRef = useRef(10);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [invoice, setInvoice] = useState<InvoiceInput>(() => createSampleInvoice());
  const [generating, setGenerating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const result = useMemo(() => computeInvoice(invoice), [invoice]);
  const pdfFilename = useMemo(
    () => buildInvoiceFilename(invoice.invoiceNumber, 'pdf'),
    [invoice.invoiceNumber],
  );
  const draftFilename = useMemo(
    () => buildInvoiceFilename(invoice.invoiceNumber, 'json'),
    [invoice.invoiceNumber],
  );
  const unitLabels = useMemo(() => unitLabelMap(ui), [ui]);

  const makeItemId = (): string => {
    const id = `item-${nextIdRef.current}`;
    nextIdRef.current += 1;
    return id;
  };

  const clearFeedback = () => {
    setActionError(null);
    setStatusNotice(null);
  };

  const updateField = <K extends keyof InvoiceInput>(key: K, value: InvoiceInput[K]) => {
    clearFeedback();
    setInvoice((prev) => ({ ...prev, [key]: value }));
  };

  const handleIssueDateChange = (nextDate: string) => {
    clearFeedback();
    setInvoice((prev) => {
      const autoDue = computeDueDate(nextDate, prev.paymentTerms);
      return {
        ...prev,
        issueDate: nextDate,
        dueDate: autoDue ?? prev.dueDate,
      };
    });
  };

  const handleTermsChange = (nextTerms: PaymentTerms) => {
    clearFeedback();
    setInvoice((prev) => {
      const autoDue = computeDueDate(prev.issueDate, nextTerms);
      return {
        ...prev,
        paymentTerms: nextTerms,
        dueDate: autoDue ?? prev.dueDate,
      };
    });
  };

  const handleDueDateChange = (nextDue: string) => {
    clearFeedback();
    setInvoice((prev) => ({
      ...prev,
      dueDate: nextDue,
      paymentTerms: 'custom',
    }));
  };

  const updateParty = (side: 'sender' | 'client', field: keyof PartyInfo, value: string) => {
    clearFeedback();
    setInvoice((prev) => ({
      ...prev,
      [side]: { ...prev[side], [field]: value },
    }));
  };

  const updateItem = (id: string, patch: Partial<Omit<InvoiceItemInput, 'id'>>) => {
    clearFeedback();
    setInvoice((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const addItem = () => {
    if (invoice.items.length >= MAX_ITEMS) return;
    clearFeedback();
    setInvoice((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        { id: makeItemId(), description: '', qty: 1, unit: 'hr', rate: 0, taxable: true },
      ],
    }));
  };

  const duplicateItem = (index: number) => {
    if (invoice.items.length >= MAX_ITEMS) return;
    clearFeedback();
    setInvoice((prev) => {
      const source = prev.items[index];
      if (!source) return prev;
      const copy: InvoiceItemInput = { ...source, id: makeItemId() };
      const next = [...prev.items];
      next.splice(index + 1, 0, copy);
      return { ...prev, items: next };
    });
  };

  const removeItem = (index: number) => {
    if (invoice.items.length <= MIN_ITEMS) return;
    clearFeedback();
    setInvoice((prev) => ({
      ...prev,
      items: prev.items.filter((_, idx) => idx !== index),
    }));
  };

  const handleLoadSample = () => {
    clearFeedback();
    setInvoice(createSampleInvoice());
  };

  const handleReset = () => {
    clearFeedback();
    setInvoice(createDefaultInvoice(getTodayIso()));
  };

  const handleSaveDraft = () => {
    clearFeedback();
    const json = serializeInvoiceDraft(invoice);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    triggerBlobDownload(blob, draftFilename);
    setStatusNotice(formatTemplate(ui.draftSavedSuccess, { filename: draftFilename }));
  };

  const handleTriggerLoadDraft = () => {
    fileInputRef.current?.click();
  };

  const handleDraftFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    clearFeedback();
    try {
      const text = await file.text();
      const parsed = parseInvoiceDraft(text);
      if (!parsed.ok) {
        setActionError(mapDraftError(parsed.error, ui));
        return;
      }
      setInvoice(parsed.value);
      setStatusNotice(formatTemplate(ui.draftLoadedSuccess, { filename: file.name }));
    } catch {
      setActionError(ui.errorDraftInvalidJson);
    }
  };

  const textSummary = useMemo(() => {
    if (!result.ok) return '';
    return buildInvoiceTextSummary(invoice, result.value, {
      heading: ui.invoiceHeading,
      invoiceNo: ui.invoiceNumberLabel,
      poNo: ui.poNumberLabel,
      issueDate: ui.issueDateLabel,
      dueDate: ui.dueDateLabel,
      paymentTerms: ui.paymentTermsLabel,
      paymentTermsName: paymentTermsLabel(invoice.paymentTerms, ui),
      from: ui.senderSectionTitle,
      billTo: ui.clientSectionTitle,
      taxId: ui.taxIdLabel,
      items: ui.itemsSectionTitle,
      unitLabels,
      subtotal: ui.statSubtotal,
      discount: ui.discountLabel,
      shipping: ui.shippingLabel,
      grandTotal: ui.statGrandTotal,
      amountPaid: ui.statAmountPaid,
      balanceDue: ui.statBalanceDue,
      overpaid: ui.statOverpaid,
      statusLabel: ui.statusLabel,
      statusText: statusLabel(result.value.status, ui),
      paymentInstructions: ui.paymentInstructionsLabel,
      notes: ui.notesLabel,
      taxExemptMarker: ui.taxExemptMarker,
    });
  }, [invoice, result, ui, unitLabels]);

  const handleDownloadPdf = async () => {
    if (!result.ok || generating) return;
    clearFeedback();
    setGenerating(true);
    try {
      const { generateInvoicePdf } = await import('./pdf');
      const bytes = await generateInvoicePdf(invoice, result.value, {
        title: ui.invoiceHeading,
        invoiceNo: ui.invoiceNumberLabel,
        poNo: ui.poNumberLabel,
        issueDate: ui.issueDateLabel,
        dueDate: ui.dueDateLabel,
        paymentTerms: ui.paymentTermsLabel,
        paymentTermsName: paymentTermsLabel(invoice.paymentTerms, ui),
        statusText: statusLabel(result.value.status, ui),
        from: ui.senderSectionTitle,
        billTo: ui.clientSectionTitle,
        taxId: ui.taxIdLabel,
        description: ui.itemDescriptionLabel,
        qty: ui.itemQtyLabel,
        unit: ui.itemUnitLabel,
        rate: ui.itemRateLabel,
        lineTotal: ui.itemTotalLabel,
        unitLabels,
        subtotal: ui.statSubtotal,
        discount: ui.discountLabel,
        shipping: ui.shippingLabel,
        grandTotal: ui.statGrandTotal,
        amountPaid: ui.statAmountPaid,
        balanceDue: ui.statBalanceDue,
        overpaid: ui.statOverpaid,
        paymentInstructions: ui.paymentInstructionsLabel,
        notes: ui.notesLabel,
        taxExemptNote: ui.taxExemptFootnote,
        defaultItem: ui.defaultItemName,
        pageOf: ui.pdfPageOf,
      });
      const buffer = bytes.buffer.slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength,
      ) as ArrayBuffer;
      triggerBlobDownload(new Blob([buffer], { type: 'application/pdf' }), pdfFilename);
      setStatusNotice(formatTemplate(ui.savedSuccess, { filename: pdfFilename }));
    } catch {
      setActionError(ui.errorPdfFailed);
    } finally {
      setGenerating(false);
    }
  };

  const fmt = (amount: number): string => {
    if (!result.ok) return String(amount);
    return formatMoney(
      amount,
      result.value.currencySymbol,
      result.value.currencyDecimals,
      result.value.currencySuffix,
    );
  };

  const parseNum = (raw: string): number => {
    if (raw.trim() === '') return 0;
    return Number(raw);
  };

  const theme = invoice.theme;
  const accentHex = result.ok ? result.value.accentHex : '#1e3a8a';

  return (
    <div className="split" dir={dir}>
      <div className="stack">
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong>{ui.designTitle}</strong>
            <div className="actions" role="group" aria-label={ui.quickActionsLabel}>
              <button type="button" className="btn" onClick={handleLoadSample}>
                <IconSparkles size={16} aria-hidden />
                {ui.loadSampleButton}
              </button>
              <button type="button" className="btn" onClick={handleReset}>
                <IconRestore size={16} aria-hidden />
                {ui.resetButton}
              </button>
            </div>
          </div>

          <div className="actions" role="group" aria-label={ui.themeLabel}>
            {INVOICE_THEMES.map((candidate) => {
              const active = invoice.theme === candidate;
              return (
                <button
                  key={candidate}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  aria-pressed={active}
                  onClick={() => updateField('theme', candidate)}
                >
                  {themeLabel(candidate, ui)}
                </button>
              );
            })}
          </div>

          <div className="pair">
            <label>
              {ui.paperSizeLabel}
              <select
                value={invoice.paperSize}
                onChange={(e) => updateField('paperSize', e.target.value as PaperSizeId)}
              >
                {PAPER_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {paperLabel(size, ui)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {ui.customColorLabel}
              <input
                type="text"
                dir="ltr"
                value={invoice.accentColor}
                onChange={(e) => updateField('accentColor', e.target.value)}
              />
            </label>
          </div>

          <div className="actions" role="group" aria-label={ui.accentColorLabel}>
            {ACCENT_PRESETS.map((preset) => {
              const active = invoice.accentColor.trim().toLowerCase() === preset.hex;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  aria-pressed={active}
                  onClick={() => updateField('accentColor', preset.hex)}
                >
                  <span
                    aria-hidden
                    style={{
                      display: 'inline-block',
                      width: '0.85rem',
                      height: '0.85rem',
                      borderRadius: '999px',
                      backgroundColor: preset.hex,
                      border: '1px solid rgba(255,255,255,0.6)',
                    }}
                  />
                  {accentPresetLabel(preset.id, ui)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="panel stack">
          <strong>{ui.invoiceDetailsTitle}</strong>
          <div className="pair">
            <label>
              {ui.invoiceNumberLabel}
              <input
                type="text"
                value={invoice.invoiceNumber}
                placeholder={ui.invoiceNumberPlaceholder}
                onChange={(e) => updateField('invoiceNumber', e.target.value)}
              />
            </label>
            <label>
              {ui.poNumberLabel}
              <input
                type="text"
                value={invoice.poNumber}
                placeholder={ui.poNumberPlaceholder}
                onChange={(e) => updateField('poNumber', e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.issueDateLabel}
              <input
                type="date"
                dir="ltr"
                value={invoice.issueDate}
                onChange={(e) => handleIssueDateChange(e.target.value)}
              />
            </label>
            <label>
              {ui.paymentTermsLabel}
              <select
                value={invoice.paymentTerms}
                onChange={(e) => handleTermsChange(e.target.value as PaymentTerms)}
              >
                {PAYMENT_TERMS.map((terms) => (
                  <option key={terms} value={terms}>
                    {paymentTermsLabel(terms, ui)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.dueDateLabel}
              <input
                type="date"
                dir="ltr"
                value={invoice.dueDate}
                onChange={(e) => handleDueDateChange(e.target.value)}
              />
            </label>
            <label>
              {ui.currencyLabel}
              <select
                value={invoice.currencyPreset}
                onChange={(e) => updateField('currencyPreset', e.target.value as CurrencyPreset)}
              >
                {CURRENCY_PRESETS.map((preset) => (
                  <option key={preset} value={preset}>
                    {currencyLabel(preset, ui)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {invoice.currencyPreset === 'custom' && (
            <label>
              {ui.customCurrencyLabel}
              <input
                type="text"
                maxLength={MAX_CUSTOM_CURRENCY_LENGTH}
                value={invoice.customCurrency}
                placeholder={ui.customCurrencyPlaceholder}
                onChange={(e) => updateField('customCurrency', e.target.value)}
              />
            </label>
          )}
        </div>

        <div className="panel stack">
          <strong>{ui.senderSectionTitle}</strong>
          <div className="pair">
            <label>
              {ui.nameLabel}
              <input
                type="text"
                value={invoice.sender.name}
                placeholder={ui.namePlaceholder}
                onChange={(e) => updateParty('sender', 'name', e.target.value)}
              />
            </label>
            <label>
              {ui.taxIdLabel}
              <input
                type="text"
                value={invoice.sender.taxId}
                placeholder={ui.taxIdPlaceholder}
                onChange={(e) => updateParty('sender', 'taxId', e.target.value)}
              />
            </label>
          </div>
          <label>
            {ui.addressLabel}
            <input
              type="text"
              value={invoice.sender.address}
              placeholder={ui.addressPlaceholder}
              onChange={(e) => updateParty('sender', 'address', e.target.value)}
            />
          </label>
          <div className="pair">
            <label>
              {ui.emailLabel}
              <input
                type="email"
                value={invoice.sender.email}
                placeholder={ui.emailPlaceholder}
                onChange={(e) => updateParty('sender', 'email', e.target.value)}
              />
            </label>
            <label>
              {ui.phoneLabel}
              <input
                type="tel"
                value={invoice.sender.phone}
                placeholder={ui.phonePlaceholder}
                onChange={(e) => updateParty('sender', 'phone', e.target.value)}
              />
            </label>
          </div>
        </div>

        <div className="panel stack">
          <strong>{ui.clientSectionTitle}</strong>
          <div className="pair">
            <label>
              {ui.nameLabel}
              <input
                type="text"
                value={invoice.client.name}
                placeholder={ui.namePlaceholder}
                onChange={(e) => updateParty('client', 'name', e.target.value)}
              />
            </label>
            <label>
              {ui.taxIdLabel}
              <input
                type="text"
                value={invoice.client.taxId}
                placeholder={ui.taxIdPlaceholder}
                onChange={(e) => updateParty('client', 'taxId', e.target.value)}
              />
            </label>
          </div>
          <label>
            {ui.addressLabel}
            <input
              type="text"
              value={invoice.client.address}
              placeholder={ui.addressPlaceholder}
              onChange={(e) => updateParty('client', 'address', e.target.value)}
            />
          </label>
          <div className="pair">
            <label>
              {ui.emailLabel}
              <input
                type="email"
                value={invoice.client.email}
                placeholder={ui.emailPlaceholder}
                onChange={(e) => updateParty('client', 'email', e.target.value)}
              />
            </label>
            <label>
              {ui.phoneLabel}
              <input
                type="tel"
                value={invoice.client.phone}
                placeholder={ui.phonePlaceholder}
                onChange={(e) => updateParty('client', 'phone', e.target.value)}
              />
            </label>
          </div>
        </div>

        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong>{ui.itemsSectionTitle}</strong>
            <button
              type="button"
              className="btn"
              onClick={addItem}
              disabled={invoice.items.length >= MAX_ITEMS}
            >
              <IconPlus size={16} aria-hidden />
              {ui.addItemButton}
            </button>
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th style={{ minWidth: '10rem' }}>{ui.itemDescriptionLabel}</th>
                  <th style={{ width: '4.5rem' }}>{ui.itemQtyLabel}</th>
                  <th style={{ width: '5.75rem' }}>{ui.itemUnitLabel}</th>
                  <th style={{ width: '6rem' }}>{ui.itemRateLabel}</th>
                  <th style={{ width: '3.25rem', textAlign: 'center' }}>{ui.itemTaxableLabel}</th>
                  <th style={{ width: '5.75rem', textAlign: 'end' }}>{ui.itemTotalLabel}</th>
                  <th style={{ width: '5.25rem', textAlign: 'end' }}>{ui.itemActionsLabel}</th>
                </tr>
              </thead>
              <tbody>
                {invoice.items.map((item, idx) => {
                  const rowNum = idx + 1;
                  const computed = result.ok ? result.value.items[idx] : undefined;
                  return (
                    <tr key={item.id}>
                      <td>
                        <input
                          type="text"
                          aria-label={`${ui.itemDescriptionLabel} ${rowNum}`}
                          value={item.description}
                          placeholder={ui.itemDescriptionPlaceholder}
                          onChange={(e) => updateItem(item.id, { description: e.target.value })}
                          style={{ width: '100%', minWidth: 0 }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          aria-label={`${ui.itemQtyLabel} ${rowNum}`}
                          min={0}
                          step="any"
                          value={item.qty}
                          onChange={(e) => updateItem(item.id, { qty: parseNum(e.target.value) })}
                          style={{ width: '100%', minWidth: '3.75rem' }}
                        />
                      </td>
                      <td>
                        <select
                          aria-label={`${ui.itemUnitLabel} ${rowNum}`}
                          value={item.unit}
                          onChange={(e) =>
                            updateItem(item.id, { unit: e.target.value as ItemUnit })
                          }
                          style={{ width: '100%', minWidth: '4.75rem' }}
                        >
                          {ITEM_UNITS.map((unit) => (
                            <option key={unit} value={unit}>
                              {unitLabels[unit]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <input
                          type="number"
                          aria-label={`${ui.itemRateLabel} ${rowNum}`}
                          min={0}
                          step="any"
                          value={item.rate}
                          onChange={(e) => updateItem(item.id, { rate: parseNum(e.target.value) })}
                          style={{ width: '100%', minWidth: '5rem' }}
                        />
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          aria-label={formatTemplate(ui.itemTaxableAria, { row: rowNum })}
                          checked={item.taxable}
                          onChange={(e) => updateItem(item.id, { taxable: e.target.checked })}
                        />
                      </td>
                      <td style={{ textAlign: 'end', whiteSpace: 'nowrap' }}>
                        <code className="output" dir="ltr">
                          {computed ? fmt(computed.lineTotal) : '—'}
                        </code>
                      </td>
                      <td>
                        <div className="row" style={{ justifyContent: 'flex-end', gap: '0.25rem' }}>
                          <button
                            type="button"
                            className="btn"
                            aria-label={formatTemplate(ui.duplicateItemButton, { row: rowNum })}
                            title={formatTemplate(ui.duplicateItemButton, { row: rowNum })}
                            disabled={invoice.items.length >= MAX_ITEMS}
                            onClick={() => duplicateItem(idx)}
                            style={{ padding: '0.35rem 0.45rem' }}
                          >
                            <IconCopy size={15} aria-hidden />
                          </button>
                          <button
                            type="button"
                            className="btn"
                            aria-label={formatTemplate(ui.removeItemButton, { row: rowNum })}
                            title={formatTemplate(ui.removeItemButton, { row: rowNum })}
                            disabled={invoice.items.length <= MIN_ITEMS}
                            onClick={() => removeItem(idx)}
                            style={{ padding: '0.35rem 0.45rem' }}
                          >
                            <IconTrash size={15} aria-hidden />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="panel stack">
          <strong>{ui.totalsSectionTitle}</strong>
          <div className="pair">
            <label>
              {ui.discountTypeLabel}
              <select
                value={invoice.discountType}
                onChange={(e) => updateField('discountType', e.target.value as DiscountType)}
              >
                {DISCOUNT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type === 'percent' ? ui.discountPercent : ui.discountFixed}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {ui.discountValueLabel}
              <input
                type="number"
                min={0}
                step="any"
                value={invoice.discountValue}
                onChange={(e) => updateField('discountValue', parseNum(e.target.value))}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.taxLabelInputLabel}
              <input
                type="text"
                maxLength={MAX_TAX_LABEL_LENGTH}
                value={invoice.taxLabel}
                placeholder={ui.taxLabelPlaceholder}
                onChange={(e) => updateField('taxLabel', e.target.value)}
              />
            </label>
            <label>
              {ui.taxPercentLabel}
              <input
                type="number"
                min={0}
                max={100}
                step="any"
                value={invoice.taxPercent}
                onChange={(e) => updateField('taxPercent', parseNum(e.target.value))}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.shippingLabel}
              <input
                type="number"
                min={0}
                step="any"
                value={invoice.shipping}
                onChange={(e) => updateField('shipping', parseNum(e.target.value))}
              />
            </label>
            <label>
              {ui.amountPaidLabel}
              <input
                type="number"
                min={0}
                step="any"
                value={invoice.amountPaid}
                onChange={(e) => updateField('amountPaid', parseNum(e.target.value))}
              />
            </label>
          </div>

          <label>
            {ui.paymentInstructionsLabel}
            <textarea
              rows={2}
              value={invoice.paymentInstructions}
              placeholder={ui.paymentInstructionsPlaceholder}
              onChange={(e) => updateField('paymentInstructions', e.target.value)}
            />
          </label>

          <label>
            {ui.notesLabel}
            <textarea
              rows={2}
              value={invoice.notes}
              placeholder={ui.notesPlaceholder}
              onChange={(e) => updateField('notes', e.target.value)}
            />
          </label>
        </div>
      </div>

      <div className="stack">
        {!result.ok && (
          <div className="panel" role="alert">
            {mapInvoiceError(result.error, ui)}
          </div>
        )}

        {actionError && (
          <div className="panel" role="alert">
            {actionError}
          </div>
        )}

        {result.ok && (
          <>
            <div
              className="pair"
              style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(8.5rem, 1fr))' }}
            >
              <div className="stat">
                <span>{ui.statSubtotal}</span>
                <strong dir="ltr">{fmt(result.value.subtotal)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statGrandTotal}</span>
                <strong dir="ltr">{fmt(result.value.grandTotal)}</strong>
              </div>
              <div className="stat">
                <span>
                  {result.value.overpaidAmount > 0 ? ui.statOverpaid : ui.statBalanceDue}
                </span>
                <strong dir="ltr">
                  {result.value.overpaidAmount > 0
                    ? fmt(result.value.overpaidAmount)
                    : fmt(result.value.balanceDue)}
                </strong>
              </div>
            </div>

            <div className="panel stack">
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <strong>{ui.previewTitle}</strong>
                <span className="meta">
                  {ui.outputFilenameLabel}:{' '}
                  <code className="output" dir="ltr">
                    {pdfFilename}
                  </code>
                </span>
              </div>

              <div
                style={{
                  backgroundColor: '#ffffff',
                  color: '#0f172a',
                  border: theme === 'classic' ? '2px solid #0f172a' : '1px solid #cbd5e1',
                  borderRadius: theme === 'classic' ? '0' : '0.5rem',
                  overflow: 'hidden',
                  fontSize: '0.84rem',
                  lineHeight: 1.45,
                }}
              >
                {theme === 'modern' && (
                  <div
                    style={{
                      backgroundColor: accentHex,
                      color: '#ffffff',
                      padding: '1rem 1.25rem',
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '0.75rem',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '1.25rem', letterSpacing: '0.04em' }}>
                        {ui.invoiceHeading.toUpperCase()}
                      </div>
                      <div style={{ fontSize: '0.72rem', fontWeight: 600, opacity: 0.9 }}>
                        {statusLabel(result.value.status, ui).toUpperCase()}
                      </div>
                    </div>
                    <div style={{ textAlign: dir === 'rtl' ? 'start' : 'end', fontSize: '0.8rem' }}>
                      <div style={{ fontWeight: 700 }}>
                        {ui.invoiceNumberLabel}: {invoice.invoiceNumber || '—'}
                      </div>
                      <div style={{ opacity: 0.92 }}>
                        {invoice.poNumber.trim()
                          ? `${ui.poNumberLabel}: ${invoice.poNumber.trim()}`
                          : `${ui.paymentTermsLabel}: ${paymentTermsLabel(invoice.paymentTerms, ui)}`}
                      </div>
                    </div>
                  </div>
                )}

                {theme === 'minimal' && (
                  <div style={{ padding: '1.2rem 1.25rem 0.6rem' }}>
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: '0.5rem',
                        paddingBottom: '0.7rem',
                        borderBottom: `3px solid ${accentHex}`,
                      }}
                    >
                      <div style={{ fontWeight: 800, fontSize: '1.45rem', letterSpacing: '0.04em' }}>
                        {ui.invoiceHeading.toUpperCase()}
                      </div>
                      <div style={{ textAlign: dir === 'rtl' ? 'start' : 'end' }}>
                        <div style={{ fontWeight: 700, color: accentHex }}>
                          {ui.invoiceNumberLabel}: {invoice.invoiceNumber || '—'}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#475569', fontWeight: 600 }}>
                          {statusLabel(result.value.status, ui).toUpperCase()}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {theme === 'classic' && (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(11rem, 1fr))',
                      backgroundColor: '#f1f5f9',
                      borderBottom: '1px solid #0f172a',
                    }}
                  >
                    <div style={{ padding: '0.85rem 1rem' }}>
                      <div style={{ fontWeight: 700, fontSize: '1.2rem', color: accentHex }}>
                        {ui.invoiceHeading.toUpperCase()}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: '#475569' }}>
                        {invoice.sender.name || '—'}
                      </div>
                    </div>
                    <div
                      style={{
                        padding: '0.85rem 1rem',
                        borderInlineStart: '1px solid #0f172a',
                        fontSize: '0.78rem',
                      }}
                    >
                      <div style={{ fontWeight: 700 }}>
                        {ui.invoiceNumberLabel}: {invoice.invoiceNumber || '—'}
                      </div>
                      <div>
                        {ui.issueDateLabel}: <span dir="ltr">{invoice.issueDate || '—'}</span>
                      </div>
                      <div style={{ fontWeight: 700, color: accentHex }}>
                        {ui.dueDateLabel}: <span dir="ltr">{invoice.dueDate || '—'}</span>
                      </div>
                    </div>
                  </div>
                )}

                <div style={{ padding: '0.9rem 1.25rem 1.15rem' }} className="stack">
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(7.5rem, 1fr))',
                      gap: '0.5rem 0.75rem',
                      padding: theme === 'minimal' ? '0 0 0.65rem' : '0.55rem 0.7rem',
                      backgroundColor: theme === 'modern' ? '#f1f5f9' : 'transparent',
                      border:
                        theme === 'classic'
                          ? '1px solid #0f172a'
                          : theme === 'modern'
                            ? '1px solid #e2e8f0'
                            : 'none',
                      borderBottom: theme === 'minimal' ? '1px solid #cbd5e1' : undefined,
                      fontSize: '0.76rem',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, color: '#475569', textTransform: 'uppercase' }}>
                        {ui.issueDateLabel}
                      </div>
                      <div style={{ fontWeight: 700 }} dir="ltr">
                        {invoice.issueDate || '—'}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, color: '#475569', textTransform: 'uppercase' }}>
                        {ui.dueDateLabel}
                      </div>
                      <div style={{ fontWeight: 700 }} dir="ltr">
                        {invoice.dueDate || '—'}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, color: '#475569', textTransform: 'uppercase' }}>
                        {ui.paymentTermsLabel}
                      </div>
                      <div style={{ fontWeight: 700 }}>
                        {paymentTermsLabel(invoice.paymentTerms, ui)}
                      </div>
                    </div>
                    {invoice.poNumber.trim() && (
                      <div>
                        <div
                          style={{ fontWeight: 700, color: '#475569', textTransform: 'uppercase' }}
                        >
                          {ui.poNumberLabel}
                        </div>
                        <div style={{ fontWeight: 700 }} dir="ltr">
                          {invoice.poNumber.trim()}
                        </div>
                      </div>
                    )}
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(11rem, 1fr))',
                      gap: '1rem',
                    }}
                  >
                    {[
                      { heading: ui.senderSectionTitle, party: invoice.sender },
                      { heading: ui.clientSectionTitle, party: invoice.client },
                    ].map(({ heading, party }) => (
                      <div key={heading}>
                        <div
                          style={{
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            color: accentHex,
                            marginBottom: '0.2rem',
                          }}
                        >
                          {heading}
                        </div>
                        <div style={{ fontWeight: 700 }}>{party.name || '—'}</div>
                        {party.address && (
                          <div style={{ color: '#475569', fontSize: '0.78rem' }}>
                            {party.address}
                          </div>
                        )}
                        {party.email && (
                          <div style={{ color: '#475569', fontSize: '0.78rem' }} dir="ltr">
                            {party.email}
                          </div>
                        )}
                        {party.phone && (
                          <div style={{ color: '#475569', fontSize: '0.78rem' }} dir="ltr">
                            {party.phone}
                          </div>
                        )}
                        {party.taxId && (
                          <div style={{ color: '#475569', fontSize: '0.78rem' }}>
                            {ui.taxIdLabel}: <span dir="ltr">{party.taxId}</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="table-scroll">
                    <table
                      style={{
                        width: '100%',
                        borderCollapse: 'collapse',
                        color: '#0f172a',
                        border: theme === 'classic' ? '1px solid #0f172a' : 'none',
                      }}
                    >
                      <thead>
                        <tr
                          style={{
                            backgroundColor:
                              theme === 'classic'
                                ? accentHex
                                : theme === 'modern'
                                  ? '#f1f5f9'
                                  : 'transparent',
                            color:
                              theme === 'classic'
                                ? '#ffffff'
                                : theme === 'modern'
                                  ? accentHex
                                  : '#0f172a',
                            borderBottom:
                              theme === 'minimal' ? '2px solid #0f172a' : '1px solid #cbd5e1',
                          }}
                        >
                          <th style={{ padding: '0.42rem 0.45rem', textAlign: 'start', fontSize: '0.72rem' }}>
                            {ui.itemDescriptionLabel}
                          </th>
                          <th style={{ padding: '0.42rem 0.45rem', textAlign: 'end', fontSize: '0.72rem' }}>
                            {ui.itemQtyLabel}
                          </th>
                          <th style={{ padding: '0.42rem 0.45rem', textAlign: 'center', fontSize: '0.72rem' }}>
                            {ui.itemUnitLabel}
                          </th>
                          <th style={{ padding: '0.42rem 0.45rem', textAlign: 'end', fontSize: '0.72rem' }}>
                            {ui.itemRateLabel}
                          </th>
                          <th style={{ padding: '0.42rem 0.45rem', textAlign: 'end', fontSize: '0.72rem' }}>
                            {ui.itemTotalLabel}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.value.items.map((item, idx) => {
                          const markExempt =
                            !item.taxable &&
                            invoice.taxPercent > 0 &&
                            result.value.hasMixedTaxability;
                          return (
                            <tr
                              key={item.id}
                              style={{
                                backgroundColor:
                                  theme === 'modern' && idx % 2 === 1 ? '#f8fafc' : 'transparent',
                                borderBottom:
                                  theme === 'classic' ? '1px solid #0f172a' : '1px solid #e2e8f0',
                              }}
                            >
                              <td style={{ padding: '0.42rem 0.45rem' }}>
                                {item.description.trim() || ui.defaultItemName}
                                {markExempt ? ' *' : ''}
                              </td>
                              <td style={{ padding: '0.42rem 0.45rem', textAlign: 'end' }} dir="ltr">
                                {item.qty}
                              </td>
                              <td
                                style={{
                                  padding: '0.42rem 0.45rem',
                                  textAlign: 'center',
                                  color: '#475569',
                                }}
                              >
                                {unitLabels[item.unit]}
                              </td>
                              <td
                                style={{
                                  padding: '0.42rem 0.45rem',
                                  textAlign: 'end',
                                  whiteSpace: 'nowrap',
                                }}
                                dir="ltr"
                              >
                                {fmt(item.rate)}
                              </td>
                              <td
                                style={{
                                  padding: '0.42rem 0.45rem',
                                  textAlign: 'end',
                                  fontWeight: 700,
                                  whiteSpace: 'nowrap',
                                }}
                                dir="ltr"
                              >
                                {fmt(item.lineTotal)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {invoice.taxPercent > 0 && result.value.hasMixedTaxability && (
                    <div style={{ fontSize: '0.72rem', fontStyle: 'italic', color: '#475569' }}>
                      {ui.taxExemptFootnote}
                    </div>
                  )}

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(12rem, 1fr))',
                      gap: '0.9rem',
                      alignItems: 'start',
                    }}
                  >
                    <div>
                      {invoice.paymentInstructions.trim() && (
                        <div
                          style={{
                            padding: '0.55rem 0.7rem',
                            backgroundColor: theme === 'minimal' ? '#ffffff' : '#f8fafc',
                            border:
                              theme === 'classic' ? '1px solid #0f172a' : '1px solid #cbd5e1',
                            fontSize: '0.76rem',
                          }}
                        >
                          <div
                            style={{
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              textTransform: 'uppercase',
                              color: accentHex,
                              marginBottom: '0.2rem',
                            }}
                          >
                            {ui.paymentInstructionsLabel}
                          </div>
                          <div style={{ whiteSpace: 'pre-wrap' }}>
                            {invoice.paymentInstructions.trim()}
                          </div>
                        </div>
                      )}
                    </div>

                    <div
                      style={{
                        border: theme === 'classic' ? '1px solid #0f172a' : 'none',
                        fontSize: '0.82rem',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.2rem 0.5rem' }}>
                        <span>{ui.statSubtotal}</span>
                        <span dir="ltr">{fmt(result.value.subtotal)}</span>
                      </div>
                      {result.value.discountAmount > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.2rem 0.5rem' }}>
                          <span>
                            {ui.discountLabel}
                            {invoice.discountType === 'percent'
                              ? ` (${invoice.discountValue}%)`
                              : ''}
                          </span>
                          <span dir="ltr">-{fmt(result.value.discountAmount)}</span>
                        </div>
                      )}
                      {invoice.taxPercent > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.2rem 0.5rem' }}>
                          <span>
                            {result.value.taxLabel} ({invoice.taxPercent}%)
                          </span>
                          <span dir="ltr">{fmt(result.value.taxAmount)}</span>
                        </div>
                      )}
                      {result.value.shipping > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.2rem 0.5rem' }}>
                          <span>{ui.shippingLabel}</span>
                          <span dir="ltr">{fmt(result.value.shipping)}</span>
                        </div>
                      )}
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          padding: '0.25rem 0.5rem',
                          fontWeight: 700,
                          borderTop: '1px solid #cbd5e1',
                        }}
                      >
                        <span>{ui.statGrandTotal}</span>
                        <span dir="ltr">{fmt(result.value.grandTotal)}</span>
                      </div>
                      {result.value.amountPaid > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.2rem 0.5rem' }}>
                          <span>{ui.statAmountPaid}</span>
                          <span dir="ltr">-{fmt(result.value.amountPaid)}</span>
                        </div>
                      )}
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          padding: '0.45rem 0.55rem',
                          marginTop: '0.2rem',
                          backgroundColor: theme === 'minimal' ? '#f1f5f9' : accentHex,
                          color: theme === 'minimal' ? '#0f172a' : '#ffffff',
                          borderTop: theme === 'minimal' ? `2px solid ${accentHex}` : 'none',
                          fontWeight: 700,
                          fontSize: '0.9rem',
                        }}
                      >
                        <span>
                          {result.value.overpaidAmount > 0 ? ui.statOverpaid : ui.statBalanceDue}
                        </span>
                        <span dir="ltr">
                          {result.value.overpaidAmount > 0
                            ? fmt(result.value.overpaidAmount)
                            : fmt(result.value.balanceDue)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {invoice.notes.trim() && (
                    <div style={{ fontSize: '0.76rem', color: '#475569' }}>
                      <strong style={{ color: accentHex }}>{ui.notesLabel}:</strong>{' '}
                      {invoice.notes.trim()}
                    </div>
                  )}
                </div>
              </div>

              {result.value.hasNonWinAnsiText && (
                <p className="meta" role="note">
                  {ui.winAnsiNotice}
                </p>
              )}

              <div className="actions">
                <button
                  type="button"
                  className="btn primary"
                  disabled={generating}
                  onClick={handleDownloadPdf}
                >
                  <IconDownload size={18} aria-hidden />
                  {generating ? ui.generatingPdf : ui.downloadPdfButton}
                </button>
                <Copy text={textSummary} common={common}>
                  {ui.copySummaryButton}
                </Copy>
                <button type="button" className="btn" onClick={handleSaveDraft}>
                  <IconFileDownload size={17} aria-hidden />
                  {ui.saveDraftButton}
                </button>
                <button type="button" className="btn" onClick={handleTriggerLoadDraft}>
                  <IconFileUpload size={17} aria-hidden />
                  {ui.loadDraftButton}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  style={{ display: 'none' }}
                  aria-label={ui.loadDraftButton}
                  onChange={handleDraftFileChange}
                />
              </div>

              {statusNotice && (
                <p className="meta" role="status" aria-live="polite">
                  {statusNotice}
                </p>
              )}

              <p className="meta">{ui.privacyNote}</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
