import { useState } from 'react';
import type { AppProps } from '../../lib/model';
import { ClockControls, Range } from '../../components/Controls';
import { useClock } from '../../lib/clock';
import { time } from '../../lib/time';
import { recipe } from './recipe';

const starts = [0, 45, 90, 135];

export default function App({ ui, common }: AppProps) {
  const [grams, setGrams] = useState('20');
  const [ratio, setRatio] = useState(16);
  const targets = recipe(Number(grams), ratio);
  const clock = useClock(180000);
  const index = starts.findLastIndex((s) => clock.elapsed >= s * 1000);

  return (
    <div className="split">
      <div className="stack">
        <label>
          {ui.groundCoffee}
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
          label={ui.waterPerGram}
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
              {targets[3]} g {ui.water} · 1∶{ratio}
            </h2>
            <table>
              <thead>
                <tr>
                  <th>{ui.time}</th>
                  <th>{ui.add}</th>
                  <th>{ui.scale}</th>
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
          <p role="alert">{ui.errorRange}</p>
        )}
      </div>
      <div className="panel timer">
        <div>
          <p>{ui.brewTime}</p>
          <span role="timer" className="stat">
            {time(Math.floor(clock.elapsed / 1000))}
          </span>
        </div>
        {targets && (
          <>
            <h2 aria-live="polite">
              {clock.done ? ui.drain : ui.pourTo + targets[index] + ' g'}
            </h2>
            <p>
              {clock.done
                ? ui.complete
                : index === 0
                  ? ui.bloom
                  : ui.pourStep + (index + 1) + ' / 4'}
            </p>
            <ClockControls common={common} {...clock} />
          </>
        )}
      </div>
    </div>
  );
}
