import { useId, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_ORIGINAL_SERVINGS,
  DEFAULT_RECIPE,
  DEFAULT_TARGET_SERVINGS,
  MAX_INPUT_LENGTH,
  MAX_SERVINGS,
  MIN_SERVINGS,
  MULTIPLIER_PRESETS,
  formatDecimal,
  isValidServings,
  scaleRecipe,
  type FractionFormat,
  type ScaledLine,
} from './recipe';

type ScaledIngredientLine = Extract<ScaledLine, { kind: 'ingredient' }>;

function isIngredientLine(line: ScaledLine): line is ScaledIngredientLine {
  return line.kind === 'ingredient';
}

export default function App({ lang, ui, common }: AppProps) {
  const [originalInput, setOriginalInput] = useState(String(DEFAULT_ORIGINAL_SERVINGS));
  const [targetInput, setTargetInput] = useState(String(DEFAULT_TARGET_SERVINGS));
  const [recipeText, setRecipeText] = useState(DEFAULT_RECIPE);
  const [format, setFormat] = useState<FractionFormat>('ascii');
  const [showApproxGrams, setShowApproxGrams] = useState(true);

  const originalServings = originalInput.trim() === '' ? Number.NaN : Number(originalInput);
  const targetServings = targetInput.trim() === '' ? Number.NaN : Number(targetInput);
  const validOriginal = isValidServings(originalServings);
  const validTarget = isValidServings(targetServings);
  const errorId = useId();

  const result = scaleRecipe(recipeText, originalServings, targetServings, {
    format,
    showApproxGrams,
  });

  const ingredientRows = result ? result.lines.filter(isIngredientLine) : [];

  const applyMultiplier = (multiplier: number) => {
    const base = validOriginal ? originalServings : DEFAULT_ORIGINAL_SERVINGS;
    if (!validOriginal) {
      setOriginalInput(String(base));
    }
    const next = Math.min(MAX_SERVINGS, Math.max(MIN_SERVINGS, base * multiplier));
    setTargetInput(formatDecimal(next, 2));
  };

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.inputHeading}</h2>
        <div className="pair">
          <label>
            {ui.originalServingsLabel}
            <input
              type="number"
              min={MIN_SERVINGS}
              max={MAX_SERVINGS}
              step="any"
              value={originalInput}
              aria-invalid={!validOriginal}
              aria-describedby={validOriginal ? undefined : errorId}
              onChange={(e) => setOriginalInput(e.target.value)}
            />
          </label>
          <label>
            {ui.targetServingsLabel}
            <input
              type="number"
              min={MIN_SERVINGS}
              max={MAX_SERVINGS}
              step="any"
              value={targetInput}
              aria-invalid={!validTarget}
              aria-describedby={validTarget ? undefined : errorId}
              onChange={(e) => setTargetInput(e.target.value)}
            />
          </label>
        </div>

        <div className="actions" role="group" aria-label={ui.quickMultipliersLabel}>
          {MULTIPLIER_PRESETS.map((preset) => {
            const active =
              result !== null && Math.abs(result.factor - preset) < 1e-4;
            return (
              <button
                key={preset}
                type="button"
                className="btn"
                aria-pressed={active}
                onClick={() => applyMultiplier(preset)}
              >
                {`${formatNumber(lang, preset, { maximumFractionDigits: 1 })}×`}
              </button>
            );
          })}
        </div>

        {(!validOriginal || !validTarget) && (
          <p id={errorId} role="alert">
            {ui.errorServings}
          </p>
        )}

        <label>
          {ui.formatLabel}
          <select
            value={format}
            onChange={(e) => setFormat(e.target.value as FractionFormat)}
          >
            <option value="ascii">{ui.formatAscii}</option>
            <option value="unicode">{ui.formatUnicode}</option>
            <option value="decimal">{ui.formatDecimal}</option>
          </select>
        </label>

        <label className="check">
          <input
            type="checkbox"
            checked={showApproxGrams}
            onChange={(e) => setShowApproxGrams(e.target.checked)}
          />
          {ui.showApproxGramsLabel}
        </label>

        <label>
          {ui.recipeLabel}
          <textarea
            rows={8}
            maxLength={MAX_INPUT_LENGTH}
            placeholder={ui.recipePlaceholder}
            value={recipeText}
            onChange={(e) => setRecipeText(e.target.value)}
          />
        </label>

        <div className="actions">
          <button
            type="button"
            className="btn"
            onClick={() => {
              setOriginalInput(String(DEFAULT_ORIGINAL_SERVINGS));
              setTargetInput(String(DEFAULT_TARGET_SERVINGS));
              setRecipeText(DEFAULT_RECIPE);
            }}
          >
            {ui.loadSampleButton}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => setRecipeText('')}
          >
            {ui.clearButton}
          </button>
        </div>

        <p className="meta">{ui.gramsNote}</p>
      </div>

      <div className="panel stack">
        <h2>{ui.outputHeading}</h2>
        {result && (
          <>
            <div className="pair" aria-live="polite">
              <div>
                <div className="meta">{ui.multiplierLabel}</div>
                <span className="stat">
                  {`${formatNumber(lang, result.factor, { maximumFractionDigits: 2 })}×`}
                </span>
              </div>
              <div>
                <div className="meta">{ui.parsedIngredientsLabel}</div>
                <span className="stat">
                  {formatNumber(lang, result.ingredientCount, { maximumFractionDigits: 0 })}
                </span>
              </div>
            </div>

            {recipeText.trim() === '' ? (
              <p className="meta">{ui.emptyState}</p>
            ) : (
              <>
                <pre className="output" dir="ltr">
                  {result.outputText}
                </pre>

                <div className="actions">
                  <Download
                    common={common}
                    text={result.outputText}
                    name="scaled-recipe.txt"
                  />
                  <Copy common={common} text={result.outputText} />
                </div>

                {ingredientRows.length > 0 && (
                  <>
                    <h3>{ui.tableHeading}</h3>
                    <div className="table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>{ui.colOriginal}</th>
                            <th>{ui.colScaled}</th>
                            {showApproxGrams && <th>{ui.colApproxGrams}</th>}
                            <th>{ui.colIngredient}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {ingredientRows.map((row, index) => (
                            <tr key={`${index}-${row.raw}`}>
                              <td dir="ltr">{row.originalQtyText}</td>
                              <td dir="ltr">
                                {row.scaledUnitText
                                  ? `${row.scaledQtyText} ${row.scaledUnitText}`
                                  : row.scaledQtyText}
                              </td>
                              {showApproxGrams && (
                                <td dir="ltr">
                                  {row.approxGramsText || ui.notAvailable}
                                </td>
                              )}
                              <td>{row.ingredient || ui.notAvailable}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
