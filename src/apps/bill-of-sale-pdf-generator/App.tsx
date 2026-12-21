import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  IconAlertTriangle,
  IconCheck,
  IconDownload,
  IconEraser,
  IconFileText,
  IconFileTypePdf,
  IconInfoCircle,
  IconRefresh,
  IconShieldCheck,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { getLocale, type AppProps } from '../../lib/model';
import {
  amountToWords,
  buildItemFieldRows,
  buildPlainTextSummary,
  computePricing,
  CONDITION_IDS,
  createDefaultForm,
  createSampleForm,
  CURRENCY_CODES,
  formatMoneyDisplay,
  MAX_ADDRESS_LENGTH,
  MAX_FIELD_LENGTH,
  MAX_NAME_LENGTH,
  MAX_TERMS_LENGTH,
  MAX_WARRANTY_DAYS,
  MIN_WARRANTY_DAYS,
  ODOMETER_STATUS_IDS,
  PAPER_SIZE_IDS,
  PAYMENT_METHOD_IDS,
  sanitizeOutputFilename,
  TEMPLATE_IDS,
  validateBillOfSale,
  type BillOfSaleForm,
  type ConditionId,
  type CurrencyCode,
  type OdometerStatusId,
  type OdometerUnitId,
  type PaperSizeId,
  type PartyInfo,
  type PaymentMethodId,
  type SignatureModeId,
  type TemplateId,
  type ValidationIssue,
  type WarrantyTypeId,
} from './billOfSale';
import { generateBillOfSalePdf } from './pdf';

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

function triggerPdfDownload(bytes: Uint8Array, filename: string): void {
  const blob = new Blob([bytes.slice()], { type: 'application/pdf' });
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
}

function getTemplateLabel(id: TemplateId, ui: Record<string, string>): string {
  switch (id) {
    case 'vehicle':
      return ui.templateVehicle;
    case 'property':
      return ui.templateProperty;
    case 'boat':
      return ui.templateBoat;
    case 'equipment':
      return ui.templateEquipment;
    case 'bicycle':
      return ui.templateBicycle;
  }
}

function getPaymentMethodLabel(id: PaymentMethodId, ui: Record<string, string>): string {
  switch (id) {
    case 'cash':
      return ui.methodCash;
    case 'cashiers_check':
      return ui.methodCashiersCheck;
    case 'wire':
      return ui.methodWire;
    case 'bank_transfer':
      return ui.methodBankTransfer;
    case 'money_order':
      return ui.methodMoneyOrder;
    case 'gift':
      return ui.methodGift;
    case 'trade_cash':
      return ui.methodTradeCash;
  }
}

function getIssueMessage(issue: ValidationIssue, ui: Record<string, string>): string {
  switch (issue.code) {
    case 'seller_name_required':
      return ui.errSellerName;
    case 'buyer_name_required':
      return ui.errBuyerName;
    case 'price_invalid':
      return ui.errPriceInvalid;
    case 'price_out_of_range':
      return ui.errPriceRange;
    case 'tax_invalid':
      return ui.errTaxInvalid;
    case 'deposit_invalid':
      return ui.errDepositInvalid;
    case 'date_invalid':
      return ui.errDateInvalid;
    case 'warranty_days_invalid':
      return ui.errWarrantyDays;
    case 'vin_length_warning':
      return ui.warnVinLength;
    case 'vehicle_desc_recommended':
      return ui.warnVehicleDesc;
    case 'property_desc_recommended':
      return ui.warnPropertyDesc;
    case 'boat_desc_recommended':
      return ui.warnBoatDesc;
    case 'equipment_desc_recommended':
      return ui.warnEquipmentDesc;
    case 'bicycle_desc_recommended':
      return ui.warnBicycleDesc;
  }
}

function SignaturePad({
  label,
  value,
  onChange,
  clearLabel,
  capturedLabel,
  emptyLabel,
}: {
  label: string;
  value: string | null;
  onChange: (dataUrl: string | null) => void;
  clearLabel: string;
  capturedLabel: string;
  emptyLabel: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (value === null) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
  }, [value]);

  function getCoords(e: ReactPointerEvent<HTMLCanvasElement>): { x: number; y: number } | null {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function handlePointerDown(e: ReactPointerEvent<HTMLCanvasElement>) {
    const pt = getCoords(e);
    if (!pt) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    lastPointRef.current = pt;
    const ctx = e.currentTarget.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function handlePointerMove(e: ReactPointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || !lastPointRef.current) return;
    const pt = getCoords(e);
    if (!pt) return;
    const ctx = e.currentTarget.getContext('2d');
    if (!ctx) return;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPointRef.current = pt;
  }

  function finishStroke() {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastPointRef.current = null;
    const canvas = canvasRef.current;
    if (canvas) {
      onChange(canvas.toDataURL('image/png'));
    }
  }

  function handleClear() {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    onChange(null);
  }

  return (
    <div className="stack" style={{ gap: '0.35rem' }}>
      <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
        <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>{label}</span>
        <button
          type="button"
          className="btn"
          onClick={handleClear}
          disabled={!value}
          style={{ padding: '0.25rem 0.55rem', fontSize: '0.8rem' }}
        >
          <IconEraser size={14} aria-hidden />
          {clearLabel}
        </button>
      </div>
      <div
        style={{
          border: '1px solid var(--border, #cbd5e1)',
          borderRadius: '8px',
          background: '#ffffff',
          overflow: 'hidden',
        }}
      >
        <canvas
          ref={canvasRef}
          width={560}
          height={150}
          aria-label={label}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          style={{
            display: 'block',
            width: '100%',
            height: '86px',
            touchAction: 'none',
            cursor: 'crosshair',
          }}
        />
      </div>
      <span className="meta" style={{ margin: 0, fontSize: '0.78rem' }}>
        {value ? capturedLabel : emptyLabel}
      </span>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<BillOfSaleForm>(() => createSampleForm('vehicle'));
  const [sellerSig, setSellerSig] = useState<string | null>(null);
  const [buyerSig, setBuyerSig] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const conditionMap: Record<ConditionId, string> = useMemo(
    () => ({
      new: ui.condNew,
      like_new: ui.condLikeNew,
      good: ui.condGood,
      fair: ui.condFair,
      for_parts: ui.condForParts,
    }),
    [ui.condNew, ui.condLikeNew, ui.condGood, ui.condFair, ui.condForParts],
  );

  const odometerStatusMap: Record<OdometerStatusId, string> = useMemo(
    () => ({
      actual: ui.odoActual,
      exceeds: ui.odoExceeds,
      not_actual: ui.odoNotActual,
    }),
    [ui.odoActual, ui.odoExceeds, ui.odoNotActual],
  );

  const pricing = useMemo(() => computePricing(form), [form]);
  const writtenAmount = useMemo(
    () => amountToWords(pricing.price, form.currency),
    [pricing.price, form.currency],
  );
  const issues = useMemo(() => validateBillOfSale(form), [form]);
  const errors = useMemo(() => issues.filter((i) => i.severity === 'error'), [issues]);
  const warnings = useMemo(() => issues.filter((i) => i.severity === 'warning'), [issues]);

  const itemRows = useMemo(
    () =>
      buildItemFieldRows(form, {
        year: ui.fieldYear,
        make: ui.fieldMake,
        model: ui.fieldModel,
        bodyStyle: ui.fieldBodyStyle,
        color: ui.fieldColor,
        vin: ui.fieldVin,
        odometer: ui.fieldOdometer,
        odometerStatus: ui.fieldOdometerStatus,
        plateOrTitle: ui.fieldPlateOrTitle,
        itemName: ui.fieldItemName,
        brand: ui.fieldBrand,
        serialNumber: ui.fieldSerialNumber,
        condition: ui.fieldCondition,
        accessories: ui.fieldAccessories,
        makeModel: ui.fieldMakeModel,
        lengthFt: ui.fieldLengthFt,
        hullId: ui.fieldHullId,
        motorSerial: ui.fieldMotorSerial,
        registrationNumber: ui.fieldRegistration,
        trailerInfo: ui.fieldTrailerInfo,
        assetId: ui.fieldAssetId,
        meterHours: ui.fieldMeterHours,
        attachments: ui.fieldAttachments,
        itemType: ui.fieldItemType,
        specs: ui.fieldSpecs,
        yes: ui.yesLabel,
        no: ui.noLabel,
        conditionMap,
        odometerStatusMap,
        notProvided: ui.notProvided,
      }),
    [form, ui, conditionMap, odometerStatusMap],
  );

  const templateLabel = getTemplateLabel(form.template, ui);
  const paymentMethodLabel = getPaymentMethodLabel(form.paymentMethod, ui);
  const outputFilename = useMemo(
    () => sanitizeOutputFilename(form.template, form.documentRef),
    [form.template, form.documentRef],
  );

  const plainTextSummary = useMemo(
    () =>
      buildPlainTextSummary(form, itemRows, templateLabel, paymentMethodLabel, {
        docTitle: ui.docTitle,
        templateLabel: ui.templateLabel,
        refLabel: ui.labelRefShort,
        dateLabel: ui.labelDateShort,
        locationLabel: ui.labelLocationShort,
        sellerHeading: ui.sellerHeading,
        buyerHeading: ui.buyerHeading,
        itemHeading: ui.sectionItem,
        paymentHeading: ui.sectionPayment,
        priceLabel: ui.salePriceLabel,
        amountWordsLabel: ui.writtenWordsLabel,
        taxLabel: ui.salesTaxLabel,
        depositLabel: ui.depositPaidLabel,
        balanceDueLabel: ui.balanceDueLabel,
        methodLabel: ui.paymentMethodLabel,
        tradeLabel: ui.tradeDescLabel,
        termsHeading: ui.sectionTerms,
        asIsText: ui.pdfAsIsText,
        limitedWarrantyText: ui.pdfLimitedText,
        lienFreeText: ui.pdfLienFreeText,
        odometerDisclosureText: formatTemplate(ui.pdfOdometerText, {
          reading: form.vehicle.odometer.trim() || ui.notProvided,
          unit: form.vehicle.odometerUnit,
        }),
        additionalTermsLabel: ui.additionalTermsLabel,
        witnessNote: ui.summaryWitnessNote,
        notaryNote: ui.summaryNotaryNote,
        disclaimerText: ui.pdfDisclaimer,
        notProvided: ui.notProvided,
      }),
    [form, itemRows, templateLabel, paymentMethodLabel, ui],
  );

  const sizeUnits = useMemo(
    () => ({ b: ui.unitBytes, kb: ui.unitKb, mb: ui.unitMb }),
    [ui.unitBytes, ui.unitKb, ui.unitMb],
  );

  function updateField<K extends keyof BillOfSaleForm>(key: K, value: BillOfSaleForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrorMsg('');
    setSuccessMsg('');
  }

  function updateParty(role: 'seller' | 'buyer', key: keyof PartyInfo, value: string) {
    setForm((prev) => ({
      ...prev,
      [role]: { ...prev[role], [key]: value },
    }));
    setErrorMsg('');
    setSuccessMsg('');
  }

  function handleTemplateChange(nextTemplate: TemplateId) {
    setForm((prev) => ({
      ...prev,
      template: nextTemplate,
      odometerDisclosure: nextTemplate === 'vehicle',
    }));
    setErrorMsg('');
    setSuccessMsg('');
  }

  function handleFillSample() {
    setForm(createSampleForm(form.template));
    setErrorMsg('');
    setSuccessMsg('');
  }

  function handleReset() {
    setForm(createDefaultForm(form.template));
    setSellerSig(null);
    setBuyerSig(null);
    setErrorMsg('');
    setSuccessMsg('');
  }

  async function handleExportPdf() {
    setErrorMsg('');
    setSuccessMsg('');
    if (errors.length > 0) {
      setErrorMsg(ui.fixErrorsNotice);
      return;
    }

    setExporting(true);
    try {
      const result = await generateBillOfSalePdf(
        form,
        itemRows,
        templateLabel,
        paymentMethodLabel,
        {
          docTitle: ui.docTitle,
          originalBadge: ui.copyBadgeOriginal,
          sellerCopyBadge: ui.copyBadgeSeller,
          buyerCopyBadge: ui.copyBadgeBuyer,
          templateLabel: ui.templateLabel,
          refLabel: ui.labelRefShort,
          dateLabel: ui.labelDateShort,
          locationLabel: ui.labelLocationShort,
          sellerHeading: ui.sellerHeading,
          buyerHeading: ui.buyerHeading,
          itemHeading: ui.sectionItem,
          paymentHeading: ui.sectionPayment,
          priceLabel: ui.salePriceLabel,
          writtenAmountLabel: ui.writtenWordsLabel,
          methodLabel: ui.paymentMethodLabel,
          tradeLabel: ui.tradeDescLabel,
          taxLabel: ui.salesTaxLabel,
          depositLabel: ui.depositPaidLabel,
          balanceDueLabel: ui.balanceDueLabel,
          totalLabel: ui.balanceDueLabel,
          termsHeading: ui.sectionTerms,
          lienFreeText: ui.pdfLienFreeText,
          asIsHeading: ui.pdfAsIsHeading,
          asIsText: ui.pdfAsIsText,
          limitedWarrantyHeading: ui.pdfLimitedHeading,
          limitedWarrantyText: ui.pdfLimitedText,
          odometerHeading: ui.pdfOdometerHeading,
          odometerDisclosureText: ui.pdfOdometerText,
          additionalTermsLabel: ui.additionalTermsLabel,
          signaturesHeading: ui.pdfSignaturesHeading,
          sellerSignatureLabel: ui.pdfSellerSigLabel,
          buyerSignatureLabel: ui.pdfBuyerSigLabel,
          printNameLabel: ui.pdfPrintName,
          dateSignedLabel: ui.pdfDateSigned,
          witnessHeading: ui.pdfWitnessHeading,
          witness1Label: ui.pdfWitness1,
          witness2Label: ui.pdfWitness2,
          notaryHeading: ui.pdfNotaryHeading,
          notaryStateLabel: ui.pdfNotaryState,
          notaryCountyLabel: ui.pdfNotaryCounty,
          notaryBodyText: ui.pdfNotaryBody,
          notarySignatureLabel: ui.pdfNotarySig,
          notaryCommissionLabel: ui.pdfNotaryCommission,
          notarySealLabel: ui.pdfNotarySeal,
          footerDisclaimer: ui.pdfDisclaimer,
          pageLabel: ui.pdfPageIndicator,
          notProvided: ui.notProvided,
        },
        {
          sellerPngDataUrl: sellerSig,
          buyerPngDataUrl: buyerSig,
        },
      );

      triggerPdfDownload(result.bytes, outputFilename);
      setSuccessMsg(
        formatTemplate(ui.pdfSuccess, {
          filename: outputFilename,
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

  const idPrefix = 'bos';
  const paperAspect = form.paperSize === 'a4' ? '210 / 297' : '8.5 / 11';

  return (
    <div className="split">
      {/* LEFT COLUMN — FORM CONTROLS */}
      <div className="stack">
        {/* Disclaimer banner */}
        <div
          className="panel row"
          style={{ gap: '0.6rem', justifyContent: 'flex-start', alignItems: 'flex-start' }}
        >
          <IconInfoCircle size={18} aria-hidden style={{ flexShrink: 0, marginTop: '2px' }} />
          <p className="meta" style={{ margin: 0, fontSize: '0.84rem' }}>
            {ui.disclaimerBanner}
          </p>
        </div>

        {/* 1. Template & Document Meta */}
        <section className="panel stack" aria-label={ui.sectionTemplate}>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong>{ui.sectionTemplate}</strong>
            <div className="actions" style={{ gap: '0.35rem' }}>
              <button
                type="button"
                className="btn"
                disabled={exporting}
                onClick={handleFillSample}
                style={{ fontSize: '0.8rem', padding: '0.3rem 0.6rem' }}
              >
                <IconFileText size={15} aria-hidden />
                {ui.fillSample}
              </button>
              <button
                type="button"
                className="btn"
                disabled={exporting}
                onClick={handleReset}
                style={{ fontSize: '0.8rem', padding: '0.3rem 0.6rem' }}
              >
                <IconRefresh size={15} aria-hidden />
                {ui.resetForm}
              </button>
            </div>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            {TEMPLATE_IDS.map((tpl) => {
              const active = form.template === tpl;
              return (
                <button
                  key={tpl}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  aria-pressed={active}
                  disabled={exporting}
                  onClick={() => handleTemplateChange(tpl)}
                  style={{ fontSize: '0.82rem', padding: '0.35rem 0.65rem' }}
                >
                  {getTemplateLabel(tpl, ui)}
                </button>
              );
            })}
          </div>

          <div className="pair">
            <label htmlFor={`${idPrefix}-paper`}>
              {ui.paperSizeLabel}
              <select
                id={`${idPrefix}-paper`}
                value={form.paperSize}
                disabled={exporting}
                onChange={(e) => updateField('paperSize', e.target.value as PaperSizeId)}
              >
                {PAPER_SIZE_IDS.map((p) => (
                  <option key={p} value={p}>
                    {p === 'letter' ? ui.paperLetter : ui.paperA4}
                  </option>
                ))}
              </select>
            </label>
            <label htmlFor={`${idPrefix}-ref`}>
              {ui.documentRefLabel}
              <input
                id={`${idPrefix}-ref`}
                type="text"
                maxLength={MAX_FIELD_LENGTH}
                value={form.documentRef}
                placeholder={ui.documentRefPlaceholder}
                disabled={exporting}
                onChange={(e) => updateField('documentRef', e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label htmlFor={`${idPrefix}-date`}>
              {ui.transferDateLabel}
              <input
                id={`${idPrefix}-date`}
                type="date"
                value={form.transferDate}
                disabled={exporting}
                onChange={(e) => updateField('transferDate', e.target.value)}
              />
            </label>
            <label htmlFor={`${idPrefix}-location`}>
              {ui.transferLocationLabel}
              <input
                id={`${idPrefix}-location`}
                type="text"
                maxLength={MAX_ADDRESS_LENGTH}
                value={form.transferLocation}
                placeholder={ui.transferLocationPlaceholder}
                disabled={exporting}
                onChange={(e) => updateField('transferLocation', e.target.value)}
              />
            </label>
          </div>
        </section>

        {/* 2. Seller & Buyer Details */}
        <section className="panel stack" aria-label={ui.sectionParties}>
          <strong>{ui.sectionParties}</strong>
          <div className="pair" style={{ alignItems: 'start' }}>
            <div className="stack" style={{ gap: '0.55rem' }}>
              <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>{ui.sellerHeading}</span>
              <label htmlFor={`${idPrefix}-seller-name`}>
                {ui.fullNameLabel}
                <input
                  id={`${idPrefix}-seller-name`}
                  type="text"
                  maxLength={MAX_NAME_LENGTH}
                  value={form.seller.name}
                  placeholder={ui.namePlaceholder}
                  disabled={exporting}
                  onChange={(e) => updateParty('seller', 'name', e.target.value)}
                />
              </label>
              <label htmlFor={`${idPrefix}-seller-addr`}>
                {ui.addressLabel}
                <input
                  id={`${idPrefix}-seller-addr`}
                  type="text"
                  maxLength={MAX_ADDRESS_LENGTH}
                  value={form.seller.address}
                  placeholder={ui.addressPlaceholder}
                  disabled={exporting}
                  onChange={(e) => updateParty('seller', 'address', e.target.value)}
                />
              </label>
              <label htmlFor={`${idPrefix}-seller-csz`}>
                {ui.cityStateZipLabel}
                <input
                  id={`${idPrefix}-seller-csz`}
                  type="text"
                  maxLength={MAX_ADDRESS_LENGTH}
                  value={form.seller.cityStateZip}
                  placeholder={ui.cityStateZipPlaceholder}
                  disabled={exporting}
                  onChange={(e) => updateParty('seller', 'cityStateZip', e.target.value)}
                />
              </label>
              <label htmlFor={`${idPrefix}-seller-phone`}>
                {ui.phoneLabel}
                <input
                  id={`${idPrefix}-seller-phone`}
                  type="tel"
                  maxLength={MAX_FIELD_LENGTH}
                  value={form.seller.phone}
                  placeholder={ui.phonePlaceholder}
                  disabled={exporting}
                  onChange={(e) => updateParty('seller', 'phone', e.target.value)}
                />
              </label>
              <label htmlFor={`${idPrefix}-seller-email`}>
                {ui.emailLabel}
                <input
                  id={`${idPrefix}-seller-email`}
                  type="email"
                  maxLength={MAX_FIELD_LENGTH}
                  value={form.seller.email}
                  placeholder={ui.emailPlaceholder}
                  disabled={exporting}
                  onChange={(e) => updateParty('seller', 'email', e.target.value)}
                />
              </label>
            </div>

            <div className="stack" style={{ gap: '0.55rem' }}>
              <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>{ui.buyerHeading}</span>
              <label htmlFor={`${idPrefix}-buyer-name`}>
                {ui.fullNameLabel}
                <input
                  id={`${idPrefix}-buyer-name`}
                  type="text"
                  maxLength={MAX_NAME_LENGTH}
                  value={form.buyer.name}
                  placeholder={ui.namePlaceholder}
                  disabled={exporting}
                  onChange={(e) => updateParty('buyer', 'name', e.target.value)}
                />
              </label>
              <label htmlFor={`${idPrefix}-buyer-addr`}>
                {ui.addressLabel}
                <input
                  id={`${idPrefix}-buyer-addr`}
                  type="text"
                  maxLength={MAX_ADDRESS_LENGTH}
                  value={form.buyer.address}
                  placeholder={ui.addressPlaceholder}
                  disabled={exporting}
                  onChange={(e) => updateParty('buyer', 'address', e.target.value)}
                />
              </label>
              <label htmlFor={`${idPrefix}-buyer-csz`}>
                {ui.cityStateZipLabel}
                <input
                  id={`${idPrefix}-buyer-csz`}
                  type="text"
                  maxLength={MAX_ADDRESS_LENGTH}
                  value={form.buyer.cityStateZip}
                  placeholder={ui.cityStateZipPlaceholder}
                  disabled={exporting}
                  onChange={(e) => updateParty('buyer', 'cityStateZip', e.target.value)}
                />
              </label>
              <label htmlFor={`${idPrefix}-buyer-phone`}>
                {ui.phoneLabel}
                <input
                  id={`${idPrefix}-buyer-phone`}
                  type="tel"
                  maxLength={MAX_FIELD_LENGTH}
                  value={form.buyer.phone}
                  placeholder={ui.phonePlaceholder}
                  disabled={exporting}
                  onChange={(e) => updateParty('buyer', 'phone', e.target.value)}
                />
              </label>
              <label htmlFor={`${idPrefix}-buyer-email`}>
                {ui.emailLabel}
                <input
                  id={`${idPrefix}-buyer-email`}
                  type="email"
                  maxLength={MAX_FIELD_LENGTH}
                  value={form.buyer.email}
                  placeholder={ui.emailPlaceholder}
                  disabled={exporting}
                  onChange={(e) => updateParty('buyer', 'email', e.target.value)}
                />
              </label>
            </div>
          </div>
        </section>

        {/* 3. Asset / Property Description */}
        <section className="panel stack" aria-label={ui.sectionItem}>
          <strong>
            {ui.sectionItem} — {templateLabel}
          </strong>

          {form.template === 'vehicle' && (
            <>
              <div className="pair">
                <label htmlFor={`${idPrefix}-v-year`}>
                  {ui.fieldYear}
                  <input
                    id={`${idPrefix}-v-year`}
                    type="text"
                    maxLength={10}
                    value={form.vehicle.year}
                    onChange={(e) =>
                      updateField('vehicle', { ...form.vehicle, year: e.target.value })
                    }
                  />
                </label>
                <label htmlFor={`${idPrefix}-v-make`}>
                  {ui.fieldMake}
                  <input
                    id={`${idPrefix}-v-make`}
                    type="text"
                    maxLength={MAX_FIELD_LENGTH}
                    value={form.vehicle.make}
                    onChange={(e) =>
                      updateField('vehicle', { ...form.vehicle, make: e.target.value })
                    }
                  />
                </label>
              </div>
              <div className="pair">
                <label htmlFor={`${idPrefix}-v-model`}>
                  {ui.fieldModel}
                  <input
                    id={`${idPrefix}-v-model`}
                    type="text"
                    maxLength={MAX_FIELD_LENGTH}
                    value={form.vehicle.model}
                    onChange={(e) =>
                      updateField('vehicle', { ...form.vehicle, model: e.target.value })
                    }
                  />
                </label>
                <label htmlFor={`${idPrefix}-v-body`}>
                  {ui.fieldBodyStyle}
                  <input
                    id={`${idPrefix}-v-body`}
                    type="text"
                    maxLength={MAX_FIELD_LENGTH}
                    value={form.vehicle.bodyStyle}
                    onChange={(e) =>
                      updateField('vehicle', { ...form.vehicle, bodyStyle: e.target.value })
                    }
                  />
                </label>
              </div>
              <div className="pair">
                <label htmlFor={`${idPrefix}-v-color`}>
                  {ui.fieldColor}
                  <input
                    id={`${idPrefix}-v-color`}
                    type="text"
                    maxLength={MAX_FIELD_LENGTH}
                    value={form.vehicle.color}
                    onChange={(e) =>
                      updateField('vehicle', { ...form.vehicle, color: e.target.value })
                    }
                  />
                </label>
                <label htmlFor={`${idPrefix}-v-vin`}>
                  {ui.fieldVin}
                  <input
                    id={`${idPrefix}-v-vin`}
                    type="text"
                    maxLength={25}
                    dir="ltr"
                    value={form.vehicle.vin}
                    onChange={(e) =>
                      updateField('vehicle', { ...form.vehicle, vin: e.target.value })
                    }
                  />
                </label>
              </div>
              <div className="pair">
                <label htmlFor={`${idPrefix}-v-odo`}>
                  {ui.fieldOdometer}
                  <input
                    id={`${idPrefix}-v-odo`}
                    type="text"
                    maxLength={20}
                    value={form.vehicle.odometer}
                    onChange={(e) =>
                      updateField('vehicle', { ...form.vehicle, odometer: e.target.value })
                    }
                  />
                </label>
                <label htmlFor={`${idPrefix}-v-odo-unit`}>
                  {ui.fieldOdometerUnit}
                  <select
                    id={`${idPrefix}-v-odo-unit`}
                    value={form.vehicle.odometerUnit}
                    onChange={(e) =>
                      updateField('vehicle', {
                        ...form.vehicle,
                        odometerUnit: e.target.value as OdometerUnitId,
                      })
                    }
                  >
                    <option value="mi">{ui.unitMiles}</option>
                    <option value="km">{ui.unitKm}</option>
                  </select>
                </label>
              </div>
              <div className="pair">
                <label htmlFor={`${idPrefix}-v-odo-status`}>
                  {ui.fieldOdometerStatus}
                  <select
                    id={`${idPrefix}-v-odo-status`}
                    value={form.vehicle.odometerStatus}
                    onChange={(e) =>
                      updateField('vehicle', {
                        ...form.vehicle,
                        odometerStatus: e.target.value as OdometerStatusId,
                      })
                    }
                  >
                    {ODOMETER_STATUS_IDS.map((s) => (
                      <option key={s} value={s}>
                        {odometerStatusMap[s]}
                      </option>
                    ))}
                  </select>
                </label>
                <label htmlFor={`${idPrefix}-v-title`}>
                  {ui.fieldPlateOrTitle}
                  <input
                    id={`${idPrefix}-v-title`}
                    type="text"
                    maxLength={MAX_FIELD_LENGTH}
                    value={form.vehicle.plateOrTitle}
                    onChange={(e) =>
                      updateField('vehicle', { ...form.vehicle, plateOrTitle: e.target.value })
                    }
                  />
                </label>
              </div>
            </>
          )}

          {form.template === 'property' && (
            <>
              <div className="pair">
                <label htmlFor={`${idPrefix}-p-item`}>
                  {ui.fieldItemName}
                  <input
                    id={`${idPrefix}-p-item`}
                    type="text"
                    maxLength={MAX_FIELD_LENGTH}
                    value={form.property.itemName}
                    onChange={(e) =>
                      updateField('property', { ...form.property, itemName: e.target.value })
                    }
                  />
                </label>
                <label htmlFor={`${idPrefix}-p-brand`}>
                  {ui.fieldBrand}
                  <input
                    id={`${idPrefix}-p-brand`}
                    type="text"
                    maxLength={MAX_FIELD_LENGTH}
                    value={form.property.brand}
                    onChange={(e) =>
                      updateField('property', { ...form.property, brand: e.target.value })
                    }
                  />
                </label>
              </div>
              <div className="pair">
                <label htmlFor={`${idPrefix}-p-model`}>
                  {ui.fieldModel}
                  <input
                    id={`${idPrefix}-p-model`}
                    type="text"
                    maxLength={MAX_FIELD_LENGTH}
                    value={form.property.model}
                    onChange={(e) =>
                      updateField('property', { ...form.property, model: e.target.value })
                    }
                  />
                </label>
                <label htmlFor={`${idPrefix}-p-serial`}>
                  {ui.fieldSerialNumber}
                  <input
                    id={`${idPrefix}-p-serial`}
                    type="text"
                    maxLength={MAX_FIELD_LENGTH}
                    dir="ltr"
                    value={form.property.serialNumber}
                    onChange={(e) =>
                      updateField('property', { ...form.property, serialNumber: e.target.value })
                    }
                  />
                </label>
              </div>
              <div className="pair">
                <label htmlFor={`${idPrefix}-p-cond`}>
                  {ui.fieldCondition}
                  <select
                    id={`${idPrefix}-p-cond`}
                    value={form.property.condition}
                    onChange={(e) =>
                      updateField('property', {
                        ...form.property,
                        condition: e.target.value as ConditionId,
                      })
                    }
                  >
                    {CONDITION_IDS.map((c) => (
                      <option key={c} value={c}>
                        {conditionMap[c]}
                      </option>
                    ))}
                  </select>
                </label>
                <label htmlFor={`${idPrefix}-p-acc`}>
                  {ui.fieldAccessories}
                  <input
                    id={`${idPrefix}-p-acc`}
                    type="text"
                    maxLength={MAX_ADDRESS_LENGTH}
                    value={form.property.accessories}
                    onChange={(e) =>
                      updateField('property', { ...form.property, accessories: e.target.value })
                    }
                  />
                </label>
              </div>
            </>
          )}

          {form.template === 'boat' && (
            <>
              <div className="pair">
                <label htmlFor={`${idPrefix}-b-year`}>
                  {ui.fieldYear}
                  <input
                    id={`${idPrefix}-b-year`}
                    type="text"
                    maxLength={10}
                    value={form.boat.year}
                    onChange={(e) => updateField('boat', { ...form.boat, year: e.target.value })}
                  />
                </label>
                <label htmlFor={`${idPrefix}-b-mm`}>
                  {ui.fieldMakeModel}
                  <input
                    id={`${idPrefix}-b-mm`}
                    type="text"
                    maxLength={MAX_FIELD_LENGTH}
                    value={form.boat.makeModel}
                    onChange={(e) =>
                      updateField('boat', { ...form.boat, makeModel: e.target.value })
                    }
                  />
                </label>
              </div>
              <div className="pair">
                <label htmlFor={`${idPrefix}-b-len`}>
                  {ui.fieldLengthFt}
                  <input
                    id={`${idPrefix}-b-len`}
                    type="text"
                    maxLength={20}
                    value={form.boat.lengthFt}
                    onChange={(e) =>
                      updateField('boat', { ...form.boat, lengthFt: e.target.value })
                    }
                  />
                </label>
                <label htmlFor={`${idPrefix}-b-hin`}>
                  {ui.fieldHullId}
                  <input
                    id={`${idPrefix}-b-hin`}
                    type="text"
                    maxLength={32}
                    dir="ltr"
                    value={form.boat.hullId}
                    onChange={(e) => updateField('boat', { ...form.boat, hullId: e.target.value })}
                  />
                </label>
              </div>
              <div className="pair">
                <label htmlFor={`${idPrefix}-b-motor`}>
                  {ui.fieldMotorSerial}
                  <input
                    id={`${idPrefix}-b-motor`}
                    type="text"
                    maxLength={MAX_FIELD_LENGTH}
                    value={form.boat.motorSerial}
                    onChange={(e) =>
                      updateField('boat', { ...form.boat, motorSerial: e.target.value })
                    }
                  />
                </label>
                <label htmlFor={`${idPrefix}-b-reg`}>
                  {ui.fieldRegistration}
                  <input
                    id={`${idPrefix}-b-reg`}
                    type="text"
                    maxLength={MAX_FIELD_LENGTH}
                    value={form.boat.registrationNumber}
                    onChange={(e) =>
                      updateField('boat', { ...form.boat, registrationNumber: e.target.value })
                    }
                  />
                </label>
              </div>
              <label className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start' }}>
                <input
                  type="checkbox"
                  checked={form.boat.trailerIncluded}
                  onChange={(e) =>
                    updateField('boat', { ...form.boat, trailerIncluded: e.target.checked })
                  }
                />
                <span>{ui.fieldTrailerIncluded}</span>
              </label>
              {form.boat.trailerIncluded && (
                <label htmlFor={`${idPrefix}-b-trailer`}>
                  {ui.fieldTrailerInfo}
                  <input
                    id={`${idPrefix}-b-trailer`}
                    type="text"
                    maxLength={MAX_ADDRESS_LENGTH}
                    value={form.boat.trailerInfo}
                    onChange={(e) =>
                      updateField('boat', { ...form.boat, trailerInfo: e.target.value })
                    }
                  />
                </label>
              )}
            </>
          )}

          {form.template === 'equipment' && (
            <>
              <div className="pair">
                <label htmlFor={`${idPrefix}-e-year`}>
                  {ui.fieldYear}
                  <input
                    id={`${idPrefix}-e-year`}
                    type="text"
                    maxLength={10}
                    value={form.equipment.year}
                    onChange={(e) =>
                      updateField('equipment', { ...form.equipment, year: e.target.value })
                    }
                  />
                </label>
                <label htmlFor={`${idPrefix}-e-mm`}>
                  {ui.fieldMakeModel}
                  <input
                    id={`${idPrefix}-e-mm`}
                    type="text"
                    maxLength={MAX_FIELD_LENGTH}
                    value={form.equipment.makeModel}
                    onChange={(e) =>
                      updateField('equipment', { ...form.equipment, makeModel: e.target.value })
                    }
                  />
                </label>
              </div>
              <div className="pair">
                <label htmlFor={`${idPrefix}-e-asset`}>
                  {ui.fieldAssetId}
                  <input
                    id={`${idPrefix}-e-asset`}
                    type="text"
                    maxLength={MAX_FIELD_LENGTH}
                    value={form.equipment.assetId}
                    onChange={(e) =>
                      updateField('equipment', { ...form.equipment, assetId: e.target.value })
                    }
                  />
                </label>
                <label htmlFor={`${idPrefix}-e-serial`}>
                  {ui.fieldSerialNumber}
                  <input
                    id={`${idPrefix}-e-serial`}
                    type="text"
                    maxLength={MAX_FIELD_LENGTH}
                    dir="ltr"
                    value={form.equipment.serialNumber}
                    onChange={(e) =>
                      updateField('equipment', { ...form.equipment, serialNumber: e.target.value })
                    }
                  />
                </label>
              </div>
              <div className="pair">
                <label htmlFor={`${idPrefix}-e-hrs`}>
                  {ui.fieldMeterHours}
                  <input
                    id={`${idPrefix}-e-hrs`}
                    type="text"
                    maxLength={40}
                    value={form.equipment.meterHours}
                    onChange={(e) =>
                      updateField('equipment', { ...form.equipment, meterHours: e.target.value })
                    }
                  />
                </label>
                <label htmlFor={`${idPrefix}-e-cond`}>
                  {ui.fieldCondition}
                  <select
                    id={`${idPrefix}-e-cond`}
                    value={form.equipment.condition}
                    onChange={(e) =>
                      updateField('equipment', {
                        ...form.equipment,
                        condition: e.target.value as ConditionId,
                      })
                    }
                  >
                    {CONDITION_IDS.map((c) => (
                      <option key={c} value={c}>
                        {conditionMap[c]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label htmlFor={`${idPrefix}-e-att`}>
                {ui.fieldAttachments}
                <input
                  id={`${idPrefix}-e-att`}
                  type="text"
                  maxLength={MAX_ADDRESS_LENGTH}
                  value={form.equipment.attachments}
                  onChange={(e) =>
                    updateField('equipment', { ...form.equipment, attachments: e.target.value })
                  }
                />
              </label>
            </>
          )}

          {form.template === 'bicycle' && (
            <>
              <div className="pair">
                <label htmlFor={`${idPrefix}-c-type`}>
                  {ui.fieldItemType}
                  <input
                    id={`${idPrefix}-c-type`}
                    type="text"
                    maxLength={MAX_FIELD_LENGTH}
                    value={form.bicycle.itemType}
                    onChange={(e) =>
                      updateField('bicycle', { ...form.bicycle, itemType: e.target.value })
                    }
                  />
                </label>
                <label htmlFor={`${idPrefix}-c-bm`}>
                  {ui.fieldMakeModel}
                  <input
                    id={`${idPrefix}-c-bm`}
                    type="text"
                    maxLength={MAX_FIELD_LENGTH}
                    value={form.bicycle.brandModel}
                    onChange={(e) =>
                      updateField('bicycle', { ...form.bicycle, brandModel: e.target.value })
                    }
                  />
                </label>
              </div>
              <label htmlFor={`${idPrefix}-c-specs`}>
                {ui.fieldSpecs}
                <input
                  id={`${idPrefix}-c-specs`}
                  type="text"
                  maxLength={MAX_ADDRESS_LENGTH}
                  value={form.bicycle.specs}
                  onChange={(e) =>
                    updateField('bicycle', { ...form.bicycle, specs: e.target.value })
                  }
                />
              </label>
              <div className="pair">
                <label htmlFor={`${idPrefix}-c-serial`}>
                  {ui.fieldSerialNumber}
                  <input
                    id={`${idPrefix}-c-serial`}
                    type="text"
                    maxLength={MAX_FIELD_LENGTH}
                    dir="ltr"
                    value={form.bicycle.serialNumber}
                    onChange={(e) =>
                      updateField('bicycle', { ...form.bicycle, serialNumber: e.target.value })
                    }
                  />
                </label>
                <label htmlFor={`${idPrefix}-c-cond`}>
                  {ui.fieldCondition}
                  <select
                    id={`${idPrefix}-c-cond`}
                    value={form.bicycle.condition}
                    onChange={(e) =>
                      updateField('bicycle', {
                        ...form.bicycle,
                        condition: e.target.value as ConditionId,
                      })
                    }
                  >
                    {CONDITION_IDS.map((c) => (
                      <option key={c} value={c}>
                        {conditionMap[c]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label htmlFor={`${idPrefix}-c-acc`}>
                {ui.fieldAccessories}
                <input
                  id={`${idPrefix}-c-acc`}
                  type="text"
                  maxLength={MAX_ADDRESS_LENGTH}
                  value={form.bicycle.accessories}
                  onChange={(e) =>
                    updateField('bicycle', { ...form.bicycle, accessories: e.target.value })
                  }
                />
              </label>
            </>
          )}
        </section>

        {/* 4. Purchase Price & Payment */}
        <section className="panel stack" aria-label={ui.sectionPayment}>
          <strong>{ui.sectionPayment}</strong>
          <div className="pair">
            <label htmlFor={`${idPrefix}-currency`}>
              {ui.currencyLabel}
              <select
                id={`${idPrefix}-currency`}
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
            <label htmlFor={`${idPrefix}-method`}>
              {ui.paymentMethodLabel}
              <select
                id={`${idPrefix}-method`}
                value={form.paymentMethod}
                onChange={(e) => updateField('paymentMethod', e.target.value as PaymentMethodId)}
              >
                {PAYMENT_METHOD_IDS.map((m) => (
                  <option key={m} value={m}>
                    {getPaymentMethodLabel(m, ui)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="pair">
            <label htmlFor={`${idPrefix}-price`}>
              {ui.salePriceLabel}
              <input
                id={`${idPrefix}-price`}
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={form.paymentMethod === 'gift' ? '0.00' : form.salePrice}
                placeholder={ui.pricePlaceholder}
                disabled={form.paymentMethod === 'gift' || exporting}
                onChange={(e) => updateField('salePrice', e.target.value)}
              />
            </label>
            <label htmlFor={`${idPrefix}-tax`}>
              {ui.salesTaxLabel}
              <input
                id={`${idPrefix}-tax`}
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={form.salesTax}
                placeholder="0.00"
                disabled={exporting}
                onChange={(e) => updateField('salesTax', e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label htmlFor={`${idPrefix}-deposit`}>
              {ui.depositPaidLabel}
              <input
                id={`${idPrefix}-deposit`}
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={form.depositPaid}
                placeholder="0.00"
                disabled={exporting}
                onChange={(e) => updateField('depositPaid', e.target.value)}
              />
            </label>
            <div className="stack" style={{ gap: '0.2rem', justifyContent: 'center' }}>
              <span className="meta" style={{ margin: 0, fontSize: '0.78rem' }}>
                {ui.balanceDueLabel}
              </span>
              <strong style={{ fontSize: '1.15rem' }}>
                {formatMoneyDisplay(pricing.balanceDue, form.currency)}
              </strong>
            </div>
          </div>

          {form.paymentMethod === 'trade_cash' && (
            <label htmlFor={`${idPrefix}-trade`}>
              {ui.tradeDescLabel}
              <input
                id={`${idPrefix}-trade`}
                type="text"
                maxLength={MAX_ADDRESS_LENGTH}
                value={form.tradeDescription}
                placeholder={ui.tradeDescPlaceholder}
                onChange={(e) => updateField('tradeDescription', e.target.value)}
              />
            </label>
          )}

          <div
            style={{
              padding: '0.55rem 0.75rem',
              borderRadius: '8px',
              background: 'var(--bg-soft, #f1f5f9)',
              fontSize: '0.86rem',
            }}
          >
            <span className="meta" style={{ margin: 0, display: 'block', fontSize: '0.75rem' }}>
              {ui.writtenWordsLabel}
            </span>
            <code className="output" dir="ltr" style={{ fontWeight: 600 }}>
              {writtenAmount || ui.notProvided}
            </code>
          </div>
        </section>

        {/* 5. Condition, Warranty & Legal Blocks */}
        <section className="panel stack" aria-label={ui.sectionTerms}>
          <strong>{ui.sectionTerms}</strong>

          <div className="actions" role="group" aria-label={ui.warrantyLabel} style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
            <button
              type="button"
              className={form.warrantyType === 'as_is' ? 'btn primary' : 'btn'}
              aria-pressed={form.warrantyType === 'as_is'}
              onClick={() => updateField('warrantyType', 'as_is' as WarrantyTypeId)}
            >
              {ui.warrantyAsIs}
            </button>
            <button
              type="button"
              className={form.warrantyType === 'limited' ? 'btn primary' : 'btn'}
              aria-pressed={form.warrantyType === 'limited'}
              onClick={() => updateField('warrantyType', 'limited' as WarrantyTypeId)}
            >
              {ui.warrantyLimited}
            </button>
          </div>

          {form.warrantyType === 'limited' && (
            <div className="stack" style={{ gap: '0.5rem' }}>
              <label htmlFor={`${idPrefix}-warranty-days`}>
                {ui.warrantyDaysLabel}
                <input
                  id={`${idPrefix}-warranty-days`}
                  type="number"
                  min={MIN_WARRANTY_DAYS}
                  max={MAX_WARRANTY_DAYS}
                  value={form.warrantyDays}
                  onChange={(e) => updateField('warrantyDays', Number(e.target.value))}
                />
              </label>
              <label htmlFor={`${idPrefix}-warranty-terms`}>
                {ui.warrantyTermsLabel}
                <textarea
                  id={`${idPrefix}-warranty-terms`}
                  rows={2}
                  maxLength={MAX_TERMS_LENGTH}
                  value={form.warrantyTerms}
                  placeholder={ui.warrantyTermsPlaceholder}
                  onChange={(e) => updateField('warrantyTerms', e.target.value)}
                />
              </label>
            </div>
          )}

          <label className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start' }}>
            <input
              type="checkbox"
              checked={form.lienFreeStatement}
              onChange={(e) => updateField('lienFreeStatement', e.target.checked)}
            />
            <span>{ui.lienFreeLabel}</span>
          </label>

          {form.template === 'vehicle' && (
            <label className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start' }}>
              <input
                type="checkbox"
                checked={form.odometerDisclosure}
                onChange={(e) => updateField('odometerDisclosure', e.target.checked)}
              />
              <span>{ui.odometerDisclosureLabel}</span>
            </label>
          )}

          <label className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start' }}>
            <input
              type="checkbox"
              checked={form.includeWitnesses}
              onChange={(e) => updateField('includeWitnesses', e.target.checked)}
            />
            <span>{ui.includeWitnessesLabel}</span>
          </label>

          <label className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start' }}>
            <input
              type="checkbox"
              checked={form.includeNotary}
              onChange={(e) => updateField('includeNotary', e.target.checked)}
            />
            <span>{ui.includeNotaryLabel}</span>
          </label>

          <label className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start' }}>
            <input
              type="checkbox"
              checked={form.duplicateCopies}
              onChange={(e) => updateField('duplicateCopies', e.target.checked)}
            />
            <span>{ui.duplicateCopiesLabel}</span>
          </label>

          <label htmlFor={`${idPrefix}-additional-terms`}>
            {ui.additionalTermsLabel}
            <textarea
              id={`${idPrefix}-additional-terms`}
              rows={2}
              maxLength={MAX_TERMS_LENGTH}
              value={form.additionalTerms}
              placeholder={ui.additionalTermsPlaceholder}
              onChange={(e) => updateField('additionalTerms', e.target.value)}
            />
          </label>
        </section>

        {/* 6. Signatures */}
        <section className="panel stack" aria-label={ui.sectionSignatures}>
          <strong>{ui.sectionSignatures}</strong>
          <div className="actions" role="group" aria-label={ui.sigModeLabel} style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
            <button
              type="button"
              className={form.signatureMode === 'blank' ? 'btn primary' : 'btn'}
              aria-pressed={form.signatureMode === 'blank'}
              onClick={() => updateField('signatureMode', 'blank' as SignatureModeId)}
            >
              {ui.sigModeBlank}
            </button>
            <button
              type="button"
              className={form.signatureMode === 'drawn' ? 'btn primary' : 'btn'}
              aria-pressed={form.signatureMode === 'drawn'}
              onClick={() => updateField('signatureMode', 'drawn' as SignatureModeId)}
            >
              {ui.sigModeDrawn}
            </button>
          </div>

          {form.signatureMode === 'drawn' && (
            <div className="stack" style={{ gap: '0.75rem' }}>
              <SignaturePad
                label={ui.sellerSigPadLabel}
                value={sellerSig}
                onChange={setSellerSig}
                clearLabel={ui.clearSignature}
                capturedLabel={ui.sigCaptured}
                emptyLabel={ui.sigEmpty}
              />
              <SignaturePad
                label={ui.buyerSigPadLabel}
                value={buyerSig}
                onChange={setBuyerSig}
                clearLabel={ui.clearSignature}
                capturedLabel={ui.sigCaptured}
                emptyLabel={ui.sigEmpty}
              />
              <p className="meta" style={{ margin: 0, fontSize: '0.8rem' }}>
                {ui.sigHint}
              </p>
            </div>
          )}
        </section>

        {/* 7. Validation & Export Actions */}
        <section className="panel stack">
          {errors.length > 0 && (
            <div role="alert" className="stack" style={{ gap: '0.25rem', color: '#b91c1c' }}>
              {errors.map((issue) => (
                <div
                  key={`${issue.field}-${issue.code}`}
                  className="row"
                  style={{ gap: '0.4rem', justifyContent: 'flex-start', fontSize: '0.86rem' }}
                >
                  <IconAlertTriangle size={15} aria-hidden style={{ flexShrink: 0 }} />
                  <span>{getIssueMessage(issue, ui)}</span>
                </div>
              ))}
            </div>
          )}

          {warnings.length > 0 && (
            <div className="stack" style={{ gap: '0.25rem', color: '#b45309' }}>
              {warnings.map((issue) => (
                <div
                  key={`${issue.field}-${issue.code}`}
                  className="row"
                  style={{ gap: '0.4rem', justifyContent: 'flex-start', fontSize: '0.84rem' }}
                >
                  <IconInfoCircle size={15} aria-hidden style={{ flexShrink: 0 }} />
                  <span>{getIssueMessage(issue, ui)}</span>
                </div>
              ))}
            </div>
          )}

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn primary"
              disabled={exporting || errors.length > 0}
              onClick={() => void handleExportPdf()}
            >
              <IconDownload size={18} aria-hidden />
              {exporting ? ui.generatingPdf : ui.downloadPdf}
            </button>

            <Copy text={plainTextSummary} common={common}>
              {ui.copySummary}
            </Copy>
          </div>

          <p className="meta" style={{ margin: 0, fontSize: '0.78rem' }}>
            {ui.winAnsiNotice}
          </p>

          {errorMsg && (
            <p role="alert" style={{ margin: 0, color: '#b91c1c', fontSize: '0.88rem' }}>
              {errorMsg}
            </p>
          )}

          {successMsg && (
            <p role="status" style={{ margin: 0, fontSize: '0.88rem' }}>
              <IconFileTypePdf
                size={16}
                aria-hidden
                style={{ verticalAlign: '-3px', marginInlineEnd: '0.35rem' }}
              />
              {successMsg}
            </p>
          )}
        </section>
      </div>

      {/* RIGHT COLUMN — LIVE PAPER PREVIEW & SUMMARY STATS */}
      <div className="stack">
        {/* Quick Stats */}
        <div className="panel pair" style={{ gap: '0.75rem' }}>
          <div className="stat">
            <span className="meta">{ui.statBalance}</span>
            <strong>{formatMoneyDisplay(pricing.balanceDue, form.currency)}</strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statPages}</span>
            <strong>{form.duplicateCopies ? ui.copiesDuplicate : ui.copiesSingle}</strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statStatus}</span>
            <strong
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                color: errors.length > 0 ? '#b91c1c' : '#15803d',
              }}
            >
              {errors.length > 0 ? (
                <IconAlertTriangle size={16} aria-hidden />
              ) : (
                <IconCheck size={16} aria-hidden />
              )}
              {errors.length > 0
                ? formatTemplate(ui.statusIssues, { count: errors.length })
                : ui.statusReady}
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statFilename}</span>
            <code className="output" dir="ltr" style={{ fontSize: '0.78rem', wordBreak: 'break-all' }}>
              {outputFilename}
            </code>
          </div>
        </div>

        {/* Live Paper Preview */}
        <section className="panel stack" aria-label={ui.previewHeading}>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong>{ui.previewHeading}</strong>
            <span
              className="meta"
              style={{
                margin: 0,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                fontSize: '0.78rem',
              }}
            >
              <IconShieldCheck size={15} aria-hidden />
              {form.paperSize === 'letter' ? ui.paperLetter : ui.paperA4}
            </span>
          </div>

          <div
            dir="ltr"
            style={{
              background: '#ffffff',
              color: '#1e293b',
              border: '1px solid #cbd5e1',
              borderRadius: '6px',
              boxShadow: '0 4px 18px rgba(15, 23, 42, 0.08)',
              padding: 'clamp(0.85rem, 2.5vw, 1.45rem)',
              aspectRatio: paperAspect,
              overflowY: 'auto',
              fontSize: '0.78rem',
              lineHeight: 1.4,
              fontFamily: 'Helvetica, Arial, sans-serif',
            }}
          >
            {/* Masthead */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: '0.5rem',
                borderBottom: '2px solid #1e4a75',
                paddingBottom: '0.55rem',
                marginBottom: '0.75rem',
              }}
            >
              <div>
                <div style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a' }}>
                  {ui.docTitle.toUpperCase()}
                </div>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#1e4a75' }}>
                  {templateLabel}
                </div>
                <div style={{ fontSize: '0.68rem', color: '#64748b', marginTop: '0.15rem' }}>
                  {form.documentRef.trim() ? `${ui.labelRefShort}: ${form.documentRef.trim()}  |  ` : ''}
                  {ui.labelDateShort}: {form.transferDate || ui.notProvided}
                  {form.transferLocation.trim()
                    ? `  |  ${ui.labelLocationShort}: ${form.transferLocation.trim()}`
                    : ''}
                </div>
              </div>
              <span
                style={{
                  fontSize: '0.62rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  color: '#1e4a75',
                  border: '1px solid #1e4a75',
                  background: '#f1f5f9',
                  padding: '0.15rem 0.45rem',
                  borderRadius: '3px',
                  whiteSpace: 'nowrap',
                }}
              >
                {form.duplicateCopies ? ui.copyBadgeSeller : ui.copyBadgeOriginal}
              </span>
            </div>

            {/* Seller & Buyer Cards */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                gap: '0.5rem',
                marginBottom: '0.75rem',
              }}
            >
              {([
                { label: ui.sellerHeading, party: form.seller, empty: ui.previewEmptySeller },
                { label: ui.buyerHeading, party: form.buyer, empty: ui.previewEmptyBuyer },
              ] as const).map((entry) => (
                <div
                  key={entry.label}
                  style={{
                    border: '1px solid #cbd5e1',
                    borderRadius: '3px',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      background: '#f1f5f9',
                      borderBottom: '1px solid #cbd5e1',
                      padding: '0.2rem 0.45rem',
                      fontSize: '0.62rem',
                      fontWeight: 700,
                      color: '#1e4a75',
                      textTransform: 'uppercase',
                    }}
                  >
                    {entry.label}
                  </div>
                  <div style={{ padding: '0.35rem 0.45rem', fontSize: '0.7rem' }}>
                    <div style={{ fontWeight: 700, color: '#0f172a' }}>
                      {entry.party.name.trim() || entry.empty}
                    </div>
                    {entry.party.address.trim() && <div>{entry.party.address.trim()}</div>}
                    {entry.party.cityStateZip.trim() && <div>{entry.party.cityStateZip.trim()}</div>}
                    {(entry.party.phone.trim() || entry.party.email.trim()) && (
                      <div style={{ color: '#475569', fontSize: '0.65rem' }}>
                        {[entry.party.phone.trim(), entry.party.email.trim()]
                          .filter(Boolean)
                          .join(' | ')}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Item Description */}
            <div
              style={{
                background: '#eaf1f8',
                borderBottom: '1.5px solid #1e4a75',
                padding: '0.18rem 0.45rem',
                fontSize: '0.64rem',
                fontWeight: 700,
                color: '#1e4a75',
                textTransform: 'uppercase',
              }}
            >
              {ui.sectionItem}
            </div>
            <div className="table-scroll" style={{ marginBottom: '0.75rem' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.69rem' }}>
                <tbody>
                  {itemRows.map((row, idx) => (
                    <tr
                      key={row.key}
                      style={{
                        background: idx % 2 === 1 ? '#f8fafc' : '#ffffff',
                        borderBottom: '1px solid #e2e8f0',
                      }}
                    >
                      <th
                        style={{
                          textAlign: 'left',
                          padding: '0.24rem 0.45rem',
                          color: '#64748b',
                          fontWeight: 700,
                          width: '38%',
                        }}
                      >
                        {row.key}
                      </th>
                      <td style={{ padding: '0.24rem 0.45rem', color: '#0f172a' }}>{row.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Payment Summary */}
            <div
              style={{
                background: '#eaf1f8',
                borderBottom: '1.5px solid #1e4a75',
                padding: '0.18rem 0.45rem',
                fontSize: '0.64rem',
                fontWeight: 700,
                color: '#1e4a75',
                textTransform: 'uppercase',
              }}
            >
              {ui.sectionPayment}
            </div>
            <div
              style={{
                border: '1px solid #cbd5e1',
                padding: '0.5rem',
                marginBottom: '0.75rem',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                  marginBottom: '0.35rem',
                }}
              >
                <div>
                  <div style={{ fontSize: '0.6rem', color: '#64748b', fontWeight: 700 }}>
                    {ui.salePriceLabel.toUpperCase()}
                  </div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#1e4a75' }}>
                    {formatMoneyDisplay(pricing.price, form.currency)}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.6rem', color: '#64748b', fontWeight: 700 }}>
                    {ui.paymentMethodLabel.toUpperCase()}
                  </div>
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0f172a' }}>
                    {paymentMethodLabel}
                  </div>
                </div>
              </div>
              <div style={{ fontSize: '0.68rem', color: '#334155', fontStyle: 'italic' }}>
                {ui.writtenWordsLabel}: {writtenAmount || ui.notProvided}
              </div>
              {pricing.tax > 0 && (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.69rem',
                    marginTop: '0.25rem',
                    borderTop: '1px solid #e2e8f0',
                    paddingTop: '0.2rem',
                  }}
                >
                  <span>{ui.salesTaxLabel}</span>
                  <strong>{formatMoneyDisplay(pricing.tax, form.currency)}</strong>
                </div>
              )}
              {pricing.deposit > 0 && (
                <>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '0.69rem',
                      marginTop: '0.15rem',
                    }}
                  >
                    <span>{ui.depositPaidLabel}</span>
                    <strong>{formatMoneyDisplay(pricing.deposit, form.currency)}</strong>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      color: '#1e4a75',
                      marginTop: '0.15rem',
                    }}
                  >
                    <span>{ui.balanceDueLabel}</span>
                    <span>{formatMoneyDisplay(pricing.balanceDue, form.currency)}</span>
                  </div>
                </>
              )}
            </div>

            {/* Terms & Disclosures */}
            <div
              style={{
                background: '#eaf1f8',
                borderBottom: '1.5px solid #1e4a75',
                padding: '0.18rem 0.45rem',
                fontSize: '0.64rem',
                fontWeight: 700,
                color: '#1e4a75',
                textTransform: 'uppercase',
                marginBottom: '0.35rem',
              }}
            >
              {ui.sectionTerms}
            </div>
            <div style={{ fontSize: '0.65rem', color: '#334155', marginBottom: '0.7rem' }}>
              {form.lienFreeStatement && <p style={{ margin: '0 0 0.3rem' }}>{ui.pdfLienFreeText}</p>}
              {form.warrantyType === 'as_is' ? (
                <p style={{ margin: '0 0 0.3rem' }}>
                  <strong>{ui.pdfAsIsHeading.toUpperCase()}:</strong> {ui.pdfAsIsText}
                </p>
              ) : (
                <p style={{ margin: '0 0 0.3rem' }}>
                  <strong>{ui.pdfLimitedHeading.toUpperCase()}:</strong>{' '}
                  {formatTemplate(ui.pdfLimitedText, { days: form.warrantyDays })}{' '}
                  {form.warrantyTerms.trim()}
                </p>
              )}
              {form.template === 'vehicle' && form.odometerDisclosure && (
                <p style={{ margin: '0 0 0.3rem' }}>
                  <strong>{ui.pdfOdometerHeading.toUpperCase()}:</strong>{' '}
                  {formatTemplate(ui.pdfOdometerText, {
                    reading: form.vehicle.odometer.trim() || ui.notProvided,
                    unit: form.vehicle.odometerUnit,
                  })}
                </p>
              )}
              {form.additionalTerms.trim() && (
                <p style={{ margin: 0 }}>
                  <strong>{ui.additionalTermsLabel}:</strong> {form.additionalTerms.trim()}
                </p>
              )}
            </div>

            {/* Signatures */}
            <div
              style={{
                background: '#eaf1f8',
                borderBottom: '1.5px solid #1e4a75',
                padding: '0.18rem 0.45rem',
                fontSize: '0.64rem',
                fontWeight: 700,
                color: '#1e4a75',
                textTransform: 'uppercase',
                marginBottom: '0.45rem',
              }}
            >
              {ui.pdfSignaturesHeading}
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: '0.75rem',
                marginBottom: '0.65rem',
              }}
            >
              {([
                {
                  sigLabel: ui.pdfSellerSigLabel,
                  name: form.seller.name,
                  img: form.signatureMode === 'drawn' ? sellerSig : null,
                },
                {
                  sigLabel: ui.pdfBuyerSigLabel,
                  name: form.buyer.name,
                  img: form.signatureMode === 'drawn' ? buyerSig : null,
                },
              ] as const).map((slot) => (
                <div key={slot.sigLabel}>
                  <div
                    style={{
                      height: '32px',
                      display: 'flex',
                      alignItems: 'flex-end',
                      borderBottom: '1px solid #334155',
                      marginBottom: '0.2rem',
                    }}
                  >
                    {slot.img && (
                      <img
                        src={slot.img}
                        alt={slot.sigLabel}
                        style={{ maxHeight: '28px', maxWidth: '100%', objectFit: 'contain' }}
                      />
                    )}
                  </div>
                  <div style={{ fontSize: '0.62rem', fontWeight: 700, color: '#64748b' }}>
                    {slot.sigLabel}
                  </div>
                  <div style={{ fontSize: '0.64rem' }}>
                    {ui.pdfPrintName}: {slot.name.trim() || '______________'}
                  </div>
                </div>
              ))}
            </div>

            {form.includeWitnesses && (
              <div
                style={{
                  borderTop: '1px dashed #cbd5e1',
                  paddingTop: '0.35rem',
                  marginBottom: '0.45rem',
                  fontSize: '0.62rem',
                  color: '#475569',
                }}
              >
                {ui.pdfWitnessHeading}: {ui.pdfWitness1} / {ui.pdfWitness2}
              </div>
            )}

            {form.includeNotary && (
              <div
                style={{
                  border: '1px solid #475569',
                  background: '#f8fafc',
                  padding: '0.35rem 0.45rem',
                  marginBottom: '0.45rem',
                  fontSize: '0.62rem',
                  color: '#334155',
                }}
              >
                <strong>{ui.pdfNotaryHeading.toUpperCase()}</strong> — {ui.pdfNotaryState} /{' '}
                {ui.pdfNotaryCounty} [{ui.pdfNotarySeal}]
              </div>
            )}

            <div
              style={{
                borderTop: '1px solid #e2e8f0',
                paddingTop: '0.3rem',
                fontSize: '0.6rem',
                fontStyle: 'italic',
                color: '#64748b',
              }}
            >
              {ui.pdfDisclaimer}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
