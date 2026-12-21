export type CombatantRole = 'pc' | 'monster' | 'npc' | 'lair';

export const ROLE_ORDER: readonly CombatantRole[] = ['pc', 'monster', 'npc', 'lair'];

export type ConditionId =
  | 'concentrating'
  | 'prone'
  | 'poisoned'
  | 'stunned'
  | 'blinded'
  | 'deafened'
  | 'restrained'
  | 'invisible'
  | 'frightened'
  | 'charmed'
  | 'paralyzed'
  | 'blessed';

export const CONDITION_ORDER: readonly ConditionId[] = [
  'concentrating',
  'prone',
  'poisoned',
  'stunned',
  'blinded',
  'deafened',
  'restrained',
  'invisible',
  'frightened',
  'charmed',
  'paralyzed',
  'blessed',
];

export type PresetId = 'goblin-ambush' | 'crypt-skeletons' | 'young-dragon-lair';

export const PRESET_ORDER: readonly PresetId[] = [
  'goblin-ambush',
  'crypt-skeletons',
  'young-dragon-lair',
];

export const BOUNDS = {
  minInit: -20,
  maxInit: 99,
  minDexMod: -10,
  maxDexMod: 20,
  minHp: 0,
  maxHp: 9999,
  minTempHp: 0,
  maxTempHp: 9999,
  minAc: 0,
  maxAc: 99,
  minRound: 1,
  maxRound: 999,
  maxNameLength: 60,
  maxNotesLength: 300,
  maxCombatants: 60,
  maxUndoStack: 20,
  maxLogEntries: 80,
  maxDeltaAmount: 9999,
  maxJsonBytes: 200_000,
} as const;

export type Combatant = {
  id: string;
  name: string;
  role: CombatantRole;
  initiative: number;
  dexMod: number;
  hp: number;
  maxHp: number;
  tempHp: number;
  ac: number;
  conditions: ConditionId[];
  notes: string;
};

export type NewCombatantInput = {
  name: string;
  role: CombatantRole;
  initiative: number;
  dexMod: number;
  hp: number;
  maxHp: number;
  tempHp: number;
  ac: number;
  notes: string;
};

export type HpHistoryEntry = {
  id: string;
  combatantId: string;
  combatantName: string;
  delta: number;
  prevHp: number;
  prevTempHp: number;
  nextHp: number;
  nextTempHp: number;
  absorbedByTemp: number;
  round: number;
  kind: 'damage' | 'heal' | 'temp';
};

export type LogEntryKind =
  | 'start'
  | 'turn'
  | 'damage'
  | 'heal'
  | 'temp'
  | 'undo'
  | 'roll'
  | 'condition_on'
  | 'condition_off'
  | 'add'
  | 'duplicate'
  | 'remove'
  | 'reset';

export type LogEntry = {
  id: string;
  round: number;
  kind: LogEntryKind;
  combatantName: string;
  amount?: number;
  tempAbsorbed?: number;
  detail?: string;
};

export type EncounterState = {
  round: number;
  activeCombatantId: string | null;
  autoSkipDefeated: boolean;
  presetId: PresetId | 'custom';
  combatants: Combatant[];
  hpHistory: HpHistoryEntry[];
  log: LogEntry[];
  nextId: number;
};

export type CombatErrorKey =
  | 'errNameRequired'
  | 'errNameTooLong'
  | 'errInitRange'
  | 'errDexModRange'
  | 'errMaxHpRange'
  | 'errCurrentHpRange'
  | 'errTempHpRange'
  | 'errAcRange'
  | 'errNotesTooLong'
  | 'errMaxCombatants';

export type ImportErrorKey =
  | 'errImportTooLarge'
  | 'errImportInvalidJson'
  | 'errImportBadFormat'
  | 'errImportEmpty';

export type EncounterSummary = {
  total: number;
  active: number;
  defeated: number;
  pcsAlive: number;
  pcsTotal: number;
  enemiesAlive: number;
  enemiesTotal: number;
  totalHpRemaining: number;
  totalMaxHp: number;
};

export type LogLabels = {
  header: string;
  roundLabel: string;
  activeTurnLabel: string;
  orderHeading: string;
  logHeading: string;
  hpLabel: string;
  tempLabel: string;
  acLabel: string;
  lairTag: string;
  defeatedTag: string;
  conditions: Record<ConditionId, string>;
  roles: Record<CombatantRole, string>;
  formatEvent: (entry: LogEntry) => string;
};

const VALID_ROLES: ReadonlySet<string> = new Set<string>(ROLE_ORDER);
const VALID_CONDITIONS: ReadonlySet<string> = new Set<string>(CONDITION_ORDER);

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

function appendLog(log: readonly LogEntry[], entry: LogEntry): LogEntry[] {
  const next: LogEntry[] = [...log, entry];
  if (next.length > BOUNDS.maxLogEntries) {
    return next.slice(next.length - BOUNDS.maxLogEntries);
  }
  return next;
}

function pushHistory(
  history: readonly HpHistoryEntry[],
  entry: HpHistoryEntry,
): HpHistoryEntry[] {
  const next: HpHistoryEntry[] = [...history, entry];
  if (next.length > BOUNDS.maxUndoStack) {
    return next.slice(next.length - BOUNDS.maxUndoStack);
  }
  return next;
}

/**
 * Deterministic PRNG (mulberry32) for reproducible dice rolls in tests and replays.
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rollD20(rng: () => number = Math.random): number {
  const sample = rng();
  if (!Number.isFinite(sample)) return 1;
  const clamped = Math.max(0, Math.min(0.9999999, sample));
  return Math.floor(clamped * 20) + 1;
}

export function sortCombatants(combatants: readonly Combatant[]): Combatant[] {
  return [...combatants].sort((a, b) => {
    if (b.initiative !== a.initiative) return b.initiative - a.initiative;
    if (b.dexMod !== a.dexMod) return b.dexMod - a.dexMod;
    const nameCmp = a.name.localeCompare(b.name, 'en', { numeric: true, sensitivity: 'base' });
    if (nameCmp !== 0) return nameCmp;
    return a.id.localeCompare(b.id);
  });
}

export function isDefeated(c: Combatant): boolean {
  return c.role !== 'lair' && c.maxHp > 0 && c.hp <= 0;
}

export function isBloodied(c: Combatant): boolean {
  return c.role !== 'lair' && c.maxHp > 0 && c.hp > 0 && c.hp <= Math.floor(c.maxHp / 2);
}

export function getHpFraction(c: Combatant): number {
  if (c.role === 'lair' || c.maxHp <= 0) return 0;
  return Math.max(0, Math.min(1, c.hp / c.maxHp));
}

export function getEncounterSummary(combatants: readonly Combatant[]): EncounterSummary {
  const trackable: Combatant[] = combatants.filter((c) => c.role !== 'lair');
  const pcs: Combatant[] = trackable.filter((c) => c.role === 'pc');
  const enemies: Combatant[] = trackable.filter((c) => c.role === 'monster');
  const defeatedList: Combatant[] = trackable.filter((c) => isDefeated(c));
  const hpValues: number[] = trackable.map((c) => (c.maxHp > 0 ? Math.max(0, c.hp) : 0));
  const maxHpValues: number[] = trackable.map((c) => Math.max(0, c.maxHp));

  const totalHpRemaining = hpValues.reduce((sum, v) => sum + v, 0);
  const totalMaxHp = maxHpValues.reduce((sum, v) => sum + v, 0);

  return {
    total: combatants.length,
    active: trackable.length - defeatedList.length,
    defeated: defeatedList.length,
    pcsAlive: pcs.filter((c) => !isDefeated(c)).length,
    pcsTotal: pcs.length,
    enemiesAlive: enemies.filter((c) => !isDefeated(c)).length,
    enemiesTotal: enemies.length,
    totalHpRemaining,
    totalMaxHp,
  };
}

export function buildPresetCombatants(presetId: PresetId): Combatant[] {
  if (presetId === 'crypt-skeletons') {
    return [
      {
        id: 'c-1',
        name: 'Lyra Dawnblade',
        role: 'pc',
        initiative: 19,
        dexMod: 2,
        hp: 34,
        maxHp: 38,
        tempHp: 4,
        ac: 18,
        conditions: ['blessed'],
        notes: 'Turn Undead, Divine Smite',
      },
      {
        id: 'c-2',
        name: 'Crypt Wight',
        role: 'monster',
        initiative: 16,
        dexMod: 2,
        hp: 45,
        maxHp: 45,
        tempHp: 0,
        ac: 14,
        conditions: [],
        notes: 'Life Drain, Longbow',
      },
      {
        id: 'c-3',
        name: 'Bran Oakshield',
        role: 'pc',
        initiative: 13,
        dexMod: 1,
        hp: 41,
        maxHp: 46,
        tempHp: 0,
        ac: 17,
        conditions: [],
        notes: 'Protection Fighting Style',
      },
      {
        id: 'c-4',
        name: 'Sera Mistwalker',
        role: 'pc',
        initiative: 11,
        dexMod: 3,
        hp: 26,
        maxHp: 26,
        tempHp: 0,
        ac: 14,
        conditions: ['concentrating'],
        notes: 'Spirit Guardians / Guiding Bolt',
      },
      {
        id: 'c-5',
        name: 'Skeleton 1',
        role: 'monster',
        initiative: 9,
        dexMod: 2,
        hp: 13,
        maxHp: 13,
        tempHp: 0,
        ac: 13,
        conditions: [],
        notes: 'Shortsword, vulnerable bludgeoning',
      },
      {
        id: 'c-6',
        name: 'Skeleton 2',
        role: 'monster',
        initiative: 9,
        dexMod: 2,
        hp: 5,
        maxHp: 13,
        tempHp: 0,
        ac: 13,
        conditions: ['prone'],
        notes: 'Near sarcophagus',
      },
      {
        id: 'c-7',
        name: 'Skeleton Archer',
        role: 'monster',
        initiative: 6,
        dexMod: 2,
        hp: 13,
        maxHp: 13,
        tempHp: 0,
        ac: 13,
        conditions: [],
        notes: 'High ledge cover (+2 AC)',
      },
    ];
  }

  if (presetId === 'young-dragon-lair') {
    return [
      {
        id: 'c-1',
        name: 'Lair Action: Toxic Mist',
        role: 'lair',
        initiative: 20,
        dexMod: 0,
        hp: 0,
        maxHp: 0,
        tempHp: 0,
        ac: 0,
        conditions: [],
        notes: 'Init 20 (loses ties), CON DC 13 or poisoned',
      },
      {
        id: 'c-2',
        name: 'Vaelen Swiftarrow',
        role: 'pc',
        initiative: 18,
        dexMod: 4,
        hp: 42,
        maxHp: 44,
        tempHp: 0,
        ac: 16,
        conditions: ['invisible'],
        notes: 'Hunter Mark, Longbow x2',
      },
      {
        id: 'c-3',
        name: 'Young Green Dragon',
        role: 'monster',
        initiative: 15,
        dexMod: 1,
        hp: 112,
        maxHp: 136,
        tempHp: 0,
        ac: 18,
        conditions: [],
        notes: 'Poison Breath (Recharge 5-6), Multiattack x3',
      },
      {
        id: 'c-4',
        name: 'Mira Hearthwarden',
        role: 'pc',
        initiative: 13,
        dexMod: 0,
        hp: 36,
        maxHp: 50,
        tempHp: 8,
        ac: 19,
        conditions: ['concentrating', 'blessed'],
        notes: 'Aura of Protection +3',
      },
      {
        id: 'c-5',
        name: 'Doran Runecaster',
        role: 'pc',
        initiative: 10,
        dexMod: 2,
        hp: 29,
        maxHp: 34,
        tempHp: 0,
        ac: 15,
        conditions: ['poisoned'],
        notes: 'Counterspell ready',
      },
      {
        id: 'c-6',
        name: 'Kobold Guard 1',
        role: 'monster',
        initiative: 7,
        dexMod: 2,
        hp: 5,
        maxHp: 5,
        tempHp: 0,
        ac: 12,
        conditions: [],
        notes: 'Pack Tactics, Dagger',
      },
    ];
  }

  // Default: Goblin Ambush (3 PCs + 3 Monsters)
  return [
    {
      id: 'c-1',
      name: 'Aria Stormwind',
      role: 'pc',
      initiative: 18,
      dexMod: 3,
      hp: 28,
      maxHp: 32,
      tempHp: 0,
      ac: 15,
      conditions: ['concentrating'],
      notes: 'Bless active, Fire Bolt +6',
    },
    {
      id: 'c-2',
      name: 'Goblin Boss',
      role: 'monster',
      initiative: 16,
      dexMod: 2,
      hp: 21,
      maxHp: 21,
      tempHp: 0,
      ac: 17,
      conditions: [],
      notes: 'Redirect Attack, Scimitar x2',
    },
    {
      id: 'c-3',
      name: 'Thoren Ironshield',
      role: 'pc',
      initiative: 14,
      dexMod: 0,
      hp: 38,
      maxHp: 44,
      tempHp: 5,
      ac: 18,
      conditions: ['blessed'],
      notes: 'Front line, Shield Master',
    },
    {
      id: 'c-4',
      name: 'Kael Shadowstep',
      role: 'pc',
      initiative: 12,
      dexMod: 4,
      hp: 24,
      maxHp: 24,
      tempHp: 0,
      ac: 16,
      conditions: ['invisible'],
      notes: 'Sneak Attack +2d6',
    },
    {
      id: 'c-5',
      name: 'Goblin 1',
      role: 'monster',
      initiative: 9,
      dexMod: 2,
      hp: 7,
      maxHp: 7,
      tempHp: 0,
      ac: 15,
      conditions: [],
      notes: 'Shortbow, Nimble Escape',
    },
    {
      id: 'c-6',
      name: 'Goblin 2',
      role: 'monster',
      initiative: 5,
      dexMod: 2,
      hp: 3,
      maxHp: 7,
      tempHp: 0,
      ac: 15,
      conditions: ['prone'],
      notes: 'Scimitar, behind wagon',
    },
  ];
}

export function createPresetEncounter(presetId: PresetId = 'goblin-ambush'): EncounterState {
  const sorted = sortCombatants(buildPresetCombatants(presetId));
  return {
    round: 1,
    activeCombatantId: sorted[0]?.id ?? null,
    autoSkipDefeated: true,
    presetId,
    combatants: sorted,
    hpHistory: [],
    log: sorted[0]
      ? [
          {
            id: 'log-1',
            round: 1,
            kind: 'start',
            combatantName: sorted[0].name,
          },
        ]
      : [],
    nextId: sorted.length + 2,
  };
}

export function validateNewCombatant(
  input: NewCombatantInput,
  currentCount: number,
): CombatErrorKey[] {
  const errors: CombatErrorKey[] = [];
  const trimmedName = input.name.trim();

  if (currentCount >= BOUNDS.maxCombatants) {
    errors.push('errMaxCombatants');
  }
  if (!trimmedName) {
    errors.push('errNameRequired');
  } else if (trimmedName.length > BOUNDS.maxNameLength) {
    errors.push('errNameTooLong');
  }

  if (
    !Number.isFinite(input.initiative) ||
    !Number.isInteger(input.initiative) ||
    input.initiative < BOUNDS.minInit ||
    input.initiative > BOUNDS.maxInit
  ) {
    errors.push('errInitRange');
  }

  if (
    !Number.isFinite(input.dexMod) ||
    !Number.isInteger(input.dexMod) ||
    input.dexMod < BOUNDS.minDexMod ||
    input.dexMod > BOUNDS.maxDexMod
  ) {
    errors.push('errDexModRange');
  }

  const minAllowedMaxHp = input.role === 'lair' ? 0 : 1;
  if (
    !Number.isFinite(input.maxHp) ||
    !Number.isInteger(input.maxHp) ||
    input.maxHp < minAllowedMaxHp ||
    input.maxHp > BOUNDS.maxHp
  ) {
    errors.push('errMaxHpRange');
  }

  if (
    !Number.isFinite(input.hp) ||
    !Number.isInteger(input.hp) ||
    input.hp < BOUNDS.minHp ||
    (Number.isFinite(input.maxHp) && input.hp > Math.max(0, input.maxHp))
  ) {
    errors.push('errCurrentHpRange');
  }

  if (
    !Number.isFinite(input.tempHp) ||
    !Number.isInteger(input.tempHp) ||
    input.tempHp < BOUNDS.minTempHp ||
    input.tempHp > BOUNDS.maxTempHp
  ) {
    errors.push('errTempHpRange');
  }

  if (
    !Number.isFinite(input.ac) ||
    !Number.isInteger(input.ac) ||
    input.ac < BOUNDS.minAc ||
    input.ac > BOUNDS.maxAc
  ) {
    errors.push('errAcRange');
  }

  if (input.notes.trim().length > BOUNDS.maxNotesLength) {
    errors.push('errNotesTooLong');
  }

  return errors;
}

export function addCombatant(state: EncounterState, input: NewCombatantInput): EncounterState {
  const errors = validateNewCombatant(input, state.combatants.length);
  if (errors.length > 0) return state;

  const id = `c-${state.nextId}`;
  const isLair = input.role === 'lair';
  const maxHp = isLair ? 0 : clampInt(input.maxHp, 1, BOUNDS.maxHp);
  const newCombatant: Combatant = {
    id,
    name: input.name.trim(),
    role: input.role,
    initiative: clampInt(input.initiative, BOUNDS.minInit, BOUNDS.maxInit),
    dexMod: clampInt(input.dexMod, BOUNDS.minDexMod, BOUNDS.maxDexMod),
    hp: isLair ? 0 : clampInt(input.hp, 0, maxHp),
    maxHp,
    tempHp: isLair ? 0 : clampInt(input.tempHp, 0, BOUNDS.maxTempHp),
    ac: isLair ? 0 : clampInt(input.ac, BOUNDS.minAc, BOUNDS.maxAc),
    conditions: [],
    notes: input.notes.trim().slice(0, BOUNDS.maxNotesLength),
  };

  const sorted = sortCombatants([...state.combatants, newCombatant]);
  const activeCombatantId = state.activeCombatantId ?? sorted[0]?.id ?? null;
  const log = appendLog(state.log, {
    id: `log-${state.nextId}`,
    round: state.round,
    kind: 'add',
    combatantName: newCombatant.name,
    amount: newCombatant.initiative,
  });

  return {
    ...state,
    presetId: 'custom',
    combatants: sorted,
    activeCombatantId,
    log,
    nextId: state.nextId + 1,
  };
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Duplicates a combatant and auto-numbers copies cleanly:
 * - "Goblin" -> renames original to "Goblin 1", creates "Goblin 2"
 * - "Goblin 1" (with "Goblin 2" present) -> creates "Goblin 3"
 * Copies start at full HP with no temp HP or conditions.
 */
export function duplicateCombatant(state: EncounterState, combatantId: string): EncounterState {
  if (state.combatants.length >= BOUNDS.maxCombatants) return state;
  const source = state.combatants.find((c) => c.id === combatantId);
  if (!source) return state;

  const trailingMatch = /^(.+?)\s+(\d+)$/.exec(source.name.trim());
  const baseName = trailingMatch ? trailingMatch[1] : source.name.trim();
  const baseRegex = new RegExp(`^${escapeRegExp(baseName)}(?:\\s+(\\d+))?$`, 'i');

  let maxNum = 0;
  let hasUnnumberedSource = false;
  for (const c of state.combatants) {
    const m = baseRegex.exec(c.name.trim());
    if (!m) continue;
    if (m[1]) {
      const n = Number(m[1]);
      if (Number.isInteger(n) && n > maxNum) maxNum = n;
    } else if (c.id === source.id) {
      hasUnnumberedSource = true;
    }
  }

  let updatedCombatants = state.combatants;
  let nextNum = maxNum + 1;

  if (hasUnnumberedSource && maxNum === 0) {
    const renamed = `${baseName} 1`.slice(0, BOUNDS.maxNameLength);
    updatedCombatants = state.combatants.map((c) =>
      c.id === source.id ? { ...c, name: renamed } : c,
    );
    nextNum = 2;
  }

  const copyName = `${baseName} ${nextNum}`.slice(0, BOUNDS.maxNameLength);
  const newId = `c-${state.nextId}`;
  const clone: Combatant = {
    ...source,
    id: newId,
    name: copyName,
    hp: source.role === 'lair' ? 0 : source.maxHp,
    tempHp: 0,
    conditions: [],
  };

  const sorted = sortCombatants([...updatedCombatants, clone]);
  const log = appendLog(state.log, {
    id: `log-${state.nextId}`,
    round: state.round,
    kind: 'duplicate',
    combatantName: copyName,
    detail: source.name,
  });

  return {
    ...state,
    presetId: 'custom',
    combatants: sorted,
    log,
    nextId: state.nextId + 1,
  };
}

export function removeCombatant(state: EncounterState, combatantId: string): EncounterState {
  const index = state.combatants.findIndex((c) => c.id === combatantId);
  if (index === -1) return state;

  const target = state.combatants[index];
  const remaining: Combatant[] = state.combatants.filter((c) => c.id !== combatantId);
  let nextActiveId = state.activeCombatantId;

  if (state.activeCombatantId === combatantId) {
    if (remaining.length === 0) {
      nextActiveId = null;
    } else {
      const nextIndex = index >= remaining.length ? 0 : index;
      nextActiveId = remaining[nextIndex].id;
    }
  }

  const log = appendLog(state.log, {
    id: `log-${state.nextId}`,
    round: state.round,
    kind: 'remove',
    combatantName: target.name,
  });

  return {
    ...state,
    presetId: 'custom',
    combatants: remaining,
    activeCombatantId: nextActiveId,
    log,
    nextId: state.nextId + 1,
  };
}

export function updateCombatantInitiative(
  state: EncounterState,
  combatantId: string,
  initiative: number,
): EncounterState {
  if (!Number.isFinite(initiative)) return state;
  const clamped = clampInt(initiative, BOUNDS.minInit, BOUNDS.maxInit);
  const exists = state.combatants.some((c) => c.id === combatantId);
  if (!exists) return state;

  const updated = state.combatants.map((c) =>
    c.id === combatantId ? { ...c, initiative: clamped } : c,
  );
  return {
    ...state,
    combatants: sortCombatants(updated),
  };
}

export function rollInitiativeForCombatant(
  state: EncounterState,
  combatantId: string,
  rng: () => number = Math.random,
): EncounterState {
  const target = state.combatants.find((c) => c.id === combatantId);
  if (!target) return state;

  const d20 = rollD20(rng);
  const total = clampInt(d20 + target.dexMod, BOUNDS.minInit, BOUNDS.maxInit);
  const updated = state.combatants.map((c) =>
    c.id === combatantId ? { ...c, initiative: total } : c,
  );
  const modStr = target.dexMod >= 0 ? `+${target.dexMod}` : String(target.dexMod);
  const log = appendLog(state.log, {
    id: `log-${state.nextId}`,
    round: state.round,
    kind: 'roll',
    combatantName: target.name,
    amount: total,
    detail: `d20(${d20})${modStr}=${total}`,
  });

  return {
    ...state,
    combatants: sortCombatants(updated),
    log,
    nextId: state.nextId + 1,
  };
}

export function rollInitiativeForRoles(
  state: EncounterState,
  roles: readonly CombatantRole[] = ['monster'],
  rng: () => number = Math.random,
): EncounterState {
  const roleSet: ReadonlySet<CombatantRole> = new Set(roles);
  let nextId = state.nextId;
  let nextLog = state.log;
  let changed = false;

  const updated = state.combatants.map((c) => {
    if (!roleSet.has(c.role)) return c;
    changed = true;
    const d20 = rollD20(rng);
    const total = clampInt(d20 + c.dexMod, BOUNDS.minInit, BOUNDS.maxInit);
    const modStr = c.dexMod >= 0 ? `+${c.dexMod}` : String(c.dexMod);
    nextLog = appendLog(nextLog, {
      id: `log-${nextId}`,
      round: state.round,
      kind: 'roll',
      combatantName: c.name,
      amount: total,
      detail: `d20(${d20})${modStr}=${total}`,
    });
    nextId += 1;
    return { ...c, initiative: total };
  });

  if (!changed) return state;

  return {
    ...state,
    combatants: sortCombatants(updated),
    log: nextLog,
    nextId,
  };
}

export function applyHpDelta(
  state: EncounterState,
  combatantId: string,
  rawDelta: number,
): EncounterState {
  if (!Number.isFinite(rawDelta)) return state;
  const delta = Math.round(rawDelta);
  if (delta === 0) return state;

  const target = state.combatants.find((c) => c.id === combatantId);
  if (!target || target.role === 'lair' || target.maxHp <= 0) return state;

  const clampedAmount = Math.min(BOUNDS.maxDeltaAmount, Math.abs(delta));
  let nextHp = target.hp;
  let nextTempHp = target.tempHp;
  let absorbedByTemp = 0;
  let kind: 'damage' | 'heal';

  if (delta < 0) {
    kind = 'damage';
    absorbedByTemp = Math.min(target.tempHp, clampedAmount);
    nextTempHp = target.tempHp - absorbedByTemp;
    const remainingDamage = clampedAmount - absorbedByTemp;
    nextHp = Math.max(0, target.hp - remainingDamage);
  } else {
    kind = 'heal';
    nextHp = Math.min(target.maxHp, target.hp + clampedAmount);
  }

  if (nextHp === target.hp && nextTempHp === target.tempHp) {
    return state;
  }

  const updated = state.combatants.map((c) =>
    c.id === combatantId ? { ...c, hp: nextHp, tempHp: nextTempHp } : c,
  );

  const historyEntry: HpHistoryEntry = {
    id: `hp-${state.nextId}`,
    combatantId: target.id,
    combatantName: target.name,
    delta: kind === 'damage' ? -clampedAmount : clampedAmount,
    prevHp: target.hp,
    prevTempHp: target.tempHp,
    nextHp,
    nextTempHp,
    absorbedByTemp,
    round: state.round,
    kind,
  };

  const log = appendLog(state.log, {
    id: `log-${state.nextId}`,
    round: state.round,
    kind,
    combatantName: target.name,
    amount: clampedAmount,
    tempAbsorbed: absorbedByTemp > 0 ? absorbedByTemp : undefined,
    detail: `${nextHp}/${target.maxHp}`,
  });

  return {
    ...state,
    combatants: updated,
    hpHistory: pushHistory(state.hpHistory, historyEntry),
    log,
    nextId: state.nextId + 1,
  };
}

export function setCombatantTempHp(
  state: EncounterState,
  combatantId: string,
  rawTempHp: number,
): EncounterState {
  if (!Number.isFinite(rawTempHp)) return state;
  const target = state.combatants.find((c) => c.id === combatantId);
  if (!target || target.role === 'lair' || target.maxHp <= 0) return state;

  const nextTempHp = clampInt(rawTempHp, BOUNDS.minTempHp, BOUNDS.maxTempHp);
  if (nextTempHp === target.tempHp) return state;

  const updated = state.combatants.map((c) =>
    c.id === combatantId ? { ...c, tempHp: nextTempHp } : c,
  );

  const historyEntry: HpHistoryEntry = {
    id: `hp-${state.nextId}`,
    combatantId: target.id,
    combatantName: target.name,
    delta: nextTempHp - target.tempHp,
    prevHp: target.hp,
    prevTempHp: target.tempHp,
    nextHp: target.hp,
    nextTempHp,
    absorbedByTemp: 0,
    round: state.round,
    kind: 'temp',
  };

  const log = appendLog(state.log, {
    id: `log-${state.nextId}`,
    round: state.round,
    kind: 'temp',
    combatantName: target.name,
    amount: nextTempHp,
  });

  return {
    ...state,
    combatants: updated,
    hpHistory: pushHistory(state.hpHistory, historyEntry),
    log,
    nextId: state.nextId + 1,
  };
}

export function undoLastHpChange(state: EncounterState): EncounterState {
  if (state.hpHistory.length === 0) return state;

  const nextHistory = state.hpHistory.slice(0, -1);
  const last = state.hpHistory[state.hpHistory.length - 1];
  const exists = state.combatants.some((c) => c.id === last.combatantId);
  if (!exists) {
    return {
      ...state,
      hpHistory: nextHistory,
    };
  }

  const updated = state.combatants.map((c) =>
    c.id === last.combatantId
      ? {
          ...c,
          hp: clampInt(last.prevHp, 0, Math.max(0, c.maxHp)),
          tempHp: clampInt(last.prevTempHp, 0, BOUNDS.maxTempHp),
        }
      : c,
  );

  const log = appendLog(state.log, {
    id: `log-${state.nextId}`,
    round: state.round,
    kind: 'undo',
    combatantName: last.combatantName,
    detail: `${last.prevHp}${last.prevTempHp > 0 ? `+${last.prevTempHp}` : ''}`,
  });

  return {
    ...state,
    combatants: updated,
    hpHistory: nextHistory,
    log,
    nextId: state.nextId + 1,
  };
}

export function toggleCondition(
  state: EncounterState,
  combatantId: string,
  condition: ConditionId,
): EncounterState {
  const target = state.combatants.find((c) => c.id === combatantId);
  if (!target) return state;

  const hasCondition = target.conditions.includes(condition);
  const nextConditions: ConditionId[] = hasCondition
    ? target.conditions.filter((cond) => cond !== condition)
    : [...target.conditions, condition];

  const updated = state.combatants.map((c) =>
    c.id === combatantId ? { ...c, conditions: nextConditions } : c,
  );

  const log = appendLog(state.log, {
    id: `log-${state.nextId}`,
    round: state.round,
    kind: hasCondition ? 'condition_off' : 'condition_on',
    combatantName: target.name,
    detail: condition,
  });

  return {
    ...state,
    combatants: updated,
    log,
    nextId: state.nextId + 1,
  };
}

export function updateCombatantNotes(
  state: EncounterState,
  combatantId: string,
  notes: string,
): EncounterState {
  const exists = state.combatants.some((c) => c.id === combatantId);
  if (!exists) return state;
  const trimmed = notes.slice(0, BOUNDS.maxNotesLength);
  return {
    ...state,
    combatants: state.combatants.map((c) =>
      c.id === combatantId ? { ...c, notes: trimmed } : c,
    ),
  };
}

export function setAutoSkipDefeated(state: EncounterState, enabled: boolean): EncounterState {
  return { ...state, autoSkipDefeated: enabled };
}

export function nextTurn(state: EncounterState): EncounterState {
  const count = state.combatants.length;
  if (count === 0) return state;

  const currentIdx = state.combatants.findIndex((c) => c.id === state.activeCombatantId);
  let idx = currentIdx === -1 ? -1 : currentIdx;
  let round = state.round;
  let foundIdx = -1;

  for (let step = 0; step < count; step += 1) {
    idx += 1;
    if (idx >= count) {
      idx = 0;
      round = Math.min(BOUNDS.maxRound, round + 1);
    }
    const candidate = state.combatants[idx];
    if (!state.autoSkipDefeated || !isDefeated(candidate)) {
      foundIdx = idx;
      break;
    }
  }

  if (foundIdx === -1) {
    // All combatants are defeated; advance one slot safely without infinite looping
    const fallbackIdx = currentIdx === -1 ? 0 : (currentIdx + 1) % count;
    const nextRound =
      currentIdx !== -1 && fallbackIdx === 0 ? Math.min(BOUNDS.maxRound, state.round + 1) : state.round;
    const target = state.combatants[fallbackIdx];
    return {
      ...state,
      round: nextRound,
      activeCombatantId: target.id,
      log: appendLog(state.log, {
        id: `log-${state.nextId}`,
        round: nextRound,
        kind: 'turn',
        combatantName: target.name,
      }),
      nextId: state.nextId + 1,
    };
  }

  const nextCombatant = state.combatants[foundIdx];
  return {
    ...state,
    round,
    activeCombatantId: nextCombatant.id,
    log: appendLog(state.log, {
      id: `log-${state.nextId}`,
      round,
      kind: 'turn',
      combatantName: nextCombatant.name,
    }),
    nextId: state.nextId + 1,
  };
}

export function prevTurn(state: EncounterState): EncounterState {
  const count = state.combatants.length;
  if (count === 0) return state;

  const currentIdx = state.combatants.findIndex((c) => c.id === state.activeCombatantId);
  let idx = currentIdx === -1 ? 0 : currentIdx;
  let round = state.round;
  let foundIdx = -1;

  for (let step = 0; step < count; step += 1) {
    idx -= 1;
    if (idx < 0) {
      idx = count - 1;
      round = Math.max(BOUNDS.minRound, round - 1);
    }
    const candidate = state.combatants[idx];
    if (!state.autoSkipDefeated || !isDefeated(candidate)) {
      foundIdx = idx;
      break;
    }
  }

  if (foundIdx === -1) {
    const fallbackIdx = currentIdx <= 0 ? count - 1 : currentIdx - 1;
    const prevRound =
      currentIdx === 0 ? Math.max(BOUNDS.minRound, state.round - 1) : state.round;
    const target = state.combatants[fallbackIdx];
    return {
      ...state,
      round: prevRound,
      activeCombatantId: target.id,
      nextId: state.nextId,
    };
  }

  return {
    ...state,
    round,
    activeCombatantId: state.combatants[foundIdx].id,
  };
}

export function resetRound(state: EncounterState): EncounterState {
  const firstAlive = state.autoSkipDefeated
    ? state.combatants.find((c) => !isDefeated(c)) ?? state.combatants[0]
    : state.combatants[0];
  const log = appendLog(state.log, {
    id: `log-${state.nextId}`,
    round: 1,
    kind: 'reset',
    combatantName: firstAlive?.name ?? '',
  });
  return {
    ...state,
    round: 1,
    activeCombatantId: firstAlive?.id ?? null,
    log,
    nextId: state.nextId + 1,
  };
}

export function setActiveCombatant(state: EncounterState, combatantId: string): EncounterState {
  const target = state.combatants.find((c) => c.id === combatantId);
  if (!target) return state;
  return {
    ...state,
    activeCombatantId: target.id,
    log: appendLog(state.log, {
      id: `log-${state.nextId}`,
      round: state.round,
      kind: 'turn',
      combatantName: target.name,
    }),
    nextId: state.nextId + 1,
  };
}

type ExportPayloadV1 = {
  version: 1;
  app: 'tabletop-initiative-tracker';
  round: number;
  autoSkipDefeated: boolean;
  activeCombatantId: string | null;
  combatants: Combatant[];
  log: LogEntry[];
};

export function exportEncounterJson(state: EncounterState): string {
  const payload: ExportPayloadV1 = {
    version: 1,
    app: 'tabletop-initiative-tracker',
    round: state.round,
    autoSkipDefeated: state.autoSkipDefeated,
    activeCombatantId: state.activeCombatantId,
    combatants: state.combatants,
    log: state.log.slice(-BOUNDS.maxLogEntries),
  };
  return JSON.stringify(payload, null, 2);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function importEncounterJson(
  raw: string,
): { ok: true; state: EncounterState } | { ok: false; errorKey: ImportErrorKey } {
  if (raw.length > BOUNDS.maxJsonBytes) {
    return { ok: false, errorKey: 'errImportTooLarge' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, errorKey: 'errImportInvalidJson' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, errorKey: 'errImportBadFormat' };
  }

  if (!('combatants' in parsed) || !Array.isArray(parsed.combatants)) {
    return { ok: false, errorKey: 'errImportBadFormat' };
  }

  const rawCombatants = parsed.combatants.slice(0, BOUNDS.maxCombatants);
  if (rawCombatants.length === 0) {
    return { ok: false, errorKey: 'errImportEmpty' };
  }

  const combatants: Combatant[] = [];
  const usedIds = new Set<string>();
  let seq = 1;

  for (const item of rawCombatants) {
    if (!isPlainObject(item)) return { ok: false, errorKey: 'errImportBadFormat' };
    if (!('name' in item) || typeof item.name !== 'string') {
      return { ok: false, errorKey: 'errImportBadFormat' };
    }
    const cleanName = item.name.trim().slice(0, BOUNDS.maxNameLength);
    if (!cleanName) return { ok: false, errorKey: 'errImportBadFormat' };

    const rawRole = 'role' in item && typeof item.role === 'string' ? item.role : 'monster';
    const role: CombatantRole = VALID_ROLES.has(rawRole)
      ? (rawRole as CombatantRole)
      : 'monster';

    let id = 'id' in item && typeof item.id === 'string' && item.id.trim()
      ? item.id.trim().slice(0, 40)
      : `c-${seq}`;
    while (usedIds.has(id)) {
      seq += 1;
      id = `c-${seq}`;
    }
    usedIds.add(id);
    seq += 1;

    const initVal = 'initiative' in item && typeof item.initiative === 'number' ? item.initiative : 10;
    const dexVal = 'dexMod' in item && typeof item.dexMod === 'number' ? item.dexMod : 0;
    const rawMaxHp = 'maxHp' in item && typeof item.maxHp === 'number' ? item.maxHp : role === 'lair' ? 0 : 10;
    const maxHp = role === 'lair' ? 0 : clampInt(rawMaxHp, 1, BOUNDS.maxHp);
    const rawHp = 'hp' in item && typeof item.hp === 'number' ? item.hp : maxHp;
    const rawTemp = 'tempHp' in item && typeof item.tempHp === 'number' ? item.tempHp : 0;
    const rawAc = 'ac' in item && typeof item.ac === 'number' ? item.ac : role === 'lair' ? 0 : 10;
    const notes = 'notes' in item && typeof item.notes === 'string'
      ? item.notes.trim().slice(0, BOUNDS.maxNotesLength)
      : '';

    const conditions: ConditionId[] = [];
    if ('conditions' in item && Array.isArray(item.conditions)) {
      for (const rawCond of item.conditions) {
        if (typeof rawCond === 'string' && VALID_CONDITIONS.has(rawCond)) {
          const cond = rawCond as ConditionId;
          if (!conditions.includes(cond)) conditions.push(cond);
        }
      }
    }

    combatants.push({
      id,
      name: cleanName,
      role,
      initiative: clampInt(initVal, BOUNDS.minInit, BOUNDS.maxInit),
      dexMod: clampInt(dexVal, BOUNDS.minDexMod, BOUNDS.maxDexMod),
      hp: role === 'lair' ? 0 : clampInt(rawHp, 0, maxHp),
      maxHp,
      tempHp: role === 'lair' ? 0 : clampInt(rawTemp, 0, BOUNDS.maxTempHp),
      ac: role === 'lair' ? 0 : clampInt(rawAc, BOUNDS.minAc, BOUNDS.maxAc),
      conditions,
      notes,
    });
  }

  const sorted = sortCombatants(combatants);
  const rawRound = 'round' in parsed && typeof parsed.round === 'number' ? parsed.round : 1;
  const round = clampInt(rawRound, BOUNDS.minRound, BOUNDS.maxRound);
  const autoSkipDefeated =
    'autoSkipDefeated' in parsed && typeof parsed.autoSkipDefeated === 'boolean'
      ? parsed.autoSkipDefeated
      : true;

  const rawActiveId =
    'activeCombatantId' in parsed && typeof parsed.activeCombatantId === 'string'
      ? parsed.activeCombatantId
      : null;
  const activeCombatantId =
    rawActiveId && sorted.some((c) => c.id === rawActiveId)
      ? rawActiveId
      : sorted[0]?.id ?? null;

  return {
    ok: true,
    state: {
      round,
      activeCombatantId,
      autoSkipDefeated,
      presetId: 'custom',
      combatants: sorted,
      hpHistory: [],
      log: sorted[0]
        ? [
            {
              id: `log-${seq}`,
              round,
              kind: 'start',
              combatantName: sorted.find((c) => c.id === activeCombatantId)?.name ?? sorted[0].name,
            },
          ]
        : [],
      nextId: seq + 2,
    },
  };
}

export function formatTurnLogText(state: EncounterState, labels: LogLabels): string {
  const lines: string[] = [];
  const active = state.combatants.find((c) => c.id === state.activeCombatantId);

  lines.push(labels.header);
  lines.push(
    `${labels.roundLabel}: ${state.round}${active ? ` | ${labels.activeTurnLabel}: ${active.name}` : ''}`,
  );
  lines.push('');
  lines.push(labels.orderHeading);

  for (const c of state.combatants) {
    const marker = c.id === state.activeCombatantId ? '> ' : '  ';
    const roleTag = `[${labels.roles[c.role]}]`;
    const stats =
      c.role === 'lair'
        ? labels.lairTag
        : `${labels.hpLabel} ${c.hp}/${c.maxHp}${c.tempHp > 0 ? ` (+${c.tempHp} ${labels.tempLabel})` : ''} | ${labels.acLabel} ${c.ac}`;
    const conds = c.conditions.length
      ? ` | ${c.conditions.map((id) => labels.conditions[id]).join(', ')}`
      : '';
    const defeatedTag = isDefeated(c) ? ` [${labels.defeatedTag}]` : '';
    lines.push(`${marker}${c.initiative} — ${c.name} ${roleTag} — ${stats}${conds}${defeatedTag}`);
  }

  if (state.log.length > 0) {
    lines.push('');
    lines.push(labels.logHeading);
    for (const entry of state.log) {
      lines.push(`[R${entry.round}] ${labels.formatEvent(entry)}`);
    }
  }

  return lines.join('\n');
}
