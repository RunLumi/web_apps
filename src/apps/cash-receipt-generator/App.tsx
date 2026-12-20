import { useMemo, useRef, useState } from 'react';
import {
  IconCopy,
  IconDownload,
  IconPlus,
  IconRestore,
  IconSparkles,
  IconTrash,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ACCENT_PRESETS,
  buildReceiptFilename,
  buildReceiptTextSummary,
  computeReceipt,
  createDefaultReceipt,
  createSampleReceipt,
  CURRENCY_PRESETS,
  DISCOUNT_TYPES,
  formatMoney,
  MAX_ITEMS,
  MIN_ITEMS,
  PAPER_SIZES,
  PAYMENT_METHODS,
  type CurrencyPreset,
  type DiscountType,
  type PaperSizeId,
  type PartyInfo,
  type PaymentMethod,
  type ReceiptError,
  type ReceiptInput,
  type ReceiptItemInput,
} from './receipt';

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

function paymentMethodLabel(method: PaymentMethod, ui: Record<string, string>): string {
  switch (method) {
    case 'cash':
      return ui.methodCash;
    case 'check':
      return ui.methodCheck;
    case 'bankTransfer':
      return ui.methodBankTransfer;
    case 'card':
      return ui.methodCard;
    case 'other':
      return ui.methodOther;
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

function paperLabel(size: PaperSizeId, ui: Record<string, string>): string {
  return size === 'letter' ? ui.paperLetter : ui.paperA4;
}

function mapError(error: ReceiptError, ui: Record<string, string>): string {
  switch (error.code) {
    case 'invalidItemsCount':
      return formatTemplate(ui.errorInvalidItemsCount, {
        min: error.min ?? MIN_ITEMS,
        max: error.max ?? MAX_ITEMS,
      });
    case 'invalidQty':
      return formatTemplate(ui.errorInvalidQty, {
        row: error.row ?? 1,
        min: error.min ?? 0,
        max: error.max ?? 0,
      });
    case 'invalidUnitPrice':
      return formatTemplate(ui.errorInvalidUnitPrice, {
        row: error.row ?? 1,
        min: error.min ?? 0,
        max: error.max ?? 0,
      });
    case 'invalidTax':
      return formatTemplate(ui.errorInvalidTax, {
        min: error.min ?? 0,
        max: error.max ?? 100,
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
    case 'invalidAmountPaid':
      return formatTemplate(ui.errorInvalidAmountPaid, {
        min: error.min ?? 0,
        max: error.max ?? 0,
      });
    case 'invalidColor':
      return ui.errorInvalidColor;
    case 'invalidCurrency':
      return formatTemplate(ui.errorInvalidCurrency, { max: error.max ?? 6 });
    case 'invalidPaperSize':
      return ui.errorInvalidPaperSize;
    case 'invalidPaymentMethod':
      return ui.errorInvalidPaymentMethod;
    case 'fieldTooLong':
      return formatTemplate(ui.errorFieldTooLong, { max: error.max ?? 200 });
    case 'notesTooLong':
      return formatTemplate(ui.errorNotesTooLong, { max: error.max ?? 600 });
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const nextIdRef = useRef(2);
  const [receipt, setReceipt] = useState<ReceiptInput>(() => createSampleReceipt());
  const [generating, setGenerating] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const result = useMemo(() => computeReceipt(receipt), [receipt]);
  const filename = useMemo(
    () => buildReceiptFilename(receipt.receiptNumber),
    [receipt.receiptNumber],
  );

  const makeItemId = () => {
    const id = `item-${nextIdRef.current}`;
    nextIdRef.current += 1;
    return id;
  };

  const clearFeedback = () => {
    setPdfError(null);
    setSavedNotice(null);
  };

  const updateField = <K extends keyof ReceiptInput>(key: K, value: ReceiptInput[K]) => {
    clearFeedback();
    setReceipt((prev) => ({ ...prev, [key]: value }));
  };

  const updateParty = (side: 'seller' | 'buyer', field: keyof PartyInfo, value: string) => {
    clearFeedback();
    setReceipt((prev) => ({
      ...prev,
      [side]: { ...prev[side], [field]: value },
    }));
  };

  const updateItem = (id: string, patch: Partial<Omit<ReceiptItemInput, 'id'>>) => {
    clearFeedback();
    setReceipt((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const addItem = () => {
    if (receipt.items.length >= MAX_ITEMS) return;
    clearFeedback();
    setReceipt((prev) => ({
      ...prev,
      items: [...prev.items, { id: makeItemId(), description: '', qty: 1, unitPrice: 0 }],
    }));
  };

  const duplicateItem = (index: number) => {
    if (receipt.items.length >= MAX_ITEMS) return;
    clearFeedback();
    setReceipt((prev) => {
      const source = prev.items[index];
      if (!source) return prev;
      const copy: ReceiptItemInput = { ...source, id: makeItemId() };
      const next = [...prev.items];
      next.splice(index + 1, 0, copy);
      return { ...prev, items: next };
    });
  };

  const removeItem = (index: number) => {
    if (receipt.items.length <= MIN_ITEMS) return;
    clearFeedback();
    setReceipt((prev) => ({
      ...prev,
      items: prev.items.filter((_, idx) => idx !== index),
    }));
  };

  const handleLoadSample = () => {
    clearFeedback();
    setReceipt(createSampleReceipt());
  };

  const handleReset = () => {
    clearFeedback();
    setReceipt(createDefaultReceipt(getTodayIso()));
  };

  const textSummary = useMemo(() => {
    if (!result.ok) return '';
    return buildReceiptTextSummary(receipt, result.value, {
      heading: ui.receiptHeading,
      receiptNo: ui.receiptNumberLabel,
      date: ui.dateLabel,
      paymentMethod: ui.paymentMethodLabel,
      paymentMethodName: paymentMethodLabel(receipt.paymentMethod, ui),
      receivedBy: ui.sellerSectionTitle,
      receivedFrom: ui.buyerSectionTitle,
      items: ui.itemsSectionTitle,
      qty: ui.itemQtyLabel,
      unitPrice: ui.itemUnitPriceLabel,
      lineTotal: ui.itemTotalLabel,
      subtotal: ui.statSubtotal,
      discount: ui.discountLabel,
      tax: ui.taxLabel,
      grandTotal: ui.statGrandTotal,
      amountPaid: ui.statAmountPaid,
      balanceDue: ui.statBalanceDue,
      changeDue: ui.statChangeDue,
      amountInWords: ui.amountInWordsLabel,
      notes: ui.notesLabel,
    });
  }, [receipt, result, ui]);

  const handleDownloadPdf = async () => {
    if (!result.ok || generating) return;
    clearFeedback();
    setGenerating(true);
    try {
      const { generateReceiptPdf } = await import('./pdf');
      const bytes = await generateReceiptPdf(receipt, result.value, {
        title: ui.receiptHeading,
        receiptNo: ui.receiptNumberLabel,
        date: ui.dateLabel,
        paymentMethod: ui.paymentMethodLabel,
        paymentMethodName: paymentMethodLabel(receipt.paymentMethod, ui),
        receivedBy: ui.sellerSectionTitle,
        receivedFrom: ui.buyerSectionTitle,
        description: ui.itemDescriptionLabel,
        qty: ui.itemQtyLabel,
        unitPrice: ui.itemUnitPriceLabel,
        lineTotal: ui.itemTotalLabel,
        subtotal: ui.statSubtotal,
        discount: ui.discountLabel,
        tax: ui.taxLabel,
        grandTotal: ui.statGrandTotal,
        amountPaid: ui.statAmountPaid,
        balanceDue: ui.statBalanceDue,
        changeDue: ui.statChangeDue,
        paidInFull: ui.statusPaidInFull,
        amountInWords: ui.amountInWordsLabel,
        notes: ui.notesLabel,
        signature: ui.signatureLabel,
        defaultItem: ui.defaultItemName,
      });
      const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], {
        type: 'application/pdf',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      setSavedNotice(formatTemplate(ui.savedSuccess, { filename }));
    } catch {
      setPdfError(ui.errorPdfFailed);
    } finally {
      setGenerating(false);
    }
  };

  const fmt = (amount: number) => {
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

  return (
    <div className="split" dir={dir}>
      <div className="stack">
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong>{ui.receiptDetailsTitle}</strong>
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

          <div className="pair">
            <label>
              {ui.receiptNumberLabel}
              <input
                type="text"
                value={receipt.receiptNumber}
                placeholder={ui.receiptNumberPlaceholder}
                onChange={(e) => updateField('receiptNumber', e.target.value)}
              />
            </label>
            <label>
              {ui.dateLabel}
              <input
                type="date"
                value={receipt.date}
                onChange={(e) => updateField('date', e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.paymentMethodLabel}
              <select
                value={receipt.paymentMethod}
                onChange={(e) => updateField('paymentMethod', e.target.value as PaymentMethod)}
              >
                {PAYMENT_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {paymentMethodLabel(method, ui)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {ui.currencyLabel}
              <select
                value={receipt.currencyPreset}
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

          {receipt.currencyPreset === 'custom' && (
            <label>
              {ui.customCurrencyLabel}
              <input
                type="text"
                maxLength={6}
                value={receipt.customCurrency}
                placeholder={ui.customCurrencyPlaceholder}
                onChange={(e) => updateField('customCurrency', e.target.value)}
              />
            </label>
          )}
        </div>

        <div className="panel stack">
          <strong>{ui.sellerSectionTitle}</strong>
          <div className="pair">
            <label>
              {ui.nameLabel}
              <input
                type="text"
                value={receipt.seller.name}
                placeholder={ui.namePlaceholder}
                onChange={(e) => updateParty('seller', 'name', e.target.value)}
              />
            </label>
            <label>
              {ui.phoneLabel}
              <input
                type="tel"
                value={receipt.seller.phone}
                placeholder={ui.phonePlaceholder}
                onChange={(e) => updateParty('seller', 'phone', e.target.value)}
              />
            </label>
          </div>
          <div className="pair">
            <label>
              {ui.addressLabel}
              <input
                type="text"
                value={receipt.seller.address}
                placeholder={ui.addressPlaceholder}
                onChange={(e) => updateParty('seller', 'address', e.target.value)}
              />
            </label>
            <label>
              {ui.emailLabel}
              <input
                type="email"
                value={receipt.seller.email}
                placeholder={ui.emailPlaceholder}
                onChange={(e) => updateParty('seller', 'email', e.target.value)}
              />
            </label>
          </div>
        </div>

        <div className="panel stack">
          <strong>{ui.buyerSectionTitle}</strong>
          <div className="pair">
            <label>
              {ui.nameLabel}
              <input
                type="text"
                value={receipt.buyer.name}
                placeholder={ui.namePlaceholder}
                onChange={(e) => updateParty('buyer', 'name', e.target.value)}
              />
            </label>
            <label>
              {ui.phoneLabel}
              <input
                type="tel"
                value={receipt.buyer.phone}
                placeholder={ui.phonePlaceholder}
                onChange={(e) => updateParty('buyer', 'phone', e.target.value)}
              />
            </label>
          </div>
          <div className="pair">
            <label>
              {ui.addressLabel}
              <input
                type="text"
                value={receipt.buyer.address}
                placeholder={ui.addressPlaceholder}
                onChange={(e) => updateParty('buyer', 'address', e.target.value)}
              />
            </label>
            <label>
              {ui.emailLabel}
              <input
                type="email"
                value={receipt.buyer.email}
                placeholder={ui.emailPlaceholder}
                onChange={(e) => updateParty('buyer', 'email', e.target.value)}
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
              disabled={receipt.items.length >= MAX_ITEMS}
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
                  <th style={{ width: '5rem' }}>{ui.itemQtyLabel}</th>
                  <th style={{ width: '6.5rem' }}>{ui.itemUnitPriceLabel}</th>
                  <th style={{ width: '6rem', textAlign: 'end' }}>{ui.itemTotalLabel}</th>
                  <th style={{ width: '5.5rem', textAlign: 'end' }}>{ui.itemActionsLabel}</th>
                </tr>
              </thead>
              <tbody>
                {receipt.items.map((item, idx) => {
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
                          style={{ width: '100%', minWidth: '4rem' }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          aria-label={`${ui.itemUnitPriceLabel} ${rowNum}`}
                          min={0}
                          step="any"
                          value={item.unitPrice}
                          onChange={(e) =>
                            updateItem(item.id, { unitPrice: parseNum(e.target.value) })
                          }
                          style={{ width: '100%', minWidth: '5.5rem' }}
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
                            disabled={receipt.items.length >= MAX_ITEMS}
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
                            disabled={receipt.items.length <= MIN_ITEMS}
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
          <strong>{ui.adjustmentsTitle}</strong>
          <div className="pair">
            <label>
              {ui.discountTypeLabel}
              <select
                value={receipt.discountType}
                onChange={(e) => updateField('discountType', e.target.value as DiscountType)}
              >
                {DISCOUNT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type === 'fixed' ? ui.discountFixed : ui.discountPercent}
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
                value={receipt.discountValue}
                onChange={(e) => updateField('discountValue', parseNum(e.target.value))}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.taxPercentLabel}
              <input
                type="number"
                min={0}
                max={100}
                step="any"
                value={receipt.taxPercent}
                onChange={(e) => updateField('taxPercent', parseNum(e.target.value))}
              />
            </label>
            <label>
              {ui.amountPaidLabel}
              <input
                type="number"
                min={0}
                step="any"
                value={receipt.amountPaid}
                onChange={(e) => updateField('amountPaid', parseNum(e.target.value))}
              />
            </label>
          </div>

          <label>
            {ui.notesLabel}
            <textarea
              rows={2}
              value={receipt.notes}
              placeholder={ui.notesPlaceholder}
              onChange={(e) => updateField('notes', e.target.value)}
            />
          </label>
        </div>

        <div className="panel stack">
          <strong>{ui.exportSettingsTitle}</strong>
          <div className="pair">
            <label>
              {ui.paperSizeLabel}
              <select
                value={receipt.paperSize}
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
                value={receipt.accentColor}
                onChange={(e) => updateField('accentColor', e.target.value)}
              />
            </label>
          </div>

          <div className="actions" role="group" aria-label={ui.accentColorLabel}>
            {ACCENT_PRESETS.map((preset) => {
              const active = receipt.accentColor.toLowerCase() === preset.hex;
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
      </div>

      <div className="stack">
        {!result.ok && (
          <div className="panel" role="alert">
            {mapError(result.error, ui)}
          </div>
        )}

        {pdfError && (
          <div className="panel" role="alert">
            {pdfError}
          </div>
        )}

        {result.ok && (
          <>
            <div className="pair" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(9rem, 1fr))' }}>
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
                  {result.value.balanceDue > 0 ? ui.statBalanceDue : ui.statChangeDue}
                </span>
                <strong dir="ltr">
                  {result.value.balanceDue > 0
                    ? fmt(result.value.balanceDue)
                    : fmt(result.value.changeDue)}
                </strong>
              </div>
            </div>

            <div className="panel stack">
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <strong>{ui.previewTitle}</strong>
                <span className="meta">
                  {ui.outputFilenameLabel}:{' '}
                  <code className="output" dir="ltr">
                    {filename}
                  </code>
                </span>
              </div>

              <div
                style={{
                  backgroundColor: '#ffffff',
                  color: '#0f172a',
                  border: '1px solid #cbd5e1',
                  borderRadius: '0.5rem',
                  overflow: 'hidden',
                  fontSize: '0.875rem',
                  lineHeight: 1.45,
                }}
              >
                <div
                  style={{
                    backgroundColor: result.value.accentHex,
                    color: '#ffffff',
                    padding: '1rem 1.25rem',
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.75rem',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '1.15rem', letterSpacing: '0.03em' }}>
                    {ui.receiptHeading.toUpperCase()}
                  </div>
                  <div style={{ textAlign: dir === 'rtl' ? 'start' : 'end', fontSize: '0.8rem' }}>
                    <div style={{ fontWeight: 600 }}>
                      {ui.receiptNumberLabel}: {receipt.receiptNumber || '—'}
                    </div>
                    <div style={{ opacity: 0.92 }}>
                      {ui.dateLabel}: {receipt.date || '—'} ·{' '}
                      {paymentMethodLabel(receipt.paymentMethod, ui)}
                    </div>
                  </div>
                </div>

                <div style={{ padding: '1rem 1.25rem' }} className="stack">
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(11rem, 1fr))',
                      gap: '1rem',
                      paddingBottom: '0.75rem',
                      borderBottom: '1px solid #e2e8f0',
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          color: result.value.accentHex,
                          marginBottom: '0.2rem',
                        }}
                      >
                        {ui.sellerSectionTitle}
                      </div>
                      <div style={{ fontWeight: 600 }}>{receipt.seller.name || '—'}</div>
                      {receipt.seller.address && (
                        <div style={{ color: '#475569', fontSize: '0.8rem' }}>
                          {receipt.seller.address}
                        </div>
                      )}
                      {receipt.seller.phone && (
                        <div style={{ color: '#475569', fontSize: '0.8rem' }}>
                          {receipt.seller.phone}
                        </div>
                      )}
                      {receipt.seller.email && (
                        <div style={{ color: '#475569', fontSize: '0.8rem' }}>
                          {receipt.seller.email}
                        </div>
                      )}
                    </div>

                    <div>
                      <div
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          color: result.value.accentHex,
                          marginBottom: '0.2rem',
                        }}
                      >
                        {ui.buyerSectionTitle}
                      </div>
                      <div style={{ fontWeight: 600 }}>{receipt.buyer.name || '—'}</div>
                      {receipt.buyer.address && (
                        <div style={{ color: '#475569', fontSize: '0.8rem' }}>
                          {receipt.buyer.address}
                        </div>
                      )}
                      {receipt.buyer.phone && (
                        <div style={{ color: '#475569', fontSize: '0.8rem' }}>
                          {receipt.buyer.phone}
                        </div>
                      )}
                      {receipt.buyer.email && (
                        <div style={{ color: '#475569', fontSize: '0.8rem' }}>
                          {receipt.buyer.email}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="table-scroll">
                    <table style={{ width: '100%', borderCollapse: 'collapse', color: '#0f172a' }}>
                      <thead>
                        <tr style={{ backgroundColor: '#f1f5f9', color: result.value.accentHex }}>
                          <th style={{ padding: '0.45rem 0.5rem', textAlign: 'start', fontSize: '0.75rem' }}>
                            {ui.itemDescriptionLabel}
                          </th>
                          <th style={{ padding: '0.45rem 0.5rem', textAlign: 'end', fontSize: '0.75rem' }}>
                            {ui.itemQtyLabel}
                          </th>
                          <th style={{ padding: '0.45rem 0.5rem', textAlign: 'end', fontSize: '0.75rem' }}>
                            {ui.itemUnitPriceLabel}
                          </th>
                          <th style={{ padding: '0.45rem 0.5rem', textAlign: 'end', fontSize: '0.75rem' }}>
                            {ui.itemTotalLabel}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.value.items.map((item) => (
                          <tr key={item.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                            <td style={{ padding: '0.45rem 0.5rem' }}>
                              {item.description.trim() || ui.defaultItemName}
                            </td>
                            <td style={{ padding: '0.45rem 0.5rem', textAlign: 'end' }} dir="ltr">
                              {item.qty}
                            </td>
                            <td style={{ padding: '0.45rem 0.5rem', textAlign: 'end', whiteSpace: 'nowrap' }} dir="ltr">
                              {fmt(item.unitPrice)}
                            </td>
                            <td style={{ padding: '0.45rem 0.5rem', textAlign: 'end', fontWeight: 600, whiteSpace: 'nowrap' }} dir="ltr">
                              {fmt(item.lineTotal)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <div style={{ width: '100%', maxWidth: '16rem', fontSize: '0.84rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.2rem 0.5rem' }}>
                        <span>{ui.statSubtotal}</span>
                        <span dir="ltr">{fmt(result.value.subtotal)}</span>
                      </div>
                      {result.value.discountAmount > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.2rem 0.5rem' }}>
                          <span>
                            {ui.discountLabel}
                            {receipt.discountType === 'percent' ? ` (${receipt.discountValue}%)` : ''}
                          </span>
                          <span dir="ltr">-{fmt(result.value.discountAmount)}</span>
                        </div>
                      )}
                      {receipt.taxPercent > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.2rem 0.5rem' }}>
                          <span>
                            {ui.taxLabel} ({receipt.taxPercent}%)
                          </span>
                          <span dir="ltr">{fmt(result.value.taxAmount)}</span>
                        </div>
                      )}
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          padding: '0.45rem 0.5rem',
                          marginTop: '0.25rem',
                          backgroundColor: result.value.accentHex,
                          color: '#ffffff',
                          fontWeight: 700,
                          borderRadius: '0.25rem',
                        }}
                      >
                        <span>{ui.statGrandTotal}</span>
                        <span dir="ltr">{fmt(result.value.grandTotal)}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.3rem 0.5rem 0.15rem' }}>
                        <span>{ui.statAmountPaid}</span>
                        <span dir="ltr">{fmt(result.value.amountPaid)}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.15rem 0.5rem', fontWeight: 700 }}>
                        <span>
                          {result.value.balanceDue > 0
                            ? ui.statBalanceDue
                            : result.value.changeDue > 0
                              ? ui.statChangeDue
                              : ui.statusPaidInFull}
                        </span>
                        <span dir="ltr">
                          {result.value.balanceDue > 0
                            ? fmt(result.value.balanceDue)
                            : result.value.changeDue > 0
                              ? fmt(result.value.changeDue)
                              : fmt(0)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div
                    style={{
                      backgroundColor: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      borderRadius: '0.35rem',
                      padding: '0.55rem 0.75rem',
                    }}
                  >
                    <div
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        color: result.value.accentHex,
                      }}
                    >
                      {ui.amountInWordsLabel}
                    </div>
                    <div style={{ fontWeight: 600, fontSize: '0.84rem' }} dir="ltr">
                      {result.value.amountInWords}
                    </div>
                  </div>

                  {receipt.notes.trim() && (
                    <div style={{ fontSize: '0.8rem', color: '#475569' }}>
                      <strong style={{ color: result.value.accentHex }}>{ui.notesLabel}:</strong>{' '}
                      {receipt.notes.trim()}
                    </div>
                  )}

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'flex-end',
                      paddingTop: '1.25rem',
                    }}
                  >
                    <div
                      style={{
                        width: '12rem',
                        borderTop: '1px solid #64748b',
                        paddingTop: '0.25rem',
                        fontSize: '0.75rem',
                        color: '#475569',
                      }}
                    >
                      {ui.signatureLabel}
                    </div>
                  </div>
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
              </div>

              {savedNotice && (
                <p className="meta" role="status" aria-live="polite">
                  {savedNotice}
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
