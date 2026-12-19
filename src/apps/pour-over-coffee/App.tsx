import { useState } from 'react';
import { local, type AppProps } from '../../lib/model';
import { ClockControls, Range } from '../../components/Controls';
import { useClock } from '../../lib/clock';
import { time } from '../../lib/time';
import { recipe } from './recipe';

const starts = [0, 45, 90, 135];
export default function App({ lang }: AppProps) {
  const tr = local(lang);
  const [grams, setGrams] = useState('20');
  const [ratio, setRatio] = useState(16);
  const targets = recipe(Number(grams), ratio);
  const clock = useClock(180000);
  const index = starts.findLastIndex((s) => clock.elapsed >= s * 1000);
  return (
    <div className="split">
      <div className="stack">
        <label>
          {tr('Ground coffee (g)', 'Cà phê xay (g)')}
          <input
            type="number"
            min={5}
            max={100}
            step={0.1}
            value={grams}
            onChange={(e) => {
              setGrams(e.target.value);
              clock.reset();
            }}
          />
        </label>
        <Range
          label={tr('Water per gram (g)', 'Nước cho mỗi gam cà phê (g)')}
          value={ratio}
          min={10}
          max={22}
          step={0.5}
          onChange={(n) => {
            setRatio(n);
            clock.reset();
          }}
        />
        {targets ? (
          <>
            <h2>
              {targets[3]} g {tr('water', 'nước')} · 1∶{ratio}
            </h2>
            <table>
              <thead>
                <tr>
                  <th>{tr('Time', 'Mốc giờ')}</th>
                  <th>{tr('Add', 'Rót thêm')}</th>
                  <th>{tr('Scale', 'Số cân')}</th>
                </tr>
              </thead>
              <tbody>
                {targets.map((n, i) => (
                  <tr key={i} className={!clock.done && i === index ? 'active' : ''}>
                    <td>{time(starts[i])}</td>
                    <td>+{n - (targets[i - 1] || 0)} g</td>
                    <td>{n} g</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : (
          <p role="alert">{tr('Enter 5 to 100 grams.', 'Nhập từ 5 đến 100 gam.')}</p>
        )}
      </div>
      <div className="panel timer">
        <div>
          <p>{tr('Brew time', 'Thời gian pha')}</p>
          <span role="timer" className="stat">
            {time(Math.floor(clock.elapsed / 1000))}
          </span>
        </div>
        {targets && (
          <>
            <h2 aria-live="polite">
              {clock.done
                ? tr('Let the last drops drain', 'Đợi nước chảy hết')
                : tr('Pour to ', 'Rót đến ') + targets[index] + ' g'}
            </h2>
            <p>
              {clock.done
                ? tr('Recipe complete', 'Đã pha xong')
                : index === 0
                  ? tr('Bloom the grounds', 'Ủ cà phê')
                  : tr('Pour ', 'Lần rót ') + (index + 1) + ' / 4'}
            </p>
            <ClockControls lang={lang} {...clock} />
          </>
        )}
      </div>
    </div>
  );
}
