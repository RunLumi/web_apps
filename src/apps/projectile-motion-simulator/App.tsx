import { useState } from 'react';
import { Copy, Range } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildProjectileSummary,
  calculateProjectile,
  DEFAULT_PROJECTILE_INPUT,
  formatConvertedInputValue,
  getGravityForPreset,
  mapTrajectoryToSvg,
  MAX_GRAVITY,
  MAX_HEIGHT,
  MAX_SPEED,
  type CheckpointKey,
  type GravityPreset,
  type ProjectileErrorCode,
  type ProjectileInput,
  type UnitSystem,
} from './projectile';

type FormState = {
  units: UnitSystem;
  v0: string;
  angleDeg: string;
  h0: string;
  gravity: string;
  gravityPreset: GravityPreset;
  showRef45: boolean;
};

function toFormState(input: ProjectileInput, showRef45 = true): FormState {
  return {
    units: input.units,
    v0: String(input.v0),
    angleDeg: String(input.angleDeg),
    h0: String(input.h0),
    gravity: String(input.gravity),
    gravityPreset: input.gravityPreset,
    showRef45,
  };
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function roundGravityForInput(value: number): string {
  return String(Math.round(value * 100000) / 100000);
}

const PRESET_LIST: GravityPreset[] = ['earth', 'moon', 'mars', 'jupiter', 'custom'];

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_PROJECTILE_INPUT, true));

  const parsedInput: ProjectileInput = {
    units: form.units,
    v0: parseField(form.v0),
    angleDeg: parseField(form.angleDeg),
    h0: parseField(form.h0),
    gravity: parseField(form.gravity),
    gravityPreset: form.gravityPreset,
  };

  const calc = calculateProjectile(parsedInput);
  const errorCode = calc.ok ? null : calc.error;

  const speedUnit = form.units === 'metric' ? ui.unitSpeedMetric : ui.unitSpeedImperial;
  const lengthUnit = form.units === 'metric' ? ui.unitLengthMetric : ui.unitLengthImperial;
  const gravityUnit = form.units === 'metric' ? ui.unitGravityMetric : ui.unitGravityImperial;

  const fmt2 = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const fmtTick = (value: number) => formatNumber(lang, value, { maximumFractionDigits: 2 });

  // Axis ticks of a very short flight would all read "0" with two decimals.
  const fmtAxis = (value: number) => formatNumber(lang, value, { maximumSignificantDigits: 6 });

  const fmtG = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 5 });

  const presetLabel = (preset: GravityPreset): string => {
    switch (preset) {
      case 'earth':
        return ui.presetEarth;
      case 'moon':
        return ui.presetMoon;
      case 'mars':
        return ui.presetMars;
      case 'jupiter':
        return ui.presetJupiter;
      case 'custom':
        return ui.presetCustom;
    }
  };

  const checkpointLabel = (key: CheckpointKey): string => {
    switch (key) {
      case 'start':
        return ui.cpStart;
      case 'quarter':
        return ui.cpQuarter;
      case 'apex':
        return ui.cpApex;
      case 'threeQuarter':
        return ui.cpThreeQuarter;
      case 'landing':
        return ui.cpLanding;
    }
  };

  const errorMessage = (code: ProjectileErrorCode): string => {
    switch (code) {
      case 'invalidSpeed':
        return ui.errorInvalidSpeed;
      case 'invalidAngle':
        return ui.errorInvalidAngle;
      case 'invalidHeight':
        return ui.errorInvalidHeight;
      case 'invalidGravity':
        return ui.errorInvalidGravity;
    }
  };

  const setUnits = (nextUnits: UnitSystem) => {
    setForm((prev) => {
      if (prev.units === nextUnits) return prev;
      const nextV0 = formatConvertedInputValue(parseField(prev.v0), prev.units, nextUnits);
      const nextH0 = formatConvertedInputValue(parseField(prev.h0), prev.units, nextUnits);
      const nextGravity =
        prev.gravityPreset === 'custom'
          ? formatConvertedInputValue(parseField(prev.gravity), prev.units, nextUnits)
          : roundGravityForInput(getGravityForPreset(prev.gravityPreset, nextUnits));

      return {
        ...prev,
        units: nextUnits,
        v0: nextV0 || prev.v0,
        h0: nextH0 || prev.h0,
        gravity: nextGravity || prev.gravity,
      };
    });
  };

  const setPreset = (preset: GravityPreset) => {
    setForm((prev) => {
      if (preset === 'custom') {
        return { ...prev, gravityPreset: 'custom' };
      }
      return {
        ...prev,
        gravityPreset: preset,
        gravity: roundGravityForInput(getGravityForPreset(preset, prev.units)),
      };
    });
  };

  const reset = () => {
    setForm(toFormState(DEFAULT_PROJECTILE_INPUT, true));
  };

  const parsedAngle = parseField(form.angleDeg);
  const sliderAngle = Number.isFinite(parsedAngle)
    ? Math.min(90, Math.max(0, parsedAngle))
    : DEFAULT_PROJECTILE_INPUT.angleDeg;

  const summaryText = calc.ok
    ? buildProjectileSummary(
        calc.result,
        {
          title: ui.summaryTitle,
          speed: ui.speedLabel,
          angle: ui.angleLabel,
          initialHeight: ui.heightLabel,
          gravity: ui.gravityLabel,
          range: ui.rangeLabel,
          maxHeight: ui.maxHeightLabel,
          flightTime: ui.flightTimeLabel,
          timeToApex: ui.timeToApexLabel,
          vx0: ui.vx0Label,
          vy0: ui.vy0Label,
          impactSpeed: ui.impactSpeedLabel,
          impactAngle: ui.impactAngleLabel,
          optimalAngle: ui.optimalAngleLabel,
          speedUnit,
          lengthUnit,
          gravityUnit,
          secUnit: ui.unitSec,
          degUnit: ui.unitDeg,
        },
        fmt2,
      )
    : '';

  // The plot's text alternative carries the current numbers, not only a description of the drawing.
  const chartLabel = calc.ok
    ? [
        ui.chartAriaLabel,
        `${ui.rangeLabel}: ${fmt2(calc.result.horizontalRange)} ${lengthUnit}`,
        `${ui.maxHeightLabel}: ${fmt2(calc.result.maxHeight)} ${lengthUnit}`,
        `${ui.flightTimeLabel}: ${fmt2(calc.result.totalFlightTime)} ${ui.unitSec}`,
      ].join('. ')
    : '';

  const svgLayout = calc.ok
    ? mapTrajectoryToSvg(calc.result, { showReference45: form.showRef45 })
    : null;

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.inputsSection}</h2>

        <div className="stack">
          <span>{ui.unitsLabel}</span>
          <div className="actions" role="group" aria-label={ui.unitsLabel}>
            <button
              type="button"
              className="btn"
              aria-pressed={form.units === 'metric'}
              onClick={() => setUnits('metric')}
            >
              {ui.unitsMetric}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={form.units === 'imperial'}
              onClick={() => setUnits('imperial')}
            >
              {ui.unitsImperial}
            </button>
          </div>
        </div>

        <div className="pair">
          <label>
            {`${ui.speedLabel} (${speedUnit})`}
            <input
              type="number"
              min={0.01}
              max={MAX_SPEED}
              step="any"
              value={form.v0}
              aria-invalid={errorCode === 'invalidSpeed'}
              onChange={(e) => setForm((prev) => ({ ...prev, v0: e.target.value }))}
            />
          </label>

          <label>
            {`${ui.heightLabel} (${lengthUnit})`}
            <input
              type="number"
              min={0}
              max={MAX_HEIGHT}
              step="any"
              value={form.h0}
              aria-invalid={errorCode === 'invalidHeight'}
              onChange={(e) => setForm((prev) => ({ ...prev, h0: e.target.value }))}
            />
          </label>
        </div>

        <div className="stack">
          <label>
            {`${ui.angleLabel} (${ui.unitDeg})`}
            <input
              type="number"
              min={0}
              max={90}
              step="any"
              value={form.angleDeg}
              aria-invalid={errorCode === 'invalidAngle'}
              onChange={(e) => setForm((prev) => ({ ...prev, angleDeg: e.target.value }))}
            />
          </label>
          <Range
            label={ui.angleLabel}
            value={Math.round(sliderAngle * 10) / 10}
            min={0}
            max={90}
            step={0.5}
            unit={ui.unitDeg}
            onChange={(val) => setForm((prev) => ({ ...prev, angleDeg: String(val) }))}
          />
        </div>

        <div className="stack">
          <span>{ui.gravityPresetLabel}</span>
          <div className="actions" role="group" aria-label={ui.gravityPresetLabel}>
            {PRESET_LIST.map((preset) => (
              <button
                key={preset}
                type="button"
                className="btn"
                aria-pressed={form.gravityPreset === preset}
                onClick={() => setPreset(preset)}
              >
                {presetLabel(preset)}
              </button>
            ))}
          </div>
        </div>

        <label>
          {`${ui.gravityLabel} (${gravityUnit})`}
          <input
            type="number"
            min={0.01}
            max={MAX_GRAVITY}
            step="any"
            value={form.gravity}
            aria-invalid={errorCode === 'invalidGravity'}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                gravityPreset: 'custom',
                gravity: e.target.value,
              }))
            }
          />
        </label>

        <label className="row">
          <span>{ui.showRef45Label}</span>
          <input
            type="checkbox"
            checked={form.showRef45}
            onChange={(e) => setForm((prev) => ({ ...prev, showRef45: e.target.checked }))}
          />
        </label>

        <p className="meta">{ui.idealNote}</p>

        <div className="actions">
          <button type="button" className="btn" onClick={reset}>
            {ui.resetDefaults}
          </button>
        </div>
      </div>

      <div className="panel stack">
        <h2>{ui.resultsSection}</h2>

        {!calc.ok ? (
          <p role="alert">{errorMessage(calc.error)}</p>
        ) : (
          <div className="stack">
            {/* Announce only the headline results; a live region around the tables reads them all. */}
            <div className="stack" aria-live="polite">
              <div className="pair">
                <div className="stack">
                  <span>{ui.rangeLabel}</span>
                  <span className="stat" dir="ltr">
                    {`${fmt2(calc.result.horizontalRange)} ${lengthUnit}`}
                  </span>
                </div>
                <div className="stack">
                  <span>{ui.maxHeightLabel}</span>
                  <span className="stat" dir="ltr">
                    {`${fmt2(calc.result.maxHeight)} ${lengthUnit}`}
                  </span>
                </div>
              </div>

              <div className="pair">
                <div className="stack">
                  <span>{ui.flightTimeLabel}</span>
                  <strong dir="ltr">{`${fmt2(calc.result.totalFlightTime)} ${ui.unitSec}`}</strong>
                </div>
                <div className="stack">
                  <span>{ui.optimalAngleLabel}</span>
                  <strong dir="ltr">{`${fmt2(calc.result.optimalAngleDeg)}${ui.unitDeg}`}</strong>
                </div>
              </div>
            </div>

            {svgLayout && (
              <div className="stack">
                <div className="row">
                  <h3>{ui.trajectoryTitle}</h3>
                  <span className="meta" dir="ltr">
                    {`${fmtG(calc.result.gravity)} ${gravityUnit}`}
                  </span>
                </div>
                <div dir="ltr" style={{ width: '100%', overflow: 'hidden' }}>
                  <svg
                    role="img"
                    aria-label={chartLabel}
                    viewBox={`0 0 ${svgLayout.viewWidth} ${svgLayout.viewHeight}`}
                    style={{ width: '100%', height: 'auto', display: 'block' }}
                  >
                    {/* Grid lines */}
                    {svgLayout.yTicks.map((tick) => (
                      <g key={`y-${tick.value}`}>
                        <line
                          x1={svgLayout.plotLeft}
                          y1={tick.pos}
                          x2={svgLayout.plotRight}
                          y2={tick.pos}
                          stroke="currentColor"
                          strokeOpacity={0.14}
                          strokeWidth={1}
                        />
                        <text
                          x={svgLayout.plotLeft - 8}
                          y={tick.pos + 4}
                          textAnchor="end"
                          fontSize={11}
                          fill="currentColor"
                          fillOpacity={0.72}
                        >
                          {fmtAxis(tick.value)}
                        </text>
                      </g>
                    ))}
                    {svgLayout.xTicks.map((tick) => (
                      <g key={`x-${tick.value}`}>
                        <line
                          x1={tick.pos}
                          y1={svgLayout.plotTop}
                          x2={tick.pos}
                          y2={svgLayout.plotBottom}
                          stroke="currentColor"
                          strokeOpacity={0.14}
                          strokeWidth={1}
                        />
                        <text
                          x={tick.pos}
                          y={svgLayout.plotBottom + 16}
                          textAnchor="middle"
                          fontSize={11}
                          fill="currentColor"
                          fillOpacity={0.72}
                        >
                          {fmtAxis(tick.value)}
                        </text>
                      </g>
                    ))}

                    {/* Axes */}
                    <line
                      x1={svgLayout.plotLeft}
                      y1={svgLayout.plotTop}
                      x2={svgLayout.plotLeft}
                      y2={svgLayout.plotBottom}
                      stroke="currentColor"
                      strokeOpacity={0.55}
                      strokeWidth={1.5}
                    />
                    <line
                      x1={svgLayout.plotLeft}
                      y1={svgLayout.groundY}
                      x2={svgLayout.plotRight}
                      y2={svgLayout.groundY}
                      stroke="currentColor"
                      strokeOpacity={0.65}
                      strokeWidth={1.5}
                    />

                    {/* Axis titles */}
                    <text
                      x={(svgLayout.plotLeft + svgLayout.plotRight) / 2}
                      y={svgLayout.viewHeight - 8}
                      textAnchor="middle"
                      fontSize={11}
                      fill="currentColor"
                      fillOpacity={0.8}
                    >
                      {`${ui.chartAxisX} (${lengthUnit})`}
                    </text>
                    <text
                      x={14}
                      y={(svgLayout.plotTop + svgLayout.plotBottom) / 2}
                      textAnchor="middle"
                      fontSize={11}
                      fill="currentColor"
                      fillOpacity={0.8}
                      transform={`rotate(-90 14 ${(svgLayout.plotTop + svgLayout.plotBottom) / 2})`}
                    >
                      {`${ui.chartAxisY} (${lengthUnit})`}
                    </text>

                    {/* Optional dashed 45° reference curve */}
                    {form.showRef45 && svgLayout.referencePathD && (
                      <path
                        d={svgLayout.referencePathD}
                        fill="none"
                        stroke="currentColor"
                        strokeOpacity={0.48}
                        strokeWidth={2}
                        strokeDasharray="6 5"
                      />
                    )}

                    {/* Primary parabolic curve */}
                    {svgLayout.pathD && (
                      <path
                        d={svgLayout.pathD}
                        fill="none"
                        stroke="var(--accent, #2563eb)"
                        strokeWidth={2.75}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}

                    {/* Launch marker */}
                    <circle
                      cx={svgLayout.launchPoint.x}
                      cy={svgLayout.launchPoint.y}
                      r={5}
                      fill="var(--accent, #2563eb)"
                    />

                    {/* Apex marker */}
                    {calc.result.totalFlightTime > 0 && (
                      <g>
                        <line
                          x1={svgLayout.apexPoint.x}
                          y1={svgLayout.apexPoint.y}
                          x2={svgLayout.apexPoint.x}
                          y2={svgLayout.groundY}
                          stroke="var(--accent, #2563eb)"
                          strokeOpacity={0.3}
                          strokeDasharray="3 3"
                          strokeWidth={1}
                        />
                        <circle
                          cx={svgLayout.apexPoint.x}
                          cy={svgLayout.apexPoint.y}
                          r={5}
                          fill="#f59e0b"
                          stroke="#ffffff"
                          strokeWidth={1.5}
                        />
                        <text
                          x={svgLayout.apexPoint.x}
                          y={Math.max(svgLayout.plotTop + 10, svgLayout.apexPoint.y - 10)}
                          textAnchor="middle"
                          fontSize={11}
                          fontWeight={600}
                          fill="currentColor"
                        >
                          {`${ui.chartApex} (${fmt2(calc.result.maxHeight)} ${lengthUnit})`}
                        </text>
                      </g>
                    )}

                    {/* Landing marker */}
                    <circle
                      cx={svgLayout.landingPoint.x}
                      cy={svgLayout.landingPoint.y}
                      r={5}
                      fill="#10b981"
                      stroke="#ffffff"
                      strokeWidth={1.5}
                    />
                  </svg>
                </div>
                <div className="actions meta">
                  <span>{`${ui.chartCurrentLegend}: ${fmt2(calc.result.angleDeg)}${ui.unitDeg}`}</span>
                  {form.showRef45 && <span>{ui.chartRef45Legend}</span>}
                  <span>{`${ui.chartLaunch}: (0, ${fmt2(calc.result.h0)})`}</span>
                  <span>{`${ui.chartLanding}: (${fmt2(calc.result.horizontalRange)}, 0)`}</span>
                </div>
              </div>
            )}

            <h3>{ui.kinematicsBreakdown}</h3>
            <div className="stack">
              <div className="row">
                <span>{ui.vx0Label}</span>
                <strong dir="ltr">{`${fmt2(calc.result.vx0)} ${speedUnit}`}</strong>
              </div>
              <div className="row">
                <span>{ui.vy0Label}</span>
                <strong dir="ltr">{`${fmt2(calc.result.vy0)} ${speedUnit}`}</strong>
              </div>
              <div className="row">
                <span>{ui.timeToApexLabel}</span>
                <strong dir="ltr">{`${fmt2(calc.result.timeToApex)} ${ui.unitSec}`}</strong>
              </div>
              <div className="row">
                <span>{ui.impactSpeedLabel}</span>
                <strong dir="ltr">{`${fmt2(calc.result.impactSpeed)} ${speedUnit}`}</strong>
              </div>
              <div className="row">
                <span>{ui.impactAngleLabel}</span>
                <strong dir="ltr">{`${fmt2(calc.result.impactAngleDeg)}${ui.unitDeg}`}</strong>
              </div>
              <div className="row">
                <span>{ui.maxPossibleRangeLabel}</span>
                <strong dir="ltr">{`${fmt2(calc.result.maxPossibleRange)} ${lengthUnit}`}</strong>
              </div>
            </div>

            <h3>{ui.checkpointsTitle}</h3>
            <div className="table-scroll">
              <table aria-label={ui.checkpointsTitle}>
                <thead>
                  <tr>
                    <th>{ui.colCheckpoint}</th>
                    <th>{ui.colTime}</th>
                    <th>{ui.colX}</th>
                    <th>{ui.colY}</th>
                    <th>{ui.colSpeed}</th>
                    <th>{ui.colVy}</th>
                  </tr>
                </thead>
                <tbody>
                  {calc.result.checkpoints.map((cp) => (
                    <tr key={cp.key}>
                      <td>{checkpointLabel(cp.key)}</td>
                      <td dir="ltr">{`${fmt2(cp.t)} ${ui.unitSec}`}</td>
                      <td dir="ltr">{`${fmt2(cp.x)} ${lengthUnit}`}</td>
                      <td dir="ltr">{`${fmt2(cp.y)} ${lengthUnit}`}</td>
                      <td dir="ltr">{`${fmt2(cp.speed)} ${speedUnit}`}</td>
                      <td dir="ltr">{`${fmt2(cp.vy)} ${speedUnit}`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h3>{ui.comparisonTitle}</h3>
            <div className="table-scroll">
              <table aria-label={ui.comparisonTitle}>
                <thead>
                  <tr>
                    <th>{ui.colAngle}</th>
                    <th>{ui.colRange}</th>
                    <th>{ui.colMaxHeight}</th>
                    <th>{ui.colFlightTime}</th>
                    <th>{ui.colImpactSpeed}</th>
                  </tr>
                </thead>
                <tbody>
                  {calc.result.comparisons.map((row) => (
                    <tr key={row.angleDeg}>
                      <td dir="ltr">
                        <strong>{`${fmtTick(row.angleDeg)}${ui.unitDeg}`}</strong>
                        {row.isCurrent ? ` · ${ui.badgeCurrent}` : ''}
                        {row.isOptimal ? ` · ${ui.badgeOptimal}` : ''}
                      </td>
                      <td dir="ltr">{`${fmt2(row.horizontalRange)} ${lengthUnit}`}</td>
                      <td dir="ltr">{`${fmt2(row.maxHeight)} ${lengthUnit}`}</td>
                      <td dir="ltr">{`${fmt2(row.totalFlightTime)} ${ui.unitSec}`}</td>
                      <td dir="ltr">{`${fmt2(row.impactSpeed)} ${speedUnit}`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="actions">
              <Copy common={common} text={summaryText} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
