import { useState, type CSSProperties } from 'react';
import { Copy } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  ABILITIES,
  CLASS_PRESETS,
  MAX_BUDGET,
  MAX_CUSTOM_BONUS,
  MAX_CUSTOM_MIN_SCORE,
  MAX_ALLOWED_SCORE,
  MIN_ALLOWED_SCORE,
  MIN_BUDGET,
  MIN_CUSTOM_BONUS,
  MIN_CUSTOM_MAX_SCORE,
  RULES_PRESETS,
  clampScoresToRules,
  cloneScores,
  computeRadarPolygon,
  createUniformScores,
  evaluateBuild,
  formatBonus,
  formatModifier,
  formatPolygonPoints,
  formatStatBlockMarkdown,
  formatStatBlockText,
  getDefaultBonusesForMode,
  setFlexibleBonus,
  type AbilityKey,
  type AbilityScores,
  type BonusIssue,
  type BonusMode,
  type BuildIssue,
  type ClassPresetId,
  type CostCurveId,
  type RulesConfig,
  type RulesPresetId,
  type StatBlockLabels,
} from './pointBuy';

type ExportFormat = 'text' | 'markdown';

const DEFAULT_PRESET = CLASS_PRESETS[0];

const stepperStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '0.3rem',
};

const stepBtnStyle: CSSProperties = {
  minWidth: '2rem',
  minHeight: '2rem',
  padding: '0.15rem 0.45rem',
  lineHeight: 1,
};

const scoreValueStyle: CSSProperties = {
  minWidth: '1.7rem',
  textAlign: 'center',
  fontWeight: 700,
  fontVariantNumeric: 'tabular-nums',
};

const badgeStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '0.25rem',
  padding: '0.15rem 0.5rem',
  borderRadius: '999px',
  border: '1px solid var(--accent, currentColor)',
  fontSize: '0.8rem',
  fontWeight: 600,
  whiteSpace: 'nowrap',
};

const oddBadgeStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  padding: '0.05rem 0.4rem',
  borderRadius: '999px',
  border: '1px dashed var(--accent, currentColor)',
  fontSize: '0.72rem',
  fontWeight: 600,
  marginInlineStart: '0.35rem',
};

const summaryGridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
  gap: '0.6rem',
};

const miniCardStyle: CSSProperties = {
  padding: '0.55rem 0.7rem',
  borderRadius: '0.5rem',
  border: '1px solid var(--line, currentColor)',
  display: 'flex',
  flexDirection: 'column',
  gap: '0.15rem',
};

const legendRowStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  justifyContent: 'center',
  gap: '1rem',
  fontSize: '0.85rem',
};

const swatchBaseStyle: CSSProperties = {
  display: 'inline-block',
  width: '0.9rem',
  height: '0.2rem',
  borderTop: '2px dashed currentColor',
  verticalAlign: 'middle',
  marginInlineEnd: '0.35rem',
};

const swatchFinalStyle: CSSProperties = {
  display: 'inline-block',
  width: '0.9rem',
  height: '0.55rem',
  border: '2px solid var(--accent, currentColor)',
  background: 'color-mix(in srgb, var(--accent, currentColor) 22%, transparent)',
  verticalAlign: 'middle',
  marginInlineEnd: '0.35rem',
};

const preStyle: CSSProperties = {
  margin: 0,
  whiteSpace: 'pre-wrap',
  overflowX: 'auto',
  fontSize: '0.82rem',
  lineHeight: 1.5,
};

function fillTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
}

function getBuildErrorMessage(issue: BuildIssue, ui: Record<string, string>): string {
  if (issue === 'invalid-budget') return ui.errorBudget;
  if (issue === 'invalid-bounds') return ui.errorBounds;
  if (issue === 'score-out-of-range') return ui.errorScoreRange;
  return ui.errorScoreInt;
}

function getBonusErrorMessage(issue: BonusIssue, ui: Record<string, string>): string {
  if (issue === 'must-be-2-1') return ui.errorBonus21;
  if (issue === 'must-be-1-1-1') return ui.errorBonus111;
  if (issue === 'out-of-range') return ui.errorBonusRange;
  return ui.errorBonusInt;
}

function getClassLabel(id: ClassPresetId, ui: Record<string, string>): string {
  if (id === 'martial') return ui.classMartial;
  if (id === 'balanced') return ui.classBalanced;
  if (id === 'caster') return ui.classCaster;
  if (id === 'rogue') return ui.classRogue;
  return ui.classCleric;
}

function getAbilityShort(key: AbilityKey, ui: Record<string, string>): string {
  if (key === 'STR') return ui.abilitySTR;
  if (key === 'DEX') return ui.abilityDEX;
  if (key === 'CON') return ui.abilityCON;
  if (key === 'INT') return ui.abilityINT;
  if (key === 'WIS') return ui.abilityWIS;
  return ui.abilityCHA;
}

function getAbilityFull(key: AbilityKey, ui: Record<string, string>): string {
  if (key === 'STR') return ui.abilityFullSTR;
  if (key === 'DEX') return ui.abilityFullDEX;
  if (key === 'CON') return ui.abilityFullCON;
  if (key === 'INT') return ui.abilityFullINT;
  if (key === 'WIS') return ui.abilityFullWIS;
  return ui.abilityFullCHA;
}

export default function App({ ui, common }: AppProps) {
  const [rules, setRules] = useState<RulesConfig>({ ...RULES_PRESETS['5e-standard'] });
  const [scores, setScores] = useState<AbilityScores>(() => cloneScores(DEFAULT_PRESET.scores));
  const [bonusMode, setBonusMode] = useState<BonusMode>(DEFAULT_PRESET.bonusMode);
  const [bonuses, setBonuses] = useState<AbilityScores>(() => cloneScores(DEFAULT_PRESET.bonuses));
  const [exportFormat, setExportFormat] = useState<ExportFormat>('text');

  const evaluation = evaluateBuild(scores, bonuses, rules, bonusMode);

  const selectRulesPreset = (presetId: RulesPresetId) => {
    if (presetId === 'custom') {
      setRules((prev) => ({
        preset: 'custom',
        budget: prev.budget,
        minScore: prev.minScore,
        maxScore: prev.maxScore,
        costCurve: prev.costCurve,
      }));
      return;
    }
    const nextRules: RulesConfig = { ...RULES_PRESETS[presetId] };
    setRules(nextRules);
    setScores((prev) => clampScoresToRules(prev, nextRules));
  };

  const updateCustomRules = (patch: Partial<RulesConfig>) => {
    setRules((prev) => {
      const next: RulesConfig = { ...prev, ...patch, preset: 'custom' };
      return next;
    });
  };

  const applyClassPreset = (presetId: ClassPresetId) => {
    const found = CLASS_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setScores(clampScoresToRules(found.scores, rules));
    setBonusMode(found.bonusMode);
    setBonuses(cloneScores(found.bonuses));
  };

  const handleReset = () => {
    const baseline = Math.min(rules.maxScore, Math.max(rules.minScore, 8));
    setScores(createUniformScores(baseline));
    setBonuses(getDefaultBonusesForMode(bonusMode));
  };

  const handleStepBase = (ability: AbilityKey, delta: number) => {
    setScores((prev) => {
      const current = prev[ability];
      const nextVal = Math.min(rules.maxScore, Math.max(rules.minScore, current + delta));
      if (nextVal === current) return prev;
      return { ...prev, [ability]: nextVal };
    });
  };

  const handleBonusModeChange = (nextMode: BonusMode) => {
    setBonusMode(nextMode);
    setBonuses(getDefaultBonusesForMode(nextMode));
  };

  const handleBonusChange = (ability: AbilityKey, value: number) => {
    setBonuses((prev) => setFlexibleBonus(prev, ability, value, bonusMode));
  };

  const labels: StatBlockLabels = {
    ability: ui.colAbility,
    base: ui.colBase,
    bonus: ui.colBonus,
    final: ui.colFinal,
    mod: ui.colMod,
    cost: ui.colCost,
    points: ui.spentLabel,
    sum: ui.finalSumLabel,
    initiative: ui.initiativeLabel,
    passivePerception: ui.passivePerceptionLabel,
    passiveInvestigation: ui.passiveInvestigationLabel,
    passiveInsight: ui.passiveInsightLabel,
    unarmoredAC: ui.unarmoredAcLabel,
    carryCapacity: ui.carryCapacityLabel,
    hpBonus: ui.hpBonusLabel,
    lbUnit: ui.lbUnit,
    abilityNames: {
      STR: ui.abilitySTR,
      DEX: ui.abilityDEX,
      CON: ui.abilityCON,
      INT: ui.abilityINT,
      WIS: ui.abilityWIS,
      CHA: ui.abilityCHA,
    },
  };

  const exportText = evaluation.ok
    ? exportFormat === 'markdown'
      ? formatStatBlockMarkdown(evaluation, labels)
      : formatStatBlockText(evaluation, labels)
    : '';

  const radarSize = 260;
  const cx = radarSize / 2;
  const cy = radarSize / 2;
  const radius = 84;
  const radarMin = Math.max(0, Math.min(6, rules.minScore - 2));
  const radarMax = Math.max(20, rules.maxScore + 4);
  const gridLevels = [0.25, 0.5, 0.75, 1];
  const outerVertices = computeRadarPolygon(
    ABILITIES.map(() => radarMax),
    radarMin,
    radarMax,
    cx,
    cy,
    radius,
  );
  const labelVertices = computeRadarPolygon(
    ABILITIES.map(() => radarMax),
    radarMin,
    radarMax,
    cx,
    cy,
    radius + 26,
  );
  const basePoints = evaluation.ok
    ? computeRadarPolygon(
        evaluation.rows.map((r) => r.base),
        radarMin,
        radarMax,
        cx,
        cy,
        radius,
      )
    : [];
  const finalPoints = evaluation.ok
    ? computeRadarPolygon(
        evaluation.rows.map((r) => r.final),
        radarMin,
        radarMax,
        cx,
        cy,
        radius,
      )
    : [];

  const rulesPresetItems: { id: RulesPresetId; label: string }[] = [
    { id: '5e-standard', label: ui.preset5eStandard },
    { id: '5e-heroic', label: ui.preset5eHeroic },
    { id: 'pf1e', label: ui.presetPf1e },
    { id: 'custom', label: ui.presetCustom },
  ];

  const bonusModeItems: { id: BonusMode; label: string }[] = [
    { id: 'flexible-2-1', label: ui.bonusMode21 },
    { id: 'flexible-1-1-1', label: ui.bonusMode111 },
    { id: 'custom', label: ui.bonusModeCustom },
  ];

  return (
    <div className="split">
      <div className="stack">
        <div className="stack">
          <span className="meta">{ui.rulesPresetLabel}</span>
          <div className="actions" role="group" aria-label={ui.rulesPresetLabel}>
            {rulesPresetItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={rules.preset === item.id ? 'btn primary' : 'btn'}
                aria-pressed={rules.preset === item.id}
                onClick={() => selectRulesPreset(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {rules.preset === 'custom' && (
          <div className="panel stack">
            <div className="pair">
              <label>
                {ui.budgetLabel}
                <input
                  type="number"
                  min={MIN_BUDGET}
                  max={MAX_BUDGET}
                  step={1}
                  dir="ltr"
                  value={rules.budget}
                  onChange={(e) => updateCustomRules({ budget: Number(e.target.value) })}
                />
              </label>
              <label>
                {ui.costCurveLabel}
                <select
                  value={rules.costCurve}
                  onChange={(e) =>
                    updateCustomRules({ costCurve: e.target.value as CostCurveId })
                  }
                >
                  <option value="5e-step">{ui.curve5e}</option>
                  <option value="pf-step">{ui.curvePf}</option>
                  <option value="linear">{ui.curveLinear}</option>
                </select>
              </label>
            </div>
            <div className="pair">
              <label>
                {ui.minScoreLabel}
                <input
                  type="number"
                  min={MIN_ALLOWED_SCORE}
                  max={MAX_CUSTOM_MIN_SCORE}
                  step={1}
                  dir="ltr"
                  value={rules.minScore}
                  onChange={(e) => updateCustomRules({ minScore: Number(e.target.value) })}
                />
              </label>
              <label>
                {ui.maxScoreLabel}
                <input
                  type="number"
                  min={MIN_CUSTOM_MAX_SCORE}
                  max={MAX_ALLOWED_SCORE}
                  step={1}
                  dir="ltr"
                  value={rules.maxScore}
                  onChange={(e) => updateCustomRules({ maxScore: Number(e.target.value) })}
                />
              </label>
            </div>
          </div>
        )}

        <div className="stack">
          <span className="meta">{ui.classPresetsLabel}</span>
          <div className="actions" role="group" aria-label={ui.classPresetsLabel}>
            {CLASS_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="btn"
                onClick={() => applyClassPreset(preset.id)}
              >
                {getClassLabel(preset.id, ui)}
              </button>
            ))}
            <button type="button" className="btn" onClick={handleReset}>
              {ui.resetButton}
            </button>
          </div>
        </div>

        <div className="stack">
          <span className="meta">{ui.bonusModeLabel}</span>
          <div className="actions" role="group" aria-label={ui.bonusModeLabel}>
            {bonusModeItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={bonusMode === item.id ? 'btn primary' : 'btn'}
                aria-pressed={bonusMode === item.id}
                onClick={() => handleBonusModeChange(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {!evaluation.ok && <p role="alert">{getBuildErrorMessage(evaluation.error, ui)}</p>}

        {evaluation.ok && !evaluation.bonusValidation.ok && (
          <p role="alert">{getBonusErrorMessage(evaluation.bonusValidation.issue, ui)}</p>
        )}

        {evaluation.ok && evaluation.isOverBudget && (
          <p role="alert">
            {fillTemplate(ui.alertOverBudget, {
              over: String(Math.abs(evaluation.pointsRemaining)),
            })}
          </p>
        )}

        <div className="stack">
          <h2>{ui.tableHeading}</h2>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">{ui.colAbility}</th>
                  <th scope="col">{ui.colBase}</th>
                  <th scope="col">{ui.colBonus}</th>
                  <th scope="col">{ui.colFinal}</th>
                  <th scope="col">{ui.colMod}</th>
                  <th scope="col">{ui.colCost}</th>
                </tr>
              </thead>
              <tbody>
                {ABILITIES.map((ability) => {
                  const row = evaluation.ok
                    ? evaluation.rows.find((r) => r.ability === ability)
                    : undefined;
                  const shortName = getAbilityShort(ability, ui);
                  const fullName = getAbilityFull(ability, ui);
                  const incHint =
                    row && row.incCost !== null
                      ? ` (${ui.stepCostHint}: ${formatBonus(row.incCost)})`
                      : '';
                  return (
                    <tr key={ability}>
                      <td>
                        <strong>{shortName}</strong>
                        <div className="meta">{fullName}</div>
                      </td>
                      <td>
                        <div style={stepperStyle} dir="ltr">
                          <button
                            type="button"
                            className="btn"
                            style={stepBtnStyle}
                            aria-label={`${ui.decreaseLabel} ${shortName}`}
                            disabled={scores[ability] <= rules.minScore}
                            onClick={() => handleStepBase(ability, -1)}
                          >
                            −
                          </button>
                          <span style={scoreValueStyle}>{scores[ability]}</span>
                          <button
                            type="button"
                            className="btn"
                            style={stepBtnStyle}
                            aria-label={`${ui.increaseLabel} ${shortName}${incHint}`}
                            title={row && row.incCost !== null ? `${ui.stepCostHint}: ${formatBonus(row.incCost)}` : undefined}
                            disabled={scores[ability] >= rules.maxScore}
                            onClick={() => handleStepBase(ability, 1)}
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td>
                        {bonusMode === 'flexible-2-1' ? (
                          <select
                            aria-label={`${ui.colBonus} ${shortName}`}
                            dir="ltr"
                            value={bonuses[ability]}
                            onChange={(e) => handleBonusChange(ability, Number(e.target.value))}
                          >
                            <option value={0}>{ui.bonusNone}</option>
                            <option value={1}>+1</option>
                            <option value={2}>+2</option>
                          </select>
                        ) : bonusMode === 'flexible-1-1-1' ? (
                          <select
                            aria-label={`${ui.colBonus} ${shortName}`}
                            dir="ltr"
                            value={bonuses[ability]}
                            onChange={(e) => handleBonusChange(ability, Number(e.target.value))}
                          >
                            <option value={0}>{ui.bonusNone}</option>
                            <option value={1}>+1</option>
                          </select>
                        ) : (
                          <input
                            type="number"
                            aria-label={`${ui.colBonus} ${shortName}`}
                            dir="ltr"
                            min={MIN_CUSTOM_BONUS}
                            max={MAX_CUSTOM_BONUS}
                            step={1}
                            style={{ width: '4.2rem' }}
                            value={bonuses[ability]}
                            onChange={(e) => handleBonusChange(ability, Number(e.target.value))}
                          />
                        )}
                      </td>
                      <td dir="ltr">
                        <strong>{row ? row.final : scores[ability] + bonuses[ability]}</strong>
                        {row && row.isOdd && (
                          <span style={oddBadgeStyle}>{ui.oddBadge}</span>
                        )}
                      </td>
                      <td dir="ltr">
                        <code className="output">
                          {row ? formatModifier(row.modifier) : '—'}
                        </code>
                      </td>
                      <td dir="ltr">
                        <span>{row ? row.cost : '—'}</span>
                        {row && row.incCost !== null && (
                          <div className="meta">{formatBonus(row.incCost)}</div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {evaluation.ok && (
            <p className="meta">
              {evaluation.oddCount > 0
                ? fillTemplate(ui.oddNote, { count: String(evaluation.oddCount) })
                : ui.oddNoteNone}
            </p>
          )}
        </div>
      </div>

      <div className="stack panel">
        <h2>{ui.summaryHeading}</h2>

        {evaluation.ok && (
          <>
            <div className="row" aria-live="polite">
              <div>
                <p className="meta">
                  {evaluation.isOverBudget ? ui.overByLabel : ui.remainingLabel}
                </p>
                <span className="stat" dir="ltr">
                  {evaluation.isOverBudget
                    ? `-${Math.abs(evaluation.pointsRemaining)}`
                    : evaluation.pointsRemaining}
                </span>
              </div>
              {evaluation.isStandardArray && (
                <div style={{ textAlign: 'end' }}>
                  <span style={badgeStyle}>{ui.standardArrayBadge}</span>
                  <div className="meta">{ui.standardArrayHint}</div>
                </div>
              )}
            </div>

            <div style={summaryGridStyle}>
              <div style={miniCardStyle}>
                <span className="meta">{ui.spentLabel}</span>
                <strong dir="ltr">
                  {evaluation.pointsSpent} / {evaluation.rules.budget}
                </strong>
              </div>
              <div style={miniCardStyle}>
                <span className="meta">{ui.baseSumLabel}</span>
                <strong dir="ltr">{evaluation.baseSum}</strong>
              </div>
              <div style={miniCardStyle}>
                <span className="meta">{ui.finalSumLabel}</span>
                <strong dir="ltr">{evaluation.finalSum}</strong>
              </div>
              <div style={miniCardStyle}>
                <span className="meta">{ui.oddCountLabel}</span>
                <strong dir="ltr">{evaluation.oddCount}</strong>
              </div>
            </div>

            <div className="stack">
              <h3>{ui.radarHeading}</h3>
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <svg
                  role="img"
                  aria-label={ui.radarAriaLabel}
                  viewBox={`0 0 ${radarSize} ${radarSize}`}
                  width="100%"
                  style={{ maxWidth: '280px', height: 'auto', display: 'block' }}
                >
                  {gridLevels.map((level) => {
                    const ring = computeRadarPolygon(
                      ABILITIES.map(() => radarMin + (radarMax - radarMin) * level),
                      radarMin,
                      radarMax,
                      cx,
                      cy,
                      radius,
                    );
                    return (
                      <polygon
                        key={level}
                        points={formatPolygonPoints(ring)}
                        fill="none"
                        stroke="currentColor"
                        strokeOpacity={level === 1 ? 0.35 : 0.16}
                        strokeWidth={1}
                      />
                    );
                  })}

                  {outerVertices.map((pt, idx) => (
                    <line
                      key={ABILITIES[idx]}
                      x1={cx}
                      y1={cy}
                      x2={pt.x}
                      y2={pt.y}
                      stroke="currentColor"
                      strokeOpacity={0.2}
                      strokeWidth={1}
                    />
                  ))}

                  <polygon
                    points={formatPolygonPoints(basePoints)}
                    fill="currentColor"
                    fillOpacity={0.08}
                    stroke="currentColor"
                    strokeOpacity={0.55}
                    strokeWidth={1.6}
                    strokeDasharray="4 3"
                  />

                  <polygon
                    points={formatPolygonPoints(finalPoints)}
                    fill="var(--accent, currentColor)"
                    fillOpacity={0.22}
                    stroke="var(--accent, currentColor)"
                    strokeWidth={2.2}
                  />

                  {finalPoints.map((pt, idx) => (
                    <circle
                      key={`dot-${ABILITIES[idx]}`}
                      cx={pt.x}
                      cy={pt.y}
                      r={3.5}
                      fill="var(--accent, currentColor)"
                    />
                  ))}

                  {labelVertices.map((pt, idx) => {
                    const row = evaluation.rows[idx];
                    const shortLabel = getAbilityShort(ABILITIES[idx], ui);
                    return (
                      <g key={`lbl-${ABILITIES[idx]}`}>
                        <text
                          x={pt.x}
                          y={pt.y - 4}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize={11}
                          fontWeight={700}
                          fill="currentColor"
                        >
                          {shortLabel}
                        </text>
                        <text
                          x={pt.x}
                          y={pt.y + 9}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize={10}
                          fill="currentColor"
                          fillOpacity={0.75}
                        >
                          {row ? `${row.final}` : ''}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
              <div style={legendRowStyle}>
                <span>
                  <span style={swatchBaseStyle} aria-hidden="true" />
                  {ui.radarLegendBase}
                </span>
                <span>
                  <span style={swatchFinalStyle} aria-hidden="true" />
                  {ui.radarLegendFinal}
                </span>
              </div>
            </div>

            <div className="stack">
              <h3>{ui.derivedHeading}</h3>
              <div style={summaryGridStyle}>
                <div style={miniCardStyle}>
                  <span className="meta">{ui.initiativeLabel}</span>
                  <strong dir="ltr">{formatModifier(evaluation.derived.initiative)}</strong>
                </div>
                <div style={miniCardStyle}>
                  <span className="meta">{ui.unarmoredAcLabel}</span>
                  <strong dir="ltr">{evaluation.derived.unarmoredAC}</strong>
                </div>
                <div style={miniCardStyle}>
                  <span className="meta">{ui.hpBonusLabel}</span>
                  <strong dir="ltr">{formatModifier(evaluation.derived.level1HpBonus)}</strong>
                </div>
                <div style={miniCardStyle}>
                  <span className="meta">{ui.passivePerceptionLabel}</span>
                  <strong dir="ltr">{evaluation.derived.passivePerception}</strong>
                </div>
                <div style={miniCardStyle}>
                  <span className="meta">{ui.passiveInvestigationLabel}</span>
                  <strong dir="ltr">{evaluation.derived.passiveInvestigation}</strong>
                </div>
                <div style={miniCardStyle}>
                  <span className="meta">{ui.passiveInsightLabel}</span>
                  <strong dir="ltr">{evaluation.derived.passiveInsight}</strong>
                </div>
                <div style={miniCardStyle}>
                  <span className="meta">{ui.carryCapacityLabel}</span>
                  <strong dir="ltr">
                    {evaluation.derived.carryCapacityLb} {ui.lbUnit}
                  </strong>
                </div>
              </div>
            </div>

            <div className="stack">
              <div className="row">
                <h3>{ui.exportHeading}</h3>
                <div className="actions" role="group" aria-label={ui.exportHeading}>
                  <button
                    type="button"
                    className={exportFormat === 'text' ? 'btn primary' : 'btn'}
                    aria-pressed={exportFormat === 'text'}
                    onClick={() => setExportFormat('text')}
                  >
                    {ui.exportText}
                  </button>
                  <button
                    type="button"
                    className={exportFormat === 'markdown' ? 'btn primary' : 'btn'}
                    aria-pressed={exportFormat === 'markdown'}
                    onClick={() => setExportFormat('markdown')}
                  >
                    {ui.exportMarkdown}
                  </button>
                </div>
              </div>
              <pre className="output" dir="ltr" style={preStyle}>
                {exportText}
              </pre>
              <div className="actions">
                <Copy common={common} text={exportText} />
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
