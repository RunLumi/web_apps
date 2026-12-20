import { useId, useState } from 'react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_DATE,
  MAX_YEAR,
  MIN_YEAR,
  SYNODIC_MONTH,
  buildLunarCalendar,
  findUpcomingMajorPhases,
  formatIsoDate,
  getMoonLitPath,
  getMoonSnapshotForDate,
  parseIsoDate,
  type DarknessRating,
  type FullMoonNameKey,
  type Hemisphere,
  type LitSide,
  type MajorPhaseKey,
  type MoonErrorCode,
  type PhaseKey,
} from './moon';

const PHASE_LABEL_KEY: Record<PhaseKey, string> = {
  new: 'phaseNew',
  'waxing-crescent': 'phaseWaxingCrescent',
  'first-quarter': 'phaseFirstQuarter',
  'waxing-gibbous': 'phaseWaxingGibbous',
  full: 'phaseFull',
  'waning-gibbous': 'phaseWaningGibbous',
  'last-quarter': 'phaseLastQuarter',
  'waning-crescent': 'phaseWaningCrescent',
};

const FULL_MOON_LABEL_KEY: Record<FullMoonNameKey, string> = {
  wolf: 'moonNameWolf',
  snow: 'moonNameSnow',
  worm: 'moonNameWorm',
  pink: 'moonNamePink',
  flower: 'moonNameFlower',
  strawberry: 'moonNameStrawberry',
  buck: 'moonNameBuck',
  sturgeon: 'moonNameSturgeon',
  harvest: 'moonNameHarvest',
  hunters: 'moonNameHunters',
  beaver: 'moonNameBeaver',
  cold: 'moonNameCold',
};

const MAJOR_PHASE_COLOR: Record<MajorPhaseKey, string> = {
  new: '#475569',
  'first-quarter': '#3b82f6',
  full: '#d97706',
  'last-quarter': '#6366f1',
};

const DARKNESS_ACCENT: Record<DarknessRating, string> = {
  ideal: '#059669',
  moderate: '#d97706',
  bright: '#64748b',
};

const MARIA_AND_CRATERS: readonly { cx: number; cy: number; r: number; opacity: number }[] = [
  // Oceanus Procellarum & western maria (Northern Hemisphere orientation)
  { cx: -32, cy: -14, r: 22, opacity: 0.11 },
  { cx: -20, cy: -34, r: 16, opacity: 0.12 },
  // Mare Imbrium
  { cx: -14, cy: -26, r: 14, opacity: 0.1 },
  // Mare Serenitatis
  { cx: 14, cy: -26, r: 13, opacity: 0.12 },
  // Mare Tranquillitatis
  { cx: 24, cy: -4, r: 16, opacity: 0.13 },
  // Mare Crisium
  { cx: 48, cy: -18, r: 9, opacity: 0.14 },
  // Mare Fecunditatis
  { cx: 36, cy: 16, r: 12, opacity: 0.1 },
  // Mare Nubium & Humorum
  { cx: -16, cy: 26, r: 14, opacity: 0.09 },
  { cx: -34, cy: 24, r: 8, opacity: 0.08 },
  // Brighter small craters (Tycho, Copernicus, Kepler)
  { cx: -6, cy: 52, r: 4.5, opacity: 0.06 },
  { cx: -24, cy: -4, r: 3.5, opacity: 0.06 },
  { cx: -40, cy: -2, r: 2.5, opacity: 0.05 },
];

function fillTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
}

function errorMessage(code: MoonErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'date_out_of_range':
    case 'invalid_year':
      return ui.errorDateOutOfRange;
    case 'invalid_date':
    case 'invalid_month':
      return ui.errorInvalidDate;
  }
}

function darknessLabel(rating: DarknessRating, ui: Record<string, string>): string {
  switch (rating) {
    case 'ideal':
      return ui.darknessIdeal;
    case 'moderate':
      return ui.darknessModerate;
    case 'bright':
      return ui.darknessBright;
  }
}

function darknessDesc(rating: DarknessRating, ui: Record<string, string>): string {
  switch (rating) {
    case 'ideal':
      return ui.darknessIdealDesc;
    case 'moderate':
      return ui.darknessModerateDesc;
    case 'bright':
      return ui.darknessBrightDesc;
  }
}

function litSideLabel(side: LitSide, ui: Record<string, string>): string {
  switch (side) {
    case 'right':
      return ui.litSideRight;
    case 'left':
      return ui.litSideLeft;
    case 'full':
      return ui.litSideFull;
    case 'none':
      return ui.litSideNone;
  }
}

function getTodayIso(): string {
  const now = new Date();
  const y = Math.max(MIN_YEAR, Math.min(MAX_YEAR, now.getFullYear()));
  return formatIsoDate(y, now.getMonth() + 1, now.getDate());
}

function MoonDiscSvg({
  phaseAngle,
  hemisphere,
  size,
  detailed = false,
  ariaLabel,
}: {
  phaseAngle: number;
  hemisphere: Hemisphere;
  size: number;
  detailed?: boolean;
  ariaLabel?: string;
}) {
  const uid = useId();
  const clipId = `moon-clip-${uid.replace(/:/g, '')}`;
  const gradId = `moon-lit-${uid.replace(/:/g, '')}`;
  const darkGradId = `moon-dark-${uid.replace(/:/g, '')}`;
  const glowId = `moon-glow-${uid.replace(/:/g, '')}`;
  const radius = detailed ? 74 : 9.5;
  const vbHalf = detailed ? 105 : 12;
  const litPath = getMoonLitPath(phaseAngle, radius, hemisphere);
  const craterScale = radius / 74;

  return (
    <svg
      role={detailed ? 'img' : undefined}
      aria-label={detailed ? ariaLabel : undefined}
      aria-hidden={detailed ? undefined : true}
      viewBox={`${-vbHalf} ${-vbHalf} ${vbHalf * 2} ${vbHalf * 2}`}
      width={size}
      height={size}
      style={{
        display: 'block',
        flexShrink: 0,
        maxWidth: '100%',
        height: detailed ? 'auto' : `${size}px`,
      }}
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx={0} cy={0} r={radius} />
        </clipPath>
        <radialGradient id={darkGradId} cx="45%" cy="40%" r="65%">
          <stop offset="0%" stopColor="#1e293b" />
          <stop offset="100%" stopColor="#0f172a" />
        </radialGradient>
        <radialGradient id={gradId} cx="42%" cy="38%" r="68%">
          <stop offset="0%" stopColor="#f8fafc" />
          <stop offset="65%" stopColor="#e2e8f0" />
          <stop offset="100%" stopColor="#cbd5e1" />
        </radialGradient>
        {detailed && (
          <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
            <stop offset="68%" stopColor="#e2e8f0" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
          </radialGradient>
        )}
      </defs>

      {detailed && (
        <>
          <rect
            x={-vbHalf}
            y={-vbHalf}
            width={vbHalf * 2}
            height={vbHalf * 2}
            rx={16}
            fill="#0b1120"
          />
          {/* Subtle starfield dots */}
          <circle cx={-82} cy={-72} r={1.1} fill="#e2e8f0" fillOpacity={0.75} />
          <circle cx={78} cy={-66} r={1.3} fill="#f8fafc" fillOpacity={0.65} />
          <circle cx={88} cy={22} r={0.9} fill="#cbd5e1" fillOpacity={0.6} />
          <circle cx={-86} cy={46} r={1.2} fill="#e2e8f0" fillOpacity={0.55} />
          <circle cx={-56} cy={86} r={0.8} fill="#cbd5e1" fillOpacity={0.5} />
          <circle cx={64} cy={80} r={1.0} fill="#f8fafc" fillOpacity={0.6} />
          <circle cx={-48} cy={-86} r={0.9} fill="#94a3b8" fillOpacity={0.65} />
          <circle cx={34} cy={-88} r={0.8} fill="#e2e8f0" fillOpacity={0.5} />
          <circle cx={0} cy={0} r={radius + 22} fill={`url(#${glowId})`} />
        </>
      )}

      {/* Unlit lunar disc (earthshine side) */}
      <circle
        cx={0}
        cy={0}
        r={radius}
        fill={`url(#${darkGradId})`}
        stroke="#475569"
        strokeWidth={detailed ? 1.2 : 0.7}
      />

      {/* Illuminated lunar surface clipped to disc */}
      <g clipPath={`url(#${clipId})`}>
        {litPath && <path d={litPath} fill={`url(#${gradId})`} />}

        {/* Maria & crater texture rotated 180° for Southern Hemisphere */}
        {detailed && (
          <g
            transform={hemisphere === 'southern' ? 'rotate(180)' : undefined}
            aria-hidden="true"
          >
            {MARIA_AND_CRATERS.map((c, idx) => (
              <circle
                key={idx}
                cx={c.cx * craterScale}
                cy={c.cy * craterScale}
                r={c.r * craterScale}
                fill="#334155"
                fillOpacity={c.opacity}
              />
            ))}
          </g>
        )}
      </g>

      {/* Subtle limb rim highlight */}
      {detailed && (
        <circle
          cx={0}
          cy={0}
          r={radius}
          fill="none"
          stroke="#94a3b8"
          strokeOpacity={0.35}
          strokeWidth={1}
        />
      )}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const defaultParsed = parseIsoDate(DEFAULT_DATE);
  const initialYear = defaultParsed.ok ? defaultParsed.value.year : 2026;
  const initialMonth = defaultParsed.ok ? defaultParsed.value.month : 6;

  const [selectedDate, setSelectedDate] = useState<string>(DEFAULT_DATE);
  const [hemisphere, setHemisphere] = useState<Hemisphere>('northern');
  const [viewYear, setViewYear] = useState<number>(initialYear);
  const [viewMonth, setViewMonth] = useState<number>(initialMonth);

  const snapshotResult = getMoonSnapshotForDate(selectedDate, hemisphere, 12);
  const snapshot = snapshotResult.ok ? snapshotResult.value : null;
  const errorText = snapshotResult.ok ? '' : errorMessage(snapshotResult.error, ui);

  const calendarResult = buildLunarCalendar(viewYear, viewMonth, hemisphere);
  const calendar = calendarResult.ok ? calendarResult.value : null;

  const upcomingPhases = snapshot ? findUpcomingMajorPhases(snapshot.julianDay) : [];

  const handleDateChange = (nextDate: string) => {
    setSelectedDate(nextDate);
    const parsed = parseIsoDate(nextDate);
    if (parsed.ok) {
      setViewYear(parsed.value.year);
      setViewMonth(parsed.value.month);
    }
  };

  const stepMonth = (delta: number) => {
    let nextMonth = viewMonth + delta;
    let nextYear = viewYear;
    if (nextMonth < 1) {
      nextMonth = 12;
      nextYear -= 1;
    } else if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
    if (nextYear < MIN_YEAR || nextYear > MAX_YEAR) return;
    setViewYear(nextYear);
    setViewMonth(nextMonth);
  };

  const canGoPrev = viewYear > MIN_YEAR || viewMonth > 1;
  const canGoNext = viewYear < MAX_YEAR || viewMonth < 12;

  const formatIllumDetailed = (fraction: number): string =>
    formatNumber(lang, fraction, {
      style: 'percent',
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });

  const formatAngle = (deg: number): string =>
    `${formatNumber(lang, deg, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}${ui.degreesUnit}`;

  const formatAge = (days: number): string =>
    formatNumber(lang, days, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const formatDist = (km: number): string =>
    `${formatNumber(lang, Math.round(km))} ${ui.kmUnit}`;

  const formatDistMi = (mi: number): string =>
    `${formatNumber(lang, Math.round(mi))} ${ui.miUnit}`;

  const formatDaysAway = (days: number): string => {
    const rounded = Math.round(days);
    if (rounded <= 0) return ui.upcomingToday;
    if (rounded === 1) return ui.upcomingTomorrow;
    return fillTemplate(ui.upcomingInDays, { days: formatNumber(lang, rounded) });
  };

  const monthLabel = (m: number): string => ui[`month${m}`] ?? String(m);
  const weekdayLabels = [0, 1, 2, 3, 4, 5, 6].map((idx) => ui[`weekday${idx}`] ?? '');

  const summary = snapshot
    ? [
        ui.summaryTitle,
        `${ui.summaryDate}: ${snapshot.isoDate} (12:00 ${ui.utcLabel})`,
        `${ui.summaryHemisphere}: ${hemisphere === 'northern' ? ui.hemisphereNorth : ui.hemisphereSouth}`,
        `${ui.summaryPhase}: ${ui[PHASE_LABEL_KEY[snapshot.phaseKey]]}`,
        `${ui.summaryIllumination}: ${formatIllumDetailed(snapshot.illumination)}`,
        `${ui.summaryAngle}: ${formatAngle(snapshot.phaseAngle)}`,
        `${ui.summaryAge}: ${fillTemplate(ui.lunarAgeValue, {
          age: formatAge(snapshot.ageDays),
          synodic: formatAge(SYNODIC_MONTH),
          unit: ui.daysUnit,
        })}`,
        `${ui.summaryDistance}: ${formatDist(snapshot.distanceKm)} (${formatDistMi(snapshot.distanceMi)})`,
        `${ui.summaryDarkness}: ${darknessLabel(snapshot.darknessRating, ui)}`,
        `${ui.summaryFullMoonName}: ${ui[FULL_MOON_LABEL_KEY[snapshot.fullMoonNameKey]]}`,
        `${ui.summaryUpcoming}:`,
        ...upcomingPhases.map(
          (ev) =>
            `- ${ui[PHASE_LABEL_KEY[ev.phase]]}: ${ev.isoDate} ${ev.utcTime} ${ui.utcLabel}`,
        ),
      ].join('\n')
    : '';

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <div className="pair">
            <label>
              {ui.dateLabel}
              <input
                type="date"
                dir="ltr"
                min={`${MIN_YEAR}-01-01`}
                max={`${MAX_YEAR}-12-31`}
                value={selectedDate}
                onChange={(e) => handleDateChange(e.target.value)}
              />
            </label>
            <div className="stack" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn"
                onClick={() => handleDateChange(getTodayIso())}
              >
                {ui.todayBtn}
              </button>
            </div>
          </div>

          <div className="stack">
            <span className="meta">{ui.hemisphereLabel}</span>
            <div className="actions" role="group" aria-label={ui.hemisphereLabel}>
              <button
                type="button"
                className={hemisphere === 'northern' ? 'btn primary' : 'btn'}
                aria-pressed={hemisphere === 'northern'}
                onClick={() => setHemisphere('northern')}
              >
                {ui.hemisphereNorth}
              </button>
              <button
                type="button"
                className={hemisphere === 'southern' ? 'btn primary' : 'btn'}
                aria-pressed={hemisphere === 'southern'}
                onClick={() => setHemisphere('southern')}
              >
                {ui.hemisphereSouth}
              </button>
            </div>
            <p className="meta">
              {hemisphere === 'northern' ? ui.orientationNorthNote : ui.orientationSouthNote}
            </p>
          </div>

          <p className="meta">{ui.utcRefNote}</p>

          {snapshot && (
            <div
              className="panel stack"
              style={{ alignItems: 'center', textAlign: 'center', padding: '1rem' }}
            >
              <h3>{ui.visualizerHeading}</h3>
              <MoonDiscSvg
                phaseAngle={snapshot.phaseAngle}
                hemisphere={hemisphere}
                size={220}
                detailed
                ariaLabel={fillTemplate(ui.moonAriaLabel, {
                  phase: ui[PHASE_LABEL_KEY[snapshot.phaseKey]],
                  illum: formatIllumDetailed(snapshot.illumination),
                  hemisphere:
                    hemisphere === 'northern' ? ui.hemisphereNorth : ui.hemisphereSouth,
                  angle: formatNumber(lang, snapshot.phaseAngle, {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  }),
                })}
              />
              <div className="actions" style={{ justifyContent: 'center', gap: '0.5rem' }}>
                <span className="meta">
                  <strong>{ui[PHASE_LABEL_KEY[snapshot.phaseKey]]}</strong>
                </span>
                <span className="meta" aria-hidden="true">
                  ·
                </span>
                <span className="meta">
                  {snapshot.waxing ? ui.waxingLabel : ui.waningLabel}
                </span>
                {snapshot.mirrored && (
                  <>
                    <span className="meta" aria-hidden="true">
                      ·
                    </span>
                    <span className="meta">{ui.hemisphereMirroredBadge}</span>
                  </>
                )}
              </div>
              <p className="meta">
                {ui.moonNameLabel}:{' '}
                <strong>{ui[FULL_MOON_LABEL_KEY[snapshot.fullMoonNameKey]]}</strong>
              </p>
            </div>
          )}
        </div>

        <div className="panel stack">
          <h2>{ui.resultHeading}</h2>

          {errorText ? (
            <p role="alert">{errorText}</p>
          ) : snapshot ? (
            <div className="stack" aria-live="polite">
              <div className="pair">
                <div>
                  <p className="meta">{ui.illuminationLabel}</p>
                  <span className="stat" dir="ltr">
                    {formatIllumDetailed(snapshot.illumination)}
                  </span>
                </div>
                <div>
                  <p className="meta">{ui.phaseAngleLabel}</p>
                  <span className="stat" dir="ltr">
                    {formatAngle(snapshot.phaseAngle)}
                  </span>
                </div>
              </div>

              <div className="table-scroll">
                <table>
                  <tbody>
                    <tr>
                      <th scope="row">{ui.phaseLabel}</th>
                      <td>{ui[PHASE_LABEL_KEY[snapshot.phaseKey]]}</td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.lunarAgeLabel}</th>
                      <td>
                        <code className="output" dir="ltr">
                          {fillTemplate(ui.lunarAgeValue, {
                            age: formatAge(snapshot.ageDays),
                            synodic: formatAge(SYNODIC_MONTH),
                            unit: ui.daysUnit,
                          })}
                        </code>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.distanceLabel}</th>
                      <td>
                        <code className="output" dir="ltr">
                          {formatDist(snapshot.distanceKm)} ({formatDistMi(snapshot.distanceMi)})
                        </code>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.litSideLabel}</th>
                      <td>{litSideLabel(snapshot.litSide, ui)}</td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.darknessLabel}</th>
                      <td>
                        <strong style={{ color: DARKNESS_ACCENT[snapshot.darknessRating] }}>
                          {darknessLabel(snapshot.darknessRating, ui)}
                        </strong>
                        <p className="meta" style={{ marginTop: '0.2rem' }}>
                          {darknessDesc(snapshot.darknessRating, ui)}
                        </p>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="stack">
                <h3>{ui.upcomingHeading}</h3>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(132px, 1fr))',
                    gap: '0.5rem',
                  }}
                >
                  {upcomingPhases.map((ev) => {
                    const phaseAngleForMajor =
                      ev.phase === 'new'
                        ? 0
                        : ev.phase === 'first-quarter'
                          ? 90
                          : ev.phase === 'full'
                            ? 180
                            : 270;
                    return (
                      <button
                        key={ev.phase}
                        type="button"
                        className="btn"
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'flex-start',
                          gap: '0.25rem',
                          padding: '0.65rem 0.75rem',
                          textAlign: 'start',
                          height: 'auto',
                        }}
                        onClick={() => handleDateChange(ev.isoDate)}
                      >
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            fontWeight: 600,
                            fontSize: '0.9rem',
                          }}
                        >
                          <MoonDiscSvg
                            phaseAngle={phaseAngleForMajor}
                            hemisphere={hemisphere}
                            size={18}
                          />
                          {ui[PHASE_LABEL_KEY[ev.phase]]}
                        </span>
                        <code className="output" dir="ltr" style={{ fontSize: '0.82rem' }}>
                          {ev.isoDate}
                        </code>
                        <span className="meta" dir="ltr" style={{ fontSize: '0.76rem' }}>
                          {ev.utcTime} {ui.utcLabel} · {formatDaysAway(ev.daysFromSelected)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="actions">
                <Copy common={common} text={summary} />
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {calendar && (
        <div className="panel stack">
          <div
            className="row"
            style={{
              flexWrap: 'wrap',
              gap: '0.75rem',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div className="stack" style={{ gap: '0.15rem' }}>
              <h2>{ui.calendarHeading}</h2>
              <p className="meta">
                {fillTemplate(ui.calendarFullMoonMeta, {
                  month: monthLabel(calendar.month),
                  year: String(calendar.year),
                  name: ui[FULL_MOON_LABEL_KEY[calendar.fullMoonNameKey]],
                })}
              </p>
            </div>
            <div className="actions" style={{ gap: '0.5rem' }}>
              <button
                type="button"
                className="btn"
                disabled={!canGoPrev}
                onClick={() => stepMonth(-1)}
              >
                {ui.prevMonthBtn}
              </button>
              <button
                type="button"
                className="btn"
                disabled={!canGoNext}
                onClick={() => stepMonth(1)}
              >
                {ui.nextMonthBtn}
              </button>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
              gap: '0.25rem',
              textAlign: 'center',
            }}
          >
            {weekdayLabels.map((wd, idx) => (
              <div
                key={idx}
                className="meta"
                style={{ fontWeight: 600, padding: '0.2rem 0', fontSize: '0.78rem' }}
              >
                {wd}
              </div>
            ))}

            {Array.from({ length: calendar.firstWeekday }, (_, idx) => (
              <div key={`pad-${idx}`} aria-hidden="true" />
            ))}

            {calendar.days.map((entry) => {
              const isSelected = entry.isoDate === selectedDate;
              const illumShort = formatPercent(lang, entry.snapshot.illumination);
              const majorColor = entry.majorPhaseOnDay
                ? MAJOR_PHASE_COLOR[entry.majorPhaseOnDay]
                : null;
              return (
                <button
                  key={entry.isoDate}
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={fillTemplate(ui.dayCellAria, {
                    date: entry.isoDate,
                    phase: ui[PHASE_LABEL_KEY[entry.snapshot.phaseKey]],
                    illum: illumShort,
                  })}
                  onClick={() => setSelectedDate(entry.isoDate)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.18rem',
                    minWidth: 0,
                    padding: '0.35rem 0.15rem',
                    borderRadius: '0.5rem',
                    border: isSelected
                      ? '2px solid currentColor'
                      : majorColor
                        ? `1px solid ${majorColor}`
                        : '1px solid rgba(148, 163, 184, 0.28)',
                    background: isSelected
                      ? 'rgba(59, 130, 246, 0.14)'
                      : majorColor
                        ? 'rgba(148, 163, 184, 0.08)'
                        : 'transparent',
                    color: 'inherit',
                    cursor: 'pointer',
                    font: 'inherit',
                  }}
                >
                  <span
                    dir="ltr"
                    style={{
                      fontSize: '0.78rem',
                      fontWeight: isSelected || majorColor ? 700 : 500,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.2rem',
                      lineHeight: 1.1,
                    }}
                  >
                    {entry.day}
                    {majorColor && (
                      <span
                        aria-hidden="true"
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: '50%',
                          background: majorColor,
                          display: 'inline-block',
                          flexShrink: 0,
                        }}
                      />
                    )}
                  </span>
                  <MoonDiscSvg
                    phaseAngle={entry.snapshot.phaseAngle}
                    hemisphere={hemisphere}
                    size={22}
                  />
                  <span
                    dir="ltr"
                    className="meta"
                    style={{
                      fontSize: '0.66rem',
                      lineHeight: 1.1,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      maxWidth: '100%',
                    }}
                  >
                    {illumShort}
                  </span>
                </button>
              );
            })}
          </div>

          <div
            className="actions"
            style={{ gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}
          >
            <span className="meta">{ui.calendarLegendMajor}</span>
            {(['new', 'first-quarter', 'full', 'last-quarter'] as const).map((key) => (
              <span
                key={key}
                className="meta"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: MAJOR_PHASE_COLOR[key],
                    display: 'inline-block',
                  }}
                />
                {ui[PHASE_LABEL_KEY[key]]}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
