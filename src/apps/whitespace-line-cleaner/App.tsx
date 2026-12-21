import { useId, useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconArrowsExchange,
  IconCircleCheck,
  IconEye,
  IconEyeOff,
  IconFileText,
  IconInfoCircle,
  IconRefresh,
  IconSparkles,
  IconTrash,
  IconWand,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  cleanText,
  countLines,
  DEFAULT_OPTIONS,
  DEFAULT_PRESET,
  DEFAULT_SAMPLE_TEXT,
  detectActivePreset,
  INVISIBLE_KINDS,
  MAX_INPUT_CHARS,
  PRESET_ORDER,
  PRESETS,
  tokenizeWhitespaceGlyphs,
  utf8ByteLength,
  type BlankLineMode,
  type CleanerOptions,
  type GlyphTokenKind,
  type InvisibleKind,
  type LineEndingMode,
  type PipelineStepId,
  type PresetId,
  type TabMode,
  type TabWidth,
} from './cleaner';

const PRESET_LABEL_KEYS: Record<PresetId, string> = {
  pdf: 'presetPdf',
  trailing: 'presetTrailing',
  flatten: 'presetFlatten',
  markdown: 'presetMarkdown',
  purge: 'presetPurge',
};

const PRESET_DESC_KEYS: Record<PresetId, string> = {
  pdf: 'presetPdfDesc',
  trailing: 'presetTrailingDesc',
  flatten: 'presetFlattenDesc',
  markdown: 'presetMarkdownDesc',
  purge: 'presetPurgeDesc',
};

const STEP_TITLE_KEYS: Record<PipelineStepId, string> = {
  stripInvisible: 'stepStripInvisible',
  normalizeUnicodeSpaces: 'stepNormalizeUnicode',
  stripControlChars: 'stepStripControl',
  lineEndings: 'stepLineEndings',
  tabs: 'stepTabs',
  trimLeading: 'stepTrimLeading',
  trimTrailing: 'stepTrimTrailing',
  collapseSpaces: 'stepCollapseSpaces',
  blankLines: 'stepBlankLines',
  unwrapParagraphs: 'stepUnwrapParagraphs',
  trimOuter: 'stepTrimOuter',
  trailingNewline: 'stepTrailingNewline',
};

const STEP_DESC_KEYS: Record<PipelineStepId, string> = {
  stripInvisible: 'stepStripInvisibleDesc',
  normalizeUnicodeSpaces: 'stepNormalizeUnicodeDesc',
  stripControlChars: 'stepStripControlDesc',
  lineEndings: 'stepLineEndingsDesc',
  tabs: 'stepTabsDesc',
  trimLeading: 'stepTrimLeadingDesc',
  trimTrailing: 'stepTrimTrailingDesc',
  collapseSpaces: 'stepCollapseSpacesDesc',
  blankLines: 'stepBlankLinesDesc',
  unwrapParagraphs: 'stepUnwrapParagraphsDesc',
  trimOuter: 'stepTrimOuterDesc',
  trailingNewline: 'stepTrailingNewlineDesc',
};

const INVISIBLE_LABEL_KEYS: Record<InvisibleKind, string> = {
  bom: 'charBom',
  zwsp: 'charZwsp',
  zwnj: 'charZwnj',
  zwj: 'charZwj',
  wordJoiner: 'charWordJoiner',
  softHyphen: 'charSoftHyphen',
  nbsp: 'charNbsp',
  ideographicSpace: 'charIdeographic',
  otherUnicodeSpace: 'charOtherUnicode',
  tab: 'charTab',
  cr: 'charCr',
  lf: 'charLf',
  control: 'charControl',
};

const INVISIBLE_CODEPOINTS: Record<InvisibleKind, string> = {
  bom: 'U+FEFF',
  zwsp: 'U+200B',
  zwnj: 'U+200C',
  zwj: 'U+200D',
  wordJoiner: 'U+2060',
  softHyphen: 'U+00AD',
  nbsp: 'U+00A0',
  ideographicSpace: 'U+3000',
  otherUnicodeSpace: 'U+2000–205F',
  tab: 'U+0009',
  cr: 'U+000D',
  lf: 'U+000A',
  control: 'U+0000–001F',
};

const INVISIBLE_GLYPHS: Record<InvisibleKind, string> = {
  bom: '⊘',
  zwsp: '⊘',
  zwnj: '⊘',
  zwj: '⊘',
  wordJoiner: '⊘',
  softHyphen: '⊘',
  nbsp: '⍽',
  ideographicSpace: '⍽',
  otherUnicodeSpace: '⍽',
  tab: '→',
  cr: '␍',
  lf: '↵',
  control: '␦',
};

const GLYPH_STYLES: Record<
  GlyphTokenKind,
  { color: string; background?: string; fontWeight?: number; opacity?: number }
> = {
  text: { color: 'inherit' },
  space: { color: 'var(--muted)', opacity: 0.65 },
  nbsp: { color: '#b45309', background: 'rgba(245, 158, 11, 0.16)', fontWeight: 700 },
  tab: { color: '#4f46e5', background: 'rgba(99, 102, 241, 0.14)', fontWeight: 700 },
  cr: { color: '#0f766e', background: 'rgba(20, 184, 166, 0.14)', fontWeight: 600 },
  lf: { color: '#0d9488', background: 'rgba(20, 184, 166, 0.10)', fontWeight: 600 },
  zw: { color: '#be123c', background: 'rgba(244, 63, 94, 0.16)', fontWeight: 700 },
  control: { color: '#9333ea', background: 'rgba(168, 85, 247, 0.16)', fontWeight: 700 },
};

const TAB_WIDTHS: readonly TabWidth[] = [2, 4, 8];

function fmtInt(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, Math.round(value), { maximumFractionDigits: 0 });
}

function fmtSignedInt(lang: AppProps['lang'], value: number): string {
  if (value === 0) return '0';
  const sign = value > 0 ? '+' : '−';
  return `${sign}${fmtInt(lang, Math.abs(value))}`;
}

function GlyphPreview({
  text,
  ariaLabel,
  emptyText,
}: {
  text: string;
  ariaLabel: string;
  emptyText: string;
}) {
  const tokens = useMemo(() => tokenizeWhitespaceGlyphs(text), [text]);

  if (!text) {
    return (
      <div
        className="meta"
        style={{
          minHeight: '11rem',
          padding: '0.75rem',
          border: '1px dashed var(--line)',
          borderRadius: '0.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {emptyText}
      </div>
    );
  }

  return (
    <pre
      aria-label={ariaLabel}
      style={{
        margin: 0,
        minHeight: '11rem',
        maxHeight: '22rem',
        overflow: 'auto',
        padding: '0.75rem',
        border: '1px solid var(--line)',
        borderRadius: '0.5rem',
        background: 'var(--bg)',
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-word',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
        fontSize: '0.84rem',
        lineHeight: 1.6,
        direction: 'ltr',
        textAlign: 'left',
      }}
    >
      {tokens.map((tok, index) => (
        <span key={index}>
          {tok.kind === 'text' ? (
            tok.value
          ) : (
            <span
              style={{
                display: 'inline-block',
                borderRadius: '0.2rem',
                padding: tok.kind === 'space' ? 0 : '0 0.08rem',
                color: GLYPH_STYLES[tok.kind].color,
                background: GLYPH_STYLES[tok.kind].background,
                fontWeight: GLYPH_STYLES[tok.kind].fontWeight,
                opacity: GLYPH_STYLES[tok.kind].opacity,
              }}
            >
              {tok.value}
            </span>
          )}
          {tok.breakAfter ? '\n' : null}
        </span>
      ))}
    </pre>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const inputId = useId();
  const outputId = useId();

  const [input, setInput] = useState<string>(DEFAULT_SAMPLE_TEXT);
  const [options, setOptions] = useState<CleanerOptions>(() => ({ ...DEFAULT_OPTIONS }));
  const [showGlyphs, setShowGlyphs] = useState<boolean>(true);
  const [onlyDetectedChars, setOnlyDetectedChars] = useState<boolean>(true);

  const activePreset = useMemo(() => detectActivePreset(options), [options]);

  const result = useMemo(() => cleanText(input, options), [input, options]);

  const inputMeta = useMemo(
    () => ({
      chars: input.length,
      bytes: utf8ByteLength(input),
      lines: countLines(input),
    }),
    [input],
  );

  const visibleInspectorKinds = useMemo(() => {
    if (!result.ok || !onlyDetectedChars) return [...INVISIBLE_KINDS];
    const detected: InvisibleKind[] = INVISIBLE_KINDS.filter(
      (kind) => result.stats.inputInvisible[kind] > 0 || result.stats.outputInvisible[kind] > 0,
    );
    return detected;
  }, [result, onlyDetectedChars]);

  const totalStepChanges = useMemo(() => {
    if (!result.ok) return 0;
    const counts: number[] = result.steps.map((s) => s.changedCount);
    return counts.reduce((acc, n) => acc + n, 0);
  }, [result]);

  const applyPreset = (presetId: PresetId) => {
    setOptions({ ...PRESETS[presetId] });
  };

  const updateOption = <K extends keyof CleanerOptions>(key: K, value: CleanerOptions[K]) => {
    setOptions((prev) => ({ ...prev, [key]: value }));
  };

  const handleSwap = () => {
    if (!result.ok || !result.output) return;
    setInput(result.output);
  };

  const handleLoadSample = () => {
    setInput(DEFAULT_SAMPLE_TEXT);
  };

  const handleClear = () => {
    setInput('');
  };

  const handleResetOptions = () => {
    setOptions({ ...PRESETS[DEFAULT_PRESET] });
  };

  const errorMessage = !result.ok
    ? ui.errorTooLong
        .replace('{length}', fmtInt(lang, result.error.length))
        .replace('{max}', fmtInt(lang, result.error.max))
    : null;

  const specialCleanedCount = result.ok
    ? result.stats.invisibleRemoved + result.stats.unicodeSpacesReplaced + result.stats.controlCharsRemoved
    : 0;

  return (
    <div className="stack" dir={dir} style={{ gap: '1.15rem' }}>
      {/* Presets bar */}
      <section className="panel stack" style={{ gap: '0.75rem' }}>
        <div
          className="row"
          style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            <IconSparkles size={18} aria-hidden="true" />
            <strong>{ui.presetsHeading}</strong>
            <span
              className="meta"
              style={{
                padding: '0.12rem 0.5rem',
                borderRadius: '999px',
                border: '1px solid var(--line)',
                fontSize: '0.78rem',
              }}
            >
              {activePreset ? ui[PRESET_LABEL_KEYS[activePreset]] : ui.presetCustom}
            </span>
          </div>
          <div className="actions" style={{ margin: 0, gap: '0.4rem' }}>
            <button
              type="button"
              className="btn"
              onClick={() => setShowGlyphs((prev) => !prev)}
              aria-pressed={showGlyphs}
            >
              {showGlyphs ? <IconEyeOff size={16} aria-hidden="true" /> : <IconEye size={16} aria-hidden="true" />}
              {showGlyphs ? ui.hideGlyphs : ui.showGlyphs}
            </button>
            <button type="button" className="btn" onClick={handleResetOptions}>
              <IconRefresh size={16} aria-hidden="true" />
              {ui.resetPipeline}
            </button>
          </div>
        </div>

        <div className="actions" style={{ margin: 0, gap: '0.45rem', flexWrap: 'wrap' }}>
          {PRESET_ORDER.map((presetId) => {
            const isActive = activePreset === presetId;
            return (
              <button
                key={presetId}
                type="button"
                className={isActive ? 'btn primary' : 'btn'}
                aria-pressed={isActive}
                title={ui[PRESET_DESC_KEYS[presetId]]}
                onClick={() => applyPreset(presetId)}
              >
                <IconWand size={15} aria-hidden="true" />
                {ui[PRESET_LABEL_KEYS[presetId]]}
              </button>
            );
          })}
        </div>

        <p className="meta" style={{ margin: 0, fontSize: '0.84rem' }}>
          {activePreset ? ui[PRESET_DESC_KEYS[activePreset]] : ui.presetCustomDesc}
        </p>
      </section>

      {/* Validation error */}
      {errorMessage && (
        <div
          role="alert"
          className="panel"
          style={{
            borderColor: '#dc2626',
            color: '#991b1b',
            background: 'rgba(239, 68, 68, 0.08)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
          }}
        >
          <IconInfoCircle size={18} aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Exact Before/After KPI Strip */}
      {result.ok && (
        <section
          aria-label={ui.statsHeading}
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
            gap: '0.65rem',
          }}
        >
          <div className="stat" style={{ padding: '0.7rem 0.85rem' }}>
            <span className="meta" style={{ fontSize: '0.76rem' }}>
              {ui.kpiCharsRemoved}
            </span>
            <strong style={{ fontSize: '1.25rem', fontVariantNumeric: 'tabular-nums' }}>
              {fmtInt(lang, result.stats.charsRemoved)}
            </strong>
            <span className="meta" style={{ fontSize: '0.74rem', fontVariantNumeric: 'tabular-nums' }}>
              {formatPercent(lang, result.stats.reductionFraction)}
              {' · '}
              {fmtInt(lang, result.stats.inputChars)} → {fmtInt(lang, result.stats.outputChars)}
            </span>
          </div>

          <div className="stat" style={{ padding: '0.7rem 0.85rem' }}>
            <span className="meta" style={{ fontSize: '0.76rem' }}>
              {ui.kpiBytesSaved}
            </span>
            <strong style={{ fontSize: '1.25rem', fontVariantNumeric: 'tabular-nums' }}>
              {result.stats.bytesSaved >= 0
                ? fmtInt(lang, result.stats.bytesSaved)
                : fmtSignedInt(lang, -result.stats.bytesSaved)}
            </strong>
            <span className="meta" style={{ fontSize: '0.74rem', fontVariantNumeric: 'tabular-nums' }}>
              {fmtInt(lang, result.stats.inputBytes)} → {fmtInt(lang, result.stats.outputBytes)} B
            </span>
          </div>

          <div className="stat" style={{ padding: '0.7rem 0.85rem' }}>
            <span className="meta" style={{ fontSize: '0.76rem' }}>
              {ui.kpiBlankLines}
            </span>
            <strong style={{ fontSize: '1.25rem', fontVariantNumeric: 'tabular-nums' }}>
              {fmtInt(lang, result.stats.blankLinesRemoved)}
            </strong>
            <span className="meta" style={{ fontSize: '0.74rem', fontVariantNumeric: 'tabular-nums' }}>
              {ui.kpiUnwrappedLabel}: {fmtInt(lang, result.stats.linesUnwrapped)}
            </span>
          </div>

          <div className="stat" style={{ padding: '0.7rem 0.85rem' }}>
            <span className="meta" style={{ fontSize: '0.76rem' }}>
              {ui.kpiTrailingSpaces}
            </span>
            <strong style={{ fontSize: '1.25rem', fontVariantNumeric: 'tabular-nums' }}>
              {fmtInt(lang, result.stats.trailingSpacesRemoved)}
            </strong>
            <span className="meta" style={{ fontSize: '0.74rem', fontVariantNumeric: 'tabular-nums' }}>
              {ui.kpiCollapsedLabel}: {fmtInt(lang, result.stats.spacesCollapsed)}
            </span>
          </div>

          <div className="stat" style={{ padding: '0.7rem 0.85rem' }}>
            <span className="meta" style={{ fontSize: '0.76rem' }}>
              {ui.kpiInvisibleNbsp}
            </span>
            <strong style={{ fontSize: '1.25rem', fontVariantNumeric: 'tabular-nums' }}>
              {fmtInt(lang, specialCleanedCount)}
            </strong>
            <span className="meta" style={{ fontSize: '0.74rem', fontVariantNumeric: 'tabular-nums' }}>
              {ui.kpiZwLabel}: {fmtInt(lang, result.stats.invisibleRemoved)}
              {' · '}
              {ui.kpiNbspLabel}: {fmtInt(lang, result.stats.unicodeSpacesReplaced)}
            </span>
          </div>

          <div className="stat" style={{ padding: '0.7rem 0.85rem' }}>
            <span className="meta" style={{ fontSize: '0.76rem' }}>
              {ui.kpiTabsReplaced}
            </span>
            <strong style={{ fontSize: '1.25rem', fontVariantNumeric: 'tabular-nums' }}>
              {fmtInt(lang, result.stats.tabsConverted)}
            </strong>
            <span className="meta" style={{ fontSize: '0.74rem', fontVariantNumeric: 'tabular-nums' }}>
              {ui.kpiEolLabel}: {fmtInt(lang, result.stats.lineEndingsNormalized)}
            </span>
          </div>

          <div className="stat" style={{ padding: '0.7rem 0.85rem' }}>
            <span className="meta" style={{ fontSize: '0.76rem' }}>
              {ui.kpiLineDelta}
            </span>
            <strong style={{ fontSize: '1.25rem', fontVariantNumeric: 'tabular-nums' }}>
              {fmtSignedInt(lang, result.stats.lineDelta)}
            </strong>
            <span className="meta" style={{ fontSize: '0.74rem', fontVariantNumeric: 'tabular-nums' }}>
              {fmtInt(lang, result.stats.inputLines)} → {fmtInt(lang, result.stats.outputLines)}
            </span>
          </div>
        </section>
      )}

      {/* Side-by-side Input & Output Workspace */}
      <div className="split" style={{ alignItems: 'stretch', gap: '1rem' }}>
        {/* Input panel */}
        <section className="panel stack" style={{ gap: '0.65rem', minWidth: 0 }}>
          <div
            className="row"
            style={{ flexWrap: 'wrap', gap: '0.45rem', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <label
              htmlFor={inputId}
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, margin: 0 }}
            >
              <IconFileText size={17} aria-hidden="true" />
              {ui.inputLabel}
            </label>
            <span className="meta" style={{ fontSize: '0.78rem', fontVariantNumeric: 'tabular-nums' }}>
              {fmtInt(lang, inputMeta.chars)} {ui.unitChars}
              {' · '}
              {fmtInt(lang, inputMeta.lines)} {ui.unitLines}
              {' · '}
              {fmtInt(lang, inputMeta.bytes)} B
            </span>
          </div>

          <textarea
            id={inputId}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={ui.inputPlaceholder}
            spellCheck={false}
            rows={10}
            style={{
              width: '100%',
              minHeight: '13rem',
              resize: 'vertical',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              fontSize: '0.86rem',
              lineHeight: 1.55,
              direction: 'ltr',
              textAlign: 'left',
            }}
          />

          <div className="actions" style={{ margin: 0, gap: '0.4rem', flexWrap: 'wrap' }}>
            <button type="button" className="btn" onClick={handleLoadSample}>
              <IconSparkles size={15} aria-hidden="true" />
              {ui.loadSample}
            </button>
            <button
              type="button"
              className="btn"
              onClick={handleSwap}
              disabled={!result.ok || !result.output}
            >
              <IconArrowsExchange size={15} aria-hidden="true" />
              {ui.swapOutputToInput}
            </button>
            <button type="button" className="btn" onClick={handleClear} disabled={!input}>
              <IconTrash size={15} aria-hidden="true" />
              {ui.clearInput}
            </button>
          </div>

          {showGlyphs && (
            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta" style={{ fontSize: '0.78rem', fontWeight: 600 }}>
                {ui.inputGlyphTitle}
              </span>
              <GlyphPreview
                text={input}
                ariaLabel={ui.inputGlyphTitle}
                emptyText={ui.emptyPreview}
              />
            </div>
          )}
        </section>

        {/* Output panel */}
        <section className="panel stack" style={{ gap: '0.65rem', minWidth: 0 }}>
          <div
            className="row"
            style={{ flexWrap: 'wrap', gap: '0.45rem', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <label
              htmlFor={outputId}
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, margin: 0 }}
            >
              <IconCircleCheck size={17} aria-hidden="true" />
              {ui.outputLabel}
            </label>
            {result.ok && (
              <span className="meta" style={{ fontSize: '0.78rem', fontVariantNumeric: 'tabular-nums' }}>
                {fmtInt(lang, result.stats.outputChars)} {ui.unitChars}
                {' · '}
                {fmtInt(lang, result.stats.outputLines)} {ui.unitLines}
                {' · '}
                {fmtInt(lang, result.stats.outputBytes)} B
              </span>
            )}
          </div>

          <textarea
            id={outputId}
            readOnly
            value={result.ok ? result.output : ''}
            placeholder={ui.outputPlaceholder}
            spellCheck={false}
            rows={10}
            style={{
              width: '100%',
              minHeight: '13rem',
              resize: 'vertical',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              fontSize: '0.86rem',
              lineHeight: 1.55,
              direction: 'ltr',
              textAlign: 'left',
            }}
          />

          <div className="actions" style={{ margin: 0, gap: '0.4rem', flexWrap: 'wrap' }}>
            <Copy text={result.ok ? result.output : ''} common={common} />
            <Download
              common={common}
              text={result.ok ? result.output : ''}
              name="cleaned-text.txt"
            />
          </div>

          {showGlyphs && (
            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta" style={{ fontSize: '0.78rem', fontWeight: 600 }}>
                {ui.outputGlyphTitle}
              </span>
              <GlyphPreview
                text={result.ok ? result.output : ''}
                ariaLabel={ui.outputGlyphTitle}
                emptyText={ui.emptyPreview}
              />
            </div>
          )}
        </section>
      </div>

      {/* Whitespace glyph legend */}
      {showGlyphs && (
        <div
          className="panel"
          style={{
            padding: '0.6rem 0.9rem',
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.65rem 1.15rem',
            alignItems: 'center',
            fontSize: '0.8rem',
          }}
        >
          <strong>{ui.legendTitle}:</strong>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <code style={{ direction: 'ltr', color: 'var(--muted)' }}>·</code>
            {ui.legendSpace}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <code style={{ direction: 'ltr', color: '#b45309', background: 'rgba(245, 158, 11, 0.16)', padding: '0 0.25rem', borderRadius: '0.2rem' }}>⍽</code>
            {ui.legendNbsp}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <code style={{ direction: 'ltr', color: '#4f46e5', background: 'rgba(99, 102, 241, 0.14)', padding: '0 0.25rem', borderRadius: '0.2rem' }}>→</code>
            {ui.legendTab}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <code style={{ direction: 'ltr', color: '#0d9488', background: 'rgba(20, 184, 166, 0.10)', padding: '0 0.25rem', borderRadius: '0.2rem' }}>↵</code>
            {ui.legendLf}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <code style={{ direction: 'ltr', color: '#0f766e', background: 'rgba(20, 184, 166, 0.14)', padding: '0 0.25rem', borderRadius: '0.2rem' }}>␍</code>
            {ui.legendCr}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <code style={{ direction: 'ltr', color: '#be123c', background: 'rgba(244, 63, 94, 0.16)', padding: '0 0.25rem', borderRadius: '0.2rem' }}>⊘</code>
            {ui.legendZw}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <code style={{ direction: 'ltr', color: '#9333ea', background: 'rgba(168, 85, 247, 0.16)', padding: '0 0.25rem', borderRadius: '0.2rem' }}>␦</code>
            {ui.legendControl}
          </span>
        </div>
      )}

      {/* Toggleable Cleanup Pipeline in exact execution order */}
      <section className="panel stack" style={{ gap: '0.85rem' }}>
        <div
          className="row"
          style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconAdjustments size={18} aria-hidden="true" />
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.pipelineHeading}</h2>
          </div>
          <span className="meta" style={{ fontSize: '0.8rem', fontVariantNumeric: 'tabular-nums' }}>
            {ui.pipelineTotalEdits.replace('{count}', fmtInt(lang, totalStepChanges))}
          </span>
        </div>

        <p className="meta" style={{ margin: 0, fontSize: '0.84rem' }}>
          {ui.pipelineSub}
        </p>

        <ol
          style={{
            listStyle: 'none',
            padding: 0,
            margin: 0,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(265px, 1fr))',
            gap: '0.6rem',
          }}
        >
          {(result.ok ? result.steps : []).map((step, index) => {
            const stepNum = String(index + 1).padStart(2, '0');
            const isActive = step.enabled;
            const changed = step.changedCount;

            return (
              <li
                key={step.id}
                style={{
                  border: '1px solid var(--line)',
                  borderRadius: '0.55rem',
                  padding: '0.65rem 0.75rem',
                  opacity: isActive ? 1 : 0.72,
                  background: changed > 0 ? 'rgba(59, 130, 246, 0.04)' : 'transparent',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.45rem',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.45rem', minWidth: 0 }}>
                    <span
                      style={{
                        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        padding: '0.1rem 0.35rem',
                        borderRadius: '0.3rem',
                        border: '1px solid var(--line)',
                        color: isActive ? 'var(--accent)' : 'var(--muted)',
                        fontVariantNumeric: 'tabular-nums',
                        flexShrink: 0,
                      }}
                    >
                      {stepNum}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.88rem', lineHeight: 1.3 }}>
                        {ui[STEP_TITLE_KEYS[step.id]]}
                      </div>
                      <div className="meta" style={{ fontSize: '0.76rem', lineHeight: 1.35, marginTop: '0.12rem' }}>
                        {ui[STEP_DESC_KEYS[step.id]]}
                      </div>
                    </div>
                  </div>
                  <span
                    style={{
                      flexShrink: 0,
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      padding: '0.12rem 0.42rem',
                      borderRadius: '999px',
                      border: changed > 0 ? '1px solid var(--accent)' : '1px solid var(--line)',
                      color: changed > 0 ? 'var(--accent)' : 'var(--muted)',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                    title={ui.stepEditsTitle}
                  >
                    {fmtInt(lang, changed)}
                  </span>
                </div>

                {/* Step-specific control */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                  {step.id === 'stripInvisible' && (
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', cursor: 'pointer', margin: 0 }}>
                      <input
                        type="checkbox"
                        checked={options.stripInvisible}
                        onChange={(e) => updateOption('stripInvisible', e.target.checked)}
                      />
                      {options.stripInvisible ? ui.statusEnabled : ui.statusDisabled}
                    </label>
                  )}

                  {step.id === 'normalizeUnicodeSpaces' && (
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', cursor: 'pointer', margin: 0 }}>
                      <input
                        type="checkbox"
                        checked={options.normalizeUnicodeSpaces}
                        onChange={(e) => updateOption('normalizeUnicodeSpaces', e.target.checked)}
                      />
                      {options.normalizeUnicodeSpaces ? ui.statusEnabled : ui.statusDisabled}
                    </label>
                  )}

                  {step.id === 'stripControlChars' && (
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', cursor: 'pointer', margin: 0 }}>
                      <input
                        type="checkbox"
                        checked={options.stripControlChars}
                        onChange={(e) => updateOption('stripControlChars', e.target.checked)}
                      />
                      {options.stripControlChars ? ui.statusEnabled : ui.statusDisabled}
                    </label>
                  )}

                  {step.id === 'lineEndings' && (
                    <select
                      aria-label={ui.stepLineEndings}
                      value={options.lineEndingMode}
                      onChange={(e) => updateOption('lineEndingMode', e.target.value as LineEndingMode)}
                      style={{ fontSize: '0.82rem', width: '100%' }}
                    >
                      <option value="keep">{ui.eolKeep}</option>
                      <option value="lf">{ui.eolLf}</option>
                      <option value="crlf">{ui.eolCrlf}</option>
                    </select>
                  )}

                  {step.id === 'tabs' && (
                    <div style={{ display: 'flex', gap: '0.4rem', width: '100%', flexWrap: 'wrap' }}>
                      <select
                        aria-label={ui.stepTabs}
                        value={options.tabMode}
                        onChange={(e) => updateOption('tabMode', e.target.value as TabMode)}
                        style={{ fontSize: '0.82rem', flex: '1 1 130px' }}
                      >
                        <option value="keep">{ui.tabKeep}</option>
                        <option value="tabsToSpaces">{ui.tabToSpaces}</option>
                        <option value="spacesToTabs">{ui.spacesToTabs}</option>
                      </select>
                      {options.tabMode !== 'keep' && (
                        <select
                          aria-label={ui.tabWidthLabel}
                          value={options.tabWidth}
                          onChange={(e) => updateOption('tabWidth', Number(e.target.value) as TabWidth)}
                          style={{ fontSize: '0.82rem', flex: '0 0 auto' }}
                        >
                          {TAB_WIDTHS.map((w) => (
                            <option key={w} value={w}>
                              {ui.tabWidthOption.replace('{n}', String(w))}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  )}

                  {step.id === 'trimLeading' && (
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', cursor: 'pointer', margin: 0 }}>
                      <input
                        type="checkbox"
                        checked={options.trimLeading}
                        onChange={(e) => updateOption('trimLeading', e.target.checked)}
                      />
                      {options.trimLeading ? ui.statusEnabled : ui.statusDisabled}
                    </label>
                  )}

                  {step.id === 'trimTrailing' && (
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', cursor: 'pointer', margin: 0 }}>
                      <input
                        type="checkbox"
                        checked={options.trimTrailing}
                        onChange={(e) => updateOption('trimTrailing', e.target.checked)}
                      />
                      {options.trimTrailing ? ui.statusEnabled : ui.statusDisabled}
                    </label>
                  )}

                  {step.id === 'collapseSpaces' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', width: '100%' }}>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', cursor: 'pointer', margin: 0 }}>
                        <input
                          type="checkbox"
                          checked={options.collapseSpaces}
                          onChange={(e) => updateOption('collapseSpaces', e.target.checked)}
                        />
                        {options.collapseSpaces ? ui.statusEnabled : ui.statusDisabled}
                      </label>
                      {options.collapseSpaces && !options.trimLeading && (
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', cursor: 'pointer', margin: 0, color: 'var(--muted)' }}>
                          <input
                            type="checkbox"
                            checked={options.preserveIndent}
                            onChange={(e) => updateOption('preserveIndent', e.target.checked)}
                          />
                          {ui.preserveIndentLabel}
                        </label>
                      )}
                    </div>
                  )}

                  {step.id === 'blankLines' && (
                    <select
                      aria-label={ui.stepBlankLines}
                      value={options.blankLineMode}
                      onChange={(e) => updateOption('blankLineMode', e.target.value as BlankLineMode)}
                      style={{ fontSize: '0.82rem', width: '100%' }}
                    >
                      <option value="keep">{ui.blankKeep}</option>
                      <option value="collapse">{ui.blankCollapse}</option>
                      <option value="remove">{ui.blankRemove}</option>
                    </select>
                  )}

                  {step.id === 'unwrapParagraphs' && (
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', cursor: 'pointer', margin: 0 }}>
                      <input
                        type="checkbox"
                        checked={options.unwrapParagraphs}
                        onChange={(e) => updateOption('unwrapParagraphs', e.target.checked)}
                      />
                      {options.unwrapParagraphs ? ui.statusEnabled : ui.statusDisabled}
                    </label>
                  )}

                  {step.id === 'trimOuter' && (
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', cursor: 'pointer', margin: 0 }}>
                      <input
                        type="checkbox"
                        checked={options.trimOuter}
                        onChange={(e) => updateOption('trimOuter', e.target.checked)}
                      />
                      {options.trimOuter ? ui.statusEnabled : ui.statusDisabled}
                    </label>
                  )}

                  {step.id === 'trailingNewline' && (
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', cursor: 'pointer', margin: 0 }}>
                      <input
                        type="checkbox"
                        checked={options.ensureTrailingNewline}
                        onChange={(e) => updateOption('ensureTrailingNewline', e.target.checked)}
                      />
                      {options.ensureTrailingNewline ? ui.statusEnabled : ui.statusDisabled}
                    </label>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Invisible Character Inspector Table */}
      {result.ok && (
        <section className="panel stack" style={{ gap: '0.75rem' }}>
          <div
            className="row"
            style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconInfoCircle size={18} aria-hidden="true" />
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.inspectorHeading}</h2>
            </div>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', cursor: 'pointer', margin: 0 }}>
              <input
                type="checkbox"
                checked={onlyDetectedChars}
                onChange={(e) => setOnlyDetectedChars(e.target.checked)}
              />
              {ui.inspectorOnlyDetected}
            </label>
          </div>

          {visibleInspectorKinds.length === 0 ? (
            <p className="meta" style={{ margin: 0, fontSize: '0.86rem' }}>
              {ui.inspectorNoneFound}
            </p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colGlyph}</th>
                    <th>{ui.colCharacter}</th>
                    <th>{ui.colCodepoint}</th>
                    <th style={{ textAlign: 'end' }}>{ui.colBefore}</th>
                    <th style={{ textAlign: 'end' }}>{ui.colAfter}</th>
                    <th style={{ textAlign: 'end' }}>{ui.colDelta}</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleInspectorKinds.map((kind) => {
                    const before = result.stats.inputInvisible[kind];
                    const after = result.stats.outputInvisible[kind];
                    const delta = after - before;
                    return (
                      <tr key={kind}>
                        <td>
                          <code
                            style={{
                              direction: 'ltr',
                              fontWeight: 700,
                              padding: '0.05rem 0.3rem',
                              borderRadius: '0.2rem',
                              background: 'rgba(148, 163, 184, 0.14)',
                            }}
                          >
                            {INVISIBLE_GLYPHS[kind]}
                          </code>
                        </td>
                        <td>{ui[INVISIBLE_LABEL_KEYS[kind]]}</td>
                        <td>
                          <code style={{ direction: 'ltr', fontSize: '0.8rem', fontVariantNumeric: 'tabular-nums' }}>
                            {INVISIBLE_CODEPOINTS[kind]}
                          </code>
                        </td>
                        <td style={{ textAlign: 'end', fontVariantNumeric: 'tabular-nums' }}>
                          {fmtInt(lang, before)}
                        </td>
                        <td style={{ textAlign: 'end', fontVariantNumeric: 'tabular-nums' }}>
                          {fmtInt(lang, after)}
                        </td>
                        <td
                          style={{
                            textAlign: 'end',
                            fontVariantNumeric: 'tabular-nums',
                            color: delta < 0 ? '#0d9488' : delta > 0 ? '#b45309' : 'var(--muted)',
                            fontWeight: delta !== 0 ? 700 : 400,
                          }}
                        >
                          {fmtSignedInt(lang, delta)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <p className="meta" style={{ margin: 0, fontSize: '0.78rem' }}>
            {ui.maxCharsNote.replace('{max}', fmtInt(lang, MAX_INPUT_CHARS))}
          </p>
        </section>
      )}
    </div>
  );
}
