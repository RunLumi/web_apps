import { useState } from 'react';
import { Copy, Range } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_INPUT,
  LEVAIN_RATIOS,
  LIMITS,
  PRESETS,
  calculateSourdough,
  formatBlendSum,
  formatRecipeSummary,
  type CalcMode,
  type LevainRatioId,
  type SourdoughErrorCode,
  type SourdoughPreset,
} from './sourdough';

function parseNum(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function getErrorText(
  ui: Record<string, string>,
  error: SourdoughErrorCode,
  blendSum: number | undefined,
  fmt: (n: number, maxFractionDigits?: number) => string,
): string {
  switch (error) {
    case 'invalid_loaves':
      return ui.errorInvalidLoaves;
    case 'invalid_flour':
      return ui.errorInvalidFlour;
    case 'invalid_dough_weight':
      return ui.errorInvalidDoughWeight;
    case 'invalid_hydration':
      return ui.errorInvalidHydration;
    case 'invalid_inoculation':
      return ui.errorInvalidInoculation;
    case 'invalid_starter_hydration':
      return ui.errorInvalidStarterHydration;
    case 'invalid_salt':
      return ui.errorInvalidSalt;
    case 'invalid_blend_value':
      return ui.errorInvalidBlendValue;
    case 'blend_sum':
      return `${ui.errorBlendSum} ${formatBlendSum(blendSum ?? 0, fmt)}`;
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<CalcMode>(DEFAULT_INPUT.mode);
  const [activePreset, setActivePreset] = useState<string | null>(null);
  const [loaves, setLoaves] = useState(String(DEFAULT_INPUT.loaves));
  const [totalFlourPerLoaf, setTotalFlourPerLoaf] = useState(String(DEFAULT_INPUT.totalFlourPerLoaf));
  const [targetDoughPerLoaf, setTargetDoughPerLoaf] = useState(String(DEFAULT_INPUT.targetDoughPerLoaf));
  const [hydrationPct, setHydrationPct] = useState(String(DEFAULT_INPUT.hydrationPct));
  const [inoculationPct, setInoculationPct] = useState(String(DEFAULT_INPUT.inoculationPct));
  const [starterHydrationPct, setStarterHydrationPct] = useState(
    String(DEFAULT_INPUT.starterHydrationPct),
  );
  const [saltPct, setSaltPct] = useState(String(DEFAULT_INPUT.saltPct));
  const [breadFlourPct, setBreadFlourPct] = useState(
    String(DEFAULT_INPUT.flourBlend.breadFlourPct),
  );
  const [wholeWheatPct, setWholeWheatPct] = useState(
    String(DEFAULT_INPUT.flourBlend.wholeWheatPct),
  );
  const [ryePct, setRyePct] = useState(String(DEFAULT_INPUT.flourBlend.ryePct));
  const [levainRatio, setLevainRatio] = useState<LevainRatioId>(DEFAULT_INPUT.levainRatio);

  const fmt = (n: number, maxFractionDigits = 1) =>
    formatNumber(lang, n, { maximumFractionDigits: maxFractionDigits });

  const parsedBread = parseNum(breadFlourPct);
  const parsedWW = parseNum(wholeWheatPct);
  const parsedRye = parseNum(ryePct);
  const parsedHydration = parseNum(hydrationPct);
  const parsedInoculation = parseNum(inoculationPct);
  const parsedStarterHydration = parseNum(starterHydrationPct);
  const parsedSalt = parseNum(saltPct);

  const result = calculateSourdough({
    mode,
    loaves: parseNum(loaves),
    totalFlourPerLoaf: parseNum(totalFlourPerLoaf),
    targetDoughPerLoaf: parseNum(targetDoughPerLoaf),
    hydrationPct: parsedHydration,
    inoculationPct: parsedInoculation,
    starterHydrationPct: parsedStarterHydration,
    saltPct: parsedSalt,
    flourBlend: {
      breadFlourPct: parsedBread,
      wholeWheatPct: parsedWW,
      ryePct: parsedRye,
    },
    levainRatio,
  });

  const blendSumRaw =
    Number.isFinite(parsedBread) && Number.isFinite(parsedWW) && Number.isFinite(parsedRye)
      ? parsedBread + parsedWW + parsedRye
      : Number.NaN;

  const applyPreset = (preset: SourdoughPreset) => {
    setActivePreset(preset.id);
    setHydrationPct(String(preset.hydrationPct));
    setInoculationPct(String(preset.inoculationPct));
    setStarterHydrationPct(String(preset.starterHydrationPct));
    setSaltPct(String(preset.saltPct));
    setBreadFlourPct(String(preset.flourBlend.breadFlourPct));
    setWholeWheatPct(String(preset.flourBlend.wholeWheatPct));
    setRyePct(String(preset.flourBlend.ryePct));
  };

  const clearPreset = () => {
    if (activePreset !== null) setActivePreset(null);
  };

  const recipe = result.ok ? result.value : null;
  const errorMessage = !result.ok
    ? getErrorText(ui, result.error, result.blendSum, fmt)
    : null;

  const copyText = recipe
    ? formatRecipeSummary(
        recipe,
        {
          title: ui.recipeTitle,
          totalDough: ui.totalDoughLabel,
          trueHydration: ui.trueHydrationLabel,
          breadFlour: ui.rowBreadFlour,
          wholeWheat: ui.rowWholeWheat,
          ryeFlour: ui.rowRyeFlour,
          waterToAdd: ui.rowWaterToAdd,
          levain: ui.rowLevain,
          salt: ui.rowSalt,
          levainBuildTitle: ui.levainBuildHeading,
          seedStarter: ui.seedStarterLabel,
          buildFlour: ui.buildFlourLabel,
          buildWater: ui.buildWaterLabel,
          loavesSuffix: recipe.loaves === 1 ? ui.loafWord : ui.loavesWord,
          unitG: ui.unitG,
        },
        fmt,
      )
    : '';

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.controlsHeading}</h2>

        <div className="actions" role="group" aria-label={ui.modeLabel}>
          <button
            type="button"
            className={mode === 'by-flour' ? 'btn primary' : 'btn'}
            aria-pressed={mode === 'by-flour'}
            onClick={() => setMode('by-flour')}
          >
            {ui.modeByFlour}
          </button>
          <button
            type="button"
            className={mode === 'by-dough-weight' ? 'btn primary' : 'btn'}
            aria-pressed={mode === 'by-dough-weight'}
            onClick={() => setMode('by-dough-weight')}
          >
            {ui.modeByDough}
          </button>
        </div>

        <div className="stack">
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions" role="group" aria-label={ui.presetsLabel}>
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={activePreset === preset.id ? 'btn primary' : 'btn'}
                aria-pressed={activePreset === preset.id}
                onClick={() => applyPreset(preset)}
              >
                {ui[preset.uiKey]}
              </button>
            ))}
          </div>
        </div>

        <div className="pair">
          <label>
            {ui.loavesLabel}
            <input
              type="number"
              min={LIMITS.loavesMin}
              max={LIMITS.loavesMax}
              step={1}
              value={loaves}
              onChange={(e) => setLoaves(e.target.value)}
            />
          </label>
          {mode === 'by-flour' ? (
            <label>
              {ui.totalFlourPerLoafLabel}
              <input
                type="number"
                min={LIMITS.weightMin}
                max={LIMITS.weightMax}
                step={10}
                value={totalFlourPerLoaf}
                onChange={(e) => setTotalFlourPerLoaf(e.target.value)}
              />
            </label>
          ) : (
            <label>
              {ui.targetDoughPerLoafLabel}
              <input
                type="number"
                min={LIMITS.weightMin}
                max={LIMITS.weightMax}
                step={10}
                value={targetDoughPerLoaf}
                onChange={(e) => setTargetDoughPerLoaf(e.target.value)}
              />
            </label>
          )}
        </div>

        <div className="pair">
          <label>
            {ui.hydrationLabel}
            <input
              type="number"
              min={LIMITS.hydrationMin}
              max={LIMITS.hydrationMax}
              step={0.5}
              value={hydrationPct}
              onChange={(e) => {
                clearPreset();
                setHydrationPct(e.target.value);
              }}
            />
          </label>
          <label>
            {ui.inoculationLabel}
            <input
              type="number"
              min={LIMITS.inoculationMin}
              max={LIMITS.inoculationMax}
              step={1}
              value={inoculationPct}
              onChange={(e) => {
                clearPreset();
                setInoculationPct(e.target.value);
              }}
            />
          </label>
        </div>

        <Range
          label={ui.hydrationSliderLabel}
          value={
            Number.isFinite(parsedHydration)
              ? Math.min(100, Math.max(50, parsedHydration))
              : DEFAULT_INPUT.hydrationPct
          }
          min={50}
          max={100}
          step={1}
          unit="%"
          onChange={(val) => {
            clearPreset();
            setHydrationPct(String(val));
          }}
        />

        <Range
          label={ui.inoculationSliderLabel}
          value={
            Number.isFinite(parsedInoculation)
              ? Math.min(50, Math.max(5, parsedInoculation))
              : DEFAULT_INPUT.inoculationPct
          }
          min={5}
          max={50}
          step={1}
          unit="%"
          onChange={(val) => {
            clearPreset();
            setInoculationPct(String(val));
          }}
        />

        <div className="pair">
          <label>
            {ui.starterHydrationLabel}
            <input
              type="number"
              min={LIMITS.starterHydrationMin}
              max={LIMITS.starterHydrationMax}
              step={5}
              value={starterHydrationPct}
              onChange={(e) => {
                clearPreset();
                setStarterHydrationPct(e.target.value);
              }}
            />
          </label>
          <label>
            {ui.saltLabel}
            <input
              type="number"
              min={LIMITS.saltMin}
              max={LIMITS.saltMax}
              step={0.1}
              value={saltPct}
              onChange={(e) => {
                clearPreset();
                setSaltPct(e.target.value);
              }}
            />
          </label>
        </div>

        <div className="panel stack">
          <h3>{ui.blendHeading}</h3>
          <div className="pair">
            <label>
              {ui.breadFlourLabel}
              <input
                type="number"
                min={0}
                max={100}
                step={1}
                value={breadFlourPct}
                onChange={(e) => {
                  clearPreset();
                  setBreadFlourPct(e.target.value);
                }}
              />
            </label>
            <label>
              {ui.wholeWheatLabel}
              <input
                type="number"
                min={0}
                max={100}
                step={1}
                value={wholeWheatPct}
                onChange={(e) => {
                  clearPreset();
                  setWholeWheatPct(e.target.value);
                }}
              />
            </label>
            <label>
              {ui.ryeFlourLabel}
              <input
                type="number"
                min={0}
                max={100}
                step={1}
                value={ryePct}
                onChange={(e) => {
                  clearPreset();
                  setRyePct(e.target.value);
                }}
              />
            </label>
          </div>
          <p className="meta">
            {ui.blendTotalLabel}:{' '}
            <strong>{Number.isFinite(blendSumRaw) ? formatBlendSum(blendSumRaw, fmt) : '—'}</strong>
          </p>
        </div>

        <label>
          {ui.levainRatioLabel}
          <select
            value={levainRatio}
            onChange={(e) => setLevainRatio(e.target.value as LevainRatioId)}
          >
            {LEVAIN_RATIOS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.id}
              </option>
            ))}
          </select>
        </label>

        {errorMessage && <p role="alert">{errorMessage}</p>}
      </div>

      <div className="panel stack">
        <h2>{ui.resultsHeading}</h2>

        {recipe && (
          <>
            {recipe.starterWaterExceedsTarget && (
              <div className="panel stack" role="alert">
                <strong>{ui.starterWaterWarningTitle}</strong>
                <p className="meta">
                  {ui.starterWaterWarningBody}{' '}
                  <strong>{fmt(recipe.minAchievableHydrationPct, 1)}%</strong> ({ui.excessWaterLabel}
                  : {fmt(recipe.excessWaterFromStarter, 1)} {ui.unitG}).
                </p>
              </div>
            )}

            <div className="pair" aria-live="polite">
              <div className="stack">
                <span className="meta">{ui.totalDoughLabel}</span>
                <span className="stat">
                  {fmt(recipe.totalDoughWeight, 0)} {ui.unitG}
                </span>
                {recipe.loaves > 1 && (
                  <span className="meta">
                    {fmt(recipe.doughWeightPerLoaf, 0)} {ui.unitG} {ui.perLoafLabel} ({recipe.loaves}{' '}
                    {ui.loavesWord})
                  </span>
                )}
              </div>
              <div className="stack">
                <span className="meta">{ui.trueHydrationLabel}</span>
                <span className="stat">{fmt(recipe.trueHydrationPct, 1)}%</span>
                <span className="meta">
                  {ui.totalFlourStatLabel}: {fmt(recipe.totalFlour, 1)} {ui.unitG} ·{' '}
                  {ui.totalWaterStatLabel}: {fmt(recipe.totalWater, 1)} {ui.unitG}
                </span>
              </div>
            </div>

            <h3>{ui.tableHeading}</h3>
            <p className="meta">{ui.tableNote}</p>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colIngredient}</th>
                    <th>{ui.colWeight}</th>
                    <th>{ui.colBakersPct}</th>
                  </tr>
                </thead>
                <tbody>
                  {recipe.flourMix.breadFlourGrams > 0.05 && (
                    <tr>
                      <td>{ui.rowBreadFlour}</td>
                      <td>
                        {fmt(recipe.flourMix.breadFlourGrams, 1)} {ui.unitG}
                      </td>
                      <td>{fmt((recipe.flourMix.breadFlourGrams / recipe.totalFlour) * 100, 1)}%</td>
                    </tr>
                  )}
                  {recipe.flourMix.wholeWheatGrams > 0.05 && (
                    <tr>
                      <td>{ui.rowWholeWheat}</td>
                      <td>
                        {fmt(recipe.flourMix.wholeWheatGrams, 1)} {ui.unitG}
                      </td>
                      <td>{fmt((recipe.flourMix.wholeWheatGrams / recipe.totalFlour) * 100, 1)}%</td>
                    </tr>
                  )}
                  {recipe.flourMix.ryeGrams > 0.05 && (
                    <tr>
                      <td>{ui.rowRyeFlour}</td>
                      <td>
                        {fmt(recipe.flourMix.ryeGrams, 1)} {ui.unitG}
                      </td>
                      <td>{fmt((recipe.flourMix.ryeGrams / recipe.totalFlour) * 100, 1)}%</td>
                    </tr>
                  )}
                  <tr>
                    <td>{ui.rowWaterToAdd}</td>
                    <td>
                      {fmt(recipe.waterToAdd, 1)} {ui.unitG}
                    </td>
                    <td>{fmt(recipe.bakersPercentages.waterToAdd, 1)}%</td>
                  </tr>
                  <tr>
                    <td>{ui.rowLevain}</td>
                    <td>
                      {fmt(recipe.levainWeight, 1)} {ui.unitG}
                    </td>
                    <td>{fmt(recipe.bakersPercentages.levain, 1)}%</td>
                  </tr>
                  <tr>
                    <td>{ui.rowSalt}</td>
                    <td>
                      {fmt(recipe.salt, 1)} {ui.unitG}
                    </td>
                    <td>{fmt(recipe.bakersPercentages.salt, 1)}%</td>
                  </tr>
                  <tr>
                    <td>
                      <strong>{ui.rowTotalDough}</strong>
                    </td>
                    <td>
                      <strong>
                        {fmt(recipe.totalDoughWeight, 1)} {ui.unitG}
                      </strong>
                    </td>
                    <td>
                      <strong>{fmt(recipe.bakersPercentages.totalDough, 1)}%</strong>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <h3>{ui.breakdownHeading}</h3>
            <div className="table-scroll">
              <table>
                <tbody>
                  <tr>
                    <td>{ui.rowStarterFlour}</td>
                    <td>
                      {fmt(recipe.starterFlour, 1)} {ui.unitG}
                    </td>
                    <td>{fmt(recipe.bakersPercentages.starterFlour, 1)}%</td>
                  </tr>
                  <tr>
                    <td>{ui.rowStarterWater}</td>
                    <td>
                      {fmt(recipe.starterWater, 1)} {ui.unitG}
                    </td>
                    <td>{fmt(recipe.bakersPercentages.starterWater, 1)}%</td>
                  </tr>
                  <tr>
                    <td>
                      <strong>{ui.rowEffectiveFlour}</strong>
                    </td>
                    <td>
                      <strong>
                        {fmt(recipe.totalFlour, 1)} {ui.unitG}
                      </strong>
                    </td>
                    <td>
                      <strong>100%</strong>
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <strong>{ui.rowEffectiveWater}</strong>
                    </td>
                    <td>
                      <strong>
                        {fmt(recipe.totalWater, 1)} {ui.unitG}
                      </strong>
                    </td>
                    <td>
                      <strong>{fmt(recipe.bakersPercentages.totalWater, 1)}%</strong>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="panel stack">
              <h3>{ui.levainBuildHeading}</h3>
              <p className="meta">{ui.levainBuildNote}</p>
              <div className="row">
                <span>{ui.effectiveRatioLabel}</span>
                <code className="output" dir="ltr">
                  {fmt(recipe.levainBuild.seedParts, 0)}:{fmt(recipe.levainBuild.flourParts, 1)}:
                  {fmt(recipe.levainBuild.waterParts, 1)}
                </code>
              </div>
              <div className="row">
                <span>{ui.seedStarterLabel}</span>
                <strong>
                  {fmt(recipe.levainBuild.seedGrams, 1)} {ui.unitG}
                </strong>
              </div>
              <div className="row">
                <span>{ui.buildFlourLabel}</span>
                <strong>
                  {fmt(recipe.levainBuild.flourGrams, 1)} {ui.unitG}
                </strong>
              </div>
              <div className="row">
                <span>{ui.buildWaterLabel}</span>
                <strong>
                  {fmt(recipe.levainBuild.waterGrams, 1)} {ui.unitG}
                </strong>
              </div>
              <div className="row">
                <span>{ui.levainTotalLabel}</span>
                <strong>
                  {fmt(recipe.levainBuild.totalGrams, 1)} {ui.unitG}
                </strong>
              </div>
            </div>

            <div className="actions">
              <Copy common={common} text={copyText}>
                {ui.copyRecipeLabel}
              </Copy>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
