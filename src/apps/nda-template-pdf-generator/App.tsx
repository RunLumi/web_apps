import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  IconAlertTriangle,
  IconCheck,
  IconDownload,
  IconEraser,
  IconFileText,
  IconFileTypePdf,
  IconInfoCircle,
  IconPrinter,
  IconRefresh,
  IconShieldCheck,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { getLocale, type AppProps } from '../../lib/model';
import {
  AGREEMENT_TYPES,
  buildMarkdownNda,
  buildNdaDocument,
  buildPlainTextNda,
  countActiveClauses,
  createDefaultForm,
  createSampleForm,
  ENTITY_TYPES,
  formatTemplate,
  MAX_ADDRESS_LENGTH,
  MAX_FIELD_LENGTH,
  MAX_NAME_LENGTH,
  MAX_NOTES_LENGTH,
  MAX_PURPOSE_LENGTH,
  NON_SOLICIT_MONTHS_OPTIONS,
  PAPER_SIZE_IDS,
  PAPER_SPECS,
  PRINT_PRESETS,
  PURPOSE_PRESETS,
  RETURN_DAYS_OPTIONS,
  sanitizeOutputBasename,
  TERM_OPTIONS,
  validateNda,
  type AgreementType,
  type EntityType,
  type NdaDocumentLabels,
  type NdaForm,
  type NdaParty,
  type NonSolicitMonthsOption,
  type PaperSizeId,
  type PrintPreset,
  type PurposePreset,
  type ReturnDaysOption,
  type SignatureMode,
  type TermOption,
  type ValidationIssue,
} from './nda';
import { generateNdaPdf } from './pdf';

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

function getIssueMessage(issue: ValidationIssue, ui: Record<string, string>): string {
  switch (issue.code) {
    case 'party_a_name_required':
      return ui.errPartyAName;
    case 'party_b_name_required':
      return ui.errPartyBName;
    case 'effective_date_invalid':
      return ui.errEffectiveDate;
    case 'purpose_required':
      return ui.errPurposeRequired;
    case 'governing_law_required':
      return ui.errGoverningLaw;
    case 'party_a_signatory_recommended':
      return ui.warnPartyASignatory;
    case 'party_b_signatory_recommended':
      return ui.warnPartyBSignatory;
    case 'dispute_venue_recommended':
      return ui.warnDisputeVenue;
    case 'residual_knowledge_caution':
      return ui.warnResidualCaution;
  }
}

function getPresetLabel(preset: PrintPreset, ui: Record<string, string>): string {
  switch (preset) {
    case 'classic_serif':
      return ui.presetClassicSerif;
    case 'modern_sans':
      return ui.presetModernSans;
    case 'minimal_brief':
      return ui.presetMinimalBrief;
  }
}

function getPurposeLabel(preset: PurposePreset, ui: Record<string, string>): string {
  switch (preset) {
    case 'product_partnership':
      return ui.purposeProductPartnership;
    case 'software_dev':
      return ui.purposeSoftwareDev;
    case 'investor_pitch':
      return ui.purposeInvestorPitch;
    case 'ma_exploration':
      return ui.purposeMaExploration;
    case 'custom':
      return ui.purposeCustom;
  }
}

function getTermLabel(term: TermOption, ui: Record<string, string>): string {
  switch (term) {
    case '1':
      return ui.term1Year;
    case '2':
      return ui.term2Years;
    case '3':
      return ui.term3Years;
    case '5':
      return ui.term5Years;
    case 'indefinite':
      return ui.termIndefinite;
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
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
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
    ctx.lineWidth = 3.0;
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
        <span style={{ fontWeight: 600, fontSize: '0.86rem' }}>{label}</span>
        <button
          type="button"
          className="btn"
          onClick={handleClear}
          disabled={!value}
          style={{ padding: '0.22rem 0.55rem', fontSize: '0.78rem' }}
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
            height: '82px',
            touchAction: 'none',
            cursor: 'crosshair',
          }}
        />
      </div>
      <span className="meta" style={{ margin: 0, fontSize: '0.76rem' }}>
        {value ? capturedLabel : emptyLabel}
      </span>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<NdaForm>(() => createSampleForm('mutual'));
  const [partyASig, setPartyASig] = useState<string | null>(null);
  const [partyBSig, setPartyBSig] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const entityLabels: Record<EntityType, string> = useMemo(
    () => ({
      llc: ui.entityLlc,
      corporation: ui.entityCorp,
      partnership: ui.entityPartnership,
      sole_proprietor: ui.entitySoleProp,
      individual: ui.entityIndividual,
      nonprofit: ui.entityNonprofit,
    }),
    [
      ui.entityLlc,
      ui.entityCorp,
      ui.entityPartnership,
      ui.entitySoleProp,
      ui.entityIndividual,
      ui.entityNonprofit,
    ],
  );

  const docLabels: NdaDocumentLabels = useMemo(
    () => ({
      docTitleMutual: ui.docTitleMutual,
      docTitleOneWay: ui.docTitleOneWay,
      subtitleMutual: ui.subtitleMutual,
      subtitleOneWay: ui.subtitleOneWay,
      refLabel: ui.docRefShort,
      effectiveDateLabel: ui.docEffectiveShort,
      termLabel: ui.docTermShort,
      governingLawLabel: ui.docGoverningShort,
      notProvided: ui.notProvided,
      partyARoleMutual: ui.partyARoleMutual,
      partyBRoleMutual: ui.partyBRoleMutual,
      partyARoleOneWay: ui.partyARoleOneWay,
      partyBRoleOneWay: ui.partyBRoleOneWay,
      entityLabels,
      purposePresetTexts: {
        product_partnership: ui.purposeTextProductPartnership,
        software_dev: ui.purposeTextSoftwareDev,
        investor_pitch: ui.purposeTextInvestorPitch,
        ma_exploration: ui.purposeTextMaExploration,
      },
      termIndefiniteText: ui.termIndefiniteShort,
      termYearsText: ui.termYearsShort,
      preambleMutual: ui.preambleMutual,
      preambleOneWay: ui.preambleOneWay,
      recitalsHeading: ui.recitalsHeading,
      purposeText: ui.purposeBody,
      sec1Heading: ui.sec1Heading,
      sec1BodyMutual: ui.sec1BodyMutual,
      sec1BodyOneWay: ui.sec1BodyOneWay,
      sec2Heading: ui.sec2Heading,
      sec2BodyMutual: ui.sec2BodyMutual,
      sec2BodyOneWay: ui.sec2BodyOneWay,
      secCarveOutsHeading: ui.secCarveOutsHeading,
      secCarveOutsIntro: ui.secCarveOutsIntro,
      carveOutPublic: ui.carveOutPublic,
      carveOutPrior: ui.carveOutPrior,
      carveOutThirdParty: ui.carveOutThirdParty,
      carveOutIndependent: ui.carveOutIndependent,
      carveOutCompelled: ui.carveOutCompelled,
      secTermHeading: ui.secTermHeading,
      secTermFixedMutual: ui.secTermFixedMutual,
      secTermFixedOneWay: ui.secTermFixedOneWay,
      secTermIndefiniteMutual: ui.secTermIndefiniteMutual,
      secTermIndefiniteOneWay: ui.secTermIndefiniteOneWay,
      secTermTradeSecret: ui.secTermTradeSecret,
      secReturnHeading: ui.secReturnHeading,
      secReturnBody: ui.secReturnBody,
      secNoLicenseHeading: ui.secNoLicenseHeading,
      secNoLicenseBody: ui.secNoLicenseBody,
      secResidualHeading: ui.secResidualHeading,
      secResidualBody: ui.secResidualBody,
      secNonSolicitHeading: ui.secNonSolicitHeading,
      secNonSolicitBodyMutual: ui.secNonSolicitBodyMutual,
      secNonSolicitBodyOneWay: ui.secNonSolicitBodyOneWay,
      secInjunctiveHeading: ui.secInjunctiveHeading,
      secInjunctiveBody: ui.secInjunctiveBody,
      secGoverningHeading: ui.secGoverningHeading,
      secGoverningBodyWithVenue: ui.secGoverningBodyWithVenue,
      secGoverningBodyNoVenue: ui.secGoverningBodyNoVenue,
      secGeneralHeading: ui.secGeneralHeading,
      secGeneralBody: ui.secGeneralBody,
      secGeneralCounterparts: ui.secGeneralCounterparts,
      secNotesHeading: ui.secNotesHeading,
      signaturesHeading: ui.signaturesHeading,
      signaturesIntro: ui.signaturesIntro,
      signatureLineLabel: ui.signatureLineLabel,
      printNameLabel: ui.printNameLabel,
      titleLabel: ui.titleLabel,
      entityLabel: ui.entityLabel,
      dateSignedLabel: ui.dateSignedLabel,
      disclaimerText: ui.pdfDisclaimer,
    }),
    [ui, entityLabels],
  );

  const ndaDoc = useMemo(() => buildNdaDocument(form, docLabels), [form, docLabels]);
  const issues = useMemo(() => validateNda(form), [form]);
  const errors = useMemo(() => issues.filter((i) => i.severity === 'error'), [issues]);
  const warnings = useMemo(() => issues.filter((i) => i.severity === 'warning'), [issues]);
  const activeClauses = useMemo(() => countActiveClauses(form), [form]);

  const plainText = useMemo(
    () => buildPlainTextNda(ndaDoc, form, docLabels),
    [ndaDoc, form, docLabels],
  );
  const markdownText = useMemo(
    () => buildMarkdownNda(ndaDoc, form, docLabels),
    [ndaDoc, form, docLabels],
  );

  const outputBasename = useMemo(
    () => sanitizeOutputBasename(form.agreementType, form.documentRef, form.partyA.name),
    [form.agreementType, form.documentRef, form.partyA.name],
  );

  const sizeUnits = useMemo(
    () => ({ b: ui.unitBytes, kb: ui.unitKb, mb: ui.unitMb }),
    [ui.unitBytes, ui.unitKb, ui.unitMb],
  );

  const numberFmt = useMemo(() => new Intl.NumberFormat(getLocale(lang).code), [lang]);

  function updateField<K extends keyof NdaForm>(key: K, value: NdaForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrorMsg('');
    setSuccessMsg('');
  }

  function updateParty(role: 'partyA' | 'partyB', key: keyof NdaParty, value: string) {
    setForm((prev) => ({
      ...prev,
      [role]: { ...prev[role], [key]: value },
    }));
    setErrorMsg('');
    setSuccessMsg('');
  }

  function handleAgreementTypeChange(nextType: AgreementType) {
    setForm((prev) => ({
      ...prev,
      agreementType: nextType,
    }));
    setErrorMsg('');
    setSuccessMsg('');
  }

  function handleFillSample() {
    setForm(createSampleForm(form.agreementType));
    setErrorMsg('');
    setSuccessMsg('');
  }

  function handleReset() {
    setForm(createDefaultForm(form.agreementType));
    setPartyASig(null);
    setPartyBSig(null);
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
      const result = await generateNdaPdf(
        form,
        ndaDoc,
        docLabels,
        {
          pageIndicator: ui.pdfPageIndicator,
          recitalsHeading: ui.recitalsHeading,
          signatureLineLabel: ui.signatureLineLabel,
          printNameLabel: ui.printNameLabel,
          titleLabel: ui.titleLabel,
          dateSignedLabel: ui.dateSignedLabel,
          creatorApp: ui.creatorApp,
        },
        {
          partyAPngDataUrl: partyASig,
          partyBPngDataUrl: partyBSig,
        },
      );
      const filename = `${outputBasename}.pdf`;
      triggerBlobDownload(result.bytes.slice(), 'application/pdf', filename);
      setSuccessMsg(
        formatTemplate(ui.pdfSuccess, {
          filename,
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

  const partyALabel = form.agreementType === 'mutual' ? ui.partyARoleMutual : ui.partyARoleOneWay;
  const partyBLabel = form.agreementType === 'mutual' ? ui.partyBRoleMutual : ui.partyBRoleOneWay;
  const paperAspect = PAPER_SPECS[form.paperSize].aspectCss;
  const idPrefix = 'nda';

  const previewPaperStyle: CSSProperties = useMemo(() => {
    const isSerif = form.printPreset === 'classic_serif';
    const isModern = form.printPreset === 'modern_sans';
    return {
      background: '#ffffff',
      color: '#18181b',
      border: '1px solid #cbd5e1',
      borderRadius: '6px',
      padding: isSerif ? '1.6rem 1.45rem' : '1.45rem 1.35rem',
      fontFamily: isSerif
        ? 'Georgia, "Times New Roman", Times, serif'
        : 'ui-sans-serif, system-ui, -apple-system, sans-serif',
      fontSize: isModern ? '0.78rem' : '0.8rem',
      lineHeight: 1.48,
      minHeight: '420px',
      aspectRatio: paperAspect,
      overflow: 'auto',
      boxShadow: '0 2px 10px rgba(15, 23, 42, 0.08)',
      maxWidth: '100%',
      boxSizing: 'border-box',
    };
  }, [form.printPreset, paperAspect]);

  const accentHex =
    form.printPreset === 'classic_serif'
      ? '#23385c'
      : form.printPreset === 'modern_sans'
        ? '#1a528a'
        : '#27272a';

  return (
    <div className="split">
      {/* LEFT COLUMN — DRAFTING DESK CONTROLS */}
      <div className="stack">
        {/* Not-legal-advice notice */}
        <div
          className="panel row"
          style={{ gap: '0.6rem', justifyContent: 'flex-start', alignItems: 'flex-start' }}
        >
          <IconInfoCircle size={18} aria-hidden style={{ flexShrink: 0, marginTop: '2px' }} />
          <p className="meta" style={{ margin: 0, fontSize: '0.83rem' }}>
            {ui.disclaimerBanner}
          </p>
        </div>

        {/* 1. Agreement Type & Print Layout */}
        <section className="panel stack" aria-label={ui.sectionSetup}>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong>{ui.sectionSetup}</strong>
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

          <div className="stack" style={{ gap: '0.35rem' }}>
            <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>{ui.agreementTypeLabel}</span>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              {AGREEMENT_TYPES.map((typeId) => {
                const active = form.agreementType === typeId;
                return (
                  <button
                    key={typeId}
                    type="button"
                    className={active ? 'btn primary' : 'btn'}
                    aria-pressed={active}
                    disabled={exporting}
                    onClick={() => handleAgreementTypeChange(typeId)}
                    style={{ fontSize: '0.82rem', padding: '0.4rem 0.72rem' }}
                  >
                    {typeId === 'mutual' ? ui.typeMutual : ui.typeOneWay}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pair">
            <label htmlFor={`${idPrefix}-ref`}>
              {ui.docRefLabel}
              <input
                id={`${idPrefix}-ref`}
                type="text"
                maxLength={MAX_FIELD_LENGTH}
                value={form.documentRef}
                placeholder={ui.docRefPlaceholder}
                disabled={exporting}
                onChange={(e) => updateField('documentRef', e.target.value)}
              />
            </label>
            <label htmlFor={`${idPrefix}-date`}>
              {ui.effectiveDateLabel}
              <input
                id={`${idPrefix}-date`}
                type="date"
                value={form.effectiveDate}
                disabled={exporting}
                onChange={(e) => updateField('effectiveDate', e.target.value)}
              />
            </label>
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
            <label htmlFor={`${idPrefix}-preset`}>
              {ui.printPresetLabel}
              <select
                id={`${idPrefix}-preset`}
                value={form.printPreset}
                disabled={exporting}
                onChange={(e) => updateField('printPreset', e.target.value as PrintPreset)}
              >
                {PRINT_PRESETS.map((preset) => (
                  <option key={preset} value={preset}>
                    {getPresetLabel(preset, ui)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label htmlFor={`${idPrefix}-purpose`}>
            {ui.purposeLabel}
            <select
              id={`${idPrefix}-purpose`}
              value={form.purposePreset}
              disabled={exporting}
              onChange={(e) => updateField('purposePreset', e.target.value as PurposePreset)}
            >
              {PURPOSE_PRESETS.map((p) => (
                <option key={p} value={p}>
                  {getPurposeLabel(p, ui)}
                </option>
              ))}
            </select>
          </label>

          {form.purposePreset === 'custom' && (
            <label htmlFor={`${idPrefix}-custom-purpose`}>
              {ui.customPurposeLabel}
              <textarea
                id={`${idPrefix}-custom-purpose`}
                rows={2}
                maxLength={MAX_PURPOSE_LENGTH}
                value={form.customPurpose}
                placeholder={ui.customPurposePlaceholder}
                disabled={exporting}
                onChange={(e) => updateField('customPurpose', e.target.value)}
              />
            </label>
          )}
        </section>

        {/* 2. Parties & Signatories */}
        <section className="panel stack" aria-label={ui.sectionParties}>
          <strong>{ui.sectionParties}</strong>
          <div className="pair" style={{ alignItems: 'start' }}>
            {/* Party A */}
            <div className="stack" style={{ gap: '0.5rem' }}>
              <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>{partyALabel}</span>
              <label htmlFor={`${idPrefix}-pa-name`}>
                {ui.partyNameLabel}
                <input
                  id={`${idPrefix}-pa-name`}
                  type="text"
                  maxLength={MAX_NAME_LENGTH}
                  value={form.partyA.name}
                  placeholder={ui.partyNamePlaceholder}
                  disabled={exporting}
                  onChange={(e) => updateParty('partyA', 'name', e.target.value)}
                />
              </label>
              <label htmlFor={`${idPrefix}-pa-entity`}>
                {ui.entityTypeLabel}
                <select
                  id={`${idPrefix}-pa-entity`}
                  value={form.partyA.entityType}
                  disabled={exporting}
                  onChange={(e) => updateParty('partyA', 'entityType', e.target.value)}
                >
                  {ENTITY_TYPES.map((ent) => (
                    <option key={ent} value={ent}>
                      {entityLabels[ent]}
                    </option>
                  ))}
                </select>
              </label>
              <label htmlFor={`${idPrefix}-pa-addr`}>
                {ui.addressLabel}
                <input
                  id={`${idPrefix}-pa-addr`}
                  type="text"
                  maxLength={MAX_ADDRESS_LENGTH}
                  value={form.partyA.address}
                  placeholder={ui.addressPlaceholder}
                  disabled={exporting}
                  onChange={(e) => updateParty('partyA', 'address', e.target.value)}
                />
              </label>
              <label htmlFor={`${idPrefix}-pa-sig`}>
                {ui.signatoryNameLabel}
                <input
                  id={`${idPrefix}-pa-sig`}
                  type="text"
                  maxLength={MAX_NAME_LENGTH}
                  value={form.partyA.signatoryName}
                  placeholder={ui.signatoryNamePlaceholder}
                  disabled={exporting}
                  onChange={(e) => updateParty('partyA', 'signatoryName', e.target.value)}
                />
              </label>
              <label htmlFor={`${idPrefix}-pa-title`}>
                {ui.signatoryTitleLabel}
                <input
                  id={`${idPrefix}-pa-title`}
                  type="text"
                  maxLength={MAX_FIELD_LENGTH}
                  value={form.partyA.signatoryTitle}
                  placeholder={ui.signatoryTitlePlaceholder}
                  disabled={exporting}
                  onChange={(e) => updateParty('partyA', 'signatoryTitle', e.target.value)}
                />
              </label>
            </div>

            {/* Party B */}
            <div className="stack" style={{ gap: '0.5rem' }}>
              <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>{partyBLabel}</span>
              <label htmlFor={`${idPrefix}-pb-name`}>
                {ui.partyNameLabel}
                <input
                  id={`${idPrefix}-pb-name`}
                  type="text"
                  maxLength={MAX_NAME_LENGTH}
                  value={form.partyB.name}
                  placeholder={ui.partyNamePlaceholder}
                  disabled={exporting}
                  onChange={(e) => updateParty('partyB', 'name', e.target.value)}
                />
              </label>
              <label htmlFor={`${idPrefix}-pb-entity`}>
                {ui.entityTypeLabel}
                <select
                  id={`${idPrefix}-pb-entity`}
                  value={form.partyB.entityType}
                  disabled={exporting}
                  onChange={(e) => updateParty('partyB', 'entityType', e.target.value)}
                >
                  {ENTITY_TYPES.map((ent) => (
                    <option key={ent} value={ent}>
                      {entityLabels[ent]}
                    </option>
                  ))}
                </select>
              </label>
              <label htmlFor={`${idPrefix}-pb-addr`}>
                {ui.addressLabel}
                <input
                  id={`${idPrefix}-pb-addr`}
                  type="text"
                  maxLength={MAX_ADDRESS_LENGTH}
                  value={form.partyB.address}
                  placeholder={ui.addressPlaceholder}
                  disabled={exporting}
                  onChange={(e) => updateParty('partyB', 'address', e.target.value)}
                />
              </label>
              <label htmlFor={`${idPrefix}-pb-sig`}>
                {ui.signatoryNameLabel}
                <input
                  id={`${idPrefix}-pb-sig`}
                  type="text"
                  maxLength={MAX_NAME_LENGTH}
                  value={form.partyB.signatoryName}
                  placeholder={ui.signatoryNamePlaceholder}
                  disabled={exporting}
                  onChange={(e) => updateParty('partyB', 'signatoryName', e.target.value)}
                />
              </label>
              <label htmlFor={`${idPrefix}-pb-title`}>
                {ui.signatoryTitleLabel}
                <input
                  id={`${idPrefix}-pb-title`}
                  type="text"
                  maxLength={MAX_FIELD_LENGTH}
                  value={form.partyB.signatoryTitle}
                  placeholder={ui.signatoryTitlePlaceholder}
                  disabled={exporting}
                  onChange={(e) => updateParty('partyB', 'signatoryTitle', e.target.value)}
                />
              </label>
            </div>
          </div>
        </section>

        {/* 3. Term, Survival & Governing Law */}
        <section className="panel stack" aria-label={ui.sectionTermLaw}>
          <strong>{ui.sectionTermLaw}</strong>

          <div className="stack" style={{ gap: '0.35rem' }}>
            <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>{ui.termDurationLabel}</span>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.35rem' }}>
              {TERM_OPTIONS.map((t) => {
                const active = form.term === t;
                return (
                  <button
                    key={t}
                    type="button"
                    className={active ? 'btn primary' : 'btn'}
                    aria-pressed={active}
                    disabled={exporting}
                    onClick={() => updateField('term', t)}
                    style={{ fontSize: '0.8rem', padding: '0.32rem 0.65rem' }}
                  >
                    {getTermLabel(t, ui)}
                  </button>
                );
              })}
            </div>
          </div>

          <label
            htmlFor={`${idPrefix}-trade-secret`}
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'flex-start',
              gap: '0.5rem',
              fontSize: '0.85rem',
              cursor: 'pointer',
            }}
          >
            <input
              id={`${idPrefix}-trade-secret`}
              type="checkbox"
              checked={form.includeTradeSecretSurvival}
              disabled={exporting}
              onChange={(e) => updateField('includeTradeSecretSurvival', e.target.checked)}
              style={{ width: 'auto', marginTop: '0.2rem' }}
            />
            <span>{ui.tradeSecretSurvivalLabel}</span>
          </label>

          <div className="pair">
            <label htmlFor={`${idPrefix}-gov-law`}>
              {ui.governingLawLabel}
              <input
                id={`${idPrefix}-gov-law`}
                type="text"
                maxLength={MAX_FIELD_LENGTH}
                value={form.governingLaw}
                placeholder={ui.governingLawPlaceholder}
                disabled={exporting}
                onChange={(e) => updateField('governingLaw', e.target.value)}
              />
            </label>
            <label htmlFor={`${idPrefix}-venue`}>
              {ui.disputeVenueLabel}
              <input
                id={`${idPrefix}-venue`}
                type="text"
                maxLength={MAX_FIELD_LENGTH}
                value={form.disputeVenue}
                placeholder={ui.disputeVenuePlaceholder}
                disabled={exporting}
                onChange={(e) => updateField('disputeVenue', e.target.value)}
              />
            </label>
          </div>
        </section>

        {/* 4. Optional Protective Clauses */}
        <section className="panel stack" aria-label={ui.sectionClauses}>
          <strong>{ui.sectionClauses}</strong>

          <div className="stack" style={{ gap: '0.55rem' }}>
            <label
              htmlFor={`${idPrefix}-carve-outs`}
              style={{
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'flex-start',
                gap: '0.5rem',
                fontSize: '0.85rem',
                cursor: 'pointer',
              }}
            >
              <input
                id={`${idPrefix}-carve-outs`}
                type="checkbox"
                checked={form.includeCarveOuts}
                disabled={exporting}
                onChange={(e) => updateField('includeCarveOuts', e.target.checked)}
                style={{ width: 'auto', marginTop: '0.2rem' }}
              />
              <span>{ui.clauseCarveOutsLabel}</span>
            </label>

            <div className="stack" style={{ gap: '0.3rem' }}>
              <label
                htmlFor={`${idPrefix}-return`}
                style={{
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                  gap: '0.5rem',
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                }}
              >
                <input
                  id={`${idPrefix}-return`}
                  type="checkbox"
                  checked={form.includeReturnDestroy}
                  disabled={exporting}
                  onChange={(e) => updateField('includeReturnDestroy', e.target.checked)}
                  style={{ width: 'auto', marginTop: '0.2rem' }}
                />
                <span>{ui.clauseReturnDestroyLabel}</span>
              </label>
              {form.includeReturnDestroy && (
                <div className="actions" style={{ gap: '0.35rem', paddingInlineStart: '1.5rem' }}>
                  <span className="meta" style={{ margin: 0, fontSize: '0.78rem' }}>
                    {ui.returnDaysLabel}:
                  </span>
                  {RETURN_DAYS_OPTIONS.map((days) => (
                    <button
                      key={days}
                      type="button"
                      className={form.returnDestroyDays === days ? 'btn primary' : 'btn'}
                      aria-pressed={form.returnDestroyDays === days}
                      onClick={() => updateField('returnDestroyDays', days as ReturnDaysOption)}
                      style={{ fontSize: '0.76rem', padding: '0.2rem 0.5rem' }}
                    >
                      {formatTemplate(ui.daysOption, { days })}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <label
              htmlFor={`${idPrefix}-no-license`}
              style={{
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'flex-start',
                gap: '0.5rem',
                fontSize: '0.85rem',
                cursor: 'pointer',
              }}
            >
              <input
                id={`${idPrefix}-no-license`}
                type="checkbox"
                checked={form.includeNoLicense}
                disabled={exporting}
                onChange={(e) => updateField('includeNoLicense', e.target.checked)}
                style={{ width: 'auto', marginTop: '0.2rem' }}
              />
              <span>{ui.clauseNoLicenseLabel}</span>
            </label>

            <div className="stack" style={{ gap: '0.3rem' }}>
              <label
                htmlFor={`${idPrefix}-non-solicit`}
                style={{
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                  gap: '0.5rem',
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                }}
              >
                <input
                  id={`${idPrefix}-non-solicit`}
                  type="checkbox"
                  checked={form.includeNonSolicitation}
                  disabled={exporting}
                  onChange={(e) => updateField('includeNonSolicitation', e.target.checked)}
                  style={{ width: 'auto', marginTop: '0.2rem' }}
                />
                <span>{ui.clauseNonSolicitLabel}</span>
              </label>
              {form.includeNonSolicitation && (
                <div className="actions" style={{ gap: '0.35rem', paddingInlineStart: '1.5rem' }}>
                  <span className="meta" style={{ margin: 0, fontSize: '0.78rem' }}>
                    {ui.nonSolicitMonthsLabel}:
                  </span>
                  {NON_SOLICIT_MONTHS_OPTIONS.map((months) => (
                    <button
                      key={months}
                      type="button"
                      className={form.nonSolicitMonths === months ? 'btn primary' : 'btn'}
                      aria-pressed={form.nonSolicitMonths === months}
                      onClick={() =>
                        updateField('nonSolicitMonths', months as NonSolicitMonthsOption)
                      }
                      style={{ fontSize: '0.76rem', padding: '0.2rem 0.5rem' }}
                    >
                      {formatTemplate(ui.monthsOption, { months })}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <label
              htmlFor={`${idPrefix}-injunctive`}
              style={{
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'flex-start',
                gap: '0.5rem',
                fontSize: '0.85rem',
                cursor: 'pointer',
              }}
            >
              <input
                id={`${idPrefix}-injunctive`}
                type="checkbox"
                checked={form.includeInjunctiveRelief}
                disabled={exporting}
                onChange={(e) => updateField('includeInjunctiveRelief', e.target.checked)}
                style={{ width: 'auto', marginTop: '0.2rem' }}
              />
              <span>{ui.clauseInjunctiveLabel}</span>
            </label>

            <label
              htmlFor={`${idPrefix}-residual`}
              style={{
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'flex-start',
                gap: '0.5rem',
                fontSize: '0.85rem',
                cursor: 'pointer',
              }}
            >
              <input
                id={`${idPrefix}-residual`}
                type="checkbox"
                checked={form.includeResidualKnowledge}
                disabled={exporting}
                onChange={(e) => updateField('includeResidualKnowledge', e.target.checked)}
                style={{ width: 'auto', marginTop: '0.2rem' }}
              />
              <span>{ui.clauseResidualLabel}</span>
            </label>

            <label
              htmlFor={`${idPrefix}-counterparts`}
              style={{
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'flex-start',
                gap: '0.5rem',
                fontSize: '0.85rem',
                cursor: 'pointer',
              }}
            >
              <input
                id={`${idPrefix}-counterparts`}
                type="checkbox"
                checked={form.includeCounterparts}
                disabled={exporting}
                onChange={(e) => updateField('includeCounterparts', e.target.checked)}
                style={{ width: 'auto', marginTop: '0.2rem' }}
              />
              <span>{ui.clauseCounterpartsLabel}</span>
            </label>
          </div>

          <label htmlFor={`${idPrefix}-notes`}>
            {ui.additionalNotesLabel}
            <textarea
              id={`${idPrefix}-notes`}
              rows={2}
              maxLength={MAX_NOTES_LENGTH}
              value={form.additionalNotes}
              placeholder={ui.additionalNotesPlaceholder}
              disabled={exporting}
              onChange={(e) => updateField('additionalNotes', e.target.value)}
            />
          </label>
        </section>

        {/* 5. Signatures */}
        <section className="panel stack" aria-label={ui.sectionSignatures}>
          <strong>{ui.sectionSignatures}</strong>
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            {(['blank', 'drawn'] as SignatureMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                className={form.signatureMode === mode ? 'btn primary' : 'btn'}
                aria-pressed={form.signatureMode === mode}
                disabled={exporting}
                onClick={() => updateField('signatureMode', mode)}
                style={{ fontSize: '0.82rem', padding: '0.35rem 0.68rem' }}
              >
                {mode === 'blank' ? ui.sigModeBlank : ui.sigModeDrawn}
              </button>
            ))}
          </div>

          {form.signatureMode === 'drawn' && (
            <div className="stack" style={{ gap: '0.75rem' }}>
              <p className="meta" style={{ margin: 0, fontSize: '0.78rem' }}>
                {ui.sigHint}
              </p>
              <SignaturePad
                label={partyALabel}
                value={partyASig}
                onChange={setPartyASig}
                clearLabel={ui.clearSignature}
                capturedLabel={ui.sigCaptured}
                emptyLabel={ui.sigEmpty}
              />
              <SignaturePad
                label={partyBLabel}
                value={partyBSig}
                onChange={setPartyBSig}
                clearLabel={ui.clearSignature}
                capturedLabel={ui.sigCaptured}
                emptyLabel={ui.sigEmpty}
              />
            </div>
          )}
        </section>
      </div>

      {/* RIGHT COLUMN — STATS, EXPORT ACTIONS & LIVE PREVIEW */}
      <div className="stack">
        {/* Live stats strip */}
        <div
          className="panel"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(92px, 1fr))',
            gap: '0.65rem',
          }}
        >
          <div className="stat">
            <span className="meta">{ui.statType}</span>
            <strong>{form.agreementType === 'mutual' ? ui.typeMutualShort : ui.typeOneWayShort}</strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statTerm}</span>
            <strong>{ndaDoc.termSummary}</strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statClauses}</span>
            <strong>{numberFmt.format(activeClauses)}</strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statWords}</span>
            <strong>{numberFmt.format(ndaDoc.wordCount)}</strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statStatus}</span>
            <strong>
              {errors.length === 0
                ? ui.statusReady
                : formatTemplate(ui.statusErrors, { count: errors.length })}
            </strong>
          </div>
        </div>

        {/* Export actions panel */}
        <section className="panel stack" aria-label={ui.previewHeading}>
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
            <button
              type="button"
              className="btn primary"
              disabled={exporting}
              onClick={handleExportPdf}
            >
              <IconFileTypePdf size={18} aria-hidden />
              {exporting ? ui.generatingPdf : ui.downloadPdf}
            </button>
            <Copy text={plainText} common={common}>
              {ui.copyPlainText}
            </Copy>
            <button
              type="button"
              className="btn"
              onClick={() =>
                triggerBlobDownload(
                  plainText,
                  'text/plain;charset=utf-8',
                  `${outputBasename}.txt`,
                )
              }
            >
              <IconDownload size={16} aria-hidden />
              {ui.downloadTxt}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() =>
                triggerBlobDownload(
                  markdownText,
                  'text/markdown;charset=utf-8',
                  `${outputBasename}.md`,
                )
              }
            >
              <IconDownload size={16} aria-hidden />
              {ui.downloadMd}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => window.print()}
            >
              <IconPrinter size={16} aria-hidden />
              {ui.printPreview}
            </button>
          </div>

          <p className="meta" style={{ margin: 0, fontSize: '0.78rem' }}>
            {ui.winAnsiNotice}
          </p>

          {errorMsg && (
            <div
              role="alert"
              className="row"
              style={{
                gap: '0.45rem',
                justifyContent: 'flex-start',
                color: '#b91c1c',
                fontSize: '0.84rem',
                fontWeight: 600,
              }}
            >
              <IconAlertTriangle size={16} aria-hidden />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div
              aria-live="polite"
              className="row"
              style={{
                gap: '0.45rem',
                justifyContent: 'flex-start',
                color: '#15803d',
                fontSize: '0.84rem',
                fontWeight: 600,
              }}
            >
              <IconCheck size={16} aria-hidden />
              <span>{successMsg}</span>
            </div>
          )}

          {errors.length > 0 && (
            <div
              role="alert"
              style={{
                border: '1px solid #fecaca',
                background: '#fef2f2',
                color: '#991b1b',
                borderRadius: '8px',
                padding: '0.6rem 0.75rem',
                fontSize: '0.81rem',
              }}
            >
              <strong>{ui.validationErrorsHeading}</strong>
              <ul style={{ margin: '0.3rem 0 0', paddingInlineStart: '1.15rem' }}>
                {errors.map((issue) => (
                  <li key={issue.code}>{getIssueMessage(issue, ui)}</li>
                ))}
              </ul>
            </div>
          )}

          {warnings.length > 0 && (
            <div
              style={{
                border: '1px solid #fde68a',
                background: '#fffbeb',
                color: '#92400e',
                borderRadius: '8px',
                padding: '0.6rem 0.75rem',
                fontSize: '0.8rem',
              }}
            >
              <div className="row" style={{ gap: '0.35rem', justifyContent: 'flex-start' }}>
                <IconShieldCheck size={15} aria-hidden />
                <strong>{ui.validationWarningsHeading}</strong>
              </div>
              <ul style={{ margin: '0.3rem 0 0', paddingInlineStart: '1.15rem' }}>
                {warnings.map((issue) => (
                  <li key={issue.code}>{getIssueMessage(issue, ui)}</li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* LIVE PAPER PREVIEW */}
        <section className="panel stack" aria-label={ui.previewHeading}>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            <strong>{ui.previewHeading}</strong>
            <span className="meta" style={{ margin: 0, fontSize: '0.78rem' }}>
              {getPresetLabel(form.printPreset, ui)} ·{' '}
              {form.paperSize === 'letter' ? ui.paperLetter : ui.paperA4}
            </span>
          </div>

          <article style={previewPaperStyle}>
            {/* Masthead */}
            <header
              style={{
                textAlign: form.printPreset === 'classic_serif' ? 'center' : 'start',
                borderLeft: form.printPreset === 'modern_sans' ? `4px solid ${accentHex}` : undefined,
                paddingLeft: form.printPreset === 'modern_sans' ? '0.75rem' : undefined,
                paddingBottom: '0.75rem',
                marginBottom: '0.9rem',
                borderBottom:
                  form.printPreset === 'classic_serif'
                    ? `3px double ${accentHex}`
                    : form.printPreset === 'minimal_brief'
                      ? '1px solid #18181b'
                      : '1px solid #cbd5e1',
              }}
            >
              <div
                style={{
                  fontSize: '1.08rem',
                  fontWeight: 700,
                  letterSpacing: form.printPreset === 'minimal_brief' ? '0' : '0.03em',
                  textTransform: form.printPreset === 'minimal_brief' ? 'none' : 'uppercase',
                  color: '#0f172a',
                }}
              >
                {ndaDoc.title}
              </div>
              <div
                style={{
                  fontSize: '0.78rem',
                  fontStyle: form.printPreset === 'classic_serif' ? 'italic' : 'normal',
                  fontWeight: form.printPreset === 'modern_sans' ? 600 : 400,
                  color: accentHex,
                  marginTop: '0.2rem',
                }}
              >
                {ndaDoc.subtitle}
              </div>
              <div style={{ fontSize: '0.7rem', color: '#475569', marginTop: '0.3rem' }}>
                {ndaDoc.metaLine}
              </div>
            </header>

            {/* Preamble */}
            <p style={{ margin: '0 0 0.7rem' }}>{ndaDoc.preamble}</p>

            {/* Recitals */}
            <div style={{ marginBottom: '0.8rem' }}>
              <div
                style={{
                  fontWeight: 700,
                  fontSize: '0.78rem',
                  textTransform: form.printPreset === 'classic_serif' ? 'none' : 'uppercase',
                  color: accentHex,
                  background: form.printPreset === 'modern_sans' ? '#eef4fb' : undefined,
                  borderBottom:
                    form.printPreset === 'modern_sans'
                      ? `1px solid ${accentHex}`
                      : form.printPreset === 'minimal_brief'
                        ? '1px solid #d4d4d8'
                        : undefined,
                  padding: form.printPreset === 'modern_sans' ? '0.2rem 0.45rem' : '0 0 0.12rem',
                  marginBottom: '0.3rem',
                }}
              >
                {ui.recitalsHeading}
              </div>
              <p style={{ margin: 0 }}>{ndaDoc.purposeParagraph}</p>
            </div>

            {/* Numbered Sections */}
            {ndaDoc.sections.map((sec) => (
              <div key={sec.number} style={{ marginBottom: '0.75rem' }}>
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: '0.78rem',
                    textTransform: form.printPreset === 'classic_serif' ? 'none' : 'uppercase',
                    color: accentHex,
                    background: form.printPreset === 'modern_sans' ? '#eef4fb' : undefined,
                    borderBottom:
                      form.printPreset === 'modern_sans'
                        ? `1px solid ${accentHex}`
                        : form.printPreset === 'minimal_brief'
                          ? '1px solid #d4d4d8'
                          : undefined,
                    padding: form.printPreset === 'modern_sans' ? '0.2rem 0.45rem' : '0 0 0.12rem',
                    marginBottom: '0.3rem',
                  }}
                >
                  {sec.number}. {sec.heading}
                </div>
                {sec.paragraphs.map((p, idx) => (
                  <p key={idx} style={{ margin: idx < sec.paragraphs.length - 1 || sec.bullets.length > 0 ? '0 0 0.35rem' : 0 }}>
                    {p}
                  </p>
                ))}
                {sec.bullets.length > 0 && (
                  <ol
                    type="a"
                    style={{
                      margin: '0.2rem 0 0',
                      paddingInlineStart: '1.35rem',
                    }}
                  >
                    {sec.bullets.map((b, idx) => (
                      <li key={idx} style={{ marginBottom: '0.2rem' }}>
                        {b}
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            ))}

            {/* Signatures */}
            <div style={{ marginTop: '1rem', paddingTop: '0.45rem', borderTop: '1px solid #cbd5e1' }}>
              <div
                style={{
                  fontWeight: 700,
                  fontSize: '0.78rem',
                  textTransform: 'uppercase',
                  color: accentHex,
                  marginBottom: '0.3rem',
                }}
              >
                {ndaDoc.signaturesHeading}
              </div>
              <p style={{ margin: '0 0 0.85rem', fontSize: '0.74rem' }}>{ndaDoc.signaturesIntro}</p>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                  gap: '1rem',
                }}
              >
                {[
                  {
                    role: ndaDoc.partyAHeading,
                    party: form.partyA,
                    sig: form.signatureMode === 'drawn' ? partyASig : null,
                  },
                  {
                    role: ndaDoc.partyBHeading,
                    party: form.partyB,
                    sig: form.signatureMode === 'drawn' ? partyBSig : null,
                  },
                ].map((item) => (
                  <div key={item.role} style={{ fontSize: '0.73rem' }}>
                    <div style={{ fontWeight: 700, fontSize: '0.68rem', color: accentHex, textTransform: 'uppercase' }}>
                      {item.role}
                    </div>
                    <div style={{ fontWeight: 700, marginBottom: '0.4rem' }}>
                      {item.party.name.trim() || ui.notProvided} ({entityLabels[item.party.entityType]})
                    </div>
                    <div
                      style={{
                        height: '38px',
                        borderBottom: '1px solid #334155',
                        display: 'flex',
                        alignItems: 'flex-end',
                        marginBottom: '0.2rem',
                      }}
                    >
                      {item.sig && (
                        <img
                          src={item.sig}
                          alt={ui.signatureLineLabel}
                          style={{ maxHeight: '34px', maxWidth: '100%', objectFit: 'contain' }}
                        />
                      )}
                    </div>
                    <div style={{ color: '#475569', fontSize: '0.67rem', marginBottom: '0.25rem' }}>
                      {ui.signatureLineLabel}
                    </div>
                    <div>
                      {ui.printNameLabel}: {item.party.signatoryName.trim() || '__________________'}
                    </div>
                    <div>
                      {ui.titleLabel}: {item.party.signatoryTitle.trim() || '__________________'}
                    </div>
                    <div>{ui.dateSignedLabel}: __________________</div>
                  </div>
                ))}
              </div>
            </div>

            <footer
              style={{
                marginTop: '1rem',
                paddingTop: '0.45rem',
                borderTop: '1px solid #e2e8f0',
                fontSize: '0.66rem',
                fontStyle: 'italic',
                color: '#64748b',
              }}
            >
              {ndaDoc.disclaimerText}
            </footer>
          </article>
        </section>
      </div>
    </div>
  );
}
