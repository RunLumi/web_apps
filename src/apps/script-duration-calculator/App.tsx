import { useId, useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCircleCheck,
  IconClock,
  IconFileText,
  IconInfoCircle,
  IconMaximize,
  IconMinimize,
  IconRefresh,
  IconSparkles,
  IconTable,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  analyzeScript,
  buildCueSheetCsv,
  buildCueSheetText,
  DEFAULT_FILLER_PHRASES,
  DEFAULT_WPM,
  formatClock,
  formatSignedDelta,
  PACE_PRESETS,
  parseTargetTime,
  TARGET_PRESETS,
  VI_FILLER_PHRASES,
  WPM_MAX,
  WPM_MIN,
  type CueSheetLabels,
  type PacePresetId,
  type SectionAnalysis,
} from './scriptTiming';

const PRESET_LABEL_KEYS: Record<PacePresetId, string> = {
  slow: 'presetSlow',
  conversational: 'presetConversational',
  standard: 'presetStandard',
  youtube: 'presetYoutube',
  highEnergy: 'presetHighEnergy',
};

const WPM_STATUS_KEYS = {
  comfortable: 'targetWpmComfortable',
  slow: 'targetWpmSlow',
  fast: 'targetWpmFast',
  extreme: 'targetWpmExtreme',
  impossible: 'targetWpmImpossible',
} as const;

function SectionTimelineSvg({
  sections,
  activeSectionId,
  onSelectSection,
  ariaLabel,
}: {
  sections: SectionAnalysis[];
  activeSectionId: string | null;
  onSelectSection: (id: string) => void;
  ariaLabel: string;
}) {
  const width = 680;
  const height = 44;
  const gap = sections.length > 1 ? 3 : 0;
  const totalGap = gap * Math.max(0, sections.length - 1);
  const usableW = Math.max(10, width - totalGap);

  const visibleSections: SectionAnalysis[] = sections.filter((s) => s.share > 0);
  if (visibleSections.length === 0) return null;

  let cursorX = 0;

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox={`0 0 ${width} ${height}`}
      style={{
        width: '100%',
        height: 'auto',
        display: 'block',
        direction: 'ltr',
        borderRadius: '8px',
      }}
    >
      {visibleSections.map((section, idx) => {
        const rawW = section.share * usableW;
        const segW = Math.max(2, idx === visibleSections.length - 1 ? width - cursorX : rawW);
        const x = cursorX;
        cursorX += segW + gap;
        const isSelected = activeSectionId === section.id;
        return (
          <g
            key={section.id}
            style={{ cursor: 'pointer' }}
            onClick={() => onSelectSection(section.id)}
          >
            <rect
              x={x}
              y={isSelected ? 2 : 6}
              width={segW}
              height={isSelected ? height - 4 : height - 12}
              rx={5}
              fill={section.color}
              fillOpacity={activeSectionId && !isSelected ? 0.45 : 0.92}
              stroke={isSelected ? 'currentColor' : 'none'}
              strokeWidth={isSelected ? 2 : 0}
            />
          </g>
        );
      })}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const scriptInputId = useId();
  const targetInputId = useId();

  const [script, setScript] = useState<string>(() => ui.sampleScript || '');
  const [wpm, setWpm] = useState<number>(DEFAULT_WPM);
  const [targetInput, setTargetInput] = useState<string>('01:30');
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);
  const [teleprompterOpen, setTeleprompterOpen] = useState<boolean>(false);
  const [prompterFontSize, setPrompterFontSize] = useState<number>(26);
  const [prompterWidth, setPrompterWidth] = useState<number>(680);

  const fillerPhrases = useMemo(
    () => (lang === 'vi' ? VI_FILLER_PHRASES : DEFAULT_FILLER_PHRASES),
    [lang],
  );

  const targetParse = useMemo(() => parseTargetTime(targetInput), [targetInput]);
  const targetError =
    targetInput.trim() !== '' && !targetParse.ok
      ? targetParse.error === 'range'
        ? ui.errTargetRange
        : ui.errTargetFormat
      : null;

  const targetSeconds = targetParse.ok ? targetParse.seconds : null;

  const analysis = useMemo(
    () =>
      analyzeScript(script, {
        wpm,
        targetSeconds,
        fillerPhrases,
      }),
    [script, wpm, targetSeconds, fillerPhrases],
  );

  const cueLabels: CueSheetLabels = useMemo(
    () => ({
      defaultSectionName: ui.defaultSectionName,
      colSection: ui.colSection,
      colStart: ui.colStart,
      colEnd: ui.colEnd,
      colDuration: ui.colDuration,
      colWords: ui.colWords,
      colPause: ui.colPause,
      colShare: ui.colShare,
      totalLabel: ui.totalLabel,
      summaryHeader: ui.summaryHeader,
      wpmLabel: ui.wpmLabel,
      wordsLabel: ui.wordsLabel,
      pauseLabel: ui.pauseLabel,
      runtimeLabel: ui.runtimeLabel,
      targetLabel: ui.targetSummaryLabel,
      secondsUnit: ui.secondsUnit,
    }),
    [ui],
  );

  const csvReport = useMemo(
    () => (analysis.sections.length > 0 ? buildCueSheetCsv(analysis, cueLabels) : ''),
    [analysis, cueLabels],
  );

  const textReport = useMemo(
    () => (analysis.sections.length > 0 ? buildCueSheetText(analysis, cueLabels) : ''),
    [analysis, cueLabels],
  );

  const fmtInt = (val: number) =>
    formatNumber(lang, Math.round(val), { maximumFractionDigits: 0 });
  const fmtOne = (val: number) =>
    formatNumber(lang, val, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  const handleToggleSection = (id: string) => {
    setActiveSectionId((prev) => (prev === id ? null : id));
  };

  const getSectionName = (section: SectionAnalysis) =>
    section.isDefaultLabel ? ui.defaultSectionName : section.label;

  return (
    <div className="stack" dir={dir}>
      {/* Main Split Workspace */}
      <div className="split">
        {/* Left: Script Editor */}
        <section className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <label
              htmlFor={scriptInputId}
              className="row"
              style={{ gap: '0.45rem', fontWeight: 600 }}
            >
              <IconFileText size={18} aria-hidden />
              {ui.scriptLabel}
            </label>
            <div className="actions" style={{ gap: '0.4rem' }}>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setScript(ui.sampleScript || '');
                  setActiveSectionId(null);
                }}
              >
                <IconSparkles size={16} aria-hidden />
                {ui.loadSampleBtn}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setScript('');
                  setActiveSectionId(null);
                }}
                disabled={!script}
              >
                <IconRefresh size={16} aria-hidden />
                {ui.clearScriptBtn}
              </button>
            </div>
          </div>

          <textarea
            id={scriptInputId}
            value={script}
            onChange={(e) => setScript(e.target.value)}
            placeholder={ui.scriptPlaceholder}
            rows={13}
            style={{
              width: '100%',
              resize: 'vertical',
              lineHeight: 1.55,
              minHeight: '260px',
            }}
          />

          <p className="meta" style={{ margin: 0 }}>
            <IconInfoCircle size={15} aria-hidden style={{ verticalAlign: 'text-bottom', marginInlineEnd: '0.35rem' }} />
            {ui.syntaxHint}
          </p>

          {(analysis.warnings.scriptTruncated || analysis.warnings.clampedPauseCount > 0) && (
            <div role="alert" className="panel" style={{ borderColor: 'var(--warn, #d97706)', padding: '0.65rem 0.85rem' }}>
              {analysis.warnings.scriptTruncated && (
                <p style={{ margin: 0 }}>
                  <IconAlertTriangle size={16} aria-hidden style={{ verticalAlign: 'text-bottom', marginInlineEnd: '0.35rem' }} />
                  {ui.warnTruncated}
                </p>
              )}
              {analysis.warnings.clampedPauseCount > 0 && (
                <p style={{ margin: analysis.warnings.scriptTruncated ? '0.35rem 0 0' : 0 }}>
                  <IconAlertTriangle size={16} aria-hidden style={{ verticalAlign: 'text-bottom', marginInlineEnd: '0.35rem' }} />
                  {fmtInt(analysis.warnings.clampedPauseCount)} {ui.warnClampedPause}
                </p>
              )}
            </div>
          )}

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn"
              aria-pressed={teleprompterOpen}
              onClick={() => setTeleprompterOpen((prev) => !prev)}
            >
              {teleprompterOpen ? (
                <IconMinimize size={17} aria-hidden />
              ) : (
                <IconMaximize size={17} aria-hidden />
              )}
              {teleprompterOpen ? ui.teleprompterToggleOff : ui.teleprompterToggleOn}
            </button>
          </div>
        </section>

        {/* Right: Pace, Target Budget & Live Stats */}
        <section className="panel stack">
          <div className="row" style={{ gap: '0.45rem' }}>
            <IconAdjustments size={18} aria-hidden />
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.paceHeading}</h2>
          </div>

          {/* 5 Pace Presets */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
            {PACE_PRESETS.map((preset) => {
              const active = wpm === preset.wpm;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  aria-pressed={active}
                  onClick={() => setWpm(preset.wpm)}
                  style={{ fontSize: '0.85rem', padding: '0.4rem 0.65rem' }}
                >
                  <span>{ui[PRESET_LABEL_KEYS[preset.id]]}</span>{' '}
                  <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                    {preset.wpm}
                  </strong>
                </button>
              );
            })}
          </div>

          {/* Custom WPM Slider */}
          <Range
            label={ui.wpmSliderLabel}
            value={wpm}
            min={WPM_MIN}
            max={WPM_MAX}
            step={1}
            unit={ui.wpmUnit}
            onChange={setWpm}
          />

          {/* Target Budget Input */}
          <div className="stack" style={{ gap: '0.45rem' }}>
            <label htmlFor={targetInputId} style={{ fontWeight: 600 }}>
              {ui.targetLabel}
            </label>
            <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
              <input
                id={targetInputId}
                type="text"
                inputMode="text"
                value={targetInput}
                placeholder={ui.targetPlaceholder}
                onChange={(e) => setTargetInput(e.target.value)}
                aria-invalid={targetError ? true : undefined}
                style={{
                  maxWidth: '150px',
                  direction: 'ltr',
                  fontVariantNumeric: 'tabular-nums',
                }}
              />
              {targetInput && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => setTargetInput('')}
                  style={{ fontSize: '0.85rem' }}
                >
                  {ui.targetClearBtn}
                </button>
              )}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', alignItems: 'center' }}>
              <span className="meta" style={{ marginInlineEnd: '0.25rem' }}>
                {ui.targetQuickLabel}:
              </span>
              {TARGET_PRESETS.map((tp) => {
                const active = targetInput.trim() === tp.label;
                return (
                  <button
                    key={tp.label}
                    type="button"
                    className={active ? 'btn primary' : 'btn'}
                    onClick={() => setTargetInput(tp.label)}
                    style={{
                      fontSize: '0.8rem',
                      padding: '0.25rem 0.55rem',
                      direction: 'ltr',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {tp.label}
                  </button>
                );
              })}
            </div>

            {targetError && (
              <p role="alert" style={{ margin: 0, color: '#dc2626', fontSize: '0.88rem' }}>
                <IconAlertTriangle size={15} aria-hidden style={{ verticalAlign: 'text-bottom', marginInlineEnd: '0.3rem' }} />
                {targetError}
              </p>
            )}
          </div>

          {/* Key Live Stats */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))',
              gap: '0.65rem',
            }}
          >
            <div className="stat">
              <span className="meta">{ui.statTotalRuntime}</span>
              <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {formatClock(analysis.totalSeconds)}
              </strong>
              <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {ui.statSpeaking}: {fmtOne(analysis.totalSpeakingSeconds)}
                {ui.secondsUnit}
              </span>
            </div>

            <div className="stat">
              <span className="meta">{ui.statWords}</span>
              <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {fmtInt(analysis.totalWords)}
              </strong>
              <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {fmtInt(analysis.sentenceCount)} {ui.statSentences.toLowerCase()} · {fmtOne(analysis.avgWordsPerSentence)} {ui.statAvgWordsSuffix}
              </span>
            </div>

            <div className="stat">
              <span className="meta">{ui.statPauses}</span>
              <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {fmtOne(analysis.totalPauseSeconds)}
                {ui.secondsUnit}
              </strong>
              <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {fmtInt(analysis.totalPauseCount)} {ui.statCueCountSuffix} · {formatPercent(lang, analysis.pauseShare)}
              </span>
            </div>

            <div className="stat">
              <span className="meta">{ui.statFillers}</span>
              <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {fmtInt(analysis.totalFillerCount)}
              </strong>
              <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {fmtInt(analysis.longSentences.length)} {ui.statLongSentences.toLowerCase()}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Time-Budget Target Solver */}
      <section className="panel stack">
        <div className="row" style={{ gap: '0.45rem', flexWrap: 'wrap' }}>
          <div className="row" style={{ gap: '0.45rem' }}>
            <IconClock size={18} aria-hidden />
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.targetSolverHeading}</h2>
          </div>
          {analysis.target && (
            <strong
              style={{
                padding: '0.2rem 0.65rem',
                borderRadius: '999px',
                fontSize: '0.85rem',
                background:
                  analysis.target.status === 'exact'
                    ? 'rgba(22, 163, 74, 0.14)'
                    : analysis.target.status === 'over'
                      ? 'rgba(220, 38, 38, 0.14)'
                      : 'rgba(37, 99, 235, 0.14)',
                color:
                  analysis.target.status === 'exact'
                    ? '#15803d'
                    : analysis.target.status === 'over'
                      ? '#b91c1c'
                      : '#1d4ed8',
              }}
            >
              {analysis.target.status === 'exact'
                ? ui.targetStatusExact
                : analysis.target.status === 'over'
                  ? ui.targetStatusOver
                  : ui.targetStatusUnder}
            </strong>
          )}
        </div>

        {analysis.target ? (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
              gap: '0.75rem',
            }}
          >
            <div className="stat">
              <span className="meta">{ui.targetDeltaLabel}</span>
              <strong
                style={{
                  direction: 'ltr',
                  fontVariantNumeric: 'tabular-nums',
                  color:
                    analysis.target.status === 'over'
                      ? '#b91c1c'
                      : analysis.target.status === 'exact'
                        ? '#15803d'
                        : '#1d4ed8',
                }}
              >
                {formatSignedDelta(analysis.target.roundedDeltaSeconds)}
              </strong>
              <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {formatClock(analysis.totalSeconds)} / {formatClock(analysis.target.targetSeconds)}
              </span>
            </div>

            <div className="stat">
              <span className="meta">
                {analysis.target.wordsToAdjust > 0
                  ? ui.targetWordsToCut
                  : analysis.target.wordsToAdjust < 0
                    ? ui.targetWordsToAdd
                    : ui.targetWordsExact}
              </span>
              <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {fmtInt(Math.abs(analysis.target.wordsToAdjust))}
              </strong>
              <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {ui.targetWordGoalNote} {wpm}{ui.wpmUnit}: {fmtInt(analysis.target.targetWords)}
              </span>
            </div>

            <div className="stat">
              <span className="meta">{ui.targetNeededWpmLabel}</span>
              <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {analysis.target.neededWpm !== null
                  ? `${fmtOne(analysis.target.neededWpm)}${ui.wpmUnit}`
                  : '—'}
              </strong>
              <span className="meta">
                {ui[WPM_STATUS_KEYS[analysis.target.neededWpmStatus]]}
              </span>
            </div>
          </div>
        ) : (
          <p className="meta" style={{ margin: 0 }}>
            {ui.targetHintEmpty}
          </p>
        )}
      </section>

      {/* Speed Comparison Strip */}
      <section className="panel stack">
        <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.speedStripHeading}</h2>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
            gap: '0.55rem',
          }}
        >
          {analysis.speedComparison.map((item) => {
            const isCurrent = item.wpm === wpm;
            return (
              <button
                key={item.presetId}
                type="button"
                className={isCurrent ? 'btn primary' : 'btn'}
                onClick={() => setWpm(item.wpm)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  gap: '0.2rem',
                  padding: '0.65rem 0.75rem',
                  textAlign: 'start',
                  height: 'auto',
                }}
              >
                <span style={{ fontSize: '0.78rem', opacity: isCurrent ? 0.92 : 0.78 }}>
                  {ui[PRESET_LABEL_KEYS[item.presetId]]}
                </span>
                <strong
                  style={{
                    fontSize: '1.15rem',
                    direction: 'ltr',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {item.formatted}
                </strong>
                <span
                  style={{
                    fontSize: '0.78rem',
                    direction: 'ltr',
                    fontVariantNumeric: 'tabular-nums',
                    opacity: isCurrent ? 0.92 : 0.75,
                  }}
                >
                  {item.wpm}{ui.wpmUnit}
                  {item.deltaFromTargetSeconds !== null
                    ? ` (${formatSignedDelta(item.deltaFromTargetSeconds)})`
                    : ''}
                  {isCurrent ? ` · ${ui.speedCurrentBadge}` : ''}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Interactive Timeline SVG + Timestamped Cue Sheet */}
      <section className="panel stack">
        <div className="row" style={{ gap: '0.45rem' }}>
          <IconTable size={18} aria-hidden />
          <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.timelineHeading}</h2>
        </div>

        {analysis.sections.length > 0 && analysis.totalSeconds > 0 ? (
          <>
            <SectionTimelineSvg
              sections={analysis.sections}
              activeSectionId={activeSectionId}
              onSelectSection={handleToggleSection}
              ariaLabel={ui.timelineSvgAria}
            />

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              {analysis.sections.map((section) => {
                const isSelected = activeSectionId === section.id;
                return (
                  <button
                    key={section.id}
                    type="button"
                    className="btn"
                    aria-pressed={isSelected}
                    onClick={() => handleToggleSection(section.id)}
                    style={{
                      fontSize: '0.82rem',
                      padding: '0.3rem 0.6rem',
                      borderColor: isSelected ? section.color : undefined,
                      fontWeight: isSelected ? 700 : 500,
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        width: '10px',
                        height: '10px',
                        borderRadius: '3px',
                        background: section.color,
                        display: 'inline-block',
                        flexShrink: 0,
                      }}
                    />
                    <span>{getSectionName(section)}</span>
                    <span style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', opacity: 0.8 }}>
                      {formatPercent(lang, section.share)}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <p className="meta" style={{ margin: 0 }}>
            {ui.timelineEmpty}
          </p>
        )}

        <h3 style={{ margin: '0.5rem 0 0', fontSize: '0.98rem' }}>{ui.cueSheetHeading}</h3>

        {analysis.sections.length > 0 ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colSection}</th>
                  <th style={{ textAlign: 'end' }}>{ui.colStart}</th>
                  <th style={{ textAlign: 'end' }}>{ui.colEnd}</th>
                  <th style={{ textAlign: 'end' }}>{ui.colDuration}</th>
                  <th style={{ textAlign: 'end' }}>{ui.colWords}</th>
                  <th style={{ textAlign: 'end' }}>{ui.colPause}</th>
                  <th style={{ textAlign: 'end' }}>{ui.colShare}</th>
                </tr>
              </thead>
              <tbody>
                {analysis.sections.map((section) => {
                  const isSelected = activeSectionId === section.id;
                  return (
                    <tr
                      key={section.id}
                      onClick={() => handleToggleSection(section.id)}
                      style={{
                        cursor: 'pointer',
                        background: isSelected ? 'rgba(37, 99, 235, 0.08)' : undefined,
                      }}
                    >
                      <td>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                          <span
                            aria-hidden="true"
                            style={{
                              width: '10px',
                              height: '10px',
                              borderRadius: '3px',
                              background: section.color,
                              flexShrink: 0,
                            }}
                          />
                          <strong>{getSectionName(section)}</strong>
                        </span>
                      </td>
                      <td style={{ textAlign: 'end', direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {formatClock(section.startSeconds)}
                      </td>
                      <td style={{ textAlign: 'end', direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {formatClock(section.endSeconds)}
                      </td>
                      <td style={{ textAlign: 'end', direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {formatClock(section.totalSeconds)}
                      </td>
                      <td style={{ textAlign: 'end', direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtInt(section.words)}
                      </td>
                      <td style={{ textAlign: 'end', direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtOne(section.pauseSeconds)}
                        {ui.secondsUnit}
                      </td>
                      <td style={{ textAlign: 'end', direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {formatPercent(lang, section.share)}
                      </td>
                    </tr>
                  );
                })}
                <tr style={{ fontWeight: 700 }}>
                  <td>{ui.totalLabel}</td>
                  <td style={{ textAlign: 'end', direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                    00:00
                  </td>
                  <td style={{ textAlign: 'end', direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                    {formatClock(analysis.totalSeconds)}
                  </td>
                  <td style={{ textAlign: 'end', direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                    {formatClock(analysis.totalSeconds)}
                  </td>
                  <td style={{ textAlign: 'end', direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                    {fmtInt(analysis.totalWords)}
                  </td>
                  <td style={{ textAlign: 'end', direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                    {fmtOne(analysis.totalPauseSeconds)}
                    {ui.secondsUnit}
                  </td>
                  <td style={{ textAlign: 'end', direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                    {analysis.totalSeconds > 0 ? formatPercent(lang, 1) : formatPercent(lang, 0)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : (
          <p className="meta" style={{ margin: 0 }}>
            {ui.cueSheetEmpty}
          </p>
        )}
      </section>

      {/* Clean Teleprompter Preview */}
      {teleprompterOpen && (
        <section className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.teleprompterHeading}</h2>
            <button
              type="button"
              className="btn"
              onClick={() => setTeleprompterOpen(false)}
            >
              <IconMinimize size={16} aria-hidden />
              {ui.teleprompterToggleOff}
            </button>
          </div>

          <div className="pair">
            <Range
              label={ui.teleprompterFontLabel}
              value={prompterFontSize}
              min={18}
              max={40}
              step={2}
              unit="px"
              onChange={setPrompterFontSize}
            />
            <Range
              label={ui.teleprompterWidthLabel}
              value={prompterWidth}
              min={360}
              max={920}
              step={20}
              unit="px"
              onChange={setPrompterWidth}
            />
          </div>

          <div
            style={{
              margin: '0 auto',
              width: '100%',
              maxWidth: `${prompterWidth}px`,
              padding: '1.5rem 1.25rem',
              borderRadius: '12px',
              background: '#0f172a',
              color: '#f8fafc',
              fontSize: `${prompterFontSize}px`,
              lineHeight: 1.55,
            }}
          >
            {analysis.sections.length > 0 ? (
              analysis.sections.map((section) => (
                <div key={section.id} style={{ marginBottom: '1.6em' }}>
                  <div
                    style={{
                      fontSize: '0.55em',
                      textTransform: 'uppercase',
                      letterSpacing: '0.08em',
                      color: '#93c5fd',
                      marginBottom: '0.45em',
                      display: 'flex',
                      gap: '0.6rem',
                      alignItems: 'center',
                    }}
                  >
                    <span>{getSectionName(section)}</span>
                    <span style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', opacity: 0.8 }}>
                      {formatClock(section.startSeconds)}–{formatClock(section.endSeconds)}
                    </span>
                  </div>
                  <p style={{ margin: 0 }}>
                    {section.segments.map((seg, idx) =>
                      seg.type === 'pause' ? (
                        <span
                          key={idx}
                          style={{
                            display: 'inline-block',
                            fontSize: '0.58em',
                            padding: '0.1em 0.45em',
                            margin: '0 0.25em',
                            borderRadius: '6px',
                            background: 'rgba(251, 191, 36, 0.2)',
                            color: '#fde68a',
                            verticalAlign: 'middle',
                            direction: 'ltr',
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          {seg.raw} ({fmtOne(seg.seconds)}
                          {ui.secondsUnit})
                        </span>
                      ) : (
                        <span key={idx}>{seg.text} </span>
                      ),
                    )}
                  </p>
                </div>
              ))
            ) : (
              <p style={{ margin: 0, opacity: 0.7 }}>{ui.teleprompterEmpty}</p>
            )}
          </div>
        </section>
      )}

      {/* Filler-Word & Readability Detector */}
      <section className="panel stack">
        <div className="row" style={{ gap: '0.45rem' }}>
          <IconAlertTriangle size={18} aria-hidden />
          <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.readabilityHeading}</h2>
        </div>

        <div className="split">
          <div className="stack" style={{ gap: '0.55rem' }}>
            <div className="row" style={{ gap: '0.5rem' }}>
              <h3 style={{ margin: 0, fontSize: '0.96rem' }}>{ui.fillersSubheading}</h3>
              {analysis.totalFillerCount > 0 && (
                <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {fmtOne(analysis.fillerRatePer100Words)} {ui.fillersRateSuffix}
                </span>
              )}
            </div>

            {analysis.fillers.length > 0 ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                {analysis.fillers.map((hit) => (
                  <span
                    key={hit.phrase}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      padding: '0.3rem 0.65rem',
                      borderRadius: '999px',
                      background: 'rgba(217, 119, 6, 0.14)',
                      color: '#b45309',
                      fontSize: '0.88rem',
                      fontWeight: 600,
                    }}
                  >
                    <span>{hit.phrase}</span>
                    <span
                      style={{
                        direction: 'ltr',
                        fontVariantNumeric: 'tabular-nums',
                        opacity: 0.9,
                      }}
                    >
                      ×{hit.count}
                    </span>
                  </span>
                ))}
              </div>
            ) : (
              <p className="meta" style={{ margin: 0, color: '#15803d' }}>
                <IconCircleCheck size={16} aria-hidden style={{ verticalAlign: 'text-bottom', marginInlineEnd: '0.35rem' }} />
                {ui.fillersNone}
              </p>
            )}
          </div>

          <div className="stack" style={{ gap: '0.55rem' }}>
            <h3 style={{ margin: 0, fontSize: '0.96rem' }}>{ui.longSentencesSubheading}</h3>

            {analysis.longSentences.length > 0 ? (
              <div className="stack" style={{ gap: '0.45rem' }}>
                {analysis.longSentences.map((item, idx) => (
                  <div
                    key={`${item.sectionIndex}-${idx}`}
                    style={{
                      padding: '0.55rem 0.75rem',
                      borderRadius: '8px',
                      border: '1px solid rgba(220, 38, 38, 0.3)',
                      background: 'rgba(220, 38, 38, 0.06)',
                      fontSize: '0.88rem',
                    }}
                  >
                    <div className="row" style={{ gap: '0.4rem', marginBottom: '0.25rem' }}>
                      <strong>
                        {item.isDefaultLabel ? ui.defaultSectionName : item.sectionLabel}
                      </strong>
                      <span
                        style={{
                          fontWeight: 700,
                          color: '#b91c1c',
                          direction: 'ltr',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {item.wordCount} {ui.longSentenceWordsBadge}
                      </span>
                    </div>
                    <p style={{ margin: 0, lineHeight: 1.45 }}>{item.text}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="meta" style={{ margin: 0, color: '#15803d' }}>
                <IconCircleCheck size={16} aria-hidden style={{ verticalAlign: 'text-bottom', marginInlineEnd: '0.35rem' }} />
                {ui.longSentencesNone}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Export & Copy */}
      <section className="panel stack">
        <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.exportHeading}</h2>
        <div className="actions" style={{ flexWrap: 'wrap' }}>
          <Copy text={textReport} common={common}>
            {ui.copyCueSheetBtn}
          </Copy>
          <Copy text={csvReport} common={common}>
            {ui.copyCsvBtn}
          </Copy>
          <Download
            common={common}
            text={csvReport}
            name="script-cue-sheet.csv"
            type="text/csv"
          />
          <Download
            common={common}
            text={textReport}
            name="script-cue-sheet.txt"
            type="text/plain"
          />
        </div>
        {textReport && (
          <pre
            className="output"
            dir="ltr"
            style={{
              margin: 0,
              overflowX: 'auto',
              fontSize: '0.84rem',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {textReport}
          </pre>
        )}
      </section>
    </div>
  );
}
