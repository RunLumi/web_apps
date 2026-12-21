import { useEffect, useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsExchange,
  IconCheck,
  IconCopy,
  IconInfoCircle,
  IconRefresh,
  IconSparkles,
  IconTrash,
  IconTypography,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_INSPECTOR_LIMIT,
  DEFAULT_ZALGO_INTENSITY,
  DEFAULT_ZALGO_SEED,
  MAX_ZALGO_INTENSITY,
  STYLE_DEFINITIONS,
  destyleText,
  generateAllStyles,
  getTextStats,
  inspectCodePoints,
  type CodePointKind,
  type FilterTab,
  type StyleCategory,
  type StyleResult,
} from './styler';

type Mode = 'style' | 'destyle';

const SAMPLE_TEXT = 'Hello World 2026! hR';
const SAMPLE_VI_EMOJI = 'tiếng Việt 👩‍💻 🇻🇳';
const SAMPLE_DESTYLE = '𝐇𝐞𝐥𝐥𝐨 𝐖𝐨𝐫𝐥𝐝 ℂℍℕℙℚℝℤ Ⓗⓔⓛⓛⓞ S̶t̶r̶i̶k̶e̶';

const FILTER_TABS: readonly { id: FilterTab; labelKey: string }[] = [
  { id: 'all', labelKey: 'tabAll' },
  { id: 'reversals', labelKey: 'tabReversals' },
  { id: 'math', labelKey: 'tabMath' },
  { id: 'sans', labelKey: 'tabSans' },
  { id: 'decorative', labelKey: 'tabDecorative' },
];

function getCategoryLabel(category: StyleCategory, ui: Record<string, string>): string {
  switch (category) {
    case 'reversals':
      return ui.categoryReversals;
    case 'math':
      return ui.categoryMath;
    case 'sans':
      return ui.categorySans;
    case 'decorative':
      return ui.categoryDecorative;
  }
}

function getKindLabel(kind: CodePointKind, ui: Record<string, string>): string {
  switch (kind) {
    case 'ascii':
      return ui.kindAscii;
    case 'styled-math':
      return ui.kindStyledMath;
    case 'bmp-exception':
      return ui.kindBmpException;
    case 'combining':
      return ui.kindCombining;
    case 'other':
      return ui.kindOther;
  }
}

function formatStat(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value);
}

function CardCopyButton({
  text,
  copyLabel,
  copiedLabel,
  failedLabel,
}: {
  text: string;
  copyLabel: string;
  copiedLabel: string;
  failedLabel: string;
}) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');

  useEffect(() => {
    setStatus('idle');
  }, [text]);

  useEffect(() => {
    if (status !== 'copied') return;
    const timer = setTimeout(() => setStatus('idle'), 1800);
    return () => clearTimeout(timer);
  }, [status]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', alignItems: 'flex-end' }}>
      <button
        type="button"
        className={status === 'copied' ? 'btn primary' : 'btn'}
        disabled={!text}
        aria-live="polite"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setStatus('copied');
          } catch {
            setStatus('failed');
          }
        }}
        style={{ padding: '0.35rem 0.65rem', fontSize: '0.85rem', whiteSpace: 'nowrap' }}
      >
        {status === 'copied' ? (
          <IconCheck size={16} aria-hidden />
        ) : (
          <IconCopy size={16} aria-hidden />
        )}
        {status === 'copied' ? copiedLabel : copyLabel}
      </button>
      {status === 'failed' && (
        <span className="meta" role="alert" style={{ margin: 0, fontSize: '0.78rem' }}>
          {failedLabel}
        </span>
      )}
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<Mode>('style');
  const [styleInput, setStyleInput] = useState(SAMPLE_TEXT);
  const [destyleInput, setDestyleInput] = useState(SAMPLE_DESTYLE);
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [zalgoIntensity, setZalgoIntensity] = useState(DEFAULT_ZALGO_INTENSITY);
  const [zalgoSeed, setZalgoSeed] = useState(DEFAULT_ZALGO_SEED);
  const [showInspector, setShowInspector] = useState(false);

  const activeInput = mode === 'style' ? styleInput : destyleInput;

  const stats = useMemo(() => {
    try {
      return getTextStats(activeInput);
    } catch {
      return null;
    }
  }, [activeInput]);

  const styleComputed = useMemo<{
    items: StyleResult[];
    error: boolean;
  }>(() => {
    if (mode !== 'style') return { items: [], error: false };
    try {
      return {
        items: generateAllStyles(styleInput, { zalgoIntensity, zalgoSeed }),
        error: false,
      };
    } catch {
      return { items: [], error: true };
    }
  }, [mode, styleInput, zalgoIntensity, zalgoSeed]);

  const destyleComputed = useMemo(() => {
    if (mode !== 'destyle') {
      return { output: '', replacedCount: 0, removedMarksCount: 0, error: false };
    }
    try {
      const res = destyleText(destyleInput);
      return { ...res, error: false };
    } catch {
      return { output: '', replacedCount: 0, removedMarksCount: 0, error: true };
    }
  }, [mode, destyleInput]);

  const visibleStyles = useMemo(() => {
    if (filterTab === 'all') return styleComputed.items;
    return styleComputed.items.filter((item) => item.category === filterTab);
  }, [styleComputed.items, filterTab]);

  const inspected = useMemo(() => {
    if (!showInspector || !activeInput) return [];
    return inspectCodePoints(activeInput, DEFAULT_INSPECTOR_LIMIT);
  }, [showInspector, activeInput]);

  const categoryCounts = useMemo(() => {
    const counts: Record<FilterTab, number> = {
      all: STYLE_DEFINITIONS.length,
      reversals: 0,
      math: 0,
      sans: 0,
      decorative: 0,
    };
    for (const def of STYLE_DEFINITIONS) {
      counts[def.category] += 1;
    }
    return counts;
  }, []);

  const hasError = mode === 'style' ? styleComputed.error : destyleComputed.error;
  const totalCodePoints = stats?.codePoints ?? 0;

  return (
    <div className="stack">
      <div className="actions" role="group" aria-label={ui.modeLabel}>
        <button
          type="button"
          className={mode === 'style' ? 'btn primary' : 'btn'}
          aria-pressed={mode === 'style'}
          onClick={() => setMode('style')}
        >
          <IconTypography size={18} aria-hidden />
          {ui.modeStyle}
        </button>
        <button
          type="button"
          className={mode === 'destyle' ? 'btn primary' : 'btn'}
          aria-pressed={mode === 'destyle'}
          onClick={() => setMode('destyle')}
        >
          <IconArrowsExchange size={18} aria-hidden />
          {ui.modeDestyle}
        </button>
      </div>

      <div className="split">
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2>{mode === 'style' ? ui.inputHeading : ui.destyleInputHeading}</h2>
            <div className="actions" style={{ gap: '0.4rem' }}>
              {mode === 'style' ? (
                <>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setStyleInput(SAMPLE_TEXT)}
                  >
                    {ui.loadSample}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setStyleInput(SAMPLE_VI_EMOJI)}
                  >
                    {ui.loadVietnameseSample}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="btn"
                  onClick={() => setDestyleInput(SAMPLE_DESTYLE)}
                >
                  {ui.loadStyledSample}
                </button>
              )}
              <button
                type="button"
                className="btn"
                disabled={!activeInput}
                onClick={() =>
                  mode === 'style' ? setStyleInput('') : setDestyleInput('')
                }
              >
                <IconTrash size={16} aria-hidden />
                {ui.clear}
              </button>
            </div>
          </div>

          <textarea
            aria-label={mode === 'style' ? ui.inputHeading : ui.destyleInputHeading}
            rows={4}
            spellCheck={false}
            placeholder={
              mode === 'style' ? ui.placeholderStyle : ui.placeholderDestyle
            }
            value={activeInput}
            onChange={(e) =>
              mode === 'style'
                ? setStyleInput(e.target.value)
                : setDestyleInput(e.target.value)
            }
          />

          {hasError && (
            <p role="alert" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
              <IconAlertTriangle size={18} aria-hidden />
              {ui.errorLimit}
            </p>
          )}

          {mode === 'style' && (
            <div
              className="stack"
              style={{
                gap: '0.5rem',
                paddingTop: '0.5rem',
                borderTop: '1px solid color-mix(in srgb, currentColor 14%, transparent)',
              }}
            >
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', margin: 0 }}>
                  <IconAdjustments size={16} aria-hidden />
                  {ui.zalgoIntensityLabel}
                </span>
                <div className="actions" style={{ gap: '0.4rem', alignItems: 'center' }}>
                  <span className="meta" style={{ margin: 0 }}>
                    {ui.zalgoSeedLabel}: <strong dir="ltr">{zalgoSeed}</strong>
                  </span>
                  <button
                    type="button"
                    className="btn"
                    style={{ padding: '0.25rem 0.55rem', fontSize: '0.82rem' }}
                    onClick={() => setZalgoSeed((prev) => ((prev * 1664525 + 1013904223) >>> 0) % 100000)}
                  >
                    <IconRefresh size={15} aria-hidden />
                    {ui.zalgoShuffle}
                  </button>
                </div>
              </div>
              <Range
                label={ui.zalgoIntensityLabel}
                value={zalgoIntensity}
                min={0}
                max={MAX_ZALGO_INTENSITY}
                step={1}
                onChange={setZalgoIntensity}
              />
              <p className="meta" style={{ margin: 0 }}>
                {ui.zalgoHint}
              </p>
            </div>
          )}
        </div>

        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconInfoCircle size={20} aria-hidden />
              {ui.a11yHeading}
            </h2>
            <button
              type="button"
              className="btn"
              aria-expanded={showInspector}
              disabled={!activeInput}
              onClick={() => setShowInspector((prev) => !prev)}
              style={{ padding: '0.3rem 0.65rem', fontSize: '0.85rem' }}
            >
              {showInspector ? ui.inspectorToggleHide : ui.inspectorToggleShow}
            </button>
          </div>

          {stats && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 6.5rem), 1fr))',
                gap: '0.5rem',
              }}
            >
              <div className="stat">
                <strong>{formatStat(lang, stats.graphemes)}</strong>
                <span>{ui.statsGraphemes}</span>
              </div>
              <div className="stat">
                <strong>{formatStat(lang, stats.codePoints)}</strong>
                <span>{ui.statsCodePoints}</span>
              </div>
              <div className="stat">
                <strong>{formatStat(lang, stats.utf16Units)}</strong>
                <span>{ui.statsUtf16}</span>
              </div>
              <div className="stat">
                <strong>{formatStat(lang, stats.utf8Bytes)}</strong>
                <span>{ui.statsUtf8}</span>
              </div>
              <div className="stat">
                <strong>{formatPercent(lang, stats.accessibilityFraction)}</strong>
                <span>{ui.statsStyledShare}</span>
              </div>
            </div>
          )}

          <div
            aria-live="polite"
            style={{
              padding: '0.65rem 0.75rem',
              borderRadius: '0.5rem',
              border: '1px solid color-mix(in srgb, currentColor 20%, transparent)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.35rem',
            }}
          >
            {stats && stats.accessibilityRisk !== 'none' ? (
              <p style={{ margin: 0, display: 'flex', alignItems: 'flex-start', gap: '0.4rem', fontWeight: 600 }}>
                <IconAlertTriangle size={18} aria-hidden style={{ flexShrink: 0, marginTop: '0.15rem' }} />
                <span>
                  {stats.accessibilityRisk === 'high'
                    ? ui.a11yDetectedHigh
                    : ui.a11yDetectedCaution}{' '}
                  {formatStat(lang, stats.styledMathCount + stats.combiningOverlayCount)}{' '}
                  ({formatPercent(lang, stats.accessibilityFraction)}).{' '}
                  {mode === 'style' ? ui.a11yTipDestyle : ''}
                </span>
              </p>
            ) : (
              <p className="meta" style={{ margin: 0 }}>
                {ui.a11yClean}
              </p>
            )}
            <p className="meta" style={{ margin: 0 }}>
              {ui.a11yGeneral}
            </p>
          </div>
        </div>
      </div>

      {showInspector && inspected.length > 0 && (
        <section className="panel stack" aria-label={ui.inspectorHeading}>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2>{ui.inspectorHeading}</h2>
            {totalCodePoints > inspected.length && (
              <span className="meta">
                {ui.inspectorTruncated} {formatStat(lang, inspected.length)}{' '}
                {ui.inspectorOf} {formatStat(lang, totalCodePoints)}{' '}
                {ui.inspectorCodePoints}
              </span>
            )}
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.inspectorColChar}</th>
                  <th>{ui.inspectorColCode}</th>
                  <th>{ui.inspectorColPlane}</th>
                  <th>{ui.inspectorColKind}</th>
                </tr>
              </thead>
              <tbody>
                {inspected.map((entry, idx) => (
                  <tr key={`${entry.hex}-${idx}`}>
                    <td dir="ltr" style={{ fontSize: '1.1rem', fontWeight: 600 }}>
                      {entry.displayChar}
                    </td>
                    <td>
                      <code className="output" dir="ltr">
                        {entry.hex}
                      </code>
                    </td>
                    <td>{entry.isBmp ? ui.planeBmp : ui.planeSmp}</td>
                    <td>{getKindLabel(entry.kind, ui)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {mode === 'destyle' ? (
        <section className="panel stack" aria-live="polite">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2>{ui.destyleOutputHeading}</h2>
            {!destyleComputed.error && destyleInput && (
              <span className="meta">
                {ui.destyleReplaced}:{' '}
                <strong>{formatStat(lang, destyleComputed.replacedCount)}</strong> ·{' '}
                {ui.destyleRemovedMarks}:{' '}
                <strong>{formatStat(lang, destyleComputed.removedMarksCount)}</strong>
              </span>
            )}
          </div>

          {!destyleInput ? (
            <p className="meta" style={{ margin: 0 }}>
              {ui.emptyDestylePrompt}
            </p>
          ) : destyleComputed.error ? (
            <p role="alert" style={{ margin: 0 }}>
              {ui.errorLimit}
            </p>
          ) : (
            <>
              <pre
                dir="ltr"
                style={{
                  margin: 0,
                  padding: '0.85rem',
                  fontSize: '1.2rem',
                  lineHeight: 1.5,
                  whiteSpace: 'pre-wrap',
                  overflowWrap: 'anywhere',
                  borderRadius: '0.5rem',
                  border: '1px solid color-mix(in srgb, currentColor 18%, transparent)',
                }}
              >
                {destyleComputed.output}
              </pre>
              {destyleComputed.replacedCount === 0 &&
                destyleComputed.removedMarksCount === 0 && (
                  <p className="meta" style={{ margin: 0 }}>
                    {ui.destyleNoChanges}
                  </p>
                )}
              <div className="actions">
                <Copy common={common} text={destyleComputed.output} />
                <button
                  type="button"
                  className="btn"
                  disabled={!destyleComputed.output}
                  onClick={() => {
                    setStyleInput(destyleComputed.output);
                    setMode('style');
                  }}
                >
                  <IconArrowsExchange size={18} aria-hidden />
                  {ui.swapToInput}
                </button>
              </div>
              <p className="meta" style={{ margin: 0 }}>
                {ui.destylePreservedNote}
              </p>
            </>
          )}
        </section>
      ) : (
        <section className="stack">
          <div className="actions" role="group" aria-label={ui.filterLabel}>
            {FILTER_TABS.map((tab) => {
              const active = filterTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  aria-pressed={active}
                  onClick={() => setFilterTab(tab.id)}
                >
                  {tab.id === 'decorative' && <IconSparkles size={16} aria-hidden />}
                  {ui[tab.labelKey]} ({formatStat(lang, categoryCounts[tab.id])})
                </button>
              );
            })}
          </div>

          {!styleInput ? (
            <div className="panel">
              <p className="meta" style={{ margin: 0 }}>
                {ui.emptyPrompt}
              </p>
            </div>
          ) : styleComputed.error ? (
            <div className="panel">
              <p role="alert" style={{ margin: 0 }}>
                {ui.errorLimit}
              </p>
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 19rem), 1fr))',
                gap: '0.75rem',
              }}
            >
              {visibleStyles.map((item) => {
                const name = ui[`style_${item.id}`];
                const desc = ui[`style_${item.id}_desc`];
                return (
                  <article
                    key={item.id}
                    className="panel stack"
                    style={{
                      gap: '0.55rem',
                      justifyContent: 'space-between',
                      minWidth: 0,
                    }}
                  >
                    <div className="stack" style={{ gap: '0.35rem', minWidth: 0 }}>
                      <div
                        className="row"
                        style={{
                          alignItems: 'flex-start',
                          gap: '0.5rem',
                          flexWrap: 'wrap',
                        }}
                      >
                        <div style={{ minWidth: 0, flex: '1 1 9rem' }}>
                          <strong style={{ display: 'block', lineHeight: 1.25 }}>
                            {name}
                          </strong>
                          <span className="meta" style={{ fontSize: '0.78rem' }}>
                            {getCategoryLabel(item.category, ui)}
                            {item.hasBmpExceptions ? ` · ${ui.badgeBmp}` : ''}
                            {item.accessibilityWarning ? ` · ${ui.badgeA11y}` : ''}
                          </span>
                        </div>
                        <CardCopyButton
                          text={item.output}
                          copyLabel={ui.copyCard}
                          copiedLabel={ui.copiedCard}
                          failedLabel={ui.copyFailed}
                        />
                      </div>

                      <div
                        dir="ltr"
                        className="output"
                        style={{
                          padding: '0.6rem 0.7rem',
                          borderRadius: '0.45rem',
                          border: '1px solid color-mix(in srgb, currentColor 14%, transparent)',
                          fontSize: item.id === 'zalgo' ? '1.05rem' : '1.15rem',
                          lineHeight: item.id === 'zalgo' ? 2.1 : 1.5,
                          whiteSpace: 'pre-wrap',
                          overflowWrap: 'anywhere',
                          wordBreak: item.id === 'morse' ? 'break-word' : 'normal',
                          minHeight: '2.7rem',
                        }}
                      >
                        {item.output}
                      </div>
                    </div>

                    <p className="meta" style={{ margin: 0, fontSize: '0.8rem' }}>
                      {desc}
                    </p>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
