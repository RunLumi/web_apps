import { useEffect, useMemo, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  ALLOWED_RUN_COUNTS,
  COMMON_TIMEZONES,
  DEFAULT_EXPRESSION,
  FIELD_ORDER,
  PRESETS,
  buildRunsCsv,
  computeCronSchedule,
  decomposeDuration,
  extractFieldTokens,
  formatDateTimeInputValue,
  formatWallDateTime,
  pad2,
  resolveSafeTimeZone,
  updateFieldToken,
  type CronError,
  type CronFieldName,
  type DurationParts,
  type FieldDescription,
  type FieldSegmentDescription,
  type ParsedCron,
  type PresetId,
  type RunCount,
} from './cron';

const INITIAL_REF_INPUT = '2026-01-02T08:00';

type QuickOption = { value: string; labelKey: string };

const FIELD_QUICK_OPTIONS: Readonly<Record<CronFieldName, readonly QuickOption[]>> = {
  minute: [
    { value: '*', labelKey: 'optEvery' },
    { value: '0', labelKey: 'optMin0' },
    { value: '30', labelKey: 'optMin30' },
    { value: '*/5', labelKey: 'optEvery5' },
    { value: '*/15', labelKey: 'optEvery15' },
  ],
  hour: [
    { value: '*', labelKey: 'optEvery' },
    { value: '0', labelKey: 'optHour0' },
    { value: '9', labelKey: 'optHour9' },
    { value: '12', labelKey: 'optHour12' },
    { value: '18', labelKey: 'optHour18' },
    { value: '*/6', labelKey: 'optEvery6h' },
  ],
  dom: [
    { value: '*', labelKey: 'optEvery' },
    { value: '1', labelKey: 'optDom1' },
    { value: '15', labelKey: 'optDom15' },
    { value: '31', labelKey: 'optDomLast' },
    { value: '*/2', labelKey: 'optEvery2' },
  ],
  month: [
    { value: '*', labelKey: 'optEvery' },
    { value: '1', labelKey: 'optMonth1' },
    { value: '*/3', labelKey: 'optMonthQuarter' },
  ],
  dow: [
    { value: '*', labelKey: 'optEvery' },
    { value: '1-5', labelKey: 'optDowWeekdays' },
    { value: '0,6', labelKey: 'optDowWeekend' },
    { value: '0', labelKey: 'optDowSun' },
    { value: '1', labelKey: 'optDowMon' },
  ],
};

function interpolate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    key in vars ? String(vars[key]) : `{${key}}`,
  );
}

function getWeekdayLabel(weekday: number, ui: Record<string, string>): string {
  const key = `wd${weekday}`;
  return ui[key] ?? String(weekday);
}

function getMonthLabel(month: number, ui: Record<string, string>): string {
  const key = `mo${month}`;
  return ui[key] ?? String(month);
}

function getFieldLabel(field: CronFieldName, ui: Record<string, string>): string {
  switch (field) {
    case 'minute':
      return ui.fieldMinute;
    case 'hour':
      return ui.fieldHour;
    case 'dom':
      return ui.fieldDom;
    case 'month':
      return ui.fieldMonth;
    default:
      return ui.fieldDow;
  }
}

function getFieldRangeLabel(field: CronFieldName, ui: Record<string, string>): string {
  switch (field) {
    case 'minute':
      return ui.rangeMinute;
    case 'hour':
      return ui.rangeHour;
    case 'dom':
      return ui.rangeDom;
    case 'month':
      return ui.rangeMonth;
    default:
      return ui.rangeDow;
  }
}

function getPresetLabel(id: PresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'everyMinute':
      return ui.presetEveryMinute;
    case 'every5Min':
      return ui.presetEvery5Min;
    case 'hourly':
      return ui.presetHourly;
    case 'dailyMidnight':
      return ui.presetDailyMidnight;
    case 'weekdays9am':
      return ui.presetWeekdays9am;
    case 'weeklySun3am':
      return ui.presetWeeklySun3am;
    case 'monthlyFirst':
      return ui.presetMonthlyFirst;
    case 'quarterly':
      return ui.presetQuarterly;
    default:
      return ui.presetYearly;
  }
}

function joinList(items: string[], ui: Record<string, string>): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]}${ui.expListLast}${items[1]}`;
  return `${items.slice(0, -1).join(ui.expListJoin)}${ui.expListLast}${items[items.length - 1]}`;
}

function formatSegmentValue(field: CronFieldName, value: number, ui: Record<string, string>): string {
  if (field === 'dow') return getWeekdayLabel(value, ui);
  if (field === 'month') return getMonthLabel(value, ui);
  if (field === 'minute' || field === 'hour') return pad2(value);
  return String(value);
}

function describeSegment(
  field: CronFieldName,
  seg: FieldSegmentDescription,
  ui: Record<string, string>,
): string {
  if (field === 'minute') {
    switch (seg.kind) {
      case 'any':
        return ui.expMinuteAny;
      case 'single':
        return interpolate(ui.expMinuteSingle, { value: pad2(seg.value) });
      case 'range':
        return interpolate(ui.expMinuteRange, { start: pad2(seg.start), end: pad2(seg.end) });
      case 'everyStep':
        return interpolate(ui.expMinuteEveryStep, { step: seg.step });
      case 'rangeStep':
        return interpolate(ui.expMinuteRangeStep, {
          start: pad2(seg.start),
          end: pad2(seg.end),
          step: seg.step,
        });
      default:
        return interpolate(ui.expMinuteFromStep, { start: pad2(seg.start), step: seg.step });
    }
  }

  if (field === 'hour') {
    switch (seg.kind) {
      case 'any':
        return ui.expHourAny;
      case 'single':
        return interpolate(ui.expHourSingle, { value: pad2(seg.value) });
      case 'range':
        return interpolate(ui.expHourRange, { start: pad2(seg.start), end: pad2(seg.end) });
      case 'everyStep':
        return interpolate(ui.expHourEveryStep, { step: seg.step });
      case 'rangeStep':
        return interpolate(ui.expHourRangeStep, {
          start: pad2(seg.start),
          end: pad2(seg.end),
          step: seg.step,
        });
      default:
        return interpolate(ui.expHourFromStep, { start: pad2(seg.start), step: seg.step });
    }
  }

  switch (seg.kind) {
    case 'any':
      return ui.expOnEveryDay;
    case 'single':
      return interpolate(ui.expGenericSingle, { value: formatSegmentValue(field, seg.value, ui) });
    case 'range':
      return interpolate(ui.expGenericRange, {
        start: formatSegmentValue(field, seg.start, ui),
        end: formatSegmentValue(field, seg.end, ui),
      });
    case 'everyStep':
      if (field === 'dom') return interpolate(ui.expDomEveryStep, { step: seg.step });
      if (field === 'month') return interpolate(ui.expMonthEveryStep, { step: seg.step });
      if (field === 'dow') return interpolate(ui.expDowEveryStep, { step: seg.step });
      return interpolate(ui.expGenericEveryStep, { step: seg.step });
    case 'rangeStep':
      return interpolate(ui.expGenericRangeStep, {
        start: formatSegmentValue(field, seg.start, ui),
        end: formatSegmentValue(field, seg.end, ui),
        step: seg.step,
      });
    default:
      return interpolate(ui.expGenericFromStep, {
        start: formatSegmentValue(field, seg.start, ui),
        step: seg.step,
      });
  }
}

function describeField(
  field: CronFieldName,
  desc: FieldDescription,
  ui: Record<string, string>,
): string {
  if (desc.kind === 'list') {
    return joinList(
      desc.items.map((item) => describeSegment(field, item, ui)),
      ui,
    );
  }
  return describeSegment(field, desc, ui);
}

function buildHumanExplanation(cron: ParsedCron, ui: Record<string, string>): string {
  const { minute, hour, dom, month, dow } = cron.fields;

  let timeClause: string;
  if (minute.isWildcard && hour.isWildcard) {
    timeClause = ui.expEveryMinute.replace(/\.$/, '');
  } else if (minute.description.kind === 'everyStep' && hour.isWildcard) {
    timeClause = interpolate(ui.expEveryNMinutes, { step: minute.description.step }).replace(
      /\.$/,
      '',
    );
  } else if (minute.description.kind === 'everyStep' && !hour.isWildcard) {
    timeClause = interpolate(ui.expEveryNMinutesHours, {
      step: minute.description.step,
      hours: describeField('hour', hour.description, ui),
    }).replace(/\.$/, '');
  } else if (hour.isWildcard && !minute.isWildcard) {
    const minStr =
      minute.description.kind === 'single'
        ? pad2(minute.description.value)
        : describeField('minute', minute.description, ui);
    timeClause = interpolate(ui.expAtMinutePastEveryHour, { minute: minStr }).replace(/\.$/, '');
  } else if (minute.values.length * hour.values.length <= 6 && !hour.isWildcard) {
    const times: string[] = [];
    for (const h of hour.values) {
      for (const m of minute.values) {
        times.push(`${pad2(h)}:${pad2(m)}`);
      }
    }
    timeClause = interpolate(ui.expAtTime, { time: joinList(times, ui) });
  } else {
    timeClause = interpolate(ui.expGeneralTime, {
      minute: describeField('minute', minute.description, ui),
      hour: describeField('hour', hour.description, ui),
    });
  }

  const domText = describeField('dom', dom.description, ui);
  const dowText = describeField('dow', dow.description, ui);
  const monthText =
    month.description.kind === 'everyStep'
      ? interpolate(ui.expMonthClauseEveryStep, { step: month.description.step })
      : interpolate(ui.expInMonth, { month: describeField('month', month.description, ui) });

  const hasDom = !dom.isWildcard;
  const hasDow = !dow.isWildcard;
  const hasMonth = !month.isWildcard;

  if (!hasDom && !hasDow && !hasMonth) {
    if (minute.isWildcard && hour.isWildcard) return ui.expEveryMinute;
    if (minute.description.kind === 'everyStep' && hour.isWildcard) {
      return interpolate(ui.expEveryNMinutes, { step: minute.description.step });
    }
    if (hour.isWildcard) {
      const minStr =
        minute.description.kind === 'single'
          ? pad2(minute.description.value)
          : describeField('minute', minute.description, ui);
      return interpolate(ui.expAtMinutePastEveryHour, { minute: minStr });
    }
    return interpolate(ui.expTimeClauseDate, { time: timeClause, date: ui.expOnEveryDay });
  }

  let dateClause = '';
  if (hasDom && hasDow) {
    dateClause = interpolate(ui.expOnDomOrDow, { dom: domText, dow: dowText });
  } else if (hasDom) {
    dateClause =
      dom.description.kind === 'everyStep'
        ? domText
        : interpolate(ui.expOnDom, { dom: domText });
  } else if (hasDow) {
    dateClause =
      dow.description.kind === 'everyStep'
        ? dowText
        : interpolate(ui.expOnDow, { dow: dowText });
  }

  if (dateClause && hasMonth) {
    return interpolate(ui.expTimeClauseDateMonth, {
      time: timeClause,
      date: dateClause,
      month: monthText,
    });
  }
  if (dateClause) {
    return interpolate(ui.expTimeClauseDate, { time: timeClause, date: dateClause });
  }
  return interpolate(ui.expTimeClauseEveryDayMonth, { time: timeClause, month: monthText });
}

function formatError(error: CronError, ui: Record<string, string>): string {
  switch (error.code) {
    case 'empty-expression':
      return ui.errEmpty;
    case 'expression-too-long':
      return ui.errTooLong;
    case 'unknown-macro':
      return interpolate(ui.errUnknownMacro, { macro: error.macro });
    case 'wrong-field-count':
      return interpolate(ui.errWrongFieldCount, { count: error.count });
    case 'invalid-reference-date':
      return ui.errInvalidRefDate;
    default: {
      let reason = ui.errReasonInvalidSyntax;
      switch (error.reason) {
        case 'empty-segment':
          reason = ui.errReasonEmptySegment;
          break;
        case 'invalid-value':
          reason = ui.errReasonInvalidValue;
          break;
        case 'out-of-range':
          reason = ui.errReasonOutOfRange;
          break;
        case 'reversed-range':
          reason = ui.errReasonReversedRange;
          break;
        case 'invalid-step':
          reason = ui.errReasonInvalidStep;
          break;
        default:
          reason = ui.errReasonInvalidSyntax;
      }
      return interpolate(ui.errInvalidField, {
        field: getFieldLabel(error.field, ui),
        raw: error.raw,
        reason,
      });
    }
  }
}

function formatDuration(parts: DurationParts, ui: Record<string, string>): string {
  const chunks: string[] = [];
  if (parts.days > 0) chunks.push(`${parts.days}${ui.unitDay}`);
  if (parts.hours > 0) chunks.push(`${parts.hours}${ui.unitHour}`);
  if (parts.minutes > 0) chunks.push(`${parts.minutes}${ui.unitMinute}`);
  if (chunks.length === 0) return ui.unitLessThanMin;
  return `+${chunks.join(' ')}`;
}

export default function App({ lang, ui, common }: AppProps) {
  const [expression, setExpression] = useState(DEFAULT_EXPRESSION);
  const [timeZone, setTimeZone] = useState('UTC');
  const [localTimeZone, setLocalTimeZone] = useState('UTC');
  const [referenceDate, setReferenceDate] = useState(INITIAL_REF_INPUT);
  const [runCount, setRunCount] = useState<RunCount>(10);

  useEffect(() => {
    const detected = resolveSafeTimeZone('local');
    setLocalTimeZone(detected);
    setReferenceDate(formatDateTimeInputValue(Date.now(), 'UTC'));
  }, []);

  const timezoneOptions = useMemo(() => {
    const list: string[] = [...COMMON_TIMEZONES];
    if (localTimeZone && !list.includes(localTimeZone)) {
      list.splice(1, 0, localTimeZone);
    }
    return list;
  }, [localTimeZone]);

  const schedule = useMemo(
    () =>
      computeCronSchedule(expression, {
        referenceDate,
        timeZone,
        count: runCount,
      }),
    [expression, referenceDate, timeZone, runCount],
  );

  const fieldTokens = useMemo(() => extractFieldTokens(expression), [expression]);

  const explanation = useMemo(() => {
    if (!schedule.ok) return '';
    return buildHumanExplanation(schedule.cron, ui);
  }, [schedule, ui]);

  const weekdayLabels = useMemo(
    () => [0, 1, 2, 3, 4, 5, 6].map((d) => getWeekdayLabel(d, ui)),
    [ui],
  );

  const summaryText = useMemo(() => {
    if (!schedule.ok) return '';
    const lines = [
      ui.summaryHeader,
      `${ui.summaryExpression}: ${schedule.cron.raw}`,
    ];
    if (schedule.cron.macro) {
      lines.push(`${ui.summaryNormalized}: ${schedule.cron.normalized}`);
    }
    lines.push(`${ui.summaryExplanation}: ${explanation}`);
    lines.push(`${ui.summaryTimeZone}: ${schedule.timeZone}`);
    lines.push(`${ui.statRunsIn7Days}: ${formatNumber(lang, schedule.runsIn7Days)}`);
    if (schedule.runs.length > 0) {
      lines.push('', `${ui.summaryNextRuns}:`);
      for (const run of schedule.runs) {
        lines.push(
          `${run.index}. ${formatWallDateTime(run.wall)} (${getWeekdayLabel(run.wall.weekday, ui)}) · ${run.iso} · ${formatDuration(decomposeDuration(run.deltaMs), ui)}`,
        );
      }
    }
    return lines.join('\n');
  }, [schedule, explanation, lang, ui]);

  const csvText = useMemo(() => {
    if (!schedule.ok || schedule.runs.length === 0) return '';
    return buildRunsCsv(
      schedule.runs,
      schedule.timeZone,
      weekdayLabels,
      [
        ui.csvIndex,
        ui.csvIso,
        ui.csvLocal,
        ui.csvWeekday,
        ui.csvDeltaSeconds,
        ui.csvDeltaHuman,
      ],
      (parts) => formatDuration(parts, ui),
    );
  }, [schedule, weekdayLabels, ui]);

  const handleTimeZoneChange = (nextTz: string) => {
    const safeNext = resolveSafeTimeZone(nextTz);
    if (schedule.ok) {
      setReferenceDate(formatDateTimeInputValue(schedule.referenceTimestamp, safeNext));
    }
    setTimeZone(safeNext);
  };

  const handleSetNow = () => {
    setReferenceDate(formatDateTimeInputValue(Date.now(), timeZone));
  };

  const statusText = !schedule.ok
    ? ui.statusInvalid
    : schedule.unreachable && schedule.runs.length === 0
      ? ui.statusUnreachable
      : ui.statusValid;

  const firstRun = schedule.ok && schedule.runs.length > 0 ? schedule.runs[0] : null;

  return (
    <div className="split">
      <div className="stack">
        <div className="row">
          <h2>{ui.inputHeading}</h2>
        </div>

        <label>
          {ui.expressionLabel}
          <input
            type="text"
            dir="ltr"
            autoComplete="off"
            spellCheck={false}
            placeholder={ui.expressionPlaceholder}
            value={expression}
            onChange={(e) => setExpression(e.target.value)}
          />
        </label>

        <div className="stack">
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions">
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={expression.trim() === preset.expression ? 'btn primary' : 'btn'}
                onClick={() => setExpression(preset.expression)}
              >
                {getPresetLabel(preset.id, ui)}
              </button>
            ))}
          </div>
        </div>

        <div className="panel stack">
          <h3>{ui.builderHeading}</h3>
          {schedule.ok && schedule.cron.macro && (
            <p className="meta">
              {interpolate(ui.builderMacroNote, { macro: schedule.cron.macro })}
            </p>
          )}
          <div className="stack">
            {FIELD_ORDER.map((field, index) => {
              const value = fieldTokens[index];
              const quickOptions = FIELD_QUICK_OPTIONS[field];
              const matchedQuick = quickOptions.some((opt) => opt.value === value)
                ? value
                : '__custom__';
              return (
                <div className="pair" key={field}>
                  <label>
                    {getFieldLabel(field, ui)} ({getFieldRangeLabel(field, ui)})
                    <input
                      type="text"
                      dir="ltr"
                      autoComplete="off"
                      spellCheck={false}
                      aria-label={getFieldLabel(field, ui)}
                      value={value}
                      onChange={(e) =>
                        setExpression(updateFieldToken(expression, field, e.target.value))
                      }
                    />
                  </label>
                  <label>
                    {ui.quickSelectLabel}
                    <select
                      aria-label={`${getFieldLabel(field, ui)} ${ui.quickSelectLabel}`}
                      value={matchedQuick}
                      onChange={(e) => {
                        if (e.target.value === '__custom__') return;
                        setExpression(updateFieldToken(expression, field, e.target.value));
                      }}
                    >
                      <option value="__custom__">{ui.quickCustom}</option>
                      {quickOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {ui[opt.labelKey]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              );
            })}
          </div>
        </div>

        <div className="panel stack">
          <div className="row">
            <h3>{ui.scheduleOptionsHeading}</h3>
            <button type="button" className="btn" onClick={handleSetNow}>
              {ui.useNow}
            </button>
          </div>
          <label>
            {ui.referenceDateLabel}
            <input
              type="datetime-local"
              dir="ltr"
              value={referenceDate}
              onChange={(e) => setReferenceDate(e.target.value)}
            />
          </label>
          <div className="pair">
            <label>
              {ui.timeZoneLabel}
              <select value={timeZone} onChange={(e) => handleTimeZoneChange(e.target.value)}>
                {timezoneOptions.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz === localTimeZone && tz !== 'UTC'
                      ? interpolate(ui.tzLocal, { tz })
                      : tz}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {ui.runCountLabel}
              <select
                value={runCount}
                onChange={(e) => setRunCount(Number(e.target.value) as RunCount)}
              >
                {ALLOWED_RUN_COUNTS.map((cnt) => (
                  <option key={cnt} value={cnt}>
                    {formatNumber(lang, cnt)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </div>

      <div className="panel stack" aria-live="polite">
        <h2>{ui.outputHeading}</h2>

        <div className="pair">
          <div className="stat">
            <span>{ui.statStatus}</span>
            <strong>{statusText}</strong>
          </div>
          <div className="stat">
            <span>{ui.statNextRun}</span>
            <strong dir="ltr">{firstRun ? formatWallDateTime(firstRun.wall) : ui.statNone}</strong>
          </div>
          <div className="stat">
            <span>{ui.statRunsIn7Days}</span>
            <strong>{schedule.ok ? formatNumber(lang, schedule.runsIn7Days) : ui.statNone}</strong>
          </div>
          <div className="stat">
            <span>{ui.statFieldsParsed}</span>
            <strong>{schedule.ok ? formatNumber(lang, 5) : ui.statNone}</strong>
          </div>
        </div>

        {!schedule.ok ? (
          <p role="alert">{formatError(schedule.error, ui)}</p>
        ) : (
          <>
            <div className="stack">
              <h3>{ui.explanationHeading}</h3>
              <p className="output">{explanation}</p>
              <code className="output" dir="ltr">
                {schedule.cron.normalized}
              </code>
              {schedule.cron.macro && (
                <p className="meta">
                  {interpolate(ui.macroExpandedMeta, {
                    macro: schedule.cron.macro,
                    expr: schedule.cron.normalized,
                  })}
                </p>
              )}
            </div>

            {schedule.cron.domDowOrSemantics && (
              <p role="alert">{ui.domDowWarning}</p>
            )}

            {schedule.unreachable && schedule.runs.length === 0 && (
              <p role="alert">{ui.unreachableWarning}</p>
            )}

            <div className="actions">
              <Copy common={common} text={schedule.cron.raw}>
                {ui.copyExpression}
              </Copy>
              <Copy common={common} text={summaryText}>
                {ui.copySummary}
              </Copy>
              <Download
                common={common}
                text={summaryText}
                name="cron-schedule.txt"
                type="text/plain"
              />
              <Download
                common={common}
                text={csvText}
                name="cron-runs.csv"
                type="text/csv"
              />
            </div>

            {schedule.runs.length > 0 && (
              <div className="stack">
                <h3>
                  {interpolate(ui.nextRunsHeading, {
                    count: formatNumber(lang, schedule.runs.length),
                    tz: schedule.timeZone,
                  })}
                </h3>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colIndex}</th>
                        <th>{ui.colDateTime}</th>
                        <th>{ui.colWeekday}</th>
                        <th>{ui.colDelta}</th>
                        <th>{ui.colIso}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {schedule.runs.map((run) => (
                        <tr key={run.index}>
                          <td>{formatNumber(lang, run.index)}</td>
                          <td dir="ltr">{formatWallDateTime(run.wall)}</td>
                          <td>{getWeekdayLabel(run.wall.weekday, ui)}</td>
                          <td dir="ltr">{formatDuration(decomposeDuration(run.deltaMs), ui)}</td>
                          <td dir="ltr">{run.iso}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}

        <p className="meta">{ui.privacyNote}</p>
      </div>
    </div>
  );
}
