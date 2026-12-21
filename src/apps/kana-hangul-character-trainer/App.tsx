import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import {
  IconAdjustments,
  IconArrowsExchange,
  IconCheck,
  IconCircleCheck,
  IconEdit,
  IconEraser,
  IconEye,
  IconInfoCircle,
  IconKeyboard,
  IconRefresh,
  IconSparkles,
  IconTable,
  IconTrash,
  IconTypography,
  IconX,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildKanaGrid,
  checkTypedAnswer,
  composeHangul,
  computeGroupMastery,
  computeOverallMastery,
  decomposeHangulWord,
  DEFAULT_MATCHER_SEED,
  DEFAULT_QUIZ_SEED,
  filterEntries,
  formatQuizSummaryText,
  generateMatcherRound,
  generateQuiz,
  getCharUnicode,
  getEntriesForScript,
  getGroupOptions,
  HANGUL_FINALS,
  HANGUL_INITIALS,
  HANGUL_MEDIALS,
  HANGUL_PRESET_WORDS,
  KANA_COLUMNS,
  LOOKALIKE_PAIRS,
  MAX_DECOMPOSE_LENGTH,
  MAX_QUIZ_COUNT,
  MIN_QUIZ_COUNT,
  recordMasteryAttempt,
  type BuilderTab,
  type EntrySubset,
  type GroupMasterySummary,
  type KanaColumn,
  type KanaSubset,
  type MasteryMap,
  type QuizInputMode,
  type ScriptEntry,
  type ScriptId,
  type StudyMode,
} from './scripts';

interface TracePoint {
  readonly x: number;
  readonly y: number;
}

type TraceStroke = readonly TracePoint[];

function nextDeterministicSeed(current: number): number {
  return ((Math.imul(current, 1103515245) + 12345) >>> 0) % 90000 + 10000;
}

function getSubsetLabelKey(subset: EntrySubset): string {
  switch (subset) {
    case 'basic':
      return 'subsetBasic';
    case 'dakuten':
      return 'subsetDakuten';
    case 'yoon':
      return 'subsetYoon';
    case 'consonant_basic':
      return 'subsetConsonantBasic';
    case 'consonant_double':
      return 'subsetConsonantDouble';
    case 'vowel_basic':
      return 'subsetVowelBasic';
    case 'vowel_compound':
      return 'subsetVowelCompound';
  }
}

function getColumnLabel(col: KanaColumn, ui: Record<string, string>): string {
  switch (col) {
    case 'a':
      return ui.colA;
    case 'i':
      return ui.colI;
    case 'u':
      return ui.colU;
    case 'e':
      return ui.colE;
    case 'o':
      return ui.colO;
  }
}

function getShortGroupLabel(groupId: string): string {
  switch (groupId) {
    case 'n_solo':
      return 'ん';
    case 'consonant_basic':
      return 'C14';
    case 'consonant_double':
      return 'C5';
    case 'vowel_basic':
      return 'V10';
    case 'vowel_compound':
      return 'V11';
    default:
      return groupId.toUpperCase();
  }
}

function getScriptDisplayName(script: ScriptId, ui: Record<string, string>): string {
  switch (script) {
    case 'hiragana':
      return ui.scriptHiragana;
    case 'katakana':
      return ui.scriptKatakana;
    case 'hangul':
      return ui.scriptHangul;
  }
}

function formatMasteryColor(item: GroupMasterySummary): string {
  if (item.attempts === 0) return 'var(--border, rgba(148, 163, 184, 0.35))';
  if (item.accuracy >= 0.8) return '#16a34a';
  if (item.accuracy >= 0.5) return '#d97706';
  return '#dc2626';
}

function getMasteryPercentLabel(lang: AppProps['lang'], accuracy: number): string {
  return formatPercent(lang, accuracy);
}

function TracingPad({
  char,
  showGuide,
  onToggleGuide,
  ui,
}: {
  char: string;
  showGuide: boolean;
  onToggleGuide: () => void;
  ui: Record<string, string>;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [strokes, setStrokes] = useState<TraceStroke[]>([]);
  const activeStrokeRef = useRef<TracePoint[] | null>(null);
  const drawingRef = useRef<boolean>(false);

  useEffect(() => {
    setStrokes([]);
    activeStrokeRef.current = null;
    drawingRef.current = false;
  }, [char]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 260;
    const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.clearRect(0, 0, size, size);

    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.48)';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(size / 2, 0);
    ctx.lineTo(size / 2, size);
    ctx.moveTo(0, size / 2);
    ctx.lineTo(size, size / 2);
    ctx.stroke();
    ctx.restore();

    if (showGuide && char) {
      ctx.save();
      ctx.fillStyle = 'rgba(100, 116, 139, 0.24)';
      const fontSize = char.length > 1 ? 108 : 164;
      ctx.font = `600 ${fontSize}px system-ui, -apple-system, "Segoe UI", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(char, size / 2, size / 2 + 4);
      ctx.restore();
    }

    ctx.save();
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const stroke of strokes) {
      if (stroke.length === 0) continue;
      ctx.beginPath();
      ctx.moveTo(stroke[0].x * size, stroke[0].y * size);
      if (stroke.length === 1) {
        ctx.lineTo(stroke[0].x * size + 0.1, stroke[0].y * size + 0.1);
      } else {
        for (let i = 1; i < stroke.length; i++) {
          ctx.lineTo(stroke[i].x * size, stroke[i].y * size);
        }
      }
      ctx.stroke();
    }
    ctx.restore();
  }, [char, showGuide, strokes]);

  const toNormalizedPoint = (e: PointerEvent<HTMLCanvasElement>): TracePoint | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    const pt = toNormalizedPoint(e);
    if (!pt) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const newStroke = [pt];
    activeStrokeRef.current = newStroke;
    setStrokes((prev) => [...prev, newStroke]);
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !activeStrokeRef.current) return;
    const pt = toNormalizedPoint(e);
    if (!pt) return;
    const updated = [...activeStrokeRef.current, pt];
    activeStrokeRef.current = updated;
    setStrokes((prev) => (prev.length === 0 ? [updated] : [...prev.slice(0, -1), updated]));
  };

  const finishStroke = () => {
    drawingRef.current = false;
    activeStrokeRef.current = null;
  };

  return (
    <div className="stack" style={{ gap: '0.5rem' }}>
      <div className="row" style={{ alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
        <span className="meta" style={{ fontWeight: 600 }}>
          {ui.tracePadLabel}
        </span>
        <label className="check" style={{ margin: 0 }}>
          <input type="checkbox" checked={showGuide} onChange={onToggleGuide} />
          {ui.traceGuideToggle}
        </label>
      </div>
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <canvas
          ref={canvasRef}
          aria-label={ui.traceAriaLabel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          onPointerLeave={finishStroke}
          style={{
            width: '100%',
            maxWidth: '260px',
            aspectRatio: '1 / 1',
            borderRadius: '0.75rem',
            border: '1px solid var(--border, rgba(148, 163, 184, 0.4))',
            backgroundColor: 'rgba(255, 255, 255, 0.92)',
            touchAction: 'none',
            cursor: 'crosshair',
            display: 'block',
          }}
        />
      </div>
      <div className="row" style={{ alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
        <span className="meta" style={{ flex: '1 1 160px' }}>
          {ui.traceHint}
        </span>
        <button
          type="button"
          className="btn"
          disabled={strokes.length === 0}
          onClick={() => setStrokes([])}
        >
          <IconEraser size={17} aria-hidden />
          {ui.traceClear}
        </button>
      </div>
    </div>
  );
}

function MasteryHeatmap({
  lang,
  script,
  mastery,
  onReset,
  ui,
}: {
  lang: AppProps['lang'];
  script: ScriptId;
  mastery: MasteryMap;
  onReset: () => void;
  ui: Record<string, string>;
}) {
  const rows = useMemo(() => computeGroupMastery(script, mastery), [script, mastery]);
  const overall = useMemo(() => computeOverallMastery(mastery), [mastery]);

  const width = Math.max(320, rows.length * 36 + 24);
  const height = 108;
  const barWidth = Math.max(16, Math.floor((width - 24) / Math.max(rows.length, 1)) - 8);

  return (
    <div className="panel stack">
      <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
        <h2>{ui.masteryHeading}</h2>
        <button
          type="button"
          className="btn"
          disabled={overall.attempts === 0}
          onClick={onReset}
        >
          <IconTrash size={17} aria-hidden />
          {ui.masteryReset}
        </button>
      </div>

      <div className="pair">
        <div className="stat">
          <span>{ui.masteryOverall}</span>
          <strong>
            {overall.attempts > 0 ? getMasteryPercentLabel(lang, overall.accuracy) : '—'}
          </strong>
        </div>
        <div className="stat">
          <span>{ui.masteryAttempts}</span>
          <strong>
            {formatNumber(lang, overall.correct)} / {formatNumber(lang, overall.attempts)}
          </strong>
        </div>
      </div>

      {overall.attempts === 0 ? (
        <p className="meta">{ui.masteryEmpty}</p>
      ) : (
        <div style={{ overflowX: 'auto', maxWidth: '100%' }}>
          <svg
            role="img"
            aria-label={ui.masteryAriaLabel}
            viewBox={`0 0 ${width} ${height}`}
            style={{ width: '100%', minWidth: `${Math.min(width, 320)}px`, maxHeight: '140px', display: 'block' }}
          >
            {rows.map((item, idx) => {
              const step = (width - 24) / Math.max(rows.length, 1);
              const x = 12 + idx * step + (step - barWidth) / 2;
              const maxBarH = 62;
              const filledH = item.attempts === 0 ? 8 : Math.max(10, Math.round(item.accuracy * maxBarH));
              const y = 74 - filledH;
              const color = formatMasteryColor(item);
              const pctText = item.attempts === 0 ? '·' : `${Math.round(item.accuracy * 100)}%`;

              return (
                <g key={item.groupId}>
                  <rect
                    x={x}
                    y={12}
                    width={barWidth}
                    height={maxBarH}
                    rx={4}
                    fill="rgba(148, 163, 184, 0.16)"
                  />
                  <rect
                    x={x}
                    y={y}
                    width={barWidth}
                    height={filledH}
                    rx={4}
                    fill={color}
                  />
                  <text
                    x={x + barWidth / 2}
                    y={90}
                    textAnchor="middle"
                    fontSize={10}
                    fill="currentColor"
                    style={{ opacity: 0.85 }}
                  >
                    {getShortGroupLabel(item.groupId)}
                  </text>
                  <text
                    x={x + barWidth / 2}
                    y={104}
                    textAnchor="middle"
                    fontSize={9}
                    fill="currentColor"
                    style={{ opacity: 0.65 }}
                  >
                    {pctText}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}

      <div className="actions" style={{ gap: '0.75rem' }}>
        <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: '#16a34a', display: 'inline-block' }} />
          {ui.masteryLegendHigh}
        </span>
        <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: '#d97706', display: 'inline-block' }} />
          {ui.masteryLegendMid}
        </span>
        <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: '#dc2626', display: 'inline-block' }} />
          {ui.masteryLegendLow}
        </span>
        <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: 'rgba(148, 163, 184, 0.35)', display: 'inline-block' }} />
          {ui.masteryLegendUntested}
        </span>
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [script, setScript] = useState<ScriptId>('hiragana');
  const [mode, setMode] = useState<StudyMode>('explore');
  const [subsetFilter, setSubsetFilter] = useState<EntrySubset | 'all'>('basic');
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [selectedId, setSelectedId] = useState<string>('hira-a');
  const [showGuide, setShowGuide] = useState<boolean>(true);

  // Mastery tracking (in-memory only)
  const [mastery, setMastery] = useState<MasteryMap>({});

  // Quiz state (deterministic initial seed for hydration safety)
  const [quizInputMode, setQuizInputMode] = useState<QuizInputMode>('multiple');
  const [quizCountInput, setQuizCountInput] = useState<string>('10');
  const [quizSeed, setQuizSeed] = useState<number>(DEFAULT_QUIZ_SEED);
  const [quizError, setQuizError] = useState<string | null>(null);
  const [quizIndex, setQuizIndex] = useState<number>(0);
  const [quizSelectedOptionId, setQuizSelectedOptionId] = useState<string | null>(null);
  const [quizTypedValue, setQuizTypedValue] = useState<string>('');
  const [quizAnswered, setQuizAnswered] = useState<boolean>(false);
  const [quizLastCorrect, setQuizLastCorrect] = useState<boolean>(false);
  const [quizScore, setQuizScore] = useState<number>(0);
  const [quizStreak, setQuizStreak] = useState<number>(0);
  const [quizBestStreak, setQuizBestStreak] = useState<number>(0);
  const [quizWeakChars, setQuizWeakChars] = useState<string[]>([]);
  const [quizFinished, setQuizFinished] = useState<boolean>(false);

  // Active quiz session config
  const [activeQuizConfig, setActiveQuizConfig] = useState<{
    script: ScriptId;
    subset: EntrySubset | 'all';
    group: string;
    count: number;
    seed: number;
  }>({
    script: 'hiragana',
    subset: 'basic',
    group: 'all',
    count: 10,
    seed: DEFAULT_QUIZ_SEED,
  });

  // Builder state
  const [builderTab, setBuilderTab] = useState<BuilderTab>('hangul');
  const [initialIdx, setInitialIdx] = useState<number>(0); // ㄱ
  const [medialIdx, setMedialIdx] = useState<number>(0); // ㅏ
  const [finalIdx, setFinalIdx] = useState<number>(21); // ㅇ -> 강 (U+AC15)
  const [decomposeInput, setDecomposeInput] = useState<string>('한글');

  // Matcher state
  const [matcherSubset, setMatcherSubset] = useState<KanaSubset>('basic');
  const [matcherPairCount, setMatcherPairCount] = useState<number>(6);
  const [matcherSeed, setMatcherSeed] = useState<number>(DEFAULT_MATCHER_SEED);
  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const [matchedPairIds, setMatchedPairIds] = useState<string[]>([]);
  const [matcherMistakes, setMatcherMistakes] = useState<number>(0);
  const [matcherMismatchNotice, setMatcherMismatchNotice] = useState<boolean>(false);

  const subsetOptions: readonly EntrySubset[] =
    script === 'hangul'
      ? ['consonant_basic', 'consonant_double', 'vowel_basic', 'vowel_compound']
      : ['basic', 'dakuten', 'yoon'];

  const groupOptions = useMemo(
    () => getGroupOptions(script, subsetFilter),
    [script, subsetFilter],
  );

  const visibleEntries = useMemo(
    () => filterEntries(script, subsetFilter, groupFilter),
    [script, subsetFilter, groupFilter],
  );

  const selectedEntry: ScriptEntry | null = useMemo(() => {
    const entries = getEntriesForScript(script);
    return entries.find((e) => e.id === selectedId) ?? entries[0] ?? null;
  }, [script, selectedId]);

  const activeKanaGrid = useMemo(() => {
    if (script === 'hangul') return [];
    const activeSubset: KanaSubset =
      subsetFilter === 'dakuten' || subsetFilter === 'yoon' ? subsetFilter : 'basic';
    return buildKanaGrid(script, activeSubset);
  }, [script, subsetFilter]);

  const quizSession = useMemo(() => generateQuiz(activeQuizConfig), [activeQuizConfig]);
  const currentQuestion =
    quizSession.ok && quizIndex < quizSession.questions.length
      ? quizSession.questions[quizIndex]
      : null;

  const composedHangul = useMemo(
    () => composeHangul(initialIdx, medialIdx, finalIdx),
    [initialIdx, medialIdx, finalIdx],
  );

  const decomposeResult = useMemo(
    () => decomposeHangulWord(decomposeInput),
    [decomposeInput],
  );

  const matcherRound = useMemo(
    () => generateMatcherRound(matcherSubset, matcherPairCount, matcherSeed),
    [matcherSubset, matcherPairCount, matcherSeed],
  );

  const handleScriptChange = (nextScript: ScriptId) => {
    setScript(nextScript);
    const defaultSubset: EntrySubset = nextScript === 'hangul' ? 'consonant_basic' : 'basic';
    setSubsetFilter(defaultSubset);
    setGroupFilter('all');
    const first = getEntriesForScript(nextScript)[0];
    if (first) setSelectedId(first.id);
    if (mode === 'builder') {
      setBuilderTab(nextScript === 'hangul' ? 'hangul' : 'matcher');
    }
    const parsedCount = Number(quizCountInput);
    const safeCount =
      Number.isInteger(parsedCount) && parsedCount >= MIN_QUIZ_COUNT && parsedCount <= MAX_QUIZ_COUNT
        ? parsedCount
        : 10;
    setActiveQuizConfig({
      script: nextScript,
      subset: defaultSubset,
      group: 'all',
      count: safeCount,
      seed: quizSeed,
    });
    resetQuizProgress();
    setQuizError(null);
  };

  const resetQuizProgress = () => {
    setQuizIndex(0);
    setQuizSelectedOptionId(null);
    setQuizTypedValue('');
    setQuizAnswered(false);
    setQuizLastCorrect(false);
    setQuizScore(0);
    setQuizStreak(0);
    setQuizBestStreak(0);
    setQuizWeakChars([]);
    setQuizFinished(false);
  };

  const startQuiz = (overrideSeed?: number) => {
    const parsedCount = Number(quizCountInput);
    if (
      !Number.isInteger(parsedCount) ||
      parsedCount < MIN_QUIZ_COUNT ||
      parsedCount > MAX_QUIZ_COUNT
    ) {
      setQuizError(ui.quizCountError);
      return;
    }
    const seedToUse = overrideSeed ?? quizSeed;
    const testResult = generateQuiz({
      script,
      subset: subsetFilter,
      group: groupFilter,
      count: parsedCount,
      seed: seedToUse,
    });
    if (!testResult.ok) {
      setQuizError(testResult.error === 'INVALID_COUNT' ? ui.quizCountError : ui.quizEmptyError);
      return;
    }
    setQuizError(null);
    setQuizSeed(seedToUse);
    setActiveQuizConfig({
      script,
      subset: subsetFilter,
      group: groupFilter,
      count: parsedCount,
      seed: seedToUse,
    });
    resetQuizProgress();
  };

  const recordQuizOutcome = (target: ScriptEntry, isCorrect: boolean) => {
    setQuizAnswered(true);
    setQuizLastCorrect(isCorrect);
    setMastery((prev) => recordMasteryAttempt(prev, target.group, isCorrect));
    if (isCorrect) {
      setQuizScore((prev) => prev + 1);
      setQuizStreak((prev) => {
        const next = prev + 1;
        setQuizBestStreak((best) => Math.max(best, next));
        return next;
      });
    } else {
      setQuizStreak(0);
      setQuizWeakChars((prev) => (prev.includes(target.char) ? prev : [...prev, target.char]));
    }
  };

  const handleSelectOption = (option: ScriptEntry) => {
    if (!currentQuestion || quizAnswered) return;
    setQuizSelectedOptionId(option.id);
    recordQuizOutcome(currentQuestion.target, option.id === currentQuestion.target.id);
  };

  const handleSubmitTyped = () => {
    if (!currentQuestion || quizAnswered) return;
    const isCorrect = checkTypedAnswer(currentQuestion.target, quizTypedValue);
    recordQuizOutcome(currentQuestion.target, isCorrect);
  };

  const handleAdvanceQuestion = () => {
    if (!quizSession.ok) return;
    if (quizIndex + 1 >= quizSession.questions.length) {
      setQuizFinished(true);
      return;
    }
    setQuizIndex((prev) => prev + 1);
    setQuizSelectedOptionId(null);
    setQuizTypedValue('');
    setQuizAnswered(false);
    setQuizLastCorrect(false);
  };

  const quizTotal = quizSession.ok ? quizSession.questions.length : 0;
  const quizSummaryText = formatQuizSummaryText(
    {
      heading: ui.quizSummaryHeading,
      scriptLabel: ui.quizScriptLabel,
      scoreLabel: ui.quizScoreLabel,
      accuracyLabel: ui.quizAccuracyLabel,
      streakLabel: ui.quizBestStreakLabel,
      weakLabel: ui.quizWeakHeading,
      noneLabel: ui.quizWeakNone,
    },
    getScriptDisplayName(activeQuizConfig.script, ui),
    quizScore,
    quizTotal,
    quizBestStreak,
    quizWeakChars,
  );

  const resetMatcher = (nextSubset: KanaSubset = matcherSubset, nextCount: number = matcherPairCount, nextSeed: number = nextDeterministicSeed(matcherSeed)) => {
    setMatcherSubset(nextSubset);
    setMatcherPairCount(nextCount);
    setMatcherSeed(nextSeed);
    setSelectedLeftId(null);
    setMatchedPairIds([]);
    setMatcherMistakes(0);
    setMatcherMismatchNotice(false);
  };

  const handleMatchRight = (pairId: string) => {
    if (!selectedLeftId || matchedPairIds.includes(pairId)) return;
    const leftTile = matcherRound.left.find((t) => t.id === selectedLeftId);
    if (!leftTile) return;
    const entry = getEntriesForScript('hiragana').find((e) => e.romaji === leftTile.pairId);
    const groupId = entry?.group ?? 'a';

    if (leftTile.pairId === pairId) {
      setMatchedPairIds((prev) => [...prev, pairId]);
      setSelectedLeftId(null);
      setMatcherMismatchNotice(false);
      setMastery((prev) => recordMasteryAttempt(prev, groupId, true));
    } else {
      setMatcherMistakes((prev) => prev + 1);
      setMatcherMismatchNotice(true);
      setMastery((prev) => recordMasteryAttempt(prev, groupId, false));
    }
  };

  const activeDecomposeError = (() => {
    if (decomposeResult.ok) return null;
    switch (decomposeResult.error) {
      case 'EMPTY_INPUT':
        return ui.decomposeEmpty;
      case 'TEXT_TOO_LONG':
        return ui.decomposeErrorTooLong;
      case 'NOT_HANGUL_SYLLABLE':
        return ui.decomposeErrorInvalid;
      default:
        return ui.decomposeErrorCompose;
    }
  })();

  const activeLookalikePair =
    selectedEntry?.lookalikePairId
      ? LOOKALIKE_PAIRS.find((p) => p.id === selectedEntry.lookalikePairId) ?? null
      : null;

  return (
    <div className="stack">
      {/* Top Control Panel: Writing System & Mode */}
      <div className="panel stack">
        <div className="pair">
          <div className="stack" style={{ gap: '0.45rem' }}>
            <span className="meta" style={{ fontWeight: 600 }}>
              {ui.scriptHeading}
            </span>
            <div className="actions" role="tablist" aria-label={ui.scriptHeading}>
              {(['hiragana', 'katakana', 'hangul'] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  role="tab"
                  aria-selected={script === item}
                  className={script === item ? 'btn primary' : 'btn'}
                  onClick={() => handleScriptChange(item)}
                >
                  <IconTypography size={17} aria-hidden />
                  {getScriptDisplayName(item, ui)}
                </button>
              ))}
            </div>
          </div>

          <div className="stack" style={{ gap: '0.45rem' }}>
            <span className="meta" style={{ fontWeight: 600 }}>
              {ui.modeHeading}
            </span>
            <div className="actions" role="tablist" aria-label={ui.modeHeading}>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'explore'}
                className={mode === 'explore' ? 'btn primary' : 'btn'}
                onClick={() => setMode('explore')}
              >
                <IconTable size={17} aria-hidden />
                {ui.tabExplore}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'quiz'}
                className={mode === 'quiz' ? 'btn primary' : 'btn'}
                onClick={() => setMode('quiz')}
              >
                <IconSparkles size={17} aria-hidden />
                {ui.tabQuiz}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'builder'}
                className={mode === 'builder' ? 'btn primary' : 'btn'}
                onClick={() => {
                  setMode('builder');
                  setBuilderTab(script === 'hangul' ? 'hangul' : 'matcher');
                }}
              >
                <IconArrowsExchange size={17} aria-hidden />
                {ui.tabBuilder}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* MODE 1: INTERACTIVE CHART EXPLORER */}
      {mode === 'explore' && (
        <>
          <div className="split">
            {/* Left: Chart Grid */}
            <div className="panel stack">
              <div className="stack" style={{ gap: '0.3rem' }}>
                <h2>{ui.chartHeading}</h2>
                <p className="meta">{ui.chartHint}</p>
              </div>

              <div className="actions">
                {subsetOptions.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    className={subsetFilter === opt ? 'btn primary' : 'btn'}
                    onClick={() => {
                      setSubsetFilter(opt);
                      setGroupFilter('all');
                    }}
                  >
                    {ui[getSubsetLabelKey(opt)]}
                  </button>
                ))}
              </div>

              {script !== 'hangul' ? (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.rowLabel}</th>
                        {(subsetFilter === 'yoon'
                          ? (['a', 'u', 'o'] as const)
                          : KANA_COLUMNS
                        ).map((col) => (
                          <th key={col} style={{ textAlign: 'center' }}>
                            {getColumnLabel(col, ui)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {activeKanaGrid.map((row) => (
                        <tr key={row.group}>
                          <th scope="row" style={{ whiteSpace: 'nowrap' }}>
                            {row.label}
                          </th>
                          {row.cells.map((cell, idx) => (
                            <td key={`${row.group}-${idx}`} style={{ padding: '0.25rem', textAlign: 'center' }}>
                              {cell ? (
                                <button
                                  type="button"
                                  className={selectedEntry?.id === cell.id ? 'btn primary' : 'btn'}
                                  onClick={() => setSelectedId(cell.id)}
                                  style={{
                                    width: '100%',
                                    minWidth: '3.25rem',
                                    padding: '0.45rem 0.25rem',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    gap: '0.1rem',
                                    position: 'relative',
                                  }}
                                >
                                  <span style={{ fontSize: '1.35rem', lineHeight: 1.2 }}>
                                    {cell.char}
                                  </span>
                                  <span style={{ fontSize: '0.72rem', opacity: 0.85 }}>
                                    {cell.romaji}
                                  </span>
                                  {cell.lookalikePairId && (
                                    <span
                                      aria-label={ui.lookalikeBadge}
                                      style={{
                                        fontSize: '0.62rem',
                                        lineHeight: 1,
                                        padding: '0.12rem 0.28rem',
                                        borderRadius: '999px',
                                        backgroundColor: selectedEntry?.id === cell.id
                                          ? 'rgba(255,255,255,0.22)'
                                          : 'rgba(217, 119, 6, 0.16)',
                                        color: selectedEntry?.id === cell.id ? '#fff' : '#b45309',
                                        fontWeight: 700,
                                      }}
                                    >
                                      !
                                    </span>
                                  )}
                                </button>
                              ) : (
                                <span className="meta">—</span>
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(4.25rem, 1fr))',
                    gap: '0.5rem',
                  }}
                >
                  {visibleEntries.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      className={selectedEntry?.id === entry.id ? 'btn primary' : 'btn'}
                      onClick={() => setSelectedId(entry.id)}
                      style={{
                        padding: '0.6rem 0.35rem',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '0.15rem',
                      }}
                    >
                      <span style={{ fontSize: '1.55rem', lineHeight: 1.15 }}>{entry.char}</span>
                      <span style={{ fontSize: '0.75rem', opacity: 0.85 }}>{entry.romaji}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right: Inspector & Canvas Tracing Pad */}
            <div className="panel stack">
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <h2>{ui.inspectorHeading}</h2>
                {selectedEntry && (
                  <Copy common={common} text={selectedEntry.char}>
                    {ui.copyChar}
                  </Copy>
                )}
              </div>

              {selectedEntry ? (
                <>
                  <div className="pair" style={{ alignItems: 'center' }}>
                    <div
                      className="stat"
                      style={{
                        textAlign: 'center',
                        padding: '1rem',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.25rem',
                      }}
                    >
                      <span style={{ fontSize: '3.6rem', lineHeight: 1.05, fontWeight: 600 }}>
                        {selectedEntry.char}
                      </span>
                      <strong style={{ fontSize: '1.25rem' }}>{selectedEntry.romaji}</strong>
                      <code className="output" dir="ltr">
                        {selectedEntry.ipa}
                      </code>
                    </div>

                    <div className="stack" style={{ gap: '0.45rem' }}>
                      <div className="row">
                        <span className="meta">{ui.strokesLabel}</span>
                        <strong>{formatNumber(lang, selectedEntry.strokes)}</strong>
                      </div>
                      <div className="row">
                        <span className="meta">{ui.unicodeLabel}</span>
                        <code className="output" dir="ltr">
                          {getCharUnicode(selectedEntry.char)}
                        </code>
                      </div>
                      {selectedEntry.twinChar && (
                        <div className="row">
                          <span className="meta">{ui.twinLabel}</span>
                          <strong style={{ fontSize: '1.2rem' }}>{selectedEntry.twinChar}</strong>
                        </div>
                      )}
                      <div className="stack" style={{ gap: '0.2rem' }}>
                        <span className="meta">{ui.cueLabel}</span>
                        <p style={{ margin: 0, fontSize: '0.92rem' }}>
                          {ui[selectedEntry.cueKey]}
                        </p>
                      </div>
                    </div>
                  </div>

                  {activeLookalikePair && (
                    <div
                      role="note"
                      style={{
                        padding: '0.7rem 0.85rem',
                        borderRadius: '0.6rem',
                        border: '1px solid rgba(217, 119, 6, 0.45)',
                        backgroundColor: 'rgba(217, 119, 6, 0.1)',
                      }}
                    >
                      <div className="row" style={{ gap: '0.4rem', alignItems: 'center' }}>
                        <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                          <IconInfoCircle size={17} aria-hidden />
                          {ui.lookalikeBadge}: {activeLookalikePair.firstChar} ({activeLookalikePair.firstRomaji}) / {activeLookalikePair.secondChar} ({activeLookalikePair.secondRomaji})
                        </strong>
                      </div>
                      <p className="meta" style={{ margin: '0.3rem 0 0' }}>
                        {ui[activeLookalikePair.tipKey]}
                      </p>
                    </div>
                  )}

                  <TracingPad
                    char={selectedEntry.char}
                    showGuide={showGuide}
                    onToggleGuide={() => setShowGuide((prev) => !prev)}
                    ui={ui}
                  />
                </>
              ) : (
                <p className="meta">{ui.inspectorEmpty}</p>
              )}
            </div>
          </div>

          {script === 'katakana' && (
            <div className="panel stack">
              <div className="stack" style={{ gap: '0.25rem' }}>
                <h2>{ui.lookalikeHeading}</h2>
                <p className="meta">{ui.lookalikeSub}</p>
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: '0.75rem',
                }}
              >
                {LOOKALIKE_PAIRS.map((pair) => (
                  <div
                    key={pair.id}
                    className="stat"
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.35rem',
                      textAlign: 'start',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <strong style={{ fontSize: '1.6rem' }}>
                        {pair.firstChar}
                      </strong>
                      <span className="meta">{pair.firstRomaji}</span>
                      <span className="meta">/</span>
                      <strong style={{ fontSize: '1.6rem' }}>
                        {pair.secondChar}
                      </strong>
                      <span className="meta">{pair.secondRomaji}</span>
                    </div>
                    <p className="meta" style={{ margin: 0, fontSize: '0.86rem' }}>
                      {ui[pair.tipKey]}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* MODE 2: RECOGNITION QUIZ */}
      {mode === 'quiz' && (
        <div className="split">
          {/* Quiz Settings */}
          <div className="panel stack">
            <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconAdjustments size={19} aria-hidden />
              {ui.quizSetupHeading}
            </h2>

            <div className="stack" style={{ gap: '0.4rem' }}>
              <span className="meta">{ui.quizInputModeLabel}</span>
              <div className="actions">
                <button
                  type="button"
                  className={quizInputMode === 'multiple' ? 'btn primary' : 'btn'}
                  onClick={() => setQuizInputMode('multiple')}
                >
                  <IconEye size={17} aria-hidden />
                  {ui.quizModeMultiple}
                </button>
                <button
                  type="button"
                  className={quizInputMode === 'typing' ? 'btn primary' : 'btn'}
                  onClick={() => setQuizInputMode('typing')}
                >
                  <IconKeyboard size={17} aria-hidden />
                  {ui.quizModeTyping}
                </button>
              </div>
            </div>

            <div className="pair">
              <label>
                {ui.filterRowLabel}
                <select
                  value={subsetFilter}
                  onChange={(e) => {
                    const next = e.target.value as EntrySubset | 'all';
                    setSubsetFilter(next);
                    setGroupFilter('all');
                  }}
                >
                  <option value="all">{ui.subsetAll}</option>
                  {subsetOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {ui[getSubsetLabelKey(opt)]}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                {ui.rowLabel}
                <select
                  value={groupFilter}
                  onChange={(e) => setGroupFilter(e.target.value)}
                >
                  <option value="all">{ui.allRows}</option>
                  {groupOptions.map((g) => (
                    <option key={g} value={g}>
                      {getShortGroupLabel(g)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.quizCountLabel}
                <input
                  type="number"
                  min={MIN_QUIZ_COUNT}
                  max={MAX_QUIZ_COUNT}
                  value={quizCountInput}
                  onChange={(e) => setQuizCountInput(e.target.value)}
                />
              </label>

              <label>
                {ui.quizSeedLabel}
                <input
                  type="number"
                  min={1}
                  max={999999}
                  value={quizSeed}
                  onChange={(e) => setQuizSeed(Math.max(1, Number(e.target.value) || DEFAULT_QUIZ_SEED))}
                />
              </label>
            </div>

            <div className="actions">
              <button
                type="button"
                className="btn primary"
                onClick={() => startQuiz()}
              >
                <IconRefresh size={17} aria-hidden />
                {ui.quizStart}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => startQuiz(nextDeterministicSeed(quizSeed))}
              >
                <IconSparkles size={17} aria-hidden />
                {ui.quizNewSeed}
              </button>
            </div>

            {quizError && <p role="alert">{quizError}</p>}

            <div className="pair">
              <div className="stat">
                <span>{ui.quizScoreLabel}</span>
                <strong>
                  {formatNumber(lang, quizScore)} / {formatNumber(lang, quizTotal)}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.quizStreakLabel}</span>
                <strong>
                  {formatNumber(lang, quizStreak)} ({formatNumber(lang, quizBestStreak)})
                </strong>
              </div>
            </div>
          </div>

          {/* Active Quiz Card */}
          <div className="panel stack" aria-live="polite">
            {quizFinished || !currentQuestion ? (
              <div className="stack">
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                    <IconCircleCheck size={20} aria-hidden />
                    {ui.quizCompleteHeading}
                  </h2>
                  <Copy common={common} text={quizSummaryText}>
                    {ui.quizCopySummary}
                  </Copy>
                </div>

                <div className="pair">
                  <div className="stat">
                    <span>{ui.quizAccuracyLabel}</span>
                    <strong>
                      {quizTotal > 0 ? getMasteryPercentLabel(lang, quizScore / quizTotal) : '—'}
                    </strong>
                  </div>
                  <div className="stat">
                    <span>{ui.quizBestStreakLabel}</span>
                    <strong>{formatNumber(lang, quizBestStreak)}</strong>
                  </div>
                </div>

                <div className="stack" style={{ gap: '0.35rem' }}>
                  <span className="meta" style={{ fontWeight: 600 }}>
                    {ui.quizWeakHeading}
                  </span>
                  {quizWeakChars.length === 0 ? (
                    <p className="meta">{ui.quizWeakNone}</p>
                  ) : (
                    <div className="actions">
                      {quizWeakChars.map((ch) => (
                        <code key={ch} className="output" dir="ltr" style={{ fontSize: '1.25rem' }}>
                          {ch}
                        </code>
                      ))}
                    </div>
                  )}
                </div>

                <div className="actions">
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => startQuiz(nextDeterministicSeed(quizSeed))}
                  >
                    <IconRefresh size={17} aria-hidden />
                    {ui.quizRetryWeak}
                  </button>
                </div>
              </div>
            ) : (
              <div className="stack">
                <div className="row">
                  <span className="meta" style={{ fontWeight: 600 }}>
                    {ui.quizQuestionLabel} {formatNumber(lang, quizIndex + 1)} {ui.quizOf}{' '}
                    {formatNumber(lang, quizTotal)}
                  </span>
                  <code className="output" dir="ltr">
                    #{activeQuizConfig.seed}
                  </code>
                </div>

                <div
                  className="stat"
                  style={{
                    textAlign: 'center',
                    padding: '1.6rem 1rem',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '0.35rem',
                  }}
                >
                  <span className="meta">
                    {quizInputMode === 'multiple' ? ui.quizPromptSelect : ui.quizPromptType}
                  </span>
                  <strong style={{ fontSize: '4.25rem', lineHeight: 1.05 }}>
                    {currentQuestion.target.char}
                  </strong>
                </div>

                {quizInputMode === 'multiple' ? (
                  <div className="pair" style={{ gap: '0.6rem' }}>
                    {currentQuestion.options.map((opt) => {
                      const isPicked = quizSelectedOptionId === opt.id;
                      const isTarget = opt.id === currentQuestion.target.id;
                      let borderStyle = '';
                      if (quizAnswered && isTarget) {
                        borderStyle = '2px solid #16a34a';
                      } else if (quizAnswered && isPicked && !isTarget) {
                        borderStyle = '2px solid #dc2626';
                      }
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          className={quizAnswered && isTarget ? 'btn primary' : 'btn'}
                          disabled={quizAnswered}
                          onClick={() => handleSelectOption(opt)}
                          style={{
                            padding: '0.8rem',
                            fontSize: '1.1rem',
                            fontWeight: 600,
                            border: borderStyle || undefined,
                          }}
                        >
                          {opt.romaji}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="stack" style={{ gap: '0.5rem' }}>
                    <input
                      type="text"
                      value={quizTypedValue}
                      disabled={quizAnswered}
                      placeholder={ui.quizTypePlaceholder}
                      onChange={(e) => setQuizTypedValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !quizAnswered) {
                          handleSubmitTyped();
                        }
                      }}
                    />
                    <div className="actions">
                      <button
                        type="button"
                        className="btn primary"
                        disabled={quizAnswered || !quizTypedValue.trim()}
                        onClick={handleSubmitTyped}
                      >
                        <IconCheck size={17} aria-hidden />
                        {ui.quizSubmit}
                      </button>
                    </div>
                  </div>
                )}

                {quizAnswered && (
                  <div
                    role="status"
                    className="row"
                    style={{
                      padding: '0.7rem 0.85rem',
                      borderRadius: '0.6rem',
                      backgroundColor: quizLastCorrect
                        ? 'rgba(22, 163, 74, 0.12)'
                        : 'rgba(220, 38, 38, 0.12)',
                      flexWrap: 'wrap',
                      gap: '0.5rem',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontWeight: 600 }}>
                      {quizLastCorrect ? (
                        <IconCheck size={18} aria-hidden />
                      ) : (
                        <IconX size={18} aria-hidden />
                      )}
                      {quizLastCorrect
                        ? `${ui.quizCorrectFeedback} ${currentQuestion.target.char} = ${currentQuestion.correctRomaji}`
                        : `${ui.quizIncorrectFeedback} ${currentQuestion.correctRomaji} (${currentQuestion.target.ipa})`}
                    </span>
                    <button
                      type="button"
                      className="btn primary"
                      onClick={handleAdvanceQuestion}
                    >
                      {quizIndex + 1 >= quizTotal ? ui.quizFinish : ui.quizNext}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODE 3: HANGUL SYLLABLE COMPOSER & KANA TWIN MATCHER */}
      {mode === 'builder' && (
        <div className="stack">
          <div className="panel">
            <div className="actions" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={builderTab === 'hangul'}
                className={builderTab === 'hangul' ? 'btn primary' : 'btn'}
                onClick={() => setBuilderTab('hangul')}
              >
                <IconEdit size={17} aria-hidden />
                {ui.builderTabHangul}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={builderTab === 'matcher'}
                className={builderTab === 'matcher' ? 'btn primary' : 'btn'}
                onClick={() => setBuilderTab('matcher')}
              >
                <IconArrowsExchange size={17} aria-hidden />
                {ui.builderTabMatcher}
              </button>
            </div>
          </div>

          {builderTab === 'hangul' ? (
            <div className="split">
              <div className="panel stack">
                <div className="stack" style={{ gap: '0.25rem' }}>
                  <h2>{ui.composerHeading}</h2>
                  <p className="meta">{ui.composerSub}</p>
                </div>

                {/* Live Composed Syllable Card */}
                {composedHangul.ok ? (
                  <div className="stat" style={{ textAlign: 'center', padding: '1rem' }}>
                    <span className="meta">{ui.composedResultLabel}</span>
                    <div
                      style={{
                        fontSize: '4rem',
                        lineHeight: 1.1,
                        fontWeight: 700,
                        margin: '0.25rem 0',
                      }}
                    >
                      {composedHangul.data.char}
                    </div>
                    <div className="actions" style={{ justifyContent: 'center', gap: '0.5rem' }}>
                      <code className="output" dir="ltr">
                        {composedHangul.data.hexCodePoint}
                      </code>
                      <strong style={{ fontSize: '1.15rem' }}>
                        {composedHangul.data.romanization}
                      </strong>
                      <Copy common={common} text={composedHangul.data.char}>
                        {ui.copySyllable}
                      </Copy>
                    </div>
                    <div style={{ marginTop: '0.55rem' }}>
                      <span className="meta">{ui.formulaLabel}: </span>
                      <code className="output" dir="ltr" style={{ fontSize: '0.82rem' }}>
                        {composedHangul.data.formula}
                      </code>
                    </div>
                  </div>
                ) : (
                  <p role="alert">{ui.decomposeErrorCompose}</p>
                )}

                {/* Initials (19) */}
                <div className="stack" style={{ gap: '0.3rem' }}>
                  <span className="meta" style={{ fontWeight: 600 }}>
                    {ui.initialLabel}
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
                    {HANGUL_INITIALS.map((jamo, idx) => (
                      <button
                        key={`init-${jamo}`}
                        type="button"
                        className={initialIdx === idx ? 'btn primary' : 'btn'}
                        style={{ minWidth: '2.45rem', padding: '0.35rem 0.45rem' }}
                        onClick={() => setInitialIdx(idx)}
                      >
                        {jamo}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Medials (21) */}
                <div className="stack" style={{ gap: '0.3rem' }}>
                  <span className="meta" style={{ fontWeight: 600 }}>
                    {ui.medialLabel}
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
                    {HANGUL_MEDIALS.map((jamo, idx) => (
                      <button
                        key={`med-${jamo}`}
                        type="button"
                        className={medialIdx === idx ? 'btn primary' : 'btn'}
                        style={{ minWidth: '2.45rem', padding: '0.35rem 0.45rem' }}
                        onClick={() => setMedialIdx(idx)}
                      >
                        {jamo}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Finals (28) */}
                <div className="stack" style={{ gap: '0.3rem' }}>
                  <span className="meta" style={{ fontWeight: 600 }}>
                    {ui.finalLabel}
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
                    {HANGUL_FINALS.map((jamo, idx) => (
                      <button
                        key={`fin-${idx}-${jamo || 'none'}`}
                        type="button"
                        className={finalIdx === idx ? 'btn primary' : 'btn'}
                        style={{ minWidth: '2.45rem', padding: '0.35rem 0.45rem' }}
                        onClick={() => setFinalIdx(idx)}
                      >
                        {jamo || ui.finalNone}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Word Decomposer */}
              <div className="panel stack">
                <h2>{ui.decomposeHeading}</h2>
                <label>
                  {ui.decomposeLabel}
                  <input
                    type="text"
                    maxLength={MAX_DECOMPOSE_LENGTH + 8}
                    placeholder={ui.decomposePlaceholder}
                    value={decomposeInput}
                    onChange={(e) => setDecomposeInput(e.target.value)}
                  />
                </label>

                <div className="stack" style={{ gap: '0.35rem' }}>
                  <span className="meta">{ui.decomposePresets}</span>
                  <div className="actions">
                    {HANGUL_PRESET_WORDS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        className="btn"
                        onClick={() => setDecomposeInput(preset.word)}
                      >
                        {preset.word} ({preset.romanization})
                      </button>
                    ))}
                  </div>
                </div>

                {activeDecomposeError && <p role="alert">{activeDecomposeError}</p>}

                {decomposeResult.ok && (
                  <>
                    {decomposeResult.skippedCount > 0 && (
                      <p className="meta">
                        {ui.decomposeSkipped} {formatNumber(lang, decomposeResult.skippedCount)}
                      </p>
                    )}
                    <div className="table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>{ui.decomposeColSyllable}</th>
                            <th>{ui.decomposeColJamo}</th>
                            <th>{ui.decomposeColRomaji}</th>
                            <th>{ui.decomposeColUnicode}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {decomposeResult.syllables.map((syl, idx) => (
                            <tr key={`${syl.hexCodePoint}-${idx}`}>
                              <td style={{ fontSize: '1.35rem', fontWeight: 700 }}>{syl.char}</td>
                              <td>
                                {syl.initial} ({syl.initialIndex}) + {syl.medial} ({syl.medialIndex})
                                {syl.finalIndex > 0 ? ` + ${syl.final} (${syl.finalIndex})` : ''}
                              </td>
                              <td>{syl.romanization}</td>
                              <td>
                                <code className="output" dir="ltr">
                                  {syl.hexCodePoint}
                                </code>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            </div>
          ) : (
            /* Kana Twin Matcher */
            <div className="panel stack">
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <div className="stack" style={{ gap: '0.2rem' }}>
                  <h2>{ui.matcherHeading}</h2>
                  <p className="meta">{ui.matcherSub}</p>
                </div>
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => resetMatcher(matcherSubset, matcherPairCount, nextDeterministicSeed(matcherSeed))}
                >
                  <IconRefresh size={17} aria-hidden />
                  {ui.matcherNewRound}
                </button>
              </div>

              <div className="pair">
                <label>
                  {ui.matcherSubsetLabel}
                  <select
                    value={matcherSubset}
                    onChange={(e) => resetMatcher(e.target.value as KanaSubset, matcherPairCount)}
                  >
                    <option value="basic">{ui.subsetBasic}</option>
                    <option value="dakuten">{ui.subsetDakuten}</option>
                    <option value="yoon">{ui.subsetYoon}</option>
                  </select>
                </label>

                <label>
                  {ui.matcherPairCountLabel}
                  <select
                    value={matcherPairCount}
                    onChange={(e) => resetMatcher(matcherSubset, Number(e.target.value))}
                  >
                    <option value={4}>4</option>
                    <option value={6}>6</option>
                    <option value={8}>8</option>
                  </select>
                </label>
              </div>

              <div className="pair">
                <div className="stat">
                  <span>{ui.matcherMatchedLabel}</span>
                  <strong>
                    {formatNumber(lang, matchedPairIds.length)} / {formatNumber(lang, matcherRound.left.length)}
                  </strong>
                </div>
                <div className="stat">
                  <span>{ui.matcherMistakesLabel}</span>
                  <strong>
                    {formatNumber(lang, matcherMistakes)} · #{matcherRound.seed}
                  </strong>
                </div>
              </div>

              {matchedPairIds.length === matcherRound.left.length && (
                <p
                  role="status"
                  style={{
                    fontWeight: 600,
                    padding: '0.6rem 0.85rem',
                    borderRadius: '0.5rem',
                    backgroundColor: 'rgba(22, 163, 74, 0.14)',
                    margin: 0,
                  }}
                >
                  {ui.matcherComplete}
                </p>
              )}

              {matcherMismatchNotice && (
                <p role="alert" style={{ margin: 0 }}>
                  {ui.matcherMismatch}
                </p>
              )}

              <div className="pair">
                <div className="stack" style={{ gap: '0.45rem' }}>
                  <h3>{ui.matcherLeftHeading}</h3>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.5rem' }}>
                    {matcherRound.left.map((tile) => {
                      const isMatched = matchedPairIds.includes(tile.pairId);
                      const isSelected = selectedLeftId === tile.id;
                      return (
                        <button
                          key={tile.id}
                          type="button"
                          disabled={isMatched}
                          className={isSelected ? 'btn primary' : 'btn'}
                          onClick={() => {
                            setSelectedLeftId(tile.id);
                            setMatcherMismatchNotice(false);
                          }}
                          style={{
                            padding: '0.85rem 0.4rem',
                            fontSize: '1.65rem',
                            opacity: isMatched ? 0.45 : 1,
                          }}
                        >
                          {tile.char}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="stack" style={{ gap: '0.45rem' }}>
                  <h3>{ui.matcherRightHeading}</h3>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.5rem' }}>
                    {matcherRound.right.map((tile) => {
                      const isMatched = matchedPairIds.includes(tile.pairId);
                      return (
                        <button
                          key={tile.id}
                          type="button"
                          disabled={isMatched || !selectedLeftId}
                          className="btn"
                          onClick={() => handleMatchRight(tile.pairId)}
                          style={{
                            padding: '0.85rem 0.4rem',
                            fontSize: '1.65rem',
                            opacity: isMatched ? 0.45 : 1,
                          }}
                        >
                          {tile.char}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Session Mastery Heatmap (shared across all modes) */}
      <MasteryHeatmap
        lang={lang}
        script={script}
        mastery={mastery}
        onReset={() => setMastery({})}
        ui={ui}
      />
    </div>
  );
}
