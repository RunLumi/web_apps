import { useMemo, useState } from 'react';
import { IconRestore } from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  BAYES_PRESETS,
  DEFAULT_FALSE_POSITIVE_PERCENT,
  DEFAULT_MODE,
  DEFAULT_POPULATION,
  DEFAULT_PRIOR_PERCENT,
  DEFAULT_SENSITIVITY_PERCENT,
  MAX_POPULATION,
  MIN_POPULATION,
  calculateBayes,
  convertInputValue,
  formatCount,
  formatInputNumber,
  formatPercent,
  formatProbability,
  formatRatio,
  parseAndValidateInputs,
  type BayesResult,
  type BayesValidationErrorCode,
  type BayesValidationField,
  type InputMode,
} from './bayes';

function getErrorMessage(
  ui: Record<string, string>,
  field: BayesValidationField,
  code: BayesValidationErrorCode,
): string {
  if (code === 'zero_evidence') {
    return ui.errZeroEvidence;
  }

  let fieldLabel: string;
  switch (field) {
    case 'prior':
      fieldLabel = ui.errFieldPrior;
      break;
    case 'sensitivity':
      fieldLabel = ui.errFieldSensitivity;
      break;
    case 'falsePositiveRate':
      fieldLabel = ui.errFieldFalsePositive;
      break;
    case 'population':
      fieldLabel = ui.errFieldPopulation;
      break;
    case 'evidence':
      fieldLabel = ui.errFieldEvidence;
      break;
  }

  let detail: string;
  switch (code) {
    case 'empty':
      detail = ui.errEmpty;
      break;
    case 'invalid_number':
      detail = ui.errInvalidNumber;
      break;
    case 'out_of_range_percent':
      detail = ui.errRangePercent;
      break;
    case 'out_of_range_probability':
      detail = ui.errRangeProbability;
      break;
    case 'not_integer':
      detail = ui.errNotInteger;
      break;
    case 'population_out_of_range':
      detail = ui.errPopulationRange;
      break;
  }
  return `${fieldLabel} ${detail}`;
}

function BayesAreaDiagram({
  result,
  ui,
}: {
  result: BayesResult;
  ui: Record<string, string>;
}) {
  const width = 380;
  const padX = 16;
  const chartW = width - padX * 2;
  const boxY = 24;
  const boxH = 122;
  const gap = 2;

  const isScaled =
    (result.prior > 0 && result.prior < 0.16) ||
    (result.prior < 1 && result.prior > 0.84);

  const visualPrior =
    result.prior === 0
      ? 0
      : result.prior === 1
        ? 1
        : Math.min(0.84, Math.max(0.16, result.prior));

  const hW = Math.max(0, visualPrior * chartW - (visualPrior > 0 && visualPrior < 1 ? gap / 2 : 0));
  const nhX = visualPrior === 0 ? padX : padX + hW + (visualPrior < 1 ? gap : 0);
  const nhW = Math.max(0, padX + chartW - nhX);

  const tpH = result.sensitivity * boxH;
  const fnH = boxH - tpH;
  const fpH = result.falsePositiveRate * boxH;
  const tnH = boxH - fpH;

  const barY = 186;
  const barH = 30;
  const posTpW = result.posterior * chartW;
  const posFpW = Math.max(0, chartW - posTpW);

  const freq = result.frequencies;

  return (
    <div className="stack" style={{ gap: '0.5rem' }}>
      <svg
        role="img"
        aria-label={ui.diagramAriaLabel}
        viewBox="0 0 380 232"
        style={{ display: 'block', width: '100%', maxWidth: '34rem', height: 'auto' }}
      >
        {hW > 24 && (
          <text
            x={padX + hW / 2}
            y={15}
            textAnchor="middle"
            fontSize="11"
            fontWeight="600"
            fill="currentColor"
          >
            {ui.symH} ({formatPercent(result.prior, result.prior < 0.01 ? 2 : 1)})
          </text>
        )}
        {nhW > 24 && (
          <text
            x={nhX + nhW / 2}
            y={15}
            textAnchor="middle"
            fontSize="11"
            fontWeight="600"
            fill="currentColor"
          >
            {ui.symNotH} ({formatPercent(result.notPrior, result.notPrior < 0.01 ? 2 : 1)})
          </text>
        )}

        {hW > 0 && tpH > 0 && (
          <rect
            x={padX}
            y={boxY}
            width={hW}
            height={tpH}
            rx="3"
            fill="#0f766e"
          />
        )}
        {hW > 0 && fnH > 0 && (
          <rect
            x={padX}
            y={boxY + tpH + (tpH > 0 ? 1 : 0)}
            width={hW}
            height={Math.max(0, fnH - (tpH > 0 ? 1 : 0))}
            rx="3"
            fill="#0f766e"
            fillOpacity="0.24"
          />
        )}
        {nhW > 0 && fpH > 0 && (
          <rect
            x={nhX}
            y={boxY}
            width={nhW}
            height={fpH}
            rx="3"
            fill="#d97706"
          />
        )}
        {nhW > 0 && tnH > 0 && (
          <rect
            x={nhX}
            y={boxY + fpH + (fpH > 0 ? 1 : 0)}
            width={nhW}
            height={Math.max(0, tnH - (fpH > 0 ? 1 : 0))}
            rx="3"
            fill="#64748b"
            fillOpacity="0.32"
          />
        )}

        {hW > 36 && tpH > 34 && (
          <>
            <text
              x={padX + hW / 2}
              y={boxY + tpH / 2 - 4}
              textAnchor="middle"
              fontSize="11"
              fontWeight="700"
              fill="#ffffff"
            >
              {ui.abbrTp}
            </text>
            <text
              x={padX + hW / 2}
              y={boxY + tpH / 2 + 11}
              textAnchor="middle"
              fontSize="10"
              fill="#ffffff"
            >
              {formatCount(freq.tp)}
            </text>
          </>
        )}
        {hW > 36 && fnH > 30 && (
          <>
            <text
              x={padX + hW / 2}
              y={boxY + tpH + fnH / 2 - 3}
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fill="currentColor"
            >
              {ui.abbrFn}
            </text>
            <text
              x={padX + hW / 2}
              y={boxY + tpH + fnH / 2 + 10}
              textAnchor="middle"
              fontSize="10"
              fill="currentColor"
            >
              {formatCount(freq.fn)}
            </text>
          </>
        )}
        {nhW > 42 && fpH > 18 && (
          <text
            x={nhX + nhW / 2}
            y={boxY + fpH / 2 + 4}
            textAnchor="middle"
            fontSize="10"
            fontWeight="700"
            fill="#ffffff"
          >
            {ui.abbrFp}: {formatCount(freq.fp)}
          </text>
        )}
        {nhW > 46 && tnH > 36 && (
          <>
            <text
              x={nhX + nhW / 2}
              y={boxY + fpH + tnH / 2 - 4}
              textAnchor="middle"
              fontSize="12"
              fontWeight="700"
              fill="currentColor"
            >
              {ui.abbrTn}
            </text>
            <text
              x={nhX + nhW / 2}
              y={boxY + fpH + tnH / 2 + 12}
              textAnchor="middle"
              fontSize="11"
              fill="currentColor"
            >
              {formatCount(freq.tn)}
            </text>
          </>
        )}

        <text
          x={padX}
          y={176}
          fontSize="11"
          fontWeight="600"
          fill="currentColor"
        >
          {ui.diagramPositiveBarTitle} ({formatCount(freq.totalPositive)})
        </text>

        {posTpW > 0 && (
          <rect
            x={padX}
            y={barY}
            width={posTpW}
            height={barH}
            rx="3"
            fill="#0f766e"
          />
        )}
        {posFpW > 0 && (
          <rect
            x={padX + posTpW + (posTpW > 0 ? 1 : 0)}
            y={barY}
            width={Math.max(0, posFpW - (posTpW > 0 ? 1 : 0))}
            height={barH}
            rx="3"
            fill="#d97706"
          />
        )}

        {posTpW >= 54 && (
          <text
            x={padX + posTpW / 2}
            y={barY + 19}
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fill="#ffffff"
          >
            {formatPercent(result.posterior)}
          </text>
        )}
        {posFpW >= 54 && (
          <text
            x={padX + posTpW + posFpW / 2}
            y={barY + 19}
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fill="#ffffff"
          >
            {formatPercent(result.falseDiscoveryRate)}
          </text>
        )}
      </svg>

      <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
        <span className="meta row" style={{ gap: '0.35rem' }}>
          <span
            aria-hidden
            style={{
              display: 'inline-block',
              width: '0.75rem',
              height: '0.75rem',
              borderRadius: '2px',
              background: '#0f766e',
            }}
          />
          {ui.legendTp}: {formatCount(freq.tp)}
        </span>
        <span className="meta row" style={{ gap: '0.35rem' }}>
          <span
            aria-hidden
            style={{
              display: 'inline-block',
              width: '0.75rem',
              height: '0.75rem',
              borderRadius: '2px',
              background: '#d97706',
            }}
          />
          {ui.legendFp}: {formatCount(freq.fp)}
        </span>
        <span className="meta row" style={{ gap: '0.35rem' }}>
          <span
            aria-hidden
            style={{
              display: 'inline-block',
              width: '0.75rem',
              height: '0.75rem',
              borderRadius: '2px',
              background: 'rgba(15, 118, 110, 0.24)',
              border: '1px solid rgba(15, 118, 110, 0.45)',
            }}
          />
          {ui.legendFn}: {formatCount(freq.fn)}
        </span>
        <span className="meta row" style={{ gap: '0.35rem' }}>
          <span
            aria-hidden
            style={{
              display: 'inline-block',
              width: '0.75rem',
              height: '0.75rem',
              borderRadius: '2px',
              background: 'rgba(100, 116, 139, 0.32)',
              border: '1px solid rgba(100, 116, 139, 0.5)',
            }}
          />
          {ui.legendTn}: {formatCount(freq.tn)}
        </span>
      </div>

      {isScaled && <p className="meta" style={{ margin: 0 }}>{ui.diagramScaledNote}</p>}
    </div>
  );
}

export default function App({ ui, common }: AppProps) {
  const [mode, setMode] = useState<InputMode>(DEFAULT_MODE);
  const [priorInput, setPriorInput] = useState(String(DEFAULT_PRIOR_PERCENT));
  const [sensitivityInput, setSensitivityInput] = useState(String(DEFAULT_SENSITIVITY_PERCENT));
  const [fprInput, setFprInput] = useState(String(DEFAULT_FALSE_POSITIVE_PERCENT));
  const [populationInput, setPopulationInput] = useState(String(DEFAULT_POPULATION));

  const calculation = useMemo(() => {
    const parsed = parseAndValidateInputs(
      priorInput,
      sensitivityInput,
      fprInput,
      populationInput,
      mode,
    );
    if (!parsed.ok) return parsed;
    return calculateBayes(parsed.value);
  }, [priorInput, sensitivityInput, fprInput, populationInput, mode]);

  const result = calculation.ok ? calculation.value : null;

  const activePresetId = useMemo(() => {
    if (!result) return undefined;
    return BAYES_PRESETS.find((p) => {
      const samePrior = Math.abs(result.prior - p.priorPercent / 100) < 1e-9;
      const sameSens = Math.abs(result.sensitivity - p.sensitivityPercent / 100) < 1e-9;
      const sameFpr = Math.abs(result.falsePositiveRate - p.falsePositivePercent / 100) < 1e-9;
      return samePrior && sameSens && sameFpr;
    })?.id;
  }, [result]);

  function handleModeChange(nextMode: InputMode) {
    if (nextMode === mode) return;
    setPriorInput((prev) => convertInputValue(prev, mode, nextMode));
    setSensitivityInput((prev) => convertInputValue(prev, mode, nextMode));
    setFprInput((prev) => convertInputValue(prev, mode, nextMode));
    setMode(nextMode);
  }

  function handlePreset(presetId: (typeof BAYES_PRESETS)[number]['id']) {
    const preset = BAYES_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    if (mode === 'percent') {
      setPriorInput(String(preset.priorPercent));
      setSensitivityInput(String(preset.sensitivityPercent));
      setFprInput(String(preset.falsePositivePercent));
    } else {
      setPriorInput(formatInputNumber(preset.priorPercent / 100, 6));
      setSensitivityInput(formatInputNumber(preset.sensitivityPercent / 100, 6));
      setFprInput(formatInputNumber(preset.falsePositivePercent / 100, 6));
    }
    setPopulationInput(String(preset.population));
  }

  function handleReset() {
    setMode(DEFAULT_MODE);
    setPriorInput(String(DEFAULT_PRIOR_PERCENT));
    setSensitivityInput(String(DEFAULT_SENSITIVITY_PERCENT));
    setFprInput(String(DEFAULT_FALSE_POSITIVE_PERCENT));
    setPopulationInput(String(DEFAULT_POPULATION));
  }

  const summaryText = useMemo(() => {
    if (!result) return '';
    const freq = result.frequencies;
    return [
      `${ui.statPosteriorLabel}: ${formatPercent(result.posterior)} (${formatProbability(result.posterior)})`,
      `${ui.statEvidenceLabel}: ${formatPercent(result.evidencePositive)} (${formatProbability(result.evidencePositive)})`,
      `${ui.statNpvLabel}: ${formatPercent(result.npv)}`,
      `${ui.statLrPosLabel}: ${formatRatio(result.lrPositive)}`,
      `${ui.statLrNegLabel}: ${formatRatio(result.lrNegative)}`,
      `${ui.inputPriorLabel}: ${formatPercent(result.prior)}`,
      `${ui.inputSensitivityLabel}: ${formatPercent(result.sensitivity)}`,
      `${ui.inputFalsePositiveLabel}: ${formatPercent(result.falsePositiveRate)}`,
      `${ui.tableHeading} (${formatCount(freq.population)}): ${ui.abbrTp}=${formatCount(freq.tp)}, ${ui.abbrFn}=${formatCount(freq.fn)}, ${ui.abbrFp}=${formatCount(freq.fp)}, ${ui.abbrTn}=${formatCount(freq.tn)}`,
    ].join('\n');
  }, [result, ui]);

  const unitSuffix = mode === 'percent' ? '%' : '0–1';

  return (
    <div className="stack" style={{ gap: '1.25rem' }}>
      <div className="panel stack">
        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}
        >
          <span className="meta">{ui.modeLabel}</span>
          <div className="actions" role="group" aria-label={ui.modeLabel}>
            <button
              type="button"
              className={mode === 'percent' ? 'btn primary' : 'btn'}
              aria-pressed={mode === 'percent'}
              onClick={() => handleModeChange('percent')}
            >
              {ui.modePercent}
            </button>
            <button
              type="button"
              className={mode === 'probability' ? 'btn primary' : 'btn'}
              aria-pressed={mode === 'probability'}
              onClick={() => handleModeChange('probability')}
            >
              {ui.modeProbability}
            </button>
          </div>
        </div>

        <div className="pair">
          <label>
            {ui.inputPriorLabel}
            <input
              type="text"
              inputMode="decimal"
              dir="ltr"
              value={priorInput}
              placeholder={mode === 'percent' ? ui.placeholderPriorPct : ui.placeholderPriorProb}
              onChange={(e) => setPriorInput(e.target.value)}
            />
            <span className="meta" dir="ltr">
              P(H) · {unitSuffix}
            </span>
          </label>
          <label>
            {ui.inputSensitivityLabel}
            <input
              type="text"
              inputMode="decimal"
              dir="ltr"
              value={sensitivityInput}
              placeholder={mode === 'percent' ? ui.placeholderSensPct : ui.placeholderSensProb}
              onChange={(e) => setSensitivityInput(e.target.value)}
            />
            <span className="meta" dir="ltr">
              P(E|H) · {unitSuffix}
            </span>
          </label>
        </div>

        <div className="pair">
          <label>
            {ui.inputFalsePositiveLabel}
            <input
              type="text"
              inputMode="decimal"
              dir="ltr"
              value={fprInput}
              placeholder={mode === 'percent' ? ui.placeholderFprPct : ui.placeholderFprProb}
              onChange={(e) => setFprInput(e.target.value)}
            />
            <span className="meta" dir="ltr">
              P(E|¬H) · {unitSuffix}
            </span>
          </label>
          <label>
            {ui.inputPopulationLabel}
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              value={populationInput}
              placeholder={ui.placeholderPopulation}
              onChange={(e) => setPopulationInput(e.target.value)}
            />
            <span className="meta" dir="ltr">
              {formatCount(MIN_POPULATION)}–{formatCount(MAX_POPULATION)}
            </span>
          </label>
        </div>

        {!calculation.ok && (
          <p role="alert">{getErrorMessage(ui, calculation.field, calculation.error)}</p>
        )}

        <div className="stack" style={{ gap: '0.5rem' }}>
          <span className="meta">{ui.presetsHeading}</span>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            {BAYES_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={activePresetId === preset.id ? 'btn primary' : 'btn'}
                onClick={() => handlePreset(preset.id)}
              >
                {ui[preset.labelKey]}
                <span className="meta" dir="ltr" style={{ opacity: 0.85 }}>
                  {' '}
                  ({preset.priorPercent}%, {preset.sensitivityPercent}%, {preset.falsePositivePercent}%)
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="actions" style={{ flexWrap: 'wrap' }}>
          {result && (
            <Copy common={common} text={summaryText}>
              {ui.copySummary}
            </Copy>
          )}
          <button type="button" className="btn" onClick={handleReset}>
            <IconRestore size={18} aria-hidden />
            {common.reset}
          </button>
        </div>
      </div>

      {result && (
        <>
          <div className="split">
            <div className="panel stack" style={{ gap: '0.75rem' }}>
              <div className="stat">
                <span className="meta">{ui.statPosteriorLabel}</span>
                <strong dir="ltr" style={{ fontSize: '1.75rem' }}>
                  {formatPercent(result.posterior)}
                </strong>
                <span className="meta" dir="ltr">
                  P(H|E) = {formatProbability(result.posterior)} · {ui.statFdrLabel}:{' '}
                  {formatPercent(result.falseDiscoveryRate)}
                </span>
              </div>

              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.statEvidenceLabel}</span>
                  <strong dir="ltr">{formatPercent(result.evidencePositive)}</strong>
                  <span className="meta" dir="ltr">
                    {formatProbability(result.evidencePositive)}
                  </span>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statNpvLabel}</span>
                  <strong dir="ltr">
                    {result.npv === null ? ui.undefinedValue : formatPercent(result.npv)}
                  </strong>
                  <span className="meta" dir="ltr">
                    {result.npv === null ? 'P(¬E) = 0' : formatProbability(result.npv)}
                  </span>
                </div>
              </div>

              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.statLrPosLabel}</span>
                  <strong dir="ltr">
                    {result.lrPositive === null
                      ? ui.undefinedValue
                      : formatRatio(result.lrPositive)}
                  </strong>
                  <span className="meta" dir="ltr">
                    P(E|H) / P(E|¬H)
                  </span>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statLrNegLabel}</span>
                  <strong dir="ltr">
                    {result.lrNegative === null
                      ? ui.undefinedValue
                      : formatRatio(result.lrNegative)}
                  </strong>
                  <span className="meta" dir="ltr">
                    P(¬E|H) / P(¬E|¬H)
                  </span>
                </div>
              </div>

              <p className="meta" style={{ margin: 0 }}>
                {ui.statPriorOddsLabel}:{' '}
                <strong dir="ltr">{formatRatio(result.priorOdds)}</strong>
                {' · '}
                {ui.statPosteriorOddsLabel}:{' '}
                <strong dir="ltr">{formatRatio(result.posteriorOdds)}</strong>
              </p>
            </div>

            <div className="panel stack" style={{ gap: '0.75rem' }}>
              <strong>{ui.diagramHeading}</strong>
              <BayesAreaDiagram result={result} ui={ui} />
            </div>
          </div>

          <div className="panel stack">
            <div
              className="row"
              style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}
            >
              <strong>{ui.tableHeading}</strong>
              <span className="meta" dir="ltr">
                N = {formatCount(result.frequencies.population)}
              </span>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colOutcome}</th>
                    <th>{ui.colHypothesisTrue}</th>
                    <th>{ui.colHypothesisFalse}</th>
                    <th>{ui.colTotal}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th>{ui.rowEvidencePositive}</th>
                    <td dir="ltr">
                      <strong>{formatCount(result.frequencies.tp)}</strong> ({ui.abbrTp})
                    </td>
                    <td dir="ltr">
                      <strong>{formatCount(result.frequencies.fp)}</strong> ({ui.abbrFp})
                    </td>
                    <td dir="ltr">
                      <strong>{formatCount(result.frequencies.totalPositive)}</strong>
                    </td>
                  </tr>
                  <tr>
                    <th>{ui.rowEvidenceNegative}</th>
                    <td dir="ltr">
                      <strong>{formatCount(result.frequencies.fn)}</strong> ({ui.abbrFn})
                    </td>
                    <td dir="ltr">
                      <strong>{formatCount(result.frequencies.tn)}</strong> ({ui.abbrTn})
                    </td>
                    <td dir="ltr">
                      <strong>{formatCount(result.frequencies.totalNegative)}</strong>
                    </td>
                  </tr>
                  <tr>
                    <th>{ui.colTotal}</th>
                    <td dir="ltr">
                      <strong>{formatCount(result.frequencies.totalHypothesis)}</strong>
                    </td>
                    <td dir="ltr">
                      <strong>{formatCount(result.frequencies.totalNotHypothesis)}</strong>
                    </td>
                    <td dir="ltr">
                      <strong>{formatCount(result.frequencies.population)}</strong>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="meta" style={{ margin: 0 }}>
              {ui.naturalFreqTakeaway}:{' '}
              <strong dir="ltr">
                {formatCount(result.frequencies.tp)} / {formatCount(result.frequencies.totalPositive)} ={' '}
                {formatPercent(result.posterior)}
              </strong>
            </p>
          </div>

          <div className="panel stack" style={{ gap: '0.6rem' }}>
            <strong>{ui.formulaHeading}</strong>
            <div className="stack" style={{ gap: '0.3rem' }}>
              <span className="meta">{ui.stepTotalEvidence}</span>
              <code className="output" dir="ltr" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                {`P(E) = P(E|H)·P(H) + P(E|¬H)·P(¬H)\n`}
                {`P(E) = (${formatProbability(result.sensitivity)} × ${formatProbability(result.prior)}) + (${formatProbability(result.falsePositiveRate)} × ${formatProbability(result.notPrior)})\n`}
                {`P(E) = ${formatProbability(result.jointTruePositive)} + ${formatProbability(result.jointFalsePositive)} = ${formatProbability(result.evidencePositive)} (${formatPercent(result.evidencePositive)})`}
              </code>
            </div>
            <div className="stack" style={{ gap: '0.3rem' }}>
              <span className="meta">{ui.stepBayesUpdate}</span>
              <code className="output" dir="ltr" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                {`P(H|E) = [P(E|H)·P(H)] / P(E)\n`}
                {`P(H|E) = ${formatProbability(result.jointTruePositive)} / ${formatProbability(result.evidencePositive)} = ${formatProbability(result.posterior)} (${formatPercent(result.posterior)})`}
              </code>
            </div>
          </div>

          <p className="meta" style={{ margin: 0 }}>
            {ui.disclaimerNote}
          </p>
        </>
      )}
    </div>
  );
}
