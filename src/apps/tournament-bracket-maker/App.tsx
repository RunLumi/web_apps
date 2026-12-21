import { useEffect, useMemo, useState, type CSSProperties, type ChangeEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsShuffle,
  IconCheck,
  IconEdit,
  IconInfoCircle,
  IconLink,
  IconPlus,
  IconPrinter,
  IconRefresh,
  IconSparkles,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  BEST_OF_OPTIONS,
  HASH_PREFIX,
  MAX_SCORE,
  MAX_TEAMS,
  MAX_TEAM_NAME_LENGTH,
  MAX_TITLE_LENGTH,
  MIN_TEAMS,
  PRESET_IDS,
  addTeam,
  buildStandaloneSvg,
  clearAllResults,
  clearMatchResult,
  commitHistory,
  computeSvgLayout,
  computeTournament,
  createHistory,
  createPresetState,
  decodeStateFromHash,
  encodeStateToHash,
  exportTournamentJson,
  formatBracketSummary,
  formatSlotDisplay,
  importTournamentJson,
  moveTeam,
  removeTeam,
  renameTeam,
  setBestOf,
  setFormat,
  setMatchResult,
  setTitle,
  shuffleTeams,
  undoHistory,
  type BestOfOption,
  type BracketSection,
  type ComputedMatch,
  type ExportLabels,
  type MatchStatus,
  type PresetLocalizedText,
  type TournamentFormat,
  type TournamentPresetId,
  type TournamentState,
  type UndoHistory,
} from './bracket';

type ExportTab = 'svg' | 'text' | 'json';

type StatusBanner =
  | { kind: 'idle' }
  | { kind: 'info'; text: string }
  | { kind: 'success'; text: string }
  | { kind: 'error'; text: string };

const statsGridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(112px, 1fr))',
  gap: '0.55rem',
};

const miniCardStyle: CSSProperties = {
  padding: '0.5rem 0.65rem',
  borderRadius: '0.5rem',
  border: '1px solid var(--line, currentColor)',
  display: 'flex',
  flexDirection: 'column',
  gap: '0.15rem',
};

const bracketScrollStyle: CSSProperties = {
  width: '100%',
  maxWidth: '100%',
  overflowX: 'auto',
  borderRadius: '0.5rem',
  border: '1px solid var(--line, currentColor)',
  padding: '0.5rem',
  background: 'color-mix(in srgb, var(--line, transparent) 12%, transparent)',
};

const teamListStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '0.4rem',
  maxHeight: '22rem',
  overflowY: 'auto',
  paddingInlineEnd: '0.15rem',
};

const teamRowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.35rem',
  flexWrap: 'nowrap',
};

const seedBadgeStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  minWidth: '2.1rem',
  padding: '0.2rem 0.35rem',
  borderRadius: '0.35rem',
  border: '1px solid var(--line, currentColor)',
  fontSize: '0.78rem',
  fontWeight: 700,
  fontVariantNumeric: 'tabular-nums',
  flexShrink: 0,
};

const compactBtnStyle: CSSProperties = {
  padding: '0.25rem 0.45rem',
  minWidth: '1.9rem',
  flexShrink: 0,
};

const preStyle: CSSProperties = {
  margin: 0,
  whiteSpace: 'pre-wrap',
  overflowX: 'auto',
  fontSize: '0.78rem',
  lineHeight: 1.45,
  maxHeight: '14rem',
};

const championBannerStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.55rem',
  padding: '0.65rem 0.85rem',
  borderRadius: '0.55rem',
  border: '1.5px solid var(--accent, #2563eb)',
  background: 'color-mix(in srgb, var(--accent, #2563eb) 11%, transparent)',
  fontWeight: 700,
};

const resetBannerStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.5rem',
  padding: '0.55rem 0.8rem',
  borderRadius: '0.55rem',
  border: '1px solid #d97706',
  background: 'color-mix(in srgb, #f59e0b 12%, transparent)',
  fontSize: '0.9rem',
};

const editorTeamBoxStyle = (picked: boolean): CSSProperties => ({
  display: 'flex',
  flexDirection: 'column',
  gap: '0.45rem',
  padding: '0.65rem',
  borderRadius: '0.5rem',
  border: picked ? '2px solid var(--accent, #2563eb)' : '1px solid var(--line, currentColor)',
  background: picked
    ? 'color-mix(in srgb, var(--accent, #2563eb) 9%, transparent)'
    : 'transparent',
});

const iconLabelStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '0.35rem',
};

function fillTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
}

function formatPct(lang: AppProps['lang'], fraction: number): string {
  return new Intl.NumberFormat(lang, {
    style: 'percent',
    maximumFractionDigits: 0,
  }).format(fraction);
}

function getPresetLabel(id: TournamentPresetId, ui: Record<string, string>): string {
  if (id === 'esports-8') return ui.presetEsports8;
  if (id === 'pingpong-12') return ui.presetPingpong12;
  if (id === 'streetball-6') return ui.presetStreetball6;
  return ui.presetGrandslam16;
}

function getPresetLocalizedText(
  id: TournamentPresetId,
  ui: Record<string, string>,
): PresetLocalizedText {
  if (id === 'esports-8') {
    return {
      title: ui.presetEsportsTitle,
      teams: [
        ui.presetEsportsTeam1,
        ui.presetEsportsTeam2,
        ui.presetEsportsTeam3,
        ui.presetEsportsTeam4,
        ui.presetEsportsTeam5,
        ui.presetEsportsTeam6,
        ui.presetEsportsTeam7,
        ui.presetEsportsTeam8,
      ],
    };
  }
  if (id === 'pingpong-12') {
    return {
      title: ui.presetPingpongTitle,
      teams: [
        ui.presetPingpongTeam1,
        ui.presetPingpongTeam2,
        ui.presetPingpongTeam3,
        ui.presetPingpongTeam4,
        ui.presetPingpongTeam5,
        ui.presetPingpongTeam6,
        ui.presetPingpongTeam7,
        ui.presetPingpongTeam8,
        ui.presetPingpongTeam9,
        ui.presetPingpongTeam10,
        ui.presetPingpongTeam11,
        ui.presetPingpongTeam12,
      ],
    };
  }
  if (id === 'streetball-6') {
    return {
      title: ui.presetStreetballTitle,
      teams: [
        ui.presetStreetballTeam1,
        ui.presetStreetballTeam2,
        ui.presetStreetballTeam3,
        ui.presetStreetballTeam4,
        ui.presetStreetballTeam5,
        ui.presetStreetballTeam6,
      ],
    };
  }
  return {
    title: ui.presetGrandslamTitle,
    teams: [
      ui.presetGrandslamTeam1,
      ui.presetGrandslamTeam2,
      ui.presetGrandslamTeam3,
      ui.presetGrandslamTeam4,
      ui.presetGrandslamTeam5,
      ui.presetGrandslamTeam6,
      ui.presetGrandslamTeam7,
      ui.presetGrandslamTeam8,
      ui.presetGrandslamTeam9,
      ui.presetGrandslamTeam10,
      ui.presetGrandslamTeam11,
      ui.presetGrandslamTeam12,
      ui.presetGrandslamTeam13,
      ui.presetGrandslamTeam14,
      ui.presetGrandslamTeam15,
      ui.presetGrandslamTeam16,
    ],
  };
}

function getRoundHeading(
  section: BracketSection,
  round: number,
  totalWinnersRounds: number,
  format: TournamentFormat,
  ui: Record<string, string>,
): string {
  if (section === 'grand-final') {
    return round === 1 ? ui.grandFinalLabel : ui.grandFinalResetLabel;
  }
  if (section === 'losers') {
    return `${ui.losersRoundPrefix}${round}`;
  }
  if (format === 'double') {
    if (round === totalWinnersRounds) return `${ui.winnersRoundPrefix}${round}`;
    return `${ui.winnersRoundPrefix}${round}`;
  }
  const roundsFromEnd = totalWinnersRounds - round;
  if (roundsFromEnd === 0) return ui.roundFinal;
  if (roundsFromEnd === 1) return ui.roundSemiFinal;
  if (roundsFromEnd === 2) return ui.roundQuarterFinal;
  return `${ui.roundLabelPrefix} ${round}`;
}

function getStatusLabel(status: MatchStatus, ui: Record<string, string>): string {
  if (status === 'ready') return ui.editorStatusReady;
  if (status === 'completed') return ui.editorStatusCompleted;
  if (status === 'bye') return ui.editorStatusBye;
  if (status === 'double-bye') return ui.editorStatusDoubleBye;
  if (status === 'inactive') return ui.editorStatusInactive;
  return ui.editorStatusPending;
}

function truncateSvgLabel(text: string, maxLen = 20): string {
  return text.length > maxLen ? text.slice(0, maxLen - 1) + '…' : text;
}

export default function App({ lang, ui, common }: AppProps) {
  const [history, setHistory] = useState<UndoHistory>(() =>
    createHistory(createPresetState('esports-8', getPresetLocalizedText('esports-8', ui))),
  );
  const [activePreset, setActivePreset] = useState<TournamentPresetId | null>('esports-8');
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>('W2-M1');
  const [draftScoreA, setDraftScoreA] = useState<string>('');
  const [draftScoreB, setDraftScoreB] = useState<string>('');
  const [draftWinnerSlot, setDraftWinnerSlot] = useState<0 | 1 | null>(null);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [newTeamName, setNewTeamName] = useState<string>('');
  const [exportTab, setExportTab] = useState<ExportTab>('svg');
  const [importDraft, setImportDraft] = useState<string>('');
  const [shareStatus, setShareStatus] = useState<StatusBanner>({ kind: 'idle' });
  const [importStatus, setImportStatus] = useState<StatusBanner>({ kind: 'idle' });

  const state = history.present;

  const computed = useMemo(() => computeTournament(state), [state]);
  const layout = useMemo(
    () => computeSvgLayout(computed, state.format),
    [computed, state.format],
  );
  const shareHash = useMemo(() => encodeStateToHash(state), [state]);

  const selectedMatch: ComputedMatch | null =
    selectedMatchId && computed.matchMap[selectedMatchId]
      ? computed.matchMap[selectedMatchId]
      : null;

  // Read URL hash once on client mount if present
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const rawHash = window.location.hash;
    if (!rawHash || !rawHash.replace(/^#/, '').startsWith(HASH_PREFIX)) return;
    const decoded = decodeStateFromHash(rawHash);
    if (decoded.ok) {
      setHistory(createHistory(decoded.state));
      setActivePreset(null);
      setSelectedMatchId(null);
      setShareStatus({
        kind: 'success',
        text: fillTemplate(ui.hashLoadedStatus, {
          title: decoded.state.title || ui.formatSingle,
        }),
      });
    } else {
      setShareStatus({ kind: 'error', text: ui.hashLoadError });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync editor inputs when user selects a different match or match updates
  useEffect(() => {
    if (!selectedMatch) {
      setDraftScoreA('');
      setDraftScoreB('');
      setDraftWinnerSlot(null);
      setMatchError(null);
      return;
    }
    setDraftScoreA(selectedMatch.slots[0].score !== null ? String(selectedMatch.slots[0].score) : '');
    setDraftScoreB(selectedMatch.slots[1].score !== null ? String(selectedMatch.slots[1].score) : '');
    const slot = selectedMatch.slots[0].isWinner
      ? 0
      : selectedMatch.slots[1].isWinner
        ? 1
        : null;
    setDraftWinnerSlot(slot);
    setMatchError(null);
  }, [selectedMatch]);

  const commit = (updater: (prev: TournamentState) => TournamentState) => {
    setHistory((prev) => commitHistory(prev, updater(prev.present)));
  };

  const handleSelectPreset = (id: TournamentPresetId) => {
    const next = createPresetState(id, getPresetLocalizedText(id, ui));
    setHistory((prev) => commitHistory(prev, next));
    setActivePreset(id);
    setSelectedMatchId(id === 'esports-8' ? 'W2-M1' : 'W1-M1');
    setShareStatus({ kind: 'idle' });
    setImportStatus({ kind: 'idle' });
  };

  const handleAddTeam = () => {
    if (state.teams.length >= MAX_TEAMS) return;
    const label = newTeamName.trim() || `${ui.defaultTeamPrefix} ${state.teams.length + 1}`;
    commit((prev) => addTeam(prev, label));
    setNewTeamName('');
    setActivePreset(null);
  };

  const handleSaveMatch = (explicitWinner?: 0 | 1 | null) => {
    if (!selectedMatch) return;
    const parsedA = draftScoreA.trim() === '' ? null : Number(draftScoreA);
    const parsedB = draftScoreB.trim() === '' ? null : Number(draftScoreB);
    const winnerChoice = explicitWinner !== undefined ? explicitWinner : draftWinnerSlot;

    const result = setMatchResult(
      state,
      selectedMatch.id,
      parsedA !== null && Number.isFinite(parsedA) ? parsedA : null,
      parsedB !== null && Number.isFinite(parsedB) ? parsedB : null,
      explicitWinner !== undefined
        ? explicitWinner
        : parsedA !== null && parsedB !== null && parsedA !== parsedB
          ? null
          : winnerChoice,
    );

    if (!result.ok) {
      setMatchError(result.error === 'tie' ? ui.errorTie : ui.errorNotReady);
      return;
    }

    setMatchError(null);
    setHistory((prev) => commitHistory(prev, result.state));
  };

  const handleQuickPickWinner = (slot: 0 | 1) => {
    setDraftWinnerSlot(slot);
    handleSaveMatch(slot);
  };

  const handleClearMatch = () => {
    if (!selectedMatch) return;
    commit((prev) => clearMatchResult(prev, selectedMatch.id));
    setMatchError(null);
  };

  const handleSyncHash = () => {
    if (typeof window === 'undefined') return;
    try {
      window.history.replaceState(null, '', '#' + shareHash);
      setShareStatus({ kind: 'success', text: ui.hashUpdatedStatus });
    } catch {
      setShareStatus({ kind: 'error', text: ui.hashLoadError });
    }
  };

  const handlePrint = () => {
    if (typeof window === 'undefined') return;
    window.print();
  };

  const applyImportText = (raw: string) => {
    const res = importTournamentJson(raw);
    if (!res.ok) {
      if (res.error === 'empty') {
        setImportStatus({ kind: 'error', text: ui.errorImportEmpty });
      } else if (res.error === 'too-large') {
        setImportStatus({ kind: 'error', text: ui.errorImportTooLarge });
      } else {
        setImportStatus({ kind: 'error', text: ui.errorImportInvalid });
      }
      return;
    }
    setHistory((prev) => commitHistory(prev, res.state));
    setActivePreset(null);
    setSelectedMatchId(null);
    setImportDraft('');
    setImportStatus({
      kind: 'success',
      text: fillTemplate(ui.importSuccess, {
        title: res.state.title || ui.formatSingle,
        count: String(res.state.teams.length),
      }),
    });
  };

  const handleFileImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      setImportDraft(content);
      applyImportText(content);
    } catch {
      setImportStatus({ kind: 'error', text: ui.errorImportInvalid });
    } finally {
      event.target.value = '';
    }
  };

  const exportLabels: ExportLabels = {
    formatSingle: ui.formatSingle,
    formatDouble: ui.formatDouble,
    winnersSection: ui.winnersSection,
    losersSection: ui.losersSection,
    grandFinalLabel: ui.grandFinalLabel,
    grandFinalResetLabel: ui.grandFinalResetLabel,
    roundLabel: (section, round, totalWinners) =>
      getRoundHeading(section, round, totalWinners, state.format, ui),
    byeLabel: ui.byeLabel,
    tbdLabel: ui.tbdLabel,
    championLabel: ui.statChampion,
    runnerUpLabel: ui.statRunnerUp,
    thirdPlaceLabel: ui.statThirdPlace,
    progressLabel: ui.statProgress,
    bestOfPrefix: ui.bestOfPrefix,
    resetNeededNote: ui.resetNeededNote,
    noWinnerYet: ui.statNoWinnerYet,
  };

  const exportOutput = useMemo(() => {
    if (exportTab === 'svg') return buildStandaloneSvg(state, computed, exportLabels);
    if (exportTab === 'text') return formatBracketSummary(state, computed, exportLabels);
    return exportTournamentJson(state);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exportTab, state, computed, ui]);

  const exportFileName =
    exportTab === 'svg'
      ? 'tournament-bracket.svg'
      : exportTab === 'text'
        ? 'tournament-bracket.txt'
        : 'tournament-bracket.json';

  const exportMime =
    exportTab === 'svg'
      ? 'image/svg+xml'
      : exportTab === 'text'
        ? 'text/plain'
        : 'application/json';

  const canUndo = history.past.length > 0;
  const formatWarningVisible = Object.keys(state.results).length > 0;

  return (
    <div className="stack">
      {/* Presets bar */}
      <div className="stack">
        <span className="meta" style={iconLabelStyle}>
          <IconSparkles size={15} aria-hidden />
          {ui.presetsLabel}
        </span>
        <div className="actions" role="group" aria-label={ui.presetsLabel}>
          {PRESET_IDS.map((id) => (
            <button
              key={id}
              type="button"
              className={activePreset === id ? 'btn primary' : 'btn'}
              aria-pressed={activePreset === id}
              onClick={() => handleSelectPreset(id)}
            >
              {getPresetLabel(id, ui)}
            </button>
          ))}
        </div>
      </div>

      {/* Main split controls */}
      <div className="split">
        {/* Setup & Teams column */}
        <div className="stack">
          <div className="panel stack">
            <div className="row">
              <h2 style={iconLabelStyle}>
                <IconAdjustments size={19} aria-hidden />
                {ui.settingsHeading}
              </h2>
              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  disabled={!canUndo}
                  onClick={() => setHistory((prev) => undoHistory(prev))}
                >
                  <IconRefresh size={16} aria-hidden />
                  {ui.undoButton}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={Object.keys(state.results).length === 0}
                  onClick={() => commit((prev) => clearAllResults(prev))}
                >
                  <IconTrash size={16} aria-hidden />
                  {ui.clearResultsButton}
                </button>
              </div>
            </div>

            <label>
              {ui.titleLabel}
              <input
                type="text"
                maxLength={MAX_TITLE_LENGTH}
                placeholder={ui.titlePlaceholder}
                value={state.title}
                onChange={(e) => {
                  const val = e.target.value;
                  commit((prev) => setTitle(prev, val));
                }}
              />
            </label>

            <div className="pair">
              <label>
                {ui.formatLabel}
                <select
                  value={state.format}
                  onChange={(e) => {
                    const fmt: TournamentFormat =
                      e.target.value === 'double' ? 'double' : 'single';
                    commit((prev) => setFormat(prev, fmt));
                    setActivePreset(null);
                    setSelectedMatchId('W1-M1');
                  }}
                >
                  <option value="single">{ui.formatSingle}</option>
                  <option value="double">{ui.formatDouble}</option>
                </select>
              </label>

              <label>
                {ui.bestOfLabel}
                <select
                  value={String(state.bestOf)}
                  onChange={(e) => {
                    const num = Number(e.target.value);
                    const nextBo: BestOfOption =
                      num === 1 || num === 3 || num === 5 || num === 7 ? num : 3;
                    commit((prev) => setBestOf(prev, nextBo));
                  }}
                >
                  {BEST_OF_OPTIONS.map((bo) => (
                    <option key={bo} value={String(bo)}>
                      {ui.bestOfPrefix}
                      {bo}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {formatWarningVisible && (
              <p className="meta" style={iconLabelStyle}>
                <IconInfoCircle size={15} aria-hidden />
                {ui.formatChangeWarning}
              </p>
            )}
          </div>

          <div className="panel stack">
            <div className="row">
              <h2>
                {fillTemplate(ui.teamsHeading, {
                  count: String(state.teams.length),
                  max: String(MAX_TEAMS),
                })}
              </h2>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  commit((prev) => shuffleTeams(prev));
                  setActivePreset(null);
                }}
              >
                <IconArrowsShuffle size={16} aria-hidden />
                {ui.shuffleButton}
              </button>
            </div>

            <p className="meta">
              {fillTemplate(ui.teamsHint, { count: String(state.teams.length) })}
            </p>

            <div className="row" style={{ gap: '0.45rem', flexWrap: 'nowrap' }}>
              <input
                type="text"
                maxLength={MAX_TEAM_NAME_LENGTH}
                placeholder={ui.newTeamPlaceholder}
                aria-label={ui.newTeamPlaceholder}
                value={newTeamName}
                style={{ flex: '1 1 0', minWidth: 0 }}
                onChange={(e) => setNewTeamName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddTeam();
                  }
                }}
              />
              <button
                type="button"
                className="btn primary"
                disabled={state.teams.length >= MAX_TEAMS}
                onClick={handleAddTeam}
              >
                <IconPlus size={16} aria-hidden />
                {ui.addTeamButton}
              </button>
            </div>

            {state.teams.length >= MAX_TEAMS && <p className="meta">{ui.teamLimitMax}</p>}
            {state.teams.length <= MIN_TEAMS && <p className="meta">{ui.teamLimitMin}</p>}

            <div style={teamListStyle}>
              {state.teams.map((team, idx) => (
                <div key={team.id} style={teamRowStyle}>
                  <span style={seedBadgeStyle} dir="ltr">
                    #{idx + 1}
                  </span>
                  <input
                    type="text"
                    maxLength={MAX_TEAM_NAME_LENGTH}
                    aria-label={fillTemplate(ui.teamNameAria, { seed: String(idx + 1) })}
                    value={team.name}
                    style={{ flex: '1 1 0', minWidth: 0, padding: '0.28rem 0.45rem' }}
                    onChange={(e) => {
                      const val = e.target.value;
                      commit((prev) => renameTeam(prev, team.id, val));
                    }}
                  />
                  <button
                    type="button"
                    className="btn"
                    style={compactBtnStyle}
                    aria-label={fillTemplate(ui.moveUpAria, { name: team.name })}
                    disabled={idx === 0}
                    onClick={() => {
                      commit((prev) => moveTeam(prev, idx, -1));
                      setActivePreset(null);
                    }}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="btn"
                    style={compactBtnStyle}
                    aria-label={fillTemplate(ui.moveDownAria, { name: team.name })}
                    disabled={idx === state.teams.length - 1}
                    onClick={() => {
                      commit((prev) => moveTeam(prev, idx, 1));
                      setActivePreset(null);
                    }}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="btn"
                    style={compactBtnStyle}
                    aria-label={fillTemplate(ui.removeTeamAria, { name: team.name })}
                    disabled={state.teams.length <= MIN_TEAMS}
                    onClick={() => {
                      commit((prev) => removeTeam(prev, team.id));
                      setActivePreset(null);
                    }}
                  >
                    <IconX size={15} aria-hidden />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Overview & Match Editor column */}
        <div className="stack">
          <div className="panel stack">
            <h2>{ui.statsHeading}</h2>

            {computed.stats.championName && (
              <div style={championBannerStyle} role="status">
                <IconCheck size={19} aria-hidden />
                <span>
                  {fillTemplate(ui.championBanner, { name: computed.stats.championName })}
                </span>
              </div>
            )}

            {computed.stats.resetTriggered && !computed.stats.championName && (
              <div style={resetBannerStyle} role="status">
                <IconAlertTriangle size={18} aria-hidden />
                <span>{ui.resetActiveBanner}</span>
              </div>
            )}

            <div style={statsGridStyle}>
              <div style={miniCardStyle}>
                <span className="meta">{ui.statBracketSize}</span>
                <strong className="stat" dir="ltr" style={{ fontSize: '1.25rem' }}>
                  {computed.stats.bracketSize}
                </strong>
              </div>
              <div style={miniCardStyle}>
                <span className="meta">{ui.statByes}</span>
                <strong className="stat" dir="ltr" style={{ fontSize: '1.25rem' }}>
                  {computed.stats.byeCount}
                </strong>
              </div>
              <div style={miniCardStyle}>
                <span className="meta">{ui.statProgress}</span>
                <strong className="stat" dir="ltr" style={{ fontSize: '1.25rem' }}>
                  {computed.stats.completedMatches}/{computed.stats.playableMatches}
                </strong>
                <span className="meta" dir="ltr">
                  {formatPct(lang, computed.stats.progressFraction)}
                </span>
              </div>
              <div style={miniCardStyle}>
                <span className="meta">{ui.statRemaining}</span>
                <strong className="stat" dir="ltr" style={{ fontSize: '1.25rem' }}>
                  {computed.stats.remainingMatches}
                </strong>
              </div>
              <div style={miniCardStyle}>
                <span className="meta">{ui.statChampion}</span>
                <strong>{computed.stats.championName ?? ui.statNoWinnerYet}</strong>
              </div>
              <div style={miniCardStyle}>
                <span className="meta">{ui.statRunnerUp}</span>
                <strong>{computed.stats.runnerUpName ?? ui.statNoWinnerYet}</strong>
              </div>
              {state.format === 'double' && (
                <div style={miniCardStyle}>
                  <span className="meta">{ui.statThirdPlace}</span>
                  <strong>{computed.stats.thirdPlaceName ?? ui.statNoWinnerYet}</strong>
                </div>
              )}
            </div>
          </div>

          <div className="panel stack" role="region" aria-label={ui.editorHeading}>
            <div className="row">
              <h2 style={iconLabelStyle}>
                <IconEdit size={18} aria-hidden />
                {ui.editorHeading}
              </h2>
              {selectedMatch && (
                <button
                  type="button"
                  className="btn"
                  style={compactBtnStyle}
                  onClick={() => setSelectedMatchId(null)}
                >
                  {ui.editorClose}
                </button>
              )}
            </div>

            {!selectedMatch ? (
              <p className="meta">{ui.editorEmptyHint}</p>
            ) : (
              <div className="stack">
                <div className="row">
                  <strong dir="ltr">{selectedMatch.shortLabel}</strong>
                  <span className="meta">
                    {getRoundHeading(
                      selectedMatch.section,
                      selectedMatch.round,
                      computed.winnersRounds,
                      state.format,
                      ui,
                    )}{' '}
                    · {getStatusLabel(selectedMatch.status, ui)}
                  </span>
                </div>

                <div className="pair">
                  {([0, 1] as const).map((slotIdx) => {
                    const slot = selectedMatch.slots[slotIdx];
                    const name = formatSlotDisplay(slot, ui.byeLabel, ui.tbdLabel);
                    const isPlayable =
                      selectedMatch.status === 'ready' || selectedMatch.status === 'completed';
                    const isPicked = draftWinnerSlot === slotIdx || slot.isWinner;
                    return (
                      <div key={slotIdx} style={editorTeamBoxStyle(isPicked)}>
                        <div className="row">
                          <strong>{name}</strong>
                          {slot.isWinner && (
                            <span className="meta" style={{ fontWeight: 700 }}>
                              {ui.editorWinnerBadge}
                            </span>
                          )}
                        </div>
                        {isPlayable && (
                          <>
                            <label>
                              {fillTemplate(ui.editorScoreLabel, { name })}
                              <input
                                type="number"
                                dir="ltr"
                                min={0}
                                max={MAX_SCORE}
                                step={1}
                                value={slotIdx === 0 ? draftScoreA : draftScoreB}
                                onChange={(e) => {
                                  if (slotIdx === 0) setDraftScoreA(e.target.value);
                                  else setDraftScoreB(e.target.value);
                                  setMatchError(null);
                                }}
                              />
                            </label>
                            <button
                              type="button"
                              className={isPicked ? 'btn primary' : 'btn'}
                              onClick={() => handleQuickPickWinner(slotIdx)}
                            >
                              <IconCheck size={16} aria-hidden />
                              {ui.editorPickWinner}
                            </button>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>

                {matchError && (
                  <p role="alert" style={iconLabelStyle}>
                    <IconAlertTriangle size={16} aria-hidden />
                    {matchError}
                  </p>
                )}

                {(selectedMatch.status === 'ready' || selectedMatch.status === 'completed') && (
                  <div className="actions">
                    <button
                      type="button"
                      className="btn primary"
                      onClick={() => handleSaveMatch()}
                    >
                      {ui.editorSaveButton}
                    </button>
                    {selectedMatch.status === 'completed' && (
                      <button type="button" className="btn" onClick={handleClearMatch}>
                        {ui.editorClearButton}
                      </button>
                    )}
                  </div>
                )}

                <p className="meta">{ui.editorCascadeNote}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Full-width interactive SVG bracket */}
      <div className="panel stack">
        <div className="row">
          <h2>{ui.bracketHeading}</h2>
          <span className="meta">
            {state.format === 'double' ? ui.formatDouble : ui.formatSingle} · {ui.bestOfPrefix}
            {state.bestOf}
          </span>
        </div>
        <p className="meta">{ui.bracketHint}</p>

        <div style={bracketScrollStyle}>
          <svg
            role="group"
            aria-label={ui.bracketAriaLabel}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            width={layout.width}
            height={layout.height}
            style={{ display: 'block', maxWidth: 'none' }}
          >
            {layout.sectionLabels.map((sec) => (
              <text
                key={sec.section}
                x={sec.x}
                y={sec.y}
                fontSize={13}
                fontWeight={700}
                fill="currentColor"
                fillOpacity={0.88}
              >
                {sec.section === 'winners' ? ui.winnersSection : ui.losersSection}
              </text>
            ))}

            {layout.roundHeaders.map((header) => (
              <text
                key={header.key}
                x={header.x + header.width / 2}
                y={header.y}
                textAnchor="middle"
                fontSize={11}
                fontWeight={600}
                fill="currentColor"
                fillOpacity={0.68}
              >
                {getRoundHeading(
                  header.section,
                  header.round,
                  computed.winnersRounds,
                  state.format,
                  ui,
                )}
              </text>
            ))}

            {layout.connectors.map((edge) => (
              <path
                key={edge.id}
                d={edge.path}
                fill="none"
                stroke={edge.highlighted ? 'var(--accent, #2563eb)' : 'currentColor'}
                strokeOpacity={edge.highlighted ? 0.9 : 0.25}
                strokeWidth={edge.highlighted ? 2.2 : 1.3}
                strokeDasharray={edge.dashed ? '4 3' : undefined}
              />
            ))}

            {layout.nodes.map((node) => {
              const m = node.match;
              const isSelected = selectedMatchId === m.id;
              const isMuted =
                m.status === 'bye' || m.status === 'double-bye' || m.status === 'inactive';
              const slotH = node.height / 2;

              return (
                <g
                  key={node.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`${m.shortLabel}: ${formatSlotDisplay(m.slots[0], ui.byeLabel, ui.tbdLabel)} vs ${formatSlotDisplay(m.slots[1], ui.byeLabel, ui.tbdLabel)} (${getStatusLabel(m.status, ui)})`}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedMatchId(m.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedMatchId(m.id);
                    }
                  }}
                >
                  <rect
                    x={node.x}
                    y={node.y}
                    width={node.width}
                    height={node.height}
                    rx={6}
                    fill="var(--surface, #ffffff)"
                    fillOpacity={isMuted ? 0.55 : 1}
                    stroke={
                      isSelected
                        ? 'var(--accent, #2563eb)'
                        : m.status === 'completed'
                          ? 'var(--accent, #2563eb)'
                          : 'currentColor'
                    }
                    strokeOpacity={isSelected ? 1 : m.status === 'completed' ? 0.65 : 0.28}
                    strokeWidth={isSelected ? 2.4 : 1.2}
                    strokeDasharray={isMuted ? '4 3' : undefined}
                  />
                  <line
                    x1={node.x}
                    y1={node.y + slotH}
                    x2={node.x + node.width}
                    y2={node.y + slotH}
                    stroke="currentColor"
                    strokeOpacity={0.14}
                    strokeWidth={1}
                  />

                  {([0, 1] as const).map((slotIdx) => {
                    const slot = m.slots[slotIdx];
                    const baseY = node.y + slotIdx * slotH;
                    const rawText =
                      m.status === 'inactive'
                        ? slotIdx === 0
                          ? ui.grandFinalResetLabel
                          : ui.resetNeededNote
                        : m.status === 'double-bye'
                          ? ui.doubleByeLabel
                          : formatSlotDisplay(slot, ui.byeLabel, ui.tbdLabel);
                    const label = truncateSvgLabel(rawText, 21);

                    return (
                      <g key={slotIdx}>
                        {slot.isWinner && (
                          <rect
                            x={node.x + 1.5}
                            y={baseY + 1.5}
                            width={node.width - 3}
                            height={slotH - 3}
                            rx={4}
                            fill="var(--accent, #2563eb)"
                            fillOpacity={0.12}
                          />
                        )}
                        <text
                          x={node.x + 8}
                          y={baseY + slotH / 2}
                          dominantBaseline="central"
                          fontSize={11}
                          fontWeight={slot.isWinner ? 700 : 500}
                          fill="currentColor"
                          fillOpacity={slot.isBye || m.status === 'inactive' ? 0.45 : 0.92}
                        >
                          {label}
                        </text>
                        {slot.score !== null && (
                          <text
                            x={node.x + node.width - 10}
                            y={baseY + slotH / 2}
                            textAnchor="end"
                            dominantBaseline="central"
                            fontSize={11}
                            fontWeight={slot.isWinner ? 700 : 600}
                            fill={slot.isWinner ? 'var(--accent, #2563eb)' : 'currentColor'}
                          >
                            {slot.score}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Share & Export + JSON Import */}
      <div className="split">
        <div className="panel stack">
          <div className="row">
            <h2 style={iconLabelStyle}>
              <IconLink size={18} aria-hidden />
              {ui.shareHeading}
            </h2>
            <button type="button" className="btn" onClick={handlePrint}>
              <IconPrinter size={16} aria-hidden />
              {ui.printButton}
            </button>
          </div>

          <p className="meta">{ui.sharePrivacyNote}</p>

          <div className="actions">
            <Copy text={shareHash} common={common} link>
              {ui.copyShareLink}
            </Copy>
            <button type="button" className="btn" onClick={handleSyncHash}>
              <IconLink size={16} aria-hidden />
              {ui.syncHashButton}
            </button>
          </div>

          {shareStatus.kind === 'success' && <p role="status">{shareStatus.text}</p>}
          {shareStatus.kind === 'error' && <p role="alert">{shareStatus.text}</p>}

          <div className="actions" role="group" aria-label={ui.shareHeading}>
            <button
              type="button"
              className={exportTab === 'svg' ? 'btn primary' : 'btn'}
              aria-pressed={exportTab === 'svg'}
              onClick={() => setExportTab('svg')}
            >
              {ui.exportTabSvg}
            </button>
            <button
              type="button"
              className={exportTab === 'text' ? 'btn primary' : 'btn'}
              aria-pressed={exportTab === 'text'}
              onClick={() => setExportTab('text')}
            >
              {ui.exportTabText}
            </button>
            <button
              type="button"
              className={exportTab === 'json' ? 'btn primary' : 'btn'}
              aria-pressed={exportTab === 'json'}
              onClick={() => setExportTab('json')}
            >
              {ui.exportTabJson}
            </button>
          </div>

          <pre className="output" dir="ltr" aria-label={ui.exportPreviewLabel} style={preStyle}>
            {exportOutput}
          </pre>

          <div className="actions">
            <Copy text={exportOutput} common={common} />
            <Download
              common={common}
              text={exportOutput}
              name={exportFileName}
              type={exportMime}
            />
          </div>
        </div>

        <div className="panel stack">
          <h2>{ui.importHeading}</h2>
          <label>
            {ui.importFileLabel}
            <input
              type="file"
              accept=".json,application/json"
              onChange={handleFileImport}
            />
          </label>
          <label>
            {ui.importTextareaLabel}
            <textarea
              rows={5}
              dir="ltr"
              placeholder={ui.importTextareaPlaceholder}
              value={importDraft}
              onChange={(e) => setImportDraft(e.target.value)}
            />
          </label>
          <div className="actions">
            <button
              type="button"
              className="btn primary"
              onClick={() => applyImportText(importDraft)}
            >
              {ui.importButton}
            </button>
          </div>
          {importStatus.kind === 'error' && <p role="alert">{importStatus.text}</p>}
          {importStatus.kind === 'success' && <p role="status">{importStatus.text}</p>}
        </div>
      </div>
    </div>
  );
}
