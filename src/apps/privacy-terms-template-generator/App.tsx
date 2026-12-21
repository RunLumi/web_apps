import { useId, useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCircleCheck,
  IconFileCode,
  IconFileText,
  IconInfoCircle,
  IconListDetails,
  IconLock,
  IconRefresh,
  IconShieldCheck,
  IconShieldLock,
  IconSparkles,
  IconWorld,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  applyPreset,
  BOUNDS,
  buildExportFilename,
  buildPolicyDocument,
  computeReadinessChecklist,
  createDefaultInput,
  DOC_MODE_ORDER,
  PRESET_ORDER,
  renderMarkdown,
  renderPlainText,
  renderSemanticHtml,
  resolveTemplateLang,
  validatePolicyInput,
  type DocMode,
  type FileUploadMode,
  type MinimumAge,
  type OutputFormat,
  type PolicyInput,
  type PolicyLang,
  type ProductPresetId,
} from './policyBuilder';

const DOC_MODE_KEYS: Record<DocMode, string> = {
  privacy: 'modePrivacy',
  terms: 'modeTerms',
  combined: 'modeCombined',
  cookie: 'modeCookie',
};

const PRESET_KEYS: Record<ProductPresetId, string> = {
  'static-tool': 'presetStaticTool',
  saas: 'presetSaas',
  'mobile-app': 'presetMobileApp',
  'browser-extension': 'presetBrowserExtension',
  ecommerce: 'presetEcommerce',
};

const FORMAT_ORDER: readonly OutputFormat[] = ['preview', 'markdown', 'html', 'text'];

const FORMAT_KEYS: Record<OutputFormat, string> = {
  preview: 'formatPreview',
  markdown: 'formatMarkdown',
  html: 'formatHtml',
  text: 'formatText',
};

function countWords(text: string): number {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  return tokens.length;
}

function parseIntField(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return Number.NaN;
  return Number(trimmed);
}

export default function App({ lang, ui, common }: AppProps<Record<string, string>>) {
  const uid = useId();
  const dir = getLocale(lang).dir;

  const [input, setInput] = useState<PolicyInput>(() => createDefaultInput());
  const [docLang, setDocLang] = useState<PolicyLang>(() => resolveTemplateLang(lang));
  const [outputFormat, setOutputFormat] = useState<OutputFormat>('preview');

  const [noticeDaysRaw, setNoticeDaysRaw] = useState<string>(() =>
    String(createDefaultInput().terms.changesNoticeDays),
  );
  const [refundDaysRaw, setRefundDaysRaw] = useState<string>(() =>
    String(createDefaultInput().refundWindowDays),
  );
  const [liabilityMonthsRaw, setLiabilityMonthsRaw] = useState<string>(() =>
    String(createDefaultInput().liabilityMonths),
  );

  const errors = useMemo(() => validatePolicyInput(input), [input]);
  const isValid = errors.length === 0;

  const readiness = useMemo(() => computeReadinessChecklist(input), [input]);

  const doc = useMemo(
    () => (isValid ? buildPolicyDocument(input, docLang) : null),
    [input, docLang, isValid],
  );

  const markdownOutput = useMemo(() => (doc ? renderMarkdown(doc) : ''), [doc]);
  const htmlOutput = useMemo(() => (doc ? renderSemanticHtml(doc, docLang) : ''), [doc, docLang]);
  const textOutput = useMemo(() => (doc ? renderPlainText(doc) : ''), [doc]);

  const activeExportFormat: Exclude<OutputFormat, 'preview'> =
    outputFormat === 'preview' ? 'markdown' : outputFormat;

  const activeExportText =
    activeExportFormat === 'html'
      ? htmlOutput
      : activeExportFormat === 'text'
        ? textOutput
        : markdownOutput;

  const downloadMime =
    activeExportFormat === 'html' ? 'text/html' : activeExportFormat === 'text' ? 'text/plain' : 'text/markdown';

  const downloadFilename = useMemo(
    () => buildExportFilename(input, activeExportFormat),
    [input, activeExportFormat],
  );

  const wordCount = useMemo(() => countWords(textOutput), [textOutput]);

  const selectPreset = (presetId: ProductPresetId) => {
    setInput((prev) => {
      const next = applyPreset(prev, presetId);
      setNoticeDaysRaw(String(next.terms.changesNoticeDays));
      return next;
    });
  };

  const resetCurrentPreset = () => {
    selectPreset(input.preset);
    setRefundDaysRaw('14');
    setLiabilityMonthsRaw('12');
    setInput((prev) => ({
      ...prev,
      refundWindowDays: 14,
      liabilityMonths: 12,
    }));
  };

  const toggleData = (key: keyof Omit<PolicyInput['data'], 'fileUploads'>) => {
    setInput((prev) => ({
      ...prev,
      data: { ...prev.data, [key]: !prev.data[key] },
    }));
  };

  const toggleCompliance = (key: keyof PolicyInput['compliance']) => {
    setInput((prev) => ({
      ...prev,
      compliance: { ...prev.compliance, [key]: !prev.compliance[key] },
    }));
  };

  const toggleTerm = (key: keyof Omit<PolicyInput['terms'], 'changesNoticeDays'>) => {
    setInput((prev) => ({
      ...prev,
      terms: { ...prev.terms, [key]: !prev.terms[key] },
    }));
  };

  return (
    <div className="stack" dir={dir}>
      {/* Honest non-legal-advice notice */}
      <div
        className="panel"
        role="note"
        style={{
          display: 'flex',
          gap: '0.65rem',
          alignItems: 'flex-start',
          borderColor: 'var(--warn, #d97706)',
        }}
      >
        <IconInfoCircle size={20} aria-hidden style={{ flexShrink: 0, marginTop: '0.15rem' }} />
        <div className="stack" style={{ gap: '0.2rem' }}>
          <strong>{ui.disclaimerTitle}</strong>
          <span className="meta">{ui.disclaimerBody}</span>
        </div>
      </div>

      {/* Mode, Presets & Document Language bar */}
      <section className="panel stack">
        <div
          className="row"
          style={{
            flexWrap: 'wrap',
            gap: '0.75rem',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
          }}
        >
          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <IconFileText size={15} aria-hidden />
              {ui.docModeLabel}
            </span>
            <div role="tablist" aria-label={ui.docModeLabel} className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              {DOC_MODE_ORDER.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  role="tab"
                  aria-selected={input.docMode === mode}
                  className={`btn ${input.docMode === mode ? 'primary' : ''}`}
                  onClick={() => setInput((prev) => ({ ...prev, docMode: mode }))}
                >
                  {ui[DOC_MODE_KEYS[mode]]}
                </button>
              ))}
            </div>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'flex-end' }}>
            <label htmlFor={`${uid}-doc-lang`} style={{ minWidth: '9.5rem' }}>
              <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <IconWorld size={14} aria-hidden />
                {ui.outputLangLabel}
              </span>
              <select
                id={`${uid}-doc-lang`}
                value={docLang}
                onChange={(e) => setDocLang(resolveTemplateLang(e.target.value))}
              >
                <option value="en">{ui.langEn}</option>
                <option value="vi">{ui.langVi}</option>
              </select>
            </label>
            <button type="button" className="btn" onClick={resetCurrentPreset}>
              <IconRefresh size={16} aria-hidden />
              {ui.resetDefaults}
            </button>
          </div>
        </div>

        <div className="stack" style={{ gap: '0.35rem' }}>
          <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <IconSparkles size={15} aria-hidden />
            {ui.presetsLabel}
          </span>
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            {PRESET_ORDER.map((presetId) => (
              <button
                key={presetId}
                type="button"
                className={`btn ${input.preset === presetId ? 'primary' : ''}`}
                aria-pressed={input.preset === presetId}
                onClick={() => selectPreset(presetId)}
              >
                {ui[PRESET_KEYS[presetId]]}
              </button>
            ))}
          </div>
        </div>
      </section>

      {errors.length > 0 && (
        <div className="panel" role="alert" style={{ borderColor: 'var(--bad, #dc2626)' }}>
          <div className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start', alignItems: 'center' }}>
            <IconAlertTriangle size={18} aria-hidden />
            <strong>{ui.fixErrorsTitle}</strong>
          </div>
          <ul style={{ margin: '0.5rem 0 0', paddingInlineStart: '1.25rem' }}>
            {errors.map((errKey) => (
              <li key={errKey}>{ui[errKey]}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Main split workbench */}
      <div className="split">
        {/* Left: Structured configuration */}
        <div className="stack">
          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconAdjustments size={19} aria-hidden />
              {ui.identityHeading}
            </h2>

            <div className="pair">
              <label htmlFor={`${uid}-product`}>
                <span>{ui.productNameLabel}</span>
                <input
                  id={`${uid}-product`}
                  type="text"
                  maxLength={BOUNDS.maxProductName}
                  placeholder={ui.productNamePlaceholder}
                  value={input.productName}
                  onChange={(e) => setInput((prev) => ({ ...prev, productName: e.target.value }))}
                />
              </label>

              <label htmlFor={`${uid}-entity`}>
                <span>{ui.legalEntityLabel}</span>
                <input
                  id={`${uid}-entity`}
                  type="text"
                  maxLength={BOUNDS.maxLegalEntity}
                  placeholder={ui.legalEntityPlaceholder}
                  value={input.legalEntity}
                  onChange={(e) => setInput((prev) => ({ ...prev, legalEntity: e.target.value }))}
                />
              </label>
            </div>

            <div className="pair">
              <label htmlFor={`${uid}-email`}>
                <span>{ui.contactEmailLabel}</span>
                <input
                  id={`${uid}-email`}
                  type="email"
                  maxLength={BOUNDS.maxEmail}
                  placeholder={ui.contactEmailPlaceholder}
                  value={input.contactEmail}
                  onChange={(e) => setInput((prev) => ({ ...prev, contactEmail: e.target.value }))}
                />
              </label>

              <label htmlFor={`${uid}-url`}>
                <span>{ui.websiteUrlLabel}</span>
                <input
                  id={`${uid}-url`}
                  type="url"
                  maxLength={BOUNDS.maxUrl}
                  placeholder={ui.websiteUrlPlaceholder}
                  value={input.websiteUrl}
                  onChange={(e) => setInput((prev) => ({ ...prev, websiteUrl: e.target.value }))}
                />
              </label>
            </div>

            <div className="pair">
              <label htmlFor={`${uid}-date`}>
                <span>{ui.effectiveDateLabel}</span>
                <input
                  id={`${uid}-date`}
                  type="date"
                  value={input.effectiveDate}
                  onChange={(e) => setInput((prev) => ({ ...prev, effectiveDate: e.target.value }))}
                />
              </label>

              <label htmlFor={`${uid}-age`}>
                <span>{ui.minimumAgeLabel}</span>
                <select
                  id={`${uid}-age`}
                  value={input.minimumAge}
                  onChange={(e) =>
                    setInput((prev) => ({
                      ...prev,
                      minimumAge: Number(e.target.value) as MinimumAge,
                    }))
                  }
                >
                  <option value={13}>{ui.age13}</option>
                  <option value={16}>{ui.age16}</option>
                  <option value={18}>{ui.age18}</option>
                </select>
              </label>
            </div>

            <label htmlFor={`${uid}-jurisdiction`}>
              <span>{ui.jurisdictionLabel}</span>
              <input
                id={`${uid}-jurisdiction`}
                type="text"
                maxLength={BOUNDS.maxJurisdiction}
                placeholder={ui.jurisdictionPlaceholder}
                value={input.jurisdiction}
                onChange={(e) => setInput((prev) => ({ ...prev, jurisdiction: e.target.value }))}
              />
            </label>
          </section>

          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconLock size={19} aria-hidden />
              {ui.dataHeading}
            </h2>

            <div className="pair">
              <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  type="checkbox"
                  checked={input.data.offlineDeviceStorage}
                  onChange={() => toggleData('offlineDeviceStorage')}
                />
                <span>{ui.dataLocalStorage}</span>
              </label>

              <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  type="checkbox"
                  checked={input.data.accountAuth}
                  onChange={() => toggleData('accountAuth')}
                />
                <span>{ui.dataAccountAuth}</span>
              </label>

              <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  type="checkbox"
                  checked={input.data.paymentBilling}
                  onChange={() => toggleData('paymentBilling')}
                />
                <span>{ui.dataPaymentBilling}</span>
              </label>

              <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  type="checkbox"
                  checked={input.data.analytics}
                  onChange={() => toggleData('analytics')}
                />
                <span>{ui.dataAnalytics}</span>
              </label>

              <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  type="checkbox"
                  checked={input.data.crashLogs}
                  onChange={() => toggleData('crashLogs')}
                />
                <span>{ui.dataCrashLogs}</span>
              </label>

              <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  type="checkbox"
                  checked={input.data.emailNewsletter}
                  onChange={() => toggleData('emailNewsletter')}
                />
                <span>{ui.dataEmailNewsletter}</span>
              </label>

              <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  type="checkbox"
                  checked={input.data.userContent}
                  onChange={() => toggleData('userContent')}
                />
                <span>{ui.dataUserContent}</span>
              </label>
            </div>

            <label htmlFor={`${uid}-uploads`}>
              <span>{ui.fileUploadsLabel}</span>
              <select
                id={`${uid}-uploads`}
                value={input.data.fileUploads}
                onChange={(e) =>
                  setInput((prev) => ({
                    ...prev,
                    data: { ...prev.data, fileUploads: e.target.value as FileUploadMode },
                  }))
                }
              >
                <option value="none">{ui.uploadsNone}</option>
                <option value="client">{ui.uploadsClient}</option>
                <option value="server">{ui.uploadsServer}</option>
              </select>
            </label>
          </section>

          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconShieldCheck size={19} aria-hidden />
              {ui.complianceHeading}
            </h2>

            <div className="stack" style={{ gap: '0.5rem' }}>
              <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  type="checkbox"
                  checked={input.compliance.gdpr}
                  onChange={() => toggleCompliance('gdpr')}
                />
                <span>{ui.compGdpr}</span>
              </label>

              {input.compliance.gdpr && (
                <div
                  className="stack"
                  style={{
                    gap: '0.5rem',
                    paddingInlineStart: '1.25rem',
                    borderInlineStart: '2px solid var(--border, rgba(125,125,125,0.25))',
                  }}
                >
                  <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <input
                      type="checkbox"
                      checked={input.compliance.hasDpo}
                      onChange={() => toggleCompliance('hasDpo')}
                    />
                    <span>{ui.compHasDpo}</span>
                  </label>
                  {input.compliance.hasDpo && (
                    <label htmlFor={`${uid}-dpo`}>
                      <span>{ui.dpoEmailLabel}</span>
                      <input
                        id={`${uid}-dpo`}
                        type="email"
                        maxLength={BOUNDS.maxEmail}
                        placeholder={ui.dpoEmailPlaceholder}
                        value={input.dpoEmail}
                        onChange={(e) => setInput((prev) => ({ ...prev, dpoEmail: e.target.value }))}
                      />
                    </label>
                  )}
                </div>
              )}

              <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  type="checkbox"
                  checked={input.compliance.ccpa}
                  onChange={() => toggleCompliance('ccpa')}
                />
                <span>{ui.compCcpa}</span>
              </label>

              <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  type="checkbox"
                  checked={input.compliance.caloppa}
                  onChange={() => toggleCompliance('caloppa')}
                />
                <span>{ui.compCaloppa}</span>
              </label>

              <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  type="checkbox"
                  checked={input.compliance.coppa}
                  onChange={() => toggleCompliance('coppa')}
                />
                <span>{ui.compCoppa}</span>
              </label>

              <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  type="checkbox"
                  checked={input.compliance.appStores}
                  onChange={() => toggleCompliance('appStores')}
                />
                <span>{ui.compAppStores}</span>
              </label>

              <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  type="checkbox"
                  checked={input.compliance.cookies}
                  onChange={() => toggleCompliance('cookies')}
                />
                <span>{ui.compCookies}</span>
              </label>
            </div>
          </section>

          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconShieldLock size={19} aria-hidden />
              {ui.termsHeading}
            </h2>

            <div className="stack" style={{ gap: '0.5rem' }}>
              <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  type="checkbox"
                  checked={input.terms.subscriptionsRefunds}
                  onChange={() => toggleTerm('subscriptionsRefunds')}
                />
                <span>{ui.termSubscriptions}</span>
              </label>

              {input.terms.subscriptionsRefunds && (
                <label htmlFor={`${uid}-refund`} style={{ paddingInlineStart: '1.25rem' }}>
                  <span>{ui.refundWindowLabel}</span>
                  <input
                    id={`${uid}-refund`}
                    type="number"
                    min={BOUNDS.minRefundDays}
                    max={BOUNDS.maxRefundDays}
                    step={1}
                    value={refundDaysRaw}
                    onChange={(e) => {
                      setRefundDaysRaw(e.target.value);
                      setInput((prev) => ({
                        ...prev,
                        refundWindowDays: parseIntField(e.target.value),
                      }));
                    }}
                  />
                </label>
              )}

              <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  type="checkbox"
                  checked={input.terms.acceptableUse}
                  onChange={() => toggleTerm('acceptableUse')}
                />
                <span>{ui.termAcceptableUse}</span>
              </label>

              <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  type="checkbox"
                  checked={input.terms.intellectualProperty}
                  onChange={() => toggleTerm('intellectualProperty')}
                />
                <span>{ui.termIp}</span>
              </label>

              <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  type="checkbox"
                  checked={input.terms.liabilityCap}
                  onChange={() => toggleTerm('liabilityCap')}
                />
                <span>{ui.termLiabilityCap}</span>
              </label>

              {input.terms.liabilityCap && (
                <label htmlFor={`${uid}-liability`} style={{ paddingInlineStart: '1.25rem' }}>
                  <span>{ui.liabilityMonthsLabel}</span>
                  <input
                    id={`${uid}-liability`}
                    type="number"
                    min={BOUNDS.minLiabilityMonths}
                    max={BOUNDS.maxLiabilityMonths}
                    step={1}
                    value={liabilityMonthsRaw}
                    onChange={(e) => {
                      setLiabilityMonthsRaw(e.target.value);
                      setInput((prev) => ({
                        ...prev,
                        liabilityMonths: parseIntField(e.target.value),
                      }));
                    }}
                  />
                </label>
              )}

              <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  type="checkbox"
                  checked={input.terms.termination}
                  onChange={() => toggleTerm('termination')}
                />
                <span>{ui.termTermination}</span>
              </label>

              <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  type="checkbox"
                  checked={input.terms.disputeArbitration}
                  onChange={() => toggleTerm('disputeArbitration')}
                />
                <span>{ui.termArbitration}</span>
              </label>

              <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  type="checkbox"
                  checked={input.terms.forceMajeure}
                  onChange={() => toggleTerm('forceMajeure')}
                />
                <span>{ui.termForceMajeure}</span>
              </label>

              <label htmlFor={`${uid}-notice`}>
                <span>{ui.noticeDaysLabel}</span>
                <input
                  id={`${uid}-notice`}
                  type="number"
                  min={BOUNDS.minNoticeDays}
                  max={BOUNDS.maxNoticeDays}
                  step={1}
                  value={noticeDaysRaw}
                  onChange={(e) => {
                    setNoticeDaysRaw(e.target.value);
                    setInput((prev) => ({
                      ...prev,
                      terms: {
                        ...prev.terms,
                        changesNoticeDays: parseIntField(e.target.value),
                      },
                    }));
                  }}
                />
              </label>
            </div>
          </section>
        </div>

        {/* Right: Readiness checklist + Live Preview & Export */}
        <div className="stack">
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconListDetails size={19} aria-hidden />
                {ui.readinessHeading}
              </h2>
              <div className="stat" style={{ textAlign: 'end', minWidth: 'unset' }}>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatPercent(lang, readiness.scoreFraction)}
                </strong>
                <span className="meta">
                  {readiness.completedCount}/{readiness.totalCount} {ui.readinessCountSuffix}
                </span>
              </div>
            </div>

            <div
              role="progressbar"
              aria-label={ui.readinessScoreLabel}
              aria-valuemin={0}
              aria-valuemax={readiness.totalCount}
              aria-valuenow={readiness.completedCount}
              style={{
                width: '100%',
                height: '0.5rem',
                borderRadius: '999px',
                background: 'rgba(125,125,125,0.2)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${Math.round(readiness.scoreFraction * 100)}%`,
                  height: '100%',
                  background: readiness.scoreFraction === 1 ? '#16a34a' : '#2563eb',
                  transition: 'width 180ms ease',
                }}
              />
            </div>

            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: '0.45rem' }}>
              {readiness.items.map((item) => (
                <li
                  key={item.id}
                  style={{
                    display: 'flex',
                    gap: '0.5rem',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    fontSize: '0.92rem',
                  }}
                >
                  <span style={{ display: 'inline-flex', gap: '0.45rem', alignItems: 'flex-start' }}>
                    {item.done ? (
                      <IconCircleCheck size={17} aria-hidden style={{ color: '#16a34a', flexShrink: 0, marginTop: '0.15rem' }} />
                    ) : (
                      <IconAlertTriangle size={17} aria-hidden style={{ color: item.severity === 'required' ? '#dc2626' : '#d97706', flexShrink: 0, marginTop: '0.15rem' }} />
                    )}
                    <span>{ui[item.labelKey]}</span>
                  </span>
                  <span className="meta" style={{ flexShrink: 0 }}>
                    {item.severity === 'required' ? ui.severityRequired : ui.severityRecommended}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconFileCode size={19} aria-hidden />
                {ui.previewHeading}
              </h2>
              {doc && (
                <div className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {ui.sectionCountLabel}: <strong>{formatNumber(lang, doc.sections.length)}</strong> ·{' '}
                  {ui.wordCountLabel}: <strong>{formatNumber(lang, wordCount)}</strong>
                </div>
              )}
            </div>

            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}>
              <div role="tablist" aria-label={ui.formatLabel} className="actions" style={{ flexWrap: 'wrap', gap: '0.35rem' }}>
                {FORMAT_ORDER.map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    role="tab"
                    aria-selected={outputFormat === fmt}
                    className={`btn ${outputFormat === fmt ? 'primary' : ''}`}
                    onClick={() => setOutputFormat(fmt)}
                  >
                    {ui[FORMAT_KEYS[fmt]]}
                  </button>
                ))}
              </div>

              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                <Copy text={activeExportText} common={common}>
                  {outputFormat === 'preview' ? ui.copyHintPreview : undefined}
                </Copy>
                <Download
                  common={common}
                  text={activeExportText}
                  name={downloadFilename}
                  type={downloadMime}
                />
              </div>
            </div>

            {!doc ? (
              <div className="meta" role="status">
                {ui.exportReadyEmpty}
              </div>
            ) : outputFormat === 'preview' ? (
              <article
                className="stack"
                dir="ltr"
                lang={docLang}
                style={{
                  maxHeight: '38rem',
                  overflowY: 'auto',
                  padding: '1rem',
                  borderRadius: '0.6rem',
                  border: '1px solid var(--border, rgba(125,125,125,0.25))',
                  background: 'var(--bg, transparent)',
                  lineHeight: 1.6,
                }}
              >
                <header className="stack" style={{ gap: '0.25rem', borderBottom: '1px solid var(--border, rgba(125,125,125,0.25))', paddingBottom: '0.75rem' }}>
                  <h3 style={{ margin: 0, fontSize: '1.25rem' }}>{doc.title}</h3>
                  <div className="meta">
                    <strong>{doc.subtitle}</strong> · {doc.effectiveLabel}:{' '}
                    <time dateTime={doc.effectiveDate}>{doc.effectiveDate}</time>
                  </div>
                  <p className="meta" style={{ margin: '0.35rem 0 0', fontStyle: 'italic' }}>
                    {doc.noticeBanner}
                  </p>
                </header>

                {doc.sections.map((section, idx) => (
                  <section key={section.id} className="stack" style={{ gap: '0.4rem' }}>
                    <h4 style={{ margin: 0, fontSize: '1.02rem' }}>
                      {idx + 1}. {section.heading}
                    </h4>
                    {section.paragraphs.map((paragraph, pIdx) => (
                      <p key={pIdx} style={{ margin: 0 }}>
                        {paragraph}
                      </p>
                    ))}
                    {section.bullets && section.bullets.length > 0 && (
                      <ul style={{ margin: 0, paddingInlineStart: '1.25rem', display: 'grid', gap: '0.25rem' }}>
                        {section.bullets.map((bullet, bIdx) => (
                          <li key={bIdx}>{bullet}</li>
                        ))}
                      </ul>
                    )}
                  </section>
                ))}

                <footer
                  className="meta"
                  style={{
                    borderTop: '1px solid var(--border, rgba(125,125,125,0.25))',
                    paddingTop: '0.75rem',
                  }}
                >
                  {doc.footerNote}
                </footer>
              </article>
            ) : (
              <pre
                className="output"
                dir="ltr"
                style={{
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  maxHeight: '38rem',
                  overflow: 'auto',
                  margin: 0,
                }}
              >
                <code>{activeExportText}</code>
              </pre>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
