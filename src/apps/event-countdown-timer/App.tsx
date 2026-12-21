import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  IconAdjustments,
  IconCalendar,
  IconCircleCheck,
  IconClock,
  IconInfoCircle,
  IconLink,
  IconMaximize,
  IconMinimize,
  IconPalette,
  IconRefresh,
  IconSparkles,
  IconWorld,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ACCENT_IDS,
  ACCENT_PALETTES,
  BOUNDS,
  buildIcsCalendar,
  buildIcsFilename,
  buildPresetDateTime,
  computeBreakdown,
  computeRingArc,
  DEFAULT_CONFIG,
  DISPLAY_STYLES,
  getResolvedTimezoneLabel,
  pad2,
  parseConfigFromHash,
  PRESET_IDS,
  serializeConfigToHash,
  TIMEZONE_OPTIONS,
  validateConfig,
  type AccentId,
  type AccentPalette,
  type CountdownBreakdown,
  type CountdownConfig,
  type DisplayStyle,
  type PresetId,
} from './countdown';

const STYLE_LABEL_KEYS: Record<DisplayStyle, string> = {
  rings: 'styleRings',
  flip: 'styleFlip',
  poster: 'stylePoster',
};

const ACCENT_LABEL_KEYS: Record<AccentId, string> = {
  indigo: 'accentIndigo',
  emerald: 'accentEmerald',
  rose: 'accentRose',
  amber: 'accentAmber',
  sky: 'accentSky',
  violet: 'accentViolet',
};

const PRESET_LABEL_KEYS: Record<PresetId, string> = {
  'new-year': 'presetNewYear',
  'plus-30d': 'presetPlus30d',
  'plus-90d': 'presetPlus90d',
  'plus-1y': 'presetPlus1y',
};

type ClockUnit = {
  key: 'days' | 'hours' | 'minutes' | 'seconds';
  valueText: string;
  label: string;
  shortLabel: string;
  fraction: number;
};

function fmtInt(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, Math.floor(value), { maximumFractionDigits: 0 });
}

function RadialRingsView({
  units,
  palette,
  ariaPrefix,
}: {
  units: ClockUnit[];
  palette: AccentPalette;
  ariaPrefix: string;
}) {
  const size = 132;
  const stroke = 10;
  const radius = (size - stroke) / 2;
  const center = size / 2;

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(112px, 1fr))',
        gap: '1rem',
        width: '100%',
        alignItems: 'center',
        justifyItems: 'center',
      }}
    >
      {units.map((unit) => {
        const { circumference, dashOffset } = computeRingArc(radius, unit.fraction);
        return (
          <div
            key={unit.key}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '0.45rem',
              width: '100%',
              maxWidth: '148px',
            }}
          >
            <div style={{ position: 'relative', width: '100%', aspectRatio: '1 / 1', maxWidth: '132px' }}>
              <svg
                role="img"
                aria-label={`${ariaPrefix}: ${unit.valueText} ${unit.label}`}
                viewBox={`0 0 ${size} ${size}`}
                style={{
                  width: '100%',
                  height: '100%',
                  display: 'block',
                  direction: 'ltr',
                  transform: 'rotate(-90deg)',
                }}
              >
                <circle
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="none"
                  stroke={palette.track}
                  strokeWidth={stroke}
                />
                <circle
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="none"
                  stroke={palette.primary}
                  strokeWidth={stroke}
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  style={{ transition: 'stroke-dashoffset 0.5s ease' }}
                />
              </svg>
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: unit.valueText.length > 3 ? '1.55rem' : '1.95rem',
                  fontWeight: 700,
                  lineHeight: 1,
                  letterSpacing: '-0.02em',
                  direction: 'ltr',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {unit.valueText}
              </div>
            </div>
            <span
              className="meta"
              style={{
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                fontSize: '0.78rem',
              }}
            >
              {unit.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function FlipClockView({
  units,
  palette,
}: {
  units: ClockUnit[];
  palette: AccentPalette;
}) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(108px, 1fr))',
        gap: '0.85rem',
        width: '100%',
        maxWidth: '680px',
        marginInline: 'auto',
      }}
    >
      {units.map((unit) => (
        <div
          key={unit.key}
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.45rem',
          }}
        >
          <div
            style={{
              position: 'relative',
              width: '100%',
              minHeight: '104px',
              borderRadius: '0.85rem',
              background: 'linear-gradient(180deg, #1f2430 0%, #141821 49.5%, #0e1118 50.5%, #191e2a 100%)',
              color: '#f8fafc',
              border: `1px solid ${palette.track}`,
              boxShadow: '0 8px 20px rgba(0, 0, 0, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              padding: '0.75rem 0.5rem',
            }}
          >
            {/* Split-flap mid seam */}
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: '50%',
                height: '2px',
                background: 'rgba(0, 0, 0, 0.65)',
                boxShadow: '0 1px 0 rgba(255, 255, 255, 0.07)',
                pointerEvents: 'none',
              }}
            />
            {/* Accent hinge dots */}
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: '6px',
                top: 'calc(50% - 4px)',
                width: '4px',
                height: '8px',
                borderRadius: '2px',
                background: palette.primary,
                opacity: 0.85,
                pointerEvents: 'none',
              }}
            />
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                right: '6px',
                top: 'calc(50% - 4px)',
                width: '4px',
                height: '8px',
                borderRadius: '2px',
                background: palette.primary,
                opacity: 0.85,
                pointerEvents: 'none',
              }}
            />
            <span
              style={{
                position: 'relative',
                zIndex: 1,
                fontSize: unit.valueText.length > 3 ? '2.15rem' : '2.75rem',
                fontWeight: 700,
                lineHeight: 1,
                letterSpacing: '0.02em',
                direction: 'ltr',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {unit.valueText}
            </span>
          </div>
          <span
            className="meta"
            style={{
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              fontSize: '0.78rem',
            }}
          >
            {unit.label}
          </span>
        </div>
      ))}
    </div>
  );
}

function PosterCardView({
  units,
  breakdown,
  palette,
}: {
  units: ClockUnit[];
  breakdown: CountdownBreakdown;
  palette: AccentPalette;
}) {
  const daysUnit = units[0];
  const restUnits = units.slice(1);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        gap: '0.9rem',
        paddingBlock: '0.5rem',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'center',
          flexWrap: 'wrap',
          gap: '0.55rem',
        }}
      >
        <span
          style={{
            fontSize: 'clamp(3.2rem, 10vw, 5.4rem)',
            fontWeight: 800,
            lineHeight: 0.95,
            letterSpacing: '-0.04em',
            color: palette.primary,
            direction: 'ltr',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {daysUnit.valueText}
        </span>
        <span
          style={{
            fontSize: 'clamp(1.2rem, 3.5vw, 1.75rem)',
            fontWeight: 600,
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            opacity: 0.85,
          }}
        >
          {daysUnit.label}
        </span>
      </div>

      <div
        style={{
          width: '64px',
          height: '3px',
          borderRadius: '999px',
          background: palette.primary,
          opacity: 0.65,
        }}
      />

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexWrap: 'wrap',
          gap: '0.5rem 1.25rem',
          fontSize: 'clamp(1.35rem, 4vw, 2.05rem)',
          fontWeight: 600,
          direction: 'ltr',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {restUnits.map((unit, idx) => (
          <span key={unit.key} style={{ display: 'inline-flex', alignItems: 'baseline', gap: '0.22rem' }}>
            {idx > 0 && (
              <span aria-hidden="true" style={{ opacity: 0.35, marginInlineEnd: '0.5rem' }}>
                :
              </span>
            )}
            <span>{unit.valueText}</span>
            <span className="meta" style={{ fontSize: '0.88rem', fontWeight: 500 }}>
              {unit.shortLabel}
            </span>
          </span>
        ))}
      </div>

      {breakdown.mode === 'elapsed' && (
        <span
          style={{
            fontSize: '0.82rem',
            fontWeight: 600,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            color: palette.badgeText,
          }}
        >
          +
        </span>
      )}
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps<Record<string, string>>) {
  const uid = useId();
  const dir = getLocale(lang).dir;
  const stageRef = useRef<HTMLElement | null>(null);

  const [config, setConfig] = useState<CountdownConfig>(() => ({
    ...DEFAULT_CONFIG,
    title: ui.defaultEventTitle,
    subtitle: ui.defaultEventSubtitle,
  }));
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [focusOverlay, setFocusOverlay] = useState(false);

  // Hydrate URL hash safely on client mount and start 1-second live tick
  useEffect(() => {
    const parsed = parseConfigFromHash(window.location.hash);
    if (parsed) {
      setConfig((prev) => ({ ...prev, ...parsed }));
    }
    setNowMs(Date.now());
    const intervalId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  // Track browser fullscreen state
  useEffect(() => {
    const handleFsChange = () => {
      const active = document.fullscreenElement === stageRef.current;
      setIsFullscreen(active);
      if (!active) setFocusOverlay(false);
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  // Close fallback focus overlay with Escape key
  useEffect(() => {
    if (!focusOverlay) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFocusOverlay(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusOverlay]);

  const errors = useMemo(() => validateConfig(config), [config]);
  const isValid = errors.length === 0;
  const palette = ACCENT_PALETTES[config.accent];

  const breakdown = useMemo(() => {
    if (!isValid || nowMs === null) return null;
    return computeBreakdown(config, nowMs);
  }, [config, isValid, nowMs]);

  const displayTitle = config.title.trim() || ui.defaultEventTitle;
  const displaySubtitle = config.subtitle.trim();

  const hashQuery = useMemo(() => serializeConfigToHash(config), [config]);

  const icsContent = useMemo(() => {
    if (!isValid || nowMs === null) return '';
    return buildIcsCalendar(config, displayTitle, nowMs);
  }, [config, displayTitle, isValid, nowMs]);

  const icsFilename = useMemo(() => buildIcsFilename(displayTitle), [displayTitle]);

  const resolvedTzLabel = useMemo(() => getResolvedTimezoneLabel(config.tz), [config.tz]);

  const applyPreset = (presetId: PresetId) => {
    const refNow = nowMs ?? Date.now();
    const nextDt = buildPresetDateTime(presetId, refNow, config.tz);
    setConfig((prev) => ({
      ...prev,
      date: nextDt.date,
      time: nextDt.time,
      startDate: nextDt.startDate,
    }));
  };

  const resetToDefault = () => {
    setConfig({
      ...DEFAULT_CONFIG,
      title: ui.defaultEventTitle,
      subtitle: ui.defaultEventSubtitle,
    });
  };

  const toggleFocusMode = async () => {
    if (isFullscreen) {
      try {
        await document.exitFullscreen();
      } catch {
        setIsFullscreen(false);
      }
      return;
    }
    if (focusOverlay) {
      setFocusOverlay(false);
      return;
    }
    const el = stageRef.current;
    if (el && 'requestFullscreen' in el && typeof el.requestFullscreen === 'function') {
      try {
        await el.requestFullscreen();
        return;
      } catch {
        setFocusOverlay(true);
        return;
      }
    }
    setFocusOverlay(true);
  };

  const units: ClockUnit[] = useMemo(() => {
    if (!breakdown) return [];
    const list: ClockUnit[] = [
      {
        key: 'days',
        valueText: String(breakdown.days),
        label: ui.unitDays,
        shortLabel: ui.unitDayShort,
        fraction: breakdown.ringFractions.days,
      },
      {
        key: 'hours',
        valueText: pad2(breakdown.hours),
        label: ui.unitHours,
        shortLabel: ui.unitHourShort,
        fraction: breakdown.ringFractions.hours,
      },
      {
        key: 'minutes',
        valueText: pad2(breakdown.minutes),
        label: ui.unitMinutes,
        shortLabel: ui.unitMinuteShort,
        fraction: breakdown.ringFractions.minutes,
      },
    ];
    if (config.showSeconds) {
      list.push({
        key: 'seconds',
        valueText: pad2(breakdown.seconds),
        label: ui.unitSeconds,
        shortLabel: ui.unitSecondShort,
        fraction: breakdown.ringFractions.seconds,
      });
    }
    return list;
  }, [breakdown, config.showSeconds, ui]);

  const modeLabel =
    breakdown?.mode === 'elapsed'
      ? ui.modeElapsed
      : breakdown?.mode === 'now'
        ? ui.modeNow
        : ui.modeCountdown;

  const isExpanded = isFullscreen || focusOverlay;

  const stageStyle: CSSProperties = {
    borderColor: palette.track,
    background: `linear-gradient(155deg, ${palette.softBg} 0%, transparent 55%)`,
    padding: isExpanded ? 'clamp(1.25rem, 4vw, 3rem)' : 'clamp(1rem, 2.5vw, 1.75rem)',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: isExpanded ? 'center' : 'flex-start',
    gap: '1.15rem',
    ...(focusOverlay
      ? {
          position: 'fixed',
          inset: 0,
          zIndex: 9999,
          borderRadius: 0,
          margin: 0,
          overflowY: 'auto',
          background: 'var(--bg, #0f172a)',
        }
      : {}),
  };

  return (
    <div className="stack" dir={dir}>
      {/* Live Countdown Stage */}
      <section
        ref={stageRef}
        className="panel"
        aria-label={ui.stageAriaLabel}
        style={stageStyle}
      >
        <div
          className="row"
          style={{
            flexWrap: 'wrap',
            gap: '0.65rem',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.28rem 0.7rem',
                borderRadius: '999px',
                fontSize: '0.78rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                background: palette.softBg,
                color: palette.badgeText,
                border: `1px solid ${palette.track}`,
              }}
            >
              <IconClock size={14} aria-hidden="true" />
              {modeLabel}
            </span>
            <span
              className="meta"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              <IconCalendar size={14} aria-hidden="true" />
              <span>{ui.targetPrefix}</span>
              <span style={{ direction: 'ltr' }}>
                {config.date} {config.time}
              </span>
            </span>
          </div>

          <button
            type="button"
            className="btn"
            onClick={toggleFocusMode}
            aria-pressed={isExpanded}
          >
            {isExpanded ? <IconMinimize size={16} aria-hidden="true" /> : <IconMaximize size={16} aria-hidden="true" />}
            {isExpanded ? ui.exitFullscreen : ui.enterFullscreen}
          </button>
        </div>

        {/* Title & Subtitle */}
        <div style={{ textAlign: 'center', maxWidth: '46rem', marginInline: 'auto' }}>
          <h2
            style={{
              margin: 0,
              fontSize: 'clamp(1.35rem, 3.2vw, 2rem)',
              lineHeight: 1.2,
              overflowWrap: 'anywhere',
            }}
          >
            {displayTitle}
          </h2>
          {displaySubtitle && (
            <p
              className="meta"
              style={{
                margin: '0.4rem 0 0',
                fontSize: '0.95rem',
                lineHeight: 1.45,
                overflowWrap: 'anywhere',
              }}
            >
              {displaySubtitle}
            </p>
          )}
        </div>

        {/* Milestone reached alert banner */}
        {config.milestoneAlert && breakdown && (breakdown.mode === 'now' || breakdown.mode === 'elapsed') && (
          <div
            role="status"
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.6rem',
              padding: '0.7rem 0.9rem',
              borderRadius: '0.7rem',
              background: palette.softBg,
              border: `1px solid ${palette.track}`,
            }}
          >
            <IconCircleCheck size={20} style={{ color: palette.primary, flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
            <div>
              <strong>{ui.milestoneBannerTitle}</strong>
              <div className="meta" style={{ marginTop: '0.15rem' }}>
                {ui.milestoneBannerBody}
              </div>
            </div>
          </div>
        )}

        {/* Active Clock Visualization */}
        {breakdown ? (
          <>
            {config.style === 'rings' && (
              <RadialRingsView units={units} palette={palette} ariaPrefix={ui.ringsSvgAria} />
            )}
            {config.style === 'flip' && <FlipClockView units={units} palette={palette} />}
            {config.style === 'poster' && (
              <PosterCardView units={units} breakdown={breakdown} palette={palette} />
            )}
          </>
        ) : (
          <div
            style={{
              padding: '2rem 1rem',
              textAlign: 'center',
              opacity: 0.78,
              fontSize: '0.95rem',
            }}
          >
            {isValid ? ui.hydrationNote : ui.fixErrorsTitle}
          </div>
        )}

        {/* Elapsed Progress Bar */}
        {breakdown && breakdown.progressFraction !== null ? (
          <div className="stack" style={{ gap: '0.35rem' }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', fontSize: '0.86rem' }}>
              <span className="meta">{ui.progressLabel}</span>
              <strong style={{ color: palette.badgeText, direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {formatPercent(lang, breakdown.progressFraction)}
              </strong>
            </div>
            <div
              role="progressbar"
              aria-label={ui.progressLabel}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(breakdown.progressFraction * 100)}
              style={{
                width: '100%',
                height: '10px',
                borderRadius: '999px',
                background: palette.track,
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${(breakdown.progressFraction * 100).toFixed(2)}%`,
                  height: '100%',
                  borderRadius: '999px',
                  background: `linear-gradient(90deg, ${palette.primary}, ${palette.secondary})`,
                  transition: 'width 0.5s ease',
                }}
              />
            </div>
          </div>
        ) : (
          breakdown && (
            <div className="meta" style={{ textAlign: 'center', fontSize: '0.84rem' }}>
              {ui.progressNoStartHint}
            </div>
          )
        )}

        {/* Stage footer metadata */}
        <div
          className="row"
          style={{
            flexWrap: 'wrap',
            gap: '0.5rem 1rem',
            justifyContent: 'center',
            fontSize: '0.83rem',
            opacity: 0.85,
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <IconWorld size={14} aria-hidden="true" />
            {ui.timezonePrefix}{' '}
            <strong style={{ direction: 'ltr' }}>{resolvedTzLabel}</strong>
          </span>
        </div>
      </section>

      {/* Validation errors */}
      {errors.length > 0 && (
        <div className="panel" role="alert" style={{ borderColor: '#dc2626' }}>
          <strong>{ui.fixErrorsTitle}</strong>
          <ul style={{ margin: '0.45rem 0 0', paddingInlineStart: '1.25rem' }}>
            {errors.map((errKey) => (
              <li key={errKey}>{ui[errKey]}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Quick Presets & Display Style Toolbar */}
      <section className="panel stack" style={{ gap: '0.85rem' }}>
        <div
          className="row"
          style={{
            flexWrap: 'wrap',
            gap: '0.75rem',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <IconSparkles size={15} aria-hidden="true" />
              {ui.presetsLabel}
            </span>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              {PRESET_IDS.map((presetId) => (
                <button
                  key={presetId}
                  type="button"
                  className="btn"
                  onClick={() => applyPreset(presetId)}
                >
                  {ui[PRESET_LABEL_KEYS[presetId]]}
                </button>
              ))}
              <button type="button" className="btn" onClick={resetToDefault}>
                <IconRefresh size={16} aria-hidden="true" />
                {ui.resetDefaults}
              </button>
            </div>
          </div>

          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta">{ui.styleHeading}</span>
            <div className="actions" role="tablist" aria-label={ui.styleHeading} style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              {DISPLAY_STYLES.map((styleId) => (
                <button
                  key={styleId}
                  type="button"
                  role="tab"
                  aria-selected={config.style === styleId}
                  className={`btn ${config.style === styleId ? 'primary' : ''}`}
                  onClick={() => setConfig((prev) => ({ ...prev, style: styleId }))}
                >
                  {ui[STYLE_LABEL_KEYS[styleId]]}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Main Split Controls & Breakdown */}
      <div className="split">
        {/* Left: Event Details & Customization */}
        <section className="panel stack">
          <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconAdjustments size={19} aria-hidden="true" />
            {ui.controlsHeading}
          </h2>

          <label htmlFor={`${uid}-title`}>
            <span>{ui.titleLabel}</span>
            <input
              id={`${uid}-title`}
              type="text"
              maxLength={BOUNDS.maxTitleLength}
              placeholder={ui.titlePlaceholder}
              value={config.title}
              onChange={(e) => setConfig((prev) => ({ ...prev, title: e.target.value }))}
            />
          </label>

          <label htmlFor={`${uid}-subtitle`}>
            <span>{ui.subtitleLabel}</span>
            <input
              id={`${uid}-subtitle`}
              type="text"
              maxLength={BOUNDS.maxSubtitleLength}
              placeholder={ui.subtitlePlaceholder}
              value={config.subtitle}
              onChange={(e) => setConfig((prev) => ({ ...prev, subtitle: e.target.value }))}
            />
          </label>

          <div className="pair">
            <label htmlFor={`${uid}-date`}>
              <span>{ui.dateLabel}</span>
              <input
                id={`${uid}-date`}
                type="date"
                min="1970-01-01"
                max="2100-12-31"
                value={config.date}
                onChange={(e) => setConfig((prev) => ({ ...prev, date: e.target.value }))}
              />
            </label>

            <label htmlFor={`${uid}-time`}>
              <span>{ui.timeLabel}</span>
              <input
                id={`${uid}-time`}
                type="time"
                value={config.time}
                onChange={(e) => setConfig((prev) => ({ ...prev, time: e.target.value }))}
              />
            </label>
          </div>

          <div className="pair">
            <label htmlFor={`${uid}-tz`}>
              <span>{ui.timezoneLabel}</span>
              <select
                id={`${uid}-tz`}
                value={config.tz}
                onChange={(e) => setConfig((prev) => ({ ...prev, tz: e.target.value }))}
              >
                {TIMEZONE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {ui[opt.labelKey]}
                  </option>
                ))}
              </select>
            </label>

            <label htmlFor={`${uid}-start`}>
              <span>{ui.startDateLabel}</span>
              <input
                id={`${uid}-start`}
                type="date"
                min="1970-01-01"
                max="2100-12-31"
                value={config.startDate}
                onChange={(e) => setConfig((prev) => ({ ...prev, startDate: e.target.value }))}
              />
            </label>
          </div>
          <p className="meta" style={{ margin: '-0.35rem 0 0', fontSize: '0.82rem' }}>
            {ui.startDateHint}
          </p>

          {/* Accent Palette Picker */}
          <div className="stack" style={{ gap: '0.45rem' }}>
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <IconPalette size={15} aria-hidden="true" />
              {ui.accentHeading}
            </span>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
              {ACCENT_IDS.map((accentId) => {
                const pal = ACCENT_PALETTES[accentId];
                const selected = config.accent === accentId;
                return (
                  <button
                    key={accentId}
                    type="button"
                    className={`btn ${selected ? 'primary' : ''}`}
                    aria-pressed={selected}
                    onClick={() => setConfig((prev) => ({ ...prev, accent: accentId }))}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        width: '12px',
                        height: '12px',
                        borderRadius: '999px',
                        background: pal.primary,
                        border: '1px solid rgba(255,255,255,0.6)',
                        flexShrink: 0,
                      }}
                    />
                    {ui[ACCENT_LABEL_KEYS[accentId]]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Toggles */}
          <div className="pair" style={{ alignItems: 'center' }}>
            <label
              htmlFor={`${uid}-seconds`}
              style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}
            >
              <input
                id={`${uid}-seconds`}
                type="checkbox"
                checked={config.showSeconds}
                onChange={(e) => setConfig((prev) => ({ ...prev, showSeconds: e.target.checked }))}
                style={{ width: 'auto' }}
              />
              <span>{ui.showSecondsLabel}</span>
            </label>

            <label
              htmlFor={`${uid}-alert`}
              style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}
            >
              <input
                id={`${uid}-alert`}
                type="checkbox"
                checked={config.milestoneAlert}
                onChange={(e) => setConfig((prev) => ({ ...prev, milestoneAlert: e.target.checked }))}
                style={{ width: 'auto' }}
              />
              <span>{ui.milestoneAlertLabel}</span>
            </label>
          </div>
        </section>

        {/* Right: Time Breakdown & Share / Calendar Export */}
        <div className="stack">
          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconInfoCircle size={19} aria-hidden="true" />
              {ui.statsHeading}
            </h2>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
                gap: '0.75rem',
              }}
            >
              <div className="stat">
                <span>{ui.statWorkdays}</span>
                <strong style={{ color: palette.badgeText, direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {breakdown ? fmtInt(lang, breakdown.workdays) : '—'}
                </strong>
                <span className="meta" style={{ fontSize: '0.76rem' }}>{ui.statWorkdaysHint}</span>
              </div>

              <div className="stat">
                <span>{ui.statWeekendDays}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {breakdown ? fmtInt(lang, breakdown.weekendDays) : '—'}
                </strong>
                <span className="meta" style={{ fontSize: '0.76rem' }}>{ui.statWeekendHint}</span>
              </div>

              <div className="stat">
                <span>{ui.statWeeks}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {breakdown
                    ? `${fmtInt(lang, breakdown.totalWeeks)}${ui.statWeeksUnit} ${fmtInt(lang, breakdown.remainderDaysAfterWeeks)}${ui.unitDayShort}`
                    : '—'}
                </strong>
              </div>

              <div className="stat">
                <span>{ui.statTotalHours}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {breakdown ? fmtInt(lang, breakdown.totalHours) : '—'}
                </strong>
              </div>

              <div className="stat">
                <span>{ui.statTotalMinutes}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {breakdown ? fmtInt(lang, breakdown.totalMinutes) : '—'}
                </strong>
              </div>

              <div className="stat">
                <span>{ui.statTotalSeconds}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {breakdown ? fmtInt(lang, breakdown.totalSeconds) : '—'}
                </strong>
              </div>
            </div>
          </section>

          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconLink size={19} aria-hidden="true" />
              {ui.shareHeading}
            </h2>
            <p className="meta" style={{ margin: 0, fontSize: '0.88rem' }}>
              {ui.shareDescription}
            </p>

            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <Copy text={hashQuery} link common={common}>
                {ui.copyShareLink}
              </Copy>
              <Download
                common={common}
                text={icsContent}
                name={icsFilename}
                type="text/calendar"
              />
            </div>

            <div className="stack" style={{ gap: '0.3rem' }}>
              <span className="meta" style={{ fontSize: '0.8rem' }}>{ui.hashPreviewLabel}</span>
              <code
                className="output"
                dir="ltr"
                style={{
                  display: 'block',
                  width: '100%',
                  overflowX: 'auto',
                  whiteSpace: 'nowrap',
                  fontSize: '0.8rem',
                  padding: '0.55rem 0.7rem',
                  borderRadius: '0.5rem',
                }}
              >
                #{hashQuery}
              </code>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
