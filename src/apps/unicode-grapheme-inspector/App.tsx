import { useMemo, useState } from 'react';
import {
  IconAlertTriangle,
  IconArrowsLeftRight,
  IconCheck,
  IconCode,
  IconEraser,
  IconFileCode,
  IconInfoCircle,
  IconListDetails,
  IconRefresh,
  IconShieldCheck,
  IconShieldExclamation,
  IconSparkles,
  IconTable,
  IconTrash,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  InspectorError,
  MAX_INPUT_CODE_UNITS,
  PRESETS,
  SHOWCASE_TEXT,
  buildJsonReport,
  inspectText,
  stripHiddenCharacters,
  type BlockId,
  type CharCategory,
  type InspectionStats,
  type PresetId,
  type RiskLevel,
  type SecurityKind,
  type SecuritySeverity,
} from './inspector';

type ViewMode = 'graphemes' | 'codepoints';
type FilterMode = 'all' | 'anomalies' | 'non-ascii';
type EscapeTab = 'js' | 'python' | 'css' | 'htmlHex' | 'htmlDec' | 'json';

const PAGE_STEP = 120;

const BLOCK_UI_KEY: Record<BlockId, string> = {
  'ascii-control': 'blkAsciiControl',
  'basic-latin': 'blkBasicLatin',
  'latin-1': 'blkLatin1',
  'latin-ext-a': 'blkLatinExtA',
  'latin-ext-b': 'blkLatinExtB',
  'latin-ext-add': 'blkLatinExtAdd',
  combining: 'blkCombining',
  greek: 'blkGreek',
  cyrillic: 'blkCyrillic',
  hebrew: 'blkHebrew',
  arabic: 'blkArabic',
  devanagari: 'blkDevanagari',
  thai: 'blkThai',
  'general-punct': 'blkGeneralPunct',
  currency: 'blkCurrency',
  letterlike: 'blkLetterlike',
  arrows: 'blkArrows',
  'math-ops': 'blkMathOps',
  'misc-symbols': 'blkMiscSymbols',
  dingbats: 'blkDingbats',
  'cjk-punct': 'blkCjkPunct',
  hiragana: 'blkHiragana',
  katakana: 'blkKatakana',
  'cjk-unified': 'blkCjkUnified',
  hangul: 'blkHangul',
  'variation-selectors': 'blkVariationSelectors',
  'bom-specials': 'blkBomSpecials',
  surrogates: 'blkSurrogates',
  'private-use': 'blkPrivateUse',
  'regional-indicators': 'blkRegionalIndicators',
  'emoji-pictographs': 'blkEmojiPictographs',
  'emoji-emoticons': 'blkEmojiEmoticons',
  'emoji-transport': 'blkEmojiTransport',
  'emoji-supplement': 'blkEmojiSupplement',
  'skin-tones': 'blkSkinTones',
  tags: 'blkTags',
  other: 'blkOther',
};

const CAT_UI_KEY: Record<CharCategory, string> = {
  control: 'catControl',
  format: 'catFormat',
  space: 'catSpace',
  mark: 'catMark',
  letter: 'catLetter',
  number: 'catNumber',
  punct: 'catPunct',
  symbol: 'catSymbol',
  emoji: 'catEmoji',
  surrogate: 'catSurrogate',
  other: 'catOther',
};

const SECURITY_UI_KEY: Record<SecurityKind, string> = {
  zwsp: 'secZwsp',
  zwnj: 'secZwnj',
  zwj: 'secZwj',
  bom: 'secBom',
  shy: 'secShy',
  wj: 'secWj',
  cgj: 'secCgj',
  vs: 'secVs',
  tag: 'secTag',
  'invisible-math': 'secInvisibleMath',
  'bidi-override': 'secBidiOverride',
  'exotic-space': 'secExoticSpace',
  control: 'secControl',
  'lone-surrogate': 'secLoneSurrogate',
  homoglyph: 'secHomoglyph',
  'combining-mark': 'secCombiningMark',
};

const PRESET_UI_KEY: Record<PresetId, string> = {
  showcase: 'presetShowcase',
  'emoji-flags': 'presetEmojiFlags',
  'vn-normalization': 'presetVnNorm',
  'bidi-trojan': 'presetBidiTrojan',
  'homoglyph-spoof': 'presetHomoglyph',
};

const RISK_STYLE: Record<RiskLevel, { color: string; bg: string }> = {
  clean: { color: '#15803d', bg: 'rgba(21, 128, 61, 0.12)' },
  info: { color: '#1d4ed8', bg: 'rgba(29, 78, 216, 0.12)' },
  warning: { color: '#b45309', bg: 'rgba(180, 83, 9, 0.14)' },
  critical: { color: '#b91c1c', bg: 'rgba(185, 28, 28, 0.14)' },
};

const SEV_STYLE: Record<SecuritySeverity, { color: string; bg: string }> = {
  info: { color: '#1d4ed8', bg: 'rgba(29, 78, 216, 0.12)' },
  warning: { color: '#b45309', bg: 'rgba(180, 83, 9, 0.14)' },
  critical: { color: '#b91c1c', bg: 'rgba(185, 28, 28, 0.14)' },
};

function riskLabel(level: RiskLevel, ui: Record<string, string>): string {
  switch (level) {
    case 'clean':
      return ui.riskClean;
    case 'info':
      return ui.riskInfo;
    case 'warning':
      return ui.riskWarning;
    case 'critical':
      return ui.riskCritical;
  }
}

function sevLabel(sev: SecuritySeverity, ui: Record<string, string>): string {
  switch (sev) {
    case 'critical':
      return ui.secSevCritical;
    case 'warning':
      return ui.secSevWarning;
    case 'info':
      return ui.secSevInfo;
  }
}

function EncodingChart({
  lang,
  stats,
  ui,
}: {
  lang: AppProps['lang'];
  stats: InspectionStats;
  ui: Record<string, string>;
}) {
  const isRtl = getLocale(lang).dir === 'rtl';
  const rows: Array<{ label: string; value: number; color: string }> = [
    { label: ui.kpiGraphemes, value: stats.graphemes, color: '#0f766e' },
    { label: ui.kpiCodePoints, value: stats.codePoints, color: '#2563eb' },
    { label: ui.kpiUtf16, value: stats.utf16Units, color: '#d97706' },
    { label: ui.kpiUtf8, value: stats.utf8Bytes, color: '#7c3aed' },
  ];
  const maxVal = Math.max(1, ...rows.map((r) => r.value));
  const svgW = 560;
  const svgH = 148;
  const labelW = 128;
  const valueW = 64;
  const trackW = svgW - labelW - valueW - 24;
  const barH = 20;
  const rowGap = 34;

  const ariaLabel = ui.chartAriaLabel
    .replace('{g}', formatNumber(lang, stats.graphemes))
    .replace('{cp}', formatNumber(lang, stats.codePoints))
    .replace('{u16}', formatNumber(lang, stats.utf16Units))
    .replace('{u8}', formatNumber(lang, stats.utf8Bytes));

  return (
    <div className="panel stack" style={{ gap: '0.5rem', minWidth: 0 }}>
      <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.chartHeading}</h2>
      <div style={{ width: '100%', overflowX: 'hidden' }}>
        <svg
          role="img"
          aria-label={ariaLabel}
          viewBox={`0 0 ${svgW} ${svgH}`}
          style={{ width: '100%', height: 'auto', display: 'block', maxWidth: '100%' }}
        >
          {rows.map((row, idx) => {
            const y = 14 + idx * rowGap;
            const barW = Math.max(row.value > 0 ? 4 : 0, (row.value / maxVal) * trackW);
            const trackX = isRtl ? valueW + 12 : labelW + 12;
            const barX = isRtl ? trackX + trackW - barW : trackX;
            const labelX = isRtl ? svgW - 8 : 8;
            const valueX = isRtl ? valueW : svgW - 8;
            return (
              <g key={row.label}>
                <text
                  x={labelX}
                  y={y + 14}
                  textAnchor={isRtl ? 'end' : 'start'}
                  fill="currentColor"
                  fontSize="13"
                  fontWeight="600"
                >
                  {row.label}
                </text>
                <rect
                  x={trackX}
                  y={y}
                  width={trackW}
                  height={barH}
                  rx="5"
                  fill="rgba(127, 127, 127, 0.16)"
                />
                <rect x={barX} y={y} width={barW} height={barH} rx="5" fill={row.color} />
                <text
                  x={valueX}
                  y={y + 14}
                  textAnchor={isRtl ? 'start' : 'end'}
                  fill="currentColor"
                  fontSize="13"
                  fontWeight="700"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {formatNumber(lang, row.value)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <p className="meta" style={{ margin: 0 }}>
        {ui.chartNote}
      </p>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [text, setText] = useState<string>(SHOWCASE_TEXT);
  const [viewMode, setViewMode] = useState<ViewMode>('graphemes');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [visibleLimit, setVisibleLimit] = useState<number>(PAGE_STEP);
  const [escapeTab, setEscapeTab] = useState<EscapeTab>('js');
  const [normalizeSpaces, setNormalizeSpaces] = useState<boolean>(false);
  const [replaceHomoglyphs, setReplaceHomoglyphs] = useState<boolean>(false);

  const inspection = useMemo(() => {
    try {
      const result = inspectText(text, {
        normalizeExoticSpaces: normalizeSpaces,
        replaceHomoglyphs,
      });
      return { result, error: null as string | null };
    } catch (err) {
      if (err instanceof InspectorError && err.code === 'input-too-large') {
        return {
          result: null,
          error: ui.errInputTooLarge.replace('{max}', formatNumber(lang, MAX_INPUT_CODE_UNITS)),
        };
      }
      return { result: null, error: ui.errGeneric };
    }
  }, [text, normalizeSpaces, replaceHomoglyphs, lang, ui]);

  const result = inspection.result;

  const filteredGraphemes = useMemo(() => {
    if (!result) return [];
    const list = result.graphemes;
    if (filterMode === 'anomalies') return list.filter((g) => g.hasAnomaly);
    if (filterMode === 'non-ascii') return list.filter((g) => g.isNonAscii);
    return list;
  }, [result, filterMode]);

  const filteredCodePoints = useMemo(() => {
    if (!result) return [];
    const list = result.codePoints;
    if (filterMode === 'anomalies') return list.filter((c) => c.flags.length > 0);
    if (filterMode === 'non-ascii') return list.filter((c) => c.codePoint > 0x7f);
    return list;
  }, [result, filterMode]);

  const activeRowsCount =
    viewMode === 'graphemes' ? filteredGraphemes.length : filteredCodePoints.length;

  const jsonReport = useMemo(() => {
    if (!result) return '';
    return buildJsonReport(result);
  }, [result]);

  const activeEscapeValue = useMemo(() => {
    if (!result) return '';
    switch (escapeTab) {
      case 'js':
        return result.escapes.js;
      case 'python':
        return result.escapes.python;
      case 'css':
        return result.escapes.css;
      case 'htmlHex':
        return result.escapes.htmlHex;
      case 'htmlDec':
        return result.escapes.htmlDec;
      case 'json':
        return result.escapes.json;
    }
  }, [result, escapeTab]);

  const hasCleanupChanges = Boolean(
    result &&
      (result.cleanedPreview.removedCount > 0 ||
        result.cleanedPreview.normalizedSpacesCount > 0 ||
        result.cleanedPreview.replacedHomoglyphsCount > 0),
  );

  function handlePreset(presetText: string) {
    setText(presetText);
    setVisibleLimit(PAGE_STEP);
  }

  function handleStripHidden() {
    if (!result) return;
    const stripped = stripHiddenCharacters(text, {
      normalizeExoticSpaces: normalizeSpaces,
      replaceHomoglyphs,
    });
    setText(stripped.cleaned);
    setVisibleLimit(PAGE_STEP);
  }

  const escapeTabs: Array<{ id: EscapeTab; label: string }> = [
    { id: 'js', label: ui.escJs },
    { id: 'python', label: ui.escPython },
    { id: 'css', label: ui.escCss },
    { id: 'htmlHex', label: ui.escHtmlHex },
    { id: 'htmlDec', label: ui.escHtmlDec },
    { id: 'json', label: ui.escJson },
  ];

  return (
    <div className="stack" style={{ minWidth: 0 }}>
      {/* Privacy note */}
      <div
        className="panel row"
        role="note"
        style={{
          gap: '0.6rem',
          alignItems: 'flex-start',
          borderInlineStart: '4px solid var(--green, #15803d)',
        }}
      >
        <IconShieldCheck size={20} aria-hidden style={{ flexShrink: 0, marginTop: '0.1rem' }} />
        <p className="meta" style={{ margin: 0 }}>
          {ui.privacyBanner}
        </p>
      </div>

      {/* Input & Presets */}
      <div className="panel stack" style={{ gap: '0.75rem', minWidth: 0 }}>
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <IconCode size={20} aria-hidden />
            {ui.inputHeading}
          </h2>
          <div className="actions" style={{ gap: '0.4rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn"
              onClick={() => handlePreset(SHOWCASE_TEXT)}
            >
              <IconRefresh size={16} aria-hidden />
              {ui.resetDemoBtn}
            </button>
            <button
              type="button"
              className="btn"
              disabled={!text}
              onClick={() => {
                setText('');
                setVisibleLimit(PAGE_STEP);
              }}
            >
              <IconTrash size={16} aria-hidden />
              {ui.clearBtn}
            </button>
          </div>
        </div>

        {/* Presets bar */}
        <div className="stack" style={{ gap: '0.35rem' }}>
          <span className="meta">{ui.presetsLabel}</span>
          <div
            className="actions"
            role="group"
            aria-label={ui.presetsLabel}
            style={{ flexWrap: 'wrap', gap: '0.4rem' }}
          >
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={text === preset.text ? 'btn primary' : 'btn'}
                aria-pressed={text === preset.text}
                onClick={() => handlePreset(preset.text)}
              >
                <IconSparkles size={15} aria-hidden />
                {ui[PRESET_UI_KEY[preset.id]]}
              </button>
            ))}
          </div>
        </div>

        <div className="stack" style={{ gap: '0.35rem' }}>
          <label htmlFor="ugi-input">{ui.inputLabel}</label>
          <textarea
            id="ugi-input"
            rows={4}
            spellCheck={false}
            placeholder={ui.inputPlaceholder}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setVisibleLimit(PAGE_STEP);
            }}
            style={{
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              fontSize: '1rem',
            }}
          />
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {ui.inputLimitNote
                .replace('{used}', formatNumber(lang, text.length))
                .replace('{max}', formatNumber(lang, MAX_INPUT_CODE_UNITS))}
            </span>
            {result && text.length > 0 && (
              <span
                className="meta"
                style={{
                  fontWeight: 600,
                  color: result.stats.lengthMismatch ? '#b45309' : '#15803d',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                }}
              >
                {result.stats.lengthMismatch ? (
                  <IconAlertTriangle size={15} aria-hidden />
                ) : (
                  <IconCheck size={15} aria-hidden />
                )}
                {result.stats.lengthMismatch ? ui.mismatchBadge : ui.matchBadge}
              </span>
            )}
          </div>
        </div>

        {inspection.error && (
          <p role="alert" style={{ margin: 0, color: 'var(--risk, #b91c1c)', fontWeight: 600 }}>
            {inspection.error}
          </p>
        )}
      </div>

      {!text && !inspection.error && (
        <div className="panel" role="status">
          <p className="meta" style={{ margin: 0 }}>
            {ui.emptyState}
          </p>
        </div>
      )}

      {result && text.length > 0 && (
        <>
          {/* KPI Comparison Cards */}
          <div className="stack" style={{ gap: '0.5rem', minWidth: 0 }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.kpiHeading}</h2>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                gap: '0.75rem',
              }}
            >
              <div
                className="panel stat"
                style={{ borderTop: '3px solid #0f766e', gap: '0.2rem' }}
              >
                <span className="meta">{ui.kpiGraphemes}</span>
                <strong style={{ fontSize: '1.7rem', fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, result.stats.graphemes)}
                </strong>
                <span className="meta" style={{ fontSize: '0.78rem' }}>
                  {ui.kpiGraphemesSub}
                </span>
              </div>
              <div
                className="panel stat"
                style={{ borderTop: '3px solid #2563eb', gap: '0.2rem' }}
              >
                <span className="meta">{ui.kpiCodePoints}</span>
                <strong style={{ fontSize: '1.7rem', fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, result.stats.codePoints)}
                </strong>
                <span className="meta" style={{ fontSize: '0.78rem' }}>
                  {ui.kpiCodePointsSub}
                </span>
              </div>
              <div
                className="panel stat"
                style={{ borderTop: '3px solid #d97706', gap: '0.2rem' }}
              >
                <span className="meta">{ui.kpiUtf16}</span>
                <strong style={{ fontSize: '1.7rem', fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, result.stats.utf16Units)}
                </strong>
                <span className="meta" style={{ fontSize: '0.78rem' }}>
                  {ui.kpiUtf16Sub}
                </span>
              </div>
              <div
                className="panel stat"
                style={{ borderTop: '3px solid #7c3aed', gap: '0.2rem' }}
              >
                <span className="meta">{ui.kpiUtf8}</span>
                <strong style={{ fontSize: '1.7rem', fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, result.stats.utf8Bytes)}
                </strong>
                <span className="meta" style={{ fontSize: '0.78rem' }}>
                  {ui.kpiUtf8Sub}
                </span>
              </div>
            </div>

            {/* Compact secondary metrics */}
            <div
              className="panel row"
              style={{ flexWrap: 'wrap', gap: '0.9rem', fontSize: '0.88rem' }}
            >
              <span>
                <span className="meta">{ui.statSurrogatePairs}: </span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, result.stats.surrogatePairCount)}
                </strong>
              </span>
              <span>
                <span className="meta">{ui.statZwj}: </span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, result.stats.zwjSequenceCount)}
                </strong>
              </span>
              <span>
                <span className="meta">{ui.statFlags}: </span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, result.stats.flagSequenceCount)}
                </strong>
              </span>
              <span>
                <span className="meta">{ui.statInvisible}: </span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, result.stats.invisibleCount)}
                </strong>
              </span>
              <span>
                <span className="meta">{ui.statBidi}: </span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, result.stats.bidiCount)}
                </strong>
              </span>
              <span>
                <span className="meta">{ui.statHomoglyphs}: </span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, result.stats.homoglyphCount)}
                </strong>
              </span>
              <span>
                <span className="meta">{ui.statAvgBytes}: </span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, result.stats.avgBytesPerGrapheme, {
                    maximumFractionDigits: 2,
                  })}
                </strong>
              </span>
            </div>
          </div>

          {/* Chart + Security Scan Split */}
          <div className="split" style={{ minWidth: 0 }}>
            <EncodingChart lang={lang} stats={result.stats} ui={ui} />

            {/* Security & Invisible-Character Detector */}
            <div className="panel stack" style={{ gap: '0.65rem', minWidth: 0 }}>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <h2
                  style={{
                    margin: 0,
                    fontSize: '1.05rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                  }}
                >
                  {result.riskLevel === 'clean' ? (
                    <IconShieldCheck size={19} aria-hidden style={{ color: '#15803d' }} />
                  ) : (
                    <IconShieldExclamation
                      size={19}
                      aria-hidden
                      style={{ color: RISK_STYLE[result.riskLevel].color }}
                    />
                  )}
                  {ui.securityHeading}
                </h2>
                <span
                  style={{
                    padding: '0.2rem 0.6rem',
                    borderRadius: '999px',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    color: RISK_STYLE[result.riskLevel].color,
                    background: RISK_STYLE[result.riskLevel].bg,
                  }}
                >
                  {riskLabel(result.riskLevel, ui)}
                </span>
              </div>

              {result.stats.hasMixedScripts && (
                <div
                  className="row"
                  role="note"
                  style={{
                    justifyContent: 'flex-start',
                    gap: '0.4rem',
                    color: '#b45309',
                    fontSize: '0.88rem',
                  }}
                >
                  <IconAlertTriangle size={16} aria-hidden style={{ flexShrink: 0 }} />
                  <span>{ui.mixedScriptWarning}</span>
                </div>
              )}

              {result.findings.length === 0 ? (
                <p className="meta" style={{ margin: 0 }}>
                  {ui.securityCleanDesc}
                </p>
              ) : (
                <div className="stack" style={{ gap: '0.4rem' }}>
                  {result.findings.map((finding) => (
                    <div
                      key={finding.kind}
                      className="row"
                      style={{
                        flexWrap: 'wrap',
                        gap: '0.45rem',
                        padding: '0.45rem 0.6rem',
                        borderRadius: '8px',
                        background: SEV_STYLE[finding.severity].bg,
                      }}
                    >
                      <div
                        className="row"
                        style={{ justifyContent: 'flex-start', gap: '0.45rem', flexWrap: 'wrap' }}
                      >
                        <span
                          style={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            padding: '0.1rem 0.45rem',
                            borderRadius: '4px',
                            color: SEV_STYLE[finding.severity].color,
                            background: 'rgba(255, 255, 255, 0.55)',
                          }}
                        >
                          {sevLabel(finding.severity, ui)}
                        </span>
                        <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>
                          {ui[SECURITY_UI_KEY[finding.kind]]}
                        </span>
                      </div>
                      <div
                        className="row"
                        style={{ justifyContent: 'flex-end', gap: '0.45rem', flexWrap: 'wrap' }}
                      >
                        <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                          ×{formatNumber(lang, finding.count)}
                        </strong>
                        <code
                          className="output"
                          dir="ltr"
                          style={{ fontSize: '0.78rem', padding: '0.1rem 0.35rem' }}
                        >
                          {finding.sampleCodePoints.join(', ')}
                        </code>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Sanitizer options & one-click Strip Hidden Characters */}
              <div className="stack" style={{ gap: '0.35rem', paddingTop: '0.2rem' }}>
                <label
                  className="row"
                  style={{ justifyContent: 'flex-start', gap: '0.45rem', cursor: 'pointer' }}
                >
                  <input
                    type="checkbox"
                    checked={normalizeSpaces}
                    onChange={(e) => setNormalizeSpaces(e.target.checked)}
                  />
                  <span className="meta">{ui.optNormalizeSpaces}</span>
                </label>
                <label
                  className="row"
                  style={{ justifyContent: 'flex-start', gap: '0.45rem', cursor: 'pointer' }}
                >
                  <input
                    type="checkbox"
                    checked={replaceHomoglyphs}
                    onChange={(e) => setReplaceHomoglyphs(e.target.checked)}
                  />
                  <span className="meta">{ui.optReplaceHomoglyphs}</span>
                </label>
              </div>

              {hasCleanupChanges && (
                <p className="meta" style={{ margin: 0, fontVariantNumeric: 'tabular-nums' }}>
                  {ui.stripResultMsg
                    .replace('{removed}', formatNumber(lang, result.cleanedPreview.removedCount))
                    .replace(
                      '{spaces}',
                      formatNumber(lang, result.cleanedPreview.normalizedSpacesCount),
                    )
                    .replace(
                      '{homo}',
                      formatNumber(lang, result.cleanedPreview.replacedHomoglyphsCount),
                    )}
                </p>
              )}

              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
                <button
                  type="button"
                  className={hasCleanupChanges ? 'btn primary' : 'btn'}
                  disabled={!hasCleanupChanges}
                  onClick={handleStripHidden}
                >
                  <IconEraser size={17} aria-hidden />
                  {ui.stripHiddenBtn}
                </button>
                <Copy text={result.cleanedPreview.cleaned} common={common}>
                  {ui.copyCleanedBtn}
                </Copy>
              </div>
            </div>
          </div>

          {/* 4-Form Normalization Diff */}
          <div className="panel stack" style={{ gap: '0.6rem', minWidth: 0 }}>
            <h2
              style={{
                margin: 0,
                fontSize: '1.05rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
              }}
            >
              <IconArrowsLeftRight size={19} aria-hidden />
              {ui.normHeading}
            </h2>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.normColForm}</th>
                    <th>{ui.normColGraphemes}</th>
                    <th>{ui.normColCodePoints}</th>
                    <th>{ui.normColUtf16}</th>
                    <th>{ui.normColUtf8}</th>
                    <th>{ui.normColStatus}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {result.normalization.map((row) => (
                    <tr key={row.form}>
                      <td>
                        <code className="output" dir="ltr" style={{ fontWeight: 700 }}>
                          {row.form}
                        </code>
                      </td>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {formatNumber(lang, row.graphemes)}
                      </td>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {formatNumber(lang, row.codePoints)}
                        {row.deltaCodePoints !== 0 && (
                          <span className="meta">
                            {' '}
                            ({row.deltaCodePoints > 0 ? '+' : ''}
                            {formatNumber(lang, row.deltaCodePoints)})
                          </span>
                        )}
                      </td>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {formatNumber(lang, row.utf16Units)}
                      </td>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                        <strong>
                          {formatNumber(lang, row.utf8Bytes)} {ui.normBytesUnit}
                        </strong>
                        {row.deltaBytes !== 0 && (
                          <span className="meta">
                            {' '}
                            ({row.deltaBytes > 0 ? '+' : ''}
                            {formatNumber(lang, row.deltaBytes)})
                          </span>
                        )}
                      </td>
                      <td>
                        <span
                          style={{
                            fontSize: '0.8rem',
                            fontWeight: 600,
                            color: row.matchesInput ? '#15803d' : '#b45309',
                          }}
                        >
                          {row.matchesInput ? ui.normSame : ui.normDiff}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn"
                          disabled={row.matchesInput}
                          onClick={() => setText(row.text)}
                          style={{ padding: '0.25rem 0.6rem', fontSize: '0.82rem' }}
                        >
                          {ui.normApplyBtn}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="meta" style={{ margin: 0 }}>
              {ui.normNote}
            </p>
          </div>

          {/* Escaped String Formats */}
          <div className="panel stack" style={{ gap: '0.6rem', minWidth: 0 }}>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2
                style={{
                  margin: 0,
                  fontSize: '1.05rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                }}
              >
                <IconFileCode size={19} aria-hidden />
                {ui.escapesHeading}
              </h2>
              <div className="actions" style={{ gap: '0.4rem', flexWrap: 'wrap' }}>
                <Copy text={activeEscapeValue} common={common}>
                  {ui.copyEscapedBtn}
                </Copy>
                <Copy text={jsonReport} common={common}>
                  {ui.copyJsonReportBtn}
                </Copy>
              </div>
            </div>

            <div
              className="actions"
              role="group"
              aria-label={ui.escapesHeading}
              style={{ flexWrap: 'wrap', gap: '0.35rem' }}
            >
              {escapeTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={escapeTab === tab.id ? 'btn primary' : 'btn'}
                  aria-pressed={escapeTab === tab.id}
                  onClick={() => setEscapeTab(tab.id)}
                  style={{ padding: '0.3rem 0.65rem', fontSize: '0.85rem' }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <pre
              dir="ltr"
              className="output"
              style={{
                margin: 0,
                padding: '0.75rem',
                overflowX: 'auto',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-all',
                maxHeight: '180px',
              }}
            >
              {activeEscapeValue}
            </pre>
          </div>

          {/* Interactive Grapheme & Code-Point Inspector Table */}
          <div className="panel stack" style={{ gap: '0.7rem', minWidth: 0 }}>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.6rem' }}>
              <h2
                style={{
                  margin: 0,
                  fontSize: '1.05rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                }}
              >
                <IconTable size={19} aria-hidden />
                {ui.tableHeading}
              </h2>
              <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {ui.showingRowsNote
                  .replace('{shown}', formatNumber(lang, Math.min(visibleLimit, activeRowsCount)))
                  .replace('{total}', formatNumber(lang, activeRowsCount))}
              </span>
            </div>

            <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
              <div
                className="actions"
                role="group"
                aria-label={ui.viewModeLabel}
                style={{ gap: '0.35rem', flexWrap: 'wrap' }}
              >
                <button
                  type="button"
                  className={viewMode === 'graphemes' ? 'btn primary' : 'btn'}
                  aria-pressed={viewMode === 'graphemes'}
                  onClick={() => {
                    setViewMode('graphemes');
                    setVisibleLimit(PAGE_STEP);
                  }}
                >
                  <IconListDetails size={16} aria-hidden />
                  {ui.viewGraphemes} ({formatNumber(lang, result.stats.graphemes)})
                </button>
                <button
                  type="button"
                  className={viewMode === 'codepoints' ? 'btn primary' : 'btn'}
                  aria-pressed={viewMode === 'codepoints'}
                  onClick={() => {
                    setViewMode('codepoints');
                    setVisibleLimit(PAGE_STEP);
                  }}
                >
                  <IconCode size={16} aria-hidden />
                  {ui.viewCodePoints} ({formatNumber(lang, result.stats.codePoints)})
                </button>
              </div>

              <div
                className="actions"
                role="group"
                aria-label={ui.filterLabel}
                style={{ gap: '0.35rem', flexWrap: 'wrap' }}
              >
                <button
                  type="button"
                  className={filterMode === 'all' ? 'btn primary' : 'btn'}
                  aria-pressed={filterMode === 'all'}
                  onClick={() => {
                    setFilterMode('all');
                    setVisibleLimit(PAGE_STEP);
                  }}
                >
                  {ui.filterAll}
                </button>
                <button
                  type="button"
                  className={filterMode === 'anomalies' ? 'btn primary' : 'btn'}
                  aria-pressed={filterMode === 'anomalies'}
                  onClick={() => {
                    setFilterMode('anomalies');
                    setVisibleLimit(PAGE_STEP);
                  }}
                >
                  {ui.filterAnomalies}
                </button>
                <button
                  type="button"
                  className={filterMode === 'non-ascii' ? 'btn primary' : 'btn'}
                  aria-pressed={filterMode === 'non-ascii'}
                  onClick={() => {
                    setFilterMode('non-ascii');
                    setVisibleLimit(PAGE_STEP);
                  }}
                >
                  {ui.filterNonAscii}
                </button>
              </div>
            </div>

            {activeRowsCount === 0 ? (
              <p className="meta" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <IconInfoCircle size={16} aria-hidden />
                {ui.noFilteredRows}
              </p>
            ) : viewMode === 'graphemes' ? (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colIndex}</th>
                      <th>{ui.colGlyph}</th>
                      <th>{ui.colCodePoints}</th>
                      <th>{ui.colUtf8}</th>
                      <th>{ui.colUtf16}</th>
                      <th>{ui.colBlock}</th>
                      <th>{ui.colEscapes}</th>
                      <th>{ui.colFlags}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredGraphemes.slice(0, visibleLimit).map((g) => (
                      <tr
                        key={g.index}
                        style={
                          g.hasAnomaly
                            ? { background: 'rgba(180, 83, 9, 0.08)' }
                            : undefined
                        }
                      >
                        <td className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {formatNumber(lang, g.index)}
                        </td>
                        <td>
                          {g.displayBadge ? (
                            <span
                              dir="ltr"
                              style={{
                                display: 'inline-block',
                                padding: '0.15rem 0.45rem',
                                borderRadius: '5px',
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                                background: g.isInvisibleOnly
                                  ? 'rgba(185, 28, 28, 0.16)'
                                  : 'rgba(127, 127, 127, 0.18)',
                                color: g.isInvisibleOnly ? '#b91c1c' : 'inherit',
                              }}
                            >
                              {g.displayBadge}
                            </span>
                          ) : (
                            <span
                              style={{
                                display: 'inline-block',
                                minWidth: '1.75rem',
                                textAlign: 'center',
                                fontSize: '1.2rem',
                                padding: '0.1rem 0.35rem',
                                borderRadius: '5px',
                                background: 'rgba(127, 127, 127, 0.1)',
                              }}
                            >
                              {g.segment}
                            </span>
                          )}
                        </td>
                        <td>
                          <code className="output" dir="ltr" style={{ fontSize: '0.8rem' }}>
                            {g.codePoints.map((c) => c.hex).join(' ')}
                          </code>
                        </td>
                        <td>
                          <code className="output" dir="ltr" style={{ fontSize: '0.78rem' }}>
                            {g.utf8Hex}
                          </code>
                        </td>
                        <td>
                          <code className="output" dir="ltr" style={{ fontSize: '0.78rem' }}>
                            {g.utf16Hex}
                          </code>
                        </td>
                        <td style={{ fontSize: '0.82rem' }}>
                          <div>{ui[BLOCK_UI_KEY[g.primaryBlock]]}</div>
                          <span className="meta">{ui[CAT_UI_KEY[g.primaryCategory]]}</span>
                        </td>
                        <td>
                          <div className="stack" style={{ gap: '0.15rem' }}>
                            <code className="output" dir="ltr" style={{ fontSize: '0.76rem' }}>
                              {g.escapes.js}
                            </code>
                            <code className="output" dir="ltr" style={{ fontSize: '0.76rem' }}>
                              {g.escapes.htmlHex}
                            </code>
                          </div>
                        </td>
                        <td style={{ fontSize: '0.78rem' }}>
                          <div className="stack" style={{ gap: '0.2rem' }}>
                            {g.isZwjSequence && (
                              <span style={{ color: '#0f766e', fontWeight: 600 }}>
                                {ui.tagZwjSeq}
                              </span>
                            )}
                            {g.isFlagSequence && (
                              <span style={{ color: '#2563eb', fontWeight: 600 }}>
                                {ui.tagFlagSeq}
                              </span>
                            )}
                            {g.hasSurrogatePair && !g.isZwjSequence && !g.isFlagSequence && (
                              <span style={{ color: '#d97706', fontWeight: 600 }}>
                                {ui.tagSurrogatePair}
                              </span>
                            )}
                            {g.isCombiningSequence && (
                              <span style={{ color: '#1d4ed8', fontWeight: 600 }}>
                                {ui.tagCombining}
                              </span>
                            )}
                            {g.flags.map((f) => (
                              <span
                                key={f}
                                style={{
                                  color: f === 'bidi-override' || f === 'lone-surrogate' || f === 'tag' ? '#b91c1c' : '#b45309',
                                  fontWeight: 600,
                                }}
                              >
                                {ui[SECURITY_UI_KEY[f]]}
                              </span>
                            ))}
                            {g.codePoints.map((c) =>
                              c.lookalikeLatin ? (
                                <span
                                  key={c.index}
                                  style={{ color: '#b45309', fontWeight: 700 }}
                                >
                                  {ui.tagLookalike.replace('{latin}', c.lookalikeLatin)}
                                </span>
                              ) : null,
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colIndex}</th>
                      <th>{ui.colGlyph}</th>
                      <th>{ui.colCodePoints}</th>
                      <th>{ui.colDecimal}</th>
                      <th>{ui.colUtf8}</th>
                      <th>{ui.colUtf16}</th>
                      <th>{ui.colBlock}</th>
                      <th>{ui.colEscapes}</th>
                      <th>{ui.colFlags}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCodePoints.slice(0, visibleLimit).map((c) => (
                      <tr
                        key={c.index}
                        style={
                          c.flags.length > 0
                            ? { background: 'rgba(180, 83, 9, 0.08)' }
                            : undefined
                        }
                      >
                        <td className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {formatNumber(lang, c.index)}
                        </td>
                        <td>
                          {c.badge ? (
                            <span
                              dir="ltr"
                              style={{
                                display: 'inline-block',
                                padding: '0.15rem 0.45rem',
                                borderRadius: '5px',
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                                background: c.isInvisible
                                  ? 'rgba(185, 28, 28, 0.16)'
                                  : 'rgba(127, 127, 127, 0.18)',
                                color: c.isInvisible ? '#b91c1c' : 'inherit',
                              }}
                            >
                              {c.badge}
                            </span>
                          ) : (
                            <span
                              style={{
                                display: 'inline-block',
                                minWidth: '1.75rem',
                                textAlign: 'center',
                                fontSize: '1.2rem',
                                padding: '0.1rem 0.35rem',
                                borderRadius: '5px',
                                background: 'rgba(127, 127, 127, 0.1)',
                              }}
                            >
                              {c.char}
                            </span>
                          )}
                        </td>
                        <td>
                          <code className="output" dir="ltr" style={{ fontSize: '0.8rem' }}>
                            {c.hex}
                          </code>
                        </td>
                        <td style={{ fontVariantNumeric: 'tabular-nums', fontSize: '0.82rem' }}>
                          {formatNumber(lang, c.decimal)}
                        </td>
                        <td>
                          <code className="output" dir="ltr" style={{ fontSize: '0.78rem' }}>
                            {c.utf8Hex}
                          </code>
                        </td>
                        <td>
                          <code className="output" dir="ltr" style={{ fontSize: '0.78rem' }}>
                            {c.utf16Hex}
                          </code>
                        </td>
                        <td style={{ fontSize: '0.82rem' }}>
                          <div>{ui[BLOCK_UI_KEY[c.block]]}</div>
                          <span className="meta">{ui[CAT_UI_KEY[c.category]]}</span>
                        </td>
                        <td>
                          <div className="stack" style={{ gap: '0.15rem' }}>
                            <code className="output" dir="ltr" style={{ fontSize: '0.76rem' }}>
                              {c.escapes.js}
                            </code>
                            <code className="output" dir="ltr" style={{ fontSize: '0.76rem' }}>
                              {c.escapes.htmlHex}
                            </code>
                          </div>
                        </td>
                        <td style={{ fontSize: '0.78rem' }}>
                          <div className="stack" style={{ gap: '0.2rem' }}>
                            {c.isSurrogatePair && (
                              <span style={{ color: '#d97706', fontWeight: 600 }}>
                                {ui.tagSurrogatePair}
                              </span>
                            )}
                            {c.flags.map((f) => (
                              <span
                                key={f}
                                style={{
                                  color: f === 'bidi-override' || f === 'lone-surrogate' || f === 'tag' ? '#b91c1c' : '#b45309',
                                  fontWeight: 600,
                                }}
                              >
                                {ui[SECURITY_UI_KEY[f]]}
                              </span>
                            ))}
                            {c.lookalikeLatin && (
                              <span style={{ color: '#b45309', fontWeight: 700 }}>
                                {ui.tagLookalike.replace('{latin}', c.lookalikeLatin)}
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {activeRowsCount > visibleLimit && (
              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  onClick={() => setVisibleLimit((prev) => prev + PAGE_STEP)}
                >
                  {ui.showMoreBtn.replace(
                    '{remaining}',
                    formatNumber(lang, activeRowsCount - visibleLimit),
                  )}
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
