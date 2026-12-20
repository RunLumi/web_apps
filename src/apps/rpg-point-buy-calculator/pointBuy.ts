export const ABILITIES = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'] as const;

export type AbilityKey = (typeof ABILITIES)[number];

export type AbilityScores = Record<AbilityKey, number>;

export type RulesPresetId = '5e-standard' | '5e-heroic' | 'pf1e' | 'custom';

export type CostCurveId = '5e-step' | 'pf-step' | 'linear';

export type BonusMode = 'flexible-2-1' | 'flexible-1-1-1' | 'custom';

export type ClassPresetId = 'balanced' | 'martial' | 'caster' | 'rogue' | 'cleric';

export type RulesConfig = {
  preset: RulesPresetId;
  budget: number;
  minScore: number;
  maxScore: number;
  costCurve: CostCurveId;
};

export type ClassPreset = {
  id: ClassPresetId;
  scores: AbilityScores;
  bonusMode: BonusMode;
  bonuses: AbilityScores;
};

export type BonusIssue =
  | 'must-be-2-1'
  | 'must-be-1-1-1'
  | 'out-of-range'
  | 'non-integer';

export type BonusValidation =
  | { ok: true; totalBonus: number }
  | { ok: false; issue: BonusIssue; totalBonus: number };

export type AbilityEvaluation = {
  ability: AbilityKey;
  base: number;
  bonus: number;
  final: number;
  baseModifier: number;
  modifier: number;
  cost: number;
  incCost: number | null;
  decRefund: number | null;
  isOdd: boolean;
  wastePoints: number;
};

export type DerivedStats = {
  initiative: number;
  passivePerception: number;
  passiveInvestigation: number;
  passiveInsight: number;
  unarmoredAC: number;
  carryCapacityLb: number;
  level1HpBonus: number;
};

export type BuildSuccess = {
  ok: true;
  rows: AbilityEvaluation[];
  pointsSpent: number;
  pointsRemaining: number;
  isOverBudget: boolean;
  baseSum: number;
  bonusSum: number;
  finalSum: number;
  oddCount: number;
  isStandardArray: boolean;
  bonusValidation: BonusValidation;
  derived: DerivedStats;
  rules: RulesConfig;
};

export type BuildIssue =
  | 'invalid-budget'
  | 'invalid-bounds'
  | 'score-out-of-range'
  | 'score-non-integer';

export type BuildResult = BuildSuccess | { ok: false; error: BuildIssue };

export type StatBlockLabels = {
  ability: string;
  base: string;
  bonus: string;
  final: string;
  mod: string;
  cost: string;
  points: string;
  sum: string;
  initiative: string;
  passivePerception: string;
  passiveInvestigation: string;
  passiveInsight: string;
  unarmoredAC: string;
  carryCapacity: string;
  hpBonus: string;
  lbUnit: string;
  abilityNames: Record<AbilityKey, string>;
};

export type Point2D = {
  x: number;
  y: number;
};

export const STANDARD_ARRAY: readonly number[] = [15, 14, 13, 12, 10, 8];

export const MIN_ALLOWED_SCORE = 3;
export const MAX_ALLOWED_SCORE = 20;
export const MIN_CUSTOM_MAX_SCORE = 12;
export const MAX_CUSTOM_MIN_SCORE = 12;
export const MIN_BUDGET = 0;
export const MAX_BUDGET = 120;
export const MIN_CUSTOM_BONUS = -2;
export const MAX_CUSTOM_BONUS = 4;

export const RULES_PRESETS: Record<Exclude<RulesPresetId, 'custom'>, RulesConfig> = {
  '5e-standard': {
    preset: '5e-standard',
    budget: 27,
    minScore: 8,
    maxScore: 15,
    costCurve: '5e-step',
  },
  '5e-heroic': {
    preset: '5e-heroic',
    budget: 32,
    minScore: 8,
    maxScore: 15,
    costCurve: '5e-step',
  },
  pf1e: {
    preset: 'pf1e',
    budget: 25,
    minScore: 7,
    maxScore: 18,
    costCurve: 'pf-step',
  },
};

const COST_TABLE_5E: Record<number, number> = {
  3: -8,
  4: -6,
  5: -4,
  6: -2,
  7: -1,
  8: 0,
  9: 1,
  10: 2,
  11: 3,
  12: 4,
  13: 5,
  14: 7,
  15: 9,
  16: 12,
  17: 15,
  18: 19,
  19: 23,
  20: 28,
};

const COST_TABLE_PF: Record<number, number> = {
  3: -14,
  4: -11,
  5: -8,
  6: -6,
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
  19: 21,
  20: 25,
};

export const ZERO_BONUSES: AbilityScores = {
  STR: 0,
  DEX: 0,
  CON: 0,
  INT: 0,
  WIS: 0,
  CHA: 0,
};

export const CLASS_PRESETS: readonly ClassPreset[] = [
  {
    id: 'martial',
    scores: { STR: 15, DEX: 14, CON: 13, INT: 8, WIS: 12, CHA: 10 },
    bonusMode: 'flexible-2-1',
    bonuses: { STR: 2, DEX: 0, CON: 1, INT: 0, WIS: 0, CHA: 0 },
  },
  {
    id: 'balanced',
    scores: { STR: 12, DEX: 14, CON: 14, INT: 10, WIS: 13, CHA: 10 },
    bonusMode: 'flexible-2-1',
    bonuses: { STR: 0, DEX: 2, CON: 0, INT: 0, WIS: 1, CHA: 0 },
  },
  {
    id: 'caster',
    scores: { STR: 8, DEX: 14, CON: 14, INT: 15, WIS: 12, CHA: 8 },
    bonusMode: 'flexible-2-1',
    bonuses: { STR: 0, DEX: 0, CON: 2, INT: 1, WIS: 0, CHA: 0 },
  },
  {
    id: 'rogue',
    scores: { STR: 8, DEX: 15, CON: 14, INT: 12, WIS: 10, CHA: 13 },
    bonusMode: 'flexible-2-1',
    bonuses: { STR: 0, DEX: 1, CON: 0, INT: 0, WIS: 0, CHA: 2 },
  },
  {
    id: 'cleric',
    scores: { STR: 14, DEX: 10, CON: 14, INT: 8, WIS: 15, CHA: 10 },
    bonusMode: 'flexible-2-1',
    bonuses: { STR: 0, DEX: 0, CON: 2, INT: 0, WIS: 1, CHA: 0 },
  },
];

export function cloneScores(scores: AbilityScores): AbilityScores {
  return {
    STR: scores.STR,
    DEX: scores.DEX,
    CON: scores.CON,
    INT: scores.INT,
    WIS: scores.WIS,
    CHA: scores.CHA,
  };
}

export function createUniformScores(value: number): AbilityScores {
  return {
    STR: value,
    DEX: value,
    CON: value,
    INT: value,
    WIS: value,
    CHA: value,
  };
}

export function clampScoresToRules(scores: AbilityScores, rules: RulesConfig): AbilityScores {
  const result: AbilityScores = cloneScores(scores);
  for (const key of ABILITIES) {
    const val = Math.round(result[key]);
    result[key] = Math.min(rules.maxScore, Math.max(rules.minScore, val));
  }
  return result;
}

export function getAbilityModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

export function formatModifier(mod: number): string {
  return mod >= 0 ? `+${mod}` : String(mod);
}

export function getPointCost(score: number, rules: RulesConfig): number {
  const clamped = Math.min(MAX_ALLOWED_SCORE, Math.max(MIN_ALLOWED_SCORE, Math.trunc(score)));
  if (rules.costCurve === '5e-step') {
    return COST_TABLE_5E[clamped] ?? 0;
  }
  if (rules.costCurve === 'pf-step') {
    return COST_TABLE_PF[clamped] ?? 0;
  }
  return clamped - rules.minScore;
}

export function isStandardArrayEquivalent(scores: AbilityScores): boolean {
  const sorted: number[] = ABILITIES.map((key) => scores[key]).sort((a, b) => b - a);
  if (sorted.length !== STANDARD_ARRAY.length) return false;
  for (let i = 0; i < STANDARD_ARRAY.length; i += 1) {
    if (sorted[i] !== STANDARD_ARRAY[i]) return false;
  }
  return true;
}

export function validateBonuses(bonuses: AbilityScores, mode: BonusMode): BonusValidation {
  const values: number[] = ABILITIES.map((key) => bonuses[key]);
  const totalBonus = values.reduce((acc, v) => acc + v, 0);

  for (const v of values) {
    if (!Number.isFinite(v) || !Number.isInteger(v)) {
      return { ok: false, issue: 'non-integer', totalBonus };
    }
  }

  if (mode === 'custom') {
    for (const v of values) {
      if (v < MIN_CUSTOM_BONUS || v > MAX_CUSTOM_BONUS) {
        return { ok: false, issue: 'out-of-range', totalBonus };
      }
    }
    return { ok: true, totalBonus };
  }

  if (mode === 'flexible-2-1') {
    const nonZero: number[] = values.filter((v) => v !== 0).sort((a, b) => b - a);
    const valid =
      values.every((v) => v >= 0 && v <= 2) &&
      nonZero.length === 2 &&
      nonZero[0] === 2 &&
      nonZero[1] === 1;
    if (!valid) {
      return { ok: false, issue: 'must-be-2-1', totalBonus };
    }
    return { ok: true, totalBonus };
  }

  // flexible-1-1-1
  const nonZero: number[] = values.filter((v) => v !== 0);
  const valid =
    values.every((v) => v >= 0 && v <= 1) &&
    nonZero.length === 3 &&
    nonZero.every((v) => v === 1);
  if (!valid) {
    return { ok: false, issue: 'must-be-1-1-1', totalBonus };
  }
  return { ok: true, totalBonus };
}

export function setFlexibleBonus(
  bonuses: AbilityScores,
  ability: AbilityKey,
  value: number,
  mode: BonusMode,
): AbilityScores {
  const next: AbilityScores = cloneScores(bonuses);
  if (mode === 'custom') {
    const clamped = Math.min(MAX_CUSTOM_BONUS, Math.max(MIN_CUSTOM_BONUS, Math.trunc(value)));
    next[ability] = clamped;
    return next;
  }

  if (mode === 'flexible-2-1') {
    const target = value === 2 ? 2 : value === 1 ? 1 : 0;
    if (target !== 0) {
      for (const key of ABILITIES) {
        if (key !== ability && next[key] === target) {
          next[key] = 0;
        }
      }
    }
    next[ability] = target;
    return next;
  }

  // flexible-1-1-1
  const target = value > 0 ? 1 : 0;
  if (target === 1 && next[ability] === 0) {
    const active: AbilityKey[] = ABILITIES.filter((key) => next[key] === 1);
    if (active.length >= 3) {
      const toClear = active[active.length - 1];
      if (toClear) {
        next[toClear] = 0;
      }
    }
  }
  next[ability] = target;
  return next;
}

export function getDefaultBonusesForMode(mode: BonusMode): AbilityScores {
  if (mode === 'flexible-2-1') {
    return { STR: 2, DEX: 0, CON: 1, INT: 0, WIS: 0, CHA: 0 };
  }
  if (mode === 'flexible-1-1-1') {
    return { STR: 1, DEX: 1, CON: 1, INT: 0, WIS: 0, CHA: 0 };
  }
  return cloneScores(ZERO_BONUSES);
}

export function validateRules(rules: RulesConfig): BuildIssue | null {
  if (
    !Number.isFinite(rules.budget) ||
    !Number.isInteger(rules.budget) ||
    rules.budget < MIN_BUDGET ||
    rules.budget > MAX_BUDGET
  ) {
    return 'invalid-budget';
  }
  if (
    !Number.isFinite(rules.minScore) ||
    !Number.isInteger(rules.minScore) ||
    !Number.isFinite(rules.maxScore) ||
    !Number.isInteger(rules.maxScore) ||
    rules.minScore < MIN_ALLOWED_SCORE ||
    rules.minScore > MAX_CUSTOM_MIN_SCORE ||
    rules.maxScore < MIN_CUSTOM_MAX_SCORE ||
    rules.maxScore > MAX_ALLOWED_SCORE ||
    rules.minScore >= rules.maxScore
  ) {
    return 'invalid-bounds';
  }
  return null;
}

export function evaluateBuild(
  base: AbilityScores,
  bonuses: AbilityScores,
  rules: RulesConfig,
  bonusMode: BonusMode,
): BuildResult {
  const rulesIssue = validateRules(rules);
  if (rulesIssue !== null) {
    return { ok: false, error: rulesIssue };
  }

  for (const key of ABILITIES) {
    const score = base[key];
    if (!Number.isFinite(score) || !Number.isInteger(score)) {
      return { ok: false, error: 'score-non-integer' };
    }
    if (score < rules.minScore || score > rules.maxScore) {
      return { ok: false, error: 'score-out-of-range' };
    }
  }

  const bonusValidation = validateBonuses(bonuses, bonusMode);

  const rows: AbilityEvaluation[] = [];
  let pointsSpent = 0;
  let baseSum = 0;
  let bonusSum = 0;
  let finalSum = 0;
  let oddCount = 0;

  for (const ability of ABILITIES) {
    const baseVal = base[ability];
    const bonusVal = Number.isInteger(bonuses[ability]) ? bonuses[ability] : 0;
    const finalVal = baseVal + bonusVal;
    const cost = getPointCost(baseVal, rules);
    const incCost =
      baseVal < rules.maxScore ? getPointCost(baseVal + 1, rules) - cost : null;
    const decRefund =
      baseVal > rules.minScore ? cost - getPointCost(baseVal - 1, rules) : null;
    const isOdd = Math.abs(finalVal) % 2 === 1;

    pointsSpent += cost;
    baseSum += baseVal;
    bonusSum += bonusVal;
    finalSum += finalVal;
    if (isOdd) oddCount += 1;

    rows.push({
      ability,
      base: baseVal,
      bonus: bonusVal,
      final: finalVal,
      baseModifier: getAbilityModifier(baseVal),
      modifier: getAbilityModifier(finalVal),
      cost,
      incCost,
      decRefund,
      isOdd,
      wastePoints: isOdd ? 1 : 0,
    });
  }

  const findRow = (key: AbilityKey): AbilityEvaluation => {
    const found = rows.find((r) => r.ability === key);
    return found ?? rows[0];
  };

  const strRow = findRow('STR');
  const dexRow = findRow('DEX');
  const conRow = findRow('CON');
  const intRow = findRow('INT');
  const wisRow = findRow('WIS');

  const derived: DerivedStats = {
    initiative: dexRow.modifier,
    passivePerception: 10 + wisRow.modifier,
    passiveInvestigation: 10 + intRow.modifier,
    passiveInsight: 10 + wisRow.modifier,
    unarmoredAC: 10 + dexRow.modifier,
    carryCapacityLb: Math.max(0, 15 * strRow.final),
    level1HpBonus: conRow.modifier,
  };

  return {
    ok: true,
    rows,
    pointsSpent,
    pointsRemaining: rules.budget - pointsSpent,
    isOverBudget: pointsSpent > rules.budget,
    baseSum,
    bonusSum,
    finalSum,
    oddCount,
    isStandardArray: isStandardArrayEquivalent(base),
    bonusValidation,
    derived,
    rules,
  };
}

export function formatBonus(bonus: number): string {
  if (bonus > 0) return `+${bonus}`;
  return String(bonus);
}

export function formatStatBlockText(
  evaluation: BuildSuccess,
  labels: StatBlockLabels,
): string {
  const lines: string[] = [];
  for (const row of evaluation.rows) {
    const name = labels.abilityNames[row.ability] ?? row.ability;
    const bonusPart = row.bonus !== 0 ? ` (${row.base} ${formatBonus(row.bonus)})` : '';
    lines.push(`${name}: ${row.final} (${formatModifier(row.modifier)})${bonusPart}`);
  }
  lines.push('');
  lines.push(
    `${labels.points}: ${evaluation.pointsSpent} / ${evaluation.rules.budget} | ${labels.sum}: ${evaluation.finalSum}`,
  );
  lines.push(
    `${labels.initiative}: ${formatModifier(evaluation.derived.initiative)} | ${labels.unarmoredAC}: ${evaluation.derived.unarmoredAC} | ${labels.hpBonus}: ${formatModifier(evaluation.derived.level1HpBonus)}`,
  );
  lines.push(
    `${labels.passivePerception}: ${evaluation.derived.passivePerception} | ${labels.passiveInvestigation}: ${evaluation.derived.passiveInvestigation} | ${labels.passiveInsight}: ${evaluation.derived.passiveInsight}`,
  );
  lines.push(`${labels.carryCapacity}: ${evaluation.derived.carryCapacityLb} ${labels.lbUnit}`);
  return lines.join('\n');
}

export function formatStatBlockMarkdown(
  evaluation: BuildSuccess,
  labels: StatBlockLabels,
): string {
  const lines: string[] = [
    `| ${labels.ability} | ${labels.base} | ${labels.bonus} | ${labels.final} | ${labels.mod} | ${labels.cost} |`,
    '| :--- | :---: | :---: | :---: | :---: | :---: |',
  ];
  for (const row of evaluation.rows) {
    const name = labels.abilityNames[row.ability] ?? row.ability;
    lines.push(
      `| ${name} | ${row.base} | ${formatBonus(row.bonus)} | **${row.final}** | ${formatModifier(row.modifier)} | ${row.cost} |`,
    );
  }
  lines.push('');
  lines.push(
    `- **${labels.points}:** ${evaluation.pointsSpent} / ${evaluation.rules.budget}`,
  );
  lines.push(`- **${labels.sum}:** ${evaluation.finalSum}`);
  lines.push(`- **${labels.initiative}:** ${formatModifier(evaluation.derived.initiative)}`);
  lines.push(`- **${labels.unarmoredAC}:** ${evaluation.derived.unarmoredAC}`);
  lines.push(
    `- **${labels.passivePerception}:** ${evaluation.derived.passivePerception} | **${labels.passiveInvestigation}:** ${evaluation.derived.passiveInvestigation} | **${labels.passiveInsight}:** ${evaluation.derived.passiveInsight}`,
  );
  lines.push(`- **${labels.carryCapacity}:** ${evaluation.derived.carryCapacityLb} ${labels.lbUnit}`);
  lines.push(`- **${labels.hpBonus}:** ${formatModifier(evaluation.derived.level1HpBonus)}`);
  return lines.join('\n');
}

export function computeRadarPolygon(
  values: readonly number[],
  minVal: number,
  maxVal: number,
  cx: number,
  cy: number,
  radius: number,
): Point2D[] {
  const count = values.length;
  if (count === 0) return [];
  const span = Math.max(1, maxVal - minVal);
  const points: Point2D[] = [];
  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
    const raw = values[i] ?? minVal;
    const norm = Math.min(1, Math.max(0.08, (raw - minVal) / span));
    const r = norm * radius;
    points.push({
      x: Number((cx + Math.cos(angle) * r).toFixed(2)),
      y: Number((cy + Math.sin(angle) * r).toFixed(2)),
    });
  }
  return points;
}

export function formatPolygonPoints(points: readonly Point2D[]): string {
  return points.map((p) => `${p.x},${p.y}`).join(' ');
}
