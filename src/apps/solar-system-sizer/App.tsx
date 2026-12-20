import { useState } from 'react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  BOUNDS,
  buildDiagramLayout,
  buildSolarCsv,
  calculateSolarSystem,
  getPresetInput,
  PRESET_IDS,
  SYSTEM_VOLTAGES,
  type Appliance,
  type ApplianceBreakdown,
  type BatteryChemistry,
  type LoadType,
  type PresetId,
  type SolarErrorCode,
  type SolarInput,
  type SolarSizingResult,
  type SystemVoltage,
} from './solar';

type ApplianceFormRow = {
  id: string;
  name: string;
  labelKey?: string;
  enabled: boolean;
  qty: string;
  runningWatts: string;
  surgeFactor: string;
  hoursPerDay: string;
  loadType: LoadType;
};

type FormState = {
  activePreset: PresetId;
  appliances: ApplianceFormRow[];
  peakSunHours: number;
  systemVoltage: SystemVoltage;
  chemistry: BatteryChemistry;
  daysOfAutonomy: number;
  panelUnitWatts: string;
  panelDeratingPct: number;
  inverterEffPct: number;
  safetyMarginPct: number;
};

function toFormState(input: SolarInput, preset: PresetId = 'weekend-cabin'): FormState {
  return {
    activePreset: preset,
    appliances: input.appliances.map((item) => ({
      id: item.id,
      name: item.name,
      labelKey: item.labelKey,
      enabled: item.enabled,
      qty: String(item.qty),
      runningWatts: String(item.runningWatts),
      surgeFactor: String(item.surgeFactor),
      hoursPerDay: String(item.hoursPerDay),
      loadType: item.loadType,
    })),
    peakSunHours: input.peakSunHours,
    systemVoltage: input.systemVoltage,
    chemistry: input.chemistry,
    daysOfAutonomy: input.daysOfAutonomy,
    panelUnitWatts: String(input.panelUnitWatts),
    panelDeratingPct: Math.round(input.panelDerating * 100),
    inverterEffPct: Math.round(input.inverterEfficiency * 100),
    safetyMarginPct: Math.round(input.safetyMargin * 100),
  };
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function toSolarInput(form: FormState): SolarInput {
  const appliances: Appliance[] = form.appliances.map((row) => ({
    id: row.id,
    name: row.name,
    labelKey: row.labelKey,
    enabled: row.enabled,
    qty: parseField(row.qty),
    runningWatts: parseField(row.runningWatts),
    surgeFactor: parseField(row.surgeFactor),
    hoursPerDay: parseField(row.hoursPerDay),
    loadType: row.loadType,
  }));

  return {
    appliances,
    peakSunHours: form.peakSunHours,
    systemVoltage: form.systemVoltage,
    chemistry: form.chemistry,
    daysOfAutonomy: form.daysOfAutonomy,
    panelUnitWatts: parseField(form.panelUnitWatts),
    panelDerating: form.panelDeratingPct / 100,
    inverterEfficiency: form.inverterEffPct / 100,
    safetyMargin: form.safetyMarginPct / 100,
  };
}

function errorMessage(code: SolarErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'noAppliances':
      return ui.errorNoAppliances;
    case 'noEnabledLoads':
      return ui.errorNoEnabledLoads;
    case 'invalidAppliance':
      return ui.errorInvalidAppliance;
    case 'invalidSunHours':
      return ui.errorInvalidSunHours;
    case 'invalidVoltage':
      return ui.errorInvalidVoltage;
    case 'invalidChemistry':
      return ui.errorInvalidChemistry;
    case 'invalidAutonomy':
      return ui.errorInvalidAutonomy;
    case 'invalidPanelWatts':
      return ui.errorInvalidPanelWatts;
    case 'invalidDerating':
      return ui.errorInvalidDerating;
    case 'invalidInverterEff':
      return ui.errorInvalidInverterEff;
    case 'invalidSafetyMargin':
      return ui.errorInvalidSafetyMargin;
    case 'tooManyAppliances':
      return ui.errorTooManyAppliances;
    default:
      return ui.errorInvalidAppliance;
  }
}

function presetLabel(preset: PresetId, ui: Record<string, string>): string {
  switch (preset) {
    case 'weekend-cabin':
      return ui.presetWeekendCabin;
    case 'camper-van':
      return ui.presetCamperVan;
    case 'home-backup':
      return ui.presetHomeBackup;
    case 'remote-office':
      return ui.presetRemoteOffice;
    default:
      return ui.presetWeekendCabin;
  }
}

function chemistryShortLabel(chemistry: BatteryChemistry): string {
  switch (chemistry) {
    case 'lifepo4':
      return 'LiFePO4';
    case 'agm':
      return 'AGM';
    case 'gel':
      return 'Gel';
    default:
      return 'LiFePO4';
  }
}

function resolveApplianceLabel(
  item: { name: string; labelKey?: string },
  ui: Record<string, string>,
): string {
  if (item.labelKey && ui[item.labelKey]) {
    return ui[item.labelKey];
  }
  return item.name;
}

function SystemDiagramSvg({
  result,
  ui,
  fmtInt,
  fmtTwo,
}: {
  result: SolarSizingResult;
  ui: Record<string, string>;
  fmtInt: (n: number) => string;
  fmtTwo: (n: number) => string;
}) {
  const layout = buildDiagramLayout(result);
  const nodeTitle = (id: string): string => {
    switch (id) {
      case 'solar':
        return ui.nodeSolar;
      case 'mppt':
        return ui.nodeMppt;
      case 'battery':
        return ui.nodeBattery;
      case 'inverter':
        return ui.nodeInverter;
      case 'loads':
        return ui.nodeLoads;
      default:
        return ui.nodeSolar;
    }
  };

  const nodePrimary = (id: string): string => {
    switch (id) {
      case 'solar':
        return `${fmtInt(result.recommendedArrayWatts)} ${ui.unitW}`;
      case 'mppt':
        return `${fmtInt(result.mpptRecommendedAmps)} ${ui.unitA}`;
      case 'battery':
        return `${fmtTwo(result.batteryBankKwh)} ${ui.unitKwh}`;
      case 'inverter':
        return result.inverterNeeded
          ? `${fmtInt(result.inverterRecommendedWatts)} ${ui.unitW}`
          : ui.nodeOptional;
      case 'loads':
        return `${fmtInt(result.rawTotalDailyWh)} ${ui.unitWh}`;
      default:
        return '';
    }
  };

  const nodeSecondary = (id: string): string => {
    switch (id) {
      case 'solar':
        return `${result.panelCount} × ${fmtInt(result.panelUnitWatts)} ${ui.unitW}`;
      case 'mppt':
        return `${result.systemVoltage} ${ui.unitV} MPPT`;
      case 'battery':
        return `${fmtInt(result.batteryBankAh)} ${ui.unitAh} · ${chemistryShortLabel(result.chemistrySpec.id)}`;
      case 'inverter':
        return result.inverterNeeded
          ? `${fmtInt(result.peakSurgeWatts)} ${ui.peakSurgeUnit}`
          : ui.typeDc;
      case 'loads':
        return `${ui.typeAc} ${fmtInt(result.rawAcDailyWh)} / ${ui.typeDc} ${fmtInt(result.dcDailyWh)}`;
      default:
        return '';
    }
  };

  return (
    <div dir="ltr" style={{ width: '100%', overflow: 'hidden' }}>
      <svg
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        role="img"
        aria-label={ui.diagramAria}
        style={{ width: '100%', height: 'auto', display: 'block', maxWidth: '100%' }}
      >
        <defs>
          <marker
            id="solar-arrow"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="currentColor" opacity="0.72" />
          </marker>
          <marker
            id="solar-arrow-dc"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--accent, #2563eb)" />
          </marker>
        </defs>

        {layout.edges.map((edge) => (
          <line
            key={edge.id}
            x1={edge.x1}
            y1={edge.y1}
            x2={edge.x2 - 2}
            y2={edge.y2}
            stroke="currentColor"
            strokeWidth={edge.active ? 2 : 1.5}
            strokeDasharray={edge.dashed ? '4 4' : undefined}
            opacity={edge.active ? 0.72 : 0.35}
            markerEnd="url(#solar-arrow)"
          />
        ))}

        {layout.hasDcBypass && (
          <g>
            <path
              d={layout.dcBypassPath}
              fill="none"
              stroke="var(--accent, #2563eb)"
              strokeWidth={2}
              strokeDasharray="6 4"
              markerEnd="url(#solar-arrow-dc)"
            />
            <text
              x={(layout.nodes[2].cx + layout.nodes[4].cx) / 2}
              y={layout.nodes[2].y + layout.nodes[2].h + 50}
              textAnchor="middle"
              fontSize="11"
              fill="var(--accent, #2563eb)"
              fontWeight="600"
            >
              {ui.nodeBypass}
            </text>
          </g>
        )}

        {layout.nodes.map((node) => (
          <g key={node.id} opacity={node.active ? 1 : 0.55}>
            <rect
              x={node.x}
              y={node.y}
              width={node.w}
              height={node.h}
              rx={10}
              fill="var(--surface, transparent)"
              stroke={node.active ? 'var(--accent, #2563eb)' : 'currentColor'}
              strokeWidth={node.active ? 1.8 : 1.2}
              strokeOpacity={node.active ? 0.9 : 0.4}
            />
            <rect
              x={node.x}
              y={node.y}
              width={node.w}
              height={22}
              rx={10}
              fill={node.active ? 'var(--accent, #2563eb)' : 'currentColor'}
              opacity={node.active ? 0.14 : 0.08}
            />
            <text
              x={node.cx}
              y={node.y + 15}
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="700"
              fill="currentColor"
            >
              {nodeTitle(node.id)}
            </text>
            <text
              x={node.cx}
              y={node.y + 46}
              textAnchor="middle"
              fontSize="12.5"
              fontWeight="700"
              fill="currentColor"
            >
              {nodePrimary(node.id)}
            </text>
            <text
              x={node.cx}
              y={node.y + 66}
              textAnchor="middle"
              fontSize="9"
              fill="currentColor"
              opacity="0.78"
            >
              {nodeSecondary(node.id)}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() =>
    toFormState(getPresetInput('weekend-cabin'), 'weekend-cabin'),
  );
  const [customCounter, setCustomCounter] = useState<number>(1);

  const applyPreset = (preset: PresetId) => {
    setForm(toFormState(getPresetInput(preset), preset));
  };

  const resetCurrentPreset = () => {
    setForm(toFormState(getPresetInput(form.activePreset), form.activePreset));
  };

  const addAppliance = () => {
    if (form.appliances.length >= BOUNDS.maxAppliances) return;
    const id = `custom-${customCounter}`;
    setCustomCounter((prev) => prev + 1);
    setForm((prev) => ({
      ...prev,
      appliances: [
        ...prev.appliances,
        {
          id,
          name: `${ui.newApplianceName} ${customCounter}`,
          enabled: true,
          qty: '1',
          runningWatts: '100',
          surgeFactor: '1',
          hoursPerDay: '2',
          loadType: 'ac',
        },
      ],
    }));
  };

  const removeAppliance = (id: string) => {
    setForm((prev) => ({
      ...prev,
      appliances: prev.appliances.filter((row) => row.id !== id),
    }));
  };

  const updateRow = (id: string, patch: Partial<ApplianceFormRow>) => {
    setForm((prev) => ({
      ...prev,
      appliances: prev.appliances.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    }));
  };

  const response = calculateSolarSystem(toSolarInput(form));
  const result = response.ok ? response.data : null;

  const fmtInt = (val: number) =>
    formatNumber(lang, Math.round(val), { maximumFractionDigits: 0 });
  const fmtOne = (val: number) =>
    formatNumber(lang, val, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const fmtTwo = (val: number) =>
    formatNumber(lang, val, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtPctOne = (ratio: number) =>
    formatNumber(lang, ratio, {
      style: 'percent',
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });

  const specText = result
    ? [
        ui.specTitle,
        `${ui.statDailyEnergy}: ${fmtInt(result.totalDailyWh)} ${ui.unitWhDay} (${ui.typeAc} ${fmtInt(result.rawAcDailyWh)} + ${ui.typeDc} ${fmtInt(result.dcDailyWh)})`,
        `${ui.statSolarArray}: ${fmtInt(result.recommendedArrayWatts)} ${ui.unitW} (${result.panelCount} × ${fmtInt(result.panelUnitWatts)} ${ui.unitW})`,
        `${ui.statBatteryBank}: ${fmtTwo(result.batteryBankKwh)} ${ui.unitKwh} (${fmtInt(result.batteryBankAh)} ${ui.unitAh} @ ${result.systemVoltage}${ui.unitV} ${chemistryShortLabel(result.chemistrySpec.id)})`,
        `${ui.rowMpptRec}: ${fmtInt(result.mpptRecommendedAmps)} ${ui.unitA} (${ui.rowMpptMin}: ${fmtOne(result.mpptMinAmps)} ${ui.unitA})`,
        `${ui.statInverter}: ${
          result.inverterNeeded
            ? `${fmtInt(result.inverterRecommendedWatts)} ${ui.unitW} (${ui.rowPeakSurge}: ${fmtInt(result.peakSurgeWatts)} ${ui.unitW})`
            : ui.noInverterNeeded
        }`,
      ].join('\n')
    : '';

  const csvText = result
    ? buildSolarCsv(
        result,
        {
          colAppliance: ui.colAppliance,
          colEnabled: ui.csvEnabled,
          colType: ui.colType,
          colQty: ui.colQty,
          colWatts: ui.colWatts,
          colSurgeFactor: ui.csvSurgeFactor,
          colHours: ui.colHours,
          colRawWh: ui.csvRawWh,
          colAdjustedWh: ui.csvAdjustedWh,
          yes: ui.yesLabel,
          no: ui.noLabel,
          ac: ui.acLabel,
          dc: ui.dcLabel,
          summarySection: ui.csvSummarySection,
          metric: ui.csvMetric,
          value: ui.csvValue,
          dailyEnergy: ui.statDailyEnergy,
          solarArray: ui.statSolarArray,
          panelCount: ui.rowPanelConfig,
          batteryBank: ui.statBatteryBank,
          batteryAh: ui.rowBatteryTotal,
          mpptCurrent: ui.rowMpptRec,
          inverterSize: ui.statInverter,
          peakSurge: ui.rowPeakSurge,
        },
        (item: ApplianceBreakdown) => resolveApplianceLabel(item, ui),
      )
    : '';

  return (
    <div className="stack">
      <p className="meta">{ui.disclaimer}</p>

      <div className="stack">
        <span>{ui.presetsHeading}</span>
        <div className="actions" role="group" aria-label={ui.presetsHeading}>
          {PRESET_IDS.map((preset) => (
            <button
              key={preset}
              type="button"
              className="btn"
              aria-pressed={form.activePreset === preset}
              onClick={() => applyPreset(preset)}
            >
              {presetLabel(preset, ui)}
            </button>
          ))}
        </div>
      </div>

      <div className="split">
        <div className="stack">
          <h2>{ui.systemParamsHeading}</h2>

          <Range
            label={ui.peakSunHoursLabel}
            value={form.peakSunHours}
            min={BOUNDS.minPeakSunHours}
            max={BOUNDS.maxPeakSunHours}
            step={0.1}
            unit={` ${ui.unitH}`}
            onChange={(peakSunHours) => setForm((prev) => ({ ...prev, peakSunHours }))}
          />

          <div className="stack">
            <span>{ui.systemVoltageLabel}</span>
            <div className="actions" role="group" aria-label={ui.systemVoltageLabel}>
              {SYSTEM_VOLTAGES.map((voltage) => (
                <button
                  key={voltage}
                  type="button"
                  className="btn"
                  aria-pressed={form.systemVoltage === voltage}
                  onClick={() => setForm((prev) => ({ ...prev, systemVoltage: voltage }))}
                >
                  {`${voltage}${ui.unitV}`}
                </button>
              ))}
            </div>
          </div>

          <label>
            {ui.chemistryLabel}
            <select
              value={form.chemistry}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, chemistry: e.target.value as BatteryChemistry }))
              }
            >
              <option value="lifepo4">{ui.chemLifepo4}</option>
              <option value="agm">{ui.chemAgm}</option>
              <option value="gel">{ui.chemGel}</option>
            </select>
          </label>

          <div className="pair">
            <Range
              label={ui.autonomyLabel}
              value={form.daysOfAutonomy}
              min={BOUNDS.minDaysOfAutonomy}
              max={BOUNDS.maxDaysOfAutonomy}
              step={1}
              unit={` ${ui.unitDays}`}
              onChange={(daysOfAutonomy) => setForm((prev) => ({ ...prev, daysOfAutonomy }))}
            />
            <label>
              {`${ui.panelUnitWattsLabel} (${ui.unitW})`}
              <input
                type="number"
                min={BOUNDS.minPanelWatts}
                max={BOUNDS.maxPanelWatts}
                step={10}
                value={form.panelUnitWatts}
                onChange={(e) => setForm((prev) => ({ ...prev, panelUnitWatts: e.target.value }))}
              />
            </label>
          </div>

          <Range
            label={ui.panelDeratingLabel}
            value={form.panelDeratingPct}
            min={50}
            max={100}
            step={1}
            unit="%"
            onChange={(panelDeratingPct) => setForm((prev) => ({ ...prev, panelDeratingPct }))}
          />

          <div className="pair">
            <Range
              label={ui.inverterEffLabel}
              value={form.inverterEffPct}
              min={70}
              max={98}
              step={1}
              unit="%"
              onChange={(inverterEffPct) => setForm((prev) => ({ ...prev, inverterEffPct }))}
            />
            <Range
              label={ui.safetyMarginLabel}
              value={form.safetyMarginPct}
              min={0}
              max={100}
              step={5}
              unit="%"
              onChange={(safetyMarginPct) => setForm((prev) => ({ ...prev, safetyMarginPct }))}
            />
          </div>
        </div>

        <div className="panel stack">
          <h2>{ui.resultsHeading}</h2>

          {!response.ok ? (
            <p role="alert">{errorMessage(response.error, ui)}</p>
          ) : result ? (
            <div className="stack" aria-live="polite">
              <div className="pair">
                <div className="stack">
                  <span>{ui.statDailyEnergy}</span>
                  <span className="stat" dir="ltr">
                    {`${fmtInt(result.totalDailyWh)} ${ui.unitWh}`}
                  </span>
                  <span className="meta" dir="ltr">
                    {`${ui.typeAc} ${fmtInt(result.rawAcDailyWh)} + ${ui.typeDc} ${fmtInt(result.dcDailyWh)}`}
                  </span>
                </div>

                <div className="stack">
                  <span>{ui.statSolarArray}</span>
                  <span className="stat" dir="ltr">
                    {`${fmtInt(result.recommendedArrayWatts)} ${ui.unitW}`}
                  </span>
                  <span className="meta" dir="ltr">
                    {`${result.panelCount} ${ui.panelsShort} × ${fmtInt(result.panelUnitWatts)} ${ui.unitW}`}
                  </span>
                </div>
              </div>

              <div className="pair">
                <div className="stack">
                  <span>{ui.statBatteryBank}</span>
                  <span className="stat" dir="ltr">
                    {`${fmtTwo(result.batteryBankKwh)} ${ui.unitKwh}`}
                  </span>
                  <span className="meta" dir="ltr">
                    {`${fmtInt(result.batteryBankAh)} ${ui.unitAh} @ ${result.systemVoltage}${ui.unitV}`}
                  </span>
                </div>

                <div className="stack">
                  <span>{ui.statInverter}</span>
                  <span className="stat" dir="ltr">
                    {result.inverterNeeded
                      ? `${fmtInt(result.inverterRecommendedWatts)} ${ui.unitW}`
                      : `0 ${ui.unitW}`}
                  </span>
                  <span className="meta">
                    {result.inverterNeeded
                      ? `${fmtInt(result.peakSurgeWatts)} ${ui.peakSurgeUnit} · ${
                          result.inverterSurgeOk ? ui.surgePass : ui.surgeFail
                        }`
                      : ui.noInverterNeeded}
                  </span>
                </div>
              </div>

              <div className="row">
                <span>{ui.rowMpptRec}</span>
                <strong dir="ltr">
                  {`${fmtInt(result.mpptRecommendedAmps)} ${ui.unitA} (${fmtOne(result.mpptMinAmps)} ${ui.unitA})`}
                </strong>
              </div>

              {result.voltageBelowRecommended && (
                <p role="alert" className="meta">
                  {`${ui.voltageWarningPrefix} ${result.voltageRecommendation}${ui.unitV} ${ui.voltageWarningSuffix}`}
                </p>
              )}

              <div className="actions">
                <Copy common={common} text={specText}>
                  {ui.copySpecLabel}
                </Copy>
                <Download
                  common={common}
                  text={csvText}
                  name="solar-system-sizing.csv"
                  type="text/csv"
                />
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {result && (
        <div className="panel stack">
          <h2>{ui.diagramHeading}</h2>
          <SystemDiagramSvg result={result} ui={ui} fmtInt={fmtInt} fmtTwo={fmtTwo} />
        </div>
      )}

      <div className="panel stack">
        <div className="row">
          <h2>{ui.loadAuditHeading}</h2>
          <div className="actions">
            <button
              type="button"
              className="btn primary"
              disabled={form.appliances.length >= BOUNDS.maxAppliances}
              onClick={addAppliance}
            >
              {ui.addAppliance}
            </button>
            <button type="button" className="btn" onClick={resetCurrentPreset}>
              {ui.resetDefaults}
            </button>
          </div>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colEnabled}</th>
                <th>{ui.colAppliance}</th>
                <th>{ui.colType}</th>
                <th>{ui.colQty}</th>
                <th>{ui.colWatts}</th>
                <th>{ui.colSurge}</th>
                <th>{ui.colHours}</th>
                <th>{ui.colDailyWh}</th>
                <th>{ui.colRemove}</th>
              </tr>
            </thead>
            <tbody>
              {form.appliances.map((row, index) => {
                const breakdown = result?.items[index];
                const displayName = row.labelKey && ui[row.labelKey] ? ui[row.labelKey] : row.name;
                return (
                  <tr key={row.id}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`${ui.colEnabled}: ${displayName}`}
                        checked={row.enabled}
                        onChange={(e) => updateRow(row.id, { enabled: e.target.checked })}
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        aria-label={ui.colAppliance}
                        style={{ minWidth: '10rem' }}
                        value={displayName}
                        onChange={(e) =>
                          updateRow(row.id, { name: e.target.value, labelKey: undefined })
                        }
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn"
                        aria-label={`${ui.toggleTypeHint}: ${displayName}`}
                        aria-pressed={row.loadType === 'dc'}
                        onClick={() =>
                          updateRow(row.id, { loadType: row.loadType === 'ac' ? 'dc' : 'ac' })
                        }
                      >
                        {row.loadType === 'ac' ? ui.typeAc : ui.typeDc}
                      </button>
                    </td>
                    <td>
                      <input
                        type="number"
                        aria-label={`${ui.colQty}: ${displayName}`}
                        style={{ minWidth: '4rem' }}
                        min={BOUNDS.minQty}
                        max={BOUNDS.maxQty}
                        step={1}
                        value={row.qty}
                        onChange={(e) => updateRow(row.id, { qty: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        aria-label={`${ui.colWatts}: ${displayName}`}
                        style={{ minWidth: '5rem' }}
                        min={BOUNDS.minWatts}
                        max={BOUNDS.maxWatts}
                        step="any"
                        value={row.runningWatts}
                        onChange={(e) => updateRow(row.id, { runningWatts: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        aria-label={`${ui.colSurge}: ${displayName}`}
                        style={{ minWidth: '4.5rem' }}
                        min={BOUNDS.minSurgeFactor}
                        max={BOUNDS.maxSurgeFactor}
                        step="0.1"
                        value={row.surgeFactor}
                        onChange={(e) => updateRow(row.id, { surgeFactor: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        aria-label={`${ui.colHours}: ${displayName}`}
                        style={{ minWidth: '4.5rem' }}
                        min={BOUNDS.minHours}
                        max={BOUNDS.maxHours}
                        step="0.1"
                        value={row.hoursPerDay}
                        onChange={(e) => updateRow(row.id, { hoursPerDay: e.target.value })}
                      />
                    </td>
                    <td dir="ltr">
                      {breakdown && row.enabled ? fmtOne(breakdown.adjustedDailyWh) : '0.0'}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn"
                        aria-label={`${ui.removeLabel}: ${displayName}`}
                        onClick={() => removeAppliance(row.id)}
                      >
                        {ui.removeLabel}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {result && (
        <div className="panel stack">
          <h2>{ui.breakdownHeading}</h2>
          <div className="table-scroll">
            <table>
              <tbody>
                <tr>
                  <td>{ui.rowRawAc}</td>
                  <td dir="ltr">{`${fmtOne(result.rawAcDailyWh)} ${ui.unitWhDay}`}</td>
                </tr>
                <tr>
                  <td>{ui.rowInverterLoss}</td>
                  <td dir="ltr">{`${fmtOne(result.inverterLossDailyWh)} ${ui.unitWhDay}`}</td>
                </tr>
                <tr>
                  <td>{ui.rowDcDirect}</td>
                  <td dir="ltr">{`${fmtOne(result.dcDailyWh)} ${ui.unitWhDay}`}</td>
                </tr>
                <tr>
                  <td>
                    <strong>{ui.rowTotalDaily}</strong>
                  </td>
                  <td dir="ltr">
                    <strong>{`${fmtOne(result.totalDailyWh)} ${ui.unitWhDay}`}</strong>
                  </td>
                </tr>
                <tr>
                  <td>{ui.rowChargeInput}</td>
                  <td dir="ltr">{`${fmtOne(result.batteryChargeInputWh)} ${ui.unitWhDay}`}</td>
                </tr>
                <tr>
                  <td>{ui.rowEffectiveSun}</td>
                  <td dir="ltr">{`${fmtTwo(result.effectiveSunHours)} ${ui.unitH}`}</td>
                </tr>
                <tr>
                  <td>{ui.rowRawArray}</td>
                  <td dir="ltr">{`${fmtInt(result.rawArrayWatts)} ${ui.unitW}`}</td>
                </tr>
                <tr>
                  <td>{ui.rowPanelConfig}</td>
                  <td dir="ltr">
                    {`${result.panelCount} × ${fmtInt(result.panelUnitWatts)} ${ui.unitW} = ${fmtInt(result.recommendedArrayWatts)} ${ui.unitW}`}
                  </td>
                </tr>
                <tr>
                  <td>{ui.rowEstimatedYield}</td>
                  <td dir="ltr">{`${fmtInt(result.estimatedDailyYieldWh)} ${ui.unitWhDay}`}</td>
                </tr>
                <tr>
                  <td>{ui.rowCoverage}</td>
                  <td dir="ltr">{fmtPctOne(result.solarCoverageRatio)}</td>
                </tr>
                <tr>
                  <td>{ui.rowUsableBattery}</td>
                  <td dir="ltr">
                    {`${fmtTwo(result.usableBatteryKwh)} ${ui.unitKwh} (${fmtInt(result.usableBatteryAh)} ${ui.unitAh})`}
                  </td>
                </tr>
                <tr>
                  <td>{ui.rowDodCharge}</td>
                  <td dir="ltr">
                    {`${formatPercent(lang, result.chemistrySpec.maxDod)} / ${formatPercent(lang, result.chemistrySpec.chargeEfficiency)}`}
                  </td>
                </tr>
                <tr>
                  <td>
                    <strong>{ui.rowBatteryTotal}</strong>
                  </td>
                  <td dir="ltr">
                    <strong>
                      {`${fmtTwo(result.batteryBankKwh)} ${ui.unitKwh} (${fmtInt(result.batteryBankAh)} ${ui.unitAh} @ ${result.systemVoltage}${ui.unitV})`}
                    </strong>
                  </td>
                </tr>
                <tr>
                  <td>{ui.rowMpptMin}</td>
                  <td dir="ltr">{`${fmtOne(result.mpptMinAmps)} ${ui.unitA}`}</td>
                </tr>
                <tr>
                  <td>
                    <strong>{ui.rowMpptRec}</strong>
                  </td>
                  <td dir="ltr">
                    <strong>{`${fmtInt(result.mpptRecommendedAmps)} ${ui.unitA}`}</strong>
                  </td>
                </tr>
                <tr>
                  <td>{ui.rowAcRunning}</td>
                  <td dir="ltr">{`${fmtInt(result.acRunningWatts)} ${ui.unitW}`}</td>
                </tr>
                <tr>
                  <td>{ui.rowInverterMin}</td>
                  <td dir="ltr">{`${fmtInt(result.inverterMinContinuousWatts)} ${ui.unitW}`}</td>
                </tr>
                <tr>
                  <td>{ui.rowPeakSurge}</td>
                  <td dir="ltr">{`${fmtInt(result.peakSurgeWatts)} ${ui.unitW}`}</td>
                </tr>
                <tr>
                  <td>{ui.rowInverterSurgeRating}</td>
                  <td dir="ltr">
                    {result.inverterNeeded
                      ? `${fmtInt(result.inverterSurgeRatingWatts)} ${ui.unitW} — ${
                          result.inverterSurgeOk ? ui.surgePass : ui.surgeFail
                        }`
                      : ui.noInverterNeeded}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
