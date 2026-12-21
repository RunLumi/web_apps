import { useMemo, useState } from 'react';
import {
  IconAlertTriangle,
  IconArrowRight,
  IconCheck,
  IconCircleCheck,
  IconDeviceMobile,
  IconRestore,
  IconScissors,
  IconSparkles,
  IconTrash,
  IconWand,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  applySingleReplacement,
  auditEmail,
  buildAutoTrimPreview,
  EMAIL_PRESETS,
  JARGON_DICTIONARY_COUNT,
  SUBJECT_MOBILE_MAX,
  type AutoTrimPreview,
  type CheckStatus,
  type DimensionKey,
  type EmailAudit,
  type JargonMatch,
  type PresetId,
  type ScoreBand,
  type SpanKind,
} from './emailAudit';

const PRESET_KEYS: Readonly<Record<PresetId, string>> = {
  bloatedPitch: 'presetBloatedPitch',
  crispFounder: 'presetCrispFounder',
  followUpBump: 'presetFollowUpBump',
};

const BAND_KEYS: Readonly<Record<ScoreBand, string>> = {
  ready: 'bandReady',
  solid: 'bandSolid',
  needsWork: 'bandNeedsWork',
  bloated: 'bandBloated',
};

const DIMENSION_KEYS: Readonly<Record<DimensionKey, string>> = {
  wordCount: 'dimWordCount',
  readingGrade: 'dimReadingGrade',
  pronounRatio: 'dimPronounRatio',
  jargon: 'dimJargon',
  spamRisk: 'dimSpamRisk',
  ctaFocus: 'dimCtaFocus',
};

const STATUS_KEYS: Readonly<Record<CheckStatus, string>> = {
  pass: 'statusPass',
  warn: 'statusWarn',
  fail: 'statusFail',
};

const SPAN_LABEL_KEYS: Readonly<Record<SpanKind, string>> = {
  spam: 'legendSpam',
  jargon: 'legendJargon',
  hedge: 'legendHedge',
  pronoun: 'legendPronoun',
};

const COLOR_GOOD = '#16a34a';
const COLOR_WARN = '#d97706';
const COLOR_BAD = '#dc2626';
const COLOR_HEDGE = '#7c3aed';
const COLOR_PRONOUN = '#2563eb';
const COLOR_TRACK = 'rgba(128, 128, 128, 0.22)';

const SPAN_STYLES: Readonly<Record<SpanKind, { bg: string; border: string; text: string }>> = {
  spam: {
    bg: 'rgba(220, 38, 38, 0.14)',
    border: COLOR_BAD,
    text: '#b91c1c',
  },
  jargon: {
    bg: 'rgba(217, 119, 6, 0.15)',
    border: COLOR_WARN,
    text: '#b45309',
  },
  hedge: {
    bg: 'rgba(124, 58, 237, 0.13)',
    border: COLOR_HEDGE,
    text: '#6d28d9',
  },
  pronoun: {
    bg: 'rgba(37, 99, 235, 0.12)',
    border: COLOR_PRONOUN,
    text: '#1d4ed8',
  },
};

function statusColor(status: CheckStatus): string {
  if (status === 'pass') return COLOR_GOOD;
  if (status === 'warn') return COLOR_WARN;
  return COLOR_BAD;
}

function bandColor(band: ScoreBand): string {
  if (band === 'ready') return COLOR_GOOD;
  if (band === 'solid') return '#0d9488';
  if (band === 'needsWork') return COLOR_WARN;
  return COLOR_BAD;
}

function errorKeyForError(err: unknown): string {
  if (err instanceof Error) {
    if (err.message === 'subjectTooLong') return 'errorSubjectTooLong';
    if (err.message === 'bodyTooLong') return 'errorBodyTooLong';
  }
  return 'errorBodyTooLong';
}

function formatRatio(
  lang: AppProps['lang'],
  youCount: number,
  iWeCount: number,
  ratio: number | null,
  ui: Record<string, string>,
): string {
  if (youCount === 0 && iWeCount === 0) return ui.ratioNone;
  if (ratio === null) return `${formatNumber(lang, youCount)}:0`;
  return `${formatNumber(lang, ratio)}:1`;
}

function ScoreGaugeSvg({
  lang,
  audit,
  ui,
}: {
  lang: AppProps['lang'];
  audit: EmailAudit;
  ui: Record<string, string>;
}) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.min(1, Math.max(0, audit.score / 100));
  const dashOffset = circumference * (1 - progress);
  const scoreClr = bandColor(audit.band);

  return (
    <svg
      role="img"
      aria-label={`${ui.scoreHeading}: ${formatNumber(lang, audit.score)} / 100`}
      viewBox="0 0 420 184"
      style={{ width: '100%', height: 'auto', display: 'block', maxWidth: '100%' }}
    >
      {/* Radial score ring */}
      <g transform="translate(76, 92)">
        <circle
          cx={0}
          cy={0}
          r={radius}
          fill="none"
          stroke={COLOR_TRACK}
          strokeWidth={12}
        />
        <circle
          cx={0}
          cy={0}
          r={radius}
          fill="none"
          stroke={scoreClr}
          strokeWidth={12}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform="rotate(-90)"
        />
        <text
          x={0}
          y={4}
          textAnchor="middle"
          fill="currentColor"
          fontSize={30}
          fontWeight={800}
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {formatNumber(lang, audit.score)}
        </text>
        <text
          x={0}
          y={22}
          textAnchor="middle"
          fill="currentColor"
          opacity={0.65}
          fontSize={11}
          fontWeight={600}
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          / 100
        </text>
        <text
          x={0}
          y={74}
          textAnchor="middle"
          fill={scoreClr}
          fontSize={12}
          fontWeight={700}
        >
          {ui[BAND_KEYS[audit.band]]}
        </text>
      </g>

      {/* 6 dimension breakdown bars */}
      <g transform="translate(154, 18)">
        {audit.dimensions.map((dim, idx) => {
          const y = idx * 26;
          const pct = dim.max > 0 ? dim.score / dim.max : 0;
          const barWidth = 132;
          const fillClr = statusColor(dim.status);
          return (
            <g key={dim.key} transform={`translate(0, ${y})`}>
              <text
                x={0}
                y={12}
                fill="currentColor"
                fontSize={11.5}
                fontWeight={600}
              >
                {ui[DIMENSION_KEYS[dim.key]]}
              </text>
              <rect
                x={94}
                y={3}
                width={barWidth}
                height={10}
                rx={5}
                fill={COLOR_TRACK}
              />
              <rect
                x={94}
                y={3}
                width={Math.max(0, Math.round(barWidth * pct))}
                height={10}
                rx={5}
                fill={fillClr}
              />
              <text
                x={260}
                y={12}
                textAnchor="end"
                fill="currentColor"
                fontSize={11}
                fontWeight={700}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {formatNumber(lang, dim.score)}/{formatNumber(lang, dim.max)}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const defaultPreset = EMAIL_PRESETS[0]!;
  const [sender, setSender] = useState<string>(defaultPreset.sender);
  const [subject, setSubject] = useState<string>(defaultPreset.subject);
  const [body, setBody] = useState<string>(defaultPreset.body);
  const [activePreset, setActivePreset] = useState<PresetId | null>(defaultPreset.id);
  const [lastTrimNotice, setLastTrimNotice] = useState<number | null>(null);
  const [visibleLayers, setVisibleLayers] = useState<Record<SpanKind, boolean>>({
    spam: true,
    jargon: true,
    hedge: true,
    pronoun: true,
  });

  const dir = getLocale(lang).dir;

  const { audit, preview, errorKey } = useMemo<{
    audit?: EmailAudit;
    preview?: AutoTrimPreview;
    errorKey?: string;
  }>(() => {
    try {
      const nextAudit = auditEmail(subject, body, sender);
      const nextPreview = buildAutoTrimPreview(subject, body, sender);
      return { audit: nextAudit, preview: nextPreview };
    } catch (err) {
      return { errorKey: errorKeyForError(err) };
    }
  }, [subject, body, sender]);

  const handleLoadPreset = (presetId: PresetId) => {
    const preset = EMAIL_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    setSender(preset.sender);
    setSubject(preset.subject);
    setBody(preset.body);
    setActivePreset(presetId);
    setLastTrimNotice(null);
  };

  const handleReset = () => {
    handleLoadPreset(defaultPreset.id);
  };

  const handleClear = () => {
    setSubject('');
    setBody('');
    setActivePreset(null);
    setLastTrimNotice(null);
  };

  const handleAutoTrim = () => {
    if (!preview || !preview.hasChanges) return;
    setSubject(preview.trimmedSubject);
    setBody(preview.trimmedBody);
    setActivePreset(null);
    setLastTrimNotice(preview.replacementsApplied);
  };

  const handleReplaceOne = (match: JargonMatch) => {
    setBody((prev) => applySingleReplacement(prev, match));
    setActivePreset(null);
    setLastTrimNotice(1);
  };

  const toggleLayer = (kind: SpanKind) => {
    setVisibleLayers((prev) => ({ ...prev, [kind]: !prev[kind] }));
  };

  const copyPayload = useMemo<string>(() => {
    const outSubject = preview?.hasChanges ? preview.trimmedSubject : subject;
    const outBody = preview?.hasChanges ? preview.trimmedBody : body;
    if (!outSubject.trim() && !outBody.trim()) return '';
    if (!outSubject.trim()) return outBody.trim();
    return `${ui.copySubjectPrefix}: ${outSubject.trim()}\n\n${outBody.trim()}`;
  }, [preview, subject, body, ui.copySubjectPrefix]);

  const layerKinds: SpanKind[] = ['jargon', 'hedge', 'spam', 'pronoun'];

  const diagnostics = useMemo(() => {
    if (!audit) return [];
    const wordDim = audit.dimensions.find((d) => d.key === 'wordCount')!;
    const gradeDim = audit.dimensions.find((d) => d.key === 'readingGrade')!;
    const pronounDim = audit.dimensions.find((d) => d.key === 'pronounRatio')!;
    const jargonDim = audit.dimensions.find((d) => d.key === 'jargon')!;
    const spamDim = audit.dimensions.find((d) => d.key === 'spamRisk')!;
    const ctaDim = audit.dimensions.find((d) => d.key === 'ctaFocus')!;

    return [
      {
        key: 'wordCount',
        title: ui.diagWordCount,
        value: `${formatNumber(lang, audit.wordCount)} ${ui.wordsUnit}`,
        sub: `${formatNumber(lang, audit.readTimeSeconds)} ${ui.secUnit} · ${ui.targetWordCount}`,
        status: wordDim.status,
      },
      {
        key: 'readingGrade',
        title: ui.diagReadingGrade,
        value: `${ui.gradePrefix} ${formatNumber(lang, audit.readingGrade)}`,
        sub: `${formatNumber(lang, audit.sentenceCount)} ${ui.sentencesUnit} · ${ui.targetGrade}`,
        status: gradeDim.status,
      },
      {
        key: 'pronounRatio',
        title: ui.diagPronouns,
        value: formatRatio(lang, audit.youCount, audit.iWeCount, audit.youToIRatio, ui),
        sub: `${ui.youLabel} ${formatNumber(lang, audit.youCount)} / ${ui.iWeLabel} ${formatNumber(lang, audit.iWeCount)} · ${formatPercent(lang, audit.youShare)}`,
        status: pronounDim.status,
      },
      {
        key: 'jargon',
        title: ui.diagJargon,
        value: formatNumber(lang, audit.jargonMatches.length),
        sub: `${formatNumber(lang, audit.jargonCount)} ${ui.jargonWord} · ${formatNumber(lang, audit.hedgeCount)} ${ui.hedgeWord}`,
        status: jargonDim.status,
      },
      {
        key: 'spamRisk',
        title: ui.diagSpam,
        value: formatNumber(lang, audit.spam.totalFlags),
        sub: `${formatNumber(lang, audit.spam.allCapsWords.length)} ${ui.capsUnit} · ${formatNumber(lang, audit.spam.exclamationCount)} ! · ${formatNumber(lang, audit.spam.linkCount)} ${ui.linksUnit}`,
        status: spamDim.status,
      },
      {
        key: 'ctaFocus',
        title: ui.diagCta,
        value: formatNumber(lang, audit.ctaCount),
        sub: `${formatNumber(lang, audit.questionCount)} ${ui.questionsUnit} · ${ui.targetCta}`,
        status: ctaDim.status,
      },
    ];
  }, [audit, lang, ui]);

  return (
    <div className="stack" dir={dir}>
      {/* Starter Presets Bar */}
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <span className="meta" style={{ fontWeight: 600 }}>
            {ui.presetsLabel}
          </span>
          <span className="meta">
            {formatNumber(lang, JARGON_DICTIONARY_COUNT)} {ui.dictionaryMeta}
          </span>
        </div>
        <div className="actions">
          {EMAIL_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={activePreset === preset.id ? 'btn primary' : 'btn'}
              onClick={() => handleLoadPreset(preset.id)}
            >
              {ui[PRESET_KEYS[preset.id]]}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split Clinic Workspace */}
      <div className="split">
        {/* Editor Panel */}
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2>{ui.editorHeading}</h2>
            {audit && !audit.isEmpty && (
              <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatNumber(lang, audit.wordCount)} {ui.wordsUnit} ·{' '}
                {formatNumber(lang, audit.readTimeSeconds)} {ui.secUnit}
              </span>
            )}
          </div>

          <label className="stack" style={{ gap: '0.3rem' }}>
            <span className="meta">{ui.senderLabel}</span>
            <input
              type="text"
              aria-label={ui.senderLabel}
              placeholder={ui.senderPlaceholder}
              value={sender}
              onChange={(e) => setSender(e.target.value)}
            />
          </label>

          <label className="stack" style={{ gap: '0.3rem' }}>
            <span className="row" style={{ gap: '0.5rem' }}>
              <span>{ui.subjectLabel}</span>
              <span
                className="meta"
                style={{
                  fontVariantNumeric: 'tabular-nums',
                  color: subject.trim().length > SUBJECT_MOBILE_MAX ? COLOR_WARN : undefined,
                }}
              >
                {formatNumber(lang, subject.trim().length)} / {formatNumber(lang, SUBJECT_MOBILE_MAX)}{' '}
                {ui.charsUnit}
              </span>
            </span>
            <input
              type="text"
              aria-label={ui.subjectLabel}
              placeholder={ui.subjectPlaceholder}
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                setActivePreset(null);
              }}
            />
          </label>

          <label className="stack" style={{ gap: '0.3rem' }}>
            <span>{ui.bodyLabel}</span>
            <textarea
              aria-label={ui.bodyLabel}
              rows={11}
              placeholder={ui.bodyPlaceholder}
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
                setActivePreset(null);
                setLastTrimNotice(null);
              }}
              style={{ lineHeight: 1.55 }}
            />
          </label>

          <div className="actions">
            <button
              type="button"
              className="btn primary"
              disabled={!preview || !preview.hasChanges}
              onClick={handleAutoTrim}
            >
              <IconWand size={18} aria-hidden />
              {ui.autoTrimBtn}
            </button>
            <Copy common={common} text={copyPayload}>
              {preview?.hasChanges ? ui.copyTrimmedBtn : ui.copyEmailBtn}
            </Copy>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRestore size={18} aria-hidden />
              {ui.resetBtn}
            </button>
            <button
              type="button"
              className="btn"
              disabled={!subject && !body}
              onClick={handleClear}
            >
              <IconTrash size={18} aria-hidden />
              {ui.clearBtn}
            </button>
          </div>

          {lastTrimNotice !== null && (
            <p
              aria-live="polite"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                color: COLOR_GOOD,
                fontWeight: 600,
                fontSize: '0.9rem',
              }}
            >
              <IconCircleCheck size={17} aria-hidden />
              {ui.trimDoneNotice.replace('{n}', formatNumber(lang, lastTrimNotice))}
            </p>
          )}

          {errorKey && (
            <p role="alert" style={{ color: COLOR_BAD, fontWeight: 600 }}>
              {ui[errorKey]}
            </p>
          )}
        </div>

        {/* Scorecard + Auto-Trim Diff + Mobile Preview Panel */}
        <div className="panel stack" aria-live="polite">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2>{ui.scoreHeading}</h2>
            {audit && !audit.isEmpty && (
              <span
                style={{
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  padding: '0.18rem 0.6rem',
                  borderRadius: '999px',
                  border: `1px solid ${bandColor(audit.band)}`,
                  color: bandColor(audit.band),
                }}
              >
                {ui[BAND_KEYS[audit.band]]}
              </span>
            )}
          </div>

          {errorKey ? (
            <p role="alert" style={{ color: COLOR_BAD }}>
              {ui[errorKey]}
            </p>
          ) : !audit || audit.isEmpty ? (
            <p className="meta">{ui.statusEmpty}</p>
          ) : (
            <>
              <ScoreGaugeSvg lang={lang} audit={audit} ui={ui} />

              {/* One-Click Auto-Trim Impact Card */}
              {preview && preview.hasChanges ? (
                <div
                  className="stack"
                  style={{
                    gap: '0.5rem',
                    padding: '0.8rem 0.9rem',
                    borderRadius: '0.6rem',
                    border: `1px solid ${COLOR_GOOD}`,
                    backgroundColor: 'rgba(22, 163, 74, 0.08)',
                  }}
                >
                  <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                    <strong
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        fontSize: '0.9rem',
                        color: COLOR_GOOD,
                      }}
                    >
                      <IconSparkles size={16} aria-hidden />
                      {ui.trimPreviewHeading}
                    </strong>
                    <span className="meta" style={{ fontWeight: 600 }}>
                      {ui.trimFoundCount.replace(
                        '{n}',
                        formatNumber(lang, preview.replacementsApplied),
                      )}
                    </span>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 7.5rem), 1fr))',
                      gap: '0.45rem',
                      fontVariantNumeric: 'tabular-nums',
                      fontSize: '0.85rem',
                    }}
                  >
                    <div className="stat">
                      <span>{ui.diffWordsLabel}</span>
                      <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                        {formatNumber(lang, preview.before.wordCount)}
                        <IconArrowRight size={13} aria-hidden />
                        {formatNumber(lang, preview.after.wordCount)}
                      </strong>
                    </div>
                    <div className="stat">
                      <span>{ui.diffGradeLabel}</span>
                      <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                        {formatNumber(lang, preview.before.readingGrade)}
                        <IconArrowRight size={13} aria-hidden />
                        {formatNumber(lang, preview.after.readingGrade)}
                      </strong>
                    </div>
                    <div className="stat">
                      <span>{ui.diffScoreLabel}</span>
                      <strong
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.2rem',
                          color: COLOR_GOOD,
                        }}
                      >
                        {formatNumber(lang, preview.before.score)}
                        <IconArrowRight size={13} aria-hidden />
                        {formatNumber(lang, preview.after.score)}
                      </strong>
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    fontSize: '0.88rem',
                    color: COLOR_GOOD,
                    fontWeight: 600,
                    padding: '0.55rem 0.75rem',
                    borderRadius: '0.5rem',
                    border: `1px solid ${COLOR_GOOD}`,
                    backgroundColor: 'rgba(22, 163, 74, 0.07)',
                  }}
                >
                  <IconCheck size={16} aria-hidden />
                  {ui.noTrimNeeded}
                </div>
              )}

              {/* Mobile Inbox Preview Card */}
              <div
                className="stack"
                style={{
                  gap: '0.45rem',
                  padding: '0.8rem 0.9rem',
                  borderRadius: '0.6rem',
                  border: '1px solid var(--border, rgba(128, 128, 128, 0.3))',
                }}
              >
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                  <span
                    className="meta"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      fontWeight: 700,
                    }}
                  >
                    <IconDeviceMobile size={16} aria-hidden />
                    {ui.mobilePreviewHeading}
                  </span>
                  <span
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      padding: '0.1rem 0.45rem',
                      borderRadius: '999px',
                      border: `1px solid ${statusColor(audit.mobilePreview.subjectStatus)}`,
                      color: statusColor(audit.mobilePreview.subjectStatus),
                    }}
                  >
                    {audit.mobilePreview.isSubjectTruncated
                      ? ui.subjectTruncated
                      : audit.mobilePreview.subjectChars === 0
                        ? ui.subjectMissing
                        : ui.subjectFits}
                  </span>
                </div>

                <div
                  style={{
                    display: 'flex',
                    gap: '0.65rem',
                    alignItems: 'flex-start',
                    padding: '0.65rem 0.75rem',
                    borderRadius: '0.55rem',
                    border: '1px solid rgba(128, 128, 128, 0.25)',
                    backgroundColor: 'rgba(128, 128, 128, 0.05)',
                    minWidth: 0,
                  }}
                >
                  <div
                    aria-hidden
                    style={{
                      width: '2.15rem',
                      height: '2.15rem',
                      borderRadius: '999px',
                      backgroundColor: COLOR_PRONOUN,
                      color: '#fff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      flexShrink: 0,
                    }}
                  >
                    {audit.mobilePreview.initials}
                  </div>
                  <div style={{ minWidth: 0, flex: 1, overflowWrap: 'anywhere' }}>
                    <div className="row" style={{ gap: '0.4rem' }}>
                      <strong style={{ fontSize: '0.88rem' }}>{audit.mobilePreview.sender}</strong>
                      <span className="meta" style={{ fontSize: '0.74rem', flexShrink: 0 }}>
                        {ui.mobileTimeSample}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.88rem', lineHeight: 1.35, fontWeight: 700 }}>
                      {audit.mobilePreview.visibleSubject || ui.subjectMissing}
                      {audit.mobilePreview.hiddenSubject && (
                        <span style={{ opacity: 0.34, textDecoration: 'line-through', fontWeight: 400 }}>
                          {audit.mobilePreview.hiddenSubject}
                        </span>
                      )}
                    </div>
                    <div className="meta" style={{ fontSize: '0.8rem', lineHeight: 1.35 }}>
                      {audit.mobilePreview.snippet}
                      {audit.mobilePreview.isSnippetTruncated ? '…' : ''}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* 6 Real Outbound Diagnostics */}
      {audit && !errorKey && !audit.isEmpty && (
        <div className="panel stack">
          <h2>{ui.diagnosticsHeading}</h2>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 13rem), 1fr))',
              gap: '0.75rem',
            }}
          >
            {diagnostics.map((item) => {
              const clr = statusColor(item.status);
              return (
                <div
                  key={item.key}
                  className="stat"
                  style={{
                    border: `1px solid ${clr}`,
                    borderRadius: '0.6rem',
                    padding: '0.7rem 0.85rem',
                    gap: '0.25rem',
                    minWidth: 0,
                  }}
                >
                  <div className="row" style={{ gap: '0.35rem', alignItems: 'center' }}>
                    <span className="meta" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                      {item.title}
                    </span>
                    <span
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        color: clr,
                        border: `1px solid ${clr}`,
                        borderRadius: '999px',
                        padding: '0.06rem 0.42rem',
                        flexShrink: 0,
                      }}
                    >
                      {ui[STATUS_KEYS[item.status]]}
                    </span>
                  </div>
                  <strong style={{ fontSize: '1.25rem', fontVariantNumeric: 'tabular-nums' }}>
                    {item.value}
                  </strong>
                  <span className="meta" style={{ fontSize: '0.75rem' }}>
                    {item.sub}
                  </span>
                </div>
              );
            })}
          </div>

          {audit.spam.totalFlags > 0 && (
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.5rem',
                padding: '0.65rem 0.85rem',
                borderRadius: '0.55rem',
                border: `1px solid ${COLOR_BAD}`,
                backgroundColor: 'rgba(220, 38, 38, 0.08)',
                fontSize: '0.86rem',
              }}
            >
              <IconAlertTriangle size={18} color={COLOR_BAD} style={{ flexShrink: 0, marginTop: '0.1rem' }} aria-hidden />
              <div>
                <strong>{ui.spamSummaryTitle}:</strong>{' '}
                <span>
                  {[
                    audit.spam.allCapsWords.length > 0
                      ? `${ui.capsUnit}: ${audit.spam.allCapsWords.slice(0, 5).join(', ')}`
                      : '',
                    audit.spam.exclamationCount > 1
                      ? `${formatNumber(lang, audit.spam.exclamationCount)} !`
                      : '',
                    audit.spam.linkCount > 1
                      ? `${formatNumber(lang, audit.spam.linkCount)} ${ui.linksUnit}`
                      : '',
                    audit.spam.hasDollarStack ? ui.dollarStackFlag : '',
                  ]
                    .filter(Boolean)
                    .join(' · ') || ui.spamPhraseOnlyHint}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Inline Highlighted Diagnostic View */}
      {audit && !errorKey && !audit.isEmpty && (
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2>{ui.highlightHeading}</h2>
            <span className="meta">{ui.highlightHint}</span>
          </div>

          <div className="actions" style={{ gap: '0.45rem' }}>
            {layerKinds.map((kind) => {
              const active = visibleLayers[kind];
              const style = SPAN_STYLES[kind];
              return (
                <button
                  key={kind}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleLayer(kind)}
                  style={{
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    padding: '0.25rem 0.65rem',
                    borderRadius: '999px',
                    cursor: 'pointer',
                    border: `1px solid ${active ? style.border : 'var(--border, rgba(128,128,128,0.4))'}`,
                    backgroundColor: active ? style.bg : 'transparent',
                    color: active ? style.text : 'inherit',
                    opacity: active ? 1 : 0.65,
                  }}
                >
                  {ui[SPAN_LABEL_KEYS[kind]]}
                </button>
              );
            })}
          </div>

          <div
            style={{
              padding: '0.95rem 1.05rem',
              borderRadius: '0.6rem',
              border: '1px solid var(--border, rgba(128, 128, 128, 0.3))',
              lineHeight: 1.85,
              whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere',
              fontSize: '0.96rem',
            }}
          >
            {audit.segments.map((seg, idx) => {
              if (!seg.kind || !visibleLayers[seg.kind]) {
                return <span key={idx}>{seg.text}</span>;
              }
              const style = SPAN_STYLES[seg.kind];
              return (
                <mark
                  key={idx}
                  title={
                    seg.replacement !== undefined
                      ? seg.replacement
                        ? `${ui.replaceWithPrefix} ${seg.replacement}`
                        : ui.removePhraseAction
                      : ui[SPAN_LABEL_KEYS[seg.kind]]
                  }
                  style={{
                    backgroundColor: style.bg,
                    borderBottom: `2px solid ${style.border}`,
                    color: 'inherit',
                    borderRadius: '0.2rem',
                    padding: '0.02rem 0.14rem',
                  }}
                >
                  {seg.text}
                </mark>
              );
            })}
          </div>
        </div>
      )}

      {/* One-Click Jargon & Hedge Replacer Table */}
      {audit && !errorKey && !audit.isEmpty && (
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconScissors size={20} aria-hidden />
              {ui.jargonTableHeading}
            </h2>
            <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {formatNumber(lang, audit.jargonMatches.length)} {ui.foundUnit}
            </span>
          </div>

          {audit.jargonMatches.length === 0 ? (
            <p style={{ color: COLOR_GOOD, fontWeight: 600 }}>{ui.noJargonFound}</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colPhrase}</th>
                    <th>{ui.colType}</th>
                    <th>{ui.colSuggestion}</th>
                    <th>{ui.colAction}</th>
                  </tr>
                </thead>
                <tbody>
                  {audit.jargonMatches.map((match, idx) => {
                    const style = SPAN_STYLES[match.kind];
                    return (
                      <tr key={`${match.ruleId}-${match.start}-${idx}`}>
                        <td>
                          <code className="output" dir="ltr">
                            {match.matchedText}
                          </code>
                        </td>
                        <td>
                          <span
                            style={{
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              padding: '0.12rem 0.45rem',
                              borderRadius: '999px',
                              border: `1px solid ${style.border}`,
                              backgroundColor: style.bg,
                              color: style.text,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {match.kind === 'jargon' ? ui.typeJargon : ui.typeHedge}
                          </span>
                        </td>
                        <td>
                          {match.replacement ? (
                            <code className="output" dir="ltr">
                              {match.replacement}
                            </code>
                          ) : (
                            <span className="meta">{ui.deleteSuggestion}</span>
                          )}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn"
                            style={{ padding: '0.28rem 0.65rem', fontSize: '0.82rem' }}
                            onClick={() => handleReplaceOne(match)}
                          >
                            {match.replacement ? ui.replaceBtn : ui.removeBtn}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
