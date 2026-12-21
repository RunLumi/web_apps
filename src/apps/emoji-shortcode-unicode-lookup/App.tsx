import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  IconAdjustments,
  IconCheck,
  IconCode,
  IconCopy,
  IconHash,
  IconInfoCircle,
  IconListDetails,
  IconRefresh,
  IconSparkles,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { getLocale, type AppProps } from '../../lib/model';
import {
  buildInspectionSummary,
  DEFAULT_EMOJI_GLYPH,
  EMOJI_CATEGORIES,
  EMOJI_DATABASE,
  getEntryCodepointLabels,
  inspectEmoji,
  parseInspectInput,
  searchEmojis,
  splitGraphemes,
  type CodepointRole,
  type EmojiCategory,
  type EmojiEntry,
} from './emojiData';

const CATEGORY_LABEL_KEYS: Record<EmojiCategory, string> = {
  Faces: 'catFaces',
  Hands: 'catHands',
  'Dev & UI': 'catDevUi',
  Objects: 'catObjects',
  Nature: 'catNature',
  Food: 'catFood',
  Travel: 'catTravel',
  Symbols: 'catSymbols',
};

const ROLE_LABEL_KEYS: Record<CodepointRole, string> = {
  base: 'roleBase',
  zwj: 'roleZwj',
  vs16: 'roleVs16',
  vs15: 'roleVs15',
  'skin-tone': 'roleSkinTone',
  'regional-indicator': 'roleRegional',
  keycap: 'roleKeycap',
  tag: 'roleTag',
};

const COMPLEX_SAMPLES: ReadonlyArray<{ glyph: string; labelKey: string }> = [
  { glyph: '🚀', labelKey: 'sampleRocket' },
  { glyph: '👨‍💻', labelKey: 'sampleDev' },
  { glyph: '👍🏽', labelKey: 'sampleSkin' },
  { glyph: '❤️', labelKey: 'sampleHeart' },
  { glyph: '#️⃣', labelKey: 'sampleKeycap' },
  { glyph: '🇻🇳', labelKey: 'sampleFlag' },
];

type FormatRow = {
  key: string;
  labelKey: string;
  value: string;
};

type ClickMode = 'inspect' | 'copy';

export default function App({ lang, ui, common }: AppProps<Record<string, string>>) {
  const uid = useId();
  const dir = getLocale(lang).dir;
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [rawInput, setRawInput] = useState<string>(DEFAULT_EMOJI_GLYPH);
  const [selectedGlyph, setSelectedGlyph] = useState<string>(DEFAULT_EMOJI_GLYPH);
  const [inputSource, setInputSource] = useState<'glyph' | 'codepoint'>('glyph');
  const [inputError, setInputError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeCategory, setActiveCategory] = useState<EmojiCategory | 'all'>('all');
  const [clickMode, setClickMode] = useState<ClickMode>('copy');

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [copiedValue, setCopiedValue] = useState<string>('');
  const [copyFailedText, setCopyFailedText] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const categoryCounts = useMemo(() => {
    const counts = new Map<EmojiCategory, number>();
    for (const entry of EMOJI_DATABASE) {
      counts.set(entry.category, (counts.get(entry.category) ?? 0) + 1);
    }
    return counts;
  }, []);

  const filteredEmojis = useMemo<EmojiEntry[]>(
    () => searchEmojis(searchQuery, activeCategory),
    [searchQuery, activeCategory],
  );

  const pastedClusters = useMemo<string[]>(() => {
    if (inputSource !== 'glyph' || inputError !== null) return [];
    const clusters = splitGraphemes(rawInput);
    return clusters.length > 1 ? clusters : [];
  }, [rawInput, inputSource, inputError]);

  const inspection = useMemo(() => inspectEmoji(selectedGlyph), [selectedGlyph]);

  const summaryText = useMemo(() => buildInspectionSummary(inspection), [inspection]);

  const formatRows = useMemo<FormatRow[]>(() => {
    const rows: FormatRow[] = [
      { key: 'glyph', labelKey: 'fmtGlyph', value: inspection.glyph },
    ];
    if (inspection.matchedEntry) {
      rows.push({
        key: 'shortcode',
        labelKey: 'fmtShortcode',
        value: inspection.matchedEntry.shortcode,
      });
    }
    rows.push(
      { key: 'codepoints', labelKey: 'fmtCodepoints', value: inspection.codepointLabels },
      { key: 'utf8', labelKey: 'fmtUtf8Hex', value: inspection.utf8Hex },
      { key: 'utf16', labelKey: 'fmtUtf16Hex', value: inspection.utf16Hex },
      { key: 'jsEscape', labelKey: 'fmtJsEscape', value: inspection.jsEscape },
      { key: 'jsUtf16', labelKey: 'fmtJsUtf16', value: inspection.jsUtf16Escape },
      { key: 'cssEscape', labelKey: 'fmtCssEscape', value: inspection.cssEscape },
      { key: 'htmlHex', labelKey: 'fmtHtmlHex', value: inspection.htmlHex },
      { key: 'htmlDec', labelKey: 'fmtHtmlDec', value: inspection.htmlDec },
      { key: 'python', labelKey: 'fmtPython', value: inspection.pythonEscape },
      { key: 'url', labelKey: 'fmtUrl', value: inspection.urlEncoded },
      { key: 'twemoji', labelKey: 'fmtTwemoji', value: inspection.twemojiId },
    );
    return rows;
  }, [inspection]);

  const sequenceBadges = useMemo<Array<{ key: string; label: string; accent: boolean }>>(() => {
    const badges: Array<{ key: string; label: string; accent: boolean }> = [
      {
        key: 'source',
        label: inspection.matchedEntry ? ui.badgeCurated : ui.badgeCustom,
        accent: false,
      },
    ];
    if (inspection.hasZwj) {
      badges.push({ key: 'zwj', label: ui.badgeZwj, accent: true });
    }
    if (inspection.hasVs16) {
      badges.push({ key: 'vs16', label: ui.badgeVs16, accent: true });
    }
    if (inspection.hasVs15) {
      badges.push({ key: 'vs15', label: ui.badgeVs15, accent: false });
    }
    if (inspection.hasSkinTone) {
      badges.push({ key: 'skin', label: ui.badgeSkinTone, accent: true });
    }
    if (inspection.hasKeycap) {
      badges.push({ key: 'keycap', label: ui.badgeKeycap, accent: true });
    }
    if (inspection.isFlagSequence) {
      badges.push({ key: 'flag', label: ui.badgeFlag, accent: true });
    }
    if (inspection.isMultiCodepoint) {
      badges.push({ key: 'multi', label: ui.badgeMulti, accent: false });
    }
    return badges;
  }, [inspection, ui]);

  const copyText = async (key: string, value: string) => {
    setCopyFailedText(null);
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setCopiedValue(value);
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        setCopiedKey(null);
      }, 1800);
    } catch {
      setCopyFailedText(value);
    }
  };

  const applyRawInput = (nextRaw: string) => {
    setRawInput(nextRaw);
    setCopyFailedText(null);
    const trimmed = nextRaw.trim();
    if (!trimmed) {
      setInputError(null);
      return;
    }
    const parsed = parseInspectInput(nextRaw);
    if (parsed.error !== null) {
      setInputError(parsed.error);
      return;
    }
    setInputError(null);
    setSelectedGlyph(parsed.glyph);
    setInputSource(parsed.source === 'codepoint' ? 'codepoint' : 'glyph');
  };

  const handleInspectSubmit = () => {
    const parsed = parseInspectInput(rawInput);
    if (parsed.error !== null) {
      setInputError(parsed.error);
      return;
    }
    setInputError(null);
    setSelectedGlyph(parsed.glyph);
    setInputSource(parsed.source === 'codepoint' ? 'codepoint' : 'glyph');
  };

  const selectGlyph = (glyph: string, triggerCopy: boolean) => {
    setRawInput(glyph);
    setSelectedGlyph(glyph);
    setInputSource('glyph');
    setInputError(null);
    if (triggerCopy) {
      void copyText(`tile-${glyph}`, glyph);
    }
  };

  const resetAll = () => {
    setRawInput(DEFAULT_EMOJI_GLYPH);
    setSelectedGlyph(DEFAULT_EMOJI_GLYPH);
    setInputSource('glyph');
    setInputError(null);
    setCopyFailedText(null);
  };

  return (
    <div className="stack" dir={dir}>
      {/* Top Direct Emoji / Codepoint Inspector Bar */}
      <section className="panel stack">
        <div
          className="row"
          style={{
            flexWrap: 'wrap',
            gap: '0.5rem',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <h2
            style={{
              margin: 0,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
            }}
          >
            <IconSparkles size={19} aria-hidden="true" />
            {ui.inspectorBarHeading}
          </h2>
          <div className="actions" style={{ gap: '0.4rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setRawInput('');
                setInputError(null);
              }}
            >
              <IconTrash size={16} aria-hidden="true" />
              {ui.clearInputBtn}
            </button>
            <button type="button" className="btn" onClick={resetAll}>
              <IconRefresh size={16} aria-hidden="true" />
              {ui.resetBtn}
            </button>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleInspectSubmit();
          }}
          className="row"
          style={{ gap: '0.5rem', flexWrap: 'wrap', alignItems: 'flex-end' }}
        >
          <label
            htmlFor={`${uid}-inspect`}
            style={{ flex: '1 1 240px', minWidth: 0 }}
          >
            <span>{ui.inspectorInputLabel}</span>
            <input
              id={`${uid}-inspect`}
              type="text"
              value={rawInput}
              placeholder={ui.inspectorPlaceholder}
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => applyRawInput(e.target.value)}
              style={{ direction: 'ltr', fontFamily: 'var(--mono, ui-monospace, monospace)' }}
            />
          </label>
          <button type="submit" className="btn primary">
            <IconCode size={17} aria-hidden="true" />
            {ui.inspectBtn}
          </button>
        </form>

        {inputError && (
          <div
            role="alert"
            style={{
              color: 'var(--bad, #dc2626)',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontSize: '0.92rem',
            }}
          >
            <IconInfoCircle size={17} aria-hidden="true" />
            <span>{ui[inputError]}</span>
          </div>
        )}

        {inputSource === 'codepoint' && !inputError && (
          <div
            className="meta"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
          >
            <IconHash size={15} aria-hidden="true" />
            <span>
              {ui.sourceCodepointNotice}: <strong style={{ direction: 'ltr' }}>{inspection.glyph}</strong>
            </span>
          </div>
        )}

        {pastedClusters.length > 1 && (
          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta">{ui.pastedClustersLabel}</span>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.35rem' }}>
              {pastedClusters.map((cluster, idx) => (
                <button
                  key={`${cluster}-${idx}`}
                  type="button"
                  className={`btn ${selectedGlyph === cluster ? 'primary' : ''}`}
                  aria-pressed={selectedGlyph === cluster}
                  onClick={() => setSelectedGlyph(cluster)}
                  style={{ fontSize: '1.15rem', padding: '0.3rem 0.65rem' }}
                >
                  {cluster}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="stack" style={{ gap: '0.35rem' }}>
          <span className="meta">{ui.quickSamplesLabel}</span>
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            {COMPLEX_SAMPLES.map((sample) => (
              <button
                key={sample.glyph}
                type="button"
                className={`btn ${selectedGlyph === sample.glyph ? 'primary' : ''}`}
                aria-pressed={selectedGlyph === sample.glyph}
                onClick={() => selectGlyph(sample.glyph, false)}
              >
                <span aria-hidden="true" style={{ fontSize: '1.05rem' }}>
                  {sample.glyph}
                </span>
                <span>{ui[sample.labelKey]}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Main Split Workbench */}
      <div className="split">
        {/* Left: Curated Emoji Grid & Search */}
        <section className="panel stack" style={{ minWidth: 0 }}>
          <div
            className="row"
            style={{
              flexWrap: 'wrap',
              gap: '0.5rem',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <h2
              style={{
                margin: 0,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
              }}
            >
              <IconListDetails size={19} aria-hidden="true" />
              {ui.gridHeading}
            </h2>
            <div
              className="actions"
              role="group"
              aria-label={ui.clickBehaviorLabel}
              style={{ gap: '0.3rem', flexWrap: 'wrap' }}
            >
              <button
                type="button"
                className={`btn ${clickMode === 'inspect' ? 'primary' : ''}`}
                aria-pressed={clickMode === 'inspect'}
                onClick={() => setClickMode('inspect')}
                style={{ fontSize: '0.82rem', padding: '0.3rem 0.6rem' }}
              >
                <IconAdjustments size={14} aria-hidden="true" />
                {ui.modeInspect}
              </button>
              <button
                type="button"
                className={`btn ${clickMode === 'copy' ? 'primary' : ''}`}
                aria-pressed={clickMode === 'copy'}
                onClick={() => setClickMode('copy')}
                style={{ fontSize: '0.82rem', padding: '0.3rem 0.6rem' }}
              >
                <IconCopy size={14} aria-hidden="true" />
                {ui.modeInspectAndCopy}
              </button>
            </div>
          </div>

          <div className="row" style={{ gap: '0.4rem', alignItems: 'flex-end' }}>
            <label htmlFor={`${uid}-search`} style={{ flex: '1 1 auto', minWidth: 0 }}>
              <span>{ui.searchLabel}</span>
              <input
                id={`${uid}-search`}
                type="search"
                value={searchQuery}
                placeholder={ui.searchPlaceholder}
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </label>
            {searchQuery.length > 0 && (
              <button
                type="button"
                className="btn"
                aria-label={ui.clearSearchAria}
                onClick={() => setSearchQuery('')}
              >
                <IconX size={16} aria-hidden="true" />
              </button>
            )}
          </div>

          <div
            className="actions"
            role="group"
            aria-label={ui.categoryFilterLabel}
            style={{ flexWrap: 'wrap', gap: '0.35rem' }}
          >
            <button
              type="button"
              className={`btn ${activeCategory === 'all' ? 'primary' : ''}`}
              aria-pressed={activeCategory === 'all'}
              onClick={() => setActiveCategory('all')}
              style={{ fontSize: '0.82rem', padding: '0.3rem 0.6rem' }}
            >
              {ui.catAll}{' '}
              <span style={{ opacity: 0.78, fontVariantNumeric: 'tabular-nums' }}>
                ({EMOJI_DATABASE.length})
              </span>
            </button>
            {EMOJI_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`btn ${activeCategory === cat ? 'primary' : ''}`}
                aria-pressed={activeCategory === cat}
                onClick={() => setActiveCategory(cat)}
                style={{ fontSize: '0.82rem', padding: '0.3rem 0.6rem' }}
              >
                {ui[CATEGORY_LABEL_KEYS[cat]]}{' '}
                <span style={{ opacity: 0.78, fontVariantNumeric: 'tabular-nums' }}>
                  ({categoryCounts.get(cat) ?? 0})
                </span>
              </button>
            ))}
          </div>

          <div
            className="row"
            style={{
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.5rem',
            }}
          >
            <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {ui.resultsCountPrefix} <strong>{filteredEmojis.length}</strong>{' '}
              {ui.resultsCountOf} {EMOJI_DATABASE.length}
            </span>
            <span
              className="meta"
              aria-live="polite"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                color: copiedKey ? 'var(--ok, #16a34a)' : undefined,
                minHeight: '1.2em',
              }}
            >
              {copiedKey && (
                <>
                  <IconCheck size={14} aria-hidden="true" />
                  <span>
                    {ui.copiedToastPrefix}:{' '}
                    <strong style={{ direction: 'ltr' }}>
                      {copiedValue.length > 24 ? `${copiedValue.slice(0, 24)}…` : copiedValue}
                    </strong>
                  </span>
                </>
              )}
            </span>
          </div>

          {filteredEmojis.length === 0 ? (
            <div
              className="stack"
              style={{
                padding: '1.5rem 1rem',
                textAlign: 'center',
                alignItems: 'center',
                border: '1px dashed var(--border, rgba(125,125,125,0.3))',
                borderRadius: '0.65rem',
              }}
            >
              <strong>{ui.emptyTitle}</strong>
              <span className="meta">{ui.emptyBody}</span>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setSearchQuery('');
                  setActiveCategory('all');
                }}
              >
                {ui.resetFiltersBtn}
              </button>
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))',
                gap: '0.45rem',
                maxHeight: '540px',
                overflowY: 'auto',
                paddingInlineEnd: '0.2rem',
              }}
            >
              {filteredEmojis.map((entry) => {
                const isSelected = selectedGlyph === entry.glyph;
                const cpHint = getEntryCodepointLabels(entry);
                return (
                  <button
                    key={entry.glyph}
                    type="button"
                    className={`btn ${isSelected ? 'primary' : ''}`}
                    aria-pressed={isSelected}
                    title={`${entry.name} ${entry.shortcode} (${cpHint})`}
                    onClick={() => selectGlyph(entry.glyph, clickMode === 'copy')}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.18rem',
                      padding: '0.5rem 0.25rem',
                      minHeight: '72px',
                      minWidth: 0,
                    }}
                  >
                    <span
                      style={{
                        fontSize: '1.65rem',
                        lineHeight: 1.15,
                      }}
                    >
                      {entry.glyph}
                    </span>
                    <span
                      style={{
                        fontSize: '0.66rem',
                        lineHeight: 1.2,
                        maxWidth: '100%',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        opacity: isSelected ? 0.95 : 0.78,
                        direction: 'ltr',
                        fontFamily: 'var(--mono, ui-monospace, monospace)',
                      }}
                    >
                      {entry.shortcode}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Live Detail Inspector */}
        <section className="panel stack" style={{ minWidth: 0 }}>
          <div
            className="row"
            style={{
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.5rem',
            }}
          >
            <h2
              style={{
                margin: 0,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
              }}
            >
              <IconCode size={19} aria-hidden="true" />
              {ui.detailHeading}
            </h2>
            <Copy text={summaryText} common={common}>
              {ui.copyReportBtn}
            </Copy>
          </div>

          {/* Hero Glyph Header */}
          <div
            className="row"
            style={{
              gap: '0.9rem',
              alignItems: 'center',
              flexWrap: 'wrap',
              padding: '0.85rem',
              borderRadius: '0.65rem',
              border: '1px solid var(--border, rgba(125,125,125,0.22))',
            }}
          >
            <div
              style={{
                fontSize: '3.5rem',
                lineHeight: 1,
                minWidth: '4.25rem',
                textAlign: 'center',
                userSelect: 'all',
              }}
            >
              {inspection.glyph}
            </div>
            <div className="stack" style={{ gap: '0.35rem', flex: '1 1 180px', minWidth: 0 }}>
              <strong style={{ fontSize: '1.12rem', wordBreak: 'break-word' }}>
                {inspection.matchedEntry ? inspection.matchedEntry.name : ui.customEmojiName}
              </strong>
              <div className="actions" style={{ gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
                {inspection.matchedEntry && (
                  <code
                    className="output"
                    dir="ltr"
                    style={{
                      direction: 'ltr',
                      padding: '0.15rem 0.45rem',
                      fontSize: '0.85rem',
                    }}
                  >
                    {inspection.matchedEntry.shortcode}
                  </code>
                )}
                {inspection.matchedEntry && (
                  <span className="meta">
                    {ui[CATEGORY_LABEL_KEYS[inspection.matchedEntry.category]]}
                  </span>
                )}
              </div>
              <div className="actions" style={{ gap: '0.3rem', flexWrap: 'wrap' }}>
                {sequenceBadges.map((b) => (
                  <span
                    key={b.key}
                    style={{
                      fontSize: '0.72rem',
                      padding: '0.15rem 0.5rem',
                      borderRadius: '999px',
                      border: b.accent
                        ? '1px solid var(--accent, #2563eb)'
                        : '1px solid var(--border, rgba(125,125,125,0.3))',
                      color: b.accent ? 'var(--accent, #2563eb)' : 'inherit',
                      fontWeight: b.accent ? 600 : 500,
                      opacity: b.accent ? 1 : 0.85,
                    }}
                  >
                    {b.label}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* 3 Compact Numeric Stats */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: '0.5rem',
            }}
          >
            <div className="stat" style={{ minWidth: 0 }}>
              <span className="meta">{ui.statCodepoints}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {inspection.codepointCount}
              </strong>
            </div>
            <div className="stat" style={{ minWidth: 0 }}>
              <span className="meta">{ui.statUtf8Bytes}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {inspection.byteCount}
              </strong>
            </div>
            <div className="stat" style={{ minWidth: 0 }}>
              <span className="meta">{ui.statUtf16Units}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {inspection.utf16UnitCount}
              </strong>
            </div>
          </div>

          {/* Copy Failure Fallback */}
          {copyFailedText !== null && (
            <div role="alert" className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">{ui.errCopyFailed}</span>
              <textarea
                readOnly
                value={copyFailedText}
                rows={2}
                style={{ direction: 'ltr', fontFamily: 'var(--mono, ui-monospace, monospace)' }}
                onFocus={(e) => e.target.select()}
              />
            </div>
          )}

          {/* Encodings & Escape Formats */}
          <div className="stack" style={{ gap: '0.45rem' }}>
            <h3 style={{ margin: 0, fontSize: '0.96rem' }}>{ui.formatsHeading}</h3>
            <div className="stack" style={{ gap: '0.35rem' }}>
              {formatRows.map((row) => {
                const isCopied = copiedKey === row.key;
                return (
                  <div
                    key={row.key}
                    className="row"
                    style={{
                      gap: '0.5rem',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      padding: '0.4rem 0.55rem',
                      borderRadius: '0.5rem',
                      border: '1px solid var(--border, rgba(125,125,125,0.2))',
                    }}
                  >
                    <span
                      className="meta"
                      style={{ flex: '0 1 155px', minWidth: '110px', fontSize: '0.82rem' }}
                    >
                      {ui[row.labelKey]}
                    </span>
                    <div
                      className="row"
                      style={{
                        flex: '1 1 180px',
                        minWidth: 0,
                        gap: '0.4rem',
                        alignItems: 'center',
                        justifyContent: 'flex-end',
                      }}
                    >
                      <code
                        className="output"
                        dir="ltr"
                        style={{
                          direction: 'ltr',
                          fontVariantNumeric: 'tabular-nums',
                          flex: '1 1 auto',
                          minWidth: 0,
                          overflowX: 'auto',
                          whiteSpace: 'nowrap',
                          padding: '0.2rem 0.45rem',
                          fontSize: '0.84rem',
                        }}
                      >
                        {row.value}
                      </code>
                      <button
                        type="button"
                        className="btn"
                        aria-label={`${ui.copyFormatAria}: ${ui[row.labelKey]}`}
                        aria-live="polite"
                        onClick={() => void copyText(row.key, row.value)}
                        style={{ padding: '0.28rem 0.55rem', fontSize: '0.78rem', flexShrink: 0 }}
                      >
                        {isCopied ? (
                          <>
                            <IconCheck size={14} aria-hidden="true" />
                            <span>{common.copied}</span>
                          </>
                        ) : (
                          <>
                            <IconCopy size={14} aria-hidden="true" />
                            <span>{common.copy}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Per-Codepoint Sequence Breakdown Table */}
          <div className="stack" style={{ gap: '0.45rem' }}>
            <h3 style={{ margin: 0, fontSize: '0.96rem' }}>{ui.tableHeading}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th style={{ textAlign: 'start' }}>{ui.colIndex}</th>
                    <th style={{ textAlign: 'start' }}>{ui.colChar}</th>
                    <th style={{ textAlign: 'start' }}>{ui.colCodepoint}</th>
                    <th style={{ textAlign: 'start' }}>{ui.colRole}</th>
                    <th style={{ textAlign: 'start' }}>{ui.colUtf8}</th>
                    <th style={{ textAlign: 'start' }}>{ui.colUtf16}</th>
                  </tr>
                </thead>
                <tbody>
                  {inspection.codepoints.map((cp, index) => {
                    const isNonPrinting =
                      cp.role === 'zwj' ||
                      cp.role === 'vs16' ||
                      cp.role === 'vs15' ||
                      cp.role === 'tag';
                    return (
                      <tr key={`${cp.label}-${index}`}>
                        <td style={{ fontVariantNumeric: 'tabular-nums' }}>{index + 1}</td>
                        <td>
                          {isNonPrinting ? (
                            <span className="meta" style={{ fontSize: '0.78rem' }}>
                              {ui.nonPrintableLabel}
                            </span>
                          ) : (
                            <span style={{ fontSize: '1.25rem' }}>{cp.char}</span>
                          )}
                        </td>
                        <td>
                          <code
                            className="output"
                            dir="ltr"
                            style={{
                              direction: 'ltr',
                              fontVariantNumeric: 'tabular-nums',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {cp.label}
                          </code>
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>{ui[ROLE_LABEL_KEYS[cp.role]]}</td>
                        <td>
                          <code
                            className="output"
                            dir="ltr"
                            style={{
                              direction: 'ltr',
                              fontVariantNumeric: 'tabular-nums',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {cp.utf8Hex}
                          </code>
                        </td>
                        <td>
                          <code
                            className="output"
                            dir="ltr"
                            style={{
                              direction: 'ltr',
                              fontVariantNumeric: 'tabular-nums',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {cp.utf16Hex}
                          </code>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
