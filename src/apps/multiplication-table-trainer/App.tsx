import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsExchange,
  IconCalculator,
  IconCheck,
  IconCircleCheck,
  IconClock,
  IconInfoCircle,
  IconPlayerPlay,
  IconPrinter,
  IconRefresh,
  IconSparkles,
  IconStar,
  IconStarFilled,
  IconTable,
  IconX,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  buildMultiplicationGrid,
  buildReferenceChartText,
  clampFactor,
  computeQuizStats,
  DEFAULT_FOCUS_TABLES,
  DEFAULT_SELECTED_A,
  DEFAULT_SELECTED_B,
  DEFAULT_TABLE_RANGE,
  DRILL_LENGTHS,
  evaluateAttempt,
  factKey,
  FOCUS_TABLE_MAX,
  FOCUS_TABLE_MIN,
  getCellFlags,
  getFactBreakdown,
  getFilterFactorOptions,
  getQuizTargetCount,
  normalizeFocusTables,
  parseUserAnswer,
  pickNextQuestion,
  SPRINT_DURATION_SECONDS,
  TABLE_RANGES,
  type DrillLength,
  type ParityFilter,
  type QuizAttempt,
  type QuizMode,
  type QuizQuestion,
  type TableRange,
} from './timesTable';

type StudioTab = 'explorer' | 'quiz';

type FeedbackState = {
  correct: boolean;
  a: number;
  b: number;
  expected: number;
  userAnswer: number;
  streak: number;
};

const MTT_STYLES = `
.mtt-root { --mtt-accent: #2563eb; --mtt-accent-soft: rgba(37, 99, 235, 0.14); --mtt-partner: #d97706; --mtt-partner-soft: rgba(217, 119, 6, 0.2); --mtt-square: #059669; --mtt-bad: #dc2626; --mtt-bad-soft: rgba(220, 38, 38, 0.12); --mtt-good: #16a34a; --mtt-good-soft: rgba(22, 163, 74, 0.13); }
.mtt-grid-table { border-collapse: separate; border-spacing: 2px; width: max-content; min-width: 100%; direction: ltr; }
.mtt-grid-table th, .mtt-grid-table td { padding: 0; text-align: center; vertical-align: middle; }
.mtt-axis-head { min-width: 2rem; height: 2rem; font-size: 0.78rem; font-weight: 700; border-radius: 6px; padding: 0.15rem 0.3rem; font-variant-numeric: tabular-nums; transition: background-color 120ms ease, color 120ms ease; }
.mtt-axis-active { background: var(--mtt-accent); color: #ffffff; }
.mtt-cell-btn { display: inline-flex; align-items: center; justify-content: center; width: 100%; min-width: 2.05rem; height: 2.05rem; padding: 0 0.2rem; border: 1.5px solid transparent; border-radius: 6px; background: transparent; color: inherit; font-size: 0.8rem; font-weight: 600; font-variant-numeric: tabular-nums; cursor: pointer; transition: transform 90ms ease, border-color 120ms ease, opacity 120ms ease, background-color 120ms ease; }
.mtt-cell-btn:hover { transform: scale(1.06); z-index: 2; border-color: var(--mtt-accent); }
.mtt-cell-btn:focus-visible { outline: 2px solid var(--mtt-accent); outline-offset: 1px; z-index: 3; }
.mtt-compact .mtt-cell-btn { min-width: 1.78rem; height: 1.78rem; font-size: 0.72rem; }
.mtt-compact .mtt-axis-head { min-width: 1.78rem; height: 1.78rem; font-size: 0.7rem; }
.mtt-badge { display: inline-flex; align-items: center; gap: 0.3rem; padding: 0.24rem 0.58rem; border-radius: 999px; font-size: 0.78rem; font-weight: 600; border: 1px solid rgba(125, 125, 125, 0.28); }
.mtt-factor-chip { display: inline-flex; align-items: center; justify-content: center; min-width: 1.9rem; padding: 0.2rem 0.45rem; border-radius: 6px; font-size: 0.82rem; font-weight: 600; font-variant-numeric: tabular-nums; border: 1px solid rgba(125, 125, 125, 0.25); background: rgba(37, 99, 235, 0.08); }
.mtt-stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(112px, 1fr)); gap: 0.65rem; }
.mtt-choice-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.65rem; }
.mtt-choice-btn { min-height: 3.35rem; font-size: 1.25rem; font-weight: 700; font-variant-numeric: tabular-nums; direction: ltr; justify-content: center; }
.mtt-progress-track { width: 100%; height: 8px; border-radius: 999px; background: rgba(125, 125, 125, 0.2); overflow: hidden; }
.mtt-progress-fill { height: 100%; border-radius: 999px; background: var(--mtt-accent); transition: width 180ms ease; }
.mtt-print-header { display: none; }
@media (max-width: 520px) {
  .mtt-equation-xl { font-size: 1.95rem !important; }
  .mtt-choice-btn { min-height: 3rem; font-size: 1.1rem; }
}
@media print {
  body * { visibility: hidden !important; }
  .mtt-print-area, .mtt-print-area * { visibility: visible !important; }
  .mtt-print-area { position: fixed !important; inset: 0 !important; width: 100% !important; padding: 12mm !important; background: #ffffff !important; color: #000000 !important; border: none !important; box-shadow: none !important; z-index: 9999 !important; }
  .mtt-no-print { display: none !important; }
  .mtt-print-header { display: block !important; margin-bottom: 10px !important; }
  .mtt-grid-table { border-collapse: collapse !important; width: 100% !important; }
  .mtt-grid-table th, .mtt-grid-table td { border: 1px solid #222222 !important; }
  .mtt-cell-btn { background: #ffffff !important; color: #000000 !important; border: none !important; border-radius: 0 !important; min-width: 0 !important; height: 1.85rem !important; opacity: 1 !important; }
  .mtt-axis-head { background: #eeeeee !important; color: #000000 !important; border-radius: 0 !important; }
}
`;

function DotArraySvg({
  a,
  b,
  isSquare,
  ariaLabel,
}: {
  a: number;
  b: number;
  isSquare: boolean;
  ariaLabel: string;
}) {
  const maxDim = Math.max(a, b, 1);
  const cell = maxDim <= 6 ? 34 : maxDim <= 10 ? 26 : maxDim <= 12 ? 22 : maxDim <= 15 ? 18 : 14;
  const radius = Math.max(3.6, Math.min(10.5, cell * 0.34));
  const padLeft = 28;
  const padTop = 26;
  const padRight = 14;
  const padBottom = 14;
  const width = padLeft + b * cell + padRight;
  const height = padTop + a * cell + padBottom;
  const stepTick = maxDim > 12 ? 2 : 1;

  const rowIndices: number[] = Array.from({ length: a }, (_, idx) => idx);
  const colIndices: number[] = Array.from({ length: b }, (_, idx) => idx);

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox={`0 0 ${width} ${height}`}
      style={{
        width: '100%',
        maxWidth: `${Math.max(280, Math.min(440, width))}px`,
        height: 'auto',
        display: 'block',
        marginInline: 'auto',
        direction: 'ltr',
      }}
    >
      {/* Subtle row bands to emphasize "a groups of b" */}
      {rowIndices.map((r) => {
        const bandY = padTop + r * cell;
        return (
          <rect
            key={`band-${r}`}
            x={padLeft}
            y={bandY + 1}
            width={b * cell}
            height={cell - 2}
            rx={Math.min(6, cell * 0.25)}
            fill={
              isSquare
                ? r % 2 === 0
                  ? 'rgba(5, 150, 105, 0.12)'
                  : 'rgba(5, 150, 105, 0.05)'
                : r % 2 === 0
                  ? 'rgba(37, 99, 235, 0.11)'
                  : 'rgba(13, 148, 136, 0.06)'
            }
          />
        );
      })}

      {/* Column axis numbers */}
      {colIndices.map((c) => {
        const label = c + 1;
        if (stepTick > 1 && label !== 1 && label !== b && label % stepTick !== 0) return null;
        return (
          <text
            key={`col-${c}`}
            x={padLeft + c * cell + cell / 2}
            y={padTop - 9}
            textAnchor="middle"
            fontSize={maxDim > 15 ? 8.5 : 10}
            fontWeight={600}
            fill="currentColor"
            opacity={0.68}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {label}
          </text>
        );
      })}

      {/* Row axis numbers */}
      {rowIndices.map((r) => {
        const label = r + 1;
        if (stepTick > 1 && label !== 1 && label !== a && label % stepTick !== 0) return null;
        return (
          <text
            key={`row-${r}`}
            x={padLeft - 8}
            y={padTop + r * cell + cell / 2 + 3.5}
            textAnchor="end"
            fontSize={maxDim > 15 ? 8.5 : 10}
            fontWeight={600}
            fill="currentColor"
            opacity={0.68}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {label}
          </text>
        );
      })}

      {/* Dots */}
      {rowIndices.map((r) =>
        colIndices.map((c) => {
          const fill = isSquare
            ? r === c
              ? '#059669'
              : '#10b981'
            : r % 2 === 0
              ? '#2563eb'
              : '#0d9488';
          return (
            <circle
              key={`d-${r}-${c}`}
              cx={padLeft + c * cell + cell / 2}
              cy={padTop + r * cell + cell / 2}
              r={radius}
              fill={fill}
              opacity={isSquare && r === c ? 1 : 0.9}
            />
          );
        }),
      )}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps<Record<string, string>>) {
  const uid = useId();
  const dir = getLocale(lang).dir;
  const typedInputRef = useRef<HTMLInputElement | null>(null);
  const nextBtnRef = useRef<HTMLButtonElement | null>(null);
  const questionStartRef = useRef<number>(Date.now());
  const sequenceRef = useRef<number>(1);

  // Studio navigation & shared table range
  const [activeTab, setActiveTab] = useState<StudioTab>('explorer');
  const [maxRange, setMaxRange] = useState<TableRange>(DEFAULT_TABLE_RANGE);

  // Explorer state
  const [selectedA, setSelectedA] = useState<number>(DEFAULT_SELECTED_A);
  const [selectedB, setSelectedB] = useState<number>(DEFAULT_SELECTED_B);
  const [hoveredCell, setHoveredCell] = useState<{ a: number; b: number } | null>(null);
  const [showSquares, setShowSquares] = useState<boolean>(true);
  const [parity, setParity] = useState<ParityFilter>('all');
  const [factorFilter, setFactorFilter] = useState<number | null>(null);
  const [worksheetMode, setWorksheetMode] = useState<boolean>(false);

  // Quiz state
  const [focusTables, setFocusTables] = useState<number[]>([...DEFAULT_FOCUS_TABLES]);
  const [quizMode, setQuizMode] = useState<QuizMode>('typed');
  const [drillLength, setDrillLength] = useState<DrillLength>(10);
  const [practiceMissedOnly, setPracticeMissedOnly] = useState<boolean>(false);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [question, setQuestion] = useState<QuizQuestion>(() =>
    pickNextQuestion(DEFAULT_FOCUS_TABLES, DEFAULT_TABLE_RANGE, Math.random, { sequence: 0 }),
  );
  const [answerText, setAnswerText] = useState<string>('');
  const [answerErrorKey, setAnswerErrorKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);

  // Sprint & Drill lifecycle
  const [sprintRunning, setSprintRunning] = useState<boolean>(false);
  const [sprintTimeLeft, setSprintTimeLeft] = useState<number>(SPRINT_DURATION_SECONDS);
  const [sessionFinished, setSessionFinished] = useState<boolean>(false);

  // Derived Explorer data
  const activeA = hoveredCell ? hoveredCell.a : selectedA;
  const activeB = hoveredCell ? hoveredCell.b : selectedB;
  const grid = useMemo(() => buildMultiplicationGrid(maxRange), [maxRange]);
  const breakdown = useMemo(() => getFactBreakdown(selectedA, selectedB), [selectedA, selectedB]);
  const factorOptions = useMemo(() => getFilterFactorOptions(maxRange), [maxRange]);
  const chartTsv = useMemo(() => buildReferenceChartText(maxRange, '\t'), [maxRange]);
  const chartCsv = useMemo(() => buildReferenceChartText(maxRange, ','), [maxRange]);

  // Derived Quiz data
  const stats = useMemo(() => computeQuizStats(attempts), [attempts]);
  const targetCount = getQuizTargetCount(quizMode, drillLength);
  const effectiveMissedOnly = practiceMissedOnly && stats.missedFacts.length > 0;
  const recentAttempts = useMemo(() => attempts.slice(-12).reverse(), [attempts]);

  // Countdown timer for 60s Sprint
  useEffect(() => {
    if (!sprintRunning) return;
    const id = window.setInterval(() => {
      setSprintTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setSprintRunning(false);
          setSessionFinished(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [sprintRunning]);

  // Keep selected coordinates & factor filter within range when switching maxRange
  const handleRangeChange = (nextRange: TableRange) => {
    setMaxRange(nextRange);
    const nextA = clampFactor(selectedA, nextRange);
    const nextB = clampFactor(selectedB, nextRange);
    setSelectedA(nextA);
    setSelectedB(nextB);
    setHoveredCell(null);
    if (factorFilter !== null && factorFilter > nextRange) {
      setFactorFilter(null);
    }
    const normalizedFocus = normalizeFocusTables(focusTables, nextRange);
    setFocusTables(normalizedFocus);
    sequenceRef.current += 1;
    setQuestion(
      pickNextQuestion(normalizedFocus, nextRange, Math.random, {
        sequence: sequenceRef.current,
      }),
    );
    setFeedback(null);
    setSelectedChoice(null);
    setAnswerText('');
    setAnswerErrorKey(null);
    questionStartRef.current = Date.now();
  };

  const handleFlipCommutative = () => {
    setSelectedA(selectedB);
    setSelectedB(selectedA);
    setHoveredCell(null);
  };

  const loadNextQuestion = (opts?: {
    tables?: readonly number[];
    missedOverride?: readonly QuizAttempt[];
    forceMissedOnly?: boolean;
    prevKey?: string;
  }) => {
    const activeTables = opts?.tables ?? focusTables;
    const latestStats = opts?.missedOverride ? computeQuizStats(opts.missedOverride) : stats;
    const useMissed = opts?.forceMissedOnly ?? practiceMissedOnly;
    sequenceRef.current += 1;
    const next = pickNextQuestion(activeTables, maxRange, Math.random, {
      previousKey: opts?.prevKey ?? factKey(question.a, question.b),
      missedFacts: latestStats.missedFacts,
      practiceMissedOnly: useMissed && latestStats.missedFacts.length > 0,
      sequence: sequenceRef.current,
    });
    setQuestion(next);
    setAnswerText('');
    setAnswerErrorKey(null);
    setFeedback(null);
    setSelectedChoice(null);
    questionStartRef.current = Date.now();
    window.setTimeout(() => {
      if (quizMode !== 'choice') typedInputRef.current?.focus();
    }, 0);
  };

  const startOrRestartQuiz = (opts?: {
    nextMode?: QuizMode;
    nextDrillLength?: DrillLength;
    nextTables?: number[];
    missedDeckOnly?: boolean;
  }) => {
    const mode = opts?.nextMode ?? quizMode;
    const tables = opts?.nextTables ?? focusTables;
    const missedOnly = opts?.missedDeckOnly ?? false;
    const keepAttemptsForMissedDeck = missedOnly && stats.missedFacts.length > 0;

    setSprintRunning(false);
    setSessionFinished(false);
    setSprintTimeLeft(SPRINT_DURATION_SECONDS);
    setPracticeMissedOnly(keepAttemptsForMissedDeck);

    if (!keepAttemptsForMissedDeck) {
      setAttempts([]);
    }
    if (opts?.nextMode) setQuizMode(mode);
    if (opts?.nextDrillLength) setDrillLength(opts.nextDrillLength);
    if (opts?.nextTables) setFocusTables(tables);

    const currentMissed = keepAttemptsForMissedDeck ? stats.missedFacts : [];
    sequenceRef.current += 1;
    const firstQ = pickNextQuestion(tables, maxRange, Math.random, {
      missedFacts: currentMissed,
      practiceMissedOnly: keepAttemptsForMissedDeck,
      sequence: sequenceRef.current,
    });
    setQuestion(firstQ);
    setAnswerText('');
    setAnswerErrorKey(null);
    setFeedback(null);
    setSelectedChoice(null);
    questionStartRef.current = Date.now();

    if (mode === 'sprint') {
      setSprintRunning(true);
      window.setTimeout(() => typedInputRef.current?.focus(), 0);
    } else if (mode !== 'choice') {
      window.setTimeout(() => typedInputRef.current?.focus(), 0);
    }
  };

  const recordAnswer = (userValue: number) => {
    const elapsedMs = Date.now() - questionStartRef.current;
    const attempt = evaluateAttempt(question, userValue, elapsedMs);
    const nextAttempts = [...attempts, attempt];
    const nextStats = computeQuizStats(nextAttempts);
    setAttempts(nextAttempts);
    setAnswerErrorKey(null);
    setFeedback({
      correct: attempt.correct,
      a: question.a,
      b: question.b,
      expected: question.answer,
      userAnswer: userValue,
      streak: nextStats.streak,
    });

    if (quizMode === 'sprint') {
      sequenceRef.current += 1;
      const nextQ = pickNextQuestion(focusTables, maxRange, Math.random, {
        previousKey: factKey(question.a, question.b),
        missedFacts: nextStats.missedFacts,
        practiceMissedOnly: practiceMissedOnly && nextStats.missedFacts.length > 0,
        sequence: sequenceRef.current,
      });
      setQuestion(nextQ);
      setAnswerText('');
      questionStartRef.current = Date.now();
      window.setTimeout(() => typedInputRef.current?.focus(), 0);
      return;
    }

    if (quizMode === 'drill' && targetCount !== null && nextAttempts.length >= targetCount) {
      setSessionFinished(true);
      return;
    }

    if (practiceMissedOnly && nextStats.missedFacts.length === 0) {
      setPracticeMissedOnly(false);
    }

    window.setTimeout(() => nextBtnRef.current?.focus(), 0);
  };

  const handleTypedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (sessionFinished) return;
    if (quizMode === 'sprint' && !sprintRunning) {
      startOrRestartQuiz({ nextMode: 'sprint', missedDeckOnly: practiceMissedOnly });
      return;
    }
    if (quizMode !== 'sprint' && feedback !== null) {
      loadNextQuestion();
      return;
    }
    const parsed = parseUserAnswer(answerText);
    if (!parsed.ok) {
      setAnswerErrorKey(parsed.errorKey);
      return;
    }
    recordAnswer(parsed.value);
  };

  const handleChoiceSelect = (choiceValue: number) => {
    if (feedback !== null || sessionFinished) return;
    setSelectedChoice(choiceValue);
    recordAnswer(choiceValue);
  };

  const toggleFocusTable = (tableNum: number) => {
    const exists = focusTables.includes(tableNum);
    let next: number[];
    if (exists) {
      if (focusTables.length === 1) return; // Keep at least one table selected
      next = focusTables.filter((n) => n !== tableNum);
    } else {
      next = [...focusTables, tableNum].sort((x, y) => x - y);
    }
    setFocusTables(next);
    if (!sprintRunning) {
      loadNextQuestion({ tables: next, prevKey: '' });
    }
  };

  const jumpToInspectFact = (a: number, b: number) => {
    const safeA = clampFactor(a, maxRange);
    const safeB = clampFactor(b, maxRange);
    setSelectedA(safeA);
    setSelectedB(safeB);
    setHoveredCell(null);
    setActiveTab('explorer');
  };

  const jumpToQuizTable = (tableNum: number) => {
    const capped = Math.max(1, Math.min(maxRange, tableNum));
    setFocusTables([capped]);
    setPracticeMissedOnly(false);
    setActiveTab('quiz');
    startOrRestartQuiz({ nextTables: [capped], missedDeckOnly: false });
  };

  const axisNumbers: number[] = Array.from({ length: maxRange }, (_, i) => i + 1);
  const focusOptions: number[] = Array.from(
    { length: Math.min(FOCUS_TABLE_MAX, maxRange) - FOCUS_TABLE_MIN + 1 },
    (_, i) => FOCUS_TABLE_MIN + i,
  );
  const isCompactGrid = maxRange >= 15;
  const drillProgressPct =
    targetCount && targetCount > 0 ? Math.min(100, (attempts.length / targetCount) * 100) : 0;
  const sprintProgressPct = Math.max(
    0,
    Math.min(100, (sprintTimeLeft / SPRINT_DURATION_SECONDS) * 100),
  );

  return (
    <div className="stack mtt-root" dir={dir}>
      <style>{MTT_STYLES}</style>

      {/* Studio Mode Tabs + Range Selector */}
      <section className="panel stack mtt-no-print">
        <div
          className="row"
          style={{
            flexWrap: 'wrap',
            gap: '0.75rem',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div role="tablist" aria-label={ui.studioTabsAria} className="actions" style={{ gap: '0.45rem' }}>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'explorer'}
              className={`btn ${activeTab === 'explorer' ? 'primary' : ''}`}
              onClick={() => setActiveTab('explorer')}
            >
              <IconTable size={18} aria-hidden />
              {ui.tabExplorer}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'quiz'}
              className={`btn ${activeTab === 'quiz' ? 'primary' : ''}`}
              onClick={() => setActiveTab('quiz')}
            >
              <IconCalculator size={18} aria-hidden />
              {ui.tabQuiz}
              {stats.missedFacts.length > 0 && (
                <span
                  className="mtt-badge"
                  style={{
                    background: 'var(--mtt-partner-soft)',
                    borderColor: 'var(--mtt-partner)',
                    color: 'inherit',
                    padding: '0.05rem 0.42rem',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {formatNumber(lang, stats.missedFacts.length)}
                </span>
              )}
            </button>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
            <span className="meta">{ui.rangeLabel}</span>
            {TABLE_RANGES.map((rng) => (
              <button
                key={rng}
                type="button"
                className={`btn ${maxRange === rng ? 'primary' : ''}`}
                aria-pressed={maxRange === rng}
                onClick={() => handleRangeChange(rng)}
                style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}
              >
                {`1–${rng}`}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ==================== TAB 1: TABLE EXPLORER ==================== */}
      {activeTab === 'explorer' && (
        <div className="stack">
          {/* Controls bar */}
          <section className="panel stack mtt-no-print">
            <div
              className="row"
              style={{
                flexWrap: 'wrap',
                gap: '0.75rem',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconAdjustments size={19} aria-hidden />
                {ui.explorerControlsHeading}
              </h2>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
                <button
                  type="button"
                  className={`btn ${worksheetMode ? 'primary' : ''}`}
                  aria-pressed={worksheetMode}
                  onClick={() => setWorksheetMode((prev) => !prev)}
                >
                  <IconSparkles size={16} aria-hidden />
                  {worksheetMode ? ui.worksheetOn : ui.worksheetOff}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => window.print()}
                >
                  <IconPrinter size={16} aria-hidden />
                  {ui.printChartBtn}
                </button>
                <Copy text={chartTsv} common={common}>
                  {ui.copyChartLabel}
                </Copy>
                <Download
                  common={common}
                  text={chartCsv}
                  name={ui.chartFilename}
                  type="text/csv"
                />
              </div>
            </div>

            <div
              className="row"
              style={{
                flexWrap: 'wrap',
                gap: '0.75rem',
                justifyContent: 'flex-start',
                alignItems: 'center',
              }}
            >
              <button
                type="button"
                className={`btn ${showSquares ? 'primary' : ''}`}
                aria-pressed={showSquares}
                onClick={() => setShowSquares((prev) => !prev)}
              >
                <IconStar size={16} aria-hidden />
                {ui.squaresToggle}
              </button>

              <div className="actions" style={{ gap: '0.3rem', alignItems: 'center' }}>
                <span className="meta">{ui.parityLabel}</span>
                {(['all', 'even', 'odd'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={`btn ${parity === mode ? 'primary' : ''}`}
                    aria-pressed={parity === mode}
                    onClick={() => setParity(mode)}
                  >
                    {mode === 'all' ? ui.parityAll : mode === 'even' ? ui.parityEven : ui.parityOdd}
                  </button>
                ))}
              </div>

              <label
                htmlFor={`${uid}-factor-filter`}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  margin: 0,
                }}
              >
                <span className="meta">{ui.factorFilterLabel}</span>
                <select
                  id={`${uid}-factor-filter`}
                  value={factorFilter === null ? '' : String(factorFilter)}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFactorFilter(val ? Number(val) : null);
                  }}
                  style={{ width: 'auto', minWidth: '8.5rem' }}
                >
                  <option value="">{ui.factorFilterNone}</option>
                  {factorOptions.map((n) => (
                    <option key={n} value={String(n)}>
                      {`${ui.factorOptionPrefix} ${n}`}
                    </option>
                  ))}
                </select>
              </label>

              {(parity !== 'all' || factorFilter !== null || worksheetMode) && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setParity('all');
                    setFactorFilter(null);
                    setWorksheetMode(false);
                  }}
                >
                  <IconRefresh size={16} aria-hidden />
                  {ui.clearFiltersBtn}
                </button>
              )}
            </div>
          </section>

          {/* Main Split: Heatmap Table + Dot-Array Inspector */}
          <div className="split" style={{ alignItems: 'start' }}>
            {/* Heatmap Grid */}
            <section className="panel stack mtt-print-area" style={{ minWidth: 0 }}>
              <div className="mtt-print-header">
                <h2 style={{ margin: 0, fontSize: '1.25rem' }}>
                  {worksheetMode ? ui.printWorksheetTitle : ui.printChartTitle}{' '}
                  <span style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                    {`(1–${maxRange})`}
                  </span>
                </h2>
                {worksheetMode && <p style={{ margin: '0.25rem 0 0', fontSize: '0.88rem' }}>{ui.printWorksheetMeta}</p>}
              </div>

              <div
                className="row mtt-no-print"
                style={{
                  flexWrap: 'wrap',
                  gap: '0.6rem',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
                  <span className="mtt-badge" style={{ borderColor: 'var(--mtt-accent)', background: 'var(--mtt-accent-soft)' }}>
                    {ui.legendSelected}
                  </span>
                  <span className="mtt-badge" style={{ borderColor: 'var(--mtt-partner)', background: 'var(--mtt-partner-soft)' }}>
                    {ui.legendCommutative}
                  </span>
                  {showSquares && (
                    <span className="mtt-badge" style={{ borderColor: 'var(--mtt-square)' }}>
                      {ui.legendSquare}
                    </span>
                  )}
                </div>
                <span className="meta" style={{ fontSize: '0.82rem' }}>
                  {ui.legendHoverHint}
                </span>
              </div>

              <div
                className={`table-scroll ${isCompactGrid ? 'mtt-compact' : ''}`}
                onMouseLeave={() => setHoveredCell(null)}
              >
                <table className="mtt-grid-table" aria-label={ui.gridAriaLabel}>
                  <thead>
                    <tr>
                      <th scope="col">
                        <div className="mtt-axis-head">{ui.tableHeaderCorner}</div>
                      </th>
                      {axisNumbers.map((col) => (
                        <th key={`ch-${col}`} scope="col">
                          <div className={`mtt-axis-head ${col === activeB ? 'mtt-axis-active' : ''}`}>
                            {col}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {grid.map((rowVals, rIdx) => {
                      const rowNum = rIdx + 1;
                      return (
                        <tr key={`r-${rowNum}`}>
                          <th scope="row">
                            <div className={`mtt-axis-head ${rowNum === activeA ? 'mtt-axis-active' : ''}`}>
                              {rowNum}
                            </div>
                          </th>
                          {rowVals.map((product, cIdx) => {
                            const colNum = cIdx + 1;
                            const flags = getCellFlags(
                              rowNum,
                              colNum,
                              activeA,
                              activeB,
                              maxRange,
                              parity,
                              showSquares,
                              factorFilter,
                            );
                            const isPinned = rowNum === selectedA && colNum === selectedB;
                            const heatAlpha = 0.05 + flags.heatLevel * 0.28;
                            let bgColor = `rgba(37, 99, 235, ${heatAlpha.toFixed(3)})`;
                            let borderColor = 'transparent';
                            let textColor: string | undefined;

                            if (flags.inSelectedRow || flags.inSelectedCol) {
                              bgColor = `rgba(37, 99, 235, ${Math.min(0.42, heatAlpha + 0.14).toFixed(3)})`;
                            }
                            if (flags.isSquare) {
                              borderColor = 'var(--mtt-square)';
                            }
                            if (flags.isCommutativePartner) {
                              bgColor = 'var(--mtt-partner-soft)';
                              borderColor = 'var(--mtt-partner)';
                            }
                            if (flags.isSelected) {
                              bgColor = 'var(--mtt-accent)';
                              borderColor = '#1d4ed8';
                              textColor = '#ffffff';
                            }
                            if (worksheetMode) {
                              bgColor = 'transparent';
                              borderColor = 'rgba(125, 125, 125, 0.35)';
                              textColor = undefined;
                            }

                            return (
                              <td key={`c-${rowNum}-${colNum}`}>
                                <button
                                  type="button"
                                  className="mtt-cell-btn"
                                  aria-label={`${rowNum} × ${colNum} = ${product}`}
                                  aria-pressed={isPinned}
                                  onMouseEnter={() => setHoveredCell({ a: rowNum, b: colNum })}
                                  onFocus={() => setHoveredCell({ a: rowNum, b: colNum })}
                                  onClick={() => {
                                    setSelectedA(rowNum);
                                    setSelectedB(colNum);
                                  }}
                                  style={{
                                    backgroundColor: bgColor,
                                    borderColor,
                                    color: textColor,
                                    opacity: !worksheetMode && flags.isDimmed ? 0.22 : 1,
                                    fontWeight: flags.isSelected || flags.isCommutativePartner || flags.isSquare ? 700 : 600,
                                  }}
                                >
                                  {worksheetMode ? '' : product}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Visual Dot-Array Fact Inspector */}
            <aside className="panel stack mtt-no-print">
              <div
                className="row"
                style={{
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                  <IconInfoCircle size={19} aria-hidden />
                  {ui.inspectorHeading}
                </h2>
                <button
                  type="button"
                  className="btn"
                  onClick={handleFlipCommutative}
                  disabled={breakdown.isSquare}
                >
                  <IconArrowsExchange size={16} aria-hidden />
                  {ui.flipCommutativeBtn}
                </button>
              </div>

              {/* Bold Equation Display */}
              <div
                className="panel"
                style={{
                  textAlign: 'center',
                  padding: '0.85rem 1rem',
                  background: breakdown.isSquare
                    ? 'rgba(5, 150, 105, 0.08)'
                    : 'rgba(37, 99, 235, 0.07)',
                  borderColor: breakdown.isSquare ? 'var(--mtt-square)' : 'var(--mtt-accent)',
                }}
              >
                <div
                  className="mtt-equation-xl"
                  style={{
                    fontSize: '2.35rem',
                    fontWeight: 800,
                    letterSpacing: '-0.02em',
                    fontVariantNumeric: 'tabular-nums',
                    direction: 'ltr',
                  }}
                >
                  {`${breakdown.a} × ${breakdown.b} = ${formatNumber(lang, breakdown.product)}`}
                </div>
                <div
                  className="row"
                  style={{
                    justifyContent: 'center',
                    gap: '1rem',
                    marginTop: '0.4rem',
                    flexWrap: 'wrap',
                  }}
                >
                  <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {ui.rowsLabel}: <strong>{breakdown.a}</strong>
                  </span>
                  <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {ui.colsLabel}: <strong>{breakdown.b}</strong>
                  </span>
                  <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {ui.totalDotsLabel}: <strong>{formatNumber(lang, breakdown.product)}</strong>
                  </span>
                </div>
              </div>

              {/* Dot-Array Geometry SVG */}
              <div
                style={{
                  padding: '0.65rem',
                  borderRadius: '10px',
                  border: '1px solid rgba(125, 125, 125, 0.22)',
                  overflow: 'hidden',
                }}
              >
                <DotArraySvg
                  a={breakdown.a}
                  b={breakdown.b}
                  isSquare={breakdown.isSquare}
                  ariaLabel={`${ui.dotArraySvgAria}: ${breakdown.a} × ${breakdown.b} = ${breakdown.product}`}
                />
              </div>

              {/* Repeated Addition */}
              <div className="stack" style={{ gap: '0.35rem' }}>
                <span className="meta">{ui.repeatedAddLabel}</span>
                <code
                  className="output"
                  dir="ltr"
                  style={{
                    display: 'block',
                    padding: '0.65rem 0.8rem',
                    borderRadius: '8px',
                    fontVariantNumeric: 'tabular-nums',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                  }}
                >
                  {breakdown.repeatedAddText}
                </code>
              </div>

              {/* Properties & Commutative Partner */}
              <div className="stack" style={{ gap: '0.45rem' }}>
                <span className="meta">{ui.propertiesLabel}</span>
                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                  <span className="mtt-badge" style={breakdown.isSquare ? { borderColor: 'var(--mtt-square)' } : undefined}>
                    {breakdown.isSquare ? <IconStarFilled size={13} aria-hidden /> : <IconTable size={13} aria-hidden />}
                    {breakdown.isSquare ? ui.propSquare : ui.propRectangle}
                  </span>
                  <span className="mtt-badge">
                    {breakdown.isEven ? ui.propEven : ui.propOdd}
                  </span>
                  <button
                    type="button"
                    className="btn"
                    onClick={handleFlipCommutative}
                    style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr', padding: '0.28rem 0.65rem' }}
                  >
                    <IconArrowsExchange size={14} aria-hidden />
                    {`${ui.commutativeLabel}: ${breakdown.commutativeA} × ${breakdown.commutativeB} = ${breakdown.product}`}
                  </button>
                </div>
              </div>

              {/* Factors of product */}
              <div className="stack" style={{ gap: '0.4rem' }}>
                <span className="meta">
                  {ui.factorsLabel}{' '}
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {`(${formatNumber(lang, breakdown.factorsOfProduct.length)})`}
                  </strong>
                </span>
                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.35rem', direction: 'ltr' }}>
                  {breakdown.factorsOfProduct.map((factor) => (
                    <span key={factor} className="mtt-factor-chip">
                      {factor}
                    </span>
                  ))}
                </div>
              </div>

              <button
                type="button"
                className="btn primary"
                onClick={() => jumpToQuizTable(breakdown.a)}
                style={{ justifyContent: 'center' }}
              >
                <IconPlayerPlay size={18} aria-hidden />
                {ui.practiceThisFactBtn}{' '}
                <span style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {`(×${breakdown.a})`}
                </span>
              </button>
            </aside>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: QUIZ TRAINER ==================== */}
      {activeTab === 'quiz' && (
        <div className="stack">
          {/* Quiz Configuration Panel */}
          <section className="panel stack">
            <div
              className="row"
              style={{
                flexWrap: 'wrap',
                gap: '0.65rem',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconAdjustments size={19} aria-hidden />
                {ui.quizConfigHeading}
              </h2>

              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
                {stats.missedFacts.length > 0 && (
                  <button
                    type="button"
                    className={`btn ${effectiveMissedOnly ? 'primary' : ''}`}
                    aria-pressed={effectiveMissedOnly}
                    onClick={() => {
                      const nextMissedOnly = !effectiveMissedOnly;
                      setPracticeMissedOnly(nextMissedOnly);
                      startOrRestartQuiz({ missedDeckOnly: nextMissedOnly });
                    }}
                  >
                    <IconAlertTriangle size={16} aria-hidden />
                    {effectiveMissedOnly ? ui.reviewMissedActive : ui.reviewMissedBtn}{' '}
                    <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {`(${formatNumber(lang, stats.missedFacts.length)})`}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  className="btn"
                  onClick={() => startOrRestartQuiz({ missedDeckOnly: false })}
                >
                  <IconRefresh size={16} aria-hidden />
                  {ui.resetStatsBtn}
                </button>
              </div>
            </div>

            {/* Focus Tables Multi-Select */}
            <div className="stack" style={{ gap: '0.4rem' }}>
              <div
                className="row"
                style={{
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span className="meta">{ui.focusTablesLabel}</span>
                <button
                  type="button"
                  className="btn"
                  style={{ padding: '0.25rem 0.65rem', fontSize: '0.82rem' }}
                  onClick={() => {
                    setFocusTables(focusOptions);
                    if (!sprintRunning) loadNextQuestion({ tables: focusOptions, prevKey: '' });
                  }}
                >
                  {ui.focusAllBtn}
                </button>
              </div>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.35rem', direction: 'ltr' }}>
                {focusOptions.map((n) => {
                  const active = focusTables.includes(n);
                  return (
                    <button
                      key={`ft-${n}`}
                      type="button"
                      className={`btn ${active ? 'primary' : ''}`}
                      aria-pressed={active}
                      onClick={() => toggleFocusTable(n)}
                      style={{ minWidth: '2.65rem', fontVariantNumeric: 'tabular-nums', justifyContent: 'center' }}
                    >
                      {`×${n}`}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mode Selector */}
            <div className="stack" style={{ gap: '0.4rem' }}>
              <span className="meta">{ui.modeLabel}</span>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                {(['typed', 'choice', 'sprint', 'drill'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`btn ${quizMode === m ? 'primary' : ''}`}
                    aria-pressed={quizMode === m}
                    onClick={() => startOrRestartQuiz({ nextMode: m, missedDeckOnly: effectiveMissedOnly })}
                  >
                    {m === 'sprint' && <IconClock size={16} aria-hidden />}
                    {m === 'choice' && <IconSparkles size={16} aria-hidden />}
                    {m === 'typed' && <IconCalculator size={16} aria-hidden />}
                    {m === 'drill' && <IconCircleCheck size={16} aria-hidden />}
                    {m === 'typed'
                      ? ui.modeTyped
                      : m === 'choice'
                        ? ui.modeChoice
                        : m === 'sprint'
                          ? ui.modeSprint
                          : ui.modeDrill}
                  </button>
                ))}
              </div>
            </div>

            {/* Drill Length Picker */}
            {quizMode === 'drill' && (
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
                <span className="meta">{ui.drillLengthLabel}</span>
                {DRILL_LENGTHS.map((len) => (
                  <button
                    key={`dl-${len}`}
                    type="button"
                    className={`btn ${drillLength === len ? 'primary' : ''}`}
                    aria-pressed={drillLength === len}
                    onClick={() => startOrRestartQuiz({ nextMode: 'drill', nextDrillLength: len, missedDeckOnly: effectiveMissedOnly })}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {`${formatNumber(lang, len)} ${ui.drillQuestionsSuffix}`}
                  </button>
                ))}
              </div>
            )}

            {quizMode === 'sprint' && <span className="meta">{ui.sprintModeNote}</span>}
            {quizMode === 'drill' && <span className="meta">{ui.drillModeNote}</span>}
          </section>

          {/* Live Stats Strip */}
          <div className="mtt-stats-grid">
            <div className="stat">
              <span className="meta">{ui.statScore}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                {`${formatNumber(lang, stats.correct)} / ${formatNumber(lang, stats.total)}`}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statAccuracy}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {stats.total > 0 ? formatPercent(lang, stats.accuracyFraction) : ui.dashEmpty}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statStreak}</span>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontVariantNumeric: 'tabular-nums' }}>
                {stats.streak >= 3 ? (
                  <IconStarFilled size={16} style={{ color: '#d97706' }} aria-hidden />
                ) : (
                  <IconStar size={16} aria-hidden />
                )}
                {formatNumber(lang, stats.streak)}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statBestStreak}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatNumber(lang, stats.bestStreak)}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statAvgTime}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                {stats.total > 0 ? `${formatNumber(lang, stats.avgResponseMs)} ${ui.msUnit}` : ui.dashEmpty}
              </strong>
            </div>
            {quizMode === 'sprint' && (
              <div className="stat">
                <span className="meta">{ui.statTimeLeft}</span>
                <strong
                  style={{
                    fontVariantNumeric: 'tabular-nums',
                    color: sprintTimeLeft <= 10 && sprintRunning ? 'var(--mtt-bad)' : undefined,
                  }}
                >
                  {`${formatNumber(lang, sprintTimeLeft)} ${ui.secUnit}`}
                </strong>
              </div>
            )}
            {quizMode === 'drill' && targetCount !== null && (
              <div className="stat">
                <span className="meta">{ui.statProgress}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                  {`${formatNumber(lang, Math.min(attempts.length, targetCount))} / ${formatNumber(lang, targetCount)}`}
                </strong>
              </div>
            )}
          </div>

          {/* Active Question Stage OR Session Summary */}
          <section className="panel stack" style={{ alignItems: 'center', textAlign: 'center', padding: '1.35rem 1rem' }}>
            {quizMode === 'sprint' && (
              <div className="mtt-progress-track" aria-hidden="true">
                <div
                  className="mtt-progress-fill"
                  style={{
                    width: `${sprintProgressPct}%`,
                    background: sprintTimeLeft <= 10 ? 'var(--mtt-bad)' : 'var(--mtt-accent)',
                  }}
                />
              </div>
            )}
            {quizMode === 'drill' && targetCount !== null && (
              <div className="mtt-progress-track" aria-hidden="true">
                <div className="mtt-progress-fill" style={{ width: `${drillProgressPct}%` }} />
              </div>
            )}

            {effectiveMissedOnly && !sessionFinished && (
              <span
                className="mtt-badge"
                style={{ borderColor: 'var(--mtt-partner)', background: 'var(--mtt-partner-soft)' }}
              >
                <IconAlertTriangle size={14} aria-hidden />
                {ui.missedDeckBadge}
              </span>
            )}

            {/* Session Summary */}
            {sessionFinished ? (
              <div className="stack" style={{ width: '100%', maxWidth: '480px', alignItems: 'center', gap: '0.85rem' }}>
                <IconCircleCheck size={42} style={{ color: 'var(--mtt-good)' }} aria-hidden />
                <h2 style={{ margin: 0 }}>{ui.summaryHeading}</h2>
                <p className="meta" style={{ margin: 0 }}>
                  {quizMode === 'sprint' ? ui.summarySprintDone : ui.summaryDrillDone}
                </p>
                <div className="mtt-stats-grid" style={{ width: '100%' }}>
                  <div className="stat">
                    <span className="meta">{ui.statScore}</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                      {`${formatNumber(lang, stats.correct)} / ${formatNumber(lang, stats.total)}`}
                    </strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.statAccuracy}</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {stats.total > 0 ? formatPercent(lang, stats.accuracyFraction) : ui.dashEmpty}
                    </strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.summaryMissedCountLabel}</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatNumber(lang, stats.missedFacts.length)}
                    </strong>
                  </div>
                </div>
                {stats.missedFacts.length === 0 ? (
                  <p style={{ margin: 0, color: 'var(--mtt-good)', fontWeight: 700 }}>
                    {ui.summaryPerfect}
                  </p>
                ) : (
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() =>
                      startOrRestartQuiz({
                        nextMode: 'typed',
                        missedDeckOnly: true,
                      })
                    }
                  >
                    <IconAlertTriangle size={18} aria-hidden />
                    {ui.summaryPracticeMissedBtn}
                  </button>
                )}
                <button
                  type="button"
                  className="btn"
                  onClick={() => startOrRestartQuiz({ missedDeckOnly: false })}
                >
                  <IconRefresh size={16} aria-hidden />
                  {ui.restartSessionBtn}
                </button>
              </div>
            ) : quizMode === 'sprint' && !sprintRunning ? (
              <div className="stack" style={{ maxWidth: '420px', alignItems: 'center', gap: '0.85rem' }}>
                <IconClock size={42} style={{ color: 'var(--mtt-accent)' }} aria-hidden />
                <p className="meta" style={{ margin: 0 }}>
                  {ui.sprintReadyHint}
                </p>
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => startOrRestartQuiz({ nextMode: 'sprint', missedDeckOnly: effectiveMissedOnly })}
                  style={{ minWidth: '12rem', justifyContent: 'center' }}
                >
                  <IconPlayerPlay size={18} aria-hidden />
                  {ui.pressStartSprint}
                </button>
              </div>
            ) : (
              <>
                <div
                  aria-label={ui.questionPromptAria}
                  className="mtt-equation-xl"
                  style={{
                    fontSize: '3.1rem',
                    fontWeight: 800,
                    letterSpacing: '-0.02em',
                    fontVariantNumeric: 'tabular-nums',
                    direction: 'ltr',
                    marginBlock: '0.25rem',
                  }}
                >
                  {`${question.a} × ${question.b} = ?`}
                </div>

                {/* Feedback Banner */}
                {feedback && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="panel"
                    style={{
                      width: '100%',
                      maxWidth: '440px',
                      padding: '0.6rem 0.9rem',
                      borderColor: feedback.correct ? 'var(--mtt-good)' : 'var(--mtt-bad)',
                      background: feedback.correct ? 'var(--mtt-good-soft)' : 'var(--mtt-bad-soft)',
                    }}
                  >
                    <div
                      className="row"
                      style={{
                        justifyContent: 'center',
                        gap: '0.45rem',
                        flexWrap: 'wrap',
                        fontWeight: 700,
                      }}
                    >
                      {feedback.correct ? (
                        <>
                          <IconCheck size={18} style={{ color: 'var(--mtt-good)' }} aria-hidden />
                          <span>{ui.feedbackCorrect}</span>
                          {feedback.streak >= 3 && (
                            <span style={{ color: '#d97706', fontVariantNumeric: 'tabular-nums' }}>
                              {`${ui.feedbackStreakBonus} (${formatNumber(lang, feedback.streak)})`}
                            </span>
                          )}
                        </>
                      ) : (
                        <>
                          <IconX size={18} style={{ color: 'var(--mtt-bad)' }} aria-hidden />
                          <span>{ui.feedbackWrongPrefix}</span>
                          <span>{ui.feedbackCorrectAnswer}</span>
                          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                            {`${feedback.a} × ${feedback.b} = ${feedback.expected}`}
                          </strong>
                        </>
                      )}
                    </div>
                    {!feedback.correct && feedback.a !== feedback.b && (
                      <div className="meta" style={{ marginTop: '0.25rem', direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {`${ui.feedbackCommutativeHint} ${feedback.b} × ${feedback.a} = ${feedback.expected}`}
                      </div>
                    )}
                  </div>
                )}

                {/* Answer Controls: Typed / Sprint / Drill vs Choice */}
                {quizMode === 'choice' ? (
                  <div className="stack" style={{ width: '100%', maxWidth: '440px', gap: '0.75rem' }}>
                    <div
                      role="group"
                      aria-label={ui.choicesGroupAria}
                      className="mtt-choice-grid"
                    >
                      {question.choices.map((choice) => {
                        const isPicked = selectedChoice === choice;
                        const isRight = choice === question.answer;
                        let bg: string | undefined;
                        let border: string | undefined;
                        let color: string | undefined;

                        if (feedback !== null) {
                          if (isRight) {
                            bg = 'var(--mtt-good)';
                            border = 'var(--mtt-good)';
                            color = '#ffffff';
                          } else if (isPicked && !isRight) {
                            bg = 'var(--mtt-bad)';
                            border = 'var(--mtt-bad)';
                            color = '#ffffff';
                          }
                        }

                        return (
                          <button
                            key={`${question.id}-${choice}`}
                            type="button"
                            className="btn mtt-choice-btn"
                            onClick={() => handleChoiceSelect(choice)}
                            disabled={feedback !== null}
                            style={{ background: bg, borderColor: border, color }}
                          >
                            {choice}
                          </button>
                        );
                      })}
                    </div>

                    {feedback !== null && (
                      <button
                        ref={nextBtnRef}
                        type="button"
                        className="btn primary"
                        onClick={() => loadNextQuestion()}
                        style={{ justifyContent: 'center' }}
                      >
                        {ui.nextQuestionBtn}
                      </button>
                    )}
                  </div>
                ) : (
                  <form
                    onSubmit={handleTypedSubmit}
                    className="stack"
                    style={{ width: '100%', maxWidth: '340px', gap: '0.65rem' }}
                  >
                    <label htmlFor={`${uid}-answer`} style={{ textAlign: 'start' }}>
                      <span className="meta">{ui.typedInputLabel}</span>
                      <input
                        ref={typedInputRef}
                        id={`${uid}-answer`}
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder={ui.typedInputPlaceholder}
                        value={answerText}
                        onChange={(e) => {
                          setAnswerText(e.target.value);
                          if (answerErrorKey) setAnswerErrorKey(null);
                        }}
                        disabled={quizMode !== 'sprint' && feedback !== null}
                        style={{
                          textAlign: 'center',
                          fontSize: '1.45rem',
                          fontWeight: 700,
                          fontVariantNumeric: 'tabular-nums',
                          direction: 'ltr',
                        }}
                      />
                    </label>

                    {answerErrorKey && (
                      <div
                        role="alert"
                        className="panel"
                        style={{
                          padding: '0.45rem 0.7rem',
                          borderColor: 'var(--mtt-bad)',
                          background: 'var(--mtt-bad-soft)',
                          fontSize: '0.88rem',
                        }}
                      >
                        {ui[answerErrorKey]}
                      </div>
                    )}

                    {quizMode !== 'sprint' && feedback !== null ? (
                      <button
                        ref={nextBtnRef}
                        type="button"
                        className="btn primary"
                        onClick={() => loadNextQuestion()}
                        style={{ justifyContent: 'center' }}
                      >
                        {ui.nextQuestionBtn}
                      </button>
                    ) : (
                      <button type="submit" className="btn primary" style={{ justifyContent: 'center' }}>
                        <IconCheck size={18} aria-hidden />
                        {ui.submitAnswerBtn}
                      </button>
                    )}
                  </form>
                )}
              </>
            )}
          </section>

          {/* Missed-Facts Deck & Recent History */}
          <div className="split" style={{ alignItems: 'start' }}>
            <section className="panel stack">
              <div
                className="row"
                style={{
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                  <IconAlertTriangle size={19} aria-hidden />
                  {ui.missedDeckHeading}
                </h2>
                {stats.missedFacts.length > 0 && !effectiveMissedOnly && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => startOrRestartQuiz({ nextMode: 'typed', missedDeckOnly: true })}
                  >
                    {ui.reviewMissedBtn}
                  </button>
                )}
              </div>

              {stats.missedFacts.length === 0 ? (
                <p className="meta" style={{ margin: 0 }}>
                  {ui.missedDeckEmpty}
                </p>
              ) : (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.missedColFact}</th>
                        <th>{ui.missedColAnswer}</th>
                        <th>{ui.missedColLastTry}</th>
                        <th>{ui.missedColCount}</th>
                        <th>{ui.missedColAction}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats.missedFacts.map((item) => (
                        <tr key={item.key}>
                          <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', fontWeight: 700 }}>
                            {`${item.a} × ${item.b}`}
                          </td>
                          <td style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700, color: 'var(--mtt-good)' }}>
                            {item.answer}
                          </td>
                          <td style={{ fontVariantNumeric: 'tabular-nums', color: 'var(--mtt-bad)' }}>
                            {item.lastUserAnswer}
                          </td>
                          <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                            {formatNumber(lang, item.missCount)}
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn"
                              style={{ padding: '0.22rem 0.55rem', fontSize: '0.8rem' }}
                              onClick={() => jumpToInspectFact(item.a, item.b)}
                            >
                              {ui.missedPracticeOneBtn}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="panel stack">
              <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconClock size={19} aria-hidden />
                {ui.recentHeading}
              </h2>

              {recentAttempts.length === 0 ? (
                <p className="meta" style={{ margin: 0 }}>
                  {ui.recentEmpty}
                </p>
              ) : (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.recentColFact}</th>
                        <th>{ui.recentColYourAnswer}</th>
                        <th>{ui.recentColStatus}</th>
                        <th>{ui.recentColTime}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentAttempts.map((item, idx) => (
                        <tr key={`${item.timestamp}-${item.a}x${item.b}-${idx}`}>
                          <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>
                            {`${item.a} × ${item.b} = ${item.expected}`}
                          </td>
                          <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                            {item.userAnswer}
                          </td>
                          <td>
                            <span
                              className="mtt-badge"
                              style={{
                                borderColor: item.correct ? 'var(--mtt-good)' : 'var(--mtt-bad)',
                                background: item.correct ? 'var(--mtt-good-soft)' : 'var(--mtt-bad-soft)',
                              }}
                            >
                              {item.correct ? ui.statusCorrect : ui.statusWrong}
                            </span>
                          </td>
                          <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                            {`${formatNumber(lang, item.responseMs)} ${ui.msUnit}`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
