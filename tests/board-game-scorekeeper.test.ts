import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_IMPORT_BYTES,
  MAX_PLAYERS,
  MAX_ROUNDS,
  MIN_PLAYERS,
  MIN_ROUNDS,
  SCHEMA_FORMAT,
  SCHEMA_VERSION,
  addPlayer,
  addRound,
  adjustCellScore,
  buildRaceChartLayout,
  canUndo,
  clearAllScores,
  commitGameChange,
  computeCumulativeSeries,
  computeGameStats,
  computeStandings,
  createPresetGame,
  createUndoState,
  escapeCsvTextCell,
  exportGameCsv,
  exportGameJson,
  exportGameMarkdown,
  importGameJson,
  removePlayer,
  removeRound,
  renameRound,
  setCellScore,
  undoGameChange,
  type ExportLabels,
  type PresetLabels,
} from '../src/apps/board-game-scorekeeper/scores.ts';

const EN_LABELS: PresetLabels = {
  title: 'Classic Tally',
  playerNames: ['Maya', 'Leo', 'Sam', 'Nina'],
  roundPrefix: 'Round',
  yahtzeeLabels: [
    'Upper section',
    'Upper bonus (+35)',
    '3 / 4 of a kind',
    'Full house',
    'Straights',
    '5 of a kind',
    'Chance',
  ],
  wingspanLabels: [
    'Birds',
    'Bonus cards',
    'Round goals',
    'Eggs',
    'Cached food',
    'Tucked cards',
    'Nectar / other',
  ],
};

const EXPORT_LABELS: ExportLabels = {
  roundColumn: 'Round',
  totalColumn: 'Total',
  rankColumn: 'Rank',
  playerColumn: 'Player',
  gapColumn: 'Gap',
  averageColumn: 'Avg',
  winModeLabel: 'Scoring rule',
  winModeHighest: 'Highest score wins',
  winModeLowest: 'Lowest score wins',
  targetLabel: 'Target',
  leadChangesLabel: 'Lead changes',
  biggestRoundLabel: 'Biggest round',
  mostVolatileLabel: 'Most volatile',
  spreadLabel: 'Score spread',
  tieSuffix: 'T',
  hitTargetMark: '[Target]',
};

describe('board-game-scorekeeper scoring engine', () => {
  it('matches the worked example in Classic preset exactly', () => {
    const game = createPresetGame('classic', EN_LABELS);
    const standings = computeStandings(game);
    const series = computeCumulativeSeries(game);
    const stats = computeGameStats(game, standings, series);

    assert.equal(standings.length, 4);
    assert.deepEqual(
      standings.map((s) => ({
        name: s.name,
        total: s.total,
        rank: s.rank,
        gap: s.gapToLeader,
        tied: s.isTied,
      })),
      [
        { name: 'Maya', total: 54, rank: 1, gap: 0, tied: false },
        { name: 'Leo', total: 51, rank: 2, gap: -3, tied: false },
        { name: 'Nina', total: 48, rank: 3, gap: -6, tied: true },
        { name: 'Sam', total: 48, rank: 3, gap: -6, tied: true },
      ],
    );

    assert.equal(series.length, 4);
    assert.deepEqual(series[0].values, { p1: 12, p2: 8, p3: 15, p4: 10 });
    assert.deepEqual(series[1].values, { p1: 30, p2: 22, p3: 21, p4: 21 });
    assert.deepEqual(series[2].values, { p1: 35, p2: 44, p3: 35, p4: 30 });
    assert.deepEqual(series[3].values, { p1: 54, p2: 51, p3: 48, p4: 48 });

    assert.equal(stats.leadChanges, 3);
    assert.equal(stats.spread, 6);
    assert.equal(stats.combinedTotal, 201);
    assert.equal(stats.biggestRound?.playerName, 'Leo');
    assert.equal(stats.biggestRound?.score, 22);
    assert.equal(stats.mostVolatile?.playerName, 'Leo');
    assert.ok(Math.abs((stats.mostVolatile?.stdDev ?? 0) - 5.9739) < 0.001);
  });

  it('ranks lowest score wins accurately with ties and bust target detection', () => {
    let game = createPresetGame('hearts', EN_LABELS);
    // Maya: 13+2+0+15 = 30, Leo: 4+18+14+5 = 41, Sam: 9+6+12+3 = 30, Nina: 0+0+0+3 = 3
    let standings = computeStandings(game);
    assert.equal(standings[0].name, 'Nina');
    assert.equal(standings[0].total, 3);
    assert.equal(standings[0].rank, 1);
    assert.equal(standings[1].rank, 2);
    assert.equal(standings[1].isTied, true);
    assert.equal(standings[1].gapToLeader, 27);
    assert.equal(standings[2].rank, 2);
    assert.equal(standings[3].name, 'Leo');
    assert.equal(standings[3].rank, 4);
    assert.equal(standings[3].hitTarget, false);

    // Push Leo to 105 (bust >= 100)
    game = setCellScore(game, 'r4', 'p2', 69);
    standings = computeStandings(game);
    const leo = standings.find((s) => s.playerId === 'p2');
    assert.equal(leo?.total, 105);
    assert.equal(leo?.hitTarget, true);
  });

  it('supports undo snapshot stack and ignores no-op commits', () => {
    const base = createPresetGame('classic', EN_LABELS);
    let state = createUndoState(base);
    assert.equal(canUndo(state), false);

    const same = commitGameChange(state, base);
    assert.equal(canUndo(same), false);

    const edited = adjustCellScore(base, 'r1', 'p1', 10);
    state = commitGameChange(state, edited);
    assert.equal(canUndo(state), true);
    assert.equal(state.present.rounds[0].scores.p1, 22);

    const editedAgain = setCellScore(state.present, 'r2', 'p2', 99);
    state = commitGameChange(state, editedAgain);
    assert.equal(state.past.length, 2);

    state = undoGameChange(state);
    assert.equal(state.present.rounds[1].scores.p2, 14);
    assert.equal(state.present.rounds[0].scores.p1, 22);

    state = undoGameChange(state);
    assert.equal(state.present.rounds[0].scores.p1, 12);
    assert.equal(canUndo(state), false);
  });

  it('enforces player/round min and max bounds and quick edits', () => {
    let game = createPresetGame('custom', EN_LABELS);
    for (let i = 0; i < 12; i += 1) {
      game = addPlayer(game, `Extra ${i}`);
    }
    assert.equal(game.players.length, MAX_PLAYERS);

    for (let i = 0; i < 12; i += 1) {
      game = removePlayer(game, game.players[game.players.length - 1].id);
    }
    assert.equal(game.players.length, MIN_PLAYERS);

    for (let i = 0; i < 60; i += 1) {
      game = addRound(game, `R${i}`);
    }
    assert.equal(game.rounds.length, MAX_ROUNDS);

    game = renameRound(game, game.rounds[0].id, 'Opening');
    assert.equal(game.rounds[0].label, 'Opening');

    for (let i = 0; i < 60; i += 1) {
      game = removeRound(game, game.rounds[game.rounds.length - 1].id);
    }
    assert.equal(game.rounds.length, MIN_ROUNDS);

    game = setCellScore(game, game.rounds[0].id, game.players[0].id, 999999);
    assert.equal(game.rounds[0].scores[game.players[0].id], 9999);

    game = clearAllScores(game);
    assert.equal(game.rounds[0].scores[game.players[0].id], 0);
  });

  it('guards CSV exports against formula injection and escapes pipes in Markdown', () => {
    assert.equal(escapeCsvTextCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
    assert.equal(escapeCsvTextCell('+1+1'), "'+1+1");
    assert.equal(escapeCsvTextCell('-5'), "'-5");
    assert.equal(escapeCsvTextCell('@cmd'), "'@cmd");
    assert.equal(escapeCsvTextCell('  =2+2'), "'  =2+2");
    assert.equal(escapeCsvTextCell('A, "B"'), '"A, ""B"""');

    let game = createPresetGame('custom', EN_LABELS);
    game = {
      ...game,
      players: [
        { id: 'p1', name: '=CMD|calc', color: '#2563eb' },
        { id: 'p2', name: 'Normal, Name', color: '#dc2626' },
      ],
      rounds: [{ id: 'r1', label: '+Round|1', scores: { p1: -5, p2: 12 } }],
    };

    const csv = exportGameCsv(game, EXPORT_LABELS);
    assert.ok(csv.includes("'=CMD|calc"));
    assert.ok(csv.includes('"Normal, Name"'));
    assert.ok(csv.includes("'+Round|1,-5,12"));

    const md = exportGameMarkdown(game, EXPORT_LABELS);
    assert.ok(md.includes('=CMD\\|calc'));
    assert.ok(md.includes('+Round\\|1'));
  });

  it('round-trips valid JSON saves and rejects malformed or unsafe payloads', () => {
    const game = createPresetGame('wingspan', EN_LABELS);
    const json = exportGameJson(game);
    const imported = importGameJson(json);
    assert.equal(imported.ok, true);
    if (imported.ok) {
      assert.deepEqual(imported.game, game);
    }

    assert.deepEqual(importGameJson('   '), { ok: false, error: 'empty' });
    assert.deepEqual(importGameJson('x'.repeat(MAX_IMPORT_BYTES + 1)), {
      ok: false,
      error: 'too-large',
    });
    assert.deepEqual(importGameJson('{bad'), { ok: false, error: 'invalid-json' });
    assert.deepEqual(
      importGameJson(JSON.stringify({ format: 'wrong', version: 1, game })),
      { ok: false, error: 'invalid-schema' },
    );
    assert.deepEqual(
      importGameJson(
        JSON.stringify({
          format: SCHEMA_FORMAT,
          version: SCHEMA_VERSION,
          game: { ...game, players: [game.players[0]] },
        }),
      ),
      { ok: false, error: 'invalid-players' },
    );
    assert.deepEqual(
      importGameJson(
        JSON.stringify({
          format: SCHEMA_FORMAT,
          version: SCHEMA_VERSION,
          game: { ...game, rounds: [] },
        }),
      ),
      { ok: false, error: 'invalid-rounds' },
    );
    assert.deepEqual(
      importGameJson(
        JSON.stringify({
          format: SCHEMA_FORMAT,
          version: SCHEMA_VERSION,
          game: {
            ...game,
            rounds: [
              {
                id: 'r1',
                label: 'Bad',
                scores: { p1: 99999, p2: 0, p3: 0, p4: 0 },
              },
            ],
          },
        }),
      ),
      { ok: false, error: 'invalid-score' },
    );
  });

  it('builds finite SVG race chart coordinates including negative zero line', () => {
    let game = createPresetGame('classic', EN_LABELS);
    game = setCellScore(game, 'r1', 'p1', -15);
    const series = computeCumulativeSeries(game);
    const layout = buildRaceChartLayout(series, game.players, 540, 230);

    assert.ok(layout.zeroY !== null);
    assert.equal(layout.series.length, 4);
    for (const s of layout.series) {
      assert.equal(s.points.length, 4);
      for (const pt of s.points) {
        assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y));
      }
    }
  });
});
