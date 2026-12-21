import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconDeviceDesktop,
  IconDeviceMobile,
  IconHash,
  IconInfoCircle,
  IconRefresh,
  IconSparkles,
  IconTrash,
  IconTypography,
  IconWand,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BULLET_CHARS,
  DIVIDER_STRINGS,
  INSTAGRAM_BIO_LIMIT,
  INSTAGRAM_CAPTION_LIMIT,
  INSTAGRAM_FOLD,
  INSTAGRAM_HASHTAG_LIMIT,
  LINKEDIN_CHAR_LIMIT,
  LINKEDIN_DESKTOP_FOLD,
  LINKEDIN_MOBILE_FOLD,
  MAX_INPUT_LENGTH,
  X_URL_WEIGHT,
  X_WEIGHTED_LIMIT,
  analyzeAccessibility,
  applyBrailleSpacers,
  applyNumberedEmojisToRange,
  applyStyleToRange,
  computeInstagramPreview,
  computeLinkedInPreview,
  computeXPreview,
  insertDividerAtRange,
  removeBrailleSpacers,
  stripToPlain,
  toggleBulletOnRange,
  type BulletId,
  type DividerId,
  type SocialStyleId,
} from './socialFormat';

type LinkedInViewport = 'desktop' | 'mobile';
type InstagramMode = 'caption' | 'bio';

type StyleButtonSpec = {
  id: SocialStyleId;
  glyph: string;
  labelKey: string;
};

const STYLE_BUTTONS: readonly StyleButtonSpec[] = [
  { id: 'bold-sans', glyph: '𝗔', labelKey: 'styleBoldSans' },
  { id: 'bold-serif', glyph: '𝐀', labelKey: 'styleBoldSerif' },
  { id: 'italic-sans', glyph: '𝘈', labelKey: 'styleItalicSans' },
  { id: 'italic-serif', glyph: '𝐴', labelKey: 'styleItalicSerif' },
  { id: 'bold-italic', glyph: '𝑨', labelKey: 'styleBoldItalic' },
  { id: 'monospace', glyph: '𝙰', labelKey: 'styleMonospace' },
  { id: 'script', glyph: '𝒜', labelKey: 'styleScript' },
  { id: 'plain', glyph: 'A', labelKey: 'stylePlain' },
];

const BULLET_BUTTONS: readonly { id: BulletId; labelKey: string }[] = [
  { id: 'arrow', labelKey: 'bulletArrow' },
  { id: 'check', labelKey: 'bulletCheck' },
  { id: 'dot', labelKey: 'bulletDot' },
  { id: 'diamond', labelKey: 'bulletDiamond' },
  { id: 'sparkle', labelKey: 'bulletSparkle' },
];

const DIVIDER_BUTTONS: readonly { id: DividerId; labelKey: string }[] = [
  { id: 'hairline', labelKey: 'dividerHairline' },
  { id: 'thick', labelKey: 'dividerThick' },
  { id: 'dotted', labelKey: 'dividerDotted' },
];

function MeterBar({
  value,
  max,
  label,
  warnAt = 0.85,
}: {
  value: number;
  max: number;
  label: string;
  warnAt?: number;
}) {
  const ratio = max > 0 ? value / max : 0;
  const pct = Math.min(100, Math.max(0, ratio * 100));
  const color =
    ratio > 1
      ? '#dc2626'
      : ratio >= warnAt
        ? '#d97706'
        : 'var(--accent, #2563eb)';

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
      style={{
        width: '100%',
        height: '0.45rem',
        borderRadius: '999px',
        backgroundColor: 'color-mix(in srgb, currentColor 14%, transparent)',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          width: `${pct}%`,
          height: '100%',
          borderRadius: '999px',
          backgroundColor: color,
          transition: 'width 120ms ease',
        }}
      />
    </div>
  );
}

function StatusPill({
  tone,
  children,
}: {
  tone: 'ok' | 'warn' | 'danger' | 'neutral';
  children: ReactNode;
}) {
  const baseColor =
    tone === 'ok'
      ? '#15803d'
      : tone === 'warn'
        ? '#b45309'
        : tone === 'danger'
          ? '#dc2626'
          : 'currentColor';

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.25rem',
        padding: '0.18rem 0.5rem',
        borderRadius: '999px',
        fontSize: '0.78rem',
        fontWeight: 600,
        backgroundColor: `color-mix(in srgb, ${baseColor} 14%, transparent)`,
        border: `1px solid color-mix(in srgb, ${baseColor} 35%, transparent)`,
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </span>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const pendingSelectionRef = useRef<{ start: number; end: number } | null>(null);

  const [text, setText] = useState<string>(() => ui.samplePost ?? '');
  const [previousText, setPreviousText] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [linkedinViewport, setLinkedinViewport] =
    useState<LinkedInViewport>('desktop');
  const [linkedinExpanded, setLinkedinExpanded] = useState<boolean>(false);
  const [instagramMode, setInstagramMode] = useState<InstagramMode>('caption');
  const [instagramExpanded, setInstagramExpanded] = useState<boolean>(false);

  useEffect(() => {
    const pending = pendingSelectionRef.current;
    const el = textareaRef.current;
    if (!pending || !el) return;
    pendingSelectionRef.current = null;
    el.focus();
    el.setSelectionRange(pending.start, pending.end);
  }, [text]);

  const overMaxLength = text.length > MAX_INPUT_LENGTH;

  const a11y = useMemo(() => analyzeAccessibility(text), [text]);
  const liPreview = useMemo(() => computeLinkedInPreview(text), [text]);
  const igPreview = useMemo(() => computeInstagramPreview(text), [text]);
  const xPreview = useMemo(() => computeXPreview(text), [text]);

  const spacerEnabled = igPreview.brailleLinesCount > 0;

  function getSelectionRange(): { start: number; end: number } {
    const el = textareaRef.current;
    if (!el) return { start: 0, end: text.length };
    return {
      start: el.selectionStart ?? 0,
      end: el.selectionEnd ?? 0,
    };
  }

  function commitTransform(
    nextText: string,
    selStart: number,
    selEnd: number,
    message: string,
  ): void {
    setPreviousText(text);
    setErrorMessage('');
    pendingSelectionRef.current = { start: selStart, end: selEnd };
    setText(nextText);
    setStatusMessage(message);
  }

  function handleApplyStyle(styleId: SocialStyleId): void {
    try {
      const { start, end } = getSelectionRange();
      const result = applyStyleToRange(text, start, end, styleId);
      const label =
        STYLE_BUTTONS.find((item) => item.id === styleId)?.labelKey ?? '';
      const styleName = label ? ui[label] : styleId;
      commitTransform(
        result.text,
        result.selectionStart,
        result.selectionEnd,
        result.changedCount > 0
          ? `${styleName}: ${formatNumber(lang, result.changedCount)}`
          : ui.statusNoChange,
      );
    } catch {
      setErrorMessage(ui.errorMaxLength);
    }
  }

  function handleBullet(bulletId: BulletId): void {
    try {
      const { start, end } = getSelectionRange();
      const result = toggleBulletOnRange(text, start, end, bulletId);
      commitTransform(
        result.text,
        result.selectionStart,
        result.selectionEnd,
        `${BULLET_CHARS[bulletId]} ${formatNumber(lang, result.changedCount)}`,
      );
    } catch {
      setErrorMessage(ui.errorMaxLength);
    }
  }

  function handleNumberedEmojis(): void {
    try {
      const { start, end } = getSelectionRange();
      const result = applyNumberedEmojisToRange(text, start, end);
      commitTransform(
        result.text,
        result.selectionStart,
        result.selectionEnd,
        `${ui.numberedEmoji}: ${formatNumber(lang, result.changedCount)}`,
      );
    } catch {
      setErrorMessage(ui.errorMaxLength);
    }
  }

  function handleDivider(dividerId: DividerId): void {
    try {
      const { start, end } = getSelectionRange();
      const result = insertDividerAtRange(text, start, end, dividerId);
      commitTransform(
        result.text,
        result.selectionStart,
        result.selectionEnd,
        ui.statusDividerInserted,
      );
    } catch {
      setErrorMessage(ui.errorMaxLength);
    }
  }

  function handleToggleBrailleSpacers(): void {
    try {
      if (spacerEnabled) {
        const res = removeBrailleSpacers(text);
        commitTransform(
          res.text,
          0,
          0,
          `${ui.statusSpacersRemoved}: ${formatNumber(lang, res.removedLines)}`,
        );
      } else {
        const res = applyBrailleSpacers(text);
        commitTransform(
          res.text,
          0,
          0,
          res.spacerLines > 0
            ? `${ui.statusSpacersAdded}: ${formatNumber(lang, res.spacerLines)}`
            : ui.statusNoBlankLines,
        );
      }
    } catch {
      setErrorMessage(ui.errorMaxLength);
    }
  }

  function handleResetToPlain(): void {
    try {
      const res = stripToPlain(text, { removeBrailleSpacers: true });
      const total = res.replacedCount + res.removedSpacers;
      commitTransform(
        res.text,
        0,
        0,
        total > 0
          ? `${ui.statusResetPlain}: ${formatNumber(lang, res.replacedCount)}`
          : ui.statusNoChange,
      );
    } catch {
      setErrorMessage(ui.errorMaxLength);
    }
  }

  function handleUndo(): void {
    if (previousText === null) return;
    setText(previousText);
    setPreviousText(null);
    setErrorMessage('');
    setStatusMessage(ui.statusUndone);
  }

  function handleLoadSample(): void {
    setPreviousText(text);
    setText(ui.samplePost ?? '');
    setErrorMessage('');
    setLinkedinExpanded(false);
    setInstagramExpanded(false);
    setStatusMessage(ui.statusSampleLoaded);
  }

  function handleClear(): void {
    setPreviousText(text);
    setText('');
    setErrorMessage('');
    setLinkedinExpanded(false);
    setInstagramExpanded(false);
    setStatusMessage(ui.statusCleared);
  }

  const activeLiFold =
    linkedinViewport === 'mobile' ? liPreview.mobile : liPreview.desktop;
  const activeLiFoldLimit =
    linkedinViewport === 'mobile'
      ? LINKEDIN_MOBILE_FOLD
      : LINKEDIN_DESKTOP_FOLD;
  const activeLiHookFits =
    linkedinViewport === 'mobile'
      ? liPreview.hookFitsMobile
      : liPreview.hookFitsDesktop;

  const numStyle = {
    direction: 'ltr' as const,
    fontVariantNumeric: 'tabular-nums' as const,
  };

  return (
    <div className="stack" style={{ gap: '1rem' }}>
      <aside
        role="note"
        aria-label={ui.a11yTitle}
        style={{
          padding: '0.8rem 0.95rem',
          borderRadius: '0.65rem',
          border: '1px solid color-mix(in srgb, #d97706 42%, transparent)',
          backgroundColor: 'color-mix(in srgb, #d97706 10%, transparent)',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.45rem',
        }}
      >
        <div
          className="row"
          style={{
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '0.5rem',
          }}
        >
          <strong
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
            }}
          >
            <IconAlertTriangle size={18} aria-hidden="true" />
            {ui.a11yTitle}
          </strong>
          <StatusPill
            tone={
              a11y.risk === 'high'
                ? 'danger'
                : a11y.risk === 'low'
                  ? 'warn'
                  : 'ok'
            }
          >
            <span style={numStyle}>
              {formatNumber(lang, a11y.styledMathCount)} (
              {formatPercent(lang, a11y.styledFraction)})
            </span>{' '}
            {ui.a11yStyledLabel}
          </StatusPill>
        </div>
        <p style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.5 }}>
          {ui.a11yBody}
        </p>
        {a11y.bmpExceptionCount > 0 || a11y.brailleSpacerCount > 0 ? (
          <p className="meta" style={{ margin: 0, fontSize: '0.82rem' }}>
            {a11y.bmpExceptionCount > 0 && (
              <>
                {ui.a11yBmpNote}:{' '}
                <strong style={numStyle}>
                  {formatNumber(lang, a11y.bmpExceptionCount)}
                </strong>
                {a11y.brailleSpacerCount > 0 ? ' · ' : ''}
              </>
            )}
            {a11y.brailleSpacerCount > 0 && (
              <>
                {ui.a11yBrailleNote}:{' '}
                <strong style={numStyle}>
                  {formatNumber(lang, a11y.brailleSpacerCount)}
                </strong>
              </>
            )}
          </p>
        ) : null}
      </aside>

      <div className="split" style={{ alignItems: 'start' }}>
        <section className="panel stack" style={{ minWidth: 0 }}>
          <div
            className="row"
            style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}
          >
            <h2
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                margin: 0,
              }}
            >
              <IconTypography size={20} aria-hidden="true" />
              {ui.editorHeading}
            </h2>
            <div className="actions" style={{ gap: '0.35rem' }}>
              <button
                type="button"
                className="btn"
                onClick={handleLoadSample}
                style={{ padding: '0.32rem 0.6rem', fontSize: '0.84rem' }}
              >
                {ui.loadSample}
              </button>
              <button
                type="button"
                className="btn"
                disabled={previousText === null}
                onClick={handleUndo}
                style={{ padding: '0.32rem 0.6rem', fontSize: '0.84rem' }}
              >
                <IconRefresh size={15} aria-hidden="true" />
                {ui.undo}
              </button>
              <button
                type="button"
                className="btn"
                disabled={!text}
                onClick={handleClear}
                style={{ padding: '0.32rem 0.6rem', fontSize: '0.84rem' }}
              >
                <IconTrash size={15} aria-hidden="true" />
                {ui.clear}
              </button>
            </div>
          </div>

          <div
            className="stack"
            style={{
              gap: '0.45rem',
              padding: '0.6rem',
              borderRadius: '0.5rem',
              border: '1px solid color-mix(in srgb, currentColor 14%, transparent)',
              backgroundColor: 'color-mix(in srgb, currentColor 4%, transparent)',
            }}
          >
            <span
              className="meta"
              style={{
                margin: 0,
                fontSize: '0.8rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
              }}
            >
              <IconWand size={15} aria-hidden="true" />
              {ui.stylesGroupLabel}
            </span>
            <div
              role="group"
              aria-label={ui.stylesGroupLabel}
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '0.35rem',
              }}
            >
              {STYLE_BUTTONS.map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  className="btn"
                  disabled={!text || overMaxLength}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleApplyStyle(btn.id)}
                  style={{
                    padding: '0.3rem 0.55rem',
                    fontSize: '0.82rem',
                    gap: '0.3rem',
                  }}
                >
                  <span style={{ fontSize: '0.98rem', ...numStyle }}>
                    {btn.glyph}
                  </span>
                  <span>{ui[btn.labelKey]}</span>
                </button>
              ))}
            </div>

            <span
              className="meta"
              style={{
                margin: 0,
                marginTop: '0.2rem',
                fontSize: '0.8rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
              }}
            >
              <IconSparkles size={15} aria-hidden="true" />
              {ui.insertersGroupLabel}
            </span>
            <div
              role="group"
              aria-label={ui.insertersGroupLabel}
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '0.35rem',
              }}
            >
              {BULLET_BUTTONS.map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  className="btn"
                  disabled={overMaxLength}
                  aria-label={ui[btn.labelKey]}
                  title={ui[btn.labelKey]}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleBullet(btn.id)}
                  style={{
                    padding: '0.3rem 0.55rem',
                    fontSize: '0.88rem',
                  }}
                >
                  <span>{BULLET_CHARS[btn.id]}</span>
                </button>
              ))}
              <button
                type="button"
                className="btn"
                disabled={overMaxLength}
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleNumberedEmojis}
                style={{
                  padding: '0.3rem 0.55rem',
                  fontSize: '0.82rem',
                }}
              >
                {ui.numberedEmoji}
              </button>
              {DIVIDER_BUTTONS.map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  className="btn"
                  disabled={overMaxLength}
                  aria-label={ui[btn.labelKey]}
                  title={ui[btn.labelKey]}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleDivider(btn.id)}
                  style={{
                    padding: '0.3rem 0.5rem',
                    fontSize: '0.78rem',
                  }}
                >
                  <span style={numStyle}>{DIVIDER_STRINGS[btn.id]}</span>
                </button>
              ))}
            </div>
            <p className="meta" style={{ margin: 0, fontSize: '0.78rem' }}>
              {ui.selectionHint}
            </p>
          </div>

          <textarea
            ref={textareaRef}
            aria-label={ui.editorHeading}
            rows={12}
            dir={dir}
            spellCheck={true}
            placeholder={ui.editorPlaceholder}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (e.target.value.length > MAX_INPUT_LENGTH) {
                setErrorMessage(ui.errorMaxLength);
              } else {
                setErrorMessage('');
              }
            }}
            style={{
              width: '100%',
              minHeight: '15rem',
              lineHeight: 1.55,
              resize: 'vertical',
            }}
          />

          {(errorMessage || overMaxLength) && (
            <p
              role="alert"
              style={{
                margin: 0,
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                color: '#dc2626',
                fontWeight: 600,
              }}
            >
              <IconAlertTriangle size={18} aria-hidden="true" />
              {errorMessage || ui.errorMaxLength}
            </p>
          )}

          <div
            className="row"
            style={{
              flexWrap: 'wrap',
              gap: '0.5rem',
              alignItems: 'center',
              paddingTop: '0.4rem',
              borderTop: '1px solid color-mix(in srgb, currentColor 12%, transparent)',
            }}
          >
            <button
              type="button"
              className={spacerEnabled ? 'btn primary' : 'btn'}
              aria-pressed={spacerEnabled}
              disabled={!text || overMaxLength}
              onClick={handleToggleBrailleSpacers}
              style={{ fontSize: '0.84rem' }}
            >
              <IconAdjustments size={16} aria-hidden="true" />
              {spacerEnabled ? ui.spacerToggleOn : ui.spacerToggleOff}
            </button>
            <span className="meta" style={{ margin: 0, fontSize: '0.8rem' }}>
              {spacerEnabled ? (
                <>
                  {ui.spacerActiveMeta}:{' '}
                  <strong style={numStyle}>
                    {formatNumber(lang, igPreview.brailleLinesCount)}
                  </strong>
                </>
              ) : (
                <>
                  {ui.spacerBlankMeta}:{' '}
                  <strong style={numStyle}>
                    {formatNumber(lang, igPreview.blankLinesCount)}
                  </strong>
                </>
              )}
            </span>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <Copy text={text} common={common}>
              {ui.copyStyledPost}
            </Copy>
            <button
              type="button"
              className="btn"
              disabled={!text || overMaxLength}
              onClick={handleResetToPlain}
            >
              <IconWand size={18} aria-hidden="true" />
              {ui.resetPlain}
            </button>
          </div>

          {statusMessage && (
            <p
              aria-live="polite"
              className="meta"
              style={{
                margin: 0,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                fontSize: '0.82rem',
              }}
            >
              <IconCheck size={15} aria-hidden="true" />
              {statusMessage}
            </p>
          )}
        </section>

        <div className="stack" style={{ minWidth: 0, gap: '0.85rem' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns:
                'repeat(auto-fit, minmax(min(100%, 6.5rem), 1fr))',
              gap: '0.5rem',
            }}
          >
            <div className="stat">
              <strong style={numStyle}>
                {formatNumber(lang, liPreview.charCount)}
              </strong>
              <span>{ui.statCodePoints}</span>
            </div>
            <div className="stat">
              <strong style={numStyle}>
                {formatNumber(lang, liPreview.utf16Count)}
              </strong>
              <span>{ui.statUtf16}</span>
            </div>
            <div className="stat">
              <strong style={numStyle}>
                {formatNumber(lang, igPreview.hashtagCount)}
              </strong>
              <span>{ui.statHashtags}</span>
            </div>
            <div className="stat">
              <strong style={numStyle}>
                {formatNumber(lang, liPreview.lineCount)}
              </strong>
              <span>{ui.statLines}</span>
            </div>
          </div>

          <section
            className="panel stack"
            aria-label={ui.previewLinkedInTitle}
            style={{ minWidth: 0, gap: '0.6rem' }}
          >
            <div
              className="row"
              style={{ flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}
            >
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>
                {ui.previewLinkedInTitle}
              </h2>
              <div
                className="actions"
                role="group"
                aria-label={ui.linkedinViewportLabel}
                style={{ gap: '0.3rem' }}
              >
                <button
                  type="button"
                  className={
                    linkedinViewport === 'desktop' ? 'btn primary' : 'btn'
                  }
                  aria-pressed={linkedinViewport === 'desktop'}
                  onClick={() => setLinkedinViewport('desktop')}
                  style={{ padding: '0.22rem 0.5rem', fontSize: '0.78rem' }}
                >
                  <IconDeviceDesktop size={14} aria-hidden="true" />
                  {ui.linkedinDesktop} ({LINKEDIN_DESKTOP_FOLD})
                </button>
                <button
                  type="button"
                  className={
                    linkedinViewport === 'mobile' ? 'btn primary' : 'btn'
                  }
                  aria-pressed={linkedinViewport === 'mobile'}
                  onClick={() => setLinkedinViewport('mobile')}
                  style={{ padding: '0.22rem 0.5rem', fontSize: '0.78rem' }}
                >
                  <IconDeviceMobile size={14} aria-hidden="true" />
                  {ui.linkedinMobile} ({LINKEDIN_MOBILE_FOLD})
                </button>
              </div>
            </div>

            <div
              style={{
                padding: '0.75rem',
                borderRadius: '0.55rem',
                border: '1px solid color-mix(in srgb, currentColor 16%, transparent)',
                backgroundColor: 'color-mix(in srgb, currentColor 3%, transparent)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.45rem',
              }}
            >
              <div className="row" style={{ fontSize: '0.82rem', gap: '0.5rem' }}>
                <strong>{ui.previewAuthorLabel}</strong>
                <span className="meta" style={{ margin: 0 }}>
                  {ui.previewLinkedInMeta}
                </span>
              </div>
              {!text ? (
                <p className="meta" style={{ margin: 0 }}>
                  {ui.emptyPreview}
                </p>
              ) : (
                <div
                  dir={dir}
                  style={{
                    margin: 0,
                    fontSize: '0.92rem',
                    lineHeight: 1.5,
                    whiteSpace: 'pre-wrap',
                    overflowWrap: 'anywhere',
                  }}
                >
                  <span>{activeLiFold.before}</span>
                  {activeLiFold.isTruncated && !linkedinExpanded && (
                    <>
                      <span
                        style={{
                          padding: '0 0.2rem',
                          borderRadius: '0.25rem',
                          backgroundColor:
                            'color-mix(in srgb, #d97706 18%, transparent)',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => setLinkedinExpanded(true)}
                          style={{
                            border: 0,
                            padding: 0,
                            background: 'transparent',
                            color: 'inherit',
                            fontWeight: 700,
                            cursor: 'pointer',
                            textDecoration: 'underline',
                          }}
                        >
                          {ui.linkedinSeeMore}
                        </button>
                      </span>
                    </>
                  )}
                  {activeLiFold.isTruncated && linkedinExpanded && (
                    <>
                      <span
                        style={{
                          borderLeft: '2px solid color-mix(in srgb, #d97706 60%, transparent)',
                          paddingLeft: '0.25rem',
                        }}
                      >
                        {activeLiFold.after}
                      </span>{' '}
                      <button
                        type="button"
                        onClick={() => setLinkedinExpanded(false)}
                        style={{
                          border: 0,
                          padding: 0,
                          background: 'transparent',
                          color: 'inherit',
                          fontWeight: 600,
                          fontSize: '0.82rem',
                          cursor: 'pointer',
                          textDecoration: 'underline',
                        }}
                      >
                        {ui.showLess}
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <div
                className="row"
                style={{ flexWrap: 'wrap', gap: '0.4rem', fontSize: '0.82rem' }}
              >
                <span style={numStyle}>
                  {formatNumber(lang, liPreview.charCount)} /{' '}
                  {formatNumber(lang, LINKEDIN_CHAR_LIMIT)} {ui.unitChars}
                </span>
                <StatusPill
                  tone={
                    liPreview.overLimit
                      ? 'danger'
                      : activeLiHookFits
                        ? 'ok'
                        : 'warn'
                  }
                >
                  {liPreview.overLimit
                    ? ui.statusOverLimit
                    : activeLiHookFits
                      ? ui.linkedinHookPass
                      : `${ui.linkedinHookCut} (${formatNumber(lang, activeLiFoldLimit)})`}
                </StatusPill>
              </div>
              <MeterBar
                value={liPreview.charCount}
                max={LINKEDIN_CHAR_LIMIT}
                label={ui.previewLinkedInTitle}
              />
            </div>
          </section>

          <section
            className="panel stack"
            aria-label={ui.previewInstagramTitle}
            style={{ minWidth: 0, gap: '0.6rem' }}
          >
            <div
              className="row"
              style={{ flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}
            >
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>
                {ui.previewInstagramTitle}
              </h2>
              <div
                className="actions"
                role="group"
                aria-label={ui.instagramModeLabel}
                style={{ gap: '0.3rem' }}
              >
                <button
                  type="button"
                  className={instagramMode === 'caption' ? 'btn primary' : 'btn'}
                  aria-pressed={instagramMode === 'caption'}
                  onClick={() => setInstagramMode('caption')}
                  style={{ padding: '0.22rem 0.5rem', fontSize: '0.78rem' }}
                >
                  {ui.instagramCaptionTab} ({formatNumber(lang, INSTAGRAM_CAPTION_LIMIT)})
                </button>
                <button
                  type="button"
                  className={instagramMode === 'bio' ? 'btn primary' : 'btn'}
                  aria-pressed={instagramMode === 'bio'}
                  onClick={() => setInstagramMode('bio')}
                  style={{ padding: '0.22rem 0.5rem', fontSize: '0.78rem' }}
                >
                  {ui.instagramBioTab} ({INSTAGRAM_BIO_LIMIT})
                </button>
              </div>
            </div>

            <div
              style={{
                padding: '0.75rem',
                borderRadius: '0.55rem',
                border: '1px solid color-mix(in srgb, currentColor 16%, transparent)',
                backgroundColor: 'color-mix(in srgb, currentColor 3%, transparent)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.4rem',
              }}
            >
              {!text ? (
                <p className="meta" style={{ margin: 0 }}>
                  {ui.emptyPreview}
                </p>
              ) : (
                <div
                  dir={dir}
                  style={{
                    margin: 0,
                    fontSize: '0.9rem',
                    lineHeight: 1.5,
                    whiteSpace: 'pre-wrap',
                    overflowWrap: 'anywhere',
                  }}
                >
                  <strong>{ui.previewHandleLabel} </strong>
                  {instagramMode === 'bio' ? (
                    <span>{text}</span>
                  ) : (
                    <>
                      <span>{igPreview.fold.before}</span>
                      {igPreview.fold.isTruncated && !instagramExpanded && (
                        <>
                          {' '}
                          <button
                            type="button"
                            onClick={() => setInstagramExpanded(true)}
                            style={{
                              border: 0,
                              padding: '0 0.2rem',
                              borderRadius: '0.25rem',
                              backgroundColor:
                                'color-mix(in srgb, #d97706 18%, transparent)',
                              color: 'inherit',
                              fontWeight: 700,
                              cursor: 'pointer',
                              textDecoration: 'underline',
                            }}
                          >
                            {ui.instagramMore}
                          </button>
                        </>
                      )}
                      {igPreview.fold.isTruncated && instagramExpanded && (
                        <>
                          <span>{igPreview.fold.after}</span>{' '}
                          <button
                            type="button"
                            onClick={() => setInstagramExpanded(false)}
                            style={{
                              border: 0,
                              padding: 0,
                              background: 'transparent',
                              color: 'inherit',
                              fontWeight: 600,
                              fontSize: '0.82rem',
                              cursor: 'pointer',
                              textDecoration: 'underline',
                            }}
                          >
                            {ui.showLess}
                          </button>
                        </>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="stack" style={{ gap: '0.45rem', fontSize: '0.82rem' }}>
              <div className="stack" style={{ gap: '0.25rem' }}>
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.35rem' }}>
                  <span style={numStyle}>
                    {instagramMode === 'bio'
                      ? `${formatNumber(lang, igPreview.charCount)} / ${formatNumber(lang, INSTAGRAM_BIO_LIMIT)} ${ui.instagramBioTab}`
                      : `${formatNumber(lang, igPreview.charCount)} / ${formatNumber(lang, INSTAGRAM_CAPTION_LIMIT)} ${ui.instagramCaptionTab}`}
                  </span>
                  <StatusPill
                    tone={
                      instagramMode === 'bio'
                        ? igPreview.bioOverLimit
                          ? 'danger'
                          : 'ok'
                        : igPreview.captionOverLimit
                          ? 'danger'
                          : 'ok'
                    }
                  >
                    {instagramMode === 'bio'
                      ? igPreview.bioOverLimit
                        ? ui.statusOverLimit
                        : ui.igBioOk
                      : igPreview.captionOverLimit
                        ? ui.statusOverLimit
                        : `${ui.igFoldLabel}: ${INSTAGRAM_FOLD}`}
                  </StatusPill>
                </div>
                <MeterBar
                  value={igPreview.charCount}
                  max={
                    instagramMode === 'bio'
                      ? INSTAGRAM_BIO_LIMIT
                      : INSTAGRAM_CAPTION_LIMIT
                  }
                  label={ui.previewInstagramTitle}
                />
              </div>

              <div className="stack" style={{ gap: '0.25rem' }}>
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.35rem' }}>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                      ...numStyle,
                    }}
                  >
                    <IconHash size={14} aria-hidden="true" />
                    {formatNumber(lang, igPreview.hashtagCount)} /{' '}
                    {INSTAGRAM_HASHTAG_LIMIT} {ui.unitHashtags} (
                    {formatNumber(lang, igPreview.uniqueHashtagCount)}{' '}
                    {ui.unitUnique})
                  </span>
                  <StatusPill
                    tone={
                      igPreview.hashtagOverLimit
                        ? 'danger'
                        : igPreview.blankLinesCount > 0 && !spacerEnabled
                          ? 'warn'
                          : spacerEnabled
                            ? 'ok'
                            : 'neutral'
                    }
                  >
                    {igPreview.hashtagOverLimit
                      ? ui.statusOverLimit
                      : igPreview.blankLinesCount > 0 && !spacerEnabled
                        ? ui.igSpacerNeeded
                        : spacerEnabled
                          ? ui.igSpacerActive
                          : ui.igNoBlankLines}
                  </StatusPill>
                </div>
                <MeterBar
                  value={igPreview.hashtagCount}
                  max={INSTAGRAM_HASHTAG_LIMIT}
                  label={ui.unitHashtags}
                />
              </div>
            </div>
          </section>

          <section
            className="panel stack"
            aria-label={ui.previewXTitle}
            style={{ minWidth: 0, gap: '0.6rem' }}
          >
            <div
              className="row"
              style={{ flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}
            >
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>
                {ui.previewXTitle}
              </h2>
              <StatusPill tone={xPreview.overLimit ? 'danger' : 'ok'}>
                <span style={numStyle}>
                  {formatNumber(lang, xPreview.weightedChars)} /{' '}
                  {X_WEIGHTED_LIMIT}
                </span>
              </StatusPill>
            </div>

            <MeterBar
              value={xPreview.weightedChars}
              max={X_WEIGHTED_LIMIT}
              label={ui.previewXTitle}
            />

            <div
              className="row"
              style={{
                flexWrap: 'wrap',
                gap: '0.65rem',
                fontSize: '0.82rem',
              }}
            >
              <span>
                {ui.xRemaining}:{' '}
                <strong
                  style={{
                    color: xPreview.overLimit ? '#dc2626' : 'inherit',
                    ...numStyle,
                  }}
                >
                  {formatNumber(lang, xPreview.remaining)}
                </strong>
              </span>
              <span>
                {ui.xDoubleWeight}:{' '}
                <strong style={numStyle}>
                  {formatNumber(lang, xPreview.doubleWeightCount)}
                </strong>
              </span>
              <span>
                {ui.xUrls} ({X_URL_WEIGHT}):{' '}
                <strong style={numStyle}>
                  {formatNumber(lang, xPreview.urlCount)}
                </strong>
              </span>
              <span>
                {ui.xThreadEstimate}:{' '}
                <strong style={numStyle}>
                  {formatNumber(lang, xPreview.threadCount)}
                </strong>
              </span>
            </div>

            <p
              className="meta"
              style={{
                margin: 0,
                fontSize: '0.8rem',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.35rem',
              }}
            >
              <IconInfoCircle
                size={15}
                aria-hidden="true"
                style={{ flexShrink: 0, marginTop: '0.15rem' }}
              />
              <span>{ui.xWeightNote}</span>
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
