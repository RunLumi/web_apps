import { useEffect, useId, useState } from 'react';
import type { AppProps } from '../../lib/model';
import { ClockControls, Copy, Range } from '../../components/Controls';
import { useClock } from '../../lib/clock';
import { formatNumber } from '../../lib/i18n/format';
import { time } from '../../lib/time';
import {
  brewDurationMs,
  DEFAULT_DOSE,
  DEFAULT_RATIO,
  DEFAULT_STARTS,
  recipe,
  serializeRecipe,
  stateFromHash,
  type PourTimings,
} from './recipe';

export default function App({ lang, ui, common }: AppProps) {
  const [grams, setGrams] = useState(String(DEFAULT_DOSE));
  const [ratio, setRatio] = useState(DEFAULT_RATIO);
  const [starts, setStarts] = useState<PourTimings>(DEFAULT_STARTS);
  const [invalid, setInvalid] = useState(false);
  const errorId = useId();
  const parsedGrams = Number(grams);
  const targets = recipe(parsedGrams, ratio);
  const clock = useClock(brewDurationMs(starts));
  const index = starts.findLastIndex((s) => clock.elapsed >= s * 1000);
  const shareHash = targets ? serializeRecipe(parsedGrams, ratio, starts) : '';
  // Weights and ratios follow the locale's separators, for example 16,5 in Italian or German.
  const weight = (n: number) => formatNumber(lang, n);
  const ratioText = (n: number) => formatNumber(lang, n, { maximumFractionDigits: 1 });

  useEffect(() => {
    // Empty fragment restores defaults; malformed fragments fall back and alert the user.
    function load() {
      const next = stateFromHash(location.hash.slice(1));
      setInvalid(next.invalid);
      setGrams(String(next.settings.grams));
      setRatio(next.settings.ratio);
      setStarts(next.settings.starts);
      clock.reset();
    }
    load();
    window.addEventListener('hashchange', load);
    return () => window.removeEventListener('hashchange', load);
  }, []);

  return (
    <div className="split">
      <div className="stack">
        {invalid && <p role="alert">{ui.invalidLink}</p>}
        <label>
          {ui.groundCoffee}
          <input
            type="number"
            min={5}
            max={100}
            step={0.1}
            aria-invalid={!targets}
            aria-describedby={targets ? undefined : errorId}
            value={grams}
            onChange={(e) => {
              setInvalid(false);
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
          format={ratioText}
          onChange={(n) => {
            setInvalid(false);
            setRatio(n);
            clock.reset();
          }}
        />
        {targets ? (
          <>
            <h2>
              {weight(targets[3])} g {ui.water} · 1∶{ratioText(ratio)}
            </h2>
            <table>
              <thead>
                <tr>
                  <th scope="col">{ui.time}</th>
                  <th scope="col">{ui.add}</th>
                  <th scope="col">{ui.scale}</th>
                </tr>
              </thead>
              <tbody>
                {targets.map((n, i) => (
                  <tr
                    key={i}
                    className={!clock.done && i === index ? 'active' : ''}
                    aria-current={!clock.done && i === index ? 'step' : undefined}
                  >
                    <td>{time(starts[i])}</td>
                    <td>+{weight(n - (targets[i - 1] || 0))} g</td>
                    <td>{weight(n)} g</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="actions">
              <Copy link text={shareHash} common={common} />
            </div>
          </>
        ) : (
          <p id={errorId} role="alert">
            {ui.errorRange}
          </p>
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
              {clock.done ? ui.drain : ui.pourTo + weight(targets[index]) + ' g'}
            </h2>
            <p aria-live="polite">
              {clock.done ? ui.complete : index === 0 ? ui.bloom : ui.pourStep + (index + 1) + ' / 4'}
            </p>
            <ClockControls common={common} {...clock} />
          </>
        )}
      </div>
    </div>
  );
}
