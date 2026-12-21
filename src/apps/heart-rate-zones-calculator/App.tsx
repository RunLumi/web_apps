import { useState } from 'react';
import {
  IconActivity,
  IconAdjustments,
  IconAlertTriangle,
  IconInfoCircle,
  IconRefresh,
  IconTable,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildTrainingCardText,
  buildZonesCsv,
  calculateHeartRateZones,
  DEFAULT_INPUT,
  ESTIMATOR_LIST,
  formatZoneBpm,
  formatZonePct,
  getZonesForMethod,
  LIMITS,
  MAF_MODIFIERS,
  ZONE_COLORS,
  type HeartRateInput,
  type HeartRateResult,
  type LthrSport,
  type MafModifier,
  type MaxHrFormula,
  type ZoneBand,
  type ZoneMethod,
  type ZoneNumber,
} from './zones';

interface FormState {
  age: string;
  restingHr: string;
  formula: MaxHrFormula;
  customMaxHr: string;
  lthr: string;
  lthrSport: LthrSport;
  mafModifier: MafModifier;
}

const ZONE_NUMBERS: readonly ZoneNumber[] = [1, 2, 3, 4, 5] as const;
const ZONE_METHODS: readonly ZoneMethod[] = ['karvonen', 'maxHr', 'lthr'] as const;

function toFormState(input: HeartRateInput): FormState {
  return {
    age: String(input.age),
    restingHr: String(input.restingHr),
    formula: input.formula,
    customMaxHr: String(input.customMaxHr),
    lthr: String(input.lthr),
    lthrSport: input.lthrSport,
    mafModifier: input.mafModifier,
  };
}

function parseNum(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function toInput(form: FormState): HeartRateInput {
  return {
    age: parseNum(form.age),
    restingHr: parseNum(form.restingHr),
    formula: form.formula,
    customMaxHr: parseNum(form.customMaxHr),
    lthr: parseNum(form.lthr),
    lthrSport: form.lthrSport,
    mafModifier: form.mafModifier,
  };
}

function fmtInt(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, { maximumFractionDigits: 0 });
}

function fmtDec1(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function fmtSigned(lang: AppProps['lang'], value: number): string {
  if (value > 0) return `+${fmtInt(lang, value)}`;
  return fmtInt(lang, value);
}

function ZoneSpectrumSvg({
  data,
  ui,
  lang,
}: {
  data: HeartRateResult;
  ui: Record<string, string>;
  lang: AppProps['lang'];
}) {
  const width = 680;
  const height = 212;
  const padLeft = 118;
  const padRight = 22;
  const padTop = 22;
  const barH = 30;
  const rowGap = 24;
  const plotW = width - padLeft - padRight;

  const minAxis = Math.max(
    40,
    Math.floor(Math.min(data.maxHrZones[0].minBpm, data.restingHr + 10) / 10) * 10,
  );
  const maxAxis = Math.ceil(Math.max(data.maxHr, data.lthrZones[4].maxBpm) / 10) * 10;
  const span = Math.max(20, maxAxis - minAxis);
  const xOf = (bpm: number) =>
    padLeft + Math.max(0, Math.min(1, (bpm - minAxis) / span)) * plotW;

  const tickStep = span <= 80 ? 10 : 20;
  const ticks: number[] = [];
  for (let t = Math.ceil(minAxis / tickStep) * tickStep; t <= maxAxis; t += tickStep) {
    ticks.push(t);
  }

  const rows: { label: string; bands: ZoneBand[] }[] = [
    { label: ui.method_karvonen, bands: data.karvonen },
    { label: ui.method_maxHr, bands: data.maxHrZones },
    { label: ui.method_lthr, bands: data.lthrZones },
  ];

  const z2KStart = xOf(data.karvonen[1].minBpm);
  const z2KEnd = xOf(data.karvonen[1].maxBpm);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={ui.spectrumAriaLabel}
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      {/* Subtle highlight guide behind Karvonen Z2 */}
      <rect
        x={z2KStart}
        y={padTop - 8}
        width={Math.max(2, z2KEnd - z2KStart)}
        height={rows.length * (barH + rowGap) - rowGap + 16}
        fill={ZONE_COLORS[2]}
        fillOpacity={0.09}
        rx={4}
      />

      {/* Vertical gridlines */}
      {ticks.map((tick) => {
        const x = xOf(tick);
        return (
          <g key={tick}>
            <line
              x1={x}
              y1={padTop - 8}
              x2={x}
              y2={padTop + rows.length * barH + (rows.length - 1) * rowGap + 10}
              stroke="currentColor"
              strokeOpacity={0.14}
              strokeDasharray="3 3"
            />
            <text
              x={x}
              y={height - 10}
              textAnchor="middle"
              fill="currentColor"
              fillOpacity={0.72}
              fontSize={11}
            >
              {fmtInt(lang, tick)}
            </text>
          </g>
        );
      })}

      {/* Method rows */}
      {rows.map((row, rowIdx) => {
        const y = padTop + rowIdx * (barH + rowGap);
        return (
          <g key={row.label}>
            <text
              x={padLeft - 10}
              y={y + barH / 2 + 4}
              textAnchor="end"
              fill="currentColor"
              fontSize={12}
              fontWeight={600}
            >
              {row.label}
            </text>
            {row.bands.map((band) => {
              const startVal = band.isOpenLow ? minAxis : band.minBpm;
              const x1 = xOf(startVal);
              const x2 = xOf(band.maxBpm);
              const w = Math.max(0, x2 - x1);
              if (w <= 0.5) return null;
              return (
                <g key={band.zone}>
                  <rect
                    x={x1}
                    y={y}
                    width={w}
                    height={barH}
                    fill={ZONE_COLORS[band.zone]}
                    rx={band.zone === 1 || band.zone === 5 ? 3 : 0}
                    stroke="#ffffff"
                    strokeOpacity={0.45}
                    strokeWidth={1}
                  />
                  {w >= 26 && (
                    <text
                      x={x1 + w / 2}
                      y={y + barH / 2 + 4}
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize={11}
                      fontWeight={700}
                    >
                      {`Z${band.zone}`}
                    </text>
                  )}
                  {band.zone === 2 && w >= 42 && (
                    <text
                      x={x1 + w / 2}
                      y={y - 4}
                      textAnchor="middle"
                      fill={ZONE_COLORS[2]}
                      fontSize={10}
                      fontWeight={600}
                    >
                      {`${fmtInt(lang, band.minBpm)}–${fmtInt(lang, band.maxBpm)}`}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}

function MaxHrCurveSvg({
  data,
  ui,
  lang,
}: {
  data: HeartRateResult;
  ui: Record<string, string>;
  lang: AppProps['lang'];
}) {
  const width = 680;
  const height = 250;
  const padLeft = 48;
  const padRight = 84;
  const padTop = 20;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const minAge = 20;
  const maxAge = 80;
  const clampedAge = Math.max(minAge, Math.min(maxAge, data.age));
  const minHr = 120;
  const maxHr = Math.max(210, Math.ceil((data.maxHr + 10) / 10) * 10);

  const xOf = (age: number) => padLeft + ((age - minAge) / (maxAge - minAge)) * plotW;
  const yOf = (hr: number) => padTop + (1 - (hr - minHr) / (maxHr - minHr)) * plotH;

  const series: {
    key: 'tanaka' | 'fox' | 'gulati' | 'nes';
    color: string;
    label: string;
    dashed?: boolean;
  }[] = [
    { key: 'nes', color: '#059669', label: ui.curveLegendNes, dashed: true },
    { key: 'tanaka', color: '#2563eb', label: ui.curveLegendTanaka },
    { key: 'fox', color: '#d97706', label: ui.curveLegendFox, dashed: true },
    { key: 'gulati', color: '#9333ea', label: ui.curveLegendGulati },
  ];

  const yTicks: number[] = [];
  for (let hr = minHr; hr <= maxHr; hr += 20) yTicks.push(hr);
  const xTicks = [20, 30, 40, 50, 60, 70, 80];

  const userX = xOf(clampedAge);
  const userY = yOf(Math.max(minHr, Math.min(maxHr, data.maxHr)));

  const lastPt = data.curve[data.curve.length - 1];
  const labelOffsets: Record<'nes' | 'tanaka' | 'fox' | 'gulati', number> = {
    nes: -2,
    tanaka: 3,
    fox: 10,
    gulati: 14,
  };

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={ui.curveAriaLabel}
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      {/* Y gridlines & labels */}
      {yTicks.map((hr) => {
        const y = yOf(hr);
        return (
          <g key={hr}>
            <line
              x1={padLeft}
              y1={y}
              x2={width - padRight}
              y2={y}
              stroke="currentColor"
              strokeOpacity={0.14}
            />
            <text
              x={padLeft - 8}
              y={y + 4}
              textAnchor="end"
              fill="currentColor"
              fillOpacity={0.72}
              fontSize={11}
            >
              {fmtInt(lang, hr)}
            </text>
          </g>
        );
      })}

      {/* X axis ticks */}
      {xTicks.map((age) => {
        const x = xOf(age);
        return (
          <g key={age}>
            <line
              x1={x}
              y1={padTop}
              x2={x}
              y2={padTop + plotH}
              stroke="currentColor"
              strokeOpacity={0.08}
            />
            <text
              x={x}
              y={height - 16}
              textAnchor="middle"
              fill="currentColor"
              fillOpacity={0.72}
              fontSize={11}
            >
              {fmtInt(lang, age)}
            </text>
          </g>
        );
      })}

      <text
        x={padLeft + plotW / 2}
        y={height - 2}
        textAnchor="middle"
        fill="currentColor"
        fillOpacity={0.65}
        fontSize={11}
      >
        {ui.curveAxisAge}
      </text>

      {/* Formula lines */}
      {series.map((s) => {
        const d = data.curve
          .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xOf(pt.age).toFixed(1)} ${yOf(pt[s.key]).toFixed(1)}`)
          .join(' ');
        const endY = yOf(lastPt[s.key]);
        return (
          <g key={s.key}>
            <path
              d={d}
              fill="none"
              stroke={s.color}
              strokeWidth={s.key === 'tanaka' ? 2.5 : 1.75}
              strokeDasharray={s.dashed ? '5 4' : undefined}
            />
            <text
              x={width - padRight + 6}
              y={Math.min(padTop + plotH, Math.max(padTop + 10, endY + labelOffsets[s.key]))}
              fill={s.color}
              fontSize={11}
              fontWeight={600}
            >
              {s.label}
            </text>
          </g>
        );
      })}

      {/* Current user vertical guide & point */}
      <line
        x1={userX}
        y1={padTop}
        x2={userX}
        y2={padTop + plotH}
        stroke="#dc2626"
        strokeOpacity={0.4}
        strokeDasharray="3 3"
      />
      <circle
        cx={userX}
        cy={userY}
        r={5.5}
        fill="#dc2626"
        stroke="#ffffff"
        strokeWidth={2}
      />
      <text
        x={userX > padLeft + plotW * 0.72 ? userX - 10 : userX + 10}
        y={Math.max(padTop + 12, userY - 8)}
        textAnchor={userX > padLeft + plotW * 0.72 ? 'end' : 'start'}
        fill="#dc2626"
        fontSize={11}
        fontWeight={700}
      >
        {`${fmtInt(lang, data.maxHr)} ${ui.bpmUnit}`}
      </text>
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_INPUT));
  const [activeMethod, setActiveMethod] = useState<ZoneMethod>('karvonen');

  const calc = calculateHeartRateZones(toInput(form));

  const reset = () => {
    setForm(toFormState(DEFAULT_INPUT));
    setActiveMethod('karvonen');
  };

  const applySuggestedLthr = () => {
    if (!calc.ok) return;
    setForm((prev) => ({ ...prev, lthr: String(calc.data.lthrSuggested) }));
  };

  const zoneNames: Record<ZoneNumber, string> = {
    1: ui.zoneName_1,
    2: ui.zoneName_2,
    3: ui.zoneName_3,
    4: ui.zoneName_4,
    5: ui.zoneName_5,
  };
  const zoneRpe: Record<ZoneNumber, string> = {
    1: ui.zoneRpe_1,
    2: ui.zoneRpe_2,
    3: ui.zoneRpe_3,
    4: ui.zoneRpe_4,
    5: ui.zoneRpe_5,
  };
  const zoneFuel: Record<ZoneNumber, string> = {
    1: ui.zoneFuel_1,
    2: ui.zoneFuel_2,
    3: ui.zoneFuel_3,
    4: ui.zoneFuel_4,
    5: ui.zoneFuel_5,
  };
  const zoneWorkouts: Record<ZoneNumber, string> = {
    1: ui.zoneWorkout_1,
    2: ui.zoneWorkout_2,
    3: ui.zoneWorkout_3,
    4: ui.zoneWorkout_4,
    5: ui.zoneWorkout_5,
  };

  const activeZones = calc.ok ? getZonesForMethod(calc.data, activeMethod) : [];
  const activeMethodLabel = ui[`method_${activeMethod}`];

  const csv = calc.ok
    ? buildZonesCsv(calc.data, {
        zone: ui.csvColZone,
        zoneName: ui.csvColZoneName,
        karvonenBpm: ui.csvColKarvonenBpm,
        karvonenPct: ui.csvColKarvonenPct,
        maxHrBpm: ui.csvColMaxHrBpm,
        maxHrPct: ui.csvColMaxHrPct,
        lthrBpm: ui.csvColLthrBpm,
        lthrPct: ui.csvColLthrPct,
        rpe: ui.rpeCol,
        fuel: ui.fuelCol,
        workout: ui.workoutCol,
        bpmUnit: ui.bpmUnit,
        zoneNames,
        zoneRpe,
        zoneFuel,
        zoneWorkouts,
      })
    : '';

  const trainingCard = calc.ok
    ? buildTrainingCardText(calc.data, activeMethod, {
        title: ui.cardTitle,
        ageLabel: ui.ageLabel,
        maxHrLabel: ui.maxHrStat,
        rhrLabel: ui.restingHrStat,
        hrrLabel: ui.hrrStat,
        lthrLabel: ui.lthrStat,
        mafLabel: ui.mafCapStat,
        methodName: activeMethodLabel,
        bpmUnit: ui.bpmUnit,
        zoneNames,
      })
    : '';

  const activeZ2 = calc.ok ? activeZones[1] : undefined;

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <h2 className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
            <IconAdjustments size={20} aria-hidden />
            {ui.inputsTitle}
          </h2>

          <div className="pair">
            <label>
              {ui.ageLabel}
              <input
                type="number"
                min={LIMITS.minAge}
                max={LIMITS.maxAge}
                step={1}
                value={form.age}
                onChange={(e) => setForm((prev) => ({ ...prev, age: e.target.value }))}
              />
            </label>
            <label>
              {ui.restingHrLabel}
              <input
                type="number"
                min={LIMITS.minRestingHr}
                max={LIMITS.maxRestingHr}
                step={1}
                value={form.restingHr}
                onChange={(e) => setForm((prev) => ({ ...prev, restingHr: e.target.value }))}
              />
            </label>
          </div>

          <label>
            {ui.formulaLabel}
            <select
              value={form.formula}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, formula: e.target.value as MaxHrFormula }))
              }
            >
              {ESTIMATOR_LIST.map((f) => (
                <option key={f} value={f}>
                  {ui[`formula_${f}`]}
                </option>
              ))}
              <option value="custom">{ui.formula_custom}</option>
            </select>
          </label>

          {form.formula === 'custom' && (
            <label>
              {ui.customMaxHrLabel}
              <input
                type="number"
                min={LIMITS.minCustomMaxHr}
                max={LIMITS.maxCustomMaxHr}
                step={1}
                value={form.customMaxHr}
                onChange={(e) => setForm((prev) => ({ ...prev, customMaxHr: e.target.value }))}
              />
            </label>
          )}

          <div className="pair">
            <label>
              {ui.lthrLabel}
              <input
                type="number"
                min={LIMITS.minLthr}
                max={LIMITS.maxLthr}
                step={1}
                value={form.lthr}
                onChange={(e) => setForm((prev) => ({ ...prev, lthr: e.target.value }))}
              />
            </label>
            <label>
              {ui.lthrSportLabel}
              <select
                value={form.lthrSport}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, lthrSport: e.target.value as LthrSport }))
                }
              >
                <option value="running">{ui.sport_running}</option>
                <option value="cycling">{ui.sport_cycling}</option>
              </select>
            </label>
          </div>

          {calc.ok && (
            <div className="actions">
              <button type="button" className="btn" onClick={applySuggestedLthr}>
                {ui.useSuggestedLthr} ({fmtInt(lang, calc.data.lthrSuggested)} {ui.bpmUnit})
              </button>
            </div>
          )}

          <div className="stack">
            <span className="meta">{ui.activeMethodLabel}</span>
            <div className="actions">
              {ZONE_METHODS.map((method) => {
                const isActive = activeMethod === method;
                return (
                  <button
                    key={method}
                    type="button"
                    className={isActive ? 'btn primary' : 'btn'}
                    aria-pressed={isActive}
                    onClick={() => setActiveMethod(method)}
                  >
                    {ui[`method_${method}`]}
                  </button>
                );
              })}
            </div>
          </div>

          <label>
            {ui.mafModifierLabel}
            <select
              value={String(form.mafModifier)}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  mafModifier: Number(e.target.value) as MafModifier,
                }))
              }
            >
              {MAF_MODIFIERS.map((mod) => (
                <option key={mod} value={String(mod)}>
                  {ui[`mafMod_${mod}`]}
                </option>
              ))}
            </select>
          </label>

          <div className="actions">
            <button type="button" className="btn" onClick={reset}>
              <IconRefresh size={16} aria-hidden />
              {ui.resetDefaults}
            </button>
          </div>
        </div>

        <div className="panel stack">
          <h2 className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
            <IconActivity size={20} aria-hidden />
            {ui.summaryTitle}
          </h2>

          {calc.ok && activeZ2 ? (
            <div className="stack" aria-live="polite">
              <div className="stack">
                <span className="meta">
                  {ui.heroLabelPrefix} · {activeMethodLabel}
                </span>
                <span className="stat" dir="ltr">
                  {formatZoneBpm(activeZ2, ui.bpmUnit)}
                </span>
              </div>

              {calc.data.lthrExceedsMaxHr && (
                <p
                  role="alert"
                  className="row"
                  style={{
                    justifyContent: 'flex-start',
                    gap: '0.5rem',
                    color: '#b45309',
                  }}
                >
                  <IconAlertTriangle size={18} aria-hidden />
                  <span>{ui.lthrExceedsWarning}</span>
                </p>
              )}

              <div className="stack">
                <div className="row">
                  <span>{ui.maxHrStat}</span>
                  <strong dir="ltr">
                    {fmtInt(lang, calc.data.maxHr)} {ui.bpmUnit}
                  </strong>
                </div>
                <div className="row">
                  <span>{ui.restingHrStat}</span>
                  <strong dir="ltr">
                    {fmtInt(lang, calc.data.restingHr)} {ui.bpmUnit}
                  </strong>
                </div>
                <div className="row">
                  <span>{ui.hrrStat}</span>
                  <strong dir="ltr">
                    {fmtInt(lang, calc.data.hrr)} {ui.bpmUnit}
                  </strong>
                </div>
                <div className="row">
                  <span>{ui.lthrStat}</span>
                  <strong dir="ltr">
                    {fmtInt(lang, calc.data.lthr)} {ui.bpmUnit}
                  </strong>
                </div>
                <div className="row">
                  <span>{ui.mafCapStat}</span>
                  <strong dir="ltr">
                    {fmtInt(lang, calc.data.maf.minBpm)}–{fmtInt(lang, calc.data.maf.maxBpm)}{' '}
                    {ui.bpmUnit}
                  </strong>
                </div>
              </div>

              <div className="actions">
                <Copy common={common} text={trainingCard}>
                  {ui.copyCard}
                </Copy>
                <Download
                  common={common}
                  text={'\ufeff' + csv}
                  name="heart-rate-zones.csv"
                  type="text/csv"
                />
              </div>

              <p className="meta">{ui.formulaNote}</p>
              <p className="meta row" style={{ justifyContent: 'flex-start', gap: '0.4rem' }}>
                <IconInfoCircle size={16} aria-hidden />
                <span>{ui.disclaimer}</span>
              </p>
            </div>
          ) : (
            !calc.ok && <p role="alert">{ui[`err_${calc.error}`] ?? ui.err_invalidNumber}</p>
          )}
        </div>
      </div>

      {calc.ok && (
        <>
          <section className="panel stack">
            <div className="stack">
              <h3>{ui.spectrumTitle}</h3>
              <p className="meta">{ui.spectrumSubtitle}</p>
            </div>
            <ZoneSpectrumSvg data={calc.data} ui={ui} lang={lang} />
            <div className="actions" style={{ gap: '0.9rem' }}>
              {ZONE_NUMBERS.map((z) => (
                <span
                  key={z}
                  className="row meta"
                  style={{ justifyContent: 'flex-start', gap: '0.35rem' }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      width: '10px',
                      height: '10px',
                      borderRadius: '2px',
                      background: ZONE_COLORS[z],
                      display: 'inline-block',
                    }}
                  />
                  {`Z${z} ${zoneNames[z]}`}
                </span>
              ))}
            </div>
          </section>

          <section className="panel stack">
            <div className="row">
              <h3 className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
                <IconTable size={18} aria-hidden />
                {ui.zonesTableTitle} ({activeMethodLabel})
              </h3>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.zoneCol}</th>
                    <th>{ui.bpmCol}</th>
                    <th>{ui.pctCol}</th>
                    <th>{ui.rpeCol}</th>
                    <th>{ui.fuelCol}</th>
                    <th>{ui.workoutCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {activeZones.map((band) => (
                    <tr key={band.zone}>
                      <td>
                        <span
                          className="row"
                          style={{ justifyContent: 'flex-start', gap: '0.4rem', fontWeight: 600 }}
                        >
                          <span
                            aria-hidden="true"
                            style={{
                              width: '10px',
                              height: '10px',
                              borderRadius: '50%',
                              background: ZONE_COLORS[band.zone],
                              display: 'inline-block',
                              flexShrink: 0,
                            }}
                          />
                          {`Z${band.zone} · ${zoneNames[band.zone]}`}
                        </span>
                      </td>
                      <td dir="ltr">
                        <strong>{formatZoneBpm(band, ui.bpmUnit)}</strong>
                      </td>
                      <td dir="ltr">{formatZonePct(band)}</td>
                      <td>{zoneRpe[band.zone]}</td>
                      <td>{zoneFuel[band.zone]}</td>
                      <td>{zoneWorkouts[band.zone]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel stack">
            <h3>{ui.comparisonTitle}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.zoneCol}</th>
                    <th>{ui.method_karvonen}</th>
                    <th>{ui.method_maxHr}</th>
                    <th>{ui.method_lthr}</th>
                    <th>{ui.deltaCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {calc.data.comparison.map((row) => (
                    <tr key={row.zone}>
                      <td>
                        <strong style={{ color: ZONE_COLORS[row.zone] }}>
                          {`Z${row.zone} · ${zoneNames[row.zone]}`}
                        </strong>
                      </td>
                      <td dir="ltr">
                        <strong>{formatZoneBpm(row.karvonen, ui.bpmUnit)}</strong>{' '}
                        <span className="meta">({formatZonePct(row.karvonen)})</span>
                      </td>
                      <td dir="ltr">
                        {formatZoneBpm(row.maxHr, ui.bpmUnit)}{' '}
                        <span className="meta">({formatZonePct(row.maxHr)})</span>
                      </td>
                      <td dir="ltr">
                        {formatZoneBpm(row.lthr, ui.bpmUnit)}{' '}
                        <span className="meta">({formatZonePct(row.lthr)})</span>
                      </td>
                      <td dir="ltr">
                        {fmtSigned(lang, row.zMidDiffBpm)} {ui.bpmUnit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel stack">
            <h3>{ui.mafCardTitle}</h3>
            <div className="pair">
              <div className="stack">
                <div className="row">
                  <span>{ui.mafBaseLabel}</span>
                  <strong dir="ltr">
                    {fmtInt(lang, calc.data.maf.baseBpm)} {ui.bpmUnit}
                  </strong>
                </div>
                <div className="row">
                  <span>{ui.mafModifierApplied}</span>
                  <strong dir="ltr">
                    {fmtSigned(lang, calc.data.maf.modifier)} {ui.bpmUnit}
                  </strong>
                </div>
                <div className="row">
                  <span>{ui.mafRangeLabel}</span>
                  <strong dir="ltr">
                    {fmtInt(lang, calc.data.maf.minBpm)}–{fmtInt(lang, calc.data.maf.maxBpm)}{' '}
                    {ui.bpmUnit}
                  </strong>
                </div>
              </div>
              <div className="stack">
                <span className="stat" dir="ltr">
                  {fmtInt(lang, calc.data.maf.maxBpm)} {ui.bpmUnit}
                </span>
                <p className="meta">{ui.mafNote}</p>
              </div>
            </div>
          </section>

          <section className="panel stack">
            <div className="stack">
              <h3>{ui.curveTitle}</h3>
              <p className="meta">{ui.curveSubtitle}</p>
            </div>
            <MaxHrCurveSvg data={calc.data} ui={ui} lang={lang} />
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.formulaCol}</th>
                    <th>{ui.exactCol}</th>
                    <th>{ui.roundedCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {calc.data.estimates.map((est) => (
                    <tr
                      key={est.formula}
                      aria-current={est.isSelected ? 'true' : undefined}
                      style={
                        est.isSelected
                          ? { fontWeight: 600, background: 'rgba(37, 99, 235, 0.08)' }
                          : undefined
                      }
                    >
                      <td>
                        {ui[`formulaShort_${est.formula}`]}
                        {est.isSelected ? ` · ${ui.selectedBadge}` : ''}
                      </td>
                      <td dir="ltr">
                        {fmtDec1(lang, est.exactBpm)} {ui.bpmUnit}
                      </td>
                      <td dir="ltr">
                        <strong>
                          {fmtInt(lang, est.roundedBpm)} {ui.bpmUnit}
                        </strong>
                      </td>
                    </tr>
                  ))}
                  {calc.data.formula === 'custom' && (
                    <tr
                      aria-current="true"
                      style={{ fontWeight: 600, background: 'rgba(220, 38, 38, 0.08)' }}
                    >
                      <td>
                        {ui.customMaxHrLabel} · {ui.customBadge}
                      </td>
                      <td dir="ltr">
                        {fmtDec1(lang, calc.data.exactMaxHr)} {ui.bpmUnit}
                      </td>
                      <td dir="ltr">
                        <strong>
                          {fmtInt(lang, calc.data.maxHr)} {ui.bpmUnit}
                        </strong>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
