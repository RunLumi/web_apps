import { useMemo, useState } from 'react';
import { IconPlus, IconRestore, IconTrash } from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  BOUNDS,
  CURRENCY_SYMBOLS,
  DEFAULT_TRIP_INPUT,
  buildLogCsv,
  buildReferenceTable,
  buildTripCsv,
  calculateActualLog,
  calculateTrip,
  convertEconomy,
  currencyDecimals,
  formatFixed,
  parseNumericField,
  priceDecimals,
  type CurrencySymbol,
  type DistanceUnit,
  type EconomyAll,
  type EconomyUnit,
  type FuelErrorCode,
  type FuelField,
  type FuelPriceUnit,
  type FuelType,
  type FuelVolumeUnit,
  type LogDistanceMode,
  type LogResult,
  type SensitivityRowId,
  type TripCsvLabels,
  type TripResult,
} from './fuel';

type TabId = 'trip' | 'converter' | 'log';

type TripFormState = {
  distance: string;
  distanceUnit: DistanceUnit;
  economy: string;
  economyUnit: EconomyUnit;
  fuelPrice: string;
  fuelPriceUnit: FuelPriceUnit;
  currency: CurrencySymbol;
  roundTrip: boolean;
  extraCosts: string;
  passengers: string;
  driverExempt: boolean;
  fuelType: FuelType;
};

type ConverterState = {
  mpg_us: string;
  mpg_uk: string;
  l_per_100km: string;
  km_per_l: string;
  activeUnit: EconomyUnit;
};

type LogFormState = {
  mode: LogDistanceMode;
  odometerStart: string;
  odometerEnd: string;
  distanceDriven: string;
  distanceUnit: DistanceUnit;
  fuelUsed: string;
  fuelUnit: FuelVolumeUnit;
  totalPaid: string;
  currency: CurrencySymbol;
  fuelType: FuelType;
};

const INITIAL_TRIP_FORM: TripFormState = {
  distance: String(DEFAULT_TRIP_INPUT.distance),
  distanceUnit: DEFAULT_TRIP_INPUT.distanceUnit,
  economy: String(DEFAULT_TRIP_INPUT.economy),
  economyUnit: DEFAULT_TRIP_INPUT.economyUnit,
  fuelPrice: formatFixed(DEFAULT_TRIP_INPUT.fuelPrice, 2),
  fuelPriceUnit: DEFAULT_TRIP_INPUT.fuelPriceUnit,
  currency: DEFAULT_TRIP_INPUT.currency,
  roundTrip: DEFAULT_TRIP_INPUT.roundTrip,
  extraCosts: String(DEFAULT_TRIP_INPUT.extraCosts),
  passengers: String(DEFAULT_TRIP_INPUT.passengers),
  driverExempt: DEFAULT_TRIP_INPUT.driverExempt,
  fuelType: DEFAULT_TRIP_INPUT.fuelType,
};

function makeConverterState(value: number, unit: EconomyUnit): ConverterState {
  const conv = convertEconomy(value, unit);
  if (!conv.ok) {
    return {
      mpg_us: '',
      mpg_uk: '',
      l_per_100km: '',
      km_per_l: '',
      activeUnit: unit,
    };
  }
  return {
    mpg_us: formatFixed(conv.value.mpgUs, 2),
    mpg_uk: formatFixed(conv.value.mpgUk, 2),
    l_per_100km: formatFixed(conv.value.lPer100km, 2),
    km_per_l: formatFixed(conv.value.kmPerL, 2),
    activeUnit: unit,
  };
}

const INITIAL_LOG_FORM: LogFormState = {
  mode: 'odometer',
  odometerStart: '12000',
  odometerEnd: '12300',
  distanceDriven: '300',
  distanceUnit: 'mi',
  fuelUsed: '10',
  fuelUnit: 'gal_us',
  totalPaid: '36.00',
  currency: '$',
  fuelType: 'gasoline',
};

function formatMoney(
  amount: number,
  currency: CurrencySymbol,
  overrideDecimals?: number,
): string {
  const dec = overrideDecimals ?? currencyDecimals(currency);
  const num = formatFixed(amount, dec);
  if (currency === '₫') return `${num} ${currency}`;
  return `${currency}${num}`;
}

function formatSignedMoney(amount: number, currency: CurrencySymbol): string {
  const dec = currencyDecimals(currency);
  const rounded = Number(formatFixed(amount, dec));
  if (rounded === 0) return formatMoney(0, currency, dec);
  const sign = rounded > 0 ? '+' : '-';
  return `${sign}${formatMoney(Math.abs(rounded), currency, dec)}`;
}

function formatError(
  ui: Record<string, string>,
  error: FuelErrorCode,
  field: FuelField,
): string {
  let fieldLabel = ui.fieldDistance;
  switch (field) {
    case 'distance':
      fieldLabel = ui.fieldDistance;
      break;
    case 'economy':
      fieldLabel = ui.fieldEconomy;
      break;
    case 'fuelPrice':
      fieldLabel = ui.fieldFuelPrice;
      break;
    case 'extraCosts':
      fieldLabel = ui.fieldExtraCosts;
      break;
    case 'passengers':
      fieldLabel = ui.fieldPassengers;
      break;
    case 'odometerStart':
      fieldLabel = ui.fieldOdometerStart;
      break;
    case 'odometerEnd':
      fieldLabel = ui.fieldOdometerEnd;
      break;
    case 'fuelUsed':
      fieldLabel = ui.fieldFuelUsed;
      break;
    case 'totalPaid':
      fieldLabel = ui.fieldTotalPaid;
      break;
  }

  let body = ui.errInvalidNumber;
  if (error === 'empty') {
    body = ui.errEmpty;
  } else if (error === 'odometer_order') {
    body = ui.errOdometerOrder;
  } else if (error === 'out_of_range') {
    switch (field) {
      case 'distance':
        body = ui.errRangeDistance;
        break;
      case 'economy':
        body = ui.errRangeEconomy;
        break;
      case 'fuelPrice':
        body = ui.errRangeFuelPrice;
        break;
      case 'extraCosts':
        body = ui.errRangeExtraCosts;
        break;
      case 'passengers':
        body = ui.errRangePassengers;
        break;
      case 'odometerStart':
      case 'odometerEnd':
        body = ui.errRangeOdometer;
        break;
      case 'fuelUsed':
        body = ui.errRangeFuelUsed;
        break;
      case 'totalPaid':
        body = ui.errRangeTotalPaid;
        break;
    }
  }

  return `${fieldLabel} ${body}`;
}

function economyUnitLabel(ui: Record<string, string>, unit: EconomyUnit): string {
  switch (unit) {
    case 'mpg_us':
      return ui.unitMpgUs;
    case 'mpg_uk':
      return ui.unitMpgUk;
    case 'l_per_100km':
      return ui.unitLPer100km;
    case 'km_per_l':
      return ui.unitKmPerL;
    default:
      return ui.unitMpgUs;
  }
}

function economyValueForUnit(eco: EconomyAll, unit: EconomyUnit): number {
  switch (unit) {
    case 'mpg_us':
      return eco.mpgUs;
    case 'mpg_uk':
      return eco.mpgUk;
    case 'l_per_100km':
      return eco.lPer100km;
    case 'km_per_l':
      return eco.kmPerL;
    default:
      return eco.mpgUs;
  }
}

function scenarioLabel(
  ui: Record<string, string>,
  id: SensitivityRowId,
  priceStep: number,
  currency: CurrencySymbol,
): string {
  switch (id) {
    case 'eff_minus_20':
      return ui.scenarioEffMinus20;
    case 'eff_minus_10':
      return ui.scenarioEffMinus10;
    case 'baseline':
      return ui.scenarioBaseline;
    case 'eff_plus_10':
      return ui.scenarioEffPlus10;
    case 'eff_plus_20':
      return ui.scenarioEffPlus20;
    case 'price_down':
      return `${ui.scenarioPriceDown} (-${formatMoney(priceStep, currency)})`;
    case 'price_up':
      return `${ui.scenarioPriceUp} (+${formatMoney(priceStep, currency)})`;
    default:
      return ui.scenarioBaseline;
  }
}

function co2FactorLabel(
  ui: Record<string, string>,
  fuelType: FuelType,
  basis: 'us_gal' | 'liter',
): string {
  if (basis === 'us_gal') {
    return fuelType === 'diesel' ? ui.statCo2FactorDieselGal : ui.statCo2FactorGasGal;
  }
  return fuelType === 'diesel' ? ui.statCo2FactorDieselL : ui.statCo2FactorGasL;
}

function buildTripSummary(result: TripResult, ui: Record<string, string>): string {
  const { input } = result;
  const distVal =
    input.distanceUnit === 'mi' ? result.totalDistanceMi : result.totalDistanceKm;
  const distUnit = input.distanceUnit === 'mi' ? ui.unitMi : ui.unitKm;
  const tripMode = input.roundTrip ? ui.summaryRoundTrip : ui.summaryOneWay;
  const fuelVal = input.fuelPriceUnit === 'gal' ? result.fuelUsGal : result.fuelLiters;
  const fuelUnit = input.fuelPriceUnit === 'gal' ? ui.unitGalUs : ui.unitLiter;
  const altFuelVal = input.fuelPriceUnit === 'gal' ? result.fuelLiters : result.fuelUsGal;
  const altFuelUnit = input.fuelPriceUnit === 'gal' ? ui.unitLiter : ui.unitGalUs;
  const ecoVal = economyValueForUnit(result.economyAll, input.economyUnit);
  const ecoUnit = economyUnitLabel(ui, input.economyUnit);
  const perDistDec = currencyDecimals(input.currency) === 0 ? 0 : 3;
  const priceDec = priceDecimals(input.fuelPrice, input.currency);

  const lines: string[] = [
    ui.summaryTitle,
    `${ui.summaryRoute}: ${formatFixed(distVal, 1)} ${distUnit} (${tripMode})`,
    `${ui.summaryEconomy}: ${formatFixed(ecoVal, 2)} ${ecoUnit}`,
    `${ui.summaryFuel}: ${formatFixed(fuelVal, 2)} ${fuelUnit} (${ui.statEquals} ${formatFixed(altFuelVal, 2)} ${altFuelUnit})`,
    `${ui.summaryFuelCost}: ${formatMoney(result.fuelCost, input.currency)} (${formatMoney(input.fuelPrice, input.currency, priceDec)}/${fuelUnit})`,
    `${ui.summaryExtras}: ${formatMoney(result.extraCosts, input.currency)}`,
    `${ui.summaryTotal}: ${formatMoney(result.totalCost, input.currency)}`,
    `${ui.summarySplit}: ${result.driverExemptApplied ? ui.summaryDriverExempt : ui.summaryEqualSplit} (${result.payerCount} ${ui.statPayersLabel})`,
    `${ui.summaryPassenger}: ${formatMoney(result.passengerPays, input.currency)}`,
  ];

  if (result.driverExemptApplied) {
    lines.push(`${ui.summaryDriver}: ${formatMoney(result.driverPays, input.currency)}`);
  }

  lines.push(
    `${ui.summaryCostDist}: ${formatMoney(result.costPerMile, input.currency, perDistDec)}${ui.statPerMi} | ${formatMoney(result.costPerKm, input.currency, perDistDec)}${ui.statPerKm}`,
    `${ui.summaryCo2}: ${formatFixed(result.co2Kg, 2)} ${ui.statCo2Unit} (${co2FactorLabel(ui, input.fuelType, result.co2Basis)})`,
  );

  return lines.join('\n');
}

export default function App({ ui, common }: AppProps) {
  const [activeTab, setActiveTab] = useState<TabId>('trip');
  const [tripForm, setTripForm] = useState<TripFormState>(INITIAL_TRIP_FORM);
  const [converter, setConverter] = useState<ConverterState>(() =>
    makeConverterState(30, 'mpg_us'),
  );
  const [logForm, setLogForm] = useState<LogFormState>(INITIAL_LOG_FORM);
  const [logEntries, setLogEntries] = useState<LogResult[]>([]);

  const referenceRows = useMemo(() => buildReferenceTable(), []);

  // --- Road trip splitter calculation ---
  const tripOutcome = useMemo(() => {
    const d = parseNumericField(
      tripForm.distance,
      'distance',
      BOUNDS.distance.min,
      BOUNDS.distance.max,
    );
    if (!d.ok) return d;
    const e = parseNumericField(
      tripForm.economy,
      'economy',
      BOUNDS.economy.min,
      BOUNDS.economy.max,
    );
    if (!e.ok) return e;
    const p = parseNumericField(
      tripForm.fuelPrice,
      'fuelPrice',
      BOUNDS.fuelPrice.min,
      BOUNDS.fuelPrice.max,
    );
    if (!p.ok) return p;
    const x = parseNumericField(
      tripForm.extraCosts,
      'extraCosts',
      BOUNDS.extraCosts.min,
      BOUNDS.extraCosts.max,
    );
    if (!x.ok) return x;
    const n = parseNumericField(
      tripForm.passengers,
      'passengers',
      BOUNDS.passengers.min,
      BOUNDS.passengers.max,
      true,
    );
    if (!n.ok) return n;

    return calculateTrip({
      distance: d.value,
      distanceUnit: tripForm.distanceUnit,
      economy: e.value,
      economyUnit: tripForm.economyUnit,
      fuelPrice: p.value,
      fuelPriceUnit: tripForm.fuelPriceUnit,
      currency: tripForm.currency,
      roundTrip: tripForm.roundTrip,
      extraCosts: x.value,
      passengers: n.value,
      driverExempt: tripForm.driverExempt,
      fuelType: tripForm.fuelType,
    });
  }, [tripForm]);

  const tripResult = tripOutcome.ok ? tripOutcome.value : null;

  const tripSummaryText = useMemo(
    () => (tripResult ? buildTripSummary(tripResult, ui) : ''),
    [tripResult, ui],
  );

  const tripCsvText = useMemo(() => {
    if (!tripResult) return '';
    const labels: TripCsvLabels = {
      metric: ui.csvMetric,
      value: ui.csvValue,
      unit: ui.csvUnit,
      distance: ui.statDistanceLabel,
      fuelNeeded: ui.statFuelNeeded,
      fuelCost: ui.statFuelCostLabel,
      extraCosts: ui.statExtraCostLabel,
      totalCost: ui.statTotalCost,
      payers: ui.csvPayers,
      costPerPerson: ui.statCostPerPerson,
      driverPays: ui.summaryDriver,
      costPerMile: ui.colCostPerMi,
      costPerKm: ui.colCostPerKm,
      co2: ui.statCo2,
      scenarioHeading: ui.sensitivityHeading,
      scenario: ui.colScenario,
      economy: ui.colEconomy,
      fuelPrice: ui.colFuelPrice,
      diffVsBaseline: ui.colDiff,
      scenarioNames: {
        eff_minus_20: ui.scenarioEffMinus20,
        eff_minus_10: ui.scenarioEffMinus10,
        baseline: ui.scenarioBaseline,
        eff_plus_10: ui.scenarioEffPlus10,
        eff_plus_20: ui.scenarioEffPlus20,
        price_down: scenarioLabel(ui, 'price_down', tripResult.priceStep, tripResult.input.currency),
        price_up: scenarioLabel(ui, 'price_up', tripResult.priceStep, tripResult.input.currency),
      },
    };
    return buildTripCsv(tripResult, labels);
  }, [tripResult, ui]);

  // --- Converter validation ---
  const converterError = useMemo(() => {
    const raw = converter[converter.activeUnit];
    const parsed = parseNumericField(raw, 'economy', BOUNDS.economy.min, BOUNDS.economy.max);
    if (!parsed.ok) return parsed;
    return null;
  }, [converter]);

  function handleConverterChange(unit: EconomyUnit, raw: string) {
    const parsed = parseNumericField(raw, 'economy', BOUNDS.economy.min, BOUNDS.economy.max);
    if (!parsed.ok) {
      setConverter((prev) => ({ ...prev, [unit]: raw, activeUnit: unit }));
      return;
    }
    const conv = convertEconomy(parsed.value, unit);
    if (!conv.ok) {
      setConverter((prev) => ({ ...prev, [unit]: raw, activeUnit: unit }));
      return;
    }
    setConverter({
      mpg_us: unit === 'mpg_us' ? raw : formatFixed(conv.value.mpgUs, 2),
      mpg_uk: unit === 'mpg_uk' ? raw : formatFixed(conv.value.mpgUk, 2),
      l_per_100km: unit === 'l_per_100km' ? raw : formatFixed(conv.value.lPer100km, 2),
      km_per_l: unit === 'km_per_l' ? raw : formatFixed(conv.value.kmPerL, 2),
      activeUnit: unit,
    });
  }

  // --- Actual trip log calculation ---
  const logOutcome = useMemo(() => {
    let odoStart = 0;
    let odoEnd = 0;
    let distDriven = 0;

    if (logForm.mode === 'odometer') {
      const s = parseNumericField(
        logForm.odometerStart,
        'odometerStart',
        BOUNDS.odometer.min,
        BOUNDS.odometer.max,
      );
      if (!s.ok) return s;
      const e = parseNumericField(
        logForm.odometerEnd,
        'odometerEnd',
        BOUNDS.odometer.min,
        BOUNDS.odometer.max,
      );
      if (!e.ok) return e;
      odoStart = s.value;
      odoEnd = e.value;
    } else {
      const d = parseNumericField(
        logForm.distanceDriven,
        'distance',
        BOUNDS.distance.min,
        BOUNDS.distance.max,
      );
      if (!d.ok) return d;
      distDriven = d.value;
    }

    const fuel = parseNumericField(
      logForm.fuelUsed,
      'fuelUsed',
      BOUNDS.fuelUsed.min,
      BOUNDS.fuelUsed.max,
    );
    if (!fuel.ok) return fuel;

    const paid = parseNumericField(
      logForm.totalPaid,
      'totalPaid',
      BOUNDS.totalPaid.min,
      BOUNDS.totalPaid.max,
    );
    if (!paid.ok) return paid;

    return calculateActualLog({
      mode: logForm.mode,
      odometerStart: odoStart,
      odometerEnd: odoEnd,
      distanceDriven: distDriven,
      distanceUnit: logForm.distanceUnit,
      fuelUsed: fuel.value,
      fuelUnit: logForm.fuelUnit,
      totalPaid: paid.value,
      currency: logForm.currency,
      fuelType: logForm.fuelType,
    });
  }, [logForm]);

  const logResult = logOutcome.ok ? logOutcome.value : null;

  const logCsvText = useMemo(() => {
    if (logEntries.length === 0) return '';
    return buildLogCsv(logEntries, {
      entry: ui.colEntry,
      distance: ui.colDistance,
      fuel: ui.colFuel,
      mpgUs: ui.unitMpgUs,
      mpgUk: ui.unitMpgUk,
      lPer100km: ui.unitLPer100km,
      kmPerL: ui.unitKmPerL,
      totalPaid: ui.colTotalPaid,
      costPerMile: ui.colCostPerMi,
      costPerKm: ui.colCostPerKm,
      co2Kg: ui.colCo2,
    });
  }, [logEntries, ui]);

  function handleResetTrip() {
    setTripForm(INITIAL_TRIP_FORM);
  }

  function handleAddLogEntry() {
    if (!logResult) return;
    setLogEntries((prev) => [...prev, logResult]);
  }

  const parsedPassengerCount = Number(tripForm.passengers);
  const singlePassenger = Number.isInteger(parsedPassengerCount) && parsedPassengerCount <= 1;

  return (
    <div className="stack" style={{ gap: '1.25rem' }}>
      <div className="panel">
        <div
          role="tablist"
          className="actions"
          style={{ flexWrap: 'wrap', gap: '0.5rem' }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'trip'}
            className={activeTab === 'trip' ? 'btn primary' : 'btn'}
            onClick={() => setActiveTab('trip')}
          >
            {ui.tabTrip}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'converter'}
            className={activeTab === 'converter' ? 'btn primary' : 'btn'}
            onClick={() => setActiveTab('converter')}
          >
            {ui.tabConverter}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'log'}
            className={activeTab === 'log' ? 'btn primary' : 'btn'}
            onClick={() => setActiveTab('log')}
          >
            {ui.tabLog}
          </button>
        </div>
      </div>

      {activeTab === 'trip' && (
        <>
          <div className="split">
            <div className="panel stack" style={{ gap: '0.9rem' }}>
              <div className="pair" style={{ gap: '0.75rem' }}>
                <label>
                  {ui.distanceLabel}
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={tripForm.distance}
                    onChange={(e) =>
                      setTripForm((prev) => ({ ...prev, distance: e.target.value }))
                    }
                  />
                </label>
                <label>
                  {ui.distanceUnitLabel}
                  <select
                    value={tripForm.distanceUnit}
                    onChange={(e) =>
                      setTripForm((prev) => ({
                        ...prev,
                        distanceUnit: e.target.value as DistanceUnit,
                      }))
                    }
                  >
                    <option value="mi">{ui.unitMi}</option>
                    <option value="km">{ui.unitKm}</option>
                  </select>
                </label>
              </div>

              <label className="row" style={{ gap: '0.5rem', alignItems: 'center', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={tripForm.roundTrip}
                  onChange={(e) =>
                    setTripForm((prev) => ({ ...prev, roundTrip: e.target.checked }))
                  }
                />
                <span>{ui.roundTripLabel}</span>
              </label>

              <div className="pair" style={{ gap: '0.75rem' }}>
                <label>
                  {ui.economyLabel}
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={tripForm.economy}
                    onChange={(e) =>
                      setTripForm((prev) => ({ ...prev, economy: e.target.value }))
                    }
                  />
                </label>
                <label>
                  {ui.economyUnitLabel}
                  <select
                    value={tripForm.economyUnit}
                    onChange={(e) =>
                      setTripForm((prev) => ({
                        ...prev,
                        economyUnit: e.target.value as EconomyUnit,
                      }))
                    }
                  >
                    <option value="mpg_us">{ui.unitMpgUs}</option>
                    <option value="mpg_uk">{ui.unitMpgUk}</option>
                    <option value="l_per_100km">{ui.unitLPer100km}</option>
                    <option value="km_per_l">{ui.unitKmPerL}</option>
                  </select>
                </label>
              </div>

              <div className="pair" style={{ gap: '0.75rem' }}>
                <label>
                  {ui.fuelPriceLabel}
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={tripForm.fuelPrice}
                    onChange={(e) =>
                      setTripForm((prev) => ({ ...prev, fuelPrice: e.target.value }))
                    }
                  />
                </label>
                <label>
                  {ui.fuelPriceUnitLabel}
                  <select
                    value={tripForm.fuelPriceUnit}
                    onChange={(e) =>
                      setTripForm((prev) => ({
                        ...prev,
                        fuelPriceUnit: e.target.value as FuelPriceUnit,
                      }))
                    }
                  >
                    <option value="gal">{ui.unitGalUs}</option>
                    <option value="L">{ui.unitLiter}</option>
                  </select>
                </label>
              </div>

              <div className="pair" style={{ gap: '0.75rem' }}>
                <label>
                  {ui.currencyLabel}
                  <select
                    value={tripForm.currency}
                    onChange={(e) =>
                      setTripForm((prev) => ({
                        ...prev,
                        currency: e.target.value as CurrencySymbol,
                      }))
                    }
                  >
                    {CURRENCY_SYMBOLS.map((sym) => (
                      <option key={sym} value={sym}>
                        {sym}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {ui.fuelTypeLabel}
                  <select
                    value={tripForm.fuelType}
                    onChange={(e) =>
                      setTripForm((prev) => ({
                        ...prev,
                        fuelType: e.target.value as FuelType,
                      }))
                    }
                  >
                    <option value="gasoline">{ui.fuelGasoline}</option>
                    <option value="diesel">{ui.fuelDiesel}</option>
                  </select>
                </label>
              </div>

              <div className="pair" style={{ gap: '0.75rem' }}>
                <label>
                  {ui.extraCostsLabel}
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={tripForm.extraCosts}
                    onChange={(e) =>
                      setTripForm((prev) => ({ ...prev, extraCosts: e.target.value }))
                    }
                  />
                </label>
                <label>
                  {ui.passengersLabel}
                  <input
                    type="number"
                    min={BOUNDS.passengers.min}
                    max={BOUNDS.passengers.max}
                    step={1}
                    dir="ltr"
                    value={tripForm.passengers}
                    onChange={(e) =>
                      setTripForm((prev) => ({ ...prev, passengers: e.target.value }))
                    }
                  />
                </label>
              </div>

              <div className="stack" style={{ gap: '0.25rem' }}>
                <label
                  className="row"
                  style={{ gap: '0.5rem', alignItems: 'center', cursor: singlePassenger ? 'not-allowed' : 'pointer' }}
                >
                  <input
                    type="checkbox"
                    checked={tripForm.driverExempt}
                    disabled={singlePassenger}
                    onChange={(e) =>
                      setTripForm((prev) => ({ ...prev, driverExempt: e.target.checked }))
                    }
                  />
                  <span>{ui.driverExemptLabel}</span>
                </label>
                {singlePassenger && tripForm.driverExempt && (
                  <span className="meta">{ui.driverExemptSingleNote}</span>
                )}
              </div>

              <div className="actions">
                <button type="button" className="btn" onClick={handleResetTrip}>
                  <IconRestore size={18} aria-hidden />
                  {common.reset}
                </button>
              </div>

              {!tripOutcome.ok && (
                <p role="alert" style={{ color: '#b91c1c', margin: 0 }}>
                  {formatError(ui, tripOutcome.error, tripOutcome.field)}
                </p>
              )}
            </div>

            <div className="stack" style={{ gap: '1rem' }}>
              {tripResult && (
                <>
                  <div className="panel stack" style={{ gap: '0.75rem' }}>
                    <div className="pair" style={{ gap: '0.75rem' }}>
                      <div className="stat">
                        <span className="meta">{ui.statFuelNeeded}</span>
                        <strong dir="ltr">
                          {tripResult.input.fuelPriceUnit === 'gal'
                            ? `${formatFixed(tripResult.fuelUsGal, 2)} ${ui.unitGalUs}`
                            : `${formatFixed(tripResult.fuelLiters, 2)} ${ui.unitLiter}`}
                        </strong>
                        <span className="meta" dir="ltr">
                          {ui.statEquals}{' '}
                          {tripResult.input.fuelPriceUnit === 'gal'
                            ? `${formatFixed(tripResult.fuelLiters, 2)} ${ui.unitLiter}`
                            : `${formatFixed(tripResult.fuelUsGal, 2)} ${ui.unitGalUs}`}
                        </span>
                      </div>

                      <div className="stat">
                        <span className="meta">{ui.statTotalCost}</span>
                        <strong dir="ltr">
                          {formatMoney(tripResult.totalCost, tripResult.input.currency)}
                        </strong>
                        <span className="meta" dir="ltr">
                          {ui.statFuelCostLabel}: {formatMoney(tripResult.fuelCost, tripResult.input.currency)}
                          {' + '}
                          {ui.statExtraCostLabel}: {formatMoney(tripResult.extraCosts, tripResult.input.currency)}
                        </span>
                      </div>
                    </div>

                    <div className="pair" style={{ gap: '0.75rem' }}>
                      <div className="stat">
                        <span className="meta">{ui.statCostPerPerson}</span>
                        <strong dir="ltr">
                          {formatMoney(tripResult.passengerPays, tripResult.input.currency)}
                        </strong>
                        <span className="meta">
                          {tripResult.payerCount} {ui.statPayersLabel}
                          {tripResult.driverExemptApplied && (
                            <>
                              {' · '}
                              {ui.driverShareNote}:{' '}
                              <span dir="ltr">
                                {formatMoney(tripResult.driverPays, tripResult.input.currency)}
                              </span>
                            </>
                          )}
                        </span>
                      </div>

                      <div className="stat">
                        <span className="meta">{ui.statCostPerDist}</span>
                        <strong dir="ltr">
                          {formatMoney(
                            tripResult.input.distanceUnit === 'mi'
                              ? tripResult.costPerMile
                              : tripResult.costPerKm,
                            tripResult.input.currency,
                            currencyDecimals(tripResult.input.currency) === 0 ? 0 : 3,
                          )}
                          {tripResult.input.distanceUnit === 'mi' ? ui.statPerMi : ui.statPerKm}
                        </strong>
                        <span className="meta" dir="ltr">
                          {formatMoney(
                            tripResult.input.distanceUnit === 'mi'
                              ? tripResult.costPerKm
                              : tripResult.costPerMile,
                            tripResult.input.currency,
                            currencyDecimals(tripResult.input.currency) === 0 ? 0 : 3,
                          )}
                          {tripResult.input.distanceUnit === 'mi' ? ui.statPerKm : ui.statPerMi}
                        </span>
                      </div>
                    </div>

                    <div className="stat">
                      <span className="meta">{ui.statCo2}</span>
                      <strong dir="ltr">
                        {formatFixed(tripResult.co2Kg, 2)} {ui.statCo2Unit}
                      </strong>
                      <span className="meta" dir="ltr">
                        {co2FactorLabel(ui, tripResult.input.fuelType, tripResult.co2Basis)}
                        {' · '}
                        {formatFixed(tripResult.co2KgPerMile, 3)} {ui.statCo2SubPerMi}
                        {' · '}
                        {formatFixed(tripResult.co2KgPerKm, 3)} {ui.statCo2SubPerKm}
                      </span>
                    </div>
                  </div>

                  <div className="panel stack" style={{ gap: '0.6rem' }}>
                    <strong>{ui.summaryHeading}</strong>
                    <pre className="output" dir="ltr" style={{ margin: 0, whiteSpace: 'pre-wrap' }}>
                      {tripSummaryText}
                    </pre>
                    <div className="actions" style={{ flexWrap: 'wrap' }}>
                      <Copy text={tripSummaryText} common={common}>
                        {ui.copySummary}
                      </Copy>
                      <Download
                        common={common}
                        text={tripCsvText}
                        name={ui.csvFilenameTrip}
                        type="text/csv"
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {tripResult && (
            <div className="panel stack" style={{ gap: '0.75rem' }}>
              <div className="stack" style={{ gap: '0.2rem' }}>
                <strong>{ui.sensitivityHeading}</strong>
                <span className="meta">{ui.sensitivityNote}</span>
              </div>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colScenario}</th>
                      <th>{ui.colEconomy}</th>
                      <th>{ui.colFuelPrice}</th>
                      <th>{ui.colFuelNeeded}</th>
                      <th>{ui.colTotalCost}</th>
                      <th>{ui.colPerPerson}</th>
                      <th>{ui.colDiff}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tripResult.sensitivityRows.map((row) => {
                      const isBaseline = row.id === 'baseline';
                      const fuelUnit =
                        tripResult.input.fuelPriceUnit === 'gal' ? ui.unitGalUs : ui.unitLiter;
                      const fuelVal =
                        tripResult.input.fuelPriceUnit === 'gal'
                          ? row.fuelUsGal
                          : row.fuelLiters;
                      const priceDec = priceDecimals(
                        tripResult.input.fuelPrice,
                        tripResult.input.currency,
                      );
                      return (
                        <tr
                          key={row.id}
                          style={isBaseline ? { fontWeight: 600 } : undefined}
                        >
                          <td>
                            {scenarioLabel(
                              ui,
                              row.id,
                              tripResult.priceStep,
                              tripResult.input.currency,
                            )}
                          </td>
                          <td dir="ltr">
                            {formatFixed(
                              economyValueForUnit(row.economyAll, tripResult.input.economyUnit),
                              2,
                            )}{' '}
                            {economyUnitLabel(ui, tripResult.input.economyUnit)}
                          </td>
                          <td dir="ltr">
                            {formatMoney(row.fuelPrice, tripResult.input.currency, priceDec)}/{fuelUnit}
                          </td>
                          <td dir="ltr">
                            {formatFixed(fuelVal, 2)} {fuelUnit}
                          </td>
                          <td dir="ltr">
                            {formatMoney(row.totalCost, tripResult.input.currency)}
                          </td>
                          <td dir="ltr">
                            {formatMoney(row.perPerson, tripResult.input.currency)}
                          </td>
                          <td dir="ltr">
                            {formatSignedMoney(row.costDelta, tripResult.input.currency)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {activeTab === 'converter' && (
        <div className="stack" style={{ gap: '1rem' }}>
          <div className="panel stack" style={{ gap: '0.85rem' }}>
            <div className="stack" style={{ gap: '0.2rem' }}>
              <strong>{ui.converterHeading}</strong>
              <span className="meta">{ui.converterNote}</span>
            </div>

            <div className="pair" style={{ gap: '0.75rem' }}>
              <label>
                {ui.unitMpgUs}
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={converter.mpg_us}
                  onChange={(e) => handleConverterChange('mpg_us', e.target.value)}
                />
              </label>
              <label>
                {ui.unitMpgUk}
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={converter.mpg_uk}
                  onChange={(e) => handleConverterChange('mpg_uk', e.target.value)}
                />
              </label>
            </div>

            <div className="pair" style={{ gap: '0.75rem' }}>
              <label>
                {ui.unitLPer100km}
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={converter.l_per_100km}
                  onChange={(e) => handleConverterChange('l_per_100km', e.target.value)}
                />
              </label>
              <label>
                {ui.unitKmPerL}
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={converter.km_per_l}
                  onChange={(e) => handleConverterChange('km_per_l', e.target.value)}
                />
              </label>
            </div>

            {converterError && (
              <p role="alert" style={{ color: '#b91c1c', margin: 0 }}>
                {formatError(ui, converterError.error, converterError.field)}
              </p>
            )}
          </div>

          <div className="panel stack" style={{ gap: '0.75rem' }}>
            <strong>{ui.referenceHeading}</strong>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.unitMpgUs}</th>
                    <th>{ui.unitMpgUk}</th>
                    <th>{ui.unitLPer100km}</th>
                    <th>{ui.unitKmPerL}</th>
                  </tr>
                </thead>
                <tbody>
                  {referenceRows.map((row) => (
                    <tr key={row.mpgUs.toFixed(2)}>
                      <td dir="ltr">{formatFixed(row.mpgUs, 1)}</td>
                      <td dir="ltr">{formatFixed(row.mpgUk, 2)}</td>
                      <td dir="ltr">{formatFixed(row.lPer100km, 2)}</td>
                      <td dir="ltr">{formatFixed(row.kmPerL, 2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'log' && (
        <div className="stack" style={{ gap: '1rem' }}>
          <div className="split">
            <div className="panel stack" style={{ gap: '0.85rem' }}>
              <div className="stack" style={{ gap: '0.2rem' }}>
                <strong>{ui.logHeading}</strong>
                <span className="meta">{ui.logNote}</span>
              </div>

              <div className="stack" style={{ gap: '0.35rem' }}>
                <span className="meta">{ui.logModeLabel}</span>
                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={logForm.mode === 'odometer' ? 'btn primary' : 'btn'}
                    aria-pressed={logForm.mode === 'odometer'}
                    onClick={() => setLogForm((prev) => ({ ...prev, mode: 'odometer' }))}
                  >
                    {ui.logModeOdometer}
                  </button>
                  <button
                    type="button"
                    className={logForm.mode === 'distance' ? 'btn primary' : 'btn'}
                    aria-pressed={logForm.mode === 'distance'}
                    onClick={() => setLogForm((prev) => ({ ...prev, mode: 'distance' }))}
                  >
                    {ui.logModeDistance}
                  </button>
                </div>
              </div>

              {logForm.mode === 'odometer' ? (
                <div className="pair" style={{ gap: '0.75rem' }}>
                  <label>
                    {ui.odometerStartLabel}
                    <input
                      type="text"
                      inputMode="decimal"
                      dir="ltr"
                      value={logForm.odometerStart}
                      onChange={(e) =>
                        setLogForm((prev) => ({ ...prev, odometerStart: e.target.value }))
                      }
                    />
                  </label>
                  <label>
                    {ui.odometerEndLabel}
                    <input
                      type="text"
                      inputMode="decimal"
                      dir="ltr"
                      value={logForm.odometerEnd}
                      onChange={(e) =>
                        setLogForm((prev) => ({ ...prev, odometerEnd: e.target.value }))
                      }
                    />
                  </label>
                </div>
              ) : (
                <label>
                  {ui.distanceDrivenLabel}
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={logForm.distanceDriven}
                    onChange={(e) =>
                      setLogForm((prev) => ({ ...prev, distanceDriven: e.target.value }))
                    }
                  />
                </label>
              )}

              <div className="pair" style={{ gap: '0.75rem' }}>
                <label>
                  {ui.distanceUnitLabel}
                  <select
                    value={logForm.distanceUnit}
                    onChange={(e) =>
                      setLogForm((prev) => ({
                        ...prev,
                        distanceUnit: e.target.value as DistanceUnit,
                      }))
                    }
                  >
                    <option value="mi">{ui.unitMi}</option>
                    <option value="km">{ui.unitKm}</option>
                  </select>
                </label>
                <label>
                  {ui.fuelTypeLabel}
                  <select
                    value={logForm.fuelType}
                    onChange={(e) =>
                      setLogForm((prev) => ({
                        ...prev,
                        fuelType: e.target.value as FuelType,
                      }))
                    }
                  >
                    <option value="gasoline">{ui.fuelGasoline}</option>
                    <option value="diesel">{ui.fuelDiesel}</option>
                  </select>
                </label>
              </div>

              <div className="pair" style={{ gap: '0.75rem' }}>
                <label>
                  {ui.fuelUsedLabel}
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={logForm.fuelUsed}
                    onChange={(e) =>
                      setLogForm((prev) => ({ ...prev, fuelUsed: e.target.value }))
                    }
                  />
                </label>
                <label>
                  {ui.fuelUnitLabel}
                  <select
                    value={logForm.fuelUnit}
                    onChange={(e) =>
                      setLogForm((prev) => ({
                        ...prev,
                        fuelUnit: e.target.value as FuelVolumeUnit,
                      }))
                    }
                  >
                    <option value="gal_us">{ui.unitGalUs}</option>
                    <option value="gal_uk">{ui.unitGalUk}</option>
                    <option value="L">{ui.unitLiter}</option>
                  </select>
                </label>
              </div>

              <div className="pair" style={{ gap: '0.75rem' }}>
                <label>
                  {ui.totalPaidLabel}
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={logForm.totalPaid}
                    onChange={(e) =>
                      setLogForm((prev) => ({ ...prev, totalPaid: e.target.value }))
                    }
                  />
                </label>
                <label>
                  {ui.currencyLabel}
                  <select
                    value={logForm.currency}
                    onChange={(e) =>
                      setLogForm((prev) => ({
                        ...prev,
                        currency: e.target.value as CurrencySymbol,
                      }))
                    }
                  >
                    {CURRENCY_SYMBOLS.map((sym) => (
                      <option key={sym} value={sym}>
                        {sym}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="actions">
                <button
                  type="button"
                  className="btn primary"
                  disabled={!logResult}
                  onClick={handleAddLogEntry}
                >
                  <IconPlus size={18} aria-hidden />
                  {ui.addLogEntry}
                </button>
              </div>

              {!logOutcome.ok && (
                <p role="alert" style={{ color: '#b91c1c', margin: 0 }}>
                  {formatError(ui, logOutcome.error, logOutcome.field)}
                </p>
              )}
            </div>

            <div className="stack" style={{ gap: '1rem' }}>
              {logResult && (
                <div className="panel stack" style={{ gap: '0.75rem' }}>
                  <div className="pair" style={{ gap: '0.75rem' }}>
                    <div className="stat">
                      <span className="meta">{ui.statActualEconomy}</span>
                      <strong dir="ltr">
                        {formatFixed(logResult.economyAll.mpgUs, 2)} {ui.unitMpgUs}
                      </strong>
                      <span className="meta" dir="ltr">
                        {formatFixed(logResult.economyAll.mpgUk, 2)} {ui.unitMpgUk}
                      </span>
                    </div>

                    <div className="stat">
                      <span className="meta">{ui.unitLPer100km}</span>
                      <strong dir="ltr">
                        {formatFixed(logResult.economyAll.lPer100km, 2)} {ui.unitLPer100km}
                      </strong>
                      <span className="meta" dir="ltr">
                        {formatFixed(logResult.economyAll.kmPerL, 2)} {ui.unitKmPerL}
                      </span>
                    </div>
                  </div>

                  <div className="pair" style={{ gap: '0.75rem' }}>
                    <div className="stat">
                      <span className="meta">{ui.statCostPerDist}</span>
                      <strong dir="ltr">
                        {formatMoney(
                          logResult.costPerMile,
                          logResult.input.currency,
                          currencyDecimals(logResult.input.currency) === 0 ? 0 : 3,
                        )}
                        {ui.statPerMi}
                      </strong>
                      <span className="meta" dir="ltr">
                        {formatMoney(
                          logResult.costPerKm,
                          logResult.input.currency,
                          currencyDecimals(logResult.input.currency) === 0 ? 0 : 3,
                        )}
                        {ui.statPerKm}
                      </span>
                    </div>

                    <div className="stat">
                      <span className="meta">{ui.statImpliedPrice}</span>
                      <strong dir="ltr">
                        {formatMoney(logResult.pricePerUsGal, logResult.input.currency)}/{ui.unitGalUs}
                      </strong>
                      <span className="meta" dir="ltr">
                        {formatMoney(logResult.pricePerLiter, logResult.input.currency)}/{ui.unitLiter}
                      </span>
                    </div>
                  </div>

                  <div className="stat">
                    <span className="meta">{ui.statCo2}</span>
                    <strong dir="ltr">
                      {formatFixed(logResult.co2Kg, 2)} {ui.statCo2Unit}
                    </strong>
                    <span className="meta" dir="ltr">
                      {co2FactorLabel(ui, logResult.input.fuelType, logResult.co2Basis)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="panel stack" style={{ gap: '0.75rem' }}>
            <div
              className="row"
              style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}
            >
              <strong>{ui.logEntriesHeading}</strong>
              {logEntries.length > 0 && (
                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  <Download
                    common={common}
                    text={logCsvText}
                    name={ui.csvFilenameLog}
                    type="text/csv"
                  />
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setLogEntries([])}
                  >
                    <IconTrash size={18} aria-hidden />
                    {ui.clearLog}
                  </button>
                </div>
              )}
            </div>

            {logEntries.length === 0 ? (
              <p className="meta" style={{ margin: 0 }}>
                {ui.logEmpty}
              </p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colEntry}</th>
                      <th>{ui.colDistance}</th>
                      <th>{ui.colFuel}</th>
                      <th>{ui.unitMpgUs}</th>
                      <th>{ui.unitLPer100km}</th>
                      <th>{ui.colTotalPaid}</th>
                      <th>{ui.colCostPerMi}</th>
                      <th>{ui.colCo2}</th>
                      <th>{ui.colAction}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logEntries.map((entry, idx) => (
                      <tr key={idx}>
                        <td dir="ltr">#{idx + 1}</td>
                        <td dir="ltr">
                          {entry.input.distanceUnit === 'mi'
                            ? `${formatFixed(entry.distanceMi, 1)} ${ui.unitMi}`
                            : `${formatFixed(entry.distanceKm, 1)} ${ui.unitKm}`}
                        </td>
                        <td dir="ltr">
                          {entry.input.fuelUnit === 'gal_us'
                            ? `${formatFixed(entry.fuelUsGal, 2)} ${ui.unitGalUs}`
                            : entry.input.fuelUnit === 'gal_uk'
                              ? `${formatFixed(entry.fuelImpGal, 2)} ${ui.unitGalUk}`
                              : `${formatFixed(entry.fuelLiters, 2)} ${ui.unitLiter}`}
                        </td>
                        <td dir="ltr">{formatFixed(entry.economyAll.mpgUs, 2)}</td>
                        <td dir="ltr">{formatFixed(entry.economyAll.lPer100km, 2)}</td>
                        <td dir="ltr">
                          {formatMoney(entry.totalPaid, entry.input.currency)}
                        </td>
                        <td dir="ltr">
                          {formatMoney(
                            entry.costPerMile,
                            entry.input.currency,
                            currencyDecimals(entry.input.currency) === 0 ? 0 : 3,
                          )}
                        </td>
                        <td dir="ltr">{formatFixed(entry.co2Kg, 2)}</td>
                        <td>
                          <button
                            type="button"
                            className="btn"
                            aria-label={`${ui.removeEntry} #${idx + 1}`}
                            onClick={() =>
                              setLogEntries((prev) => prev.filter((_, i) => i !== idx))
                            }
                          >
                            <IconTrash size={16} aria-hidden />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
