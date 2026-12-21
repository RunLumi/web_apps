import { useMemo, useState, type CSSProperties } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsShuffle,
  IconCalendar,
  IconCheck,
  IconDownload,
  IconInfoCircle,
  IconPrinter,
  IconRefresh,
  IconTable,
  IconTrash,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  MAX_BREAK_MINUTES,
  MAX_COURTS,
  MAX_COURT_NAME_LENGTH,
  MAX_DAYS_BETWEEN_ROUNDS,
  MAX_MATCH_MINUTES,
  MAX_POINTS,
  MAX_SCORE,
  MAX_TEAMS,
  MAX_TITLE_LENGTH,
  MIN_BREAK_MINUTES,
  MIN_COURTS,
  MIN_DAYS_BETWEEN_ROUNDS,
  MIN_MATCH_MINUTES,
  MIN_POINTS,
  SCORING_PRESETS,
  SCORING_PRESET_IDS,
  TOURNAMENT_PRESETS,
  TOURNAMENT_PRESET_IDS,
  buildFixtureMatrix,
  buildPresetScores,
  computeStandings,
  exportScheduleCsv,
  exportScheduleIcs,
  exportScheduleText,
  formatScoreNumber,
  generateRoundRobinSchedule,
  isScoreComplete,
  sanitizeTeamsText,
  shuffleTeams,
  validateScheduleInput,
  type ExportLabels,
  type FormatMode,
  type PointsConfig,
  type ScoreMap,
  type ScoringPresetId,
  type TournamentPresetId,
  type ValidationErrorCode,
} from './schedule';

type ActiveTab = 'fixtures' | 'standings' | 'matrix' | 'balance';

function fmtTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ''));
}

function truncateLabel(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen - 1) + '…';
}

function formatNumber(lang: AppProps['lang'], value: number): string {
  return new Intl.NumberFormat(lang, { maximumFractionDigits: 2 }).format(value);
}

function downloadBlob(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

function errorMessage(code: ValidationErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'tooFewTeams':
      return ui.errorTooFewTeams;
    case 'tooManyTeams':
      return ui.errorTooManyTeams;
    case 'invalidCourts':
      return ui.errorInvalidCourts;
    case 'invalidDuration':
      return ui.errorInvalidDuration;
    case 'invalidBreak':
      return ui.errorInvalidBreak;
    case 'invalidDaysBetween':
      return ui.errorInvalidDaysBetween;
    case 'invalidStartDate':
      return ui.errorInvalidStartDate;
    case 'invalidStartTime':
      return ui.errorInvalidStartTime;
    case 'invalidPoints':
      return ui.errorInvalidPoints;
  }
}

function presetLabel(id: TournamentPresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'indoor-soccer':
      return ui.presetIndoorSoccer;
    case 'chess-club':
      return ui.presetChessClub;
    case 'pickleball':
      return ui.presetPickleball;
    case 'esports':
      return ui.presetEsports;
  }
}

function scoringPresetLabel(id: ScoringPresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'soccer':
      return ui.scoringSoccer;
    case 'chess':
      return ui.scoringChess;
    case 'basketball':
      return ui.scoringBasketball;
    case 'custom':
      return ui.scoringCustom;
  }
}

const statsGridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(108px, 1fr))',
  gap: '0.6rem',
};

const alertBoxStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: '0.5rem',
  padding: '0.65rem 0.8rem',
  borderRadius: '0.6rem',
  border: '1px solid #dc2626',
  color: '#b91c1c',
  background: 'rgba(220, 38, 38, 0.08)',
  fontSize: '0.88rem',
};

const warnBoxStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: '0.5rem',
  padding: '0.6rem 0.8rem',
  borderRadius: '0.6rem',
  border: '1px solid #d97706',
  color: '#92400e',
  background: 'rgba(217, 119, 6, 0.09)',
  fontSize: '0.85rem',
};

const tabBarStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '0.4rem',
};

const matchCardStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)',
  alignItems: 'center',
  gap: '0.5rem',
  padding: '0.55rem 0.65rem',
  borderRadius: '0.55rem',
  border: '1px solid var(--line, rgba(128,128,128,0.28))',
};

const scoreInputStyle: CSSProperties = {
  width: '3.4rem',
  textAlign: 'center',
  padding: '0.28rem 0.25rem',
  fontVariantNumeric: 'tabular-nums',
};

const badgeStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '0.2rem',
  padding: '0.08rem 0.45rem',
  borderRadius: '999px',
  border: '1px solid var(--accent, currentColor)',
  fontSize: '0.72rem',
  fontWeight: 600,
  whiteSpace: 'nowrap',
};

const formPipStyle = (res: 'W' | 'D' | 'L'): CSSProperties => ({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '1.2rem',
  height: '1.2rem',
  borderRadius: '0.3rem',
  fontSize: '0.68rem',
  fontWeight: 700,
  color: '#ffffff',
  background: res === 'W' ? '#16a34a' : res === 'D' ? '#64748b' : '#dc2626',
});

export default function App({ lang, ui, common }: AppProps) {
  const initialPreset = TOURNAMENT_PRESETS['indoor-soccer'];
  const initialTeams = sanitizeTeamsText(initialPreset.teams.join('\n'));
  const initialSchedule = generateRoundRobinSchedule(initialTeams, initialPreset.format, {
    ...initialPreset.scheduling,
    courtPrefix: ui.courtPrefixDefault,
  });

  const [presetId, setPresetId] = useState<TournamentPresetId>('indoor-soccer');
  const [title, setTitle] = useState<string>(ui.presetIndoorSoccer);
  const [format, setFormat] = useState<FormatMode>(initialPreset.format);
  const [teamsText, setTeamsText] = useState<string>(initialPreset.teams.join('\n'));
  const [scoringPreset, setScoringPreset] = useState<ScoringPresetId>(initialPreset.scoringPreset);
  const [points, setPoints] = useState<PointsConfig>({ ...initialPreset.points });

  const [schedEnabled, setSchedEnabled] = useState<boolean>(initialPreset.scheduling.enabled);
  const [startDate, setStartDate] = useState<string>(initialPreset.scheduling.startDate);
  const [daysBetweenRounds, setDaysBetweenRounds] = useState<string>(
    String(initialPreset.scheduling.daysBetweenRounds),
  );
  const [startTime, setStartTime] = useState<string>(initialPreset.scheduling.startTime);
  const [matchMinutes, setMatchMinutes] = useState<string>(
    String(initialPreset.scheduling.matchMinutes),
  );
  const [breakMinutes, setBreakMinutes] = useState<string>(
    String(initialPreset.scheduling.breakMinutes),
  );
  const [courts, setCourts] = useState<string>(String(initialPreset.scheduling.courts));
  const [courtPrefix, setCourtPrefix] = useState<string>(ui.courtPrefixDefault);

  const [scores, setScores] = useState<ScoreMap>(() =>
    buildPresetScores(initialPreset, initialSchedule),
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>('fixtures');
  const [roundFilter, setRoundFilter] = useState<string>('all');

  const teams = useMemo(() => sanitizeTeamsText(teamsText), [teamsText]);
  const teamNameMap = useMemo(
    () => new Map(teams.map((t) => [t.id, t.name])),
    [teams],
  );

  const schedulingOptions = useMemo(
    () => ({
      enabled: schedEnabled,
      startDate: startDate.trim(),
      daysBetweenRounds: Number(daysBetweenRounds),
      startTime: startTime.trim(),
      matchMinutes: Number(matchMinutes),
      breakMinutes: Number(breakMinutes),
      courts: Number(courts),
      courtPrefix: (courtPrefix.trim() || ui.courtPrefixDefault).slice(0, MAX_COURT_NAME_LENGTH),
    }),
    [
      schedEnabled,
      startDate,
      daysBetweenRounds,
      startTime,
      matchMinutes,
      breakMinutes,
      courts,
      courtPrefix,
      ui.courtPrefixDefault,
    ],
  );

  const validation = useMemo(
    () => validateScheduleInput(teams, points, schedulingOptions),
    [teams, points, schedulingOptions],
  );

  const schedule = useMemo(() => {
    if (!validation.ok) return null;
    return generateRoundRobinSchedule(teams, format, schedulingOptions);
  }, [validation.ok, teams, format, schedulingOptions]);

  const standings = useMemo(() => {
    if (!schedule) return [];
    return computeStandings(schedule, scores, points);
  }, [schedule, scores, points]);

  const matrix = useMemo(() => {
    if (!schedule) return [];
    return buildFixtureMatrix(schedule, scores);
  }, [schedule, scores]);

  const completedCount = useMemo(() => {
    if (!schedule) return 0;
    return schedule.matches.filter((m) => isScoreComplete(scores[m.id])).length;
  }, [schedule, scores]);

  const hasAnyScore = standings.some((r) => r.played > 0);

  const exportLabels: ExportLabels = useMemo(
    () => ({
      leg: ui.csvLeg,
      round: ui.csvRound,
      date: ui.csvDate,
      start: ui.csvStart,
      end: ui.csvEnd,
      venue: ui.csvVenue,
      home: ui.csvHome,
      homeScore: ui.csvHomeScore,
      awayScore: ui.csvAwayScore,
      away: ui.csvAway,
      status: ui.csvStatus,
      statusScheduled: ui.statusScheduled,
      statusCompleted: ui.statusCompleted,
      statusBye: ui.statusBye,
      byeLabel: ui.byeTag,
      vsLabel: ui.vsShort,
      standingsHeading: ui.standingsHeading,
      colRank: ui.colRank,
      colTeam: ui.colTeam,
      colPlayed: ui.colPlayed,
      colWon: ui.colWon,
      colDrawn: ui.colDrawn,
      colLost: ui.colLost,
      colGf: ui.colGf,
      colGa: ui.colGa,
      colGd: ui.colGd,
      colPts: ui.colPts,
    }),
    [ui],
  );

  const plainTextExport = useMemo(() => {
    if (!schedule) return '';
    return exportScheduleText(schedule, scores, standings, title, schedulingOptions, exportLabels);
  }, [schedule, scores, standings, title, schedulingOptions, exportLabels]);

  const csvExport = useMemo(() => {
    if (!schedule) return '';
    return exportScheduleCsv(schedule, scores, schedulingOptions, exportLabels);
  }, [schedule, scores, schedulingOptions, exportLabels]);

  const icsExport = useMemo(() => {
    if (!schedule || !schedulingOptions.enabled) return '';
    return exportScheduleIcs(schedule, scores, title, schedulingOptions, exportLabels);
  }, [schedule, scores, title, schedulingOptions, exportLabels]);

  const applyPreset = (id: TournamentPresetId) => {
    const preset = TOURNAMENT_PRESETS[id];
    const nextTeams = sanitizeTeamsText(preset.teams.join('\n'));
    const nextOpts = { ...preset.scheduling, courtPrefix: courtPrefix.trim() || ui.courtPrefixDefault };
    const nextSchedule = generateRoundRobinSchedule(nextTeams, preset.format, nextOpts);

    setPresetId(id);
    setTitle(presetLabel(id, ui));
    setFormat(preset.format);
    setTeamsText(preset.teams.join('\n'));
    setScoringPreset(preset.scoringPreset);
    setPoints({ ...preset.points });
    setSchedEnabled(preset.scheduling.enabled);
    setStartDate(preset.scheduling.startDate);
    setDaysBetweenRounds(String(preset.scheduling.daysBetweenRounds));
    setStartTime(preset.scheduling.startTime);
    setMatchMinutes(String(preset.scheduling.matchMinutes));
    setBreakMinutes(String(preset.scheduling.breakMinutes));
    setCourts(String(preset.scheduling.courts));
    setScores(buildPresetScores(preset, nextSchedule));
    setRoundFilter('all');
  };

  const handleScoringPresetChange = (id: ScoringPresetId) => {
    setScoringPreset(id);
    if (id !== 'custom') {
      setPoints({ ...SCORING_PRESETS[id] });
    }
  };

  const handlePointsChange = (field: keyof PointsConfig, raw: string) => {
    const num = Number(raw);
    setScoringPreset('custom');
    setPoints((prev) => ({ ...prev, [field]: raw === '' ? Number.NaN : num }));
  };

  const handleScoreChange = (matchId: string, side: 'home' | 'away', raw: string) => {
    setScores((prev) => {
      const current = prev[matchId] ?? { home: null, away: null };
      if (raw.trim() === '') {
        return { ...prev, [matchId]: { ...current, [side]: null } };
      }
      const num = Number(raw);
      if (!Number.isFinite(num) || num < 0 || num > MAX_SCORE) return prev;
      return { ...prev, [matchId]: { ...current, [side]: num } };
    });
  };

  const handleShuffle = () => {
    if (teams.length < 2) return;
    const shuffled = shuffleTeams(teams);
    setTeamsText(shuffled.map((t) => t.name).join('\n'));
    setScores({});
    setRoundFilter('all');
  };

  const handleClearScores = () => {
    setScores({});
  };

  const visibleRounds = useMemo(() => {
    if (!schedule) return [];
    if (roundFilter === 'all') return schedule.rounds;
    const target = Number(roundFilter);
    return schedule.rounds.filter((r) => r.round === target);
  }, [schedule, roundFilter]);

  const fileSlug = (title.trim() || 'round-robin')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'round-robin';

  // SVG Matrix dimensions
  const labelColW = 128;
  const cellW = 58;
  const cellH = 34;
  const headerH = 44;
  const nTeams = schedule?.teams.length ?? 0;
  const svgW = labelColW + nTeams * cellW + 4;
  const svgH = headerH + nTeams * cellH + 4;

  return (
    <div className="stack">
      {/* Presets bar */}
      <section className="panel stack" aria-label={ui.presetsLabel}>
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <IconCalendar size={18} aria-hidden />
            {ui.presetsLabel}
          </strong>
          <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <IconInfoCircle size={15} aria-hidden />
            {ui.privacyLocalNote}
          </span>
        </div>
        <div className="actions" style={{ flexWrap: 'wrap' }}>
          {TOURNAMENT_PRESET_IDS.map((id) => (
            <button
              key={id}
              type="button"
              className={presetId === id ? 'btn primary' : 'btn'}
              onClick={() => applyPreset(id)}
            >
              {presetLabel(id, ui)}
            </button>
          ))}
        </div>
      </section>

      <div className="split">
        {/* Left column: configuration */}
        <section className="panel stack">
          <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
            <IconAdjustments size={20} aria-hidden />
            {ui.setupHeading}
          </h2>

          <label>
            {ui.titleLabel}
            <input
              type="text"
              value={title}
              maxLength={MAX_TITLE_LENGTH}
              placeholder={ui.titlePlaceholder}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>

          <label>
            {ui.formatLabel}
            <select
              value={format}
              onChange={(e) => {
                setFormat(e.target.value as FormatMode);
                setRoundFilter('all');
              }}
            >
              <option value="single">{ui.formatSingle}</option>
              <option value="double">{ui.formatDouble}</option>
            </select>
          </label>

          <label>
            {fmtTemplate(ui.teamsLabel, { count: teams.length, max: MAX_TEAMS })}
            <textarea
              rows={7}
              value={teamsText}
              placeholder={ui.teamsPlaceholder}
              onChange={(e) => {
                setTeamsText(e.target.value);
                setRoundFilter('all');
              }}
            />
          </label>

          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <span className="meta">{ui.teamsHint}</span>
            <button
              type="button"
              className="btn"
              onClick={handleShuffle}
              disabled={teams.length < 2}
            >
              <IconArrowsShuffle size={16} aria-hidden />
              {ui.shuffleTeamsBtn}
            </button>
          </div>

          {validation.duplicateNames.length > 0 && (
            <div role="status" style={warnBoxStyle}>
              <IconAlertTriangle size={18} aria-hidden style={{ flexShrink: 0, marginTop: '0.1rem' }} />
              <span>
                {fmtTemplate(ui.duplicateWarning, {
                  names: validation.duplicateNames.join(', '),
                })}
              </span>
            </div>
          )}

          <hr style={{ border: 0, borderTop: '1px solid var(--line, rgba(128,128,128,0.25))' }} />

          <h3 style={{ margin: 0 }}>{ui.scoringHeading}</h3>

          <label>
            {ui.scoringPresetLabel}
            <select
              value={scoringPreset}
              onChange={(e) => handleScoringPresetChange(e.target.value as ScoringPresetId)}
            >
              {SCORING_PRESET_IDS.map((id) => (
                <option key={id} value={id}>
                  {scoringPresetLabel(id, ui)}
                </option>
              ))}
            </select>
          </label>

          <div className="pair" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
            <label>
              {ui.pointsWinLabel}
              <input
                type="number"
                step="0.5"
                min={MIN_POINTS}
                max={MAX_POINTS}
                value={Number.isNaN(points.win) ? '' : points.win}
                onChange={(e) => handlePointsChange('win', e.target.value)}
              />
            </label>
            <label>
              {ui.pointsDrawLabel}
              <input
                type="number"
                step="0.5"
                min={MIN_POINTS}
                max={MAX_POINTS}
                value={Number.isNaN(points.draw) ? '' : points.draw}
                onChange={(e) => handlePointsChange('draw', e.target.value)}
              />
            </label>
            <label>
              {ui.pointsLossLabel}
              <input
                type="number"
                step="0.5"
                min={MIN_POINTS}
                max={MAX_POINTS}
                value={Number.isNaN(points.loss) ? '' : points.loss}
                onChange={(e) => handlePointsChange('loss', e.target.value)}
              />
            </label>
          </div>

          <hr style={{ border: 0, borderTop: '1px solid var(--line, rgba(128,128,128,0.25))' }} />

          <h3 style={{ margin: 0 }}>{ui.schedulingHeading}</h3>

          <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
            <input
              type="checkbox"
              checked={schedEnabled}
              onChange={(e) => setSchedEnabled(e.target.checked)}
              style={{ width: 'auto' }}
            />
            <span>{ui.schedulingToggleLabel}</span>
          </label>

          {schedEnabled && (
            <div className="stack">
              <div className="pair">
                <label>
                  {ui.startDateLabel}
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </label>
                <label>
                  {ui.startTimeLabel}
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                  />
                </label>
              </div>
              <div className="pair">
                <label>
                  {ui.daysBetweenLabel}
                  <input
                    type="number"
                    min={MIN_DAYS_BETWEEN_ROUNDS}
                    max={MAX_DAYS_BETWEEN_ROUNDS}
                    step="1"
                    value={daysBetweenRounds}
                    onChange={(e) => setDaysBetweenRounds(e.target.value)}
                  />
                </label>
                <label>
                  {ui.courtsLabel}
                  <input
                    type="number"
                    min={MIN_COURTS}
                    max={MAX_COURTS}
                    step="1"
                    value={courts}
                    onChange={(e) => setCourts(e.target.value)}
                  />
                </label>
              </div>
              <div className="pair">
                <label>
                  {ui.matchMinutesLabel}
                  <input
                    type="number"
                    min={MIN_MATCH_MINUTES}
                    max={MAX_MATCH_MINUTES}
                    step="1"
                    value={matchMinutes}
                    onChange={(e) => setMatchMinutes(e.target.value)}
                  />
                </label>
                <label>
                  {ui.breakMinutesLabel}
                  <input
                    type="number"
                    min={MIN_BREAK_MINUTES}
                    max={MAX_BREAK_MINUTES}
                    step="1"
                    value={breakMinutes}
                    onChange={(e) => setBreakMinutes(e.target.value)}
                  />
                </label>
              </div>
              <label>
                {ui.courtPrefixLabel}
                <input
                  type="text"
                  maxLength={MAX_COURT_NAME_LENGTH}
                  value={courtPrefix}
                  placeholder={ui.courtPrefixPlaceholder}
                  onChange={(e) => setCourtPrefix(e.target.value)}
                />
              </label>
            </div>
          )}

          {!validation.ok && (
            <div role="alert" style={alertBoxStyle}>
              <IconAlertTriangle size={18} aria-hidden style={{ flexShrink: 0, marginTop: '0.1rem' }} />
              <div className="stack" style={{ gap: '0.25rem' }}>
                {validation.errors.map((code) => (
                  <span key={code}>{errorMessage(code, ui)}</span>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Right column: summary stats, tabbed views, and export */}
        <section className="panel stack">
          {!schedule ? (
            <div role="alert" style={alertBoxStyle}>
              <IconAlertTriangle size={18} aria-hidden style={{ flexShrink: 0 }} />
              <span>{errorMessage(validation.errors[0] ?? 'tooFewTeams', ui)}</span>
            </div>
          ) : (
            <>
              {/* Key metrics */}
              <div style={statsGridStyle}>
                <div className="stat">
                  <span>{ui.statTeams}</span>
                  <strong>{formatNumber(lang, schedule.teams.length)}</strong>
                </div>
                <div className="stat">
                  <span>{ui.statRounds}</span>
                  <strong>{formatNumber(lang, schedule.totalRounds)}</strong>
                </div>
                <div className="stat">
                  <span>{ui.statMatches}</span>
                  <strong>{formatNumber(lang, schedule.totalMatches)}</strong>
                </div>
                <div className="stat">
                  <span>{ui.statCompleted}</span>
                  <strong>
                    {formatNumber(lang, completedCount)}/{formatNumber(lang, schedule.totalMatches)}
                  </strong>
                </div>
                {schedule.hasBye && (
                  <div className="stat">
                    <span>{ui.statByes}</span>
                    <strong>1</strong>
                  </div>
                )}
                <div className="stat">
                  <span>{ui.statHomeAwayGap}</span>
                  <strong>{formatNumber(lang, schedule.maxHomeAwayImbalance)}</strong>
                </div>
              </div>

              <p className="meta" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <IconCheck size={16} aria-hidden />
                {ui.balanceNote}
              </p>

              {/* Tab navigation */}
              <div role="tablist" style={tabBarStyle}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'fixtures'}
                  className={activeTab === 'fixtures' ? 'btn primary' : 'btn'}
                  onClick={() => setActiveTab('fixtures')}
                >
                  <IconCalendar size={16} aria-hidden />
                  {ui.viewFixturesTab}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'standings'}
                  className={activeTab === 'standings' ? 'btn primary' : 'btn'}
                  onClick={() => setActiveTab('standings')}
                >
                  <IconTable size={16} aria-hidden />
                  {ui.viewStandingsTab}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'matrix'}
                  className={activeTab === 'matrix' ? 'btn primary' : 'btn'}
                  onClick={() => setActiveTab('matrix')}
                >
                  <IconTable size={16} aria-hidden />
                  {ui.viewMatrixTab}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'balance'}
                  className={activeTab === 'balance' ? 'btn primary' : 'btn'}
                  onClick={() => setActiveTab('balance')}
                >
                  <IconRefresh size={16} aria-hidden />
                  {ui.viewBalanceTab}
                </button>
              </div>

              {/* Fixtures tab */}
              {activeTab === 'fixtures' && (
                <div className="stack">
                  <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                    <label style={{ flexDirection: 'row', alignItems: 'center', gap: '0.45rem' }}>
                      <span>{ui.filterRoundLabel}</span>
                      <select
                        value={roundFilter}
                        onChange={(e) => setRoundFilter(e.target.value)}
                        style={{ width: 'auto' }}
                      >
                        <option value="all">{ui.filterAllRounds}</option>
                        {schedule.rounds.map((r) => (
                          <option key={r.round} value={String(r.round)}>
                            {fmtTemplate(ui.roundLabel, { n: r.round })}
                            {r.date ? ` · ${r.date}` : ''}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      className="btn"
                      onClick={handleClearScores}
                      disabled={Object.keys(scores).length === 0}
                    >
                      <IconTrash size={16} aria-hidden />
                      {ui.clearScoresBtn}
                    </button>
                  </div>

                  {visibleRounds.map((round) => (
                    <div key={round.round} className="stack" style={{ gap: '0.45rem' }}>
                      <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                        <strong>
                          {fmtTemplate(ui.roundLabel, { n: round.round })}
                          {schedule.totalRounds > schedule.roundsPerLeg
                            ? ` · ${fmtTemplate(ui.legLabel, { n: round.leg })}`
                            : ''}
                        </strong>
                        {round.date && (
                          <span className="meta" dir="ltr">
                            {round.date}
                          </span>
                        )}
                      </div>

                      {round.matches.map((m) => {
                        const homeName = teamNameMap.get(m.homeId) ?? m.homeId;
                        const awayName = teamNameMap.get(m.awayId) ?? m.awayId;
                        const sc = scores[m.id];
                        const homeVal = sc?.home ?? '';
                        const awayVal = sc?.away ?? '';
                        return (
                          <div key={m.id} style={matchCardStyle}>
                            <div style={{ textAlign: 'end', overflow: 'hidden' }}>
                              <div style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
                                {homeName}
                              </div>
                              {(m.startTime || m.court !== null) && (
                                <div className="meta" dir="ltr" style={{ fontSize: '0.78rem' }}>
                                  {m.startTime && m.endTime ? `${m.startTime}–${m.endTime}` : ''}
                                  {m.startTime && m.court !== null ? ' · ' : ''}
                                  {m.court !== null
                                    ? `${schedulingOptions.courtPrefix} ${m.court}`
                                    : ''}
                                </div>
                              )}
                            </div>

                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.25rem',
                                flexShrink: 0,
                              }}
                              dir="ltr"
                            >
                              <input
                                type="number"
                                min={0}
                                max={MAX_SCORE}
                                step="0.5"
                                value={homeVal}
                                aria-label={fmtTemplate(ui.homeScoreAria, {
                                  home: homeName,
                                  away: awayName,
                                })}
                                style={scoreInputStyle}
                                onChange={(e) => handleScoreChange(m.id, 'home', e.target.value)}
                              />
                              <span className="meta" aria-hidden>
                                –
                              </span>
                              <input
                                type="number"
                                min={0}
                                max={MAX_SCORE}
                                step="0.5"
                                value={awayVal}
                                aria-label={fmtTemplate(ui.awayScoreAria, {
                                  home: homeName,
                                  away: awayName,
                                })}
                                style={scoreInputStyle}
                                onChange={(e) => handleScoreChange(m.id, 'away', e.target.value)}
                              />
                            </div>

                            <div style={{ textAlign: 'start', overflow: 'hidden' }}>
                              <div style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
                                {awayName}
                              </div>
                            </div>
                          </div>
                        );
                      })}

                      {round.byeTeamId && (
                        <div className="meta" style={{ paddingInlineStart: '0.5rem' }}>
                          <span style={badgeStyle}>{ui.byeTag}</span>{' '}
                          {teamNameMap.get(round.byeTeamId) ?? round.byeTeamId}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Standings tab */}
              {activeTab === 'standings' && (
                <div className="stack">
                  <h3 style={{ margin: 0 }}>{ui.standingsHeading}</h3>
                  {!hasAnyScore && <p className="meta" style={{ margin: 0 }}>{ui.standingsEmptyHint}</p>}
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>{ui.colRank}</th>
                          <th>{ui.colTeam}</th>
                          <th>{ui.colPlayed}</th>
                          <th>{ui.colWon}</th>
                          <th>{ui.colDrawn}</th>
                          <th>{ui.colLost}</th>
                          <th>{ui.colGf}</th>
                          <th>{ui.colGa}</th>
                          <th>{ui.colGd}</th>
                          <th>{ui.colPts}</th>
                          {schedule.hasBye && <th>{ui.colByes}</th>}
                          <th>{ui.colForm}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {standings.map((row) => (
                          <tr key={row.teamId}>
                            <td>
                              {row.rank}
                              {row.tied ? ui.tieBadge : ''}
                            </td>
                            <td>
                              <strong>{row.teamName}</strong>
                              {row.h2hWon && (
                                <span style={{ ...badgeStyle, marginInlineStart: '0.4rem' }}>
                                  {ui.h2hBadge}
                                </span>
                              )}
                            </td>
                            <td dir="ltr">{row.played}</td>
                            <td dir="ltr">{row.won}</td>
                            <td dir="ltr">{row.drawn}</td>
                            <td dir="ltr">{row.lost}</td>
                            <td dir="ltr">{formatScoreNumber(row.gf)}</td>
                            <td dir="ltr">{formatScoreNumber(row.ga)}</td>
                            <td dir="ltr">
                              {row.gd > 0
                                ? `+${formatScoreNumber(row.gd)}`
                                : formatScoreNumber(row.gd)}
                            </td>
                            <td dir="ltr">
                              <strong>{formatScoreNumber(row.points)}</strong>
                            </td>
                            {schedule.hasBye && <td dir="ltr">{row.byeCount}</td>}
                            <td>
                              <span style={{ display: 'inline-flex', gap: '0.2rem' }} dir="ltr">
                                {row.form.map((f, idx) => (
                                  <span key={idx} style={formPipStyle(f)}>
                                    {f}
                                  </span>
                                ))}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="meta" style={{ margin: 0 }}>
                    {ui.standingsTieNote}
                  </p>
                </div>
              )}

              {/* SVG Matrix tab */}
              {activeTab === 'matrix' && (
                <div className="stack">
                  <h3 style={{ margin: 0 }}>{ui.matrixHeading}</h3>
                  <div className="row" style={{ flexWrap: 'wrap', gap: '0.6rem', fontSize: '0.82rem' }}>
                    <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                      <span
                        style={{
                          width: '0.8rem',
                          height: '0.8rem',
                          borderRadius: '0.2rem',
                          background: 'rgba(14, 165, 233, 0.2)',
                          border: '1px solid #0284c7',
                          display: 'inline-block',
                        }}
                      />
                      {ui.matrixLegendHome}
                    </span>
                    <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                      <span
                        style={{
                          width: '0.8rem',
                          height: '0.8rem',
                          borderRadius: '0.2rem',
                          background: 'rgba(148, 163, 184, 0.16)',
                          border: '1px dashed #64748b',
                          display: 'inline-block',
                        }}
                      />
                      {ui.matrixLegendAway}
                    </span>
                    <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                      <span
                        style={{
                          width: '0.8rem',
                          height: '0.8rem',
                          borderRadius: '0.2rem',
                          background: 'rgba(22, 163, 74, 0.22)',
                          border: '1px solid #16a34a',
                          display: 'inline-block',
                        }}
                      />
                      {ui.matrixLegendDone}
                    </span>
                  </div>

                  <div className="table-scroll">
                    <svg
                      role="img"
                      aria-label={ui.matrixAria}
                      viewBox={`0 0 ${svgW} ${svgH}`}
                      width={svgW}
                      height={svgH}
                      style={{ display: 'block', maxWidth: 'none', fontFamily: 'inherit' }}
                    >
                      {/* Column headers */}
                      {schedule.teams.map((t, ci) => (
                        <text
                          key={`ch-${t.id}`}
                          x={labelColW + ci * cellW + cellW / 2}
                          y={headerH - 12}
                          textAnchor="middle"
                          fontSize="11"
                          fontWeight="600"
                          fill="currentColor"
                        >
                          {truncateLabel(t.name, 7)}
                        </text>
                      ))}

                      {/* Rows */}
                      {schedule.teams.map((rowTeam, ri) => {
                        const y = headerH + ri * cellH;
                        return (
                          <g key={`row-${rowTeam.id}`}>
                            <text
                              x={labelColW - 8}
                              y={y + cellH / 2 + 4}
                              textAnchor="end"
                              fontSize="11.5"
                              fontWeight="600"
                              fill="currentColor"
                            >
                              {truncateLabel(rowTeam.name, 16)}
                            </text>

                            {matrix[ri].map((cell, ci) => {
                              const x = labelColW + ci * cellW;
                              if (cell.kind === 'self') {
                                return (
                                  <rect
                                    key={`c-${ri}-${ci}`}
                                    x={x + 2}
                                    y={y + 2}
                                    width={cellW - 4}
                                    height={cellH - 4}
                                    rx="5"
                                    fill="rgba(148, 163, 184, 0.25)"
                                  />
                                );
                              }
                              if (cell.kind === 'empty') {
                                return (
                                  <rect
                                    key={`c-${ri}-${ci}`}
                                    x={x + 2}
                                    y={y + 2}
                                    width={cellW - 4}
                                    height={cellH - 4}
                                    rx="5"
                                    fill="transparent"
                                    stroke="rgba(148, 163, 184, 0.3)"
                                  />
                                );
                              }
                              const isDone = cell.completed;
                              const isHome = cell.role === 'home';
                              const fill = isDone
                                ? 'rgba(22, 163, 74, 0.22)'
                                : isHome
                                  ? 'rgba(14, 165, 233, 0.18)'
                                  : 'rgba(148, 163, 184, 0.12)';
                              const stroke = isDone
                                ? '#16a34a'
                                : isHome
                                  ? '#0284c7'
                                  : '#64748b';
                              return (
                                <g key={`c-${ri}-${ci}`}>
                                  <rect
                                    x={x + 2}
                                    y={y + 2}
                                    width={cellW - 4}
                                    height={cellH - 4}
                                    rx="5"
                                    fill={fill}
                                    stroke={stroke}
                                    strokeWidth="1"
                                    strokeDasharray={isHome || isDone ? undefined : '3 2'}
                                  />
                                  <text
                                    x={x + cellW / 2}
                                    y={y + cellH / 2 + 4}
                                    textAnchor="middle"
                                    fontSize="11"
                                    fontWeight={isDone || isHome ? '600' : '400'}
                                    fill="currentColor"
                                  >
                                    {cell.label}
                                  </text>
                                </g>
                              );
                            })}
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                </div>
              )}

              {/* Home/Away & BYE Balance tab */}
              {activeTab === 'balance' && (
                <div className="stack">
                  <h3 style={{ margin: 0 }}>{ui.balanceHeading}</h3>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>{ui.colTeam}</th>
                          <th>{ui.colHomeGames}</th>
                          <th>{ui.colAwayGames}</th>
                          <th>{ui.colTotalGames}</th>
                          <th>{ui.colDiff}</th>
                          {schedule.hasBye && <th>{ui.colByes}</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {schedule.balance.map((b) => (
                          <tr key={b.teamId}>
                            <td>
                              <strong>{teamNameMap.get(b.teamId) ?? b.teamId}</strong>
                            </td>
                            <td dir="ltr">{b.homeCount}</td>
                            <td dir="ltr">{b.awayCount}</td>
                            <td dir="ltr">{b.homeCount + b.awayCount}</td>
                            <td dir="ltr">{b.diff > 0 ? `+${b.diff}` : b.diff}</td>
                            {schedule.hasBye && <td dir="ltr">{b.byeCount}</td>}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Exports section */}
              <hr style={{ border: 0, borderTop: '1px solid var(--line, rgba(128,128,128,0.25))' }} />
              <div className="stack">
                <h3 style={{ margin: 0 }}>{ui.exportHeading}</h3>
                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => downloadBlob(csvExport, `${fileSlug}.csv`, 'text/csv')}
                  >
                    <IconDownload size={16} aria-hidden />
                    {ui.exportCsvBtn}
                  </button>
                  <button
                    type="button"
                    className="btn primary"
                    disabled={!icsExport}
                    onClick={() => downloadBlob(icsExport, `${fileSlug}.ics`, 'text/calendar')}
                  >
                    <IconCalendar size={16} aria-hidden />
                    {ui.exportIcsBtn}
                  </button>
                  <Copy text={plainTextExport} common={common}>
                    {ui.exportCopyBtn}
                  </Copy>
                  <button type="button" className="btn" onClick={() => window.print()}>
                    <IconPrinter size={16} aria-hidden />
                    {ui.exportPrintBtn}
                  </button>
                </div>
                {!schedulingOptions.enabled && (
                  <p className="meta" style={{ margin: 0 }}>
                    {ui.exportIcsDisabledHint}
                  </p>
                )}
                <details>
                  <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
                    {ui.exportPreviewLabel}
                  </summary>
                  <pre
                    className="output"
                    dir="ltr"
                    style={{
                      marginTop: '0.5rem',
                      overflowX: 'auto',
                      whiteSpace: 'pre-wrap',
                      fontSize: '0.82rem',
                    }}
                  >
                    {plainTextExport}
                  </pre>
                </details>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
