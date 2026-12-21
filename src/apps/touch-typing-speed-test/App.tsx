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
  IconCircleCheck,
  IconClock,
  IconInfoCircle,
  IconKeyboard,
  IconPlayerPlay,
  IconRefresh,
  IconSparkles,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BANK_LANGS,
  CONTENT_PACKS,
  QWERTY_ROWS,
  TIME_LIMITS,
  applyBackspace,
  applyCharInput,
  buildKeyHeatMap,
  buildSparklineSeries,
  buildWeakKeyStats,
  computeMetrics,
  createTypingSession,
  formatDuration,
  formatKeyCap,
  formatSummaryReport,
  generatePassage,
  generateWeakKeyDrill,
  tickSessionTimer,
  type ContentPack,
  type HeatSeverity,
  type KeySample,
  type SpeedTier,
  type TestMode,
  type TimeLimit,
  type TypingSession,
  type WeakKeyStat,
  type WordBankLang,
} from './typingEngine';

function getPackLabel(ui: Record<string, string>, pack: ContentPack): string {
  switch (pack) {
    case 'common':
      return ui.packCommon;
    case 'quotes':
      return ui.packQuotes;
    case 'science':
      return ui.packScience;
    case 'punctuation':
      return ui.packPunctuation;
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

function getHeatColors(
  severity: HeatSeverity,
  attempted: boolean,
): { fill: string; stroke: string; text: string } {
  switch (severity) {
    case 'high':
      return { fill: '#fecdd3', stroke: '#e11d48', text: '#881337' };
    case 'medium':
      return { fill: '#fed7aa', stroke: '#ea580c', text: '#7c2d12' };
    case 'low':
      return { fill: '#fef3c7', stroke: '#d97706', text: '#92400e' };
    case 'none':
      return attempted
        ? { fill: '#ecfdf5', stroke: '#10b981', text: '#065f46' }
        : { fill: '#f1f5f9', stroke: '#cbd5e1', text: '#334155' };
  }
}

function formatOneDecimal(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

function formatWhole(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, Math.round(value), {
    maximumFractionDigits: 0,
  });
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const initialBankLang: WordBankLang = lang === 'vi' ? 'vi' : 'en';

  const [mode, setMode] = useState<TestMode>('time');
  const [timeLimitSec, setTimeLimitSec] = useState<TimeLimit>(30);
  const [pack, setPack] = useState<ContentPack>('common');
  const [bankLang, setBankLang] = useState<WordBankLang>(initialBankLang);
  const [seed, setSeed] = useState<number>(4352026);
  const [isFocused, setIsFocused] = useState<boolean>(false);
  const [clockNowMs, setClockNowMs] = useState<number>(0);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [drillNotice, setDrillNotice] = useState<boolean>(false);

  const seedCounterRef = useRef<number>(1);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const activeCharRef = useRef<HTMLSpanElement | null>(null);
  const composingRef = useRef<boolean>(false);

  const initialTarget = useMemo(
    () =>
      generatePassage({
        mode: 'time',
        pack: 'common',
        bankLang: initialBankLang,
        timeLimitSec: 30,
        seed: 4352026,
      }),
    [initialBankLang],
  );

  const [session, setSession] = useState<TypingSession>(() =>
    createTypingSession(initialTarget, {
      mode: 'time',
      timeLimitSec: 30,
      pack: 'common',
      bankLang: initialBankLang,
    }),
  );

  const focusArena = useCallback(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  const nextSeedValue = useCallback(() => {
    seedCounterRef.current += 1;
    return (Math.imul(seedCounterRef.current, 2654435761) ^ 0x9e3779b9) >>> 0;
  }, []);

  const startFreshSession = useCallback(
    (nextOpts: {
      mode: TestMode;
      timeLimitSec: TimeLimit;
      pack: ContentPack;
      bankLang: WordBankLang;
      seed: number;
      target?: string;
      isDrill?: boolean;
      drillKeys?: readonly string[];
    }) => {
      const target =
        nextOpts.target ??
        generatePassage({
          mode: nextOpts.mode,
          pack: nextOpts.pack,
          bankLang: nextOpts.bankLang,
          timeLimitSec: nextOpts.timeLimitSec,
          seed: nextOpts.seed,
        });
      setDrillNotice(false);
      setClockNowMs(0);
      setSession(
        createTypingSession(target, {
          mode: nextOpts.mode,
          timeLimitSec: nextOpts.timeLimitSec,
          pack: nextOpts.pack,
          bankLang: nextOpts.bankLang,
          isDrill: nextOpts.isDrill,
          drillKeys: nextOpts.drillKeys,
        }),
      );
      if (viewportRef.current) {
        viewportRef.current.scrollTop = 0;
      }
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    },
    [],
  );

  const handleRestartCurrent = useCallback(() => {
    startFreshSession({
      mode,
      timeLimitSec,
      pack,
      bankLang,
      seed,
      target: session.target,
      isDrill: session.isDrill,
      drillKeys: session.drillKeys,
    });
    focusArena();
  }, [bankLang, focusArena, mode, pack, seed, session.drillKeys, session.isDrill, session.target, startFreshSession, timeLimitSec]);

  const handleNewPassage = useCallback(() => {
    const newSeed = nextSeedValue();
    setSeed(newSeed);
    startFreshSession({
      mode,
      timeLimitSec,
      pack,
      bankLang,
      seed: newSeed,
    });
    focusArena();
  }, [bankLang, focusArena, mode, nextSeedValue, pack, startFreshSession, timeLimitSec]);

  const handleModeChange = useCallback(
    (nextMode: TestMode) => {
      setMode(nextMode);
      const newSeed = nextSeedValue();
      setSeed(newSeed);
      startFreshSession({
        mode: nextMode,
        timeLimitSec,
        pack,
        bankLang,
        seed: newSeed,
      });
      focusArena();
    },
    [bankLang, focusArena, nextSeedValue, pack, startFreshSession, timeLimitSec],
  );

  const handleTimeChange = useCallback(
    (nextTime: TimeLimit) => {
      setTimeLimitSec(nextTime);
      const newSeed = nextSeedValue();
      setSeed(newSeed);
      startFreshSession({
        mode: 'time',
        timeLimitSec: nextTime,
        pack,
        bankLang,
        seed: newSeed,
      });
      setMode('time');
      focusArena();
    },
    [bankLang, focusArena, nextSeedValue, pack, startFreshSession],
  );

  const handlePackChange = useCallback(
    (nextPack: ContentPack) => {
      setPack(nextPack);
      const newSeed = nextSeedValue();
      setSeed(newSeed);
      startFreshSession({
        mode,
        timeLimitSec,
        pack: nextPack,
        bankLang,
        seed: newSeed,
      });
      focusArena();
    },
    [bankLang, focusArena, mode, nextSeedValue, startFreshSession, timeLimitSec],
  );

  const handleBankChange = useCallback(
    (nextBank: WordBankLang) => {
      setBankLang(nextBank);
      const newSeed = nextSeedValue();
      setSeed(newSeed);
      startFreshSession({
        mode,
        timeLimitSec,
        pack,
        bankLang: nextBank,
        seed: newSeed,
      });
      focusArena();
    },
    [focusArena, mode, nextSeedValue, pack, startFreshSession, timeLimitSec],
  );

  // Live timer ONLY runs while actively typing in a session
  const isRunning = session.startedAtMs !== null && !session.isComplete;
  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setClockNowMs(now);
      setSession((prev) => tickSessionTimer(prev, now));
    }, 100);
    return () => window.clearInterval(id);
  }, [isRunning]);

  // Smooth inner-viewport auto-scroll so page never jumps
  useEffect(() => {
    const vp = viewportRef.current;
    const caret = activeCharRef.current;
    if (!vp || !caret) return;
    const lineHeight = 36;
    const caretTop = caret.offsetTop;
    const desiredTop = Math.max(0, caretTop - lineHeight);
    if (Math.abs(vp.scrollTop - desiredTop) > 4) {
      vp.scrollTop = desiredTop;
    }
  }, [session.typed.length, session.target]);

  const handleKeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
      if (composingRef.current) return;

      if (e.key === 'Tab') {
        e.preventDefault();
        handleRestartCurrent();
        return;
      }

      if (e.key === 'Backspace') {
        e.preventDefault();
        setSession((prev) => applyBackspace(prev, e.ctrlKey || e.metaKey || e.altKey));
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        if (session.isComplete) {
          handleNewPassage();
        }
        return;
      }

      if (e.key.length === 1) {
        e.preventDefault();
        const now = Date.now();
        setClockNowMs(now);
        setSession((prev) => applyCharInput(prev, e.key, now));
      }
    },
    [handleNewPassage, handleRestartCurrent, session.isComplete],
  );

  const handleMobileChange = useCallback((value: string) => {
    if (composingRef.current || !value) return;
    const now = Date.now();
    setClockNowMs(now);
    setSession((prev) => {
      let next = prev;
      for (let i = 0; i < value.length; i++) {
        next = applyCharInput(next, value.charAt(i), now);
      }
      return next;
    });
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  }, []);

  const effectiveNowMs =
    session.startedAtMs !== null && !session.isComplete
      ? Math.max(session.startedAtMs, clockNowMs)
      : undefined;

  const metrics = useMemo(() => computeMetrics(session, effectiveNowMs), [effectiveNowMs, session]);
  const sparkline = useMemo(
    () => buildSparklineSeries(session, metrics.elapsedMs),
    [metrics.elapsedMs, session],
  );
  const weakKeys: WeakKeyStat[] = useMemo(() => buildWeakKeyStats(session), [session]);
  const heatMap = useMemo(() => buildKeyHeatMap(session), [session]);

  const handlePracticeWeakKeys = useCallback(
    (explicitKeys?: readonly string[]) => {
      const targetKeys: string[] =
        explicitKeys && explicitKeys.length > 0
          ? [...explicitKeys]
          : weakKeys.slice(0, 6).map((w) => w.key);
      if (targetKeys.length === 0) {
        setDrillNotice(true);
        return;
      }
      const newSeed = nextSeedValue();
      setSeed(newSeed);
      const drillText = generateWeakKeyDrill(targetKeys, bankLang, newSeed, 28);
      startFreshSession({
        mode: 'quote',
        timeLimitSec,
        pack,
        bankLang,
        seed: newSeed,
        target: drillText,
        isDrill: true,
        drillKeys: targetKeys,
      });
      setMode('quote');
      focusArena();
    },
    [bankLang, focusArena, nextSeedValue, pack, startFreshSession, timeLimitSec, weakKeys],
  );

  const selectedStat: WeakKeyStat | null = useMemo(() => {
    if (!selectedKey) return null;
    if (selectedKey in heatMap) {
      return heatMap[selectedKey];
    }
    return {
      key: selectedKey,
      errors: 0,
      attempts: 0,
      errorRate: 0,
      severity: 'none',
    };
  }, [heatMap, selectedKey]);

  const targetChars = useMemo(() => Array.from(session.target), [session.target]);
  const progressFraction =
    metrics.targetChars > 0 ? Math.min(1, metrics.typedChars / metrics.targetChars) : 0;

  const sparklineGeometry = useMemo(() => {
    const width = 560;
    const height = 200;
    const padLeft = 44;
    const padRight = 18;
    const padTop = 20;
    const padBottom = 30;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;
    const baselineY = padTop + plotH;

    const candidateValues: number[] = sparkline.flatMap((p) => [p.wpm, p.rawWpm]);
    const maxObserved = candidateValues.reduce((acc, v) => Math.max(acc, v), 0);
    const maxY = Math.max(100, Math.ceil((maxObserved * 1.18) / 20) * 20);
    const yStep = maxY <= 120 ? 40 : 50;
    const yTicks: { value: number; y: number }[] = [];
    for (let v = 0; v <= maxY; v += yStep) {
      yTicks.push({ value: v, y: baselineY - (v / maxY) * plotH });
    }

    const totalSec = Math.max(
      1,
      sparkline.length > 0 ? sparkline[sparkline.length - 1].second : 1,
    );
    const xFor = (sec: number) =>
      sparkline.length <= 1
        ? padLeft + plotW / 2
        : padLeft + ((sec - 1) / Math.max(1, totalSec - 1)) * plotW;
    const yFor = (val: number) => baselineY - Math.min(1, Math.max(0, val / maxY)) * plotH;

    const coords = sparkline.map((p: KeySample) => ({
      second: p.second,
      wpm: p.wpm,
      rawWpm: p.rawWpm,
      errors: p.errors,
      x: xFor(p.second),
      y: yFor(p.wpm),
      rawY: yFor(p.rawWpm),
    }));

    const netPath = coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`)
      .join(' ');
    const rawPath = coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.rawY.toFixed(1)}`)
      .join(' ');
    const areaPath =
      coords.length >= 2
        ? `${netPath} L${coords[coords.length - 1].x.toFixed(1)},${baselineY.toFixed(1)} L${coords[0].x.toFixed(1)},${baselineY.toFixed(1)} Z`
        : '';

    const errorDots = coords.filter((c) => c.errors > 0);
    const peakPoint =
      coords.length > 0
        ? coords.reduce((best, c) => (c.wpm > best.wpm ? c : best), coords[0])
        : null;

    const xTickStep = totalSec <= 10 ? 2 : totalSec <= 30 ? 5 : totalSec <= 60 ? 10 : 20;
    const xTicks: { second: number; x: number }[] = [];
    for (let s = 1; s <= totalSec; s += xTickStep) {
      xTicks.push({ second: s, x: xFor(s) });
    }
    if (totalSec > 1 && (xTicks.length === 0 || xTicks[xTicks.length - 1].second !== totalSec)) {
      xTicks.push({ second: totalSec, x: xFor(totalSec) });
    }

    return {
      width,
      height,
      padLeft,
      padTop,
      plotW,
      baselineY,
      yTicks,
      xTicks,
      coords,
      netPath,
      rawPath,
      areaPath,
      errorDots,
      peakPoint,
    };
  }, [sparkline]);

  const reportText = useMemo(
    () =>
      formatSummaryReport(metrics, weakKeys, {
        header: ui.reportHeader,
        netWpm: ui.statNetWpm,
        rawWpm: ui.statRawWpm,
        accuracy: ui.statAccuracy,
        consistency: ui.statConsistency,
        errors: ui.statErrors,
        time: ui.statTime,
        weakKeys: ui.weakKeysHeading,
        none: ui.reportNone,
        secondsShort: ui.secondsShort,
      }),
    [metrics, ui, weakKeys],
  );

  const statusText = session.isComplete
    ? ui.statusComplete
    : isRunning
      ? ui.statusTyping
      : ui.statusReady;

  const statusColor = session.isComplete ? '#047857' : isRunning ? '#1d4ed8' : '#475569';

  const displayTimer =
    session.mode === 'time'
      ? formatDuration(Math.ceil(metrics.remainingMs / 1000))
      : formatDuration(Math.floor(metrics.elapsedMs / 1000));

  const formatKeyDisplay = useCallback(
    (key: string) => (key === ' ' ? ui.keySpaceLabel : formatKeyCap(key)),
    [ui.keySpaceLabel],
  );

  return (
    <div className="stack" dir={dir} style={{ gap: '1.1rem', minWidth: 0 }}>
      {/* Top Configuration Panel */}
      <section className="panel stack" style={{ gap: '0.8rem', minWidth: 0 }}>
        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem' }}
        >
          <div
            className="actions"
            role="group"
            aria-label={ui.modeGroupLabel}
            style={{ flexWrap: 'wrap', gap: '0.35rem' }}
          >
            <button
              type="button"
              className={mode === 'time' ? 'btn primary' : 'btn'}
              aria-pressed={mode === 'time'}
              onClick={() => handleModeChange('time')}
              style={{ fontSize: '0.84rem', padding: '0.36rem 0.68rem' }}
            >
              <IconClock size={15} aria-hidden />
              {ui.modeTimed}
            </button>
            <button
              type="button"
              className={mode === 'quote' ? 'btn primary' : 'btn'}
              aria-pressed={mode === 'quote'}
              onClick={() => handleModeChange('quote')}
              style={{ fontSize: '0.84rem', padding: '0.36rem 0.68rem' }}
            >
              <IconKeyboard size={15} aria-hidden />
              {ui.modeQuote}
            </button>
          </div>

          {mode === 'time' && (
            <div
              className="actions"
              role="group"
              aria-label={ui.durationGroupLabel}
              style={{ flexWrap: 'wrap', gap: '0.3rem', fontVariantNumeric: 'tabular-nums' }}
            >
              {TIME_LIMITS.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  className={timeLimitSec === sec ? 'btn primary' : 'btn'}
                  aria-pressed={timeLimitSec === sec}
                  onClick={() => handleTimeChange(sec)}
                  style={{ fontSize: '0.82rem', padding: '0.32rem 0.6rem' }}
                >
                  {sec}
                  {ui.secondsShort}
                </button>
              ))}
            </div>
          )}

          <div
            className="actions"
            role="group"
            aria-label={ui.bankGroupLabel}
            style={{ flexWrap: 'wrap', gap: '0.3rem' }}
          >
            {BANK_LANGS.map((code) => (
              <button
                key={code}
                type="button"
                className={bankLang === code ? 'btn primary' : 'btn'}
                aria-pressed={bankLang === code}
                onClick={() => handleBankChange(code)}
                style={{ fontSize: '0.82rem', padding: '0.32rem 0.62rem' }}
              >
                {code === 'en' ? ui.bankEn : ui.bankVi}
              </button>
            ))}
          </div>
        </div>

        <div
          className="row"
          style={{
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.6rem',
            paddingTop: '0.55rem',
            borderTop: '1px solid var(--border, #e2e8f0)',
          }}
        >
          <div
            className="actions"
            role="group"
            aria-label={ui.packGroupLabel}
            style={{ flexWrap: 'wrap', gap: '0.35rem', alignItems: 'center' }}
          >
            <IconAdjustments size={15} aria-hidden />
            {CONTENT_PACKS.map((p) => (
              <button
                key={p}
                type="button"
                className={pack === p && !session.isDrill ? 'btn primary' : 'btn'}
                aria-pressed={pack === p && !session.isDrill}
                onClick={() => handlePackChange(p)}
                style={{ fontSize: '0.8rem', padding: '0.28rem 0.6rem' }}
              >
                {getPackLabel(ui, p)}
              </button>
            ))}
          </div>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.35rem' }}>
            <button
              type="button"
              className="btn"
              onClick={handleNewPassage}
              style={{ fontSize: '0.8rem', padding: '0.3rem 0.62rem' }}
            >
              <IconSparkles size={15} aria-hidden />
              {ui.btnNewPassage}
            </button>
            <button
              type="button"
              className="btn"
              onClick={handleRestartCurrent}
              style={{ fontSize: '0.8rem', padding: '0.3rem 0.62rem' }}
            >
              <IconRefresh size={15} aria-hidden />
              {ui.btnRestart}
            </button>
          </div>
        </div>
      </section>

      {/* Live Telemetry Bar */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(112px, 1fr))',
          gap: '0.65rem',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        <div className="stat" style={{ minWidth: 0 }}>
          <span>{ui.statNetWpm}</span>
          <strong style={{ fontSize: '1.5rem', color: '#059669' }}>
            {formatOneDecimal(lang, metrics.netWpm)}
          </strong>
        </div>
        <div className="stat" style={{ minWidth: 0 }}>
          <span>{ui.statRawWpm}</span>
          <strong style={{ fontSize: '1.5rem' }}>
            {formatOneDecimal(lang, metrics.rawWpm)}
          </strong>
        </div>
        <div className="stat" style={{ minWidth: 0 }}>
          <span>{ui.statAccuracy}</span>
          <strong style={{ fontSize: '1.5rem' }}>
            {formatPercent(lang, metrics.accuracy)}
          </strong>
        </div>
        <div className="stat" style={{ minWidth: 0 }}>
          <span>{ui.statErrors}</span>
          <strong style={{ fontSize: '1.5rem', color: metrics.errorCount > 0 ? '#e11d48' : undefined }}>
            {formatWhole(lang, metrics.errorCount)}
          </strong>
        </div>
        <div className="stat" style={{ minWidth: 0 }}>
          <span>{ui.statConsistency}</span>
          <strong style={{ fontSize: '1.5rem' }}>
            {formatPercent(lang, metrics.consistency)}
          </strong>
        </div>
        <div className="stat" style={{ minWidth: 0 }}>
          <span>{session.mode === 'time' ? ui.statRemaining : ui.statElapsed}</span>
          <strong style={{ fontSize: '1.5rem', direction: 'ltr' }}>{displayTimer}</strong>
        </div>
      </div>

      {/* Live Typing Arena */}
      <section className="panel stack" style={{ gap: '0.65rem', minWidth: 0 }}>
        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}
        >
          <div className="row" style={{ gap: '0.55rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                fontWeight: 600,
                fontSize: '0.84rem',
                color: statusColor,
              }}
              role="status"
              aria-live="polite"
            >
              {session.isComplete ? (
                <IconCircleCheck size={16} aria-hidden />
              ) : (
                <IconPlayerPlay size={15} aria-hidden />
              )}
              {statusText}
            </span>
            {session.isDrill && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  padding: '0.16rem 0.5rem',
                  borderRadius: '999px',
                  background: '#fef3c7',
                  color: '#92400e',
                  border: '1px solid #f59e0b',
                }}
              >
                <IconAlertTriangle size={13} aria-hidden />
                {ui.drillBadge}: {session.drillKeys.map((k) => formatKeyDisplay(k)).join(' ')}
              </span>
            )}
            <span className="meta" style={{ fontSize: '0.8rem' }}>
              {getTierLabel(ui, metrics.tier)}
            </span>
          </div>

          <div className="row" style={{ gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="meta" style={{ fontSize: '0.78rem', fontVariantNumeric: 'tabular-nums' }}>
              {ui.statCpm}: {formatWhole(lang, metrics.cpm)} · {ui.statProgress}:{' '}
              {formatPercent(lang, progressFraction)}
            </span>
            {session.isDrill && (
              <button
                type="button"
                className="btn"
                onClick={handleNewPassage}
                style={{ fontSize: '0.76rem', padding: '0.2rem 0.52rem' }}
              >
                {ui.btnExitDrill}
              </button>
            )}
          </div>
        </div>

        <div
          onClick={focusArena}
          style={{
            position: 'relative',
            borderRadius: '0.65rem',
            border: isFocused ? '2px solid #2563eb' : '1px solid var(--border, #cbd5e1)',
            background: 'var(--surface-muted, #f8fafc)',
            padding: '0.95rem 1.05rem',
            cursor: 'text',
            minHeight: '8.75rem',
            overflow: 'hidden',
            transition: 'border-color 140ms ease',
          }}
        >
          <textarea
            ref={inputRef}
            aria-label={ui.inputAriaLabel}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            onKeyDown={handleKeyDown}
            onCompositionStart={() => {
              composingRef.current = true;
            }}
            onCompositionEnd={(e) => {
              composingRef.current = false;
              const data = e.currentTarget.value;
              if (data) {
                handleMobileChange(data);
              }
            }}
            onChange={(e) => handleMobileChange(e.currentTarget.value)}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              opacity: 0,
              resize: 'none',
              border: 0,
              padding: 0,
              margin: 0,
              cursor: 'text',
              zIndex: 2,
            }}
          />

          <div
            ref={viewportRef}
            aria-label={ui.arenaLabel}
            style={{
              height: '6.85rem',
              overflow: 'hidden',
              position: 'relative',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              fontSize: 'clamp(1.05rem, 2.2vw, 1.32rem)',
              lineHeight: '2.25rem',
              letterSpacing: '0.015em',
              wordBreak: 'break-word',
              userSelect: 'none',
              direction: 'ltr',
              textAlign: 'left',
              filter: !isFocused && !session.isComplete && session.typed.length === 0 ? 'blur(1px)' : undefined,
              transition: 'filter 160ms ease',
            }}
          >
            {targetChars.map((ch, idx) => {
              const isTyped = idx < session.typed.length;
              const isCurrent = idx === session.typed.length && !session.isComplete;
              const isCorrect = isTyped && session.typed.charAt(idx) === ch;
              const isWrong = isTyped && !isCorrect;

              let color = '#64748b';
              let bg = 'transparent';
              let textDecoration = 'none';
              let borderLeft = '2px solid transparent';

              if (isCorrect) {
                color = '#059669';
              } else if (isWrong) {
                color = '#e11d48';
                bg = 'rgba(225, 29, 72, 0.14)';
                textDecoration = 'underline';
              } else if (isCurrent) {
                color = '#0f172a';
                bg = 'rgba(37, 99, 235, 0.12)';
                borderLeft = '2.5px solid #2563eb';
              }

              return (
                <span
                  key={idx}
                  ref={isCurrent ? activeCharRef : undefined}
                  style={{
                    color,
                    background: bg,
                    textDecoration,
                    textDecorationColor: isWrong ? '#e11d48' : undefined,
                    textDecorationThickness: isWrong ? '2px' : undefined,
                    textUnderlineOffset: isWrong ? '4px' : undefined,
                    borderLeft,
                    borderRadius: isWrong || isCurrent ? '2px' : undefined,
                    paddingInline: ch === ' ' && isWrong ? '1px' : undefined,
                  }}
                >
                  {ch}
                </span>
              );
            })}
          </div>

          {!isFocused && !session.isComplete && session.typed.length === 0 && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                pointerEvents: 'none',
                zIndex: 1,
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.45rem 0.9rem',
                  borderRadius: '999px',
                  background: 'rgba(15, 23, 42, 0.84)',
                  color: '#ffffff',
                  fontSize: '0.88rem',
                  fontWeight: 600,
                }}
              >
                <IconKeyboard size={16} aria-hidden />
                {ui.clickToFocus}
              </span>
            </div>
          )}
        </div>

        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}
        >
          <span className="meta" style={{ fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <IconInfoCircle size={15} aria-hidden />
            {ui.restartHint} · {ui.backspaceTip}
          </span>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
            <button
              type="button"
              className="btn primary"
              onClick={() => handlePracticeWeakKeys()}
              style={{ fontSize: '0.84rem', padding: '0.38rem 0.72rem' }}
            >
              <IconSparkles size={15} aria-hidden />
              {ui.btnPracticeWeak}
            </button>
            <Copy text={reportText} common={common} />
          </div>
        </div>

        {drillNotice && (
          <div
            role="alert"
            style={{
              fontSize: '0.84rem',
              padding: '0.5rem 0.75rem',
              borderRadius: '0.5rem',
              background: '#fef3c7',
              color: '#92400e',
              border: '1px solid #f59e0b',
            }}
          >
            {ui.drillEmptyNotice}
          </div>
        )}
      </section>

      {/* WPM Over Time Sparkline */}
      <section className="panel stack" style={{ gap: '0.7rem', minWidth: 0 }}>
        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}
        >
          <h2
            style={{
              margin: 0,
              fontSize: '1.02rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
            }}
          >
            <IconActivity size={18} aria-hidden />
            {ui.sparklineHeading}
          </h2>
          <div className="row" style={{ gap: '0.8rem', fontSize: '0.78rem', flexWrap: 'wrap' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span style={{ width: 12, height: 3, background: '#059669', borderRadius: 2 }} />
              {ui.legendNet}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span
                style={{
                  width: 12,
                  height: 0,
                  borderTop: '2px dashed #64748b',
                }}
              />
              {ui.legendRaw}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#e11d48' }} />
              {ui.legendErrors}
            </span>
          </div>
        </div>

        {sparklineGeometry.coords.length === 0 ? (
          <p className="meta" style={{ margin: 0, fontSize: '0.88rem' }}>
            {ui.sparklineEmpty}
          </p>
        ) : (
          <div style={{ width: '100%', overflow: 'hidden' }}>
            <svg
              viewBox={`0 0 ${sparklineGeometry.width} ${sparklineGeometry.height}`}
              role="img"
              aria-label={ui.sparklineAria}
              style={{
                width: '100%',
                height: 'auto',
                display: 'block',
                direction: 'ltr',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {sparklineGeometry.yTicks.map((tick) => (
                <g key={tick.value}>
                  <line
                    x1={sparklineGeometry.padLeft}
                    x2={sparklineGeometry.padLeft + sparklineGeometry.plotW}
                    y1={tick.y}
                    y2={tick.y}
                    stroke="#e2e8f0"
                    strokeWidth={1}
                  />
                  <text
                    x={sparklineGeometry.padLeft - 8}
                    y={tick.y + 4}
                    textAnchor="end"
                    fontSize={11}
                    fill="#64748b"
                  >
                    {tick.value}
                  </text>
                </g>
              ))}

              {sparklineGeometry.xTicks.map((tick) => (
                <text
                  key={tick.second}
                  x={tick.x}
                  y={sparklineGeometry.height - 8}
                  textAnchor="middle"
                  fontSize={11}
                  fill="#64748b"
                >
                  {tick.second}
                  {ui.axisSeconds}
                </text>
              ))}

              {sparklineGeometry.areaPath && (
                <path d={sparklineGeometry.areaPath} fill="rgba(5, 150, 105, 0.12)" />
              )}

              {sparklineGeometry.rawPath && (
                <path
                  d={sparklineGeometry.rawPath}
                  fill="none"
                  stroke="#64748b"
                  strokeWidth={1.8}
                  strokeDasharray="4 4"
                />
              )}

              {sparklineGeometry.netPath && (
                <path
                  d={sparklineGeometry.netPath}
                  fill="none"
                  stroke="#059669"
                  strokeWidth={2.4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {sparklineGeometry.coords.length === 1 && (
                <circle
                  cx={sparklineGeometry.coords[0].x}
                  cy={sparklineGeometry.coords[0].y}
                  r={4.5}
                  fill="#059669"
                />
              )}

              {sparklineGeometry.errorDots.map((dot) => (
                <circle
                  key={`err-${dot.second}`}
                  cx={dot.x}
                  cy={dot.y}
                  r={4.5}
                  fill="#e11d48"
                  stroke="#ffffff"
                  strokeWidth={1.5}
                />
              ))}

              {sparklineGeometry.peakPoint && (
                <g>
                  <circle
                    cx={sparklineGeometry.peakPoint.x}
                    cy={sparklineGeometry.peakPoint.y}
                    r={4}
                    fill="#2563eb"
                    stroke="#ffffff"
                    strokeWidth={1.5}
                  />
                  <text
                    x={Math.min(sparklineGeometry.width - 54, Math.max(sparklineGeometry.padLeft + 34, sparklineGeometry.peakPoint.x))}
                    y={Math.max(14, sparklineGeometry.peakPoint.y - 9)}
                    textAnchor="middle"
                    fontSize={10.5}
                    fontWeight={600}
                    fill="#1e40af"
                  >
                    {ui.peakLabel}: {Math.round(sparklineGeometry.peakPoint.wpm)}
                  </text>
                </g>
              )}
            </svg>
          </div>
        )}
      </section>

      {/* Interactive QWERTY Keyboard Error Heatmap */}
      <section className="panel stack" style={{ gap: '0.75rem', minWidth: 0 }}>
        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}
        >
          <h2
            style={{
              margin: 0,
              fontSize: '1.02rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
            }}
          >
            <IconKeyboard size={18} aria-hidden />
            {ui.heatmapHeading}
          </h2>
          <div className="row" style={{ gap: '0.65rem', fontSize: '0.76rem', flexWrap: 'wrap' }}>
            {(['none', 'low', 'medium', 'high'] as const).map((level) => {
              const colors = getHeatColors(level, false);
              const label =
                level === 'none'
                  ? ui.heatNone
                  : level === 'low'
                    ? ui.heatLow
                    : level === 'medium'
                      ? ui.heatMedium
                      : ui.heatHigh;
              return (
                <span key={level} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.28rem' }}>
                  <span
                    style={{
                      width: 11,
                      height: 11,
                      borderRadius: 3,
                      background: colors.fill,
                      border: `1.5px solid ${colors.stroke}`,
                    }}
                  />
                  {label}
                </span>
              );
            })}
          </div>
        </div>

        <div style={{ width: '100%', overflowX: 'auto' }}>
          <svg
            viewBox="0 0 622 222"
            role="img"
            aria-label={ui.heatmapAria}
            style={{
              width: '100%',
              minWidth: '300px',
              maxWidth: '680px',
              height: 'auto',
              display: 'block',
              marginInline: 'auto',
              direction: 'ltr',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {QWERTY_ROWS.map((row, rowIdx) => (
              <g key={rowIdx}>
                {row.map((keyDef) => {
                  const stat = keyDef.code in heatMap ? heatMap[keyDef.code] : undefined;
                  const severity: HeatSeverity = stat ? stat.severity : 'none';
                  const attempted = Boolean(stat && stat.attempts > 0);
                  const colors = getHeatColors(severity, attempted);
                  const isSelected = selectedKey === keyDef.code;
                  const labelText = keyDef.code === ' ' ? ui.keySpaceLabel : keyDef.label;

                  return (
                    <g
                      key={keyDef.code}
                      role="button"
                      tabIndex={0}
                      aria-label={`${labelText}: ${stat ? stat.errors : 0} ${ui.colErrors}`}
                      onClick={() => setSelectedKey(keyDef.code)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedKey(keyDef.code);
                        }
                      }}
                      style={{ cursor: 'pointer', outline: 'none' }}
                    >
                      <rect
                        x={keyDef.x + 2}
                        y={keyDef.y + 4}
                        width={keyDef.w}
                        height={38}
                        rx={6}
                        fill={colors.fill}
                        stroke={isSelected ? '#2563eb' : colors.stroke}
                        strokeWidth={isSelected ? 2.5 : 1.4}
                      />
                      {keyDef.shiftLabel && (
                        <text
                          x={keyDef.x + 9}
                          y={keyDef.y + 15}
                          fontSize={9}
                          fill={colors.text}
                          opacity={0.75}
                        >
                          {keyDef.shiftLabel}
                        </text>
                      )}
                      <text
                        x={keyDef.x + 2 + keyDef.w / 2}
                        y={keyDef.y + (keyDef.shiftLabel ? 30 : 27)}
                        textAnchor="middle"
                        fontSize={keyDef.code === ' ' ? 11 : 12.5}
                        fontWeight={600}
                        fill={colors.text}
                      >
                        {labelText}
                      </text>
                      {stat && stat.errors > 0 && (
                        <text
                          x={keyDef.x + keyDef.w - 4}
                          y={keyDef.y + 15}
                          textAnchor="end"
                          fontSize={9}
                          fontWeight={700}
                          fill="#be123c"
                        >
                          {stat.errors}
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
            ))}
          </svg>
        </div>

        <div
          className="row"
          style={{
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.6rem',
            alignItems: 'center',
            paddingTop: '0.5rem',
            borderTop: '1px solid var(--border, #e2e8f0)',
          }}
        >
          {selectedStat ? (
            <>
              <div className="row" style={{ gap: '0.75rem', flexWrap: 'wrap', fontSize: '0.86rem', fontVariantNumeric: 'tabular-nums' }}>
                <span>
                  {ui.selectedKeyLabel}: <code className="output" dir="ltr">{formatKeyDisplay(selectedStat.key)}</code>
                </span>
                <span>
                  {ui.selectedHits}: <strong>{formatWhole(lang, selectedStat.attempts)}</strong>
                </span>
                <span>
                  {ui.selectedMisses}:{' '}
                  <strong style={{ color: selectedStat.errors > 0 ? '#e11d48' : undefined }}>
                    {formatWhole(lang, selectedStat.errors)}
                  </strong>
                </span>
                <span>
                  {ui.selectedRate}: <strong>{formatPercent(lang, selectedStat.errorRate)}</strong>
                </span>
              </div>
              {selectedStat.key !== ' ' && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => handlePracticeWeakKeys([selectedStat.key])}
                  style={{ fontSize: '0.8rem', padding: '0.28rem 0.62rem' }}
                >
                  <IconSparkles size={14} aria-hidden />
                  {ui.btnDrillSelected}
                </button>
              )}
            </>
          ) : (
            <span className="meta" style={{ fontSize: '0.82rem' }}>
              {ui.heatmapHint}
            </span>
          )}
        </div>
      </section>

      {/* Top Missed Keys Table */}
      <section className="panel stack" style={{ gap: '0.65rem', minWidth: 0 }}>
        <h2 style={{ margin: 0, fontSize: '1.02rem' }}>{ui.weakKeysHeading}</h2>
        {weakKeys.length === 0 ? (
          <p className="meta" style={{ margin: 0, fontSize: '0.88rem' }}>
            {ui.weakKeysEmpty}
          </p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colKey}</th>
                  <th>{ui.colErrors}</th>
                  <th>{ui.colAttempts}</th>
                  <th>{ui.colRate}</th>
                </tr>
              </thead>
              <tbody style={{ fontVariantNumeric: 'tabular-nums' }}>
                {weakKeys.slice(0, 10).map((item) => (
                  <tr key={item.key}>
                    <td>
                      <code className="output" dir="ltr">
                        {formatKeyDisplay(item.key)}
                      </code>
                    </td>
                    <td style={{ color: '#e11d48', fontWeight: 600 }}>
                      {formatWhole(lang, item.errors)}
                    </td>
                    <td>{formatWhole(lang, item.attempts)}</td>
                    <td>{formatPercent(lang, item.errorRate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
