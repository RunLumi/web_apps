import { useMemo, useState } from 'react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  transposeSheet,
  type AccidentalPreference,
  type TransposeSheetResult,
} from './transpose';

const STEP_BUTTONS = [-2, -1, 0, 1, 2] as const;
const MIN_SEMITONES = -11;
const MAX_SEMITONES = 11;

function buildSample(ui: Record<string, string>): string {
  return [
    'G        D/F#     Em7       Cadd9',
    ui.sampleLyric1,
    `[G]${ui.sampleLyric2} [D/F#]${ui.sampleLyric3} [Em7]${ui.sampleLyric4} [Cadd9]${ui.sampleLyric5}`,
  ].join('\n');
}

export default function App({ lang, ui, common }: AppProps) {
  const sample = useMemo(() => buildSample(ui), [ui]);
  const [source, setSource] = useState(() => buildSample(ui));
  const [semitones, setSemitones] = useState(2);
  const [pref, setPref] = useState<AccidentalPreference>('auto');

  const { result, error } = useMemo<{
    result?: TransposeSheetResult;
    error: boolean;
  }>(() => {
    if (!source) return { error: false };
    try {
      return {
        result: transposeSheet(source, semitones, pref),
        error: false,
      };
    } catch {
      return { error: true };
    }
  }, [source, semitones, pref]);

  function applyStep(step: number) {
    if (step === 0) {
      setSemitones(0);
      return;
    }
    setSemitones((prev) => Math.max(MIN_SEMITONES, Math.min(MAX_SEMITONES, prev + step)));
  }

  const formattedShift =
    semitones > 0
      ? `+${formatNumber(lang, semitones)}`
      : formatNumber(lang, semitones);

  return (
    <div className="split">
      <div className="stack">
        <div className="row">
          <h2>{ui.inputHeading}</h2>
          <button
            type="button"
            className="btn"
            onClick={() => setSource(source ? '' : sample)}
          >
            {source ? ui.clear : ui.loadExample}
          </button>
        </div>
        <textarea
          aria-label={ui.inputHeading}
          spellCheck={false}
          rows={10}
          placeholder={ui.placeholder}
          value={source}
          onChange={(e) => setSource(e.target.value)}
        />
        <div className="actions">
          {STEP_BUTTONS.map((step) => {
            const label = step > 0 ? `+${step}` : String(step);
            const ariaLabel =
              step === 0
                ? ui.resetShiftAria
                : `${ui.stepAriaPrefix} ${label} ${ui.semitonesUnit}`;
            return (
              <button
                key={step}
                type="button"
                className="btn"
                aria-label={ariaLabel}
                onClick={() => applyStep(step)}
              >
                {label}
              </button>
            );
          })}
        </div>
        <Range
          label={ui.semitonesLabel}
          value={semitones}
          min={MIN_SEMITONES}
          max={MAX_SEMITONES}
          step={1}
          unit={` ${ui.semitonesUnit}`}
          onChange={setSemitones}
        />
        <label>
          {ui.accidentalLabel}
          <select
            value={pref}
            onChange={(e) => setPref(e.target.value as AccidentalPreference)}
          >
            <option value="auto">{ui.accidentalAuto}</option>
            <option value="sharps">{ui.accidentalSharps}</option>
            <option value="flats">{ui.accidentalFlats}</option>
          </select>
        </label>
      </div>
      <div className="panel stack">
        <h2>{ui.outputHeading}</h2>
        <div aria-live="polite">
          {error ? (
            <p role="alert">{ui.errorLimit}</p>
          ) : result ? (
            <p className="meta">
              {ui.shiftSummaryLabel} {formattedShift} {ui.semitonesUnit} ·{' '}
              {result.capoFret === 0
                ? ui.capoNone
                : `${ui.capoLabel} ${formatNumber(lang, result.capoFret)}`}{' '}
              · {formatNumber(lang, result.chordsChanged)} {ui.chordsChangedLabel}
            </p>
          ) : (
            <p>{ui.emptyPrompt}</p>
          )}
        </div>
        <pre dir="ltr">{result?.output ?? ''}</pre>
        {result && result.uniqueChords.length > 0 && (
          <div className="stack">
            <h3>{ui.uniqueChordsHeading}</h3>
            <code className="output" dir="ltr">
              {result.uniqueChords.join(', ')}
            </code>
          </div>
        )}
        <div className="actions">
          <Copy common={common} text={result?.output ?? ''} />
          <Download
            common={common}
            text={result?.output ?? ''}
            name="transposed-chords.txt"
          />
        </div>
      </div>
    </div>
  );
}
