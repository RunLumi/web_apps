import { useState } from 'react';
import {
  IconAdjustments,
  IconArrowsExchange,
  IconCircleCheck,
  IconInfoCircle,
  IconRefresh,
  IconSparkles,
  IconTable,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  APPAREL_CATEGORIES,
  buildSizeCardSummary,
  cmToIn,
  findBySystemValue,
  findClosestByCm,
  findClosestByIn,
  formatMondopointMm,
  getAthleticHalfSizeUp,
  getCategorySpec,
  getUniqueSystemOptions,
  inToCm,
  roundTo,
  type AccessoryKind,
  type ApparelCategoryId,
  type CategorySpec,
  type SizeRow,
  type SizeSystemId,
} from './sizing';

type MeasureUnit = 'cm' | 'in';

function formatDecimal(lang: AppProps['lang'], value: number, digits = 1): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function getCategoryLabel(ui: AppProps['ui'], category: ApparelCategoryId): string {
  switch (category) {
    case 'mens-shoes':
      return ui.catMensShoes;
    case 'womens-shoes':
      return ui.catWomensShoes;
    case 'kids-shoes':
      return ui.catKidsShoes;
    case 'mens-tops':
      return ui.catMensTops;
    case 'womens-tops':
      return ui.catWomensTops;
    case 'jeans-waist':
      return ui.catJeansWaist;
    case 'mens-suits':
      return ui.catMensSuits;
    case 'hats-gloves':
      return ui.catHatsGloves;
  }
}

function getSystemLabel(ui: AppProps['ui'], system: SizeSystemId): string {
  switch (system) {
    case 'us':
      return ui.sysUs;
    case 'uk':
      return ui.sysUk;
    case 'eu':
      return ui.sysEu;
    case 'jp':
      return ui.sysJp;
    case 'it':
      return ui.sysIt;
    case 'fr':
      return ui.sysFr;
    case 'alpha':
      return ui.sysAlpha;
    case 'usUk':
      return ui.sysUsUk;
    case 'cm':
      return ui.sysCm;
    case 'in':
      return ui.sysIn;
  }
}

function getMeasureLabel(ui: AppProps['ui'], kind: CategorySpec['measureKind']): string {
  switch (kind) {
    case 'foot':
      return ui.measureFoot;
    case 'chest':
      return ui.measureChest;
    case 'bust':
      return ui.measureBust;
    case 'waist':
      return ui.measureWaist;
    case 'head':
      return ui.measureHead;
    case 'palm':
      return ui.measurePalm;
  }
}

function MeasurementRuler({
  lang,
  ui,
  spec,
  activeCm,
  isValid,
}: {
  lang: AppProps['lang'];
  ui: AppProps['ui'];
  spec: CategorySpec;
  activeCm: number;
  isValid: boolean;
}) {
  const viewWidth = 640;
  const viewHeight = 128;
  const padLeft = 36;
  const padRight = 36;
  const usableWidth = viewWidth - padLeft - padRight;

  const rulerMinCm = Math.floor(spec.minCm) - 0.5;
  const rulerMaxCm = Math.ceil(spec.maxCm) + 0.5;
  const cmSpan = Math.max(1, rulerMaxCm - rulerMinCm);

  const cmToX = (cm: number): number => padLeft + ((cm - rulerMinCm) / cmSpan) * usableWidth;

  const startCmTick = Math.ceil(rulerMinCm * 2) / 2;
  const cmTicks: number[] = [];
  for (let v = startCmTick; v <= rulerMaxCm + 0.001; v += 0.5) {
    cmTicks.push(roundTo(v, 1));
  }

  const labelStepCm = cmSpan > 12 ? 2 : 1;

  const minInTick = Math.ceil(cmToIn(rulerMinCm) * 2) / 2;
  const maxInTick = Math.floor(cmToIn(rulerMaxCm) * 2) / 2;
  const inTicks: number[] = [];
  for (let v = minInTick; v <= maxInTick + 0.001; v += 0.5) {
    inTicks.push(roundTo(v, 1));
  }
  const inSpan = cmToIn(cmSpan);
  const labelStepIn = inSpan > 5 ? 1 : 0.5;

  const clampedCm = Math.min(rulerMaxCm, Math.max(rulerMinCm, activeCm));
  const markerX = cmToX(clampedCm);
  const markerCmText = `${formatDecimal(lang, activeCm, 1)} ${ui.unitCm}`;
  const markerInText = `${formatDecimal(lang, cmToIn(activeCm), 2)} ${ui.unitIn}`;

  const pillWidth = 138;
  const pillX = Math.min(viewWidth - pillWidth - 8, Math.max(8, markerX - pillWidth / 2));

  return (
    <div style={{ width: '100%', maxWidth: '100%', overflow: 'hidden', direction: 'ltr' }}>
      <svg
        role="img"
        aria-label={ui.rulerAriaLabel}
        viewBox={`0 0 ${viewWidth} ${viewHeight}`}
        width="100%"
        style={{ display: 'block', height: 'auto', maxWidth: '100%' }}
      >
        <rect
          x={padLeft}
          y={40}
          width={usableWidth}
          height={48}
          rx={6}
          fill="var(--surface, #f8fafc)"
          stroke="var(--border, #cbd5e1)"
          strokeWidth={1.5}
        />

        {isValid && (
          <rect
            x={padLeft + 1}
            y={41}
            width={Math.max(0, markerX - padLeft - 1)}
            height={46}
            rx={5}
            fill="var(--accent, #2563eb)"
            fillOpacity={0.14}
          />
        )}

        <text
          x={14}
          y={58}
          fontSize={11}
          fontWeight={700}
          fill="var(--muted, #64748b)"
          textAnchor="middle"
          style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
        >
          {ui.rulerTopLabel}
        </text>
        <text
          x={14}
          y={79}
          fontSize={11}
          fontWeight={700}
          fill="var(--muted, #64748b)"
          textAnchor="middle"
          style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
        >
          {ui.rulerBottomLabel}
        </text>

        {cmTicks.map((tick) => {
          const x = cmToX(tick);
          const isWhole = Number.isInteger(tick);
          const showLabel = isWhole && Math.round(tick) % labelStepCm === 0;
          return (
            <g key={`cm-${tick}`}>
              <line
                x1={x}
                y1={40}
                x2={x}
                y2={isWhole ? 56 : 48}
                stroke="var(--ink, #1e293b)"
                strokeOpacity={isWhole ? 0.75 : 0.35}
                strokeWidth={isWhole ? 1.4 : 1}
              />
              {showLabel && (
                <text
                  x={x}
                  y={67}
                  fontSize={10}
                  fill="var(--ink, #1e293b)"
                  textAnchor="middle"
                  style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                >
                  {tick}
                </text>
              )}
            </g>
          );
        })}

        {inTicks.map((tick) => {
          const x = cmToX(inToCm(tick));
          if (x < padLeft || x > padLeft + usableWidth) return null;
          const isWhole = Number.isInteger(tick);
          const showLabel =
            labelStepIn === 0.5 ? true : isWhole;
          return (
            <g key={`in-${tick}`}>
              <line
                x1={x}
                y1={88}
                x2={x}
                y2={isWhole ? 74 : 80}
                stroke="var(--muted, #475569)"
                strokeOpacity={isWhole ? 0.75 : 0.4}
                strokeWidth={isWhole ? 1.3 : 1}
              />
              {showLabel && (
                <text
                  x={x}
                  y={104}
                  fontSize={10}
                  fill="var(--muted, #475569)"
                  textAnchor="middle"
                  style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                >
                  {tick}
                </text>
              )}
            </g>
          );
        })}

        {isValid && (
          <g>
            <line
              x1={markerX}
              y1={30}
              x2={markerX}
              y2={92}
              stroke="var(--accent, #2563eb)"
              strokeWidth={2.5}
            />
            <polygon
              points={`${markerX - 5},34 ${markerX + 5},34 ${markerX},42`}
              fill="var(--accent, #2563eb)"
            />
            <rect
              x={pillX}
              y={4}
              width={pillWidth}
              height={24}
              rx={12}
              fill="var(--accent, #2563eb)"
            />
            <text
              x={pillX + pillWidth / 2}
              y={20}
              fontSize={11}
              fontWeight={700}
              fill="#ffffff"
              textAnchor="middle"
              style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
            >
              {markerCmText} · {markerInText}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const [category, setCategory] = useState<ApparelCategoryId>('mens-shoes');
  const [accessoryKind, setAccessoryKind] = useState<AccessoryKind>('hats');

  const initialSpec = getCategorySpec('mens-shoes', 'hats');
  const initialRow = initialSpec.rows[initialSpec.defaultRowIndex];

  const [sourceSystem, setSourceSystem] = useState<SizeSystemId>(initialSpec.defaultSystem);
  const [selectedRowId, setSelectedRowId] = useState<string>(initialRow.id);
  const [measureUnit, setMeasureUnit] = useState<MeasureUnit>('cm');
  const [measureInput, setMeasureInput] = useState<string>(initialRow.cm.toFixed(1));
  const [inputMode, setInputMode] = useState<'size' | 'measure'>('size');

  const spec = getCategorySpec(category, accessoryKind);
  const defaultRow = spec.rows[spec.defaultRowIndex];

  const applyCategoryDefaults = (nextCategory: ApparelCategoryId, nextAccessory: AccessoryKind) => {
    const nextSpec = getCategorySpec(nextCategory, nextAccessory);
    const nextDefault = nextSpec.rows[nextSpec.defaultRowIndex];
    setCategory(nextCategory);
    setAccessoryKind(nextAccessory);
    setSourceSystem(nextSpec.defaultSystem);
    setSelectedRowId(nextDefault.id);
    setInputMode('size');
    setMeasureInput(
      measureUnit === 'cm'
        ? nextDefault.cm.toFixed(1)
        : nextDefault.inches.toFixed(2),
    );
  };

  const selectRow = (row: SizeRow, nextMode: 'size' | 'measure' = 'size') => {
    setSelectedRowId(row.id);
    setInputMode(nextMode);
    setMeasureInput(
      measureUnit === 'cm'
        ? row.cm.toFixed(1)
        : row.inches.toFixed(2),
    );
  };

  const parsedMeasure = measureInput.trim() === '' ? Number.NaN : Number(measureInput);
  let matchedRow: SizeRow | null = null;
  let errorMessage = '';

  if (inputMode === 'measure') {
    if (measureUnit === 'cm') {
      matchedRow = findClosestByCm(spec.rows, parsedMeasure);
      if (!matchedRow) {
        errorMessage = `${ui.errorRangeCm} ${formatDecimal(lang, spec.minCm, 1)}–${formatDecimal(lang, spec.maxCm, 1)} ${ui.unitCm}`;
      }
    } else {
      matchedRow = findClosestByIn(spec.rows, parsedMeasure);
      if (!matchedRow) {
        errorMessage = `${ui.errorRangeIn} ${formatDecimal(lang, spec.minIn, 2)}–${formatDecimal(lang, spec.maxIn, 2)} ${ui.unitIn}`;
      }
    }
  } else {
    matchedRow = spec.rows.find((r) => r.id === selectedRowId) ?? defaultRow;
  }

  const activeMeasureCm =
    inputMode === 'measure' && Number.isFinite(parsedMeasure)
      ? measureUnit === 'cm'
        ? parsedMeasure
        : inToCm(parsedMeasure)
      : (matchedRow?.cm ?? defaultRow.cm);

  const sliderValue =
    measureUnit === 'cm'
      ? Math.min(spec.maxCm, Math.max(spec.minCm, roundTo(activeMeasureCm, 1)))
      : Math.min(spec.maxIn, Math.max(spec.minIn, roundTo(cmToIn(activeMeasureCm), 2)));

  const handleSystemChange = (nextSystem: SizeSystemId) => {
    setSourceSystem(nextSystem);
    if (nextSystem === 'cm' || nextSystem === 'in') {
      setMeasureUnit(nextSystem);
      setInputMode('measure');
      const anchor = matchedRow ?? defaultRow;
      setMeasureInput(
        nextSystem === 'cm' ? anchor.cm.toFixed(1) : anchor.inches.toFixed(2),
      );
    } else {
      setInputMode('size');
      if (matchedRow) {
        setSelectedRowId(matchedRow.id);
      }
    }
  };

  const handleUnitToggle = (nextUnit: MeasureUnit) => {
    if (nextUnit === measureUnit) return;
    setMeasureUnit(nextUnit);
    const anchor = matchedRow ?? defaultRow;
    if (inputMode === 'measure' && Number.isFinite(parsedMeasure)) {
      const converted = nextUnit === 'cm' ? inToCm(parsedMeasure) : cmToIn(parsedMeasure);
      setMeasureInput(nextUnit === 'cm' ? converted.toFixed(1) : converted.toFixed(2));
    } else {
      setMeasureInput(nextUnit === 'cm' ? anchor.cm.toFixed(1) : anchor.inches.toFixed(2));
    }
  };

  const handleSizeDropdownChange = (val: string) => {
    const found = findBySystemValue(spec.rows, sourceSystem, val);
    if (found) {
      selectRow(found, 'size');
    }
  };

  const handleSliderOrInput = (nextValue: string) => {
    setInputMode('measure');
    setMeasureInput(nextValue);
    const parsed = nextValue.trim() === '' ? Number.NaN : Number(nextValue);
    const found =
      measureUnit === 'cm'
        ? findClosestByCm(spec.rows, parsed)
        : findClosestByIn(spec.rows, parsed);
    if (found) {
      setSelectedRowId(found.id);
    }
  };

  const uniqueOptions = getUniqueSystemOptions(spec.rows, sourceSystem);
  const currentDropdownValue = matchedRow?.values[sourceSystem] ?? uniqueOptions[0] ?? '';

  const isShoe =
    category === 'mens-shoes' || category === 'womens-shoes' || category === 'kids-shoes';
  const athleticUp = matchedRow ? getAthleticHalfSizeUp(category, matchedRow) : null;

  const activeRow = matchedRow;
  const summaryItems: { label: string; value: string }[] = activeRow
    ? spec.systems.map((sys) => ({
        label: getSystemLabel(ui, sys),
        value:
          sys === 'cm'
            ? `${formatDecimal(lang, activeRow.cm, 1)} ${ui.unitCm}`
            : sys === 'in'
              ? `${formatDecimal(lang, activeRow.inches, category === 'jeans-waist' || category === 'mens-suits' ? 0 : 2)} ${ui.unitIn}`
              : (activeRow.values[sys] ?? ''),
      }))
    : [];

  const copySummary = activeRow
    ? buildSizeCardSummary(
        `${ui.copySummaryTitle} — ${getCategoryLabel(ui, category)}${category === 'hats-gloves' ? ` (${accessoryKind === 'hats' ? ui.accessoryHats : ui.accessoryGloves})` : ''}`,
        [
          ...summaryItems,
          ...(isShoe
            ? [
                {
                  label: ui.mondopointLabel,
                  value: `${formatMondopointMm(activeRow.cm)} ${ui.unitMm}`,
                },
              ]
            : []),
        ],
        athleticUp
          ? `${ui.athleticRecommendedLabel}: ${ui.sysUs} ${athleticUp.values.us} · ${ui.sysEu} ${athleticUp.values.eu} · ${ui.sysUk} ${athleticUp.values.uk}`
          : undefined,
      )
    : '';

  const tabularStyle = {
    direction: 'ltr' as const,
    fontVariantNumeric: 'tabular-nums' as const,
  };

  return (
    <div className="stack" dir={dir}>
      <nav aria-label={ui.categoryNavLabel}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.5rem',
          }}
        >
          {APPAREL_CATEGORIES.map((catId) => {
            const active = catId === category;
            return (
              <button
                key={catId}
                type="button"
                className={active ? 'btn primary' : 'btn'}
                aria-pressed={active}
                onClick={() => applyCategoryDefaults(catId, accessoryKind)}
              >
                {getCategoryLabel(ui, catId)}
              </button>
            );
          })}
        </div>
      </nav>

      {category === 'hats-gloves' && (
        <div className="actions" role="group" aria-label={ui.accessoryGroupLabel}>
          <button
            type="button"
            className={accessoryKind === 'hats' ? 'btn primary' : 'btn'}
            aria-pressed={accessoryKind === 'hats'}
            onClick={() => applyCategoryDefaults('hats-gloves', 'hats')}
          >
            {ui.accessoryHats}
          </button>
          <button
            type="button"
            className={accessoryKind === 'gloves' ? 'btn primary' : 'btn'}
            aria-pressed={accessoryKind === 'gloves'}
            onClick={() => applyCategoryDefaults('hats-gloves', 'gloves')}
          >
            {ui.accessoryGloves}
          </button>
        </div>
      )}

      <div className="split">
        <div className="stack">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconAdjustments size={20} aria-hidden="true" />
            <span>{ui.inputHeading}</span>
          </h2>

          <label>
            {ui.systemLabel}
            <select
              value={sourceSystem}
              onChange={(e) => handleSystemChange(e.target.value as SizeSystemId)}
            >
              {spec.systems.map((sys) => (
                <option key={sys} value={sys}>
                  {getSystemLabel(ui, sys)}
                </option>
              ))}
            </select>
          </label>

          {sourceSystem !== 'cm' && sourceSystem !== 'in' && (
            <label>
              {ui.sizeSelectLabel} ({getSystemLabel(ui, sourceSystem)})
              <select
                value={currentDropdownValue}
                onChange={(e) => handleSizeDropdownChange(e.target.value)}
              >
                {uniqueOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="panel stack">
            <div className="row" style={{ alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <span>{ui.measureUnitLabel}</span>
              <div className="actions" style={{ margin: 0 }}>
                <button
                  type="button"
                  className={measureUnit === 'cm' ? 'btn primary' : 'btn'}
                  aria-pressed={measureUnit === 'cm'}
                  onClick={() => handleUnitToggle('cm')}
                >
                  {ui.unitCm}
                </button>
                <button
                  type="button"
                  className={measureUnit === 'in' ? 'btn primary' : 'btn'}
                  aria-pressed={measureUnit === 'in'}
                  onClick={() => handleUnitToggle('in')}
                >
                  {ui.unitIn}
                </button>
              </div>
            </div>

            <label className="range">
              <span className="row">
                <span>{measureUnit === 'cm' ? ui.sliderLabelCm : ui.sliderLabelIn}</span>
                <strong style={tabularStyle}>
                  {formatDecimal(lang, sliderValue, measureUnit === 'cm' ? 1 : 2)}{' '}
                  {measureUnit === 'cm' ? ui.unitCm : ui.unitIn}
                </strong>
              </span>
              <input
                type="range"
                aria-label={measureUnit === 'cm' ? ui.sliderLabelCm : ui.sliderLabelIn}
                min={measureUnit === 'cm' ? spec.minCm : spec.minIn}
                max={measureUnit === 'cm' ? spec.maxCm : spec.maxIn}
                step={measureUnit === 'cm' ? spec.stepCm : spec.stepIn}
                value={sliderValue}
                onChange={(e) => handleSliderOrInput(e.target.value)}
              />
            </label>

            <label>
              {measureUnit === 'cm' ? ui.directInputLabelCm : ui.directInputLabelIn}
              <input
                type="number"
                min={measureUnit === 'cm' ? spec.minCm : spec.minIn}
                max={measureUnit === 'cm' ? spec.maxCm : spec.maxIn}
                step={measureUnit === 'cm' ? 0.1 : 0.05}
                value={measureInput}
                onChange={(e) => handleSliderOrInput(e.target.value)}
                style={tabularStyle}
              />
            </label>

            <p className="meta" style={tabularStyle}>
              {ui.rangeBoundsLabel}:{' '}
              {measureUnit === 'cm'
                ? `${formatDecimal(lang, spec.minCm, 1)}–${formatDecimal(lang, spec.maxCm, 1)} ${ui.unitCm}`
                : `${formatDecimal(lang, spec.minIn, 2)}–${formatDecimal(lang, spec.maxIn, 2)} ${ui.unitIn}`}
            </p>
          </div>

          {errorMessage && (
            <p role="alert" style={{ fontWeight: 600 }}>
              {errorMessage}
            </p>
          )}

          <div className="actions">
            <button
              type="button"
              className="btn"
              onClick={() => applyCategoryDefaults(category, accessoryKind)}
            >
              <IconRefresh size={18} aria-hidden="true" />
              {ui.resetBtn}
            </button>
          </div>
        </div>

        <div className="panel stack">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconArrowsExchange size={20} aria-hidden="true" />
            <span>{ui.resultHeading}</span>
          </h2>

          {activeRow ? (
            <>
              <div aria-live="polite" className="stack">
                <span className="stat" style={tabularStyle}>
                  {getSystemLabel(ui, sourceSystem)}{' '}
                  {activeRow.values[sourceSystem] ?? ''}
                  {sourceSystem === 'cm' ? ` ${ui.unitCm}` : sourceSystem === 'in' ? ` ${ui.unitIn}` : ''}
                </span>
                <p className="meta">
                  {ui.matchedMeasureLabel} ({getMeasureLabel(ui, spec.measureKind)}):{' '}
                  <strong style={tabularStyle}>
                    {formatDecimal(lang, activeRow.cm, 1)} {ui.unitCm} /{' '}
                    {formatDecimal(lang, activeRow.inches, 2)} {ui.unitIn}
                  </strong>
                  {isShoe && (
                    <>
                      {' · '}
                      {ui.mondopointLabel}:{' '}
                      <strong style={tabularStyle}>
                        {formatMondopointMm(activeRow.cm)} {ui.unitMm}
                      </strong>
                    </>
                  )}
                </p>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(112px, 1fr))',
                  gap: '0.625rem',
                }}
              >
                {spec.systems.map((sys) => {
                  const isSource = sys === sourceSystem;
                  const val = activeRow.values[sys] ?? '';
                  const displayVal =
                    sys === 'cm'
                      ? formatDecimal(lang, activeRow.cm, 1)
                      : sys === 'in'
                        ? formatDecimal(
                            lang,
                            activeRow.inches,
                            category === 'jeans-waist' || category === 'mens-suits' ? 0 : 2,
                          )
                        : val;
                  return (
                    <div
                      key={sys}
                      className="panel"
                      style={{
                        padding: '0.75rem',
                        borderWidth: isSource ? '2px' : '1px',
                        borderColor: isSource ? 'var(--accent, #2563eb)' : undefined,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.25rem',
                      }}
                    >
                      <span
                        className="meta"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.25rem',
                        }}
                      >
                        <span>{getSystemLabel(ui, sys)}</span>
                        {isSource && (
                          <span
                            title={ui.colSelected}
                            aria-label={ui.colSelected}
                            style={{ display: 'inline-flex', alignItems: 'center' }}
                          >
                            <IconCircleCheck size={14} aria-hidden="true" />
                          </span>
                        )}
                      </span>
                      <strong
                        style={{
                          ...tabularStyle,
                          fontSize: '1.35rem',
                          lineHeight: 1.2,
                        }}
                      >
                        {displayVal}
                        {sys === 'cm' ? ` ${ui.unitCm}` : sys === 'in' ? ` ${ui.unitIn}` : ''}
                      </strong>
                    </div>
                  );
                })}
              </div>

              {athleticUp && (
                <div className="panel stack" style={{ padding: '0.85rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700 }}>
                    <IconSparkles size={18} aria-hidden="true" />
                    <span>{ui.athleticTipHeading}</span>
                  </div>
                  <p className="meta">{ui.athleticTipBody}</p>
                  <p style={tabularStyle}>
                    {ui.athleticRecommendedLabel}:{' '}
                    <strong>
                      {ui.sysUs} {athleticUp.values.us} · {ui.sysUk} {athleticUp.values.uk} ·{' '}
                      {ui.sysEu} {athleticUp.values.eu}
                      {athleticUp.values.jp ? ` · ${ui.sysJp} ${athleticUp.values.jp}` : ''}
                    </strong>
                  </p>
                </div>
              )}

              <div className="panel stack" style={{ padding: '0.85rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700 }}>
                  <IconInfoCircle size={18} aria-hidden="true" />
                  <span>{ui.brandNoteHeading}</span>
                </div>
                <p className="meta">{ui.brandNoteBody}</p>
                {category === 'kids-shoes' && <p className="meta">{ui.kidsNoteBody}</p>}
                {category === 'hats-gloves' && (
                  <p className="meta">
                    {accessoryKind === 'hats' ? ui.hatMeasureNote : ui.gloveMeasureNote}
                  </p>
                )}
              </div>

              <div className="actions">
                <Copy common={common} text={copySummary}>
                  {ui.copyButtonLabel}
                </Copy>
              </div>
            </>
          ) : (
            <p className="meta">{ui.noMatchPrompt}</p>
          )}
        </div>
      </div>

      {spec.hasRuler && (
        <div className="panel stack">
          <h3>{ui.rulerHeading}</h3>
          <MeasurementRuler
            lang={lang}
            ui={ui}
            spec={spec}
            activeCm={activeMeasureCm}
            isValid={matchedRow !== null}
          />
          {isShoe && (
            <p className="meta">{ui.mondopointExplain}</p>
          )}
        </div>
      )}

      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
            <IconTable size={19} aria-hidden="true" />
            <span>{ui.tableHeading}</span>
          </h3>
          <span className="meta">{ui.tableHint}</span>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {spec.systems.map((sys) => (
                  <th key={sys}>{getSystemLabel(ui, sys)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {spec.rows.map((row) => {
                const isActive = matchedRow?.id === row.id;
                return (
                  <tr
                    key={row.id}
                    className={isActive ? 'active' : undefined}
                    aria-current={isActive ? 'true' : undefined}
                    onClick={() => selectRow(row, 'size')}
                    style={{ cursor: 'pointer' }}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        selectRow(row, 'size');
                      }
                    }}
                  >
                    {spec.systems.map((sys) => (
                      <td key={sys} style={tabularStyle}>
                        {sys === 'cm'
                          ? formatDecimal(lang, row.cm, 1)
                          : sys === 'in'
                            ? formatDecimal(
                                lang,
                                row.inches,
                                category === 'jeans-waist' || category === 'mens-suits' ? 0 : 2,
                              )
                            : (row.values[sys] ?? '')}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
