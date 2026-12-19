import { useState } from 'react';
import { Copy } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  MAX_BUSINESS_DAY_OFFSET,
  MAX_CALENDAR_SPAN,
  MAX_HOLIDAY_ENTRIES,
  addBusinessDays,
  countBusinessDays,
  countHolidayEntries,
  parseHolidayList,
  parseIsoDateToDayIndex,
  type WeekendPreset,
} from './workdays';

type Mode = 'count' | 'add';

const OFFSET_INT_RE = /^-?\d+$/;

function fillTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
}

export default function App({ ui, common }: AppProps) {
  const [mode, setMode] = useState<Mode>('count');
  const [startDate, setStartDate] = useState('2026-01-01');
  const [endDate, setEndDate] = useState('2026-01-31');
  const [offsetInput, setOffsetInput] = useState('10');
  const [weekend, setWeekend] = useState<WeekendPreset>('sat-sun');
  const [inclusive, setInclusive] = useState(true);
  const [holidaysRaw, setHolidaysRaw] = useState('2026-01-01');

  const parsedHolidays = parseHolidayList(holidaysRaw);
  const holidayEntryCount = countHolidayEntries(holidaysRaw);
  const tooManyHolidays = holidayEntryCount > MAX_HOLIDAY_ENTRIES;

  let errorMsg = '';
  let countResult: ReturnType<typeof countBusinessDays> = null;
  let addResult: ReturnType<typeof addBusinessDays> = null;

  const startDay = parseIsoDateToDayIndex(startDate);

  if (mode === 'count') {
    const endDay = parseIsoDateToDayIndex(endDate);
    if (startDay === null || endDay === null) {
      errorMsg = ui.errorInvalidDate;
    } else if (Math.abs(endDay - startDay) > MAX_CALENDAR_SPAN) {
      errorMsg = ui.errorSpanTooLarge;
    } else {
      countResult = countBusinessDays(startDate, endDate, {
        inclusive,
        weekend,
        holidays: parsedHolidays.valid,
      });
      if (!countResult) {
        errorMsg = ui.errorInvalidDate;
      }
    }
  } else {
    const trimmedOffset = offsetInput.trim();
    const parsedOffset = OFFSET_INT_RE.test(trimmedOffset) ? Number(trimmedOffset) : NaN;
    if (startDay === null) {
      errorMsg = ui.errorInvalidDate;
    } else if (
      !Number.isInteger(parsedOffset) ||
      parsedOffset < -MAX_BUSINESS_DAY_OFFSET ||
      parsedOffset > MAX_BUSINESS_DAY_OFFSET
    ) {
      errorMsg = ui.errorInvalidOffset;
    } else {
      addResult = addBusinessDays(startDate, parsedOffset, {
        weekend,
        holidays: parsedHolidays.valid,
      });
      if (!addResult) {
        errorMsg = ui.errorInvalidOffset;
      }
    }
  }

  const holidayAlertText =
    parsedHolidays.invalid.length > 0
      ? fillTemplate(ui.errorInvalidHolidays, {
          list: parsedHolidays.invalid.slice(0, 10).join(', '),
        })
      : '';

  const directionLabel =
    countResult?.direction === 1
      ? ui.directionForward
      : countResult?.direction === -1
        ? ui.directionReversed
        : ui.directionSame;

  const summary = errorMsg
    ? ''
    : mode === 'count' && countResult
      ? [
          ui.summaryCountTitle,
          `${ui.startDate}: ${startDate}`,
          `${ui.endDate}: ${endDate}`,
          `${ui.businessDaysStat}: ${countResult.businessDays}`,
          `${ui.calendarDays}: ${countResult.calendarDays}`,
          `${ui.weekendDays}: ${countResult.weekendDays}`,
          `${ui.holidaysExcluded}: ${countResult.holidaysExcluded}`,
        ].join('\n')
      : mode === 'add' && addResult
        ? [
            ui.summaryAddTitle,
            `${ui.startDate}: ${startDate}`,
            `${ui.offsetDays}: ${offsetInput.trim()}`,
            `${ui.targetDateStat}: ${addResult.targetDate}`,
            `${ui.calendarDaysElapsed}: ${addResult.calendarDaysElapsed}`,
            `${ui.weekendDaysSkipped}: ${addResult.weekendDaysSkipped}`,
            `${ui.holidaysSkipped}: ${addResult.holidaysSkipped}`,
          ].join('\n')
        : '';

  return (
    <div className="split">
      <div className="stack">
        <div className="actions" role="group" aria-label={ui.modeLabel}>
          <button
            type="button"
            className="btn"
            aria-pressed={mode === 'count'}
            onClick={() => setMode('count')}
          >
            {ui.modeCount}
          </button>
          <button
            type="button"
            className="btn"
            aria-pressed={mode === 'add'}
            onClick={() => setMode('add')}
          >
            {ui.modeAdd}
          </button>
        </div>

        <div className="pair">
          <label>
            {ui.startDate}
            <input
              type="date"
              dir="ltr"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </label>

          {mode === 'count' ? (
            <label>
              {ui.endDate}
              <input
                type="date"
                dir="ltr"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </label>
          ) : (
            <label>
              {ui.offsetDays}
              <input
                type="number"
                dir="ltr"
                min={-MAX_BUSINESS_DAY_OFFSET}
                max={MAX_BUSINESS_DAY_OFFSET}
                step={1}
                value={offsetInput}
                onChange={(e) => setOffsetInput(e.target.value)}
              />
              <span className="meta">{ui.offsetHint}</span>
            </label>
          )}
        </div>

        <label>
          {ui.weekendPreset}
          <select value={weekend} onChange={(e) => setWeekend(e.target.value as WeekendPreset)}>
            <option value="sat-sun">{ui.weekendSatSun}</option>
            <option value="fri-sat">{ui.weekendFriSat}</option>
            <option value="sun-only">{ui.weekendSunOnly}</option>
          </select>
        </label>

        {mode === 'count' && (
          <label className="row">
            <span>{ui.inclusiveEndDate}</span>
            <input
              type="checkbox"
              checked={inclusive}
              onChange={(e) => setInclusive(e.target.checked)}
            />
          </label>
        )}

        <label>
          {ui.holidaysLabel}
          <textarea
            rows={4}
            dir="ltr"
            value={holidaysRaw}
            placeholder={ui.holidaysPlaceholder}
            onChange={(e) => setHolidaysRaw(e.target.value)}
          />
        </label>
      </div>

      <div className="panel stack">
        <h2>{ui.resultHeading}</h2>

        {holidayAlertText && <p role="alert">{holidayAlertText}</p>}
        {tooManyHolidays && <p role="alert">{ui.errorTooManyHolidays}</p>}

        {errorMsg ? (
          <p role="alert">{errorMsg}</p>
        ) : mode === 'count' && countResult ? (
          <div className="stack" aria-live="polite">
            <div>
              <p className="meta">{ui.businessDaysStat}</p>
              <span className="stat" dir="ltr">
                {countResult.businessDays}
              </span>
            </div>

            <div className="table-scroll">
              <table>
                <tbody>
                  <tr>
                    <th scope="row">{ui.calendarDays}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {countResult.calendarDays}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.weekendDays}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {countResult.weekendDays}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.holidaysExcluded}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {countResult.holidaysExcluded}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.directionLabel}</th>
                    <td>{directionLabel}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="actions">
              <Copy common={common} text={summary} />
            </div>
          </div>
        ) : mode === 'add' && addResult ? (
          <div className="stack" aria-live="polite">
            <div>
              <p className="meta">{ui.targetDateStat}</p>
              <span className="stat" dir="ltr">
                {addResult.targetDate}
              </span>
            </div>

            <div className="table-scroll">
              <table>
                <tbody>
                  <tr>
                    <th scope="row">{ui.calendarDaysElapsed}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {addResult.calendarDaysElapsed}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.weekendDaysSkipped}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {addResult.weekendDaysSkipped}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.holidaysSkipped}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {addResult.holidaysSkipped}
                      </code>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="actions">
              <Copy common={common} text={summary} />
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
