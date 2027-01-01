import { useId, useState } from 'react';
import { IconPrinter } from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, localeDefaults } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import { bandSummary, csvRows, goalPattern, maxKm, minKm, pace } from './pace';

export default function App({ lang, ui, common }: AppProps) {
  const [km, setKm] = useState('10');
  const [goal, setGoal] = useState('00:50:00');
  const [miles, setMiles] = useState(false);
  const plan = pace(+km, goal, miles);
  const unit = miles ? 'mi' : 'km';
  const errorId = useId();
  // Flag only the field at fault: a distance outside the range explains a missing plan on its own.
  const distanceInvalid = !(+km >= minKm && +km <= maxKm);
  // A malformed goal, or one too fast for a valid distance, is the goal's fault.
  const goalInvalid = !plan && (!goalPattern.test(goal) || !distanceInvalid);
  const headers = [unit, ui.split, ui.elapsed];
  // Distances use the locale's decimal separator, and the CSV uses the locale's delimiter, so both open correctly in local spreadsheets.
  const rows =
    plan?.splits.map(([distance, split, elapsed]) => [
      formatNumber(lang, +distance, { maximumFractionDigits: 6, useGrouping: false }),
      split,
      elapsed,
    ]) ?? [];
  const csv = plan ? csvRows([headers, ...rows], localeDefaults(lang).csvDelimiter) : '';

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.raceGoal}</h2>
        <div className="actions">
          {['5', '10', '21.0975', '42.195'].map((n) => (
            <button key={n} className="btn" onClick={() => setKm(n)} aria-pressed={n === km}>
              {formatNumber(lang, +n, { maximumFractionDigits: 4 })} km
            </button>
          ))}
        </div>
        <div className="pair">
          <label>
            {ui.distanceKm}
            <input
              type="number"
              min={minKm}
              max={maxKm}
              step="any"
              value={km}
              aria-invalid={distanceInvalid}
              aria-describedby={distanceInvalid ? errorId : undefined}
              onChange={(e) => setKm(e.target.value)}
            />
          </label>
          <label>
            {ui.goalTime}
            <input
              type="text"
              value={goal}
              maxLength={8}
              placeholder="00:50:00"
              aria-invalid={goalInvalid}
              aria-describedby={goalInvalid ? errorId : undefined}
              onChange={(e) => setGoal(e.target.value)}
            />
          </label>
        </div>
        <label>
          {ui.splitEvery}
          <select value={unit} onChange={(e) => setMiles(e.target.value === 'mi')}>
            <option value="km">1 km</option>
            <option value="mi">{ui.oneMile}</option>
          </select>
        </label>
        {plan ? (
          <div aria-live="polite">
            <p>{ui.targetPace}</p>
            <span className="stat">
              {plan.per} / {unit}
            </span>
          </div>
        ) : (
          <p id={errorId} role="alert">
            {ui.errorRange}
          </p>
        )}
      </div>
      <div className="stack panel pace-band" data-print-area={plan ? '' : undefined}>
        <h2>{ui.raceSplits}</h2>
        {plan && (
          <>
            <p className="pace-band-summary">
              {bandSummary(
                formatNumber(lang, +km, { maximumFractionDigits: 4, useGrouping: false }),
                goal,
                plan.per,
                unit,
              )}
            </p>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    {headers.map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, i) => (
                    <tr key={i}>
                      {row.map((v, j) => (
                        <td key={j}>{v}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="actions pace-band-actions">
              <Download common={common} text={'\ufeff' + csv} type="text/csv" name="splits.csv" />
              <Copy common={common} text={csv} />
              <button className="btn" type="button" onClick={() => window.print()}>
                <IconPrinter size={18} aria-hidden />
                {ui.printBand}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
