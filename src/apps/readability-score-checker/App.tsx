import { useMemo, useState, type CSSProperties } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconEye,
  IconFileText,
  IconInfoCircle,
  IconSparkles,
  IconTable,
  IconTrash,
  IconTypography,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  analyzeReadability,
  buildSentenceSegments,
  DEFAULT_HIGHLIGHTS,
  DEFAULT_PRESET_ID,
  formatAnalysisCsv,
  formatAuditReport,
  formatReadingDuration,
  getPresetText,
  HARD_SENTENCE_MIN,
  MAX_TEXT_LENGTH,
  SAMPLE_PRESETS,
  VERY_HARD_SENTENCE_MIN,
  type AudienceId,
  type EaseBandId,
  type HighlightFlags,
  type HighlightKind,
  type PresetId,
  type ReadabilityAnalysis,
  type SentenceAnalysis,
  type SentenceDifficulty,
} from './readability';

type IssueTab = 'swaps' | 'passive' | 'adverbs' | 'complex';

const PRESET_LABEL_KEYS: Record<PresetId, string> = {
  mixed: 'presetMixed',
  guide: 'presetGuide',
  legal: 'presetLegal',
  science: 'presetScience',
  marketing: 'presetMarketing',
};

const EASE_BAND_KEYS: Record<EaseBandId, string> = {
  veryEasy: 'easeVeryEasy',
  easy: 'easeEasy',
  fairlyEasy: 'easeFairlyEasy',
  standard: 'easeStandard',
  fairlyDifficult: 'easeFairlyDifficult',
  difficult: 'easeDifficult',
  veryDifficult: 'easeVeryDifficult',
};

const AUDIENCE_KEYS: Record<AudienceId, string> = {
  elementary: 'audElementary',
  general: 'audGeneral',
  highSchool: 'audHighSchool',
  college: 'audCollege',
  academic: 'audAcademic',
};

const DIFFICULTY_KEYS: Record<SentenceDifficulty, string> = {
  normal: 'difficultyNormal',
  hard: 'difficultyHard',
  veryHard: 'difficultyVeryHard',
};

const HIGHLIGHT_STYLES: Record<HighlightKind, CSSProperties> = {
  passive: {
    backgroundColor: 'rgba(16, 185, 129, 0.22)',
    boxShadow: 'inset 0 -2px 0 rgba(5, 150, 105, 0.8)',
    borderRadius: '0.2rem',
    padding: '0.05rem 0.15rem',
  },
  filler: {
    backgroundColor: 'rgba(234, 179, 8, 0.28)',
    boxShadow: 'inset 0 -2px 0 rgba(202, 138, 4, 0.85)',
    borderRadius: '0.2rem',
    padding: '0.05rem 0.15rem',
  },
  adverb: {
    backgroundColor: 'rgba(59, 130, 246, 0.22)',
    boxShadow: 'inset 0 -2px 0 rgba(37, 99, 235, 0.8)',
    borderRadius: '0.2rem',
    padding: '0.05rem 0.15rem',
  },
  complex: {
    backgroundColor: 'rgba(139, 92, 246, 0.22)',
    boxShadow: 'inset 0 -2px 0 rgba(124, 58, 237, 0.8)',
    borderRadius: '0.2rem',
    padding: '0.05rem 0.15rem',
  },
};

function fmtDec(lang: AppProps['lang'], value: number, digits = 1): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function arcSegmentPath(
  cx: number,
  cy: number,
  r: number,
  startScore: number,
  endScore: number,
): string {
  // Score 0 -> left (180 deg), Score 100 -> right (0 deg), sweeping over the top (negative y)
  const startAngle = 180 + (startScore / 100) * 180;
  const endAngle = 180 + (endScore / 100) * 180;
  const start = polarToCartesian(cx, cy, r, startAngle);
  const end = polarToCartesian(cx, cy, r, endAngle);
  const largeArc = endScore - startScore > 50 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

function FleschGauge({
  score,
  bandLabel,
  lang,
  ui,
}: {
  score: number;
  bandLabel: string;
  lang: AppProps['lang'];
  ui: AppProps['ui'];
}) {
  const cx = 140;
  const cy = 126;
  const r = 96;
  const clamped = Math.max(0, Math.min(100, score));
  const needleAngle = 180 + (clamped / 100) * 180;
  const tip = polarToCartesian(cx, cy, r - 10, needleAngle);

  const bands: ReadonlyArray<{ from: number; to: number; color: string }> = [
    { from: 0, to: 30, color: '#dc2626' },
    { from: 30, to: 50, color: '#ea580c' },
    { from: 50, to: 60, color: '#d97706' },
    { from: 60, to: 70, color: '#16a34a' },
    { from: 70, to: 100, color: '#0d9488' },
  ];

  const ticks = [0, 30, 50, 60, 70, 100];

  return (
    <div className="stack" style={{ alignItems: 'center', gap: '0.35rem' }}>
      <svg
        viewBox="0 0 280 156"
        role="img"
        aria-label={`${ui.gaugeAriaLabel}: ${fmtDec(lang, clamped, 1)} / 100 (${bandLabel})`}
        style={{ width: '100%', maxWidth: '280px', height: 'auto', display: 'block' }}
      >
        {bands.map((band) => (
          <path
            key={`${band.from}-${band.to}`}
            d={arcSegmentPath(cx, cy, r, band.from, band.to)}
            fill="none"
            stroke={band.color}
            strokeWidth={band.from === 60 ? 18 : 14}
            strokeLinecap="butt"
            opacity={band.from === 60 ? 1 : 0.85}
          />
        ))}
        {ticks.map((tick) => {
          const pos = polarToCartesian(cx, cy, r + 18, 180 + (tick / 100) * 180);
          return (
            <text
              key={tick}
              x={pos.x}
              y={pos.y}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="currentColor"
              opacity={0.7}
              fontSize="10"
              fontWeight="600"
            >
              {tick}
            </text>
          );
        })}
        <line
          x1={cx}
          y1={cy}
          x2={tip.x}
          y2={tip.y}
          stroke="currentColor"
          strokeWidth={3.5}
          strokeLinecap="round"
        />
        <circle cx={cx} cy={cy} r={6} fill="currentColor" />
        <text
          x={cx}
          y={cy + 22}
          textAnchor="middle"
          fill="currentColor"
          fontSize="24"
          fontWeight="800"
        >
          {fmtDec(lang, clamped, 1)}
        </text>
      </svg>
      <div className="meta" style={{ textAlign: 'center', fontWeight: 600 }}>
        {bandLabel}
      </div>
      <div className="meta" style={{ textAlign: 'center', fontSize: '0.82rem' }}>
        {ui.gaugeTargetNote}
      </div>
    </div>
  );
}

function SentenceRhythmChart({
  sentences,
  selectedIndex,
  onSelect,
  lang,
  ui,
}: {
  sentences: SentenceAnalysis[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  lang: AppProps['lang'];
  ui: AppProps['ui'];
}) {
  const maxWords = Math.max(
    VERY_HARD_SENTENCE_MIN + 5,
    ...sentences.map((s) => s.wordCount),
  );
  const barSlot = 38;
  const padLeft = 36;
  const padRight = 16;
  const padTop = 20;
  const padBottom = 34;
  const chartHeight = 148;
  const width = Math.max(320, padLeft + padRight + sentences.length * barSlot);
  const totalHeight = padTop + chartHeight + padBottom;

  const yFor = (words: number) => padTop + chartHeight - (words / maxWords) * chartHeight;
  const yHard = yFor(HARD_SENTENCE_MIN);
  const yVeryHard = yFor(VERY_HARD_SENTENCE_MIN);

  const barColor = (difficulty: SentenceDifficulty): string => {
    if (difficulty === 'veryHard') return '#dc2626';
    if (difficulty === 'hard') return '#d97706';
    return '#0d9488';
  };

  return (
    <div style={{ overflowX: 'auto', width: '100%' }}>
      <svg
        viewBox={`0 0 ${width} ${totalHeight}`}
        role="img"
        aria-label={ui.rhythmChartAria}
        style={{
          width: '100%',
          minWidth: `${Math.min(width, 640)}px`,
          height: 'auto',
          display: 'block',
        }}
      >
        {/* Reference lines */}
        <line
          x1={padLeft}
          y1={yHard}
          x2={width - padRight}
          y2={yHard}
          stroke="#d97706"
          strokeWidth={1.25}
          strokeDasharray="4 4"
          opacity={0.7}
        />
        <text
          x={padLeft - 6}
          y={yHard}
          textAnchor="end"
          dominantBaseline="middle"
          fontSize="10"
          fill="#d97706"
          fontWeight="600"
        >
          {HARD_SENTENCE_MIN}
        </text>
        <line
          x1={padLeft}
          y1={yVeryHard}
          x2={width - padRight}
          y2={yVeryHard}
          stroke="#dc2626"
          strokeWidth={1.25}
          strokeDasharray="4 4"
          opacity={0.7}
        />
        <text
          x={padLeft - 6}
          y={yVeryHard}
          textAnchor="end"
          dominantBaseline="middle"
          fontSize="10"
          fill="#dc2626"
          fontWeight="600"
        >
          {VERY_HARD_SENTENCE_MIN}
        </text>

        {/* Baseline */}
        <line
          x1={padLeft}
          y1={padTop + chartHeight}
          x2={width - padRight}
          y2={padTop + chartHeight}
          stroke="currentColor"
          strokeWidth={1}
          opacity={0.28}
        />

        {sentences.map((s, idx) => {
          const x = padLeft + idx * barSlot + 6;
          const barW = Math.max(14, barSlot - 12);
          const y = yFor(s.wordCount);
          const h = Math.max(3, padTop + chartHeight - y);
          const isSelected = idx === selectedIndex;
          return (
            <g
              key={s.index}
              onClick={() => onSelect(idx)}
              style={{ cursor: 'pointer' }}
            >
              <rect
                x={x - 3}
                y={padTop}
                width={barW + 6}
                height={chartHeight + padBottom - 8}
                rx={4}
                fill="currentColor"
                opacity={isSelected ? 0.08 : 0}
              />
              <rect
                x={x}
                y={y}
                width={barW}
                height={h}
                rx={4}
                fill={barColor(s.difficulty)}
                opacity={isSelected ? 1 : 0.78}
                stroke={isSelected ? 'currentColor' : 'none'}
                strokeWidth={isSelected ? 1.5 : 0}
              />
              <text
                x={x + barW / 2}
                y={Math.max(padTop + 10, y - 5)}
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                fill="currentColor"
                opacity={0.85}
              >
                {formatNumber(lang, s.wordCount)}
              </text>
              <text
                x={x + barW / 2}
                y={padTop + chartHeight + 16}
                textAnchor="middle"
                fontSize="10"
                fill="currentColor"
                opacity={isSelected ? 1 : 0.65}
                fontWeight={isSelected ? '700' : '500'}
              >
                {`${ui.sentenceShortLabel}${s.index + 1}`}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function DifficultyBadge({
  difficulty,
  ui,
}: {
  difficulty: SentenceDifficulty;
  ui: AppProps['ui'];
}) {
  const color =
    difficulty === 'veryHard'
      ? '#dc2626'
      : difficulty === 'hard'
        ? '#d97706'
        : '#0d9488';
  const bg =
    difficulty === 'veryHard'
      ? 'rgba(220, 38, 38, 0.14)'
      : difficulty === 'hard'
        ? 'rgba(217, 119, 6, 0.14)'
        : 'rgba(13, 148, 136, 0.14)';
  return (
    <span
      style={{
        display: 'inline-block',
        padding: '0.12rem 0.5rem',
        borderRadius: '999px',
        fontSize: '0.8rem',
        fontWeight: 600,
        color,
        backgroundColor: bg,
        whiteSpace: 'nowrap',
      }}
    >
      {ui[DIFFICULTY_KEYS[difficulty]]}
    </span>
  );
}

function buildSentenceHighlights(
  analysis: ReadabilityAnalysis,
  flags: HighlightFlags,
  ui: AppProps['ui'],
) {
  return analysis.sentences.map((sent) => {
    const segments = buildSentenceSegments(sent, flags);
    const sentenceStyle: CSSProperties =
      sent.difficulty === 'veryHard' && flags.veryHard
        ? {
            backgroundColor: 'rgba(239, 68, 68, 0.13)',
            borderBottom: '2px solid rgba(220, 38, 38, 0.55)',
            borderRadius: '0.25rem',
            padding: '0.1rem 0.2rem',
          }
        : sent.difficulty === 'hard' && flags.hard
          ? {
              backgroundColor: 'rgba(245, 158, 11, 0.14)',
              borderBottom: '2px solid rgba(217, 119, 6, 0.5)',
              borderRadius: '0.25rem',
              padding: '0.1rem 0.2rem',
            }
          : {};

    return { sent, segments, sentenceStyle, tooltipPassive: ui.tooltipPassive };
  });
}

export default function App({ lang, ui, common }: AppProps) {
  const [text, setText] = useState<string>(() => getPresetText(DEFAULT_PRESET_ID));
  const [activePreset, setActivePreset] = useState<PresetId | null>(DEFAULT_PRESET_ID);
  const [highlights, setHighlights] = useState<HighlightFlags>(DEFAULT_HIGHLIGHTS);
  const [showMath, setShowMath] = useState<boolean>(false);
  const [selectedSentenceIdx, setSelectedSentenceIdx] = useState<number>(0);
  const [issueTab, setIssueTab] = useState<IssueTab>('swaps');

  const response = useMemo(() => analyzeReadability(text), [text]);
  const analysis = response.ok ? response.data : null;
  const scores = analysis?.scores ?? null;
  const hasError = !response.ok;

  const toggleHighlight = (key: keyof HighlightFlags) => {
    setHighlights((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handlePreset = (id: PresetId) => {
    setActivePreset(id);
    setSelectedSentenceIdx(0);
    setText(getPresetText(id));
  };

  const safeSelectedIdx =
    analysis && analysis.sentences.length > 0
      ? Math.min(selectedSentenceIdx, analysis.sentences.length - 1)
      : 0;
  const selectedSentence =
    analysis && analysis.sentences.length > 0
      ? analysis.sentences[safeSelectedIdx]
      : null;

  const highlightedSentences = useMemo(
    () => (analysis && !analysis.isEmpty ? buildSentenceHighlights(analysis, highlights, ui) : []),
    [analysis, highlights, ui],
  );

  const reportText = useMemo(() => {
    if (!analysis || analysis.isEmpty || !scores) return '';
    return formatAuditReport(analysis, {
      title: ui.reportTitle,
      consensusGrade: ui.consensusGradeLabel,
      audience: ui.audienceLabel,
      audienceLabel: ui[AUDIENCE_KEYS[scores.audience]],
      fleschEase: ui.formulaFreName,
      easeBandLabel: ui[EASE_BAND_KEYS[scores.fleschEaseBand]],
      fkgl: ui.formulaFkglName,
      gunningFog: ui.formulaFogName,
      smog: ui.formulaSmogName,
      colemanLiau: ui.formulaCliName,
      ari: ui.formulaAriName,
      words: ui.statWords,
      sentences: ui.statSentences,
      syllables: ui.statSyllables,
      avgWordsPerSentence: ui.statAvgWordsPerSent,
      avgSyllablesPerWord: ui.statAvgSyllablesPerWord,
      polysyllables: ui.statPolysyllables,
      readingTime: ui.statReadingTime,
      hardSentences: ui.toggleHard,
      veryHardSentences: ui.toggleVeryHard,
      passiveVoice: ui.togglePassive,
      adverbs: ui.toggleAdverbs,
      fillerWords: ui.toggleFillers,
      topSwaps: ui.reportTopSwaps,
      minutesUnit: ui.unitMinutes,
      secondsUnit: ui.unitSeconds,
    });
  }, [analysis, scores, ui]);

  const csvOutput = useMemo(
    () => (analysis && !analysis.isEmpty ? formatAnalysisCsv(analysis) : ''),
    [analysis],
  );

  const formulaCards = useMemo(() => {
    if (!analysis || !scores) return [];
    const wPerS = fmtDec(lang, analysis.avgWordsPerSentence, 2);
    const sylPerW = fmtDec(lang, analysis.avgSyllablesPerWord, 2);
    const fogRatio = formatPercent(lang, analysis.fogComplexCount / analysis.wordCount);
    const lPer100 = fmtDec(lang, analysis.avgLettersPer100Words, 1);
    const sPer100 = fmtDec(lang, analysis.avgSentencesPer100Words, 2);
    const cPerW = fmtDec(lang, analysis.avgCharsPerWord, 2);
    return [
      {
        id: 'fre',
        name: ui.formulaFreName,
        value: `${fmtDec(lang, scores.fleschEase, 1)} / 100`,
        badge: ui[EASE_BAND_KEYS[scores.fleschEaseBand]],
        desc: ui.formulaFreDesc,
        formula: '206.835 − 1.015 × (W / S) − 84.6 × (Syl / W)',
        live: `206.835 − 1.015 × ${wPerS} − 84.6 × ${sylPerW} = ${fmtDec(lang, scores.fleschEaseRaw, 1)}`,
        note:
          scores.fleschEaseRaw !== scores.fleschEase
            ? `${ui.formulaFreRawNote} ${fmtDec(lang, scores.fleschEaseRaw, 1)}`
            : null,
      },
      {
        id: 'fkgl',
        name: ui.formulaFkglName,
        value: `${ui.gradePrefix} ${fmtDec(lang, scores.fleschKincaidGrade, 1)}`,
        badge: 'FKGL',
        desc: ui.formulaFkglDesc,
        formula: '0.39 × (W / S) + 11.8 × (Syl / W) − 15.59',
        live: `0.39 × ${wPerS} + 11.8 × ${sylPerW} − 15.59 = ${fmtDec(lang, scores.fleschKincaidGrade, 1)}`,
        note: null,
      },
      {
        id: 'fog',
        name: ui.formulaFogName,
        value: `${ui.gradePrefix} ${fmtDec(lang, scores.gunningFog, 1)}`,
        badge: 'Fog',
        desc: ui.formulaFogDesc,
        formula: '0.4 × [ (W / S) + 100 × (Complex / W) ]',
        live: `0.4 × ( ${wPerS} + 100 × ${formatNumber(lang, analysis.fogComplexCount)} / ${formatNumber(lang, analysis.wordCount)} [${fogRatio}] ) = ${fmtDec(lang, scores.gunningFog, 1)}`,
        note: null,
      },
      {
        id: 'smog',
        name: ui.formulaSmogName,
        value: `${ui.gradePrefix} ${fmtDec(lang, scores.smog, 1)}`,
        badge: 'SMOG',
        desc: ui.formulaSmogDesc,
        formula: '1.043 × √( Poly × 30 / S ) + 3.1291',
        live: `1.043 × √( ${formatNumber(lang, analysis.polysyllableCount)} × 30 / ${formatNumber(lang, analysis.sentenceCount)} ) + 3.1291 = ${fmtDec(lang, scores.smog, 1)}`,
        note: scores.smogLowSample ? ui.formulaSmogSmallSample : null,
      },
      {
        id: 'cli',
        name: ui.formulaCliName,
        value: `${ui.gradePrefix} ${fmtDec(lang, scores.colemanLiau, 1)}`,
        badge: 'CLI',
        desc: ui.formulaCliDesc,
        formula: '0.0588 × L − 0.296 × S₁₀₀ − 15.8',
        live: `0.0588 × ${lPer100} − 0.296 × ${sPer100} − 15.8 = ${fmtDec(lang, scores.colemanLiau, 1)}`,
        note: null,
      },
      {
        id: 'ari',
        name: ui.formulaAriName,
        value: `${ui.gradePrefix} ${fmtDec(lang, scores.ari, 1)}`,
        badge: 'ARI',
        desc: ui.formulaAriDesc,
        formula: '4.71 × (Chars / W) + 0.5 × (W / S) − 21.43',
        live: `4.71 × ${cPerW} + 0.5 × ${wPerS} − 21.43 = ${fmtDec(lang, scores.ari, 1)}`,
        note: null,
      },
    ];
  }, [analysis, scores, lang, ui]);

  const highlightToggles: ReadonlyArray<{
    key: keyof HighlightFlags;
    label: string;
    count: number;
    swatch: string;
  }> = analysis
    ? [
        {
          key: 'hard',
          label: ui.toggleHard,
          count: analysis.hardSentenceCount,
          swatch: 'rgba(245, 158, 11, 0.55)',
        },
        {
          key: 'veryHard',
          label: ui.toggleVeryHard,
          count: analysis.veryHardSentenceCount,
          swatch: 'rgba(220, 38, 38, 0.55)',
        },
        {
          key: 'passive',
          label: ui.togglePassive,
          count: analysis.passiveCount,
          swatch: 'rgba(16, 185, 129, 0.65)',
        },
        {
          key: 'filler',
          label: ui.toggleFillers,
          count: analysis.fillerCount,
          swatch: 'rgba(234, 179, 8, 0.72)',
        },
        {
          key: 'adverb',
          label: ui.toggleAdverbs,
          count: analysis.adverbCount,
          swatch: 'rgba(59, 130, 246, 0.65)',
        },
        {
          key: 'complex',
          label: ui.toggleComplex,
          count: analysis.polysyllableCount,
          swatch: 'rgba(139, 92, 246, 0.65)',
        },
      ]
    : [];

  return (
    <div className="stack">
      {/* Top Toolbar: Presets & Export */}
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <span className="meta" style={{ fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <IconSparkles size={16} aria-hidden />
              {ui.presetsHeading}
            </span>
            {SAMPLE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={activePreset === preset.id ? 'btn primary' : 'btn'}
                onClick={() => handlePreset(preset.id)}
              >
                {ui[PRESET_LABEL_KEYS[preset.id]]}
              </button>
            ))}
          </div>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn"
              disabled={!text}
              onClick={() => {
                setActivePreset(null);
                setText('');
              }}
            >
              <IconTrash size={17} aria-hidden />
              {ui.clearButton}
            </button>
            <Copy common={common} text={reportText}>
              {ui.copyReport}
            </Copy>
            <Download
              common={common}
              text={reportText}
              name="readability-audit.txt"
              type="text/plain"
            />
            <Download
              common={common}
              text={csvOutput}
              name="readability-sentences.csv"
              type="text/csv"
            />
          </div>
        </div>
      </div>

      {/* Main Split: Input Editor + Overview Gauge */}
      <div className="split">
        <div className="panel stack">
          <div className="row">
            <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconFileText size={19} aria-hidden />
              {ui.inputHeading}
            </h2>
            <span className="meta">
              {formatNumber(lang, text.length)} / {formatNumber(lang, MAX_TEXT_LENGTH)}{' '}
              {ui.charCounterLabel}
            </span>
          </div>
          <textarea
            rows={11}
            aria-label={ui.inputHeading}
            placeholder={ui.inputPlaceholder}
            value={text}
            onChange={(e) => {
              setActivePreset(null);
              setText(e.target.value);
            }}
            style={{ width: '100%', resize: 'vertical', lineHeight: 1.55 }}
          />
          {hasError && (
            <p role="alert" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#dc2626' }}>
              <IconAlertTriangle size={18} aria-hidden />
              {ui.errorInputTooLong}
            </p>
          )}
          {analysis && !analysis.isEmpty && (
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <span className="meta">
                {formatNumber(lang, analysis.wordCount)} {ui.wordCounterLabel} ·{' '}
                {formatNumber(lang, analysis.sentenceCount)} {ui.statSentences.toLowerCase()} ·{' '}
                {formatNumber(lang, analysis.paragraphCount)} {ui.statParagraphs.toLowerCase()}
              </span>
              <span className="meta">
                {ui.statReadingTime}:{' '}
                <strong>
                  {formatReadingDuration(
                    analysis.readingTimeSeconds,
                    ui.unitMinutes,
                    ui.unitSeconds,
                  )}
                </strong>{' '}
                · {ui.statSpeakingTime}:{' '}
                <strong>
                  {formatReadingDuration(
                    analysis.speakingTimeSeconds,
                    ui.unitMinutes,
                    ui.unitSeconds,
                  )}
                </strong>
              </span>
            </div>
          )}
        </div>

        <div className="panel stack" aria-live="polite">
          <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <IconTypography size={19} aria-hidden />
            {ui.overviewHeading}
          </h2>
          {!analysis || analysis.isEmpty || !scores ? (
            <p className="meta">{ui.emptyPrompt}</p>
          ) : (
            <>
              <FleschGauge
                score={scores.fleschEase}
                bandLabel={ui[EASE_BAND_KEYS[scores.fleschEaseBand]]}
                lang={lang}
                ui={ui}
              />
              <div className="pair">
                <div className="stat">
                  <span>{ui.consensusGradeLabel}</span>
                  <strong>
                    {ui.gradePrefix} {fmtDec(lang, scores.consensusGrade, 1)}
                  </strong>
                  <span className="meta">{ui.consensusGradeHint}</span>
                </div>
                <div className="stat">
                  <span>{ui.audienceLabel}</span>
                  <strong>{ui[AUDIENCE_KEYS[scores.audience]]}</strong>
                </div>
              </div>
              <div className="pair">
                <div className="stat">
                  <span>{ui.statAvgWordsPerSent}</span>
                  <strong>{fmtDec(lang, analysis.avgWordsPerSentence, 1)}</strong>
                </div>
                <div className="stat">
                  <span>{ui.statAvgSyllablesPerWord}</span>
                  <strong>{fmtDec(lang, analysis.avgSyllablesPerWord, 2)}</strong>
                </div>
              </div>
              <div className="pair">
                <div className="stat">
                  <span>{ui.statSyllables}</span>
                  <strong>{formatNumber(lang, analysis.syllableCount)}</strong>
                </div>
                <div className="stat">
                  <span>{ui.statPolysyllables}</span>
                  <strong>
                    {formatNumber(lang, analysis.polysyllableCount)} (
                    {formatPercent(lang, analysis.polysyllableCount / analysis.wordCount)})
                  </strong>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* 6 Readability Formulas Grid */}
      {analysis && !analysis.isEmpty && scores && (
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconAdjustments size={19} aria-hidden />
              {ui.formulasHeading}
            </h2>
            <button
              type="button"
              className="btn"
              onClick={() => setShowMath((prev) => !prev)}
            >
              <IconInfoCircle size={17} aria-hidden />
              {showMath ? ui.toggleMathHide : ui.toggleMathShow}
            </button>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: '0.85rem',
            }}
          >
            {formulaCards.map((card) => (
              <div
                key={card.id}
                className="stat"
                style={{
                  gap: '0.35rem',
                  alignItems: 'flex-start',
                  textAlign: 'start',
                }}
              >
                <div className="row" style={{ width: '100%', gap: '0.4rem' }}>
                  <span style={{ fontWeight: 600 }}>{card.name}</span>
                  <span className="meta" style={{ fontSize: '0.78rem' }}>
                    {card.badge}
                  </span>
                </div>
                <strong style={{ fontSize: '1.35rem' }}>{card.value}</strong>
                <span className="meta" style={{ fontSize: '0.84rem' }}>
                  {card.desc}
                </span>
                {card.note && (
                  <span className="meta" style={{ fontSize: '0.8rem', color: '#d97706' }}>
                    {card.note}
                  </span>
                )}
                {showMath && (
                  <div className="stack" style={{ gap: '0.25rem', width: '100%', marginTop: '0.35rem' }}>
                    <code className="output" dir="ltr" style={{ fontSize: '0.78rem', overflowWrap: 'anywhere' }}>
                      {card.formula}
                    </code>
                    <code className="output" dir="ltr" style={{ fontSize: '0.78rem', overflowWrap: 'anywhere' }}>
                      {card.live}
                    </code>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Hemingway-Style Inline Highlighter */}
      {analysis && !analysis.isEmpty && (
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconEye size={19} aria-hidden />
              {ui.highlighterHeading}
            </h2>
            <span className="meta">{ui.highlighterHint}</span>
          </div>
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            {highlightToggles.map((item) => {
              const active = highlights[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  aria-pressed={active}
                  onClick={() => toggleHighlight(item.key)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}
                >
                  <span
                    aria-hidden
                    style={{
                      width: '0.7rem',
                      height: '0.7rem',
                      borderRadius: '0.2rem',
                      backgroundColor: item.swatch,
                      border: '1px solid rgba(128,128,128,0.45)',
                    }}
                  />
                  <span>{item.label}</span>
                  <strong>({formatNumber(lang, item.count)})</strong>
                </button>
              );
            })}
          </div>
          <div
            dir="ltr"
            style={{
              lineHeight: 1.85,
              fontSize: '1rem',
              padding: '1rem',
              borderRadius: '0.65rem',
              border: '1px solid rgba(128, 128, 128, 0.28)',
              overflowWrap: 'anywhere',
            }}
          >
            {highlightedSentences.map(({ sent, segments, sentenceStyle, tooltipPassive }) => (
              <span
                key={sent.index}
                style={{
                  ...sentenceStyle,
                  marginInlineEnd: '0.45rem',
                  cursor: 'pointer',
                }}
                onClick={() => setSelectedSentenceIdx(sent.index)}
              >
                {segments.map((seg) => {
                  if (!seg.kind) {
                    return <span key={`${seg.start}-${seg.end}`}>{seg.text}</span>;
                  }
                  const tip =
                    seg.kind === 'passive'
                      ? tooltipPassive
                      : seg.kind === 'filler'
                        ? `${ui.tooltipSwap} ${seg.replacement ?? ''}`
                        : seg.kind === 'adverb'
                          ? ui.tooltipAdverb
                          : `${formatNumber(lang, seg.syllables ?? 3)} ${ui.tooltipSyllables}`;
                  return (
                    <span
                      key={`${seg.start}-${seg.end}`}
                      title={tip}
                      style={HIGHLIGHT_STYLES[seg.kind]}
                    >
                      {seg.text}
                    </span>
                  );
                })}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Sentence-Length Rhythm Chart */}
      {analysis && !analysis.isEmpty && (
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <div className="stack" style={{ gap: '0.2rem' }}>
              <h2>{ui.rhythmHeading}</h2>
              <span className="meta">{ui.rhythmSubheading}</span>
            </div>
            <div className="actions" style={{ gap: '0.75rem' }}>
              <span className="meta" style={{ color: '#d97706', fontWeight: 600 }}>
                {ui.rhythmThresholdHard}
              </span>
              <span className="meta" style={{ color: '#dc2626', fontWeight: 600 }}>
                {ui.rhythmThresholdVeryHard}
              </span>
            </div>
          </div>
          <SentenceRhythmChart
            sentences={analysis.sentences}
            selectedIndex={safeSelectedIdx}
            onSelect={setSelectedSentenceIdx}
            lang={lang}
            ui={ui}
          />
          {selectedSentence ? (
            <div
              className="stat"
              style={{ alignItems: 'flex-start', textAlign: 'start', gap: '0.4rem' }}
            >
              <div className="row" style={{ width: '100%', flexWrap: 'wrap', gap: '0.5rem' }}>
                <strong>
                  {ui.rhythmSelectedHeading} #{formatNumber(lang, selectedSentence.index + 1)}
                </strong>
                <div className="actions" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
                  <DifficultyBadge difficulty={selectedSentence.difficulty} ui={ui} />
                  <span className="meta">
                    {formatNumber(lang, selectedSentence.wordCount)} {ui.wordCounterLabel} ·{' '}
                    {formatNumber(lang, selectedSentence.syllableCount)} {ui.tooltipSyllables} ·{' '}
                    {ui.flagPassiveShort}: {formatNumber(lang, selectedSentence.passiveCount)} ·{' '}
                    {ui.flagAdverbShort}: {formatNumber(lang, selectedSentence.adverbCount)} ·{' '}
                    {ui.flagFillerShort}: {formatNumber(lang, selectedSentence.fillerCount)}
                  </span>
                </div>
              </div>
              <p dir="ltr" style={{ margin: 0, overflowWrap: 'anywhere' }}>
                {selectedSentence.text}
              </p>
            </div>
          ) : (
            <span className="meta">{ui.rhythmSelectHint}</span>
          )}
        </div>
      )}

      {/* Editorial Issues Tabs */}
      {analysis && !analysis.isEmpty && (
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconTable size={19} aria-hidden />
              {ui.issuesHeading}
            </h2>
            <div className="actions" role="tablist" aria-label={ui.issuesHeading}>
              <button
                type="button"
                role="tab"
                aria-selected={issueTab === 'swaps'}
                className={issueTab === 'swaps' ? 'btn primary' : 'btn'}
                onClick={() => setIssueTab('swaps')}
              >
                {ui.tabSwaps} ({formatNumber(lang, analysis.groupedSwaps.length)})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={issueTab === 'passive'}
                className={issueTab === 'passive' ? 'btn primary' : 'btn'}
                onClick={() => setIssueTab('passive')}
              >
                {ui.tabPassive} ({formatNumber(lang, analysis.passives.length)})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={issueTab === 'adverbs'}
                className={issueTab === 'adverbs' ? 'btn primary' : 'btn'}
                onClick={() => setIssueTab('adverbs')}
              >
                {ui.tabAdverbs} ({formatNumber(lang, analysis.groupedAdverbs.length)})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={issueTab === 'complex'}
                className={issueTab === 'complex' ? 'btn primary' : 'btn'}
                onClick={() => setIssueTab('complex')}
              >
                {ui.tabComplex} ({formatNumber(lang, analysis.groupedComplexWords.length)})
              </button>
            </div>
          </div>

          {issueTab === 'swaps' &&
            (analysis.groupedSwaps.length === 0 ? (
              <p className="meta">{ui.noIssuesSwaps}</p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colPhrase}</th>
                      <th>{ui.colReplacement}</th>
                      <th>{ui.colCategory}</th>
                      <th>{ui.colCount}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analysis.groupedSwaps.map((row) => (
                      <tr key={row.phrase}>
                        <td>
                          <code className="output" dir="ltr">
                            {row.phrase}
                          </code>
                        </td>
                        <td>{row.replacement}</td>
                        <td>
                          <span className="meta">
                            {row.category === 'filler' ? ui.categoryFiller : ui.categoryWordy}
                          </span>
                        </td>
                        <td>{formatNumber(lang, row.count)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}

          {issueTab === 'passive' &&
            (analysis.passives.length === 0 ? (
              <p className="meta">{ui.noIssuesPassive}</p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colSentence}</th>
                      <th>{ui.colExcerpt}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analysis.passives.map((row) => (
                      <tr key={`${row.start}-${row.end}`}>
                        <td>
                          {ui.sentenceShortLabel}
                          {formatNumber(lang, row.sentenceIndex + 1)}
                        </td>
                        <td>
                          <code className="output" dir="ltr">
                            {row.text}
                          </code>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}

          {issueTab === 'adverbs' &&
            (analysis.groupedAdverbs.length === 0 ? (
              <p className="meta">{ui.noIssuesAdverbs}</p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colWord}</th>
                      <th>{ui.colSyllables}</th>
                      <th>{ui.colCount}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analysis.groupedAdverbs.map((row) => (
                      <tr key={row.word}>
                        <td>
                          <code className="output" dir="ltr">
                            {row.word}
                          </code>
                        </td>
                        <td>{formatNumber(lang, row.syllables)}</td>
                        <td>{formatNumber(lang, row.count)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}

          {issueTab === 'complex' &&
            (analysis.groupedComplexWords.length === 0 ? (
              <p className="meta">{ui.noIssuesComplex}</p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colWord}</th>
                      <th>{ui.colSyllables}</th>
                      <th>{ui.colCount}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analysis.groupedComplexWords.map((row) => (
                      <tr key={row.word}>
                        <td>
                          <code className="output" dir="ltr">
                            {row.word}
                          </code>
                        </td>
                        <td>{formatNumber(lang, row.syllables)}</td>
                        <td>{formatNumber(lang, row.count)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
        </div>
      )}

      {/* Sentence-by-sentence breakdown table */}
      {analysis && !analysis.isEmpty && (
        <div className="panel stack">
          <h2>{ui.sentencesTableHeading}</h2>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>{ui.statWords}</th>
                  <th>{ui.statSyllables}</th>
                  <th>{ui.colDifficulty}</th>
                  <th>{ui.colIssues}</th>
                  <th>{ui.colSentence}</th>
                </tr>
              </thead>
              <tbody>
                {analysis.sentences.map((s) => {
                  const flags: string[] = [];
                  if (s.passiveCount > 0) {
                    flags.push(`${ui.flagPassiveShort} ${formatNumber(lang, s.passiveCount)}`);
                  }
                  if (s.adverbCount > 0) {
                    flags.push(`${ui.flagAdverbShort} ${formatNumber(lang, s.adverbCount)}`);
                  }
                  if (s.fillerCount > 0) {
                    flags.push(`${ui.flagFillerShort} ${formatNumber(lang, s.fillerCount)}`);
                  }
                  return (
                    <tr
                      key={s.index}
                      onClick={() => setSelectedSentenceIdx(s.index)}
                      style={{ cursor: 'pointer' }}
                    >
                      <td>{formatNumber(lang, s.index + 1)}</td>
                      <td>{formatNumber(lang, s.wordCount)}</td>
                      <td>{formatNumber(lang, s.syllableCount)}</td>
                      <td>
                        <DifficultyBadge difficulty={s.difficulty} ui={ui} />
                      </td>
                      <td className="meta" style={{ whiteSpace: 'nowrap' }}>
                        {flags.length > 0 ? flags.join(' · ') : ui.noFlags}
                      </td>
                      <td dir="ltr" style={{ maxWidth: '420px', overflowWrap: 'anywhere' }}>
                        {s.text.length > 140 ? `${s.text.slice(0, 140)}…` : s.text}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
