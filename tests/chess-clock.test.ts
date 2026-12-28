import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';
import {
  CLOCK_PRESETS,
  MAX_BASE_MINUTES,
  MAX_INCREMENT_SECONDS,
  MIN_BASE_MINUTES,
  MIN_INCREMENT_SECONDS,
  TENTHS_THRESHOLD_MS,
  createInitialClock,
  formatClockTime,
  formatDelaySeconds,
  formatTimeControlSummary,
  pressClock,
  pressClockAt,
  releasesFocusAfterClick,
  shortcutAction,
  togglePauseAt,
  resetClock,
  tickClock,
  togglePause,
  validateClockConfig,
} from '../src/apps/chess-clock/clock.ts';

describe('chess-clock presets & validation', () => {
  it('defines all 6 valid tournament presets', () => {
    assert.equal(CLOCK_PRESETS.length, 6);
    const expected = [
      ['bullet-1-0', 1, 0, 'fischer'],
      ['blitz-3-2', 3, 2, 'fischer'],
      ['blitz-5-0', 5, 0, 'fischer'],
      ['rapid-10-0', 10, 0, 'fischer'],
      ['rapid-15-10', 15, 10, 'fischer'],
      ['classical-30-0', 30, 0, 'fischer'],
    ] as const;

    for (let i = 0; i < expected.length; i++) {
      const preset = CLOCK_PRESETS[i];
      const [id, baseMinutes, incrementSeconds, mode] = expected[i];
      assert.equal(preset.id, id);
      assert.equal(preset.baseMinutes, baseMinutes);
      assert.equal(preset.incrementSeconds, incrementSeconds);
      assert.equal(preset.mode, mode);
      assert.deepEqual(validateClockConfig(preset), { valid: true });

      const init = createInitialClock(preset);
      assert.equal(init.remainingMs.white, baseMinutes * 60_000);
      assert.equal(init.remainingMs.black, baseMinutes * 60_000);
      assert.equal(init.activePlayer, null);
      assert.equal(init.flaggedPlayer, null);
      assert.equal(init.paused, false);
    }
  });

  it('validates config boundaries and rejects invalid values', () => {
    assert.deepEqual(
      validateClockConfig({ baseMinutes: MIN_BASE_MINUTES, incrementSeconds: MIN_INCREMENT_SECONDS, mode: 'fischer' }),
      { valid: true },
    );
    assert.deepEqual(
      validateClockConfig({ baseMinutes: MAX_BASE_MINUTES, incrementSeconds: MAX_INCREMENT_SECONDS, mode: 'bronstein' }),
      { valid: true },
    );
    assert.deepEqual(
      validateClockConfig({ baseMinutes: 0.4, incrementSeconds: 0, mode: 'fischer' }),
      { valid: false, error: 'baseMinutes' },
    );
    assert.deepEqual(
      validateClockConfig({ baseMinutes: 181, incrementSeconds: 0, mode: 'fischer' }),
      { valid: false, error: 'baseMinutes' },
    );
    assert.deepEqual(
      validateClockConfig({ baseMinutes: Number.NaN, incrementSeconds: 0, mode: 'fischer' }),
      { valid: false, error: 'baseMinutes' },
    );
    assert.deepEqual(
      validateClockConfig({ baseMinutes: 5, incrementSeconds: -1, mode: 'fischer' }),
      { valid: false, error: 'incrementSeconds' },
    );
    assert.deepEqual(
      validateClockConfig({ baseMinutes: 5, incrementSeconds: 301, mode: 'simple-delay' }),
      { valid: false, error: 'incrementSeconds' },
    );
    assert.deepEqual(
      validateClockConfig({
        baseMinutes: 5,
        incrementSeconds: 0,
        mode: 'invalid' as 'fischer',
      }),
      { valid: false, error: 'mode' },
    );
    assert.throws(
      () => createInitialClock({ baseMinutes: 0, incrementSeconds: 0, mode: 'fischer' }),
      RangeError,
    );
  });
});

describe('chess-clock modes (Fischer, Bronstein, Simple Delay)', () => {
  it('matches the worked Fischer 3+2 example exactly', () => {
    let state = createInitialClock({ baseMinutes: 3, incrementSeconds: 2, mode: 'fischer' });
    // First press by Black starts White's clock at 03:00 (180 s).
    state = pressClock(state, 'black');
    assert.equal(state.activePlayer, 'white');
    assert.equal(state.moves.black, 0);
    assert.equal(state.moves.white, 0);

    // White plays in 1 s -> +2 s increment -> 03:01 (181 s).
    state = tickClock(state, 1_000);
    state = pressClock(state, 'white');
    assert.equal(state.remainingMs.white, 181_000);
    assert.equal(state.lastMoveDeltaMs.white, 2_000);
    assert.equal(state.moves.white, 1);
    assert.equal(state.activePlayer, 'black');

    // Black answers quickly (500 ms), White then plays in 6 s -> 181 - 6 + 2 = 177 s (02:57).
    state = tickClock(state, 500);
    state = pressClock(state, 'black');
    state = tickClock(state, 6_000);
    state = pressClock(state, 'white');
    assert.equal(state.remainingMs.white, 177_000);
    assert.equal(state.lastMoveDeltaMs.white, 2_000);
    assert.equal(state.moves.white, 2);
    assert.equal(formatClockTime(state.remainingMs.white), '02:57');
  });

  it('matches the worked Bronstein 3+5 example and caps at pre-move time', () => {
    let state = createInitialClock({ baseMinutes: 3, incrementSeconds: 5, mode: 'bronstein' });
    state = pressClock(state, 'black'); // White starts

    // White plays in 1 s -> refunded only 1 s -> stays at 03:00 (180 s).
    state = tickClock(state, 1_000);
    state = pressClock(state, 'white');
    assert.equal(state.remainingMs.white, 180_000);
    assert.equal(state.lastMoveDeltaMs.white, 1_000);
    assert.equal(formatClockTime(state.remainingMs.white), '03:00');

    // Black plays quickly.
    state = tickClock(state, 400);
    state = pressClock(state, 'black');

    // White takes 6 s -> refunded full 5 s cap -> 179 s (02:59).
    state = tickClock(state, 6_000);
    state = pressClock(state, 'white');
    assert.equal(state.remainingMs.white, 179_000);
    assert.equal(state.lastMoveDeltaMs.white, 5_000);
    assert.equal(formatClockTime(state.remainingMs.white), '02:59');
  });

  it('freezes main time during Simple Delay countdown before ticking down', () => {
    let state = createInitialClock({ baseMinutes: 1, incrementSeconds: 5, mode: 'simple-delay' });
    state = pressClock(state, 'black'); // White starts with 5 s delay
    assert.equal(state.activePlayer, 'white');
    assert.equal(state.delayRemainingMs, 5_000);

    // 3 s inside delay: main clock unchanged, delay = 2 s.
    state = tickClock(state, 3_000);
    assert.equal(state.remainingMs.white, 60_000);
    assert.equal(state.delayRemainingMs, 2_000);

    // Another 3.5 s: 2 s consumes delay, 1.5 s deducted from main clock.
    state = tickClock(state, 3_500);
    assert.equal(state.delayRemainingMs, 0);
    assert.equal(state.remainingMs.white, 58_500);

    // Ending turn adds 0 post-move increment and resets delay for Black.
    state = pressClock(state, 'white');
    assert.equal(state.remainingMs.white, 58_500);
    assert.equal(state.lastMoveDeltaMs.white, 0);
    assert.equal(state.activePlayer, 'black');
    assert.equal(state.delayRemainingMs, 5_000);
  });
});

describe('chess-clock flagging, pause/resume, turn switching & reset', () => {
  it('flags cleanly at 0 ms and locks further ticks, presses, and pauses', () => {
    let state = createInitialClock({ baseMinutes: 0.5, incrementSeconds: 0, mode: 'fischer' });
    state = pressClock(state, 'white'); // Black's turn (30_000 ms)
    assert.equal(state.activePlayer, 'black');

    state = tickClock(state, 29_500);
    assert.equal(state.remainingMs.black, 500);
    assert.equal(state.flaggedPlayer, null);

    // Overshooting tick clamps to 0 and flags Black.
    state = tickClock(state, 1_200);
    assert.equal(state.remainingMs.black, 0);
    assert.equal(state.flaggedPlayer, 'black');

    // Post-flag actions are no-ops.
    assert.equal(tickClock(state, 500), state);
    assert.equal(pressClock(state, 'black'), state);
    assert.equal(togglePause(state), state);
  });

  it('flags under Simple Delay only after delay expires', () => {
    let state = createInitialClock({ baseMinutes: 0.5, incrementSeconds: 4, mode: 'simple-delay' });
    state = pressClock(state, 'black'); // White active with 4 s delay + 30 s main
    state = tickClock(state, 30_000);
    assert.equal(state.remainingMs.white, 4_000);
    assert.equal(state.flaggedPlayer, null);

    state = tickClock(state, 4_000);
    assert.equal(state.remainingMs.white, 0);
    assert.equal(state.flaggedPlayer, 'white');
  });

  it('handles pause and resume safely and ignores inactive player presses', () => {
    let state = createInitialClock({ baseMinutes: 3, incrementSeconds: 2, mode: 'fischer' });
    // Cannot pause before game starts.
    assert.equal(togglePause(state), state);

    state = pressClock(state, 'black'); // White active
    // Pressing Black while White is active is ignored.
    assert.equal(pressClock(state, 'black'), state);

    state = togglePause(state);
    assert.equal(state.paused, true);
    assert.equal(tickClock(state, 5_000), state);
    assert.equal(pressClock(state, 'white'), state);

    state = togglePause(state);
    assert.equal(state.paused, false);
    state = tickClock(state, 1_000);
    assert.equal(state.remainingMs.white, 179_000);

    // Ignore non-positive or NaN tick deltas.
    assert.equal(tickClock(state, 0), state);
    assert.equal(tickClock(state, -50), state);
    assert.equal(tickClock(state, Number.NaN), state);

    // Reset restores clean initial state or applies new config.
    const sameReset = resetClock(state);
    assert.equal(sameReset.remainingMs.white, 180_000);
    assert.equal(sameReset.activePlayer, null);
    assert.equal(sameReset.moves.white, 0);

    const newReset = resetClock(state, { baseMinutes: 5, incrementSeconds: 0, mode: 'fischer' });
    assert.equal(newReset.remainingMs.white, 300_000);
    assert.equal(newReset.config.baseMinutes, 5);
  });
});

describe('chess-clock formatting helpers', () => {
  it('switches to tenths of a second strictly below 20 seconds', () => {
    assert.equal(TENTHS_THRESHOLD_MS, 20_000);
    assert.equal(formatClockTime(180_000), '03:00');
    assert.equal(formatClockTime(20_000), '00:20');
    assert.equal(formatClockTime(19_999), '00:19.9');
    assert.equal(formatClockTime(10_250), '00:10.2');
    assert.equal(formatClockTime(99), '00:00.1');
    assert.equal(formatClockTime(0), '00:00.0');
    assert.equal(formatClockTime(3_661_000), '1:01:01');
    assert.equal(formatClockTime(3_661_500, true), '1:01:01.5');
    assert.equal(formatClockTime(-500), '00:00.0');
    assert.equal(formatClockTime(Number.NaN), '00:00.0');
  });

  it('formats delay seconds and time control summary', () => {
    assert.equal(formatDelaySeconds(0), '0.0');
    assert.equal(formatDelaySeconds(10), '0.1');
    assert.equal(formatDelaySeconds(2_340), '2.4');
    assert.equal(formatDelaySeconds(5_000), '5.0');
    assert.equal(formatDelaySeconds(-100), '0.0');

    assert.equal(
      formatTimeControlSummary({ baseMinutes: 3, incrementSeconds: 2, mode: 'fischer' }),
      '3+2',
    );
    assert.equal(
      formatTimeControlSummary({ baseMinutes: 0.5, incrementSeconds: 1.5, mode: 'bronstein' }),
      '0.5+1.5',
    );
    assert.equal(
      formatTimeControlSummary({ baseMinutes: 0.75, incrementSeconds: 1.25, mode: 'fischer' }),
      '0.75+1.25',
    );
    assert.equal(
      formatTimeControlSummary({ baseMinutes: 180, incrementSeconds: 0.333, mode: 'fischer' }),
      '180+0.33',
    );
  });
});

describe('chess-clock uncharged time and keyboard shortcuts', () => {
  const running = () =>
    pressClock(createInitialClock({ baseMinutes: 0.5, incrementSeconds: 2, mode: 'fischer' }), 'black');

  it('charges the time since the last update before a press or pause', () => {
    const state = tickClock(running(), 29_990);
    const inTime = pressClockAt(state, 'white', 9);
    assert.equal(inTime.switched, true);
    assert.equal(inTime.state.remainingMs.white, 2_001);
    const late = pressClockAt(state, 'white', 10);
    assert.equal(late.switched, false);
    assert.equal(late.state.flaggedPlayer, 'white');
    assert.equal(late.state.remainingMs.white, 0);
    assert.equal(togglePauseAt(running(), 16).remainingMs.white, 29_984);
    assert.equal(togglePauseAt(state, 10).paused, false);
    assert.equal(pressClockAt(running(), 'white', 0).state.remainingMs.white, 32_000);
  });

  it('acts once on a held key and leaves form fields, buttons and a stopped clock alone', () => {
    const state = running();
    const space = { key: ' ', code: 'Space' };
    assert.deepEqual(shortcutAction(space, state), { preventDefault: true, action: 'press' });
    assert.deepEqual(shortcutAction({ ...space, repeat: true }, state), {
      preventDefault: true,
      action: null,
    });
    assert.equal(shortcutAction({ key: 'Enter' }, state).action, 'press');
    assert.equal(shortcutAction({ key: 'p' }, state).action, 'toggle-pause');
    assert.equal(shortcutAction({ key: 'P', repeat: true }, state).action, null);
    const ignored = { preventDefault: false, action: null };
    assert.deepEqual(shortcutAction({ ...space, targetTag: 'INPUT' }, state), ignored);
    assert.deepEqual(shortcutAction({ ...space, targetTag: 'BUTTON' }, state), ignored);
    assert.deepEqual(shortcutAction(space, togglePause(state)), ignored);
    assert.deepEqual(shortcutAction({ key: 'a' }, state), ignored);
  });

  it('releases focus after a pointer click so Space and Enter switch the turn', () => {
    const state = running();
    // What the next key sees: the page body after a released click, the button otherwise.
    const targetAfterClick = (detail: number) => (releasesFocusAfterClick(detail) ? 'BODY' : 'BUTTON');
    for (const key of [' ', 'Enter']) {
      for (const detail of [1, 2]) {
        const result = shortcutAction({ key, targetTag: targetAfterClick(detail) }, state);
        assert.equal(result.action, 'press', `${key} after click ${detail}`);
      }
      // Keyboard activation (detail 0) keeps focus, so the button keeps its own behaviour.
      const kept = shortcutAction({ key, targetTag: targetAfterClick(0) }, state);
      assert.deepEqual(kept, { preventDefault: false, action: null });
    }
    assert.equal(releasesFocusAfterClick(Number.NaN), false);
    const resume = shortcutAction({ key: 'p', targetTag: 'BODY' }, togglePause(state));
    assert.equal(resume.action, 'toggle-pause');
  });

  it('leaves Space and Enter to a focused disclosure summary', () => {
    const ignored = { preventDefault: false, action: null };
    for (const key of [' ', 'Enter']) {
      assert.deepEqual(shortcutAction({ key, targetTag: 'SUMMARY' }, running()), ignored);
    }
    assert.equal(shortcutAction({ key: 'p', targetTag: 'SUMMARY' }, running()).action, 'toggle-pause');
    assert.equal(shortcutAction({ key: ' ', targetTag: 'DIV' }, running()).action, 'press');
  });

  it('wires the component to these helpers', () => {
    const app = fs.readFileSync(new URL('../src/apps/chess-clock/App.tsx', import.meta.url), 'utf8');
    const calls = [
      'shortcutAction(',
      'pressClockAt(',
      'togglePauseAt(',
      'releasesFocusAfterClick(e.detail)',
      'repeat: e.repeat',
    ];
    for (const call of calls) {
      assert.ok(app.includes(call), call);
    }
  });
});
