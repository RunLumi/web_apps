import { useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import { pace } from './pace';

export default function App({ ui, common }: AppProps) {
  const [km, setKm] = useState('10');
  const [goal, setGoal] = useState('00:50:00');
  const [miles, setMiles] = useState(false);
  const plan = pace(+km, goal, miles);
  const unit = miles ? 'mi' : 'km';
  const headers = [unit, ui.split, ui.elapsed];
  const csv = plan ? [headers, ...plan.splits].map((row) => row.join(',')).join('\r\n') : '';

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.raceGoal}</h2>
        <div className="actions">
          {['5', '10', '21.0975', '42.195'].map((n) => (
            <button key={n} className="btn" onClick={() => setKm(n)} aria-pressed={n === km}>
              {n} km
            </button>
          ))}
        </div>
        <div className="pair">
          <label>
            {ui.distanceKm}
            <input
              type="number"
              min={0.1}
              max={500}
              step="any"
              value={km}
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
          <p role="alert">{ui.errorRange}</p>
        )}
      </div>
      <div className="stack panel">
        <h2>{ui.raceSplits}</h2>
        {plan && (
          <>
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
                  {plan.splits.map((row, i) => (
                    <tr key={i}>
                      {row.map((v, j) => (
                        <td key={j}>{v}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="actions">
              <Download common={common} text={'\ufeff' + csv} type="text/csv" name="splits.csv" />
              <Copy common={common} text={csv} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
