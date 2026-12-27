import { useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { csvLayoutFor, formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildDripCsv,
  calculateDrip,
  convertDripInputUnits,
  DEFAULT_DRIP_INPUT,
  errorLimit,
  getPresetInput,
  MAX_GROUPS,
  PRESET_IDS,
  runsPastOneDay,
  type DripInput,
  type DripValidationError,
  type EmitterGroup,
  type PresetId,
  type RuntimeMode,
  type TargetBasis,
  type UnitSystem,
} from './drip';

type GroupFormState = {
  id: string;
  label: string;
  count: string;
  flowRate: string;
};

type FormState = {
  units: UnitSystem;
  mode: RuntimeMode;
  targetBasis: TargetBasis;
  groups: GroupFormState[];
  targetAmount: string;
  targetDepth: string;
  area: string;
  runtimeMinutes: string;
  sessionsPerWeek: string;
  maxFlowLimit: string;
};

function toFormState(input: DripInput): FormState {
  return {
    units: input.units,
    mode: input.mode,
    targetBasis: input.targetBasis,
    groups: input.groups.map((g) => ({
      id: g.id,
      label: g.label,
      count: String(g.count),
      flowRate: String(g.flowRate),
    })),
    targetAmount: String(input.targetAmount),
    targetDepth: String(input.targetDepth),
    area: input.area > 0 ? String(input.area) : '',
    runtimeMinutes: String(input.runtimeMinutes),
    sessionsPerWeek: String(input.sessionsPerWeek),
    maxFlowLimit: String(input.maxFlowLimit),
  };
}

function parseNum(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function parseOptionalNum(raw: string): number {
  return raw.trim() === '' ? 0 : Number(raw);
}

function toDripInput(form: FormState): DripInput {
  return {
    units: form.units,
    mode: form.mode,
    targetBasis: form.targetBasis,
    groups: form.groups.map(
      (g): EmitterGroup => ({
        id: g.id,
        label: g.label,
        count: parseNum(g.count),
        flowRate: parseNum(g.flowRate),
      }),
    ),
    targetAmount: parseNum(form.targetAmount),
    targetDepth: parseNum(form.targetDepth),
    area: parseOptionalNum(form.area),
    runtimeMinutes: parseNum(form.runtimeMinutes),
    sessionsPerWeek: parseNum(form.sessionsPerWeek),
    maxFlowLimit: parseNum(form.maxFlowLimit),
  };
}

function errorMessageKey(error: DripValidationError): string {
  switch (error) {
    case 'invalidUnits':
      return 'errorInvalidUnits';
    case 'invalidMode':
      return 'errorInvalidMode';
    case 'invalidTargetBasis':
      return 'errorInvalidTargetBasis';
    case 'emptyGroups':
      return 'errorEmptyGroups';
    case 'tooManyGroups':
      return 'errorTooManyGroups';
    case 'invalidEmitterCount':
      return 'errorInvalidEmitterCount';
    case 'invalidFlowRate':
      return 'errorInvalidFlowRate';
    case 'invalidTargetAmount':
      return 'errorInvalidTargetAmount';
    case 'invalidTargetDepth':
      return 'errorInvalidTargetDepth';
    case 'invalidArea':
      return 'errorInvalidArea';
    case 'invalidRuntime':
      return 'errorInvalidRuntime';
    case 'invalidSessionsPerWeek':
      return 'errorInvalidSessionsPerWeek';
    case 'invalidMaxFlowLimit':
      return 'errorInvalidMaxFlowLimit';
  }
}

function presetLabelKey(id: PresetId): string {
  switch (id) {
    case 'vegetable-bed':
      return 'presetVegetableBed';
    case 'potted-patio':
      return 'presetPottedPatio';
    case 'fruit-trees':
      return 'presetFruitTrees';
    case 'hedge-line':
      return 'presetHedgeLine';
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_DRIP_INPUT));
  const [activePreset, setActivePreset] = useState<PresetId | null>('vegetable-bed');
  const [nextGroupSeq, setNextGroupSeq] = useState<number>(2);

  const isImperial = form.units === 'imperial';
  const flowUnit = isImperial ? ui.unitGph : ui.unitLh;
  const volUnit = isImperial ? ui.unitGal : ui.unitL;
  const areaUnit = isImperial ? ui.unitSqFt : ui.unitSqM;
  const depthUnit = isImperial ? ui.unitIn : ui.unitMm;

  const setUnits = (nextUnits: UnitSystem) => {
    setForm((prev) => {
      if (prev.units === nextUnits) return prev;
      const converted = convertDripInputUnits(toDripInput(prev), nextUnits);
      return {
        ...prev,
        units: converted.units,
        groups: prev.groups.map((g, idx) => ({
          ...g,
          flowRate: Number.isFinite(converted.groups[idx].flowRate)
            ? String(converted.groups[idx].flowRate)
            : g.flowRate,
        })),
        targetAmount: Number.isFinite(converted.targetAmount)
          ? String(converted.targetAmount)
          : prev.targetAmount,
        targetDepth: Number.isFinite(converted.targetDepth)
          ? String(converted.targetDepth)
          : prev.targetDepth,
        area:
          prev.area.trim() === ''
            ? ''
            : Number.isFinite(converted.area) && converted.area > 0
              ? String(converted.area)
              : prev.area,
        maxFlowLimit: Number.isFinite(converted.maxFlowLimit)
          ? String(converted.maxFlowLimit)
          : prev.maxFlowLimit,
      };
    });
  };

  const applyPreset = (presetId: PresetId) => {
    const presetInput = getPresetInput(presetId, form.units);
    setForm(toFormState(presetInput));
    setActivePreset(presetId);
    setNextGroupSeq(presetInput.groups.length + 1);
  };

  const setMode = (mode: RuntimeMode) => {
    setActivePreset(null);
    setForm((prev) => ({ ...prev, mode }));
  };

  const setTargetBasis = (targetBasis: TargetBasis) => {
    setActivePreset(null);
    setForm((prev) => ({ ...prev, targetBasis }));
  };

  const updateField =
    (field: 'targetAmount' | 'targetDepth' | 'area' | 'runtimeMinutes' | 'sessionsPerWeek' | 'maxFlowLimit') =>
    (value: string) => {
      setActivePreset(null);
      setForm((prev) => ({ ...prev, [field]: value }));
    };

  const updateGroup = (id: string, field: 'label' | 'count' | 'flowRate', value: string) => {
    setActivePreset(null);
    setForm((prev) => ({
      ...prev,
      groups: prev.groups.map((g) => (g.id === id ? { ...g, [field]: value } : g)),
    }));
  };

  const addGroup = () => {
    setActivePreset(null);
    setForm((prev) => {
      if (prev.groups.length >= MAX_GROUPS) return prev;
      const defaultRate = prev.units === 'imperial' ? '2' : '8';
      return {
        ...prev,
        groups: [
          ...prev.groups,
          { id: `g${nextGroupSeq}`, label: '', count: '10', flowRate: defaultRate },
        ],
      };
    });
    setNextGroupSeq((seq) => seq + 1);
  };

  const removeGroup = (id: string) => {
    setActivePreset(null);
    setForm((prev) => {
      if (prev.groups.length <= 1) return prev;
      return {
        ...prev,
        groups: prev.groups.filter((g) => g.id !== id),
      };
    });
  };

  const reset = () => {
    setForm(toFormState(DEFAULT_DRIP_INPUT));
    setActivePreset('vegetable-bed');
    setNextGroupSeq(2);
  };

  const outcome = calculateDrip(toDripInput(form));
  const result = outcome.ok ? outcome.value : null;
  const csv = result ? buildDripCsv(result, ui, csvLayoutFor(lang)) : '';

  const fmt = (value: number, maxDigits = 2, minDigits = 0) =>
    formatNumber(lang, value, { minimumFractionDigits: minDigits, maximumFractionDigits: maxDigits });

  const capacityBarPct = result ? Math.min(100, Math.max(0, result.capacityUtilizationPct)) : 0;
  const capacityColor = result
    ? result.exceedsCapacity
      ? '#b91c1c'
      : result.nearCapacity
        ? '#b45309'
        : '#15803d'
    : '#15803d';

  let errorMessage = '';
  if (!outcome.ok) {
    errorMessage = ui[errorMessageKey(outcome.error)];
    const limit = errorLimit(outcome.error, form.units);
    if (limit !== null) {
      const units: Partial<Record<DripValidationError, string>> = {
        invalidFlowRate: flowUnit,
        invalidTargetAmount: volUnit,
        invalidArea: areaUnit,
        invalidMaxFlowLimit: flowUnit,
      };
      errorMessage = errorMessage.replace('{max}', `${fmt(limit, 0)} ${units[outcome.error]}`);
    }
  }

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.setupSection}</h2>

        <div className="stack">
          <span>{ui.presetsLabel}</span>
          <div className="actions" role="group" aria-label={ui.presetsLabel}>
            {PRESET_IDS.map((presetId) => (
              <button
                key={presetId}
                type="button"
                className="btn"
                aria-pressed={activePreset === presetId}
                onClick={() => applyPreset(presetId)}
              >
                {ui[presetLabelKey(presetId)]}
              </button>
            ))}
          </div>
        </div>

        <div className="stack">
          <span>{ui.unitsLabel}</span>
          <div className="actions" role="group" aria-label={ui.unitsLabel}>
            <button
              type="button"
              className="btn"
              aria-pressed={form.units === 'imperial'}
              onClick={() => setUnits('imperial')}
            >
              {ui.unitsImperial}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={form.units === 'metric'}
              onClick={() => setUnits('metric')}
            >
              {ui.unitsMetric}
            </button>
          </div>
        </div>

        <div className="stack">
          <span>{ui.modeLabel}</span>
          <div className="actions" role="group" aria-label={ui.modeLabel}>
            <button
              type="button"
              className="btn"
              aria-pressed={form.mode === 'target-volume'}
              onClick={() => setMode('target-volume')}
            >
              {ui.modeTargetVolume}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={form.mode === 'fixed-runtime'}
              onClick={() => setMode('fixed-runtime')}
            >
              {ui.modeFixedRuntime}
            </button>
          </div>
        </div>

        <div className="stack">
          <h3>{ui.emittersSection}</h3>
          {form.groups.map((group, idx) => (
            <div
              key={group.id}
              className="panel stack"
              role="group"
              aria-label={`${ui.groupDefaultPrefix} ${idx + 1}`}
            >
              <div className="row">
                <strong>{`${ui.groupDefaultPrefix} ${idx + 1}`}</strong>
                {form.groups.length > 1 && (
                  <button
                    type="button"
                    className="btn"
                    aria-label={`${ui.removeGroup}: ${ui.groupDefaultPrefix} ${idx + 1}`}
                    onClick={() => removeGroup(group.id)}
                  >
                    {ui.removeGroup}
                  </button>
                )}
              </div>
              <label>
                {ui.groupNameLabel}
                <input
                  type="text"
                  maxLength={60}
                  placeholder={ui.groupNamePlaceholder}
                  value={group.label}
                  onChange={(e) => updateGroup(group.id, 'label', e.target.value)}
                />
              </label>
              <div className="pair">
                <label>
                  {ui.groupCountLabel}
                  <input
                    type="number"
                    min={1}
                    max={10000}
                    step={1}
                    value={group.count}
                    onChange={(e) => updateGroup(group.id, 'count', e.target.value)}
                  />
                </label>
                <label>
                  {`${ui.groupRateLabel} (${flowUnit})`}
                  <input
                    type="number"
                    min={0.01}
                    max={isImperial ? 1000 : 4000}
                    step="any"
                    value={group.flowRate}
                    onChange={(e) => updateGroup(group.id, 'flowRate', e.target.value)}
                  />
                </label>
              </div>
            </div>
          ))}
          <div className="actions">
            <button
              type="button"
              className="btn"
              disabled={form.groups.length >= MAX_GROUPS}
              onClick={addGroup}
            >
              {ui.addGroup}
            </button>
          </div>
        </div>

        {form.mode === 'target-volume' ? (
          <div className="stack">
            <span>{ui.targetBasisLabel}</span>
            <div className="actions" role="group" aria-label={ui.targetBasisLabel}>
              <button
                type="button"
                className="btn"
                aria-pressed={form.targetBasis === 'per-emitter'}
                onClick={() => setTargetBasis('per-emitter')}
              >
                {ui.basisPerEmitter}
              </button>
              <button
                type="button"
                className="btn"
                aria-pressed={form.targetBasis === 'total-zone'}
                onClick={() => setTargetBasis('total-zone')}
              >
                {ui.basisTotalZone}
              </button>
              <button
                type="button"
                className="btn"
                aria-pressed={form.targetBasis === 'depth'}
                onClick={() => setTargetBasis('depth')}
              >
                {ui.basisDepth}
              </button>
            </div>

            {form.targetBasis === 'depth' ? (
              <div className="pair">
                <label>
                  {`${ui.targetDepthLabel} (${depthUnit})`}
                  <input
                    type="number"
                    min={0.01}
                    max={isImperial ? 24 : 600}
                    step="any"
                    value={form.targetDepth}
                    onChange={(e) => updateField('targetDepth')(e.target.value)}
                  />
                </label>
                <label>
                  {`${ui.areaRequiredLabel} (${areaUnit})`}
                  <input
                    type="number"
                    min={0.01}
                    max={isImperial ? 1000000 : 100000}
                    step="any"
                    value={form.area}
                    onChange={(e) => updateField('area')(e.target.value)}
                  />
                </label>
              </div>
            ) : (
              <div className="pair">
                <label>
                  {`${form.targetBasis === 'per-emitter' ? ui.targetPerEmitterLabel : ui.targetTotalZoneLabel} (${volUnit})`}
                  <input
                    type="number"
                    min={0.01}
                    max={isImperial ? 100000 : 400000}
                    step="any"
                    value={form.targetAmount}
                    onChange={(e) => updateField('targetAmount')(e.target.value)}
                  />
                </label>
                <label>
                  {`${ui.areaOptionalLabel} (${areaUnit})`}
                  <input
                    type="number"
                    min={0}
                    max={isImperial ? 1000000 : 100000}
                    step="any"
                    value={form.area}
                    onChange={(e) => updateField('area')(e.target.value)}
                  />
                </label>
              </div>
            )}
          </div>
        ) : (
          <div className="pair">
            <label>
              {`${ui.runtimeInputLabel} (${ui.unitMin})`}
              <input
                type="number"
                min={0.5}
                max={1440}
                step="any"
                value={form.runtimeMinutes}
                onChange={(e) => updateField('runtimeMinutes')(e.target.value)}
              />
            </label>
            <label>
              {`${ui.areaOptionalLabel} (${areaUnit})`}
              <input
                type="number"
                min={0}
                max={isImperial ? 1000000 : 100000}
                step="any"
                value={form.area}
                onChange={(e) => updateField('area')(e.target.value)}
              />
            </label>
          </div>
        )}

        <div className="pair">
          <label>
            {ui.sessionsPerWeekLabel}
            <input
              type="number"
              min={0.5}
              max={28}
              step="any"
              value={form.sessionsPerWeek}
              onChange={(e) => updateField('sessionsPerWeek')(e.target.value)}
            />
          </label>
          <label>
            {`${ui.maxFlowLimitLabel} (${flowUnit})`}
            <input
              type="number"
              min={1}
              max={isImperial ? 10000 : 40000}
              step="any"
              value={form.maxFlowLimit}
              onChange={(e) => updateField('maxFlowLimit')(e.target.value)}
            />
          </label>
        </div>

        <div className="actions">
          <button type="button" className="btn" onClick={reset}>
            {ui.resetDefaults}
          </button>
        </div>
      </div>

      <div className="panel stack">
        <h2>{ui.resultsSection}</h2>

        {result ? (
          <div className="stack" aria-live="polite">
            <div className="stack">
              <span>
                {form.mode === 'target-volume' ? ui.primaryRuntimeLabel : ui.primaryDeliveredLabel}
              </span>
              <span className="stat" dir="ltr">
                {form.mode === 'target-volume'
                  ? `${fmt(result.runtimeMinutes, 1, 0)} ${ui.unitMin} (${result.runtimeFormatted})`
                  : isImperial
                    ? `${fmt(result.totalVolumeGal, 2, 2)} ${ui.unitGal}`
                    : `${fmt(result.totalVolumeL, 2, 2)} ${ui.unitL}`}
              </span>
            </div>

            {runsPastOneDay(result.runtimeMinutes) && <p role="alert">{ui.runtimeOverDayWarning}</p>}

            <h3>{ui.zoneSummaryHeading}</h3>
            <div className="stack">
              <div className="row">
                <span>{ui.totalEmittersLabel}</span>
                <strong dir="ltr">{fmt(result.totalEmitters, 0, 0)}</strong>
              </div>
              <div className="row">
                <span>{ui.totalFlowLabel}</span>
                <strong dir="ltr">
                  {isImperial
                    ? `${fmt(result.totalFlowGph, 2, 1)} ${ui.unitGph} · ${fmt(result.totalFlowGpm, 3, 3)} ${ui.unitGpm} (${fmt(result.totalFlowLh, 2, 1)} ${ui.unitLh})`
                    : `${fmt(result.totalFlowLh, 2, 1)} ${ui.unitLh} · ${fmt(result.totalFlowLmin, 3, 3)} ${ui.unitLmin} (${fmt(result.totalFlowGph, 2, 1)} ${ui.unitGph})`}
                </strong>
              </div>
              <div className="row">
                <span>{ui.runtimeDurationLabel}</span>
                <strong dir="ltr">{`${fmt(result.runtimeMinutes, 1, 0)} ${ui.unitMin} (${result.runtimeFormatted})`}</strong>
              </div>
              <div className="row">
                <span>{ui.totalVolumePerSessionLabel}</span>
                <strong dir="ltr">
                  {isImperial
                    ? `${fmt(result.totalVolumeGal, 2, 2)} ${ui.unitGal} (${fmt(result.totalVolumeL, 2, 2)} ${ui.unitL})`
                    : `${fmt(result.totalVolumeL, 2, 2)} ${ui.unitL} (${fmt(result.totalVolumeGal, 2, 2)} ${ui.unitGal})`}
                </strong>
              </div>
              <div className="row">
                <span>{ui.avgPerEmitterLabel}</span>
                <strong dir="ltr">
                  {isImperial
                    ? `${fmt(result.avgPerEmitterGal, 3, 2)} ${ui.unitGal}${ui.unitPerEmitter} (${fmt(result.avgPerEmitterL, 2, 2)} ${ui.unitL})`
                    : `${fmt(result.avgPerEmitterL, 2, 2)} ${ui.unitL}${ui.unitPerEmitter} (${fmt(result.avgPerEmitterGal, 3, 2)} ${ui.unitGal})`}
                </strong>
              </div>
              {result.equivalentDepthIn !== null && result.equivalentDepthMm !== null && (
                <div className="row">
                  <span>{ui.equivalentDepthLabel}</span>
                  <strong dir="ltr">
                    {isImperial
                      ? `${fmt(result.equivalentDepthIn, 2, 2)} ${ui.unitIn} (${fmt(result.equivalentDepthMm, 2, 2)} ${ui.unitMm})`
                      : `${fmt(result.equivalentDepthMm, 2, 2)} ${ui.unitMm} (${fmt(result.equivalentDepthIn, 2, 2)} ${ui.unitIn})`}
                  </strong>
                </div>
              )}
            </div>

            <h3>{ui.capacityHeading}</h3>
            <div className="stack">
              <svg viewBox="0 0 100 6" width="100%" height="10" aria-hidden="true">
                <rect x="0" y="0" width="100" height="6" rx="3" fill="#e5e7eb" />
                <rect x="0" y="0" width={capacityBarPct} height="6" rx="3" fill={capacityColor} />
              </svg>
              <div className="row">
                <span>{ui.capacityUsageLabel}</span>
                <strong dir="ltr">{`${fmt(result.capacityUtilizationPct, 1, 1)}%`}</strong>
              </div>
              <div className="row">
                <span>{ui.valveLimitDisplayLabel}</span>
                <strong dir="ltr">
                  {isImperial
                    ? `${fmt(result.maxFlowLimitGph, 1, 0)} ${ui.unitGph} (${fmt(result.maxFlowLimitGpm, 2, 1)} ${ui.unitGpm})`
                    : `${fmt(result.maxFlowLimitLh, 1, 0)} ${ui.unitLh} (${fmt(result.maxFlowLimitLmin, 2, 1)} ${ui.unitLmin})`}
                </strong>
              </div>
              <div className="row">
                <span>{ui.recommendedZonesLabel}</span>
                <strong dir="ltr">{`${fmt(result.recommendedZones, 0, 0)} ${ui.unitZones}`}</strong>
              </div>
              {result.exceedsCapacity ? (
                <p role="alert">{ui.capacityStatusOver}</p>
              ) : result.nearCapacity ? (
                <p className="meta">{ui.capacityStatusNear}</p>
              ) : (
                <p className="meta">{ui.capacityStatusOk}</p>
              )}
            </div>

            <h3>{ui.usageHeading}</h3>
            <div className="stack">
              <div className="row">
                <span>{ui.weeklyUsageLabel}</span>
                <strong dir="ltr">
                  {isImperial
                    ? `${fmt(result.weeklyGal, 2, 2)} ${ui.unitGal}${ui.unitPerWeek} (${fmt(result.weeklyL, 2, 2)} ${ui.unitL})`
                    : `${fmt(result.weeklyL, 2, 2)} ${ui.unitL}${ui.unitPerWeek} (${fmt(result.weeklyGal, 2, 2)} ${ui.unitGal})`}
                </strong>
              </div>
              <div className="row">
                <span>{ui.monthlyUsageLabel}</span>
                <strong dir="ltr">
                  {isImperial
                    ? `${fmt(result.monthlyGal, 2, 2)} ${ui.unitGal}${ui.unitPerMonth} (${fmt(result.monthlyL, 2, 2)} ${ui.unitL})`
                    : `${fmt(result.monthlyL, 2, 2)} ${ui.unitL}${ui.unitPerMonth} (${fmt(result.monthlyGal, 2, 2)} ${ui.unitGal})`}
                </strong>
              </div>
            </div>

            <h3>{ui.groupTableHeading}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.groupColName}</th>
                    <th>{ui.groupColCount}</th>
                    <th>{`${ui.groupColRate} (${flowUnit})`}</th>
                    <th>{`${ui.groupColFlow} (${flowUnit})`}</th>
                    <th>{ui.groupColShare}</th>
                    <th>{`${ui.groupColPerEmitter} (${volUnit})`}</th>
                    <th>{`${ui.groupColVolume} (${volUnit})`}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.groups.map((group, idx) => (
                    <tr key={group.id}>
                      <td>{group.label.trim() || `${ui.groupDefaultPrefix} ${idx + 1}`}</td>
                      <td dir="ltr">{fmt(group.count, 0, 0)}</td>
                      <td dir="ltr">{fmt(isImperial ? group.flowRateGph : group.flowRateLh, 2, 1)}</td>
                      <td dir="ltr">{fmt(isImperial ? group.groupFlowGph : group.groupFlowLh, 2, 1)}</td>
                      <td dir="ltr">{`${fmt(group.sharePct, 1, 1)}%`}</td>
                      <td dir="ltr">{fmt(isImperial ? group.perEmitterGal : group.perEmitterL, 2, 2)}</td>
                      <td dir="ltr">{fmt(isImperial ? group.groupVolumeGal : group.groupVolumeL, 2, 2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="actions">
              <Copy common={common} text={csv} />
              <Download
                common={common}
                text={'\ufeff' + csv}
                name="drip-irrigation-plan.csv"
                type="text/csv"
              />
            </div>
          </div>
        ) : !outcome.ok ? (
          <p role="alert">{errorMessage}</p>
        ) : null}
      </div>
    </div>
  );
}
