import { useEffect, useMemo, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  COMMON_TIMEZONES,
  DEFAULT_BATCH_SAMPLE,
  DEFAULT_DATE_INPUT,
  DEFAULT_EPOCH,
  LANDMARK_PRESETS,
  MAX_BATCH_LINES,
  SNIPPET_LANGS,
  UNIT_OPTIONS,
  WORLD_TIMEZONES,
  buildBatchCsv,
  buildBatchJson,
  buildCodeSnippets,
  buildFromWallParts,
  computeRelativeDelta,
  convertBatch,
  convertEpochInput,
  formatInTimeZone,
  groupBigInt,
  pad2,
  parseDateInput,
  resolveSafeTimeZone,
  type ConcreteEpochUnit,
  type EpochConversion,
  type EpochError,
  type EpochUnit,
  type LandmarkId,
  type ModeId,
  type RelativeDelta,
  type SnippetLang,
  type Y2k38Status,
} from './epoch';

type DateInputMethod = 'string' | 'picker';

function interpolate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    key in vars ? String(vars[key]) : `{${key}}`,
  );
}

function getUnitShortLabel(unit: ConcreteEpochUnit, ui: Record<string, string>): string {
  switch (unit) {
    case 's':
      return ui.unitShortS;
    case 'ms':
      return ui.unitShortMs;
    case 'us':
      return ui.unitShortUs;
    default:
      return ui.unitShortNs;
  }
}

function getUnitDescLabel(unit: ConcreteEpochUnit, ui: Record<string, string>): string {
  switch (unit) {
    case 's':
      return ui.unitDescS;
    case 'ms':
      return ui.unitDescMs;
    case 'us':
      return ui.unitDescUs;
    default:
      return ui.unitDescNs;
  }
}

function getUnitOptionLabel(unit: EpochUnit, ui: Record<string, string>): string {
  switch (unit) {
    case 'auto':
      return ui.unitAuto;
    case 's':
      return ui.unitSeconds;
    case 'ms':
      return ui.unitMilliseconds;
    case 'us':
      return ui.unitMicroseconds;
    default:
      return ui.unitNanoseconds;
  }
}

function getLandmarkLabel(id: LandmarkId, ui: Record<string, string>): string {
  switch (id) {
    case 'unixEpoch':
      return ui.presetUnixEpoch;
    case 'billion':
      return ui.presetBillion;
    case 'default1700':
      return ui.presetDefault1700;
    case 'y2k38':
      return ui.presetY2k38;
    case 'y2k':
      return ui.presetY2k;
    default:
      return ui.presetMoonLanding;
  }
}

function getY2k38Label(status: Y2k38Status, ui: Record<string, string>): string {
  switch (status) {
    case 'safe':
      return ui.y2k38Safe;
    case 'at-limit':
      return ui.y2k38AtLimit;
    case 'overflow':
      return ui.y2k38Overflow;
    default:
      return ui.y2k38Underflow;
  }
}

function getWorldTzLabel(tz: string, ui: Record<string, string>): string {
  switch (tz) {
    case 'UTC':
      return ui.tzLabelUtc;
    case 'America/New_York':
      return ui.tzLabelNewYork;
    case 'Europe/London':
      return ui.tzLabelLondon;
    case 'Asia/Ho_Chi_Minh':
      return ui.tzLabelHcm;
    case 'Asia/Tokyo':
      return ui.tzLabelTokyo;
    default:
      return tz;
  }
}

function getWeekdayLabel(weekday: number, ui: Record<string, string>): string {
  const key = `wd${weekday}`;
  return ui[key] ?? String(weekday);
}

function getSnippetLabel(snippet: SnippetLang, ui: Record<string, string>): string {
  switch (snippet) {
    case 'js':
      return ui.snippetJs;
    case 'python':
      return ui.snippetPython;
    case 'go':
      return ui.snippetGo;
    case 'sql':
      return ui.snippetSql;
    default:
      return ui.snippetShell;
  }
}

function formatError(error: EpochError, ui: Record<string, string>): string {
  switch (error.code) {
    case 'empty-input':
      return ui.errEmptyInput;
    case 'input-too-long':
      return ui.errInputTooLong;
    case 'invalid-number':
      return ui.errInvalidNumber;
    case 'fraction-not-allowed':
      return ui.errFractionNotAllowed;
    case 'out-of-range':
      return ui.errOutOfRange;
    case 'invalid-date-format':
      return ui.errInvalidDateFormat;
    case 'invalid-calendar-date':
      return ui.errInvalidCalendarDate;
    case 'invalid-timezone-offset':
      return ui.errInvalidTimezoneOffset;
    case 'empty-batch':
      return ui.errEmptyBatch;
    default:
      return ui.errBatchTooLong;
  }
}

function formatRelative(delta: RelativeDelta, ui: Record<string, string>): string {
  if (delta.direction === 'now') return ui.relNow;
  const isOne = delta.value === 1n;
  let unitLabel = ui.relSecondMany;
  switch (delta.unit) {
    case 'second':
      unitLabel = isOne ? ui.relSecondOne : ui.relSecondMany;
      break;
    case 'minute':
      unitLabel = isOne ? ui.relMinuteOne : ui.relMinuteMany;
      break;
    case 'hour':
      unitLabel = isOne ? ui.relHourOne : ui.relHourMany;
      break;
    case 'day':
      unitLabel = isOne ? ui.relDayOne : ui.relDayMany;
      break;
    case 'month':
      unitLabel = isOne ? ui.relMonthOne : ui.relMonthMany;
      break;
    default:
      unitLabel = isOne ? ui.relYearOne : ui.relYearMany;
  }
  const tpl = delta.direction === 'past' ? ui.relPast : ui.relFuture;
  return interpolate(tpl, { value: groupBigInt(delta.value), unit: unitLabel });
}

function formatIsoWeek(conv: EpochConversion): string {
  return `${conv.isoWeek.weekYear.toString()}-W${pad2(conv.isoWeek.week)}`;
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<ModeId>('epoch-to-date');

  // Live ticker state (populated in useEffect to stay hydration-safe)
  const [tickerMs, setTickerMs] = useState<number | null>(null);
  const [tickerPaused, setTickerPaused] = useState(false);

  // Environment timezone
  const [localTimeZone, setLocalTimeZone] = useState('UTC');

  // Mode 1: Epoch -> Date
  const [epochInput, setEpochInput] = useState(DEFAULT_EPOCH);
  const [unitOverride, setUnitOverride] = useState<EpochUnit>('auto');

  // Mode 2: Date -> Epoch
  const [dateMethod, setDateMethod] = useState<DateInputMethod>('string');
  const [dateStringInput, setDateStringInput] = useState(DEFAULT_DATE_INPUT);
  const [pickerDate, setPickerDate] = useState('2023-11-14');
  const [pickerTime, setPickerTime] = useState('22:13:20');
  const [dateTimeZone, setDateTimeZone] = useState('UTC');
  const [snippetLang, setSnippetLang] = useState<SnippetLang>('js');

  // Mode 3: Batch
  const [batchInput, setBatchInput] = useState(DEFAULT_BATCH_SAMPLE);
  const [batchUnit, setBatchUnit] = useState<EpochUnit>('auto');
  const [batchTimeZone, setBatchTimeZone] = useState('UTC');

  useEffect(() => {
    const detected = resolveSafeTimeZone('local');
    setLocalTimeZone(detected);
    setTickerMs(Date.now());
  }, []);

  useEffect(() => {
    if (tickerPaused) return;
    const id = setInterval(() => {
      setTickerMs(Date.now());
    }, 250);
    return () => clearInterval(id);
  }, [tickerPaused]);

  const timezoneOptions = useMemo(() => {
    const list: string[] = [...COMMON_TIMEZONES];
    if (localTimeZone && !list.includes(localTimeZone)) {
      list.splice(1, 0, localTimeZone);
    }
    return list;
  }, [localTimeZone]);

  const epochResult = useMemo(
    () => convertEpochInput(epochInput, unitOverride),
    [epochInput, unitOverride],
  );

  const dateResult = useMemo(() => {
    if (dateMethod === 'string') {
      return parseDateInput(dateStringInput, dateTimeZone);
    }
    return buildFromWallParts(pickerDate, pickerTime, dateTimeZone);
  }, [dateMethod, dateStringInput, pickerDate, pickerTime, dateTimeZone]);

  const batchResult = useMemo(
    () => convertBatch(batchInput, batchUnit, batchTimeZone),
    [batchInput, batchUnit, batchTimeZone],
  );

  const activeSingleResult = mode === 'date-to-epoch' ? dateResult : epochResult;
  const activeConversion = activeSingleResult.ok ? activeSingleResult.value : null;

  const localDisplay = useMemo(() => {
    if (!activeConversion) return null;
    return formatInTimeZone(activeConversion.milliseconds, localTimeZone);
  }, [activeConversion, localTimeZone]);

  const worldClocks = useMemo(() => {
    if (!activeConversion) return [];
    return WORLD_TIMEZONES.map((tz) => ({
      tz,
      label: getWorldTzLabel(tz, ui),
      info: formatInTimeZone(activeConversion.milliseconds, tz),
    }));
  }, [activeConversion, ui]);

  const relativeText = useMemo(() => {
    if (!activeConversion || tickerMs === null) return ui.statNone;
    const nowSeconds = BigInt(Math.floor(tickerMs / 1000));
    return formatRelative(computeRelativeDelta(activeConversion.seconds, nowSeconds), ui);
  }, [activeConversion, tickerMs, ui]);

  const snippets = useMemo(() => {
    if (!dateResult.ok) return null;
    return buildCodeSnippets(
      dateResult.value.seconds,
      dateResult.value.milliseconds,
      dateResult.value.isoUtc,
    );
  }, [dateResult]);

  const csvText = useMemo(() => {
    if (!batchResult.ok) return '';
    return buildBatchCsv(batchResult.rows, [
      ui.csvIndex,
      ui.csvInput,
      ui.csvKind,
      ui.csvStatus,
      ui.csvUnit,
      ui.csvSeconds,
      ui.csvMilliseconds,
      ui.csvIsoUtc,
      ui.csvTimeZoneValue,
      ui.csvY2k38,
    ]);
  }, [batchResult, ui]);

  const jsonText = useMemo(() => {
    if (!batchResult.ok) return '';
    return buildBatchJson(batchResult.rows);
  }, [batchResult]);

  const tickerSecStr = tickerMs !== null ? String(Math.floor(tickerMs / 1000)) : '';
  const tickerMsStr = tickerMs !== null ? String(tickerMs) : '';

  const handleUseCurrent = () => {
    const nowSec = String(Math.floor((tickerMs ?? Date.now()) / 1000));
    setMode('epoch-to-date');
    setEpochInput(nowSec);
    setUnitOverride('auto');
  };

  return (
    <div className="stack">
      <div className="panel stack">
        <div className="row">
          <h2>{ui.tickerHeading}</h2>
          <span className="meta">
            {tickerPaused ? ui.tickerStatusPaused : ui.tickerStatusLive}
          </span>
        </div>
        <div className="pair">
          <div className="stat">
            <span>{ui.tickerSeconds}</span>
            <strong dir="ltr">{tickerSecStr || ui.statNone}</strong>
          </div>
          <div className="stat">
            <span>{ui.tickerMilliseconds}</span>
            <strong dir="ltr">{tickerMsStr || ui.statNone}</strong>
          </div>
        </div>
        <div className="actions">
          <button
            type="button"
            className="btn"
            onClick={() => setTickerPaused((prev) => !prev)}
          >
            {tickerPaused ? ui.tickerResume : ui.tickerPause}
          </button>
          <Copy common={common} text={tickerSecStr}>
            {ui.tickerCopySec}
          </Copy>
          <Copy common={common} text={tickerMsStr}>
            {ui.tickerCopyMs}
          </Copy>
          <button type="button" className="btn primary" onClick={handleUseCurrent}>
            {ui.tickerUseCurrent}
          </button>
        </div>
      </div>

      <div className="stack">
        <span className="meta">{ui.modeHeading}</span>
        <div className="actions" role="tablist" aria-label={ui.modeHeading}>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'epoch-to-date'}
            className={mode === 'epoch-to-date' ? 'btn primary' : 'btn'}
            onClick={() => setMode('epoch-to-date')}
          >
            {ui.modeEpochToDate}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'date-to-epoch'}
            className={mode === 'date-to-epoch' ? 'btn primary' : 'btn'}
            onClick={() => setMode('date-to-epoch')}
          >
            {ui.modeDateToEpoch}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'batch'}
            className={mode === 'batch' ? 'btn primary' : 'btn'}
            onClick={() => setMode('batch')}
          >
            {ui.modeBatch}
          </button>
        </div>
      </div>

      {mode === 'batch' ? (
        <div className="split">
          <div className="stack">
            <h2>{ui.batchInputHeading}</h2>
            <label>
              {ui.batchInputLabel}
              <textarea
                rows={12}
                dir="ltr"
                spellCheck={false}
                placeholder={ui.batchInputPlaceholder}
                value={batchInput}
                onChange={(e) => setBatchInput(e.target.value)}
              />
            </label>
            <div className="pair">
              <label>
                {ui.unitLabel}
                <select
                  value={batchUnit}
                  onChange={(e) => setBatchUnit(e.target.value as EpochUnit)}
                >
                  {UNIT_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {getUnitOptionLabel(opt, ui)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {ui.timeZoneLabel}
                <select
                  value={batchTimeZone}
                  onChange={(e) => setBatchTimeZone(resolveSafeTimeZone(e.target.value))}
                >
                  {timezoneOptions.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz === localTimeZone && tz !== 'UTC'
                        ? interpolate(ui.tzLocal, { tz })
                        : tz}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="actions">
              <button
                type="button"
                className="btn"
                onClick={() => setBatchInput(DEFAULT_BATCH_SAMPLE)}
              >
                {ui.batchLoadSample}
              </button>
              <button type="button" className="btn" onClick={() => setBatchInput('')}>
                {ui.batchClear}
              </button>
            </div>
          </div>

          <div className="panel stack" aria-live="polite">
            <h2>{ui.outputHeading}</h2>
            <div className="pair">
              <div className="stat">
                <span>{ui.statBatchValid}</span>
                <strong>
                  {batchResult.ok ? formatNumber(lang, batchResult.validCount) : ui.statNone}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statBatchErrors}</span>
                <strong>
                  {batchResult.ok ? formatNumber(lang, batchResult.errorCount) : ui.statNone}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statBatchTotal}</span>
                <strong>
                  {batchResult.ok ? formatNumber(lang, batchResult.rows.length) : ui.statNone}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statBatchTz}</span>
                <strong dir="ltr">{batchTimeZone}</strong>
              </div>
            </div>

            {!batchResult.ok ? (
              <p role="alert">{formatError(batchResult.error, ui)}</p>
            ) : (
              <>
                {batchResult.truncated && (
                  <p role="alert">
                    {interpolate(ui.batchTruncatedWarning, {
                      total: formatNumber(lang, batchResult.totalLines),
                      limit: formatNumber(lang, MAX_BATCH_LINES),
                    })}
                  </p>
                )}
                <div className="actions">
                  <Copy common={common} text={csvText}>
                    {ui.copyCsv}
                  </Copy>
                  <Copy common={common} text={jsonText}>
                    {ui.copyJson}
                  </Copy>
                  <Download
                    common={common}
                    text={csvText}
                    name="unix-timestamps.csv"
                    type="text/csv"
                  />
                  <Download
                    common={common}
                    text={jsonText}
                    name="unix-timestamps.json"
                    type="application/json"
                  />
                </div>
                <h3>
                  {interpolate(ui.batchTableHeading, {
                    count: formatNumber(lang, batchResult.rows.length),
                  })}
                </h3>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colIndex}</th>
                        <th>{ui.colInput}</th>
                        <th>{ui.colKind}</th>
                        <th>{ui.colSeconds}</th>
                        <th>{ui.colIsoUtc}</th>
                        <th>{ui.colTzTime}</th>
                        <th>{ui.colStatus}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {batchResult.rows.map((row) => (
                        <tr key={row.index}>
                          <td>{formatNumber(lang, row.index)}</td>
                          <td dir="ltr">{row.input}</td>
                          <td>{row.kind === 'epoch' ? ui.kindEpoch : ui.kindDate}</td>
                          <td dir="ltr">{row.ok ? row.seconds : ui.statNone}</td>
                          <td dir="ltr">{row.ok ? row.isoUtc : ui.statNone}</td>
                          <td dir="ltr">{row.ok ? row.localFormatted : ui.statNone}</td>
                          <td>
                            {row.ok && row.y2k38Status
                              ? getY2k38Label(row.y2k38Status, ui)
                              : row.error
                                ? formatError(row.error, ui)
                                : ui.statNone}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            <p className="meta">{ui.privacyNote}</p>
          </div>
        </div>
      ) : (
        <div className="split">
          <div className="stack">
            {mode === 'epoch-to-date' ? (
              <>
                <h2>{ui.epochInputHeading}</h2>
                <label>
                  {ui.epochInputLabel}
                  <input
                    type="text"
                    dir="ltr"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={ui.epochInputPlaceholder}
                    value={epochInput}
                    onChange={(e) => setEpochInput(e.target.value)}
                  />
                </label>
                <label>
                  {ui.unitLabel}
                  <select
                    value={unitOverride}
                    onChange={(e) => setUnitOverride(e.target.value as EpochUnit)}
                  >
                    {UNIT_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {getUnitOptionLabel(opt, ui)}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="stack">
                  <span className="meta">{ui.presetsLabel}</span>
                  <div className="actions">
                    {LANDMARK_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        className={epochInput.trim() === preset.epoch ? 'btn primary' : 'btn'}
                        onClick={() => {
                          setEpochInput(preset.epoch);
                          setUnitOverride('auto');
                        }}
                      >
                        {getLandmarkLabel(preset.id, ui)}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <>
                <h2>{ui.dateInputHeading}</h2>
                <div className="actions" aria-label={ui.dateInputMethodLabel}>
                  <button
                    type="button"
                    className={dateMethod === 'string' ? 'btn primary' : 'btn'}
                    onClick={() => setDateMethod('string')}
                  >
                    {ui.dateMethodString}
                  </button>
                  <button
                    type="button"
                    className={dateMethod === 'picker' ? 'btn primary' : 'btn'}
                    onClick={() => setDateMethod('picker')}
                  >
                    {ui.dateMethodPicker}
                  </button>
                </div>

                {dateMethod === 'string' ? (
                  <label>
                    {ui.dateStringLabel}
                    <input
                      type="text"
                      dir="ltr"
                      autoComplete="off"
                      spellCheck={false}
                      placeholder={ui.dateStringPlaceholder}
                      value={dateStringInput}
                      onChange={(e) => setDateStringInput(e.target.value)}
                    />
                  </label>
                ) : (
                  <div className="pair">
                    <label>
                      {ui.datePickerDateLabel}
                      <input
                        type="date"
                        dir="ltr"
                        value={pickerDate}
                        onChange={(e) => setPickerDate(e.target.value)}
                      />
                    </label>
                    <label>
                      {ui.datePickerTimeLabel}
                      <input
                        type="time"
                        dir="ltr"
                        step={1}
                        value={pickerTime}
                        onChange={(e) => setPickerTime(e.target.value)}
                      />
                    </label>
                  </div>
                )}

                <label>
                  {ui.timeZoneLabel}
                  <select
                    value={dateTimeZone}
                    onChange={(e) => setDateTimeZone(resolveSafeTimeZone(e.target.value))}
                  >
                    {timezoneOptions.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz === localTimeZone && tz !== 'UTC'
                          ? interpolate(ui.tzLocal, { tz })
                          : tz}
                      </option>
                    ))}
                  </select>
                </label>

                {snippets && (
                  <div className="panel stack">
                    <h3>{ui.snippetsHeading}</h3>
                    <div className="actions" role="tablist" aria-label={ui.snippetsHeading}>
                      {SNIPPET_LANGS.map((sl) => (
                        <button
                          key={sl}
                          type="button"
                          role="tab"
                          aria-selected={snippetLang === sl}
                          className={snippetLang === sl ? 'btn primary' : 'btn'}
                          onClick={() => setSnippetLang(sl)}
                        >
                          {getSnippetLabel(sl, ui)}
                        </button>
                      ))}
                    </div>
                    <pre className="output" dir="ltr">
                      <code>{snippets[snippetLang]}</code>
                    </pre>
                    <div className="actions">
                      <Copy common={common} text={snippets[snippetLang]}>
                        {ui.copySnippet}
                      </Copy>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="panel stack" aria-live="polite">
            <h2>{ui.outputHeading}</h2>

            <div className="pair">
              <div className="stat">
                <span>{ui.statDetectedUnit}</span>
                <strong>
                  {activeConversion
                    ? getUnitDescLabel(activeConversion.effectiveUnit, ui)
                    : ui.statNone}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statIsoUtc}</span>
                <strong dir="ltr">
                  {activeConversion ? activeConversion.isoUtc : ui.statNone}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statWeekDay}</span>
                <strong dir="ltr">
                  {activeConversion
                    ? `${formatIsoWeek(activeConversion)} · D${activeConversion.dayOfYear}`
                    : ui.statNone}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statY2k38}</span>
                <strong>
                  {activeConversion
                    ? getY2k38Label(activeConversion.y2k38Status, ui)
                    : ui.statNone}
                </strong>
              </div>
            </div>

            {!activeSingleResult.ok ? (
              <p role="alert">{formatError(activeSingleResult.error, ui)}</p>
            ) : (
              activeConversion && (
                <>
                  <div className="actions">
                    <Copy common={common} text={activeConversion.isoUtc}>
                      {ui.copyIso}
                    </Copy>
                    <Copy common={common} text={activeConversion.seconds.toString()}>
                      {ui.copySeconds}
                    </Copy>
                  </div>

                  {!activeConversion.inJsDateRange && (
                    <p role="alert">{ui.metaBigIntWarning}</p>
                  )}

                  <div className="stack">
                    <h3>{ui.formatsHeading}</h3>
                    <div className="table-scroll">
                      <table>
                        <tbody>
                          <tr>
                            <th>{ui.fmtIsoUtc}</th>
                            <td dir="ltr">
                              <code className="output" dir="ltr">
                                {activeConversion.isoUtc}
                              </code>
                            </td>
                          </tr>
                          {activeConversion.subSecondNs % 1000000 !== 0 && (
                            <tr>
                              <th>{ui.fmtIsoUtcNs}</th>
                              <td dir="ltr">
                                <code className="output" dir="ltr">
                                  {activeConversion.isoUtcFullNs}
                                </code>
                              </td>
                            </tr>
                          )}
                          <tr>
                            <th>{interpolate(ui.fmtLocal, { tz: localTimeZone })}</th>
                            <td dir="ltr">
                              {localDisplay && localDisplay.valid
                                ? `${localDisplay.formatted} (${localDisplay.offset})`
                                : ui.statNone}
                            </td>
                          </tr>
                          <tr>
                            <th>{ui.fmtRfc2822}</th>
                            <td dir="ltr">{activeConversion.rfc2822Utc}</td>
                          </tr>
                          <tr>
                            <th>{ui.fmtSql}</th>
                            <td dir="ltr">{activeConversion.sqlUtc}</td>
                          </tr>
                          <tr>
                            <th>{ui.fmtEpochS}</th>
                            <td dir="ltr">{activeConversion.seconds.toString()}</td>
                          </tr>
                          <tr>
                            <th>{ui.fmtEpochMs}</th>
                            <td dir="ltr">{activeConversion.milliseconds.toString()}</td>
                          </tr>
                          <tr>
                            <th>{ui.fmtEpochUs}</th>
                            <td dir="ltr">{activeConversion.microseconds.toString()}</td>
                          </tr>
                          <tr>
                            <th>{ui.fmtEpochNs}</th>
                            <td dir="ltr">{activeConversion.nanoseconds.toString()}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="stack">
                    <h3>{ui.metadataHeading}</h3>
                    <div className="table-scroll">
                      <table>
                        <tbody>
                          <tr>
                            <th>{ui.metaDayOfYear}</th>
                            <td dir="ltr">{formatNumber(lang, activeConversion.dayOfYear)}</td>
                          </tr>
                          <tr>
                            <th>{ui.metaIsoWeek}</th>
                            <td dir="ltr">{formatIsoWeek(activeConversion)}</td>
                          </tr>
                          <tr>
                            <th>{ui.metaLeapYear}</th>
                            <td>{activeConversion.isLeapYear ? ui.metaYes : ui.metaNo}</td>
                          </tr>
                          <tr>
                            <th>{ui.metaRelative}</th>
                            <td>{relativeText}</td>
                          </tr>
                          <tr>
                            <th>{ui.metaInt32}</th>
                            <td>{getY2k38Label(activeConversion.y2k38Status, ui)}</td>
                          </tr>
                          <tr>
                            <th>{ui.metaUint32}</th>
                            <td>{activeConversion.fitsUint32 ? ui.metaFits : ui.metaExceeds}</td>
                          </tr>
                          <tr>
                            <th>{ui.metaPrecision}</th>
                            <td>
                              {activeConversion.inSafeIntegerMs ? ui.metaFits : ui.metaExceeds}
                            </td>
                          </tr>
                          <tr>
                            <th>{ui.statDetectedUnit}</th>
                            <td>
                              {getUnitShortLabel(activeConversion.detectedUnit, ui)} →{' '}
                              {getUnitShortLabel(activeConversion.effectiveUnit, ui)}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                    <p className="meta">{ui.metaSafeIntNote}</p>
                  </div>

                  {worldClocks.length > 0 && activeConversion.inJsDateRange && (
                    <div className="stack">
                      <h3>{ui.worldClocksHeading}</h3>
                      <div className="table-scroll">
                        <table>
                          <thead>
                            <tr>
                              <th>{ui.colTimezone}</th>
                              <th>{ui.colLocalTime}</th>
                              <th>{ui.colOffset}</th>
                              <th>{ui.colWeekday}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {worldClocks.map((row) => (
                              <tr key={row.tz}>
                                <td>{row.label}</td>
                                <td dir="ltr">{row.info.valid ? row.info.formatted : ui.statNone}</td>
                                <td dir="ltr">{row.info.valid ? row.info.offset : ui.statNone}</td>
                                <td>
                                  {row.info.valid
                                    ? getWeekdayLabel(row.info.weekday, ui)
                                    : ui.statNone}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </>
              )
            )}

            <p className="meta">{ui.privacyNote}</p>
          </div>
        </div>
      )}
    </div>
  );
}
