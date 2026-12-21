import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  HASH_PREFIX,
  MAX_HISTORY,
  MAX_TEAMS,
  MIN_TEAMS,
  addTeam,
  buildSeedOrder,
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
  importTournamentJson,
  moveTeam,
  nextPowerOfTwo,
  removeTeam,
  renameTeam,
  setFormat,
  setMatchResult,
  shuffleTeams,
  undoHistory,
  type ExportLabels,
  type TournamentState,
} from '../src/apps/tournament-bracket-maker/bracket.ts';

function makeTeams(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: `t${i + 1}`,
    name: `Team ${i + 1}`,
    seed: i + 1,
  }));
}

function makeLabels(): ExportLabels {
  return {
    formatSingle: 'Single elimination',
    formatDouble: 'Double elimination',
    winnersSection: 'Winners bracket',
    losersSection: 'Losers bracket',
    grandFinalLabel: 'Grand final',
    grandFinalResetLabel: 'Grand final reset',
    roundLabel: (section, round) => `${section}-${round}`,
    byeLabel: 'BYE',
    tbdLabel: 'TBD',
    championLabel: 'Champion',
    runnerUpLabel: 'Runner-up',
    thirdPlaceLabel: '3rd place',
    progressLabel: 'Progress',
    bestOfPrefix: 'Bo',
    resetNeededNote: 'If Losers wins GF1',
    noWinnerYet: 'TBD',
  };
}

function playToCompletion(initial: TournamentState, pickSlot: 0 | 1 = 0): TournamentState {
  let state = initial;
  for (let step = 0; step < 200; step++) {
    const computed = computeTournament(state);
    const ready = computed.matches.find((m) => m.status === 'ready');
    if (!ready) return state;
    const scoreA = pickSlot === 0 ? 2 : 0;
    const scoreB = pickSlot === 1 ? 2 : 0;
    const res = setMatchResult(state, ready.id, scoreA, scoreB, null);
    assert.equal(res.ok, true, `Failed to record ${ready.id}`);
    state = res.state;
  }
  assert.fail('Tournament did not finish within 200 steps');
}

describe('Seeding & power-of-two helpers', () => {
  it('computes nextPowerOfTwo correctly', () => {
    assert.equal(nextPowerOfTwo(3), 4);
    assert.equal(nextPowerOfTwo(4), 4);
    assert.equal(nextPowerOfTwo(5), 8);
    assert.equal(nextPowerOfTwo(8), 8);
    assert.equal(nextPowerOfTwo(12), 16);
    assert.equal(nextPowerOfTwo(17), 32);
    assert.equal(nextPowerOfTwo(32), 32);
  });

  it('produces standard balanced tournament seeding', () => {
    assert.deepEqual(buildSeedOrder(2), [1, 2]);
    assert.deepEqual(buildSeedOrder(4), [1, 4, 2, 3]);
    assert.deepEqual(buildSeedOrder(8), [1, 8, 4, 5, 2, 7, 3, 6]);
    assert.deepEqual(buildSeedOrder(16), [
      1, 16, 8, 9, 4, 13, 5, 12, 2, 15, 7, 10, 3, 14, 6, 11,
    ]);
  });
});

describe('Worked example: 8-Team Esports Cup (Double Elimination)', () => {
  it('matches every exact matchup, score, and progress statistic in locales', () => {
    const state = createPresetState('esports-8', {
      title: 'Apex Esports Cup',
      teams: [
        'Apex Wolves',
        'Nova Pulse',
        'Ironclad',
        'Skyforge',
        'Velvet Byte',
        'Rift Hawks',
        'Neon Drift',
        'Solar Crest',
      ],
    });
    const computed = computeTournament(state);

    assert.equal(computed.bracketSize, 8);
    assert.equal(computed.winnersRounds, 3);
    assert.equal(computed.losersRounds, 4);
    assert.equal(computed.stats.byeCount, 0);
    assert.equal(computed.stats.playableMatches, 14);
    assert.equal(computed.stats.completedMatches, 4);
    assert.equal(computed.stats.remainingMatches, 10);
    assert.equal(Math.round(computed.stats.progressFraction * 100), 29);

    // Winners Semifinals
    assert.equal(computed.matchMap['W2-M1'].slots[0].name, 'Apex Wolves');
    assert.equal(computed.matchMap['W2-M1'].slots[1].name, 'Velvet Byte');
    assert.equal(computed.matchMap['W2-M2'].slots[0].name, 'Nova Pulse');
    assert.equal(computed.matchMap['W2-M2'].slots[1].name, 'Ironclad');

    // Losers Round 1
    assert.equal(computed.matchMap['L1-M1'].slots[0].name, 'Solar Crest');
    assert.equal(computed.matchMap['L1-M1'].slots[1].name, 'Skyforge');
    assert.equal(computed.matchMap['L1-M2'].slots[0].name, 'Neon Drift');
    assert.equal(computed.matchMap['L1-M2'].slots[1].name, 'Rift Hawks');
  });
});

describe('Single & Double Elimination invariants (3..32 teams)', () => {
  it('plays every single-elimination bracket from 3 to 32 teams to a single champion', () => {
    for (let count = MIN_TEAMS; count <= MAX_TEAMS; count++) {
      const base: TournamentState = {
        title: `SE-${count}`,
        format: 'single',
        bestOf: 3,
        teams: makeTeams(count),
        results: {},
      };
      const done = playToCompletion(base, 0);
      const computed = computeTournament(done);
      assert.equal(computed.stats.completedMatches, count - 1, `SE-${count} matches played`);
      assert.equal(computed.stats.playableMatches, count - 1, `SE-${count} playable matches`);
      assert.equal(computed.stats.championName, 'Team 1', `SE-${count} top seed wins`);
      assert.ok(computed.stats.runnerUpName !== null);
    }
  });

  it('plays every double-elimination bracket from 3 to 32 teams to a champion', () => {
    for (let count = MIN_TEAMS; count <= MAX_TEAMS; count++) {
      const base: TournamentState = {
        title: `DE-${count}`,
        format: 'double',
        bestOf: 3,
        teams: makeTeams(count),
        results: {},
      };
      const done = playToCompletion(base, 0);
      const computed = computeTournament(done);
      assert.equal(computed.stats.completedMatches, computed.stats.playableMatches);
      assert.equal(computed.stats.resetTriggered, false);
      assert.equal(computed.stats.championName, 'Team 1', `DE-${count} top seed wins GF1`);
      assert.equal(computed.stats.playableMatches, 2 * count - 2, `DE-${count} match count without reset`);
      assert.ok(computed.stats.runnerUpName !== null);
      assert.ok(computed.stats.thirdPlaceName !== null);
    }
  });

  it('allocates Round 1 BYEs strictly to the top seeds for 12-player and 6-team presets', () => {
    const pp12: TournamentState = {
      title: 'Ping Pong 12',
      format: 'single',
      bestOf: 5,
      teams: makeTeams(12),
      results: {},
    };
    const comp12 = computeTournament(pp12);
    assert.equal(comp12.bracketSize, 16);
    assert.equal(comp12.stats.byeCount, 4);
    const byeWinners12 = comp12.matches
      .filter((m) => m.section === 'winners' && m.round === 1 && m.status === 'bye')
      .map((m) => m.winnerId);
    assert.deepEqual(new Set(byeWinners12), new Set(['t1', 't2', 't3', 't4']));

    const sb6: TournamentState = {
      title: 'Streetball 6',
      format: 'double',
      bestOf: 1,
      teams: makeTeams(6),
      results: {},
    };
    const comp6 = computeTournament(sb6);
    assert.equal(comp6.bracketSize, 8);
    assert.equal(comp6.stats.byeCount, 2);
  });

  it('propagates double-BYEs cleanly in 5-team double elimination', () => {
    const state5: TournamentState = {
      title: 'DE-5',
      format: 'double',
      bestOf: 1,
      teams: makeTeams(5),
      results: {},
    };
    const comp = computeTournament(state5);
    assert.equal(comp.matchMap['L1-M2'].status, 'double-bye');
    assert.equal(comp.matchMap['L2-M2'].slots[0].isBye, true);
    const done = playToCompletion(state5, 0);
    const doneComp = computeTournament(done);
    assert.equal(doneComp.stats.playableMatches, 8); // 2*5 - 2 = 8
    assert.equal(doneComp.stats.championName, 'Team 1');
  });
});

describe('Grand Final reset & cascade clearing', () => {
  it('activates GF2 reset when Losers champion beats Winners champion in GF1', () => {
    let state: TournamentState = {
      title: 'Reset Test',
      format: 'double',
      bestOf: 3,
      teams: makeTeams(4),
      results: {},
    };
    // Play until GF-1 is ready
    for (let i = 0; i < 10; i++) {
      const comp = computeTournament(state);
      const ready = comp.matches.find((m) => m.status === 'ready' && m.id !== 'GF-1');
      if (!ready) break;
      const res = setMatchResult(state, ready.id, 2, 0, null);
      assert.equal(res.ok, true);
      state = res.state;
    }

    const beforeGf1 = computeTournament(state);
    assert.equal(beforeGf1.matchMap['GF-1'].status, 'ready');
    assert.equal(beforeGf1.matchMap['GF-2'].status, 'inactive');
    const winnersChamp = beforeGf1.matchMap['GF-1'].slots[0].name;
    const losersChamp = beforeGf1.matchMap['GF-1'].slots[1].name;

    // Losers champion wins GF-1 -> reset activates!
    const gf1Res = setMatchResult(state, 'GF-1', 1, 2, null);
    assert.equal(gf1Res.ok, true);
    state = gf1Res.state;

    const afterGf1 = computeTournament(state);
    assert.equal(afterGf1.stats.resetTriggered, true);
    assert.equal(afterGf1.stats.championName, null);
    assert.equal(afterGf1.matchMap['GF-2'].status, 'ready');
    assert.equal(afterGf1.stats.playableMatches, 7); // 2*4 - 1 = 7

    // Losers champion (now in slot 0 of GF-2) wins GF-2 -> crowned!
    const gf2Res = setMatchResult(state, 'GF-2', 2, 1, null);
    assert.equal(gf2Res.ok, true);
    state = gf2Res.state;

    const afterGf2 = computeTournament(state);
    assert.equal(afterGf2.stats.championName, losersChamp);
    assert.equal(afterGf2.stats.runnerUpName, winnersChamp);
  });

  it('rejects tie scores without an explicit winner pick', () => {
    const state: TournamentState = {
      title: 'Tie Check',
      format: 'single',
      bestOf: 3,
      teams: makeTeams(4),
      results: {},
    };
    const res = setMatchResult(state, 'W1-M1', 1, 1, null);
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.error, 'tie');

    // Explicit winner breaks tie cleanly
    const resExplicit = setMatchResult(state, 'W1-M1', 1, 1, 1);
    assert.equal(resExplicit.ok, true);
  });

  it('cascades and clears downstream results when an earlier match flips', () => {
    const base: TournamentState = {
      title: 'Cascade Check',
      format: 'single',
      bestOf: 3,
      teams: makeTeams(4),
      results: {},
    };
    const full = playToCompletion(base, 0);
    assert.equal(computeTournament(full).stats.championName, 'Team 1');

    // Flip W1-M1 (now Team 4 beats Team 1)
    const flipped = setMatchResult(full, 'W1-M1', 0, 2, null);
    assert.equal(flipped.ok, true);
    const comp = computeTournament(flipped.state);
    assert.equal(comp.matchMap['W2-M1'].status, 'ready'); // stale final cleared!
    assert.equal(comp.stats.championName, null);

    // Clearing W1-M1 directly also clears final
    const cleared = clearMatchResult(full, 'W1-M1');
    assert.equal(computeTournament(cleared).matchMap['W2-M1'].status, 'pending');
    assert.equal(computeTournament(cleared).stats.completedMatches, 1);
  });
});

describe('Team management & undo history', () => {
  it('enforces team bounds, reseeding, shuffle, format switch, and undo', () => {
    let state: TournamentState = {
      title: 'Teams Test',
      format: 'single',
      bestOf: 1,
      teams: makeTeams(3),
      results: {},
    };
    // Cannot remove below MIN_TEAMS (3)
    assert.equal(removeTeam(state, 't1').teams.length, 3);

    state = addTeam(state, 'Extra Squad');
    assert.equal(state.teams.length, 4);
    assert.equal(state.teams[3].seed, 4);

    state = moveTeam(state, 3, -1);
    assert.equal(state.teams[2].name, 'Extra Squad');
    assert.equal(state.teams[2].seed, 3);

    state = renameTeam(state, state.teams[2].id, 'Renamed Squad');
    assert.equal(state.teams[2].name, 'Renamed Squad');

    state = shuffleTeams(state, () => 0.25);
    assert.equal(state.teams.length, 4);
    assert.deepEqual(
      state.teams.map((t) => t.seed),
      [1, 2, 3, 4],
    );

    const switched = setFormat(state, 'double');
    assert.equal(switched.format, 'double');

    const cleared = clearAllResults(playToCompletion(switched, 0));
    assert.deepEqual(cleared.results, {});

    // Undo history cap
    let history = createHistory(state);
    for (let i = 0; i < MAX_HISTORY + 10; i++) {
      history = commitHistory(history, { ...state, title: `Step ${i}` });
    }
    assert.equal(history.past.length, MAX_HISTORY);
    const undone = undoHistory(history);
    assert.equal(undone.present.title, `Step ${MAX_HISTORY + 8}`);
  });
});

describe('URL hash codec & JSON import/export', () => {
  it('round-trips UTF-8 Vietnamese state cleanly through URL hash', () => {
    const state = createPresetState('esports-8', {
      title: 'Cúp Esports Đỉnh Cao',
      teams: [
        'Sói Đỉnh Cao',
        'Xung Nova',
        'Thiết Giáp',
        'Khung Trời',
        'Byte Nhung',
        'Ưng Vực',
        'Trôi Neon',
        'Đỉnh Mặt Trời',
      ],
    });
    const hash = encodeStateToHash(state);
    assert.equal(hash.startsWith(HASH_PREFIX), true);
    assert.ok(!hash.includes('+'));
    assert.ok(!hash.includes('/'));

    const decoded = decodeStateFromHash('#' + hash);
    assert.equal(decoded.ok, true);
    if (decoded.ok) {
      assert.equal(decoded.state.title, state.title);
      assert.equal(decoded.state.format, 'double');
      assert.equal(decoded.state.bestOf, 3);
      assert.equal(decoded.state.teams[0].name, 'Sói Đỉnh Cao');
      assert.deepEqual(decoded.state.results, state.results);
    }
  });

  it('rejects invalid, empty, or oversized URL hashes cleanly', () => {
    assert.equal(decodeStateFromHash('').ok, false);
    assert.equal(decodeStateFromHash('#invalid=123').ok, false);
    assert.equal(decodeStateFromHash('#' + HASH_PREFIX + '!!!').ok, false);
    assert.equal(decodeStateFromHash('#' + HASH_PREFIX + 'A'.repeat(25000)).ok, false);
  });

  it('round-trips JSON export/import and rejects bad payloads', () => {
    const state: TournamentState = {
      title: 'JSON Cup',
      format: 'single',
      bestOf: 5,
      teams: makeTeams(6),
      results: { 'W1-M2': { scoreA: 3, scoreB: 1, winnerSlot: 0 } },
    };
    const json = exportTournamentJson(state);
    const imported = importTournamentJson(json);
    assert.equal(imported.ok, true);
    if (imported.ok) {
      assert.equal(imported.state.title, 'JSON Cup');
      assert.equal(imported.state.teams.length, 6);
      assert.deepEqual(imported.state.results['W1-M2'], state.results['W1-M2']);
    }

    assert.equal(importTournamentJson('').ok, false);
    assert.equal(importTournamentJson('{bad json').ok, false);
    assert.equal(importTournamentJson('{"schema":"wrong"}').ok, false);
  });
});

describe('SVG layout & export formatters', () => {
  it('computes valid non-negative SVG coordinates and connectors for double elimination', () => {
    const state = playToCompletion(
      {
        title: 'Layout <Cup> & More',
        format: 'double',
        bestOf: 3,
        teams: makeTeams(8),
        results: {},
      },
      0,
    );
    const computed = computeTournament(state);
    const layout = computeSvgLayout(computed, state.format);
    assert.ok(layout.width > 600);
    assert.ok(layout.height > 300);
    const nodeIds = new Set(layout.nodes.map((n) => n.id));
    assert.equal(nodeIds.size, 15); // 7W + 6L + GF1 + GF2
    for (const node of layout.nodes) {
      assert.ok(node.x >= 0 && node.y >= 0);
    }
    for (const edge of layout.connectors) {
      assert.ok(nodeIds.has(edge.fromMatchId));
      assert.ok(nodeIds.has(edge.toMatchId));
      assert.ok(edge.path.startsWith('M '));
    }

    const labels = makeLabels();
    const svg = buildStandaloneSvg(state, computed, labels);
    assert.ok(svg.startsWith('<svg '));
    assert.ok(svg.includes('<title>Layout &lt;Cup&gt; &amp; More</title>'));
    assert.ok(svg.endsWith('</svg>'));

    const summary = formatBracketSummary(state, computed, labels);
    assert.ok(summary.includes('Champion: Team 1'));
    assert.ok(summary.includes('Winners bracket'));
    assert.ok(summary.includes('Losers bracket'));
  });
});
