import { useId, useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsShuffle,
  IconCheck,
  IconCircleCheck,
  IconCopy,
  IconDice5,
  IconFileText,
  IconInfoCircle,
  IconListDetails,
  IconRefresh,
  IconSparkles,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BOUNDS,
  DEFAULT_CLEANUP_OPTIONS,
  DEFAULT_SEED,
  formatResultCsv,
  formatResultText,
  formatSeedHex,
  generateSeedString,
  hashSeedToUint32,
  parsePool,
  runDraw,
  SAMPLE_PLAIN_LINES,
  SAMPLE_WEIGHTED_LINES,
  type CleanupOptions,
  type DrawErrorCode,
  type DrawHistoryEntry,
  type DrawMode,
  type DrawResult,
  type PoolEntry,
  type RngMode,
} from './shuffler';

const ERROR_KEY_MAP: Record<DrawErrorCode, string> = {
  emptyPool: 'errEmptyPool',
  tooLong: 'errTooLong',
  tooManyEntries: 'errTooManyEntries',
  invalidPickCount: 'errInvalidPickCount',
  pickExceedsPool: 'errPickExceedsPool',
  invalidGroupCount: 'errInvalidGroupCount',
  groupsExceedPool: 'errGroupsExceedPool',
  emptySeed: 'errEmptySeed',
  seedTooLong: 'errSeedTooLong',
  cryptoUnavailable: 'errCryptoUnavailable',
};

const ODDS_PREVIEW_LIMIT = 12;
const CHART_TOP_LIMIT = 8;

function fmtInt(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, { maximumFractionDigits: 0 });
}

function fmtWeight(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function fmtOddsPrecise(lang: AppProps['lang'], fraction: number): string {
  return formatNumber(lang, fraction, {
    style: 'percent',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatTimeLabel(lang: AppProps['lang'], date: Date): string {
  try {
    return new Intl.DateTimeFormat(getLocale(lang).code, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(date);
  } catch {
    return date.toTimeString().slice(0, 8);
  }
}

function buildInitialResult(): DrawResult | null {
  const pool = parsePool(SAMPLE_PLAIN_LINES, DEFAULT_CLEANUP_OPTIONS);
  const outcome = runDraw(pool, {
    mode: 'shuffle',
    rngMode: 'seed',
    seed: DEFAULT_SEED,
    pickCount: 3,
    withReplacement: false,
    weighted: false,
    groupCount: 3,
  });
  return outcome.ok ? outcome.result : null;
}

function buildHistoryItem(
  id: number,
  lang: AppProps['lang'],
  result: DrawResult,
  poolSize: number,
  outputText: string,
): DrawHistoryEntry {
  if (result.mode === 'groups') {
    const counts: number[] = result.groups.map((g) => g.length);
    const totalMembers = counts.reduce((acc, n) => acc + n, 0);
    const preview = result.groups
      .slice(0, 3)
      .map((g) => (g[0] ? g[0].label : ''))
      .filter((s) => s.length > 0);
    return {
      id,
      timeLabel: formatTimeLabel(lang, new Date()),
      mode: result.mode,
      rngMode: result.rngMode,
      seedUsed: result.seedUsed,
      poolSize,
      itemCount: totalMembers,
      groupCount: result.groups.length,
      preview,
      outputText,
    };
  }

  return {
    id,
    timeLabel: formatTimeLabel(lang, new Date()),
    mode: result.mode,
    rngMode: result.rngMode,
    seedUsed: result.seedUsed,
    poolSize,
    itemCount: result.items.length,
    groupCount: 0,
    preview: result.items.slice(0, 3).map((item) => item.label),
    outputText,
  };
}

function OddsBarChart({
  entries,
  lang,
  heading,
  ariaLabel,
  barAriaSuffix,
}: {
  entries: readonly PoolEntry[];
  lang: AppProps['lang'];
  heading: string;
  ariaLabel: string;
  barAriaSuffix: string;
}) {
  const sorted = useMemo(() => {
    const copy: PoolEntry[] = entries.slice();
    copy.sort((a, b) => b.odds - a.odds || a.id - b.id);
    return copy.slice(0, CHART_TOP_LIMIT);
  }, [entries]);

  if (sorted.length === 0) return null;
  const maxOdds = Math.max(...sorted.map((e) => e.odds), 0.0001);

  return (
    <div className="stack" style={{ gap: '0.5rem' }}>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <strong style={{ fontSize: '0.9rem' }}>{heading}</strong>
      </div>
      <div role="img" aria-label={ariaLabel} className="stack" style={{ gap: '0.4rem' }}>
        {sorted.map((entry) => {
          const widthPct = Math.max(4, Math.round((entry.odds / maxOdds) * 100));
          const oddsLabel = formatPercent(lang, entry.odds);
          return (
            <div
              key={entry.id}
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.4fr) auto',
                alignItems: 'center',
                gap: '0.5rem',
                fontSize: '0.82rem',
              }}
            >
              <span
                style={{
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {entry.label}
              </span>
              <div
                style={{
                  height: '12px',
                  borderRadius: '999px',
                  background: 'var(--border, rgba(128,128,128,0.2))',
                  overflow: 'hidden',
                }}
              >
                <div
                  aria-label={`${entry.label}: ${oddsLabel} ${barAriaSuffix}`}
                  style={{
                    height: '100%',
                    width: `${widthPct}%`,
                    borderRadius: '999px',
                    background: 'var(--accent, #2563eb)',
                    transition: 'width 180ms ease',
                  }}
                />
              </div>
              <span
                style={{
                  fontVariantNumeric: 'tabular-nums',
                  direction: 'ltr',
                  whiteSpace: 'nowrap',
                  minWidth: '3.2rem',
                  textAlign: 'end',
                }}
              >
                {fmtOddsPrecise(lang, entry.odds)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const inputId = useId();
  const seedInputId = useId();
  const pickCountId = useId();
  const groupCountId = useId();

  const [mode, setMode] = useState<DrawMode>('shuffle');
  const [rawText, setRawText] = useState<string>(SAMPLE_PLAIN_LINES);
  const [cleanup, setCleanup] = useState<CleanupOptions>(DEFAULT_CLEANUP_OPTIONS);
  const [numberOutput, setNumberOutput] = useState<boolean>(true);
  const [pickCountRaw, setPickCountRaw] = useState<string>('3');
  const [withReplacement, setWithReplacement] = useState<boolean>(false);
  const [groupCountRaw, setGroupCountRaw] = useState<string>('3');
  const [rngMode, setRngMode] = useState<RngMode>('seed');
  const [seedText, setSeedText] = useState<string>(DEFAULT_SEED);
  const [resultView, setResultView] = useState<'formatted' | 'plain'>('formatted');
  const [showAllOdds, setShowAllOdds] = useState<boolean>(false);
  const [seedCopied, setSeedCopied] = useState<boolean>(false);
  const [errorCode, setErrorCode] = useState<DrawErrorCode | null>(null);
  const [drawCounter, setDrawCounter] = useState<number>(1);

  const [result, setResult] = useState<DrawResult | null>(() => buildInitialResult());
  const [history, setHistory] = useState<DrawHistoryEntry[]>(() => {
    const initial = buildInitialResult();
    if (!initial) return [];
    const text = formatResultText(initial, { numberOutput: true, groupPrefix: ui.groupPrefix });
    const pool = parsePool(SAMPLE_PLAIN_LINES, DEFAULT_CLEANUP_OPTIONS);
    return [buildHistoryItem(1, lang, initial, pool.uniqueCount, text)];
  });

  const pool = useMemo(() => parsePool(rawText, cleanup), [rawText, cleanup]);

  const currentSeedHash = useMemo(() => {
    const trimmed = seedText.trim();
    if (!trimmed) return null;
    return hashSeedToUint32(trimmed);
  }, [seedText]);

  const outputText = useMemo(() => {
    if (!result) return '';
    return formatResultText(result, { numberOutput, groupPrefix: ui.groupPrefix });
  }, [result, numberOutput, ui.groupPrefix]);

  const outputCsv = useMemo(() => {
    if (!result) return '';
    return formatResultCsv(result, {
      rank: ui.colRank,
      pick: ui.colPick,
      group: ui.colGroup,
      member: ui.colMember,
      item: ui.colItem,
      weight: ui.colWeight,
      odds: ui.colOdds,
    });
  }, [result, ui.colRank, ui.colPick, ui.colGroup, ui.colMember, ui.colItem, ui.colWeight, ui.colOdds]);

  const executeDraw = (overrides?: {
    mode?: DrawMode;
    rngMode?: RngMode;
    seed?: string;
    rawOverride?: string;
    cleanupOverride?: CleanupOptions;
  }) => {
    const nextMode = overrides?.mode ?? mode;
    const nextRngMode = overrides?.rngMode ?? rngMode;
    const nextSeed = overrides?.seed ?? seedText;
    const activePool =
      overrides?.rawOverride !== undefined || overrides?.cleanupOverride !== undefined
        ? parsePool(overrides?.rawOverride ?? rawText, overrides?.cleanupOverride ?? cleanup)
        : pool;

    const pickCount = Number(pickCountRaw.trim());
    const groupCount = Number(groupCountRaw.trim());

    const outcome = runDraw(activePool, {
      mode: nextMode,
      rngMode: nextRngMode,
      seed: nextSeed,
      pickCount,
      withReplacement,
      weighted: (overrides?.cleanupOverride ?? cleanup).weightedMode,
      groupCount,
    });

    if (!outcome.ok) {
      setErrorCode(outcome.error);
      return;
    }

    setErrorCode(null);
    setResult(outcome.result);

    const formatted = formatResultText(outcome.result, {
      numberOutput,
      groupPrefix: ui.groupPrefix,
    });
    const nextId = drawCounter + 1;
    setDrawCounter(nextId);
    const entry = buildHistoryItem(nextId, lang, outcome.result, activePool.uniqueCount, formatted);
    setHistory((prev) => [entry, ...prev].slice(0, BOUNDS.maxHistoryItems));
  };

  const handleLoadPlainSample = () => {
    const nextCleanup: CleanupOptions = { ...cleanup, weightedMode: false };
    setRawText(SAMPLE_PLAIN_LINES);
    setCleanup(nextCleanup);
    setErrorCode(null);
    executeDraw({ rawOverride: SAMPLE_PLAIN_LINES, cleanupOverride: nextCleanup });
  };

  const handleLoadWeightedSample = () => {
    const nextCleanup: CleanupOptions = { ...cleanup, weightedMode: true };
    setRawText(SAMPLE_WEIGHTED_LINES);
    setCleanup(nextCleanup);
    setMode('pick');
    setErrorCode(null);
    executeDraw({
      mode: 'pick',
      rawOverride: SAMPLE_WEIGHTED_LINES,
      cleanupOverride: nextCleanup,
    });
  };

  const handleClearInput = () => {
    setRawText('');
    setResult(null);
    setErrorCode(null);
  };

  const handleNewSeed = () => {
    const generated = generateSeedString();
    setSeedText(generated);
    setRngMode('seed');
    setErrorCode(null);
    if (pool.entries.length > 0) {
      executeDraw({ rngMode: 'seed', seed: generated });
    }
  };

  const handleCopySeed = async () => {
    if (!result || !result.seedUsed) return;
    try {
      await navigator.clipboard.writeText(result.seedUsed);
      setSeedCopied(true);
      setTimeout(() => setSeedCopied(false), 1800);
    } catch {
      setSeedCopied(false);
    }
  };

  const handleModeSwitch = (nextMode: DrawMode) => {
    setMode(nextMode);
    setErrorCode(null);
    if (pool.entries.length > 0) {
      executeDraw({ mode: nextMode });
    }
  };

  const toggleCleanup = (key: keyof CleanupOptions) => {
    setCleanup((prev) => ({ ...prev, [key]: !prev[key] }));
    setErrorCode(null);
  };

  const runButtonLabel =
    mode === 'shuffle'
      ? ui.runShuffleBtn
      : mode === 'pick'
        ? ui.runPickBtn
        : ui.runGroupsBtn;

  const visibleOddsEntries = showAllOdds
    ? pool.entries
    : pool.entries.slice(0, ODDS_PREVIEW_LIMIT);

  return (
    <div dir={dir} className="stack" style={{ gap: '1.25rem' }}>
      {/* Mode Switcher Tabs */}
      <div
        role="tablist"
        aria-label={ui.modesAria}
        className="row"
        style={{ flexWrap: 'wrap', gap: '0.5rem' }}
      >
        {(
          [
            { id: 'shuffle' as DrawMode, label: ui.modeShuffle, Icon: IconArrowsShuffle },
            { id: 'pick' as DrawMode, label: ui.modePick, Icon: IconSparkles },
            { id: 'groups' as DrawMode, label: ui.modeGroups, Icon: IconListDetails },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = mode === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              className={active ? 'btn primary' : 'btn'}
              onClick={() => handleModeSwitch(id)}
            >
              <Icon size={18} aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </div>

      {/* Main Split Workspace */}
      <div className="split">
        {/* LEFT COLUMN: Input + Cleanup + Draw Settings */}
        <div className="stack" style={{ gap: '1rem', minWidth: 0 }}>
          {/* Input Panel */}
          <section className="panel stack" style={{ gap: '0.75rem' }}>
            <div
              className="row"
              style={{
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.5rem',
              }}
            >
              <label htmlFor={inputId} className="row" style={{ gap: '0.4rem', fontWeight: 600 }}>
                <IconFileText size={18} aria-hidden="true" />
                {ui.inputHeading}
              </label>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                <button type="button" className="btn" onClick={handleLoadPlainSample}>
                  {ui.loadSamplePlain}
                </button>
                <button type="button" className="btn" onClick={handleLoadWeightedSample}>
                  {ui.loadSampleWeighted}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={handleClearInput}
                  disabled={rawText.length === 0}
                >
                  <IconTrash size={16} aria-hidden="true" />
                  {ui.clearInput}
                </button>
              </div>
            </div>

            <textarea
              id={inputId}
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                setErrorCode(null);
              }}
              placeholder={ui.inputPlaceholder}
              rows={9}
              style={{
                width: '100%',
                minHeight: '11rem',
                resize: 'vertical',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                fontSize: '0.9rem',
                lineHeight: 1.5,
              }}
            />

            {/* Pool Stats Grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
                gap: '0.5rem',
              }}
            >
              <div className="stat">
                <span className="meta">{ui.rawLinesLabel}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                  {fmtInt(lang, pool.nonEmptyRawCount)}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.uniqueItemsLabel}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                  {fmtInt(lang, pool.uniqueCount)}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.duplicatesRemovedLabel}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                  {fmtInt(lang, pool.duplicatesRemoved)}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.totalWeightLabel}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                  {fmtWeight(lang, pool.totalWeight)}
                </strong>
              </div>
            </div>

            {pool.tooManyEntries && (
              <div
                role="alert"
                className="row"
                style={{ gap: '0.45rem', alignItems: 'flex-start', fontSize: '0.88rem' }}
              >
                <IconAlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
                <span>{ui.poolLimitWarning}</span>
              </div>
            )}

            {cleanup.weightedMode && pool.invalidWeightLines.length > 0 && (
              <div
                role="alert"
                className="stack"
                style={{
                  gap: '0.25rem',
                  padding: '0.65rem 0.75rem',
                  borderRadius: '0.5rem',
                  border: '1px solid currentColor',
                  fontSize: '0.86rem',
                }}
              >
                <div className="row" style={{ gap: '0.4rem', alignItems: 'center' }}>
                  <IconAlertTriangle size={17} aria-hidden="true" />
                  <strong>
                    {ui.warnInvalidWeights} ({fmtInt(lang, pool.invalidWeightLines.length)})
                  </strong>
                </div>
                <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {ui.warnInvalidWeightFirst}: #{pool.invalidWeightLines[0].lineNumber} —{' '}
                  <code dir="ltr">{pool.invalidWeightLines[0].raw}</code>
                </span>
              </div>
            )}
          </section>

          {/* Cleanup Pipeline Panel */}
          <section className="panel stack" style={{ gap: '0.6rem' }}>
            <div className="row" style={{ gap: '0.4rem', alignItems: 'center', fontWeight: 600 }}>
              <IconAdjustments size={18} aria-hidden="true" />
              {ui.cleanupHeading}
            </div>

            <div className="stack" style={{ gap: '0.4rem', fontSize: '0.92rem' }}>
              <label className="row" style={{ gap: '0.5rem', alignItems: 'center', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={cleanup.trimWhitespace}
                  onChange={() => toggleCleanup('trimWhitespace')}
                />
                <span>{ui.optTrim}</span>
              </label>

              <label className="row" style={{ gap: '0.5rem', alignItems: 'center', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={cleanup.ignoreBlankLines}
                  onChange={() => toggleCleanup('ignoreBlankLines')}
                />
                <span>
                  {ui.optIgnoreBlank}
                  {pool.blankLinesRemoved > 0 && (
                    <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {' '}
                      ({fmtInt(lang, pool.blankLinesRemoved)})
                    </span>
                  )}
                </span>
              </label>

              <label className="row" style={{ gap: '0.5rem', alignItems: 'center', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={cleanup.removeDuplicates}
                  onChange={() => toggleCleanup('removeDuplicates')}
                />
                <span>{ui.optDedupe}</span>
              </label>

              {cleanup.removeDuplicates && (
                <label
                  className="row"
                  style={{
                    gap: '0.5rem',
                    alignItems: 'center',
                    cursor: 'pointer',
                    paddingInlineStart: '1.5rem',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={cleanup.caseSensitiveDuplicates}
                    onChange={() => toggleCleanup('caseSensitiveDuplicates')}
                  />
                  <span>{ui.optCaseSensitive}</span>
                </label>
              )}

              <label className="row" style={{ gap: '0.5rem', alignItems: 'center', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={cleanup.stripPrefixes}
                  onChange={() => toggleCleanup('stripPrefixes')}
                />
                <span>
                  {ui.optStripPrefixes}
                  {pool.prefixesStripped > 0 && (
                    <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {' '}
                      ({fmtInt(lang, pool.prefixesStripped)})
                    </span>
                  )}
                </span>
              </label>

              <label className="row" style={{ gap: '0.5rem', alignItems: 'center', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={cleanup.weightedMode}
                  onChange={() => toggleCleanup('weightedMode')}
                />
                <span>{ui.optWeighted}</span>
              </label>

              {cleanup.weightedMode && (
                <p className="meta" style={{ margin: 0, paddingInlineStart: '1.5rem', fontSize: '0.84rem' }}>
                  {ui.weightedHint}
                </p>
              )}

              <label className="row" style={{ gap: '0.5rem', alignItems: 'center', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={numberOutput}
                  onChange={() => setNumberOutput((v) => !v)}
                />
                <span>{ui.optNumberOutput}</span>
              </label>
            </div>
          </section>

          {/* Draw Settings & RNG Panel */}
          <section className="panel stack" style={{ gap: '0.75rem' }}>
            <div className="row" style={{ gap: '0.4rem', alignItems: 'center', fontWeight: 600 }}>
              <IconDice5 size={18} aria-hidden="true" />
              {ui.settingsHeading}
            </div>

            {mode === 'pick' && (
              <div className="pair" style={{ gap: '0.75rem', alignItems: 'end' }}>
                <label htmlFor={pickCountId} className="stack" style={{ gap: '0.3rem' }}>
                  <span className="meta">{ui.pickCountLabel}</span>
                  <input
                    id={pickCountId}
                    type="number"
                    min={BOUNDS.minPickCount}
                    max={BOUNDS.maxPickCount}
                    step={1}
                    value={pickCountRaw}
                    onChange={(e) => {
                      setPickCountRaw(e.target.value);
                      setErrorCode(null);
                    }}
                    style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}
                  />
                </label>

                <label
                  className="row"
                  style={{ gap: '0.5rem', alignItems: 'center', cursor: 'pointer', paddingBottom: '0.45rem' }}
                >
                  <input
                    type="checkbox"
                    checked={withReplacement}
                    onChange={() => {
                      setWithReplacement((v) => !v);
                      setErrorCode(null);
                    }}
                  />
                  <span>{ui.withReplacementLabel}</span>
                </label>
              </div>
            )}

            {mode === 'groups' && (
              <label htmlFor={groupCountId} className="stack" style={{ gap: '0.3rem', maxWidth: '14rem' }}>
                <span className="meta">{ui.groupCountLabel}</span>
                <input
                  id={groupCountId}
                  type="number"
                  min={BOUNDS.minGroupCount}
                  max={BOUNDS.maxGroupCount}
                  step={1}
                  value={groupCountRaw}
                  onChange={(e) => {
                    setGroupCountRaw(e.target.value);
                    setErrorCode(null);
                  }}
                  style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}
                />
              </label>
            )}

            <div className="stack" style={{ gap: '0.5rem' }}>
              <span className="meta" style={{ fontWeight: 600 }}>
                {ui.rngHeading}
              </span>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <button
                  type="button"
                  className={rngMode === 'seed' ? 'btn primary' : 'btn'}
                  aria-pressed={rngMode === 'seed'}
                  onClick={() => {
                    setRngMode('seed');
                    setErrorCode(null);
                  }}
                >
                  {ui.rngSeedMode}
                </button>
                <button
                  type="button"
                  className={rngMode === 'crypto' ? 'btn primary' : 'btn'}
                  aria-pressed={rngMode === 'crypto'}
                  onClick={() => {
                    setRngMode('crypto');
                    setErrorCode(null);
                  }}
                >
                  {ui.rngCryptoMode}
                </button>
              </div>

              {rngMode === 'seed' ? (
                <div className="stack" style={{ gap: '0.4rem' }}>
                  <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap', alignItems: 'end' }}>
                    <label
                      htmlFor={seedInputId}
                      className="stack"
                      style={{ gap: '0.25rem', flex: '1 1 12rem', minWidth: 0 }}
                    >
                      <span className="meta">{ui.seedLabel}</span>
                      <input
                        id={seedInputId}
                        type="text"
                        maxLength={BOUNDS.maxSeedLength}
                        value={seedText}
                        placeholder={ui.seedPlaceholder}
                        onChange={(e) => {
                          setSeedText(e.target.value);
                          setErrorCode(null);
                        }}
                        style={{ direction: 'ltr', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}
                      />
                    </label>
                    <button type="button" className="btn" onClick={handleNewSeed}>
                      <IconRefresh size={16} aria-hidden="true" />
                      {ui.newSeedBtn}
                    </button>
                  </div>
                  {currentSeedHash !== null && (
                    <span className="meta" style={{ fontSize: '0.84rem' }}>
                      {ui.seedHashLabel}:{' '}
                      <code dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {formatSeedHex(currentSeedHash)}
                      </code>
                    </span>
                  )}
                </div>
              ) : (
                <p className="row meta" style={{ margin: 0, gap: '0.4rem', alignItems: 'flex-start', fontSize: '0.86rem' }}>
                  <IconInfoCircle size={17} aria-hidden="true" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
                  <span>{ui.cryptoNote}</span>
                </p>
              )}
            </div>

            {errorCode && (
              <div
                role="alert"
                className="row"
                style={{
                  gap: '0.45rem',
                  alignItems: 'flex-start',
                  padding: '0.65rem 0.75rem',
                  borderRadius: '0.5rem',
                  border: '1px solid currentColor',
                  fontSize: '0.9rem',
                }}
              >
                <IconAlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
                <span>{ui[ERROR_KEY_MAP[errorCode]]}</span>
              </div>
            )}

            <div className="actions">
              <button type="button" className="btn primary" onClick={() => executeDraw()}>
                <IconArrowsShuffle size={18} aria-hidden="true" />
                {runButtonLabel}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() =>
                  rngMode === 'seed' ? handleNewSeed() : executeDraw({ rngMode: 'crypto' })
                }
                disabled={pool.entries.length === 0}
              >
                <IconRefresh size={18} aria-hidden="true" />
                {ui.drawAgainBtn}
              </button>
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN: Result + Odds + History */}
        <div className="stack" style={{ gap: '1rem', minWidth: 0 }}>
          {/* Result Panel */}
          <section className="panel stack" style={{ gap: '0.85rem' }}>
            <div
              className="row"
              style={{
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.5rem',
              }}
            >
              <strong className="row" style={{ gap: '0.4rem', alignItems: 'center' }}>
                <IconCircleCheck size={19} aria-hidden="true" />
                {ui.outputHeading}
              </strong>
              <div className="row" style={{ gap: '0.35rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={resultView === 'formatted' ? 'btn primary' : 'btn'}
                  aria-pressed={resultView === 'formatted'}
                  onClick={() => setResultView('formatted')}
                >
                  {ui.viewFormatted}
                </button>
                <button
                  type="button"
                  className={resultView === 'plain' ? 'btn primary' : 'btn'}
                  aria-pressed={resultView === 'plain'}
                  onClick={() => setResultView('plain')}
                >
                  {ui.viewPlainText}
                </button>
              </div>
            </div>

            {!result ? (
              <p className="meta" style={{ margin: 0 }}>
                {ui.outputEmpty}
              </p>
            ) : (
              <>
                {/* Transparency Badges */}
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem', fontSize: '0.82rem' }}>
                  <span className="stat" style={{ padding: '0.2rem 0.55rem' }}>
                    {result.mode === 'shuffle'
                      ? ui.outputBadgeShuffle
                      : result.mode === 'pick'
                        ? ui.outputBadgePick
                        : ui.outputBadgeGroups}
                  </span>

                  {'weighted' in result && result.weighted && (
                    <span className="stat" style={{ padding: '0.2rem 0.55rem' }}>
                      {ui.outputBadgeWeighted}
                    </span>
                  )}

                  {'withReplacement' in result && (
                    <span className="stat" style={{ padding: '0.2rem 0.55rem' }}>
                      {result.withReplacement ? ui.outputBadgeReplacement : ui.outputBadgeUnique}
                    </span>
                  )}

                  {result.rngMode === 'seed' && result.seedUsed && result.seedHash !== null ? (
                    <span
                      className="stat row"
                      style={{ padding: '0.2rem 0.55rem', gap: '0.35rem', alignItems: 'center' }}
                    >
                      <span>{ui.outputBadgeSeed}:</span>
                      <code dir="ltr">{result.seedUsed}</code>
                      <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }} dir="ltr">
                        ({formatSeedHex(result.seedHash)})
                      </span>
                    </span>
                  ) : (
                    <span className="stat" style={{ padding: '0.2rem 0.55rem' }}>
                      {ui.outputBadgeCrypto}
                    </span>
                  )}
                </div>

                {/* Output Body */}
                {resultView === 'plain' ? (
                  <pre
                    className="output"
                    dir="ltr"
                    style={{
                      margin: 0,
                      maxHeight: '22rem',
                      overflowY: 'auto',
                      overflowX: 'auto',
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                    }}
                  >
                    {outputText}
                  </pre>
                ) : result.mode === 'groups' ? (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
                      gap: '0.65rem',
                    }}
                  >
                    {result.groups.map((group, gi) => (
                      <div
                        key={gi}
                        className="stack"
                        style={{
                          gap: '0.35rem',
                          padding: '0.65rem 0.75rem',
                          borderRadius: '0.5rem',
                          border: '1px solid var(--border, rgba(128,128,128,0.28))',
                          minWidth: 0,
                        }}
                      >
                        <div
                          className="row"
                          style={{ justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}
                        >
                          <strong>
                            {ui.groupPrefix} {gi + 1}
                          </strong>
                          <span className="meta" style={{ fontSize: '0.8rem', fontVariantNumeric: 'tabular-nums' }}>
                            {fmtInt(lang, group.length)} {ui.groupSizeUnit}
                          </span>
                        </div>
                        <ol
                          style={{
                            margin: 0,
                            paddingInlineStart: numberOutput ? '1.35rem' : 0,
                            listStyle: numberOutput ? 'decimal' : 'none',
                            fontSize: '0.9rem',
                            display: 'grid',
                            gap: '0.2rem',
                          }}
                        >
                          {group.map((entry, mi) => (
                            <li
                              key={`${entry.id}-${mi}`}
                              style={{ wordBreak: 'break-word' }}
                            >
                              {entry.label}
                            </li>
                          ))}
                        </ol>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="table-scroll" style={{ maxHeight: '22rem', overflowY: 'auto' }}>
                    <table>
                      <thead>
                        <tr>
                          <th style={{ width: '4.5rem' }}>
                            {result.mode === 'pick' ? ui.colPick : ui.colRank}
                          </th>
                          <th>{ui.colItem}</th>
                          {cleanup.weightedMode && (
                            <>
                              <th style={{ textAlign: 'end', width: '5.5rem' }}>{ui.colWeight}</th>
                              <th style={{ textAlign: 'end', width: '5.5rem' }}>{ui.colOdds}</th>
                            </>
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {result.items.map((entry, idx) => (
                          <tr key={`${entry.id}-${idx}`}>
                            <td style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                              {numberOutput ? `${idx + 1}.` : fmtInt(lang, idx + 1)}
                            </td>
                            <td style={{ wordBreak: 'break-word' }}>{entry.label}</td>
                            {cleanup.weightedMode && (
                              <>
                                <td
                                  style={{
                                    textAlign: 'end',
                                    fontVariantNumeric: 'tabular-nums',
                                    direction: 'ltr',
                                  }}
                                >
                                  {fmtWeight(lang, entry.weight)}
                                </td>
                                <td
                                  style={{
                                    textAlign: 'end',
                                    fontVariantNumeric: 'tabular-nums',
                                    direction: 'ltr',
                                  }}
                                >
                                  {fmtOddsPrecise(lang, entry.odds)}
                                </td>
                              </>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Export & Copy Actions */}
                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  <Copy text={outputText} common={common} />
                  {result.rngMode === 'seed' && result.seedUsed && (
                    <button type="button" className="btn" onClick={handleCopySeed}>
                      {seedCopied ? (
                        <IconCheck size={17} aria-hidden="true" />
                      ) : (
                        <IconCopy size={17} aria-hidden="true" />
                      )}
                      {seedCopied ? ui.copySeedCopied : ui.copySeedBtn}
                    </button>
                  )}
                  <Download common={common} text={outputText} name="random-draw.txt" type="text/plain" />
                  <Download common={common} text={outputCsv} name="random-draw.csv" type="text/csv" />
                </div>
              </>
            )}
          </section>

          {/* Odds Chart & Table */}
          {pool.entries.length > 0 && (
            <section className="panel stack" style={{ gap: '0.75rem' }}>
              <div className="stack" style={{ gap: '0.2rem' }}>
                <strong>{ui.oddsTableHeading}</strong>
                <span className="meta" style={{ fontSize: '0.84rem' }}>
                  {ui.oddsTableNote}
                </span>
              </div>

              <OddsBarChart
                entries={pool.entries}
                lang={lang}
                heading={ui.chartHeading}
                ariaLabel={ui.chartAria}
                barAriaSuffix={ui.weightChartBarAria}
              />

              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th style={{ width: '3.5rem' }}>#</th>
                      <th>{ui.colItem}</th>
                      <th style={{ textAlign: 'end', width: '5.5rem' }}>{ui.colWeight}</th>
                      <th style={{ textAlign: 'end', width: '5.5rem' }}>{ui.colOdds}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleOddsEntries.map((entry, idx) => (
                      <tr key={entry.id}>
                        <td style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                          {fmtInt(lang, idx + 1)}
                        </td>
                        <td style={{ wordBreak: 'break-word' }}>{entry.label}</td>
                        <td
                          style={{
                            textAlign: 'end',
                            fontVariantNumeric: 'tabular-nums',
                            direction: 'ltr',
                          }}
                        >
                          {fmtWeight(lang, entry.weight)}
                        </td>
                        <td
                          style={{
                            textAlign: 'end',
                            fontVariantNumeric: 'tabular-nums',
                            direction: 'ltr',
                          }}
                        >
                          {fmtOddsPrecise(lang, entry.odds)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {pool.entries.length > ODDS_PREVIEW_LIMIT && (
                <div>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setShowAllOdds((v) => !v)}
                  >
                    {showAllOdds
                      ? ui.oddsShowLess
                      : `${ui.oddsShowAll} (${fmtInt(lang, pool.entries.length)})`}
                  </button>
                </div>
              )}
            </section>
          )}

          {/* Draw History Log (last 10 draws, in-session) */}
          <section className="panel stack" style={{ gap: '0.65rem' }}>
            <div
              className="row"
              style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}
            >
              <strong>{ui.historyHeading}</strong>
              {history.length > 0 && (
                <button type="button" className="btn" onClick={() => setHistory([])}>
                  <IconTrash size={15} aria-hidden="true" />
                  {ui.historyClearBtn}
                </button>
              )}
            </div>

            {history.length === 0 ? (
              <p className="meta" style={{ margin: 0, fontSize: '0.9rem' }}>
                {ui.historyEmpty}
              </p>
            ) : (
              <div className="stack" style={{ gap: '0.45rem' }}>
                {history.map((item) => {
                  const modeLabel =
                    item.mode === 'shuffle'
                      ? ui.modeShuffle
                      : item.mode === 'pick'
                        ? ui.modePick
                        : ui.modeGroups;
                  return (
                    <div
                      key={item.id}
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '0.5rem',
                        padding: '0.55rem 0.7rem',
                        borderRadius: '0.45rem',
                        border: '1px solid var(--border, rgba(128,128,128,0.24))',
                        fontSize: '0.84rem',
                      }}
                    >
                      <div className="stack" style={{ gap: '0.2rem', minWidth: 0, flex: '1 1 12rem' }}>
                        <div className="row" style={{ gap: '0.45rem', flexWrap: 'wrap', alignItems: 'center' }}>
                          <strong>{modeLabel}</strong>
                          <span className="meta" style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                            {item.timeLabel}
                          </span>
                          <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                            {ui.historyPoolPrefix}: {fmtInt(lang, item.poolSize)}
                          </span>
                          {item.mode === 'groups' ? (
                            <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                              {fmtInt(lang, item.groupCount)} {ui.historyGroupsUnit}
                            </span>
                          ) : (
                            <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                              {fmtInt(lang, item.itemCount)} {ui.historyItemsUnit}
                            </span>
                          )}
                          {item.rngMode === 'seed' && item.seedUsed ? (
                            <code dir="ltr">
                              {ui.historySeedPrefix}: {item.seedUsed}
                            </code>
                          ) : (
                            <span className="meta">{ui.historyCryptoTag}</span>
                          )}
                        </div>
                        {item.preview.length > 0 && (
                          <span
                            className="meta"
                            style={{
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {item.preview.join(', ')}
                            {item.itemCount > item.preview.length ? '…' : ''}
                          </span>
                        )}
                      </div>
                      <Copy text={item.outputText} common={common} />
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
