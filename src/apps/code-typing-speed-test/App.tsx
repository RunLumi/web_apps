import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import {
  IconActivity,
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconClipboard,
  IconClock,
  IconCode,
  IconDice5,
  IconEdit,
  IconFileCode,
  IconFlag,
  IconInfoCircle,
  IconKeyboard,
  IconPlayerTrackNext,
  IconRefresh,
  IconSparkles,
  IconX,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  CODE_SNIPPETS,
  DIFFICULTY_IDS,
  LANGUAGE_IDS,
  MAX_CUSTOM_CODE_LENGTH,
  MAX_CUSTOM_LINES,
  applyKeyInput,
  buildCharHeatmapItems,
  buildSparklineSeries,
  computeTypingMetrics,
  countSymbolChars,
  createTypingState,
  filterSnippets,
  formatBenchmarkBadge,
  formatElapsedSeconds,
  formatKeyDisplay,
  getEffectiveSnippetCode,
  pickNextSnippet,
  pickRandomSnippet,
  validateCustomSnippet,
  type CodeSnippet,
  type CustomValidationError,
  type DifficultyId,
  type ErrorMode,
  type HeatmapSeverity,
  type IndentWidth,
  type LanguageId,
  type SpeedTier,
  type TypingState,
} from './typing';

type LangFilter = LanguageId | 'all' | 'custom';
type DiffFilter = DifficultyId | 'all';

function getLangLabel(ui: Record<string, string>, lang: LanguageId): string {
  switch (lang) {
    case 'ts':
      return ui.langTs;
    case 'python':
      return ui.langPython;
    case 'rust':
      return ui.langRust;
    case 'go':
      return ui.langGo;
    case 'sql':
      return ui.langSql;
    case 'shell':
      return ui.langShell;
  }
}

function getDifficultyLabel(ui: Record<string, string>, diff: DifficultyId): string {
  switch (diff) {
    case 'concise':
      return ui.diffConcise;
    case 'medium':
      return ui.diffMedium;
    case 'gnarly':
      return ui.diffGnarly;
  }
}

function getTierLabel(ui: Record<string, string>, tier: SpeedTier): string {
  switch (tier) {
    case 'warmup':
      return ui.tierWarmup;
    case 'steady':
      return ui.tierSteady;
    case 'pro':
      return ui.tierPro;
    case 'blazing':
      return ui.tierBlazing;
    case 'legend':
      return ui.tierLegend;
  }
}

function getCustomErrorMessage(
  ui: Record<string, string>,
  error: CustomValidationError,
): string {
  switch (error) {
    case 'empty':
      return ui.errCustomEmpty;
    case 'too_short':
      return ui.errCustomTooShort;
    case 'too_long':
      return ui.errCustomTooLong;
    case 'too_many_lines':
      return ui.errCustomTooManyLines;
  }
}

function getSeverityColor(severity: HeatmapSeverity): string {
  switch (severity) {
    case 'high':
      return '#e11d48';
    case 'medium':
      return '#d97706';
    case 'low':
      return '#0f766e';
  }
}

function formatWpm(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

function formatInt(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, Math.round(value), {
    maximumFractionDigits: 0,
  });
}

export default function App({ lang, ui, common }: AppProps) {
  const [langFilter, setLangFilter] = useState<LangFilter>('all');
  const [diffFilter, setDiffFilter] = useState<DiffFilter>('all');
  const [activeSnippetId, setActiveSnippetId] = useState<string>(CODE_SNIPPETS[0].id);

  // Custom snippet state
  const [customDraft, setCustomDraft] = useState<string>('');
  const [customLang, setCustomLang] = useState<LanguageId>('ts');
  const [customCode, setCustomCode] = useState<string>(CODE_SNIPPETS[0].code);
  const [customActive, setCustomActive] = useState<boolean>(false);
  const [customError, setCustomError] = useState<CustomValidationError | null>(null);

  // Typing options
  const [errorMode, setErrorMode] = useState<ErrorMode>('relaxed');
  const [autoIndent, setAutoIndent] = useState<boolean>(true);
  const [indentWidth, setIndentWidth] = useState<IndentWidth>(2);
  const [skipComments, setSkipComments] = useState<boolean>(false);

  // Focus & timer refresh state (no timer runs when idle/complete)
  const [isFocused, setIsFocused] = useState<boolean>(false);
  const [clockNowMs, setClockNowMs] = useState<number>(0);

  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const randomSeqRef = useRef<number>(1);
  const composingRef = useRef<boolean>(false);

  const filteredPool = useMemo(() => {
    if (langFilter === 'custom') return CODE_SNIPPETS;
    const pool = filterSnippets(CODE_SNIPPETS, langFilter, diffFilter);
    return pool.length > 0 ? pool : CODE_SNIPPETS;
  }, [langFilter, diffFilter]);

  const activeSnippet: CodeSnippet = useMemo(() => {
    return CODE_SNIPPETS.find((s) => s.id === activeSnippetId) ?? CODE_SNIPPETS[0];
  }, [activeSnippetId]);

  const activeLang: LanguageId = customActive ? customLang : activeSnippet.lang;

  const targetCode = useMemo(() => {
    if (customActive) {
      return getEffectiveSnippetCode(customCode, customLang, skipComments);
    }
    return getEffectiveSnippetCode(activeSnippet, activeSnippet.lang, skipComments);
  }, [activeSnippet, customActive, customCode, customLang, skipComments]);

  const [typingState, setTypingState] = useState<TypingState>(() =>
    createTypingState(CODE_SNIPPETS[0].code),
  );

  // Reset typing session whenever target code changes
  const prevTargetRef = useRef<string>(targetCode);
  useEffect(() => {
    if (prevTargetRef.current !== targetCode) {
      prevTargetRef.current = targetCode;
      setTypingState(createTypingState(targetCode));
      setClockNowMs(0);
    }
  }, [targetCode]);

  // Run lightweight display clock ONLY while actively typing (never on mount)
  const isRunning = typingState.startedAtMs !== null && !typingState.isComplete;
  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => {
      setClockNowMs(Date.now());
    }, 250);
    return () => window.clearInterval(id);
  }, [isRunning]);

  const focusInput = useCallback(() => {
    inputRef.current?.focus();
  }, []);

  const resetSession = useCallback(
    (nextTarget?: string) => {
      const code = nextTarget ?? targetCode;
      setTypingState(createTypingState(code));
      setClockNowMs(0);
      prevTargetRef.current = code;
      focusInput();
    },
    [focusInput, targetCode],
  );

  const loadSnippet = useCallback(
    (snippet: CodeSnippet) => {
      setCustomActive(false);
      setCustomError(null);
      if (langFilter === 'custom') {
        setLangFilter('all');
      }
      setActiveSnippetId(snippet.id);
      const nextCode = getEffectiveSnippetCode(snippet, snippet.lang, skipComments);
      prevTargetRef.current = nextCode;
      setTypingState(createTypingState(nextCode));
      setClockNowMs(0);
      window.setTimeout(() => inputRef.current?.focus(), 0);
    },
    [langFilter, skipComments],
  );

  const handleNextSnippet = useCallback(() => {
    const next = pickNextSnippet(filteredPool, activeSnippet.id);
    loadSnippet(next);
  }, [activeSnippet.id, filteredPool, loadSnippet]);

  const handleRandomSnippet = useCallback(() => {
    randomSeqRef.current += 1;
    const seed = (Date.now() ^ (randomSeqRef.current * 2654435761)) >>> 0;
    const next = pickRandomSnippet(filteredPool, activeSnippet.id, seed);
    loadSnippet(next);
  }, [activeSnippet.id, filteredPool, loadSnippet]);

  const handleLangFilter = useCallback(
    (nextLang: LangFilter) => {
      setLangFilter(nextLang);
      if (nextLang === 'custom') {
        return;
      }
      setCustomActive(false);
      const nextPool = filterSnippets(CODE_SNIPPETS, nextLang, diffFilter);
      const pool = nextPool.length > 0 ? nextPool : CODE_SNIPPETS;
      if (!pool.some((s) => s.id === activeSnippetId)) {
        const first = pool[0];
        setActiveSnippetId(first.id);
        const nextCode = getEffectiveSnippetCode(first, first.lang, skipComments);
        prevTargetRef.current = nextCode;
        setTypingState(createTypingState(nextCode));
        setClockNowMs(0);
      }
    },
    [activeSnippetId, diffFilter, skipComments],
  );

  const handleDiffFilter = useCallback(
    (nextDiff: DiffFilter) => {
      setDiffFilter(nextDiff);
      if (langFilter === 'custom') return;
      const nextPool = filterSnippets(CODE_SNIPPETS, langFilter, nextDiff);
      if (nextPool.length === 0) return;
      if (!nextPool.some((s) => s.id === activeSnippetId)) {
        const first = nextPool[0];
        setActiveSnippetId(first.id);
        const nextCode = getEffectiveSnippetCode(first, first.lang, skipComments);
        prevTargetRef.current = nextCode;
        setTypingState(createTypingState(nextCode));
        setClockNowMs(0);
      }
    },
    [activeSnippetId, langFilter, skipComments],
  );

  const handleApplyCustom = useCallback(() => {
    const result = validateCustomSnippet(customDraft);
    if (!result.ok) {
      setCustomError(result.error);
      return;
    }
    setCustomError(null);
    setCustomCode(result.code);
    setCustomActive(true);
    const nextCode = getEffectiveSnippetCode(result.code, customLang, skipComments);
    prevTargetRef.current = nextCode;
    setTypingState(createTypingState(nextCode));
    setClockNowMs(0);
    window.setTimeout(() => inputRef.current?.focus(), 0);
  }, [customDraft, customLang, skipComments]);

  const typingOptions = useMemo(
    () => ({ errorMode, autoIndent, indentWidth }),
    [autoIndent, errorMode, indentWidth],
  );

  const dispatchInputEvent = useCallback(
    (event: { type: 'char'; char: string } | { type: 'tab' } | { type: 'backspace' }) => {
      const now = Date.now();
      setClockNowMs(now);
      setTypingState((prev) => applyKeyInput(prev, event, typingOptions, now));
    },
    [typingOptions],
  );

  const handleKeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
      if (composingRef.current) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        resetSession();
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      if (typingState.isComplete) {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleNextSnippet();
        }
        return;
      }

      if (e.key === 'Tab') {
        e.preventDefault();
        dispatchInputEvent({ type: 'tab' });
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        dispatchInputEvent({ type: 'char', char: '\n' });
        return;
      }

      if (e.key === 'Backspace') {
        e.preventDefault();
        dispatchInputEvent({ type: 'backspace' });
        return;
      }

      if (e.key.length === 1) {
        e.preventDefault();
        dispatchInputEvent({ type: 'char', char: e.key });
      }
    },
    [dispatchInputEvent, handleNextSnippet, resetSession, typingState.isComplete],
  );

  const handleMobileInputChange = useCallback(
    (value: string) => {
      if (composingRef.current || !value) return;
      for (let i = 0; i < value.length; i++) {
        const ch = value[i];
        if (ch === '\t') {
          dispatchInputEvent({ type: 'tab' });
        } else {
          dispatchInputEvent({ type: 'char', char: ch });
        }
      }
    },
    [dispatchInputEvent],
  );

  const metrics = useMemo(() => {
    const effectiveNow =
      typingState.startedAtMs !== null && !typingState.isComplete
        ? Math.max(typingState.startedAtMs, clockNowMs)
        : undefined;
    return computeTypingMetrics(typingState, effectiveNow);
  }, [clockNowMs, typingState]);

  const sparklinePoints = useMemo(
    () => buildSparklineSeries(typingState, metrics.elapsedMs),
    [metrics.elapsedMs, typingState],
  );

  const heatmapItems = useMemo(
    () => buildCharHeatmapItems(metrics.weakKeys, 8),
    [metrics.weakKeys],
  );

  // Build line-by-line rendered view for the code viewport
  const renderedLines = useMemo(() => {
    const lines: {
      lineIndex: number;
      chars: { index: number; char: string; isNewline: boolean }[];
    }[] = [];
    let currentLine: { index: number; char: string; isNewline: boolean }[] = [];
    const target = typingState.target;
    for (let i = 0; i < target.length; i++) {
      const ch = target[i];
      if (ch === '\n') {
        currentLine.push({ index: i, char: ch, isNewline: true });
        lines.push({ lineIndex: lines.length, chars: currentLine });
        currentLine = [];
      } else {
        currentLine.push({ index: i, char: ch, isNewline: false });
      }
    }
    lines.push({ lineIndex: lines.length, chars: currentLine });
    return lines;
  }, [typingState.target]);

  // Sparkline SVG geometry (responsive 520 x 190 viewBox)
  const sparklineSvg = useMemo(() => {
    const width = 520;
    const height = 190;
    const padLeft = 40;
    const padRight = 16;
    const padTop = 18;
    const padBottom = 28;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;
    const baselineY = padTop + plotH;

    const peakVal = sparklinePoints.reduce(
      (max, p) => Math.max(max, p.wpm, p.avgWpm),
      0,
    );
    const maxWpm = Math.max(120, Math.ceil((peakVal * 1.15) / 20) * 20);
    const yTickStep = maxWpm <= 160 ? 40 : 60;
    const yTicks: { val: number; y: number }[] = [];
    for (let v = 0; v <= maxWpm; v += yTickStep) {
      yTicks.push({ val: v, y: baselineY - (v / maxWpm) * plotH });
    }

    const totalSec = Math.max(1, sparklinePoints.length > 0 ? sparklinePoints[sparklinePoints.length - 1].second : 1);
    const xFor = (sec: number) =>
      sparklinePoints.length <= 1
        ? padLeft + plotW / 2
        : padLeft + (sec / totalSec) * plotW;
    const yFor = (val: number) =>
      baselineY - Math.min(1, Math.max(0, val / maxWpm)) * plotH;

    const wpmCoords = sparklinePoints.map((p) => ({
      x: xFor(p.second),
      y: yFor(p.wpm),
      avgY: yFor(p.avgWpm),
      errors: p.errors,
      second: p.second,
      wpm: p.wpm,
    }));

    const wpmPath = wpmCoords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`)
      .join(' ');
    const avgPath = wpmCoords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.avgY.toFixed(1)}`)
      .join(' ');
    const areaPath =
      wpmCoords.length >= 2
        ? `${wpmPath} L${wpmCoords[wpmCoords.length - 1].x.toFixed(1)},${baselineY.toFixed(1)} L${wpmCoords[0].x.toFixed(1)},${baselineY.toFixed(1)} Z`
        : '';

    const peakPoint =
      wpmCoords.length > 0
        ? wpmCoords.reduce((best, c) => (c.wpm > best.wpm ? c : best), wpmCoords[0])
        : null;

    const errorDots = wpmCoords.filter((c) => c.errors > 0);

    return {
      width,
      height,
      padLeft,
      padRight,
      padTop,
      plotW,
      plotH,
      baselineY,
      maxWpm,
      yTicks,
      wpmCoords,
      wpmPath,
      avgPath,
      areaPath,
      peakPoint,
      errorDots,
      totalSec,
    };
  }, [sparklinePoints]);

  // Character Heatmap Bar SVG geometry
  const heatmapSvg = useMemo(() => {
    const width = 520;
    const rowH = 26;
    const padTop = 10;
    const padBottom = 10;
    const labelW = 54;
    const rightTextW = 108;
    const barMaxW = width - labelW - rightTextW - 18;
    const rows = Math.max(1, heatmapItems.length);
    const height = padTop + padBottom + rows * rowH;
    return { width, height, rowH, padTop, labelW, barMaxW };
  }, [heatmapItems.length]);

  const activeTitle = customActive ? ui.customSnippetTitle : activeSnippet.title;
  const activeLangLabel = getLangLabel(ui, activeLang);

  const badgeText = useMemo(
    () =>
      formatBenchmarkBadge(metrics, activeTitle, activeLangLabel, {
        title: ui.badgeHeader,
        netWpm: ui.statNetWpm,
        grossWpm: ui.statGrossWpm,
        accuracy: ui.statAccuracy,
        consistency: ui.statConsistency,
        cpm: ui.statCpm,
        alnum: ui.labelAlnum,
        symbols: ui.labelSymbols,
        time: ui.statTime,
        secondsUnit: ui.secondsShort,
        na: ui.notAvailable,
      }),
    [activeLangLabel, activeTitle, metrics, ui],
  );

  const statusText = typingState.isComplete
    ? ui.statusComplete
    : typingState.strictBlocked
      ? ui.statusBlocked
      : isRunning
        ? ui.statusTyping
        : ui.statusReady;

  const statusColor = typingState.isComplete
    ? '#047857'
    : typingState.strictBlocked
      ? '#be123c'
      : isRunning
        ? '#1d4ed8'
        : '#475569';

  const draftLines = useMemo(
    () => (customDraft.length === 0 ? 0 : customDraft.replace(/\r\n/g, '\n').split('\n').length),
    [customDraft],
  );

  const snippetLineCount = renderedLines.length;
  const snippetSymbolCount = useMemo(
    () => countSymbolChars(typingState.target),
    [typingState.target],
  );

  return (
    <div className="stack" style={{ gap: '1.15rem', minWidth: 0 }}>
      {/* Top Language, Difficulty & Controls Panel */}
      <section className="panel stack" style={{ gap: '0.85rem', minWidth: 0 }}>
        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem' }}
        >
          <div
            className="actions"
            role="group"
            aria-label={ui.langFilterLabel}
            style={{ flexWrap: 'wrap', gap: '0.35rem' }}
          >
            <button
              type="button"
              className={langFilter === 'all' ? 'btn primary' : 'btn'}
              aria-pressed={langFilter === 'all'}
              onClick={() => handleLangFilter('all')}
              style={{ fontSize: '0.82rem', padding: '0.36rem 0.65rem' }}
            >
              <IconCode size={15} aria-hidden />
              {ui.langAll}
            </button>
            {LANGUAGE_IDS.map((id) => (
              <button
                key={id}
                type="button"
                className={langFilter === id ? 'btn primary' : 'btn'}
                aria-pressed={langFilter === id}
                onClick={() => handleLangFilter(id)}
                style={{ fontSize: '0.82rem', padding: '0.36rem 0.65rem' }}
              >
                {getLangLabel(ui, id)}
              </button>
            ))}
            <button
              type="button"
              className={langFilter === 'custom' ? 'btn primary' : 'btn'}
              aria-pressed={langFilter === 'custom'}
              onClick={() => handleLangFilter('custom')}
              style={{ fontSize: '0.82rem', padding: '0.36rem 0.65rem' }}
            >
              <IconEdit size={15} aria-hidden />
              {ui.langCustom}
            </button>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.35rem' }}>
            <button
              type="button"
              className="btn"
              onClick={handleRandomSnippet}
              style={{ fontSize: '0.82rem', padding: '0.36rem 0.65rem' }}
            >
              <IconDice5 size={16} aria-hidden />
              {ui.btnRandom}
            </button>
            <button
              type="button"
              className="btn"
              onClick={handleNextSnippet}
              style={{ fontSize: '0.82rem', padding: '0.36rem 0.65rem' }}
            >
              <IconPlayerTrackNext size={16} aria-hidden />
              {ui.btnNext}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => resetSession()}
              style={{ fontSize: '0.82rem', padding: '0.36rem 0.65rem' }}
            >
              <IconRefresh size={16} aria-hidden />
              {ui.btnRetry}
            </button>
          </div>
        </div>

        {/* Difficulty + Engine Options Row */}
        <div
          className="row"
          style={{
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.75rem',
            paddingTop: '0.5rem',
            borderTop: '1px solid var(--border, #e2e8f0)',
          }}
        >
          {langFilter !== 'custom' && (
            <div
              className="actions"
              role="group"
              aria-label={ui.diffFilterLabel}
              style={{ flexWrap: 'wrap', gap: '0.35rem' }}
            >
              <button
                type="button"
                className={diffFilter === 'all' ? 'btn primary' : 'btn'}
                aria-pressed={diffFilter === 'all'}
                onClick={() => handleDiffFilter('all')}
                style={{ fontSize: '0.78rem', padding: '0.28rem 0.58rem' }}
              >
                {ui.diffAll}
              </button>
              {DIFFICULTY_IDS.map((diff) => (
                <button
                  key={diff}
                  type="button"
                  className={diffFilter === diff ? 'btn primary' : 'btn'}
                  aria-pressed={diffFilter === diff}
                  onClick={() => handleDiffFilter(diff)}
                  style={{ fontSize: '0.78rem', padding: '0.28rem 0.58rem' }}
                >
                  {getDifficultyLabel(ui, diff)}
                </button>
              ))}
            </div>
          )}

          <div
            className="row"
            style={{ flexWrap: 'wrap', gap: '0.8rem', alignItems: 'center', fontSize: '0.82rem' }}
          >
            <div
              className="actions"
              role="group"
              aria-label={ui.errorModeLabel}
              style={{ gap: '0.3rem', alignItems: 'center' }}
            >
              <IconAdjustments size={15} aria-hidden />
              <button
                type="button"
                className={errorMode === 'relaxed' ? 'btn primary' : 'btn'}
                aria-pressed={errorMode === 'relaxed'}
                onClick={() => {
                  setErrorMode('relaxed');
                  resetSession();
                }}
                style={{ fontSize: '0.76rem', padding: '0.24rem 0.52rem' }}
              >
                {ui.modeRelaxed}
              </button>
              <button
                type="button"
                className={errorMode === 'strict' ? 'btn primary' : 'btn'}
                aria-pressed={errorMode === 'strict'}
                onClick={() => {
                  setErrorMode('strict');
                  resetSession();
                }}
                style={{ fontSize: '0.76rem', padding: '0.24rem 0.52rem' }}
              >
                {ui.modeStrict}
              </button>
            </div>

            <div
              className="actions"
              role="group"
              aria-label={ui.tabWidthLabel}
              style={{ gap: '0.28rem', alignItems: 'center' }}
            >
              <span className="meta" style={{ fontSize: '0.78rem' }}>
                {ui.tabWidthLabel}:
              </span>
              {([2, 4] as const).map((w) => (
                <button
                  key={w}
                  type="button"
                  className={indentWidth === w ? 'btn primary' : 'btn'}
                  aria-pressed={indentWidth === w}
                  onClick={() => setIndentWidth(w)}
                  style={{ fontSize: '0.76rem', padding: '0.22rem 0.48rem' }}
                >
                  {w === 2 ? ui.tabSpaces2 : ui.tabSpaces4}
                </button>
              ))}
            </div>

            <label
              className="row"
              style={{ gap: '0.35rem', cursor: 'pointer', fontSize: '0.8rem' }}
            >
              <input
                type="checkbox"
                checked={autoIndent}
                onChange={(e) => setAutoIndent(e.target.checked)}
              />
              <span>{ui.optAutoIndent}</span>
            </label>

            <label
              className="row"
              style={{ gap: '0.35rem', cursor: 'pointer', fontSize: '0.8rem' }}
            >
              <input
                type="checkbox"
                checked={skipComments}
                onChange={(e) => setSkipComments(e.target.checked)}
              />
              <span>{ui.optSkipComments}</span>
            </label>
          </div>
        </div>

        {/* Custom Snippet Paste Drawer */}
        {langFilter === 'custom' && (
          <div
            className="stack"
            style={{
              gap: '0.6rem',
              paddingTop: '0.75rem',
              borderTop: '1px solid var(--border, #e2e8f0)',
            }}
          >
            <div
              className="row"
              style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}
            >
              <label
                htmlFor="custom-code-input"
                style={{ fontWeight: 600, fontSize: '0.88rem' }}
              >
                {ui.customInputLabel}
              </label>
              <label className="row" style={{ gap: '0.4rem', fontSize: '0.82rem' }}>
                <span>{ui.customLangLabel}</span>
                <select
                  value={customLang}
                  onChange={(e) => setCustomLang(e.target.value as LanguageId)}
                  aria-label={ui.customLangLabel}
                  style={{ fontSize: '0.82rem', padding: '0.25rem 0.5rem' }}
                >
                  {LANGUAGE_IDS.map((id) => (
                    <option key={id} value={id}>
                      {getLangLabel(ui, id)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <textarea
              id="custom-code-input"
              dir="ltr"
              value={customDraft}
              onChange={(e) => {
                setCustomDraft(e.target.value);
                if (customError) setCustomError(null);
              }}
              placeholder={ui.customPlaceholder}
              rows={5}
              spellCheck={false}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                fontSize: '0.85rem',
                lineHeight: 1.5,
                padding: '0.65rem',
              }}
            />
            <div
              className="row"
              style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}
            >
              <span className="meta" style={{ fontSize: '0.78rem' }}>
                {formatInt(lang, customDraft.length)} / {formatInt(lang, MAX_CUSTOM_CODE_LENGTH)}{' '}
                {ui.charsUnit} · {formatInt(lang, draftLines)} / {formatInt(lang, MAX_CUSTOM_LINES)}{' '}
                {ui.linesUnit}
              </span>
              <div className="actions" style={{ gap: '0.4rem' }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setCustomDraft('');
                    setCustomError(null);
                  }}
                >
                  <IconX size={15} aria-hidden />
                  {ui.btnClearCustom}
                </button>
                <button type="button" className="btn primary" onClick={handleApplyCustom}>
                  <IconClipboard size={16} aria-hidden />
                  {ui.btnApplyCustom}
                </button>
              </div>
            </div>
            {customError && (
              <div
                role="alert"
                className="row"
                style={{
                  gap: '0.4rem',
                  color: '#9f1239',
                  background: '#ffe4e6',
                  padding: '0.5rem 0.7rem',
                  borderRadius: '8px',
                  fontSize: '0.84rem',
                }}
              >
                <IconAlertTriangle size={16} aria-hidden />
                <span>{getCustomErrorMessage(ui, customError)}</span>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Live Metrics Strip */}
      <section
        aria-label={ui.liveMetricsLabel}
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
          gap: '0.65rem',
        }}
      >
        <div className="panel stat" style={{ padding: '0.7rem 0.85rem' }}>
          <span className="meta" style={{ fontSize: '0.76rem' }}>
            {ui.statNetWpm}
          </span>
          <strong
            style={{
              fontSize: '1.65rem',
              lineHeight: 1.15,
              color: 'var(--accent, #2563eb)',
            }}
          >
            {formatWpm(lang, metrics.netWpm)}
          </strong>
        </div>
        <div className="panel stat" style={{ padding: '0.7rem 0.85rem' }}>
          <span className="meta" style={{ fontSize: '0.76rem' }}>
            {ui.statGrossWpm}
          </span>
          <strong style={{ fontSize: '1.45rem', lineHeight: 1.15 }}>
            {formatWpm(lang, metrics.grossWpm)}
          </strong>
        </div>
        <div className="panel stat" style={{ padding: '0.7rem 0.85rem' }}>
          <span className="meta" style={{ fontSize: '0.76rem' }}>
            {ui.statAccuracy}
          </span>
          <strong style={{ fontSize: '1.45rem', lineHeight: 1.15 }}>
            {formatPercent(lang, metrics.rawAccuracy)}
          </strong>
        </div>
        <div className="panel stat" style={{ padding: '0.7rem 0.85rem' }}>
          <span className="meta" style={{ fontSize: '0.76rem' }}>
            {ui.statCpm}
          </span>
          <strong style={{ fontSize: '1.45rem', lineHeight: 1.15 }}>
            {formatInt(lang, metrics.cpm)}
          </strong>
        </div>
        <div className="panel stat" style={{ padding: '0.7rem 0.85rem' }}>
          <span className="meta" style={{ fontSize: '0.76rem' }}>
            {ui.statConsistency}
          </span>
          <strong style={{ fontSize: '1.45rem', lineHeight: 1.15 }}>
            {metrics.consistency !== null
              ? formatPercent(lang, metrics.consistency)
              : ui.notAvailable}
          </strong>
        </div>
      </section>

      {/* Interactive Code Typing Arena */}
      <section className="panel stack" style={{ gap: '0.7rem', minWidth: 0 }}>
        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}
        >
          <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <IconFileCode size={18} aria-hidden />
            <strong dir="ltr" style={{ fontSize: '0.95rem' }}>
              {activeTitle}
            </strong>
            <span
              className="meta"
              style={{
                fontSize: '0.74rem',
                padding: '0.16rem 0.45rem',
                borderRadius: '999px',
                border: '1px solid var(--border, #cbd5e1)',
              }}
            >
              {activeLangLabel}
            </span>
            {!customActive && (
              <span
                className="meta"
                style={{
                  fontSize: '0.74rem',
                  padding: '0.16rem 0.45rem',
                  borderRadius: '999px',
                  border: '1px solid var(--border, #cbd5e1)',
                }}
              >
                {getDifficultyLabel(ui, activeSnippet.difficulty)}
              </span>
            )}
          </div>

          <div
            className="row"
            style={{ gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center', fontSize: '0.82rem' }}
          >
            <span className="row" style={{ gap: '0.28rem', fontWeight: 600, color: statusColor }}>
              <IconKeyboard size={15} aria-hidden />
              <span>{statusText}</span>
            </span>
            <span className="row" style={{ gap: '0.25rem', fontVariantNumeric: 'tabular-nums' }}>
              <IconClock size={15} aria-hidden />
              <span>{formatElapsedSeconds(metrics.elapsedMs)}</span>
            </span>
            <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {formatInt(lang, typingState.cursor)} / {formatInt(lang, typingState.target.length)}
            </span>
          </div>
        </div>

        {/* Progress Bar */}
        <div
          aria-hidden="true"
          style={{
            width: '100%',
            height: '5px',
            borderRadius: '999px',
            background: '#e2e8f0',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${Math.round(metrics.progress * 100)}%`,
              height: '100%',
              background: typingState.strictBlocked
                ? '#e11d48'
                : typingState.isComplete
                  ? '#059669'
                  : '#2563eb',
              transition: 'width 80ms linear',
            }}
          />
        </div>

        {/* Code Viewport */}
        <div
          onClick={focusInput}
          style={{
            position: 'relative',
            borderRadius: '10px',
            background: '#0f172a',
            border: isFocused
              ? '2px solid #38bdf8'
              : typingState.strictBlocked
                ? '2px solid #fb7185'
                : '2px solid #334155',
            padding: '0.95rem 1rem',
            cursor: 'text',
            overflowX: 'auto',
            minWidth: 0,
            boxShadow: isFocused ? '0 0 0 3px rgba(56, 189, 248, 0.2)' : 'none',
          }}
        >
          <textarea
            ref={inputRef}
            aria-label={ui.arenaAriaLabel}
            value=""
            onChange={(e) => handleMobileInputChange(e.target.value)}
            onKeyDown={handleKeyDown}
            onCompositionStart={() => {
              composingRef.current = true;
            }}
            onCompositionEnd={(e) => {
              composingRef.current = false;
              const data = (e as unknown as { data?: string }).data ?? '';
              if (data) handleMobileInputChange(data);
            }}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              opacity: 0,
              cursor: 'text',
              resize: 'none',
              border: 'none',
              padding: 0,
              margin: 0,
              zIndex: 2,
            }}
          />

          <pre
            dir="ltr"
            aria-hidden="true"
            style={{
              margin: 0,
              fontFamily:
                'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace',
              fontSize: '0.92rem',
              lineHeight: 1.72,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              userSelect: 'none',
              position: 'relative',
              zIndex: 1,
            }}
          >
            {renderedLines.map((line) => (
              <div
                key={line.lineIndex}
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  minHeight: '1.72em',
                }}
              >
                <span
                  style={{
                    display: 'inline-block',
                    width: '2.1ch',
                    flexShrink: 0,
                    textAlign: 'right',
                    marginRight: '1.1ch',
                    color: '#475569',
                    fontSize: '0.78rem',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {line.lineIndex + 1}
                </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  {line.chars.map((item) => {
                    const st = typingState.states[item.index];
                    const isCursor =
                      !typingState.isComplete && item.index === typingState.cursor;
                    const isAuto = typingState.isAutoIndented[item.index];

                    let color = '#94a3b8';
                    let background = 'transparent';
                    let textDecoration = 'none';

                    if (st === 'correct') {
                      color = isAuto ? '#5eead4' : '#6ee7b7';
                    } else if (st === 'corrected') {
                      color = '#fcd34d';
                      textDecoration = 'underline dotted #fbbf24';
                    } else if (st === 'incorrect') {
                      color = '#fecdd3';
                      background = '#9f1239';
                      textDecoration = 'underline solid #fb7185';
                    }

                    const displayChar = item.isNewline
                      ? ui.newlineGlyph
                      : item.char === ' ' && st === 'incorrect'
                        ? ui.spaceErrorGlyph
                        : item.char;

                    return (
                      <span
                        key={item.index}
                        style={{
                          color: item.isNewline && st === 'pending' ? '#475569' : color,
                          background: isCursor && st === 'pending' ? 'rgba(56, 189, 248, 0.22)' : background,
                          textDecoration,
                          borderRadius: st === 'incorrect' || isCursor ? '2px' : undefined,
                          boxShadow: isCursor ? 'inset 2px 0 0 #38bdf8' : undefined,
                          paddingInline: item.isNewline ? '1px' : undefined,
                        }}
                      >
                        {displayChar}
                      </span>
                    );
                  })}
                </span>
              </div>
            ))}
          </pre>
        </div>

        {/* Strict Blocked Error Alert */}
        {typingState.strictBlocked && typingState.lastBlockedChar !== null && (
          <div
            role="alert"
            className="row"
            style={{
              gap: '0.45rem',
              color: '#9f1239',
              background: '#ffe4e6',
              padding: '0.48rem 0.7rem',
              borderRadius: '8px',
              fontSize: '0.84rem',
            }}
          >
            <IconAlertTriangle size={16} aria-hidden />
            <span>
              {ui.strictBlockedMsg}{' '}
              <code className="output" dir="ltr">
                {formatKeyDisplay(
                  typingState.lastBlockedChar,
                  ui.newlineGlyph,
                  ui.spaceGlyph,
                )}
              </code>
            </span>
          </div>
        )}

        {/* Arena Footer Hint */}
        <div
          className="row"
          style={{
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.5rem',
            fontSize: '0.78rem',
          }}
        >
          <span className="row meta" style={{ gap: '0.3rem' }}>
            <IconInfoCircle size={14} aria-hidden />
            <span>{isFocused ? ui.hintFocused : ui.hintClickToFocus}</span>
          </span>
          <span className="meta">
            {formatInt(lang, snippetLineCount)} {ui.linesUnit} ·{' '}
            {formatInt(lang, snippetSymbolCount)} {ui.symbolsUnit}
            {metrics.autoIndentedChars > 0
              ? ` · ${formatInt(lang, metrics.autoIndentedChars)} ${ui.autoIndentSaved}`
              : ''}
          </span>
        </div>
      </section>

      {/* Results Summary Card (shown on completion) */}
      {typingState.isComplete && (
        <section
          className="panel stack"
          aria-live="polite"
          style={{
            gap: '0.85rem',
            border: '2px solid #059669',
            background: 'linear-gradient(180deg, rgba(16, 185, 129, 0.08), transparent)',
          }}
        >
          <div
            className="row"
            style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem' }}
          >
            <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
              <IconFlag size={20} color="#047857" aria-hidden />
              <strong style={{ fontSize: '1.08rem' }}>{ui.resultsHeading}</strong>
              <span
                style={{
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  padding: '0.18rem 0.55rem',
                  borderRadius: '999px',
                  background: '#d1fae5',
                  color: '#065f46',
                }}
              >
                {getTierLabel(ui, metrics.tier)}
              </span>
            </div>
            <span className="meta" style={{ fontSize: '0.82rem' }}>
              {activeLangLabel} · {activeTitle}
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))',
              gap: '0.6rem',
            }}
          >
            <div className="stat">
              <span className="meta">{ui.statNetWpm}</span>
              <strong style={{ color: '#047857' }}>{formatWpm(lang, metrics.netWpm)}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statRawAcc}</span>
              <strong>{formatPercent(lang, metrics.rawAccuracy)}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statUncorrected}</span>
              <strong>{formatInt(lang, metrics.uncorrectedErrors)}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statCorrected}</span>
              <strong>{formatInt(lang, metrics.correctedErrors)}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statTime}</span>
              <strong>
                {formatNumber(lang, metrics.elapsedMs / 1000, {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}
                {ui.secondsShort}
              </strong>
            </div>
          </div>

          <pre
            dir="ltr"
            className="output"
            style={{
              margin: 0,
              fontSize: '0.8rem',
              lineHeight: 1.5,
              whiteSpace: 'pre-wrap',
              overflowX: 'auto',
            }}
          >
            {badgeText}
          </pre>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <Copy text={badgeText} common={common}>
              {ui.copyBadgeBtn}
            </Copy>
            <button type="button" className="btn primary" onClick={handleNextSnippet}>
              <IconPlayerTrackNext size={17} aria-hidden />
              {ui.btnNext}
            </button>
            <button type="button" className="btn" onClick={() => resetSession()}>
              <IconRefresh size={17} aria-hidden />
              {ui.btnRetrySame}
            </button>
            <button type="button" className="btn" onClick={handleRandomSnippet}>
              <IconDice5 size={17} aria-hidden />
              {ui.btnRandom}
            </button>
          </div>
        </section>
      )}

      {/* Live Analytics Split: Sparkline + Symbol Split & Weak-Key Heatmap */}
      <div className="split" style={{ gap: '1rem', alignItems: 'stretch' }}>
        {/* Time-series WPM Sparkline SVG */}
        <section className="panel stack" style={{ gap: '0.6rem', minWidth: 0 }}>
          <div
            className="row"
            style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}
          >
            <span className="row" style={{ gap: '0.35rem', fontWeight: 600, fontSize: '0.92rem' }}>
              <IconActivity size={17} aria-hidden />
              <span>{ui.sparklineTitle}</span>
            </span>
            <span className="meta" style={{ fontSize: '0.76rem' }}>
              {sparklinePoints.length > 0 ? ui.sparklineLegend : ui.sparklineIdleHint}
            </span>
          </div>

          <svg
            viewBox={`0 0 ${sparklineSvg.width} ${sparklineSvg.height}`}
            role="img"
            aria-label={ui.sparklineAriaLabel}
            style={{ width: '100%', height: 'auto', display: 'block' }}
          >
            <rect
              x={sparklineSvg.padLeft}
              y={sparklineSvg.padTop}
              width={sparklineSvg.plotW}
              height={sparklineSvg.plotH}
              fill="rgba(15, 23, 42, 0.03)"
              rx="6"
            />
            {sparklineSvg.yTicks.map((tick) => (
              <g key={tick.val}>
                <line
                  x1={sparklineSvg.padLeft}
                  y1={tick.y}
                  x2={sparklineSvg.padLeft + sparklineSvg.plotW}
                  y2={tick.y}
                  stroke="#cbd5e1"
                  strokeWidth="1"
                  strokeDasharray={tick.val === 0 ? undefined : '4 4'}
                />
                <text
                  x={sparklineSvg.padLeft - 6}
                  y={tick.y + 4}
                  textAnchor="end"
                  fontSize="10"
                  fill="#64748b"
                >
                  {tick.val}
                </text>
              </g>
            ))}

            {/* Empty baseline guide before typing starts */}
            {sparklineSvg.wpmCoords.length === 0 && (
              <line
                x1={sparklineSvg.padLeft}
                y1={sparklineSvg.baselineY - sparklineSvg.plotH * 0.5}
                x2={sparklineSvg.padLeft + sparklineSvg.plotW}
                y2={sparklineSvg.baselineY - sparklineSvg.plotH * 0.5}
                stroke="#94a3b8"
                strokeWidth="1.5"
                strokeDasharray="6 6"
              />
            )}

            {/* Live curves */}
            {sparklineSvg.areaPath && (
              <path d={sparklineSvg.areaPath} fill="rgba(37, 99, 235, 0.14)" />
            )}
            {sparklineSvg.avgPath && sparklineSvg.wpmCoords.length >= 2 && (
              <path
                d={sparklineSvg.avgPath}
                fill="none"
                stroke="#0f766e"
                strokeWidth="2"
                strokeDasharray="5 4"
              />
            )}
            {sparklineSvg.wpmPath && sparklineSvg.wpmCoords.length >= 2 && (
              <path
                d={sparklineSvg.wpmPath}
                fill="none"
                stroke="#2563eb"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}
            {sparklineSvg.wpmCoords.length === 1 && (
              <circle
                cx={sparklineSvg.wpmCoords[0].x}
                cy={sparklineSvg.wpmCoords[0].y}
                r="4.5"
                fill="#2563eb"
              />
            )}
            {sparklineSvg.peakPoint && sparklineSvg.wpmCoords.length >= 2 && (
              <circle
                cx={sparklineSvg.peakPoint.x}
                cy={sparklineSvg.peakPoint.y}
                r="4"
                fill="#1d4ed8"
                stroke="#ffffff"
                strokeWidth="1.5"
              />
            )}
            {sparklineSvg.errorDots.map((dot) => (
              <circle
                key={`err-${dot.second}`}
                cx={dot.x}
                cy={sparklineSvg.baselineY}
                r="3.2"
                fill="#e11d48"
              />
            ))}

            {/* X-axis endpoints */}
            <text
              x={sparklineSvg.padLeft}
              y={sparklineSvg.height - 8}
              fontSize="10"
              fill="#64748b"
              textAnchor="start"
            >
              0{ui.secondsShort}
            </text>
            <text
              x={sparklineSvg.padLeft + sparklineSvg.plotW}
              y={sparklineSvg.height - 8}
              fontSize="10"
              fill="#64748b"
              textAnchor="end"
            >
              {sparklinePoints.length > 0 ? sparklineSvg.totalSec : 30}
              {ui.secondsShort}
            </text>
          </svg>
        </section>

        {/* Symbol vs Alnum Split & Weak-Key Heatmap SVG */}
        <section className="panel stack" style={{ gap: '0.7rem', minWidth: 0 }}>
          <div
            className="row"
            style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}
          >
            <span className="row" style={{ gap: '0.35rem', fontWeight: 600, fontSize: '0.92rem' }}>
              <IconSparkles size={17} aria-hidden />
              <span>{ui.accuracySplitTitle}</span>
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
              gap: '0.55rem',
            }}
          >
            {[
              {
                label: ui.labelAlnum,
                acc: metrics.alnumAccuracy,
                attempts: metrics.alnumAttempts,
                errors: metrics.alnumErrors,
                color: '#0f766e',
              },
              {
                label: ui.labelSymbols,
                acc: metrics.symbolAccuracy,
                attempts: metrics.symbolAttempts,
                errors: metrics.symbolErrors,
                color: '#7c3aed',
              },
              {
                label: ui.labelWhitespace,
                acc: metrics.whitespaceAccuracy,
                attempts: metrics.whitespaceAttempts,
                errors: metrics.whitespaceErrors,
                color: '#2563eb',
              },
            ].map((bucket) => (
              <div key={bucket.label} className="stack" style={{ gap: '0.28rem' }}>
                <div
                  className="row"
                  style={{ justifyContent: 'space-between', fontSize: '0.78rem' }}
                >
                  <span>{bucket.label}</span>
                  <strong>{formatPercent(lang, bucket.acc)}</strong>
                </div>
                <div
                  aria-hidden="true"
                  style={{
                    height: '7px',
                    borderRadius: '999px',
                    background: '#e2e8f0',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${Math.round(bucket.acc * 100)}%`,
                      height: '100%',
                      background: bucket.color,
                    }}
                  />
                </div>
                <span className="meta" style={{ fontSize: '0.72rem' }}>
                  {formatInt(lang, bucket.errors)} / {formatInt(lang, bucket.attempts)}{' '}
                  {ui.missesShort}
                </span>
              </div>
            ))}
          </div>

          <div className="stack" style={{ gap: '0.35rem' }}>
            <div
              className="row"
              style={{ justifyContent: 'space-between', fontSize: '0.82rem' }}
            >
              <strong>{ui.heatmapTitle}</strong>
              <span className="meta" style={{ fontSize: '0.74rem' }}>
                {heatmapItems.length > 0 ? ui.heatmapCountHint : ui.heatmapClean}
              </span>
            </div>

            <svg
              viewBox={`0 0 ${heatmapSvg.width} ${heatmapSvg.height}`}
              role="img"
              aria-label={ui.heatmapAriaLabel}
              style={{ width: '100%', height: 'auto', display: 'block' }}
            >
              {heatmapItems.length === 0 ? (
                <g>
                  <rect
                    x="0"
                    y="8"
                    width={heatmapSvg.width}
                    height="26"
                    rx="6"
                    fill="rgba(15, 118, 110, 0.08)"
                    stroke="rgba(15, 118, 110, 0.35)"
                    strokeDasharray="4 4"
                  />
                  <text
                    x={heatmapSvg.width / 2}
                    y="25"
                    textAnchor="middle"
                    fontSize="11"
                    fill="#0f766e"
                  >
                    {ui.heatmapZeroErrors}
                  </text>
                </g>
              ) : (
                heatmapItems.map((item, idx) => {
                  const y = heatmapSvg.padTop + idx * heatmapSvg.rowH;
                  const barW = Math.max(8, item.ratio * heatmapSvg.barMaxW);
                  const display = formatKeyDisplay(
                    item.char,
                    ui.newlineGlyph,
                    ui.spaceGlyph,
                  );
                  return (
                    <g key={`${item.char}-${idx}`}>
                      <rect
                        x="2"
                        y={y + 2}
                        width={heatmapSvg.labelW - 10}
                        height="20"
                        rx="4"
                        fill="#0f172a"
                      />
                      <text
                        x={(heatmapSvg.labelW - 6) / 2}
                        y={y + 16}
                        textAnchor="middle"
                        fontSize="11"
                        fontFamily="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
                        fill="#f8fafc"
                      >
                        {display}
                      </text>
                      <rect
                        x={heatmapSvg.labelW}
                        y={y + 5}
                        width={heatmapSvg.barMaxW}
                        height="14"
                        rx="4"
                        fill="#e2e8f0"
                      />
                      <rect
                        x={heatmapSvg.labelW}
                        y={y + 5}
                        width={barW}
                        height="14"
                        rx="4"
                        fill={getSeverityColor(item.severity)}
                      />
                      <text
                        x={heatmapSvg.labelW + heatmapSvg.barMaxW + 10}
                        y={y + 16}
                        fontSize="11"
                        fill="#334155"
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {formatInt(lang, item.errors)}× ({formatPercent(lang, item.errorRate)})
                      </text>
                    </g>
                  );
                })
              )}
            </svg>
          </div>
        </section>
      </div>

      {/* Curated Snippet Library Table */}
      <section className="panel stack" style={{ gap: '0.6rem', minWidth: 0 }}>
        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}
        >
          <strong>{ui.libraryHeading}</strong>
          <span className="meta" style={{ fontSize: '0.78rem' }}>
            {formatInt(lang, CODE_SNIPPETS.length)} {ui.snippetsCountUnit}
          </span>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colSnippet}</th>
                <th>{ui.colLanguage}</th>
                <th>{ui.colDifficulty}</th>
                <th>{ui.colChars}</th>
                <th>{ui.colSymbols}</th>
                <th>{ui.colAction}</th>
              </tr>
            </thead>
            <tbody>
              {CODE_SNIPPETS.map((snippet) => {
                const isSelected = !customActive && snippet.id === activeSnippet.id;
                const effective = getEffectiveSnippetCode(
                  snippet,
                  snippet.lang,
                  skipComments,
                );
                return (
                  <tr key={snippet.id}>
                    <td dir="ltr">{snippet.title}</td>
                    <td>{getLangLabel(ui, snippet.lang)}</td>
                    <td>{getDifficultyLabel(ui, snippet.difficulty)}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatInt(lang, effective.length)}
                    </td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatInt(lang, countSymbolChars(effective))}
                    </td>
                    <td>
                      <button
                        type="button"
                        className={isSelected ? 'btn primary' : 'btn'}
                        aria-pressed={isSelected}
                        onClick={() => loadSnippet(snippet)}
                        style={{ fontSize: '0.76rem', padding: '0.26rem 0.56rem' }}
                      >
                        {isSelected ? <IconCheck size={14} aria-hidden /> : null}
                        {isSelected ? ui.btnActive : ui.btnLoad}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
