import { useId, useState } from 'react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildFinalNeededFormula,
  buildFinalNeededSummary,
  buildWeightedSummary,
  calculateFinalNeeded,
  calculateWeightedGrade,
  carryToFinal,
  DEFAULT_CUSTOM_REMAINING_SCORE,
  DEFAULT_FINAL_NEEDED,
  DEFAULT_WEIGHTED_ROWS,
  MAX_ROWS,
  MAX_SCORE,
  MAX_WEIGHT,
  MIN_SCORE,
  MIN_WEIGHT,
  MODE_ORDER,
  TARGET_PRESETS,
  type CalcMode,
  type FinalGradeStatus,
  type FinalNeededErrorCode,
  type TargetPresetKey,
  type WeightedErrorCode,
} from './grade';

type FinalForm = {
  currentGrade: string;
  targetGrade: string;
  finalWeight: string;
};

type WeightedRowForm = {
  id: string;
  name: string;
  score: string;
  weight: string;
};

const MODE_LABEL_KEYS: Record<CalcMode, string> = {
  'final-needed': 'modeFinalNeeded',
  weighted: 'modeWeighted',
};

const PRESET_LABEL_KEYS: Record<TargetPresetKey, string> = {
  'a-minus': 'presetAminus',
  b: 'presetB',
  'b-minus': 'presetBminus',
  c: 'presetC',
};

const STATUS_LABEL_KEYS: Record<FinalGradeStatus, string> = {
  achievable: 'statusAchievable',
  guaranteed: 'statusGuaranteed',
  'extra-credit': 'statusExtraCredit',
};

const STATUS_NOTE_KEYS: Record<FinalGradeStatus, string> = {
  achievable: 'noteAchievable',
  guaranteed: 'noteGuaranteed',
  'extra-credit': 'noteExtraCredit',
};

const FINAL_ERROR_KEYS: Record<FinalNeededErrorCode, string> = {
  invalidCurrentGrade: 'errorInvalidCurrentGrade',
  invalidTargetGrade: 'errorInvalidTargetGrade',
  invalidFinalWeight: 'errorInvalidFinalWeight',
  finalWeightOutOfRange: 'errorFinalWeightOutOfRange',
};

const WEIGHTED_ERROR_KEYS: Record<WeightedErrorCode, string> = {
  noRows: 'errorNoRows',
  tooManyRows: 'errorTooManyRows',
  invalidRowScore: 'errorInvalidRowScore',
  invalidRowWeight: 'errorInvalidRowWeight',
  zeroTotalWeight: 'errorZeroTotalWeight',
  invalidCustomScore: 'errorInvalidCustomScore',
};

const DEFAULT_ROW_NAME_KEYS = [
  'defaultRowName1',
  'defaultRowName2',
  'defaultRowName3',
  'defaultRowName4',
] as const;

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function clampPct(value: number): number {
  return Math.max(0, Math.min(100, value));
}

function buildInitialFinalForm(): FinalForm {
  return {
    currentGrade: String(DEFAULT_FINAL_NEEDED.currentGrade),
    targetGrade: String(DEFAULT_FINAL_NEEDED.targetGrade),
    finalWeight: String(DEFAULT_FINAL_NEEDED.finalWeight),
  };
}

function buildInitialWeightedRows(ui: Record<string, string>): WeightedRowForm[] {
  return DEFAULT_WEIGHTED_ROWS.map((row, index) => ({
    id: row.id,
    name: ui[DEFAULT_ROW_NAME_KEYS[index]] ?? row.name,
    score: String(row.score),
    weight: String(row.weight),
  }));
}

function statusBadgeStyle(status: FinalGradeStatus) {
  if (status === 'guaranteed') {
    return {
      display: 'inline-flex',
      alignItems: 'center',
      padding: '0.2rem 0.6rem',
      borderRadius: '999px',
      fontSize: '0.85rem',
      fontWeight: 600,
      background: 'color-mix(in srgb, var(--accent, #0f766e) 15%, transparent)',
      color: 'var(--accent, #0f766e)',
      border: '1px solid color-mix(in srgb, var(--accent, #0f766e) 35%, transparent)',
    };
  }
  if (status === 'extra-credit') {
    return {
      display: 'inline-flex',
      alignItems: 'center',
      padding: '0.2rem 0.6rem',
      borderRadius: '999px',
      fontSize: '0.85rem',
      fontWeight: 600,
      background: 'color-mix(in srgb, var(--danger, #dc2626) 14%, transparent)',
      color: 'var(--danger, #dc2626)',
      border: '1px solid color-mix(in srgb, var(--danger, #dc2626) 35%, transparent)',
    };
  }
  return {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '0.2rem 0.6rem',
    borderRadius: '999px',
    fontSize: '0.85rem',
    fontWeight: 600,
    background: 'color-mix(in srgb, var(--ink, #1e293b) 10%, transparent)',
    color: 'var(--ink, #1e293b)',
    border: '1px solid var(--line, #cbd5e1)',
  };
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<CalcMode>('final-needed');
  const [finalForm, setFinalForm] = useState<FinalForm>(buildInitialFinalForm);
  const [rows, setRows] = useState<WeightedRowForm[]>(() => buildInitialWeightedRows(ui));
  const [customScore, setCustomScore] = useState<string>(String(DEFAULT_CUSTOM_REMAINING_SCORE));
  const [nextRowSeq, setNextRowSeq] = useState<number>(DEFAULT_WEIGHTED_ROWS.length + 1);
  const [sentNotice, setSentNotice] = useState<boolean>(false);
  const finalErrorId = useId();
  const weightedErrorId = useId();

  const fmtPct = (value: number) =>
    `${formatNumber(lang, value, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}%`;

  const fmtPts = (value: number) =>
    formatNumber(lang, value, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const fmtPlain = (value: number) => formatNumber(lang, value, { maximumFractionDigits: 4 });

  const finalResult = calculateFinalNeeded({
    currentGrade: parseField(finalForm.currentGrade),
    targetGrade: parseField(finalForm.targetGrade),
    finalWeight: parseField(finalForm.finalWeight),
  });

  const weightedResult = calculateWeightedGrade({
    rows: rows.map((row) => ({
      id: row.id,
      name: row.name,
      score: parseField(row.score),
      weight: parseField(row.weight),
    })),
    customRemainingScore: parseField(customScore),
  });

  const finalError = finalResult.ok ? null : finalResult.error;
  const weightedError = weightedResult.ok ? null : weightedResult.error;
  // Marks the field that caused the error and links it to the message.
  const invalidProps = (invalid: boolean, errorId: string) =>
    invalid ? { 'aria-invalid': true, 'aria-describedby': errorId } : {};
  const isBadScore = (value: number) =>
    !Number.isFinite(value) || value < MIN_SCORE || value > MAX_SCORE;
  const isBadWeight = (value: number) =>
    !Number.isFinite(value) || value < MIN_WEIGHT || value > MAX_WEIGHT;

  const updateFinalField = (field: keyof FinalForm) => (value: string) => {
    setSentNotice(false);
    setFinalForm((prev) => ({ ...prev, [field]: value }));
  };

  const resetFinal = () => {
    setSentNotice(false);
    setFinalForm(buildInitialFinalForm());
  };

  const updateRow = (id: string, field: 'name' | 'score' | 'weight', value: string) => {
    setRows((prev) => prev.map((row) => (row.id === id ? { ...row, [field]: value } : row)));
  };

  const addRow = () => {
    if (rows.length >= MAX_ROWS) return;
    setRows((prev) => [
      ...prev,
      {
        id: `row-${nextRowSeq}`,
        name: `${ui.newRowPrefix} ${nextRowSeq}`,
        score: '90',
        weight: '10',
      },
    ]);
    setNextRowSeq((prev) => prev + 1);
  };

  const removeRow = (id: string) => {
    setRows((prev) => prev.filter((row) => row.id !== id));
  };

  const resetWeighted = () => {
    setRows(buildInitialWeightedRows(ui));
    setCustomScore(String(DEFAULT_CUSTOM_REMAINING_SCORE));
    setNextRowSeq(DEFAULT_WEIGHTED_ROWS.length + 1);
  };

  const sendCurrentToFinal = () => {
    if (!weightedResult.ok) return;
    const carried = carryToFinal(weightedResult.value);
    setFinalForm((prev) => ({
      ...prev,
      currentGrade: carried.currentGrade,
      finalWeight: carried.finalWeight ?? prev.finalWeight,
    }));
    setSentNotice(true);
    setMode('final-needed');
  };

  const finalCopyText = finalResult.ok
    ? buildFinalNeededSummary(
        finalResult.value,
        {
          current: ui.currentGradeLabel,
          target: ui.targetGradeLabel,
          finalWeight: ui.finalWeightLabel,
          required: ui.requiredScoreLabel,
          minPossible: ui.minPossibleLabel,
          maxPossible: ui.maxPossibleLabel,
          statusText: ui[STATUS_LABEL_KEYS[finalResult.value.status]],
        },
        fmtPlain,
      )
    : '';

  const weightedCopyText = weightedResult.ok
    ? buildWeightedSummary(
        weightedResult.value,
        {
          currentAvg: ui.currentAverageLabel,
          totalWeight: ui.totalWeightLabel,
          remainingWeight: ui.remainingWeightLabel,
          ifZero: ui.projIfZero,
          ifHundred: ui.projIfHundred,
          ifCustom: ui.projIfCustom,
        },
        fmtPlain,
      )
    : '';

  const gaugeWidth = finalResult.ok ? clampPct(finalResult.value.requiredFinal) : 0;

  return (
    <div className="stack">
      <div className="actions" role="group" aria-label={ui.modeLabel}>
        {MODE_ORDER.map((modeKey) => (
          <button
            key={modeKey}
            type="button"
            className={mode === modeKey ? 'btn primary' : 'btn'}
            aria-pressed={mode === modeKey}
            onClick={() => setMode(modeKey)}
          >
            {ui[MODE_LABEL_KEYS[modeKey]]}
          </button>
        ))}
      </div>

      {mode === 'final-needed' && (
        <div className="stack">
          {sentNotice && (
            <p className="meta" aria-live="polite">
              {ui.sentToFinalNotice}
            </p>
          )}

          <div className="split">
            <div className="stack">
              <h2>{ui.inputsHeading}</h2>

              <div className="pair">
                <label>
                  {ui.currentGradeLabel}
                  <input
                    type="number"
                    min={MIN_SCORE}
                    max={MAX_SCORE}
                    step="any"
                    value={finalForm.currentGrade}
                    {...invalidProps(finalError === 'invalidCurrentGrade', finalErrorId)}
                    onChange={(e) => updateFinalField('currentGrade')(e.target.value)}
                  />
                </label>

                <label>
                  {ui.targetGradeLabel}
                  <input
                    type="number"
                    min={MIN_SCORE}
                    max={MAX_SCORE}
                    step="any"
                    value={finalForm.targetGrade}
                    {...invalidProps(finalError === 'invalidTargetGrade', finalErrorId)}
                    onChange={(e) => updateFinalField('targetGrade')(e.target.value)}
                  />
                </label>
              </div>

              <label>
                {ui.finalWeightLabel}
                <input
                  type="number"
                  min={0.01}
                  max={MAX_WEIGHT}
                  step="any"
                  value={finalForm.finalWeight}
                  {...invalidProps(
                    finalError === 'invalidFinalWeight' || finalError === 'finalWeightOutOfRange',
                    finalErrorId,
                  )}
                  onChange={(e) => updateFinalField('finalWeight')(e.target.value)}
                />
              </label>

              <div className="stack">
                <span className="meta">{ui.quickTargetsLabel}</span>
                <div className="actions" role="group" aria-label={ui.quickTargetsLabel}>
                  {TARGET_PRESETS.map((preset) => {
                    const isActive =
                      Number(finalForm.targetGrade) === preset.grade &&
                      finalForm.targetGrade.trim() !== '';
                    return (
                      <button
                        key={preset.key}
                        type="button"
                        className={isActive ? 'btn primary' : 'btn'}
                        aria-pressed={isActive}
                        onClick={() => updateFinalField('targetGrade')(String(preset.grade))}
                      >
                        {ui[PRESET_LABEL_KEYS[preset.key]]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="actions">
                <button type="button" className="btn" onClick={resetFinal}>
                  {ui.resetDefaults}
                </button>
              </div>
            </div>

            <div className="panel stack">
              <div className="row">
                <h2>{ui.resultsHeading}</h2>
                {finalResult.ok && (
                  <span style={statusBadgeStyle(finalResult.value.status)}>
                    {ui[STATUS_LABEL_KEYS[finalResult.value.status]]}
                  </span>
                )}
              </div>

              {!finalResult.ok ? (
                <p id={finalErrorId} role="alert">
                  {ui[FINAL_ERROR_KEYS[finalResult.error]]}
                </p>
              ) : (
                <div className="stack" aria-live="polite">
                  <div className="stack">
                    <span className="meta">{ui.requiredScoreLabel}</span>
                    <span className="stat" dir="ltr">
                      {fmtPct(finalResult.value.requiredFinal)}
                    </span>
                    <p className="meta">{ui[STATUS_NOTE_KEYS[finalResult.value.status]]}</p>
                  </div>

                  {finalResult.value.status === 'extra-credit' && (
                    <div className="row">
                      <span className="meta">{ui.extraCreditByLabel}</span>
                      <strong dir="ltr">+{fmtPct(finalResult.value.extraCreditNeeded)}</strong>
                    </div>
                  )}

                  <div className="stack">
                    <div className="row">
                      <span className="meta">{ui.gaugeStart}</span>
                      <span className="meta">{ui.gaugeEnd}</span>
                    </div>
                    <div
                      role="img"
                      aria-label={ui.gaugeLabel}
                      style={{
                        width: '100%',
                        height: '16px',
                        borderRadius: '999px',
                        overflow: 'hidden',
                        border: '1px solid var(--line, #cbd5e1)',
                        background: 'var(--bg, #f1f5f9)',
                      }}
                    >
                      <div
                        style={{
                          width: `${gaugeWidth}%`,
                          height: '100%',
                          background:
                            finalResult.value.status === 'extra-credit'
                              ? 'var(--danger, #dc2626)'
                              : 'var(--accent, #0f766e)',
                          transition: 'width 180ms ease',
                        }}
                      />
                    </div>
                  </div>

                  <div className="row">
                    <span className="meta">{ui.currentContributionLabel}</span>
                    <strong dir="ltr">{fmtPts(finalResult.value.currentContribution)}</strong>
                  </div>
                  <div className="row">
                    <span className="meta">{ui.minPossibleLabel}</span>
                    <strong dir="ltr">{fmtPct(finalResult.value.minPossibleGrade)}</strong>
                  </div>
                  <div className="row">
                    <span className="meta">{ui.maxPossibleLabel}</span>
                    <strong dir="ltr">{fmtPct(finalResult.value.maxPossibleGrade)}</strong>
                  </div>

                  <div className="stack">
                    <span className="meta">{ui.formulaLabel}</span>
                    <code className="output" dir="ltr">
                      {buildFinalNeededFormula(finalResult.value, fmtPlain)}
                    </code>
                  </div>

                  <div className="actions">
                    <Copy common={common} text={finalCopyText} />
                  </div>
                </div>
              )}
            </div>
          </div>

          {finalResult.ok && (
            <div className="panel stack">
              <h2>{ui.matrixHeading}</h2>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colLetter}</th>
                      <th>{ui.colTarget}</th>
                      <th>{ui.colRequired}</th>
                      <th>{ui.colStatus}</th>
                      <th>{ui.colAction}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {finalResult.value.matrix.map((row) => (
                      <tr key={row.key}>
                        <td>{row.letter ?? ui.gradePass}</td>
                        <td dir="ltr">{fmtPct(row.targetGrade)}</td>
                        <td dir="ltr">
                          <strong>{fmtPct(row.requiredFinal)}</strong>
                        </td>
                        <td>
                          <span style={statusBadgeStyle(row.status)}>
                            {ui[STATUS_LABEL_KEYS[row.status]]}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn"
                            aria-label={`${ui.applyTarget}: ${row.letter ?? ui.gradePass}`}
                            onClick={() => updateFinalField('targetGrade')(String(row.targetGrade))}
                          >
                            {ui.applyTarget}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {mode === 'weighted' && (
        <div className="split">
          <div className="stack">
            <h2>{ui.weightedInputsHeading}</h2>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colAssignment}</th>
                    <th>{ui.colScore}</th>
                    <th>{ui.colWeight}</th>
                    <th>{ui.colContribution}</th>
                    <th>{ui.colAction}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, idx) => {
                    const rowScore = parseField(row.score);
                    const rowWeight = parseField(row.weight);
                    const validRow =
                      Number.isFinite(rowScore) &&
                      rowScore >= MIN_SCORE &&
                      rowScore <= MAX_SCORE &&
                      Number.isFinite(rowWeight) &&
                      rowWeight >= MIN_WEIGHT &&
                      rowWeight <= MAX_WEIGHT;
                    const contribution = validRow ? (rowScore * rowWeight) / 100 : null;
                    return (
                      <tr key={row.id}>
                        <td>
                          <input
                            type="text"
                            aria-label={`${ui.colAssignment} ${idx + 1}`}
                            placeholder={ui.assignmentNamePlaceholder}
                            value={row.name}
                            onChange={(e) => updateRow(row.id, 'name', e.target.value)}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            aria-label={`${ui.colScore} ${idx + 1}`}
                            min={MIN_SCORE}
                            max={MAX_SCORE}
                            step="any"
                            value={row.score}
                            {...invalidProps(
                              weightedError === 'invalidRowScore' && isBadScore(rowScore),
                              weightedErrorId,
                            )}
                            onChange={(e) => updateRow(row.id, 'score', e.target.value)}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            aria-label={`${ui.colWeight} ${idx + 1}`}
                            min={MIN_WEIGHT}
                            max={MAX_WEIGHT}
                            step="any"
                            value={row.weight}
                            {...invalidProps(
                              (weightedError === 'invalidRowWeight' && isBadWeight(rowWeight)) ||
                                weightedError === 'zeroTotalWeight',
                              weightedErrorId,
                            )}
                            onChange={(e) => updateRow(row.id, 'weight', e.target.value)}
                          />
                        </td>
                        <td dir="ltr">{contribution === null ? '—' : fmtPts(contribution)}</td>
                        <td>
                          <button
                            type="button"
                            className="btn"
                            aria-label={`${ui.removeRow} ${idx + 1}`}
                            disabled={rows.length <= 1}
                            onClick={() => removeRow(row.id)}
                          >
                            {ui.removeRow}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <label>
              {ui.customRemainingLabel}
              <input
                type="number"
                min={MIN_SCORE}
                max={MAX_SCORE}
                step="any"
                value={customScore}
                {...invalidProps(weightedError === 'invalidCustomScore', weightedErrorId)}
                onChange={(e) => setCustomScore(e.target.value)}
              />
            </label>

            <div className="actions">
              <button
                type="button"
                className="btn primary"
                disabled={rows.length >= MAX_ROWS}
                onClick={addRow}
              >
                {ui.addRow}
              </button>
              <button type="button" className="btn" onClick={resetWeighted}>
                {ui.resetDefaults}
              </button>
            </div>
          </div>

          <div className="panel stack">
            <div className="row">
              <h2>{ui.weightedResultsHeading}</h2>
              {weightedResult.ok && (
                <span
                  style={statusBadgeStyle(
                    weightedResult.value.weightStatus === 'over'
                      ? 'extra-credit'
                      : weightedResult.value.weightStatus === 'exact'
                        ? 'guaranteed'
                        : 'achievable',
                  )}
                >
                  {weightedResult.value.weightStatus === 'over'
                    ? ui.weightStatusOver
                    : weightedResult.value.weightStatus === 'exact'
                      ? ui.weightStatusExact
                      : ui.weightStatusUnder}
                </span>
              )}
            </div>

            {!weightedResult.ok ? (
              <p id={weightedErrorId} role="alert">
                {ui[WEIGHTED_ERROR_KEYS[weightedResult.error]]}
              </p>
            ) : (
              <div className="stack" aria-live="polite">
                {weightedResult.value.weightStatus === 'over' && (
                  <p role="alert">{ui.weightOverWarning}</p>
                )}

                <div className="stack">
                  <span className="meta">{ui.currentAverageLabel}</span>
                  <span className="stat" dir="ltr">
                    {fmtPct(weightedResult.value.currentAverage)}
                  </span>
                </div>

                <div className="row">
                  <span className="meta">{ui.totalWeightLabel}</span>
                  <strong dir="ltr">{fmtPct(weightedResult.value.totalWeight)}</strong>
                </div>
                <div className="row">
                  <span className="meta">{ui.remainingWeightLabel}</span>
                  <strong dir="ltr">{fmtPct(weightedResult.value.remainingWeight)}</strong>
                </div>

                <h3>{ui.projectionsHeading}</h3>
                {weightedResult.value.projectedIfZero !== null &&
                weightedResult.value.projectedIfHundred !== null &&
                weightedResult.value.projectedIfCustom !== null ? (
                  <div className="stack">
                    <div className="row">
                      <span className="meta">{ui.projIfZero}</span>
                      <strong dir="ltr">{fmtPct(weightedResult.value.projectedIfZero)}</strong>
                    </div>
                    <div className="row">
                      <span className="meta">{ui.projIfHundred}</span>
                      <strong dir="ltr">{fmtPct(weightedResult.value.projectedIfHundred)}</strong>
                    </div>
                    <div className="row">
                      <span className="meta">{ui.projIfCustom}</span>
                      <strong dir="ltr">{fmtPct(weightedResult.value.projectedIfCustom)}</strong>
                    </div>
                  </div>
                ) : (
                  <p className="meta">{ui.noRemainingNote}</p>
                )}

                <div className="actions">
                  <button type="button" className="btn primary" onClick={sendCurrentToFinal}>
                    {ui.sendToFinalBtn}
                  </button>
                  <Copy common={common} text={weightedCopyText} />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
