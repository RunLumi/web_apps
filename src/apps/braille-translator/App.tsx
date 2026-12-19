import { useMemo, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  BRAILLE_ALPHABET,
  brailleToText,
  textToBraille,
  unicodeToDots,
  type BrailleCell,
} from './braille';

type Mode = 'text-to-braille' | 'braille-to-text';

const SAMPLE_TEXT = 'Hello 2026';
const SAMPLE_BRAILLE = '⠠⠓⠑⠇⠇⠕ ⠼⠃⠚⠃⠋';
const MAX_LEGEND_CELLS = 120;

const DOT_COORDS: ReadonlyArray<{ dot: number; cx: number; cy: number }> = [
  { dot: 1, cx: 10, cy: 10 },
  { dot: 2, cx: 10, cy: 24 },
  { dot: 3, cx: 10, cy: 38 },
  { dot: 4, cx: 24, cy: 10 },
  { dot: 5, cx: 24, cy: 24 },
  { dot: 6, cx: 24, cy: 38 },
];

function BrailleCellSvg({ dots, size = 34 }: { dots: readonly number[]; size?: number }) {
  const active = new Set(dots);
  const height = Math.round((size * 48) / 34);
  return (
    <svg
      width={size}
      height={height}
      viewBox="0 0 34 48"
      aria-hidden="true"
      focusable="false"
      style={{ display: 'block', flexShrink: 0 }}
    >
      {DOT_COORDS.map(({ dot, cx, cy }) => {
        const raised = active.has(dot);
        return (
          <circle
            key={dot}
            cx={cx}
            cy={cy}
            r={raised ? 5.2 : 4.2}
            fill={raised ? 'currentColor' : 'transparent'}
            stroke="currentColor"
            strokeOpacity={raised ? 1 : 0.35}
            strokeWidth={raised ? 0 : 1.5}
          />
        );
      })}
    </svg>
  );
}

function getCellDisplayLabel(cell: BrailleCell, ui: Record<string, string>): string {
  if (cell.label === 'capital') return ui.indicatorCapital;
  if (cell.label === 'number') return ui.indicatorNumber;
  if (cell.label === 'letter') return ui.indicatorLetter;
  if (cell.label === 'space') return ui.indicatorSpace;
  if (cell.label === 'newline') return ui.indicatorNewline;
  return cell.label;
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<Mode>('text-to-braille');
  const [input, setInput] = useState(SAMPLE_TEXT);
  const [markCapitals, setMarkCapitals] = useState(true);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const switchMode = (nextMode: Mode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setSelectedIndex(null);
    if (nextMode === 'braille-to-text') {
      if (input === SAMPLE_TEXT) {
        setInput(SAMPLE_BRAILLE);
      } else if (input) {
        try {
          setInput(textToBraille(input, { markCapitals }).braille);
        } catch {
          setInput(SAMPLE_BRAILLE);
        }
      }
    } else if (input === SAMPLE_BRAILLE) {
      setInput(SAMPLE_TEXT);
    } else if (input) {
      try {
        setInput(brailleToText(input));
      } catch {
        setInput(SAMPLE_TEXT);
      }
    }
  };

  const sampleForMode = mode === 'text-to-braille' ? SAMPLE_TEXT : SAMPLE_BRAILLE;

  const computed = useMemo<{
    output: string;
    cells: BrailleCell[];
    cellCount: number;
    error: boolean;
  }>(() => {
    if (!input) return { output: '', cells: [], cellCount: 0, error: false };
    try {
      if (mode === 'text-to-braille') {
        const res = textToBraille(input, { markCapitals });
        return {
          output: res.braille,
          cells: res.cells,
          cellCount: res.cellCount,
          error: false,
        };
      }
      const decoded = brailleToText(input);
      const rawCells: BrailleCell[] = [];
      let count = 0;
      for (const ch of Array.from(input)) {
        if (ch === ' ' || ch === '\u2800') {
          rawCells.push({ char: ' ', braille: ch, dots: [], label: 'space' });
        } else if (ch === '\n' || ch === '\r' || ch === '\t') {
          rawCells.push({ char: ch, braille: ch, dots: [], label: 'newline' });
        } else {
          const dots = unicodeToDots(ch);
          if (dots.length > 0) count++;
          const label =
            ch === '⠠'
              ? 'capital'
              : ch === '⠼'
                ? 'number'
                : ch === '⠰'
                  ? 'letter'
                  : ch;
          rawCells.push({ char: ch, braille: ch, dots, label });
        }
      }
      return {
        output: decoded,
        cells: rawCells,
        cellCount: count,
        error: false,
      };
    } catch {
      return { output: '', cells: [], cellCount: 0, error: true };
    }
  }, [input, mode, markCapitals]);

  const visibleCells = computed.cells.slice(0, MAX_LEGEND_CELLS);
  const activeCell =
    selectedIndex !== null && selectedIndex >= 0 && selectedIndex < visibleCells.length
      ? visibleCells[selectedIndex]
      : null;

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <div className="actions" role="group" aria-label={ui.modeLabel}>
            <button
              type="button"
              className={mode === 'text-to-braille' ? 'btn primary' : 'btn'}
              aria-pressed={mode === 'text-to-braille'}
              onClick={() => switchMode('text-to-braille')}
            >
              {ui.modeTextToBraille}
            </button>
            <button
              type="button"
              className={mode === 'braille-to-text' ? 'btn primary' : 'btn'}
              aria-pressed={mode === 'braille-to-text'}
              onClick={() => switchMode('braille-to-text')}
            >
              {ui.modeBrailleToText}
            </button>
          </div>

          <div className="row">
            <h2>{ui.inputHeading}</h2>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setSelectedIndex(null);
                setInput(input ? '' : sampleForMode);
              }}
            >
              {input ? ui.clear : ui.loadExample}
            </button>
          </div>

          <textarea
            aria-label={ui.inputHeading}
            rows={5}
            spellCheck={false}
            dir="ltr"
            placeholder={
              mode === 'text-to-braille' ? ui.placeholderText : ui.placeholderBraille
            }
            value={input}
            onChange={(e) => {
              setSelectedIndex(null);
              setInput(e.target.value);
            }}
          />

          {mode === 'text-to-braille' && (
            <label className="check">
              <input
                type="checkbox"
                checked={markCapitals}
                onChange={(e) => {
                  setSelectedIndex(null);
                  setMarkCapitals(e.target.checked);
                }}
              />
              {ui.markCapitals}
            </label>
          )}
        </div>

        <div className="panel stack">
          <h2>{ui.outputHeading}</h2>
          <div aria-live="polite">
            {computed.error ? (
              <p role="alert">{ui.errorLimit}</p>
            ) : input ? (
              <p className="meta">
                {formatNumber(lang, computed.cellCount)} {ui.cellsLabel} ·{' '}
                {formatNumber(lang, computed.output.length)} {ui.charactersLabel}
              </p>
            ) : (
              <p>{ui.emptyPrompt}</p>
            )}
          </div>

          <pre
            dir="ltr"
            style={{
              fontSize: '1.6rem',
              lineHeight: 1.5,
              whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere',
              margin: 0,
            }}
          >
            {computed.output}
          </pre>

          <div className="actions">
            <Copy common={common} text={computed.output} />
            <Download common={common} text={computed.output} name="braille.txt" />
          </div>

          {!computed.error && visibleCells.length > 0 && (
            <div className="stack">
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <h3>{ui.legendHeading}</h3>
                <span className="meta">{ui.legendHint}</span>
              </div>

              <div
                dir="ltr"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '0.45rem',
                  alignItems: 'stretch',
                }}
              >
                {visibleCells.map((cell, idx) => {
                  const displayLabel = getCellDisplayLabel(cell, ui);
                  const isSelected = selectedIndex === idx;
                  const dotText =
                    cell.dots.length > 0 ? cell.dots.join(', ') : ui.noDots;
                  const isBreak = cell.label === 'newline';
                  if (isBreak) {
                    return (
                      <span
                        key={idx}
                        style={{ flexBasis: '100%', height: 0 }}
                        aria-hidden="true"
                      />
                    );
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      className="btn"
                      aria-label={`${displayLabel}: ${ui.dotsLabel} ${dotText}`}
                      aria-pressed={isSelected}
                      onClick={() => setSelectedIndex(isSelected ? null : idx)}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onFocus={() => setSelectedIndex(idx)}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '0.4rem 0.45rem',
                        minWidth: '3.1rem',
                        minHeight: '5.1rem',
                        gap: '0.2rem',
                        borderWidth: isSelected ? '2px' : undefined,
                      }}
                    >
                      <BrailleCellSvg dots={cell.dots} size={24} />
                      <span
                        style={{
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          lineHeight: 1.1,
                          maxWidth: '4.5rem',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {displayLabel}
                      </span>
                      <span
                        className="meta"
                        style={{ fontSize: '0.68rem', lineHeight: 1.1, margin: 0 }}
                      >
                        {cell.dots.length > 0 ? cell.dots.join('·') : '—'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {activeCell && (
                <p className="meta" aria-live="polite" style={{ margin: 0 }}>
                  {ui.selectedCell}:{' '}
                  <strong>{getCellDisplayLabel(activeCell, ui)}</strong>{' '}
                  <span dir="ltr">({activeCell.braille})</span> · {ui.dotsLabel}:{' '}
                  <strong>
                    {activeCell.dots.length > 0
                      ? activeCell.dots.join(', ')
                      : ui.noDots}
                  </strong>
                </p>
              )}

              {computed.cells.length > MAX_LEGEND_CELLS && (
                <p className="meta" style={{ margin: 0 }}>
                  {ui.legendTruncated} {formatNumber(lang, MAX_LEGEND_CELLS)}{' '}
                  {ui.legendOf} {formatNumber(lang, computed.cells.length)}{' '}
                  {ui.legendCells}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      <section className="panel stack" aria-labelledby="braille-chart-heading">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2 id="braille-chart-heading">{ui.chartHeading}</h2>
          <span className="meta">{ui.chartHint}</span>
        </div>

        <div
          dir="ltr"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))',
            gap: '0.5rem',
          }}
        >
          {BRAILLE_ALPHABET.map((entry) => {
            const upper = entry.letter.toUpperCase();
            return (
              <div
                key={entry.letter}
                role="group"
                aria-label={`${upper}: ${entry.braille}, ${ui.dotsLabel} ${entry.dots.join(', ')}`}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.25rem',
                  padding: '0.55rem 0.35rem',
                  border: '1px solid currentColor',
                  borderColor: 'color-mix(in srgb, currentColor 20%, transparent)',
                  borderRadius: '0.5rem',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'baseline',
                    gap: '0.3rem',
                    lineHeight: 1,
                  }}
                >
                  <strong style={{ fontSize: '1.05rem' }}>{upper}</strong>
                  <span style={{ fontSize: '1.15rem' }}>{entry.braille}</span>
                </div>
                <BrailleCellSvg dots={entry.dots} size={26} />
                <span
                  className="meta"
                  style={{ fontSize: '0.72rem', lineHeight: 1.1, margin: 0 }}
                >
                  {entry.dots.join(', ')}
                </span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
