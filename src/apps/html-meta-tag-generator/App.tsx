import { useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconCode,
  IconDeviceDesktop,
  IconDeviceMobile,
  IconEye,
  IconInfoCircle,
  IconLink,
  IconPlus,
  IconRefresh,
  IconTrash,
  IconWorld,
  IconX,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DESC_DESKTOP_MAX_PX,
  DESC_MOBILE_MAX_PX,
  MAX_HREFLANG_LINKS,
  MAX_IMAGE_PREVIEWS,
  MAX_TEXT_LENGTH,
  MAX_URL_LENGTH,
  OG_TYPES,
  PRESET_IDS,
  TWITTER_CARDS,
  auditMetaTags,
  buildAstroPropsSnippet,
  buildDownloadableHtmlDocument,
  buildHtmlHeadTags,
  buildJsonManifest,
  buildNextJsMetadata,
  createEmptyState,
  createPresetState,
  extractBreadcrumbDisplay,
  extractDomainDisplay,
  isValidHexColor,
  measureDescription,
  measureTitle,
  parsePositiveInt,
  resolveEffectiveMeta,
  type AuditCheck,
  type AuditCode,
  type AuditResult,
  type ExportTab,
  type MaxImagePreview,
  type MetaTagState,
  type OgType,
  type PixelMeasurement,
  type PresetId,
  type TwitterCardType,
} from './metaTags';

type BuilderTab = 'core' | 'og' | 'twitter' | 'hreflang';
type PreviewTab = 'google_desktop' | 'google_mobile' | 'twitter' | 'linkedin';

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  let out = template;
  for (const [key, value] of Object.entries(vars)) {
    out = out.replaceAll(`{${key}}`, String(value));
  }
  return out;
}

function getPresetLabel(preset: PresetId, ui: Record<string, string>): string {
  switch (preset) {
    case 'saas':
      return ui.presetSaas;
    case 'blog':
      return ui.presetBlog;
    case 'product':
      return ui.presetProduct;
    case 'docs':
      return ui.presetDocs;
  }
}

function getGradeLabel(grade: AuditResult['grade'], ui: Record<string, string>): string {
  switch (grade) {
    case 'excellent':
      return ui.gradeExcellent;
    case 'good':
      return ui.gradeGood;
    case 'needs_work':
      return ui.gradeNeedsWork;
    case 'critical':
      return ui.gradeCritical;
  }
}

function getMeterStatusLabel(
  status: PixelMeasurement['status'],
  ui: Record<string, string>,
): string {
  switch (status) {
    case 'empty':
      return ui.meterStatusEmpty;
    case 'short':
      return ui.meterStatusShort;
    case 'optimal':
      return ui.meterStatusOptimal;
    case 'truncated':
      return ui.meterStatusTruncated;
  }
}

function getMeterColor(status: PixelMeasurement['status']): string {
  switch (status) {
    case 'optimal':
      return '#15803d';
    case 'short':
      return '#b45309';
    case 'truncated':
      return '#b91c1c';
    case 'empty':
      return 'var(--muted, #64748b)';
  }
}

function getAuditMessage(code: AuditCode, ui: Record<string, string>): string {
  const key = `audit_${code}`;
  return ui[key] ?? code;
}

function getCheckLabel(id: string, ui: Record<string, string>): string {
  const key = `checkLabel_${id}`;
  return ui[key] ?? id;
}

function getScoreColor(score: number): string {
  if (score >= 90) return '#15803d';
  if (score >= 75) return '#0369a1';
  if (score >= 50) return '#b45309';
  return '#b91c1c';
}

function formatScoreFraction(lang: AppProps['lang'], score: number, maxScore: number): string {
  return formatNumber(lang, score) + '/' + formatNumber(lang, maxScore);
}

function PixelMeter({
  lang,
  label,
  measurement,
  ui,
  mobileMarkerPx,
}: {
  lang: AppProps['lang'];
  label: string;
  measurement: PixelMeasurement;
  ui: Record<string, string>;
  mobileMarkerPx?: number;
}) {
  const pct = Math.min(100, Math.round(measurement.ratioDesktop * 100));
  const color = getMeterColor(measurement.status);
  const markerPct =
    mobileMarkerPx !== undefined
      ? Math.min(100, Math.round((mobileMarkerPx / measurement.limitDesktop) * 100))
      : undefined;

  return (
    <div style={{ display: 'grid', gap: '0.3rem' }}>
      <div
        className="row"
        style={{ flexWrap: 'wrap', gap: '0.35rem', fontSize: '0.82rem' }}
      >
        <span className="meta">{label}</span>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            flexWrap: 'wrap',
          }}
        >
          <span className="meta" dir="ltr">
            {formatTemplate(ui.meterChars, { count: formatNumber(lang, measurement.chars) })}
          </span>
          <strong dir="ltr" style={{ color }}>
            {formatTemplate(ui.meterPxOf, {
              px: formatNumber(lang, measurement.pixels),
              limit: formatNumber(lang, measurement.limitDesktop),
            })}
          </strong>
          <span
            style={{
              fontSize: '0.75rem',
              fontWeight: 600,
              color,
              padding: '0.08rem 0.4rem',
              borderRadius: '999px',
              border: `1px solid ${color}`,
            }}
          >
            {getMeterStatusLabel(measurement.status, ui)}
          </span>
        </span>
      </div>
      <div
        aria-hidden="true"
        style={{
          position: 'relative',
          height: '8px',
          width: '100%',
          background: 'var(--line)',
          borderRadius: '999px',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${pct}%`,
            background: color,
            borderRadius: '999px',
            transition: 'width 160ms ease',
          }}
        />
        {markerPct !== undefined && (
          <div
            style={{
              position: 'absolute',
              insetBlock: 0,
              insetInlineStart: `${markerPct}%`,
              width: '2px',
              background: '#0f172a',
              opacity: 0.55,
            }}
          />
        )}
      </div>
      {measurement.mobileTruncated && measurement.status === 'optimal' && (
        <span
          className="meta"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.78rem' }}
        >
          <IconInfoCircle size={14} aria-hidden />
          {ui.meterMobileTrimNote}
        </span>
      )}
    </div>
  );
}

function OgArtworkFrame({
  imageUrl,
  width,
  height,
  alt,
  accentHex,
  badgeLabel,
  missingLabel,
  compact = false,
}: {
  imageUrl: string;
  width: string;
  height: string;
  alt: string;
  accentHex: string;
  badgeLabel: string;
  missingLabel: string;
  compact?: boolean;
}) {
  const safeAccent = isValidHexColor(accentHex) ? accentHex : '#2563eb';
  const w = parsePositiveInt(width);
  const h = parsePositiveInt(height);
  const hasImage = imageUrl.trim().length > 0;
  const domain = hasImage ? extractDomainDisplay(imageUrl) : '';

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        gap: '0.25rem',
        padding: compact ? '0.6rem' : '1.1rem',
        minHeight: compact ? '96px' : '156px',
        width: compact ? '104px' : '100%',
        flexShrink: 0,
        background: hasImage
          ? `linear-gradient(135deg, ${safeAccent} 0%, #0f172a 100%)`
          : 'var(--line)',
        color: hasImage ? '#f8fafc' : 'var(--fg)',
        borderRadius: compact ? '8px' : '0',
        boxSizing: 'border-box',
        overflow: 'hidden',
      }}
    >
      <span
        style={{
          fontSize: '0.72rem',
          fontWeight: 700,
          letterSpacing: '0.04em',
          textTransform: 'uppercase',
          opacity: hasImage ? 0.92 : 0.75,
        }}
      >
        {hasImage ? badgeLabel : missingLabel}
      </span>
      {hasImage && (
        <span dir="ltr" style={{ fontSize: '0.78rem', fontWeight: 600, opacity: 0.95 }}>
          {w && h ? `${w}×${h}` : domain}
        </span>
      )}
      {!compact && hasImage && alt.trim() && (
        <span
          style={{
            fontSize: '0.76rem',
            opacity: 0.85,
            maxWidth: '90%',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {alt.trim()}
        </span>
      )}
    </div>
  );
}

function StatusBadge({ check, ui }: { check: AuditCheck; ui: Record<string, string> }) {
  const color =
    check.status === 'pass' ? '#15803d' : check.status === 'warn' ? '#b45309' : '#b91c1c';
  const Icon =
    check.status === 'pass'
      ? IconCheck
      : check.status === 'warn'
        ? IconAlertTriangle
        : IconX;
  const label =
    check.status === 'pass'
      ? ui.statusPass
      : check.status === 'warn'
        ? ui.statusWarn
        : ui.statusFail;

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.25rem',
        color,
        fontWeight: 600,
        whiteSpace: 'nowrap',
      }}
    >
      <Icon size={15} aria-hidden />
      {label}
    </span>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [state, setState] = useState<MetaTagState>(() => createPresetState('saas'));
  const [activePreset, setActivePreset] = useState<PresetId | null>('saas');
  const [builderTab, setBuilderTab] = useState<BuilderTab>('core');
  const [previewTab, setPreviewTab] = useState<PreviewTab>('google_desktop');
  const [exportTab, setExportTab] = useState<ExportTab>('html');

  const effective = useMemo(() => resolveEffectiveMeta(state), [state]);
  const titleMeasure = useMemo(() => measureTitle(effective.title), [effective.title]);
  const descMeasure = useMemo(
    () => measureDescription(effective.description),
    [effective.description],
  );
  const audit = useMemo(() => auditMetaTags(state), [state]);

  const htmlOutput = useMemo(() => buildHtmlHeadTags(state), [state]);
  const nextJsOutput = useMemo(() => buildNextJsMetadata(state), [state]);
  const jsonOutput = useMemo(() => buildJsonManifest(state), [state]);
  const astroPropsOutput = useMemo(() => buildAstroPropsSnippet(state), [state]);
  const downloadableHtml = useMemo(() => buildDownloadableHtmlDocument(state), [state]);

  const activeExportText =
    exportTab === 'html' ? htmlOutput : exportTab === 'nextjs' ? nextJsOutput : jsonOutput;
  const outputLines = useMemo(() => activeExportText.split('\n').length, [activeExportText]);

  const updateField = <K extends keyof MetaTagState>(key: K, value: MetaTagState[K]) => {
    setActivePreset(null);
    setState((prev) => ({ ...prev, [key]: value }));
  };

  const applyPreset = (preset: PresetId) => {
    setState(createPresetState(preset));
    setActivePreset(preset);
  };

  const clearAll = () => {
    setState(createEmptyState());
    setActivePreset(null);
  };

  const addHreflang = () => {
    if (state.hreflangs.length >= MAX_HREFLANG_LINKS) return;
    setActivePreset(null);
    setState((prev) => ({
      ...prev,
      hreflangs: [...prev.hreflangs, { lang: '', url: '' }],
    }));
  };

  const updateHreflang = (index: number, patch: Partial<{ lang: string; url: string }>) => {
    setActivePreset(null);
    setState((prev) => ({
      ...prev,
      hreflangs: prev.hreflangs.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }));
  };

  const removeHreflang = (index: number) => {
    setActivePreset(null);
    setState((prev) => ({
      ...prev,
      hreflangs: prev.hreflangs.filter((_, i) => i !== index),
    }));
  };

  const domainDisplay = extractDomainDisplay(effective.ogUrl || effective.canonicalUrl);
  const breadcrumbDisplay = extractBreadcrumbDisplay(effective.canonicalUrl || effective.ogUrl);
  const scoreColor = getScoreColor(audit.score);

  const previewCardStyle = {
    border: '1px solid var(--line)',
    borderRadius: 'var(--radius)',
    background: 'var(--bg)',
    overflow: 'hidden',
  } as const;

  return (
    <div className="split">
      {/* Left column: Structured Head Builder */}
      <div className="stack">
        <div className="actions" role="group" aria-label={ui.presetBarLabel}>
          {PRESET_IDS.map((preset) => (
            <button
              key={preset}
              type="button"
              className={activePreset === preset ? 'btn primary' : 'btn'}
              aria-pressed={activePreset === preset}
              onClick={() => applyPreset(preset)}
            >
              {getPresetLabel(preset, ui)}
            </button>
          ))}
          <button type="button" className="btn" onClick={clearAll}>
            <IconRefresh size={16} aria-hidden />
            {ui.clearAll}
          </button>
        </div>

        <p className="meta" style={{ fontSize: '0.84rem' }}>
          {ui.privacyNote}
        </p>

        <div className="actions" role="tablist" aria-label={ui.builderTabsLabel}>
          <button
            type="button"
            role="tab"
            className={builderTab === 'core' ? 'btn primary' : 'btn'}
            aria-selected={builderTab === 'core'}
            onClick={() => setBuilderTab('core')}
          >
            <IconAdjustments size={16} aria-hidden />
            {ui.tabCore}
          </button>
          <button
            type="button"
            role="tab"
            className={builderTab === 'og' ? 'btn primary' : 'btn'}
            aria-selected={builderTab === 'og'}
            onClick={() => setBuilderTab('og')}
          >
            <IconWorld size={16} aria-hidden />
            {ui.tabOg}
          </button>
          <button
            type="button"
            role="tab"
            className={builderTab === 'twitter' ? 'btn primary' : 'btn'}
            aria-selected={builderTab === 'twitter'}
            onClick={() => setBuilderTab('twitter')}
          >
            <IconLink size={16} aria-hidden />
            {ui.tabTwitter}
          </button>
          <button
            type="button"
            role="tab"
            className={builderTab === 'hreflang' ? 'btn primary' : 'btn'}
            aria-selected={builderTab === 'hreflang'}
            onClick={() => setBuilderTab('hreflang')}
          >
            <IconCode size={16} aria-hidden />
            {ui.tabHreflang}
          </button>
        </div>

        {builderTab === 'core' && (
          <div className="panel stack">
            <h2>{ui.sectionCoreHeading}</h2>

            <div className="stack" style={{ gap: '0.45rem' }}>
              <label>
                {ui.pageTitleLabel}
                <input
                  type="text"
                  maxLength={MAX_TEXT_LENGTH}
                  placeholder={ui.pageTitlePlaceholder}
                  value={state.title}
                  onChange={(e) => updateField('title', e.target.value)}
                />
              </label>
              <PixelMeter
                lang={lang}
                label={ui.meterTitleLabel}
                measurement={titleMeasure}
                ui={ui}
              />
            </div>

            <div className="stack" style={{ gap: '0.45rem' }}>
              <label>
                {ui.metaDescLabel}
                <textarea
                  rows={3}
                  maxLength={MAX_TEXT_LENGTH}
                  placeholder={ui.metaDescPlaceholder}
                  value={state.description}
                  onChange={(e) => updateField('description', e.target.value)}
                />
              </label>
              <PixelMeter
                lang={lang}
                label={ui.meterDescDesktopLabel}
                measurement={descMeasure}
                ui={ui}
                mobileMarkerPx={DESC_MOBILE_MAX_PX}
              />
            </div>

            <label>
              {ui.canonicalUrlLabel}
              <input
                dir="ltr"
                type="url"
                maxLength={MAX_URL_LENGTH}
                placeholder={ui.canonicalUrlPlaceholder}
                value={state.canonicalUrl}
                onChange={(e) => updateField('canonicalUrl', e.target.value)}
              />
            </label>

            <div className="pair">
              <label>
                {ui.languageLabel}
                <input
                  dir="ltr"
                  type="text"
                  maxLength={20}
                  placeholder={ui.languagePlaceholder}
                  value={state.language}
                  onChange={(e) => updateField('language', e.target.value)}
                />
              </label>
              <label>
                {ui.authorLabel}
                <input
                  type="text"
                  maxLength={120}
                  placeholder={ui.authorPlaceholder}
                  value={state.author}
                  onChange={(e) => updateField('author', e.target.value)}
                />
              </label>
            </div>

            <label>
              {ui.viewportLabel}
              <input
                dir="ltr"
                type="text"
                maxLength={160}
                placeholder={ui.viewportPlaceholder}
                value={state.viewport}
                onChange={(e) => updateField('viewport', e.target.value)}
              />
            </label>

            <div
              className="stack"
              style={{
                borderTop: '1px solid var(--line)',
                paddingTop: '0.85rem',
                gap: '0.6rem',
              }}
            >
              <strong>{ui.robotsHeading}</strong>
              <div className="pair">
                <label className="check">
                  <input
                    type="checkbox"
                    checked={state.robotsIndex}
                    onChange={(e) => updateField('robotsIndex', e.target.checked)}
                  />
                  {ui.robotsIndexLabel}
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={state.robotsFollow}
                    onChange={(e) => updateField('robotsFollow', e.target.checked)}
                  />
                  {ui.robotsFollowLabel}
                </label>
              </div>
              {!state.robotsIndex && (
                <p
                  role="alert"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    color: '#b91c1c',
                    fontWeight: 600,
                    fontSize: '0.88rem',
                    margin: 0,
                  }}
                >
                  <IconAlertTriangle size={16} aria-hidden />
                  {ui.robotsNoindexWarning}
                </p>
              )}
              <div className="pair">
                <label className="check">
                  <input
                    type="checkbox"
                    checked={state.robotsNoarchive}
                    onChange={(e) => updateField('robotsNoarchive', e.target.checked)}
                  />
                  {ui.robotsNoarchiveLabel}
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={state.robotsNosnippet}
                    onChange={(e) => updateField('robotsNosnippet', e.target.checked)}
                  />
                  {ui.robotsNosnippetLabel}
                </label>
              </div>
              <div className="pair">
                <label>
                  {ui.robotsMaxSnippetLabel}
                  <input
                    dir="ltr"
                    type="text"
                    inputMode="numeric"
                    maxLength={8}
                    disabled={state.robotsNosnippet}
                    placeholder="-1"
                    value={state.robotsMaxSnippet}
                    onChange={(e) => updateField('robotsMaxSnippet', e.target.value)}
                  />
                </label>
                <label>
                  {ui.robotsMaxImagePreviewLabel}
                  <select
                    disabled={state.robotsNosnippet}
                    value={state.robotsMaxImagePreview}
                    onChange={(e) =>
                      updateField('robotsMaxImagePreview', e.target.value as MaxImagePreview)
                    }
                  >
                    {MAX_IMAGE_PREVIEWS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt === 'large'
                          ? ui.imagePreviewLarge
                          : opt === 'standard'
                            ? ui.imagePreviewStandard
                            : ui.imagePreviewNone}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="meta" style={{ fontSize: '0.84rem' }}>
                {ui.robotsPreviewLabel}{' '}
                <code className="output" dir="ltr">
                  {effective.robots}
                </code>
              </div>
            </div>

            <div
              className="stack"
              style={{
                borderTop: '1px solid var(--line)',
                paddingTop: '0.85rem',
                gap: '0.6rem',
              }}
            >
              <strong>{ui.themeColorHeading}</strong>
              <div className="pair">
                <label>
                  {ui.themeLightLabel}
                  <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
                    <input
                      type="color"
                      aria-label={ui.themeLightLabel}
                      value={
                        isValidHexColor(state.themeColorLight) ? state.themeColorLight : '#2563eb'
                      }
                      onChange={(e) => updateField('themeColorLight', e.target.value)}
                      style={{ width: '42px', minWidth: '42px', padding: '2px', height: '38px' }}
                    />
                    <input
                      dir="ltr"
                      type="text"
                      maxLength={7}
                      placeholder={ui.themeLightPlaceholder}
                      value={state.themeColorLight}
                      onChange={(e) => updateField('themeColorLight', e.target.value)}
                    />
                  </div>
                </label>
                <label>
                  {ui.themeDarkLabel}
                  <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
                    <input
                      type="color"
                      aria-label={ui.themeDarkLabel}
                      value={
                        isValidHexColor(state.themeColorDark) ? state.themeColorDark : '#0f172a'
                      }
                      onChange={(e) => updateField('themeColorDark', e.target.value)}
                      style={{ width: '42px', minWidth: '42px', padding: '2px', height: '38px' }}
                    />
                    <input
                      dir="ltr"
                      type="text"
                      maxLength={7}
                      placeholder={ui.themeDarkPlaceholder}
                      value={state.themeColorDark}
                      onChange={(e) => updateField('themeColorDark', e.target.value)}
                    />
                  </div>
                </label>
              </div>
            </div>
          </div>
        )}

        {builderTab === 'og' && (
          <div className="panel stack">
            <h2>{ui.sectionOgHeading}</h2>
            <div className="pair">
              <label>
                {ui.ogTypeLabel}
                <select
                  value={state.ogType}
                  onChange={(e) => updateField('ogType', e.target.value as OgType)}
                >
                  {OG_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t === 'website'
                        ? ui.ogTypeWebsite
                        : t === 'article'
                          ? ui.ogTypeArticle
                          : ui.ogTypeProduct}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {ui.ogSiteNameLabel}
                <input
                  type="text"
                  maxLength={120}
                  placeholder={ui.ogSiteNamePlaceholder}
                  value={state.ogSiteName}
                  onChange={(e) => updateField('ogSiteName', e.target.value)}
                />
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.ogLocaleLabel}
                <input
                  dir="ltr"
                  type="text"
                  maxLength={20}
                  placeholder={ui.ogLocalePlaceholder}
                  value={state.ogLocale}
                  onChange={(e) => updateField('ogLocale', e.target.value)}
                />
              </label>
              <label>
                {ui.ogUrlLabel}
                <input
                  dir="ltr"
                  type="url"
                  maxLength={MAX_URL_LENGTH}
                  placeholder={ui.ogUrlPlaceholder}
                  value={state.ogUrl}
                  onChange={(e) => updateField('ogUrl', e.target.value)}
                />
              </label>
            </div>

            <label>
              {ui.ogTitleLabel}
              <input
                type="text"
                maxLength={MAX_TEXT_LENGTH}
                placeholder={ui.ogTitlePlaceholder}
                value={state.ogTitle}
                onChange={(e) => updateField('ogTitle', e.target.value)}
              />
            </label>

            <label>
              {ui.ogDescriptionLabel}
              <textarea
                rows={2}
                maxLength={MAX_TEXT_LENGTH}
                placeholder={ui.ogDescriptionPlaceholder}
                value={state.ogDescription}
                onChange={(e) => updateField('ogDescription', e.target.value)}
              />
            </label>

            <label>
              {ui.ogImageLabel}
              <input
                dir="ltr"
                type="url"
                maxLength={MAX_URL_LENGTH}
                placeholder={ui.ogImagePlaceholder}
                value={state.ogImage}
                onChange={(e) => updateField('ogImage', e.target.value)}
              />
            </label>

            <div className="pair">
              <label>
                {ui.ogImageWidthLabel}
                <input
                  dir="ltr"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="1200"
                  value={state.ogImageWidth}
                  onChange={(e) => updateField('ogImageWidth', e.target.value)}
                />
              </label>
              <label>
                {ui.ogImageHeightLabel}
                <input
                  dir="ltr"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="630"
                  value={state.ogImageHeight}
                  onChange={(e) => updateField('ogImageHeight', e.target.value)}
                />
              </label>
            </div>

            <label>
              {ui.ogImageAltLabel}
              <input
                type="text"
                maxLength={240}
                placeholder={ui.ogImageAltPlaceholder}
                value={state.ogImageAlt}
                onChange={(e) => updateField('ogImageAlt', e.target.value)}
              />
            </label>

            {state.ogType === 'article' && (
              <div
                className="stack"
                style={{
                  borderTop: '1px solid var(--line)',
                  paddingTop: '0.85rem',
                  gap: '0.6rem',
                }}
              >
                <strong>{ui.articleHeading}</strong>
                <div className="pair">
                  <label>
                    {ui.articlePublishedLabel}
                    <input
                      dir="ltr"
                      type="text"
                      maxLength={40}
                      placeholder="2026-10-12T08:00:00Z"
                      value={state.articlePublishedTime}
                      onChange={(e) => updateField('articlePublishedTime', e.target.value)}
                    />
                  </label>
                  <label>
                    {ui.articleModifiedLabel}
                    <input
                      dir="ltr"
                      type="text"
                      maxLength={40}
                      placeholder="2026-11-04T14:30:00Z"
                      value={state.articleModifiedTime}
                      onChange={(e) => updateField('articleModifiedTime', e.target.value)}
                    />
                  </label>
                </div>
                <div className="pair">
                  <label>
                    {ui.articleAuthorLabel}
                    <input
                      type="text"
                      maxLength={120}
                      value={state.articleAuthor}
                      onChange={(e) => updateField('articleAuthor', e.target.value)}
                    />
                  </label>
                  <label>
                    {ui.articleSectionLabel}
                    <input
                      type="text"
                      maxLength={80}
                      placeholder={ui.articleSectionPlaceholder}
                      value={state.articleSection}
                      onChange={(e) => updateField('articleSection', e.target.value)}
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        )}

        {builderTab === 'twitter' && (
          <div className="panel stack">
            <h2>{ui.sectionTwitterHeading}</h2>

            <label>
              {ui.twitterCardLabel}
              <select
                value={state.twitterCard}
                onChange={(e) => updateField('twitterCard', e.target.value as TwitterCardType)}
              >
                {TWITTER_CARDS.map((card) => (
                  <option key={card} value={card}>
                    {card === 'summary_large_image' ? ui.twitterCardLarge : ui.twitterCardSummary}
                  </option>
                ))}
              </select>
            </label>

            <div className="pair">
              <label>
                {ui.twitterSiteLabel}
                <input
                  dir="ltr"
                  type="text"
                  maxLength={32}
                  placeholder={ui.twitterSitePlaceholder}
                  value={state.twitterSite}
                  onChange={(e) => updateField('twitterSite', e.target.value)}
                />
              </label>
              <label>
                {ui.twitterCreatorLabel}
                <input
                  dir="ltr"
                  type="text"
                  maxLength={32}
                  placeholder={ui.twitterCreatorPlaceholder}
                  value={state.twitterCreator}
                  onChange={(e) => updateField('twitterCreator', e.target.value)}
                />
              </label>
            </div>

            <label>
              {ui.twitterTitleLabel}
              <input
                type="text"
                maxLength={MAX_TEXT_LENGTH}
                placeholder={ui.ogTitlePlaceholder}
                value={state.twitterTitle}
                onChange={(e) => updateField('twitterTitle', e.target.value)}
              />
            </label>

            <label>
              {ui.twitterDescLabel}
              <textarea
                rows={2}
                maxLength={MAX_TEXT_LENGTH}
                placeholder={ui.ogDescriptionPlaceholder}
                value={state.twitterDescription}
                onChange={(e) => updateField('twitterDescription', e.target.value)}
              />
            </label>

            <label>
              {ui.twitterImageLabel}
              <input
                dir="ltr"
                type="url"
                maxLength={MAX_URL_LENGTH}
                placeholder={ui.ogImagePlaceholder}
                value={state.twitterImage}
                onChange={(e) => updateField('twitterImage', e.target.value)}
              />
            </label>

            <label>
              {ui.twitterImageAltLabel}
              <input
                type="text"
                maxLength={240}
                placeholder={ui.ogImageAltPlaceholder}
                value={state.twitterImageAlt}
                onChange={(e) => updateField('twitterImageAlt', e.target.value)}
              />
            </label>
          </div>
        )}

        {builderTab === 'hreflang' && (
          <div className="panel stack">
            <h2>{ui.sectionHreflangHeading}</h2>
            <p className="meta">{ui.hreflangHelp}</p>

            {state.hreflangs.length === 0 && <p className="meta">{ui.hreflangEmpty}</p>}

            {state.hreflangs.map((entry, idx) => (
              <div
                key={idx}
                className="pair"
                style={{
                  alignItems: 'end',
                  border: '1px solid var(--line)',
                  borderRadius: 'var(--radius)',
                  padding: '0.65rem',
                  background: 'var(--bg)',
                }}
              >
                <label>
                  {ui.hreflangLangLabel}
                  <input
                    dir="ltr"
                    type="text"
                    maxLength={20}
                    placeholder={ui.hreflangLangPlaceholder}
                    value={entry.lang}
                    onChange={(e) => updateHreflang(idx, { lang: e.target.value })}
                  />
                </label>
                <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'flex-end' }}>
                  <label style={{ flex: 1, minWidth: 0 }}>
                    {ui.hreflangUrlLabel}
                    <input
                      dir="ltr"
                      type="url"
                      maxLength={MAX_URL_LENGTH}
                      placeholder={ui.hreflangUrlPlaceholder}
                      value={entry.url}
                      onChange={(e) => updateHreflang(idx, { url: e.target.value })}
                    />
                  </label>
                  <button
                    type="button"
                    className="btn"
                    aria-label={ui.hreflangRemove}
                    onClick={() => removeHreflang(idx)}
                  >
                    <IconTrash size={16} aria-hidden />
                  </button>
                </div>
              </div>
            ))}

            <div className="actions" style={{ alignItems: 'center' }}>
              <button
                type="button"
                className="btn"
                disabled={state.hreflangs.length >= MAX_HREFLANG_LINKS}
                onClick={addHreflang}
              >
                <IconPlus size={16} aria-hidden />
                {ui.hreflangAdd}
              </button>
              <span className="meta">
                {formatTemplate(ui.hreflangLimitHint, {
                  max: formatNumber(lang, MAX_HREFLANG_LINKS),
                })}
              </span>
            </div>

            <label>
              {ui.hreflangXDefaultLabel}
              <input
                dir="ltr"
                type="url"
                maxLength={MAX_URL_LENGTH}
                placeholder={ui.hreflangXDefaultPlaceholder}
                value={state.hreflangXDefault}
                onChange={(e) => updateField('hreflangXDefault', e.target.value)}
              />
            </label>
          </div>
        )}
      </div>

      {/* Right column: Audit KPIs, 4 Live Mockups, Audit Table, Export Tabs */}
      <div className="stack">
        {/* KPI Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(115px, 1fr))',
            gap: '0.65rem',
          }}
        >
          <div className="stat">
            <span className="meta">{ui.statScore}</span>
            <strong style={{ color: scoreColor }}>
              {formatScoreFraction(lang, audit.score, audit.maxScore)}
            </strong>
            <span className="meta" style={{ fontSize: '0.78rem', color: scoreColor }}>
              {getGradeLabel(audit.grade, ui)} ({formatPercent(lang, audit.score / audit.maxScore)})
            </span>
          </div>
          <div className="stat">
            <span className="meta">{ui.statPassed}</span>
            <strong style={{ color: '#15803d' }}>{formatNumber(lang, audit.passedCount)}</strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statWarnings}</span>
            <strong style={{ color: audit.warningCount > 0 ? '#b45309' : 'var(--fg)' }}>
              {formatNumber(lang, audit.warningCount)}
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statErrors}</span>
            <strong style={{ color: audit.failedCount > 0 ? '#b91c1c' : 'var(--fg)' }}>
              {formatNumber(lang, audit.failedCount)}
            </strong>
          </div>
        </div>

        {/* 4 Live SERP & Social Preview Mockups */}
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconEye size={18} aria-hidden />
              {ui.previewHeading}
            </h2>
          </div>

          <div className="actions" role="tablist" aria-label={ui.previewTabsLabel}>
            <button
              type="button"
              role="tab"
              className={previewTab === 'google_desktop' ? 'btn primary' : 'btn'}
              aria-selected={previewTab === 'google_desktop'}
              onClick={() => setPreviewTab('google_desktop')}
            >
              <IconDeviceDesktop size={16} aria-hidden />
              {ui.previewGoogleDesktop}
            </button>
            <button
              type="button"
              role="tab"
              className={previewTab === 'google_mobile' ? 'btn primary' : 'btn'}
              aria-selected={previewTab === 'google_mobile'}
              onClick={() => setPreviewTab('google_mobile')}
            >
              <IconDeviceMobile size={16} aria-hidden />
              {ui.previewGoogleMobile}
            </button>
            <button
              type="button"
              role="tab"
              className={previewTab === 'twitter' ? 'btn primary' : 'btn'}
              aria-selected={previewTab === 'twitter'}
              onClick={() => setPreviewTab('twitter')}
            >
              {ui.previewTwitterCard}
            </button>
            <button
              type="button"
              role="tab"
              className={previewTab === 'linkedin' ? 'btn primary' : 'btn'}
              aria-selected={previewTab === 'linkedin'}
              onClick={() => setPreviewTab('linkedin')}
            >
              {ui.previewLinkedIn}
            </button>
          </div>

          {previewTab === 'google_desktop' && (
            <div style={{ ...previewCardStyle, padding: '1rem', display: 'grid', gap: '0.25rem' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  fontSize: '0.82rem',
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: '22px',
                    height: '22px',
                    borderRadius: '999px',
                    background: isValidHexColor(state.themeColorLight)
                      ? state.themeColorLight
                      : '#2563eb',
                    color: '#fff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  {(state.ogSiteName.trim() || domainDisplay).slice(0, 1).toUpperCase()}
                </span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: '0.84rem' }}>
                    {state.ogSiteName.trim() || domainDisplay}
                  </div>
                  <div
                    className="meta"
                    dir="ltr"
                    style={{
                      fontSize: '0.76rem',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {breadcrumbDisplay}
                  </div>
                </div>
              </div>
              <div
                style={{
                  color: '#1a0dab',
                  fontSize: '1.15rem',
                  lineHeight: 1.3,
                  fontWeight: 500,
                  marginTop: '0.2rem',
                }}
              >
                {titleMeasure.truncatedDesktopText || ui.previewUntitled}
              </div>
              <div
                style={{
                  fontSize: '0.88rem',
                  lineHeight: 1.48,
                  color: 'var(--fg)',
                  opacity: 0.85,
                  maxWidth: '600px',
                }}
              >
                {descMeasure.truncatedDesktopText || ui.previewNoDesc}
              </div>
              <div className="meta" dir="ltr" style={{ fontSize: '0.75rem', marginTop: '0.35rem' }}>
                {formatTemplate(ui.meterPxOf, {
                  px: formatNumber(lang, titleMeasure.pixels),
                  limit: formatNumber(lang, titleMeasure.limitDesktop),
                })}{' '}
                ·{' '}
                {formatTemplate(ui.meterPxOf, {
                  px: formatNumber(lang, descMeasure.pixels),
                  limit: formatNumber(lang, DESC_DESKTOP_MAX_PX),
                })}
              </div>
            </div>
          )}

          {previewTab === 'google_mobile' && (
            <div
              style={{
                ...previewCardStyle,
                padding: '0.9rem',
                maxWidth: '370px',
                width: '100%',
                display: 'grid',
                gap: '0.28rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: '20px',
                    height: '20px',
                    borderRadius: '999px',
                    background: isValidHexColor(state.themeColorLight)
                      ? state.themeColorLight
                      : '#2563eb',
                    color: '#fff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  {(state.ogSiteName.trim() || domainDisplay).slice(0, 1).toUpperCase()}
                </span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                    {state.ogSiteName.trim() || domainDisplay}
                  </div>
                  <div
                    className="meta"
                    dir="ltr"
                    style={{
                      fontSize: '0.72rem',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {breadcrumbDisplay}
                  </div>
                </div>
              </div>
              <div
                style={{
                  color: '#1a0dab',
                  fontSize: '1.05rem',
                  lineHeight: 1.3,
                  fontWeight: 500,
                }}
              >
                {titleMeasure.truncatedDesktopText || ui.previewUntitled}
              </div>
              <div
                style={{
                  fontSize: '0.84rem',
                  lineHeight: 1.45,
                  color: 'var(--fg)',
                  opacity: 0.85,
                }}
              >
                {descMeasure.truncatedMobileText || ui.previewNoDesc}
              </div>
              <div className="meta" dir="ltr" style={{ fontSize: '0.74rem', marginTop: '0.25rem' }}>
                {ui.meterDescMobileLabel}:{' '}
                {formatTemplate(ui.meterPxOf, {
                  px: formatNumber(lang, descMeasure.pixels),
                  limit: formatNumber(lang, DESC_MOBILE_MAX_PX),
                })}
              </div>
            </div>
          )}

          {previewTab === 'twitter' && (
            <div style={previewCardStyle}>
              {state.twitterCard === 'summary_large_image' ? (
                <>
                  <OgArtworkFrame
                    imageUrl={effective.twitterImage}
                    width={state.ogImageWidth}
                    height={state.ogImageHeight}
                    alt={effective.twitterImageAlt}
                    accentHex={state.themeColorLight}
                    badgeLabel={ui.previewImageBadge}
                    missingLabel={ui.previewImageMissing}
                  />
                  <div style={{ padding: '0.75rem 0.9rem', display: 'grid', gap: '0.2rem' }}>
                    <div className="meta" dir="ltr" style={{ fontSize: '0.76rem' }}>
                      {domainDisplay}
                      {state.twitterSite.trim() ? ` · ${state.twitterSite.trim()}` : ''}
                    </div>
                    <strong style={{ fontSize: '0.96rem', lineHeight: 1.3 }}>
                      {effective.twitterTitle || ui.previewUntitled}
                    </strong>
                    <div
                      className="meta"
                      style={{
                        fontSize: '0.84rem',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {effective.twitterDescription || ui.previewNoDesc}
                    </div>
                  </div>
                </>
              ) : (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.8rem',
                    padding: '0.7rem',
                  }}
                >
                  <OgArtworkFrame
                    imageUrl={effective.twitterImage}
                    width={state.ogImageWidth}
                    height={state.ogImageHeight}
                    alt={effective.twitterImageAlt}
                    accentHex={state.themeColorLight}
                    badgeLabel={ui.previewImageBadge}
                    missingLabel={ui.previewImageMissing}
                    compact
                  />
                  <div style={{ minWidth: 0, display: 'grid', gap: '0.2rem' }}>
                    <div className="meta" dir="ltr" style={{ fontSize: '0.76rem' }}>
                      {domainDisplay}
                    </div>
                    <strong style={{ fontSize: '0.94rem', lineHeight: 1.3 }}>
                      {effective.twitterTitle || ui.previewUntitled}
                    </strong>
                    <div
                      className="meta"
                      style={{
                        fontSize: '0.82rem',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {effective.twitterDescription || ui.previewNoDesc}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {previewTab === 'linkedin' && (
            <div
              style={{
                ...previewCardStyle,
                borderInlineStart: `4px solid ${isValidHexColor(state.themeColorLight) ? state.themeColorLight : '#2563eb'}`,
              }}
            >
              <OgArtworkFrame
                imageUrl={effective.ogImage}
                width={state.ogImageWidth}
                height={state.ogImageHeight}
                alt={effective.ogImageAlt}
                accentHex={state.themeColorLight}
                badgeLabel={ui.previewImageBadge}
                missingLabel={ui.previewImageMissing}
              />
              <div style={{ padding: '0.75rem 0.9rem', display: 'grid', gap: '0.25rem' }}>
                <div
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    color: isValidHexColor(state.themeColorLight)
                      ? state.themeColorLight
                      : '#2563eb',
                  }}
                >
                  {state.ogSiteName.trim() || domainDisplay}
                </div>
                <strong style={{ fontSize: '0.96rem', lineHeight: 1.35 }}>
                  {effective.ogTitle || ui.previewUntitled}
                </strong>
                <div className="meta" style={{ fontSize: '0.84rem', lineHeight: 1.4 }}>
                  {effective.ogDescription || ui.previewNoDesc}
                </div>
                <div
                  className="meta"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                    fontSize: '0.76rem',
                    marginTop: '0.2rem',
                  }}
                >
                  <span dir="ltr">{domainDisplay}</span>
                  <span>{ui.previewReadMore}</span>
                </div>
              </div>
            </div>
          )}

          <p className="meta" style={{ fontSize: '0.78rem', margin: 0 }}>
            {ui.previewNoFetchNote}
          </p>
        </div>

        {/* 0-100 SEO Completeness Audit Table */}
        <div className="stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            <h2>{ui.auditHeading}</h2>
            <span className="meta">
              {formatTemplate(ui.auditSummary, {
                passed: formatNumber(lang, audit.passedCount),
                warnings: formatNumber(lang, audit.warningCount),
                errors: formatNumber(lang, audit.failedCount),
              })}
            </span>
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">{ui.colStatus}</th>
                  <th scope="col">{ui.colCheck}</th>
                  <th scope="col">{ui.colPoints}</th>
                  <th scope="col">{ui.colDetail}</th>
                </tr>
              </thead>
              <tbody>
                {audit.checks.map((check) => (
                  <tr key={check.id}>
                    <td>
                      <StatusBadge check={check} ui={ui} />
                    </td>
                    <td>
                      <strong>{getCheckLabel(check.id, ui)}</strong>
                      {check.detail && (
                        <div className="meta" dir="ltr" style={{ fontSize: '0.75rem' }}>
                          {check.detail}
                        </div>
                      )}
                    </td>
                    <td dir="ltr" style={{ whiteSpace: 'nowrap' }}>
                      {check.maxPoints > 0
                        ? formatScoreFraction(lang, check.points, check.maxPoints)
                        : '—'}
                    </td>
                    <td>{getAuditMessage(check.code, ui)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 3 Framework Export Tabs */}
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            <h2>{ui.exportHeading}</h2>
            <span className="meta">
              {formatTemplate(ui.outputLineCount, { count: formatNumber(lang, outputLines) })}
            </span>
          </div>

          <div className="actions" role="tablist" aria-label={ui.exportTabsLabel}>
            <button
              type="button"
              role="tab"
              className={exportTab === 'html' ? 'btn primary' : 'btn'}
              aria-selected={exportTab === 'html'}
              onClick={() => setExportTab('html')}
            >
              {ui.exportTabHtml}
            </button>
            <button
              type="button"
              role="tab"
              className={exportTab === 'nextjs' ? 'btn primary' : 'btn'}
              aria-selected={exportTab === 'nextjs'}
              onClick={() => setExportTab('nextjs')}
            >
              {ui.exportTabNextjs}
            </button>
            <button
              type="button"
              role="tab"
              className={exportTab === 'json' ? 'btn primary' : 'btn'}
              aria-selected={exportTab === 'json'}
              onClick={() => setExportTab('json')}
            >
              {ui.exportTabJson}
            </button>
          </div>

          <pre dir="ltr" style={{ overflowX: 'auto', maxHeight: '380px', margin: 0 }}>
            {activeExportText}
          </pre>

          <div className="actions">
            <Copy common={common} text={activeExportText}>
              {ui.copyOutput}
            </Copy>
            <Copy common={common} text={astroPropsOutput}>
              {ui.copyAstroProps}
            </Copy>
            <Download
              common={common}
              text={downloadableHtml}
              name="head-meta-tags.html"
              type="text/html"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
