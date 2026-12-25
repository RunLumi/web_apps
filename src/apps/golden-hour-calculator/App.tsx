import { useState } from 'react';
import { Copy } from '../../components/Controls';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ALT_ASTRONOMICAL,
  ALT_BLUE_GOLDEN_SPLIT,
  ALT_CIVIL,
  ALT_GOLDEN_TOP,
  ALT_NAUTICAL,
  ALT_SUNRISE_SUNSET,
  CITY_PRESETS,
  DEFAULT_DATE,
  DEFAULT_LATITUDE,
  DEFAULT_LONGITUDE,
  DEFAULT_UTC_OFFSET,
  MAX_LATITUDE,
  MAX_LONGITUDE,
  MAX_UTC_OFFSET,
  MIN_LATITUDE,
  MIN_LONGITUDE,
  MIN_UTC_OFFSET,
  calculateSunDay,
  formatDecimal,
  formatUtcOffset,
  presetUtcOffset,
  type CityPresetId,
  type EventRange,
  type FormattedEventTime,
  type SunErrorCode,
} from './sun';

const STRICT_NUM_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;

function parseStrictNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!STRICT_NUM_RE.test(trimmed)) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

function fillTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
}

const CITY_LABEL_KEY: Record<CityPresetId, string> = {
  'new-york': 'cityNewYork',
  london: 'cityLondon',
  tokyo: 'cityTokyo',
  'ho-chi-minh-city': 'cityHoChiMinh',
  sydney: 'citySydney',
  paris: 'cityParis',
  'san-francisco': 'citySanFrancisco',
};

const COMPASS_KEYS = ['dirN', 'dirNE', 'dirE', 'dirSE', 'dirS', 'dirSW', 'dirW', 'dirNW'] as const;

function compassLabel(azimuth: number, ui: Record<string, string>): string {
  const idx = Math.round(((azimuth % 360) + 360) % 360 / 45) % 8;
  return ui[COMPASS_KEYS[idx]];
}

function formatEvent(event: FormattedEventTime | null, ui: Record<string, string>): string {
  if (!event) return ui.notApplicable;
  if (event.dayShift === -1) return `${event.time} ${ui.prevDaySuffix}`;
  if (event.dayShift === 1) return `${event.time} ${ui.nextDaySuffix}`;
  return event.time;
}

function formatRange(range: EventRange, ui: Record<string, string>): string {
  if (!range.start && !range.end) return ui.notApplicable;
  const s = formatEvent(range.start, ui);
  const e = formatEvent(range.end, ui);
  return `${s} – ${e}`;
}

function errorMessage(code: SunErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'invalid_date':
      return ui.errorInvalidDate;
    case 'date_out_of_range':
      return ui.errorDateOutOfRange;
    case 'invalid_latitude':
      return ui.errorInvalidLatitude;
    case 'invalid_longitude':
      return ui.errorInvalidLongitude;
    case 'invalid_utc_offset':
      return ui.errorInvalidUtcOffset;
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const localeTag = getLocale(lang).code;
  const num = (value: number, fixed?: number) => formatDecimal(value, localeTag, fixed);

  const [date, setDate] = useState(DEFAULT_DATE);
  const [latInput, setLatInput] = useState(String(DEFAULT_LATITUDE));
  const [lonInput, setLonInput] = useState(String(DEFAULT_LONGITUDE));
  const [utcInput, setUtcInput] = useState(String(DEFAULT_UTC_OFFSET));

  // The city whose clock the offset follows; typing over a field stops it.
  const [zoneCity, setZoneCity] = useState<CityPresetId | null>('new-york');

  const parsedLat = parseStrictNumber(latInput);
  const parsedLon = parseStrictNumber(lonInput);
  const parsedUtc = parseStrictNumber(utcInput);

  const activePreset = CITY_PRESETS.find(
    (p) =>
      parsedLat !== null &&
      parsedLon !== null &&
      Math.abs(p.latitude - parsedLat) < 1e-4 &&
      Math.abs(p.longitude - parsedLon) < 1e-4,
  )?.id;

  let errorText = '';
  let result = null;

  if (parsedLat === null) {
    errorText = ui.errorInvalidLatitude;
  } else if (parsedLon === null) {
    errorText = ui.errorInvalidLongitude;
  } else if (parsedUtc === null) {
    errorText = ui.errorInvalidUtcOffset;
  } else {
    const calc = calculateSunDay({
      date,
      latitude: parsedLat,
      longitude: parsedLon,
      utcOffsetHours: parsedUtc,
    });
    if (!calc.ok) {
      errorText = errorMessage(calc.error, ui);
    } else {
      result = calc.value;
    }
  }

  // SVG chart geometry (640 x 240 viewBox)
  const svgW = 640;
  const svgH = 240;
  const padL = 44;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const minAlt = -90;
  const maxAlt = 90;

  const xForHour = (hour: number) => padL + (hour / 23) * plotW;
  const xForMinutes = (minutes: number) => padL + (Math.max(0, Math.min(1380, minutes)) / 1380) * plotW;
  const yForAlt = (alt: number) => {
    const clamped = Math.max(minAlt, Math.min(maxAlt, alt));
    return padT + ((maxAlt - clamped) / (maxAlt - minAlt)) * plotH;
  };

  const chartPoints = result
    ? result.hourly.map((pt) => `${xForHour(pt.hour).toFixed(1)},${yForAlt(pt.altitude).toFixed(1)}`).join(' ')
    : '';

  const noonInRange =
    result !== null &&
    result.solarNoon.dayShift === 0 &&
    result.solarNoon.minutes >= 0 &&
    result.solarNoon.minutes <= 1380;

  const sunriseInRange =
    result !== null &&
    result.sunrise !== null &&
    result.sunrise.dayShift === 0 &&
    result.sunrise.minutes >= 0 &&
    result.sunrise.minutes <= 1380;

  const sunsetInRange =
    result !== null &&
    result.sunset !== null &&
    result.sunset.dayShift === 0 &&
    result.sunset.minutes >= 0 &&
    result.sunset.minutes <= 1380;

  const summary = result
    ? [
        ui.summaryTitle,
        `${ui.dateLabel}: ${result.date} (${formatUtcOffset(result.utcOffsetHours)})`,
        `${ui.summaryCoords}: ${result.latitude}, ${result.longitude}`,
        ...(result.status === 'polar_day'
          ? [ui.statusPolarDay]
          : result.status === 'polar_night'
            ? [ui.statusPolarNight]
            : []),
        `${ui.dayLengthLabel}: ${result.dayLengthFormatted}`,
        `${ui.phaseSolarNoon}: ${formatEvent(result.solarNoon, ui)} (${num(result.solarNoonAltitude)}°; ${num(result.solarNoonAzimuth)}° ${compassLabel(result.solarNoonAzimuth, ui)})`,
        `${ui.phaseMorningBlue}: ${formatRange(result.morningBlueHour, ui)}`,
        `${ui.phaseSunrise}: ${formatEvent(result.sunrise, ui)}`,
        `${ui.phaseMorningGolden}: ${formatRange(result.morningGoldenHour, ui)}`,
        `${ui.phaseEveningGolden}: ${formatRange(result.eveningGoldenHour, ui)}`,
        `${ui.phaseSunset}: ${formatEvent(result.sunset, ui)}`,
        `${ui.phaseEveningBlue}: ${formatRange(result.eveningBlueHour, ui)}`,
      ].join('\n')
    : '';

  const timelineRows = result
    ? [
        {
          label: ui.phaseAstroDawn,
          angle: `${ALT_ASTRONOMICAL}°`,
          value: formatEvent(result.astronomicalDawn, ui),
        },
        {
          label: ui.phaseNauticalDawn,
          angle: `${ALT_NAUTICAL}°`,
          value: formatEvent(result.nauticalDawn, ui),
        },
        {
          label: ui.phaseCivilDawn,
          angle: `${ALT_CIVIL}°`,
          value: formatEvent(result.civilDawn, ui),
        },
        {
          label: ui.phaseMorningBlue,
          angle: `${ALT_CIVIL}° → ${ALT_BLUE_GOLDEN_SPLIT}°`,
          value: formatRange(result.morningBlueHour, ui),
        },
        {
          label: ui.phaseSunrise,
          angle: `${num(ALT_SUNRISE_SUNSET)}°`,
          value: formatEvent(result.sunrise, ui),
        },
        {
          label: ui.phaseMorningGolden,
          angle: `${ALT_BLUE_GOLDEN_SPLIT}° → +${ALT_GOLDEN_TOP}°`,
          value: formatRange(result.morningGoldenHour, ui),
        },
        {
          label: ui.phaseSolarNoon,
          angle: `${num(result.solarNoonAltitude)}°`,
          value: formatEvent(result.solarNoon, ui),
        },
        {
          label: ui.phaseEveningGolden,
          angle: `+${ALT_GOLDEN_TOP}° → ${ALT_BLUE_GOLDEN_SPLIT}°`,
          value: formatRange(result.eveningGoldenHour, ui),
        },
        {
          label: ui.phaseSunset,
          angle: `${num(ALT_SUNRISE_SUNSET)}°`,
          value: formatEvent(result.sunset, ui),
        },
        {
          label: ui.phaseEveningBlue,
          angle: `${ALT_BLUE_GOLDEN_SPLIT}° → ${ALT_CIVIL}°`,
          value: formatRange(result.eveningBlueHour, ui),
        },
        {
          label: ui.phaseCivilDusk,
          angle: `${ALT_CIVIL}°`,
          value: formatEvent(result.civilDusk, ui),
        },
        {
          label: ui.phaseNauticalDusk,
          angle: `${ALT_NAUTICAL}°`,
          value: formatEvent(result.nauticalDusk, ui),
        },
        {
          label: ui.phaseAstroDusk,
          angle: `${ALT_ASTRONOMICAL}°`,
          value: formatEvent(result.astronomicalDusk, ui),
        },
      ]
    : [];

  return (
    <div className="split">
      <div className="stack">
        <div className="stack">
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions" role="group" aria-label={ui.presetsLabel}>
            {CITY_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="btn"
                aria-pressed={activePreset === preset.id}
                onClick={() => {
                  setLatInput(String(preset.latitude));
                  setLonInput(String(preset.longitude));
                  setUtcInput(String(presetUtcOffset(preset, date)));
                  setZoneCity(preset.id);
                }}
              >
                {ui[CITY_LABEL_KEY[preset.id]]}
              </button>
            ))}
          </div>
        </div>

        <div className="pair">
          <label>
            {ui.dateLabel}
            <input
              type="date"
              dir="ltr"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                const preset = CITY_PRESETS.find((p) => p.id === zoneCity);
                if (preset) setUtcInput(String(presetUtcOffset(preset, e.target.value)));
              }}
            />
          </label>

          <label>
            {ui.utcOffsetLabel}
            <input
              type="number"
              dir="ltr"
              min={MIN_UTC_OFFSET}
              max={MAX_UTC_OFFSET}
              step={0.25}
              value={utcInput}
              onChange={(e) => {
                setUtcInput(e.target.value);
                setZoneCity(null);
              }}
            />
            <span className="meta">{ui.utcOffsetHint}</span>
          </label>
        </div>

        <div className="pair">
          <label>
            {ui.latitudeLabel}
            <input
              type="number"
              dir="ltr"
              min={MIN_LATITUDE}
              max={MAX_LATITUDE}
              step={0.0001}
              value={latInput}
              onChange={(e) => {
                setLatInput(e.target.value);
                setZoneCity(null);
              }}
            />
            <span className="meta">{ui.latitudeHint}</span>
          </label>

          <label>
            {ui.longitudeLabel}
            <input
              type="number"
              dir="ltr"
              min={MIN_LONGITUDE}
              max={MAX_LONGITUDE}
              step={0.0001}
              value={lonInput}
              onChange={(e) => {
                setLonInput(e.target.value);
                setZoneCity(null);
              }}
            />
            <span className="meta">{ui.longitudeHint}</span>
          </label>
        </div>

        <p className="meta">{ui.dstNote}</p>

        {result && (
          <div className="stack">
            <span className="meta">
              {fillTemplate(ui.metaDeclination, { val: num(result.declinationNoon) })}
            </span>
            <span className="meta">
              {fillTemplate(ui.metaEqTime, { val: num(result.equationOfTimeNoon) })}
            </span>
          </div>
        )}
      </div>

      <div className="panel stack">
        <h2>{ui.resultHeading}</h2>

        {errorText ? (
          <p role="alert">{errorText}</p>
        ) : result ? (
          <div className="stack" aria-live="polite">
            {result.status === 'polar_day' && (
              <p role="status">
                <strong>{ui.statusPolarDay}</strong>
              </p>
            )}
            {result.status === 'polar_night' && (
              <p role="status">
                <strong>{ui.statusPolarNight}</strong>
              </p>
            )}

            <div className="pair">
              <div>
                <p className="meta">{ui.dayLengthLabel}</p>
                <span className="stat" dir="ltr">
                  {result.dayLengthFormatted}
                </span>
              </div>
              <div>
                <p className="meta">{ui.solarNoonLabel}</p>
                <span className="stat" dir="ltr">
                  {formatEvent(result.solarNoon, ui)}
                </span>
                <p className="meta">
                  {fillTemplate(ui.solarNoonMeta, {
                    alt: num(result.solarNoonAltitude),
                    az: num(result.solarNoonAzimuth),
                    dir: compassLabel(result.solarNoonAzimuth, ui),
                  })}
                </p>
              </div>
            </div>

            <div className="table-scroll">
              <table>
                <tbody>
                  <tr>
                    <th scope="row">{ui.sunriseLabel}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {formatEvent(result.sunrise, ui)}
                      </code>
                    </td>
                    <th scope="row">{ui.sunsetLabel}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {formatEvent(result.sunset, ui)}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.morningGoldenLabel}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {formatRange(result.morningGoldenHour, ui)}
                      </code>
                    </td>
                    <th scope="row">{ui.eveningGoldenLabel}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {formatRange(result.eveningGoldenHour, ui)}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.morningBlueLabel}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {formatRange(result.morningBlueHour, ui)}
                      </code>
                    </td>
                    <th scope="row">{ui.eveningBlueLabel}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {formatRange(result.eveningBlueHour, ui)}
                      </code>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="stack">
              <h3>{ui.chartHeading}</h3>
              <svg
                role="img"
                aria-label={fillTemplate(ui.chartAriaLabel, {
                  alt: num(result.solarNoonAltitude),
                })}
                viewBox={`0 0 ${svgW} ${svgH}`}
                style={{ width: '100%', height: 'auto', display: 'block', maxWidth: '100%' }}
              >
                {/* Golden hour band: -4° to +6° */}
                <rect
                  x={padL}
                  y={yForAlt(ALT_GOLDEN_TOP)}
                  width={plotW}
                  height={Math.max(2, yForAlt(ALT_BLUE_GOLDEN_SPLIT) - yForAlt(ALT_GOLDEN_TOP))}
                  fill="rgba(245, 158, 11, 0.24)"
                />
                {/* Blue hour band: -6° to -4° */}
                <rect
                  x={padL}
                  y={yForAlt(ALT_BLUE_GOLDEN_SPLIT)}
                  width={plotW}
                  height={Math.max(2, yForAlt(ALT_CIVIL) - yForAlt(ALT_BLUE_GOLDEN_SPLIT))}
                  fill="rgba(59, 130, 246, 0.24)"
                />

                {/* Horizontal altitude gridlines */}
                {[-60, -30, 30, 60, 90].map((deg) => (
                  <g key={deg}>
                    <line
                      x1={padL}
                      y1={yForAlt(deg)}
                      x2={svgW - padR}
                      y2={yForAlt(deg)}
                      stroke="currentColor"
                      strokeOpacity={0.14}
                      strokeDasharray="3 4"
                    />
                    <text
                      x={padL - 6}
                      y={yForAlt(deg) + 4}
                      textAnchor="end"
                      fontSize="11"
                      fill="currentColor"
                      fillOpacity={0.7}
                    >
                      {deg > 0 ? `+${deg}°` : `${deg}°`}
                    </text>
                  </g>
                ))}

                {/* Horizon 0° line */}
                <line
                  x1={padL}
                  y1={yForAlt(0)}
                  x2={svgW - padR}
                  y2={yForAlt(0)}
                  stroke="currentColor"
                  strokeOpacity={0.55}
                  strokeWidth={1.5}
                />
                <text
                  x={padL - 6}
                  y={yForAlt(0) + 4}
                  textAnchor="end"
                  fontSize="11"
                  fontWeight="600"
                  fill="currentColor"
                >
                  0°
                </text>

                {/* Vertical hour markers */}
                {[0, 6, 12, 18, 23].map((hour) => (
                  <g key={hour}>
                    <line
                      x1={xForHour(hour)}
                      y1={padT}
                      x2={xForHour(hour)}
                      y2={svgH - padB}
                      stroke="currentColor"
                      strokeOpacity={0.12}
                      strokeDasharray="3 4"
                    />
                    <text
                      x={xForHour(hour)}
                      y={svgH - 8}
                      textAnchor="middle"
                      fontSize="11"
                      fill="currentColor"
                      fillOpacity={0.75}
                    >
                      {String(hour).padStart(2, '0')}
                    </text>
                  </g>
                ))}

                {/* Sun elevation curve */}
                <polyline
                  fill="none"
                  stroke="#d97706"
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={chartPoints}
                />

                {/* Sunrise / sunset horizon markers */}
                {sunriseInRange && result.sunrise && (
                  <circle
                    cx={xForMinutes(result.sunrise.minutes)}
                    cy={yForAlt(ALT_SUNRISE_SUNSET)}
                    r={4}
                    fill="#f59e0b"
                    stroke="#ffffff"
                    strokeWidth={1.25}
                  />
                )}
                {sunsetInRange && result.sunset && (
                  <circle
                    cx={xForMinutes(result.sunset.minutes)}
                    cy={yForAlt(ALT_SUNRISE_SUNSET)}
                    r={4}
                    fill="#ea580c"
                    stroke="#ffffff"
                    strokeWidth={1.25}
                  />
                )}

                {/* Solar noon peak marker */}
                {noonInRange && (
                  <circle
                    cx={xForMinutes(result.solarNoon.minutes)}
                    cy={yForAlt(result.solarNoonAltitude)}
                    r={5}
                    fill="#b45309"
                    stroke="#ffffff"
                    strokeWidth={1.5}
                  />
                )}
              </svg>

              <div
                className="actions"
                style={{ gap: '0.75rem', fontSize: '0.85rem', alignItems: 'center' }}
              >
                <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <span
                    aria-hidden="true"
                    style={{ width: 12, height: 3, background: '#d97706', display: 'inline-block', borderRadius: 2 }}
                  />
                  {ui.legendSunPath}
                </span>
                <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <span
                    aria-hidden="true"
                    style={{ width: 12, height: 10, background: 'rgba(245, 158, 11, 0.35)', display: 'inline-block', borderRadius: 2 }}
                  />
                  {ui.legendGolden}
                </span>
                <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <span
                    aria-hidden="true"
                    style={{ width: 12, height: 10, background: 'rgba(59, 130, 246, 0.35)', display: 'inline-block', borderRadius: 2 }}
                  />
                  {ui.legendBlue}
                </span>
                <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <span
                    aria-hidden="true"
                    style={{ width: 8, height: 8, background: '#b45309', display: 'inline-block', borderRadius: '50%' }}
                  />
                  {ui.legendNoon}
                </span>
              </div>
            </div>

            <div className="stack">
              <h3>{ui.timelineHeading}</h3>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{ui.colPhase}</th>
                      <th scope="col">{ui.colElevation}</th>
                      <th scope="col">{ui.colTime}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {timelineRows.map((row) => (
                      <tr key={row.label}>
                        <th scope="row">{row.label}</th>
                        <td>
                          <code className="output" dir="ltr">
                            {row.angle}
                          </code>
                        </td>
                        <td>
                          <code className="output" dir="ltr">
                            {row.value}
                          </code>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <details>
              <summary>{ui.hourlyToggle}</summary>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{ui.colHour}</th>
                      <th scope="col">{ui.colAltitude}</th>
                      <th scope="col">{ui.colAzimuth}</th>
                      <th scope="col">{ui.colCompass}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.hourly.map((pt) => (
                      <tr key={pt.hour}>
                        <td>
                          <code className="output" dir="ltr">
                            {pt.time}
                          </code>
                        </td>
                        <td>
                          <code className="output" dir="ltr">
                            {num(pt.altitude, 2)}°
                          </code>
                        </td>
                        <td>
                          <code className="output" dir="ltr">
                            {num(pt.azimuth, 1)}°
                          </code>
                        </td>
                        <td>{compassLabel(pt.azimuth, ui)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>

            <div className="actions">
              <Copy common={common} text={summary} />
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
