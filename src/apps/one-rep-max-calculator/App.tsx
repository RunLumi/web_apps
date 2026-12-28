import { useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { csvLayoutFor, formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  calculateOneRm,
  DEFAULT_ONERM_INPUT,
  FORMULA_IDS,
  getBodyweightBounds,
  getWeightBounds,
  MAX_REPS,
  MIN_REPS,
  oneRmToCsv,
  ROUNDING_MODES,
  switchFieldUnit,
  type FormulaId,
  type OneRmErrorCode,
  type PrimaryMetricId,
  type RoundingMode,
  type TrainingGoalId,
  type UnitMemo,
  type WeightUnit,
} from './onerm';

type FormState = {
  weight: string;
  reps: string;
  unit: WeightUnit;
  bodyweight: string;
  primaryFormula: PrimaryMetricId;
  roundingMode: RoundingMode;
  weightMemo?: UnitMemo;
  bodyweightMemo?: UnitMemo;
};

const INITIAL_FORM: FormState = {
  weight: String(DEFAULT_ONERM_INPUT.weight),
  reps: String(DEFAULT_ONERM_INPUT.reps),
  unit: DEFAULT_ONERM_INPUT.unit,
  bodyweight: '',
  primaryFormula: DEFAULT_ONERM_INPUT.primaryFormula,
  roundingMode: DEFAULT_ONERM_INPUT.roundingMode,
};

function parseNumberField(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed === '') return Number.NaN;
  return Number(trimmed);
}

function parseOptionalNumberField(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  return Number(trimmed);
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(INITIAL_FORM);

  const setUnit = (nextUnit: WeightUnit) => {
    setForm((prev) => {
      if (prev.unit === nextUnit) return prev;
      const weight = switchFieldUnit(prev.weight, prev.unit, nextUnit, prev.weightMemo);
      const bodyweight = switchFieldUnit(prev.bodyweight, prev.unit, nextUnit, prev.bodyweightMemo);
      return {
        ...prev,
        unit: nextUnit,
        weight: weight.text,
        weightMemo: weight.memo,
        bodyweight: bodyweight.text,
        bodyweightMemo: bodyweight.memo,
      };
    });
  };

  const reset = () => {
    setForm(INITIAL_FORM);
  };

  const calc = calculateOneRm({
    weight: parseNumberField(form.weight),
    reps: parseNumberField(form.reps),
    unit: form.unit,
    bodyweight: parseOptionalNumberField(form.bodyweight),
    primaryFormula: form.primaryFormula,
    roundingMode: form.roundingMode,
  });

  const formulaNames: Record<FormulaId, string> = {
    epley: ui.formulaEpley,
    brzycki: ui.formulaBrzycki,
    lombardi: ui.formulaLombardi,
    mayhew: ui.formulaMayhew,
    oconner: ui.formulaOconner,
    wathan: ui.formulaWathan,
    lander: ui.formulaLander,
  };

  const primaryMetricLabels: Record<PrimaryMetricId, string> = {
    ...formulaNames,
    average: ui.formulaAverage,
  };

  const goalNames: Record<TrainingGoalId, string> = {
    peak: ui.goalPeak,
    maxStrength: ui.goalMaxStrength,
    strength: ui.goalStrength,
    strengthHypertrophy: ui.goalStrengthHypertrophy,
    hypertrophy: ui.goalHypertrophy,
    hypertrophyEndurance: ui.goalHypertrophyEndurance,
    powerEndurance: ui.goalPowerEndurance,
    warmUpEndurance: ui.goalWarmUpEndurance,
  };

  const roundingLabels: Record<RoundingMode, string> =
    form.unit === 'kg'
      ? {
          exact: ui.roundingExact,
          micro: ui.roundingMicroKg,
          standard: ui.roundingStandardKg,
          large: ui.roundingLargeKg,
        }
      : {
          exact: ui.roundingExact,
          micro: ui.roundingMicroLb,
          standard: ui.roundingStandardLb,
          large: ui.roundingLargeLb,
        };

  const errorMessages: Record<OneRmErrorCode, string> = {
    weight_required: ui.errorWeightRequired,
    weight_range: ui.errorWeightRange,
    reps_required: ui.errorRepsRequired,
    reps_integer: ui.errorRepsInteger,
    reps_range: ui.errorRepsRange,
    bodyweight_invalid: ui.errorBodyweightInvalid,
    bodyweight_range: ui.errorBodyweightRange,
    rounding_invalid: ui.errorRoundingInvalid,
  };

  const unitText = form.unit === 'kg' ? ui.unitKg : ui.unitLb;
  const weightBounds = getWeightBounds(form.unit);
  const bwBounds = getBodyweightBounds(form.unit);

  const fmtWeight = (value: number, plateStep: number): string => {
    if (plateStep === 0) {
      return formatNumber(lang, value, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    }
    if (plateStep === 1.25) {
      return formatNumber(lang, value, { minimumFractionDigits: 0, maximumFractionDigits: 2 });
    }
    if (plateStep === 2.5) {
      return formatNumber(lang, value, { minimumFractionDigits: 0, maximumFractionDigits: 1 });
    }
    return formatNumber(lang, value, { maximumFractionDigits: 0 });
  };

  const fmtRatio = (ratio: number): string =>
    `${formatNumber(lang, ratio, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${ui.bwSuffix}`;

  const fmtPct = (pct: number): string =>
    `${formatNumber(lang, pct, { maximumFractionDigits: 0 })}%`;

  const fmtPctDiff = (pctOfAvg: number): string => {
    const diff = pctOfAvg - 100;
    const sign = diff > 0.05 ? '+' : '';
    return `${sign}${formatNumber(lang, diff, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
  };

  const summaryText = calc.ok
    ? [
        ui.summaryTitle,
        `${ui.weightLabel}: ${formatNumber(lang, calc.value.weight, { maximumFractionDigits: 2 })} ${unitText} × ${calc.value.reps}`,
        `${ui.estimated1rmLabel} (${primaryMetricLabels[calc.value.primaryFormula]}): ${fmtWeight(calc.value.selectedRounded, calc.value.plateStep)} ${unitText}`,
        `${ui.averageOf7Label}: ${fmtWeight(calc.value.averageRounded, calc.value.plateStep)} ${unitText}`,
        ...(calc.value.selectedBwRatio !== null
          ? [`${ui.bwRatioLabel}: ${fmtRatio(calc.value.selectedBwRatio)}`]
          : []),
        '',
        ui.formulaTableHeading,
        ...calc.value.formulas.map(
          (f) => `${formulaNames[f.id]}: ${fmtWeight(f.rounded, calc.value.plateStep)} ${unitText}`,
        ),
        '',
        `${ui.percentageTableHeading} (${ui.summaryBasedOn}: ${primaryMetricLabels[calc.value.primaryFormula]})`,
        ...calc.value.percentageTable.map(
          (row) =>
            `${fmtPct(row.pct)}: ${fmtWeight(row.roundedWeight, calc.value.plateStep)} ${unitText} (${row.typicalReps} — ${goalNames[row.goal]})`,
        ),
      ].join('\n')
    : '';

  const csvText = calc.ok
    ? oneRmToCsv(
        calc.value,
        {
          sectionFormulas: ui.formulaTableHeading,
          colFormula: ui.colFormula,
          colEquation: ui.colEquation,
          colEstimated1rm: ui.colEstimated1rm,
          colBwRatio: ui.colBwRatio,
          sectionPercentages: ui.percentageTableHeading,
          colPercent: ui.colPercent,
          colWeight: ui.colWeight,
          colTypicalReps: ui.colTypicalReps,
          colGoal: ui.colGoal,
          averageLabel: ui.formulaAverage,
          formulaNames,
          goalNames,
          unitLabel: unitText,
          notApplicable: ui.notApplicable,
          bwSuffix: ui.bwSuffix,
        },
        csvLayoutFor(lang),
      )
    : '';

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.inputsHeading}</h2>

        <div className="stack">
          <span>{ui.unitLabel}</span>
          <div className="actions" role="group" aria-label={ui.unitLabel}>
            <button
              type="button"
              className="btn"
              aria-pressed={form.unit === 'kg'}
              onClick={() => setUnit('kg')}
            >
              {ui.unitKg}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={form.unit === 'lb'}
              onClick={() => setUnit('lb')}
            >
              {ui.unitLb}
            </button>
          </div>
        </div>

        <div className="pair">
          <label>
            {`${ui.weightLabel} (${unitText})`}
            <input
              type="number"
              min={weightBounds.min}
              max={weightBounds.max}
              step="0.5"
              value={form.weight}
              onChange={(e) => setForm((prev) => ({ ...prev, weight: e.target.value }))}
            />
          </label>

          <label>
            {ui.repsLabel}
            <input
              type="number"
              min={MIN_REPS}
              max={MAX_REPS}
              step={1}
              value={form.reps}
              onChange={(e) => setForm((prev) => ({ ...prev, reps: e.target.value }))}
            />
          </label>
        </div>
        <span className="meta">{ui.repsHint}</span>

        <label>
          {`${ui.bodyweightLabel} (${unitText})`}
          <input
            type="number"
            min={bwBounds.min}
            max={bwBounds.max}
            step="0.5"
            placeholder={ui.bodyweightPlaceholder}
            value={form.bodyweight}
            onChange={(e) => setForm((prev) => ({ ...prev, bodyweight: e.target.value }))}
          />
        </label>
        <span className="meta">{ui.bodyweightHint}</span>

        <div className="pair">
          <label>
            {ui.primaryFormulaLabel}
            <select
              value={form.primaryFormula}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  primaryFormula: e.target.value as PrimaryMetricId,
                }))
              }
            >
              {FORMULA_IDS.map((id) => (
                <option key={id} value={id}>
                  {formulaNames[id]}
                </option>
              ))}
              <option value="average">{ui.formulaAverage}</option>
            </select>
          </label>

          <label>
            {ui.roundingLabel}
            <select
              value={form.roundingMode}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  roundingMode: e.target.value as RoundingMode,
                }))
              }
            >
              {ROUNDING_MODES.map((mode) => (
                <option key={mode} value={mode}>
                  {roundingLabels[mode]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="actions">
          <button type="button" className="btn" onClick={reset}>
            {ui.resetDefaults}
          </button>
        </div>

        <p className="meta">{ui.disclaimer}</p>
      </div>

      <div className="panel stack">
        <h2>{ui.resultsHeading}</h2>

        {!calc.ok ? (
          <p role="alert">{errorMessages[calc.error]}</p>
        ) : (
          <div className="stack" aria-live="polite">
            <div className="pair">
              <div className="stack">
                <span>
                  {`${ui.estimated1rmLabel} (${primaryMetricLabels[calc.value.primaryFormula]})`}
                </span>
                <span className="stat" dir="ltr">
                  {`${fmtWeight(calc.value.selectedRounded, calc.value.plateStep)} ${unitText}`}
                </span>
                {calc.value.selectedBwRatio !== null && (
                  <span className="meta" dir="ltr">
                    {`${ui.bwRatioLabel}: ${fmtRatio(calc.value.selectedBwRatio)}`}
                  </span>
                )}
              </div>

              <div className="stack">
                <span>{ui.averageOf7Label}</span>
                <span className="stat" dir="ltr">
                  {`${fmtWeight(calc.value.averageRounded, calc.value.plateStep)} ${unitText}`}
                </span>
                <span className="meta" dir="ltr">
                  {`${ui.rangeSpreadLabel}: ${fmtWeight(calc.value.minRaw, 0)}–${fmtWeight(calc.value.maxRaw, 0)} ${unitText}`}
                </span>
              </div>
            </div>

            {calc.value.isExactOneRep && (
              <p className="meta">{ui.exactOneRepNote}</p>
            )}

            {calc.value.highRepsWarning && (
              <div className="panel stack" role="alert">
                <strong>{ui.highRepsWarningTitle}</strong>
                <span className="meta">{ui.highRepsWarningBody}</span>
              </div>
            )}

            <h3>{ui.formulaTableHeading}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colFormula}</th>
                    <th>{ui.colEquation}</th>
                    <th>{ui.colEstimated1rm}</th>
                    <th>{ui.colVsAvg}</th>
                    {calc.value.bodyweight !== null && <th>{ui.colBwRatio}</th>}
                    <th>{ui.colCompare}</th>
                  </tr>
                </thead>
                <tbody>
                  {calc.value.formulas.map((formula) => {
                    const isSelected = calc.value.primaryFormula === formula.id;
                    const maxVal = calc.value.maxRaw || 1;
                    const widthPct = Math.max(8, Math.min(100, (formula.raw / maxVal) * 100));
                    return (
                      <tr key={formula.id}>
                        <td>
                          <strong>{formulaNames[formula.id]}</strong>
                          {isSelected && (
                            <span className="meta">{` (${ui.selectedBadge})`}</span>
                          )}
                        </td>
                        <td>
                          <code className="output" dir="ltr">
                            {formula.equation}
                          </code>
                        </td>
                        <td dir="ltr">
                          <strong>
                            {`${fmtWeight(formula.rounded, calc.value.plateStep)} ${unitText}`}
                          </strong>
                        </td>
                        <td dir="ltr">{fmtPctDiff(formula.pctOfAverage)}</td>
                        {calc.value.bodyweight !== null && (
                          <td dir="ltr">
                            {formula.bwRatio !== null ? fmtRatio(formula.bwRatio) : ui.notApplicable}
                          </td>
                        )}
                        <td style={{ minWidth: '5.5rem' }}>
                          <div
                            aria-hidden="true"
                            style={{
                              position: 'relative',
                              height: '0.625rem',
                              borderRadius: '999px',
                              background: 'rgba(148, 163, 184, 0.25)',
                              overflow: 'hidden',
                            }}
                          >
                            <div
                              style={{
                                position: 'absolute',
                                top: 0,
                                bottom: 0,
                                insetInlineStart: 0,
                                width: `${widthPct}%`,
                                borderRadius: '999px',
                                background: isSelected
                                  ? 'var(--accent, #2563eb)'
                                  : 'rgba(100, 116, 139, 0.65)',
                              }}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  <tr>
                    <td>
                      <strong>{ui.formulaAverage}</strong>
                      {calc.value.primaryFormula === 'average' && (
                        <span className="meta">{` (${ui.selectedBadge})`}</span>
                      )}
                    </td>
                    <td className="meta">{ui.notApplicable}</td>
                    <td dir="ltr">
                      <strong>
                        {`${fmtWeight(calc.value.averageRounded, calc.value.plateStep)} ${unitText}`}
                      </strong>
                    </td>
                    <td dir="ltr">{fmtPctDiff(100)}</td>
                    {calc.value.bodyweight !== null && (
                      <td dir="ltr">
                        {calc.value.averageBwRatio !== null
                          ? fmtRatio(calc.value.averageBwRatio)
                          : ui.notApplicable}
                      </td>
                    )}
                    <td style={{ minWidth: '5.5rem' }}>
                      <div
                        aria-hidden="true"
                        style={{
                          position: 'relative',
                          height: '0.625rem',
                          borderRadius: '999px',
                          background: 'rgba(148, 163, 184, 0.25)',
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            position: 'absolute',
                            top: 0,
                            bottom: 0,
                            insetInlineStart: 0,
                            width: `${Math.max(8, Math.min(100, (calc.value.averageRaw / (calc.value.maxRaw || 1)) * 100))}%`,
                            borderRadius: '999px',
                            background:
                              calc.value.primaryFormula === 'average'
                                ? 'var(--accent, #2563eb)'
                                : 'rgba(16, 185, 129, 0.75)',
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <h3>{ui.percentageTableHeading}</h3>
            <span className="meta">
              {`${ui.percentageTableNote}: ${primaryMetricLabels[calc.value.primaryFormula]} (${fmtWeight(calc.value.selectedRounded, calc.value.plateStep)} ${unitText})`}
            </span>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colPercent}</th>
                    <th>{ui.colWeight}</th>
                    <th>{ui.colTypicalReps}</th>
                    <th>{ui.colGoal}</th>
                  </tr>
                </thead>
                <tbody>
                  {calc.value.percentageTable.map((row) => (
                    <tr key={row.pct}>
                      <td dir="ltr">
                        <strong>{fmtPct(row.pct)}</strong>
                      </td>
                      <td dir="ltr">
                        <strong>
                          {`${fmtWeight(row.roundedWeight, calc.value.plateStep)} ${unitText}`}
                        </strong>
                      </td>
                      <td dir="ltr">{row.typicalReps}</td>
                      <td>{goalNames[row.goal]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="actions">
              <Copy common={common} text={summaryText}>
                {ui.copySummaryLabel}
              </Copy>
              <Download
                common={common}
                text={csvText}
                name={ui.csvFilename}
                type="text/csv"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
