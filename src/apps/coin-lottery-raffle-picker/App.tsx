import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  IconArrowsExchange,
  IconDice5,
  IconInfoCircle,
  IconRefresh,
  IconRestore,
  IconShieldCheck,
  IconSparkles,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  COIN_BATCH_SIZES,
  LOTTERY_PRESETS,
  LOTTERY_PRESET_IDS,
  MAX_COIN_TALLY_DISPLAY,
  MAX_LOTTERY_LINES,
  MAX_RAFFLE_WINNERS,
  MIN_LOTTERY_LINES,
  MIN_RAFFLE_WINNERS,
  computeRaffleOdds,
  createEmptyCoinStats,
  flipCoinBatch,
  formatRaffleAuditLog,
  generateLotteryDraw,
  mergeCoinStats,
  parseRaffleEntries,
  rejectionSampleStats,
  runWeightedRaffle,
  validateLotteryConfig,
  type CoinFlipStats,
  type CoinSide,
  type LotteryDrawResult,
  type LotteryErrorCode,
  type LotteryPresetId,
  type ParseRaffleResult,
  type RaffleErrorCode,
  type RaffleResult,
} from './fairRandom';

type ToolMode = 'coin' | 'lottery' | 'raffle';

const coinStageStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '0.75rem',
  padding: '1rem 0.5rem',
};

const coinSvgWrapStyle = (flipToggle: boolean): CSSProperties => ({
  width: '132px',
  height: '132px',
  transform: flipToggle ? 'rotateY(360deg) scale(1.04)' : 'rotateY(0deg) scale(1)',
  transition: 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
});

const statsGridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(128px, 1fr))',
  gap: '0.75rem',
};

const metricCardStyle: CSSProperties = {
  padding: '0.7rem 0.85rem',
  borderRadius: '0.65rem',
  border: '1px solid var(--line, #cbd5e1)',
  background: 'var(--bg, transparent)',
  minWidth: 0,
};

const tallyStripStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '0.35rem',
  alignItems: 'center',
};

const tallyChipStyle = (side: CoinSide): CSSProperties => ({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  minWidth: '1.65rem',
  height: '1.65rem',
  padding: '0 0.35rem',
  borderRadius: '999px',
  fontSize: '0.78rem',
  fontWeight: 700,
  background: side === 'heads' ? '#fef3c7' : '#dbeafe',
  color: side === 'heads' ? '#92400e' : '#1e40af',
  border: side === 'heads' ? '1px solid #f59e0b' : '1px solid #60a5fa',
});

const ballRowStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '0.45rem',
};

const mainBallStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '2.35rem',
  height: '2.35rem',
  borderRadius: '999px',
  fontWeight: 800,
  fontSize: '0.95rem',
  background: '#f8fafc',
  color: '#0f172a',
  border: '2px solid #94a3b8',
  boxShadow: 'inset 0 -2px 4px rgba(15, 23, 42, 0.08)',
  fontVariantNumeric: 'tabular-nums',
};

const bonusBallStyle = (bg: string): CSSProperties => ({
  ...mainBallStyle,
  background: bg,
  color: '#ffffff',
  border: `2px solid ${bg}`,
  boxShadow: '0 2px 6px rgba(15, 23, 42, 0.18)',
});

const podiumGridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
  gap: '0.65rem',
};

const podiumCardStyle = (rank: number): CSSProperties => {
  const accent =
    rank === 1 ? '#d97706' : rank === 2 ? '#64748b' : rank === 3 ? '#b45309' : 'var(--accent, #2563eb)';
  return {
    padding: '0.8rem 0.9rem',
    borderRadius: '0.65rem',
    border: `1.5px solid ${accent}`,
    background: 'var(--bg, transparent)',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.3rem',
    overflowWrap: 'anywhere',
  };
};

const rankBadgeStyle = (rank: number): CSSProperties => ({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  alignSelf: 'flex-start',
  padding: '0.12rem 0.5rem',
  borderRadius: '999px',
  fontSize: '0.76rem',
  fontWeight: 800,
  color: '#ffffff',
  background:
    rank === 1 ? '#d97706' : rank === 2 ? '#475569' : rank === 3 ? '#b45309' : 'var(--accent, #2563eb)',
});

const poolChipStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  padding: '0.22rem 0.55rem',
  borderRadius: '999px',
  fontSize: '0.84rem',
  border: '1px solid var(--line, #cbd5e1)',
  background: 'var(--bg, transparent)',
  overflowWrap: 'anywhere',
};

const transparencyBoxStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '0.4rem',
  padding: '0.85rem 1rem',
  borderRadius: '0.65rem',
  border: '1px solid var(--line, #cbd5e1)',
  background: 'var(--bg, transparent)',
};

const modeBarStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '0.5rem',
};

const lineCardStyle: CSSProperties = {
  padding: '0.75rem 0.9rem',
  borderRadius: '0.65rem',
  border: '1px solid var(--line, #cbd5e1)',
  display: 'flex',
  flexDirection: 'column',
  gap: '0.5rem',
};

const preAuditStyle: CSSProperties = {
  whiteSpace: 'pre-wrap',
  overflowWrap: 'anywhere',
  margin: 0,
};

function fillTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
}

function formatPrecisePercent(lang: AppProps['lang'], fraction: number): string {
  return `${formatNumber(lang, fraction * 100, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}%`;
}

function formatSignedDeviation(lang: AppProps['lang'], deviationPct: number): string {
  const formatted = formatNumber(lang, Math.abs(deviationPct), {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  if (Math.abs(deviationPct) < 0.05) return `0.0%`;
  return `${deviationPct > 0 ? '+' : '−'}${formatted}%`;
}

function getLotteryPresetLabel(ui: AppProps['ui'], id: LotteryPresetId): string {
  switch (id) {
    case 'powerball':
      return ui.presetPowerball;
    case 'megaMillions':
      return ui.presetMegaMillions;
    case 'euroMillions':
      return ui.presetEuroMillions;
    case 'lotto649':
      return ui.presetLotto649;
    case 'vietlottMega645':
      return ui.presetVietlottMega645;
    case 'custom':
      return ui.presetCustom;
  }
}

function getLotteryErrorText(ui: AppProps['ui'], code: LotteryErrorCode): string {
  switch (code) {
    case 'invalidMainCount':
      return ui.lotteryErrMainCount;
    case 'invalidMainMax':
      return ui.lotteryErrMainMax;
    case 'invalidBonusCount':
      return ui.lotteryErrBonusCount;
    case 'invalidBonusMax':
      return ui.lotteryErrBonusMax;
    case 'invalidLineCount':
      return ui.lotteryErrLineCount;
  }
}

function getRaffleErrorText(
  ui: AppProps['ui'],
  code: RaffleErrorCode,
  meta?: { line?: number; value?: string },
): string {
  switch (code) {
    case 'empty':
      return ui.raffleErrEmpty;
    case 'tooFew':
      return ui.raffleErrTooFew;
    case 'tooMany':
      return ui.raffleErrTooMany;
    case 'invalidWeight':
      return fillTemplate(ui.raffleErrInvalidWeight, {
        line: String(meta?.line ?? ''),
        value: meta?.value ?? '',
      });
    case 'labelTooLong':
      return fillTemplate(ui.raffleErrLabelTooLong, {
        line: String(meta?.line ?? ''),
      });
    case 'invalidWinnerCount':
      return ui.raffleErrInvalidWinnerCount;
    case 'tooManyWinners':
      return ui.raffleErrTooManyWinners;
  }
}

function parseIntField(raw: string): number {
  const trimmed = raw.trim();
  if (!/^-?\d+$/.test(trimmed)) return Number.NaN;
  return Number(trimmed);
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<ToolMode>('coin');

  // Mode 1: Fair Coin Flip state
  const [coinStats, setCoinStats] = useState<CoinFlipStats>(() => createEmptyCoinStats());
  const [coinRecent, setCoinRecent] = useState<CoinSide[]>([]);
  const [coinFlipToggle, setCoinFlipToggle] = useState<boolean>(false);
  const flipToggleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Mode 2: Lottery Number Generator state
  const [lotteryPreset, setLotteryPreset] = useState<LotteryPresetId>('powerball');
  const [mainCountInput, setMainCountInput] = useState<string>(String(LOTTERY_PRESETS.powerball.mainCount));
  const [mainMaxInput, setMainMaxInput] = useState<string>(String(LOTTERY_PRESETS.powerball.mainMax));
  const [bonusCountInput, setBonusCountInput] = useState<string>(String(LOTTERY_PRESETS.powerball.bonusCount));
  const [bonusMaxInput, setBonusMaxInput] = useState<string>(String(LOTTERY_PRESETS.powerball.bonusMax));
  const [lineCountInput, setLineCountInput] = useState<string>('5');
  const [lotteryResult, setLotteryResult] = useState<LotteryDrawResult | null>(null);
  const [lotteryRejectedTotal, setLotteryRejectedTotal] = useState<number>(0);

  // Mode 3: Weighted Raffle Picker state
  const [raffleText, setRaffleText] = useState<string>(() => ui.rafflePresetExampleText);
  const [raffleWinnersInput, setRaffleWinnersInput] = useState<string>('2');
  const [withoutReplacement, setWithoutReplacement] = useState<boolean>(true);
  const [raffleResult, setRaffleResult] = useState<RaffleResult | null>(null);
  const [raffleRejectedTotal, setRaffleRejectedTotal] = useState<number>(0);

  useEffect(() => {
    return () => {
      if (flipToggleTimerRef.current !== null) {
        clearTimeout(flipToggleTimerRef.current);
      }
    };
  }, []);

  const powerballSampleStats = useMemo(() => rejectionSampleStats(69), []);

  const sessionRejectedTotal = coinStats.totalRejected + lotteryRejectedTotal + raffleRejectedTotal;

  // Coin helpers
  const handleCoinFlip = (batchSize: number) => {
    const batch = flipCoinBatch(batchSize);
    setCoinStats((prev) => mergeCoinStats(prev, batch.flips, batch.rejected));
    setCoinRecent((prev) => {
      const combined = [...prev, ...batch.flips];
      return combined.length > MAX_COIN_TALLY_DISPLAY
        ? combined.slice(combined.length - MAX_COIN_TALLY_DISPLAY)
        : combined;
    });
    setCoinFlipToggle(true);
    if (flipToggleTimerRef.current !== null) {
      clearTimeout(flipToggleTimerRef.current);
    }
    flipToggleTimerRef.current = setTimeout(() => {
      setCoinFlipToggle(false);
    }, 30);
  };

  const handleCoinReset = () => {
    setCoinStats(createEmptyCoinStats());
    setCoinRecent([]);
    setCoinFlipToggle(false);
  };

  const sideLabel = (side: CoinSide): string => (side === 'heads' ? ui.coinHeads : ui.coinTails);

  const coinLongestStreakText =
    coinStats.longestStreakSide !== null
      ? fillTemplate(ui.coinStreakValue, {
          side: sideLabel(coinStats.longestStreakSide),
          count: formatNumber(lang, coinStats.longestStreakLength),
        })
      : ui.coinNoStreak;

  const coinCopyText =
    coinStats.total > 0
      ? fillTemplate(ui.coinCopyTemplate, {
          total: formatNumber(lang, coinStats.total),
          heads: formatNumber(lang, coinStats.heads),
          headsPct: formatPrecisePercent(lang, coinStats.headsRate),
          tails: formatNumber(lang, coinStats.tails),
          tailsPct: formatPrecisePercent(lang, coinStats.tailsRate),
          dev: formatSignedDeviation(lang, coinStats.deviationPct),
          streak: coinLongestStreakText,
          rejected: formatNumber(lang, coinStats.totalRejected),
        })
      : '';

  // Lottery helpers
  const currentLotteryConfig = useMemo(
    () => ({
      mainCount: parseIntField(mainCountInput),
      mainMax: parseIntField(mainMaxInput),
      bonusCount: parseIntField(bonusCountInput),
      bonusMax: parseIntField(bonusMaxInput),
    }),
    [mainCountInput, mainMaxInput, bonusCountInput, bonusMaxInput],
  );
  const parsedLineCount = parseIntField(lineCountInput);
  const lotteryValidationErr = validateLotteryConfig(currentLotteryConfig, parsedLineCount);
  const activeBonusColor = LOTTERY_PRESETS[lotteryPreset].bonusColor;

  const handleSelectLotteryPreset = (id: LotteryPresetId) => {
    const spec = LOTTERY_PRESETS[id];
    setLotteryPreset(id);
    setMainCountInput(String(spec.mainCount));
    setMainMaxInput(String(spec.mainMax));
    setBonusCountInput(String(spec.bonusCount));
    setBonusMaxInput(String(spec.bonusMax));
    setLotteryResult(null);
  };

  const handleGenerateLottery = () => {
    const draw = generateLotteryDraw(currentLotteryConfig, parsedLineCount);
    setLotteryResult(draw);
    if (draw.ok) {
      setLotteryRejectedTotal((prev) => prev + draw.totalRejected);
    }
  };

  const lotteryCopyText = useMemo(() => {
    if (!lotteryResult || !lotteryResult.ok) return '';
    const presetName = getLotteryPresetLabel(ui, lotteryPreset);
    const formattedLines = lotteryResult.lines
      .map((line) => {
        const mainStr = line.main.map((n) => String(n).padStart(2, '0')).join(' ');
        const bonusStr =
          line.bonus.length > 0
            ? ` + ${line.bonus.map((n) => String(n).padStart(2, '0')).join(' ')}`
            : '';
        return `${fillTemplate(ui.lotteryLineLabel, { num: String(line.index) })}: ${mainStr}${bonusStr}`;
      })
      .join('\n');
    return fillTemplate(ui.lotteryCopyTemplate, {
      preset: presetName,
      count: String(lotteryResult.lines.length),
      lines: formattedLines,
      odds: formatNumber(lang, lotteryResult.fullOdds),
    });
  }, [lang, lotteryPreset, lotteryResult, ui]);

  // Raffle helpers
  const parsedRaffle: ParseRaffleResult = useMemo(() => parseRaffleEntries(raffleText), [raffleText]);
  const raffleInitialOdds = useMemo(
    () => (parsedRaffle.ok ? computeRaffleOdds(parsedRaffle.entries) : []),
    [parsedRaffle],
  );
  const parsedWinnerCount = parseIntField(raffleWinnersInput);

  const raffleInputError = useMemo(() => {
    if (!parsedRaffle.ok) {
      return getRaffleErrorText(ui, parsedRaffle.error, {
        line: parsedRaffle.line,
        value: parsedRaffle.value,
      });
    }
    if (
      !Number.isInteger(parsedWinnerCount) ||
      parsedWinnerCount < MIN_RAFFLE_WINNERS ||
      parsedWinnerCount > MAX_RAFFLE_WINNERS
    ) {
      return getRaffleErrorText(ui, 'invalidWinnerCount');
    }
    if (withoutReplacement && parsedWinnerCount > parsedRaffle.entries.length) {
      return getRaffleErrorText(ui, 'tooManyWinners');
    }
    return '';
  }, [parsedRaffle, parsedWinnerCount, ui, withoutReplacement]);

  const handleDrawRaffle = () => {
    if (!parsedRaffle.ok) return;
    const result = runWeightedRaffle(parsedRaffle.entries, parsedWinnerCount, withoutReplacement);
    setRaffleResult(result);
    if (result.ok) {
      setRaffleRejectedTotal((prev) => prev + result.totalRejected);
    }
  };

  const raffleAuditText = useMemo(() => {
    if (!raffleResult || !raffleResult.ok) return '';
    return formatRaffleAuditLog(
      raffleResult,
      (fraction) => formatPrecisePercent(lang, fraction),
      {
        header: ui.raffleAuditHeader,
        modeLine: raffleResult.withoutReplacement
          ? ui.raffleAuditModeWithout
          : ui.raffleAuditModeWith,
        winnerLine: (rank, label, initialPct, drawPct) =>
          fillTemplate(ui.raffleAuditWinnerLine, {
            rank: String(rank),
            name: label,
            initial: initialPct,
            atDraw: drawPct,
          }),
        rejectedLine: fillTemplate(ui.raffleAuditRejectedLine, {
          count: formatNumber(lang, raffleResult.totalRejected),
        }),
        remainingLabel: ui.raffleAuditRemainingLabel,
        noneLabel: ui.raffleAuditNone,
      },
    );
  }, [lang, raffleResult, ui]);

  const activeCoinSide = coinStats.lastSide;

  return (
    <div className="stack">
      <div style={modeBarStyle} role="tablist" aria-label={ui.modeTabGroupLabel}>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'coin'}
          className={mode === 'coin' ? 'btn primary' : 'btn'}
          onClick={() => setMode('coin')}
        >
          <IconRefresh size={18} aria-hidden />
          {ui.modeCoin}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'lottery'}
          className={mode === 'lottery' ? 'btn primary' : 'btn'}
          onClick={() => setMode('lottery')}
        >
          <IconDice5 size={18} aria-hidden />
          {ui.modeLottery}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'raffle'}
          className={mode === 'raffle' ? 'btn primary' : 'btn'}
          onClick={() => setMode('raffle')}
        >
          <IconArrowsExchange size={18} aria-hidden />
          {ui.modeRaffle}
        </button>
      </div>

      {mode === 'coin' && (
        <div className="split" role="tabpanel">
          <div className="stack">
            <h2>{ui.coinHeading}</h2>
            <div style={coinStageStyle} aria-live="polite">
              <div style={coinSvgWrapStyle(coinFlipToggle)}>
                <svg
                  viewBox="0 0 120 120"
                  role="img"
                  aria-label={
                    activeCoinSide
                      ? fillTemplate(ui.coinStageAria, { side: sideLabel(activeCoinSide) })
                      : ui.coinReadyAria
                  }
                  style={{ width: '100%', height: '100%', display: 'block' }}
                >
                  <defs>
                    <linearGradient id="coinGold" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#fde68a" />
                      <stop offset="50%" stopColor="#f59e0b" />
                      <stop offset="100%" stopColor="#b45309" />
                    </linearGradient>
                    <linearGradient id="coinSilver" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#e2e8f0" />
                      <stop offset="50%" stopColor="#94a3b8" />
                      <stop offset="100%" stopColor="#475569" />
                    </linearGradient>
                  </defs>
                  <circle
                    cx="60"
                    cy="60"
                    r="54"
                    fill={activeCoinSide === 'tails' ? 'url(#coinSilver)' : 'url(#coinGold)'}
                    stroke={activeCoinSide === 'tails' ? '#334155' : '#92400e'}
                    strokeWidth="4"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r="44"
                    fill="none"
                    stroke={activeCoinSide === 'tails' ? '#f8fafc' : '#fef3c7'}
                    strokeWidth="2"
                    strokeDasharray="4 3"
                  />
                  <text
                    x="60"
                    y="66"
                    textAnchor="middle"
                    fill={activeCoinSide === 'tails' ? '#0f172a' : '#78350f'}
                    fontSize="38"
                    fontWeight="800"
                  >
                    {activeCoinSide === 'tails'
                      ? ui.coinTailsShort
                      : activeCoinSide === 'heads'
                        ? ui.coinHeadsShort
                        : '?'}
                  </text>
                </svg>
              </div>
              <p className={activeCoinSide ? 'stat' : 'meta'}>
                {activeCoinSide
                  ? fillTemplate(ui.coinLastOutcome, { side: sideLabel(activeCoinSide) })
                  : ui.coinReadyPrompt}
              </p>
            </div>

            <div className="stack">
              <span className="meta">{ui.coinBatchLabel}</span>
              <div className="actions">
                {COIN_BATCH_SIZES.map((batch) => (
                  <button
                    key={batch}
                    type="button"
                    className={batch === 1 ? 'btn primary' : 'btn'}
                    onClick={() => handleCoinFlip(batch)}
                  >
                    {batch === 1
                      ? ui.coinFlipSingleButton
                      : fillTemplate(ui.coinFlipButton, {
                          count: formatNumber(lang, batch),
                        })}
                  </button>
                ))}
              </div>
            </div>

            <div className="actions">
              <Copy common={common} text={coinCopyText}>
                {ui.coinCopySummary}
              </Copy>
              <button
                type="button"
                className="btn"
                disabled={coinStats.total === 0}
                onClick={handleCoinReset}
              >
                <IconRestore size={18} aria-hidden />
                {ui.coinResetButton}
              </button>
            </div>
          </div>

          <div className="stack panel">
            <div style={statsGridStyle}>
              <div style={metricCardStyle}>
                <p className="meta">{ui.coinTotalLabel}</p>
                <p className="stat" dir="ltr">
                  {formatNumber(lang, coinStats.total)}
                </p>
              </div>
              <div style={metricCardStyle}>
                <p className="meta">{ui.coinHeadsCountLabel}</p>
                <p className="stat" dir="ltr">
                  {formatNumber(lang, coinStats.heads)}
                </p>
                <p className="meta" dir="ltr">
                  {coinStats.total > 0 ? formatPercent(lang, coinStats.headsRate) : '0%'}
                </p>
              </div>
              <div style={metricCardStyle}>
                <p className="meta">{ui.coinTailsCountLabel}</p>
                <p className="stat" dir="ltr">
                  {formatNumber(lang, coinStats.tails)}
                </p>
                <p className="meta" dir="ltr">
                  {coinStats.total > 0 ? formatPercent(lang, coinStats.tailsRate) : '0%'}
                </p>
              </div>
              <div style={metricCardStyle}>
                <p className="meta">{ui.coinDeviationLabel}</p>
                <p className="stat" dir="ltr">
                  {coinStats.total > 0 ? formatSignedDeviation(lang, coinStats.deviationPct) : '0.0%'}
                </p>
                <p className="meta" dir="ltr">
                  {fillTemplate(ui.coinDeviationSub, {
                    pct: formatPrecisePercent(lang, coinStats.headsRate),
                  })}
                </p>
              </div>
            </div>

            <div style={metricCardStyle}>
              <p className="meta">{ui.coinLongestStreakLabel}</p>
              <p className="stat">{coinLongestStreakText}</p>
              {coinStats.currentStreakSide !== null && (
                <p className="meta">
                  {fillTemplate(ui.coinCurrentStreakLabel, {
                    side: sideLabel(coinStats.currentStreakSide),
                    count: formatNumber(lang, coinStats.currentStreakLength),
                  })}
                </p>
              )}
            </div>

            <div className="stack">
              <h3>{ui.coinTallyHeading}</h3>
              {coinRecent.length > 0 ? (
                <>
                  <p className="meta">
                    {fillTemplate(ui.coinTallyNote, {
                      shown: formatNumber(lang, coinRecent.length),
                      total: formatNumber(lang, coinStats.total),
                    })}
                  </p>
                  <div style={tallyStripStyle} dir="ltr">
                    {coinRecent.map((side, index) => (
                      <span
                        key={`${coinStats.total - coinRecent.length + index}`}
                        style={tallyChipStyle(side)}
                      >
                        {side === 'heads' ? ui.coinHeadsShort : ui.coinTailsShort}
                      </span>
                    ))}
                  </div>
                </>
              ) : (
                <p className="meta">{ui.coinTallyEmpty}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {mode === 'lottery' && (
        <div className="split" role="tabpanel">
          <div className="stack">
            <h2>{ui.lotteryHeading}</h2>

            <div className="stack">
              <span className="meta">{ui.lotteryPresetLabel}</span>
              <div className="actions">
                {LOTTERY_PRESET_IDS.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className={lotteryPreset === id ? 'btn primary' : 'btn'}
                    onClick={() => handleSelectLotteryPreset(id)}
                  >
                    {getLotteryPresetLabel(ui, id)}
                  </button>
                ))}
              </div>
            </div>

            <div className="pair">
              <label>
                {ui.lotteryMainCountLabel}
                <input
                  type="number"
                  min={1}
                  max={12}
                  step={1}
                  value={mainCountInput}
                  disabled={lotteryPreset !== 'custom'}
                  onChange={(e) => setMainCountInput(e.target.value)}
                />
              </label>
              <label>
                {ui.lotteryMainMaxLabel}
                <input
                  type="number"
                  min={1}
                  max={99}
                  step={1}
                  value={mainMaxInput}
                  disabled={lotteryPreset !== 'custom'}
                  onChange={(e) => setMainMaxInput(e.target.value)}
                />
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.lotteryBonusCountLabel}
                <input
                  type="number"
                  min={0}
                  max={4}
                  step={1}
                  value={bonusCountInput}
                  disabled={lotteryPreset !== 'custom'}
                  onChange={(e) => setBonusCountInput(e.target.value)}
                />
              </label>
              <label>
                {ui.lotteryBonusMaxLabel}
                <input
                  type="number"
                  min={0}
                  max={99}
                  step={1}
                  value={bonusMaxInput}
                  disabled={lotteryPreset !== 'custom' || currentLotteryConfig.bonusCount === 0}
                  onChange={(e) => setBonusMaxInput(e.target.value)}
                />
              </label>
            </div>

            <label>
              {ui.lotteryLinesLabel}
              <input
                type="number"
                min={MIN_LOTTERY_LINES}
                max={MAX_LOTTERY_LINES}
                step={1}
                value={lineCountInput}
                onChange={(e) => setLineCountInput(e.target.value)}
              />
            </label>

            {lotteryValidationErr && (
              <p role="alert">{getLotteryErrorText(ui, lotteryValidationErr)}</p>
            )}

            <div className="actions">
              <button
                type="button"
                className="btn primary"
                disabled={lotteryValidationErr !== null}
                onClick={handleGenerateLottery}
              >
                <IconSparkles size={18} aria-hidden />
                {ui.lotteryGenerateButton}
              </button>
              <Copy common={common} text={lotteryCopyText}>
                {ui.lotteryCopyButton}
              </Copy>
              <button
                type="button"
                className="btn"
                disabled={lotteryResult === null}
                onClick={() => setLotteryResult(null)}
              >
                <IconRestore size={18} aria-hidden />
                {ui.lotteryClearButton}
              </button>
            </div>

            <p className="meta">{ui.lotteryDisclaimer}</p>
          </div>

          <div className="stack panel" aria-live="polite">
            <h3>{ui.lotteryResultsHeading}</h3>

            {lotteryResult && lotteryResult.ok ? (
              <div className="stack">
                <div style={metricCardStyle}>
                  <p className="stat" dir="ltr">
                    {fillTemplate(ui.lotteryOddsSummary, {
                      odds: formatNumber(lang, lotteryResult.fullOdds),
                    })}
                  </p>
                  <p className="meta" dir="ltr">
                    {fillTemplate(ui.lotteryMainOddsNote, {
                      odds: formatNumber(lang, lotteryResult.mainOdds),
                    })}
                  </p>
                </div>

                {lotteryResult.lines.map((line) => (
                  <div key={line.index} style={lineCardStyle}>
                    <span className="meta">
                      {fillTemplate(ui.lotteryLineLabel, { num: String(line.index) })}
                    </span>
                    <div style={ballRowStyle} dir="ltr">
                      {line.main.map((num) => (
                        <span key={`m-${line.index}-${num}`} style={mainBallStyle}>
                          {String(num).padStart(2, '0')}
                        </span>
                      ))}
                      {line.bonus.length > 0 && (
                        <>
                          <span className="meta" aria-hidden>
                            +
                          </span>
                          {line.bonus.map((num) => (
                            <span
                              key={`b-${line.index}-${num}`}
                              style={bonusBallStyle(activeBonusColor)}
                              aria-label={`${ui.lotteryBonusBadge} ${num}`}
                            >
                              {String(num).padStart(2, '0')}
                            </span>
                          ))}
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="meta">{ui.lotteryEmpty}</p>
            )}
          </div>
        </div>
      )}

      {mode === 'raffle' && (
        <div className="split" role="tabpanel">
          <div className="stack">
            <h2>{ui.raffleHeading}</h2>

            <div className="stack">
              <span className="meta">{ui.rafflePresetLabel}</span>
              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setRaffleText(ui.rafflePresetExampleText);
                    setRaffleWinnersInput('2');
                    setRaffleResult(null);
                  }}
                >
                  {ui.rafflePresetExample}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setRaffleText(ui.rafflePresetTeamText);
                    setRaffleWinnersInput('3');
                    setRaffleResult(null);
                  }}
                >
                  {ui.rafflePresetTeam}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setRaffleText(ui.rafflePresetGiveawayText);
                    setRaffleWinnersInput('3');
                    setRaffleResult(null);
                  }}
                >
                  {ui.rafflePresetGiveaway}
                </button>
              </div>
            </div>

            <label>
              {ui.raffleEntriesLabel}
              <textarea
                rows={7}
                value={raffleText}
                placeholder={ui.raffleEntriesPlaceholder}
                spellCheck={false}
                onChange={(e) => {
                  setRaffleText(e.target.value);
                  setRaffleResult(null);
                }}
              />
            </label>
            <p className="meta">{ui.raffleEntriesHint}</p>

            {parsedRaffle.ok && (
              <p className="meta" dir="ltr">
                {fillTemplate(ui.rafflePoolSummary, {
                  count: formatNumber(lang, parsedRaffle.entries.length),
                  weight: formatNumber(lang, parsedRaffle.totalWeight, { maximumFractionDigits: 2 }),
                  tickets: formatNumber(lang, parsedRaffle.totalTickets),
                })}
              </p>
            )}

            <div className="pair">
              <label>
                {ui.raffleWinnersLabel}
                <input
                  type="number"
                  min={MIN_RAFFLE_WINNERS}
                  max={MAX_RAFFLE_WINNERS}
                  step={1}
                  value={raffleWinnersInput}
                  onChange={(e) => setRaffleWinnersInput(e.target.value)}
                />
              </label>

              <label>
                {ui.raffleModeLabel}
                <select
                  value={withoutReplacement ? 'without' : 'with'}
                  onChange={(e) => setWithoutReplacement(e.target.value === 'without')}
                >
                  <option value="without">{ui.raffleWithoutReplacement}</option>
                  <option value="with">{ui.raffleWithReplacement}</option>
                </select>
              </label>
            </div>

            {raffleInputError && <p role="alert">{raffleInputError}</p>}

            <div className="actions">
              <button
                type="button"
                className="btn primary"
                disabled={raffleInputError !== ''}
                onClick={handleDrawRaffle}
              >
                <IconArrowsExchange size={18} aria-hidden />
                {ui.raffleDrawButton}
              </button>
              <button
                type="button"
                className="btn"
                disabled={raffleResult === null}
                onClick={() => setRaffleResult(null)}
              >
                <IconRestore size={18} aria-hidden />
                {ui.raffleClearButton}
              </button>
            </div>

            {parsedRaffle.ok && (
              <div className="stack">
                <h3>{ui.raffleOddsHeading}</h3>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.raffleColEntrant}</th>
                        <th>{ui.raffleColWeight}</th>
                        <th>{ui.raffleColChance}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {raffleInitialOdds.map((entry) => (
                        <tr key={entry.id}>
                          <td>{entry.label}</td>
                          <td dir="ltr">
                            {formatNumber(lang, entry.weight, { maximumFractionDigits: 2 })}
                          </td>
                          <td dir="ltr">{formatPrecisePercent(lang, entry.probability)}</td>
                        </tr>
                      ))}
                      <tr>
                        <td>
                          <strong>{ui.raffleOddsTotalLabel}</strong>
                        </td>
                        <td dir="ltr">
                          <strong>
                            {formatNumber(lang, parsedRaffle.totalWeight, {
                              maximumFractionDigits: 2,
                            })}
                          </strong>
                        </td>
                        <td dir="ltr">
                          <strong>{formatPercent(lang, 1)}</strong>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          <div className="stack panel" aria-live="polite">
            <h3>{ui.raffleResultsHeading}</h3>

            {raffleResult && raffleResult.ok ? (
              <div className="stack">
                <div style={podiumGridStyle}>
                  {raffleResult.winners.map((winner) => (
                    <div key={`${winner.rank}-${winner.entry.id}`} style={podiumCardStyle(winner.rank)}>
                      <span style={rankBadgeStyle(winner.rank)}>
                        {fillTemplate(ui.raffleRankLabel, { rank: String(winner.rank) })}
                      </span>
                      <span className="stat">{winner.entry.label}</span>
                      <span className="meta" dir="ltr">
                        {fillTemplate(ui.raffleWinnerMeta, {
                          initial: formatPrecisePercent(lang, winner.initialProbability),
                          atDraw: formatPrecisePercent(lang, winner.drawProbability),
                        })}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="stack">
                  <h4>
                    {fillTemplate(ui.raffleRemainingHeading, {
                      count: formatNumber(lang, raffleResult.remaining.length),
                    })}
                  </h4>
                  {!raffleResult.withoutReplacement && (
                    <p className="meta">{ui.raffleRemainingWithRepNote}</p>
                  )}
                  {raffleResult.remaining.length > 0 ? (
                    <div style={tallyStripStyle}>
                      {raffleResult.remaining.map((entry) => (
                        <span key={entry.id} style={poolChipStyle}>
                          {entry.label}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="meta">{ui.raffleRemainingEmpty}</p>
                  )}
                </div>

                <div className="stack">
                  <div className="row">
                    <h4>{ui.raffleAuditHeading}</h4>
                    <Copy common={common} text={raffleAuditText}>
                      {ui.raffleCopyAudit}
                    </Copy>
                  </div>
                  <pre className="output" dir="ltr" style={preAuditStyle}>
                    {raffleAuditText}
                  </pre>
                </div>
              </div>
            ) : (
              <p className="meta">{ui.raffleEmpty}</p>
            )}
          </div>
        </div>
      )}

      <div style={transparencyBoxStyle} role="note">
        <div className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
          <IconShieldCheck size={18} aria-hidden />
          <strong>{ui.methodHeading}</strong>
        </div>
        <p className="meta">{ui.methodSummary}</p>
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
          <span className="meta" dir="ltr">
            <IconInfoCircle size={15} aria-hidden style={{ verticalAlign: 'text-bottom', marginInlineEnd: '0.3rem' }} />
            {fillTemplate(ui.methodCutoffNote, {
              range: formatNumber(lang, powerballSampleStats.range),
              limit: formatNumber(lang, powerballSampleStats.limit),
              discarded: formatNumber(lang, powerballSampleStats.discardedValues),
            })}
          </span>
          <span className="meta" dir="ltr">
            {fillTemplate(ui.methodRejectedBadge, {
              count: formatNumber(lang, sessionRejectedTotal),
            })}
          </span>
        </div>
      </div>
    </div>
  );
}
