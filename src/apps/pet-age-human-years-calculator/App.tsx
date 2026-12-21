import { useEffect, useState } from 'react';
import {
  IconActivity,
  IconAlertTriangle,
  IconCalculator,
  IconCalendar,
  IconInfoCircle,
  IconRestore,
  IconShieldCheck,
  IconSparkles,
  IconStar,
  IconTable,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  DOG_SIZE_ORDER,
  FALLBACK_REFERENCE_DATE,
  MAX_PET_AGE_YEARS,
  PET_PRESETS,
  buildAgingCurveChartData,
  buildConversionChart,
  calculateExactAgeFromBirthdate,
  calculatePetAge,
  formatDateInputValue,
  isValidAgeInputs,
  parseDateInput,
  type CalendarDateParts,
  type CatLifestyle,
  type DogSize,
  type InputMode,
  type LifeStageId,
  type PetAgeResult,
  type PetPreset,
  type PetSpecies,
} from './petAge';

const DEFAULT_BIRTHDATE = '2021-01-01';

function fillTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ''));
}

function getLocalTodayParts(): CalendarDateParts {
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  };
}

function fmtNum(lang: AppProps['lang'], value: number, maxDecimals = 1): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  });
}

function sizeLabel(size: DogSize, ui: Record<string, string>): string {
  switch (size) {
    case 'small':
      return ui.sizeSmall;
    case 'medium':
      return ui.sizeMedium;
    case 'large':
      return ui.sizeLarge;
    case 'giant':
      return ui.sizeGiant;
  }
}

function sizeRange(size: DogSize, ui: Record<string, string>): string {
  switch (size) {
    case 'small':
      return ui.sizeSmallRange;
    case 'medium':
      return ui.sizeMediumRange;
    case 'large':
      return ui.sizeLargeRange;
    case 'giant':
      return ui.sizeGiantRange;
  }
}

function lifestyleLabel(life: CatLifestyle, ui: Record<string, string>): string {
  return life === 'indoor' ? ui.lifestyleIndoor : ui.lifestyleOutdoor;
}

function stageLabel(stage: LifeStageId, ui: Record<string, string>): string {
  switch (stage) {
    case 'puppy':
      return ui.stagePuppy;
    case 'kitten':
      return ui.stageKitten;
    case 'young-adult':
      return ui.stageYoungAdult;
    case 'adult':
      return ui.stageAdult;
    case 'mature-adult':
      return ui.stageMatureAdult;
    case 'senior':
      return ui.stageSenior;
    case 'super-senior':
      return ui.stageSuperSenior;
  }
}

function checkupLabel(cadence: PetAgeResult['checkupCadence'], ui: Record<string, string>): string {
  switch (cadence) {
    case 'puppy-kitten':
      return ui.checkupPuppyKitten;
    case 'annual':
      return ui.checkupAnnual;
    case 'biannual':
      return ui.checkupBiannual;
    case 'senior-plus':
      return ui.checkupSeniorPlus;
  }
}

function presetLabel(id: PetPreset['id'], ui: Record<string, string>): string {
  switch (id) {
    case 'golden-retriever':
      return ui.presetGolden;
    case 'toy-poodle':
      return ui.presetPoodle;
    case 'great-dane':
      return ui.presetGreatDane;
    case 'indoor-tabby':
      return ui.presetTabby;
  }
}

function stageColor(stage: LifeStageId): string {
  switch (stage) {
    case 'puppy':
    case 'kitten':
      return '#0ea5e9';
    case 'young-adult':
      return '#10b981';
    case 'adult':
    case 'mature-adult':
      return '#2563eb';
    case 'senior':
      return '#d97706';
    case 'super-senior':
      return '#dc2626';
  }
}

function seriesColor(id: string): string {
  switch (id) {
    case 'small':
      return '#0284c7';
    case 'medium':
      return '#059669';
    case 'large':
      return '#7c3aed';
    case 'giant':
      return '#dc2626';
    case 'dna':
      return '#0f766e';
    case 'indoor':
      return '#2563eb';
    case 'outdoor':
      return '#d97706';
    default:
      return 'var(--slate)';
  }
}

function formatAgeText(
  years: number,
  months: number,
  ui: Record<string, string>,
): string {
  if (years > 0 && months > 0) {
    return fillTemplate(ui.ageFormatYears, { years, months });
  }
  if (years > 0) {
    return fillTemplate(ui.ageFormatYearsOnly, { years });
  }
  return fillTemplate(ui.ageFormatMonthsOnly, { months });
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const isRtl = dir === 'rtl';

  const [species, setSpecies] = useState<PetSpecies>('dog');
  const [dogSize, setDogSize] = useState<DogSize>('large');
  const [catLifestyle, setCatLifestyle] = useState<CatLifestyle>('indoor');
  const [inputMode, setInputMode] = useState<InputMode>('age');
  const [yearsInput, setYearsInput] = useState<string>('5');
  const [monthsInput, setMonthsInput] = useState<string>('0');
  const [birthdateInput, setBirthdateInput] = useState<string>(DEFAULT_BIRTHDATE);
  const [referenceDate, setReferenceDate] = useState<CalendarDateParts>(FALLBACK_REFERENCE_DATE);

  useEffect(() => {
    setReferenceDate(getLocalTodayParts());
  }, []);

  const applyPreset = (preset: PetPreset) => {
    setSpecies(preset.species);
    setDogSize(preset.dogSize);
    setCatLifestyle(preset.catLifestyle);
    setInputMode('age');
    setYearsInput(String(preset.years));
    setMonthsInput(String(preset.months));
  };

  const handleReset = () => {
    setSpecies('dog');
    setDogSize('large');
    setCatLifestyle('indoor');
    setInputMode('age');
    setYearsInput('5');
    setMonthsInput('0');
    setBirthdateInput(DEFAULT_BIRTHDATE);
  };

  let errorMsg = '';
  let resolvedAgeYears: number | null = null;
  let exactAge = null as ReturnType<typeof calculateExactAgeFromBirthdate>;
  let displayAgeText = '';

  if (inputMode === 'age') {
    const trimmedY = yearsInput.trim();
    const trimmedM = monthsInput.trim();
    const y = trimmedY === '' ? NaN : Number(trimmedY);
    const m = trimmedM === '' ? NaN : Number(trimmedM);
    if (!isValidAgeInputs(y, m)) {
      errorMsg = ui.errorInvalidAge;
    } else {
      resolvedAgeYears = y + m / 12;
      displayAgeText = formatAgeText(y, m, ui);
    }
  } else {
    const parsed = parseDateInput(birthdateInput);
    if (!parsed) {
      errorMsg = ui.errorInvalidBirthdate;
    } else {
      exactAge = calculateExactAgeFromBirthdate(parsed, referenceDate);
      if (!exactAge) {
        errorMsg = ui.errorInvalidBirthdate;
      } else {
        resolvedAgeYears = exactAge.totalYears;
        displayAgeText = formatAgeText(exactAge.years, exactAge.months, ui);
      }
    }
  }

  const result =
    !errorMsg && resolvedAgeYears !== null
      ? calculatePetAge({
          species,
          dogSize,
          catLifestyle,
          ageYears: resolvedAgeYears,
        })
      : null;

  const chartData =
    result !== null
      ? buildAgingCurveChartData({
          species,
          dogSize,
          catLifestyle,
          ageYears: result.ageYears,
        })
      : null;

  const conversionRows = buildConversionChart(species, catLifestyle);
  const roundedAge = result !== null ? Math.round(result.ageYears) : -1;

  const activeLegendId = species === 'dog' ? dogSize : catLifestyle;

  const mythInsight =
    result !== null
      ? result.species === 'cat'
        ? ui.mythNoteCat
        : result.ageYears < 2
          ? ui.mythNotePuppy
          : result.dogSize === 'giant'
            ? ui.mythNoteGiant
            : ui.mythNoteSmall
      : '';

  const formatDelta = (delta: number): string => {
    const abs = Math.abs(delta);
    if (abs < 0.5) return ui.deltaSame;
    const formatted = fmtNum(lang, abs, 1);
    return delta > 0
      ? fillTemplate(ui.deltaHigher, { diff: formatted })
      : fillTemplate(ui.deltaLower, { diff: formatted });
  };

  const heroSubtitle =
    result !== null
      ? result.species === 'dog'
        ? fillTemplate(ui.heroSubDog, {
            size: sizeLabel(result.dogSize, ui),
            age: displayAgeText,
          })
        : fillTemplate(ui.heroSubCat, {
            lifestyle: lifestyleLabel(result.catLifestyle, ui),
            age: displayAgeText,
          })
      : '';

  const summaryText =
    result !== null
      ? [
          `${ui.summaryTitle} (${heroSubtitle})`,
          `${ui.summaryVet}: ${fmtNum(lang, result.vetHumanYears, 1)} ${ui.humanYearsUnit}`,
          ...(result.species === 'dog' && result.dnaHumanYears !== null
            ? [`${ui.summaryDna}: ${fmtNum(lang, result.dnaHumanYears, 1)} ${ui.humanYearsUnit}`]
            : []),
          `${ui.summaryMyth}: ${fmtNum(lang, result.mythHumanYears, 1)} ${ui.humanYearsUnit}`,
          `${ui.summaryStage}: ${stageLabel(result.stage, ui)}`,
          `${ui.summaryLifespan}: ${fillTemplate(ui.yearsRange, {
            min: result.profile.typicalMinYears,
            max: result.profile.typicalMaxYears,
          })}`,
          `${ui.summaryCheckup}: ${checkupLabel(result.checkupCadence, ui)}`,
        ].join('\n')
      : '';

  // Life-stage horizontal band SVG metrics
  const bandW = 640;
  const bandH = 118;
  const bandPadX = 16;
  const bandBarY = 44;
  const bandBarH = 26;
  const bandInnerW = bandW - bandPadX * 2;

  return (
    <div className="split" dir={dir}>
      <div className="stack">
        <div className="panel stack">
          <div className="row" style={{ gap: 8, justifyContent: 'flex-start' }}>
            <IconSparkles size={18} aria-hidden />
            <h2>{ui.presetsLabel}</h2>
          </div>
          <div className="actions" role="group" aria-label={ui.presetsLabel}>
            {PET_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="btn"
                onClick={() => applyPreset(preset)}
              >
                {presetLabel(preset.id, ui)}
              </button>
            ))}
          </div>
        </div>

        <div className="panel stack">
          <div className="stack" style={{ gap: 8 }}>
            <span className="meta" style={{ fontWeight: 600 }}>
              {ui.speciesLabel}
            </span>
            <div className="actions" role="group" aria-label={ui.speciesLabel}>
              <button
                type="button"
                className="btn"
                aria-pressed={species === 'dog'}
                onClick={() => setSpecies('dog')}
              >
                {ui.speciesDog}
              </button>
              <button
                type="button"
                className="btn"
                aria-pressed={species === 'cat'}
                onClick={() => setSpecies('cat')}
              >
                {ui.speciesCat}
              </button>
            </div>
          </div>

          {species === 'dog' ? (
            <div className="stack" style={{ gap: 8 }}>
              <span className="meta" style={{ fontWeight: 600 }}>
                {ui.dogSizeLabel}
              </span>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))',
                  gap: 8,
                }}
                role="group"
                aria-label={ui.dogSizeLabel}
              >
                {DOG_SIZE_ORDER.map((sz) => {
                  const selected = dogSize === sz;
                  return (
                    <button
                      key={sz}
                      type="button"
                      className="btn"
                      aria-pressed={selected}
                      onClick={() => setDogSize(sz)}
                      style={{
                        flexDirection: 'column',
                        alignItems: 'flex-start',
                        gap: 2,
                        padding: '10px 12px',
                        textAlign: 'start',
                        borderColor: selected ? seriesColor(sz) : undefined,
                      }}
                    >
                      <span style={{ fontWeight: 700 }}>{sizeLabel(sz, ui)}</span>
                      <span className="meta" dir="ltr" style={{ fontSize: 12 }}>
                        {sizeRange(sz, ui)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="stack" style={{ gap: 8 }}>
              <span className="meta" style={{ fontWeight: 600 }}>
                {ui.catLifestyleLabel}
              </span>
              <div className="actions" role="group" aria-label={ui.catLifestyleLabel}>
                <button
                  type="button"
                  className="btn"
                  aria-pressed={catLifestyle === 'indoor'}
                  onClick={() => setCatLifestyle('indoor')}
                >
                  {ui.lifestyleIndoor}
                </button>
                <button
                  type="button"
                  className="btn"
                  aria-pressed={catLifestyle === 'outdoor'}
                  onClick={() => setCatLifestyle('outdoor')}
                >
                  {ui.lifestyleOutdoor}
                </button>
              </div>
              <p className="meta">
                {catLifestyle === 'indoor' ? ui.lifestyleIndoorHint : ui.lifestyleOutdoorHint}
              </p>
            </div>
          )}

          <div className="stack" style={{ gap: 8 }}>
            <span className="meta" style={{ fontWeight: 600 }}>
              {ui.inputModeLabel}
            </span>
            <div className="actions" role="group" aria-label={ui.inputModeLabel}>
              <button
                type="button"
                className="btn"
                aria-pressed={inputMode === 'age'}
                onClick={() => setInputMode('age')}
              >
                <IconCalculator size={17} aria-hidden />
                {ui.inputModeAge}
              </button>
              <button
                type="button"
                className="btn"
                aria-pressed={inputMode === 'birthdate'}
                onClick={() => setInputMode('birthdate')}
              >
                <IconCalendar size={17} aria-hidden />
                {ui.inputModeBirthdate}
              </button>
            </div>
          </div>

          {inputMode === 'age' ? (
            <div className="pair">
              <label>
                {ui.yearsLabel}
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={MAX_PET_AGE_YEARS}
                  step={1}
                  dir="ltr"
                  value={yearsInput}
                  onChange={(e) => setYearsInput(e.target.value)}
                />
              </label>
              <label>
                {ui.monthsLabel}
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={11}
                  step={1}
                  dir="ltr"
                  value={monthsInput}
                  onChange={(e) => setMonthsInput(e.target.value)}
                />
              </label>
            </div>
          ) : (
            <div className="stack" style={{ gap: 6 }}>
              <label>
                {ui.birthdateLabel}
                <input
                  type="date"
                  dir="ltr"
                  max={formatDateInputValue(referenceDate)}
                  value={birthdateInput}
                  onChange={(e) => setBirthdateInput(e.target.value)}
                />
              </label>
              <p className="meta">
                {fillTemplate(ui.referenceDateHint, {
                  date: formatDateInputValue(referenceDate),
                })}
              </p>
              {exactAge && (
                <p className="meta" style={{ fontWeight: 600 }}>
                  {fillTemplate(ui.exactAgeLine, {
                    years: exactAge.years,
                    months: exactAge.months,
                    days: exactAge.days,
                    totalDays: formatNumber(lang, exactAge.totalDays),
                  })}
                </p>
              )}
            </div>
          )}

          <div className="actions">
            <button type="button" className="btn" onClick={handleReset}>
              <IconRestore size={17} aria-hidden />
              {ui.resetButton}
            </button>
          </div>
        </div>
      </div>

      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: 10 }}>
          <h2>{ui.resultsHeading}</h2>
          {result && (
            <span
              style={{
                padding: '4px 10px',
                borderRadius: 999,
                fontSize: 12,
                fontWeight: 700,
                background: stageColor(result.stage),
                color: '#ffffff',
              }}
            >
              {stageLabel(result.stage, ui)}
            </span>
          )}
        </div>

        {errorMsg ? (
          <div
            className="row"
            role="alert"
            style={{ gap: 8, justifyContent: 'flex-start', color: 'var(--risk)' }}
          >
            <IconAlertTriangle size={18} aria-hidden />
            <span>{errorMsg}</span>
          </div>
        ) : (
          result &&
          chartData && (
            <div className="stack" aria-live="polite">
              <p className="meta" style={{ fontWeight: 600 }}>
                {heroSubtitle}
              </p>

              {/* Side-by-side comparison cards */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                  gap: 12,
                }}
              >
                <div
                  style={{
                    padding: 14,
                    borderRadius: 10,
                    border: '2px solid var(--blue)',
                    background: 'var(--soft)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--blue)' }}>
                    {result.species === 'dog' ? ui.cardVetTitle : ui.cardVetTitleCat}
                  </span>
                  <span
                    className="stat"
                    dir="ltr"
                    style={{ fontSize: 34, lineHeight: 1.05, fontVariantNumeric: 'tabular-nums' }}
                  >
                    {fmtNum(lang, result.vetHumanYears, 1)}
                  </span>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>{ui.humanYearsUnit}</span>
                  <span className="meta" style={{ fontSize: 12 }}>
                    {result.species === 'dog' ? ui.cardVetSubDog : ui.cardVetSubCat}
                  </span>
                </div>

                {result.species === 'dog' && (
                  <div
                    style={{
                      padding: 14,
                      borderRadius: 10,
                      border: '1px solid var(--border)',
                      background: 'var(--white)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                    }}
                  >
                    <span style={{ fontSize: 12, fontWeight: 700, color: '#0f766e' }}>
                      {ui.cardDnaTitle}
                    </span>
                    <span
                      className="stat"
                      dir="ltr"
                      style={{ fontSize: 34, lineHeight: 1.05, fontVariantNumeric: 'tabular-nums' }}
                    >
                      {result.dnaHumanYears !== null
                        ? fmtNum(lang, result.dnaHumanYears, 1)
                        : ui.notApplicable}
                    </span>
                    <span style={{ fontSize: 13, fontWeight: 600 }}>
                      {result.dnaHumanYears !== null ? ui.humanYearsUnit : ui.cardDnaTooYoung}
                    </span>
                    <span className="meta" style={{ fontSize: 12 }}>
                      {result.dnaDeltaVsVet !== null
                        ? formatDelta(result.dnaDeltaVsVet)
                        : ui.cardDnaSub}
                    </span>
                  </div>
                )}

                <div
                  style={{
                    padding: 14,
                    borderRadius: 10,
                    border: '1px solid var(--border)',
                    background: 'var(--white)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--slate)' }}>
                    {ui.cardMythTitle}
                  </span>
                  <span
                    className="stat"
                    dir="ltr"
                    style={{ fontSize: 34, lineHeight: 1.05, fontVariantNumeric: 'tabular-nums' }}
                  >
                    {fmtNum(lang, result.mythHumanYears, 1)}
                  </span>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>{ui.humanYearsUnit}</span>
                  <span className="meta" style={{ fontSize: 12 }}>
                    {formatDelta(result.mythDeltaVsVet)}
                  </span>
                </div>
              </div>

              <p className="meta" style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
                <IconInfoCircle size={16} aria-hidden style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{mythInsight}</span>
              </p>

              <div className="actions">
                <Copy common={common} text={summaryText}>
                  {ui.copySummary}
                </Copy>
              </div>

              {/* SVG 2: Life-Stage Horizontal Progress Band */}
              <div className="stack" style={{ gap: 8 }}>
                <div className="row" style={{ gap: 8, justifyContent: 'flex-start' }}>
                  <IconActivity size={18} aria-hidden />
                  <h3>{ui.lifeBandHeading}</h3>
                </div>
                <div
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    background: 'var(--white)',
                    padding: '10px 10px 6px',
                    overflow: 'hidden',
                  }}
                >
                  <svg
                    viewBox={`0 0 ${bandW} ${bandH}`}
                    role="img"
                    aria-label={ui.lifeBandAriaLabel}
                    style={{ width: '100%', height: 'auto', display: 'block' }}
                  >
                    <defs>
                      <clipPath id="pet-life-band-clip">
                        <rect
                          x={bandPadX}
                          y={bandBarY}
                          width={bandInnerW}
                          height={bandBarH}
                          rx={13}
                          ry={13}
                        />
                      </clipPath>
                    </defs>

                    <g clipPath="url(#pet-life-band-clip)">
                      {result.profile.stages.map((seg) => {
                        const segX =
                          bandPadX + (seg.startYears / result.profile.chartMaxYears) * bandInnerW;
                        const segW =
                          ((seg.endYears - seg.startYears) / result.profile.chartMaxYears) *
                          bandInnerW;
                        return (
                          <rect
                            key={seg.id}
                            x={segX}
                            y={bandBarY}
                            width={Math.max(1, segW)}
                            height={bandBarH}
                            fill={stageColor(seg.id)}
                            opacity={seg.id === result.stage ? 1 : 0.72}
                          />
                        );
                      })}
                    </g>

                    {/* Segment dividers and labels */}
                    {result.profile.stages.map((seg, idx) => {
                      const segX =
                        bandPadX + (seg.startYears / result.profile.chartMaxYears) * bandInnerW;
                      const segW =
                        ((seg.endYears - seg.startYears) / result.profile.chartMaxYears) *
                        bandInnerW;
                      const label = stageLabel(seg.id, ui);
                      const showInside = segW >= 82;
                      return (
                        <g key={`lbl-${seg.id}`}>
                          {idx > 0 && (
                            <line
                              x1={segX}
                              x2={segX}
                              y1={bandBarY}
                              y2={bandBarY + bandBarH}
                              stroke="#ffffff"
                              strokeWidth={2}
                            />
                          )}
                          {showInside && (
                            <text
                              x={segX + segW / 2}
                              y={bandBarY + bandBarH / 2 + 4}
                              textAnchor="middle"
                              fill="#ffffff"
                              fontSize={11}
                              fontWeight={700}
                            >
                              {label}
                            </text>
                          )}
                          <text
                            x={segX}
                            y={bandBarY + bandBarH + 19}
                            textAnchor={idx === 0 ? 'start' : 'middle'}
                            fill="var(--slate)"
                            fontSize={11}
                            style={{ fontVariantNumeric: 'tabular-nums' }}
                          >
                            {seg.startYears}
                          </text>
                        </g>
                      );
                    })}

                    {/* End axis tick */}
                    <text
                      x={bandPadX + bandInnerW}
                      y={bandBarY + bandBarH + 19}
                      textAnchor="end"
                      fill="var(--slate)"
                      fontSize={11}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {result.profile.chartMaxYears}
                    </text>

                    {/* User position marker */}
                    {(() => {
                      const markerX = bandPadX + result.lifeProgressFraction * bandInnerW;
                      const badgeW = 64;
                      const badgeX = Math.max(
                        bandPadX,
                        Math.min(bandPadX + bandInnerW - badgeW, markerX - badgeW / 2),
                      );
                      return (
                        <g>
                          <line
                            x1={markerX}
                            x2={markerX}
                            y1={28}
                            y2={bandBarY + bandBarH + 4}
                            stroke="var(--ink)"
                            strokeWidth={2.5}
                          />
                          <rect
                            x={badgeX}
                            y={6}
                            width={badgeW}
                            height={22}
                            rx={6}
                            fill="var(--ink)"
                          />
                          <text
                            x={badgeX + badgeW / 2}
                            y={21}
                            textAnchor="middle"
                            fill="var(--white)"
                            fontSize={11}
                            fontWeight={700}
                            style={{ fontVariantNumeric: 'tabular-nums' }}
                          >
                            {fmtNum(lang, result.ageYears, 1)}
                          </text>
                          <circle
                            cx={markerX}
                            cy={bandBarY + bandBarH / 2}
                            r={6}
                            fill="var(--white)"
                            stroke="var(--ink)"
                            strokeWidth={2.5}
                          />
                        </g>
                      );
                    })()}
                  </svg>
                </div>
                <div className="row" style={{ gap: 10, flexWrap: 'wrap', justifyContent: 'flex-start' }}>
                  {result.profile.stages.map((seg) => (
                    <span
                      key={`chip-${seg.id}`}
                      className="meta"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        fontWeight: seg.id === result.stage ? 700 : 400,
                      }}
                    >
                      <span
                        style={{
                          width: 9,
                          height: 9,
                          borderRadius: '50%',
                          background: stageColor(seg.id),
                          display: 'inline-block',
                        }}
                      />
                      {stageLabel(seg.id, ui)}
                    </span>
                  ))}
                </div>
                <p className="meta">{ui.lifeBandCaption}</p>
              </div>

              {/* Life-stage & care snapshot */}
              <div className="stack" style={{ gap: 8 }}>
                <div className="row" style={{ gap: 8, justifyContent: 'flex-start' }}>
                  <IconShieldCheck size={18} aria-hidden />
                  <h3>{ui.snapshotHeading}</h3>
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      padding: 12,
                      borderRadius: 8,
                      border: '1px solid var(--border)',
                      background: 'var(--white)',
                    }}
                  >
                    <p className="meta">{ui.seniorAgeLabel}</p>
                    <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {fillTemplate(ui.atAgeYears, {
                        age: result.profile.seniorThresholdYears,
                      })}
                    </strong>
                  </div>
                  <div
                    style={{
                      padding: 12,
                      borderRadius: 8,
                      border: '1px solid var(--border)',
                      background: 'var(--white)',
                    }}
                  >
                    <p className="meta">{ui.lifespanLabel}</p>
                    <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {fillTemplate(ui.yearsRange, {
                        min: result.profile.typicalMinYears,
                        max: result.profile.typicalMaxYears,
                      })}
                    </strong>
                  </div>
                  <div
                    style={{
                      padding: 12,
                      borderRadius: 8,
                      border: '1px solid var(--border)',
                      background: 'var(--white)',
                    }}
                  >
                    <p className="meta">{ui.checkupLabel}</p>
                    <strong>{checkupLabel(result.checkupCadence, ui)}</strong>
                  </div>
                  <div
                    style={{
                      padding: 12,
                      borderRadius: 8,
                      border: '1px solid var(--border)',
                      background: 'var(--white)',
                    }}
                  >
                    <p className="meta">{ui.nextStageLabel}</p>
                    <strong>
                      {result.nextStage
                        ? fillTemplate(ui.nextStageValue, {
                            stage: stageLabel(result.nextStage.id, ui),
                            years: fmtNum(lang, result.nextStage.yearsAway, 1),
                          })
                        : ui.topStageReached}
                    </strong>
                  </div>
                  <div
                    style={{
                      padding: 12,
                      borderRadius: 8,
                      border: '1px solid var(--border)',
                      background: 'var(--white)',
                    }}
                  >
                    <p className="meta">{ui.birthdayLabel}</p>
                    <strong>
                      {exactAge
                        ? fillTemplate(ui.birthdayValue, {
                            age: exactAge.nextBirthdayYears,
                            days: formatNumber(lang, exactAge.daysUntilNextBirthday),
                          })
                        : ui.birthdayHint}
                    </strong>
                  </div>
                  {result.nextHumanMilestone && (
                    <div
                      style={{
                        padding: 12,
                        borderRadius: 8,
                        border: '1px solid var(--border)',
                        background: 'var(--white)',
                      }}
                    >
                      <p className="meta">{ui.milestoneLabel}</p>
                      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {fillTemplate(ui.milestoneValue, {
                          humanAge: result.nextHumanMilestone.humanAge,
                          petAge: fmtNum(lang, result.nextHumanMilestone.petYearsNeeded, 1),
                          away: fmtNum(lang, result.nextHumanMilestone.yearsAway, 1),
                        })}
                      </strong>
                    </div>
                  )}
                </div>
              </div>

              {/* SVG 1: Aging Curve Comparison */}
              <div className="stack" style={{ gap: 8 }}>
                <div className="row" style={{ gap: 8, justifyContent: 'flex-start' }}>
                  <IconStar size={18} aria-hidden />
                  <h3>{ui.curveHeading}</h3>
                </div>
                <div
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    background: 'var(--white)',
                    padding: 10,
                    overflow: 'hidden',
                  }}
                >
                  <svg
                    viewBox={`0 0 ${chartData.width} ${chartData.height}`}
                    role="img"
                    aria-label={ui.curveAriaLabel}
                    style={{ width: '100%', height: 'auto', display: 'block' }}
                  >
                    {/* Horizontal gridlines & Y ticks */}
                    {chartData.yTicks.map((tick) => {
                      const plotH = chartData.height - chartData.padTop - chartData.padBottom;
                      const y = chartData.padTop + plotH - (tick / chartData.maxHumanAge) * plotH;
                      return (
                        <g key={`y-${tick}`}>
                          <line
                            x1={chartData.padLeft}
                            x2={chartData.width - chartData.padRight}
                            y1={y}
                            y2={y}
                            stroke="var(--rule)"
                            strokeWidth={1}
                          />
                          <text
                            x={chartData.padLeft - 8}
                            y={y + 4}
                            textAnchor="end"
                            fill="var(--slate)"
                            fontSize={11}
                            style={{ fontVariantNumeric: 'tabular-nums' }}
                          >
                            {tick}
                          </text>
                        </g>
                      );
                    })}

                    {/* X ticks */}
                    {chartData.xTicks.map((tick) => {
                      const plotW = chartData.width - chartData.padLeft - chartData.padRight;
                      const x = chartData.padLeft + (tick / chartData.maxPetAge) * plotW;
                      return (
                        <g key={`x-${tick}`}>
                          <line
                            x1={x}
                            x2={x}
                            y1={chartData.padTop}
                            y2={chartData.height - chartData.padBottom}
                            stroke="var(--rule)"
                            strokeWidth={tick === 0 ? 1.2 : 0.6}
                            opacity={tick === 0 ? 1 : 0.6}
                          />
                          <text
                            x={x}
                            y={chartData.height - chartData.padBottom + 16}
                            textAnchor="middle"
                            fill="var(--slate)"
                            fontSize={11}
                            style={{ fontVariantNumeric: 'tabular-nums' }}
                          >
                            {tick}
                          </text>
                        </g>
                      );
                    })}

                    {/* Axis titles */}
                    <text
                      x={(chartData.padLeft + chartData.width - chartData.padRight) / 2}
                      y={chartData.height - 6}
                      textAnchor="middle"
                      fill="var(--slate)"
                      fontSize={11}
                    >
                      {ui.curveAxisPet}
                    </text>

                    {/* Curves */}
                    {chartData.series.map((s) => (
                      <path
                        key={s.id}
                        d={s.pathD}
                        fill="none"
                        stroke={seriesColor(s.id)}
                        strokeWidth={s.active ? 3.2 : s.id === 'dna' ? 2.2 : 1.7}
                        strokeDasharray={s.dashed ? (s.id === 'dna' ? '6 4' : '4 4') : undefined}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        opacity={s.active ? 1 : s.id === 'myth' ? 0.65 : s.id === 'dna' ? 0.9 : 0.42}
                      />
                    ))}

                    {/* Vertical guide at user age */}
                    <line
                      x1={chartData.userMarker.x}
                      x2={chartData.userMarker.x}
                      y1={chartData.padTop}
                      y2={chartData.height - chartData.padBottom}
                      stroke={seriesColor(activeLegendId)}
                      strokeWidth={1.2}
                      strokeDasharray="3 3"
                      opacity={0.55}
                    />

                    {/* DNA marker dot (Dog mode) */}
                    {chartData.dnaUserMarker && (
                      <circle
                        cx={chartData.dnaUserMarker.x}
                        cy={chartData.dnaUserMarker.y}
                        r={4.5}
                        fill="#0f766e"
                        stroke="var(--white)"
                        strokeWidth={1.5}
                      />
                    )}

                    {/* Main vet curve user marker */}
                    <circle
                      cx={chartData.userMarker.x}
                      cy={chartData.userMarker.y}
                      r={9}
                      fill={seriesColor(activeLegendId)}
                      opacity={0.22}
                    />
                    <circle
                      cx={chartData.userMarker.x}
                      cy={chartData.userMarker.y}
                      r={5.5}
                      fill={seriesColor(activeLegendId)}
                      stroke="var(--white)"
                      strokeWidth={2}
                    />
                  </svg>
                </div>

                {/* Accessible HTML legend */}
                <div
                  className="row"
                  style={{ gap: 12, flexWrap: 'wrap', justifyContent: 'flex-start' }}
                >
                  {(species === 'dog'
                    ? [
                        ['small', ui.curveLegendSmall, false],
                        ['medium', ui.curveLegendMedium, false],
                        ['large', ui.curveLegendLarge, false],
                        ['giant', ui.curveLegendGiant, false],
                        ['dna', ui.curveLegendDna, true],
                        ['myth', ui.curveLegendMyth, true],
                      ]
                    : [
                        ['indoor', ui.curveLegendIndoor, false],
                        ['outdoor', ui.curveLegendOutdoor, false],
                        ['myth', ui.curveLegendMyth, true],
                      ]
                  ).map(([id, label, dashed]) => {
                    const key = id as string;
                    const active = key === activeLegendId;
                    return (
                      <span
                        key={key}
                        className="meta"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          fontWeight: active ? 700 : 400,
                        }}
                      >
                        <span
                          style={{
                            width: 16,
                            height: 0,
                            borderTop: `${active ? 3 : 2}px ${dashed ? 'dashed' : 'solid'} ${seriesColor(key)}`,
                            display: 'inline-block',
                          }}
                        />
                        {label as string}
                      </span>
                    );
                  })}
                  <span
                    className="meta"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700 }}
                  >
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: '50%',
                        background: seriesColor(activeLegendId),
                        display: 'inline-block',
                      }}
                    />
                    {ui.curveLegendYou}
                  </span>
                </div>

                {chartData.userMarker.clamped && (
                  <p className="meta">{ui.chartClampedNote}</p>
                )}
              </div>

              {/* Conversion Table (0-18 yrs) */}
              <div className="stack" style={{ gap: 8 }}>
                <div className="row" style={{ gap: 8, justifyContent: 'flex-start' }}>
                  <IconTable size={18} aria-hidden />
                  <h3>{ui.tableHeading}</h3>
                </div>
                <p className="meta">{ui.tableHint}</p>

                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">{ui.colPetAge}</th>
                        {species === 'dog' ? (
                          <>
                            <th
                              scope="col"
                              style={dogSize === 'small' ? { color: seriesColor('small') } : undefined}
                            >
                              {ui.colSmall}
                            </th>
                            <th
                              scope="col"
                              style={dogSize === 'medium' ? { color: seriesColor('medium') } : undefined}
                            >
                              {ui.colMedium}
                            </th>
                            <th
                              scope="col"
                              style={dogSize === 'large' ? { color: seriesColor('large') } : undefined}
                            >
                              {ui.colLarge}
                            </th>
                            <th
                              scope="col"
                              style={dogSize === 'giant' ? { color: seriesColor('giant') } : undefined}
                            >
                              {ui.colGiant}
                            </th>
                            <th scope="col">{ui.colDna}</th>
                          </>
                        ) : (
                          <>
                            <th
                              scope="col"
                              style={catLifestyle === 'indoor' ? { color: seriesColor('indoor') } : undefined}
                            >
                              {ui.colIndoor}
                            </th>
                            <th
                              scope="col"
                              style={catLifestyle === 'outdoor' ? { color: seriesColor('outdoor') } : undefined}
                            >
                              {ui.colOutdoor}
                            </th>
                          </>
                        )}
                        <th scope="col">{ui.colMyth}</th>
                        {species === 'cat' && <th scope="col">{ui.colStage}</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {conversionRows.map((row) => {
                        const isActiveRow = row.petAge === roundedAge;
                        return (
                          <tr
                            key={row.petAge}
                            style={
                              isActiveRow
                                ? { background: 'var(--soft)', fontWeight: 700 }
                                : undefined
                            }
                          >
                            <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                              {row.petAge}
                            </td>
                            {species === 'dog' ? (
                              <>
                                <td
                                  dir="ltr"
                                  style={{
                                    fontVariantNumeric: 'tabular-nums',
                                    fontWeight: dogSize === 'small' ? 700 : undefined,
                                    color: dogSize === 'small' ? seriesColor('small') : undefined,
                                  }}
                                >
                                  {row.small}
                                </td>
                                <td
                                  dir="ltr"
                                  style={{
                                    fontVariantNumeric: 'tabular-nums',
                                    fontWeight: dogSize === 'medium' ? 700 : undefined,
                                    color: dogSize === 'medium' ? seriesColor('medium') : undefined,
                                  }}
                                >
                                  {row.medium}
                                </td>
                                <td
                                  dir="ltr"
                                  style={{
                                    fontVariantNumeric: 'tabular-nums',
                                    fontWeight: dogSize === 'large' ? 700 : undefined,
                                    color: dogSize === 'large' ? seriesColor('large') : undefined,
                                  }}
                                >
                                  {row.large}
                                </td>
                                <td
                                  dir="ltr"
                                  style={{
                                    fontVariantNumeric: 'tabular-nums',
                                    fontWeight: dogSize === 'giant' ? 700 : undefined,
                                    color: dogSize === 'giant' ? seriesColor('giant') : undefined,
                                  }}
                                >
                                  {row.giant}
                                </td>
                                <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                                  {row.dna !== undefined && row.dna !== null
                                    ? fmtNum(lang, row.dna, 1)
                                    : ui.notApplicable}
                                </td>
                              </>
                            ) : (
                              <>
                                <td
                                  dir="ltr"
                                  style={{
                                    fontVariantNumeric: 'tabular-nums',
                                    fontWeight: catLifestyle === 'indoor' ? 700 : undefined,
                                    color:
                                      catLifestyle === 'indoor' ? seriesColor('indoor') : undefined,
                                  }}
                                >
                                  {row.indoor}
                                </td>
                                <td
                                  dir="ltr"
                                  style={{
                                    fontVariantNumeric: 'tabular-nums',
                                    fontWeight: catLifestyle === 'outdoor' ? 700 : undefined,
                                    color:
                                      catLifestyle === 'outdoor'
                                        ? seriesColor('outdoor')
                                        : undefined,
                                  }}
                                >
                                  {row.outdoor}
                                </td>
                              </>
                            )}
                            <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                              {row.myth}
                            </td>
                            {species === 'cat' && (
                              <td style={{ textAlign: isRtl ? 'right' : 'left' }}>
                                {stageLabel(row.stage, ui)}
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <p className="meta" style={{ fontStyle: 'italic' }}>
                {ui.disclaimer}
              </p>
            </div>
          )
        )}
      </div>
    </div>
  );
}
