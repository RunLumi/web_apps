import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  addCombatant,
  applyHpDelta,
  BOUNDS,
  CONDITION_ORDER,
  createPresetEncounter,
  createSeededRng,
  duplicateCombatant,
  exportEncounterJson,
  formatTurnLogText,
  getEncounterSummary,
  getHpFraction,
  importEncounterJson,
  isBloodied,
  isDefeated,
  nextTurn,
  prevTurn,
  removeCombatant,
  resetRound,
  rollD20,
  rollInitiativeForCombatant,
  rollInitiativeForRoles,
  setAutoSkipDefeated,
  setCombatantTempHp,
  sortCombatants,
  toggleCondition,
  undoLastHpChange,
  validateNewCombatant,
  type LogLabels,
} from '../src/apps/tabletop-initiative-tracker/combat.ts';

describe('Tabletop Initiative & Combat Turn Tracker logic', () => {
  it('loads all three encounter presets sorted by initiative and tiebreaker', () => {
    const ambush = createPresetEncounter('goblin-ambush');
    assert.equal(ambush.round, 1);
    assert.equal(ambush.combatants.length, 6);
    assert.equal(ambush.combatants[0].name, 'Aria Stormwind');
    assert.equal(ambush.activeCombatantId, ambush.combatants[0].id);

    const crypt = createPresetEncounter('crypt-skeletons');
    assert.equal(crypt.combatants.length, 7);
    assert.equal(crypt.combatants[0].name, 'Lyra Dawnblade');

    const dragon = createPresetEncounter('young-dragon-lair');
    assert.equal(dragon.combatants.length, 6);
    assert.equal(dragon.combatants[0].role, 'lair');
    assert.equal(dragon.combatants[0].initiative, 20);
    assert.equal(isDefeated(dragon.combatants[0]), false);
  });

  it('matches the exact worked example from locales/en.json and vi.json', () => {
    let state = createPresetEncounter('goblin-ambush');
    const initialSummary = getEncounterSummary(state.combatants);
    assert.equal(initialSummary.total, 6);
    assert.equal(initialSummary.totalHpRemaining, 121);
    assert.equal(initialSummary.totalMaxHp, 135);
    assert.equal(state.combatants[0].name, 'Aria Stormwind');

    const thoren = state.combatants.find((c) => c.name === 'Thoren Ironshield')!;
    const goblin1 = state.combatants.find((c) => c.name === 'Goblin 1')!;
    const goblin2 = state.combatants.find((c) => c.name === 'Goblin 2')!;

    // Apply -10 damage to Thoren (38/44 HP, +5 Temp HP) -> Temp HP absorbs 5, HP drops to 33/44 (75%)
    state = applyHpDelta(state, thoren.id, -10);
    const thorenAfter = state.combatants.find((c) => c.id === thoren.id)!;
    assert.equal(thorenAfter.tempHp, 0);
    assert.equal(thorenAfter.hp, 33);
    assert.equal(getHpFraction(thorenAfter), 33 / 44);
    assert.equal(state.hpHistory[state.hpHistory.length - 1].absorbedByTemp, 5);

    // Apply -5 damage to Goblin 2 (3/7 HP) -> Defeated at 0/7 HP
    state = applyHpDelta(state, goblin2.id, -5);
    const goblin2After = state.combatants.find((c) => c.id === goblin2.id)!;
    assert.equal(goblin2After.hp, 0);
    assert.equal(isDefeated(goblin2After), true);

    // Duplicate Goblin 1 -> spawns Goblin 3 at full 7/7 HP, Initiative 9
    state = duplicateCombatant(state, goblin1.id);
    const goblin3 = state.combatants.find((c) => c.name === 'Goblin 3');
    assert.ok(goblin3, 'Expected Goblin 3 to be created');
    assert.equal(goblin3.hp, 7);
    assert.equal(goblin3.maxHp, 7);
    assert.equal(goblin3.initiative, 9);

    // Step Next Turn through Goblin 3 -> skips defeated Goblin 2 -> wraps to Aria at Round 2
    const turnOrder: string[] = [];
    for (let i = 0; i < 6; i += 1) {
      state = nextTurn(state);
      const active = state.combatants.find((c) => c.id === state.activeCombatantId)!;
      turnOrder.push(active.name);
    }
    assert.equal(turnOrder.includes('Goblin 2'), false);
    assert.equal(turnOrder[turnOrder.length - 1], 'Aria Stormwind');
    assert.equal(state.round, 2);

    // Undo HP twice -> restores Goblin 2 (3/7) and Thoren (38/44 + 5 Temp)
    state = undoLastHpChange(state);
    const goblin2Restored = state.combatants.find((c) => c.id === goblin2.id)!;
    assert.equal(goblin2Restored.hp, 3);
    assert.equal(isDefeated(goblin2Restored), false);

    state = undoLastHpChange(state);
    const thorenRestored = state.combatants.find((c) => c.id === thoren.id)!;
    assert.equal(thorenRestored.hp, 38);
    assert.equal(thorenRestored.tempHp, 5);
  });

  it('uses deterministic seeded RNG for d20 rolls and bounds edge samples', () => {
    const rngA = createSeededRng(42);
    const rngB = createSeededRng(42);
    const rollsA: number[] = Array.from({ length: 10 }, () => rollD20(rngA));
    const rollsB: number[] = Array.from({ length: 10 }, () => rollD20(rngB));
    assert.deepEqual(rollsA, rollsB);
    for (const r of rollsA) {
      assert.ok(r >= 1 && r <= 20 && Number.isInteger(r));
    }
    assert.equal(rollD20(() => 0), 1);
    assert.equal(rollD20(() => 0.9999999), 20);
    assert.equal(rollD20(() => 1.5), 20);
    assert.equal(rollD20(() => Number.NaN), 1);
  });

  it('rolls initiative for a single combatant or only selected roles', () => {
    let state = createPresetEncounter('goblin-ambush');
    const pcBefore = state.combatants
      .filter((c) => c.role === 'pc')
      .map((c) => ({ id: c.id, init: c.initiative }));

    state = rollInitiativeForRoles(state, ['monster'], createSeededRng(123));

    for (const prevPc of pcBefore) {
      const current = state.combatants.find((c) => c.id === prevPc.id)!;
      assert.equal(current.initiative, prevPc.init);
    }

    const target = state.combatants.find((c) => c.name === 'Aria Stormwind')!;
    const fixedRng = () => 0.75; // d20 = 16
    state = rollInitiativeForCombatant(state, target.id, fixedRng);
    const updatedAria = state.combatants.find((c) => c.id === target.id)!;
    assert.equal(updatedAria.initiative, 16 + target.dexMod);
  });

  it('sorts initiative ties by DEX modifier, then name', () => {
    const sorted = sortCombatants([
      { id: '1', name: 'Bravo', role: 'pc', initiative: 15, dexMod: 2, hp: 10, maxHp: 10, tempHp: 0, ac: 12, conditions: [], notes: '' },
      { id: '2', name: 'Alpha', role: 'pc', initiative: 15, dexMod: 2, hp: 10, maxHp: 10, tempHp: 0, ac: 12, conditions: [], notes: '' },
      { id: '3', name: 'Quick', role: 'monster', initiative: 15, dexMod: 4, hp: 10, maxHp: 10, tempHp: 0, ac: 12, conditions: [], notes: '' },
      { id: '4', name: 'Leader', role: 'pc', initiative: 20, dexMod: 0, hp: 10, maxHp: 10, tempHp: 0, ac: 12, conditions: [], notes: '' },
    ]);
    assert.deepEqual(sorted.map((c) => c.id), ['4', '3', '2', '1']);
  });

  it('drains Temp HP before real HP, caps healing at maxHp, and caps undo history at 20', () => {
    let state = createPresetEncounter('goblin-ambush');
    const thoren = state.combatants.find((c) => c.name === 'Thoren Ironshield')!;

    // Full absorption by temp HP (5 temp, 3 dmg -> 2 temp, 38 HP)
    state = applyHpDelta(state, thoren.id, -3);
    let current = state.combatants.find((c) => c.id === thoren.id)!;
    assert.equal(current.tempHp, 2);
    assert.equal(current.hp, 38);

    // Healing does not touch temp HP and clamps at maxHp (44)
    state = applyHpDelta(state, thoren.id, 100);
    current = state.combatants.find((c) => c.id === thoren.id)!;
    assert.equal(current.tempHp, 2);
    assert.equal(current.hp, 44);

    // Set Temp HP records undo entry (restores from 12 back to 2)
    state = setCombatantTempHp(state, thoren.id, 12);
    current = state.combatants.find((c) => c.id === thoren.id)!;
    assert.equal(current.tempHp, 12);
    state = undoLastHpChange(state);
    current = state.combatants.find((c) => c.id === thoren.id)!;
    assert.equal(current.tempHp, 2);

    // Clear temp HP via damage and push >20 valid alternating HP edits -> stack capped at 20
    state = applyHpDelta(state, thoren.id, -2); // temp 2 -> 0
    for (let i = 0; i < 25; i += 1) {
      state = applyHpDelta(state, thoren.id, i % 2 === 0 ? -1 : 1);
    }
    assert.equal(state.hpHistory.length, BOUNDS.maxUndoStack);
    assert.equal(state.combatants.find((c) => c.id === thoren.id)!.tempHp, 0);
  });

  it('handles unnumbered and gapped duplicate auto-numbering cleanly', () => {
    let state = createPresetEncounter('goblin-ambush');
    state = addCombatant(state, {
      name: 'Orc',
      role: 'monster',
      initiative: 11,
      dexMod: 1,
      hp: 10,
      maxHp: 15,
      tempHp: 0,
      ac: 13,
      notes: 'Greataxe',
    });
    const orc = state.combatants.find((c) => c.name === 'Orc')!;
    state = toggleCondition(state, orc.id, 'poisoned');

    // First duplicate renames Orc -> Orc 1 and creates Orc 2 at full HP with no conditions
    state = duplicateCombatant(state, orc.id);
    const orc1 = state.combatants.find((c) => c.name === 'Orc 1');
    const orc2 = state.combatants.find((c) => c.name === 'Orc 2');
    assert.ok(orc1 && orc2);
    assert.equal(orc2.hp, 15);
    assert.deepEqual(orc2.conditions, []);

    // Duplicate again -> Orc 3; remove Orc 2 -> duplicate Orc 1 -> Orc 4 (no collision)
    state = duplicateCombatant(state, orc1.id);
    state = removeCombatant(state, orc2.id);
    state = duplicateCombatant(state, orc1.id);
    assert.ok(state.combatants.some((c) => c.name === 'Orc 3'));
    assert.ok(state.combatants.some((c) => c.name === 'Orc 4'));
  });

  it('navigates prev/next/reset safely even when all combatants are defeated', () => {
    let state = createPresetEncounter('goblin-ambush');
    state = nextTurn(state);
    assert.equal(state.combatants.find((c) => c.id === state.activeCombatantId)?.name, 'Goblin Boss');

    state = prevTurn(state);
    assert.equal(state.combatants.find((c) => c.id === state.activeCombatantId)?.name, 'Aria Stormwind');
    assert.equal(state.round, 1);

    // Defeat every combatant
    for (const c of state.combatants) {
      state = applyHpDelta(state, c.id, -999);
    }
    const beforeId = state.activeCombatantId;
    state = nextTurn(state);
    assert.notEqual(state.activeCombatantId, beforeId);

    state = setAutoSkipDefeated(state, false);
    state = resetRound(state);
    assert.equal(state.round, 1);
    assert.equal(state.activeCombatantId, state.combatants[0].id);
  });

  it('toggles all 12 status conditions cleanly and reports bloodied status', () => {
    assert.equal(CONDITION_ORDER.length, 12);
    let state = createPresetEncounter('goblin-ambush');
    const boss = state.combatants.find((c) => c.name === 'Goblin Boss')!;

    for (const cond of CONDITION_ORDER) {
      state = toggleCondition(state, boss.id, cond);
    }
    let updated = state.combatants.find((c) => c.id === boss.id)!;
    assert.equal(updated.conditions.length, 12);

    state = toggleCondition(state, boss.id, 'stunned');
    updated = state.combatants.find((c) => c.id === boss.id)!;
    assert.equal(updated.conditions.includes('stunned'), false);
    assert.equal(updated.conditions.length, 11);

    // Boss maxHp 21 -> floor(21/2) = 10 is bloodied, 11 is not
    state = applyHpDelta(state, boss.id, -10);
    assert.equal(isBloodied(state.combatants.find((c) => c.id === boss.id)!), false);
    state = applyHpDelta(state, boss.id, -1);
    assert.equal(isBloodied(state.combatants.find((c) => c.id === boss.id)!), true);
  });

  it('validates new combatant bounds and reports exact error keys', () => {
    const errors = validateNewCombatant(
      {
        name: '   ',
        role: 'monster',
        initiative: 150,
        dexMod: -20,
        hp: 25,
        maxHp: 10,
        tempHp: -5,
        ac: 120,
        notes: 'x'.repeat(BOUNDS.maxNotesLength + 1),
      },
      BOUNDS.maxCombatants,
    );
    assert.ok(errors.includes('errMaxCombatants'));
    assert.ok(errors.includes('errNameRequired'));
    assert.ok(errors.includes('errInitRange'));
    assert.ok(errors.includes('errDexModRange'));
    assert.ok(errors.includes('errCurrentHpRange'));
    assert.ok(errors.includes('errTempHpRange'));
    assert.ok(errors.includes('errAcRange'));
    assert.ok(errors.includes('errNotesTooLong'));

    // Lair action allows maxHp 0, hp 0
    const lairErrors = validateNewCombatant(
      {
        name: 'Falling Rocks',
        role: 'lair',
        initiative: 20,
        dexMod: 0,
        hp: 0,
        maxHp: 0,
        tempHp: 0,
        ac: 0,
        notes: 'DC 14 DEX save',
      },
      5,
    );
    assert.deepEqual(lairErrors, []);
  });

  it('round-trips encounter JSON backup and rejects malformed imports', () => {
    const state = createPresetEncounter('young-dragon-lair');
    const json = exportEncounterJson(state);
    const imported = importEncounterJson(json);
    assert.equal(imported.ok, true);
    if (imported.ok) {
      assert.equal(imported.state.combatants.length, state.combatants.length);
      assert.equal(imported.state.round, 1);
      assert.equal(imported.state.combatants[0].role, 'lair');
    }

    assert.deepEqual(importEncounterJson('not json'), {
      ok: false,
      errorKey: 'errImportInvalidJson',
    });
    assert.deepEqual(importEncounterJson('{}'), {
      ok: false,
      errorKey: 'errImportBadFormat',
    });
    assert.deepEqual(importEncounterJson('{"combatants":[]}'), {
      ok: false,
      errorKey: 'errImportEmpty',
    });
    assert.deepEqual(importEncounterJson('a'.repeat(BOUNDS.maxJsonBytes + 1)), {
      ok: false,
      errorKey: 'errImportTooLarge',
    });
  });

  it('formats plain-text turn log cleanly using provided localized labels', () => {
    const state = createPresetEncounter('goblin-ambush');
    const labels: LogLabels = {
      header: 'Combat Log',
      roundLabel: 'Round',
      activeTurnLabel: 'Active',
      orderHeading: 'Order',
      logHeading: 'Events',
      hpLabel: 'HP',
      tempLabel: 'Temp',
      acLabel: 'AC',
      lairTag: 'Lair',
      defeatedTag: 'Defeated',
      conditions: Object.fromEntries(CONDITION_ORDER.map((c) => [c, c])) as LogLabels['conditions'],
      roles: { pc: 'PC', monster: 'Monster', npc: 'NPC', lair: 'Lair' },
      formatEvent: (e) => `${e.kind}: ${e.combatantName}`,
    };
    const text = formatTurnLogText(state, labels);
    assert.ok(text.includes('Combat Log'));
    assert.ok(text.includes('> 18 — Aria Stormwind [PC]'));
    assert.ok(text.includes('(+5 Temp)'));
    assert.ok(text.includes('concentrating'));
  });
});
