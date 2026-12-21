import { useMemo, useState } from 'react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  analyzeSubject,
  compareVariants,
  MAX_VARIANTS,
  SPAM_CATEGORIES,
  SPAM_TRIGGER_COUNT,
  SUBJECT_PRESETS,
  type ClientId,
  type FitStatus,
  type PresetId,
  type ScoreBand,
  type SpamCategory,
  type SubjectAnalysis,
  type SuggestionKey,
  type SuggestionSeverity,
  type VariantInput,
} from './emailCheck';

const PRESET_LABEL_KEYS: Readonly<Record<PresetId, string>> = {
  cleanNewsletter: 'presetCleanNewsletter',
  personalizedUpdate: 'presetPersonalizedUpdate',
  spammyPromo: 'presetSpammyPromo',
  fakeReplyPhish: 'presetFakeReplyPhish',
};

const BAND_LABEL_KEYS: Readonly<Record<ScoreBand, string>> = {
  excellent: 'bandExcellent',
  good: 'bandGood',
  caution: 'bandCaution',
  risky: 'bandRisky',
};

const CLIENT_LABEL_KEYS: Readonly<Record<ClientId, string>> = {
  gmailDesktop: 'clientGmailDesktop',
  gmailMobile: 'clientGmailMobile',
  appleMailIos: 'clientAppleMailIos',
  outlookDesktop: 'clientOutlookDesktop',
};

const FIT_LABEL_KEYS: Readonly<Record<FitStatus, string>> = {
  optimal: 'fitOptimal',
  tight: 'fitTight',
  truncated: 'fitTruncated',
};

const CATEGORY_LABEL_KEYS: Readonly<Record<SpamCategory, string>> = {
  urgency: 'catUrgency',
  money: 'catMoney',
  free: 'catFree',
  hype: 'catHype',
  suspicious: 'catSuspicious',
};

const SUGGESTION_KEYS: Readonly<Record<SuggestionKey, string>> = {
  fakeReply: 'sugFakeReply',
  spamTriggersHigh: 'sugSpamTriggersHigh',
  spamTriggersSome: 'sugSpamTriggersSome',
  excessiveCaps: 'sugExcessiveCaps',
  capsWarning: 'sugCapsWarning',
  punctStack: 'sugPunctStack',
  tooManyExclamations: 'sugTooManyExclamations',
  dollarStack: 'sugDollarStack',
  tooManyEmojis: 'sugTooManyEmojis',
  subjectTooShort: 'sugSubjectTooShort',
  subjectTruncatedMobile: 'sugSubjectTruncatedMobile',
  subjectTruncatedDesktop: 'sugSubjectTruncatedDesktop',
  missingPreheader: 'sugMissingPreheader',
  preheaderTooLong: 'sugPreheaderTooLong',
  addPersonalizationOrNumber: 'sugAddPersonalizationOrNumber',
  greatLength: 'sugGreatLength',
  cleanDeliverability: 'sugCleanDeliverability',
};

const SEVERITY_LABEL_KEYS: Readonly<Record<SuggestionSeverity, string>> = {
  high: 'sevHigh',
  medium: 'sevMedium',
  low: 'sevLow',
  tip: 'sevTip',
  good: 'sevGood',
};

const CATEGORY_COLORS: Readonly<Record<SpamCategory, { border: string; bg: string; text: string }>> = {
  urgency: {
    border: '#d97706',
    bg: 'rgba(217, 119, 6, 0.14)',
    text: '#b45309',
  },
  money: {
    border: '#0f766e',
    bg: 'rgba(15, 118, 110, 0.14)',
    text: '#0f766e',
  },
  free: {
    border: '#7c3aed',
    bg: 'rgba(124, 58, 237, 0.14)',
    text: '#6d28d9',
  },
  hype: {
    border: '#c2410c',
    bg: 'rgba(194, 65, 12, 0.14)',
    text: '#c2410c',
  },
  suspicious: {
    border: '#dc2626',
    bg: 'rgba(220, 38, 38, 0.14)',
    text: '#b91c1c',
  },
};

const COLOR_GOOD = '#16a34a';
const COLOR_WARN = '#d97706';
const COLOR_BAD = '#dc2626';
const COLOR_INFO = '#2563eb';
const COLOR_MUTED = 'rgba(128, 128, 128, 0.35)';

function bandColor(band: ScoreBand): string {
  if (band === 'excellent' || band === 'good') return COLOR_GOOD;
  if (band === 'caution') return COLOR_WARN;
  return COLOR_BAD;
}

function fitColor(status: FitStatus): string {
  if (status === 'optimal') return COLOR_GOOD;
  if (status === 'tight') return COLOR_WARN;
  return COLOR_BAD;
}

function severityColor(severity: SuggestionSeverity): string {
  if (severity === 'high') return COLOR_BAD;
  if (severity === 'medium') return COLOR_WARN;
  if (severity === 'low') return '#64748b';
  if (severity === 'tip') return COLOR_INFO;
  return COLOR_GOOD;
}

function formatSuggestion(
  key: SuggestionKey,
  ui: Record<string, string>,
  lang: AppProps['lang'],
  value?: number,
): string {
  const template = ui[SUGGESTION_KEYS[key]] ?? key;
  if (value === undefined) return template;
  return template.replace('{n}', formatNumber(lang, value));
}

function errorKeyForMessage(err: unknown): string {
  if (err instanceof Error) {
    if (err.message === 'subjectTooLong') return 'errorSubjectTooLong';
    if (err.message === 'preheaderTooLong') return 'errorPreheaderTooLong';
    if (err.message === 'senderTooLong') return 'errorSenderTooLong';
  }
  return 'errorSubjectTooLong';
}

const VARIANT_LETTERS = ['A', 'B', 'C', 'D'] as const;

export default function App({ lang, ui, common }: AppProps) {
  const defaultPreset = SUBJECT_PRESETS[0]!;
  const [sender, setSender] = useState<string>(defaultPreset.sender);
  const [subject, setSubject] = useState<string>(defaultPreset.subject);
  const [preheader, setPreheader] = useState<string>(defaultPreset.preheader);

  const [variants, setVariants] = useState<VariantInput[]>([
    {
      id: 'v1',
      label: 'A',
      subject: SUBJECT_PRESETS[0]!.subject,
      preheader: SUBJECT_PRESETS[0]!.preheader,
    },
    {
      id: 'v2',
      label: 'B',
      subject: SUBJECT_PRESETS[1]!.subject,
      preheader: SUBJECT_PRESETS[1]!.preheader,
    },
    {
      id: 'v3',
      label: 'C',
      subject: SUBJECT_PRESETS[2]!.subject,
      preheader: SUBJECT_PRESETS[2]!.preheader,
    },
  ]);

  const { analysis, errorKey } = useMemo<{ analysis?: SubjectAnalysis; errorKey?: string }>(() => {
    try {
      return { analysis: analyzeSubject(subject, preheader, sender) };
    } catch (err) {
      return { errorKey: errorKeyForMessage(err) };
    }
  }, [subject, preheader, sender]);

  const rankedVariants = useMemo(() => {
    try {
      return compareVariants(variants, sender);
    } catch {
      return [];
    }
  }, [variants, sender]);

  const handleLoadPreset = (presetId: PresetId) => {
    const preset = SUBJECT_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    setSender(preset.sender);
    setSubject(preset.subject);
    setPreheader(preset.preheader);
  };

  const handleAddVariant = () => {
    setVariants((prev) => {
      if (prev.length >= MAX_VARIANTS) return prev;
      const nextLetter = VARIANT_LETTERS[prev.length] ?? String(prev.length + 1);
      return [
        ...prev,
        {
          id: `v${Date.now()}-${prev.length}`,
          label: nextLetter,
          subject: '',
          preheader: '',
        },
      ];
    });
  };

  const handleUpdateVariant = (id: string, field: 'subject' | 'preheader', value: string) => {
    setVariants((prev) => prev.map((v) => (v.id === id ? { ...v, [field]: value } : v)));
  };

  const handleRemoveVariant = (id: string) => {
    setVariants((prev) =>
      prev
        .filter((v) => v.id !== id)
        .map((v, idx) => ({ ...v, label: VARIANT_LETTERS[idx] ?? String(idx + 1) })),
    );
  };

  const reportText = useMemo<string>(() => {
    if (!analysis || analysis.isEmpty) return '';
    const bandLabel = ui[BAND_LABEL_KEYS[analysis.band]] ?? analysis.band;
    const clientLines = analysis.previews.map((p) => {
      const name = ui[CLIENT_LABEL_KEYS[p.id]] ?? p.id;
      const state = p.isSubjectTruncated ? ui.reportTruncated : ui.reportFits;
      return `- ${name}: ${state} (${formatNumber(lang, p.subjectPx)} / ${formatNumber(lang, p.maxSubjectPx)} ${ui.pxUnit})`;
    });
    const triggerList =
      analysis.matches.length > 0
        ? analysis.matches
            .map((m) => `${m.matchedText} [${ui[CATEGORY_LABEL_KEYS[m.category]]}]`)
            .join(', ')
        : ui.noTriggersFound;

    return [
      `${ui.subjectLabel}: ${analysis.subject}`,
      `${ui.reportScore}: ${formatNumber(lang, analysis.score)}/100 (${bandLabel})`,
      `${ui.statChars}: ${formatNumber(lang, analysis.heuristics.charCount)} | ${ui.statPixels}: ${formatNumber(lang, analysis.heuristics.pixelWidth)} ${ui.pxUnit}`,
      `${ui.reportTriggers} (${formatNumber(lang, analysis.matches.length)}): ${triggerList}`,
      `${ui.reportClients}:`,
      ...clientLines,
    ].join('\n');
  }, [analysis, lang, ui]);

  const penaltyItems = useMemo(() => {
    if (!analysis) return [];
    const pb = analysis.penaltyBreakdown;
    const list: { label: string; value: number }[] = [];
    if (pb.triggers > 0) list.push({ label: ui.penTriggers, value: pb.triggers });
    if (pb.caps > 0) list.push({ label: ui.penCaps, value: pb.caps });
    if (pb.punctuation > 0) list.push({ label: ui.penPunctuation, value: pb.punctuation });
    if (pb.fakeReply > 0) list.push({ label: ui.penFakeReply, value: pb.fakeReply });
    if (pb.emoji > 0) list.push({ label: ui.penEmoji, value: pb.emoji });
    if (pb.length > 0) list.push({ label: ui.penLength, value: pb.length });
    return list;
  }, [analysis, ui]);

  const bonusItems = useMemo(() => {
    if (!analysis) return [];
    const bb = analysis.bonusBreakdown;
    const list: { label: string; value: number }[] = [];
    if (bb.length > 0) list.push({ label: ui.bonLength, value: bb.length });
    if (bb.clean > 0) list.push({ label: ui.bonClean, value: bb.clean });
    if (bb.personalization > 0) list.push({ label: ui.bonPersonalization, value: bb.personalization });
    if (bb.numbers > 0) list.push({ label: ui.bonNumbers, value: bb.numbers });
    if (bb.preheader > 0) list.push({ label: ui.bonPreheader, value: bb.preheader });
    return list;
  }, [analysis, ui]);

  const previewSenderFallback = sender.trim() || ui.defaultSender;

  return (
    <div className="stack">
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <span className="meta">{ui.presetsLabel}</span>
          <span className="meta">
            {formatNumber(lang, SPAM_TRIGGER_COUNT)} {ui.dictionaryInfo}
          </span>
        </div>
        <div className="actions">
          {SUBJECT_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={subject === preset.subject && preheader === preset.preheader ? 'btn primary' : 'btn'}
              onClick={() => handleLoadPreset(preset.id)}
            >
              {ui[PRESET_LABEL_KEYS[preset.id]]}
            </button>
          ))}
        </div>
      </div>

      <div className="split">
        <div className="panel stack">
          <label className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta">{ui.senderLabel}</span>
            <input
              type="text"
              aria-label={ui.senderLabel}
              placeholder={ui.senderPlaceholder}
              value={sender}
              onChange={(e) => setSender(e.target.value)}
            />
          </label>

          <label className="stack" style={{ gap: '0.35rem' }}>
            <span className="row" style={{ gap: '0.5rem' }}>
              <span>{ui.subjectLabel}</span>
              <span className="meta">
                {analysis
                  ? `${formatNumber(lang, analysis.heuristics.charCount)} ${ui.charUnit} · ${formatNumber(lang, analysis.heuristics.pixelWidth)} ${ui.pxUnit}`
                  : ''}
              </span>
            </span>
            <textarea
              aria-label={ui.subjectLabel}
              rows={2}
              placeholder={ui.subjectPlaceholder}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
          </label>

          <label className="stack" style={{ gap: '0.35rem' }}>
            <span className="row" style={{ gap: '0.5rem' }}>
              <span className="meta">{ui.preheaderLabel}</span>
              <span className="meta">
                {analysis
                  ? `${formatNumber(lang, analysis.heuristics.preheaderCharCount)} ${ui.charUnit}`
                  : ''}
              </span>
            </span>
            <textarea
              aria-label={ui.preheaderLabel}
              rows={2}
              placeholder={ui.preheaderPlaceholder}
              value={preheader}
              onChange={(e) => setPreheader(e.target.value)}
            />
          </label>

          <div className="actions">
            <button
              type="button"
              className="btn"
              disabled={!subject && !preheader && !sender}
              onClick={() => {
                setSender('');
                setSubject('');
                setPreheader('');
              }}
            >
              {ui.clear}
            </button>
            <Copy common={common} text={reportText}>
              {ui.copyReport}
            </Copy>
          </div>

          {errorKey && (
            <p role="alert" style={{ color: COLOR_BAD, fontWeight: 600 }}>
              {ui[errorKey]}
            </p>
          )}
        </div>

        <div className="panel stack" aria-live="polite">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2>{ui.scoreHeading}</h2>
            {analysis && !analysis.isEmpty && (
              <span
                className="meta"
                style={{
                  fontWeight: 700,
                  color: bandColor(analysis.band),
                }}
              >
                {formatNumber(lang, analysis.score)} / 100 · {ui[BAND_LABEL_KEYS[analysis.band]]}
              </span>
            )}
          </div>

          {errorKey ? (
            <p role="alert" style={{ color: COLOR_BAD }}>
              {ui[errorKey]}
            </p>
          ) : !analysis || analysis.isEmpty ? (
            <p className="meta">{ui.statusEmpty}</p>
          ) : (
            <>
              <div
                role="progressbar"
                aria-label={ui.scoreHeading}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={analysis.score}
                style={{
                  width: '100%',
                  height: '0.65rem',
                  borderRadius: '999px',
                  backgroundColor: 'var(--border, rgba(128, 128, 128, 0.22))',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${analysis.score}%`,
                    height: '100%',
                    backgroundColor: bandColor(analysis.band),
                    transition: 'width 160ms ease',
                  }}
                />
              </div>

              <div className="pair">
                <div className="stat">
                  <span>{ui.statChars}</span>
                  <strong>{formatNumber(lang, analysis.heuristics.charCount)}</strong>
                </div>
                <div className="stat">
                  <span>{ui.statPixels}</span>
                  <strong>
                    {formatNumber(lang, analysis.heuristics.pixelWidth)} {ui.pxUnit}
                  </strong>
                </div>
              </div>

              <div className="pair">
                <div className="stat">
                  <span>{ui.statTriggers}</span>
                  <strong style={{ color: analysis.matches.length > 0 ? COLOR_BAD : COLOR_GOOD }}>
                    {formatNumber(lang, analysis.matches.length)}
                  </strong>
                </div>
                <div className="stat">
                  <span>{ui.statCapsRatio}</span>
                  <strong
                    style={{
                      color:
                        analysis.heuristics.letterCount >= 6 && analysis.heuristics.capsRatio >= 0.45
                          ? COLOR_BAD
                          : undefined,
                    }}
                  >
                    {formatNumber(lang, Math.round(analysis.heuristics.capsRatio * 100))}%
                  </strong>
                </div>
              </div>

              <div className="pair">
                <div className="stat">
                  <span>{ui.statTruncated}</span>
                  <strong>
                    {formatNumber(lang, analysis.truncatedClientCount)} /{' '}
                    {formatNumber(lang, analysis.previews.length)}
                  </strong>
                </div>
                <div className="stat">
                  <span>{ui.statWords}</span>
                  <strong>{formatNumber(lang, analysis.heuristics.wordCount)}</strong>
                </div>
              </div>

              {(penaltyItems.length > 0 || bonusItems.length > 0) && (
                <div className="stack" style={{ gap: '0.4rem' }}>
                  {penaltyItems.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', alignItems: 'center' }}>
                      <span className="meta" style={{ fontWeight: 600 }}>
                        {ui.penaltyLabel}:
                      </span>
                      {penaltyItems.map((item) => (
                        <span
                          key={item.label}
                          style={{
                            fontSize: '0.8rem',
                            padding: '0.15rem 0.5rem',
                            borderRadius: '999px',
                            border: `1px solid ${COLOR_BAD}`,
                            backgroundColor: 'rgba(220, 38, 38, 0.08)',
                            color: COLOR_BAD,
                          }}
                        >
                          {item.label} −{formatNumber(lang, item.value)}
                        </span>
                      ))}
                    </div>
                  )}
                  {bonusItems.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', alignItems: 'center' }}>
                      <span className="meta" style={{ fontWeight: 600 }}>
                        {ui.bonusLabel}:
                      </span>
                      {bonusItems.map((item) => (
                        <span
                          key={item.label}
                          style={{
                            fontSize: '0.8rem',
                            padding: '0.15rem 0.5rem',
                            borderRadius: '999px',
                            border: `1px solid ${COLOR_GOOD}`,
                            backgroundColor: 'rgba(22, 163, 74, 0.08)',
                            color: COLOR_GOOD,
                          }}
                        >
                          {item.label} +{formatNumber(lang, item.value)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {analysis && !errorKey && !analysis.isEmpty && (
        <div className="panel stack">
          <h2>{ui.previewHeading}</h2>
          <p className="meta">{ui.previewHint}</p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 17rem), 1fr))',
              gap: '0.85rem',
            }}
          >
            {analysis.previews.map((preview) => {
              const pxRatio = Math.min(100, Math.round((preview.subjectPx / preview.maxSubjectPx) * 100));
              const statusClr = fitColor(preview.fitStatus);
              const senderDisplay = preview.isSenderTruncated
                ? preview.visibleSender
                : previewSenderFallback;
              const isDesktopRow = preview.id === 'gmailDesktop';

              return (
                <div
                  key={preview.id}
                  className="stack"
                  style={{
                    gap: '0.5rem',
                    padding: '0.85rem',
                    borderRadius: '0.65rem',
                    border: '1px solid var(--border, rgba(128, 128, 128, 0.3))',
                    minWidth: 0,
                  }}
                >
                  <div className="row" style={{ flexWrap: 'wrap', gap: '0.35rem' }}>
                    <strong>{ui[CLIENT_LABEL_KEYS[preview.id]]}</strong>
                    <span
                      style={{
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        padding: '0.12rem 0.5rem',
                        borderRadius: '999px',
                        border: `1px solid ${statusClr}`,
                        color: statusClr,
                      }}
                    >
                      {ui[FIT_LABEL_KEYS[preview.fitStatus]]}
                    </span>
                  </div>

                  {/* Simulated inbox row */}
                  <div
                    style={{
                      padding: '0.65rem 0.75rem',
                      borderRadius: '0.5rem',
                      border: `1px solid ${COLOR_MUTED}`,
                      backgroundColor: 'rgba(128, 128, 128, 0.05)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.25rem',
                      minWidth: 0,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    <div className="row" style={{ gap: '0.5rem', alignItems: 'center' }}>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          fontWeight: 700,
                          fontSize: '0.85rem',
                          minWidth: 0,
                        }}
                      >
                        <span
                          aria-hidden
                          style={{
                            width: '0.45rem',
                            height: '0.45rem',
                            borderRadius: '999px',
                            backgroundColor: COLOR_INFO,
                            flexShrink: 0,
                          }}
                        />
                        <span>{senderDisplay}</span>
                      </span>
                      <span className="meta" style={{ fontSize: '0.75rem', flexShrink: 0 }}>
                        {ui.timeNow}
                      </span>
                    </div>

                    {isDesktopRow ? (
                      <div style={{ fontSize: '0.9rem', lineHeight: 1.4, minWidth: 0 }}>
                        <strong style={{ fontWeight: 700 }}>{preview.visibleSubject}</strong>
                        {preview.hiddenSubject && (
                          <span style={{ opacity: 0.32, textDecoration: 'line-through' }}>
                            {preview.hiddenSubject}
                          </span>
                        )}{' '}
                        <span className="meta" style={{ fontSize: '0.85rem' }}>
                          — {preview.visiblePreheader || ui.noPreheaderPreview}
                        </span>
                      </div>
                    ) : (
                      <>
                        <div style={{ fontSize: '0.9rem', lineHeight: 1.35, minWidth: 0 }}>
                          <strong style={{ fontWeight: 700 }}>{preview.visibleSubject}</strong>
                          {preview.hiddenSubject && (
                            <span style={{ opacity: 0.32, textDecoration: 'line-through' }}>
                              {preview.hiddenSubject}
                            </span>
                          )}
                        </div>
                        <div className="meta" style={{ fontSize: '0.82rem', lineHeight: 1.35 }}>
                          {preview.visiblePreheader || ui.noPreheaderPreview}
                        </div>
                      </>
                    )}
                  </div>

                  <div className="stack" style={{ gap: '0.2rem' }}>
                    <div className="row meta" style={{ fontSize: '0.78rem', gap: '0.4rem' }}>
                      <span>{ui.limitLabel}</span>
                      <span>
                        {formatNumber(lang, preview.subjectPx)} / {formatNumber(lang, preview.maxSubjectPx)}{' '}
                        {ui.pxUnit} · {formatNumber(lang, analysis.heuristics.charCount)} /{' '}
                        {formatNumber(lang, preview.maxSubjectChars)} {ui.charUnit}
                      </span>
                    </div>
                    <div
                      style={{
                        width: '100%',
                        height: '0.35rem',
                        borderRadius: '999px',
                        backgroundColor: 'var(--border, rgba(128, 128, 128, 0.22))',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${pxRatio}%`,
                          height: '100%',
                          backgroundColor: statusClr,
                        }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {analysis && !errorKey && !analysis.isEmpty && (
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2>{ui.spamHeading}</h2>
            <span className="meta">
              {formatNumber(lang, analysis.matches.length)} / {formatNumber(lang, SPAM_TRIGGER_COUNT)}
            </span>
          </div>
          <p className="meta">{ui.spamHint}</p>

          <div
            style={{
              padding: '0.85rem 1rem',
              borderRadius: '0.55rem',
              border: '1px solid var(--border, rgba(128, 128, 128, 0.3))',
              lineHeight: 1.9,
              fontSize: '1.05rem',
              overflowWrap: 'anywhere',
            }}
          >
            {analysis.segments.map((seg, idx) => {
              if (seg.category) {
                const style = CATEGORY_COLORS[seg.category];
                return (
                  <mark
                    key={idx}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                      padding: '0.05rem 0.38rem',
                      margin: '0 0.08rem',
                      borderRadius: '0.35rem',
                      border: `1px solid ${style.border}`,
                      backgroundColor: style.bg,
                      color: 'inherit',
                    }}
                  >
                    <span style={{ fontWeight: 700 }}>{seg.text}</span>
                    <span
                      style={{
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.02em',
                        color: style.text,
                      }}
                    >
                      {ui[CATEGORY_LABEL_KEYS[seg.category]]}
                    </span>
                  </mark>
                );
              }
              if (seg.isToken) {
                return (
                  <code
                    key={idx}
                    className="output"
                    dir="ltr"
                    title={ui.tokenLabel}
                    style={{
                      padding: '0.05rem 0.35rem',
                      margin: '0 0.08rem',
                      borderRadius: '0.35rem',
                      border: `1px dashed ${COLOR_INFO}`,
                      backgroundColor: 'rgba(37, 99, 235, 0.1)',
                      fontSize: '0.92em',
                    }}
                  >
                    {seg.text}
                  </code>
                );
              }
              return <span key={idx}>{seg.text}</span>;
            })}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            {SPAM_CATEGORIES.map((cat) => {
              const count = analysis.categoryCounts[cat];
              const style = CATEGORY_COLORS[cat];
              return (
                <span
                  key={cat}
                  style={{
                    fontSize: '0.82rem',
                    padding: '0.2rem 0.6rem',
                    borderRadius: '999px',
                    border: `1px solid ${count > 0 ? style.border : COLOR_MUTED}`,
                    backgroundColor: count > 0 ? style.bg : 'transparent',
                    fontWeight: count > 0 ? 700 : 400,
                    opacity: count > 0 ? 1 : 0.72,
                  }}
                >
                  {ui[CATEGORY_LABEL_KEYS[cat]]}: {formatNumber(lang, count)}
                </span>
              );
            })}
          </div>

          {analysis.matches.length === 0 && (
            <p style={{ color: COLOR_GOOD, fontWeight: 600 }}>{ui.noTriggersFound}</p>
          )}
        </div>
      )}

      {analysis && !errorKey && !analysis.isEmpty && (
        <div className="split">
          <div className="panel stack">
            <h2>{ui.heuristicsHeading}</h2>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.metricLabel}</th>
                    <th>{ui.metricValue}</th>
                    <th>{ui.metricStatus}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>{ui.checkFakeReply}</td>
                    <td>{analysis.heuristics.hasFakeReply ? ui.flagDetected : ui.flagNone}</td>
                    <td style={{ color: analysis.heuristics.hasFakeReply ? COLOR_BAD : COLOR_GOOD, fontWeight: 600 }}>
                      {analysis.heuristics.hasFakeReply ? ui.flagRisk : ui.flagPass}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.checkAllCaps}</td>
                    <td>
                      {formatNumber(lang, Math.round(analysis.heuristics.capsRatio * 100))}%
                    </td>
                    <td
                      style={{
                        color:
                          analysis.penaltyBreakdown.caps >= 11
                            ? COLOR_BAD
                            : analysis.penaltyBreakdown.caps > 0
                              ? COLOR_WARN
                              : COLOR_GOOD,
                        fontWeight: 600,
                      }}
                    >
                      {analysis.penaltyBreakdown.caps >= 11
                        ? ui.flagRisk
                        : analysis.penaltyBreakdown.caps > 0
                          ? ui.flagWarn
                          : ui.flagPass}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.checkExclamations}</td>
                    <td>
                      {formatNumber(lang, analysis.heuristics.exclamationCount)} ! /{' '}
                      {formatNumber(lang, analysis.heuristics.questionCount)} ?
                    </td>
                    <td
                      style={{
                        color:
                          analysis.heuristics.hasExclamationStack ||
                          analysis.heuristics.hasQuestionStack ||
                          analysis.heuristics.hasMixedPunctStack
                            ? COLOR_BAD
                            : analysis.heuristics.exclamationCount >= 2
                              ? COLOR_WARN
                              : COLOR_GOOD,
                        fontWeight: 600,
                      }}
                    >
                      {analysis.heuristics.hasExclamationStack ||
                      analysis.heuristics.hasQuestionStack ||
                      analysis.heuristics.hasMixedPunctStack
                        ? ui.flagRisk
                        : analysis.heuristics.exclamationCount >= 2
                          ? ui.flagWarn
                          : ui.flagPass}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.checkDollarStack}</td>
                    <td>{analysis.heuristics.hasDollarStack ? ui.flagDetected : ui.flagNone}</td>
                    <td style={{ color: analysis.heuristics.hasDollarStack ? COLOR_BAD : COLOR_GOOD, fontWeight: 600 }}>
                      {analysis.heuristics.hasDollarStack ? ui.flagRisk : ui.flagPass}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.checkEmojis}</td>
                    <td>{formatNumber(lang, analysis.heuristics.emojiCount)}</td>
                    <td
                      style={{
                        color: analysis.heuristics.emojiCount >= 3 ? COLOR_WARN : COLOR_GOOD,
                        fontWeight: 600,
                      }}
                    >
                      {analysis.heuristics.emojiCount >= 3 ? ui.flagWarn : ui.flagPass}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.checkPersonalization}</td>
                    <td>{formatNumber(lang, analysis.heuristics.personalizationTokens.length)}</td>
                    <td
                      style={{
                        color:
                          analysis.heuristics.personalizationTokens.length > 0 ? COLOR_GOOD : undefined,
                        fontWeight: analysis.heuristics.personalizationTokens.length > 0 ? 600 : 400,
                      }}
                    >
                      {analysis.heuristics.personalizationTokens.length > 0
                        ? ui.flagBonus
                        : ui.flagNone}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.checkNumbers}</td>
                    <td>{analysis.heuristics.hasNumbers ? ui.flagDetected : ui.flagNone}</td>
                    <td
                      style={{
                        color: analysis.heuristics.hasNumbers ? COLOR_GOOD : undefined,
                        fontWeight: analysis.heuristics.hasNumbers ? 600 : 400,
                      }}
                    >
                      {analysis.heuristics.hasNumbers ? ui.flagBonus : ui.flagNone}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.checkPreheaderLen}</td>
                    <td>
                      {formatNumber(lang, analysis.heuristics.preheaderCharCount)} {ui.charUnit}
                    </td>
                    <td
                      style={{
                        color:
                          analysis.bonusBreakdown.preheader > 0
                            ? COLOR_GOOD
                            : analysis.heuristics.preheaderCharCount === 0
                              ? COLOR_WARN
                              : undefined,
                        fontWeight: analysis.bonusBreakdown.preheader > 0 ? 600 : 400,
                      }}
                    >
                      {analysis.bonusBreakdown.preheader > 0
                        ? ui.flagBonus
                        : analysis.heuristics.preheaderCharCount === 0
                          ? ui.flagWarn
                          : ui.flagPass}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel stack">
            <h2>{ui.suggestionsHeading}</h2>
            <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0, gap: '0.55rem' }}>
              {analysis.suggestions.map((sug, idx) => {
                const clr = severityColor(sug.severity);
                return (
                  <li
                    key={`${sug.key}-${idx}`}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '0.55rem',
                      padding: '0.55rem 0.7rem',
                      borderRadius: '0.5rem',
                      border: `1px solid ${clr}`,
                      backgroundColor: 'rgba(128, 128, 128, 0.04)',
                    }}
                  >
                    <span
                      style={{
                        flexShrink: 0,
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        color: clr,
                        paddingTop: '0.15rem',
                      }}
                    >
                      {ui[SEVERITY_LABEL_KEYS[sug.severity]]}
                    </span>
                    <span style={{ minWidth: 0, overflowWrap: 'anywhere', lineHeight: 1.45 }}>
                      {formatSuggestion(sug.key, ui, lang, sug.value)}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}

      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2>{ui.abHeading}</h2>
          <button
            type="button"
            className="btn"
            disabled={variants.length >= MAX_VARIANTS}
            onClick={handleAddVariant}
          >
            {ui.addVariant} ({formatNumber(lang, variants.length)} / {formatNumber(lang, MAX_VARIANTS)})
          </button>
        </div>
        <p className="meta">{ui.abHint}</p>

        <div className="stack" style={{ gap: '0.65rem' }}>
          {variants.map((variant) => (
            <div
              key={variant.id}
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 14rem), 1fr))',
                gap: '0.5rem',
                padding: '0.65rem',
                borderRadius: '0.5rem',
                border: '1px solid var(--border, rgba(128, 128, 128, 0.28))',
                alignItems: 'end',
              }}
            >
              <label className="stack" style={{ gap: '0.25rem' }}>
                <span className="meta" style={{ fontWeight: 600 }}>
                  {ui.variantLabel} {variant.label}
                </span>
                <input
                  type="text"
                  aria-label={`${ui.variantLabel} ${variant.label}`}
                  placeholder={ui.variantSubjectPlaceholder}
                  value={variant.subject}
                  onChange={(e) => handleUpdateVariant(variant.id, 'subject', e.target.value)}
                />
              </label>

              <label className="stack" style={{ gap: '0.25rem' }}>
                <span className="meta">{ui.preheaderLabel}</span>
                <input
                  type="text"
                  aria-label={`${ui.variantLabel} ${variant.label} ${ui.preheaderLabel}`}
                  placeholder={ui.variantPreheaderPlaceholder}
                  value={variant.preheader}
                  onChange={(e) => handleUpdateVariant(variant.id, 'preheader', e.target.value)}
                />
              </label>

              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  disabled={!variant.subject.trim()}
                  onClick={() => {
                    setSubject(variant.subject);
                    setPreheader(variant.preheader);
                  }}
                >
                  {ui.loadToEditor}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={variants.length <= 1}
                  onClick={() => handleRemoveVariant(variant.id)}
                >
                  {ui.removeVariant}
                </button>
              </div>
            </div>
          ))}
        </div>

        {rankedVariants.length === 0 ? (
          <p className="meta">{ui.noRankedVariants}</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colRank}</th>
                  <th>{ui.colVariant}</th>
                  <th>{ui.colScore}</th>
                  <th>{ui.colLength}</th>
                  <th>{ui.colTriggers}</th>
                  <th>{ui.colTruncated}</th>
                </tr>
              </thead>
              <tbody>
                {rankedVariants.map((item) => {
                  const clr = bandColor(item.analysis.band);
                  return (
                    <tr key={item.id}>
                      <td>
                        <strong>#{formatNumber(lang, item.rank)}</strong>
                      </td>
                      <td style={{ minWidth: '12rem', maxWidth: '28rem', overflowWrap: 'anywhere' }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', alignItems: 'center' }}>
                          <strong>
                            {ui.variantLabel} {item.label}
                          </strong>
                          {item.isWinner && (
                            <span
                              style={{
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                padding: '0.1rem 0.45rem',
                                borderRadius: '999px',
                                border: `1px solid ${COLOR_GOOD}`,
                                backgroundColor: 'rgba(22, 163, 74, 0.12)',
                                color: COLOR_GOOD,
                              }}
                            >
                              {ui.variantWinner}
                            </span>
                          )}
                        </div>
                        <div className="meta">{item.analysis.subject}</div>
                      </td>
                      <td>
                        <strong style={{ color: clr }}>
                          {formatNumber(lang, item.analysis.score)} / 100
                        </strong>
                      </td>
                      <td>
                        {formatNumber(lang, item.analysis.heuristics.charCount)} {ui.charUnit} ·{' '}
                        {formatNumber(lang, item.analysis.heuristics.pixelWidth)} {ui.pxUnit}
                      </td>
                      <td style={{ color: item.analysis.matches.length > 0 ? COLOR_BAD : COLOR_GOOD, fontWeight: 600 }}>
                        {formatNumber(lang, item.analysis.matches.length)}
                      </td>
                      <td>
                        {formatNumber(lang, item.analysis.truncatedClientCount)} /{' '}
                        {formatNumber(lang, item.analysis.previews.length)}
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
  );
}
