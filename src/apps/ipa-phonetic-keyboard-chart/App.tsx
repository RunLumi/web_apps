import { useMemo, useRef, useState } from 'react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  IPA_SYMBOLS,
  LANGUAGE_FILTER_IDS,
  MAX_INPUT_LENGTH,
  PULMONIC_MANNERS,
  PULMONIC_PLACES,
  VOWEL_CENTRAL_LINE,
  VOWEL_GRID_LINES,
  VOWEL_TRAPEZOID_POINTS,
  applyWrapper,
  backspaceAtCursor,
  detectWrapper,
  findSymbol,
  formatCodepoints,
  getDiacritics,
  getPulmonicCell,
  getSuprasegmentals,
  getSymbolDisplayLabel,
  getSymbolsByLanguage,
  getVowels,
  insertAtCursor,
  inspectUnicode,
  ipaToXsampa,
  xsampaToIpa,
  type IpaSymbol,
  type LanguageFilterId,
  type PulmonicManner,
  type PulmonicPlace,
  type SuprasegmentalGroup,
  type VowelBackness,
  type VowelHeight,
  type WrapperMode,
} from './ipa';

type ChartTab = 'consonants' | 'vowels' | 'suprasegmentals' | 'diacritics' | 'languages';
type ConverterMode = 'xsampa-to-ipa' | 'ipa-to-xsampa';

const SAMPLE_COMPOSER = '/fəˈnɛtɪks/';
const SAMPLE_XSAMPA = 'f@"nEtIks';
const SAMPLE_IPA_CONVERTER = 'fəˈnɛtɪks';
const DEFAULT_INSPECTED = 'ʃ';
const MAX_UNDO_STACK = 50;
const MAX_UNICODE_ROWS = 80;

const SUPRASEGMENTAL_GROUPS: readonly SuprasegmentalGroup[] = [
  'stress',
  'length',
  'break',
  'tone',
];

function getMannerLabel(manner: PulmonicManner, ui: Record<string, string>): string {
  return ui[`manner_${manner}`] ?? manner;
}

function getPlaceLabel(place: PulmonicPlace, ui: Record<string, string>): string {
  return ui[`place_${place}`] ?? place;
}

function getHeightLabel(height: VowelHeight, ui: Record<string, string>): string {
  return ui[`height_${height}`] ?? height;
}

function getBacknessLabel(backness: VowelBackness, ui: Record<string, string>): string {
  return ui[`backness_${backness}`] ?? backness;
}

function getLanguageLabel(langId: LanguageFilterId, ui: Record<string, string>): string {
  return ui[`lang_${langId}`] ?? langId;
}

function getSubGroupLabel(group: SuprasegmentalGroup, ui: Record<string, string>): string {
  if (group === 'stress') return ui.subGroupStress;
  if (group === 'length') return ui.subGroupLength;
  if (group === 'break') return ui.subGroupBreak;
  return ui.subGroupTone;
}

function formatArticulation(sym: IpaSymbol, ui: Record<string, string>): string {
  if (sym.category === 'consonant') {
    const parts: string[] = [];
    if (sym.voiced !== undefined) parts.push(sym.voiced ? ui.voiced : ui.voiceless);
    if (sym.place) parts.push(getPlaceLabel(sym.place, ui));
    if (sym.manner) parts.push(getMannerLabel(sym.manner, ui));
    if (sym.subGroup === 'coarticulated') parts.push(ui.subGroupCoarticulated);
    parts.push(ui.categoryConsonant);
    return parts.join(' · ');
  }
  if (sym.category === 'vowel') {
    const parts: string[] = [];
    if (sym.height) parts.push(getHeightLabel(sym.height, ui));
    if (sym.backness) parts.push(getBacknessLabel(sym.backness, ui));
    if (sym.rounded !== undefined) parts.push(sym.rounded ? ui.rounded : ui.unrounded);
    parts.push(ui.categoryVowel);
    return parts.join(' · ');
  }
  if (sym.category === 'suprasegmental') {
    const parts: string[] = [ui.categorySuprasegmental];
    if (sym.subGroup && sym.subGroup !== 'coarticulated') {
      parts.push(getSubGroupLabel(sym.subGroup, ui));
    }
    return parts.join(' · ');
  }
  return ui.categoryDiacritic;
}

function formatLocaleCount(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value);
}

// Pair dots for paired vowels on the trapezoid SVG (midpoint between unrounded & rounded)
const VOWEL_PAIR_DOTS: readonly { x: number; y: number }[] = [
  { x: 110, y: 60 },
  { x: 340, y: 60 },
  { x: 570, y: 60 },
  { x: 224, y: 110 },
  { x: 175, y: 160 },
  { x: 373, y: 160 },
  { x: 570, y: 160 },
  { x: 240, y: 260 },
  { x: 405, y: 260 },
  { x: 570, y: 260 },
  { x: 305, y: 360 },
  { x: 570, y: 360 },
];

export default function App({ lang, ui, common }: AppProps) {
  const [text, setText] = useState(SAMPLE_COMPOSER);
  const [history, setHistory] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<ChartTab>('consonants');
  const [languageFilter, setLanguageFilter] = useState<LanguageFilterId>('en');
  const [inspected, setInspected] = useState<IpaSymbol | null>(
    () => findSymbol(DEFAULT_INSPECTED) ?? IPA_SYMBOLS[0] ?? null,
  );
  const [converterMode, setConverterMode] = useState<ConverterMode>('xsampa-to-ipa');
  const [converterInput, setConverterInput] = useState(SAMPLE_XSAMPA);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const selectionRef = useRef<{ start: number; end: number }>({
    start: SAMPLE_COMPOSER.length,
    end: SAMPLE_COMPOSER.length,
  });

  const vowels = useMemo(() => getVowels(), []);
  const suprasegmentals = useMemo(() => getSuprasegmentals(), []);
  const diacritics = useMemo(() => getDiacritics(), []);
  const coarticulated = useMemo(
    () => IPA_SYMBOLS.filter((s) => s.category === 'consonant' && s.subGroup === 'coarticulated'),
    [],
  );
  const languageSymbols = useMemo(
    () => getSymbolsByLanguage(languageFilter),
    [languageFilter],
  );

  const currentWrapper: WrapperMode = useMemo(() => detectWrapper(text), [text]);
  const textTooLong = text.length > MAX_INPUT_LENGTH;

  const unicodeInfo = useMemo(() => {
    if (!text || textTooLong) return { rows: [], total: 0, error: false };
    try {
      const all = inspectUnicode(text);
      return {
        rows: all.slice(0, MAX_UNICODE_ROWS),
        total: all.length,
        error: false,
      };
    } catch {
      return { rows: [], total: 0, error: true };
    }
  }, [text, textTooLong]);

  const converted = useMemo(() => {
    if (!converterInput) return { output: '', error: false };
    try {
      const output =
        converterMode === 'xsampa-to-ipa'
          ? xsampaToIpa(converterInput)
          : ipaToXsampa(converterInput);
      return { output, error: false };
    } catch {
      return { output: '', error: true };
    }
  }, [converterInput, converterMode]);

  const syncSelection = () => {
    const el = textareaRef.current;
    if (!el) return;
    selectionRef.current = {
      start: el.selectionStart ?? text.length,
      end: el.selectionEnd ?? text.length,
    };
  };

  const restoreCursor = (cursor: number) => {
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(cursor, cursor);
      selectionRef.current = { start: cursor, end: cursor };
    });
  };

  const pushHistory = (prev: string) => {
    setHistory((stack) => {
      const next = [...stack, prev];
      return next.length > MAX_UNDO_STACK ? next.slice(next.length - MAX_UNDO_STACK) : next;
    });
  };

  const applyComposerEdit = (nextText: string, nextCursor?: number) => {
    if (nextText === text) return;
    pushHistory(text);
    setText(nextText);
    if (nextCursor !== undefined) {
      restoreCursor(nextCursor);
    }
  };

  const handleInsertSymbol = (sym: IpaSymbol) => {
    setInspected(sym);
    const { start, end } = selectionRef.current;
    const res = insertAtCursor(text, sym.symbol, start, end);
    applyComposerEdit(res.text, res.cursor);
  };

  const handleInsertRaw = (str: string) => {
    const { start, end } = selectionRef.current;
    const res = insertAtCursor(text, str, start, end);
    applyComposerEdit(res.text, res.cursor);
  };

  const handleBackspace = () => {
    const { start, end } = selectionRef.current;
    const res = backspaceAtCursor(text, start, end);
    applyComposerEdit(res.text, res.cursor);
  };

  const handleUndo = () => {
    setHistory((stack) => {
      if (stack.length === 0) return stack;
      const prev = stack[stack.length - 1];
      setText(prev);
      restoreCursor(prev.length);
      return stack.slice(0, -1);
    });
  };

  const handleWrapperChange = (mode: WrapperMode) => {
    const next = applyWrapper(text, mode);
    applyComposerEdit(next, next.length);
  };

  const handleConverterModeSwitch = (nextMode: ConverterMode) => {
    if (nextMode === converterMode) return;
    setConverterMode(nextMode);
    if (nextMode === 'ipa-to-xsampa') {
      if (converterInput === SAMPLE_XSAMPA) {
        setConverterInput(SAMPLE_IPA_CONVERTER);
      } else if (converted.output && !converted.error) {
        setConverterInput(converted.output);
      }
    } else if (converterInput === SAMPLE_IPA_CONVERTER) {
      setConverterInput(SAMPLE_XSAMPA);
    } else if (converted.output && !converted.error) {
      setConverterInput(converted.output);
    }
  };

  const renderSymbolButton = (sym: IpaSymbol, compact = false) => {
    const isActive = inspected?.symbol === sym.symbol;
    const displayLabel = getSymbolDisplayLabel(sym);
    return (
      <button
        key={sym.symbol}
        type="button"
        className={isActive ? 'btn primary' : 'btn'}
        dir="ltr"
        title={`${sym.name} (${formatCodepoints(sym.symbol)})`}
        aria-label={`${ui.insertLabel} ${displayLabel}: ${sym.name}`}
        onClick={() => handleInsertSymbol(sym)}
        onMouseEnter={() => setInspected(sym)}
        onFocus={() => setInspected(sym)}
        style={{
          minWidth: compact ? '2.35rem' : '3.2rem',
          minHeight: compact ? '2.35rem' : '3rem',
          padding: compact ? '0.25rem 0.4rem' : '0.45rem 0.65rem',
          fontSize: compact ? '1.15rem' : '1.3rem',
          lineHeight: 1.1,
          fontFamily: 'system-ui, "Segoe UI", "Charis SIL", "Doulos SIL", "Noto Sans", sans-serif',
        }}
      >
        {displayLabel}
      </button>
    );
  };

  const tabs: readonly { id: ChartTab; label: string }[] = [
    { id: 'consonants', label: ui.tabConsonants },
    { id: 'vowels', label: ui.tabVowels },
    { id: 'suprasegmentals', label: ui.tabSuprasegmentals },
    { id: 'diacritics', label: ui.tabDiacritics },
    { id: 'languages', label: ui.tabLanguages },
  ];

  return (
    <div className="stack">
      <div className="split">
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2>{ui.composerHeading}</h2>
            <button
              type="button"
              className="btn"
              onClick={() => {
                if (text) {
                  applyComposerEdit('', 0);
                } else {
                  applyComposerEdit(SAMPLE_COMPOSER, SAMPLE_COMPOSER.length);
                }
              }}
            >
              {text ? ui.clear : ui.loadExample}
            </button>
          </div>

          <textarea
            ref={textareaRef}
            aria-label={ui.composerHeading}
            rows={4}
            dir="ltr"
            spellCheck={false}
            placeholder={ui.composerPlaceholder}
            value={text}
            onChange={(e) => {
              const next = e.target.value;
              pushHistory(text);
              setText(next);
              selectionRef.current = {
                start: e.target.selectionStart ?? next.length,
                end: e.target.selectionEnd ?? next.length,
              };
            }}
            onClick={syncSelection}
            onKeyUp={syncSelection}
            onSelect={syncSelection}
            style={{
              fontSize: '1.35rem',
              lineHeight: 1.5,
              fontFamily:
                'system-ui, "Segoe UI", "Charis SIL", "Doulos SIL", "Noto Sans", sans-serif',
            }}
          />

          {textTooLong && (
            <p role="alert" style={{ margin: 0 }}>
              {ui.errorLimit}
            </p>
          )}

          <p className="meta" style={{ margin: 0 }}>
            {ui.composerHint} · {formatLocaleCount(lang, text.length)} {ui.charCountLabel} ·{' '}
            {formatLocaleCount(lang, unicodeInfo.total)} {ui.codepointCountLabel}
          </p>

          <div
            className="actions"
            role="group"
            aria-label={ui.wrapperLabel}
            style={{ flexWrap: 'wrap' }}
          >
            <button
              type="button"
              className={currentWrapper === 'none' ? 'btn primary' : 'btn'}
              aria-pressed={currentWrapper === 'none'}
              onClick={() => handleWrapperChange('none')}
            >
              {ui.wrapperNone}
            </button>
            <button
              type="button"
              className={currentWrapper === 'phonemic' ? 'btn primary' : 'btn'}
              aria-pressed={currentWrapper === 'phonemic'}
              onClick={() => handleWrapperChange('phonemic')}
            >
              {ui.wrapperPhonemic}
            </button>
            <button
              type="button"
              className={currentWrapper === 'phonetic' ? 'btn primary' : 'btn'}
              aria-pressed={currentWrapper === 'phonetic'}
              onClick={() => handleWrapperChange('phonetic')}
            >
              {ui.wrapperPhonetic}
            </button>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn"
              disabled={history.length === 0}
              onClick={handleUndo}
            >
              {ui.undo}
            </button>
            <button type="button" className="btn" disabled={!text} onClick={handleBackspace}>
              {ui.backspace}
            </button>
            <button type="button" className="btn" onClick={() => handleInsertRaw(' ')}>
              {ui.space}
            </button>
            <Copy common={common} text={text} />
          </div>
        </div>

        <div className="panel stack" aria-live="polite">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2>{ui.inspectorHeading}</h2>
            <span className="meta">{ui.inspectorHint}</span>
          </div>

          {inspected ? (
            <div className="stack">
              <div className="pair" style={{ alignItems: 'center', gap: '1rem' }}>
                <div
                  dir="ltr"
                  className="stat"
                  style={{
                    fontSize: '2.6rem',
                    lineHeight: 1.1,
                    minWidth: '4.5rem',
                    textAlign: 'center',
                    padding: '0.6rem 0.9rem',
                    fontFamily:
                      'system-ui, "Segoe UI", "Charis SIL", "Doulos SIL", "Noto Sans", sans-serif',
                  }}
                >
                  {getSymbolDisplayLabel(inspected)}
                </div>
                <div className="stack" style={{ gap: '0.3rem' }}>
                  <div>
                    <span className="meta">{ui.codepointLabel}: </span>
                    <code className="output" dir="ltr">
                      {formatCodepoints(inspected.symbol)}
                    </code>
                    {inspected.xsampa && (
                      <>
                        {' '}
                        · <span className="meta">{ui.xsampaLabel}: </span>
                        <code className="output" dir="ltr">
                          {inspected.xsampa}
                        </code>
                      </>
                    )}
                  </div>
                  <div>
                    <span className="meta">{ui.nameLabel}: </span>
                    <strong dir="ltr">{inspected.name}</strong>
                  </div>
                  <div>
                    <span className="meta">{ui.featuresLabel}: </span>
                    <span>{formatArticulation(inspected, ui)}</span>
                  </div>
                </div>
              </div>

              {inspected.examples.length > 0 && (
                <div>
                  <span className="meta">{ui.examplesLabel}: </span>
                  <div
                    className="actions"
                    dir="ltr"
                    style={{ flexWrap: 'wrap', marginTop: '0.35rem' }}
                  >
                    {inspected.examples.map((ex) => (
                      <code key={ex} className="output" dir="ltr">
                        {ex}
                      </code>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="meta">{ui.inspectorEmpty}</p>
          )}
        </div>
      </div>

      <section className="panel stack" aria-label={ui.tabsLabel}>
        <div
          className="actions"
          role="tablist"
          aria-label={ui.tabsLabel}
          style={{ flexWrap: 'wrap' }}
        >
          {tabs.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                className={selected ? 'btn primary' : 'btn'}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === 'consonants' && (
          <div className="stack" role="tabpanel">
            <p className="meta" style={{ margin: 0 }}>
              {ui.consonantsHint}
            </p>
            <div className="table-scroll" dir="ltr">
              <table>
                <thead>
                  <tr>
                    <th scope="col">{ui.mannerPlaceHeader}</th>
                    {PULMONIC_PLACES.map((place) => (
                      <th key={place} scope="col" style={{ textAlign: 'center' }}>
                        {getPlaceLabel(place, ui)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {PULMONIC_MANNERS.map((manner) => (
                    <tr key={manner}>
                      <th scope="row" style={{ whiteSpace: 'nowrap' }}>
                        {getMannerLabel(manner, ui)}
                      </th>
                      {PULMONIC_PLACES.map((place) => {
                        const cell = getPulmonicCell(manner, place);
                        if (!cell.voiceless && !cell.voiced) {
                          return (
                            <td
                              key={place}
                              style={{ textAlign: 'center', opacity: 0.35 }}
                              aria-hidden="true"
                            >
                              ·
                            </td>
                          );
                        }
                        return (
                          <td key={place} style={{ padding: '0.25rem' }}>
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'center',
                                alignItems: 'center',
                                gap: '0.25rem',
                              }}
                            >
                              {cell.voiceless && renderSymbolButton(cell.voiceless, true)}
                              {cell.voiced && renderSymbolButton(cell.voiced, true)}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="stack" style={{ gap: '0.4rem' }}>
              <span className="meta">{ui.subGroupCoarticulated}</span>
              <div className="actions" dir="ltr" style={{ flexWrap: 'wrap' }}>
                {coarticulated.map((sym) => renderSymbolButton(sym))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'vowels' && (
          <div className="stack" role="tabpanel">
            <p className="meta" style={{ margin: 0 }}>
              {ui.vowelsHint}
            </p>
            <div style={{ width: '100%', maxWidth: '720px', margin: '0 auto' }}>
              <svg
                viewBox="0 0 640 420"
                role="group"
                aria-label={ui.vowelSvgLabel}
                style={{ width: '100%', height: 'auto', display: 'block' }}
              >
                <text
                  x="110"
                  y="32"
                  textAnchor="middle"
                  fill="currentColor"
                  fontSize="14"
                  fontWeight="600"
                >
                  {ui.backness_front}
                </text>
                <text
                  x="340"
                  y="32"
                  textAnchor="middle"
                  fill="currentColor"
                  fontSize="14"
                  fontWeight="600"
                >
                  {ui.backness_central}
                </text>
                <text
                  x="570"
                  y="32"
                  textAnchor="middle"
                  fill="currentColor"
                  fontSize="14"
                  fontWeight="600"
                >
                  {ui.backness_back}
                </text>

                <polygon
                  points={VOWEL_TRAPEZOID_POINTS}
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity="0.45"
                  strokeWidth="2"
                />
                <line
                  x1={VOWEL_CENTRAL_LINE.x1}
                  y1={VOWEL_CENTRAL_LINE.y1}
                  x2={VOWEL_CENTRAL_LINE.x2}
                  y2={VOWEL_CENTRAL_LINE.y2}
                  stroke="currentColor"
                  strokeOpacity="0.3"
                  strokeWidth="1.5"
                />
                {VOWEL_GRID_LINES.map((line) => (
                  <g key={line.height}>
                    <line
                      x1={line.x1}
                      y1={line.y}
                      x2={line.x2}
                      y2={line.y}
                      stroke="currentColor"
                      strokeOpacity="0.3"
                      strokeWidth="1.5"
                    />
                    <text
                      x={line.x1 - 52}
                      y={line.y + 5}
                      textAnchor="end"
                      fill="currentColor"
                      fontSize="12"
                      opacity="0.8"
                    >
                      {getHeightLabel(line.height, ui)}
                    </text>
                  </g>
                ))}

                {VOWEL_PAIR_DOTS.map((dot, idx) => (
                  <circle
                    key={idx}
                    cx={dot.x}
                    cy={dot.y}
                    r="3.2"
                    fill="currentColor"
                    opacity="0.55"
                  />
                ))}

                {vowels.map((v) => {
                  if (v.svgX === undefined || v.svgY === undefined) return null;
                  const isActive = inspected?.symbol === v.symbol;
                  return (
                    <g
                      key={v.symbol}
                      role="button"
                      tabIndex={0}
                      aria-label={`${ui.insertLabel} ${v.symbol}: ${v.name}`}
                      style={{ cursor: 'pointer' }}
                      onClick={() => handleInsertSymbol(v)}
                      onMouseEnter={() => setInspected(v)}
                      onFocus={() => setInspected(v)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleInsertSymbol(v);
                        }
                      }}
                    >
                      <circle
                        cx={v.svgX}
                        cy={v.svgY}
                        r="16"
                        fill={isActive ? 'currentColor' : 'Canvas'}
                        fillOpacity={isActive ? 0.18 : 0.9}
                        stroke="currentColor"
                        strokeOpacity={isActive ? 0.95 : 0.25}
                        strokeWidth={isActive ? 2 : 1}
                      />
                      <text
                        x={v.svgX}
                        y={v.svgY + 6}
                        textAnchor="middle"
                        fill="currentColor"
                        fontSize="19"
                        fontWeight={isActive ? '700' : '500'}
                        style={{
                          userSelect: 'none',
                          fontFamily:
                            'system-ui, "Segoe UI", "Charis SIL", "Doulos SIL", "Noto Sans", sans-serif',
                        }}
                      >
                        {v.symbol}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
        )}

        {activeTab === 'suprasegmentals' && (
          <div className="stack" role="tabpanel">
            <p className="meta" style={{ margin: 0 }}>
              {ui.suprasegmentalsHint}
            </p>
            {SUPRASEGMENTAL_GROUPS.map((group) => {
              const items = suprasegmentals.filter((s) => s.subGroup === group);
              return (
                <div key={group} className="stack" style={{ gap: '0.4rem' }}>
                  <h3 style={{ margin: 0 }}>{getSubGroupLabel(group, ui)}</h3>
                  <div className="actions" dir="ltr" style={{ flexWrap: 'wrap' }}>
                    {items.map((sym) => renderSymbolButton(sym))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'diacritics' && (
          <div className="stack" role="tabpanel">
            <p className="meta" style={{ margin: 0 }}>
              {ui.diacriticsHint}
            </p>
            <p className="meta" style={{ margin: 0 }}>
              {ui.diacriticNote}
            </p>
            <div className="actions" dir="ltr" style={{ flexWrap: 'wrap' }}>
              {diacritics.map((sym) => renderSymbolButton(sym))}
            </div>
          </div>
        )}

        {activeTab === 'languages' && (
          <div className="stack" role="tabpanel">
            <p className="meta" style={{ margin: 0 }}>
              {ui.languagesHint}
            </p>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {LANGUAGE_FILTER_IDS.map((langId) => {
                const selected = languageFilter === langId;
                return (
                  <button
                    key={langId}
                    type="button"
                    className={selected ? 'btn primary' : 'btn'}
                    aria-pressed={selected}
                    onClick={() => setLanguageFilter(langId)}
                  >
                    {getLanguageLabel(langId, ui)}
                  </button>
                );
              })}
            </div>
            <p className="meta" style={{ margin: 0 }}>
              {formatLocaleCount(lang, languageSymbols.length)} {ui.symbolsShown}
            </p>
            <div className="actions" dir="ltr" style={{ flexWrap: 'wrap' }}>
              {languageSymbols.map((sym) => renderSymbolButton(sym))}
            </div>
          </div>
        )}
      </section>

      <div className="split">
        <section className="panel stack" aria-labelledby="xsampa-heading">
          <h2 id="xsampa-heading">{ui.converterHeading}</h2>
          <div
            className="actions"
            role="group"
            aria-label={ui.converterModeLabel}
            style={{ flexWrap: 'wrap' }}
          >
            <button
              type="button"
              className={converterMode === 'xsampa-to-ipa' ? 'btn primary' : 'btn'}
              aria-pressed={converterMode === 'xsampa-to-ipa'}
              onClick={() => handleConverterModeSwitch('xsampa-to-ipa')}
            >
              {ui.modeXsampaToIpa}
            </button>
            <button
              type="button"
              className={converterMode === 'ipa-to-xsampa' ? 'btn primary' : 'btn'}
              aria-pressed={converterMode === 'ipa-to-xsampa'}
              onClick={() => handleConverterModeSwitch('ipa-to-xsampa')}
            >
              {ui.modeIpaToXsampa}
            </button>
          </div>

          <label className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta">{ui.converterInputLabel}</span>
            <input
              type="text"
              dir="ltr"
              value={converterInput}
              placeholder={
                converterMode === 'xsampa-to-ipa'
                  ? ui.converterPlaceholderXsampa
                  : ui.converterPlaceholderIpa
              }
              onChange={(e) => setConverterInput(e.target.value)}
            />
          </label>

          <div className="stack" style={{ gap: '0.35rem' }} aria-live="polite">
            <span className="meta">{ui.converterOutputLabel}</span>
            {converted.error ? (
              <p role="alert" style={{ margin: 0 }}>
                {ui.errorLimit}
              </p>
            ) : converted.output ? (
              <code
                className="output"
                dir="ltr"
                style={{ fontSize: '1.25rem', overflowWrap: 'anywhere' }}
              >
                {converted.output}
              </code>
            ) : (
              <p className="meta" style={{ margin: 0 }}>
                {ui.converterEmpty}
              </p>
            )}
          </div>

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <Copy common={common} text={converted.output} />
            {converterMode === 'xsampa-to-ipa' && (
              <button
                type="button"
                className="btn"
                disabled={!converted.output || converted.error}
                onClick={() => handleInsertRaw(converted.output)}
              >
                {ui.insertToComposer}
              </button>
            )}
          </div>
        </section>

        <section className="panel stack" aria-labelledby="unicode-heading">
          <h2 id="unicode-heading">{ui.unicodeHeading}</h2>
          {unicodeInfo.error ? (
            <p role="alert" style={{ margin: 0 }}>
              {ui.errorLimit}
            </p>
          ) : unicodeInfo.rows.length === 0 ? (
            <p className="meta" style={{ margin: 0 }}>
              {ui.unicodeEmpty}
            </p>
          ) : (
            <>
              <div className="table-scroll" dir="ltr">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{ui.unicodeColChar}</th>
                      <th scope="col">{ui.unicodeColHex}</th>
                      <th scope="col">{ui.unicodeColDec}</th>
                      <th scope="col">{ui.unicodeColName}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {unicodeInfo.rows.map((row, idx) => (
                      <tr key={idx}>
                        <td
                          style={{
                            fontSize: '1.2rem',
                            textAlign: 'center',
                            fontFamily:
                              'system-ui, "Segoe UI", "Charis SIL", "Doulos SIL", "Noto Sans", sans-serif',
                          }}
                        >
                          {row.knownSymbol?.displayPrefix ? `◌${row.char}` : row.char}
                        </td>
                        <td>
                          <code className="output" dir="ltr">
                            {row.hex}
                          </code>
                        </td>
                        <td>{row.decimal}</td>
                        <td>{row.name}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {unicodeInfo.total > MAX_UNICODE_ROWS && (
                <p className="meta" style={{ margin: 0 }}>
                  {ui.unicodeTruncated} {formatLocaleCount(lang, unicodeInfo.total)}
                </p>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
