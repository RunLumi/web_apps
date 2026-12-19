import { useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { local, type AppProps } from '../../lib/model';
import { pace } from './pace';

export default function App({ lang }: AppProps) {
  const tr = local(lang);
  const [km, setKm] = useState('10');
  const [goal, setGoal] = useState('00:50:00');
  const [miles, setMiles] = useState(false);
  const plan = pace(+km, goal, miles);
  const unit = miles ? 'mi' : 'km';
  const headers = [unit, tr('Split', 'Chặng'), tr('Elapsed', 'Tổng thời gian')];
  const csv = plan ? [headers, ...plan.splits].map((row) => row.join(',')).join('\r\n') : '';
  return (
    <div className="split">
      <div className="stack">
        <h2>{tr('Race goal', 'Mục tiêu')}</h2>
        <div className="actions">
          {['5', '10', '21.0975', '42.195'].map((n) => (
            <button key={n} className="btn" onClick={() => setKm(n)} aria-pressed={n === km}>
              {n} km
            </button>
          ))}
        </div>
        <div className="pair">
          <label>
            {tr('Distance (km)', 'Cự ly (km)')}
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
            {tr('Goal (hh:mm:ss)', 'Đích (giờ:phút:giây)')}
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
          {tr('Split every', 'Chia theo')}
          <select value={unit} onChange={(e) => setMiles(e.target.value === 'mi')}>
            <option value="km">1 km</option>
            <option value="mi">{tr('1 mile', '1 dặm')}</option>
          </select>
        </label>
        {plan ? (
          <div aria-live="polite">
            <p>{tr('Target pace', 'Nhịp mục tiêu')}</p>
            <span className="stat">
              {plan.per} / {unit}
            </span>
          </div>
        ) : (
          <p role="alert">
            {tr(
              'Use 0.1–500 km and a positive goal like 00:50:00, at least one second per split unit.',
              'Nhập 0,1–500 km và thời gian như 00:50:00, tối thiểu một giây cho mỗi đơn vị cự ly.',
            )}
          </p>
        )}
      </div>
      <div className="stack panel">
        <h2>{tr('Race splits', 'Từng chặng')}</h2>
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
              <Download lang={lang} text={'\ufeff' + csv} type="text/csv" name="splits.csv" />
              <Copy lang={lang} text={csv} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
