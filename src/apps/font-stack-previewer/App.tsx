import { useMemo, useState, type CSSProperties } from 'react';
import {
  IconAlertTriangle,
  IconCheck,
  IconColumns,
  IconRestore,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_TYPOGRAPHY,
  filterStacksByCategory,
  FONT_STACKS,
  FONT_WEIGHT_OPTIONS,
  formatOutput,
  getFamilyPlatform,
  getStackById,
  isGenericFamily,
  METRIC_ROWS,
  parseCustomFontStack,
  SPECIMENS,
  STACK_CATEGORIES,
  type CustomStackErrorCode,
  type OutputFormat,
  type PlatformId,
  type Specimen,
  type SpecimenId,
  type StackCategory,
} from './stacks';

function getCategoryLabel(ui: Record<string, string>, cat: StackCategory | 'all'): string {
  switch (cat) {
    case 'all':
      return ui.filterAll;
    case 'sans':
      return ui.filterSans;
    case 'serif':
      return ui.filterSerif;
    case 'mono':
      return ui.filterMono;
    case 'display':
      return ui.filterDisplay;
  }
}

function getPlatformLabel(ui: Record<string, string>, platform: PlatformId): string {
  switch (platform) {
    case 'apple':
      return ui.platformApple;
    case 'windows':
      return ui.platformWindows;
    case 'linux':
      return ui.platformLinux;
    case 'android':
      return ui.platformAndroid;
    case 'cross':
      return ui.platformCross;
    case 'generic':
      return ui.platformGeneric;
  }
}

function getCustomErrorMessage(ui: Record<string, string>, code: CustomStackErrorCode): string {
  switch (code) {
    case 'empty':
      return ui.errEmpty;
    case 'too_long':
      return ui.errTooLong;
    case 'unsafe_chars':
      return ui.errUnsafeChars;
    case 'unbalanced_quotes':
      return ui.errUnbalancedQuotes;
    case 'empty_family':
      return ui.errEmptyFamily;
    case 'missing_comma':
      return ui.errMissingComma;
    case 'invalid_family':
      return ui.errInvalidFamily;
    case 'too_many_families':
      return ui.errTooManyFamilies;
  }
}

function platformChipStyle(platform: PlatformId): CSSProperties {
  if (platform === 'generic') {
    return {
      border: '1px solid rgba(22, 163, 74, 0.35)',
      background: 'rgba(22, 163, 74, 0.1)',
    };
  }
  return {
    border: '1px solid var(--border, rgba(128, 128, 128, 0.28))',
    background: 'var(--surface-alt, rgba(128, 128, 128, 0.06))',
  };
}

function SpecimenView({
  specimen,
  ui,
  fontFamily,
  fontSize,
  fontWeight,
  lineHeight,
  letterSpacing,
  tabularNums,
}: {
  specimen: Specimen;
  ui: Record<string, string>;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  lineHeight: number;
  letterSpacing: number;
  tabularNums: boolean;
}) {
  const numericVariant = tabularNums ? 'tabular-nums' : 'proportional-nums';

  if (specimen.isCode) {
    return (
      <pre
        dir="ltr"
        style={{
          margin: 0,
          padding: '0.9rem',
          borderRadius: 8,
          border: '1px solid var(--border, rgba(128, 128, 128, 0.24))',
          background: 'var(--surface-alt, rgba(128, 128, 128, 0.06))',
          overflowX: 'auto',
          fontFamily,
          fontSize: `${Math.min(fontSize, 26)}px`,
          fontWeight,
          lineHeight,
          letterSpacing: `${letterSpacing}em`,
          fontVariantNumeric: numericVariant,
        }}
      >
        <code>{specimen.text}</code>
      </pre>
    );
  }

  if (specimen.isMetrics) {
    return (
      <div className="stack" style={{ gap: '0.65rem', minWidth: 0 }}>
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <span className="meta">{ui.metricsHeading}</span>
          <span
            className="meta"
            style={{
              padding: '0.15rem 0.5rem',
              borderRadius: 999,
              fontSize: '0.78rem',
              fontWeight: 600,
              border: tabularNums
                ? '1px solid rgba(22, 163, 74, 0.35)'
                : '1px solid rgba(217, 119, 6, 0.4)',
              background: tabularNums
                ? 'rgba(22, 163, 74, 0.1)'
                : 'rgba(217, 119, 6, 0.12)',
            }}
          >
            {tabularNums ? ui.metricsModeTabular : ui.metricsModeProportional}
          </span>
        </div>

        <div className="table-scroll">
          <table
            style={{
              width: '100%',
              fontFamily,
              fontSize: `${Math.min(Math.max(fontSize * 0.8, 13), 24)}px`,
              fontWeight,
              lineHeight,
              letterSpacing: `${letterSpacing}em`,
              fontVariantNumeric: numericVariant,
            }}
          >
            <thead>
              <tr>
                <th>{ui.metricColLabel}</th>
                <th style={{ textAlign: 'end' }}>{ui.metricColCurrent}</th>
                <th style={{ textAlign: 'end' }}>{ui.metricColPrevious}</th>
                <th style={{ textAlign: 'end' }}>{ui.metricColDelta}</th>
              </tr>
            </thead>
            <tbody>
              {METRIC_ROWS.map((row) => (
                <tr key={row.labelKey}>
                  <td>{ui[row.labelKey]}</td>
                  <td dir="ltr" style={{ textAlign: 'end' }}>
                    {row.current}
                  </td>
                  <td dir="ltr" style={{ textAlign: 'end' }}>
                    {row.previous}
                  </td>
                  <td dir="ltr" style={{ textAlign: 'end' }}>
                    {row.delta}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p
          dir="ltr"
          style={{
            margin: 0,
            fontFamily,
            fontSize: `${Math.min(fontSize, 32)}px`,
            fontWeight,
            lineHeight,
            letterSpacing: `${letterSpacing}em`,
            fontVariantNumeric: numericVariant,
            overflowWrap: 'anywhere',
          }}
        >
          {specimen.text}
        </p>
      </div>
    );
  }

  return (
    <p
      dir={specimen.id === 'en-pangram' ? 'ltr' : undefined}
      style={{
        margin: 0,
        fontFamily,
        fontSize: `${fontSize}px`,
        fontWeight,
        lineHeight,
        letterSpacing: `${letterSpacing}em`,
        fontVariantNumeric: numericVariant,
        overflowWrap: 'anywhere',
      }}
    >
      {specimen.text}
    </p>
  );
}

export default function App({ ui, common }: AppProps) {
  const [categoryFilter, setCategoryFilter] = useState<StackCategory | 'all'>('all');
  const [selectedStackId, setSelectedStackId] = useState<string>(FONT_STACKS[0].id);
  const [compareEnabled, setCompareEnabled] = useState(false);
  const [compareStackId, setCompareStackId] = useState<string>(FONT_STACKS[5].id);

  const [customInput, setCustomInput] = useState('');
  const [appliedCustom, setAppliedCustom] = useState<{
    families: string[];
    cssValue: string;
    hasGenericFallback: boolean;
  } | null>(null);
  const [customError, setCustomError] = useState<CustomStackErrorCode | null>(null);

  const [specimenId, setSpecimenId] = useState<SpecimenId>('vi-diacritics');
  const [fontSize, setFontSize] = useState<number>(DEFAULT_TYPOGRAPHY.fontSize);
  const [fontWeight, setFontWeight] = useState<number>(DEFAULT_TYPOGRAPHY.fontWeight);
  const [lineHeight, setLineHeight] = useState<number>(DEFAULT_TYPOGRAPHY.lineHeight);
  const [letterSpacing, setLetterSpacing] = useState<number>(DEFAULT_TYPOGRAPHY.letterSpacing);
  const [tabularNums, setTabularNums] = useState<boolean>(DEFAULT_TYPOGRAPHY.tabularNums);
  const [outputFormat, setOutputFormat] = useState<OutputFormat>('css');

  const visibleStacks = useMemo(
    () => filterStacksByCategory(categoryFilter),
    [categoryFilter],
  );

  const selectedStack = getStackById(selectedStackId) ?? FONT_STACKS[0];
  const compareStack = getStackById(compareStackId) ?? FONT_STACKS[5];

  const activeName = appliedCustom ? ui.customActiveBadge : ui[selectedStack.labelKey];
  const activeCssValue = appliedCustom ? appliedCustom.cssValue : selectedStack.cssValue;
  const activeFamilies = appliedCustom ? appliedCustom.families : selectedStack.families;
  const activeHasGeneric = appliedCustom
    ? appliedCustom.hasGenericFallback
    : isGenericFamily(selectedStack.families[selectedStack.families.length - 1]);
  const activeTailwindToken = appliedCustom ? '--font-sans' : selectedStack.tailwindToken;

  const activeSpecimen =
    SPECIMENS.find((s) => s.id === specimenId) ?? SPECIMENS[0];

  const formattedCode = useMemo(
    () => formatOutput(activeCssValue, outputFormat, activeTailwindToken),
    [activeCssValue, outputFormat, activeTailwindToken],
  );

  function handleApplyCustom() {
    const parsed = parseCustomFontStack(customInput);
    if (!parsed.ok) {
      setCustomError(parsed.error);
      return;
    }
    setCustomError(null);
    setAppliedCustom({
      families: parsed.value.families,
      cssValue: parsed.value.cssValue,
      hasGenericFallback: parsed.value.hasGenericFallback,
    });
  }

  function handleClearCustom() {
    setAppliedCustom(null);
    setCustomError(null);
  }

  function handleSelectPreset(id: string) {
    setSelectedStackId(id);
    setAppliedCustom(null);
    setCustomError(null);
  }

  function handleReset() {
    setCategoryFilter('all');
    setSelectedStackId(FONT_STACKS[0].id);
    setCompareEnabled(false);
    setCompareStackId(FONT_STACKS[5].id);
    setCustomInput('');
    setAppliedCustom(null);
    setCustomError(null);
    setSpecimenId('vi-diacritics');
    setFontSize(DEFAULT_TYPOGRAPHY.fontSize);
    setFontWeight(DEFAULT_TYPOGRAPHY.fontWeight);
    setLineHeight(DEFAULT_TYPOGRAPHY.lineHeight);
    setLetterSpacing(DEFAULT_TYPOGRAPHY.letterSpacing);
    setTabularNums(DEFAULT_TYPOGRAPHY.tabularNums);
    setOutputFormat('css');
  }

  return (
    <div className="stack" style={{ gap: '1.25rem', minWidth: 0 }}>
      {/* Stack selector + custom stack tester */}
      <section className="panel stack" style={{ gap: '1rem', minWidth: 0 }}>
        <div
          className="row"
          style={{ gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <strong style={{ fontSize: '1.05rem' }}>{ui.stacksHeading}</strong>
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            {(['all', ...STACK_CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                className={categoryFilter === cat ? 'btn primary' : 'btn'}
                aria-pressed={categoryFilter === cat}
                onClick={() => setCategoryFilter(cat)}
              >
                {getCategoryLabel(ui, cat)}
              </button>
            ))}
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))',
            gap: '0.65rem',
          }}
        >
          {visibleStacks.map((stack) => {
            const isActive = !appliedCustom && selectedStackId === stack.id;
            return (
              <button
                key={stack.id}
                type="button"
                className="btn"
                aria-pressed={isActive}
                onClick={() => handleSelectPreset(stack.id)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  textAlign: 'start',
                  gap: '0.25rem',
                  padding: '0.75rem',
                  minWidth: 0,
                  height: 'auto',
                  borderColor: isActive ? 'var(--blue, #2563eb)' : undefined,
                  boxShadow: isActive ? '0 0 0 2px rgba(37, 99, 235, 0.2)' : undefined,
                }}
              >
                <span
                  className="row"
                  style={{ width: '100%', justifyContent: 'space-between', gap: '0.4rem' }}
                >
                  <strong style={{ fontSize: '0.9rem', overflowWrap: 'anywhere' }}>
                    {ui[stack.labelKey]}
                  </strong>
                  <span className="meta" style={{ fontSize: '0.72rem', textTransform: 'uppercase' }}>
                    {getCategoryLabel(ui, stack.category)}
                  </span>
                </span>
                <span
                  dir="ltr"
                  style={{
                    fontFamily: stack.cssValue,
                    fontSize: '1.35rem',
                    fontWeight: 600,
                    lineHeight: 1.2,
                  }}
                >
                  {ui.cardSampleText}
                </span>
                <span
                  className="meta"
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 400,
                    lineHeight: 1.3,
                    overflowWrap: 'anywhere',
                  }}
                >
                  {ui[stack.descKey]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Custom stack tester */}
        <div
          className="stack"
          style={{
            gap: '0.55rem',
            paddingTop: '0.75rem',
            borderTop: '1px solid var(--border, rgba(128, 128, 128, 0.22))',
          }}
        >
          <strong className="meta">{ui.customHeading}</strong>
          <label className="stack" style={{ gap: '0.35rem' }}>
            {ui.customLabel}
            <input
              type="text"
              dir="ltr"
              value={customInput}
              placeholder={ui.customPlaceholder}
              onChange={(e) => {
                setCustomInput(e.target.value);
                if (customError) setCustomError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleApplyCustom();
              }}
            />
          </label>
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <button type="button" className="btn primary" onClick={handleApplyCustom}>
              {ui.applyCustom}
            </button>
            {appliedCustom && (
              <button type="button" className="btn" onClick={handleClearCustom}>
                {ui.clearCustom}
              </button>
            )}
            {appliedCustom && (
              <span className="meta" role="status" style={{ fontWeight: 600 }}>
                {ui.customActiveBadge}
              </span>
            )}
          </div>
          {customError && (
            <p role="alert" style={{ color: '#b91c1c', fontWeight: 600, margin: 0 }}>
              {getCustomErrorMessage(ui, customError)}
            </p>
          )}
        </div>
      </section>

      {/* Controls + Fallback inspector & code export */}
      <div className="split">
        <section className="panel stack" style={{ gap: '0.85rem', minWidth: 0 }}>
          <strong style={{ fontSize: '1.05rem' }}>{ui.controlsHeading}</strong>

          <div className="stack" style={{ gap: '0.4rem' }}>
            <span className="meta">{ui.specimenLabel}</span>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              {SPECIMENS.map((spec) => (
                <button
                  key={spec.id}
                  type="button"
                  className={specimenId === spec.id ? 'btn primary' : 'btn'}
                  aria-pressed={specimenId === spec.id}
                  onClick={() => setSpecimenId(spec.id)}
                >
                  {ui[spec.labelKey]}
                </button>
              ))}
            </div>
          </div>

          <Range
            label={ui.fontSizeLabel}
            value={fontSize}
            min={12}
            max={64}
            step={1}
            unit={ui.unitPx}
            onChange={setFontSize}
          />

          <label>
            {ui.fontWeightLabel}
            <select
              value={fontWeight}
              onChange={(e) => setFontWeight(Number(e.target.value))}
            >
              {FONT_WEIGHT_OPTIONS.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
          </label>

          <div className="pair">
            <Range
              label={ui.lineHeightLabel}
              value={lineHeight}
              min={1}
              max={2.4}
              step={0.05}
              onChange={setLineHeight}
            />
            <Range
              label={ui.letterSpacingLabel}
              value={letterSpacing}
              min={-0.08}
              max={0.2}
              step={0.01}
              unit={ui.unitEm}
              onChange={setLetterSpacing}
            />
          </div>

          <label className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start', alignItems: 'center' }}>
            <input
              type="checkbox"
              checked={tabularNums}
              onChange={(e) => setTabularNums(e.target.checked)}
              style={{ width: 'auto' }}
            />
            <span>{ui.tabularNumsLabel}</span>
          </label>

          <div className="stack" style={{ gap: '0.5rem' }}>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <button
                type="button"
                className={compareEnabled ? 'btn primary' : 'btn'}
                aria-pressed={compareEnabled}
                onClick={() => setCompareEnabled((prev) => !prev)}
              >
                <IconColumns size={18} aria-hidden />
                {ui.compareToggle}
              </button>
              <button type="button" className="btn" onClick={handleReset}>
                <IconRestore size={18} aria-hidden />
                {common.reset}
              </button>
            </div>

            {compareEnabled && (
              <label>
                {ui.compareStackLabel}
                <select
                  value={compareStackId}
                  onChange={(e) => setCompareStackId(e.target.value)}
                >
                  {FONT_STACKS.map((stack) => (
                    <option key={stack.id} value={stack.id}>
                      {ui[stack.labelKey]} ({getCategoryLabel(ui, stack.category)})
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </section>

        <section className="panel stack" style={{ gap: '0.9rem', minWidth: 0 }}>
          <strong style={{ fontSize: '1.05rem' }}>{ui.inspectorHeading}</strong>

          <div className="stack" style={{ gap: '0.5rem' }}>
            <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <span className="meta">{ui.fallbackHeading}</span>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  padding: '0.15rem 0.55rem',
                  borderRadius: 999,
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  color: activeHasGeneric ? '#15803d' : '#b45309',
                  background: activeHasGeneric
                    ? 'rgba(22, 163, 74, 0.14)'
                    : 'rgba(217, 119, 6, 0.18)',
                }}
              >
                {activeHasGeneric ? (
                  <IconCheck size={14} aria-hidden />
                ) : (
                  <IconAlertTriangle size={14} aria-hidden />
                )}
                {activeHasGeneric ? ui.genericOkBadge : ui.genericWarnBadge}
              </span>
            </div>

            {!activeHasGeneric && (
              <p className="meta" role="status" style={{ margin: 0, color: '#b45309' }}>
                {ui.genericWarnHint}
              </p>
            )}

            <ol
              style={{
                margin: 0,
                padding: 0,
                listStyle: 'none',
                display: 'flex',
                flexWrap: 'wrap',
                gap: '0.45rem',
              }}
            >
              {activeFamilies.map((family, idx) => {
                const platform = getFamilyPlatform(family);
                return (
                  <li
                    key={`${family}-${idx}`}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: '0.25rem 0.55rem',
                      borderRadius: 6,
                      fontSize: '0.82rem',
                      maxWidth: '100%',
                      overflowWrap: 'anywhere',
                      ...platformChipStyle(platform),
                    }}
                  >
                    <strong className="meta" style={{ fontSize: '0.74rem' }}>
                      {idx + 1}.
                    </strong>
                    <span dir="ltr">{family}</span>
                    <span className="meta" style={{ fontSize: '0.72rem' }}>
                      ({getPlatformLabel(ui, platform)})
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="stack" style={{ gap: '0.5rem' }}>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              {(
                [
                  ['css', ui.tabCss],
                  ['tailwind', ui.tabTailwind],
                  ['custom-prop', ui.tabCustomProp],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  className={outputFormat === mode ? 'btn primary' : 'btn'}
                  aria-pressed={outputFormat === mode}
                  onClick={() => setOutputFormat(mode)}
                >
                  {label}
                </button>
              ))}
            </div>

            <pre
              className="output"
              dir="ltr"
              style={{
                margin: 0,
                overflowX: 'auto',
                whiteSpace: 'pre-wrap',
                overflowWrap: 'anywhere',
              }}
            >
              <code>{formattedCode}</code>
            </pre>

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <Copy common={common} text={formattedCode}>
                {ui.copyCode}
              </Copy>
            </div>
          </div>
        </section>
      </div>

      {/* Live Preview Panel */}
      <section className="panel stack" style={{ gap: '0.9rem', minWidth: 0 }}>
        <div
          className="row"
          style={{ gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <strong style={{ fontSize: '1.05rem' }}>{ui.previewHeading}</strong>
          <span className="meta">{ui.zeroDownloadNote}</span>
        </div>

        <div className={compareEnabled ? 'pair' : 'stack'} style={{ gap: '1rem', minWidth: 0 }}>
          <div
            className="stack"
            style={{
              gap: '0.65rem',
              padding: '1rem',
              borderRadius: 8,
              border: '1px solid var(--border, rgba(128, 128, 128, 0.25))',
              minWidth: 0,
            }}
          >
            <div
              className="row"
              style={{ gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}
            >
              <strong>{activeName}</strong>
              <span className="meta">{ui.primaryBadge}</span>
            </div>
            <SpecimenView
              specimen={activeSpecimen}
              ui={ui}
              fontFamily={activeCssValue}
              fontSize={fontSize}
              fontWeight={fontWeight}
              lineHeight={lineHeight}
              letterSpacing={letterSpacing}
              tabularNums={tabularNums}
            />
          </div>

          {compareEnabled && (
            <div
              className="stack"
              style={{
                gap: '0.65rem',
                padding: '1rem',
                borderRadius: 8,
                border: '1px solid var(--border, rgba(128, 128, 128, 0.25))',
                minWidth: 0,
              }}
            >
              <div
                className="row"
                style={{ gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}
              >
                <strong>{ui[compareStack.labelKey]}</strong>
                <span className="meta">{ui.compareBadge}</span>
              </div>
              <SpecimenView
                specimen={activeSpecimen}
                ui={ui}
                fontFamily={compareStack.cssValue}
                fontSize={fontSize}
                fontWeight={fontWeight}
                lineHeight={lineHeight}
                letterSpacing={letterSpacing}
                tabularNums={tabularNums}
              />
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
