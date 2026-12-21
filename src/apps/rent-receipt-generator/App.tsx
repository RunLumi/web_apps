import { useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCalendar,
  IconCircleCheck,
  IconFileDownload,
  IconFileTypePdf,
  IconHome,
  IconInfoCircle,
  IconPlus,
  IconPrinter,
  IconRefresh,
  IconScissors,
  IconSparkles,
  IconTrash,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ACCENT_PRESETS,
  ADDON_KINDS,
  ADDON_PRESETS,
  buildRentReceiptFilename,
  buildRentReceiptSummary,
  computeRentReceipt,
  createDefaultRentReceipt,
  createSampleRentReceipt,
  CURRENCIES,
  formatMoney,
  getMonthRange,
  getNextMonthUpdate,
  LAYOUT_MODES,
  MAX_ADDONS,
  PAPER_SIZES,
  PAYMENT_METHODS,
  PDF_STYLES,
  type AddonKind,
  type AddonPresetId,
  type CurrencyCode,
  type LayoutMode,
  type PaperSizeId,
  type PaymentMethod,
  type PdfStyleId,
  type RentReceiptError,
  type RentReceiptInput,
  type RentReceiptTotals,
} from './receipt';

const PRINT_CSS = `
@media print {
  body * { visibility: hidden !important; }
  .rent-receipt-print-zone, .rent-receipt-print-zone * { visibility: visible !important; }
  .rent-receipt-print-zone {
    position: fixed !important;
    inset: 0 !important;
    width: 100% !important;
    margin: 0 !important;
    padding: 0.25in !important;
    background: #ffffff !important;
    z-index: 99999 !important;
  }
  .rent-receipt-no-print { display: none !important; }
}
`;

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
    case 'bankTransfer':
      return ui.methodBankTransfer;
    case 'check':
      return ui.methodCheck;
    case 'cash':
      return ui.methodCash;
    case 'zelleVenmo':
      return ui.methodZelleVenmo;
    case 'card':
      return ui.methodCard;
    case 'moneyOrder':
      return ui.methodMoneyOrder;
  }
}

function addonPresetMeta(
  preset: AddonPresetId,
  ui: Record<string, string>,
): { label: string; kind: AddonKind } {
  switch (preset) {
    case 'parking':
      return { label: ui.presetParking, kind: 'charge' };
    case 'utilities':
      return { label: ui.presetUtilities, kind: 'charge' };
    case 'petFee':
      return { label: ui.presetPetFee, kind: 'charge' };
    case 'lateFee':
      return { label: ui.presetLateFee, kind: 'charge' };
    case 'securityDeposit':
      return { label: ui.presetSecurityDeposit, kind: 'charge' };
    case 'discount':
      return { label: ui.presetDiscount, kind: 'credit' };
  }
}

function paperSizeLabel(size: PaperSizeId, ui: Record<string, string>): string {
  return size === 'letter' ? ui.paperLetter : ui.paperA4;
}

function layoutModeLabel(mode: LayoutMode, ui: Record<string, string>): string {
  return mode === 'duplicate' ? ui.layoutDuplicate : ui.layoutFull;
}

function pdfStyleLabel(style: PdfStyleId, ui: Record<string, string>): string {
  switch (style) {
    case 'classic':
      return ui.styleClassic;
    case 'minimal':
      return ui.styleMinimal;
    case 'bold':
      return ui.styleBold;
  }
}

function accentPresetLabel(
  id: (typeof ACCENT_PRESETS)[number]['id'],
  ui: Record<string, string>,
): string {
  switch (id) {
    case 'forest':
      return ui.accentForest;
    case 'navy':
      return ui.accentNavy;
    case 'slate':
      return ui.accentSlate;
    case 'burgundy':
      return ui.accentBurgundy;
    case 'amber':
      return ui.accentAmber;
  }
}

function mapError(error: RentReceiptError, ui: Record<string, string>): string {
  switch (error.code) {
    case 'invalidCurrency':
      return ui.errorInvalidCurrency;
    case 'invalidPaymentMethod':
      return ui.errorInvalidPaymentMethod;
    case 'invalidPaperSize':
      return ui.errorInvalidPaperSize;
    case 'invalidLayoutMode':
      return ui.errorInvalidLayoutMode;
    case 'invalidPdfStyle':
      return ui.errorInvalidPdfStyle;
    case 'invalidColor':
      return ui.errorInvalidColor;
    case 'invalidDate':
      return ui.errorInvalidDate;
    case 'invalidPeriodOrder':
      return ui.errorInvalidPeriodOrder;
    case 'invalidBaseRent':
      return formatTemplate(ui.errorInvalidBaseRent, {
        min: error.min ?? 0,
        max: error.max ?? 0,
      });
    case 'invalidAddonCount':
      return formatTemplate(ui.errorInvalidAddonCount, { max: error.max ?? MAX_ADDONS });
    case 'invalidAddonAmount':
      return formatTemplate(ui.errorInvalidAddonAmount, {
        row: error.row ?? 1,
        min: error.min ?? 0,
        max: error.max ?? 0,
      });
    case 'invalidPreviousBalance':
      return formatTemplate(ui.errorInvalidPreviousBalance, {
        min: error.min ?? 0,
        max: error.max ?? 0,
      });
    case 'invalidAmountPaid':
      return formatTemplate(ui.errorInvalidAmountPaid, {
        min: error.min ?? 0,
        max: error.max ?? 0,
      });
    case 'fieldTooLong':
      return formatTemplate(ui.errorFieldTooLong, { max: error.max ?? 200 });
    case 'notesTooLong':
      return formatTemplate(ui.errorNotesTooLong, { max: error.max ?? 600 });
  }
}

function ReceiptPreviewCard({
  receipt,
  totals,
  ui,
  dir,
  copyLabel,
  compact,
}: {
  receipt: RentReceiptInput;
  totals: RentReceiptTotals;
  ui: Record<string, string>;
  dir: 'ltr' | 'rtl';
  copyLabel: string | null;
  compact: boolean;
}) {
  const fmt = (val: number) => formatMoney(val, totals.currency, false);
  const accent = totals.accentHex;
  const isClassic = receipt.pdfStyle === 'classic';
  const isMinimal = receipt.pdfStyle === 'minimal';
  const isBold = receipt.pdfStyle === 'bold';

  const statusText =
    totals.paymentStatus === 'paidInFull'
      ? ui.statusPaidInFull
      : totals.paymentStatus === 'overpaid'
        ? ui.statusOverpaid
        : ui.statusPartial;

  const statusColor =
    totals.paymentStatus === 'paidInFull'
      ? '#166534'
      : totals.paymentStatus === 'overpaid'
        ? '#1d4ed8'
        : '#b45309';

  const statusBg =
    totals.paymentStatus === 'paidInFull'
      ? '#dcfce7'
      : totals.paymentStatus === 'overpaid'
        ? '#dbeafe'
        : '#fef3c7';

  const periodStr =
    receipt.periodFrom || receipt.periodTo
      ? `${receipt.periodFrom || '—'} ${ui.toConnector} ${receipt.periodTo || '—'}`
      : '—';

  const propertyText = receipt.unitNumber.trim()
    ? `${receipt.propertyAddress.trim() || '—'}, ${receipt.unitNumber.trim()}`
    : receipt.propertyAddress.trim() || '—';

  const payMethodText = paymentMethodLabel(receipt.paymentMethod, ui);
  const payMeta = receipt.referenceNumber.trim()
    ? `${payMethodText} · ${receipt.referenceNumber.trim()}`
    : payMethodText;

  const cardStyle: CSSProperties = {
    backgroundColor: '#ffffff',
    color: '#0f172a',
    fontFamily: isClassic ? 'Georgia, "Times New Roman", serif' : 'system-ui, -apple-system, sans-serif',
    fontSize: compact ? '0.72rem' : '0.82rem',
    lineHeight: compact ? 1.32 : 1.45,
    borderRadius: isClassic ? '0.15rem' : '0.35rem',
    overflow: 'hidden',
    border: isClassic ? `2px solid ${accent}` : '1px solid #cbd5e1',
    borderInlineStart: isMinimal ? `5px solid ${accent}` : isClassic ? `2px solid ${accent}` : '1px solid #cbd5e1',
    boxShadow: isClassic ? 'inset 0 0 0 3px #ffffff, inset 0 0 0 4px #e2e8f0' : 'none',
  };

  return (
    <div style={cardStyle}>
      {isBold ? (
        <div
          style={{
            backgroundColor: accent,
            color: '#ffffff',
            padding: compact ? '0.6rem 0.85rem' : '0.9rem 1.2rem',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.5rem',
          }}
        >
          <div>
            <div style={{ fontWeight: 700, fontSize: compact ? '0.92rem' : '1.15rem', letterSpacing: '0.04em' }}>
              {ui.receiptHeading.toUpperCase()}
            </div>
            {copyLabel && (
              <div style={{ fontSize: '0.66rem', fontWeight: 600, opacity: 0.9, letterSpacing: '0.06em' }}>
                {copyLabel.toUpperCase()}
              </div>
            )}
          </div>
          <div style={{ textAlign: dir === 'rtl' ? 'start' : 'end', fontSize: compact ? '0.68rem' : '0.78rem' }}>
            <div style={{ fontWeight: 700, direction: 'ltr', unicodeBidi: 'isolate' }}>
              {ui.receiptNumberLabel}: {receipt.receiptNumber || '—'}
            </div>
            <div style={{ opacity: 0.9, direction: 'ltr', unicodeBidi: 'isolate' }}>
              {ui.datePaidLabel}: {receipt.datePaid || '—'}
            </div>
          </div>
        </div>
      ) : (
        <div
          style={{
            padding: compact ? '0.6rem 0.85rem 0.45rem' : '1rem 1.25rem 0.65rem',
            borderBottom: `${isClassic ? '2px' : '1px'} solid ${accent}`,
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: '0.4rem',
            }}
          >
            <div
              style={{
                fontWeight: 700,
                fontSize: compact ? '0.95rem' : '1.2rem',
                color: accent,
                letterSpacing: '0.03em',
              }}
            >
              {ui.receiptHeading.toUpperCase()}
            </div>
            {copyLabel && (
              <span
                style={{
                  fontSize: '0.62rem',
                  fontWeight: 700,
                  letterSpacing: '0.05em',
                  color: accent,
                  border: `1px solid ${accent}`,
                  padding: '0.1rem 0.4rem',
                  borderRadius: '0.15rem',
                  backgroundColor: '#f8fafc',
                }}
              >
                {copyLabel.toUpperCase()}
              </span>
            )}
          </div>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              gap: '0.35rem',
              marginTop: '0.25rem',
              color: '#475569',
              fontSize: compact ? '0.68rem' : '0.75rem',
            }}
          >
            <span style={{ direction: 'ltr', unicodeBidi: 'isolate' }}>
              {ui.receiptNumberLabel}: <strong>{receipt.receiptNumber || '—'}</strong> · {ui.datePaidLabel}:{' '}
              <strong>{receipt.datePaid || '—'}</strong>
            </span>
            <span style={{ fontWeight: 600, color: '#0f172a', direction: 'ltr', unicodeBidi: 'isolate' }}>
              {periodStr}
            </span>
          </div>
        </div>
      )}

      <div style={{ padding: compact ? '0.55rem 0.85rem 0.7rem' : '0.85rem 1.25rem 1.1rem', display: 'grid', gap: compact ? '0.45rem' : '0.7rem' }}>
        {isBold && (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              gap: '0.4rem',
              padding: compact ? '0.28rem 0.5rem' : '0.38rem 0.65rem',
              backgroundColor: '#f8fafc',
              border: '1px solid #e2e8f0',
              fontSize: compact ? '0.68rem' : '0.75rem',
            }}
          >
            <strong style={{ direction: 'ltr', unicodeBidi: 'isolate' }}>{periodStr}</strong>
            <span style={{ color: '#475569' }}>{payMeta}</span>
          </div>
        )}

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(11rem, 1fr))',
            gap: compact ? '0.45rem' : '0.85rem',
          }}
        >
          <div>
            <div style={{ fontSize: '0.62rem', fontWeight: 700, color: accent, letterSpacing: '0.04em' }}>
              {ui.receivedFromLabel.toUpperCase()}
            </div>
            <div style={{ fontWeight: 700 }}>{receipt.tenantName || '—'}</div>
            {!isBold && <div style={{ color: '#475569', fontSize: '0.92em' }}>{payMeta}</div>}
          </div>
          <div>
            <div style={{ fontSize: '0.62rem', fontWeight: 700, color: accent, letterSpacing: '0.04em' }}>
              {ui.receivedByLabel.toUpperCase()}
            </div>
            <div style={{ fontWeight: 700 }}>{receipt.landlordName || '—'}</div>
            {receipt.landlordContact.trim() && (
              <div style={{ color: '#475569', fontSize: '0.92em' }}>{receipt.landlordContact}</div>
            )}
          </div>
        </div>

        <div
          style={{
            backgroundColor: '#f8fafc',
            border: '1px solid #e2e8f0',
            padding: compact ? '0.28rem 0.5rem' : '0.38rem 0.65rem',
            fontSize: compact ? '0.69rem' : '0.76rem',
          }}
        >
          <span style={{ fontWeight: 700, color: accent, marginInlineEnd: '0.35rem' }}>
            {ui.propertyAddressLabel.toUpperCase()}:
          </span>
          <span>{propertyText}</span>
        </div>

        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            fontSize: compact ? '0.7rem' : '0.78rem',
          }}
        >
          <thead>
            <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '1px solid #cbd5e1' }}>
              <th style={{ textAlign: 'start', padding: compact ? '0.22rem 0.45rem' : '0.32rem 0.55rem', color: accent, fontSize: '0.66rem' }}>
                {ui.itemHeader.toUpperCase()}
              </th>
              <th style={{ textAlign: 'end', padding: compact ? '0.22rem 0.45rem' : '0.32rem 0.55rem', color: accent, fontSize: '0.66rem' }}>
                {ui.amountHeader.toUpperCase()}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
              <td style={{ padding: compact ? '0.2rem 0.45rem' : '0.3rem 0.55rem' }}>{ui.baseRentLabel}</td>
              <td
                style={{
                  textAlign: 'end',
                  padding: compact ? '0.2rem 0.45rem' : '0.3rem 0.55rem',
                  direction: 'ltr',
                  fontVariantNumeric: 'tabular-nums',
                  whiteSpace: 'nowrap',
                }}
              >
                {fmt(totals.baseRent)}
              </td>
            </tr>
            {totals.addons.map((addon) => (
              <tr key={addon.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                <td style={{ padding: compact ? '0.2rem 0.45rem' : '0.3rem 0.55rem' }}>
                  {addon.label.trim() || ui.defaultAddonName}
                </td>
                <td
                  style={{
                    textAlign: 'end',
                    padding: compact ? '0.2rem 0.45rem' : '0.3rem 0.55rem',
                    direction: 'ltr',
                    fontVariantNumeric: 'tabular-nums',
                    whiteSpace: 'nowrap',
                    color: addon.kind === 'credit' ? '#166534' : '#0f172a',
                  }}
                >
                  {addon.kind === 'credit' ? `−${fmt(addon.amount)}` : fmt(addon.amount)}
                </td>
              </tr>
            ))}
            {totals.previousBalance !== 0 && (
              <tr style={{ borderBottom: '1px solid #e2e8f0', color: '#475569' }}>
                <td style={{ padding: compact ? '0.2rem 0.45rem' : '0.3rem 0.55rem', fontStyle: 'italic' }}>
                  {ui.previousBalanceLabel}
                </td>
                <td
                  style={{
                    textAlign: 'end',
                    padding: compact ? '0.2rem 0.45rem' : '0.3rem 0.55rem',
                    direction: 'ltr',
                    fontVariantNumeric: 'tabular-nums',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {fmt(totals.previousBalance)}
                </td>
              </tr>
            )}
          </tbody>
        </table>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(11rem, 1fr))',
            gap: compact ? '0.5rem' : '0.9rem',
            alignItems: 'start',
          }}
        >
          <div style={{ display: 'grid', gap: compact ? '0.25rem' : '0.4rem' }}>
            <div>
              <span
                style={{
                  display: 'inline-block',
                  padding: '0.12rem 0.48rem',
                  fontSize: '0.64rem',
                  fontWeight: 700,
                  letterSpacing: '0.04em',
                  color: statusColor,
                  backgroundColor: statusBg,
                  border: `1px solid ${statusColor}`,
                  borderRadius: '0.15rem',
                }}
              >
                {statusText.toUpperCase()}
              </span>
            </div>
            <div>
              <div style={{ fontSize: '0.6rem', fontWeight: 700, color: accent, letterSpacing: '0.04em' }}>
                {ui.amountInWordsLabel.toUpperCase()}
              </div>
              <div style={{ fontStyle: 'italic', color: '#1e293b' }}>{totals.amountInWords}</div>
            </div>
            {receipt.notes.trim() && (
              <div style={{ color: '#475569', fontSize: '0.9em' }}>
                <strong>{ui.notesLabel}:</strong> {receipt.notes}
              </div>
            )}
          </div>

          <div style={{ border: '1px solid #cbd5e1', overflow: 'hidden' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: compact ? '0.22rem 0.5rem' : '0.32rem 0.65rem',
                borderBottom: '1px solid #e2e8f0',
              }}
            >
              <span>{ui.statTotalDue}</span>
              <span style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>{fmt(totals.totalDue)}</span>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: compact ? '0.28rem 0.5rem' : '0.42rem 0.65rem',
                backgroundColor: accent,
                color: '#ffffff',
                fontWeight: 700,
              }}
            >
              <span>{ui.statAmountPaid}</span>
              <span style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>{fmt(totals.amountPaid)}</span>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: compact ? '0.22rem 0.5rem' : '0.32rem 0.65rem',
                color: statusColor,
                fontWeight: 700,
              }}
            >
              <span>
                {totals.paymentStatus === 'overpaid' ? ui.statCreditBalance : ui.statRemainingBalance}
              </span>
              <span style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {totals.paymentStatus === 'overpaid'
                  ? fmt(totals.creditBalance)
                  : fmt(totals.remainingBalance)}
              </span>
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: compact ? '1rem' : '2rem',
            paddingTop: compact ? '0.65rem' : '1.15rem',
            fontSize: compact ? '0.64rem' : '0.72rem',
            color: '#475569',
          }}
        >
          <div style={{ borderTop: '1px solid #94a3b8', paddingTop: '0.2rem' }}>
            {ui.landlordSignatureLabel}
          </div>
          <div style={{ borderTop: '1px solid #94a3b8', paddingTop: '0.2rem' }}>
            {ui.tenantSignatureLabel}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const nextIdRef = useRef(10);
  const [receipt, setReceipt] = useState<RentReceiptInput>(() => createSampleRentReceipt());
  const [generating, setGenerating] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const result = useMemo(() => computeRentReceipt(receipt, lang), [receipt, lang]);
  const filename = useMemo(
    () => buildRentReceiptFilename(receipt.receiptNumber, receipt.periodFrom),
    [receipt.receiptNumber, receipt.periodFrom],
  );

  const clearFeedback = () => {
    setPdfError(null);
    setSavedNotice(null);
  };

  const makeAddonId = () => {
    const id = `addon-${nextIdRef.current}`;
    nextIdRef.current += 1;
    return id;
  };

  const updateField = <K extends keyof RentReceiptInput>(key: K, value: RentReceiptInput[K]) => {
    clearFeedback();
    setReceipt((prev) => ({ ...prev, [key]: value }));
  };

  const parseNum = (raw: string): number => {
    if (raw.trim() === '') return 0;
    return Number(raw);
  };

  const handleThisMonth = () => {
    clearFeedback();
    const now = new Date();
    const range = getMonthRange(now.getFullYear(), now.getMonth() + 1);
    setReceipt((prev) => ({
      ...prev,
      periodFrom: range.from,
      periodTo: range.to,
      datePaid: getTodayIso(),
    }));
  };

  const handleNextMonth = () => {
    clearFeedback();
    const remaining = result.ok ? result.value.remainingBalance : 0;
    const patch = getNextMonthUpdate(receipt, remaining);
    setReceipt((prev) => ({ ...prev, ...patch }));
  };

  const handleMatchTotalDue = () => {
    if (!result.ok) return;
    clearFeedback();
    setReceipt((prev) => ({
      ...prev,
      amountPaid: Math.max(0, result.value.totalDue),
    }));
  };

  const addPresetAddon = (preset: AddonPresetId) => {
    if (receipt.addons.length >= MAX_ADDONS) return;
    clearFeedback();
    const meta = addonPresetMeta(preset, ui);
    setReceipt((prev) => ({
      ...prev,
      addons: [
        ...prev.addons,
        { id: makeAddonId(), label: meta.label, amount: 0, kind: meta.kind },
      ],
    }));
  };

  const addCustomAddon = () => {
    if (receipt.addons.length >= MAX_ADDONS) return;
    clearFeedback();
    setReceipt((prev) => ({
      ...prev,
      addons: [...prev.addons, { id: makeAddonId(), label: '', amount: 0, kind: 'charge' }],
    }));
  };

  const updateAddon = (
    id: string,
    patch: Partial<{ label: string; amount: number; kind: AddonKind }>,
  ) => {
    clearFeedback();
    setReceipt((prev) => ({
      ...prev,
      addons: prev.addons.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const removeAddon = (index: number) => {
    clearFeedback();
    setReceipt((prev) => ({
      ...prev,
      addons: prev.addons.filter((_, idx) => idx !== index),
    }));
  };

  const handleLoadSample = () => {
    clearFeedback();
    setReceipt(createSampleRentReceipt());
  };

  const handleReset = () => {
    clearFeedback();
    setReceipt(createDefaultRentReceipt(getTodayIso()));
  };

  const textSummary = useMemo(() => {
    if (!result.ok) return '';
    return buildRentReceiptSummary(receipt, result.value, {
      heading: ui.receiptHeading,
      receiptNo: ui.receiptNumberLabel,
      datePaid: ui.datePaidLabel,
      period: `${ui.periodFromLabel} / ${ui.periodToLabel}`,
      tenant: ui.tenantNameLabel,
      landlord: ui.landlordNameLabel,
      property: ui.propertyAddressLabel,
      unit: ui.unitNumberLabel,
      paymentMethod: ui.paymentMethodLabel,
      paymentMethodName: paymentMethodLabel(receipt.paymentMethod, ui),
      reference: ui.referenceNumberLabel,
      baseRent: ui.baseRentLabel,
      previousBalance: ui.previousBalanceLabel,
      totalDue: ui.statTotalDue,
      amountPaid: ui.statAmountPaid,
      remainingBalance: ui.statRemainingBalance,
      creditBalance: ui.statCreditBalance,
      paidInFull: ui.statusPaidInFull,
      partialPayment: ui.statusPartial,
      overpaidCredit: ui.statusOverpaid,
      statusLabel: ui.receiptHeading,
      amountInWords: ui.amountInWordsLabel,
      notes: ui.notesLabel,
      defaultAddon: ui.defaultAddonName,
    });
  }, [receipt, result, ui]);

  const handleDownloadPdf = async () => {
    if (!result.ok || generating) return;
    clearFeedback();
    setGenerating(true);
    try {
      const { generateRentReceiptPdf } = await import('./pdf');
      const bytes = await generateRentReceiptPdf(receipt, result.value, {
        title: ui.receiptHeading,
        tenantCopy: ui.tenantCopyLabel,
        landlordCopy: ui.landlordCopyLabel,
        cutHere: ui.cutHereLabel,
        receiptNo: ui.receiptNumberLabel,
        datePaid: ui.datePaidLabel,
        rentalPeriod: `${ui.periodFromLabel} / ${ui.periodToLabel}`,
        receivedFrom: ui.receivedFromLabel,
        receivedBy: ui.receivedByLabel,
        propertyAddress: ui.propertyAddressLabel,
        unit: ui.unitNumberLabel,
        paymentMethod: ui.paymentMethodLabel,
        paymentMethodName: paymentMethodLabel(receipt.paymentMethod, ui),
        referenceNo: ui.referenceNumberLabel,
        itemHeader: ui.itemHeader,
        amountHeader: ui.amountHeader,
        baseRent: ui.baseRentLabel,
        previousBalance: ui.previousBalanceLabel,
        totalDue: ui.statTotalDue,
        amountPaid: ui.statAmountPaid,
        remainingBalance: ui.statRemainingBalance,
        creditBalance: ui.statCreditBalance,
        paidInFull: ui.statusPaidInFull,
        partialPayment: ui.statusPartial,
        overpaidCredit: ui.statusOverpaid,
        amountInWords: ui.amountInWordsLabel,
        notes: ui.notesLabel,
        landlordSignature: ui.landlordSignatureLabel,
        tenantSignature: ui.tenantSignatureLabel,
        defaultAddon: ui.defaultAddonName,
        toConnector: ui.toConnector,
      });
      const safeBytes = new Uint8Array(bytes);
      const blob = new Blob([safeBytes], { type: 'application/pdf' });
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

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const fmt = (amount: number) => {
    if (!result.ok) return String(amount);
    return formatMoney(amount, result.value.currency, false);
  };

  return (
    <div className="split" dir={dir}>
      <style>{PRINT_CSS}</style>

      {/* Left: Structured Form Panels */}
      <div className="stack rent-receipt-no-print">
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconCalendar size={18} aria-hidden="true" />
              {ui.detailsSectionTitle}
            </strong>
            <div className="actions" role="group" aria-label={ui.quickActionsLabel}>
              <button type="button" className="btn" onClick={handleLoadSample}>
                <IconSparkles size={15} aria-hidden="true" />
                {ui.loadSampleButton}
              </button>
              <button type="button" className="btn" onClick={handleReset}>
                <IconRefresh size={15} aria-hidden="true" />
                {ui.resetButton}
              </button>
            </div>
          </div>

          <div className="pair">
            <label>
              {ui.receiptNumberLabel}
              <input
                type="text"
                dir="ltr"
                value={receipt.receiptNumber}
                placeholder={ui.receiptNumberPlaceholder}
                onChange={(e) => updateField('receiptNumber', e.target.value)}
              />
            </label>
            <label>
              {ui.datePaidLabel}
              <input
                type="date"
                value={receipt.datePaid}
                onChange={(e) => updateField('datePaid', e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.periodFromLabel}
              <input
                type="date"
                value={receipt.periodFrom}
                onChange={(e) => updateField('periodFrom', e.target.value)}
              />
            </label>
            <label>
              {ui.periodToLabel}
              <input
                type="date"
                value={receipt.periodTo}
                onChange={(e) => updateField('periodTo', e.target.value)}
              />
            </label>
          </div>

          <div className="actions">
            <button type="button" className="btn" onClick={handleThisMonth}>
              <IconCalendar size={15} aria-hidden="true" />
              {ui.thisMonthButton}
            </button>
            <button type="button" className="btn" onClick={handleNextMonth}>
              <IconPlus size={15} aria-hidden="true" />
              {ui.nextMonthButton}
            </button>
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
              {ui.referenceNumberLabel}
              <input
                type="text"
                dir="ltr"
                value={receipt.referenceNumber}
                placeholder={ui.referenceNumberPlaceholder}
                onChange={(e) => updateField('referenceNumber', e.target.value)}
              />
            </label>
          </div>
        </div>

        <div className="panel stack">
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <IconHome size={18} aria-hidden="true" />
            {ui.partiesSectionTitle}
          </strong>

          <label>
            {ui.tenantNameLabel}
            <input
              type="text"
              value={receipt.tenantName}
              placeholder={ui.tenantNamePlaceholder}
              onChange={(e) => updateField('tenantName', e.target.value)}
            />
          </label>

          <div className="pair">
            <label>
              {ui.landlordNameLabel}
              <input
                type="text"
                value={receipt.landlordName}
                placeholder={ui.landlordNamePlaceholder}
                onChange={(e) => updateField('landlordName', e.target.value)}
              />
            </label>
            <label>
              {ui.landlordContactLabel}
              <input
                type="text"
                value={receipt.landlordContact}
                placeholder={ui.landlordContactPlaceholder}
                onChange={(e) => updateField('landlordContact', e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.propertyAddressLabel}
              <input
                type="text"
                value={receipt.propertyAddress}
                placeholder={ui.propertyAddressPlaceholder}
                onChange={(e) => updateField('propertyAddress', e.target.value)}
              />
            </label>
            <label>
              {ui.unitNumberLabel}
              <input
                type="text"
                value={receipt.unitNumber}
                placeholder={ui.unitNumberPlaceholder}
                onChange={(e) => updateField('unitNumber', e.target.value)}
              />
            </label>
          </div>
        </div>

        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconAdjustments size={18} aria-hidden="true" />
              {ui.amountsSectionTitle}
            </strong>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', flexDirection: 'row' }}>
              <span className="meta">{ui.currencyLabel}</span>
              <select
                aria-label={ui.currencyLabel}
                value={receipt.currency}
                onChange={(e) => updateField('currency', e.target.value as CurrencyCode)}
                style={{ width: 'auto' }}
              >
                {CURRENCIES.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.baseRentLabel}
              <input
                type="number"
                min={0}
                step="any"
                value={receipt.baseRent}
                onChange={(e) => updateField('baseRent', parseNum(e.target.value))}
                style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
              />
            </label>
            <label>
              {ui.previousBalanceLabel}
              <input
                type="number"
                step="any"
                value={receipt.previousBalance}
                onChange={(e) => updateField('previousBalance', parseNum(e.target.value))}
                style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
              />
            </label>
          </div>

          <div className="stack" style={{ gap: '0.45rem' }}>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <span className="meta" style={{ fontWeight: 600 }}>{ui.addonsHeading}</span>
              <button
                type="button"
                className="btn"
                disabled={receipt.addons.length >= MAX_ADDONS}
                onClick={addCustomAddon}
              >
                <IconPlus size={15} aria-hidden="true" />
                {ui.addAddonButton}
              </button>
            </div>

            <div className="actions" role="group" aria-label={ui.addonsHeading}>
              {ADDON_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className="btn"
                  disabled={receipt.addons.length >= MAX_ADDONS}
                  onClick={() => addPresetAddon(preset)}
                  style={{ fontSize: '0.82rem', padding: '0.28rem 0.6rem' }}
                >
                  <IconPlus size={13} aria-hidden="true" />
                  {addonPresetMeta(preset, ui).label}
                </button>
              ))}
            </div>

            {receipt.addons.length === 0 ? (
              <p className="meta" style={{ margin: 0 }}>{ui.noAddonsHint}</p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th style={{ minWidth: '9rem' }}>{ui.itemHeader}</th>
                      <th style={{ width: '7rem' }}>{ui.addonKindLabel}</th>
                      <th style={{ width: '6.5rem' }}>{ui.addonAmountLabel}</th>
                      <th style={{ width: '3rem' }} />
                    </tr>
                  </thead>
                  <tbody>
                    {receipt.addons.map((addon, idx) => (
                      <tr key={addon.id}>
                        <td>
                          <input
                            type="text"
                            aria-label={`${ui.itemHeader} ${idx + 1}`}
                            value={addon.label}
                            placeholder={ui.addonLabelPlaceholder}
                            onChange={(e) => updateAddon(addon.id, { label: e.target.value })}
                            style={{ width: '100%', minWidth: 0 }}
                          />
                        </td>
                        <td>
                          <select
                            aria-label={`${ui.addonKindLabel} ${idx + 1}`}
                            value={addon.kind}
                            onChange={(e) =>
                              updateAddon(addon.id, { kind: e.target.value as AddonKind })
                            }
                            style={{ width: '100%' }}
                          >
                            {ADDON_KINDS.map((kind) => (
                              <option key={kind} value={kind}>
                                {kind === 'credit' ? ui.addonKindCredit : ui.addonKindCharge}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <input
                            type="number"
                            aria-label={`${ui.addonAmountLabel} ${idx + 1}`}
                            min={0}
                            step="any"
                            value={addon.amount}
                            onChange={(e) =>
                              updateAddon(addon.id, { amount: parseNum(e.target.value) })
                            }
                            style={{
                              width: '100%',
                              minWidth: '5rem',
                              direction: 'ltr',
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          />
                        </td>
                        <td style={{ textAlign: 'end' }}>
                          <button
                            type="button"
                            className="btn"
                            aria-label={formatTemplate(ui.addonRemoveLabel, { row: idx + 1 })}
                            onClick={() => removeAddon(idx)}
                            style={{ padding: '0.32rem 0.45rem' }}
                          >
                            <IconTrash size={14} aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="pair" style={{ alignItems: 'end' }}>
            <label>
              {ui.amountPaidLabel}
              <input
                type="number"
                min={0}
                step="any"
                value={receipt.amountPaid}
                onChange={(e) => updateField('amountPaid', parseNum(e.target.value))}
                style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
              />
            </label>
            <button
              type="button"
              className="btn"
              disabled={!result.ok}
              onClick={handleMatchTotalDue}
            >
              <IconCircleCheck size={16} aria-hidden="true" />
              {ui.matchTotalDueButton}
            </button>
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
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <IconFileTypePdf size={18} aria-hidden="true" />
            {ui.styleSectionTitle}
          </strong>

          <div className="pair">
            <label>
              {ui.paperSizeLabel}
              <select
                value={receipt.paperSize}
                onChange={(e) => updateField('paperSize', e.target.value as PaperSizeId)}
              >
                {PAPER_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {paperSizeLabel(size, ui)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {ui.layoutModeLabel}
              <select
                value={receipt.layoutMode}
                onChange={(e) => updateField('layoutMode', e.target.value as LayoutMode)}
              >
                {LAYOUT_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {layoutModeLabel(mode, ui)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.pdfStyleLabel}
              <select
                value={receipt.pdfStyle}
                onChange={(e) => updateField('pdfStyle', e.target.value as PdfStyleId)}
              >
                {PDF_STYLES.map((style) => (
                  <option key={style} value={style}>
                    {pdfStyleLabel(style, ui)}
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
                    aria-hidden="true"
                    style={{
                      display: 'inline-block',
                      width: '0.8rem',
                      height: '0.8rem',
                      borderRadius: '999px',
                      backgroundColor: preset.hex,
                      border: '1px solid rgba(255,255,255,0.65)',
                    }}
                  />
                  {accentPresetLabel(preset.id, ui)}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right: Summary Stats, Live Preview & Actions */}
      <div className="stack">
        {!result.ok && (
          <div className="panel" role="alert" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <IconAlertTriangle size={18} aria-hidden="true" />
            <span>{mapError(result.error, ui)}</span>
          </div>
        )}

        {pdfError && (
          <div className="panel" role="alert" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <IconAlertTriangle size={18} aria-hidden="true" />
            <span>{pdfError}</span>
          </div>
        )}

        {result.ok && (
          <>
            <div className="pair rent-receipt-no-print" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(9rem, 1fr))' }}>
              <div className="stat">
                <span>{ui.statTotalDue}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {fmt(result.value.totalDue)}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statAmountPaid}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {fmt(result.value.amountPaid)}
                </strong>
              </div>
              <div className="stat">
                <span>
                  {result.value.paymentStatus === 'overpaid'
                    ? ui.statCreditBalance
                    : result.value.paymentStatus === 'paidInFull'
                      ? ui.statusPaidInFull
                      : ui.statRemainingBalance}
                </span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {result.value.paymentStatus === 'overpaid'
                    ? fmt(result.value.creditBalance)
                    : fmt(result.value.remainingBalance)}
                </strong>
              </div>
            </div>

            <div className="panel stack">
              <div className="row rent-receipt-no-print" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <strong>{ui.previewTitle}</strong>
                <span className="meta">
                  {ui.outputFilenameLabel}:{' '}
                  <code className="output" dir="ltr">
                    {filename}
                  </code>
                </span>
              </div>

              <div className="rent-receipt-print-zone stack" style={{ gap: '0.75rem' }}>
                {receipt.layoutMode === 'duplicate' ? (
                  <>
                    <ReceiptPreviewCard
                      receipt={receipt}
                      totals={result.value}
                      ui={ui}
                      dir={dir}
                      copyLabel={ui.tenantCopyLabel}
                      compact
                    />
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.55rem',
                        color: '#64748b',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        letterSpacing: '0.08em',
                      }}
                    >
                      <span style={{ flex: 1, borderTop: '1.5px dashed #94a3b8' }} />
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', whiteSpace: 'nowrap' }}>
                        <IconScissors size={14} aria-hidden="true" />
                        {ui.cutHereLabel.toUpperCase()}
                      </span>
                      <span style={{ flex: 1, borderTop: '1.5px dashed #94a3b8' }} />
                    </div>
                    <ReceiptPreviewCard
                      receipt={receipt}
                      totals={result.value}
                      ui={ui}
                      dir={dir}
                      copyLabel={ui.landlordCopyLabel}
                      compact
                    />
                  </>
                ) : (
                  <ReceiptPreviewCard
                    receipt={receipt}
                    totals={result.value}
                    ui={ui}
                    dir={dir}
                    copyLabel={null}
                    compact={false}
                  />
                )}
              </div>

              <div className="actions rent-receipt-no-print" style={{ flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn primary"
                  disabled={generating}
                  onClick={handleDownloadPdf}
                >
                  <IconFileDownload size={18} aria-hidden="true" />
                  {generating ? ui.generatingPdf : ui.downloadPdfButton}
                </button>
                <button type="button" className="btn" onClick={handlePrint}>
                  <IconPrinter size={18} aria-hidden="true" />
                  {ui.printButton}
                </button>
                <Copy text={textSummary} common={common}>
                  {ui.copySummaryButton}
                </Copy>
              </div>

              {savedNotice && (
                <p className="meta rent-receipt-no-print" role="status" style={{ margin: 0 }}>
                  {savedNotice}
                </p>
              )}

              {result.value.hasNonWinAnsiText && (
                <div
                  className="meta rent-receipt-no-print"
                  style={{ display: 'flex', alignItems: 'flex-start', gap: '0.45rem' }}
                >
                  <IconInfoCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '0.15rem' }} />
                  <span>{ui.winAnsiNotice}</span>
                </div>
              )}
            </div>

            <div className="panel stack rent-receipt-no-print" style={{ gap: '0.35rem' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.9rem' }}>
                <IconInfoCircle size={16} aria-hidden="true" />
                {ui.batchTipTitle}
              </strong>
              <p className="meta" style={{ margin: 0 }}>{ui.batchTipBody}</p>
              <p className="meta" style={{ margin: 0 }}>{ui.privacyNote}</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
