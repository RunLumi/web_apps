import { useEffect, useMemo, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { Copy } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  DECK_PRESETS,
  DEFAULT_INPUT,
  MAX_DECK_SIZE,
  MIN_DECK_SIZE,
  calculateHypergeometric,
  countMatchingCards,
  drawHand,
  formatBigInt,
  formatNumber,
  formatPercent,
  nextTabIndex,
  parseDeckText,
  parseStrictInteger,
  type CalculationResponse,
  type DeckParseErrorCode,
  type DrawErrorCode,
  type HypergeometricErrorCode,
  type HypergeometricInput,
  type PresetId,
} from './hypergeometric';

type ActiveTab = 'calculator' | 'shuffler';

const TABS: readonly ActiveTab[] = ['calculator', 'shuffler'];

type ShufflerState = {
  deckSize: number;
  hand: string[];
  remaining: string[];
};

const tabBarStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '0.5rem',
  marginBottom: '1rem',
};

const chipGridStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '0.45rem',
  alignItems: 'center',
};

const cardChipStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '0.35rem',
  padding: '0.3rem 0.65rem',
  borderRadius: '0.45rem',
  border: '1px solid var(--line, currentColor)',
  background: 'var(--bg, transparent)',
  fontSize: '0.92rem',
  lineHeight: 1.3,
};

const matchedChipStyle: CSSProperties = {
  ...cardChipStyle,
  border: '1px solid var(--accent, currentColor)',
  fontWeight: 700,
};

const highlightRowStyle: CSSProperties = {
  fontWeight: 700,
  background: 'var(--surface, rgba(127, 127, 127, 0.12))',
};

const presetButtonLabelKey: Record<PresetId, string> = {
  'standard-aces': 'presetStandardAces',
  'poker-flush': 'presetPokerFlush',
  'mtg-lands': 'presetMtgLands',
  'commander-sol-ring': 'presetCommanderSolRing',
};

const calcErrorKey: Record<HypergeometricErrorCode, string> = {
  NON_INTEGER: 'errorNonInteger',
  INVALID_POPULATION: 'errorPopulation',
  POPULATION_TOO_LARGE: 'errorPopulationTooLarge',
  INVALID_SUCCESSES: 'errorSuccesses',
  INVALID_DRAWS: 'errorDraws',
  INVALID_TARGET: 'errorTarget',
};

const deckErrorKey: Record<DeckParseErrorCode, string> = {
  EMPTY_DECK: 'shufflerErrorEmptyDeck',
  TOO_MANY_LINES: 'shufflerErrorTooManyLines',
  INVALID_COUNT: 'shufflerErrorInvalidCount',
  DECK_TOO_LARGE: 'shufflerErrorDeckTooLarge',
};

const drawErrorKey: Record<DrawErrorCode, string> = {
  EMPTY_DECK: 'shufflerErrorEmptyDeck',
  INVALID_DRAW_COUNT: 'shufflerErrorInvalidDrawCount',
};

function fillTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
}

function isCardMatch(card: string, query: string): boolean {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return false;
  return card.toLowerCase().includes(normalized);
}

export default function App({ lang, ui, common }: AppProps) {
  const [activeTab, setActiveTab] = useState<ActiveTab>('calculator');

  // Calculator raw input state (strings preserve typing ergonomics & catch decimals)
  const [populationRaw, setPopulationRaw] = useState(String(DEFAULT_INPUT.N));
  const [successesRaw, setSuccessesRaw] = useState(String(DEFAULT_INPUT.K));
  const [drawsRaw, setDrawsRaw] = useState(String(DEFAULT_INPUT.n));
  const [targetRaw, setTargetRaw] = useState(String(DEFAULT_INPUT.k));

  // Shuffler state
  const [deckText, setDeckText] = useState(ui.defaultDeckText);
  const [drawCountRaw, setDrawCountRaw] = useState(String(DEFAULT_INPUT.n));
  const [highlightTerm, setHighlightTerm] = useState(ui.defaultHighlightTerm);
  const [shufflerState, setShufflerState] = useState<ShufflerState | null>(null);
  const [shufflerError, setShufflerError] = useState('');

  const calculation: CalculationResponse = useMemo(() => {
    const N = parseStrictInteger(populationRaw);
    const K = parseStrictInteger(successesRaw);
    const n = parseStrictInteger(drawsRaw);
    const k = parseStrictInteger(targetRaw);

    if (N === null || K === null || n === null || k === null) {
      return { ok: false, error: 'NON_INTEGER' };
    }
    return calculateHypergeometric({ N, K, n, k });
  }, [populationRaw, successesRaw, drawsRaw, targetRaw]);

  const handleTabKey = (event: KeyboardEvent<HTMLDivElement>) => {
    // Alt, Ctrl and Cmd with an arrow key are browser shortcuts (Alt+Left is Back): leave them alone.
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
    const next = nextTabIndex(event.key, TABS.indexOf(activeTab), TABS.length, rtl);
    if (next === null) return;
    event.preventDefault();
    setActiveTab(TABS[next]);
    event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  };

  const applyInput = (input: HypergeometricInput) => {
    setPopulationRaw(String(input.N));
    setSuccessesRaw(String(input.K));
    setDrawsRaw(String(input.n));
    setTargetRaw(String(input.k));
  };

  const runShuffle = (rawDeck: string, rawDraw: string) => {
    const parsedDeck = parseDeckText(rawDeck);
    if (!parsedDeck.ok) {
      setShufflerError(ui[deckErrorKey[parsedDeck.error]]);
      return;
    }

    const drawCount = parseStrictInteger(rawDraw);
    if (drawCount === null) {
      setShufflerError(ui.shufflerErrorInvalidDrawCount);
      return;
    }

    const result = drawHand(parsedDeck.data.cards, drawCount);
    if (!result.ok) {
      setShufflerError(ui[drawErrorKey[result.error]]);
      return;
    }

    setShufflerError('');
    setShufflerState({
      deckSize: parsedDeck.data.cards.length,
      hand: result.data.hand,
      remaining: result.data.remaining,
    });
  };

  // Run initial shuffle on client only so SSR output never mismatches hydration
  useEffect(() => {
    runShuffle(ui.defaultDeckText, String(DEFAULT_INPUT.n));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDrawNext = () => {
    if (!shufflerState || shufflerState.remaining.length === 0) return;
    const [nextCard, ...rest] = shufflerState.remaining;
    setShufflerState({
      deckSize: shufflerState.deckSize,
      hand: [...shufflerState.hand, nextCard],
      remaining: rest,
    });
  };

  const handleLoadDefaultDeck = () => {
    setDeckText(ui.defaultDeckText);
    setDrawCountRaw(String(DEFAULT_INPUT.n));
    setHighlightTerm(ui.defaultHighlightTerm);
    runShuffle(ui.defaultDeckText, String(DEFAULT_INPUT.n));
  };

  const matchedCount = shufflerState
    ? countMatchingCards(shufflerState.hand, highlightTerm)
    : 0;

  const shufflerCopyText = shufflerState
    ? fillTemplate(ui.shufflerCopyHand, {
        drawn: String(shufflerState.hand.length),
        total: String(shufflerState.deckSize),
        hand: shufflerState.hand.join(', '),
      })
    : '';

  const calcResult = calculation.ok ? calculation.data : null;

  const calcCopySummary = calcResult
    ? fillTemplate(ui.copySummary, {
        N: String(calcResult.input.N),
        K: String(calcResult.input.K),
        n: String(calcResult.input.n),
        k: String(calcResult.input.k),
        exact: formatPercent(calcResult.exact, lang, 2),
        atLeast: formatPercent(calcResult.atLeast, lang, 2),
        atMost: formatPercent(calcResult.atMost, lang, 2),
        greaterThan: formatPercent(calcResult.greaterThan, lang, 2),
        lessThan: formatPercent(calcResult.lessThan, lang, 2),
        mean: formatNumber(calcResult.mean, lang, 4),
        stdDev: formatNumber(calcResult.stdDev, lang, 4),
      })
    : '';

  // Chart layout calculations
  const chartWidth = 560;
  const chartHeight = 210;
  const padLeft = 52;
  const padRight = 14;
  const padTop = 18;
  const padBottom = 38;
  const plotWidth = chartWidth - padLeft - padRight;
  const plotHeight = chartHeight - padTop - padBottom;

  const maxProb = calcResult
    ? Math.max(...calcResult.distribution.map((row) => row.probability), 0.0001)
    : 1;
  const barCount = calcResult ? calcResult.distribution.length : 1;
  const stepWidth = plotWidth / Math.max(1, barCount);
  const barWidth = barCount > 60 ? Math.max(1, stepWidth) : Math.max(4, stepWidth * 0.72);
  const labelStride = Math.max(1, Math.ceil(barCount / 12));

  return (
    <div className="stack">
      <div role="tablist" aria-label={ui.tabsLabel} style={tabBarStyle} onKeyDown={handleTabKey}>
        <button
          id="tab-calculator"
          type="button"
          role="tab"
          aria-selected={activeTab === 'calculator'}
          aria-controls="panel-calculator"
          tabIndex={activeTab === 'calculator' ? 0 : -1}
          className={activeTab === 'calculator' ? 'btn primary' : 'btn'}
          onClick={() => setActiveTab('calculator')}
        >
          {ui.tabCalculator}
        </button>
        <button
          id="tab-shuffler"
          type="button"
          role="tab"
          aria-selected={activeTab === 'shuffler'}
          aria-controls="panel-shuffler"
          tabIndex={activeTab === 'shuffler' ? 0 : -1}
          className={activeTab === 'shuffler' ? 'btn primary' : 'btn'}
          onClick={() => setActiveTab('shuffler')}
        >
          {ui.tabShuffler}
        </button>
      </div>

      {activeTab === 'calculator' ? (
        <div
          id="panel-calculator"
          role="tabpanel"
          aria-labelledby="tab-calculator"
          className="split"
        >
          <div className="stack">
            <div className="stack">
              <span className="meta">{ui.presetsLabel}</span>
              <div className="actions" role="group" aria-label={ui.presetsLabel}>
                {DECK_PRESETS.map((preset) => {
                  const isActive =
                    calcResult !== null &&
                    calcResult.input.N === preset.input.N &&
                    calcResult.input.K === preset.input.K &&
                    calcResult.input.n === preset.input.n &&
                    calcResult.input.k === preset.input.k;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className={isActive ? 'btn primary' : 'btn'}
                      onClick={() => applyInput(preset.input)}
                    >
                      {ui[presetButtonLabelKey[preset.id]]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pair">
              <label>
                {ui.labelPopulation}
                <input
                  type="number"
                  inputMode="numeric"
                  dir="ltr"
                  min={MIN_DECK_SIZE}
                  max={MAX_DECK_SIZE}
                  step={1}
                  value={populationRaw}
                  onChange={(e) => setPopulationRaw(e.target.value)}
                />
                <span className="meta">{ui.hintPopulation}</span>
              </label>

              <label>
                {ui.labelSuccesses}
                <input
                  type="number"
                  inputMode="numeric"
                  dir="ltr"
                  min={0}
                  max={MAX_DECK_SIZE}
                  step={1}
                  value={successesRaw}
                  onChange={(e) => setSuccessesRaw(e.target.value)}
                />
                <span className="meta">{ui.hintSuccesses}</span>
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.labelDraws}
                <input
                  type="number"
                  inputMode="numeric"
                  dir="ltr"
                  min={0}
                  max={MAX_DECK_SIZE}
                  step={1}
                  value={drawsRaw}
                  onChange={(e) => setDrawsRaw(e.target.value)}
                />
                <span className="meta">{ui.hintDraws}</span>
              </label>

              <label>
                {ui.labelTarget}
                <input
                  type="number"
                  inputMode="numeric"
                  dir="ltr"
                  min={0}
                  max={MAX_DECK_SIZE}
                  step={1}
                  value={targetRaw}
                  onChange={(e) => setTargetRaw(e.target.value)}
                />
                <span className="meta">{ui.hintTarget}</span>
              </label>
            </div>

            {!calculation.ok && <p role="alert">{ui[calcErrorKey[calculation.error]]}</p>}

            <div className="actions">
              <button
                type="button"
                className="btn"
                onClick={() => applyInput(DEFAULT_INPUT)}
              >
                {common.reset}
              </button>
            </div>
          </div>

          <div className="stack panel">
            <h2>{ui.resultsHeading}</h2>

            {/* Announce only the headline result: a live region around the table reads every row.
                It stays mounted through input errors, so the next valid result is announced. */}
            <div aria-live="polite" aria-atomic="true">
              {calcResult && (
                <>
                  <p className="meta">
                    {fillTemplate(ui.labelExact, { k: String(calcResult.input.k) })}
                  </p>
                  <span className="stat" dir="ltr">
                    {formatPercent(calcResult.exact, lang, 2)}
                  </span>
                </>
              )}
            </div>

            {calcResult ? (
              <div className="stack">
                <div className="pair">
                  <div>
                    <p className="meta">
                      {fillTemplate(ui.labelAtLeast, { k: String(calcResult.input.k) })}
                    </p>
                    <strong dir="ltr">{formatPercent(calcResult.atLeast, lang, 2)}</strong>
                  </div>
                  <div>
                    <p className="meta">
                      {fillTemplate(ui.labelAtMost, { k: String(calcResult.input.k) })}
                    </p>
                    <strong dir="ltr">{formatPercent(calcResult.atMost, lang, 2)}</strong>
                  </div>
                </div>

                <div className="pair meta">
                  <span>
                    {fillTemplate(ui.labelGreaterThan, { k: String(calcResult.input.k) })}{' '}
                    <code className="output" dir="ltr">
                      {formatPercent(calcResult.greaterThan, lang, 2)}
                    </code>
                  </span>
                  <span>
                    {fillTemplate(ui.labelLessThan, { k: String(calcResult.input.k) })}{' '}
                    <code className="output" dir="ltr">
                      {formatPercent(calcResult.lessThan, lang, 2)}
                    </code>
                  </span>
                </div>

                <div className="row meta">
                  <span>
                    {ui.labelMean}{' '}
                    <code className="output" dir="ltr">
                      {formatNumber(calcResult.mean, lang, 4)}
                    </code>
                  </span>
                  <span>
                    {ui.labelVariance}{' '}
                    <code className="output" dir="ltr">
                      {formatNumber(calcResult.variance, lang, 4)}
                    </code>
                  </span>
                  <span>
                    {ui.labelStdDev}{' '}
                    <code className="output" dir="ltr">
                      {formatNumber(calcResult.stdDev, lang, 4)}
                    </code>
                  </span>
                </div>

                <p className="meta">
                  {fillTemplate(ui.labelCombinations, {
                    N: String(calcResult.input.N),
                    n: String(calcResult.input.n),
                  })}{' '}
                  <code className="output" dir="ltr">
                    {formatBigInt(calcResult.totalWays, lang)}
                  </code>
                </p>

                <div className="actions">
                  <Copy common={common} text={calcCopySummary} />
                </div>

                <div className="stack">
                  <h3>{ui.chartHeading}</h3>
                  <svg
                    role="img"
                    aria-label={fillTemplate(ui.chartAriaLabel, {
                      N: String(calcResult.input.N),
                      K: String(calcResult.input.K),
                      n: String(calcResult.input.n),
                      k: String(calcResult.input.k),
                    })}
                    viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                    width="100%"
                    style={{ display: 'block', maxWidth: '100%', height: 'auto', direction: 'ltr' }}
                  >
                    {/* Horizontal gridlines and y-axis labels */}
                    {[0, 0.5, 1].map((frac) => {
                      const y = padTop + plotHeight * (1 - frac);
                      const tickVal = maxProb * frac;
                      return (
                        <g key={frac}>
                          <line
                            x1={padLeft}
                            y1={y}
                            x2={chartWidth - padRight}
                            y2={y}
                            stroke="var(--line, #cbd5e1)"
                            strokeWidth="1"
                            strokeDasharray={frac === 0 ? undefined : '3 3'}
                          />
                          <text
                            x={padLeft - 6}
                            y={y + 4}
                            textAnchor="end"
                            fontSize="11"
                            fill="currentColor"
                            opacity="0.75"
                          >
                            {formatPercent(tickVal, lang, maxProb < 0.05 ? 1 : 0)}
                          </text>
                        </g>
                      );
                    })}

                    {/* Bars */}
                    {calcResult.distribution.map((row, idx) => {
                      const h = (row.probability / maxProb) * plotHeight;
                      const xPos = padLeft + idx * stepWidth + (stepWidth - barWidth) / 2;
                      const yPos = padTop + plotHeight - h;
                      const isTarget = row.x === calcResult.input.k;
                      const isGreater = row.x > calcResult.input.k;
                      const fill = isTarget
                        ? 'var(--accent, #2563eb)'
                        : isGreater
                          ? 'var(--accent, #2563eb)'
                          : 'currentColor';
                      const fillOpacity = isTarget ? 1 : isGreater ? 0.42 : 0.25;
                      const showLabel =
                        idx % labelStride === 0 || idx === calcResult.distribution.length - 1;

                      return (
                        <g key={row.x}>
                          <rect
                            x={xPos}
                            y={yPos}
                            width={barWidth}
                            height={Math.max(h > 0 ? 1.5 : 0, h)}
                            rx={barCount <= 30 ? 3 : 0}
                            fill={fill}
                            fillOpacity={fillOpacity}
                            aria-label={`x=${row.x}: ${formatPercent(row.probability, lang, 2)}`}
                          />
                          {showLabel && (
                            <text
                              x={padLeft + idx * stepWidth + stepWidth / 2}
                              y={padTop + plotHeight + 16}
                              textAnchor="middle"
                              fontSize="11"
                              fontWeight={isTarget ? '700' : '400'}
                              fill="currentColor"
                              opacity={isTarget ? 1 : 0.78}
                            >
                              {row.x}
                            </text>
                          )}
                        </g>
                      );
                    })}

                    {/* X-axis title */}
                    <text
                      x={padLeft + plotWidth / 2}
                      y={chartHeight - 4}
                      textAnchor="middle"
                      fontSize="11"
                      fill="currentColor"
                      opacity="0.78"
                    >
                      {ui.chartXAxis}
                    </text>
                  </svg>
                </div>

                <div className="stack">
                  <h3>{ui.tableHeading}</h3>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th scope="col">{ui.colX}</th>
                          <th scope="col">{ui.colExact}</th>
                          <th scope="col">{ui.colAtMost}</th>
                          <th scope="col">{ui.colAtLeast}</th>
                          <th scope="col">{ui.colWays}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {calcResult.distribution.map((row) => {
                          const isTarget = row.x === calcResult.input.k;
                          return (
                            <tr
                              key={row.x}
                              style={isTarget ? highlightRowStyle : undefined}
                              aria-current={isTarget ? 'true' : undefined}
                            >
                              <td dir="ltr">{row.x}</td>
                              <td dir="ltr">{formatPercent(row.probability, lang, 2)}</td>
                              <td dir="ltr">{formatPercent(row.cumulativeAtMost, lang, 2)}</td>
                              <td dir="ltr">{formatPercent(row.cumulativeAtLeast, lang, 2)}</td>
                              <td dir="ltr">{formatBigInt(row.ways, lang)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : !calculation.ok ? (
              <p className="meta">{ui[calcErrorKey[calculation.error]]}</p>
            ) : null}
          </div>
        </div>
      ) : (
        <div
          id="panel-shuffler"
          role="tabpanel"
          aria-labelledby="tab-shuffler"
          className="split"
        >
          <div className="stack">
            <label>
              {ui.shufflerDeckLabel}
              <textarea
                rows={10}
                value={deckText}
                placeholder={ui.shufflerDeckPlaceholder}
                spellCheck={false}
                onChange={(e) => {
                  setDeckText(e.target.value);
                  if (shufflerError) setShufflerError('');
                }}
              />
              <span className="meta">{ui.shufflerDeckHint}</span>
            </label>

            <div className="pair">
              <label>
                {ui.shufflerDrawLabel}
                <input
                  type="number"
                  inputMode="numeric"
                  dir="ltr"
                  min={0}
                  max={MAX_DECK_SIZE}
                  step={1}
                  value={drawCountRaw}
                  onChange={(e) => {
                    setDrawCountRaw(e.target.value);
                    if (shufflerError) setShufflerError('');
                  }}
                />
              </label>

              <label>
                {ui.shufflerHighlightLabel}
                <input
                  type="text"
                  value={highlightTerm}
                  placeholder={ui.shufflerHighlightPlaceholder}
                  onChange={(e) => setHighlightTerm(e.target.value)}
                />
              </label>
            </div>

            {shufflerError && <p role="alert">{shufflerError}</p>}

            <div className="actions">
              <button
                type="button"
                className="btn primary"
                onClick={() => runShuffle(deckText, drawCountRaw)}
              >
                {ui.shufflerShuffleButton}
              </button>
              <button
                type="button"
                className="btn"
                disabled={!shufflerState || shufflerState.remaining.length === 0}
                onClick={handleDrawNext}
              >
                {ui.shufflerDrawNextButton}
              </button>
              <button type="button" className="btn" onClick={handleLoadDefaultDeck}>
                {ui.shufflerLoadDefaultButton}
              </button>
            </div>
          </div>

          <div className="stack panel">
            <h2>{ui.shufflerResultsHeading}</h2>

            {shufflerState ? (
              <div className="stack" aria-live="polite">
                <div className="row meta">
                  <span>
                    {ui.shufflerStatDeck}{' '}
                    <code className="output" dir="ltr">
                      {shufflerState.deckSize}
                    </code>
                  </span>
                  <span>
                    {ui.shufflerStatDrawn}{' '}
                    <code className="output" dir="ltr">
                      {shufflerState.hand.length}
                    </code>
                  </span>
                  <span>
                    {ui.shufflerStatRemaining}{' '}
                    <code className="output" dir="ltr">
                      {shufflerState.remaining.length}
                    </code>
                  </span>
                  {highlightTerm.trim().length > 0 && (
                    <span>
                      {ui.shufflerStatMatches}{' '}
                      <code className="output" dir="ltr">
                        {matchedCount}
                      </code>
                    </span>
                  )}
                </div>

                <div className="stack">
                  <h3>{ui.shufflerHandHeading}</h3>
                  {shufflerState.hand.length === 0 ? (
                    <p className="meta">{ui.shufflerEmptyHand}</p>
                  ) : (
                    <div style={chipGridStyle}>
                      {shufflerState.hand.map((card, index) => {
                        const matched = isCardMatch(card, highlightTerm);
                        return (
                          <span
                            key={`${card}-${index}`}
                            style={matched ? matchedChipStyle : cardChipStyle}
                          >
                            <span className="meta" dir="ltr">
                              {index + 1}.
                            </span>
                            <span>{card}</span>
                            {matched && (
                              <span className="meta">({ui.shufflerMatchedBadge})</span>
                            )}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="actions">
                  <Copy common={common} text={shufflerCopyText} />
                </div>

                <details>
                  <summary>
                    {fillTemplate(ui.shufflerRemainingHeading, {
                      count: String(shufflerState.remaining.length),
                    })}
                  </summary>
                  {shufflerState.remaining.length === 0 ? (
                    <p className="meta">{ui.shufflerRemainingEmpty}</p>
                  ) : (
                    <pre className="output" style={{ whiteSpace: 'pre-wrap' }}>
                      {shufflerState.remaining
                        .map((card, idx) => `${idx + 1}. ${card}`)
                        .join('\n')}
                    </pre>
                  )}
                </details>
              </div>
            ) : (
              <p className="meta">{ui.shufflerReady}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
