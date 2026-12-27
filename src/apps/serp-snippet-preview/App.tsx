import { useMemo, useState, type CSSProperties } from 'react';
import {
  IconDeviceDesktop,
  IconDeviceMobile,
  IconDotsVertical,
  IconMoon,
  IconRestore,
  IconSun,
  IconTrash,
  IconWorld,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_SAMPLE,
  SERP_LIMITS,
  analyzeSerpSnippet,
  tokenizeKeywordMatches,
  type BudgetStatus,
  type SerpDevice,
  type SerpTheme,
} from './serp';

// An empty live region stays in the accessibility tree but takes no space, so it adds no flex gap.
const emptyLiveRegionStyle: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  margin: -1,
  padding: 0,
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
  border: 0,
};

const STATUS_COLORS: Record<BudgetStatus, string> = {
  empty: '#94a3b8',
  short: '#f59e0b',
  good: '#16a34a',
  over: '#dc2626',
};

const SERP_PALETTES: Record<
  SerpTheme,
  {
    bg: string;
    border: string;
    site: string;
    breadcrumb: string;
    title: string;
    desc: string;
    descBold: string;
    date: string;
    faviconBg: string;
    faviconInk: string;
    dots: string;
  }
> = {
  light: {
    bg: '#ffffff',
    border: '#dadce0',
    site: '#202124',
    breadcrumb: '#4d5156',
    title: '#1a0dab',
    desc: '#4d5156',
    descBold: '#202124',
    date: '#70757a',
    faviconBg: '#f1f3f4',
    faviconInk: '#5f6368',
    dots: '#70757a',
  },
  dark: {
    bg: '#202124',
    border: '#3c4043',
    site: '#dadce0',
    breadcrumb: '#bdc1c6',
    title: '#8ab4f8',
    desc: '#bdc1c6',
    descBold: '#e8eaed',
    date: '#9aa0a6',
    faviconBg: '#303134',
    faviconInk: '#9aa0a6',
    dots: '#9aa0a6',
  },
};

function statusLabel(ui: Record<string, string>, status: BudgetStatus): string {
  switch (status) {
    case 'empty':
      return ui.statusEmpty;
    case 'short':
      return ui.statusShort;
    case 'good':
      return ui.statusGood;
    case 'over':
      return ui.statusOver;
  }
}

function PixelMeter({
  label,
  widthPx,
  maxPx,
  chars,
  softMin,
  softMax,
  status,
  note,
  pxUnit,
  charsUnit,
  targetRangeLabel,
  statusText,
  extraMeta,
}: {
  label: string;
  widthPx: number;
  maxPx: number;
  chars: number;
  softMin: number;
  softMax: number;
  status: BudgetStatus;
  note: string;
  pxUnit: string;
  charsUnit: string;
  targetRangeLabel: string;
  statusText: string;
  extraMeta?: string;
}) {
  const fillColor = STATUS_COLORS[status];
  const barPercent = Math.min(100, Math.max(0, (widthPx / maxPx) * 100));

  return (
    <div className="stack" style={{ gap: '0.35rem', minWidth: 0 }}>
      <div
        className="row"
        style={{ justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '0.4rem' }}
      >
        <span style={{ fontWeight: 600, fontSize: '0.92rem' }}>{label}</span>
        <span className="meta" style={{ display: 'inline-flex', flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}>
          <strong dir="ltr" style={{ color: status === 'over' ? '#dc2626' : undefined }}>
            {widthPx} / {maxPx} {pxUnit}
          </strong>
          <span dir="ltr">
            ({chars} {charsUnit})
          </span>
          <span
            style={{
              fontWeight: 600,
              fontSize: '0.8rem',
            }}
          >
            {statusText}
          </span>
        </span>
      </div>

      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={maxPx}
        aria-valuenow={widthPx}
        style={{
          width: '100%',
          height: '0.5rem',
          borderRadius: '999px',
          background: 'rgba(148, 163, 184, 0.25)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${barPercent}%`,
            height: '100%',
            borderRadius: '999px',
            background: fillColor,
            transition: 'width 140ms ease, background-color 140ms ease',
          }}
        />
      </div>

      <div
        className="row"
        style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.35rem' }}
      >
        <span className="meta" style={{ fontSize: '0.78rem' }}>
          {note} · {targetRangeLabel}:{' '}
          <span dir="ltr">
            ~{softMin}–{softMax} {charsUnit}
          </span>
        </span>
        {extraMeta && (
          <span className="meta" style={{ fontSize: '0.78rem' }} dir="ltr">
            {extraMeta}
          </span>
        )}
      </div>
    </div>
  );
}

export default function App({ ui, common }: AppProps) {
  const [title, setTitle] = useState<string>(DEFAULT_SAMPLE.title);
  const [url, setUrl] = useState<string>(DEFAULT_SAMPLE.url);
  const [description, setDescription] = useState<string>(DEFAULT_SAMPLE.description);
  const [date, setDate] = useState<string>(DEFAULT_SAMPLE.date);
  const [keyword, setKeyword] = useState<string>(DEFAULT_SAMPLE.keyword);
  const [device, setDevice] = useState<SerpDevice>('desktop');
  const [theme, setTheme] = useState<SerpTheme>('light');
  const [titleCapped, setTitleCapped] = useState(false);
  const [descCapped, setDescCapped] = useState(false);

  const analysis = useMemo(
    () =>
      analyzeSerpSnippet({
        title,
        url,
        description,
        date,
        keyword,
        device,
      }),
    [title, url, description, date, keyword, device],
  );

  const displayDescriptionText = analysis.descriptionPreview.text || ui.emptyDescPreview;
  const highlightSegments = useMemo(
    () =>
      analysis.descriptionPreview.text
        ? tokenizeKeywordMatches(analysis.descriptionPreview.text, keyword)
        : [{ text: displayDescriptionText, highlight: false }],
    [analysis.descriptionPreview.text, keyword, displayDescriptionText],
  );

  const palette = SERP_PALETTES[theme];
  const isMobile = device === 'mobile';
  const limitNote = isMobile ? ui.mobileLimitNote : ui.desktopLimitNote;
  const siteHost = analysis.breadcrumb.siteName || 'example.com';
  const breadcrumbDisplay = analysis.breadcrumb.display || ui.emptyUrlPreview;
  const displayTitleText = analysis.titlePreview.text || ui.emptyTitlePreview;
  const faviconInitial = analysis.breadcrumb.host ? analysis.breadcrumb.host[0].toUpperCase() : '';

  function handleTitleChange(value: string) {
    if (value.length > SERP_LIMITS.maxTitleChars) {
      setTitle(value.slice(0, SERP_LIMITS.maxTitleChars));
      setTitleCapped(true);
      return;
    }
    setTitleCapped(false);
    setTitle(value);
  }

  function handleDescriptionChange(value: string) {
    if (value.length > SERP_LIMITS.maxDescriptionChars) {
      setDescription(value.slice(0, SERP_LIMITS.maxDescriptionChars));
      setDescCapped(true);
      return;
    }
    setDescCapped(false);
    setDescription(value);
  }

  function handleLoadSample() {
    setTitle(DEFAULT_SAMPLE.title);
    setUrl(DEFAULT_SAMPLE.url);
    setDescription(DEFAULT_SAMPLE.description);
    setDate(DEFAULT_SAMPLE.date);
    setKeyword(DEFAULT_SAMPLE.keyword);
    setTitleCapped(false);
    setDescCapped(false);
  }

  function handleClear() {
    setTitle('');
    setUrl('');
    setDescription('');
    setDate('');
    setKeyword('');
    setTitleCapped(false);
    setDescCapped(false);
  }

  return (
    <div className="stack" style={{ gap: '1.25rem' }}>
      <div className="split" style={{ alignItems: 'start' }}>
        <div className="panel stack" style={{ minWidth: 0 }}>
          <div
            className="row"
            style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}
          >
            <strong>{ui.inputsHeading}</strong>
            <div className="actions">
              <button type="button" className="btn" onClick={handleLoadSample}>
                <IconRestore size={16} aria-hidden />
                {ui.loadSample}
              </button>
              <button type="button" className="btn" onClick={handleClear}>
                <IconTrash size={16} aria-hidden />
                {ui.clearAll}
              </button>
            </div>
          </div>

          <label>
            {ui.titleLabel}
            <input
              type="text"
              value={title}
              maxLength={SERP_LIMITS.maxTitleChars + 1}
              placeholder={ui.titlePlaceholder}
              onChange={(e) => handleTitleChange(e.target.value)}
            />
          </label>
          {titleCapped && (
            <p role="alert" className="meta" style={{ color: '#dc2626', margin: 0 }}>
              {ui.errTitleTooLong}
            </p>
          )}

          <label>
            {ui.urlLabel}
            <input
              type="url"
              dir="ltr"
              value={url}
              maxLength={SERP_LIMITS.maxUrlChars}
              placeholder={ui.urlPlaceholder}
              onChange={(e) => setUrl(e.target.value)}
            />
          </label>
          {url.trim() !== '' && !analysis.breadcrumb.valid && (
            <p role="alert" className="meta" style={{ color: '#dc2626', margin: 0 }}>
              {ui.errUrlInvalid}
            </p>
          )}

          <label>
            {ui.descriptionLabel}
            <textarea
              rows={4}
              value={description}
              maxLength={SERP_LIMITS.maxDescriptionChars + 1}
              placeholder={ui.descriptionPlaceholder}
              onChange={(e) => handleDescriptionChange(e.target.value)}
              style={{ resize: 'vertical' }}
            />
          </label>
          {descCapped && (
            <p role="alert" className="meta" style={{ color: '#dc2626', margin: 0 }}>
              {ui.errDescriptionTooLong}
            </p>
          )}

          <div className="pair">
            <label>
              {ui.dateLabel}
              <input
                type="text"
                value={date}
                maxLength={SERP_LIMITS.maxDateChars}
                placeholder={ui.datePlaceholder}
                onChange={(e) => setDate(e.target.value)}
              />
              <span className="meta" style={{ fontSize: '0.78rem' }}>
                {ui.dateHint}
              </span>
            </label>

            <label>
              {ui.keywordLabel}
              <input
                type="text"
                value={keyword}
                maxLength={SERP_LIMITS.maxKeywordChars}
                placeholder={ui.keywordPlaceholder}
                onChange={(e) => setKeyword(e.target.value)}
              />
              <span className="meta" style={{ fontSize: '0.78rem' }}>
                {ui.keywordHint}
              </span>
            </label>
          </div>
        </div>

        <div className="stack" style={{ minWidth: 0 }}>
          <div className="panel stack" style={{ minWidth: 0 }}>
            <div
              className="row"
              style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem' }}
            >
              <strong>{ui.previewHeading}</strong>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <div role="group" aria-label={ui.deviceGroupLabel} style={{ display: 'inline-flex', gap: '0.35rem' }}>
                  <button
                    type="button"
                    className={device === 'desktop' ? 'btn primary' : 'btn'}
                    aria-pressed={device === 'desktop'}
                    onClick={() => setDevice('desktop')}
                  >
                    <IconDeviceDesktop size={16} aria-hidden />
                    {ui.deviceDesktop}
                  </button>
                  <button
                    type="button"
                    className={device === 'mobile' ? 'btn primary' : 'btn'}
                    aria-pressed={device === 'mobile'}
                    onClick={() => setDevice('mobile')}
                  >
                    <IconDeviceMobile size={16} aria-hidden />
                    {ui.deviceMobile}
                  </button>
                </div>

                <div role="group" aria-label={ui.themeGroupLabel} style={{ display: 'inline-flex', gap: '0.35rem' }}>
                  <button
                    type="button"
                    className={theme === 'light' ? 'btn primary' : 'btn'}
                    aria-pressed={theme === 'light'}
                    onClick={() => setTheme('light')}
                  >
                    <IconSun size={16} aria-hidden />
                    {ui.themeLight}
                  </button>
                  <button
                    type="button"
                    className={theme === 'dark' ? 'btn primary' : 'btn'}
                    aria-pressed={theme === 'dark'}
                    onClick={() => setTheme('dark')}
                  >
                    <IconMoon size={16} aria-hidden />
                    {ui.themeDark}
                  </button>
                </div>
              </div>
            </div>

            <div
              role="group"
              aria-label={ui.previewHeading}
              style={{
                background: palette.bg,
                border: `1px solid ${palette.border}`,
                borderRadius: isMobile ? '0.9rem' : '0.65rem',
                padding: isMobile ? '0.9rem' : '1.1rem 1.2rem',
                maxWidth: isMobile ? '390px' : '100%',
                width: '100%',
                boxSizing: 'border-box',
                fontFamily: 'Arial, sans-serif',
                overflowWrap: 'anywhere',
                wordBreak: 'break-word',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.65rem',
                  marginBottom: '0.35rem',
                  minWidth: 0,
                }}
              >
                <div
                  aria-hidden="true"
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: '999px',
                    background: palette.faviconBg,
                    color: palette.faviconInk,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    fontSize: '0.82rem',
                    fontWeight: 700,
                  }}
                >
                  {faviconInitial || <IconWorld size={16} aria-hidden />}
                </div>
                <div style={{ minWidth: 0, flex: 1, lineHeight: 1.25 }}>
                  <div
                    dir="ltr"
                    style={{
                      color: palette.site,
                      fontSize: '14px',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {siteHost}
                  </div>
                  <div
                    dir="ltr"
                    style={{
                      color: palette.breadcrumb,
                      fontSize: '12px',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {breadcrumbDisplay}
                  </div>
                </div>
                <span
                  aria-hidden="true"
                  title={ui.menuAriaLabel}
                  style={{ color: palette.dots, display: 'inline-flex', flexShrink: 0 }}
                >
                  <IconDotsVertical size={16} aria-hidden />
                </span>
              </div>

              <div
                style={{
                  color: palette.title,
                  fontSize: '20px',
                  lineHeight: 1.3,
                  fontWeight: 400,
                  marginBottom: '0.3rem',
                  maxWidth: isMobile ? '100%' : '580px',
                }}
              >
                {displayTitleText}
              </div>

              <div
                style={{
                  color: palette.desc,
                  fontSize: '14px',
                  lineHeight: 1.58,
                  maxWidth: isMobile ? '100%' : '600px',
                }}
              >
                {analysis.datePrefix && (
                  <span style={{ color: palette.date }}>{analysis.datePrefix}</span>
                )}
                {highlightSegments.map((seg, idx) =>
                  seg.highlight ? (
                    <strong key={idx} style={{ color: palette.descBold, fontWeight: 700 }}>
                      {seg.text}
                    </strong>
                  ) : (
                    <span key={idx}>{seg.text}</span>
                  ),
                )}
              </div>
            </div>

            <div className="stack" style={{ gap: '0.9rem' }}>
              <PixelMeter
                label={ui.titleBudgetLabel}
                widthPx={analysis.titlePx}
                maxPx={analysis.budget.titleMaxPx}
                chars={analysis.titleChars}
                softMin={analysis.budget.titleSoftCharsMin}
                softMax={analysis.budget.titleSoftCharsMax}
                status={analysis.titleStatus}
                note={limitNote}
                pxUnit={ui.pxUnit}
                charsUnit={ui.charsUnit}
                targetRangeLabel={ui.targetRangeLabel}
                statusText={statusLabel(ui, analysis.titleStatus)}
              />

              <PixelMeter
                label={ui.descriptionBudgetLabel}
                widthPx={analysis.descriptionPx}
                maxPx={analysis.budget.descriptionMaxPx}
                chars={analysis.descriptionChars}
                softMin={analysis.budget.descriptionSoftCharsMin}
                softMax={analysis.budget.descriptionSoftCharsMax}
                status={analysis.descriptionStatus}
                note={limitNote}
                pxUnit={ui.pxUnit}
                charsUnit={ui.charsUnit}
                targetRangeLabel={ui.targetRangeLabel}
                statusText={statusLabel(ui, analysis.descriptionStatus)}
                extraMeta={
                  analysis.datePrefixPx > 0
                    ? `${ui.dateDeductionLabel}: +${analysis.datePrefixPx} ${ui.pxUnit}`
                    : undefined
                }
              />
            </div>

            {/* Stays mounted so screen readers announce warnings as they appear; takes no space while empty. */}
            <div
              role="status"
              style={
                analysis.titlePreview.truncated || analysis.descriptionPreview.truncated
                  ? undefined
                  : emptyLiveRegionStyle
              }
            >
              {analysis.titlePreview.truncated && (
                <p className="meta" style={{ color: '#dc2626', margin: 0 }}>
                  {ui.truncatedWarningTitle}
                </p>
              )}
              {analysis.descriptionPreview.truncated && (
                <p className="meta" style={{ color: '#dc2626', margin: 0 }}>
                  {ui.truncatedWarningDesc}
                </p>
              )}
            </div>
          </div>

          <div className="panel stack" style={{ minWidth: 0 }}>
            <div
              className="row"
              style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}
            >
              <strong>{ui.exportHeading}</strong>
              <Copy common={common} text={analysis.metaTagsHtml}>
                {ui.copyHtml}
              </Copy>
            </div>
            <pre
              className="output"
              dir="ltr"
              style={{
                margin: 0,
                whiteSpace: 'pre-wrap',
                overflowWrap: 'anywhere',
                wordBreak: 'break-word',
              }}
            >
              {analysis.metaTagsHtml}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
