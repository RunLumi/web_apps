import { useMemo, useState } from 'react';
import { IconRotate } from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  CURRENCY_META,
  CURRENCIES,
  DEFAULT_INPUT,
  VEHICLE_PRESETS,
  CHARGER_PRESETS,
  TAPER_PROFILES,
  buildChargeCurveGeometry,
  findNearestCurvePoint,
  formatDurationParts,
  kwhPer100KmToMiPerKwh,
  lPer100KmToMpg,
  miPerKwhToKwhPer100Km,
  mpgToLPer100Km,
  pricePerGalToPerLiter,
  pricePerLiterToPerGal,
  simulateEvCharging,
  type ChargerPresetId,
  type CurrencyCode,
  type EvInput,
  type TaperProfile,
  type UnitSystem,
  type VehiclePresetId,
} from './ev';

function fmtTpl(tpl: string, vars: Record<string, string | number>): string {
  let out = tpl;
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{${k}}`, String(v));
  }
  return out;
}

function formatDurationText(mins: number, hrShort: string, minShort: string): string {
  const { hours, minutes } = formatDurationParts(mins);
  if (hours <= 0) return `${minutes}${minShort}`;
  return `${hours}${hrShort} ${minutes}${minShort}`;
}

export default function App({ lang, ui, common }: AppProps) {
  const [unit, setUnit] = useState<UnitSystem>('imperial');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [vehiclePreset, setVehiclePreset] = useState<VehiclePresetId | 'custom'>('suv');
  const [chargerPreset, setChargerPreset] = useState<ChargerPresetId>('dc_150');
  const [input, setInput] = useState<EvInput>(DEFAULT_INPUT);
  const [scrubMinute, setScrubMinute] = useState<number | null>(null);

  const sym = CURRENCY_META[currency].symbol;
  const distUnit = unit === 'imperial' ? ui.unitMi : ui.unitKm;

  const update = <K extends keyof EvInput>(key: K, val: EvInput[K]): void => {
    setInput((prev) => ({ ...prev, [key]: val }));
  };

  const applyVehiclePreset = (id: VehiclePresetId | 'custom'): void => {
    setVehiclePreset(id);
    if (id === 'custom') return;
    const found = VEHICLE_PRESETS.find((v) => v.id === id);
    if (!found) return;
    setInput((prev) => ({
      ...prev,
      batteryKwh: found.batteryKwh,
      evEfficiencyMiPerKwh: found.efficiencyMiPerKwh,
      vehicleMaxDcKw: found.maxDcPowerKw,
    }));
  };

  const applyChargerPreset = (id: ChargerPresetId | 'custom'): void => {
    setChargerPreset(id);
    if (id === 'custom') return;
    const found = CHARGER_PRESETS.find((c) => c.id === id);
    if (!found) return;
    setInput((prev) => ({
      ...prev,
      chargerPowerKw: found.powerKw,
      chargingEfficiencyPct: found.efficiencyPct,
      taperProfile: found.taperProfile,
      electricityRate: found.isDc ? prev.dcBenchmarkRate : prev.homeBenchmarkRate,
    }));
  };

  const handleReset = (): void => {
    setUnit('imperial');
    setCurrency('USD');
    setVehiclePreset('suv');
    setChargerPreset('dc_150');
    setInput(DEFAULT_INPUT);
    setScrubMinute(null);
  };

  const outcome = useMemo(() => simulateEvCharging(input), [input]);
  const curveGeo = useMemo(
    () => (outcome.ok ? buildChargeCurveGeometry(outcome.data) : null),
    [outcome],
  );

  const fmtMoney = (v: number, digits: number = 2): string =>
    `${sym}${formatNumber(lang, v, { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;

  const scrubPoint = useMemo(() => {
    if (!outcome.ok || scrubMinute === null) return null;
    return findNearestCurvePoint(outcome.data.fullCurve, scrubMinute);
  }, [outcome, scrubMinute]);

  const evEffDisplay =
    unit === 'imperial'
      ? Number(input.evEfficiencyMiPerKwh.toFixed(2))
      : Number(miPerKwhToKwhPer100Km(input.evEfficiencyMiPerKwh).toFixed(1));

  const gasEffDisplay =
    unit === 'imperial'
      ? Number(input.gasMpg.toFixed(1))
      : Number(mpgToLPer100Km(input.gasMpg).toFixed(1));

  const gasPriceDisplay =
    unit === 'imperial'
      ? Number(input.gasPricePerGal.toFixed(2))
      : Number(pricePerGalToPerLiter(input.gasPricePerGal).toFixed(2));

  const summaryText = useMemo(() => {
    if (!outcome.ok) return '';
    const d = outcome.data;
    const effStr =
      unit === 'imperial'
        ? `${input.evEfficiencyMiPerKwh.toFixed(1)} mi/kWh`
        : `${d.evKwhPer100Km.toFixed(1)} kWh/100km`;
    const rangeVal = unit === 'imperial' ? d.session.addedRangeMi : d.session.addedRangeKm;
    const costDist = unit === 'imperial' ? d.costPerMile : d.costPerKm;
    const cost100 = unit === 'imperial' ? d.costPer100Mi : d.costPer100Km;
    const eqGas =
      unit === 'imperial'
        ? `${sym}${d.equivalentGasPricePerGal.toFixed(2)}/${ui.unitGal}`
        : `${sym}${d.equivalentGasPricePerLiter.toFixed(2)}/${ui.unitL}`;
    const savings = unit === 'imperial' ? d.savingsPer10kMi : d.savingsPer10kKm;
    const co2 = unit === 'imperial' ? d.co2SavedKgPer10kMi : d.co2SavedKgPer10kKm;
    return [
      ui.summaryHeader,
      fmtTpl(ui.summaryVehicleLine, {
        battery: input.batteryKwh,
        eff: effStr,
        peak: d.effectivePeakKw.toFixed(1),
      }),
      fmtTpl(ui.summarySessionLine, {
        start: input.startSocPct,
        target: input.targetSocPct,
        time: formatDurationText(d.session.durationMinutes, ui.unitHrShort, ui.unitMinShort),
        batKwh: d.session.energyBatteryKwh.toFixed(2),
        wallKwh: d.session.energyWallKwh.toFixed(2),
        range: `${rangeVal.toFixed(1)} ${distUnit}`,
      }),
      fmtTpl(ui.summaryCostLine, {
        total: `${sym}${d.session.sessionCost.toFixed(2)}`,
        perDist: `${sym}${costDist.toFixed(3)}/${distUnit}`,
        per100: `${sym}${cost100.toFixed(2)}/100 ${distUnit}`,
        eqGas,
      }),
      fmtTpl(ui.summaryTaperLine, {
        tSweet: formatDurationText(d.sweetSpot10to80.durationMinutes, ui.unitHrShort, ui.unitMinShort),
        tPenalty: formatDurationText(d.penalty80to100.durationMinutes, ui.unitHrShort, ui.unitMinShort),
        ratio: d.penaltySpeedRatioVsSweetSpot.toFixed(1),
      }),
      fmtTpl(ui.summarySavingsLine, {
        unit: distUnit,
        savings: `${sym}${Math.round(savings)}`,
        co2: Math.abs(Math.round(co2)),
        dir: co2 >= 0 ? ui.parityCo2Saved : ui.parityCo2Higher,
      }),
    ].join('\n');
  }, [outcome, unit, input, sym, ui, distUnit]);

  const vehiclePresetLabel = (id: VehiclePresetId | 'custom'): string => {
    switch (id) {
      case 'compact':
        return ui.presetCompact;
      case 'suv':
        return ui.presetSuv;
      case 'sedan':
        return ui.presetSedan;
      case 'truck':
        return ui.presetTruck;
      case 'custom':
        return ui.presetCustom;
    }
  };

  const chargerPresetLabel = (id: ChargerPresetId | 'custom'): string => {
    switch (id) {
      case 'l1':
        return ui.chargerL1;
      case 'l2_7':
        return ui.chargerL2_7;
      case 'l2_11':
        return ui.chargerL2_11;
      case 'dc_50':
        return ui.chargerDc50;
      case 'dc_150':
        return ui.chargerDc150;
      case 'dc_250':
        return ui.chargerDc250;
      case 'dc_350':
        return ui.chargerDc350;
      case 'custom':
        return ui.chargerCustom;
    }
  };

  const taperLabel = (id: TaperProfile): string => {
    switch (id) {
      case 'flat':
        return ui.taperFlat;
      case 'standard':
        return ui.taperStandard;
      case 'aggressive':
        return ui.taperAggressive;
    }
  };

  return (
    <div className="stack">
      <div className="panel stack">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <strong>{ui.controlsBarLabel}</strong>
          <button type="button" className="btn" onClick={handleReset}>
            <IconRotate size={16} aria-hidden />
            {ui.resetDefaults}
          </button>
        </div>

        <div className="pair">
          <div className="stack" style={{ gap: '0.25rem' }}>
            <label htmlFor="ev-unit">{ui.unitSystemLabel}</label>
            <select id="ev-unit" value={unit} onChange={(e) => setUnit(e.target.value as UnitSystem)}>
              <option value="imperial">{ui.unitImperial}</option>
              <option value="metric">{ui.unitMetric}</option>
            </select>
          </div>
          <div className="stack" style={{ gap: '0.25rem' }}>
            <label htmlFor="ev-currency">{ui.currencyLabel}</label>
            <select id="ev-currency" value={currency} onChange={(e) => setCurrency(e.target.value as CurrencyCode)}>
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c === 'USD' ? ui.currencyUSD : c === 'EUR' ? ui.currencyEUR : ui.currencyGBP}
                </option>
              ))}
            </select>
          </div>
        </div>

        <h3>{ui.vehicleSectionTitle}</h3>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.75rem' }}>
          <div className="stack" style={{ gap: '0.25rem' }}>
            <label htmlFor="ev-vehicle-preset">{ui.vehiclePresetLabel}</label>
            <select
              id="ev-vehicle-preset"
              value={vehiclePreset}
              onChange={(e) => applyVehiclePreset(e.target.value as VehiclePresetId | 'custom')}
            >
              {VEHICLE_PRESETS.map((v) => (
                <option key={v.id} value={v.id}>{vehiclePresetLabel(v.id)}</option>
              ))}
              <option value="custom">{ui.presetCustom}</option>
            </select>
          </div>
          <div className="stack" style={{ gap: '0.25rem' }}>
            <label htmlFor="ev-battery">{ui.batteryKwhLabel}</label>
            <input
              id="ev-battery"
              type="number"
              min={5}
              max={250}
              step={1}
              value={input.batteryKwh}
              onChange={(e) => {
                setVehiclePreset('custom');
                update('batteryKwh', Number(e.target.value));
              }}
            />
          </div>
          <div className="stack" style={{ gap: '0.25rem' }}>
            <label htmlFor="ev-efficiency">
              {unit === 'imperial' ? ui.evEffImperialLabel : ui.evEffMetricLabel}
            </label>
            <input
              id="ev-efficiency"
              type="number"
              step={0.1}
              value={evEffDisplay}
              onChange={(e) => {
                const raw = Number(e.target.value);
                setVehiclePreset('custom');
                update(
                  'evEfficiencyMiPerKwh',
                  unit === 'imperial' ? raw : kwhPer100KmToMiPerKwh(raw),
                );
              }}
            />
          </div>
          <div className="stack" style={{ gap: '0.25rem' }}>
            <label htmlFor="ev-max-dc">{ui.vehicleMaxDcLabel}</label>
            <input
              id="ev-max-dc"
              type="number"
              min={10}
              max={500}
              step={5}
              value={input.vehicleMaxDcKw}
              onChange={(e) => {
                setVehiclePreset('custom');
                update('vehicleMaxDcKw', Number(e.target.value));
              }}
            />
          </div>
        </div>

        <h3>{ui.chargerSectionTitle}</h3>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.75rem' }}>
          <div className="stack" style={{ gap: '0.25rem' }}>
            <label htmlFor="ev-charger-preset">{ui.chargerPresetLabel}</label>
            <select
              id="ev-charger-preset"
              value={chargerPreset}
              onChange={(e) => applyChargerPreset(e.target.value as ChargerPresetId | 'custom')}
            >
              {CHARGER_PRESETS.map((c) => (
                <option key={c.id} value={c.id}>{chargerPresetLabel(c.id)}</option>
              ))}
              <option value="custom">{ui.chargerCustom}</option>
            </select>
          </div>
          <div className="stack" style={{ gap: '0.25rem' }}>
            <label htmlFor="ev-charger-kw">{ui.chargerPowerLabel}</label>
            <input
              id="ev-charger-kw"
              type="number"
              step={0.1}
              value={input.chargerPowerKw}
              onChange={(e) => {
                setChargerPreset('custom');
                update('chargerPowerKw', Number(e.target.value));
              }}
            />
          </div>
          <div className="stack" style={{ gap: '0.25rem' }}>
            <label htmlFor="ev-eff-pct">{ui.chargingEffLabel}</label>
            <input
              id="ev-eff-pct"
              type="number"
              min={50}
              max={100}
              step={1}
              value={input.chargingEfficiencyPct}
              onChange={(e) => {
                setChargerPreset('custom');
                update('chargingEfficiencyPct', Number(e.target.value));
              }}
            />
          </div>
          <div className="stack" style={{ gap: '0.25rem' }}>
            <label htmlFor="ev-rate">{fmtTpl(ui.electricityRateLabel, { sym })}</label>
            <input
              id="ev-rate"
              type="number"
              min={0}
              max={5}
              step={0.01}
              value={input.electricityRate}
              onChange={(e) => {
                setChargerPreset('custom');
                update('electricityRate', Number(e.target.value));
              }}
            />
          </div>
          <div className="stack" style={{ gap: '0.25rem' }}>
            <label htmlFor="ev-start-soc">{ui.startSocLabel}</label>
            <input
              id="ev-start-soc"
              type="number"
              min={0}
              max={99}
              step={1}
              value={input.startSocPct}
              onChange={(e) => update('startSocPct', Number(e.target.value))}
            />
          </div>
          <div className="stack" style={{ gap: '0.25rem' }}>
            <label htmlFor="ev-target-soc">{ui.targetSocLabel}</label>
            <input
              id="ev-target-soc"
              type="number"
              min={1}
              max={100}
              step={1}
              value={input.targetSocPct}
              onChange={(e) => update('targetSocPct', Number(e.target.value))}
            />
          </div>
          <div className="stack" style={{ gap: '0.25rem' }}>
            <label htmlFor="ev-taper">{ui.taperProfileLabel}</label>
            <select
              id="ev-taper"
              value={input.taperProfile}
              onChange={(e) => {
                setChargerPreset('custom');
                update('taperProfile', e.target.value as TaperProfile);
              }}
            >
              {TAPER_PROFILES.map((t) => (
                <option key={t} value={t}>{taperLabel(t)}</option>
              ))}
            </select>
          </div>
        </div>

        <h3>{ui.gasSectionTitle}</h3>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.75rem' }}>
          <div className="stack" style={{ gap: '0.25rem' }}>
            <label htmlFor="ev-gas-eff">
              {unit === 'imperial' ? ui.gasEffImperialLabel : ui.gasEffMetricLabel}
            </label>
            <input
              id="ev-gas-eff"
              type="number"
              step={0.1}
              value={gasEffDisplay}
              onChange={(e) => {
                const raw = Number(e.target.value);
                update('gasMpg', unit === 'imperial' ? raw : lPer100KmToMpg(raw));
              }}
            />
          </div>
          <div className="stack" style={{ gap: '0.25rem' }}>
            <label htmlFor="ev-gas-price">
              {fmtTpl(unit === 'imperial' ? ui.gasPriceImperialLabel : ui.gasPriceMetricLabel, { sym })}
            </label>
            <input
              id="ev-gas-price"
              type="number"
              step={0.05}
              value={gasPriceDisplay}
              onChange={(e) => {
                const raw = Number(e.target.value);
                update('gasPricePerGal', unit === 'imperial' ? raw : pricePerLiterToPerGal(raw));
              }}
            />
          </div>
          <div className="stack" style={{ gap: '0.25rem' }}>
            <label htmlFor="ev-home-rate">{fmtTpl(ui.homeRateLabel, { sym })}</label>
            <input
              id="ev-home-rate"
              type="number"
              step={0.01}
              value={input.homeBenchmarkRate}
              onChange={(e) => update('homeBenchmarkRate', Number(e.target.value))}
            />
          </div>
          <div className="stack" style={{ gap: '0.25rem' }}>
            <label htmlFor="ev-dc-rate">{fmtTpl(ui.dcRateLabel, { sym })}</label>
            <input
              id="ev-dc-rate"
              type="number"
              step={0.01}
              value={input.dcBenchmarkRate}
              onChange={(e) => update('dcBenchmarkRate', Number(e.target.value))}
            />
          </div>
          <div className="stack" style={{ gap: '0.25rem' }}>
            <label htmlFor="ev-grid-co2">{ui.gridCo2Label}</label>
            <input
              id="ev-grid-co2"
              type="number"
              step={0.01}
              value={input.gridCo2KgPerKwh}
              onChange={(e) => update('gridCo2KgPerKwh', Number(e.target.value))}
            />
          </div>
        </div>
      </div>

      {!outcome.ok ? (
        <div className="panel" role="alert">
          <p>{ui[outcome.error] ?? outcome.error}</p>
        </div>
      ) : (
        <>
          <div className="pair">
            <div className="stat">
              <span>{ui.statChargeTime}</span>
              <strong dir="ltr">
                {formatDurationText(outcome.data.session.durationMinutes, ui.unitHrShort, ui.unitMinShort)}
              </strong>
              <small className="meta">
                {fmtTpl(ui.statAvgPowerNote, {
                  kw: outcome.data.session.avgPowerKw.toFixed(1),
                  socStart: input.startSocPct,
                  socTarget: input.targetSocPct,
                })}
              </small>
            </div>
            <div className="stat">
              <span>{ui.statSessionCost}</span>
              <strong dir="ltr">{fmtMoney(outcome.data.session.sessionCost)}</strong>
              <small className="meta">
                {fmtTpl(ui.statCostPerDistNote, {
                  costPerDist: `${fmtMoney(unit === 'imperial' ? outcome.data.costPerMile : outcome.data.costPerKm, 3)}/${distUnit}`,
                  mpge: outcome.data.mpgeWallToWheel.toFixed(1),
                })}
              </small>
            </div>
            <div className="stat">
              <span>{ui.statBatteryEnergy}</span>
              <strong dir="ltr">{outcome.data.session.energyBatteryKwh.toFixed(2)} {ui.unitKwh}</strong>
              <small className="meta">
                {fmtTpl(ui.statRangeAddedNote, {
                  range: `${(unit === 'imperial' ? outcome.data.session.addedRangeMi : outcome.data.session.addedRangeKm).toFixed(1)} ${distUnit}`,
                })}
              </small>
            </div>
            <div className="stat">
              <span>{ui.statWallEnergy}</span>
              <strong dir="ltr">{outcome.data.session.energyWallKwh.toFixed(2)} {ui.unitKwh}</strong>
              <small className="meta">
                {fmtTpl(ui.statLossNote, {
                  loss: outcome.data.session.efficiencyLossKwh.toFixed(2),
                  eff: input.chargingEfficiencyPct,
                })}
              </small>
            </div>
          </div>

          <div className="panel stack">
            <h2>{ui.taperSectionTitle}</h2>
            <div style={{ overflowX: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th>{ui.taperColSegment}</th>
                    <th>{ui.taperColEnergy}</th>
                    <th>{ui.taperColTime}</th>
                    <th>{ui.taperColAvgKw}</th>
                    <th>{ui.taperColPace}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>{ui.taperRowSweetSpot}</td>
                    <td dir="ltr">{outcome.data.sweetSpot10to80.energyBatteryKwh.toFixed(2)}</td>
                    <td dir="ltr">{formatDurationText(outcome.data.sweetSpot10to80.durationMinutes, ui.unitHrShort, ui.unitMinShort)}</td>
                    <td dir="ltr">{outcome.data.sweetSpot10to80.avgPowerKw.toFixed(1)} {ui.unitKw}</td>
                    <td dir="ltr">{outcome.data.sweetSpot10to80.minutesPerSocPct.toFixed(2)}</td>
                  </tr>
                  <tr>
                    <td>{ui.taperRow60to80}</td>
                    <td dir="ltr">{outcome.data.block60to80.energyBatteryKwh.toFixed(2)}</td>
                    <td dir="ltr">{formatDurationText(outcome.data.block60to80.durationMinutes, ui.unitHrShort, ui.unitMinShort)}</td>
                    <td dir="ltr">{outcome.data.block60to80.avgPowerKw.toFixed(1)} {ui.unitKw}</td>
                    <td dir="ltr">{outcome.data.block60to80.minutesPerSocPct.toFixed(2)}</td>
                  </tr>
                  <tr>
                    <td>{ui.taperRowPenalty}</td>
                    <td dir="ltr">{outcome.data.penalty80to100.energyBatteryKwh.toFixed(2)}</td>
                    <td dir="ltr">{formatDurationText(outcome.data.penalty80to100.durationMinutes, ui.unitHrShort, ui.unitMinShort)}</td>
                    <td dir="ltr">{outcome.data.penalty80to100.avgPowerKw.toFixed(1)} {ui.unitKw}</td>
                    <td dir="ltr">{outcome.data.penalty80to100.minutesPerSocPct.toFixed(2)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="meta">
              {input.taperProfile === 'flat'
                ? fmtTpl(ui.penaltyCalloutFlat, {
                    pace: outcome.data.sweetSpot10to80.minutesPerSocPct.toFixed(2),
                  })
                : fmtTpl(ui.penaltyCalloutTaper, {
                    ratioSweet: outcome.data.penaltySpeedRatioVsSweetSpot.toFixed(1),
                    ratioMid: outcome.data.penaltySpeedRatioVs60to80.toFixed(1),
                  })}
            </p>
          </div>

          {curveGeo && (
            <div className="panel stack">
              <h2>{ui.curveChartTitle}</h2>
              <svg
                role="img"
                aria-label={ui.curveChartAriaLabel}
                viewBox={`0 0 ${curveGeo.width} ${curveGeo.height}`}
                style={{ width: '100%', height: 'auto' }}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const relX = ((e.clientX - rect.left) / rect.width) * curveGeo.width;
                  const frac = Math.max(0, Math.min(1, (relX - curveGeo.padLeft) / curveGeo.plotW));
                  setScrubMinute(frac * curveGeo.maxMinutes);
                }}
              >
                <rect
                  x={curveGeo.sessionStartX}
                  y={curveGeo.padTop}
                  width={Math.max(2, curveGeo.sessionEndX - curveGeo.sessionStartX)}
                  height={curveGeo.plotH}
                  fill="rgba(59, 130, 246, 0.14)"
                />
                <path d={curveGeo.powerAreaPath} fill="rgba(14, 165, 233, 0.18)" />
                <path d={curveGeo.powerLinePath} fill="none" stroke="#0284c7" strokeWidth="2.5" />
                <path d={curveGeo.socLinePath} fill="none" stroke="#16a34a" strokeWidth="2" strokeDasharray="5 3" />
                {curveGeo.kneeX !== null && (
                  <line
                    x1={curveGeo.kneeX}
                    y1={curveGeo.padTop}
                    x2={curveGeo.kneeX}
                    y2={curveGeo.padTop + curveGeo.plotH}
                    stroke="#d97706"
                    strokeDasharray="4 4"
                    strokeWidth="1.5"
                  />
                )}
                {curveGeo.xTicks.map((t) => {
                  const x = curveGeo.padLeft + (t / curveGeo.maxMinutes) * curveGeo.plotW;
                  return (
                    <text
                      key={t}
                      x={x}
                      y={curveGeo.height - 10}
                      textAnchor="middle"
                      fontSize="11"
                      fill="currentColor"
                    >
                      {Math.round(t)}m
                    </text>
                  );
                })}
                {curveGeo.powerTicks.map((p) => {
                  const y = curveGeo.padTop + (1 - p / curveGeo.maxPowerKw) * curveGeo.plotH;
                  return (
                    <text
                      key={p}
                      x={curveGeo.padLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="11"
                      fill="currentColor"
                    >
                      {Math.round(p)}
                    </text>
                  );
                })}
              </svg>
              <p className="meta">
                {scrubPoint
                  ? fmtTpl(ui.scrubReadout, {
                      min: scrubPoint.minute.toFixed(1),
                      soc: scrubPoint.socPct.toFixed(0),
                      kw: scrubPoint.powerKw.toFixed(1),
                      pctPeak: Math.round(scrubPoint.taperFactor * 100),
                    })
                  : ui.scrubPrompt}
              </p>
            </div>
          )}

          <div className="panel stack">
            <h2>{fmtTpl(ui.paritySectionTitle, { unit: distUnit })}</h2>
            <div className="pair">
              <div className="stat">
                <span>{ui.parityEqGas}</span>
                <strong dir="ltr">
                  {fmtMoney(
                    unit === 'imperial'
                      ? outcome.data.equivalentGasPricePerGal
                      : outcome.data.equivalentGasPricePerLiter,
                  )}
                  /{unit === 'imperial' ? ui.unitGal : ui.unitL}
                </strong>
                <small className="meta">
                  {fmtTpl(ui.parityGasBaselineNote, {
                    gasPrice: `${fmtMoney(gasPriceDisplay)}/${unit === 'imperial' ? ui.unitGal : ui.unitL}`,
                    gasEff: unit === 'imperial' ? `${gasEffDisplay} MPG` : `${gasEffDisplay} L/100km`,
                  })}
                </small>
              </div>
              <div className="stat">
                <span>{fmtTpl(ui.paritySavings, { unit: distUnit })}</span>
                <strong dir="ltr">
                  {fmtMoney(
                    Math.abs(unit === 'imperial' ? outcome.data.savingsPer10kMi : outcome.data.savingsPer10kKm),
                    0,
                  )}
                </strong>
                <small className="meta">
                  {(unit === 'imperial' ? outcome.data.savingsPer10kMi : outcome.data.savingsPer10kKm) >= 0
                    ? ui.paritySavingsNoteEvCheaper
                    : ui.paritySavingsNoteGasCheaper}
                </small>
              </div>
              <div className="stat">
                <span>{fmtTpl(ui.parityCo2Delta, { unit: distUnit })}</span>
                <strong dir="ltr">
                  {formatNumber(
                    lang,
                    Math.abs(Math.round(unit === 'imperial' ? outcome.data.co2SavedKgPer10kMi : outcome.data.co2SavedKgPer10kKm)),
                  )}{' '}
                  kg
                </strong>
                <small className="meta">
                  {fmtTpl(ui.parityCo2Breakdown, {
                    evCo2: formatNumber(
                      lang,
                      Math.round(unit === 'imperial' ? outcome.data.evCo2KgPer10kMi : outcome.data.evCo2KgPer10kKm),
                    ),
                    gasCo2: formatNumber(
                      lang,
                      Math.round(unit === 'imperial' ? outcome.data.gasCo2KgPer10kMi : outcome.data.gasCo2KgPer10kKm),
                    ),
                  })}
                </small>
              </div>
            </div>

            <h3>{fmtTpl(ui.costChartTitle, { unit: distUnit })}</h3>
            <div className="stack" style={{ gap: '0.5rem' }}>
              {outcome.data.comparisonBars.map((entry) => {
                const maxVal = Math.max(
                  1,
                  ...outcome.data.comparisonBars.map((b) => (unit === 'imperial' ? b.costPer100Mi : b.costPer100Km)),
                );
                const val = unit === 'imperial' ? entry.costPer100Mi : entry.costPer100Km;
                const label =
                  entry.id === 'homeL2'
                    ? fmtTpl(ui.barHomeL2, { rate: fmtMoney(input.homeBenchmarkRate) })
                    : entry.id === 'session'
                      ? fmtTpl(ui.barSession, { rate: fmtMoney(input.electricityRate) })
                      : entry.id === 'dcFast'
                        ? fmtTpl(ui.barDcFast, { rate: fmtMoney(input.dcBenchmarkRate) })
                        : fmtTpl(ui.barGas, {
                            eff: unit === 'imperial' ? `${gasEffDisplay} MPG` : `${gasEffDisplay} L/100km`,
                          });
                return (
                  <div key={entry.id} className="stack" style={{ gap: '0.2rem' }}>
                    <div className="row" style={{ justifyContent: 'space-between', fontSize: '0.9rem' }}>
                      <span>{label}</span>
                      <strong dir="ltr">{fmtTpl(ui.costPer100Format, { cost: fmtMoney(val), unit: distUnit })}</strong>
                    </div>
                    <div style={{ background: 'var(--surface-2, #e2e8f0)', borderRadius: '999px', height: '0.65rem', overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${Math.min(100, (val / maxVal) * 100)}%`,
                          height: '100%',
                          background: entry.id === 'gas' ? '#dc2626' : entry.id === 'homeL2' ? '#16a34a' : '#0284c7',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="meta">{ui.disclaimer}</p>
            <div className="actions">
              <Copy common={common} text={summaryText} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
