import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconActivity,
  IconAlertTriangle,
  IconCheck,
  IconInfoCircle,
  IconLock,
  IconLockOpen,
  IconRestore,
  IconShieldCheck,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  buildJsonReport,
  buildMarkdownReport,
  CHATTER_THRESHOLD_MS,
  classifyRollover,
  computeCoverage,
  createInitialSession,
  evaluateChords,
  GAMING_CHORDS,
  getChatterKeyMetrics,
  getKeyLabel,
  getKeyVisualState,
  isLayoutId,
  KEYBOARD_LAYOUTS,
  LAYOUT_IDS,
  MAX_CHATTER_THRESHOLD_MS,
  MAX_MODEL_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_SWITCH_LENGTH,
  MIN_CHATTER_THRESHOLD_MS,
  PREVENT_DEFAULT_CODES,
  processKeyEvent,
  releaseAllHeldKeys,
  type KeyVisualState,
  type LayoutId,
  type ReportLabels,
  type RolloverClass,
  type SessionState,
} from './keyboard';

type ReportFormat = 'markdown' | 'json';

const LAYOUT_LABEL_KEYS: Readonly<Record<LayoutId, string>> = {
  'ansi-104': 'layoutAnsi104',
  'tkl-87': 'layoutTkl87',
  'compact-61': 'layoutCompact61',
};

const LAYOUT_MIN_WIDTH_PX: Readonly<Record<LayoutId, number>> = {
  'ansi-104': 920,
  'tkl-87': 740,
  'compact-61': 580,
};

const ROLLOVER_CLASS_KEYS: Readonly<Record<RolloverClass, string>> = {
  none: 'classNone',
  '2kro': 'class2kro',
  '6kro': 'class6kro',
  nkro: 'classNkro',
};

const ROLLOVER_NOTE_KEYS: Readonly<Record<RolloverClass, string>> = {
  none: 'classNoteNone',
  '2kro': 'classNote2kro',
  '6kro': 'classNote6kro',
  nkro: 'classNoteNkro',
};

const VISUAL_STATE_KEYS: Readonly<Record<KeyVisualState, string>> = {
  untested: 'stateUntested',
  held: 'stateHeld',
  tested: 'stateTested',
  chatter: 'stateChatter',
};

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return target.isContentEditable;
}

function getLayoutLabel(
  layoutId: LayoutId,
  ui: Record<string, string>,
  _lang: AppProps['lang'],
): string {
  return ui[LAYOUT_LABEL_KEYS[layoutId]] ?? layoutId;
}

function formatMs(value: number | null, unit: string, fallback: string): string {
  if (value === null || !Number.isFinite(value)) return fallback;
  return `${value} ${unit}`;
}

export default function App({ lang, ui, common }: AppProps) {
  const [layoutId, setLayoutId] = useState<LayoutId>('ansi-104');
  const [preventDefaultEnabled, setPreventDefaultEnabled] = useState<boolean>(true);
  const [chatterThresholdMs, setChatterThresholdMs] = useState<number>(CHATTER_THRESHOLD_MS);
  const [session, setSession] = useState<SessionState>(() => createInitialSession());
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [inputFocused, setInputFocused] = useState<boolean>(false);

  const [modelName, setModelName] = useState<string>('');
  const [switchType, setSwitchType] = useState<string>('');
  const [inspectionNote, setInspectionNote] = useState<string>('');
  const [reportFormat, setReportFormat] = useState<ReportFormat>('markdown');
  const [reportDateIso, setReportDateIso] = useState<string>('2026-01-01');

  const thresholdRef = useRef<number>(chatterThresholdMs);
  const preventRef = useRef<boolean>(preventDefaultEnabled);

  useEffect(() => {
    thresholdRef.current = chatterThresholdMs;
  }, [chatterThresholdMs]);

  useEffect(() => {
    preventRef.current = preventDefaultEnabled;
  }, [preventDefaultEnabled]);

  useEffect(() => {
    setReportDateIso(new Date().toISOString().slice(0, 10));
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isEditableElement(event.target)) {
        setInputFocused(true);
        return;
      }
      setInputFocused(false);

      if (preventRef.current && PREVENT_DEFAULT_CODES.has(event.code)) {
        event.preventDefault();
      }

      setSession((prev) =>
        processKeyEvent(
          prev,
          {
            type: 'down',
            code: event.code,
            key: event.key,
            timestampMs: event.timeStamp,
            repeat: event.repeat,
            location: event.location,
          },
          thresholdRef.current,
        ),
      );
      setSelectedCode(null);
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (isEditableElement(event.target)) {
        return;
      }

      if (preventRef.current && PREVENT_DEFAULT_CODES.has(event.code)) {
        event.preventDefault();
      }

      setSession((prev) =>
        processKeyEvent(
          prev,
          {
            type: 'up',
            code: event.code,
            key: event.key,
            timestampMs: event.timeStamp,
            repeat: event.repeat,
            location: event.location,
          },
          thresholdRef.current,
        ),
      );
    };

    const handleBlur = () => {
      setSession((prev) => releaseAllHeldKeys(prev));
    };

    const handleFocusIn = (event: FocusEvent) => {
      setInputFocused(isEditableElement(event.target));
    };

    const handleFocusOut = (event: FocusEvent) => {
      if (isEditableElement(event.target)) {
        setInputFocused(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp, { passive: false });
    window.addEventListener('blur', handleBlur);
    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
    };
  }, []);

  const handleReset = useCallback(() => {
    setSession(createInitialSession());
    setSelectedCode(null);
  }, []);

  const handleClearLog = useCallback(() => {
    setSession((prev) => ({
      ...prev,
      eventLog: [],
    }));
  }, []);

  const layout = KEYBOARD_LAYOUTS[layoutId];
  const heldSet = useMemo(() => new Set<string>(session.heldCodes), [session.heldCodes]);
  const testedSet = useMemo(() => new Set<string>(session.testedCodes), [session.testedCodes]);
  const chatterSet = useMemo(() => new Set<string>(session.chatterCodes), [session.chatterCodes]);

  const coverage = useMemo(
    () => computeCoverage(layout, testedSet),
    [layout, testedSet],
  );
  const rolloverClass = classifyRollover(session.peakRollover);
  const chordStatuses = useMemo(() => evaluateChords(session), [session]);
  const chatterKeys = useMemo(() => getChatterKeyMetrics(session), [session]);

  const inspectedCode = selectedCode ?? session.lastEvent?.code ?? null;
  const inspectedMetric = inspectedCode ? session.metricsByCode[inspectedCode] ?? null : null;
  const inspectedState: KeyVisualState = inspectedCode
    ? getKeyVisualState(inspectedCode, heldSet, testedSet, chatterSet)
    : 'untested';
  const inspectedEvent =
    inspectedCode && session.lastEvent?.code === inspectedCode ? session.lastEvent : null;

  const reportLabels: ReportLabels = useMemo(() => {
    const chordNames: Record<string, string> = {};
    for (const chord of GAMING_CHORDS) {
      chordNames[chord.id] = ui[chord.nameKey] ?? chord.id;
    }
    return {
      title: ui.reportTitle,
      dateLabel: ui.reportDateLabel,
      layoutLabel: ui.reportLayoutLabel,
      layoutName: getLayoutLabel(layoutId, ui, lang),
      modelLabel: ui.reportModelLabel,
      switchLabel: ui.reportSwitchLabel,
      noteLabel: ui.reportNoteLabel,
      unspecified: ui.reportUnspecified,
      preventDefaultLabel: ui.reportPreventDefaultLabel,
      enabled: ui.reportEnabled,
      disabled: ui.reportDisabled,
      thresholdLabel: ui.reportThresholdLabel,
      summaryHeading: ui.reportSummaryHeading,
      peakRolloverLabel: ui.reportPeakRolloverLabel,
      peakNonModLabel: ui.reportPeakNonModLabel,
      rolloverClassLabel: ui.reportRolloverClassLabel,
      rolloverClassText: ui[ROLLOVER_CLASS_KEYS[rolloverClass]] ?? rolloverClass,
      coverageLabel: ui.reportCoverageLabel,
      totalPressesLabel: ui.reportTotalPressesLabel,
      chatterCountLabel: ui.reportChatterCountLabel,
      chatterHeading: ui.reportChatterHeading,
      noChatterLine: ui.reportNoChatterLine,
      chatterColCode: ui.reportChatterColCode,
      chatterColKey: ui.reportChatterColKey,
      chatterColMinGap: ui.reportChatterColMinGap,
      chatterColHits: ui.reportChatterColHits,
      chordsHeading: ui.reportChordsHeading,
      chordColName: ui.reportChordColName,
      chordColCombo: ui.reportChordColCombo,
      chordColPeak: ui.reportChordColPeak,
      chordColStatus: ui.reportChordColStatus,
      chordPass: ui.chordStatusPass,
      chordIncomplete: ui.reportChordIncomplete,
      chordNames,
      untestedHeading: ui.reportUntestedHeading,
      allTestedLine: ui.reportAllTestedLine,
      footerNote: ui.reportFooterNote,
    };
  }, [lang, layoutId, rolloverClass, ui]);

  const reportText = useMemo(() => {
    const meta = {
      model: modelName,
      switchType,
      note: inspectionNote,
      isoDate: reportDateIso,
      preventDefaultEnabled,
      chatterThresholdMs,
    };
    return reportFormat === 'json'
      ? buildJsonReport(session, layout, meta, reportLabels)
      : buildMarkdownReport(session, layout, meta, reportLabels);
  }, [
    chatterThresholdMs,
    inspectionNote,
    layout,
    modelName,
    preventDefaultEnabled,
    reportDateIso,
    reportFormat,
    reportLabels,
    session,
    switchType,
  ]);

  const reportFileName =
    reportFormat === 'json' ? `${ui.reportFileStem}.json` : `${ui.reportFileStem}.md`;
  const reportMime = reportFormat === 'json' ? 'application/json' : 'text/markdown';

  const classColor =
    rolloverClass === 'nkro'
      ? '#15803d'
      : rolloverClass === '6kro'
        ? '#2563eb'
        : rolloverClass === '2kro'
          ? '#b45309'
          : 'inherit';

  return (
    <div className="stack">
      {/* Controls & Mode Bar */}
      <div className="panel stack">
        <div
          className="row"
          style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta">{ui.layoutLabel}</span>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
              {LAYOUT_IDS.map((id) => {
                const active = id === layoutId;
                return (
                  <button
                    key={id}
                    type="button"
                    className={active ? 'btn primary' : 'btn'}
                    aria-pressed={active}
                    onClick={() => {
                      if (isLayoutId(id)) setLayoutId(id);
                    }}
                  >
                    {getLayoutLabel(id, ui, lang)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}>
            <button
              type="button"
              className={preventDefaultEnabled ? 'btn primary' : 'btn'}
              aria-pressed={preventDefaultEnabled}
              onClick={() => setPreventDefaultEnabled((v) => !v)}
            >
              {preventDefaultEnabled ? <IconLock size={16} aria-hidden /> : <IconLockOpen size={16} aria-hidden />}
              {preventDefaultEnabled ? ui.preventDefaultOn : ui.preventDefaultOff}
            </button>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRestore size={16} aria-hidden />
              {ui.resetTest}
            </button>
          </div>
        </div>

        <div
          className="pair"
          style={{ alignItems: 'end', gap: '1rem' }}
        >
          <Range
            label={ui.thresholdLabel}
            value={chatterThresholdMs}
            min={MIN_CHATTER_THRESHOLD_MS}
            max={MAX_CHATTER_THRESHOLD_MS}
            step={1}
            unit={` ${ui.msUnit}`}
            onChange={setChatterThresholdMs}
          />
          <div className="stack" style={{ gap: '0.25rem' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                fontSize: '0.88rem',
                fontWeight: 600,
                color: inputFocused ? '#b45309' : '#15803d',
              }}
              aria-live="polite"
            >
              <IconActivity size={16} aria-hidden />
              {inputFocused ? ui.listeningPaused : ui.listeningActive}
            </span>
            <span className="meta">{ui.preventDefaultHint}</span>
          </div>
        </div>
      </div>

      {/* Live Telemetry Summary */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(9.5rem, 1fr))',
          gap: '0.65rem',
        }}
        aria-live="polite"
      >
        <div className="panel stat" style={{ padding: '0.85rem' }}>
          <span className="meta">{ui.statCurrent}</span>
          <strong dir="ltr">{session.heldCodes.length}</strong>
        </div>
        <div className="panel stat" style={{ padding: '0.85rem' }}>
          <span className="meta">{ui.statPeak}</span>
          <strong dir="ltr">{session.peakRollover}</strong>
        </div>
        <div className="panel stat" style={{ padding: '0.85rem' }}>
          <span className="meta">{ui.statClass}</span>
          <strong style={{ color: classColor }}>{ui[ROLLOVER_CLASS_KEYS[rolloverClass]]}</strong>
          <span className="meta" style={{ fontSize: '0.75rem' }}>
            {ui[ROLLOVER_NOTE_KEYS[rolloverClass]]}
          </span>
        </div>
        <div className="panel stat" style={{ padding: '0.85rem' }}>
          <span className="meta">{ui.statCoverage}</span>
          <strong dir="ltr">
            {coverage.tested} / {coverage.total}
          </strong>
          <div
            aria-hidden="true"
            style={{
              width: '100%',
              height: '0.4rem',
              borderRadius: '999px',
              background: 'rgba(127,127,127,0.2)',
              overflow: 'hidden',
              marginTop: '0.2rem',
            }}
          >
            <div
              style={{
                width: `${coverage.percent}%`,
                height: '100%',
                background: coverage.percent === 100 ? '#16a34a' : '#2563eb',
                transition: 'width 120ms ease',
              }}
            />
          </div>
          <span className="meta" dir="ltr" style={{ fontSize: '0.75rem' }}>
            {coverage.percent}%
          </span>
        </div>
        <div className="panel stat" style={{ padding: '0.85rem' }}>
          <span className="meta">{ui.statNonMod}</span>
          <strong dir="ltr">{session.peakNonModifierRollover}</strong>
        </div>
        <div className="panel stat" style={{ padding: '0.85rem' }}>
          <span className="meta">{ui.statPresses}</span>
          <strong dir="ltr">{session.totalPresses}</strong>
        </div>
        <div
          className="panel stat"
          style={{
            padding: '0.85rem',
            borderColor: session.totalChatterEvents > 0 ? '#d97706' : undefined,
          }}
        >
          <span className="meta">{ui.statChatter}</span>
          <strong
            dir="ltr"
            style={{ color: session.totalChatterEvents > 0 ? '#b45309' : undefined }}
          >
            {session.totalChatterEvents}
          </strong>
        </div>
      </div>

      {/* Chatter Alert Banner */}
      {chatterKeys.length > 0 && (
        <div
          role="alert"
          className="panel"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            borderColor: '#d97706',
            background: 'rgba(217, 119, 6, 0.1)',
            color: 'inherit',
          }}
        >
          <IconAlertTriangle size={20} style={{ color: '#d97706', flexShrink: 0 }} aria-hidden />
          <span>
            <strong>
              {ui.chatterAlertBanner} {chatterKeys.length}
            </strong>{' '}
            {ui.chatterAlertSuffix}
          </span>
        </div>
      )}

      {/* Interactive Mechanical Keyboard Matrix */}
      <div className="panel stack">
        <div
          className="row"
          style={{ flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <div className="stack" style={{ gap: '0.15rem' }}>
            <h2 style={{ margin: 0 }}>{ui.matrixHeading}</h2>
            <span className="meta">{ui.matrixHint}</span>
          </div>

          <div
            className="row"
            style={{ flexWrap: 'wrap', gap: '0.75rem', fontSize: '0.82rem', alignItems: 'center' }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span
                aria-hidden="true"
                style={{
                  width: '0.85rem',
                  height: '0.85rem',
                  borderRadius: '0.2rem',
                  border: '1px solid rgba(127,127,127,0.45)',
                  background: 'transparent',
                }}
              />
              {ui.legendUntested}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span
                aria-hidden="true"
                style={{
                  width: '0.85rem',
                  height: '0.85rem',
                  borderRadius: '0.2rem',
                  background: '#2563eb',
                }}
              />
              {ui.legendHeld}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span
                aria-hidden="true"
                style={{
                  width: '0.85rem',
                  height: '0.85rem',
                  borderRadius: '0.2rem',
                  background: 'rgba(22, 163, 74, 0.22)',
                  border: '1px solid #16a34a',
                }}
              />
              {ui.legendTested}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span
                aria-hidden="true"
                style={{
                  width: '0.85rem',
                  height: '0.85rem',
                  borderRadius: '0.2rem',
                  background: 'rgba(217, 119, 6, 0.24)',
                  border: '1px solid #d97706',
                }}
              />
              {ui.legendChatter}
            </span>
          </div>
        </div>

        <div
          style={{
            overflowX: 'auto',
            WebkitOverflowScrolling: 'touch',
            paddingBottom: '0.35rem',
          }}
        >
          <div
            dir="ltr"
            role="group"
            aria-label={ui.matrixAriaLabel}
            style={{
              position: 'relative',
              width: '100%',
              minWidth: `${LAYOUT_MIN_WIDTH_PX[layoutId]}px`,
              aspectRatio: `${layout.totalWidth} / ${layout.totalHeight}`,
              padding: '0.5rem',
              borderRadius: '0.75rem',
              border: '1px solid rgba(127,127,127,0.32)',
              background: 'rgba(15, 23, 42, 0.06)',
              boxSizing: 'border-box',
            }}
          >
            <div style={{ position: 'relative', width: '100%', height: '100%' }}>
              {layout.keys.map((keySpec) => {
                const isHeld = heldSet.has(keySpec.code);
                const hasChatter = chatterSet.has(keySpec.code);
                const isTested = testedSet.has(keySpec.code);
                const isSelected = inspectedCode === keySpec.code;
                const visualState = getKeyVisualState(keySpec.code, heldSet, testedSet, chatterSet);

                let background = 'var(--bg, #ffffff)';
                let color = 'inherit';
                let borderColor = 'rgba(127,127,127,0.42)';
                let boxShadow = '0 2px 0 rgba(127,127,127,0.28)';

                if (visualState === 'held') {
                  background = '#2563eb';
                  color = '#ffffff';
                  borderColor = hasChatter ? '#f59e0b' : '#1d4ed8';
                  boxShadow = hasChatter
                    ? '0 0 0 2px #f59e0b, inset 0 2px 3px rgba(0,0,0,0.25)'
                    : 'inset 0 2px 3px rgba(0,0,0,0.25)';
                } else if (visualState === 'chatter') {
                  background = 'rgba(245, 158, 11, 0.24)';
                  color = 'inherit';
                  borderColor = '#d97706';
                  boxShadow = '0 2px 0 rgba(217, 119, 6, 0.45)';
                } else if (visualState === 'tested') {
                  background = 'rgba(22, 163, 74, 0.18)';
                  color = 'inherit';
                  borderColor = '#16a34a';
                  boxShadow = '0 2px 0 rgba(22, 163, 74, 0.35)';
                }

                const gapPctX = 0.08;
                const gapPctY = 0.08;

                return (
                  <button
                    key={keySpec.code}
                    type="button"
                    data-code={keySpec.code}
                    data-state={visualState}
                    aria-label={`${keySpec.label} (${keySpec.code}) — ${ui[VISUAL_STATE_KEYS[visualState]]}`}
                    onClick={() => setSelectedCode(keySpec.code)}
                    style={{
                      position: 'absolute',
                      left: `${((keySpec.x + gapPctX / 2) / layout.totalWidth) * 100}%`,
                      top: `${((keySpec.y + gapPctY / 2) / layout.totalHeight) * 100}%`,
                      width: `${((keySpec.w - gapPctX) / layout.totalWidth) * 100}%`,
                      height: `${((keySpec.h - gapPctY) / layout.totalHeight) * 100}%`,
                      padding: '0.12rem 0.2rem',
                      borderRadius: '0.32rem',
                      border: `1.5px solid ${borderColor}`,
                      outline: isSelected ? '2px solid #0ea5e9' : 'none',
                      outlineOffset: '1px',
                      background,
                      color,
                      boxShadow,
                      transform: isHeld ? 'translateY(1px)' : 'none',
                      transition: 'background 60ms ease, transform 40ms ease',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontFamily: 'inherit',
                      fontWeight: 600,
                      fontSize: '0.68rem',
                      lineHeight: 1.05,
                      overflow: 'hidden',
                      userSelect: 'none',
                    }}
                  >
                    {keySpec.subLabel && (
                      <span
                        style={{
                          fontSize: '0.52rem',
                          opacity: isHeld ? 0.85 : 0.62,
                          lineHeight: 1,
                        }}
                      >
                        {keySpec.subLabel}
                      </span>
                    )}
                    <span
                      style={{
                        whiteSpace: 'nowrap',
                        textOverflow: 'ellipsis',
                        overflow: 'hidden',
                        maxWidth: '100%',
                      }}
                    >
                      {keySpec.label}
                    </span>

                    {isTested && !hasChatter && !isHeld && (
                      <span
                        aria-hidden="true"
                        style={{
                          position: 'absolute',
                          top: '2px',
                          right: '2px',
                          color: '#15803d',
                          display: 'flex',
                        }}
                      >
                        <IconCheck size={9} stroke={3} />
                      </span>
                    )}
                    {hasChatter && (
                      <span
                        aria-hidden="true"
                        style={{
                          position: 'absolute',
                          top: '2px',
                          right: '2px',
                          color: isHeld ? '#fde68a' : '#b45309',
                          display: 'flex',
                        }}
                      >
                        <IconAlertTriangle size={10} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        <span className="meta" style={{ fontSize: '0.78rem' }}>
          {ui.matrixScrollHint}
        </span>
      </div>

      {/* Gaming Chord Quick Tests */}
      <div className="panel stack">
        <div className="stack" style={{ gap: '0.15rem' }}>
          <h2 style={{ margin: 0 }}>{ui.chordsHeading}</h2>
          <span className="meta">{ui.chordsSub}</span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(15rem, 1fr))',
            gap: '0.7rem',
          }}
        >
          {GAMING_CHORDS.map((preset, idx) => {
            const status = chordStatuses[idx];
            const badgeText = status.activeNow
              ? ui.chordStatusActive
              : status.passed
                ? ui.chordStatusPass
                : ui.chordStatusPending;
            const badgeColor = status.activeNow
              ? '#2563eb'
              : status.passed
                ? '#15803d'
                : 'rgba(127,127,127,0.75)';

            return (
              <div
                key={preset.id}
                style={{
                  border: `1.5px solid ${
                    status.activeNow
                      ? '#2563eb'
                      : status.passed
                        ? '#16a34a'
                        : 'rgba(127,127,127,0.3)'
                  }`,
                  borderRadius: '0.6rem',
                  padding: '0.75rem',
                  background: status.activeNow
                    ? 'rgba(37, 99, 235, 0.08)'
                    : status.passed
                      ? 'rgba(22, 163, 74, 0.08)'
                      : 'transparent',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.5rem',
                }}
              >
                <div
                  className="row"
                  style={{ gap: '0.4rem', alignItems: 'center', justifyContent: 'space-between' }}
                >
                  <strong style={{ fontSize: '0.92rem' }}>{ui[preset.nameKey]}</strong>
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      color: badgeColor,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {badgeText}
                  </span>
                </div>
                <span className="meta" style={{ fontSize: '0.78rem' }}>
                  {ui[preset.descKey]}
                </span>
                <div
                  dir="ltr"
                  style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}
                >
                  {preset.codes.map((code) => {
                    const active = heldSet.has(code);
                    return (
                      <span
                        key={code}
                        style={{
                          padding: '0.15rem 0.4rem',
                          borderRadius: '0.28rem',
                          fontSize: '0.74rem',
                          fontWeight: 600,
                          fontFamily: 'monospace',
                          border: `1px solid ${active ? '#1d4ed8' : 'rgba(127,127,127,0.4)'}`,
                          background: active ? '#2563eb' : 'transparent',
                          color: active ? '#ffffff' : 'inherit',
                        }}
                      >
                        {getKeyLabel(code)}
                      </span>
                    );
                  })}
                </div>
                <span className="meta" dir="ltr" style={{ fontSize: '0.76rem' }}>
                  {ui.chordPeakLabel}: {status.peakMatched} / {preset.codes.length}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Inspector & Event Timeline */}
      <div className="split" style={{ alignItems: 'start' }}>
        {/* Last Key / Selected Inspector */}
        <div className="panel stack">
          <h2 style={{ margin: 0 }}>{ui.inspectorHeading}</h2>
          {!inspectedCode ? (
            <p className="meta" style={{ margin: 0 }}>
              {ui.inspectorEmpty}
            </p>
          ) : (
            <div className="stack" style={{ gap: '0.55rem' }}>
              <div
                className="row"
                style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}
              >
                <code className="output" dir="ltr" style={{ padding: '0.2rem 0.55rem', fontSize: '0.95rem' }}>
                  {inspectedCode}
                </code>
                <span
                  style={{
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    color:
                      inspectedState === 'held'
                        ? '#2563eb'
                        : inspectedState === 'chatter'
                          ? '#b45309'
                          : inspectedState === 'tested'
                            ? '#15803d'
                            : 'inherit',
                  }}
                >
                  {ui[VISUAL_STATE_KEYS[inspectedState]]}
                </span>
              </div>

              <div className="table-scroll">
                <table>
                  <tbody>
                    <tr>
                      <th scope="row">{ui.fieldCode}</th>
                      <td dir="ltr">
                        <code>{inspectedCode}</code>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.fieldKey}</th>
                      <td dir="ltr">
                        <code>{inspectedMetric?.lastKey ?? inspectedEvent?.key ?? ui.noneValue}</code>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.fieldState}</th>
                      <td>{ui[VISUAL_STATE_KEYS[inspectedState]]}</td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.fieldHold}</th>
                      <td dir="ltr">
                        {formatMs(inspectedMetric?.lastHoldMs ?? null, ui.msUnit, ui.noneValue)}
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.fieldMinGap}</th>
                      <td dir="ltr">
                        {formatMs(inspectedMetric?.minGapMs ?? null, ui.msUnit, ui.noneValue)}
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.fieldPresses}</th>
                      <td dir="ltr">{inspectedMetric?.pressCount ?? 0}</td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.fieldRepeats}</th>
                      <td dir="ltr">{inspectedMetric?.repeatCount ?? 0}</td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.fieldChatterHits}</th>
                      <td
                        dir="ltr"
                        style={{
                          fontWeight: (inspectedMetric?.chatterCount ?? 0) > 0 ? 700 : 400,
                          color: (inspectedMetric?.chatterCount ?? 0) > 0 ? '#b45309' : undefined,
                        }}
                      >
                        {inspectedMetric?.chatterCount ?? 0}
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.fieldRepeatFlag}</th>
                      <td>
                        {inspectedEvent ? (inspectedEvent.repeat ? ui.yesLabel : ui.noLabel) : ui.noneValue}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Recent Event Timeline Log */}
        <div className="panel stack">
          <div
            className="row"
            style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}
          >
            <h2 style={{ margin: 0 }}>{ui.logHeading}</h2>
            <button
              type="button"
              className="btn"
              disabled={session.eventLog.length === 0}
              onClick={handleClearLog}
            >
              <IconTrash size={15} aria-hidden />
              {ui.logClear}
            </button>
          </div>

          {session.eventLog.length === 0 ? (
            <p className="meta" style={{ margin: 0 }}>
              {ui.logEmpty}
            </p>
          ) : (
            <div className="table-scroll" style={{ maxHeight: '18rem', overflowY: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th>{ui.colEvent}</th>
                    <th>{ui.colCode}</th>
                    <th>{ui.colKey}</th>
                    <th>{ui.colSim}</th>
                    <th>{ui.colTiming}</th>
                    <th>{ui.colFlag}</th>
                  </tr>
                </thead>
                <tbody>
                  {session.eventLog.slice(0, 30).map((entry) => {
                    const timingText =
                      entry.type === 'up' && entry.holdDurationMs !== null
                        ? `${ui.holdPrefix} ${entry.holdDurationMs} ${ui.msUnit}`
                        : entry.gapMs !== null
                          ? `${ui.gapPrefix} ${entry.gapMs} ${ui.msUnit}`
                          : ui.noneValue;
                    const flagText = entry.chatterFlag
                      ? ui.flagChatter
                      : entry.repeat
                        ? ui.flagRepeat
                        : ui.flagOk;
                    return (
                      <tr key={entry.id}>
                        <td
                          style={{
                            fontWeight: 700,
                            color: entry.type === 'down' ? '#2563eb' : '#15803d',
                          }}
                        >
                          {entry.type === 'down' ? ui.eventDown : ui.eventUp}
                        </td>
                        <td dir="ltr">
                          <code>{entry.code}</code>
                        </td>
                        <td dir="ltr">{entry.key === ' ' ? getKeyLabel('Space') : entry.key}</td>
                        <td dir="ltr">{entry.simultaneousCount}</td>
                        <td dir="ltr">{timingText}</td>
                        <td
                          style={{
                            fontWeight: entry.chatterFlag ? 700 : 400,
                            color: entry.chatterFlag
                              ? '#b45309'
                              : entry.repeat
                                ? 'rgba(127,127,127,0.85)'
                                : '#15803d',
                          }}
                        >
                          {flagText}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Flagged Chatter Table */}
      {chatterKeys.length > 0 && (
        <div className="panel stack">
          <h2 style={{ margin: 0 }}>{ui.chatterTableHeading}</h2>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.reportChatterColCode}</th>
                  <th>{ui.reportChatterColKey}</th>
                  <th>{ui.reportChatterColMinGap}</th>
                  <th>{ui.reportChatterColHits}</th>
                  <th>{ui.fieldPresses}</th>
                </tr>
              </thead>
              <tbody>
                {chatterKeys.map((metric) => (
                  <tr key={metric.code}>
                    <td dir="ltr">
                      <code>{metric.code}</code>
                    </td>
                    <td dir="ltr">{metric.label}</td>
                    <td dir="ltr" style={{ fontWeight: 700, color: '#b45309' }}>
                      {formatMs(metric.minGapMs, ui.msUnit, ui.noneValue)}
                    </td>
                    <td dir="ltr">{metric.chatterCount}</td>
                    <td dir="ltr">{metric.pressCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* QA Report & Export */}
      <div className="panel stack">
        <h2 style={{ margin: 0 }}>{ui.reportHeading}</h2>

        <div className="pair">
          <label>
            {ui.metaModelLabel}
            <input
              type="text"
              maxLength={MAX_MODEL_LENGTH}
              value={modelName}
              placeholder={ui.metaModelPlaceholder}
              onChange={(e) => setModelName(e.target.value)}
            />
          </label>
          <label>
            {ui.metaSwitchLabel}
            <input
              type="text"
              maxLength={MAX_SWITCH_LENGTH}
              value={switchType}
              placeholder={ui.metaSwitchPlaceholder}
              onChange={(e) => setSwitchType(e.target.value)}
            />
          </label>
        </div>

        <div className="pair">
          <label>
            {ui.metaNoteLabel}
            <input
              type="text"
              maxLength={MAX_NOTE_LENGTH}
              value={inspectionNote}
              placeholder={ui.metaNotePlaceholder}
              onChange={(e) => setInspectionNote(e.target.value)}
            />
          </label>
          <label>
            {ui.formatLabel}
            <select
              value={reportFormat}
              onChange={(e) =>
                setReportFormat(e.target.value === 'json' ? 'json' : 'markdown')
              }
            >
              <option value="markdown">{ui.formatMarkdown}</option>
              <option value="json">{ui.formatJson}</option>
            </select>
          </label>
        </div>

        <div className="actions" style={{ flexWrap: 'wrap' }}>
          <Copy text={reportText} common={common}>
            {ui.copyReport}
          </Copy>
          <Download text={reportText} name={reportFileName} type={reportMime} common={common} />
        </div>

        <pre
          dir="ltr"
          className="output"
          style={{
            margin: 0,
            maxHeight: '18rem',
            overflow: 'auto',
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
          }}
        >
          {reportText}
        </pre>
      </div>

      {/* Privacy & OS Note */}
      <div
        className="panel"
        style={{
          display: 'flex',
          gap: '0.65rem',
          alignItems: 'flex-start',
        }}
      >
        <IconShieldCheck size={20} style={{ flexShrink: 0, marginTop: '0.1rem' }} aria-hidden />
        <div className="stack" style={{ gap: '0.25rem' }}>
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <IconInfoCircle size={15} aria-hidden />
            {ui.privacyTitle}
          </strong>
          <span className="meta">{ui.privacyBody}</span>
        </div>
      </div>
    </div>
  );
}
