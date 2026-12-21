import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  IconActivity,
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconClock,
  IconDownload,
  IconKeyboard,
  IconPlayerPlay,
  IconPlayerStop,
  IconRefresh,
  IconSparkles,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  ALL_OPERATIONS,
  FIXED_COUNTS,
  OPERATION_SYMBOLS,
  PREVIEW_SAMPLE_PROBLEM,
  TIMED_DURATIONS,
  applyDifficultyPreset,
  checkSubmittedAnswer,
  computeSessionAnalytics,
  createDefaultConfig,
  createRng,
  evaluateTypedInput,
  exportAttemptsToCsv,
  exportHistoryToCsv,
  formatProblemPrompt,
  generateProblem,
  sessionHistoryReducer,
  validateConfig,
  type AttemptRecord,
  type ConfigErrorKey,
  type DifficultyId,
  type DrillConfig,
  type DrillMode,
  type DrillProblem,
  type OperationBreakdown,
  type OperationId,
  type StrategyHint,
} from './drill';

type Phase = 'ready' | 'running' | 'finished';

type LastFeedback = {
  kind: 'correct' | 'wrong' | 'skipped';
  prompt: string;
  answer: number;
  typed: string;
};

type PresetId = Exclude<DifficultyId, 'custom'>;

const PRESET_ORDER: readonly PresetId[] = ['warmup', 'standard', 'sharp', 'quant'];
const NUMPAD_DIGITS: readonly string[] = ['7', '8', '9', '4', '5', '6', '1', '2', '3'];
const INITIAL_TIMED_BUFFER = 120;

const OP_ACCENT: Record<OperationId, string> = {
  add: '#1d4ed8',
  sub: '#0f766e',
  mul: '#6d28d9',
  div: '#0369a1',
  pct: '#b45309',
  sq: '#be123c',
};

function opLabel(op: OperationId, ui: Record<string, string>): string {
  switch (op) {
    case 'add':
      return ui.opAdd;
    case 'sub':
      return ui.opSub;
    case 'mul':
      return ui.opMul;
    case 'div':
      return ui.opDiv;
    case 'pct':
      return ui.opPct;
    case 'sq':
      return ui.opSq;
  }
}

function difficultyLabel(id: DifficultyId, ui: Record<string, string>): string {
  switch (id) {
    case 'warmup':
      return ui.diffWarmup;
    case 'standard':
      return ui.diffStandard;
    case 'sharp':
      return ui.diffSharp;
    case 'quant':
      return ui.diffQuant;
    case 'custom':
      return ui.diffCustom;
  }
}

function modeLabel(mode: DrillMode, ui: Record<string, string>): string {
  return mode === 'timed' ? ui.modeTimed : ui.modeFixed;
}

function errorText(key: ConfigErrorKey, ui: Record<string, string>): string {
  switch (key) {
    case 'errNoOperations':
      return ui.errNoOperations;
    case 'errDurationBounds':
      return ui.errDurationBounds;
    case 'errQuestionCountBounds':
      return ui.errQuestionCountBounds;
    case 'errAddSubRange':
      return ui.errAddSubRange;
    case 'errMulDivLeftRange':
      return ui.errMulDivLeftRange;
    case 'errMulDivRightRange':
      return ui.errMulDivRightRange;
    case 'errPctMaxBase':
      return ui.errPctMaxBase;
    case 'errSquareRange':
      return ui.errSquareRange;
    case 'errSeedBounds':
      return ui.errSeedBounds;
  }
}

function renderHint(hint: StrategyHint, ui: Record<string, string>): string {
  const template = ui[hint.key] ?? '';
  return template.replace(/\{(\w+)\}/g, (_match, name: string) => {
    const val = hint.params[name];
    return val !== undefined ? String(val) : '';
  });
}

function fmtSeconds(lang: AppProps['lang'], ms: number, unit: string): string {
  const sec = ms / 1000;
  return `${formatNumber(lang, sec, {
    minimumFractionDigits: sec < 10 ? 2 : 1,
    maximumFractionDigits: sec < 10 ? 2 : 1,
  })} ${unit}`;
}

function fmtClock(seconds: number): string {
  const clamped = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function triggerCsvDownload(csv: string, filename: string): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(href), 30000);
}

function OperationChart({
  lang,
  ui,
  breakdown,
  enabledOps,
  isReady,
}: {
  lang: AppProps['lang'];
  ui: Record<string, string>;
  breakdown: readonly OperationBreakdown[];
  enabledOps: readonly OperationId[];
  isReady: boolean;
}) {
  const opsToDisplay: readonly OperationId[] = isReady
    ? enabledOps.length > 0
      ? enabledOps
      : ALL_OPERATIONS.slice(0, 4)
    : breakdown.map((item) => item.op);

  const byOp = useMemo(() => {
    const map = new Map<OperationId, OperationBreakdown>();
    for (const item of breakdown) map.set(item.op, item);
    return map;
  }, [breakdown]);

  const width = 520;
  const rowH = 44;
  const topPad = 32;
  const bottomPad = 14;
  const labelW = 68;
  const valueW = 120;
  const barAreaW = width - labelW - valueW - 12;
  const height = topPad + Math.max(opsToDisplay.length, 1) * rowH + bottomPad;

  const maxTimeMs = Math.max(
    2500,
    ...breakdown.map((b) => Math.max(b.avgTimeMs, 1)),
  );

  return (
    <div className="mm-chart-wrap">
      <div className="row mm-chart-legend" style={{ justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
        <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <IconActivity size={18} aria-hidden />
          {ui.chartHeading}
        </strong>
        <div className="row" style={{ gap: '12px', fontSize: '12px' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span className="mm-dot" style={{ background: '#1d4ed8' }} aria-hidden />
            {ui.chartLegendAccuracy}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span className="mm-dot" style={{ background: '#0f766e' }} aria-hidden />
            {ui.chartLegendSpeed}
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        role="img"
        aria-label={isReady ? ui.chartAriaReady : ui.chartAriaResults}
        className="mm-svg"
      >
        <line x1={labelW} y1={topPad - 6} x2={labelW + barAreaW} y2={topPad - 6} stroke="#cbd5e1" strokeWidth="1" />
        {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
          const x = labelW + tick * barAreaW;
          return (
            <g key={tick}>
              <line
                x1={x}
                y1={topPad - 6}
                x2={x}
                y2={height - bottomPad}
                stroke="#e2e8f0"
                strokeWidth="1"
                strokeDasharray={tick === 0 ? undefined : '3 3'}
              />
              <text
                x={x}
                y={topPad - 13}
                textAnchor="middle"
                fontSize="10"
                fill="#64748b"
              >
                {formatPercent(lang, tick)}
              </text>
            </g>
          );
        })}

        {opsToDisplay.map((op, index) => {
          const y = topPad + index * rowH;
          const row = byOp.get(op);
          const accFrac = isReady || !row ? 0 : Math.max(0, Math.min(1, row.accuracy));
          const speedFrac = isReady || !row ? 0 : Math.max(0.04, Math.min(1, row.avgTimeMs / maxTimeMs));
          const accBarW = isReady ? barAreaW * (0.28 + (index % 3) * 0.16) : Math.max(row && row.correct > 0 ? 4 : 0, accFrac * barAreaW);
          const speedBarW = isReady ? barAreaW * (0.22 + ((index + 1) % 3) * 0.14) : speedFrac * barAreaW;

          return (
            <g key={op}>
              <text
                x={labelW - 10}
                y={y + 22}
                textAnchor="end"
                fontSize="15"
                fontWeight="700"
                fill="#102a43"
              >
                {OPERATION_SYMBOLS[op]}
              </text>

              <rect
                x={labelW}
                y={y + 8}
                width={barAreaW}
                height={10}
                rx={5}
                fill="#eef2f6"
              />
              <rect
                x={labelW}
                y={y + 8}
                width={accBarW}
                height={10}
                rx={5}
                fill={isReady ? '#cbd5e1' : OP_ACCENT[op]}
              />

              <rect
                x={labelW}
                y={y + 22}
                width={barAreaW}
                height={8}
                rx={4}
                fill="#eef2f6"
              />
              <rect
                x={labelW}
                y={y + 22}
                width={speedBarW}
                height={8}
                rx={4}
                fill={isReady ? '#e2e8f0' : '#0f766e'}
                opacity={isReady ? 1 : 0.8}
              />

              <text
                x={labelW + barAreaW + 10}
                y={y + 17}
                fontSize="11.5"
                fontWeight="600"
                fill={isReady ? '#94a3b8' : '#102a43'}
              >
                {isReady || !row ? '—' : formatPercent(lang, row.accuracy)}
              </text>
              <text
                x={labelW + barAreaW + 10}
                y={y + 30}
                fontSize="10.5"
                fill={isReady ? '#94a3b8' : '#486581'}
              >
                {isReady || !row
                  ? ui.chartNoData
                  : fmtSeconds(lang, row.avgTimeMs, ui.secondsUnit)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [config, setConfig] = useState<DrillConfig>(() => createDefaultConfig());
  const [phase, setPhase] = useState<Phase>('ready');
  const [problems, setProblems] = useState<DrillProblem[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [inputValue, setInputValue] = useState<string>('');
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [remainingSec, setRemainingSec] = useState<number>(config.durationSeconds);
  const [elapsedTotalMs, setElapsedTotalMs] = useState<number>(0);
  const [lastFeedback, setLastFeedback] = useState<LastFeedback | null>(null);
  const [flashKind, setFlashKind] = useState<'none' | 'correct' | 'wrong'>('none');
  const [showNumpad, setShowNumpad] = useState<boolean>(true);
  const [isWeakSpotRun, setIsWeakSpotRun] = useState<boolean>(false);
  const [activeRunConfig, setActiveRunConfig] = useState<DrillConfig>(config);
  const [history, dispatchHistory] = useReducer(sessionHistoryReducer, []);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const rngRef = useRef<() => number>(createRng(config.seed));
  const runStartRef = useRef<number>(0);
  const questionStartRef = useRef<number>(0);
  const attemptsRef = useRef<AttemptRecord[]>([]);
  const finishedRef = useRef<boolean>(false);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionCounterRef = useRef<number>(1);

  const validation = useMemo(() => validateConfig(config), [config]);

  const currentProblem = problems[currentIndex] ?? null;

  const triggerFlash = useCallback((kind: 'correct' | 'wrong'): void => {
    setFlashKind(kind);
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => {
      setFlashKind('none');
    }, 240);
  }, []);

  const finalizeRun = useCallback(
    (finalAttempts: AttemptRecord[], runConfig: DrillConfig, weakRun: boolean): void => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      const now = performance.now();
      const rawElapsed = Math.max(1, now - runStartRef.current);
      const effectiveElapsed =
        runConfig.mode === 'timed' && !weakRun
          ? Math.min(rawElapsed, runConfig.durationSeconds * 1000)
          : rawElapsed;

      setElapsedTotalMs(effectiveElapsed);
      setAttempts(finalAttempts);
      setPhase('finished');

      if (finalAttempts.length > 0) {
        const analytics = computeSessionAnalytics(
          finalAttempts,
          effectiveElapsed,
          runConfig.difficulty,
        );
        const runId = sessionCounterRef.current;
        sessionCounterRef.current = runId + 1;

        dispatchHistory({
          type: 'add',
          session: {
            id: runId,
            timestampIso: new Date().toISOString().slice(0, 19).replace('T', ' '),
            mode: weakRun ? 'fixed' : runConfig.mode,
            difficulty: runConfig.difficulty,
            operations: [...runConfig.operations],
            correctCount: analytics.correctCount,
            totalAnswered: analytics.totalAnswered,
            accuracy: analytics.accuracy,
            ppm: analytics.ppm,
            avgTimeMs: analytics.avgTimeMs,
            bestStreak: analytics.bestStreak,
            speedRating: analytics.speedRating,
            elapsedTotalMs: effectiveElapsed,
          },
        });
      }
    },
    [],
  );

  // Clean up flash timeout on unmount
  useEffect(() => {
    return () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, []);

  // Countdown loop for timed sprints
  useEffect(() => {
    if (phase !== 'running' || activeRunConfig.mode !== 'timed' || isWeakSpotRun) return;
    const totalMs = activeRunConfig.durationSeconds * 1000;
    const id = setInterval(() => {
      const elapsed = performance.now() - runStartRef.current;
      const left = Math.max(0, (totalMs - elapsed) / 1000);
      setRemainingSec(left);
      if (elapsed >= totalMs) {
        clearInterval(id);
        finalizeRun(attemptsRef.current, activeRunConfig, false);
      }
    }, 100);
    return () => clearInterval(id);
  }, [phase, activeRunConfig, isWeakSpotRun, finalizeRun]);

  // Focus input when entering running phase
  useEffect(() => {
    if (phase === 'running') {
      const id = setTimeout(() => {
        inputRef.current?.focus();
      }, 20);
      return () => clearTimeout(id);
    }
  }, [phase]);

  const startDrill = useCallback(
    (overrideConfig?: DrillConfig, customProblems?: DrillProblem[]): void => {
      const candidate = overrideConfig ?? config;
      const check = validateConfig(candidate);
      if (!check.ok) return;

      const validCfg = check.config;
      const weakMode = Boolean(customProblems && customProblems.length > 0);
      const rng = createRng(validCfg.seed);
      rngRef.current = rng;

      let initialSet: DrillProblem[];
      if (weakMode && customProblems) {
        initialSet = customProblems.map((p, idx) => ({ ...p, id: idx + 1 }));
      } else {
        const count = validCfg.mode === 'fixed' ? validCfg.questionCount : INITIAL_TIMED_BUFFER;
        initialSet = [];
        for (let i = 0; i < count; i++) {
          initialSet.push(generateProblem(i + 1, validCfg, rng));
        }
      }

      finishedRef.current = false;
      attemptsRef.current = [];
      runStartRef.current = performance.now();
      questionStartRef.current = runStartRef.current;

      setActiveRunConfig(validCfg);
      setIsWeakSpotRun(weakMode);
      setProblems(initialSet);
      setCurrentIndex(0);
      setAttempts([]);
      setInputValue('');
      setLastFeedback(null);
      setFlashKind('none');
      setRemainingSec(validCfg.durationSeconds);
      setElapsedTotalMs(0);
      setPhase('running');
    },
    [config],
  );

  const recordAndAdvance = useCallback(
    (raw: string, submittedValue: number | null, correct: boolean, skipped: boolean): void => {
      const prob = problems[currentIndex];
      if (!prob || finishedRef.current) return;

      const now = performance.now();
      const qElapsed = Math.max(0, now - questionStartRef.current);
      const record: AttemptRecord = {
        problem: prob,
        submittedRaw: raw,
        submittedValue,
        correct,
        skipped,
        elapsedMs: qElapsed,
      };

      const nextAttempts = [...attemptsRef.current, record];
      attemptsRef.current = nextAttempts;
      setAttempts(nextAttempts);
      setInputValue('');
      setLastFeedback({
        kind: correct ? 'correct' : skipped ? 'skipped' : 'wrong',
        prompt: formatProblemPrompt(prob, ui.pctOfWord),
        answer: prob.answer,
        typed: raw.trim(),
      });
      triggerFlash(correct ? 'correct' : 'wrong');

      const nextIdx = currentIndex + 1;
      const isFixedEnd =
        (isWeakSpotRun || activeRunConfig.mode === 'fixed') && nextIdx >= problems.length;

      if (isFixedEnd) {
        finalizeRun(nextAttempts, activeRunConfig, isWeakSpotRun);
        return;
      }

      // Top up buffer seamlessly during very fast timed sprints
      if (!isWeakSpotRun && activeRunConfig.mode === 'timed' && nextIdx >= problems.length - 5) {
        const extra: DrillProblem[] = [];
        const baseId = problems.length;
        for (let i = 0; i < 40; i++) {
          extra.push(generateProblem(baseId + i + 1, activeRunConfig, rngRef.current));
        }
        setProblems((prev) => [...prev, ...extra]);
      }

      questionStartRef.current = performance.now();
      setCurrentIndex(nextIdx);
      inputRef.current?.focus();
    },
    [
      problems,
      currentIndex,
      activeRunConfig,
      isWeakSpotRun,
      ui.pctOfWord,
      triggerFlash,
      finalizeRun,
    ],
  );

  const handleAnswerValueChange = useCallback(
    (nextRaw: string): void => {
      // Allow only optional leading minus and digits
      if (nextRaw !== '' && !/^-?\d*$/.test(nextRaw)) return;
      setInputValue(nextRaw);

      if (!currentProblem) return;
      const status = evaluateTypedInput(nextRaw, currentProblem.answer, activeRunConfig.autoSubmit);
      if (status === 'auto-correct') {
        recordAndAdvance(nextRaw, Number(nextRaw.trim()), true, false);
      }
    },
    [currentProblem, activeRunConfig.autoSubmit, recordAndAdvance],
  );

  const handleSubmit = useCallback(
    (e?: FormEvent): void => {
      if (e) e.preventDefault();
      if (!currentProblem) return;
      const trimmed = inputValue.trim();
      if (trimmed === '' || trimmed === '-') {
        inputRef.current?.focus();
        return;
      }
      const checked = checkSubmittedAnswer(trimmed, currentProblem.answer);
      recordAndAdvance(trimmed, checked.parsed, checked.ok, false);
    },
    [currentProblem, inputValue, recordAndAdvance],
  );

  const handleSkip = useCallback((): void => {
    if (!currentProblem) return;
    recordAndAdvance('', null, false, true);
  }, [currentProblem, recordAndAdvance]);

  const handleEndEarly = useCallback((): void => {
    finalizeRun(attemptsRef.current, activeRunConfig, isWeakSpotRun);
  }, [activeRunConfig, isWeakSpotRun, finalizeRun]);

  const handleNumpadKey = useCallback(
    (key: string): void => {
      if (phase !== 'running') return;
      if (key === 'clear') {
        setInputValue('');
      } else if (key === 'back') {
        setInputValue((prev) => prev.slice(0, -1));
      } else if (key === 'sign') {
        setInputValue((prev) => (prev.startsWith('-') ? prev.slice(1) : `-${prev}`));
      } else if (key === 'enter') {
        handleSubmit();
        return;
      } else {
        handleAnswerValueChange(inputValue + key);
      }
      inputRef.current?.focus();
    },
    [phase, inputValue, handleAnswerValueChange, handleSubmit],
  );

  const toggleOperation = (op: OperationId): void => {
    setConfig((prev) => {
      const exists = prev.operations.includes(op);
      const nextOps = exists
        ? prev.operations.filter((item) => item !== op)
        : ALL_OPERATIONS.filter((item) => item === op || prev.operations.includes(item));
      return { ...prev, operations: nextOps };
    });
  };

  const handlePresetSelect = (presetId: PresetId): void => {
    setConfig((prev) => applyDifficultyPreset(prev, presetId));
  };

  const updateRange = (
    field: 'addSubRange' | 'mulDivLeftRange' | 'mulDivRightRange' | 'squareRange',
    bound: 'min' | 'max',
    raw: string,
  ): void => {
    const num = Number(raw);
    if (!Number.isFinite(num)) return;
    setConfig((prev) => ({
      ...prev,
      difficulty: 'custom',
      [field]: {
        ...prev[field],
        [bound]: Math.trunc(num),
      },
    }));
  };

  const handleRandomizeSeed = (): void => {
    const nextSeed = Math.floor(Math.random() * 900000) + 100000;
    setConfig((prev) => ({ ...prev, seed: nextSeed }));
  };

  const handleStartFreshRun = (): void => {
    const freshSeed = Math.floor(Math.random() * 900000) + 100000;
    const nextCfg = { ...config, seed: freshSeed };
    setConfig(nextCfg);
    startDrill(nextCfg);
  };

  const analytics = useMemo(
    () => computeSessionAnalytics(attempts, elapsedTotalMs, activeRunConfig.difficulty),
    [attempts, elapsedTotalMs, activeRunConfig.difficulty],
  );

  const liveStats = useMemo(() => {
    let correct = 0;
    let streak = 0;
    for (let i = 0; i < attempts.length; i++) {
      if (attempts[i].correct) {
        correct++;
        streak++;
      } else {
        streak = 0;
      }
    }
    const accuracy = attempts.length > 0 ? correct / attempts.length : 1;
    return { correct, total: attempts.length, streak, accuracy };
  }, [attempts]);

  const progressPct = useMemo(() => {
    if (isWeakSpotRun || activeRunConfig.mode === 'fixed') {
      const denom = Math.max(1, problems.length);
      return Math.min(100, Math.round((currentIndex / denom) * 100));
    }
    const denom = Math.max(1, activeRunConfig.durationSeconds);
    return Math.max(0, Math.min(100, Math.round(((denom - remainingSec) / denom) * 100)));
  }, [isWeakSpotRun, activeRunConfig, problems.length, currentIndex, remainingSec]);

  const summaryText = useMemo(() => {
    if (phase !== 'finished') return '';
    const opsStr = activeRunConfig.operations.map((op) => OPERATION_SYMBOLS[op]).join(' ');
    return [
      ui.summaryTitle,
      `${ui.summaryMode}: ${isWeakSpotRun ? ui.weakSpotRunBadge : modeLabel(activeRunConfig.mode, ui)}`,
      `${ui.summaryDifficulty}: ${difficultyLabel(activeRunConfig.difficulty, ui)}`,
      `${ui.summaryOperations}: ${opsStr}`,
      `${ui.summaryScore}: ${analytics.correctCount} / ${analytics.totalAnswered}`,
      `${ui.summaryPpm}: ${formatNumber(lang, analytics.ppm, { maximumFractionDigits: 1, minimumFractionDigits: 1 })}`,
      `${ui.summaryAccuracy}: ${formatPercent(lang, analytics.accuracy)}`,
      `${ui.summaryAvgTime}: ${fmtSeconds(lang, analytics.avgTimeMs, ui.secondsUnit)}`,
      `${ui.summaryStreak}: ${analytics.bestStreak}`,
      `${ui.summaryRating}: ${formatNumber(lang, analytics.speedRating)}`,
    ].join('\n');
  }, [phase, activeRunConfig, isWeakSpotRun, analytics, lang, ui]);

  const previewPrompt = formatProblemPrompt(PREVIEW_SAMPLE_PROBLEM, ui.pctOfWord);
  const previewHint = renderHint(PREVIEW_SAMPLE_PROBLEM.hint, ui);

  return (
    <div className="stack mm-root">
      <style>{`
        .mm-ops { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
        .mm-op-btn { min-height: 48px; padding: 8px 10px; justify-content: flex-start; gap: 8px; text-align: start; font-size: 14px; }
        .mm-op-sym { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 6px; font-weight: 700; font-size: 16px; background: #eef2f6; color: var(--navy); flex-shrink: 0; }
        .mm-op-btn[aria-pressed='true'] .mm-op-sym { background: var(--blue); color: white; }
        .mm-pills { display: flex; flex-wrap: wrap; gap: 8px; }
        .mm-pill { min-height: 40px; padding: 6px 12px; font-size: 14px; }
        .mm-preview-card { background: white; border: 1px solid var(--border); border-radius: 10px; padding: 20px; text-align: center; display: grid; gap: 8px; }
        .mm-badge { display: inline-flex; align-items: center; justify-self: center; gap: 6px; padding: 4px 10px; border-radius: 999px; background: var(--soft); color: var(--blue); font-size: 12px; font-weight: 600; }
        .mm-equation-preview { font-size: clamp(32px, 5vw, 48px); font-weight: 700; color: var(--navy); letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
        .mm-chart-wrap { background: white; border: 1px solid var(--border); border-radius: 10px; padding: 14px; display: grid; gap: 10px; }
        .mm-svg { display: block; width: 100%; height: auto; max-width: 100%; }
        .mm-dot { display: inline-block; width: 10px; height: 10px; border-radius: 3px; }
        .mm-progress-track { width: 100%; height: 8px; border-radius: 999px; background: #e2e8f0; overflow: hidden; }
        .mm-progress-fill { height: 100%; background: var(--blue); border-radius: 999px; transition: width 0.15s ease-out; }
        .mm-live-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
        .mm-mini-stat { background: white; border: 1px solid var(--border); border-radius: 8px; padding: 10px 12px; min-width: 0; }
        .mm-mini-stat .meta { display: block; font-size: 11px; }
        .mm-mini-val { display: block; font-size: clamp(20px, 3vw, 26px); font-weight: 700; color: var(--navy); font-variant-numeric: tabular-nums; line-height: 1.25; }
        .mm-arena { background: white; border: 2px solid var(--border); border-radius: 12px; padding: 24px 18px; display: grid; gap: 18px; justify-items: center; transition: border-color 0.15s, background-color 0.15s; }
        .mm-arena.flash-correct { border-color: #16a34a; background: #f0fdf4; }
        .mm-arena.flash-wrong { border-color: var(--risk); background: #fef2f2; }
        .mm-prompt-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 14px; width: 100%; }
        .mm-equation-live { font-size: clamp(34px, 7vw, 56px); font-weight: 700; color: var(--navy); letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
        .mm-answer-form { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; justify-content: center; }
        .mm-answer-input { width: min(200px, 58vw) !important; font-size: clamp(26px, 5vw, 38px) !important; font-weight: 700 !important; text-align: center; font-variant-numeric: tabular-nums; padding: 10px 14px !important; }
        .mm-feedback { font-size: 14px; font-weight: 600; min-height: 22px; display: inline-flex; align-items: center; gap: 6px; }
        .mm-feedback.correct { color: #15803d; }
        .mm-feedback.wrong, .mm-feedback.skipped { color: var(--risk); }
        .mm-numpad { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; width: min(320px, 100%); }
        .mm-key { min-height: 48px; font-size: 18px; font-weight: 600; font-variant-numeric: tabular-nums; }
        .mm-stats-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
        .mm-stat-card { background: white; border: 1px solid var(--border); border-radius: 10px; padding: 14px; min-width: 0; }
        .mm-stat-card .stat { font-size: clamp(26px, 3.6vw, 40px); letter-spacing: -0.03em; }
        .mm-status-pill { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 999px; font-size: 12px; font-weight: 600; }
        .mm-status-pill.ok { background: #dcfce7; color: #166534; }
        .mm-status-pill.err { background: #fee2e2; color: #991b1b; }
        .mm-status-pill.slow { background: #fef3c7; color: #92400e; }
        .mm-details { border: 1px solid var(--border); border-radius: 8px; padding: 12px 14px; background: white; }
        .mm-details summary { cursor: pointer; font-weight: 600; color: var(--navy); display: flex; align-items: center; gap: 8px; list-style: none; }
        .mm-details-body { margin-top: 14px; display: grid; gap: 12px; }
        .mm-range-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
        @media (max-width: 720px) {
          .mm-ops { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .mm-live-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .mm-stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
        @media (max-width: 420px) {
          .mm-range-grid { grid-template-columns: 1fr; }
          .mm-ops { grid-template-columns: 1fr; }
        }
      `}</style>

      {phase === 'ready' && (
        <div className="split">
          <div className="panel stack">
            <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              <strong>{ui.setupHeading}</strong>
              <button
                type="button"
                className="btn mm-pill"
                onClick={() => setConfig(createDefaultConfig())}
              >
                <IconRefresh size={15} aria-hidden />
                {ui.resetConfigBtn}
              </button>
            </div>

            <div className="stack" style={{ gap: '8px' }}>
              <span className="field-title">{ui.operationsLabel}</span>
              <div className="mm-ops">
                {ALL_OPERATIONS.map((op) => {
                  const active = config.operations.includes(op);
                  return (
                    <button
                      key={op}
                      type="button"
                      className="btn mm-op-btn"
                      aria-pressed={active}
                      onClick={() => toggleOperation(op)}
                    >
                      <span className="mm-op-sym" aria-hidden>
                        {OPERATION_SYMBOLS[op]}
                      </span>
                      <span>{opLabel(op, ui)}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="stack" style={{ gap: '8px' }}>
              <span className="field-title">{ui.difficultyLabel}</span>
              <div className="mm-pills">
                {PRESET_ORDER.map((presetId) => (
                  <button
                    key={presetId}
                    type="button"
                    className="btn mm-pill"
                    aria-pressed={config.difficulty === presetId}
                    onClick={() => handlePresetSelect(presetId)}
                  >
                    {difficultyLabel(presetId, ui)}
                  </button>
                ))}
                {config.difficulty === 'custom' && (
                  <button type="button" className="btn mm-pill" aria-pressed>
                    {ui.diffCustom}
                  </button>
                )}
              </div>
            </div>

            <div className="stack" style={{ gap: '8px' }}>
              <span className="field-title">{ui.modeLabel}</span>
              <div className="mm-pills">
                <button
                  type="button"
                  className="btn mm-pill"
                  aria-pressed={config.mode === 'timed'}
                  onClick={() => setConfig((prev) => ({ ...prev, mode: 'timed' }))}
                >
                  <IconClock size={16} aria-hidden />
                  {ui.modeTimed}
                </button>
                <button
                  type="button"
                  className="btn mm-pill"
                  aria-pressed={config.mode === 'fixed'}
                  onClick={() => setConfig((prev) => ({ ...prev, mode: 'fixed' }))}
                >
                  <IconSparkles size={16} aria-hidden />
                  {ui.modeFixed}
                </button>
              </div>
            </div>

            {config.mode === 'timed' ? (
              <div className="stack" style={{ gap: '8px' }}>
                <span className="field-title">{ui.durationLabel}</span>
                <div className="mm-pills">
                  {TIMED_DURATIONS.map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      className="btn mm-pill"
                      aria-pressed={config.durationSeconds === sec}
                      onClick={() => setConfig((prev) => ({ ...prev, durationSeconds: sec }))}
                    >
                      {formatNumber(lang, sec)}
                      {ui.secondsUnit}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="stack" style={{ gap: '8px' }}>
                <span className="field-title">{ui.questionCountLabel}</span>
                <div className="mm-pills">
                  {FIXED_COUNTS.map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      className="btn mm-pill"
                      aria-pressed={config.questionCount === cnt}
                      onClick={() => setConfig((prev) => ({ ...prev, questionCount: cnt }))}
                    >
                      {formatNumber(lang, cnt)} {ui.questionsUnit}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="stack" style={{ gap: '8px' }}>
              <label className="check">
                <input
                  type="checkbox"
                  checked={config.autoSubmit}
                  onChange={(e: ChangeEvent<HTMLInputElement>) =>
                    setConfig((prev) => ({ ...prev, autoSubmit: e.target.checked }))
                  }
                />
                <span>{ui.autoSubmitLabel}</span>
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={config.nonNegativeSub}
                  onChange={(e: ChangeEvent<HTMLInputElement>) =>
                    setConfig((prev) => ({ ...prev, nonNegativeSub: e.target.checked }))
                  }
                />
                <span>{ui.nonNegSubLabel}</span>
              </label>
            </div>

            <details className="mm-details">
              <summary>
                <IconAdjustments size={17} aria-hidden />
                {ui.customSummary}
              </summary>
              <div className="mm-details-body">
                <div className="mm-range-grid">
                  <label>
                    {ui.addSubMinLabel}
                    <input
                      type="number"
                      min={0}
                      max={9999}
                      value={config.addSubRange.min}
                      onChange={(e) => updateRange('addSubRange', 'min', e.target.value)}
                    />
                  </label>
                  <label>
                    {ui.addSubMaxLabel}
                    <input
                      type="number"
                      min={0}
                      max={9999}
                      value={config.addSubRange.max}
                      onChange={(e) => updateRange('addSubRange', 'max', e.target.value)}
                    />
                  </label>
                  <label>
                    {ui.mulLeftMinLabel}
                    <input
                      type="number"
                      min={1}
                      max={999}
                      value={config.mulDivLeftRange.min}
                      onChange={(e) => updateRange('mulDivLeftRange', 'min', e.target.value)}
                    />
                  </label>
                  <label>
                    {ui.mulLeftMaxLabel}
                    <input
                      type="number"
                      min={1}
                      max={999}
                      value={config.mulDivLeftRange.max}
                      onChange={(e) => updateRange('mulDivLeftRange', 'max', e.target.value)}
                    />
                  </label>
                  <label>
                    {ui.mulRightMinLabel}
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={config.mulDivRightRange.min}
                      onChange={(e) => updateRange('mulDivRightRange', 'min', e.target.value)}
                    />
                  </label>
                  <label>
                    {ui.mulRightMaxLabel}
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={config.mulDivRightRange.max}
                      onChange={(e) => updateRange('mulDivRightRange', 'max', e.target.value)}
                    />
                  </label>
                  <label>
                    {ui.sqMinLabel}
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={config.squareRange.min}
                      onChange={(e) => updateRange('squareRange', 'min', e.target.value)}
                    />
                  </label>
                  <label>
                    {ui.sqMaxLabel}
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={config.squareRange.max}
                      onChange={(e) => updateRange('squareRange', 'max', e.target.value)}
                    />
                  </label>
                  <label>
                    {ui.pctMaxBaseLabel}
                    <input
                      type="number"
                      min={20}
                      max={10000}
                      value={config.pctMaxBase}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          difficulty: 'custom',
                          pctMaxBase: Math.trunc(Number(e.target.value) || 0),
                        }))
                      }
                    />
                  </label>
                  <label>
                    {ui.seedLabel}
                    <input
                      type="number"
                      min={0}
                      max={999999999}
                      value={config.seed}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          seed: Math.trunc(Number(e.target.value) || 0),
                        }))
                      }
                    />
                  </label>
                </div>
                <div className="actions">
                  <button type="button" className="btn mm-pill" onClick={handleRandomizeSeed}>
                    <IconRefresh size={15} aria-hidden />
                    {ui.randomizeSeedBtn}
                  </button>
                </div>
              </div>
            </details>

            {!validation.ok && (
              <p role="alert" style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
                <IconAlertTriangle size={18} aria-hidden />
                {errorText(validation.errorKey, ui)}
              </p>
            )}

            <div className="actions">
              <button
                type="button"
                className="btn primary"
                disabled={!validation.ok}
                onClick={() => startDrill()}
                style={{ width: '100%' }}
              >
                <IconPlayerPlay size={19} aria-hidden />
                {ui.startDrillBtn}
              </button>
            </div>
          </div>

          <div className="panel stack">
            <strong>{ui.previewHeading}</strong>
            <div className="mm-preview-card">
              <span className="mm-badge">{ui.previewBadge}</span>
              <div className="mm-equation-preview" dir="ltr">
                {previewPrompt} = ?
              </div>
              <p className="meta" style={{ margin: 0 }}>
                {ui.previewHintPrefix}: {previewHint}
              </p>
            </div>

            <OperationChart
              lang={lang}
              ui={ui}
              breakdown={[]}
              enabledOps={config.operations}
              isReady
            />

            <p className="meta" style={{ margin: 0 }}>
              {ui.previewNote}
            </p>
          </div>
        </div>
      )}

      {phase === 'running' && currentProblem && (
        <div className="panel stack">
          <div className="mm-progress-track" aria-hidden>
            <div className="mm-progress-fill" style={{ width: `${progressPct}%` }} />
          </div>

          <div className="mm-live-grid">
            <div className="mm-mini-stat">
              <span className="meta">{ui.liveScoreLabel}</span>
              <span className="mm-mini-val">{formatNumber(lang, liveStats.correct)}</span>
            </div>
            <div className="mm-mini-stat">
              <span className="meta">
                {!isWeakSpotRun && activeRunConfig.mode === 'timed'
                  ? ui.liveTimeLeftLabel
                  : ui.liveProgressLabel}
              </span>
              <span className="mm-mini-val" dir="ltr">
                {!isWeakSpotRun && activeRunConfig.mode === 'timed'
                  ? fmtClock(remainingSec)
                  : `${currentIndex + 1} / ${problems.length}`}
              </span>
            </div>
            <div className="mm-mini-stat">
              <span className="meta">{ui.liveAccuracyLabel}</span>
              <span className="mm-mini-val">{formatPercent(lang, liveStats.accuracy)}</span>
            </div>
            <div className="mm-mini-stat">
              <span className="meta">{ui.liveStreakLabel}</span>
              <span className="mm-mini-val">{formatNumber(lang, liveStats.streak)}</span>
            </div>
          </div>

          <div
            className={`mm-arena${
              flashKind === 'correct'
                ? ' flash-correct'
                : flashKind === 'wrong'
                  ? ' flash-wrong'
                  : ''
            }`}
          >
            <span className="mm-badge">
              {opLabel(currentProblem.op, ui)} ·{' '}
              {activeRunConfig.autoSubmit ? ui.autoModeActive : ui.manualModeActive}
            </span>

            <form className="mm-prompt-row" onSubmit={handleSubmit}>
              <div className="mm-equation-live" dir="ltr">
                {formatProblemPrompt(currentProblem, ui.pctOfWord)} =
              </div>
              <input
                ref={inputRef}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                dir="ltr"
                aria-label={ui.answerLabel}
                placeholder={ui.answerPlaceholder}
                className="mm-answer-input"
                value={inputValue}
                onChange={(e) => handleAnswerValueChange(e.target.value)}
              />
            </form>

            <div className={`mm-feedback${lastFeedback ? ` ${lastFeedback.kind}` : ''}`} aria-live="polite">
              {lastFeedback && (
                <>
                  {lastFeedback.kind === 'correct' ? (
                    <IconCheck size={16} aria-hidden />
                  ) : (
                    <IconX size={16} aria-hidden />
                  )}
                  <span dir="ltr">
                    {lastFeedback.kind === 'correct'
                      ? `${ui.lastFeedbackCorrect}: ${lastFeedback.prompt} = ${lastFeedback.answer}`
                      : lastFeedback.kind === 'skipped'
                        ? `${ui.lastFeedbackSkipped}: ${lastFeedback.prompt} = ${lastFeedback.answer}`
                        : `${ui.lastFeedbackWrong}: ${lastFeedback.prompt} = ${lastFeedback.answer} (${ui.lastFeedbackYouTyped} ${lastFeedback.typed})`}
                  </span>
                </>
              )}
            </div>

            <div className="actions" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
              <button type="button" className="btn primary" onClick={() => handleSubmit()}>
                <IconCheck size={18} aria-hidden />
                {ui.submitBtn}
              </button>
              <button type="button" className="btn" onClick={handleSkip}>
                {ui.skipBtn}
              </button>
              <button
                type="button"
                className="btn"
                aria-pressed={showNumpad}
                onClick={() => setShowNumpad((v) => !v)}
              >
                <IconKeyboard size={18} aria-hidden />
                {ui.toggleNumpadBtn}
              </button>
              <button type="button" className="btn" onClick={handleEndEarly}>
                <IconPlayerStop size={18} aria-hidden />
                {ui.endDrillBtn}
              </button>
            </div>

            {showNumpad && (
              <div className="mm-numpad" dir="ltr">
                {NUMPAD_DIGITS.map((digit) => (
                  <button
                    key={digit}
                    type="button"
                    className="btn mm-key"
                    onClick={() => handleNumpadKey(digit)}
                  >
                    {digit}
                  </button>
                ))}
                <button
                  type="button"
                  className="btn mm-key"
                  aria-label={ui.numpadToggleSign}
                  onClick={() => handleNumpadKey('sign')}
                >
                  {ui.numpadToggleSign}
                </button>
                <button
                  type="button"
                  className="btn mm-key"
                  onClick={() => handleNumpadKey('0')}
                >
                  0
                </button>
                <button
                  type="button"
                  className="btn mm-key"
                  onClick={() => handleNumpadKey('back')}
                >
                  {ui.numpadBackspace}
                </button>
                <button
                  type="button"
                  className="btn mm-key"
                  onClick={() => handleNumpadKey('clear')}
                >
                  {ui.numpadClear}
                </button>
                <button
                  type="button"
                  className="btn primary mm-key"
                  style={{ gridColumn: 'span 2' }}
                  onClick={() => handleNumpadKey('enter')}
                >
                  {ui.numpadEnter}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {phase === 'finished' && (
        <div className="stack">
          <div className="panel stack">
            <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <IconSparkles size={19} aria-hidden />
                {ui.resultsHeading}
              </strong>
              {isWeakSpotRun && <span className="mm-badge">{ui.weakSpotRunBadge}</span>}
            </div>

            <div className="mm-stats-grid">
              <div className="mm-stat-card">
                <span className="meta">{ui.statScoreLabel}</span>
                <span className="stat" dir="ltr">
                  {formatNumber(lang, analytics.correctCount)}
                  <span style={{ fontSize: '0.5em', color: 'var(--slate)' }}>
                    /{formatNumber(lang, analytics.totalAnswered)}
                  </span>
                </span>
              </div>
              <div className="mm-stat-card">
                <span className="meta">{ui.statPpmLabel}</span>
                <span className="stat">
                  {formatNumber(lang, analytics.ppm, {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  })}
                </span>
              </div>
              <div className="mm-stat-card">
                <span className="meta">{ui.statAccuracyLabel}</span>
                <span className="stat">{formatPercent(lang, analytics.accuracy)}</span>
              </div>
              <div className="mm-stat-card">
                <span className="meta">{ui.statAvgTimeLabel}</span>
                <span className="stat" style={{ fontSize: 'clamp(22px, 3vw, 34px)' }}>
                  {fmtSeconds(lang, analytics.avgTimeMs, ui.secondsUnit)}
                </span>
              </div>
              <div className="mm-stat-card">
                <span className="meta">{ui.statStreakLabel}</span>
                <span className="stat">{formatNumber(lang, analytics.bestStreak)}</span>
              </div>
              <div className="mm-stat-card">
                <span className="meta">{ui.statRatingLabel}</span>
                <span className="stat">{formatNumber(lang, analytics.speedRating)}</span>
              </div>
            </div>

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button type="button" className="btn primary" onClick={handleStartFreshRun}>
                <IconPlayerPlay size={18} aria-hidden />
                {ui.newDrillBtn}
              </button>
              <button
                type="button"
                className="btn"
                disabled={analytics.weakSpots.length === 0}
                onClick={() => startDrill(activeRunConfig, analytics.weakSpots)}
              >
                <IconAlertTriangle size={18} aria-hidden />
                {ui.retryWeakSpotsBtn} ({analytics.weakSpots.length})
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => startDrill(activeRunConfig)}
              >
                <IconRefresh size={18} aria-hidden />
                {ui.replaySeedBtn}
              </button>
              <button type="button" className="btn" onClick={() => setPhase('ready')}>
                <IconAdjustments size={18} aria-hidden />
                {ui.backToSetupBtn}
              </button>
              <Copy text={summaryText} common={common} />
              <button
                type="button"
                className="btn"
                disabled={attempts.length === 0}
                onClick={() =>
                  triggerCsvDownload(exportAttemptsToCsv(attempts), 'mental-math-attempts.csv')
                }
              >
                <IconDownload size={18} aria-hidden />
                {ui.downloadAttemptsCsvBtn}
              </button>
            </div>
          </div>

          <div className="split">
            <OperationChart
              lang={lang}
              ui={ui}
              breakdown={analytics.perOperation}
              enabledOps={activeRunConfig.operations}
              isReady={false}
            />

            <div className="panel stack">
              <strong>{ui.breakdownHeading}</strong>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colOperation}</th>
                      <th>{ui.colSolved}</th>
                      <th>{ui.colCorrect}</th>
                      <th>{ui.colAccuracy}</th>
                      <th>{ui.colAvgTime}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.perOperation.map((row) => (
                      <tr key={row.op}>
                        <td>
                          <strong>{OPERATION_SYMBOLS[row.op]}</strong> {opLabel(row.op, ui)}
                        </td>
                        <td>{formatNumber(lang, row.total)}</td>
                        <td>{formatNumber(lang, row.correct)}</td>
                        <td>{formatPercent(lang, row.accuracy)}</td>
                        <td>{fmtSeconds(lang, row.avgTimeMs, ui.secondsUnit)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="panel stack">
            <strong>{ui.reviewHeading}</strong>
            {analytics.reviewQueue.length === 0 ? (
              <p className="meta" style={{ margin: 0 }}>
                {ui.reviewEmpty}
              </p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colQuestion}</th>
                      <th>{ui.colYourAnswer}</th>
                      <th>{ui.colExpected}</th>
                      <th>{ui.colTime}</th>
                      <th>{ui.colStatus}</th>
                      <th>{ui.colStrategy}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.reviewQueue.map((item, idx) => (
                      <tr key={`${item.problem.id}-${idx}`}>
                        <td dir="ltr">
                          <code className="output" dir="ltr">
                            {formatProblemPrompt(item.problem, ui.pctOfWord)}
                          </code>
                        </td>
                        <td dir="ltr">{item.skipped ? '—' : item.submittedRaw}</td>
                        <td dir="ltr">
                          <strong>{item.problem.answer}</strong>
                        </td>
                        <td>{fmtSeconds(lang, item.elapsedMs, ui.secondsUnit)}</td>
                        <td>
                          {item.correct ? (
                            <span className="mm-status-pill slow">{ui.statusSlow}</span>
                          ) : item.skipped ? (
                            <span className="mm-status-pill err">{ui.statusSkipped}</span>
                          ) : (
                            <span className="mm-status-pill err">{ui.statusWrong}</span>
                          )}
                        </td>
                        <td>{renderHint(item.problem.hint, ui)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="panel stack">
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
          <strong>
            {ui.historyHeading} ({formatNumber(lang, history.length)})
          </strong>
          <div className="actions">
            <button
              type="button"
              className="btn mm-pill"
              disabled={history.length === 0}
              onClick={() =>
                triggerCsvDownload(exportHistoryToCsv(history), 'mental-math-history.csv')
              }
            >
              <IconDownload size={16} aria-hidden />
              {ui.downloadHistoryCsvBtn}
            </button>
            <button
              type="button"
              className="btn mm-pill"
              disabled={history.length === 0}
              onClick={() => dispatchHistory({ type: 'clear' })}
            >
              <IconTrash size={16} aria-hidden />
              {ui.clearHistoryBtn}
            </button>
          </div>
        </div>

        {history.length === 0 ? (
          <p className="meta" style={{ margin: 0 }}>
            {ui.historyEmpty}
          </p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colRun}</th>
                  <th>{ui.colMode}</th>
                  <th>{ui.colDifficulty}</th>
                  <th>{ui.colOperation}</th>
                  <th>{ui.statScoreLabel}</th>
                  <th>{ui.colAccuracy}</th>
                  <th>{ui.colPpm}</th>
                  <th>{ui.colAvgTime}</th>
                  <th>{ui.colRating}</th>
                  <th>{ui.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {history.map((session) => (
                  <tr key={session.id}>
                    <td>#{formatNumber(lang, session.id)}</td>
                    <td>{modeLabel(session.mode, ui)}</td>
                    <td>{difficultyLabel(session.difficulty, ui)}</td>
                    <td dir="ltr">{session.operations.map((op) => OPERATION_SYMBOLS[op]).join(' ')}</td>
                    <td dir="ltr">
                      {formatNumber(lang, session.correctCount)}/{formatNumber(lang, session.totalAnswered)}
                    </td>
                    <td>{formatPercent(lang, session.accuracy)}</td>
                    <td>
                      {formatNumber(lang, session.ppm, {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                      })}
                    </td>
                    <td>{fmtSeconds(lang, session.avgTimeMs, ui.secondsUnit)}</td>
                    <td>
                      <strong>{formatNumber(lang, session.speedRating)}</strong>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn mm-pill"
                        aria-label={ui.removeSessionAria}
                        onClick={() => dispatchHistory({ type: 'remove', id: session.id })}
                      >
                        <IconTrash size={15} aria-hidden />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
