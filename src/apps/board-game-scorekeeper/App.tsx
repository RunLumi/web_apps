import { useState, type CSSProperties, type ChangeEvent } from 'react';
import { Copy, Download } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  MAX_CELL_SCORE,
  MAX_NAME_LENGTH,
  MAX_PLAYERS,
  MAX_ROUNDS,
  MAX_ROUND_LABEL_LENGTH,
  MAX_TARGET_SCORE,
  MAX_TITLE_LENGTH,
  MIN_CELL_SCORE,
  MIN_PLAYERS,
  MIN_ROUNDS,
  MIN_TARGET_SCORE,
  PRESET_IDS,
  addPlayer,
  addRound,
  adjustCellScore,
  buildRaceChartLayout,
  canUndo,
  clampTarget,
  clearAllScores,
  commitGameChange,
  computeCumulativeSeries,
  computeGameStats,
  computeStandings,
  createPresetGame,
  createUndoState,
  exportGameCsv,
  exportGameJson,
  exportGameMarkdown,
  formatSigned,
  importGameJson,
  removePlayer,
  removeRound,
  renameRound,
  setCellScore,
  undoGameChange,
  updatePlayer,
  type ExportFormat,
  type ExportLabels,
  type GameConfig,
  type ImportError,
  type PresetId,
  type PresetLabels,
  type UndoState,
} from './scores';

type ActiveCell = {
  roundId: string;
  playerId: string;
};

type ImportStatus =
  | { kind: 'idle' }
  | { kind: 'error'; code: ImportError }
  | { kind: 'success'; title: string; players: number; rounds: number };

const avatarStyle = (color: string): CSSProperties => ({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '1.65rem',
  height: '1.65rem',
  borderRadius: '999px',
  background: color,
  color: '#ffffff',
  fontSize: '0.78rem',
  fontWeight: 700,
  flexShrink: 0,
});

const dotStyle = (color: string): CSSProperties => ({
  display: 'inline-block',
  width: '0.65rem',
  height: '0.65rem',
  borderRadius: '999px',
  background: color,
  flexShrink: 0,
});

const colorPickerStyle: CSSProperties = {
  width: '1.9rem',
  height: '1.9rem',
  padding: '0.1rem',
  borderRadius: '0.35rem',
  border: '1px solid var(--line, currentColor)',
  background: 'transparent',
  cursor: 'pointer',
  flexShrink: 0,
};

const playerRowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.45rem',
  flexWrap: 'nowrap',
};

const badgeStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  padding: '0.08rem 0.45rem',
  borderRadius: '999px',
  border: '1px solid var(--accent, currentColor)',
  fontSize: '0.72rem',
  fontWeight: 600,
  whiteSpace: 'nowrap',
};

const alertBadgeStyle: CSSProperties = {
  ...badgeStyle,
  borderColor: '#dc2626',
  color: '#dc2626',
};

const statsGridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(118px, 1fr))',
  gap: '0.6rem',
};

const miniCardStyle: CSSProperties = {
  padding: '0.55rem 0.7rem',
  borderRadius: '0.5rem',
  border: '1px solid var(--line, currentColor)',
  display: 'flex',
  flexDirection: 'column',
  gap: '0.15rem',
};

const keypadGridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(3.2rem, 1fr))',
  gap: '0.4rem',
};

const legendStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '0.5rem 0.9rem',
  fontSize: '0.82rem',
};

const legendItemStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '0.35rem',
};

const cellButtonStyle = (active: boolean): CSSProperties => ({
  width: '100%',
  minWidth: '3.4rem',
  padding: '0.32rem 0.4rem',
  borderRadius: '0.35rem',
  border: active ? '2px solid var(--accent, currentColor)' : '1px solid var(--line, currentColor)',
  background: active
    ? 'color-mix(in srgb, var(--accent, currentColor) 14%, transparent)'
    : 'transparent',
  color: 'inherit',
  font: 'inherit',
  fontVariantNumeric: 'tabular-nums',
  fontWeight: active ? 700 : 500,
  textAlign: 'center',
  cursor: 'pointer',
});

const preStyle: CSSProperties = {
  margin: 0,
  whiteSpace: 'pre-wrap',
  overflowX: 'auto',
  fontSize: '0.8rem',
  lineHeight: 1.45,
  maxHeight: '15rem',
};

const roundInputStyle: CSSProperties = {
  minWidth: '7.2rem',
  width: '100%',
  padding: '0.28rem 0.4rem',
};

const checkRowStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '0.45rem',
  cursor: 'pointer',
};

const QUICK_DELTAS: readonly number[] = [-10, -5, -1, 1, 5, 10];

function fillTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
}

function formatDecimal(value: number, lang: AppProps['lang']): string {
  return new Intl.NumberFormat(lang, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function getInitialLetter(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '?';
  return trimmed.slice(0, 1).toUpperCase();
}

function getPresetLabel(id: PresetId, ui: Record<string, string>): string {
  if (id === 'classic') return ui.presetClassic;
  if (id === 'hearts') return ui.presetHearts;
  if (id === 'yahtzee') return ui.presetYahtzee;
  if (id === 'wingspan') return ui.presetWingspan;
  if (id === 'rummy') return ui.presetRummy;
  return ui.presetCustom;
}

function buildPresetLabels(id: PresetId, ui: Record<string, string>): PresetLabels {
  return {
    title: getPresetLabel(id, ui),
    playerNames: [
      ui.defaultPlayer1,
      ui.defaultPlayer2,
      ui.defaultPlayer3,
      ui.defaultPlayer4,
    ],
    roundPrefix: ui.roundPrefix,
    yahtzeeLabels: [
      ui.yahtzeeLabel1,
      ui.yahtzeeLabel2,
      ui.yahtzeeLabel3,
      ui.yahtzeeLabel4,
      ui.yahtzeeLabel5,
      ui.yahtzeeLabel6,
      ui.yahtzeeLabel7,
    ],
    wingspanLabels: [
      ui.wingspanLabel1,
      ui.wingspanLabel2,
      ui.wingspanLabel3,
      ui.wingspanLabel4,
      ui.wingspanLabel5,
      ui.wingspanLabel6,
      ui.wingspanLabel7,
    ],
  };
}

function getImportErrorMessage(code: ImportError, ui: Record<string, string>): string {
  if (code === 'empty') return ui.errorImportEmpty;
  if (code === 'too-large') return ui.errorImportTooLarge;
  if (code === 'invalid-json') return ui.errorImportJson;
  if (code === 'invalid-schema') return ui.errorImportSchema;
  if (code === 'invalid-players') return ui.errorImportPlayers;
  if (code === 'invalid-rounds') return ui.errorImportRounds;
  return ui.errorImportScore;
}

export default function App({ lang, ui, common }: AppProps) {
  const [history, setHistory] = useState<UndoState>(() =>
    createUndoState(createPresetGame('classic', buildPresetLabels('classic', ui))),
  );
  const [activeCell, setActiveCell] = useState<ActiveCell | null>(null);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('markdown');
  const [importDraft, setImportDraft] = useState<string>('');
  const [importStatus, setImportStatus] = useState<ImportStatus>({ kind: 'idle' });

  const game = history.present;
  const standings = computeStandings(game);
  const series = computeCumulativeSeries(game);
  const stats = computeGameStats(game, standings, series);
  const chart = buildRaceChartLayout(series, game.players, 540, 230);
  const undoAvailable = canUndo(history);

  const commit = (updater: (prev: GameConfig) => GameConfig) => {
    setHistory((prev) => commitGameChange(prev, updater(prev.present)));
  };

  const handleSelectPreset = (id: PresetId) => {
    setHistory((prev) =>
      commitGameChange(prev, createPresetGame(id, buildPresetLabels(id, ui))),
    );
    setActiveCell(null);
    setImportStatus({ kind: 'idle' });
  };

  const handleUndo = () => {
    setHistory((prev) => undoGameChange(prev));
  };

  const handleAddPlayer = () => {
    if (game.players.length >= MAX_PLAYERS) return;
    const nextNum = game.players.length + 1;
    commit((prev) => addPlayer(prev, `${ui.defaultPlayerPrefix} ${nextNum}`));
  };

  const handleRemovePlayer = (playerId: string) => {
    if (game.players.length <= MIN_PLAYERS) return;
    commit((prev) => removePlayer(prev, playerId));
    if (activeCell?.playerId === playerId) setActiveCell(null);
  };

  const handleAddRound = () => {
    if (game.rounds.length >= MAX_ROUNDS) return;
    const nextNum = game.rounds.length + 1;
    commit((prev) => addRound(prev, `${ui.roundPrefix} ${nextNum}`));
  };

  const handleRemoveRound = (roundId: string) => {
    if (game.rounds.length <= MIN_ROUNDS) return;
    commit((prev) => removeRound(prev, roundId));
    if (activeCell?.roundId === roundId) setActiveCell(null);
  };

  const activeRoundIndex = activeCell
    ? game.rounds.findIndex((r) => r.id === activeCell.roundId)
    : -1;
  const activePlayerIndex = activeCell
    ? game.players.findIndex((p) => p.id === activeCell.playerId)
    : -1;
  const validActiveCell =
    activeCell && activeRoundIndex >= 0 && activePlayerIndex >= 0 ? activeCell : null;
  const activeRound = validActiveCell ? game.rounds[activeRoundIndex] : null;
  const activePlayer = validActiveCell ? game.players[activePlayerIndex] : null;
  const activeValue =
    validActiveCell && activeRound ? (activeRound.scores[validActiveCell.playerId] ?? 0) : 0;

  const moveActivePlayer = (step: number) => {
    if (!validActiveCell) return;
    const nextIdx = (activePlayerIndex + step + game.players.length) % game.players.length;
    setActiveCell({
      roundId: validActiveCell.roundId,
      playerId: game.players[nextIdx].id,
    });
  };

  const moveActiveNextRound = () => {
    if (!validActiveCell) return;
    const nextIdx = (activeRoundIndex + 1) % game.rounds.length;
    setActiveCell({
      roundId: game.rounds[nextIdx].id,
      playerId: validActiveCell.playerId,
    });
  };

  const applyImportRaw = (raw: string) => {
    const result = importGameJson(raw);
    if (!result.ok) {
      setImportStatus({ kind: 'error', code: result.error });
      return;
    }
    setHistory((prev) => commitGameChange(prev, result.game));
    setActiveCell(null);
    setImportDraft('');
    setImportStatus({
      kind: 'success',
      title: result.game.title || ui.presetCustom,
      players: result.game.players.length,
      rounds: result.game.rounds.length,
    });
  };

  const handleFileImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setImportDraft(text);
      applyImportRaw(text);
    } catch {
      setImportStatus({ kind: 'error', code: 'invalid-json' });
    } finally {
      event.target.value = '';
    }
  };

  const exportLabels: ExportLabels = {
    roundColumn: ui.colRound,
    totalColumn: ui.colTotal,
    rankColumn: ui.colRank,
    playerColumn: ui.colPlayer,
    gapColumn: ui.colGap,
    averageColumn: ui.colAvg,
    winModeLabel: ui.winModeLabel,
    winModeHighest: ui.winModeHighest,
    winModeLowest: ui.winModeLowest,
    targetLabel: ui.targetScoreLabel,
    leadChangesLabel: ui.statLeadChanges,
    biggestRoundLabel: ui.statBiggestRound,
    mostVolatileLabel: ui.statMostVolatile,
    spreadLabel: ui.statSpread,
    tieSuffix: ui.tieBadge,
    hitTargetMark:
      game.winMode === 'lowest' ? `[${ui.targetBustBadge}]` : `[${ui.targetHitBadge}]`,
  };

  const exportOutput =
    exportFormat === 'markdown'
      ? exportGameMarkdown(game, exportLabels)
      : exportFormat === 'csv'
        ? exportGameCsv(game, exportLabels)
        : exportGameJson(game);

  const exportFileName =
    exportFormat === 'markdown'
      ? 'board-game-scores.md'
      : exportFormat === 'csv'
        ? 'board-game-scores.csv'
        : 'board-game-scores.json';

  const exportMime =
    exportFormat === 'markdown'
      ? 'text/markdown'
      : exportFormat === 'csv'
        ? 'text/csv'
        : 'application/json';

  const targetHitPlayers = standings.filter((s) => s.hitTarget);
  const totalMap = new Map<string, number>();
  const leaderMap = new Map<string, boolean>();
  for (const s of standings) {
    totalMap.set(s.playerId, s.total);
    leaderMap.set(s.playerId, s.isLeader);
  }

  return (
    <div className="split">
      <div className="stack">
        <div className="stack">
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions" role="group" aria-label={ui.presetsLabel}>
            {PRESET_IDS.map((id) => (
              <button
                key={id}
                type="button"
                className={game.presetId === id ? 'btn primary' : 'btn'}
                aria-pressed={game.presetId === id}
                onClick={() => handleSelectPreset(id)}
              >
                {getPresetLabel(id, ui)}
              </button>
            ))}
          </div>
        </div>

        <div className="panel stack">
          <div className="row">
            <h2>{ui.settingsHeading}</h2>
            <div className="actions">
              <button
                type="button"
                className="btn"
                disabled={!undoAvailable}
                onClick={handleUndo}
              >
                {ui.undoButton}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => commit((prev) => clearAllScores(prev))}
              >
                {ui.clearScoresButton}
              </button>
            </div>
          </div>

          <div className="pair">
            <label>
              {ui.gameTitleLabel}
              <input
                type="text"
                maxLength={MAX_TITLE_LENGTH}
                placeholder={ui.gameTitlePlaceholder}
                value={game.title}
                onChange={(e) => {
                  const val = e.target.value;
                  commit((prev) => ({ ...prev, title: val }));
                }}
              />
            </label>
            <label>
              {ui.winModeLabel}
              <select
                value={game.winMode}
                onChange={(e) => {
                  const mode = e.target.value === 'lowest' ? 'lowest' : 'highest';
                  commit((prev) => ({ ...prev, winMode: mode }));
                }}
              >
                <option value="highest">{ui.winModeHighest}</option>
                <option value="lowest">{ui.winModeLowest}</option>
              </select>
            </label>
          </div>

          <div className="pair">
            <label style={checkRowStyle}>
              <input
                type="checkbox"
                checked={game.targetEnabled}
                onChange={(e) => {
                  const checked = e.target.checked;
                  commit((prev) => ({ ...prev, targetEnabled: checked }));
                }}
              />
              <span>{ui.targetToggleLabel}</span>
            </label>
            {game.targetEnabled && (
              <label>
                {ui.targetScoreLabel}
                <input
                  type="number"
                  dir="ltr"
                  min={MIN_TARGET_SCORE}
                  max={MAX_TARGET_SCORE}
                  step={1}
                  value={game.targetScore}
                  onChange={(e) => {
                    const nextVal = clampTarget(Number(e.target.value));
                    commit((prev) => ({ ...prev, targetScore: nextVal }));
                  }}
                />
              </label>
            )}
          </div>
        </div>

        <div className="panel stack">
          <div className="row">
            <h2>
              {fillTemplate(ui.playersHeading, {
                count: String(game.players.length),
                max: String(MAX_PLAYERS),
              })}
            </h2>
            <button
              type="button"
              className="btn"
              disabled={game.players.length >= MAX_PLAYERS}
              onClick={handleAddPlayer}
            >
              + {ui.addPlayerButton}
            </button>
          </div>
          {game.players.length >= MAX_PLAYERS && (
            <p className="meta">{ui.playerLimitReached}</p>
          )}
          <div className="pair">
            {game.players.map((p) => (
              <div key={p.id} style={playerRowStyle}>
                <span style={avatarStyle(p.color)} aria-hidden="true">
                  {getInitialLetter(p.name)}
                </span>
                <input
                  type="color"
                  aria-label={fillTemplate(ui.playerColorLabel, { name: p.name || p.id })}
                  style={colorPickerStyle}
                  value={p.color}
                  onChange={(e) => {
                    const color = e.target.value;
                    commit((prev) => updatePlayer(prev, p.id, { color }));
                  }}
                />
                <input
                  type="text"
                  aria-label={ui.playerNameLabel}
                  maxLength={MAX_NAME_LENGTH}
                  value={p.name}
                  style={{ flex: '1 1 0', minWidth: 0 }}
                  onChange={(e) => {
                    const name = e.target.value;
                    commit((prev) => updatePlayer(prev, p.id, { name }));
                  }}
                />
                <button
                  type="button"
                  className="btn"
                  aria-label={fillTemplate(ui.removePlayerLabel, { name: p.name || p.id })}
                  disabled={game.players.length <= MIN_PLAYERS}
                  style={{ padding: '0.25rem 0.55rem', flexShrink: 0 }}
                  onClick={() => handleRemovePlayer(p.id)}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="stack">
          <div className="row">
            <h2>{ui.matrixHeading}</h2>
            <button
              type="button"
              className="btn primary"
              disabled={game.rounds.length >= MAX_ROUNDS}
              onClick={handleAddRound}
            >
              + {ui.addRoundButton}
            </button>
          </div>
          <p className="meta">{ui.matrixHint}</p>
          {game.rounds.length >= MAX_ROUNDS && (
            <p className="meta">{ui.roundLimitReached}</p>
          )}

          {validActiveCell && activeRound && activePlayer && (
            <div className="panel stack" role="region" aria-label={ui.keypadHeading}>
              <div className="row">
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                  <span style={dotStyle(activePlayer.color)} aria-hidden="true" />
                  <strong>{activePlayer.name || activePlayer.id}</strong>
                  <span className="meta">· {activeRound.label}</span>
                </div>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setActiveCell(null)}
                >
                  {ui.keypadClose}
                </button>
              </div>

              <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
                <label style={{ flex: '1 1 8rem' }}>
                  {ui.keypadValueLabel}
                  <input
                    type="number"
                    dir="ltr"
                    min={MIN_CELL_SCORE}
                    max={MAX_CELL_SCORE}
                    step={1}
                    value={activeValue}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      commit((prev) =>
                        setCellScore(prev, validActiveCell.roundId, validActiveCell.playerId, val),
                      );
                    }}
                  />
                </label>
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    commit((prev) =>
                      setCellScore(prev, validActiveCell.roundId, validActiveCell.playerId, 0),
                    )
                  }
                >
                  {ui.keypadClear}
                </button>
              </div>

              <div style={keypadGridStyle} dir="ltr">
                {QUICK_DELTAS.map((delta) => (
                  <button
                    key={delta}
                    type="button"
                    className={delta > 0 ? 'btn primary' : 'btn'}
                    onClick={() =>
                      commit((prev) =>
                        adjustCellScore(
                          prev,
                          validActiveCell.roundId,
                          validActiveCell.playerId,
                          delta,
                        ),
                      )
                    }
                  >
                    {formatSigned(delta)}
                  </button>
                ))}
              </div>

              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  onClick={() => moveActivePlayer(-1)}
                >
                  {ui.keypadPrevPlayer}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => moveActivePlayer(1)}
                >
                  {ui.keypadNextPlayer}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={moveActiveNextRound}
                >
                  {ui.keypadNextRound}
                </button>
              </div>
            </div>
          )}

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">{ui.colRound}</th>
                  {game.players.map((p) => (
                    <th key={p.id} scope="col">
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                        }}
                      >
                        <span style={dotStyle(p.color)} aria-hidden="true" />
                        <span>{p.name || p.id}</span>
                      </span>
                    </th>
                  ))}
                  <th scope="col">{ui.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {game.rounds.map((round) => (
                  <tr key={round.id}>
                    <td>
                      <input
                        type="text"
                        aria-label={fillTemplate(ui.renameRoundAria, { round: round.label })}
                        maxLength={MAX_ROUND_LABEL_LENGTH}
                        style={roundInputStyle}
                        value={round.label}
                        onChange={(e) => {
                          const label = e.target.value;
                          commit((prev) => renameRound(prev, round.id, label));
                        }}
                      />
                    </td>
                    {game.players.map((p) => {
                      const isActive =
                        validActiveCell?.roundId === round.id &&
                        validActiveCell?.playerId === p.id;
                      const val = round.scores[p.id] ?? 0;
                      return (
                        <td key={p.id} dir="ltr">
                          <button
                            type="button"
                            style={cellButtonStyle(isActive)}
                            aria-pressed={isActive}
                            aria-label={fillTemplate(ui.cellAria, {
                              player: p.name || p.id,
                              round: round.label,
                            })}
                            onClick={() =>
                              setActiveCell({ roundId: round.id, playerId: p.id })
                            }
                          >
                            {val}
                          </button>
                        </td>
                      );
                    })}
                    <td>
                      <button
                        type="button"
                        className="btn"
                        aria-label={fillTemplate(ui.removeRoundAria, { round: round.label })}
                        disabled={game.rounds.length <= MIN_ROUNDS}
                        style={{ padding: '0.2rem 0.5rem' }}
                        onClick={() => handleRemoveRound(round.id)}
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">{ui.colTotal}</th>
                  {game.players.map((p) => (
                    <td key={p.id} dir="ltr">
                      <strong
                        style={{
                          color: leaderMap.get(p.id) ? p.color : undefined,
                        }}
                      >
                        {totalMap.get(p.id) ?? 0}
                      </strong>
                    </td>
                  ))}
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>

      <div className="stack">
        <div className="panel stack">
          <div className="row">
            <h2>{ui.leaderboardHeading}</h2>
            <span className="meta">
              {game.winMode === 'highest' ? ui.winModeHighest : ui.winModeLowest}
            </span>
          </div>

          {game.targetEnabled && targetHitPlayers.length > 0 && (
            <p role="alert">
              {fillTemplate(ui.targetAlertMessage, {
                count: String(targetHitPlayers.length),
                target: String(game.targetScore),
                names: targetHitPlayers.map((p) => p.name).join(', '),
              })}
            </p>
          )}

          <div className="table-scroll" aria-live="polite">
            <table>
              <thead>
                <tr>
                  <th scope="col">{ui.colRank}</th>
                  <th scope="col">{ui.colPlayer}</th>
                  <th scope="col">{ui.colTotal}</th>
                  <th scope="col">{ui.colGap}</th>
                  <th scope="col">{ui.colAvg}</th>
                  <th scope="col">{ui.colRange}</th>
                </tr>
              </thead>
              <tbody>
                {standings.map((s) => (
                  <tr key={s.playerId}>
                    <td dir="ltr">
                      <strong>
                        #{s.rank}
                        {s.isTied ? ui.tieBadge : ''}
                      </strong>
                    </td>
                    <td>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          flexWrap: 'wrap',
                        }}
                      >
                        <span style={dotStyle(s.color)} aria-hidden="true" />
                        <strong>{s.name}</strong>
                        {s.isLeader && <span style={badgeStyle}>{ui.leaderBadge}</span>}
                        {s.hitTarget && (
                          <span style={game.winMode === 'lowest' ? alertBadgeStyle : badgeStyle}>
                            {game.winMode === 'lowest' ? ui.targetBustBadge : ui.targetHitBadge}
                          </span>
                        )}
                      </div>
                    </td>
                    <td dir="ltr">
                      <strong className="stat" style={{ fontSize: '1.1rem' }}>
                        {s.total}
                      </strong>
                    </td>
                    <td dir="ltr">{s.gapToLeader === 0 ? '—' : formatSigned(s.gapToLeader)}</td>
                    <td dir="ltr">{formatDecimal(s.roundAverage, lang)}</td>
                    <td dir="ltr">
                      {s.bestRound} / {s.worstRound}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="panel stack">
          <h3>{ui.statsHeading}</h3>
          <div style={statsGridStyle}>
            <div style={miniCardStyle}>
              <span className="meta">{ui.statLeadChanges}</span>
              <strong dir="ltr">{stats.leadChanges}</strong>
            </div>
            <div style={miniCardStyle}>
              <span className="meta">{ui.statSpread}</span>
              <strong dir="ltr">{stats.spread}</strong>
            </div>
            <div style={miniCardStyle}>
              <span className="meta">{ui.statCombined}</span>
              <strong dir="ltr">{stats.combinedTotal}</strong>
            </div>
            <div style={miniCardStyle}>
              <span className="meta">{ui.statBiggestRound}</span>
              <strong>
                {stats.biggestRound
                  ? `${stats.biggestRound.playerName}: ${stats.biggestRound.score}`
                  : '—'}
              </strong>
              {stats.biggestRound && (
                <span className="meta">{stats.biggestRound.roundLabel}</span>
              )}
            </div>
            <div style={miniCardStyle}>
              <span className="meta">{ui.statMostVolatile}</span>
              <strong>{stats.mostVolatile ? stats.mostVolatile.playerName : '—'}</strong>
              {stats.mostVolatile && (
                <span className="meta" dir="ltr">
                  {ui.statStdDevUnit} {formatDecimal(stats.mostVolatile.stdDev, lang)}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="panel stack">
          <h3>{ui.chartHeading}</h3>
          <svg
            role="img"
            aria-label={ui.chartAriaLabel}
            viewBox={`0 0 ${chart.width} ${chart.height}`}
            width="100%"
            style={{ height: 'auto', display: 'block', maxWidth: '100%' }}
          >
            {chart.ticks.map((tick) => (
              <g key={tick.value}>
                <line
                  x1={chart.plotLeft}
                  y1={tick.y}
                  x2={chart.plotRight}
                  y2={tick.y}
                  stroke="currentColor"
                  strokeOpacity={0.14}
                  strokeWidth={1}
                />
                <text
                  x={chart.plotLeft - 6}
                  y={tick.y}
                  textAnchor="end"
                  dominantBaseline="central"
                  fontSize={10}
                  fill="currentColor"
                  fillOpacity={0.72}
                >
                  {tick.value}
                </text>
              </g>
            ))}

            {chart.zeroY !== null && (
              <g>
                <line
                  x1={chart.plotLeft}
                  y1={chart.zeroY}
                  x2={chart.plotRight}
                  y2={chart.zeroY}
                  stroke="currentColor"
                  strokeOpacity={0.45}
                  strokeDasharray="4 3"
                  strokeWidth={1.2}
                />
                <text
                  x={chart.plotRight}
                  y={chart.zeroY - 4}
                  textAnchor="end"
                  fontSize={9}
                  fill="currentColor"
                  fillOpacity={0.65}
                >
                  {ui.chartZeroLine}
                </text>
              </g>
            )}

            {game.targetEnabled &&
              game.targetScore >= chart.minY &&
              game.targetScore <= chart.maxY && (
                <line
                  x1={chart.plotLeft}
                  y1={
                    chart.plotBottom -
                    ((game.targetScore - chart.minY) / Math.max(1, chart.maxY - chart.minY)) *
                      (chart.plotBottom - chart.plotTop)
                  }
                  x2={chart.plotRight}
                  y2={
                    chart.plotBottom -
                    ((game.targetScore - chart.minY) / Math.max(1, chart.maxY - chart.minY)) *
                      (chart.plotBottom - chart.plotTop)
                  }
                  stroke="#dc2626"
                  strokeDasharray="5 3"
                  strokeWidth={1.4}
                />
              )}

            {chart.xLabels.map((lbl) => (
              <text
                key={`${lbl.roundIndex}-${lbl.label}`}
                x={lbl.x}
                y={chart.height - 10}
                textAnchor="middle"
                fontSize={10}
                fill="currentColor"
                fillOpacity={0.75}
              >
                {lbl.label}
              </text>
            ))}

            {chart.series.map((s) => (
              <g key={s.playerId}>
                {s.points.length > 1 && (
                  <polyline
                    points={s.polyline}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={2.4}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                )}
                {s.points.map((pt) => (
                  <circle
                    key={`${s.playerId}-${pt.roundId}`}
                    cx={pt.x}
                    cy={pt.y}
                    r={3.6}
                    fill={s.color}
                  />
                ))}
              </g>
            ))}
          </svg>
          <div style={legendStyle}>
            {chart.series.map((s) => (
              <span key={s.playerId} style={legendItemStyle}>
                <span style={dotStyle(s.color)} aria-hidden="true" />
                <span>{s.name}</span>
              </span>
            ))}
          </div>
        </div>

        <div className="panel stack">
          <div className="row">
            <h3>{ui.exportHeading}</h3>
            <div className="actions" role="group" aria-label={ui.exportHeading}>
              <button
                type="button"
                className={exportFormat === 'markdown' ? 'btn primary' : 'btn'}
                aria-pressed={exportFormat === 'markdown'}
                onClick={() => setExportFormat('markdown')}
              >
                {ui.exportMarkdown}
              </button>
              <button
                type="button"
                className={exportFormat === 'csv' ? 'btn primary' : 'btn'}
                aria-pressed={exportFormat === 'csv'}
                onClick={() => setExportFormat('csv')}
              >
                {ui.exportCsv}
              </button>
              <button
                type="button"
                className={exportFormat === 'json' ? 'btn primary' : 'btn'}
                aria-pressed={exportFormat === 'json'}
                onClick={() => setExportFormat('json')}
              >
                {ui.exportJson}
              </button>
            </div>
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
          <h3>{ui.importHeading}</h3>
          <p className="meta">{ui.importPrivacyNote}</p>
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
              rows={3}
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
              onClick={() => applyImportRaw(importDraft)}
            >
              {ui.importButton}
            </button>
          </div>
          {importStatus.kind === 'error' && (
            <p role="alert">{getImportErrorMessage(importStatus.code, ui)}</p>
          )}
          {importStatus.kind === 'success' && (
            <p role="status">
              {fillTemplate(ui.importSuccess, {
                title: importStatus.title,
                players: String(importStatus.players),
                rounds: String(importStatus.rounds),
              })}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
