import { useState } from 'react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildLogisticCurvePoints,
  buildSingleSummary,
  buildTournamentSummary,
  calculateSeriesOdds,
  calculateSingleMatch,
  calculateTournamentPerformance,
  CURVE_MAX_DIFF,
  CURVE_MIN_DIFF,
  CURVE_STEP,
  DEFAULT_SINGLE_INPUT,
  DEFAULT_TOURNAMENT_GAMES,
  K_PRESETS,
  MATCH_PRESETS,
  MAX_GAMES,
  MAX_K,
  MAX_RATING,
  MIN_GAMES,
  MIN_K,
  MIN_RATING,
  MODE_ORDER,
  SERIES_FORMATS,
  type EloErrorCode,
  type EloMode,
  type MatchOutcomeKey,
  type MatchPresetId,
  type SeriesFormat,
  type TournamentGameInput,
} from './elo';

const MODE_LABEL_KEYS: Record<EloMode, string> = {
  single: 'modeSingle',
  tournament: 'modeTournament',
  series: 'modeSeries',
};

const OUTCOME_LABEL_KEYS: Record<MatchOutcomeKey, string> = {
  win: 'outcomeWin',
  draw: 'outcomeDraw',
  loss: 'outcomeLoss',
};

const RESULT_LABEL_KEYS: Record<MatchOutcomeKey, string> = {
  win: 'resultWin',
  draw: 'resultDraw',
  loss: 'resultLoss',
};

const SERIES_LABEL_KEYS: Record<SeriesFormat, string> = {
  3: 'seriesBo3',
  5: 'seriesBo5',
  7: 'seriesBo7',
  9: 'seriesBo9',
};

const ERROR_LABEL_KEYS: Record<EloErrorCode, string> = {
  invalidNumber: 'errorInvalidNumber',
  ratingOutOfRange: 'errorRatingOutOfRange',
  kOutOfRange: 'errorKOutOfRange',
  invalidScore: 'errorInvalidScore',
  noGames: 'errorNoGames',
  tooManyGames: 'errorTooManyGames',
  invalidSeriesLength: 'errorInvalidSeriesLength',
};

const OUTCOME_ORDER: readonly MatchOutcomeKey[] = ['win', 'draw', 'loss'];
const CURVE_POINTS = buildLogisticCurvePoints(CURVE_MIN_DIFF, CURVE_MAX_DIFF, CURVE_STEP);

type EditableGame = {
  id: string;
  opponentRating: string;
  result: MatchOutcomeKey;
};

function toEditableGames(items: readonly TournamentGameInput[]): EditableGame[] {
  return items.map((item) => ({
    id: item.id,
    opponentRating: String(item.opponentRating),
    result: item.result,
  }));
}

function parseField(raw: string): number {
  const trimmed = raw.trim();
  return trimmed === '' ? Number.NaN : Number(trimmed);
}

function formatProbPct(lang: AppProps['lang'], fraction: number): string {
  return `${formatNumber(lang, fraction * 100, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}%`;
}

function formatRating(lang: AppProps['lang'], value: number, digits = 2): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function formatSigned(lang: AppProps['lang'], value: number, digits = 2): string {
  const threshold = Math.pow(10, -digits) * 0.5;
  if (Math.abs(value) < threshold) {
    return formatNumber(lang, 0, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
  }
  const formatted = formatNumber(lang, Math.abs(value), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return value > 0 ? `+${formatted}` : `−${formatted}`;
}

function formatOddsRatio(lang: AppProps['lang'], ratio: number): string {
  if (!Number.isFinite(ratio)) return '∞ : 1';
  if (ratio >= 1) {
    return `${formatNumber(lang, ratio, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} : 1`;
  }
  const inv = ratio > 0 ? 1 / ratio : Number.POSITIVE_INFINITY;
  if (!Number.isFinite(inv)) return '1 : ∞';
  return `1 : ${formatNumber(lang, inv, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function LogisticCurve({
  lang,
  ui,
  ratingDiff,
  expectedA,
}: {
  lang: AppProps['lang'];
  ui: AppProps['ui'];
  ratingDiff: number;
  expectedA: number;
}) {
  const width = 600;
  const height = 260;
  const padLeft = 52;
  const padRight = 22;
  const padTop = 20;
  const padBottom = 42;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const toX = (diff: number): number =>
    padLeft + ((diff - CURVE_MIN_DIFF) / (CURVE_MAX_DIFF - CURVE_MIN_DIFF)) * plotW;
  const toY = (prob: number): number => padTop + (1 - prob) * plotH;

  const linePath = CURVE_POINTS.map(
    (pt, idx) => `${idx === 0 ? 'M' : 'L'}${toX(pt.diff).toFixed(2)},${toY(pt.expected).toFixed(2)}`,
  ).join(' ');

  const areaPath = `${linePath} L${toX(CURVE_MAX_DIFF).toFixed(2)},${toY(0).toFixed(2)} L${toX(CURVE_MIN_DIFF).toFixed(2)},${toY(0).toFixed(2)} Z`;

  const isClamped = ratingDiff < CURVE_MIN_DIFF || ratingDiff > CURVE_MAX_DIFF;
  const clampedDiff = Math.max(CURVE_MIN_DIFF, Math.min(CURVE_MAX_DIFF, ratingDiff));
  const markerX = toX(clampedDiff);
  const markerY = toY(expectedA);

  const xTicks: readonly number[] = [-800, -400, 0, 400, 800];
  const yTicks: readonly number[] = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="panel stack">
      <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
        <h3>{ui.curveHeading}</h3>
        <span className="meta" dir="ltr">
          {`${formatSigned(lang, ratingDiff, 0)} → ${formatProbPct(lang, expectedA)}`}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        height="auto"
        role="img"
        aria-label={ui.curveAriaLabel}
        style={{ display: 'block', maxWidth: '100%' }}
      >
        {yTicks.map((tick) => {
          const y = toY(tick);
          const isMid = tick === 0.5;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke={isMid ? 'var(--accent, #0f766e)' : 'var(--line, #cbd5e1)'}
                strokeWidth={isMid ? 1.2 : 1}
                strokeDasharray={isMid ? '5 4' : tick === 0 || tick === 1 ? undefined : '2 3'}
                opacity={isMid ? 0.55 : 0.8}
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill="var(--muted, #64748b)"
              >
                {formatPercent(lang, tick)}
              </text>
            </g>
          );
        })}

        {xTicks.map((tick) => {
          const x = toX(tick);
          const isZero = tick === 0;
          const label = tick > 0 ? `+${tick}` : String(tick);
          return (
            <g key={tick}>
              <line
                x1={x}
                y1={padTop}
                x2={x}
                y2={padTop + plotH}
                stroke={isZero ? 'var(--accent, #0f766e)' : 'var(--line, #cbd5e1)'}
                strokeWidth={isZero ? 1.2 : 1}
                strokeDasharray={isZero ? '5 4' : '2 3'}
                opacity={isZero ? 0.45 : 0.7}
              />
              <text
                x={x}
                y={padTop + plotH + 17}
                textAnchor="middle"
                fontSize="11"
                fill="var(--muted, #64748b)"
              >
                {label}
              </text>
            </g>
          );
        })}

        <path d={areaPath} fill="var(--accent, #0f766e)" opacity={0.1} />
        <path
          d={linePath}
          fill="none"
          stroke="var(--accent, #0f766e)"
          strokeWidth={2.5}
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        <line
          x1={markerX}
          y1={padTop}
          x2={markerX}
          y2={padTop + plotH}
          stroke="var(--warn, #d97706)"
          strokeWidth={1.5}
          strokeDasharray="4 3"
        />
        <line
          x1={padLeft}
          y1={markerY}
          x2={width - padRight}
          y2={markerY}
          stroke="var(--warn, #d97706)"
          strokeWidth={1.5}
          strokeDasharray="4 3"
        />

        <circle
          cx={markerX}
          cy={markerY}
          r={6}
          fill="var(--warn, #d97706)"
          stroke="var(--surface, #ffffff)"
          strokeWidth={2}
        />

        <text
          x={padLeft + plotW / 2}
          y={height - 6}
          textAnchor="middle"
          fontSize="11"
          fill="var(--muted, #64748b)"
        >
          {ui.curveXAxisLabel}
        </text>
      </svg>

      <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
        <span className="meta">{ui.curveLegendEqual}</span>
        <span className="meta">{ui.curveLegend400}</span>
        <span className="meta">{ui.curveLegend800}</span>
      </div>
      {isClamped && <span className="meta">{ui.curveClampedNote}</span>}
    </div>
  );
}

function ProbabilitySplitBar({
  lang,
  labelA,
  labelB,
  probA,
  probB,
}: {
  lang: AppProps['lang'];
  labelA: string;
  labelB: string;
  probA: number;
  probB: number;
}) {
  const pctA = Math.max(0, Math.min(100, probA * 100));
  return (
    <div className="stack">
      <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
        <span className="meta">
          {labelA}: <strong dir="ltr">{formatProbPct(lang, probA)}</strong>
        </span>
        <span className="meta">
          {labelB}: <strong dir="ltr">{formatProbPct(lang, probB)}</strong>
        </span>
      </div>
      <div
        style={{
          display: 'flex',
          width: '100%',
          height: '14px',
          borderRadius: '999px',
          overflow: 'hidden',
          background: 'var(--line, #e2e8f0)',
        }}
        aria-hidden="true"
      >
        <div
          style={{
            width: `${pctA}%`,
            height: '100%',
            background: 'var(--accent, #0f766e)',
            transition: 'width 160ms ease',
          }}
        />
        <div
          style={{
            width: `${100 - pctA}%`,
            height: '100%',
            background: 'var(--warn, #d97706)',
            transition: 'width 160ms ease',
          }}
        />
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<EloMode>('single');

  // Single match state
  const [presetId, setPresetId] = useState<MatchPresetId | 'custom'>('equal');
  const [ratingA, setRatingA] = useState<string>(String(DEFAULT_SINGLE_INPUT.ratingA));
  const [ratingB, setRatingB] = useState<string>(String(DEFAULT_SINGLE_INPUT.ratingB));
  const [kFactorA, setKFactorA] = useState<string>(String(DEFAULT_SINGLE_INPUT.kFactorA));
  const [kFactorB, setKFactorB] = useState<string>(String(DEFAULT_SINGLE_INPUT.kFactorB ?? 32));
  const [independentK, setIndependentK] = useState<boolean>(
    Boolean(DEFAULT_SINGLE_INPUT.independentK),
  );
  const [outcome, setOutcome] = useState<MatchOutcomeKey>(DEFAULT_SINGLE_INPUT.outcome);

  // Tournament state
  const [tourneyRating, setTourneyRating] = useState<string>('1650');
  const [tourneyK, setTourneyK] = useState<string>('20');
  const [games, setGames] = useState<EditableGame[]>(() =>
    toEditableGames(DEFAULT_TOURNAMENT_GAMES),
  );
  const [nextGameSeq, setNextGameSeq] = useState<number>(DEFAULT_TOURNAMENT_GAMES.length + 1);

  // Series state
  const [bestOf, setBestOf] = useState<SeriesFormat>(3);

  const singleResult = calculateSingleMatch({
    ratingA: parseField(ratingA),
    ratingB: parseField(ratingB),
    kFactorA: parseField(kFactorA),
    kFactorB: parseField(kFactorB),
    independentK,
    outcome,
  });

  const tournamentResult = calculateTournamentPerformance({
    playerRating: parseField(tourneyRating),
    kFactor: parseField(tourneyK),
    games: games.map((game) => ({
      id: game.id,
      opponentRating: parseField(game.opponentRating),
      result: game.result,
    })),
  });

  const seriesResult = calculateSeriesOdds({
    ratingA: parseField(ratingA),
    ratingB: parseField(ratingB),
    bestOf,
  });

  const applyPreset = (id: MatchPresetId) => {
    const preset = MATCH_PRESETS.find((item) => item.id === id);
    if (!preset) return;
    setPresetId(id);
    setRatingA(String(preset.ratingA));
    setRatingB(String(preset.ratingB));
    setKFactorA(String(preset.kFactorA));
    setKFactorB(String(preset.kFactorB));
    setIndependentK(preset.independentK);
    setOutcome(preset.outcome);
  };

  const resetSingleDefaults = () => {
    applyPreset('equal');
  };

  const resetTournamentDefaults = () => {
    setTourneyRating('1650');
    setTourneyK('20');
    setGames(toEditableGames(DEFAULT_TOURNAMENT_GAMES));
    setNextGameSeq(DEFAULT_TOURNAMENT_GAMES.length + 1);
  };

  const addGame = () => {
    if (games.length >= MAX_GAMES) return;
    const defaultOpp = Number.isFinite(parseField(tourneyRating))
      ? Math.max(MIN_RATING, Math.min(MAX_RATING, Math.round(parseField(tourneyRating))))
      : 1500;
    setGames((prev) => [
      ...prev,
      {
        id: `game-${nextGameSeq}`,
        opponentRating: String(defaultOpp),
        result: 'win',
      },
    ]);
    setNextGameSeq((seq) => seq + 1);
  };

  const updateGame = (id: string, field: keyof Omit<EditableGame, 'id'>, value: string) => {
    setGames((prev) =>
      prev.map((game) =>
        game.id === id
          ? {
              ...game,
              [field]: field === 'result' ? (value as MatchOutcomeKey) : value,
            }
          : game,
      ),
    );
  };

  const removeGame = (id: string) => {
    setGames((prev) => (prev.length > MIN_GAMES ? prev.filter((game) => game.id !== id) : prev));
  };

  const singleSummaryText = singleResult.ok
    ? buildSingleSummary(singleResult.value, {
        heading: ui.resultsHeading,
        playerA: ui.playerAShort,
        playerB: ui.playerBShort,
        ratingDiff: ui.ratingDiffLabel,
        expectedLabel: ui.expectedWinALabel,
        outcomeLabel: ui.outcomeLabel,
        deltaLabel: ui.colDelta,
        newRatingLabel: ui.newRatingLabel,
        zeroSumLabel: ui.zeroSumLabel,
        kLabel: 'K',
      })
    : '';

  const tournamentSummaryText = tournamentResult.ok
    ? buildTournamentSummary(tournamentResult.value, {
        heading: ui.tournamentSummaryHeading,
        playerRating: ui.tournamentPlayerRatingLabel,
        kLabel: 'K',
        gamesLabel: ui.gamesPlayedLabel,
        winShort: ui.winShort,
        drawShort: ui.drawShort,
        lossShort: ui.lossShort,
        avgOppLabel: ui.avgOpponentLabel,
        actualScoreLabel: ui.actualScoreLabel,
        expectedScoreLabel: ui.expectedScoreLabel,
        deltaLabel: ui.totalDeltaLabel,
        newRatingLabel: ui.newRatingLabel,
        tprLabel: ui.tprLabel,
        allWinsNote: ui.tprSummaryAllWins,
        allLossesNote: ui.tprSummaryAllLosses,
      })
    : '';

  const currentKNum = parseField(kFactorA);

  return (
    <div className="stack">
      <div className="stack">
        <span className="meta">{ui.modeLabel}</span>
        <div className="actions" role="tablist" aria-label={ui.modeLabel}>
          {MODE_ORDER.map((modeKey) => (
            <button
              key={modeKey}
              type="button"
              role="tab"
              aria-selected={mode === modeKey}
              className={mode === modeKey ? 'btn primary' : 'btn'}
              onClick={() => setMode(modeKey)}
            >
              {ui[MODE_LABEL_KEYS[modeKey]]}
            </button>
          ))}
        </div>
      </div>

      {(mode === 'single' || mode === 'series') && (
        <div className="stack">
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions" role="group" aria-label={ui.presetsLabel}>
            {MATCH_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={presetId === preset.id ? 'btn primary' : 'btn'}
                aria-pressed={presetId === preset.id}
                onClick={() => applyPreset(preset.id)}
              >
                {ui[preset.labelKey]}
              </button>
            ))}
          </div>
        </div>
      )}

      {mode === 'single' && (
        <>
          <div className="split">
            <div className="stack">
              <h2>{ui.inputsHeading}</h2>

              <div className="pair">
                <label>
                  {ui.playerALabel}
                  <input
                    type="number"
                    min={MIN_RATING}
                    max={MAX_RATING}
                    step="any"
                    value={ratingA}
                    onChange={(e) => {
                      setRatingA(e.target.value);
                      setPresetId('custom');
                    }}
                  />
                </label>
                <label>
                  {ui.playerBLabel}
                  <input
                    type="number"
                    min={MIN_RATING}
                    max={MAX_RATING}
                    step="any"
                    value={ratingB}
                    onChange={(e) => {
                      setRatingB(e.target.value);
                      setPresetId('custom');
                    }}
                  />
                </label>
              </div>

              <div className="panel stack">
                <span className="meta">{ui.kPresetsLabel}</span>
                <div className="actions" role="group" aria-label={ui.kPresetsLabel}>
                  {K_PRESETS.map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      className={currentKNum === preset.value ? 'btn primary' : 'btn'}
                      aria-pressed={currentKNum === preset.value}
                      onClick={() => {
                        setKFactorA(String(preset.value));
                        if (!independentK) setKFactorB(String(preset.value));
                        setPresetId('custom');
                      }}
                    >
                      {ui[preset.labelKey]}
                    </button>
                  ))}
                </div>

                <div className="pair">
                  <label>
                    {independentK ? ui.kFactorALabel : ui.kFactorLabel}
                    <input
                      type="number"
                      min={MIN_K}
                      max={MAX_K}
                      step={1}
                      value={kFactorA}
                      onChange={(e) => {
                        setKFactorA(e.target.value);
                        setPresetId('custom');
                      }}
                    />
                  </label>
                  {independentK && (
                    <label>
                      {ui.kFactorBLabel}
                      <input
                        type="number"
                        min={MIN_K}
                        max={MAX_K}
                        step={1}
                        value={kFactorB}
                        onChange={(e) => {
                          setKFactorB(e.target.value);
                          setPresetId('custom');
                        }}
                      />
                    </label>
                  )}
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <input
                    type="checkbox"
                    checked={independentK}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setIndependentK(next);
                      if (next && !Number.isFinite(parseField(kFactorB))) {
                        setKFactorB(kFactorA);
                      }
                      setPresetId('custom');
                    }}
                    style={{ width: 'auto' }}
                  />
                  <span>{ui.independentKLabel}</span>
                </label>
              </div>

              <div className="stack">
                <span className="meta">{ui.outcomeLabel}</span>
                <div className="actions" role="group" aria-label={ui.outcomeLabel}>
                  {OUTCOME_ORDER.map((key) => (
                    <button
                      key={key}
                      type="button"
                      className={outcome === key ? 'btn primary' : 'btn'}
                      aria-pressed={outcome === key}
                      onClick={() => setOutcome(key)}
                    >
                      {ui[OUTCOME_LABEL_KEYS[key]]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="actions">
                <button type="button" className="btn" onClick={resetSingleDefaults}>
                  {ui.resetDefaults}
                </button>
              </div>
            </div>

            <div className="panel stack">
              <h2>{ui.resultsHeading}</h2>

              {singleResult.ok ? (
                <div className="stack" aria-live="polite">
                  <div className="pair">
                    <div className="stack">
                      <span className="meta">{ui.expectedWinALabel}</span>
                      <span className="stat" dir="ltr">
                        {formatProbPct(lang, singleResult.value.expectedA)}
                      </span>
                    </div>
                    <div className="stack">
                      <span className="meta">{ui.deltaALabel}</span>
                      <span className="stat" dir="ltr">
                        {formatSigned(lang, singleResult.value.deltaA, 2)}
                      </span>
                    </div>
                  </div>

                  <ProbabilitySplitBar
                    lang={lang}
                    labelA={ui.playerAShort}
                    labelB={ui.playerBShort}
                    probA={singleResult.value.expectedA}
                    probB={singleResult.value.expectedB}
                  />

                  <div className="row">
                    <span className="meta">{ui.ratingDiffLabel}</span>
                    <strong dir="ltr">{formatSigned(lang, singleResult.value.ratingDiff, 1)}</strong>
                  </div>
                  <div className="row">
                    <span className="meta">{ui.fairOddsLabel}</span>
                    <strong dir="ltr">{formatOddsRatio(lang, singleResult.value.oddsRatioA)}</strong>
                  </div>
                  <div className="row">
                    <span className="meta">{ui.newRatingALabel}</span>
                    <strong dir="ltr">{formatRating(lang, singleResult.value.newRatingA, 2)}</strong>
                  </div>
                  <div className="row">
                    <span className="meta">{ui.deltaBLabel}</span>
                    <strong dir="ltr">{formatSigned(lang, singleResult.value.deltaB, 2)}</strong>
                  </div>
                  <div className="row">
                    <span className="meta">{ui.newRatingBLabel}</span>
                    <strong dir="ltr">{formatRating(lang, singleResult.value.newRatingB, 2)}</strong>
                  </div>
                  <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                    <span className="meta">{ui.zeroSumLabel}</span>
                    <code className="output" dir="ltr">
                      {formatSigned(lang, singleResult.value.zeroSumDiff, 2)}
                    </code>
                  </div>
                  <span className="meta">
                    {singleResult.value.isZeroSum ? ui.zeroSumExact : ui.zeroSumIndependent}
                  </span>

                  <div className="actions">
                    <Copy common={common} text={singleSummaryText}>
                      {ui.copySummary}
                    </Copy>
                  </div>
                </div>
              ) : (
                <p role="alert">{ui[ERROR_LABEL_KEYS[singleResult.error]]}</p>
              )}
            </div>
          </div>

          {singleResult.ok && (
            <>
              <div className="panel stack">
                <h2>{ui.whatIfHeading}</h2>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colOutcome}</th>
                        <th>{ui.colScore}</th>
                        <th>{ui.colDeltaA}</th>
                        <th>{ui.colNewA}</th>
                        <th>{ui.colDeltaB}</th>
                        <th>{ui.colNewB}</th>
                        <th>{ui.colZeroSum}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {singleResult.value.whatIf.map((row) => (
                        <tr
                          key={row.outcome}
                          style={
                            row.outcome === singleResult.value.outcome
                              ? { fontWeight: 600 }
                              : undefined
                          }
                        >
                          <td>{ui[OUTCOME_LABEL_KEYS[row.outcome]]}</td>
                          <td dir="ltr">{`${formatNumber(lang, row.scoreA)} – ${formatNumber(lang, row.scoreB)}`}</td>
                          <td dir="ltr">{formatSigned(lang, row.deltaA, 2)}</td>
                          <td dir="ltr">{formatRating(lang, row.newRatingA, 2)}</td>
                          <td dir="ltr">{formatSigned(lang, row.deltaB, 2)}</td>
                          <td dir="ltr">{formatRating(lang, row.newRatingB, 2)}</td>
                          <td dir="ltr">{formatSigned(lang, row.zeroSumDiff, 2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <LogisticCurve
                lang={lang}
                ui={ui}
                ratingDiff={singleResult.value.ratingDiff}
                expectedA={singleResult.value.expectedA}
              />
            </>
          )}
        </>
      )}

      {mode === 'tournament' && (
        <div className="stack">
          <div className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2>{ui.tournamentInputsHeading}</h2>
              <div className="actions">
                <button
                  type="button"
                  className="btn primary"
                  disabled={games.length >= MAX_GAMES}
                  onClick={addGame}
                >
                  {ui.addGame}
                </button>
                <button type="button" className="btn" onClick={resetTournamentDefaults}>
                  {ui.resetDefaults}
                </button>
              </div>
            </div>

            <span className="meta">{ui.tournamentLimitNote}</span>

            <div className="pair">
              <label>
                {ui.tournamentPlayerRatingLabel}
                <input
                  type="number"
                  min={MIN_RATING}
                  max={MAX_RATING}
                  step="any"
                  value={tourneyRating}
                  onChange={(e) => setTourneyRating(e.target.value)}
                />
              </label>
              <label>
                {ui.kFactorLabel}
                <input
                  type="number"
                  min={MIN_K}
                  max={MAX_K}
                  step={1}
                  value={tourneyK}
                  onChange={(e) => setTourneyK(e.target.value)}
                />
              </label>
            </div>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colGame}</th>
                    <th>{ui.colOpponentRating}</th>
                    <th>{ui.colResult}</th>
                    <th>{ui.colExpected}</th>
                    <th>{ui.colDelta}</th>
                    <th>{ui.colActions}</th>
                  </tr>
                </thead>
                <tbody>
                  {games.map((game, idx) => {
                    const computed = tournamentResult.ok
                      ? tournamentResult.value.games[idx]
                      : undefined;
                    return (
                      <tr key={game.id}>
                        <td dir="ltr">{idx + 1}</td>
                        <td>
                          <input
                            type="number"
                            aria-label={`${ui.colOpponentRating} ${idx + 1}`}
                            min={MIN_RATING}
                            max={MAX_RATING}
                            step="any"
                            value={game.opponentRating}
                            onChange={(e) =>
                              updateGame(game.id, 'opponentRating', e.target.value)
                            }
                            style={{ width: '6.5rem' }}
                          />
                        </td>
                        <td>
                          <select
                            aria-label={`${ui.colResult} ${idx + 1}`}
                            value={game.result}
                            onChange={(e) => updateGame(game.id, 'result', e.target.value)}
                            style={{ minWidth: '7rem' }}
                          >
                            {OUTCOME_ORDER.map((resKey) => (
                              <option key={resKey} value={resKey}>
                                {ui[RESULT_LABEL_KEYS[resKey]]}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td dir="ltr">
                          {computed ? formatProbPct(lang, computed.expected) : '—'}
                        </td>
                        <td dir="ltr">{computed ? formatSigned(lang, computed.delta, 2) : '—'}</td>
                        <td>
                          <button
                            type="button"
                            className="btn"
                            disabled={games.length <= MIN_GAMES}
                            onClick={() => removeGame(game.id)}
                          >
                            {ui.removeGame}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {!tournamentResult.ok && (
              <p role="alert">{ui[ERROR_LABEL_KEYS[tournamentResult.error]]}</p>
            )}
          </div>

          {tournamentResult.ok && (
            <div className="panel stack" aria-live="polite">
              <h2>{ui.tournamentSummaryHeading}</h2>
              <div className="pair">
                <div className="stack">
                  <span className="meta">{ui.tprLabel}</span>
                  <span className="stat" dir="ltr">
                    {tournamentResult.value.tprStatus === 'exact' &&
                    tournamentResult.value.tprRating !== null
                      ? formatRating(lang, tournamentResult.value.tprRating, 1)
                      : tournamentResult.value.tprStatus === 'allWins'
                        ? ui.tprAllWinsLabel.replace(
                            '{val}',
                            formatRating(lang, tournamentResult.value.fideReferenceTpr, 0),
                          )
                        : ui.tprAllLossesLabel.replace(
                            '{val}',
                            formatRating(lang, tournamentResult.value.fideReferenceTpr, 0),
                          )}
                  </span>
                </div>
                <div className="stack">
                  <span className="meta">{ui.totalDeltaLabel}</span>
                  <span className="stat" dir="ltr">
                    {formatSigned(lang, tournamentResult.value.totalDelta, 2)}
                  </span>
                </div>
              </div>

              <span className="meta">
                {tournamentResult.value.tprStatus === 'exact'
                  ? ui.tprExactNote
                  : tournamentResult.value.tprStatus === 'allWins'
                    ? ui.tprAllWinsNote
                    : ui.tprAllLossesNote}
              </span>

              <div className="pair">
                <div className="stack">
                  <div className="row">
                    <span className="meta">{ui.recordLabel}</span>
                    <strong dir="ltr">
                      {`${tournamentResult.value.wins}${ui.winShort} / ${tournamentResult.value.draws}${ui.drawShort} / ${tournamentResult.value.losses}${ui.lossShort}`}
                    </strong>
                  </div>
                  <div className="row">
                    <span className="meta">{ui.avgOpponentLabel}</span>
                    <strong dir="ltr">
                      {formatRating(lang, tournamentResult.value.averageOpponentRating, 1)}
                    </strong>
                  </div>
                  <div className="row">
                    <span className="meta">{ui.newRatingLabel}</span>
                    <strong dir="ltr">
                      {formatRating(lang, tournamentResult.value.newRating, 2)}
                    </strong>
                  </div>
                </div>
                <div className="stack">
                  <div className="row">
                    <span className="meta">{ui.actualScoreLabel}</span>
                    <strong dir="ltr">
                      {`${formatRating(lang, tournamentResult.value.actualScore, 1)} / ${tournamentResult.value.totalGames} (${formatProbPct(lang, tournamentResult.value.scoreFraction)})`}
                    </strong>
                  </div>
                  <div className="row">
                    <span className="meta">{ui.expectedScoreLabel}</span>
                    <strong dir="ltr">
                      {`${formatRating(lang, tournamentResult.value.expectedScore, 2)} / ${tournamentResult.value.totalGames} (${formatProbPct(lang, tournamentResult.value.expectedFraction)})`}
                    </strong>
                  </div>
                  <div className="row">
                    <span className="meta">{ui.performanceDiffLabel}</span>
                    <strong dir="ltr">
                      {formatSigned(lang, tournamentResult.value.performanceDiff, 2)}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="actions">
                <Copy common={common} text={tournamentSummaryText}>
                  {ui.copySummary}
                </Copy>
              </div>
            </div>
          )}
        </div>
      )}

      {mode === 'series' && (
        <>
          <div className="split">
            <div className="stack">
              <h2>{ui.seriesInputsHeading}</h2>

              <div className="pair">
                <label>
                  {ui.playerALabel}
                  <input
                    type="number"
                    min={MIN_RATING}
                    max={MAX_RATING}
                    step="any"
                    value={ratingA}
                    onChange={(e) => {
                      setRatingA(e.target.value);
                      setPresetId('custom');
                    }}
                  />
                </label>
                <label>
                  {ui.playerBLabel}
                  <input
                    type="number"
                    min={MIN_RATING}
                    max={MAX_RATING}
                    step="any"
                    value={ratingB}
                    onChange={(e) => {
                      setRatingB(e.target.value);
                      setPresetId('custom');
                    }}
                  />
                </label>
              </div>

              <div className="stack">
                <span className="meta">{ui.seriesFormatLabel}</span>
                <div className="actions" role="group" aria-label={ui.seriesFormatLabel}>
                  {SERIES_FORMATS.map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      className={bestOf === fmt ? 'btn primary' : 'btn'}
                      aria-pressed={bestOf === fmt}
                      onClick={() => setBestOf(fmt)}
                    >
                      {ui[SERIES_LABEL_KEYS[fmt]]}
                    </button>
                  ))}
                </div>
              </div>

              <span className="meta">{ui.seriesNoteNoDraws}</span>
            </div>

            <div className="panel stack">
              <h2>{ui.seriesResultsHeading}</h2>
              {seriesResult.ok ? (
                <div className="stack" aria-live="polite">
                  <div className="pair">
                    <div className="stack">
                      <span className="meta">{ui.seriesWinProbALabel}</span>
                      <span className="stat" dir="ltr">
                        {formatProbPct(lang, seriesResult.value.seriesWinProbA)}
                      </span>
                    </div>
                    <div className="stack">
                      <span className="meta">{ui.seriesWinProbBLabel}</span>
                      <span className="stat" dir="ltr">
                        {formatProbPct(lang, seriesResult.value.seriesWinProbB)}
                      </span>
                    </div>
                  </div>

                  <ProbabilitySplitBar
                    lang={lang}
                    labelA={ui.playerAShort}
                    labelB={ui.playerBShort}
                    probA={seriesResult.value.seriesWinProbA}
                    probB={seriesResult.value.seriesWinProbB}
                  />

                  <div className="row">
                    <span className="meta">{ui.seriesSingleGameLabel}</span>
                    <strong dir="ltr">
                      {formatProbPct(lang, seriesResult.value.singleGameWinProbA)}
                    </strong>
                  </div>
                  <div className="row">
                    <span className="meta">{ui.ratingDiffLabel}</span>
                    <strong dir="ltr">{formatSigned(lang, seriesResult.value.ratingDiff, 1)}</strong>
                  </div>
                  <div className="row">
                    <span className="meta">{ui.seriesExpectedGamesLabel}</span>
                    <strong dir="ltr">{formatRating(lang, seriesResult.value.expectedGames, 2)}</strong>
                  </div>
                  <span className="meta">
                    {ui.seriesFirstToNote.replace('{wins}', String(seriesResult.value.winsNeeded))}
                  </span>
                </div>
              ) : (
                <p role="alert">{ui[ERROR_LABEL_KEYS[seriesResult.error]]}</p>
              )}
            </div>
          </div>

          {seriesResult.ok && (
            <>
              <div className="split">
                <div className="panel stack">
                  <h2>{ui.scorelinesHeading}</h2>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>{ui.colScoreline}</th>
                          <th>{ui.colWinner}</th>
                          <th>{ui.colProbability}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {seriesResult.value.scorelines.map((line) => (
                          <tr key={`${line.scoreA}-${line.scoreB}`}>
                            <td dir="ltr">{`${line.scoreA} – ${line.scoreB}`}</td>
                            <td>{line.winner === 'a' ? ui.playerAShort : ui.playerBShort}</td>
                            <td dir="ltr">{formatProbPct(lang, line.probability)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="panel stack">
                  <h2>{ui.seriesComparisonHeading}</h2>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>{ui.colFormat}</th>
                          <th>{ui.colFirstTo}</th>
                          <th>{ui.colSeriesWinA}</th>
                          <th>{ui.colSeriesWinB}</th>
                          <th>{ui.colExpectedGames}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {seriesResult.value.comparison.map((row) => (
                          <tr
                            key={row.bestOf}
                            style={
                              row.bestOf === seriesResult.value.bestOf
                                ? { fontWeight: 600 }
                                : undefined
                            }
                          >
                            <td>{ui[SERIES_LABEL_KEYS[row.bestOf]]}</td>
                            <td dir="ltr">{row.winsNeeded}</td>
                            <td dir="ltr">{formatProbPct(lang, row.winProbabilityA)}</td>
                            <td dir="ltr">{formatProbPct(lang, row.winProbabilityB)}</td>
                            <td dir="ltr">{formatRating(lang, row.expectedGames, 2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <LogisticCurve
                lang={lang}
                ui={ui}
                ratingDiff={seriesResult.value.ratingDiff}
                expectedA={seriesResult.value.singleGameWinProbA}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}
