import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ABILITIES,
  CLASS_PRESETS,
  RULES_PRESETS,
  ZERO_BONUSES,
  clampScoresToRules,
  computeRadarPolygon,
  evaluateBuild,
  formatModifier,
  formatPolygonPoints,
  formatStatBlockMarkdown,
  formatStatBlockText,
  getAbilityModifier,
  getDefaultBonusesForMode,
  getPointCost,
  isStandardArrayEquivalent,
  setFlexibleBonus,
  validateBonuses,
  type AbilityScores,
  type RulesConfig,
  type StatBlockLabels,
} from '../src/apps/rpg-point-buy-calculator/pointBuy.ts';

const TEST_LABELS: StatBlockLabels = {
  ability: 'Ability',
  base: 'Base',
  bonus: 'Bonus',
  final: 'Final',
  mod: 'Mod',
  cost: 'Cost',
  points: 'Spent',
  sum: 'Final sum',
  initiative: 'Initiative',
  passivePerception: 'Passive Perception',
  passiveInvestigation: 'Passive Investigation',
  passiveInsight: 'Passive Insight',
  unarmoredAC: 'Unarmored AC',
  carryCapacity: 'Carry capacity',
  hpBonus: 'Level-1 HP bonus',
  lbUnit: 'lb',
  abilityNames: {
    STR: 'STR',
    DEX: 'DEX',
    CON: 'CON',
    INT: 'INT',
    WIS: 'WIS',
    CHA: 'CHA',
  },
};

test('5e Standard cost table matches official 8–15 progression', () => {
  const rules = RULES_PRESETS['5e-standard'];
  const expected: Record<number, number> = {
    8: 0,
    9: 1,
    10: 2,
    11: 3,
    12: 4,
    13: 5,
    14: 7,
    15: 9,
  };
  for (const [scoreStr, expectedCost] of Object.entries(expected)) {
    assert.equal(getPointCost(Number(scoreStr), rules), expectedCost);
  }
});

test('5e Standard Array (15, 14, 13, 12, 10, 8) costs exactly 27 points', () => {
  const scores: AbilityScores = {
    STR: 15,
    DEX: 14,
    CON: 13,
    INT: 8,
    WIS: 12,
    CHA: 10,
  };
  assert.equal(isStandardArrayEquivalent(scores), true);
  const res = evaluateBuild(
    scores,
    { STR: 2, DEX: 0, CON: 1, INT: 0, WIS: 0, CHA: 0 },
    RULES_PRESETS['5e-standard'],
    'flexible-2-1',
  );
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.pointsSpent, 27);
  assert.equal(res.pointsRemaining, 0);
  assert.equal(res.isOverBudget, false);
  assert.equal(res.isStandardArray, true);
  assert.equal(res.baseSum, 72);
  assert.equal(res.finalSum, 75);
  assert.equal(res.oddCount, 1);
  assert.equal(res.bonusValidation.ok, true);
});

test('Worked example matches Martial preset scores, mods, and derived stats', () => {
  const martial = CLASS_PRESETS.find((p) => p.id === 'martial');
  if (!martial) assert.fail('Martial preset missing');
  const res = evaluateBuild(
    martial.scores,
    martial.bonuses,
    RULES_PRESETS['5e-standard'],
    martial.bonusMode,
  );
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.pointsSpent, 27);
  assert.equal(res.rows[0].final, 17); // STR
  assert.equal(res.rows[0].modifier, 3);
  assert.equal(res.rows[0].isOdd, true);
  assert.equal(res.rows[1].final, 14); // DEX
  assert.equal(res.rows[1].modifier, 2);
  assert.equal(res.rows[2].final, 14); // CON
  assert.equal(res.rows[2].modifier, 2);
  assert.equal(res.rows[3].final, 8); // INT
  assert.equal(res.rows[3].modifier, -1);
  assert.equal(res.rows[4].final, 12); // WIS
  assert.equal(res.rows[4].modifier, 1);
  assert.equal(res.rows[5].final, 10); // CHA
  assert.equal(res.rows[5].modifier, 0);
  assert.equal(res.derived.initiative, 2);
  assert.equal(res.derived.unarmoredAC, 12);
  assert.equal(res.derived.level1HpBonus, 2);
  assert.equal(res.derived.passivePerception, 11);
  assert.equal(res.derived.passiveInvestigation, 9);
  assert.equal(res.derived.passiveInsight, 11);
  assert.equal(res.derived.carryCapacityLb, 255);
});

test('All class starter presets cost exactly 27 points with valid +2/+1 bonuses', () => {
  for (const preset of CLASS_PRESETS) {
    const res = evaluateBuild(
      preset.scores,
      preset.bonuses,
      RULES_PRESETS['5e-standard'],
      preset.bonusMode,
    );
    if (!res.ok) assert.fail(`${preset.id}: ${res.error}`);
    assert.equal(res.pointsSpent, 27, `${preset.id} should spend 27 points`);
    assert.equal(res.pointsRemaining, 0, `${preset.id} should leave 0 remaining`);
    assert.equal(res.bonusValidation.ok, true, `${preset.id} bonus should be valid`);
  }
});

test('Ability modifier math uses floor((score - 10) / 2) including negative values', () => {
  assert.equal(getAbilityModifier(3), -4);
  assert.equal(getAbilityModifier(6), -2);
  assert.equal(getAbilityModifier(7), -2);
  assert.equal(getAbilityModifier(8), -1);
  assert.equal(getAbilityModifier(9), -1);
  assert.equal(getAbilityModifier(10), 0);
  assert.equal(getAbilityModifier(11), 0);
  assert.equal(getAbilityModifier(12), 1);
  assert.equal(getAbilityModifier(15), 2);
  assert.equal(getAbilityModifier(18), 4);
  assert.equal(getAbilityModifier(20), 5);
  assert.equal(formatModifier(-1), '-1');
  assert.equal(formatModifier(0), '+0');
  assert.equal(formatModifier(3), '+3');
});

test('Over-budget detection works accurately in 5e Standard and Heroic', () => {
  const all15: AbilityScores = {
    STR: 15,
    DEX: 15,
    CON: 15,
    INT: 15,
    WIS: 15,
    CHA: 15,
  };
  const stdRes = evaluateBuild(
    all15,
    getDefaultBonusesForMode('flexible-2-1'),
    RULES_PRESETS['5e-standard'],
    'flexible-2-1',
  );
  if (!stdRes.ok) assert.fail(stdRes.error);
  assert.equal(stdRes.pointsSpent, 54);
  assert.equal(stdRes.pointsRemaining, -27);
  assert.equal(stdRes.isOverBudget, true);
  assert.equal(stdRes.isStandardArray, false);

  const heroicRes = evaluateBuild(
    { STR: 15, DEX: 15, CON: 14, INT: 10, WIS: 12, CHA: 9 },
    getDefaultBonusesForMode('flexible-1-1-1'),
    RULES_PRESETS['5e-heroic'],
    'flexible-1-1-1',
  );
  if (!heroicRes.ok) assert.fail(heroicRes.error);
  // 9+9+7+2+4+1 = 32
  assert.equal(heroicRes.pointsSpent, 32);
  assert.equal(heroicRes.pointsRemaining, 0);
  assert.equal(heroicRes.isOverBudget, false);
});

test('Pathfinder-style (PF1e) preset cost curve matches official 7–18 table', () => {
  const pf = RULES_PRESETS.pf1e;
  const expected: Record<number, number> = {
    7: -4,
    8: -2,
    9: -1,
    10: 0,
    11: 1,
    12: 2,
    13: 3,
    14: 5,
    15: 7,
    16: 10,
    17: 13,
    18: 17,
  };
  for (const [scoreStr, expectedCost] of Object.entries(expected)) {
    assert.equal(getPointCost(Number(scoreStr), pf), expectedCost);
  }
  const pfBuild: AbilityScores = {
    STR: 18, // 17
    DEX: 14, // 5
    CON: 14, // 5
    INT: 7,  // -4
    WIS: 12, // 2
    CHA: 10, // 0
  };
  const res = evaluateBuild(pfBuild, ZERO_BONUSES, pf, 'custom');
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.pointsSpent, 25);
  assert.equal(res.pointsRemaining, 0);
});

test('Origin bonus validation handles +2/+1, +1/+1/+1, and custom modes', () => {
  assert.equal(
    validateBonuses({ STR: 2, DEX: 1, CON: 0, INT: 0, WIS: 0, CHA: 0 }, 'flexible-2-1').ok,
    true,
  );
  const bad21 = validateBonuses({ STR: 2, DEX: 2, CON: 0, INT: 0, WIS: 0, CHA: 0 }, 'flexible-2-1');
  assert.equal(bad21.ok, false);
  if (!bad21.ok) assert.equal(bad21.issue, 'must-be-2-1');

  assert.equal(
    validateBonuses({ STR: 1, DEX: 1, CON: 1, INT: 0, WIS: 0, CHA: 0 }, 'flexible-1-1-1').ok,
    true,
  );
  const bad111 = validateBonuses({ STR: 1, DEX: 1, CON: 0, INT: 0, WIS: 0, CHA: 0 }, 'flexible-1-1-1');
  assert.equal(bad111.ok, false);
  if (!bad111.ok) assert.equal(bad111.issue, 'must-be-1-1-1');

  assert.equal(
    validateBonuses({ STR: 4, DEX: -2, CON: 1, INT: 0, WIS: 0, CHA: 0 }, 'custom').ok,
    true,
  );
  const badCustom = validateBonuses({ STR: 5, DEX: 0, CON: 0, INT: 0, WIS: 0, CHA: 0 }, 'custom');
  assert.equal(badCustom.ok, false);
  if (!badCustom.ok) assert.equal(badCustom.issue, 'out-of-range');

  // setFlexibleBonus swaps duplicate +2 cleanly
  const swapped = setFlexibleBonus(
    { STR: 2, DEX: 0, CON: 1, INT: 0, WIS: 0, CHA: 0 },
    'CHA',
    2,
    'flexible-2-1',
  );
  assert.equal(swapped.STR, 0);
  assert.equal(swapped.CHA, 2);
  assert.equal(swapped.CON, 1);
});

test('Odd-score waste indicator counts odd final values accurately', () => {
  const res = evaluateBuild(
    { STR: 14, DEX: 14, CON: 14, INT: 10, WIS: 12, CHA: 10 },
    { STR: 1, DEX: 1, CON: 1, INT: 0, WIS: 0, CHA: 0 },
    RULES_PRESETS['5e-standard'],
    'flexible-1-1-1',
  );
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.oddCount, 3);
  assert.equal(res.rows.filter((r) => r.wastePoints === 1).length, 3);
});

test('Custom rules bounds and invalid score errors are reported', () => {
  const badBudget: RulesConfig = {
    preset: 'custom',
    budget: 200,
    minScore: 8,
    maxScore: 15,
    costCurve: 'linear',
  };
  const r1 = evaluateBuild(
    { STR: 10, DEX: 10, CON: 10, INT: 10, WIS: 10, CHA: 10 },
    ZERO_BONUSES,
    badBudget,
    'custom',
  );
  assert.equal(r1.ok, false);
  if (!r1.ok) assert.equal(r1.error, 'invalid-budget');

  const badBounds: RulesConfig = {
    preset: 'custom',
    budget: 20,
    minScore: 12,
    maxScore: 12,
    costCurve: 'linear',
  };
  const r2 = evaluateBuild(
    { STR: 12, DEX: 12, CON: 12, INT: 12, WIS: 12, CHA: 12 },
    ZERO_BONUSES,
    badBounds,
    'custom',
  );
  assert.equal(r2.ok, false);
  if (!r2.ok) assert.equal(r2.error, 'invalid-bounds');

  const r3 = evaluateBuild(
    { STR: 18, DEX: 10, CON: 10, INT: 10, WIS: 10, CHA: 10 },
    ZERO_BONUSES,
    RULES_PRESETS['5e-standard'],
    'custom',
  );
  assert.equal(r3.ok, false);
  if (!r3.ok) assert.equal(r3.error, 'score-out-of-range');

  const r4 = evaluateBuild(
    { STR: 10.5, DEX: 10, CON: 10, INT: 10, WIS: 10, CHA: 10 },
    ZERO_BONUSES,
    RULES_PRESETS['5e-standard'],
    'custom',
  );
  assert.equal(r4.ok, false);
  if (!r4.ok) assert.equal(r4.error, 'score-non-integer');
});

test('Linear custom cost curve and clamp helper work cleanly', () => {
  const customLinear: RulesConfig = {
    preset: 'custom',
    budget: 30,
    minScore: 6,
    maxScore: 18,
    costCurve: 'linear',
  };
  assert.equal(getPointCost(6, customLinear), 0);
  assert.equal(getPointCost(11, customLinear), 5);
  const clamped = clampScoresToRules(
    { STR: 20, DEX: 3, CON: 12, INT: 10, WIS: 10, CHA: 10 },
    customLinear,
  );
  assert.equal(clamped.STR, 18);
  assert.equal(clamped.DEX, 6);
});

test('Stat block plain text and Markdown exports include key figures', () => {
  const martial = CLASS_PRESETS[0];
  const res = evaluateBuild(
    martial.scores,
    martial.bonuses,
    RULES_PRESETS['5e-standard'],
    martial.bonusMode,
  );
  if (!res.ok) assert.fail(res.error);

  const text = formatStatBlockText(res, TEST_LABELS);
  assert.ok(text.includes('STR: 17 (+3) (15 +2)'));
  assert.ok(text.includes('27 / 27'));
  assert.ok(text.includes('255 lb'));

  const md = formatStatBlockMarkdown(res, TEST_LABELS);
  assert.ok(md.includes('| Ability | Base | Bonus | Final | Mod | Cost |'));
  assert.ok(md.includes('| STR | 15 | +2 | **17** | +3 | 9 |'));
  assert.ok(md.includes('**Carry capacity:** 255 lb'));
});

test('Radar polygon geometry outputs 6 symmetric vertices within bounds', () => {
  const pts = computeRadarPolygon(
    ABILITIES.map(() => 20),
    6,
    20,
    130,
    130,
    80,
  );
  assert.equal(pts.length, 6);
  // First vertex straight up: (130, 50)
  assert.equal(pts[0].x, 130);
  assert.equal(pts[0].y, 50);
  // Fourth vertex straight down: (130, 210)
  assert.equal(pts[3].x, 130);
  assert.equal(pts[3].y, 210);
  const attr = formatPolygonPoints(pts);
  assert.equal(attr.split(' ').length, 6);
});
