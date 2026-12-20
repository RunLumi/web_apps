import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LANE_COLORS,
  MAX_LANES,
  MAX_LANE_NAME_LENGTH,
  addLane,
  canRecordLap,
  collectExportRows,
  computeLaneStats,
  createInitialState,
  deleteLane,
  escapeCsvCell,
  exportLapsCsv,
  exportLapsMarkdown,
  formatElapsedMs,
  formatPercent,
  formatSeconds,
  formatSignedDeltaSeconds,
  getLaneElapsedMs,
  hasRunningLane,
  lapAllRunningLanes,
  pauseAllLanes,
  pauseLane,
  recordLap,
  renameLane,
  resetAllLanes,
  resetLane,
  setLaneColor,
  startAllLanes,
  startLane,
  toggleLane,
} from '../src/apps/multi-stopwatch-lap-recorder/stopwatch.ts';

test('drift-free elapsed math across multiple start/pause/resume cycles', () => {
  let state = createInitialState(['Runner A', 'Runner B']);
  assert.equal(getLaneElapsedMs(state.lanes[0], 1000), 0);
  assert.equal(hasRunningLane(state), false);

  // Start at t=1000, pause at t=3500 (+2500ms)
  state = startLane(state, 'lane-1', 1000);
  assert.equal(hasRunningLane(state), true);
  assert.equal(getLaneElapsedMs(state.lanes[0], 3500), 2500);
  state = pauseLane(state, 'lane-1', 3500);
  assert.equal(state.lanes[0].accumulatedMs, 2500);
  assert.equal(state.lanes[0].running, false);

  // While paused, advancing clock adds zero time
  assert.equal(getLaneElapsedMs(state.lanes[0], 99999), 2500);

  // Resume at t=10000, jump straight to t=42345 (simulates throttled background tab)
  state = startLane(state, 'lane-1', 10000);
  assert.equal(getLaneElapsedMs(state.lanes[0], 42345), 2500 + 32345);
  state = pauseLane(state, 'lane-1', 42345);
  assert.equal(state.lanes[0].accumulatedMs, 34845);

  // Resume via toggle, check backwards monotonic clock clamps delta to 0
  state = toggleLane(state, 'lane-1', 50000);
  assert.equal(getLaneElapsedMs(state.lanes[0], 49900), 34845);
  state = toggleLane(state, 'lane-1', 51500);
  assert.equal(state.lanes[0].accumulatedMs, 36345);
});

test('worked example: 10s, 12s, 14s laps match exact stats and deltas', () => {
  let state = createInitialState(['Runner A']);
  state = startLane(state, 'lane-1', 1000);

  const lap1 = recordLap(state, 'lane-1', 11000);
  assert.equal(lap1.ok, true);
  state = lap1.state;

  const lap2 = recordLap(state, 'lane-1', 23000);
  assert.equal(lap2.ok, true);
  state = lap2.state;

  const lap3 = recordLap(state, 'lane-1', 37000);
  assert.equal(lap3.ok, true);
  state = lap3.state;

  const stats = computeLaneStats(state.lanes[0].laps);
  assert.equal(stats.count, 3);
  assert.equal(stats.totalMs, 36000);
  assert.equal(stats.averageMs, 12000);
  assert.equal(stats.fastestLap?.lapNumber, 1);
  assert.equal(stats.fastestLap?.splitMs, 10000);
  assert.equal(stats.slowestLap?.lapNumber, 3);
  assert.equal(stats.slowestLap?.splitMs, 14000);
  assert.equal(stats.deltas[0].deltaVsAvgMs, -2000);
  assert.equal(stats.deltas[0].isFastest, true);
  assert.equal(stats.deltas[0].isSlowest, false);
  assert.equal(stats.deltas[1].deltaVsAvgMs, 0);
  assert.equal(stats.deltas[2].deltaVsAvgMs, 2000);
  assert.equal(stats.deltas[2].isSlowest, true);
  assert.equal(stats.deltas[2].isFastest, false);

  const expectedStdDev = Math.sqrt(8_000_000 / 3);
  assert.ok(stats.stdDevMs !== null && Math.abs(stats.stdDevMs - expectedStdDev) < 0.001);
  assert.equal(formatSeconds(stats.stdDevMs ?? 0, 's'), '1.63s');
  assert.equal(formatPercent(stats.coefficientOfVariation ?? 0), '13.6%');
  assert.equal(stats.consistencyRating, 'variable');
  assert.equal(formatSignedDeltaSeconds(stats.deltas[0].deltaVsAvgMs, 's'), '-2.00s');
  assert.equal(formatSignedDeltaSeconds(stats.deltas[1].deltaVsAvgMs, 's'), '0.00s');
  assert.equal(formatSignedDeltaSeconds(stats.deltas[2].deltaVsAvgMs, 's'), '+2.00s');
  assert.equal(formatElapsedMs(state.lanes[0].laps[2].cumulativeMs), '00:36.00');
});

test('lap recording prevents zero-length or duplicate laps and supports lap-all-running', () => {
  let state = createInitialState(['A', 'B']);
  assert.equal(canRecordLap(state.lanes[0], 0), false);
  assert.equal(recordLap(state, 'lane-1', 0).ok, false);

  // Start both at t=0
  state = startAllLanes(state, 0);
  // Pause lane B at t=5000
  state = pauseLane(state, 'lane-2', 5000);
  // Lap all running at t=8000 -> only lane A gets a lap
  state = lapAllRunningLanes(state, 8000);
  assert.equal(state.lanes[0].laps.length, 1);
  assert.equal(state.lanes[0].laps[0].splitMs, 8000);
  assert.equal(state.lanes[1].laps.length, 0);

  // Double-tap lap at same timestamp on lane A is rejected
  const dup = recordLap(state, 'lane-1', 8000);
  assert.equal(dup.ok, false);
  assert.equal(state.lanes[0].laps.length, 1);

  // Pause all at t=12000
  state = pauseAllLanes(state, 12000);
  assert.equal(hasRunningLane(state), false);
  assert.equal(state.lanes[0].accumulatedMs, 12000);
  assert.equal(state.lanes[1].accumulatedMs, 5000);
});

test('consistency ratings and tied/single/empty lap edge cases', () => {
  const emptyStats = computeLaneStats([]);
  assert.equal(emptyStats.count, 0);
  assert.equal(emptyStats.consistencyRating, 'none');
  assert.equal(emptyStats.averageMs, null);

  const singleStats = computeLaneStats([
    { lapNumber: 1, splitMs: 5000, cumulativeMs: 5000, recordedAtOrder: 1, wallDeltaMs: 5000 },
  ]);
  assert.equal(singleStats.consistencyRating, 'single');
  assert.equal(singleStats.deltas[0].isFastest, false);
  assert.equal(singleStats.deltas[0].isSlowest, false);

  const tiedStats = computeLaneStats([
    { lapNumber: 1, splitMs: 10000, cumulativeMs: 10000, recordedAtOrder: 1, wallDeltaMs: 10000 },
    { lapNumber: 2, splitMs: 10000, cumulativeMs: 20000, recordedAtOrder: 2, wallDeltaMs: 20000 },
  ]);
  assert.equal(tiedStats.consistencyRating, 'excellent');
  assert.equal(tiedStats.stdDevMs, 0);
  assert.equal(tiedStats.deltas[0].isFastest, false);
  assert.equal(tiedStats.deltas[0].isSlowest, false);

  const steadyStats = computeLaneStats([
    { lapNumber: 1, splitMs: 9500, cumulativeMs: 9500, recordedAtOrder: 1, wallDeltaMs: 9500 },
    { lapNumber: 2, splitMs: 10500, cumulativeMs: 20000, recordedAtOrder: 2, wallDeltaMs: 20000 },
  ]);
  assert.equal(steadyStats.consistencyRating, 'steady');

  // Outlier detection: 4 steady 10s laps + 1 massive 30s lap
  const outlierStats = computeLaneStats([
    { lapNumber: 1, splitMs: 10000, cumulativeMs: 10000, recordedAtOrder: 1, wallDeltaMs: 10000 },
    { lapNumber: 2, splitMs: 10000, cumulativeMs: 20000, recordedAtOrder: 2, wallDeltaMs: 20000 },
    { lapNumber: 3, splitMs: 10000, cumulativeMs: 30000, recordedAtOrder: 3, wallDeltaMs: 30000 },
    { lapNumber: 4, splitMs: 10000, cumulativeMs: 40000, recordedAtOrder: 4, wallDeltaMs: 40000 },
    { lapNumber: 5, splitMs: 30000, cumulativeMs: 70000, recordedAtOrder: 5, wallDeltaMs: 70000 },
  ]);
  assert.equal(outlierStats.deltas[4].isOutlier, true);
  assert.equal(outlierStats.deltas[0].isOutlier, false);
});

test('lane bounds (min 1, max 8), rename sanitization, color tags, and delete reassignment', () => {
  let state = createInitialState(['Lane 1']);
  assert.equal(deleteLane(state, 'lane-1').error, 'min_lanes');

  for (let i = 2; i <= MAX_LANES; i += 1) {
    const res = addLane(state, `Lane ${i}`);
    assert.equal(res.ok, true);
    state = res.state;
  }
  assert.equal(state.lanes.length, MAX_LANES);
  const overflow = addLane(state, 'Lane 9');
  assert.equal(overflow.ok, false);
  assert.equal(overflow.error, 'max_lanes');

  // Reject empty rename
  const badRename = renameLane(state, 'lane-1', '   \t\n  ');
  assert.equal(badRename.ok, false);
  assert.equal(badRename.error, 'empty_name');

  // Sanitize control chars and cap length
  const longName = 'A\tB\n' + 'x'.repeat(MAX_LANE_NAME_LENGTH + 20);
  const okRename = renameLane(state, 'lane-1', longName);
  assert.equal(okRename.ok, true);
  state = okRename.state;
  assert.equal(state.lanes[0].name.length, MAX_LANE_NAME_LENGTH);
  assert.ok(!state.lanes[0].name.includes('\n'));
  assert.ok(!state.lanes[0].name.includes('\t'));

  // Color tag update
  state = setLaneColor(state, 'lane-1', LANE_COLORS[4]);
  assert.equal(state.lanes[0].color, LANE_COLORS[4]);

  // Deleting active lane selects neighbor
  const activeBefore = state.activeLaneId;
  const delRes = deleteLane(state, activeBefore);
  assert.equal(delRes.ok, true);
  assert.notEqual(delRes.state.activeLaneId, activeBefore);
  assert.equal(delRes.state.lanes.length, MAX_LANES - 1);
});

test('reset single lane and reset all preserve names and colors', () => {
  let state = createInitialState(['Sprint', 'Cooldown']);
  state = setLaneColor(state, 'lane-1', 'rose');
  state = startAllLanes(state, 0);
  state = recordLap(state, 'lane-1', 4000).state;
  state = recordLap(state, 'lane-2', 6000).state;

  state = resetLane(state, 'lane-1');
  assert.equal(state.lanes[0].running, false);
  assert.equal(state.lanes[0].accumulatedMs, 0);
  assert.equal(state.lanes[0].laps.length, 0);
  assert.equal(state.lanes[0].name, 'Sprint');
  assert.equal(state.lanes[0].color, 'rose');
  assert.equal(state.lanes[1].running, true);
  assert.equal(state.lanes[1].laps.length, 1);

  state = resetAllLanes(state);
  assert.equal(state.lanes[1].running, false);
  assert.equal(state.lanes[1].accumulatedMs, 0);
  assert.equal(state.lanes[1].laps.length, 0);
  assert.equal(state.lanes[1].name, 'Cooldown');
  assert.equal(state.nextOrder, 1);
  assert.equal(state.sessionOriginMs, null);
});

test('CSV formula injection escaping and Markdown escaping', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell('+1+1'), "'+1+1");
  assert.equal(escapeCsvCell('-2.00'), "'-2.00");
  assert.equal(escapeCsvCell('@CMD'), "'@CMD");
  assert.equal(escapeCsvCell('\tmalicious'), "'\tmalicious");
  assert.equal(escapeCsvCell('  =1+1'), "'  =1+1");
  assert.equal(escapeCsvCell('Runner "A", Lane 1'), '"Runner ""A"", Lane 1"');
  assert.equal(escapeCsvCell('Simple'), 'Simple');

  let state = createInitialState(['=EVIL|calc', 'Alpha | Beta']);
  state = startAllLanes(state, 0);
  state = recordLap(state, 'lane-2', 3000).state; // order 1
  state = recordLap(state, 'lane-1', 5000).state; // order 2
  state = recordLap(state, 'lane-2', 8000).state; // order 3

  const chronoRows = collectExportRows(state, 'chronological');
  assert.deepEqual(
    chronoRows.map((row) => row.order),
    [1, 2, 3],
  );

  const groupedRows = collectExportRows(state, 'by-lane');
  assert.deepEqual(
    groupedRows.map((row) => row.laneId),
    ['lane-1', 'lane-2', 'lane-2'],
  );

  const csv = exportLapsCsv(state, { sortMode: 'chronological' });
  const csvLines = csv.split('\n');
  assert.equal(csvLines.length, 4);
  assert.ok(csvLines[2].includes("'=EVIL|calc"));
  assert.ok(csvLines[1].includes("'-1.00"));
  assert.ok(csvLines[3].includes("'+1.00"));

  const md = exportLapsMarkdown(state, { sortMode: 'chronological' });
  const mdLines = md.split('\n');
  assert.equal(mdLines.length, 5);
  assert.ok(mdLines[2].includes('Alpha \\| Beta'));
  assert.ok(mdLines[0].startsWith('| Order | Lane |'));
});

test('formatElapsedMs handles centiseconds and hours rollover', () => {
  assert.equal(formatElapsedMs(-50), '00:00.00');
  assert.equal(formatElapsedMs(0), '00:00.00');
  assert.equal(formatElapsedMs(999), '00:00.99');
  assert.equal(formatElapsedMs(65432), '01:05.43');
  assert.equal(formatElapsedMs(3_723_456), '1:02:03.45');
});
