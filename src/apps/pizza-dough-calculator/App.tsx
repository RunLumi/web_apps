import { useMemo, useState } from 'react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  BOUNDS,
  DEFAULT_STYLE_ID,
  DEFAULT_TARGET_BAKE_TIME,
  PIZZA_STYLE_PRESETS,
  buildFermentationTimeline,
  cToF,
  calculateDough,
  cmToIn,
  estimatePan,
  fToC,
  formatLocalDateShort,
  formatLocalTimeShort,
  getStylePreset,
  gramsToOz,
  inToCm,
  ozToGrams,
  roundTo,
  validateDoughInput,
  type IngredientKey,
  type LengthUnit,
  type PanShape,
  type PizzaStyleId,
  type TempUnit,
  type WeightUnit,
  type YeastType,
} from './dough';

const INGREDIENT_COLORS: Readonly<Record<IngredientKey, string>> = {
  flour: '#d9a441',
  water: '#3b82f6',
  salt: '#64748b',
  oil: '#84cc16',
  sugar: '#f59e0b',
  yeast: '#ef4444',
  sourdough: '#a855f7',
};

function formatDuration(
  minutes: number,
  minLabel: string,
  hrLabel: string,
  lang: AppProps['lang'],
): string {
  if (minutes <= 0) return '';
  if (minutes < 60) {
    return `${formatNumber(lang, minutes, { maximumFractionDigits: 0 })} ${minLabel}`;
  }
  const hrs = Math.floor(minutes / 60);
  const rem = minutes % 60;
  if (rem === 0) {
    return `${formatNumber(lang, hrs, { maximumFractionDigits: 0 })} ${hrLabel}`;
  }
  return `${formatNumber(lang, hrs, { maximumFractionDigits: 0 })} ${hrLabel} ${formatNumber(lang, rem, { maximumFractionDigits: 0 })} ${minLabel}`;
}

function formatWeight(lang: AppProps['lang'], grams: number): string {
  const decimals = grams < 10 ? 2 : grams < 100 ? 1 : 1;
  return formatNumber(lang, grams, {
    minimumFractionDigits: grams < 10 ? 2 : 1,
    maximumFractionDigits: decimals,
  });
}

function formatPctValue(lang: AppProps['lang'], pct: number): string {
  const decimals = pct < 1 ? 2 : pct % 1 === 0 ? 0 : 1;
  return `${formatNumber(lang, pct, {
    minimumFractionDigits: pct < 1 ? 2 : 0,
    maximumFractionDigits: decimals,
  })}%`;
}

function getTempDisplay(tempC: number, unit: TempUnit, lang: AppProps['lang']): string {
  const value = unit === 'F' ? cToF(tempC) : tempC;
  const suffix = unit === 'F' ? '°F' : '°C';
  return `${formatNumber(lang, value, { maximumFractionDigits: 0 })}${suffix}`;
}

export default function App({ lang, ui, common }: AppProps) {
  const initialPreset = getStylePreset(DEFAULT_STYLE_ID);

  const [styleId, setStyleId] = useState<PizzaStyleId>(DEFAULT_STYLE_ID);
  const [ballCountInput, setBallCountInput] = useState(String(initialPreset.ballCount));
  const [ballWeightInput, setBallWeightInput] = useState(String(initialPreset.ballWeightG));
  const [weightUnit, setWeightUnit] = useState<WeightUnit>('g');
  const [hydrationInput, setHydrationInput] = useState(String(initialPreset.hydrationPct));
  const [saltInput, setSaltInput] = useState(String(initialPreset.saltPct));
  const [oilInput, setOilInput] = useState(String(initialPreset.oilPct));
  const [sugarInput, setSugarInput] = useState(String(initialPreset.sugarPct));
  const [yeastType, setYeastType] = useState<YeastType>('idy');
  const [sourdoughInput, setSourdoughInput] = useState('20');
  const [roomTempInput, setRoomTempInput] = useState(String(initialPreset.roomTempC));
  const [tempUnit, setTempUnit] = useState<TempUnit>('C');
  const [bulkHoursInput, setBulkHoursInput] = useState(String(initialPreset.bulkHours));
  const [coldHoursInput, setColdHoursInput] = useState(String(initialPreset.coldHours));
  const [targetBakeTime, setTargetBakeTime] = useState(DEFAULT_TARGET_BAKE_TIME);

  const [panShape, setPanShape] = useState<PanShape>(initialPreset.pan.shape);
  const [panUnit, setPanUnit] = useState<LengthUnit>('cm');
  const [panDiameterInput, setPanDiameterInput] = useState(String(initialPreset.pan.diameterCm));
  const [panWidthInput, setPanWidthInput] = useState(String(initialPreset.pan.widthCm));
  const [panLengthInput, setPanLengthInput] = useState(String(initialPreset.pan.lengthCm));

  const [activeIngredient, setActiveIngredient] = useState<IngredientKey | null>(null);

  const activePreset = getStylePreset(styleId);

  const parseNum = (raw: string): number => (raw.trim() === '' ? Number.NaN : Number(raw));

  const doughInput = useMemo(
    () => ({
      ballCount: parseNum(ballCountInput),
      ballWeight: parseNum(ballWeightInput),
      weightUnit,
      hydrationPct: parseNum(hydrationInput),
      saltPct: parseNum(saltInput),
      oilPct: parseNum(oilInput),
      sugarPct: parseNum(sugarInput),
      yeastType,
      sourdoughPct: parseNum(sourdoughInput),
      roomTemp: parseNum(roomTempInput),
      tempUnit,
      bulkHours: parseNum(bulkHoursInput),
      coldHours: parseNum(coldHoursInput),
    }),
    [
      ballCountInput,
      ballWeightInput,
      weightUnit,
      hydrationInput,
      saltInput,
      oilInput,
      sugarInput,
      yeastType,
      sourdoughInput,
      roomTempInput,
      tempUnit,
      bulkHoursInput,
      coldHoursInput,
    ],
  );

  const errors = useMemo(() => validateDoughInput(doughInput), [doughInput]);
  const result = useMemo(() => calculateDough(doughInput), [doughInput]);

  const roomTempC =
    Number.isFinite(doughInput.roomTemp)
      ? tempUnit === 'F'
        ? fToC(doughInput.roomTemp)
        : doughInput.roomTemp
      : activePreset.roomTempC;

  const timeline = useMemo(
    () =>
      buildFermentationTimeline(
        targetBakeTime,
        doughInput.bulkHours,
        doughInput.coldHours,
        roomTempC,
      ),
    [targetBakeTime, doughInput.bulkHours, doughInput.coldHours, roomTempC],
  );

  const ballWeightG =
    result !== null
      ? result.ballWeightG
      : Number.isFinite(doughInput.ballWeight)
        ? weightUnit === 'oz'
          ? ozToGrams(doughInput.ballWeight)
          : doughInput.ballWeight
        : activePreset.ballWeightG;

  const panEstimate = useMemo(
    () =>
      estimatePan(
        panShape,
        parseNum(panDiameterInput),
        parseNum(panWidthInput),
        parseNum(panLengthInput),
        panUnit,
        ballWeightG,
        Number.isFinite(doughInput.ballCount) && doughInput.ballCount > 0
          ? doughInput.ballCount
          : 1,
        activePreset.targetDf,
      ),
    [
      panShape,
      panDiameterInput,
      panWidthInput,
      panLengthInput,
      panUnit,
      ballWeightG,
      doughInput.ballCount,
      activePreset.targetDf,
    ],
  );

  const applyPreset = (id: PizzaStyleId) => {
    const preset = getStylePreset(id);
    setStyleId(id);
    setBallCountInput(String(preset.ballCount));
    setBallWeightInput(
      String(weightUnit === 'oz' ? roundTo(gramsToOz(preset.ballWeightG), 1) : preset.ballWeightG),
    );
    setHydrationInput(String(preset.hydrationPct));
    setSaltInput(String(preset.saltPct));
    setOilInput(String(preset.oilPct));
    setSugarInput(String(preset.sugarPct));
    setBulkHoursInput(String(preset.bulkHours));
    setColdHoursInput(String(preset.coldHours));
    setRoomTempInput(
      String(tempUnit === 'F' ? roundTo(cToF(preset.roomTempC), 0) : preset.roomTempC),
    );
    setPanShape(preset.pan.shape);
    setPanDiameterInput(
      String(panUnit === 'in' ? roundTo(cmToIn(preset.pan.diameterCm), 1) : preset.pan.diameterCm),
    );
    setPanWidthInput(
      String(panUnit === 'in' ? roundTo(cmToIn(preset.pan.widthCm), 1) : preset.pan.widthCm),
    );
    setPanLengthInput(
      String(panUnit === 'in' ? roundTo(cmToIn(preset.pan.lengthCm), 1) : preset.pan.lengthCm),
    );
  };

  const handleWeightUnitChange = (next: WeightUnit) => {
    if (next === weightUnit) return;
    const val = parseNum(ballWeightInput);
    if (Number.isFinite(val) && val > 0) {
      const converted = next === 'oz' ? gramsToOz(val) : ozToGrams(val);
      setBallWeightInput(String(roundTo(converted, next === 'oz' ? 2 : 0)));
    }
    setWeightUnit(next);
  };

  const handleTempUnitChange = (next: TempUnit) => {
    if (next === tempUnit) return;
    const val = parseNum(roomTempInput);
    if (Number.isFinite(val)) {
      const converted = next === 'F' ? cToF(val) : fToC(val);
      setRoomTempInput(String(roundTo(converted, 1)));
    }
    setTempUnit(next);
  };

  const handlePanUnitChange = (next: LengthUnit) => {
    if (next === panUnit) return;
    const convert = (raw: string): string => {
      const v = parseNum(raw);
      if (!Number.isFinite(v) || v <= 0) return raw;
      return String(roundTo(next === 'in' ? cmToIn(v) : inToCm(v), 1));
    };
    setPanDiameterInput(convert(panDiameterInput));
    setPanWidthInput(convert(panWidthInput));
    setPanLengthInput(convert(panLengthInput));
    setPanUnit(next);
  };

  const applySuggestedPanWeight = () => {
    if (!panEstimate) return;
    const nextVal =
      weightUnit === 'oz'
        ? roundTo(gramsToOz(panEstimate.recommendedWeightG), 1)
        : panEstimate.recommendedWeightG;
    setBallWeightInput(String(nextVal));
  };

  const totalScheduleMinutes =
    timeline && timeline.length >= 2
      ? timeline[timeline.length - 1].epochMinutes - timeline[0].epochMinutes
      : 0;

  const recipeCardText = useMemo(() => {
    if (!result) return '';
    const styleName = ui[`style_${styleId}`];
    const yeastName = ui[`yeast_${yeastType}`];
    const lines: string[] = [
      ui.cardTitle,
      `${ui.cardStyle}: ${styleName}`,
      `${ui.cardYield}: ${result.ballCount} ${ui.cardBallsWord} × ${formatWeight(lang, result.ballWeightG)} ${ui.unitG} = ${formatWeight(lang, result.totalDoughG)} ${ui.unitG} (${formatNumber(lang, result.totalBakersPct, { maximumFractionDigits: 2 })}%)`,
      `${ui.cardOven}: ${getTempDisplay(activePreset.bakeTempC, tempUnit, lang)}`,
      '',
      `${ui.cardIngredients}:`,
    ];
    for (const item of result.ingredients) {
      const label =
        item.key === 'yeast' ? yeastName : ui[`ing_${item.key}`];
      lines.push(
        `- ${label}: ${formatWeight(lang, item.grams)} ${ui.unitG} (${formatPctValue(lang, item.bakersPct)})`,
      );
    }
    if (timeline && timeline.length > 0) {
      lines.push('', `${ui.cardSchedule}:`);
      for (const step of timeline) {
        lines.push(
          `- ${formatLocalDateShort(step.at)} ${formatLocalTimeShort(step.at)} — ${ui[`step_${step.id}`]} (${getTempDisplay(step.tempC, tempUnit, lang)})`,
        );
      }
    }
    return lines.join('\n');
  }, [result, styleId, yeastType, ui, lang, activePreset.bakeTempC, tempUnit, timeline]);

  // SVG stacked bar segments with guaranteed non-zero visual width for tiny ingredients (salt/yeast)
  const barSegments = useMemo(() => {
    if (!result) return [];
    const totalW = 600;
    let cursor = 0;
    const minVisual = 10;
    const rawWidths = result.ingredients.map((item) =>
      Math.max(item.shareOfTotal * totalW, minVisual),
    );
    const sumRaw = rawWidths.reduce((acc, w) => acc + w, 0);
    return result.ingredients.map((item, idx) => {
      const width = (rawWidths[idx] / sumRaw) * totalW;
      const x = cursor;
      cursor += width;
      return { item, x, width };
    });
  }, [result]);

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.stylePresetsHeading}</h2>
        <div className="actions" role="group" aria-label={ui.stylePresetsHeading}>
          {PIZZA_STYLE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={styleId === preset.id ? 'btn primary' : 'btn'}
              aria-pressed={styleId === preset.id}
              onClick={() => applyPreset(preset.id)}
            >
              {ui[`style_${preset.id}`]}
            </button>
          ))}
        </div>

        <h2>{ui.inputsHeading}</h2>
        <div className="pair">
          <label>
            {ui.ballCountLabel}
            <input
              type="number"
              min={BOUNDS.minBallCount}
              max={BOUNDS.maxBallCount}
              step={1}
              value={ballCountInput}
              onChange={(e) => setBallCountInput(e.target.value)}
            />
          </label>
          <div className="pair">
            <label>
              {ui.ballWeightLabel}
              <input
                type="number"
                min={weightUnit === 'oz' ? 3.5 : BOUNDS.minBallWeightG}
                max={weightUnit === 'oz' ? 88 : BOUNDS.maxBallWeightG}
                step="any"
                value={ballWeightInput}
                onChange={(e) => setBallWeightInput(e.target.value)}
              />
            </label>
            <label>
              {ui.weightUnitLabel}
              <select
                value={weightUnit}
                onChange={(e) => handleWeightUnitChange(e.target.value as WeightUnit)}
              >
                <option value="g">{ui.unitGrams}</option>
                <option value="oz">{ui.unitOunces}</option>
              </select>
            </label>
          </div>
        </div>

        <h3>{ui.bakersPctHeading}</h3>
        <div className="pair">
          <label>
            {ui.hydrationLabel}
            <input
              type="number"
              min={BOUNDS.minHydration}
              max={BOUNDS.maxHydration}
              step="0.5"
              value={hydrationInput}
              onChange={(e) => setHydrationInput(e.target.value)}
            />
          </label>
          <label>
            {ui.saltLabel}
            <input
              type="number"
              min={BOUNDS.minSalt}
              max={BOUNDS.maxSalt}
              step="0.1"
              value={saltInput}
              onChange={(e) => setSaltInput(e.target.value)}
            />
          </label>
        </div>
        <div className="pair">
          <label>
            {ui.oilLabel}
            <input
              type="number"
              min={BOUNDS.minOil}
              max={BOUNDS.maxOil}
              step="0.5"
              value={oilInput}
              onChange={(e) => setOilInput(e.target.value)}
            />
          </label>
          <label>
            {ui.sugarLabel}
            <input
              type="number"
              min={BOUNDS.minSugar}
              max={BOUNDS.maxSugar}
              step="0.5"
              value={sugarInput}
              onChange={(e) => setSugarInput(e.target.value)}
            />
          </label>
        </div>
        <div className="pair">
          <label>
            {ui.yeastTypeLabel}
            <select
              value={yeastType}
              onChange={(e) => setYeastType(e.target.value as YeastType)}
            >
              <option value="idy">{ui.yeast_idy}</option>
              <option value="ady">{ui.yeast_ady}</option>
              <option value="fresh">{ui.yeast_fresh}</option>
              <option value="sourdough">{ui.yeast_sourdough}</option>
            </select>
          </label>
          {yeastType === 'sourdough' && (
            <label>
              {ui.sourdoughPctLabel}
              <input
                type="number"
                min={BOUNDS.minSourdough}
                max={BOUNDS.maxSourdough}
                step="1"
                value={sourdoughInput}
                onChange={(e) => setSourdoughInput(e.target.value)}
              />
            </label>
          )}
        </div>

        <h3>{ui.fermentationHeading}</h3>
        <div className="pair">
          <label>
            {ui.roomTempLabel}
            <input
              type="number"
              min={tempUnit === 'F' ? 50 : BOUNDS.minRoomTempC}
              max={tempUnit === 'F' ? 100 : BOUNDS.maxRoomTempC}
              step="0.5"
              value={roomTempInput}
              onChange={(e) => setRoomTempInput(e.target.value)}
            />
          </label>
          <label>
            {ui.tempUnitLabel}
            <select
              value={tempUnit}
              onChange={(e) => handleTempUnitChange(e.target.value as TempUnit)}
            >
              <option value="C">{ui.unitC}</option>
              <option value="F">{ui.unitF}</option>
            </select>
          </label>
        </div>
        <div className="pair">
          <label>
            {ui.bulkHoursLabel}
            <input
              type="number"
              min={BOUNDS.minBulkHours}
              max={BOUNDS.maxBulkHours}
              step="0.5"
              value={bulkHoursInput}
              onChange={(e) => setBulkHoursInput(e.target.value)}
            />
          </label>
          <label>
            {ui.coldHoursLabel}
            <input
              type="number"
              min={BOUNDS.minColdHours}
              max={BOUNDS.maxColdHours}
              step="1"
              value={coldHoursInput}
              onChange={(e) => setColdHoursInput(e.target.value)}
            />
          </label>
        </div>
        <label>
          {ui.targetBakeTimeLabel}
          <input
            type="datetime-local"
            value={targetBakeTime}
            onChange={(e) => setTargetBakeTime(e.target.value)}
          />
        </label>

        {errors.length > 0 && (
          <div role="alert" className="panel stack">
            {errors.map((errKey) => (
              <p key={errKey}>{ui[errKey]}</p>
            ))}
          </div>
        )}
        {timeline === null && errors.length === 0 && (
          <p role="alert">{ui.errorTargetTime}</p>
        )}

        <div className="panel stack">
          <h3>{ui.panHeading}</h3>
          <div className="pair">
            <label>
              {ui.panShapeLabel}
              <select
                value={panShape}
                onChange={(e) => setPanShape(e.target.value as PanShape)}
              >
                <option value="round">{ui.panRound}</option>
                <option value="rect">{ui.panRect}</option>
              </select>
            </label>
            <label>
              {ui.panUnitLabel}
              <select
                value={panUnit}
                onChange={(e) => handlePanUnitChange(e.target.value as LengthUnit)}
              >
                <option value="cm">{ui.unitCm}</option>
                <option value="in">{ui.unitIn}</option>
              </select>
            </label>
          </div>
          {panShape === 'round' ? (
            <label>
              {`${ui.panDiameterLabel} (${panUnit === 'in' ? ui.unitIn : ui.unitCm})`}
              <input
                type="number"
                min={panUnit === 'in' ? 4 : BOUNDS.minPanCm}
                max={panUnit === 'in' ? 31.5 : BOUNDS.maxPanCm}
                step="0.5"
                value={panDiameterInput}
                onChange={(e) => setPanDiameterInput(e.target.value)}
              />
            </label>
          ) : (
            <div className="pair">
              <label>
                {`${ui.panWidthLabel} (${panUnit === 'in' ? ui.unitIn : ui.unitCm})`}
                <input
                  type="number"
                  min={panUnit === 'in' ? 4 : BOUNDS.minPanCm}
                  max={panUnit === 'in' ? 31.5 : BOUNDS.maxPanCm}
                  step="0.5"
                  value={panWidthInput}
                  onChange={(e) => setPanWidthInput(e.target.value)}
                />
              </label>
              <label>
                {`${ui.panLengthLabel} (${panUnit === 'in' ? ui.unitIn : ui.unitCm})`}
                <input
                  type="number"
                  min={panUnit === 'in' ? 4 : BOUNDS.minPanCm}
                  max={panUnit === 'in' ? 31.5 : BOUNDS.maxPanCm}
                  step="0.5"
                  value={panLengthInput}
                  onChange={(e) => setPanLengthInput(e.target.value)}
                />
              </label>
            </div>
          )}

          {panEstimate ? (
            <>
              <div className="pair">
                <div>
                  <div className="meta">{ui.panAreaLabel}</div>
                  <strong dir="ltr">
                    {`${formatNumber(lang, panEstimate.areaCm2, { maximumFractionDigits: 0 })} ${ui.unitCm2}`}
                  </strong>
                </div>
                <div>
                  <div className="meta">{ui.panDoughFactorLabel}</div>
                  <strong dir="ltr">
                    {`${formatNumber(lang, panEstimate.doughFactorGPerCm2, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${ui.unitGPerCm2}`}
                  </strong>
                </div>
              </div>
              <div className="pair">
                <div>
                  <div className="meta">{ui.panThicknessLabel}</div>
                  <strong>{ui[`thickness_${panEstimate.thickness}`]}</strong>
                </div>
                <div>
                  <div className="meta">{ui.panRecommendedLabel}</div>
                  <strong dir="ltr">
                    {`${formatNumber(lang, panEstimate.recommendedWeightG, { maximumFractionDigits: 0 })} ${ui.unitG}`}
                  </strong>
                </div>
              </div>
              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  onClick={applySuggestedPanWeight}
                >
                  {ui.applyPanWeightButton}
                </button>
              </div>
            </>
          ) : (
            <p role="alert">{ui.errorPanSize}</p>
          )}
        </div>
      </div>

      <div className="panel stack">
        <h2>{ui.outputHeading}</h2>
        {result ? (
          <>
            <div className="pair" aria-live="polite">
              <div>
                <div className="meta">{ui.totalDoughLabel}</div>
                <span className="stat" dir="ltr">
                  {`${formatNumber(lang, result.totalDoughG, { maximumFractionDigits: 0 })} ${ui.unitG}`}
                </span>
              </div>
              <div>
                <div className="meta">{ui.totalBakersPctLabel}</div>
                <span className="stat" dir="ltr">
                  {`${formatNumber(lang, result.totalBakersPct, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`}
                </span>
              </div>
            </div>

            <div className="pair">
              <div>
                <div className="meta">{ui.recommendedBakeTempLabel}</div>
                <strong dir="ltr">
                  {getTempDisplay(activePreset.bakeTempC, tempUnit, lang)}
                </strong>
              </div>
              <div>
                <div className="meta">{ui.effectiveHoursLabel}</div>
                <strong dir="ltr">
                  {`${formatNumber(lang, result.effectiveHours21C, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${ui.stepDurationHr}`}
                </strong>
              </div>
            </div>

            <h3>{ui.formulaBarHeading}</h3>
            <svg
              role="img"
              aria-label={ui.formulaBarAria}
              viewBox="0 0 600 40"
              width="100%"
              height="40"
              style={{ display: 'block', borderRadius: '8px', overflow: 'hidden' }}
            >
              {barSegments.map(({ item, x, width }) => {
                const isSelected = activeIngredient === item.key;
                const dimmed = activeIngredient !== null && !isSelected;
                return (
                  <rect
                    key={item.key}
                    x={x}
                    y={0}
                    width={width}
                    height={40}
                    fill={INGREDIENT_COLORS[item.key]}
                    opacity={dimmed ? 0.45 : 1}
                    style={{ cursor: 'pointer', transition: 'opacity 150ms ease' }}
                    onMouseEnter={() => setActiveIngredient(item.key)}
                    onMouseLeave={() => setActiveIngredient(null)}
                    onClick={() =>
                      setActiveIngredient((prev) =>
                        prev === item.key ? null : item.key,
                      )
                    }
                  />
                );
              })}
            </svg>
            <p className="meta">{ui.formulaHint}</p>

            <h3>{ui.tableHeading}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colIngredient}</th>
                    <th>{ui.colWeight}</th>
                    <th>{ui.colBakersPct}</th>
                    <th>{ui.colShare}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.ingredients.map((item) => {
                    const label =
                      item.key === 'yeast'
                        ? ui[`yeast_${yeastType}`]
                        : ui[`ing_${item.key}`];
                    const highlighted = activeIngredient === item.key;
                    return (
                      <tr
                        key={item.key}
                        onMouseEnter={() => setActiveIngredient(item.key)}
                        onMouseLeave={() => setActiveIngredient(null)}
                        style={
                          highlighted
                            ? { outline: `2px solid ${INGREDIENT_COLORS[item.key]}` }
                            : undefined
                        }
                      >
                        <td>
                          <span
                            aria-hidden="true"
                            style={{
                              display: 'inline-block',
                              width: '10px',
                              height: '10px',
                              borderRadius: '2px',
                              backgroundColor: INGREDIENT_COLORS[item.key],
                              marginInlineEnd: '0.5rem',
                            }}
                          />
                          {label}
                        </td>
                        <td dir="ltr">{`${formatWeight(lang, item.grams)} ${ui.unitG}`}</td>
                        <td dir="ltr">{formatPctValue(lang, item.bakersPct)}</td>
                        <td dir="ltr">{formatPercent(lang, item.shareOfTotal)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {result.sourdoughInfo && (
              <div className="panel stack">
                <div className="row">
                  <span>{ui.effectiveHydrationLabel}</span>
                  <strong dir="ltr">
                    {`${formatNumber(lang, result.sourdoughInfo.effectiveHydrationPct, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`}
                  </strong>
                </div>
                <p className="meta">
                  {`${ui.sourdoughSplitNote} (${formatWeight(lang, result.sourdoughInfo.starterFlourG)} ${ui.unitG} + ${formatWeight(lang, result.sourdoughInfo.starterWaterG)} ${ui.unitG})`}
                </p>
              </div>
            )}

            <h3>{ui.yeastEquivHeading}</h3>
            <div className="table-scroll">
              <table>
                <tbody>
                  <tr>
                    <td>{ui.yeast_idy}</td>
                    <td dir="ltr">{`${formatWeight(lang, result.yeast.idyG)} ${ui.unitG}`}</td>
                    <td dir="ltr">{formatPctValue(lang, result.yeast.idyPct)}</td>
                  </tr>
                  <tr>
                    <td>{ui.yeast_ady}</td>
                    <td dir="ltr">{`${formatWeight(lang, result.yeast.adyG)} ${ui.unitG}`}</td>
                    <td dir="ltr">{formatPctValue(lang, result.yeast.adyPct)}</td>
                  </tr>
                  <tr>
                    <td>{ui.yeast_fresh}</td>
                    <td dir="ltr">{`${formatWeight(lang, result.yeast.freshG)} ${ui.unitG}`}</td>
                    <td dir="ltr">{formatPctValue(lang, result.yeast.freshPct)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="meta">{ui.yeastEquivNote}</p>

            {timeline && timeline.length > 0 && (
              <>
                <div className="row">
                  <h3>{ui.timelineHeading}</h3>
                  <span className="meta" dir="ltr">
                    {`${ui.timelineTotalLabel}: ${formatDuration(totalScheduleMinutes, ui.stepDurationMin, ui.stepDurationHr, lang)}`}
                  </span>
                </div>
                <div className="table-scroll">
                  <table>
                    <tbody>
                      {timeline.map((step) => (
                        <tr key={step.id}>
                          <td dir="ltr">
                            <strong>{formatLocalDateShort(step.at)}</strong>{' '}
                            <code className="output" dir="ltr">
                              {formatLocalTimeShort(step.at)}
                            </code>
                          </td>
                          <td>{ui[`step_${step.id}`]}</td>
                          <td dir="ltr">
                            {getTempDisplay(step.tempC, tempUnit, lang)}
                          </td>
                          <td dir="ltr">
                            {step.durationMinutes > 0
                              ? formatDuration(
                                  step.durationMinutes,
                                  ui.stepDurationMin,
                                  ui.stepDurationHr,
                                  lang,
                                )
                              : ui.notAvailable}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            <h3>{ui.copyRecipeHeading}</h3>
            <pre className="output" dir="ltr">
              {recipeCardText}
            </pre>
            <div className="actions">
              <Copy common={common} text={recipeCardText}>
                {ui.copyRecipeLabel}
              </Copy>
            </div>
          </>
        ) : (
          <p className="meta">{ui.notAvailable}</p>
        )}
      </div>
    </div>
  );
}
