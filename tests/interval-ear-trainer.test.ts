import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import { formatNumber } from '../src/lib/i18n/format.ts';
import {
  DEFAULT_MAX_ROOT_MIDI,
  DEFAULT_MIN_ROOT_MIDI,
  INTERVALS,
  INTERVAL_CODES,
  MAX_NOTE_DURATION_SEC,
  MAX_ROOT_MIDI,
  MIN_NOTE_DURATION_SEC,
  MIN_ROOT_MIDI,
  PRESET_INTERVALS,
  buildIntervalNotes,
  computeMelodicGapSec,
  createEmptyStats,
  createSeededRng,
  detectPreset,
  generateQuestion,
  getAccuracyPct,
  getIntervalButtonLabel,
  getIntervalDef,
  getPresetIntervals,
  getRootNoteOptions,
  getWaveformGainScale,
  isBlackKeyMidi,
  isIntervalCode,
  midiToHz,
  midiToNoteData,
  recordAnswer,
  resolvePlaybackDirection,
  sortIntervals,
  toggleIntervalInList,
  validateNoteDuration,
  validateRootRange,
  type IntervalCode,
} from '../src/apps/interval-ear-trainer/intervals.ts';

test('defines all 13 unique standard intervals from P1 (0) to P8 (12)', () => {
  assert.equal(INTERVALS.length, 13);
  assert.equal(INTERVAL_CODES.length, 13);
  assert.deepEqual(INTERVAL_CODES, [
    'P1',
    'm2',
    'M2',
    'm3',
    'M3',
    'P4',
    'TT',
    'P5',
    'm6',
    'M6',
    'm7',
    'M7',
    'P8',
  ]);
  for (let i = 0; i < INTERVALS.length; i++) {
    assert.equal(INTERVALS[i].semitones, i);
  }
  assert.equal(isIntervalCode('P5'), true);
  assert.equal(isIntervalCode('TT'), true);
  assert.equal(isIntervalCode('P9'), false);
});

test('difficulty presets contain exact expected intervals and detectPreset matches them', () => {
  assert.deepEqual(PRESET_INTERVALS.beginner, ['m3', 'M3', 'P4', 'P5', 'P8']);
  assert.equal(PRESET_INTERVALS.intermediate.length, 10);
  assert.equal(PRESET_INTERVALS.all.length, 13);

  assert.equal(detectPreset(getPresetIntervals('beginner')), 'beginner');
  assert.equal(detectPreset(getPresetIntervals('intermediate')), 'intermediate');
  assert.equal(detectPreset(getPresetIntervals('all')), 'all');
  assert.equal(detectPreset(['P1', 'P5']), 'custom');
  assert.equal(detectPreset(['P5', 'm3', 'M3', 'P4', 'P8']), 'beginner');
});

test('toggleIntervalInList maintains canonical order and enforces minimum interval count', () => {
  const base = getPresetIntervals('beginner'); // m3, M3, P4, P5, P8
  const withTT = toggleIntervalInList(base, 'TT', 2);
  assert.deepEqual(withTT, ['m3', 'M3', 'P4', 'TT', 'P5', 'P8']);

  const removed = toggleIntervalInList(withTT, 'm3', 2);
  assert.deepEqual(removed, ['M3', 'P4', 'TT', 'P5', 'P8']);

  const minPair: IntervalCode[] = ['P4', 'P5'];
  const blockedRemove = toggleIntervalInList(minPair, 'P4', 2);
  assert.deepEqual(blockedRemove, ['P4', 'P5']);

  assert.deepEqual(sortIntervals(['P8', 'P1', 'P5', 'P5']), ['P1', 'P5', 'P8']);
});

test('midiToHz and midiToNoteData compute equal-temperament pitches accurately', () => {
  assert.equal(Math.round(midiToHz(69) * 100) / 100, 440);
  assert.equal(Math.round(midiToHz(60) * 100) / 100, 261.63);
  assert.equal(Math.round(midiToHz(67) * 100) / 100, 392);
  assert.equal(Math.round(midiToHz(72) * 100) / 100, 523.25);

  const c3 = midiToNoteData(MIN_ROOT_MIDI);
  assert.equal(c3.name, 'C3');
  const c5 = midiToNoteData(MAX_ROOT_MIDI);
  assert.equal(c5.name, 'C5');
  assert.equal(getRootNoteOptions().length, 25); // C3..C5 inclusive

  assert.equal(isBlackKeyMidi(60), false); // C4
  assert.equal(isBlackKeyMidi(61), true); // C#4
  assert.equal(isBlackKeyMidi(66), true); // F#4
  assert.equal(isBlackKeyMidi(67), false); // G4
});

test('worked example verification: C4 -> G4 P5 and 4-question session stats', () => {
  const pairRes = buildIntervalNotes(60, 'P5', 'ascending');
  if (!pairRes.ok) assert.fail(pairRes.error);

  assert.equal(pairRes.data.semitones, 7);
  assert.equal(pairRes.data.first.name, 'C4');
  assert.equal(pairRes.data.second.name, 'G4');
  assert.equal(pairRes.data.first.midi, 60);
  assert.equal(pairRes.data.second.midi, 67);
  assert.equal(pairRes.data.first.hz.toFixed(2), '261.63');
  assert.equal(pairRes.data.second.hz.toFixed(2), '392.00');
  assert.equal(pairRes.data.ratio.toFixed(4), '1.4983');

  let stats = createEmptyStats();
  stats = recordAnswer(stats, 'P5', 'P5'); // hit -> streak 1
  stats = recordAnswer(stats, 'm6', 'M6'); // miss -> streak 0
  stats = recordAnswer(stats, 'M3', 'M3'); // hit -> streak 1
  stats = recordAnswer(stats, 'P8', 'P8'); // hit -> streak 2

  assert.equal(stats.correct, 3);
  assert.equal(stats.total, 4);
  assert.equal(getAccuracyPct(stats.correct, stats.total), 75);
  assert.equal(stats.currentStreak, 2);
  assert.equal(stats.bestStreak, 2);
  assert.deepEqual(stats.byInterval.P5, { attempts: 1, correct: 1 });
  assert.deepEqual(stats.byInterval.m6, { attempts: 1, correct: 0 });
  assert.deepEqual(stats.byInterval.M3, { attempts: 1, correct: 1 });
  assert.deepEqual(stats.byInterval.P8, { attempts: 1, correct: 1 });
});

test('buildIntervalNotes handles descending and harmonic playback ordering', () => {
  const descRes = buildIntervalNotes(60, 'P5', 'descending');
  if (!descRes.ok) assert.fail(descRes.error);
  assert.equal(descRes.data.low.name, 'C4');
  assert.equal(descRes.data.high.name, 'G4');
  assert.equal(descRes.data.first.name, 'G4');
  assert.equal(descRes.data.second.name, 'C4');

  const harmRes = buildIntervalNotes(60, 'm3', 'harmonic');
  if (!harmRes.ok) assert.fail(harmRes.error);
  assert.equal(harmRes.data.direction, 'harmonic');
  assert.equal(harmRes.data.first.name, 'C4');
  assert.equal(harmRes.data.second.name, 'D#4');
  assert.equal(harmRes.data.semitones, 3);
});

test('generateQuestion is deterministic with seeded RNG and avoids immediate repeats', () => {
  const rngA = createSeededRng(42);
  const rngB = createSeededRng(42);

  const q1a = generateQuestion(
    {
      activeIntervals: getPresetIntervals('beginner'),
      minRootMidi: DEFAULT_MIN_ROOT_MIDI,
      maxRootMidi: DEFAULT_MAX_ROOT_MIDI,
      playbackMode: 'random',
      questionId: 1,
    },
    rngA,
  );
  const q1b = generateQuestion(
    {
      activeIntervals: getPresetIntervals('beginner'),
      minRootMidi: DEFAULT_MIN_ROOT_MIDI,
      maxRootMidi: DEFAULT_MAX_ROOT_MIDI,
      playbackMode: 'random',
      questionId: 1,
    },
    rngB,
  );
  if (!q1a.ok) assert.fail(q1a.error);
  if (!q1b.ok) assert.fail(q1b.error);
  assert.deepEqual(q1a.data, q1b.data);

  let prev: IntervalCode | undefined;
  const rng = createSeededRng(999);
  const seenDirections = new Set<string>();
  for (let i = 0; i < 40; i++) {
    const q = generateQuestion(
      {
        activeIntervals: ['P4', 'P5'],
        minRootMidi: MIN_ROOT_MIDI,
        maxRootMidi: MAX_ROOT_MIDI,
        playbackMode: 'random',
        previousCode: prev,
        questionId: i + 1,
      },
      rng,
    );
    if (!q.ok) assert.fail(q.error);
    if (prev) {
      assert.notEqual(q.data.code, prev);
    }
    assert.ok(q.data.low.midi >= MIN_ROOT_MIDI && q.data.low.midi <= MAX_ROOT_MIDI);
    seenDirections.add(q.data.direction);
    prev = q.data.code;
  }
  assert.equal(seenDirections.size, 3);
});

test('validation helpers and error paths reject invalid inputs cleanly', () => {
  const tooFew = generateQuestion({
    activeIntervals: ['P5'],
    minRootMidi: 60,
    maxRootMidi: 67,
    playbackMode: 'ascending',
  });
  assert.equal(tooFew.ok, false);
  if (!tooFew.ok) {
    assert.equal(tooFew.error, 'too_few_intervals');
  }

  const badRange = generateQuestion({
    activeIntervals: ['P4', 'P5'],
    minRootMidi: 68,
    maxRootMidi: 60,
    playbackMode: 'ascending',
  });
  assert.equal(badRange.ok, false);
  if (!badRange.ok) {
    assert.equal(badRange.error, 'invalid_midi_range');
  }

  const outOfBoundsRange = validateRootRange(36, 72);
  assert.equal(outOfBoundsRange.ok, false);

  const badCode = buildIntervalNotes(60, 'P9' as IntervalCode, 'ascending');
  assert.equal(badCode.ok, false);
  if (!badCode.ok) {
    assert.equal(badCode.error, 'invalid_interval');
  }

  const badDir = buildIntervalNotes(60, 'P5', 'sideways' as 'ascending');
  assert.equal(badDir.ok, false);
  if (!badDir.ok) {
    assert.equal(badDir.error, 'invalid_direction');
  }

  const badMode = resolvePlaybackDirection('shuffle' as 'random');
  assert.equal(badMode.ok, false);
  if (!badMode.ok) {
    assert.equal(badMode.error, 'invalid_playback_mode');
  }

  assert.equal(validateNoteDuration(MIN_NOTE_DURATION_SEC).ok, true);
  assert.equal(validateNoteDuration(MAX_NOTE_DURATION_SEC).ok, true);
  assert.equal(validateNoteDuration(0.1).ok, false);
  assert.equal(validateNoteDuration(3).ok, false);
  assert.equal(validateNoteDuration(Number.NaN).ok, false);
});

test('stats edge cases, melodic gap, waveform gain scales, and interval lookup', () => {
  assert.equal(getAccuracyPct(0, 0), 0);
  assert.equal(getAccuracyPct(5, 5), 100);
  assert.equal(getAccuracyPct(10, 4), 100);
  assert.equal(getAccuracyPct(-2, 4), 0);

  let stats = createEmptyStats();
  stats = recordAnswer(stats, 'P1', 'P1');
  stats = recordAnswer(stats, 'M2', 'M2');
  stats = recordAnswer(stats, 'm3', 'M3');
  assert.equal(stats.bestStreak, 2);
  assert.equal(stats.currentStreak, 0);

  assert.equal(computeMelodicGapSec(0.25), 0.06);
  assert.equal(computeMelodicGapSec(1.5), 0.18);
  assert.ok(getWaveformGainScale('rhodes') < getWaveformGainScale('sine'));
  assert.equal(getIntervalDef('TT').semitones, 6);
  assert.equal(getIntervalDef('P8').ratioLabel, '2:1');
});

test('accuracy never rounds a mixed session to 100% or 0%', () => {
  assert.equal(getAccuracyPct(3, 4), 75);
  assert.equal(getAccuracyPct(199, 200), 99);
  assert.equal(getAccuracyPct(200, 200), 100);
  assert.equal(getAccuracyPct(1, 201), 1);
  assert.equal(getAccuracyPct(0, 201), 0);
  assert.equal(getAccuracyPct(Number.NaN, 200), 0);
});

test('interval buttons are named with the code and the full interval name', () => {
  const ui = { name_m3: 'Minor 3rd', name_M3: 'Major 3rd' };
  assert.equal(getIntervalButtonLabel('m3', ui), 'm3 Minor 3rd');
  assert.equal(getIntervalButtonLabel('M3', ui), 'M3 Major 3rd');
  assert.equal(getIntervalButtonLabel('P5', ui), 'P5');
});

const APP_DIR = new URL('../src/apps/interval-ear-trainer/', import.meta.url);

function readPack(file: string): { example: string; ui: Record<string, string> } {
  return JSON.parse(readFileSync(new URL(`locales/${file}`, APP_DIR), 'utf8'));
}

test('interval button names come from the locale pack', () => {
  assert.equal(getIntervalButtonLabel('m3', readPack('fr.json').ui), 'm3 Tierce mineure');
  assert.equal(getIntervalButtonLabel('M3', readPack('it.json').ui), 'M3 Terza maggiore');
  assert.equal(getIntervalButtonLabel('P5', readPack('pt-pt.json').ui), 'P5 Quinta perfeita');
  // Both rows of code-only buttons (quiz toggles and reference tab) need the full name.
  const app = readFileSync(new URL('App.tsx', APP_DIR), 'utf8');
  assert.equal(app.split('aria-label={getIntervalButtonLabel(code, ui)}').length - 1, 2);
});

test('every pack example prints frequencies and ratio as the UI does', () => {
  for (const file of readdirSync(new URL('locales/', APP_DIR))) {
    const lang = file.replace('.json', '') as Parameters<typeof formatNumber>[0];
    const { example } = readPack(file);
    for (const [value, digits] of [
      [midiToHz(60), 1],
      [midiToHz(67), 1],
      [2 ** (7 / 12), 4],
    ]) {
      const printed = formatNumber(lang, value, {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      });
      assert.match(
        example,
        new RegExp(`(?<![0-9])${printed.replace('.', '\\.')}(?![0-9])`),
        `${file}: ${printed}`,
      );
    }
  }
});

// Runs the real App component with a minimal hook runtime, so clicks reach the real handlers.
async function renderTrainer() {
  const source = readFileSync(new URL('App.tsx', APP_DIR), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const slots: unknown[] = [];
  let cursor = 0;
  const react = {
    useState(initial: unknown) {
      const i = cursor++;
      if (i >= slots.length) slots.push(typeof initial === 'function' ? initial() : initial);
      const set = (next: unknown) => {
        slots[i] = typeof next === 'function' ? next(slots[i]) : next;
      };
      return [slots[i], set];
    },
    useRef: (current: unknown) => ({ current }),
    useMemo: (make: () => unknown) => make(),
    useCallback: (fn: unknown) => fn,
    useEffect: () => {},
  };
  const element = (type: unknown, props: Record<string, unknown>) => ({ type, props });
  const modules: Record<string, unknown> = {
    react,
    'react/jsx-runtime': { jsx: element, jsxs: element, Fragment: 'fragment' },
    '@tabler/icons-react': {},
    '../../components/Controls': {},
    '../../lib/i18n/format': { formatNumber },
    './intervals': await import('../src/apps/interval-ear-trainer/intervals.ts'),
  };
  const mod = { exports: {} as { default: (props: object) => unknown } };
  new Function('require', 'module', 'exports', outputText)(
    (id: string) => modules[id],
    mod,
    mod.exports,
  );

  const ui = JSON.parse(readFileSync(new URL('locales/en.json', APP_DIR), 'utf8')).ui;
  type Node = { type: unknown; props: { children?: unknown; onClick?: () => void } };
  const textOf = (node: unknown): string => {
    if (Array.isArray(node)) return node.map(textOf).join('');
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    return node && typeof node === 'object' ? textOf((node as Node).props.children) : '';
  };
  const findAll = (node: unknown, type: string): Node[] => {
    if (Array.isArray(node)) return node.flatMap((child) => findAll(child, type));
    if (!node || typeof node !== 'object') return [];
    const el = node as Node;
    return [...(el.type === type ? [el] : []), ...findAll(el.props.children, type)];
  };
  const render = () => {
    cursor = 0;
    return mod.exports.default({ lang: 'en', ui, common: {} });
  };
  return {
    ui,
    click(label: string) {
      const button = findAll(render(), 'button').find((b) => textOf(b) === label);
      assert.ok(button?.props.onClick, `button ${label}`);
      button.props.onClick();
    },
    // The answer code is the first <code> shown once the question is revealed.
    revealedCode: () => textOf(findAll(render(), 'code')[0]) as IntervalCode,
  };
}

test('changing the playback mode does not repeat the interval just asked', async (t) => {
  const app = await renderTrainer();
  app.click(app.ui.revealButton);
  const before = app.revealedCode();
  const index = PRESET_INTERVALS.beginner.indexOf(before);
  assert.ok(index >= 0);
  // A draw that lands on the previous interval unless it is left out of the pool.
  t.mock.method(Math, 'random', () => (index + 0.5) / PRESET_INTERVALS.beginner.length);
  app.click(app.ui.dirDescending);
  app.click(app.ui.revealButton);
  assert.notEqual(app.revealedCode(), before);
});
