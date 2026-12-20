import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  IconArrowBackUp,
  IconArrowsShuffle,
  IconRestore,
  IconRotateClockwise2,
  IconTrash,
  IconVolume,
  IconVolumeOff,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  HASH_PREFIX,
  MAX_FULL_ROTATIONS,
  MIN_ENTRIES,
  MIN_FULL_ROTATIONS,
  PRESET_IDS,
  WHEEL_CENTER,
  WHEEL_RADIUS,
  WHEEL_VIEWBOX_SIZE,
  buildSlices,
  computeSpinPlan,
  cryptoUnitFloat,
  decodeWheelState,
  easeOutCubic,
  encodeWheelState,
  formatEntriesText,
  formatProbability,
  getSliceIndexAtRotation,
  parseEntries,
  roundWeight,
  shuffleEntries,
  type ParseEntriesResult,
  type PresetId,
  type WheelEntry,
} from './wheel';

const SPIN_DURATION_MS = 4200;
const MAX_HISTORY = 30;
const HUB_RADIUS = 38;

type SpinHistoryItem = {
  id: number;
  spinNumber: number;
  entryId: string;
  label: string;
  weight: number;
  chanceText: string;
  color: string;
  removed: boolean;
};

type RemovedRecord = {
  entryId: string;
  historyId: number | null;
};

const stageStyle: CSSProperties = {
  position: 'relative',
  width: '100%',
  maxWidth: '380px',
  aspectRatio: '1 / 1',
  margin: '0 auto',
};

const svgStyle: CSSProperties = {
  width: '100%',
  height: '100%',
  display: 'block',
  overflow: 'visible',
};

const centerButtonStyle: CSSProperties = {
  position: 'absolute',
  top: '50%',
  left: '50%',
  transform: 'translate(-50%, -50%)',
  width: '74px',
  height: '74px',
  borderRadius: '999px',
  border: '3px solid #ffffff',
  background: 'var(--accent, #2563eb)',
  color: '#ffffff',
  fontWeight: 800,
  fontSize: '0.85rem',
  lineHeight: 1.1,
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  textAlign: 'center',
  padding: '0.25rem',
  boxShadow: '0 4px 14px rgba(15, 23, 42, 0.28)',
};

const centerButtonDisabledStyle: CSSProperties = {
  ...centerButtonStyle,
  opacity: 0.65,
  cursor: 'not-allowed',
};

const winnerBoxStyle: CSSProperties = {
  padding: '0.85rem 1rem',
  borderRadius: '0.65rem',
  border: '1px solid var(--line, #cbd5e1)',
  background: 'var(--bg, transparent)',
  overflowWrap: 'anywhere',
};

const swatchStyle = (color: string): CSSProperties => ({
  display: 'inline-block',
  width: '0.85rem',
  height: '0.85rem',
  borderRadius: '999px',
  background: color,
  border: '1px solid rgba(15, 23, 42, 0.2)',
  flexShrink: 0,
  verticalAlign: 'middle',
});

const toggleRowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.55rem',
  cursor: 'pointer',
};

const checkboxStyle: CSSProperties = {
  width: '1.1rem',
  height: '1.1rem',
  flexShrink: 0,
  margin: 0,
};

function fillTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
}

function getPresetLabel(ui: AppProps['ui'], presetId: PresetId): string {
  switch (presetId) {
    case 'food':
      return ui.presetFood;
    case 'movie':
      return ui.presetMovie;
    case 'icebreaker':
      return ui.presetIcebreaker;
    case 'yesno':
      return ui.presetYesNo;
    case 'break':
      return ui.presetBreak;
  }
}

function getPresetEntries(ui: AppProps['ui'], presetId: PresetId): string {
  switch (presetId) {
    case 'food':
      return ui.presetFoodEntries;
    case 'movie':
      return ui.presetMovieEntries;
    case 'icebreaker':
      return ui.presetIcebreakerEntries;
    case 'yesno':
      return ui.presetYesNoEntries;
    case 'break':
      return ui.presetBreakEntries;
  }
}

function getValidationError(
  ui: AppProps['ui'],
  parsed: Extract<ParseEntriesResult, { ok: false }>,
): string {
  switch (parsed.error) {
    case 'empty':
      return ui.errorEmpty;
    case 'tooFew':
      return ui.errorTooFew;
    case 'tooMany':
      return ui.errorTooMany;
    case 'invalidWeight':
      return fillTemplate(ui.errorInvalidWeight, {
        line: String(parsed.line ?? ''),
        value: parsed.value ?? '',
      });
    case 'labelTooLong':
      return fillTemplate(ui.errorLabelTooLong, {
        line: String(parsed.line ?? ''),
      });
  }
}

function getSliceFontSize(sliceCount: number, sweepAngle: number): number {
  if (sliceCount >= 32 || sweepAngle < 12) return 8.5;
  if (sliceCount >= 20 || sweepAngle < 18) return 10;
  if (sliceCount >= 12 || sweepAngle < 28) return 11.5;
  return 13;
}

export default function App({ ui, common }: AppProps) {
  const [rawText, setRawText] = useState<string>(() => ui.presetFoodEntries);
  const [removeAfterSpin, setRemoveAfterSpin] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [eliminatedIds, setEliminatedIds] = useState<string[]>([]);
  const [removedStack, setRemovedStack] = useState<RemovedRecord[]>([]);
  const [rotation, setRotation] = useState<number>(0);
  const [pointerFlick, setPointerFlick] = useState<number>(0);
  const [isSpinning, setIsSpinning] = useState<boolean>(false);
  const [latestWinner, setLatestWinner] = useState<SpinHistoryItem | null>(null);
  const [history, setHistory] = useState<SpinHistoryItem[]>([]);
  const [invalidHash, setInvalidHash] = useState<boolean>(false);

  const hydratedRef = useRef<boolean>(false);
  const rotationRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const flickTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const spinCounterRef = useRef<number>(0);
  const historyIdRef = useRef<number>(1);

  const parsedResult = useMemo(() => parseEntries(rawText, MIN_ENTRIES), [rawText]);
  const allEntries: WheelEntry[] = useMemo(
    () => (parsedResult.ok ? parsedResult.entries : []),
    [parsedResult],
  );

  const activeEntries = useMemo(() => {
    if (!parsedResult.ok) return [];
    if (eliminatedIds.length === 0) return parsedResult.entries;
    const removedSet = new Set(eliminatedIds);
    return parsedResult.entries.filter((entry) => !removedSet.has(entry.id));
  }, [parsedResult, eliminatedIds]);

  const activeSlices = useMemo(() => buildSlices(activeEntries), [activeEntries]);
  const totalActiveWeight = useMemo(
    () => roundWeight(activeEntries.reduce((sum, entry) => sum + entry.weight, 0)),
    [activeEntries],
  );

  const shareHashPayload = useMemo(() => {
    if (!parsedResult.ok) return '';
    return encodeWheelState(parsedResult.entries, removeAfterSpin) ?? '';
  }, [parsedResult, removeAfterSpin]);

  const canSpin = !isSpinning && activeSlices.length >= MIN_ENTRIES;
  const latestWinnerIsActive =
    latestWinner !== null && activeEntries.some((entry) => entry.id === latestWinner.entryId);

  const validationError = !parsedResult.ok ? getValidationError(ui, parsedResult) : '';

  const copyWinnerText = latestWinner
    ? fillTemplate(ui.copyWinnerSummary, {
        winner: latestWinner.label,
        chance: latestWinner.chanceText,
        weight: String(roundWeight(latestWinner.weight)),
        num: String(latestWinner.spinNumber),
      })
    : '';

  // Read optional #wheel= state once on mount (pure client-side, zero persistence APIs).
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const rawHash = window.location.hash;
    if (rawHash && rawHash.includes(HASH_PREFIX)) {
      const decoded = decodeWheelState(rawHash);
      if (decoded) {
        setRawText(decoded.entries.join('\n'));
        setRemoveAfterSpin(decoded.removeAfterSpin);
        setInvalidHash(false);
      } else {
        setInvalidHash(true);
      }
    }
    hydratedRef.current = true;
  }, []);

  // Keep the URL hash synchronized as the user edits valid wheel state.
  useEffect(() => {
    if (!hydratedRef.current || typeof window === 'undefined') return;
    if (!shareHashPayload) return;
    const targetHash = `#${shareHashPayload}`;
    if (window.location.hash !== targetHash) {
      window.history.replaceState(null, '', targetHash);
    }
  }, [shareHashPayload]);

  // Clean up animation frame, flick timer, and AudioContext on unmount.
  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
      if (flickTimeoutRef.current !== null) {
        clearTimeout(flickTimeoutRef.current);
      }
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  const ensureAudioContext = (): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    try {
      if (!audioCtxRef.current) {
        const AudioCtor =
          window.AudioContext ||
          (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtor) return null;
        audioCtxRef.current = new AudioCtor();
      }
      if (audioCtxRef.current.state === 'suspended') {
        void audioCtxRef.current.resume().catch(() => {});
      }
      return audioCtxRef.current;
    } catch {
      return null;
    }
  };

  const playTick = () => {
    if (!soundEnabled) return;
    const ctx = ensureAudioContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = 'triangle';
      oscillator.frequency.setValueAtTime(1080, now);
      oscillator.frequency.exponentialRampToValueAtTime(320, now + 0.026);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.start(now);
      oscillator.stop(now + 0.032);
    } catch {
      // Ignore synthesis errors gracefully on restricted audio backends.
    }
  };

  const triggerPointerFlick = () => {
    setPointerFlick(-16);
    if (flickTimeoutRef.current !== null) {
      clearTimeout(flickTimeoutRef.current);
    }
    flickTimeoutRef.current = setTimeout(() => {
      setPointerFlick(0);
    }, 65);
  };

  const resetWheelModifiers = () => {
    setEliminatedIds([]);
    setRemovedStack([]);
    setLatestWinner(null);
    setInvalidHash(false);
  };

  const handleTextChange = (nextText: string) => {
    setRawText(nextText);
    setEliminatedIds([]);
    setRemovedStack([]);
    setLatestWinner(null);
    setInvalidHash(false);
  };

  const handleSelectPreset = (presetId: PresetId) => {
    if (isSpinning) return;
    const presetText = getPresetEntries(ui, presetId);
    setRawText(presetText);
    resetWheelModifiers();
    setRotation(0);
    rotationRef.current = 0;
  };

  const handleShuffle = () => {
    if (isSpinning || !parsedResult.ok) return;
    const shuffled = shuffleEntries(parsedResult.entries);
    setRawText(formatEntriesText(shuffled));
    setEliminatedIds([]);
    setRemovedStack([]);
    setLatestWinner(null);
  };

  const handleRestoreAll = () => {
    if (isSpinning) return;
    setEliminatedIds([]);
    setRemovedStack([]);
    setHistory((prev) => prev.map((item) => (item.removed ? { ...item, removed: false } : item)));
    setLatestWinner((prev) => (prev ? { ...prev, removed: false } : null));
  };

  const eliminateEntry = (entryId: string, historyId: number | null) => {
    setEliminatedIds((prev) => (prev.includes(entryId) ? prev : [...prev, entryId]));
    setRemovedStack((prev) => [...prev, { entryId, historyId }]);
    if (historyId !== null) {
      setHistory((prev) =>
        prev.map((item) => (item.id === historyId ? { ...item, removed: true } : item)),
      );
      setLatestWinner((prev) =>
        prev && prev.id === historyId ? { ...prev, removed: true } : prev,
      );
    }
  };

  const handleRemoveLatestWinner = () => {
    if (isSpinning || !latestWinner || !latestWinnerIsActive) return;
    eliminateEntry(latestWinner.entryId, latestWinner.id);
  };

  const handleUndoRemove = () => {
    if (isSpinning || removedStack.length === 0) return;
    const last = removedStack[removedStack.length - 1];
    setRemovedStack((prev) => prev.slice(0, -1));
    setEliminatedIds((prev) => prev.filter((id) => id !== last.entryId));
    if (last.historyId !== null) {
      setHistory((prev) =>
        prev.map((item) => (item.id === last.historyId ? { ...item, removed: false } : item)),
      );
      setLatestWinner((prev) =>
        prev && prev.id === last.historyId ? { ...prev, removed: false } : prev,
      );
    }
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (next) {
      ensureAudioContext();
    }
  };

  const handleSpin = () => {
    if (!canSpin) return;
    if (soundEnabled) {
      ensureAudioContext();
    }

    const turnRange = MAX_FULL_ROTATIONS - MIN_FULL_ROTATIONS;
    const randomTurns = MIN_FULL_ROTATIONS + Math.floor(cryptoUnitFloat() * (turnRange + 1));
    const plan = computeSpinPlan(activeSlices, rotationRef.current, {
      fullRotations: randomTurns,
    });
    if (!plan) return;

    setIsSpinning(true);
    setInvalidHash(false);

    const startTime = performance.now();
    let lastSliceIndex = getSliceIndexAtRotation(activeSlices, plan.startRotation);

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / SPIN_DURATION_MS, 1);
      const eased = easeOutCubic(progress);
      const currentDeg = plan.startRotation + plan.deltaRotation * eased;

      rotationRef.current = currentDeg;
      setRotation(currentDeg);

      const currentIndex = getSliceIndexAtRotation(activeSlices, currentDeg);
      if (currentIndex !== lastSliceIndex) {
        lastSliceIndex = currentIndex;
        triggerPointerFlick();
        playTick();
      }

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(step);
        return;
      }

      rafRef.current = null;
      rotationRef.current = plan.finalRotation;
      setRotation(plan.finalRotation);
      setPointerFlick(0);

      spinCounterRef.current += 1;
      const spinNumber = spinCounterRef.current;
      const historyId = historyIdRef.current;
      historyIdRef.current += 1;

      const entry: SpinHistoryItem = {
        id: historyId,
        spinNumber,
        entryId: plan.winner.id,
        label: plan.winner.label,
        weight: plan.winner.weight,
        chanceText: formatProbability(plan.winner.probability),
        color: plan.winner.color,
        removed: removeAfterSpin,
      };

      setLatestWinner(entry);
      setHistory((prev) => [entry, ...prev].slice(0, MAX_HISTORY));

      if (removeAfterSpin) {
        setEliminatedIds((prev) =>
          prev.includes(plan.winner.id) ? prev : [...prev, plan.winner.id],
        );
        setRemovedStack((prev) => [...prev, { entryId: plan.winner.id, historyId }]);
      }

      setIsSpinning(false);
    };

    rafRef.current = requestAnimationFrame(step);
  };

  const handleClearHistory = () => {
    setHistory([]);
    spinCounterRef.current = 0;
  };

  const wheelAria = fillTemplate(ui.wheelAriaLabel, {
    count: String(activeSlices.length),
  });

  const activeSummaryText = fillTemplate(ui.activeSummary, {
    count: String(activeEntries.length),
    weight: String(totalActiveWeight),
  });

  return (
    <div className="split">
      <div className="stack">
        <div className="stack">
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions" role="group" aria-label={ui.presetsLabel}>
            {PRESET_IDS.map((presetId) => (
              <button
                key={presetId}
                type="button"
                className="btn"
                disabled={isSpinning}
                onClick={() => handleSelectPreset(presetId)}
              >
                {getPresetLabel(ui, presetId)}
              </button>
            ))}
          </div>
        </div>

        <label>
          {ui.entriesLabel}
          <textarea
            rows={7}
            value={rawText}
            placeholder={ui.entriesPlaceholder}
            disabled={isSpinning}
            spellCheck={false}
            onChange={(e) => handleTextChange(e.target.value)}
          />
        </label>
        <p className="meta">{ui.entriesHint}</p>

        {validationError && <p role="alert">{validationError}</p>}
        {invalidHash && <p role="alert">{ui.invalidHashWarning}</p>}

        {parsedResult.ok && (
          <p className="meta" dir="ltr">
            {activeSummaryText}
          </p>
        )}

        <div className="stack">
          <label style={toggleRowStyle}>
            <input
              type="checkbox"
              style={checkboxStyle}
              checked={removeAfterSpin}
              disabled={isSpinning}
              onChange={(e) => setRemoveAfterSpin(e.target.checked)}
            />
            <span>{ui.removeAfterSpinLabel}</span>
          </label>

          <div className="actions">
            <button
              type="button"
              className="btn primary"
              disabled={!canSpin}
              onClick={handleSpin}
            >
              <IconRotateClockwise2 size={18} aria-hidden />
              {isSpinning ? ui.spinningButton : ui.spinButton}
            </button>
            <button
              type="button"
              className="btn"
              disabled={isSpinning || allEntries.length < MIN_ENTRIES}
              onClick={handleShuffle}
            >
              <IconArrowsShuffle size={18} aria-hidden />
              {ui.shuffleButton}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={soundEnabled}
              onClick={handleToggleSound}
            >
              {soundEnabled ? (
                <IconVolume size={18} aria-hidden />
              ) : (
                <IconVolumeOff size={18} aria-hidden />
              )}
              {soundEnabled ? ui.soundOn : ui.soundOff}
            </button>
          </div>

          {eliminatedIds.length > 0 && (
            <div className="stack">
              <p className="meta">
                {activeEntries.length <= 1
                  ? ui.lastRemainingNote
                  : fillTemplate(ui.eliminatedNote, {
                      count: String(eliminatedIds.length),
                    })}
              </p>
              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  disabled={isSpinning || removedStack.length === 0}
                  onClick={handleUndoRemove}
                >
                  <IconArrowBackUp size={18} aria-hidden />
                  {ui.undoRemoveButton}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={isSpinning}
                  onClick={handleRestoreAll}
                >
                  <IconRestore size={18} aria-hidden />
                  {fillTemplate(ui.restoreRemovedCount, {
                    count: String(eliminatedIds.length),
                  })}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="stack panel">
        <div style={stageStyle}>
          {activeSlices.length > 0 ? (
            <>
              <svg
                viewBox={`0 0 ${WHEEL_VIEWBOX_SIZE} ${WHEEL_VIEWBOX_SIZE}`}
                role="img"
                aria-label={wheelAria}
                style={svgStyle}
              >
                <circle
                  cx={WHEEL_CENTER}
                  cy={WHEEL_CENTER}
                  r={WHEEL_RADIUS + 8}
                  fill="#0f172a"
                  opacity="0.14"
                />
                <circle
                  cx={WHEEL_CENTER}
                  cy={WHEEL_CENTER}
                  r={WHEEL_RADIUS + 5}
                  fill="#ffffff"
                  stroke="#cbd5e1"
                  strokeWidth="2"
                />

                <g transform={`rotate(${rotation} ${WHEEL_CENTER} ${WHEEL_CENTER})`}>
                  {activeSlices.map((slice) => {
                    const isRightHalf = slice.midAngle < 180;
                    const labelRotation = isRightHalf
                      ? slice.midAngle - 90
                      : slice.midAngle + 90;
                    const labelX = isRightHalf
                      ? WHEEL_CENTER + WHEEL_RADIUS - 14
                      : WHEEL_CENTER - WHEEL_RADIUS + 14;
                    const anchor = isRightHalf ? 'end' : 'start';
                    const fontSize = getSliceFontSize(activeSlices.length, slice.sweepAngle);

                    return (
                      <g key={slice.id}>
                        <path
                          d={slice.path}
                          fill={slice.color}
                          stroke="#ffffff"
                          strokeWidth={activeSlices.length > 24 ? 1 : 2}
                        />
                        <text
                          x={labelX}
                          y={WHEEL_CENTER}
                          fill={slice.textColor}
                          fontSize={fontSize}
                          fontWeight="700"
                          textAnchor={anchor}
                          dominantBaseline="central"
                          transform={`rotate(${labelRotation} ${WHEEL_CENTER} ${WHEEL_CENTER})`}
                        >
                          {slice.displayLabel}
                        </text>
                      </g>
                    );
                  })}

                  <circle
                    cx={WHEEL_CENTER}
                    cy={WHEEL_CENTER}
                    r={HUB_RADIUS + 3}
                    fill="#ffffff"
                    opacity="0.95"
                  />
                </g>

                <g transform={`translate(${WHEEL_CENTER}, 16)`}>
                  <g
                    style={{
                      transform: `rotate(${pointerFlick}deg)`,
                      transformOrigin: '0px 0px',
                      transition: 'transform 65ms ease-out',
                    }}
                  >
                    <path
                      d="M -14 -8 L 14 -8 L 0 24 Z"
                      fill="#0f172a"
                      stroke="#ffffff"
                      strokeWidth="2.5"
                      strokeLinejoin="round"
                    />
                    <circle cx="0" cy="-2" r="4" fill="#ffffff" />
                  </g>
                </g>
              </svg>

              <button
                type="button"
                aria-label={isSpinning ? ui.spinningButton : ui.spinButton}
                disabled={!canSpin}
                onClick={handleSpin}
                style={canSpin ? centerButtonStyle : centerButtonDisabledStyle}
              >
                {ui.centerSpinLabel}
              </button>
            </>
          ) : (
            <div style={winnerBoxStyle}>
              <p className="meta">{ui.wheelEmpty}</p>
            </div>
          )}
        </div>

        <div className="stack">
          <h2>{ui.resultHeading}</h2>
          <div style={winnerBoxStyle} aria-live="polite">
            <p className="meta">{ui.winnerLabel}</p>
            {isSpinning ? (
              <p className="stat">{ui.spinningStatus}</p>
            ) : latestWinner ? (
              <div className="stack">
                <div className="row" style={{ justifyContent: 'flex-start', gap: '0.6rem' }}>
                  <span style={swatchStyle(latestWinner.color)} aria-hidden />
                  <span className="stat">{latestWinner.label}</span>
                </div>
                <p className="meta" dir="ltr">
                  {fillTemplate(ui.spinNumberLabel, {
                    num: String(latestWinner.spinNumber),
                  })}{' '}
                  ·{' '}
                  {fillTemplate(ui.winnerChanceLabel, {
                    chance: latestWinner.chanceText,
                  })}
                </p>
              </div>
            ) : (
              <p className="meta">{ui.readyToSpin}</p>
            )}
          </div>

          <div className="actions">
            <Copy common={common} text={shareHashPayload} link>
              {ui.copyShareLink}
            </Copy>
            <Copy common={common} text={copyWinnerText}>
              {ui.copyWinnerButton}
            </Copy>
            {latestWinner && latestWinnerIsActive && !isSpinning && (
              <button
                type="button"
                className="btn"
                onClick={handleRemoveLatestWinner}
              >
                <IconTrash size={18} aria-hidden />
                {ui.removeWinnerButton}
              </button>
            )}
          </div>
          <p className="meta">{ui.shareHashHint}</p>
        </div>

        {activeSlices.length > 0 && (
          <div className="stack">
            <h3>{ui.oddsHeading}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">{ui.oddsOptionCol}</th>
                    <th scope="col">{ui.oddsWeightCol}</th>
                    <th scope="col">{ui.oddsChanceCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {activeSlices.map((slice) => (
                    <tr key={slice.id}>
                      <td>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                          }}
                        >
                          <span style={swatchStyle(slice.color)} aria-hidden />
                          <span>{slice.label}</span>
                        </span>
                      </td>
                      <td>
                        <code className="output" dir="ltr">
                          {roundWeight(slice.weight)}
                        </code>
                      </td>
                      <td>
                        <strong dir="ltr">{formatProbability(slice.probability)}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="stack">
          <div className="row">
            <h3>{ui.historyHeading}</h3>
            {history.length > 0 && (
              <button type="button" className="btn" onClick={handleClearHistory}>
                {ui.historyClearButton}
              </button>
            )}
          </div>
          {history.length === 0 ? (
            <p className="meta">{ui.historyEmpty}</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">{ui.historySpinCol}</th>
                    <th scope="col">{ui.historyWinnerCol}</th>
                    <th scope="col">{ui.historyChanceCol}</th>
                    <th scope="col">{ui.historyStatusCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((item) => (
                    <tr key={item.id}>
                      <td dir="ltr">{item.spinNumber}</td>
                      <td>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                          }}
                        >
                          <span style={swatchStyle(item.color)} aria-hidden />
                          <span>{item.label}</span>
                        </span>
                      </td>
                      <td>
                        <code className="output" dir="ltr">
                          {item.chanceText}
                        </code>
                      </td>
                      <td>{item.removed ? ui.statusRemoved : ui.statusKept}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
