import { useId, useMemo, useState } from 'react';
import {
  IconAlertTriangle,
  IconArrowsExchange,
  IconCheck,
  IconRestore,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_NEW_CODE,
  DEFAULT_ORIGINAL_CODE,
  TIRE_PRESETS,
  compareTires,
  formatNumber,
  formatSigned,
  formatTireCode,
  invalidInput,
  parseTireField,
  parseTireString,
  type MetricDelta,
  type TireComparison,
  type TireErrorCode,
  type TireField,
  type TirePreset,
  type TireSide,
  type TireSpec,
  type UnitSystem,
} from './tire';

type TireInputState = {
  code: string;
  width: string;
  aspect: string;
  rim: string;
  mode: 'code' | 'fields';
};

function makeStateFromCode(code: string): TireInputState {
  const parsed = parseTireString(code);
  if (!parsed.ok) {
    return { code, width: '', aspect: '', rim: '', mode: 'code' };
  }
  return {
    code: formatTireCode(parsed.value),
    width: formatNumber(parsed.value.widthMm, 1),
    aspect: formatNumber(parsed.value.aspectRatioPct, 1),
    rim: formatNumber(parsed.value.rimInches, 1),
    mode: 'code',
  };
}

function resolveTireInput(
  state: TireInputState,
  side: TireSide,
): ReturnType<typeof parseTireString> {
  if (state.mode === 'code') {
    return parseTireString(state.code, side);
  }
  const w = parseTireField(state.width, 'widthMm', side);
  if (!w.ok) return w;
  const a = parseTireField(state.aspect, 'aspectRatioPct', side);
  if (!a.ok) return a;
  const r = parseTireField(state.rim, 'rimInches', side);
  if (!r.ok) return r;
  return {
    ok: true,
    value: {
      widthMm: w.value,
      aspectRatioPct: a.value,
      rimInches: r.value,
    } satisfies TireSpec,
  };
}

function presetLabel(ui: Record<string, string>, id: TirePreset['id']): string {
  switch (id) {
    case 'sedanPlusOne':
      return ui.presetSedanPlusOne;
    case 'economyPlusOne':
      return ui.presetEconomyPlusOne;
    case 'hatchLowProfile':
      return ui.presetHatchLowProfile;
    case 'sportPlusOne':
      return ui.presetSportPlusOne;
    case 'suvOversize':
      return ui.presetSuvOversize;
  }
}

function formatErrorMessage(
  ui: Record<string, string>,
  error: TireErrorCode,
  field?: TireField,
  side?: TireSide,
): string {
  const sideText =
    side === 'original' ? ui.errSideOriginal : side === 'new' ? ui.errSideNew : '';

  const fieldText =
    field === 'code'
      ? ui.errFieldCode
      : field === 'widthMm'
        ? ui.errFieldWidth
        : field === 'aspectRatioPct'
          ? ui.errFieldAspect
          : field === 'rimInches'
            ? ui.errFieldRim
            : '';

  let body = ui.errInvalidNumber;
  if (error === 'empty') {
    body = ui.errEmpty;
  } else if (error === 'invalid_format') {
    body = ui.errInvalidFormat;
  } else if (error === 'out_of_range') {
    if (field === 'widthMm') body = ui.errRangeWidth;
    else if (field === 'aspectRatioPct') body = ui.errRangeAspect;
    else if (field === 'rimInches') body = ui.errRangeRim;
  }

  return [sideText, fieldText, body].filter(Boolean).join(' ');
}

function formatDimension(
  mm: number,
  inches: number,
  unitSystem: UnitSystem,
  ui: Record<string, string>,
): string {
  if (unitSystem === 'imperial') {
    return `${inches.toFixed(2)} ${ui.unitIn}`;
  }
  return `${mm.toFixed(1)} ${ui.unitMm}`;
}

function formatDeltaDimension(
  delta: MetricDelta,
  unitSystem: UnitSystem,
  ui: Record<string, string>,
): string {
  if (unitSystem === 'imperial') {
    return `${formatSigned(delta.inches, 2)} ${ui.unitIn}`;
  }
  return `${formatSigned(delta.mm, 1)} ${ui.unitMm}`;
}

function WheelOverlayDiagram({
  comparison,
  ui,
}: {
  comparison: TireComparison;
  ui: Record<string, string>;
}) {
  const cx = 160;
  const cy = 128;
  const maxRadiusPx = 104;
  const maxDiameterMm = Math.max(comparison.original.diameterMm, comparison.next.diameterMm);
  const scale = maxRadiusPx / (maxDiameterMm / 2);

  const origTireR = (comparison.original.diameterMm / 2) * scale;
  const origRimR = (comparison.original.rimMm / 2) * scale;
  const nextTireR = (comparison.next.diameterMm / 2) * scale;
  const nextRimR = (comparison.next.rimMm / 2) * scale;

  const newStroke = comparison.withinSafeLimit ? '#059669' : '#d97706';
  const newFill = comparison.withinSafeLimit
    ? 'rgba(5, 150, 105, 0.14)'
    : 'rgba(217, 119, 6, 0.16)';

  const origBigger = comparison.original.diameterMm >= comparison.next.diameterMm;

  const outerOrig = (
    <g key="orig">
      <circle
        cx={cx}
        cy={cy}
        r={origTireR}
        fill="rgba(37, 99, 235, 0.14)"
        stroke="#2563eb"
        strokeWidth={2.5}
      />
      <circle
        cx={cx}
        cy={cy}
        r={origRimR}
        fill="rgba(255, 255, 255, 0.72)"
        stroke="#2563eb"
        strokeWidth={2}
      />
    </g>
  );

  const outerNext = (
    <g key="next">
      <circle
        cx={cx}
        cy={cy}
        r={nextTireR}
        fill={newFill}
        stroke={newStroke}
        strokeWidth={2.5}
        strokeDasharray="7 4"
      />
      <circle
        cx={cx}
        cy={cy}
        r={nextRimR}
        fill="rgba(255, 255, 255, 0.48)"
        stroke={newStroke}
        strokeWidth={2}
        strokeDasharray="6 4"
      />
    </g>
  );

  return (
    <div className="stack" style={{ gap: '0.6rem' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          padding: '0.5rem',
          borderRadius: '0.5rem',
          border: '1px dashed var(--line, #cbd5e1)',
        }}
      >
        <svg
          role="img"
          aria-label={ui.overlayAria}
          viewBox="0 0 320 256"
          style={{ width: '100%', maxWidth: '320px', height: 'auto', display: 'block' }}
        >
          <line
            x1={cx - maxRadiusPx - 14}
            y1={cy}
            x2={cx + maxRadiusPx + 14}
            y2={cy}
            stroke="rgba(100, 116, 139, 0.35)"
            strokeWidth={1}
            strokeDasharray="3 3"
          />
          <line
            x1={cx}
            y1={cy - maxRadiusPx - 14}
            x2={cx}
            y2={cy + maxRadiusPx + 14}
            stroke="rgba(100, 116, 139, 0.35)"
            strokeWidth={1}
            strokeDasharray="3 3"
          />
          {origBigger ? [outerOrig, outerNext] : [outerNext, outerOrig]}
          <circle cx={cx} cy={cy} r={4} fill="#334155" />
        </svg>
      </div>

      <div
        className="row"
        style={{ justifyContent: 'center', flexWrap: 'wrap', gap: '1rem', fontSize: '0.85rem' }}
      >
        <span className="row" style={{ gap: '0.4rem', alignItems: 'center' }}>
          <span
            aria-hidden="true"
            style={{
              display: 'inline-block',
              width: 14,
              height: 4,
              background: '#2563eb',
              borderRadius: 2,
            }}
          />
          <span>
            {ui.legendOriginal}{' '}
            <strong dir="ltr">{comparison.original.code}</strong>
          </span>
        </span>
        <span className="row" style={{ gap: '0.4rem', alignItems: 'center' }}>
          <span
            aria-hidden="true"
            style={{
              display: 'inline-block',
              width: 14,
              height: 0,
              borderTop: `3px dashed ${newStroke}`,
            }}
          />
          <span>
            {ui.legendNew}{' '}
            <strong dir="ltr">{comparison.next.code}</strong>
          </span>
        </span>
      </div>
    </div>
  );
}

export default function App({ ui, common }: AppProps) {
  const [unitSystem, setUnitSystem] = useState<UnitSystem>('metric');
  const [originalState, setOriginalState] = useState<TireInputState>(() =>
    makeStateFromCode(DEFAULT_ORIGINAL_CODE),
  );
  const [newState, setNewState] = useState<TireInputState>(() =>
    makeStateFromCode(DEFAULT_NEW_CODE),
  );

  const originalParsed = useMemo(
    () => resolveTireInput(originalState, 'original'),
    [originalState],
  );
  const newParsed = useMemo(() => resolveTireInput(newState, 'new'), [newState]);
  const originalInvalid = invalidInput(originalParsed, originalState.mode);
  const newInvalid = invalidInput(newParsed, newState.mode);
  const originalErrorId = useId();
  const newErrorId = useId();

  const comparisonResult = useMemo(() => {
    if (!originalParsed.ok) return originalParsed;
    if (!newParsed.ok) return newParsed;
    return compareTires(originalParsed.value, newParsed.value);
  }, [originalParsed, newParsed]);

  const comparison = comparisonResult.ok ? comparisonResult.value : null;

  function updateCode(
    side: TireSide,
    value: string,
    setter: (next: TireInputState) => void,
    current: TireInputState,
  ) {
    const parsed = parseTireString(value, side);
    if (parsed.ok) {
      setter({
        code: value,
        width: formatNumber(parsed.value.widthMm, 1),
        aspect: formatNumber(parsed.value.aspectRatioPct, 1),
        rim: formatNumber(parsed.value.rimInches, 1),
        mode: 'code',
      });
      return;
    }
    setter({ ...current, code: value, mode: 'code' });
  }

  function updateField(
    side: TireSide,
    fieldKey: 'width' | 'aspect' | 'rim',
    value: string,
    setter: (next: TireInputState) => void,
    current: TireInputState,
  ) {
    const draft: TireInputState = { ...current, [fieldKey]: value, mode: 'fields' };
    const resolved = resolveTireInput(draft, side);
    if (resolved.ok) {
      draft.code = formatTireCode(resolved.value);
    }
    setter(draft);
  }

  function handlePreset(preset: TirePreset) {
    setOriginalState(makeStateFromCode(preset.original));
    setNewState(makeStateFromCode(preset.next));
  }

  function handleSwap() {
    setOriginalState(newState);
    setNewState(originalState);
  }

  function handleReset() {
    setUnitSystem('metric');
    setOriginalState(makeStateFromCode(DEFAULT_ORIGINAL_CODE));
    setNewState(makeStateFromCode(DEFAULT_NEW_CODE));
  }

  const speedUnit = unitSystem === 'imperial' ? ui.unitMph : ui.unitKmh;

  const activePresetId =
    comparison &&
    TIRE_PRESETS.find(
      (p) => p.original === comparison.original.code && p.next === comparison.next.code,
    )?.id;

  const summaryText = comparison
    ? [
        ui.summaryLineTitle,
        `${ui.summaryLineOriginal}: ${comparison.original.code} (${comparison.original.diameterMm.toFixed(1)} ${ui.unitMm} / ${comparison.original.diameterIn.toFixed(2)} ${ui.unitIn})`,
        `${ui.summaryLineNew}: ${comparison.next.code} (${comparison.next.diameterMm.toFixed(1)} ${ui.unitMm} / ${comparison.next.diameterIn.toFixed(2)} ${ui.unitIn})`,
        `${ui.summaryLineDiameterDiff}: ${formatSigned(comparison.diameterDelta.mm, 1)} ${ui.unitMm} (${formatSigned(comparison.diameterDelta.inches, 2)} ${ui.unitIn}, ${formatSigned(comparison.diameterDelta.pct, 2)}${ui.unitPct})`,
        `${ui.summaryLineClearance}: ${formatSigned(comparison.groundClearanceDeltaMm, 1)} ${ui.unitMm} (${formatSigned(comparison.groundClearanceDeltaIn, 2)} ${ui.unitIn})`,
        `${ui.summaryLineSpeedo60}: ${comparison.actualAt60.toFixed(1)} ${speedUnit} (${formatSigned(comparison.speedErrorPct, 2)}${ui.unitPct})`,
        `${ui.summaryLineRevsKm}: ${comparison.original.revsPerKm.toFixed(1)} ${ui.arrowTo} ${comparison.next.revsPerKm.toFixed(1)}`,
        `${ui.summaryLineRevsMi}: ${comparison.original.revsPerMile.toFixed(1)} ${ui.arrowTo} ${comparison.next.revsPerMile.toFixed(1)}`,
        `${ui.summaryLineStatus}: ${comparison.withinSafeLimit ? ui.badgeSafe : ui.badgeWarning}`,
      ].join('\n')
    : '';

  const speedDirectionNote = comparison
    ? Math.abs(comparison.speedErrorPct) < 0.01
      ? ui.speedoExact
      : comparison.speedErrorPct > 0
        ? ui.speedoReadsSlow
        : ui.speedoReadsFast
    : '';

  const badgeColors = comparison?.withinSafeLimit
    ? {
        background: 'rgba(16, 185, 129, 0.14)',
        border: '1px solid rgba(5, 150, 105, 0.45)',
        color: '#047857',
      }
    : {
        background: 'rgba(245, 158, 11, 0.16)',
        border: '1px solid rgba(217, 119, 6, 0.5)',
        color: '#b45309',
      };

  return (
    <div className="stack" style={{ gap: '1.25rem' }}>
      <div className="panel stack" style={{ gap: '0.9rem' }}>
        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}
        >
          <div className="actions" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="meta">{ui.unitToggleLabel}</span>
            <button
              type="button"
              className={unitSystem === 'metric' ? 'btn primary' : 'btn'}
              aria-pressed={unitSystem === 'metric'}
              onClick={() => setUnitSystem('metric')}
            >
              {ui.unitMetric}
            </button>
            <button
              type="button"
              className={unitSystem === 'imperial' ? 'btn primary' : 'btn'}
              aria-pressed={unitSystem === 'imperial'}
              onClick={() => setUnitSystem('imperial')}
            >
              {ui.unitImperial}
            </button>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button type="button" className="btn" onClick={handleSwap}>
              <IconArrowsExchange size={18} aria-hidden />
              {ui.swapLabel}
            </button>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRestore size={18} aria-hidden />
              {common.reset}
            </button>
          </div>
        </div>

        <div className="stack" style={{ gap: '0.45rem' }}>
          <span className="meta">{ui.presetsHeading}</span>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            {TIRE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={activePresetId === preset.id ? 'btn primary' : 'btn'}
                aria-pressed={activePresetId === preset.id}
                onClick={() => handlePreset(preset)}
              >
                {presetLabel(ui, preset.id)}{' '}
                <span className="meta" dir="ltr" style={{ opacity: 0.85 }}>
                  {preset.original} {ui.arrowTo} {preset.next}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="pair" style={{ gap: '1rem' }}>
        <div className="panel stack" style={{ gap: '0.75rem' }}>
          <strong>{ui.originalHeading}</strong>
          <label>
            {ui.codeLabel}
            <input
              type="text"
              dir="ltr"
              value={originalState.code}
              aria-invalid={originalInvalid === 'code'}
              aria-describedby={originalInvalid === 'code' ? originalErrorId : undefined}
              placeholder={ui.codePlaceholder}
              onChange={(e) => updateCode('original', e.target.value, setOriginalState, originalState)}
            />
          </label>
          <div className="pair" style={{ gap: '0.6rem' }}>
            <label>
              {ui.widthLabel}
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={originalState.width}
                aria-invalid={originalInvalid === 'width'}
                aria-describedby={originalInvalid === 'width' ? originalErrorId : undefined}
                onChange={(e) =>
                  updateField('original', 'width', e.target.value, setOriginalState, originalState)
                }
              />
            </label>
            <label>
              {ui.aspectLabel}
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={originalState.aspect}
                aria-invalid={originalInvalid === 'aspect'}
                aria-describedby={originalInvalid === 'aspect' ? originalErrorId : undefined}
                onChange={(e) =>
                  updateField('original', 'aspect', e.target.value, setOriginalState, originalState)
                }
              />
            </label>
            <label>
              {ui.rimLabel}
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={originalState.rim}
                aria-invalid={originalInvalid === 'rim'}
                aria-describedby={originalInvalid === 'rim' ? originalErrorId : undefined}
                onChange={(e) =>
                  updateField('original', 'rim', e.target.value, setOriginalState, originalState)
                }
              />
            </label>
          </div>
          {!originalParsed.ok && (
            <p id={originalErrorId} role="alert" style={{ color: '#b91c1c', margin: 0 }}>
              {formatErrorMessage(ui, originalParsed.error, originalParsed.field, originalParsed.side)}
            </p>
          )}
        </div>

        <div className="panel stack" style={{ gap: '0.75rem' }}>
          <strong>{ui.newHeading}</strong>
          <label>
            {ui.codeLabel}
            <input
              type="text"
              dir="ltr"
              value={newState.code}
              aria-invalid={newInvalid === 'code'}
              aria-describedby={newInvalid === 'code' ? newErrorId : undefined}
              placeholder={ui.codePlaceholder}
              onChange={(e) => updateCode('new', e.target.value, setNewState, newState)}
            />
          </label>
          <div className="pair" style={{ gap: '0.6rem' }}>
            <label>
              {ui.widthLabel}
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={newState.width}
                aria-invalid={newInvalid === 'width'}
                aria-describedby={newInvalid === 'width' ? newErrorId : undefined}
                onChange={(e) =>
                  updateField('new', 'width', e.target.value, setNewState, newState)
                }
              />
            </label>
            <label>
              {ui.aspectLabel}
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={newState.aspect}
                aria-invalid={newInvalid === 'aspect'}
                aria-describedby={newInvalid === 'aspect' ? newErrorId : undefined}
                onChange={(e) =>
                  updateField('new', 'aspect', e.target.value, setNewState, newState)
                }
              />
            </label>
            <label>
              {ui.rimLabel}
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={newState.rim}
                aria-invalid={newInvalid === 'rim'}
                aria-describedby={newInvalid === 'rim' ? newErrorId : undefined}
                onChange={(e) => updateField('new', 'rim', e.target.value, setNewState, newState)}
              />
            </label>
          </div>
          {!newParsed.ok && (
            <p id={newErrorId} role="alert" style={{ color: '#b91c1c', margin: 0 }}>
              {formatErrorMessage(ui, newParsed.error, newParsed.field, newParsed.side)}
            </p>
          )}
        </div>
      </div>

      {comparison && (
        <>
          <div className="split">
            <div className="panel stack" style={{ gap: '0.85rem' }}>
              <div
                className="row"
                style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}
              >
                <strong>{ui.overlayHeading}</strong>
                <span
                  role="status"
                  className="row"
                  style={{
                    ...badgeColors,
                    gap: '0.35rem',
                    padding: '0.25rem 0.65rem',
                    borderRadius: '999px',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    alignItems: 'center',
                  }}
                >
                  {comparison.withinSafeLimit ? (
                    <IconCheck size={16} aria-hidden />
                  ) : (
                    <IconAlertTriangle size={16} aria-hidden />
                  )}
                  {comparison.withinSafeLimit ? ui.badgeSafe : ui.badgeWarning}
                </span>
              </div>

              <WheelOverlayDiagram comparison={comparison} ui={ui} />
            </div>

            <div className="stack" style={{ gap: '1rem' }}>
              <div className="panel stack" style={{ gap: '0.75rem' }}>
                <div className="pair" style={{ gap: '0.75rem' }}>
                  <div className="stat">
                    <span className="meta">{ui.statDiameterDiff}</span>
                    <strong dir="ltr">
                      {formatSigned(comparison.diameterDelta.pct, 2)}
                      {ui.unitPct}
                    </strong>
                    <span className="meta" dir="ltr">
                      {formatDeltaDimension(comparison.diameterDelta, unitSystem, ui)}
                    </span>
                  </div>

                  <div className="stat">
                    <span className="meta">{ui.statSpeedoAt60}</span>
                    <strong dir="ltr">
                      {comparison.actualAt60.toFixed(1)} {speedUnit}
                    </strong>
                    <span className="meta">
                      {ui.statActualSpeed}{' '}
                      <span dir="ltr">
                        ({formatSigned(comparison.speedErrorPct, 2)}
                        {ui.unitPct})
                      </span>
                    </span>
                  </div>

                  <div className="stat">
                    <span className="meta">{ui.statGroundClearance}</span>
                    <strong dir="ltr">
                      {unitSystem === 'imperial'
                        ? `${formatSigned(comparison.groundClearanceDeltaIn, 2)} ${ui.unitIn}`
                        : `${formatSigned(comparison.groundClearanceDeltaMm, 1)} ${ui.unitMm}`}
                    </strong>
                  </div>
                </div>

                <p className="meta" style={{ margin: 0 }}>
                  {speedDirectionNote}
                </p>
              </div>

              <div className="panel stack" style={{ gap: '0.5rem' }}>
                <strong>{ui.fitmentNoteHeading}</strong>
                <p className="meta" style={{ margin: 0 }}>
                  {comparison.withinSafeLimit ? ui.fitmentNoteSafe : ui.fitmentNoteWarning}
                </p>
              </div>
            </div>
          </div>

          <div className="panel stack" style={{ gap: '0.75rem' }}>
            <strong>{ui.compareTableHeading}</strong>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">{ui.colMetric}</th>
                    <th scope="col">{ui.colOriginal}</th>
                    <th scope="col">{ui.colNew}</th>
                    <th scope="col">{ui.colDiff}</th>
                    <th scope="col">{ui.colChange}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row" className="row-head">
                      {ui.rowDiameter}
                    </th>
                    <td dir="ltr">
                      {formatDimension(
                        comparison.original.diameterMm,
                        comparison.original.diameterIn,
                        unitSystem,
                        ui,
                      )}
                    </td>
                    <td dir="ltr">
                      {formatDimension(
                        comparison.next.diameterMm,
                        comparison.next.diameterIn,
                        unitSystem,
                        ui,
                      )}
                    </td>
                    <td dir="ltr">
                      {formatDeltaDimension(comparison.diameterDelta, unitSystem, ui)}
                    </td>
                    <td dir="ltr">
                      {formatSigned(comparison.diameterDelta.pct, 2)}
                      {ui.unitPct}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" className="row-head">
                      {ui.rowSidewall}
                    </th>
                    <td dir="ltr">
                      {formatDimension(
                        comparison.original.sidewallMm,
                        comparison.original.sidewallIn,
                        unitSystem,
                        ui,
                      )}
                    </td>
                    <td dir="ltr">
                      {formatDimension(
                        comparison.next.sidewallMm,
                        comparison.next.sidewallIn,
                        unitSystem,
                        ui,
                      )}
                    </td>
                    <td dir="ltr">
                      {formatDeltaDimension(comparison.sidewallDelta, unitSystem, ui)}
                    </td>
                    <td dir="ltr">
                      {formatSigned(comparison.sidewallDelta.pct, 2)}
                      {ui.unitPct}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" className="row-head">
                      {ui.rowWidth}
                    </th>
                    <td dir="ltr">
                      {formatDimension(
                        comparison.original.widthMm,
                        comparison.original.widthIn,
                        unitSystem,
                        ui,
                      )}
                    </td>
                    <td dir="ltr">
                      {formatDimension(
                        comparison.next.widthMm,
                        comparison.next.widthIn,
                        unitSystem,
                        ui,
                      )}
                    </td>
                    <td dir="ltr">{formatDeltaDimension(comparison.widthDelta, unitSystem, ui)}</td>
                    <td dir="ltr">
                      {formatSigned(comparison.widthDelta.pct, 2)}
                      {ui.unitPct}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" className="row-head">
                      {ui.rowRim}
                    </th>
                    <td dir="ltr">
                      {formatDimension(
                        comparison.original.rimMm,
                        comparison.original.rimInches,
                        unitSystem,
                        ui,
                      )}
                    </td>
                    <td dir="ltr">
                      {formatDimension(
                        comparison.next.rimMm,
                        comparison.next.rimInches,
                        unitSystem,
                        ui,
                      )}
                    </td>
                    <td dir="ltr">{formatDeltaDimension(comparison.rimDelta, unitSystem, ui)}</td>
                    <td dir="ltr">
                      {formatSigned(comparison.rimDelta.pct, 2)}
                      {ui.unitPct}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" className="row-head">
                      {ui.rowCircumference}
                    </th>
                    <td dir="ltr">
                      {formatDimension(
                        comparison.original.circumferenceMm,
                        comparison.original.circumferenceIn,
                        unitSystem,
                        ui,
                      )}
                    </td>
                    <td dir="ltr">
                      {formatDimension(
                        comparison.next.circumferenceMm,
                        comparison.next.circumferenceIn,
                        unitSystem,
                        ui,
                      )}
                    </td>
                    <td dir="ltr">
                      {formatDeltaDimension(comparison.circumferenceDelta, unitSystem, ui)}
                    </td>
                    <td dir="ltr">
                      {formatSigned(comparison.circumferenceDelta.pct, 2)}
                      {ui.unitPct}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" className="row-head">
                      {ui.rowClearance}
                    </th>
                    <td dir="ltr">—</td>
                    <td dir="ltr">—</td>
                    <td dir="ltr">
                      {unitSystem === 'imperial'
                        ? `${formatSigned(comparison.groundClearanceDeltaIn, 2)} ${ui.unitIn}`
                        : `${formatSigned(comparison.groundClearanceDeltaMm, 1)} ${ui.unitMm}`}
                    </td>
                    <td dir="ltr">—</td>
                  </tr>
                  <tr>
                    <th scope="row" className="row-head">
                      {ui.rowRevsKm}
                    </th>
                    <td dir="ltr">
                      {comparison.original.revsPerKm.toFixed(1)} {ui.unitRevs}
                    </td>
                    <td dir="ltr">
                      {comparison.next.revsPerKm.toFixed(1)} {ui.unitRevs}
                    </td>
                    <td dir="ltr">
                      {formatSigned(comparison.revsPerKmDiff, 1)} {ui.unitRevs}
                    </td>
                    <td dir="ltr">
                      {formatSigned(
                        (comparison.revsPerKmDiff / comparison.original.revsPerKm) * 100,
                        2,
                      )}
                      {ui.unitPct}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" className="row-head">
                      {ui.rowRevsMile}
                    </th>
                    <td dir="ltr">
                      {comparison.original.revsPerMile.toFixed(1)} {ui.unitRevs}
                    </td>
                    <td dir="ltr">
                      {comparison.next.revsPerMile.toFixed(1)} {ui.unitRevs}
                    </td>
                    <td dir="ltr">
                      {formatSigned(comparison.revsPerMileDiff, 1)} {ui.unitRevs}
                    </td>
                    <td dir="ltr">
                      {formatSigned(
                        (comparison.revsPerMileDiff / comparison.original.revsPerMile) * 100,
                        2,
                      )}
                      {ui.unitPct}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel stack" style={{ gap: '0.75rem' }}>
            <div
              className="row"
              style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}
            >
              <strong>{ui.speedoTableHeading}</strong>
              <span className="meta">{speedUnit}</span>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">
                      {ui.colIndicated} ({speedUnit})
                    </th>
                    <th scope="col">
                      {ui.colActual} ({speedUnit})
                    </th>
                    <th scope="col">
                      {ui.colSpeedDiff} ({speedUnit})
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {comparison.speedometerRows.map((row) => (
                    <tr key={row.indicated}>
                      <th scope="row" className="row-head" dir="ltr">
                        {row.indicated}
                      </th>
                      <td dir="ltr">{row.actual.toFixed(1)}</td>
                      <td dir="ltr">{formatSigned(row.diff, 1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="meta" style={{ margin: 0 }}>
              {ui.speedoTableNote}
            </p>
          </div>

          <div className="panel stack" style={{ gap: '0.65rem' }}>
            <strong>{ui.summaryHeading}</strong>
            <pre
              className="output"
              dir="ltr"
              style={{ margin: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
            >
              {summaryText}
            </pre>
            <div className="actions">
              <Copy text={summaryText} common={common}>
                {ui.copySummary}
              </Copy>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
