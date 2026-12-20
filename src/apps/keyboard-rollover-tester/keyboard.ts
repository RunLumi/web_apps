export type LayoutId = 'ansi-104' | 'tkl-87' | 'compact-61';

export type KeyGroup =
  | 'alpha'
  | 'number'
  | 'modifier'
  | 'function'
  | 'nav'
  | 'arrow'
  | 'numpad'
  | 'space';

export type KeySpec = {
  code: string;
  label: string;
  subLabel?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  group: KeyGroup;
  isModifier?: boolean;
};

export type KeyboardLayout = {
  id: LayoutId;
  totalWidth: number;
  totalHeight: number;
  keyCount: number;
  keys: KeySpec[];
};

export type KeyVisualState = 'untested' | 'held' | 'tested' | 'chatter';

export type RolloverClass = 'none' | '2kro' | '6kro' | 'nkro';

export type KeyMetric = {
  code: string;
  label: string;
  lastKey: string;
  pressCount: number;
  repeatCount: number;
  lastDownAt: number | null;
  lastUpAt: number | null;
  lastHoldMs: number | null;
  minGapMs: number | null;
  chatterCount: number;
};

export type KeyEventRecord = {
  id: number;
  type: 'down' | 'up';
  code: string;
  key: string;
  timestampMs: number;
  repeat: boolean;
  simultaneousCount: number;
  holdDurationMs: number | null;
  gapMs: number | null;
  chatterFlag: boolean;
  location: number;
};

export type ChordPreset = {
  id: string;
  nameKey: string;
  descKey: string;
  codes: readonly string[];
};

export type ChordStatus = {
  id: string;
  codes: readonly string[];
  matchedCodes: string[];
  activeNow: boolean;
  peakMatched: number;
  passed: boolean;
};

export type CoverageStats = {
  tested: number;
  total: number;
  percent: number;
};

export type SessionState = {
  heldCodes: string[];
  testedCodes: string[];
  chatterCodes: string[];
  peakRollover: number;
  peakNonModifierRollover: number;
  totalPresses: number;
  totalChatterEvents: number;
  lastEvent: KeyEventRecord | null;
  eventLog: KeyEventRecord[];
  metricsByCode: Record<string, KeyMetric>;
  chordPeaks: Record<string, number>;
  nextEventId: number;
};

export type KeyInputEvent = {
  type: 'down' | 'up';
  code: string;
  key: string;
  timestampMs: number;
  repeat?: boolean;
  location?: number;
};

export type ReportMeta = {
  model: string;
  switchType: string;
  note: string;
  isoDate: string;
  preventDefaultEnabled: boolean;
  chatterThresholdMs: number;
};

export type ReportLabels = {
  title: string;
  dateLabel: string;
  layoutLabel: string;
  layoutName: string;
  modelLabel: string;
  switchLabel: string;
  noteLabel: string;
  unspecified: string;
  preventDefaultLabel: string;
  enabled: string;
  disabled: string;
  thresholdLabel: string;
  summaryHeading: string;
  peakRolloverLabel: string;
  peakNonModLabel: string;
  rolloverClassLabel: string;
  rolloverClassText: string;
  coverageLabel: string;
  totalPressesLabel: string;
  chatterCountLabel: string;
  chatterHeading: string;
  noChatterLine: string;
  chatterColCode: string;
  chatterColKey: string;
  chatterColMinGap: string;
  chatterColHits: string;
  chordsHeading: string;
  chordColName: string;
  chordColCombo: string;
  chordColPeak: string;
  chordColStatus: string;
  chordPass: string;
  chordIncomplete: string;
  chordNames: Record<string, string>;
  untestedHeading: string;
  allTestedLine: string;
  footerNote: string;
};

export const CHATTER_THRESHOLD_MS = 30;
export const MAX_CHATTER_THRESHOLD_MS = 100;
export const MIN_CHATTER_THRESHOLD_MS = 5;
export const MAX_EVENT_LOG = 100;
export const MAX_KEY_LABEL_LENGTH = 32;
export const MAX_MODEL_LENGTH = 100;
export const MAX_SWITCH_LENGTH = 80;
export const MAX_NOTE_LENGTH = 240;

export const LAYOUT_IDS: readonly LayoutId[] = ['ansi-104', 'tkl-87', 'compact-61'];

export const MODIFIER_CODES: ReadonlySet<string> = new Set<string>([
  'ShiftLeft',
  'ShiftRight',
  'ControlLeft',
  'ControlRight',
  'AltLeft',
  'AltRight',
  'MetaLeft',
  'MetaRight',
]);

export const PREVENT_DEFAULT_CODES: ReadonlySet<string> = new Set<string>([
  'Tab',
  'Space',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'PageUp',
  'PageDown',
  'Home',
  'End',
  'AltLeft',
  'AltRight',
  'ContextMenu',
  'F1',
  'F2',
  'F3',
  'F4',
  'F5',
  'F6',
  'F7',
  'F8',
  'F9',
  'F10',
  'F11',
  'F12',
  'Slash',
  'Quote',
  'Backspace',
]);

export const GAMING_CHORDS: readonly ChordPreset[] = [
  {
    id: 'wasd-fps',
    nameKey: 'chordWasdName',
    descKey: 'chordWasdDesc',
    codes: ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ControlLeft'],
  },
  {
    id: 'moba-cast',
    nameKey: 'chordMobaName',
    descKey: 'chordMobaDesc',
    codes: ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyA', 'KeyS', 'KeyD'],
  },
  {
    id: 'alpha-top',
    nameKey: 'chordTopRowName',
    descKey: 'chordTopRowDesc',
    codes: ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU'],
  },
  {
    id: 'alpha-home',
    nameKey: 'chordHomeRowName',
    descKey: 'chordHomeRowDesc',
    codes: ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ'],
  },
  {
    id: 'dual-shift',
    nameKey: 'chordDualShiftName',
    descKey: 'chordDualShiftDesc',
    codes: ['ShiftLeft', 'ShiftRight', 'Space', 'KeyT', 'KeyH', 'KeyE'],
  },
];

function makeRowKeys(
  specs: ReadonlyArray<{ code: string; label: string; subLabel?: string; w?: number; h?: number; group: KeyGroup; isModifier?: boolean }>,
  startX: number,
  y: number,
): KeySpec[] {
  const result: KeySpec[] = [];
  let cursorX = startX;
  for (const item of specs) {
    const w = item.w ?? 1;
    const h = item.h ?? 1;
    const key: KeySpec = {
      code: item.code,
      label: item.label,
      x: Math.round(cursorX * 100) / 100,
      y: Math.round(y * 100) / 100,
      w,
      h,
      group: item.group,
    };
    if (item.subLabel) key.subLabel = item.subLabel;
    if (item.isModifier) key.isModifier = true;
    result.push(key);
    cursorX += w;
  }
  return result;
}

function buildMain60Keys(yOffset: number): KeySpec[] {
  const row1 = makeRowKeys(
    [
      { code: 'Backquote', label: '`', subLabel: '~', group: 'number' },
      { code: 'Digit1', label: '1', subLabel: '!', group: 'number' },
      { code: 'Digit2', label: '2', subLabel: '@', group: 'number' },
      { code: 'Digit3', label: '3', subLabel: '#', group: 'number' },
      { code: 'Digit4', label: '4', subLabel: '$', group: 'number' },
      { code: 'Digit5', label: '5', subLabel: '%', group: 'number' },
      { code: 'Digit6', label: '6', subLabel: '^', group: 'number' },
      { code: 'Digit7', label: '7', subLabel: '&', group: 'number' },
      { code: 'Digit8', label: '8', subLabel: '*', group: 'number' },
      { code: 'Digit9', label: '9', subLabel: '(', group: 'number' },
      { code: 'Digit0', label: '0', subLabel: ')', group: 'number' },
      { code: 'Minus', label: '-', subLabel: '_', group: 'number' },
      { code: 'Equal', label: '=', subLabel: '+', group: 'number' },
      { code: 'Backspace', label: 'Bksp', w: 2, group: 'modifier' },
    ],
    0,
    yOffset,
  );

  const row2 = makeRowKeys(
    [
      { code: 'Tab', label: 'Tab', w: 1.5, group: 'modifier' },
      { code: 'KeyQ', label: 'Q', group: 'alpha' },
      { code: 'KeyW', label: 'W', group: 'alpha' },
      { code: 'KeyE', label: 'E', group: 'alpha' },
      { code: 'KeyR', label: 'R', group: 'alpha' },
      { code: 'KeyT', label: 'T', group: 'alpha' },
      { code: 'KeyY', label: 'Y', group: 'alpha' },
      { code: 'KeyU', label: 'U', group: 'alpha' },
      { code: 'KeyI', label: 'I', group: 'alpha' },
      { code: 'KeyO', label: 'O', group: 'alpha' },
      { code: 'KeyP', label: 'P', group: 'alpha' },
      { code: 'BracketLeft', label: '[', subLabel: '{', group: 'alpha' },
      { code: 'BracketRight', label: ']', subLabel: '}', group: 'alpha' },
      { code: 'Backslash', label: '\\', subLabel: '|', w: 1.5, group: 'alpha' },
    ],
    0,
    yOffset + 1,
  );

  const row3 = makeRowKeys(
    [
      { code: 'CapsLock', label: 'Caps', w: 1.75, group: 'modifier' },
      { code: 'KeyA', label: 'A', group: 'alpha' },
      { code: 'KeyS', label: 'S', group: 'alpha' },
      { code: 'KeyD', label: 'D', group: 'alpha' },
      { code: 'KeyF', label: 'F', group: 'alpha' },
      { code: 'KeyG', label: 'G', group: 'alpha' },
      { code: 'KeyH', label: 'H', group: 'alpha' },
      { code: 'KeyJ', label: 'J', group: 'alpha' },
      { code: 'KeyK', label: 'K', group: 'alpha' },
      { code: 'KeyL', label: 'L', group: 'alpha' },
      { code: 'Semicolon', label: ';', subLabel: ':', group: 'alpha' },
      { code: 'Quote', label: "'", subLabel: '"', group: 'alpha' },
      { code: 'Enter', label: 'Enter', w: 2.25, group: 'modifier' },
    ],
    0,
    yOffset + 2,
  );

  const row4 = makeRowKeys(
    [
      { code: 'ShiftLeft', label: 'Shift', w: 2.25, group: 'modifier', isModifier: true },
      { code: 'KeyZ', label: 'Z', group: 'alpha' },
      { code: 'KeyX', label: 'X', group: 'alpha' },
      { code: 'KeyC', label: 'C', group: 'alpha' },
      { code: 'KeyV', label: 'V', group: 'alpha' },
      { code: 'KeyB', label: 'B', group: 'alpha' },
      { code: 'KeyN', label: 'N', group: 'alpha' },
      { code: 'KeyM', label: 'M', group: 'alpha' },
      { code: 'Comma', label: ',', subLabel: '<', group: 'alpha' },
      { code: 'Period', label: '.', subLabel: '>', group: 'alpha' },
      { code: 'Slash', label: '/', subLabel: '?', group: 'alpha' },
      { code: 'ShiftRight', label: 'Shift', w: 2.75, group: 'modifier', isModifier: true },
    ],
    0,
    yOffset + 3,
  );

  const row5 = makeRowKeys(
    [
      { code: 'ControlLeft', label: 'Ctrl', w: 1.25, group: 'modifier', isModifier: true },
      { code: 'MetaLeft', label: 'Win', w: 1.25, group: 'modifier', isModifier: true },
      { code: 'AltLeft', label: 'Alt', w: 1.25, group: 'modifier', isModifier: true },
      { code: 'Space', label: 'Space', w: 6.25, group: 'space' },
      { code: 'AltRight', label: 'Alt', w: 1.25, group: 'modifier', isModifier: true },
      { code: 'MetaRight', label: 'Win', w: 1.25, group: 'modifier', isModifier: true },
      { code: 'ContextMenu', label: 'Menu', w: 1.25, group: 'modifier' },
      { code: 'ControlRight', label: 'Ctrl', w: 1.25, group: 'modifier', isModifier: true },
    ],
    0,
    yOffset + 4,
  );

  return [...row1, ...row2, ...row3, ...row4, ...row5];
}

function buildFunctionAndNavKeys(): KeySpec[] {
  const esc: KeySpec[] = [
    { code: 'Escape', label: 'Esc', x: 0, y: 0, w: 1, h: 1, group: 'function' },
  ];
  const f1to4 = makeRowKeys(
    [
      { code: 'F1', label: 'F1', group: 'function' },
      { code: 'F2', label: 'F2', group: 'function' },
      { code: 'F3', label: 'F3', group: 'function' },
      { code: 'F4', label: 'F4', group: 'function' },
    ],
    2,
    0,
  );
  const f5to8 = makeRowKeys(
    [
      { code: 'F5', label: 'F5', group: 'function' },
      { code: 'F6', label: 'F6', group: 'function' },
      { code: 'F7', label: 'F7', group: 'function' },
      { code: 'F8', label: 'F8', group: 'function' },
    ],
    6.5,
    0,
  );
  const f9to12 = makeRowKeys(
    [
      { code: 'F9', label: 'F9', group: 'function' },
      { code: 'F10', label: 'F10', group: 'function' },
      { code: 'F11', label: 'F11', group: 'function' },
      { code: 'F12', label: 'F12', group: 'function' },
    ],
    11,
    0,
  );

  const navX = 15.5;
  const sysKeys = makeRowKeys(
    [
      { code: 'PrintScreen', label: 'PrtSc', group: 'nav' },
      { code: 'ScrollLock', label: 'ScrLk', group: 'nav' },
      { code: 'Pause', label: 'Pause', group: 'nav' },
    ],
    navX,
    0,
  );

  const mainY = 1.35;
  const navRow1 = makeRowKeys(
    [
      { code: 'Insert', label: 'Ins', group: 'nav' },
      { code: 'Home', label: 'Home', group: 'nav' },
      { code: 'PageUp', label: 'PgUp', group: 'nav' },
    ],
    navX,
    mainY,
  );
  const navRow2 = makeRowKeys(
    [
      { code: 'Delete', label: 'Del', group: 'nav' },
      { code: 'End', label: 'End', group: 'nav' },
      { code: 'PageDown', label: 'PgDn', group: 'nav' },
    ],
    navX,
    mainY + 1,
  );
  const arrows: KeySpec[] = [
    { code: 'ArrowUp', label: '↑', x: navX + 1, y: mainY + 3, w: 1, h: 1, group: 'arrow' },
    { code: 'ArrowLeft', label: '←', x: navX, y: mainY + 4, w: 1, h: 1, group: 'arrow' },
    { code: 'ArrowDown', label: '↓', x: navX + 1, y: mainY + 4, w: 1, h: 1, group: 'arrow' },
    { code: 'ArrowRight', label: '→', x: navX + 2, y: mainY + 4, w: 1, h: 1, group: 'arrow' },
  ];

  return [...esc, ...f1to4, ...f5to8, ...f9to12, ...sysKeys, ...navRow1, ...navRow2, ...arrows];
}

function buildNumpadKeys(): KeySpec[] {
  const npX = 19;
  const mainY = 1.35;
  const npRow1 = makeRowKeys(
    [
      { code: 'NumLock', label: 'Num', group: 'numpad' },
      { code: 'NumpadDivide', label: '/', group: 'numpad' },
      { code: 'NumpadMultiply', label: '*', group: 'numpad' },
      { code: 'NumpadSubtract', label: '-', group: 'numpad' },
    ],
    npX,
    mainY,
  );
  const npRow2 = makeRowKeys(
    [
      { code: 'Numpad7', label: '7', group: 'numpad' },
      { code: 'Numpad8', label: '8', group: 'numpad' },
      { code: 'Numpad9', label: '9', group: 'numpad' },
      { code: 'NumpadAdd', label: '+', h: 2, group: 'numpad' },
    ],
    npX,
    mainY + 1,
  );
  const npRow3 = makeRowKeys(
    [
      { code: 'Numpad4', label: '4', group: 'numpad' },
      { code: 'Numpad5', label: '5', group: 'numpad' },
      { code: 'Numpad6', label: '6', group: 'numpad' },
    ],
    npX,
    mainY + 2,
  );
  const npRow4 = makeRowKeys(
    [
      { code: 'Numpad1', label: '1', group: 'numpad' },
      { code: 'Numpad2', label: '2', group: 'numpad' },
      { code: 'Numpad3', label: '3', group: 'numpad' },
      { code: 'NumpadEnter', label: 'Ent', h: 2, group: 'numpad' },
    ],
    npX,
    mainY + 3,
  );
  const npRow5 = makeRowKeys(
    [
      { code: 'Numpad0', label: '0', w: 2, group: 'numpad' },
      { code: 'NumpadDecimal', label: '.', group: 'numpad' },
    ],
    npX,
    mainY + 4,
  );

  return [...npRow1, ...npRow2, ...npRow3, ...npRow4, ...npRow5];
}

const COMPACT_61_KEYS: KeySpec[] = buildMain60Keys(0);
const TKL_87_KEYS: KeySpec[] = [...buildFunctionAndNavKeys(), ...buildMain60Keys(1.35)];
const ANSI_104_KEYS: KeySpec[] = [...TKL_87_KEYS, ...buildNumpadKeys()];

export const KEYBOARD_LAYOUTS: Readonly<Record<LayoutId, KeyboardLayout>> = {
  'ansi-104': {
    id: 'ansi-104',
    totalWidth: 23,
    totalHeight: 6.35,
    keyCount: ANSI_104_KEYS.length,
    keys: ANSI_104_KEYS,
  },
  'tkl-87': {
    id: 'tkl-87',
    totalWidth: 18.5,
    totalHeight: 6.35,
    keyCount: TKL_87_KEYS.length,
    keys: TKL_87_KEYS,
  },
  'compact-61': {
    id: 'compact-61',
    totalWidth: 15,
    totalHeight: 5,
    keyCount: COMPACT_61_KEYS.length,
    keys: COMPACT_61_KEYS,
  },
};

const KEY_LABEL_LOOKUP: ReadonlyMap<string, string> = new Map<string, string>(
  ANSI_104_KEYS.map((key) => [key.code, key.label]),
);

export function isLayoutId(value: string): value is LayoutId {
  return value === 'ansi-104' || value === 'tkl-87' || value === 'compact-61';
}

export function getKeyLabel(code: string): string {
  const known = KEY_LABEL_LOOKUP.get(code);
  if (known) return known;
  return sanitizeText(code, MAX_KEY_LABEL_LENGTH) || 'Unknown';
}

export function sanitizeText(value: string, maxLen: number): string {
  return value.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

export function clampChatterThreshold(value: number): number {
  if (!Number.isFinite(value)) return CHATTER_THRESHOLD_MS;
  return Math.min(MAX_CHATTER_THRESHOLD_MS, Math.max(MIN_CHATTER_THRESHOLD_MS, Math.round(value)));
}

export function classifyRollover(peakRollover: number): RolloverClass {
  if (!Number.isFinite(peakRollover) || peakRollover <= 0) return 'none';
  if (peakRollover <= 2) return '2kro';
  if (peakRollover <= 6) return '6kro';
  return 'nkro';
}

export function createInitialSession(): SessionState {
  return {
    heldCodes: [],
    testedCodes: [],
    chatterCodes: [],
    peakRollover: 0,
    peakNonModifierRollover: 0,
    totalPresses: 0,
    totalChatterEvents: 0,
    lastEvent: null,
    eventLog: [],
    metricsByCode: {},
    chordPeaks: {},
    nextEventId: 1,
  };
}

export function processKeyEvent(
  state: SessionState,
  input: KeyInputEvent,
  chatterThresholdMs: number = CHATTER_THRESHOLD_MS,
): SessionState {
  const code = sanitizeText(input.code, MAX_KEY_LABEL_LENGTH);
  if (!code) return state;

  const threshold = clampChatterThreshold(chatterThresholdMs);
  const key = sanitizeText(input.key, MAX_KEY_LABEL_LENGTH) || code;
  const timestampMs = Number.isFinite(input.timestampMs) ? input.timestampMs : 0;
  const repeat = Boolean(input.repeat);
  const location = Number.isFinite(input.location) ? Math.max(0, Math.round(input.location ?? 0)) : 0;

  const heldSet = new Set<string>(state.heldCodes);
  const testedSet = new Set<string>(state.testedCodes);
  const chatterSet = new Set<string>(state.chatterCodes);

  const prevMetric = state.metricsByCode[code];
  const metric: KeyMetric = prevMetric
    ? { ...prevMetric }
    : {
        code,
        label: getKeyLabel(code),
        lastKey: key,
        pressCount: 0,
        repeatCount: 0,
        lastDownAt: null,
        lastUpAt: null,
        lastHoldMs: null,
        minGapMs: null,
        chatterCount: 0,
      };
  metric.lastKey = key;

  let gapMs: number | null = null;
  let holdDurationMs: number | null = null;
  let chatterFlag = false;
  let peakRollover = state.peakRollover;
  let peakNonModifierRollover = state.peakNonModifierRollover;
  let totalPresses = state.totalPresses;
  let totalChatterEvents = state.totalChatterEvents;
  let chordPeaks: Record<string, number> = state.chordPeaks;

  if (input.type === 'down') {
    if (repeat) {
      metric.repeatCount += 1;
      if (!heldSet.has(code)) {
        heldSet.add(code);
      }
    } else {
      if (metric.lastDownAt !== null && timestampMs >= metric.lastDownAt) {
        gapMs = Math.round((timestampMs - metric.lastDownAt) * 10) / 10;
        if (metric.minGapMs === null || gapMs < metric.minGapMs) {
          metric.minGapMs = gapMs;
        }
        if (gapMs < threshold) {
          chatterFlag = true;
          metric.chatterCount += 1;
          totalChatterEvents += 1;
          chatterSet.add(code);
        }
      }

      metric.lastDownAt = timestampMs;
      metric.pressCount += 1;
      totalPresses += 1;
      heldSet.add(code);
      testedSet.add(code);

      if (heldSet.size > peakRollover) {
        peakRollover = heldSet.size;
      }
      let nonModCount = 0;
      for (const activeCode of heldSet) {
        if (!MODIFIER_CODES.has(activeCode)) nonModCount += 1;
      }
      if (nonModCount > peakNonModifierRollover) {
        peakNonModifierRollover = nonModCount;
      }

      let updatedChordPeaks: Record<string, number> | null = null;
      for (const chord of GAMING_CHORDS) {
        let matched = 0;
        for (const c of chord.codes) {
          if (heldSet.has(c)) matched += 1;
        }
        const prevPeak = state.chordPeaks[chord.id] ?? 0;
        if (matched > prevPeak) {
          if (!updatedChordPeaks) updatedChordPeaks = { ...state.chordPeaks };
          updatedChordPeaks[chord.id] = matched;
        }
      }
      if (updatedChordPeaks) chordPeaks = updatedChordPeaks;
    }
  } else {
    heldSet.delete(code);
    testedSet.add(code);
    if (metric.lastDownAt !== null && timestampMs >= metric.lastDownAt) {
      holdDurationMs = Math.round((timestampMs - metric.lastDownAt) * 10) / 10;
      metric.lastHoldMs = holdDurationMs;
    }
    metric.lastUpAt = timestampMs;
  }

  const record: KeyEventRecord = {
    id: state.nextEventId,
    type: input.type,
    code,
    key,
    timestampMs,
    repeat,
    simultaneousCount: heldSet.size,
    holdDurationMs,
    gapMs,
    chatterFlag,
    location,
  };

  const nextLog = [record, ...state.eventLog];
  if (nextLog.length > MAX_EVENT_LOG) {
    nextLog.length = MAX_EVENT_LOG;
  }

  return {
    heldCodes: Array.from(heldSet),
    testedCodes: Array.from(testedSet),
    chatterCodes: Array.from(chatterSet),
    peakRollover,
    peakNonModifierRollover,
    totalPresses,
    totalChatterEvents,
    lastEvent: record,
    eventLog: nextLog,
    metricsByCode: {
      ...state.metricsByCode,
      [code]: metric,
    },
    chordPeaks,
    nextEventId: state.nextEventId + 1,
  };
}

export function releaseAllHeldKeys(state: SessionState): SessionState {
  if (state.heldCodes.length === 0) return state;
  return {
    ...state,
    heldCodes: [],
  };
}

export function getKeyVisualState(
  code: string,
  heldSet: ReadonlySet<string>,
  testedSet: ReadonlySet<string>,
  chatterSet: ReadonlySet<string>,
): KeyVisualState {
  if (heldSet.has(code)) return 'held';
  if (chatterSet.has(code)) return 'chatter';
  if (testedSet.has(code)) return 'tested';
  return 'untested';
}

export function computeCoverage(
  layout: KeyboardLayout,
  testedCodes: readonly string[] | ReadonlySet<string>,
): CoverageStats {
  const testedSet = testedCodes instanceof Set ? testedCodes : new Set<string>(testedCodes);
  let tested = 0;
  for (const key of layout.keys) {
    if (testedSet.has(key.code)) tested += 1;
  }
  const total = layout.keys.length;
  const percent = total > 0 ? Math.round((tested / total) * 1000) / 10 : 0;
  return { tested, total, percent };
}

export function getUntestedKeys(
  layout: KeyboardLayout,
  testedCodes: readonly string[] | ReadonlySet<string>,
): KeySpec[] {
  const testedSet = testedCodes instanceof Set ? testedCodes : new Set<string>(testedCodes);
  return layout.keys.filter((key) => !testedSet.has(key.code));
}

export function evaluateChords(state: SessionState): ChordStatus[] {
  const heldSet = new Set<string>(state.heldCodes);
  return GAMING_CHORDS.map((chord) => {
    const matchedCodes = chord.codes.filter((code) => heldSet.has(code));
    const peakMatched = state.chordPeaks[chord.id] ?? 0;
    return {
      id: chord.id,
      codes: chord.codes,
      matchedCodes,
      activeNow: matchedCodes.length === chord.codes.length,
      peakMatched,
      passed: peakMatched >= chord.codes.length,
    };
  });
}

export function formatChordCombo(codes: readonly string[]): string {
  return codes.map((code) => getKeyLabel(code)).join('+');
}

function escapeMdCell(value: string): string {
  return value.replaceAll('|', '\\|').replace(/[\r\n]+/g, ' ').trim();
}

export function getChatterKeyMetrics(state: SessionState): KeyMetric[] {
  return state.chatterCodes
    .map((code) => state.metricsByCode[code])
    .filter((item): item is KeyMetric => Boolean(item))
    .sort((a, b) => (a.minGapMs ?? Infinity) - (b.minGapMs ?? Infinity));
}

export function buildMarkdownReport(
  state: SessionState,
  layout: KeyboardLayout,
  meta: ReportMeta,
  labels: ReportLabels,
): string {
  const coverage = computeCoverage(layout, state.testedCodes);
  const chatterList = getChatterKeyMetrics(state);
  const chordStatuses = evaluateChords(state);
  const untested = getUntestedKeys(layout, state.testedCodes);

  const model = sanitizeText(meta.model, MAX_MODEL_LENGTH) || labels.unspecified;
  const switchType = sanitizeText(meta.switchType, MAX_SWITCH_LENGTH) || labels.unspecified;
  const note = sanitizeText(meta.note, MAX_NOTE_LENGTH);

  const lines: string[] = [
    `# ${labels.title}`,
    '',
    `- **${labels.dateLabel}:** ${escapeMdCell(meta.isoDate)}`,
    `- **${labels.layoutLabel}:** ${escapeMdCell(labels.layoutName)} (${layout.keyCount})`,
    `- **${labels.modelLabel}:** ${escapeMdCell(model)}`,
    `- **${labels.switchLabel}:** ${escapeMdCell(switchType)}`,
    `- **${labels.preventDefaultLabel}:** ${meta.preventDefaultEnabled ? labels.enabled : labels.disabled}`,
    `- **${labels.thresholdLabel}:** < ${clampChatterThreshold(meta.chatterThresholdMs)} ms`,
  ];

  if (note) {
    lines.push(`- **${labels.noteLabel}:** ${escapeMdCell(note)}`);
  }

  lines.push(
    '',
    `## ${labels.summaryHeading}`,
    '',
    `- **${labels.peakRolloverLabel}:** ${state.peakRollover}`,
    `- **${labels.peakNonModLabel}:** ${state.peakNonModifierRollover}`,
    `- **${labels.rolloverClassLabel}:** ${escapeMdCell(labels.rolloverClassText)}`,
    `- **${labels.coverageLabel}:** ${coverage.tested} / ${coverage.total} (${coverage.percent}%)`,
    `- **${labels.totalPressesLabel}:** ${state.totalPresses}`,
    `- **${labels.chatterCountLabel}:** ${state.totalChatterEvents}`,
    '',
    `## ${labels.chatterHeading}`,
    '',
  );

  if (chatterList.length === 0) {
    lines.push(labels.noChatterLine);
  } else {
    lines.push(
      `| ${labels.chatterColCode} | ${labels.chatterColKey} | ${labels.chatterColMinGap} | ${labels.chatterColHits} |`,
      '| --- | --- | --- | --- |',
    );
    for (const metric of chatterList) {
      lines.push(
        `| \`${escapeMdCell(metric.code)}\` | ${escapeMdCell(metric.label)} | ${metric.minGapMs ?? '-'} ms | ${metric.chatterCount} |`,
      );
    }
  }

  lines.push('', `## ${labels.chordsHeading}`, '');
  lines.push(
    `| ${labels.chordColName} | ${labels.chordColCombo} | ${labels.chordColPeak} | ${labels.chordColStatus} |`,
    '| --- | --- | --- | --- |',
  );
  for (const chord of chordStatuses) {
    const chordName = labels.chordNames[chord.id] ?? chord.id;
    lines.push(
      `| ${escapeMdCell(chordName)} | \`${formatChordCombo(chord.codes)}\` | ${chord.peakMatched} / ${chord.codes.length} | ${chord.passed ? labels.chordPass : labels.chordIncomplete} |`,
    );
  }

  lines.push('', `## ${labels.untestedHeading} (${untested.length})`, '');
  if (untested.length === 0) {
    lines.push(labels.allTestedLine);
  } else {
    lines.push(untested.map((key) => `\`${key.code}\``).join(', '));
  }

  lines.push('', '---', labels.footerNote);
  return lines.join('\n');
}

export function buildJsonReport(
  state: SessionState,
  layout: KeyboardLayout,
  meta: ReportMeta,
  labels: ReportLabels,
): string {
  const coverage = computeCoverage(layout, state.testedCodes);
  const chatterList = getChatterKeyMetrics(state).map((metric) => ({
    code: metric.code,
    label: metric.label,
    minGapMs: metric.minGapMs,
    chatterCount: metric.chatterCount,
    pressCount: metric.pressCount,
  }));
  const chords = evaluateChords(state).map((chord) => ({
    id: chord.id,
    name: labels.chordNames[chord.id] ?? chord.id,
    combo: formatChordCombo(chord.codes),
    peakMatched: chord.peakMatched,
    required: chord.codes.length,
    passed: chord.passed,
  }));
  const untestedCodes = getUntestedKeys(layout, state.testedCodes).map((key) => key.code);

  const payload = {
    schema: 'lumi-keyboard-rollover-qa/v1',
    date: meta.isoDate,
    layout: {
      id: layout.id,
      name: labels.layoutName,
      totalKeys: layout.keyCount,
    },
    hardware: {
      model: sanitizeText(meta.model, MAX_MODEL_LENGTH) || null,
      switchType: sanitizeText(meta.switchType, MAX_SWITCH_LENGTH) || null,
      note: sanitizeText(meta.note, MAX_NOTE_LENGTH) || null,
    },
    settings: {
      preventDefaultEnabled: meta.preventDefaultEnabled,
      chatterThresholdMs: clampChatterThreshold(meta.chatterThresholdMs),
    },
    summary: {
      peakRollover: state.peakRollover,
      peakNonModifierRollover: state.peakNonModifierRollover,
      rolloverClass: classifyRollover(state.peakRollover),
      testedKeys: coverage.tested,
      totalKeys: coverage.total,
      coveragePercent: coverage.percent,
      totalPresses: state.totalPresses,
      totalChatterEvents: state.totalChatterEvents,
    },
    chatterAlerts: chatterList,
    gamingChords: chords,
    untestedCodes,
  };

  return JSON.stringify(payload, null, 2);
}
