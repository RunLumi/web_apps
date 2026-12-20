import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import {
  IconArrowDown,
  IconArrowUp,
  IconCheck,
  IconHome,
  IconLink,
  IconPlus,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_DATE,
  DEFAULT_DURATION_MIN,
  DEFAULT_STEP_MIN,
  DEFAULT_UTC_MIN,
  DEFAULT_WORK_END,
  DEFAULT_WORK_START,
  DEFAULT_ZONE_IDS,
  DURATION_OPTIONS,
  MAX_TITLE_LENGTH,
  MAX_ZONES,
  MIN_ZONES,
  MINUTES_PER_DAY,
  STEP_OPTIONS,
  buildDayGrid,
  computeOverlapStats,
  decodeShareQuery,
  encodeShareQuery,
  evaluateMeetingSlot,
  findBestWindows,
  formatClockTime,
  formatDayOffsetBadge,
  formatHourTick,
  formatRelativeOffsetHours,
  formatScheduleText,
  formatUtcMinutes,
  generateIcsEvent,
  getCityDisplayLabel,
  makeWorkHoursConfig,
  reorderZones,
  searchCities,
  type CityRegion,
  type HourBand,
  type PlannerErrorCode,
} from './timezones';

function fillTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ''));
}

function getTodayIsoUtc(): string {
  const now = new Date();
  const y = String(now.getUTCFullYear()).padStart(4, '0');
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function bandStyle(band: HourBand, isInMeetingSpan: boolean): CSSProperties {
  let background = 'rgba(100, 116, 139, 0.14)';
  if (band === 'core') background = 'rgba(16, 185, 129, 0.24)';
  else if (band === 'flex') background = 'rgba(245, 158, 11, 0.24)';

  return {
    background,
    border: isInMeetingSpan ? '2px solid currentColor' : '1px solid rgba(128, 128, 128, 0.22)',
    fontWeight: isInMeetingSpan ? 700 : 500,
    minWidth: '2.25rem',
    padding: '0.35rem 0.2rem',
    borderRadius: '0.3rem',
    cursor: 'pointer',
    color: 'inherit',
    fontSize: '0.78rem',
    lineHeight: 1.2,
    textAlign: 'center',
  };
}

function badgeStyle(band: HourBand): CSSProperties {
  let background = 'rgba(100, 116, 139, 0.18)';
  if (band === 'core') background = 'rgba(16, 185, 129, 0.22)';
  else if (band === 'flex') background = 'rgba(245, 158, 11, 0.24)';

  return {
    background,
    borderRadius: '999px',
    padding: '0.1rem 0.45rem',
    fontSize: '0.75rem',
    fontWeight: 600,
    display: 'inline-block',
    whiteSpace: 'nowrap',
  };
}

function resolveErrorMessage(code: PlannerErrorCode, ui: Record<string, string>): string {
  if (code === 'INVALID_DATE') return ui.errorInvalidDate;
  if (code === 'INVALID_WORK_HOURS') return ui.errorInvalidWorkHours;
  if (code === 'EMPTY_ZONES') return ui.errorEmptyZones;
  if (code === 'TOO_MANY_ZONES') return ui.errorTooManyZones;
  if (code === 'DUPLICATE_ZONE') return ui.errorDuplicateZone;
  if (code === 'INVALID_ZONE') return ui.errorInvalidZone;
  return ui.errorGeneric;
}

export default function App({ ui, common }: AppProps) {
  const [zones, setZones] = useState<string[]>(() => [...DEFAULT_ZONE_IDS]);
  const [homeZone, setHomeZone] = useState<string>(DEFAULT_ZONE_IDS[0]!);
  const [dateStr, setDateStr] = useState<string>(DEFAULT_DATE);
  const [utcMin, setUtcMin] = useState<number>(DEFAULT_UTC_MIN);
  const [durationMin, setDurationMin] = useState<number>(DEFAULT_DURATION_MIN);
  const [stepMin, setStepMin] = useState<number>(DEFAULT_STEP_MIN);
  const [coreStart, setCoreStart] = useState<number>(DEFAULT_WORK_START);
  const [coreEnd, setCoreEnd] = useState<number>(DEFAULT_WORK_END);
  const [use24Hour, setUse24Hour] = useState<boolean>(true);
  const [title, setTitle] = useState<string>('');

  const [cityQuery, setCityQuery] = useState<string>('');
  const [regionFilter, setRegionFilter] = useState<CityRegion | 'ALL'>('ALL');
  const [localError, setLocalError] = useState<string>('');
  const [shareCopyState, setShareCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [shareUrlPreview, setShareUrlPreview] = useState<string>('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.location.search) {
      const decoded = decodeShareQuery(window.location.search);
      setZones(decoded.zones);
      setHomeZone(decoded.homeZone);
      setDateStr(decoded.date);
      setUtcMin(decoded.utcMin);
      setDurationMin(decoded.durationMin);
      setCoreStart(decoded.coreStart);
      setCoreEnd(decoded.coreEnd);
      setUse24Hour(decoded.use24Hour);
      setTitle(decoded.title);
    }
  }, []);

  const shareQuery = useMemo(
    () =>
      encodeShareQuery({
        zones,
        homeZone,
        date: dateStr,
        utcMin,
        durationMin,
        coreStart,
        coreEnd,
        use24Hour,
        title,
      }),
    [zones, homeZone, dateStr, utcMin, durationMin, coreStart, coreEnd, use24Hour, title],
  );

  useEffect(() => {
    setShareCopyState('idle');
    if (typeof window !== 'undefined') {
      setShareUrlPreview(`${window.location.origin}${window.location.pathname}?${shareQuery}`);
    }
  }, [shareQuery]);

  useEffect(() => {
    if (shareCopyState !== 'copied') return;
    const id = setTimeout(() => setShareCopyState('idle'), 2000);
    return () => clearTimeout(id);
  }, [shareCopyState]);

  const workConfig = useMemo(
    () => makeWorkHoursConfig(coreStart, coreEnd),
    [coreStart, coreEnd],
  );

  const slotResult = useMemo(
    () => evaluateMeetingSlot(dateStr, utcMin, durationMin, zones, homeZone, workConfig),
    [dateStr, utcMin, durationMin, zones, homeZone, workConfig],
  );

  const gridResult = useMemo(
    () => buildDayGrid(dateStr, zones, homeZone, utcMin, durationMin, workConfig),
    [dateStr, zones, homeZone, utcMin, durationMin, workConfig],
  );

  const statsResult = useMemo(
    () => computeOverlapStats(dateStr, durationMin, zones, homeZone, workConfig),
    [dateStr, durationMin, zones, homeZone, workConfig],
  );

  const bestWindowsResult = useMemo(
    () => findBestWindows(dateStr, durationMin, zones, homeZone, workConfig, stepMin, 5),
    [dateStr, durationMin, zones, homeZone, workConfig, stepMin],
  );

  const matchingCities = useMemo(
    () => searchCities(cityQuery, zones, regionFilter),
    [cityQuery, zones, regionFilter],
  );

  const errorText = localError
    ? localError
    : !slotResult.ok
      ? resolveErrorMessage(slotResult.error, ui)
      : !gridResult.ok
        ? resolveErrorMessage(gridResult.error, ui)
        : '';

  const activeSlot = slotResult.ok ? slotResult.value : null;
  const activeGrid = gridResult.ok ? gridResult.value : null;
  const activeStats = statsResult.ok ? statsResult.value : null;
  const bestWindows = bestWindowsResult.ok ? bestWindowsResult.value : [];

  const bandLabel = (band: HourBand): string => {
    if (band === 'core') return ui.bandCore;
    if (band === 'flex') return ui.bandFlex;
    return ui.bandOff;
  };

  const handleAddCity = (zoneId: string) => {
    setLocalError('');
    if (zones.includes(zoneId)) {
      setLocalError(ui.errorDuplicateZone);
      return;
    }
    if (zones.length >= MAX_ZONES) {
      setLocalError(ui.errorTooManyZones);
      return;
    }
    setZones((prev) => [...prev, zoneId]);
    setCityQuery('');
  };

  const handleRemoveCity = (zoneId: string) => {
    setLocalError('');
    if (zones.length <= MIN_ZONES) {
      setLocalError(ui.errorEmptyZones);
      return;
    }
    const next = zones.filter((id) => id !== zoneId);
    setZones(next);
    if (homeZone === zoneId && next[0]) {
      setHomeZone(next[0]);
    }
  };

  const handleMoveCity = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= zones.length) return;
    setZones((prev) => reorderZones(prev, index, target));
  };

  const handleSetHome = (zoneId: string) => {
    setHomeZone(zoneId);
    const idx = zones.indexOf(zoneId);
    if (idx > 0) {
      setZones((prev) => reorderZones(prev, idx, 0));
    }
  };

  const handleSliderChange = (rawVal: number) => {
    const snapped = Math.round(rawVal / stepMin) * stepMin;
    const bounded = Math.max(0, Math.min(MINUTES_PER_DAY - stepMin, snapped));
    setUtcMin(bounded);
  };

  const scheduleText = useMemo(() => {
    if (!activeSlot) return '';
    return formatScheduleText(activeSlot, {
      title,
      dateStr,
      use24Hour,
      labels: {
        defaultTitle: ui.defaultMeetingTitle,
        utcLabel: ui.summaryUtcLabel,
        durationSuffix: ui.summaryDurationSuffix,
        scoreLabel: ui.summaryScoreLabel,
        dstTag: ui.summaryDstTag,
      },
    });
  }, [activeSlot, title, dateStr, use24Hour, ui]);

  const icsText = useMemo(() => {
    if (!activeSlot) return '';
    return generateIcsEvent(activeSlot, {
      title,
      use24Hour,
      defaultTitle: ui.defaultMeetingTitle,
      descriptionLines: scheduleText.split('\n'),
    });
  }, [activeSlot, title, use24Hour, ui.defaultMeetingTitle, scheduleText]);

  const utcStartDisplay = formatUtcMinutes(utcMin, use24Hour);
  const utcEndDisplay = formatUtcMinutes(utcMin + durationMin, use24Hour);
  const ShareIcon = shareCopyState === 'copied' ? IconCheck : IconLink;
  const maxSlider = MINUTES_PER_DAY - stepMin;

  return (
    <div className="stack">
      <div className="split">
        <div className="panel stack">
          <h2>{ui.controlsHeading}</h2>

          <label>
            {ui.meetingTitleLabel}
            <input
              type="text"
              maxLength={MAX_TITLE_LENGTH}
              value={title}
              placeholder={ui.meetingTitlePlaceholder}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>

          <div className="pair">
            <label>
              {ui.dateLabel}
              <div className="row" style={{ gap: '0.5rem' }}>
                <input
                  type="date"
                  dir="ltr"
                  value={dateStr}
                  style={{ flex: 1, minWidth: 0 }}
                  onChange={(e) => {
                    setLocalError('');
                    setDateStr(e.target.value);
                  }}
                />
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setLocalError('');
                    setDateStr(getTodayIsoUtc());
                  }}
                >
                  {ui.todayBtn}
                </button>
              </div>
            </label>

            <label>
              {ui.durationLabel}
              <select
                value={durationMin}
                onChange={(e) => setDurationMin(Number(e.target.value))}
              >
                {DURATION_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {fillTemplate(ui.durationMinutesOption, { n: opt })}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.stepLabel}
              <select value={stepMin} onChange={(e) => setStepMin(Number(e.target.value))}>
                {STEP_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {fillTemplate(ui.stepMinutesOption, { n: opt })}
                  </option>
                ))}
              </select>
            </label>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span>{ui.formatLabel}</span>
              <div className="actions" role="group" aria-label={ui.formatLabel}>
                <button
                  type="button"
                  className="btn"
                  aria-pressed={use24Hour}
                  onClick={() => setUse24Hour(true)}
                >
                  {ui.format24h}
                </button>
                <button
                  type="button"
                  className="btn"
                  aria-pressed={!use24Hour}
                  onClick={() => setUse24Hour(false)}
                >
                  {ui.format12h}
                </button>
              </div>
            </div>
          </div>

          <div className="stack" style={{ gap: '0.4rem' }}>
            <span className="meta">{ui.workHoursHeading}</span>
            <div className="pair">
              <label>
                {ui.coreStartLabel}
                <select
                  value={coreStart}
                  onChange={(e) => setCoreStart(Number(e.target.value))}
                >
                  {Array.from({ length: 24 }, (_, h) => (
                    <option key={h} value={h}>
                      {formatClockTime(h, 0, use24Hour)}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                {ui.coreEndLabel}
                <select value={coreEnd} onChange={(e) => setCoreEnd(Number(e.target.value))}>
                  {Array.from({ length: 24 }, (_, idx) => {
                    const h = idx + 1;
                    return (
                      <option key={h} value={h}>
                        {h === 24 ? '24:00' : formatClockTime(h, 0, use24Hour)}
                      </option>
                    );
                  })}
                </select>
              </label>
            </div>
            <p className="meta">{ui.workHoursHint}</p>
          </div>

          <label className="range">
            <span className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <span>{ui.timeSliderLabel}</span>
              <strong dir="ltr">
                {fillTemplate(ui.selectedUtcRange, {
                  start: utcStartDisplay,
                  end: utcEndDisplay,
                })}
              </strong>
            </span>
            <input
              type="range"
              aria-label={ui.timeSliderLabel}
              min={0}
              max={maxSlider}
              step={stepMin}
              value={Math.min(utcMin, maxSlider)}
              onChange={(e) => handleSliderChange(Number(e.target.value))}
            />
          </label>
        </div>

        <div className="panel stack">
          <h2>{ui.statsHeading}</h2>

          {errorText && <p role="alert">{errorText}</p>}

          {activeSlot && activeStats && (
            <div className="stack" aria-live="polite">
              <div className="pair">
                <div>
                  <p className="meta">{ui.statActiveCities}</p>
                  <span className="stat" dir="ltr">
                    {activeSlot.totalZones} / {MAX_ZONES}
                  </span>
                </div>
                <div>
                  <p className="meta">{ui.statSelectedUtc}</p>
                  <span className="stat" dir="ltr">
                    {utcStartDisplay}
                  </span>
                </div>
              </div>

              <div className="pair">
                <div>
                  <p className="meta">{ui.statOverlapScore}</p>
                  <span className="stat" dir="ltr">
                    {activeSlot.score}%
                  </span>
                  <p className="meta">
                    {fillTemplate(ui.coreRatio, {
                      core: activeSlot.coreCount,
                      total: activeSlot.totalZones,
                    })}
                  </p>
                </div>
                <div>
                  <p className="meta">{ui.statCoreOverlap}</p>
                  <span className="stat" dir="ltr">
                    {fillTemplate(ui.hoursUnit, { n: activeStats.coreAllHours })}
                  </span>
                  <p className="meta">
                    {fillTemplate(ui.awakeOverlapNote, { n: activeStats.awakeAllHours })}
                  </p>
                </div>
              </div>

              <div className="stack" style={{ gap: '0.5rem' }}>
                <h3>{ui.addCityHeading}</h3>
                {zones.length >= MAX_ZONES ? (
                  <p className="meta">{ui.maxCitiesReached}</p>
                ) : (
                  <>
                    <div className="pair">
                      <label>
                        {ui.regionFilterLabel}
                        <select
                          value={regionFilter}
                          onChange={(e) => setRegionFilter(e.target.value as CityRegion | 'ALL')}
                        >
                          <option value="ALL">{ui.regionAll}</option>
                          <option value="UTC">{ui.regionUTC}</option>
                          <option value="Americas">{ui.regionAmericas}</option>
                          <option value="Europe">{ui.regionEurope}</option>
                          <option value="AfricaME">{ui.regionAfricaME}</option>
                          <option value="Asia">{ui.regionAsia}</option>
                          <option value="Oceania">{ui.regionOceania}</option>
                        </select>
                      </label>

                      <label>
                        {ui.addCityHeading}
                        <input
                          type="search"
                          value={cityQuery}
                          placeholder={ui.searchCityPlaceholder}
                          onChange={(e) => setCityQuery(e.target.value)}
                        />
                      </label>
                    </div>

                    {matchingCities.length === 0 ? (
                      <p className="meta">{ui.noMatchingCities}</p>
                    ) : (
                      <div
                        className="actions"
                        style={{ maxHeight: '9.5rem', overflowY: 'auto' }}
                      >
                        {matchingCities.slice(0, 18).map((city) => (
                          <button
                            key={city.id}
                            type="button"
                            className="btn"
                            onClick={() => handleAddCity(city.id)}
                          >
                            <IconPlus size={15} aria-hidden />
                            <span dir="ltr">
                              {city.city} ({city.country})
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {activeGrid && activeSlot && (
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
            <div>
              <h2>{ui.heatmapHeading}</h2>
              <p className="meta">{ui.heatmapHint}</p>
            </div>
            <div className="actions" style={{ gap: '0.5rem' }}>
              <span style={badgeStyle('core')}>{ui.legendCore}</span>
              <span style={badgeStyle('flex')}>{ui.legendFlex}</span>
              <span style={badgeStyle('off')}>{ui.legendOff}</span>
              <span
                style={{
                  border: '2px solid currentColor',
                  borderRadius: '999px',
                  padding: '0.05rem 0.45rem',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                }}
              >
                {ui.legendSelected}
              </span>
            </div>
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col" style={{ minWidth: '12rem' }}>
                    {ui.heatmapCityCol}
                  </th>
                  {Array.from({ length: 24 }, (_, h) => (
                    <th key={h} scope="col" style={{ textAlign: 'center', fontSize: '0.75rem' }}>
                      <span dir="ltr">{formatHourTick(h, use24Hour)}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {activeGrid.map((row, rowIndex) => {
                  const summary = activeSlot.zones[rowIndex];
                  const localStartStr = summary
                    ? formatClockTime(summary.startLocal.hour, summary.startLocal.minute, use24Hour)
                    : '';
                  const localEndStr = summary
                    ? formatClockTime(summary.endLocal.hour, summary.endLocal.minute, use24Hour)
                    : '';
                  const dayBadge = summary ? formatDayOffsetBadge(summary.startDayDiff) : '';

                  return (
                    <tr key={row.zoneId}>
                      <th scope="row" style={{ verticalAlign: 'middle' }}>
                        <div className="stack" style={{ gap: '0.2rem' }}>
                          <div className="row" style={{ gap: '0.35rem', flexWrap: 'wrap' }}>
                            <strong dir="ltr">{row.city}</strong>
                            {row.isHome && (
                              <span style={badgeStyle('core')}>{ui.homeBadge}</span>
                            )}
                            {row.isDst && <span style={badgeStyle('flex')}>{ui.dstBadge}</span>}
                          </div>
                          <span className="meta" dir="ltr">
                            {row.abbr} · {row.offsetLabel}
                            {!row.isHome
                              ? ` · ${fillTemplate(ui.relativeToHome, {
                                  offset: formatRelativeOffsetHours(row.relativeHoursFromHome),
                                })}`
                              : ''}
                          </span>
                          {summary && (
                            <span dir="ltr" style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                              {localStartStr} – {localEndStr}
                              {dayBadge ? ` (${dayBadge})` : ''}
                            </span>
                          )}
                          <div className="actions" style={{ gap: '0.25rem' }}>
                            {!row.isHome && (
                              <button
                                type="button"
                                className="btn"
                                aria-label={`${ui.setHomeBtn}: ${row.city}`}
                                title={ui.setHomeBtn}
                                style={{ padding: '0.2rem 0.4rem' }}
                                onClick={() => handleSetHome(row.zoneId)}
                              >
                                <IconHome size={14} aria-hidden />
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn"
                              disabled={rowIndex === 0}
                              aria-label={`${ui.moveUpBtn}: ${row.city}`}
                              title={ui.moveUpBtn}
                              style={{ padding: '0.2rem 0.4rem' }}
                              onClick={() => handleMoveCity(rowIndex, -1)}
                            >
                              <IconArrowUp size={14} aria-hidden />
                            </button>
                            <button
                              type="button"
                              className="btn"
                              disabled={rowIndex === activeGrid.length - 1}
                              aria-label={`${ui.moveDownBtn}: ${row.city}`}
                              title={ui.moveDownBtn}
                              style={{ padding: '0.2rem 0.4rem' }}
                              onClick={() => handleMoveCity(rowIndex, 1)}
                            >
                              <IconArrowDown size={14} aria-hidden />
                            </button>
                            <button
                              type="button"
                              className="btn"
                              disabled={zones.length <= MIN_ZONES}
                              aria-label={`${ui.removeCityBtn}: ${row.city}`}
                              title={ui.removeCityBtn}
                              style={{ padding: '0.2rem 0.4rem' }}
                              onClick={() => handleRemoveCity(row.zoneId)}
                            >
                              <IconTrash size={14} aria-hidden />
                            </button>
                          </div>
                        </div>
                      </th>
                      {row.cells.map((cell) => {
                        const cellTime = formatClockTime(
                          cell.local.hour,
                          cell.local.minute,
                          use24Hour,
                        );
                        const utcStr = formatUtcMinutes(cell.utcHour * 60, use24Hour);
                        return (
                          <td
                            key={cell.utcHour}
                            style={{ padding: '0.2rem', textAlign: 'center' }}
                          >
                            <button
                              type="button"
                              dir="ltr"
                              aria-pressed={cell.isInMeetingSpan}
                              aria-label={fillTemplate(ui.hourCellAria, {
                                city: row.city,
                                time: cellTime,
                                band: bandLabel(cell.band),
                                utc: utcStr,
                              })}
                              style={bandStyle(cell.band, cell.isInMeetingSpan)}
                              onClick={() => setUtcMin(cell.utcHour * 60)}
                            >
                              <span>{formatHourTick(cell.local.hour, use24Hour)}</span>
                              {cell.dayDiff !== 0 && (
                                <span
                                  style={{
                                    display: 'block',
                                    fontSize: '0.62rem',
                                    opacity: 0.78,
                                  }}
                                >
                                  {formatDayOffsetBadge(cell.dayDiff)}
                                </span>
                              )}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="split">
        <div className="panel stack">
          <h2>{ui.bestWindowsHeading}</h2>
          {bestWindows.length === 0 ? (
            <p className="meta">{ui.bestWindowsEmpty}</p>
          ) : (
            <div className="stack" style={{ gap: '0.75rem' }}>
              {bestWindows.map((slot) => {
                const startUtc = formatUtcMinutes(slot.utcMinutes, use24Hour);
                const endUtc = formatUtcMinutes(slot.utcMinutes + slot.durationMin, use24Hour);
                const isActive = slot.utcMinutes === utcMin;
                return (
                  <div
                    key={slot.utcMinutes}
                    className="stack"
                    style={{
                      border: isActive
                        ? '2px solid currentColor'
                        : '1px solid rgba(128, 128, 128, 0.28)',
                      borderRadius: '0.5rem',
                      padding: '0.75rem',
                      gap: '0.45rem',
                    }}
                  >
                    <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                      <strong dir="ltr">
                        {fillTemplate(ui.selectedUtcRange, { start: startUtc, end: endUtc })}
                      </strong>
                      <div className="actions" style={{ gap: '0.4rem' }}>
                        <span style={badgeStyle(slot.coreCount === slot.totalZones ? 'core' : 'flex')}>
                          {slot.score}%
                        </span>
                        <button
                          type="button"
                          className={isActive ? 'btn primary' : 'btn'}
                          onClick={() => setUtcMin(slot.utcMinutes)}
                        >
                          {ui.applySlotBtn}
                        </button>
                      </div>
                    </div>

                    <p className="meta">
                      {fillTemplate(ui.participantsSummary, {
                        core: slot.coreCount,
                        total: slot.totalZones,
                        flex: slot.flexCount,
                        off: slot.offCount,
                      })}
                    </p>

                    <div className="actions" style={{ gap: '0.4rem' }}>
                      {slot.zones.map((z) => {
                        const s = formatClockTime(
                          z.startLocal.hour,
                          z.startLocal.minute,
                          use24Hour,
                        );
                        const e = formatClockTime(z.endLocal.hour, z.endLocal.minute, use24Hour);
                        const dBadge = formatDayOffsetBadge(z.startDayDiff);
                        return (
                          <span key={z.zoneId} dir="ltr" style={badgeStyle(z.band)}>
                            {getCityDisplayLabel(z.zoneId)}: {s}–{e}
                            {dBadge ? ` ${dBadge}` : ''}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="panel stack">
          <h2>{ui.exportHeading}</h2>

          <div className="actions">
            <button
              type="button"
              className="btn"
              disabled={!shareUrlPreview}
              aria-live="polite"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(shareUrlPreview);
                  setShareCopyState('copied');
                } catch {
                  setShareCopyState('failed');
                }
              }}
            >
              <ShareIcon size={18} aria-hidden />
              {shareCopyState === 'copied' ? common.copied : ui.copyShareLinkBtn}
            </button>

            <Copy common={common} text={scheduleText} />

            <Download
              common={common}
              text={icsText}
              name="meeting-invite.ics"
              type="text/calendar"
            />
          </div>

          {shareCopyState === 'failed' && (
            <label>
              {common.copyManually}
              <textarea
                readOnly
                dir="ltr"
                value={shareUrlPreview}
                onFocus={(e) => e.target.select()}
              />
            </label>
          )}

          {scheduleText && (
            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">{ui.schedulePreviewLabel}</span>
              <pre className="output" dir="ltr" style={{ whiteSpace: 'pre-wrap', margin: 0 }}>
                {scheduleText}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
