import { useMemo, useState } from 'react';
import {
  IconAlertTriangle,
  IconChevronLeft,
  IconChevronRight,
  IconColumns,
  IconEraser,
  IconRestore,
  IconSparkles,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  cleanColumnText,
  combineKeywords,
  DEFAULT_OPTIONS,
  DEFAULT_PAGE_SIZE,
  formatKeywordsCsv,
  formatKeywordsTsv,
  formatKeywordsTxt,
  getPreset,
  KEYWORD_PRESETS,
  makeColumnsFromPreset,
  MAX_COLUMN_TERMS,
  MAX_OUTPUT_CAP,
  MAX_WORD_LIMIT,
  MIN_WORD_LIMIT,
  paginateRows,
  type CaseMode,
  type ColumnInput,
  type ColumnKey,
  type CombinerErrorCode,
  type CombinerOptions,
  type CombinerStats,
  type MatchType,
  type PresetId,
  type SeparatorId,
  type SortMode,
} from './combiner';

const COLUMN_LABEL_KEYS: Record<ColumnKey, { title: string; hint: string; placeholder: string }> = {
  a: { title: 'colATitle', hint: 'colAHint', placeholder: 'colAPlaceholder' },
  b: { title: 'colBTitle', hint: 'colBHint', placeholder: 'colBPlaceholder' },
  c: { title: 'colCTitle', hint: 'colCHint', placeholder: 'colCPlaceholder' },
  d: { title: 'colDTitle', hint: 'colDHint', placeholder: 'colDPlaceholder' },
};

const PRESET_LABEL_KEYS: Record<PresetId, string> = {
  saas: 'presetSaas',
  local: 'presetLocal',
  ecommerce: 'presetEcommerce',
  content: 'presetContent',
};

const ERROR_KEYS: Record<CombinerErrorCode, string> = {
  INPUT_TOO_LONG: 'errorInputTooLong',
  TOO_MANY_TERMS: 'errorTooManyTerms',
  INVALID_WORD_RANGE: 'errorInvalidWordRange',
};

const MATCH_TYPE_OPTIONS: { value: MatchType; key: string }[] = [
  { value: 'broad', key: 'matchBroad' },
  { value: 'phrase', key: 'matchPhrase' },
  { value: 'exact', key: 'matchExact' },
  { value: 'bmm', key: 'matchBmm' },
  { value: 'all', key: 'matchAll' },
];

const SEPARATOR_OPTIONS: { value: SeparatorId; key: string }[] = [
  { value: 'space', key: 'sepSpace' },
  { value: 'hyphen', key: 'sepHyphen' },
  { value: 'underscore', key: 'sepUnderscore' },
  { value: 'slash', key: 'sepSlash' },
];

const CASE_OPTIONS: { value: CaseMode; key: string }[] = [
  { value: 'lower', key: 'caseLower' },
  { value: 'title', key: 'caseTitle' },
  { value: 'keep', key: 'caseKeep' },
];

const SORT_OPTIONS: { value: SortMode; key: string }[] = [
  { value: 'natural', key: 'sortNatural' },
  { value: 'az', key: 'sortAz' },
  { value: 'words_asc', key: 'sortWordsAsc' },
  { value: 'words_desc', key: 'sortWordsDesc' },
  { value: 'len_asc', key: 'sortLenAsc' },
  { value: 'len_desc', key: 'sortLenDesc' },
];

function interpolate(template: string, values: Record<string, string>): string {
  let out = template;
  for (const [key, value] of Object.entries(values)) {
    out = out.replaceAll(`{${key}}`, value);
  }
  return out;
}

function formatOneDecimal(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

function ScaleBreakdownChart({
  lang,
  ui,
  stats,
}: {
  lang: AppProps['lang'];
  ui: Record<string, string>;
  stats: CombinerStats;
}) {
  const width = 640;
  const barX = 160;
  const barW = 360;
  const maxFactor = Math.max(
    1,
    ...stats.columns.map((col) => (col.active ? col.effectiveFactor : 0)),
  );

  const totalFiltered =
    stats.filteredByInclude + stats.filteredByExclude + stats.filteredByWordCount;
  const totalDupes = stats.removedDuplicatesExact + stats.removedDuplicatesWordOrder;
  const processedBase = Math.max(1, stats.rawGeneratedBase);
  const retainedW = (stats.retainedBase / processedBase) * barW;
  const filteredW = (totalFiltered / processedBase) * barW;
  const dupesW = (totalDupes / processedBase) * barW;

  const colNames: Record<ColumnKey, string> = {
    a: ui.chartColA,
    b: ui.chartColB,
    c: ui.chartColC,
    d: ui.chartColD,
  };

  return (
    <div style={{ width: '100%', overflowX: 'auto' }}>
      <svg
        role="img"
        aria-label={ui.chartAriaLabel}
        viewBox={`0 0 ${width} 228`}
        style={{ width: '100%', height: 'auto', display: 'block', maxWidth: `${width}px` }}
      >
        {/* Top bar: retained vs filtered vs duplicate base combinations */}
        <text
          x={0}
          y={20}
          fontSize="12"
          fontWeight={600}
          fill="currentColor"
        >
          {ui.chartRetentionRow}
        </text>
        <rect
          x={barX}
          y={7}
          width={barW}
          height={18}
          rx={4}
          fill="var(--border, rgba(128,128,128,0.22))"
        />
        {stats.rawGeneratedBase > 0 && (
          <>
            <rect
              x={barX}
              y={7}
              width={Math.max(0, retainedW)}
              height={18}
              rx={retainedW >= barW - 1 ? 4 : 0}
              fill="var(--accent, #2563eb)"
            />
            {filteredW > 0 && (
              <rect
                x={barX + retainedW}
                y={7}
                width={filteredW}
                height={18}
                fill="#d97706"
              />
            )}
            {dupesW > 0 && (
              <rect
                x={barX + retainedW + filteredW}
                y={7}
                width={dupesW}
                height={18}
                fill="#9333ea"
              />
            )}
          </>
        )}
        <text
          x={barX + barW + 12}
          y={20}
          fontSize="12"
          fontWeight={600}
          fill="currentColor"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {stats.rawGeneratedBase > 0 ? formatPercent(lang, stats.retentionRatio) : '0%'}
        </text>

        {/* Legend */}
        <rect x={barX} y={36} width={10} height={10} rx={2} fill="var(--accent, #2563eb)" />
        <text
          x={barX + 15}
          y={45}
          fontSize="11"
          fill="var(--muted, #64748b)"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {ui.chartLegendRetained}: {formatNumber(lang, stats.retainedBase)}
        </text>

        <rect x={barX + 125} y={36} width={10} height={10} rx={2} fill="#d97706" />
        <text
          x={barX + 140}
          y={45}
          fontSize="11"
          fill="var(--muted, #64748b)"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {ui.chartLegendFiltered}: {formatNumber(lang, totalFiltered)}
        </text>

        <rect x={barX + 245} y={36} width={10} height={10} rx={2} fill="#9333ea" />
        <text
          x={barX + 260}
          y={45}
          fontSize="11"
          fill="var(--muted, #64748b)"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {ui.chartLegendDupes}: {formatNumber(lang, totalDupes)}
        </text>

        {/* Divider */}
        <line
          x1={0}
          y1={62}
          x2={width}
          y2={62}
          stroke="var(--border, rgba(128,128,128,0.28))"
          strokeWidth={1}
        />

        <text x={0} y={82} fontSize="11" fontWeight={600} fill="var(--muted, #64748b)">
          {ui.chartColumnHeading}
        </text>

        {/* Per-column multiplier bars */}
        {stats.columns.map((col, idx) => {
          const y = 96 + idx * 32;
          const activeW = col.active ? (col.uniqueCount / maxFactor) * barW : 0;
          const optW =
            col.active && col.optional ? (1 / maxFactor) * barW : 0;
          return (
            <g key={col.key}>
              <text x={0} y={y + 13} fontSize="12" fill="currentColor">
                {colNames[col.key]}
              </text>
              <rect
                x={barX}
                y={y}
                width={barW}
                height={18}
                rx={4}
                fill="var(--border, rgba(128,128,128,0.18))"
              />
              {activeW > 0 && (
                <rect
                  x={barX}
                  y={y}
                  width={Math.max(4, activeW)}
                  height={18}
                  rx={4}
                  fill="var(--accent, #2563eb)"
                  fillOpacity={0.85}
                />
              )}
              {optW > 0 && (
                <rect
                  x={barX + activeW}
                  y={y}
                  width={Math.max(3, optW)}
                  height={18}
                  rx={2}
                  fill="#0d9488"
                />
              )}
              <text
                x={barX + barW + 12}
                y={y + 13}
                fontSize="12"
                fontWeight={600}
                fill="currentColor"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {col.active
                  ? `×${formatNumber(lang, col.effectiveFactor)}${col.optional ? ` (${ui.chartOptShort})` : ''}`
                  : ui.chartSkippedShort}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const initialPreset = getPreset('saas');

  const [columns, setColumns] = useState<ColumnInput[]>(() =>
    makeColumnsFromPreset(initialPreset),
  );
  const [options, setOptions] = useState<CombinerOptions>(() => ({
    ...DEFAULT_OPTIONS,
    campaignName: initialPreset.campaignName,
    adGroupName: initialPreset.adGroupName,
  }));
  const [activePreset, setActivePreset] = useState<PresetId | null>('saas');
  const [page, setPage] = useState<number>(1);
  const [notice, setNotice] = useState<string>('');

  const updateColumnText = (key: ColumnKey, rawText: string) => {
    setActivePreset(null);
    setNotice('');
    setPage(1);
    setColumns((prev) =>
      prev.map((col) => (col.key === key ? { ...col, rawText } : col)),
    );
  };

  const toggleColumnOptional = (key: ColumnKey, optional: boolean) => {
    setNotice('');
    setPage(1);
    setColumns((prev) =>
      prev.map((col) => (col.key === key ? { ...col, optional } : col)),
    );
  };

  const cleanColumn = (key: ColumnKey) => {
    const target = columns.find((col) => col.key === key);
    if (!target) return;
    const cleaned = cleanColumnText(target.rawText);
    setColumns((prev) =>
      prev.map((col) => (col.key === key ? { ...col, rawText: cleaned.text } : col)),
    );
    setPage(1);
    setNotice(
      interpolate(ui.noticeCleaned, {
        col: key.toUpperCase(),
        dupes: formatNumber(lang, cleaned.removedDuplicates),
        empty: formatNumber(lang, cleaned.removedEmpty),
      }),
    );
  };

  const clearColumn = (key: ColumnKey) => {
    setActivePreset(null);
    setNotice('');
    setPage(1);
    setColumns((prev) =>
      prev.map((col) => (col.key === key ? { ...col, rawText: '' } : col)),
    );
  };

  const updateOption = <K extends keyof CombinerOptions>(
    key: K,
    value: CombinerOptions[K],
  ) => {
    setNotice('');
    setPage(1);
    setOptions((prev) => ({ ...prev, [key]: value }));
  };

  const applyPreset = (id: PresetId) => {
    const preset = getPreset(id);
    setColumns(makeColumnsFromPreset(preset));
    setOptions((prev) => ({
      ...prev,
      campaignName: preset.campaignName,
      adGroupName: preset.adGroupName,
    }));
    setActivePreset(id);
    setPage(1);
    setNotice('');
  };

  const resetAll = () => {
    const preset = getPreset('saas');
    setColumns(makeColumnsFromPreset(preset));
    setOptions({
      ...DEFAULT_OPTIONS,
      campaignName: preset.campaignName,
      adGroupName: preset.adGroupName,
    });
    setActivePreset('saas');
    setPage(1);
    setNotice('');
  };

  const clearAllColumns = () => {
    setColumns((prev) => prev.map((col) => ({ ...col, rawText: '' })));
    setActivePreset(null);
    setPage(1);
    setNotice('');
  };

  const result = useMemo(
    () => combineKeywords(columns, options, MAX_OUTPUT_CAP),
    [columns, options],
  );

  const data = result.ok ? result : null;
  const errorText = result.ok ? null : ui[ERROR_KEYS[result.error]] ?? result.error;

  const txtOutput = useMemo(
    () => (data ? formatKeywordsTxt(data.rows) : ''),
    [data],
  );

  const csvOutput = useMemo(
    () =>
      data
        ? formatKeywordsCsv(data.rows, options.campaignName, options.adGroupName)
        : '',
    [data, options.campaignName, options.adGroupName],
  );

  const tsvOutput = useMemo(
    () =>
      data
        ? formatKeywordsTsv(data.rows, options.campaignName, options.adGroupName)
        : '',
    [data, options.campaignName, options.adGroupName],
  );

  const paged = useMemo(
    () => paginateRows(data ? data.rows : [], page, DEFAULT_PAGE_SIZE),
    [data, page],
  );

  const colStatMap = useMemo(() => {
    const map: Partial<Record<ColumnKey, CombinerStats['columns'][number]>> = {};
    if (data) {
      for (const item of data.stats.columns) {
        map[item.key] = item;
      }
    }
    return map;
  }, [data]);

  const PrevIcon = dir === 'rtl' ? IconChevronRight : IconChevronLeft;
  const NextIcon = dir === 'rtl' ? IconChevronLeft : IconChevronRight;

  return (
    <div className="stack">
      {/* Presets & Quick Actions */}
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <div className="row" style={{ gap: '0.4rem' }}>
            <IconSparkles size={18} aria-hidden />
            <h2>{ui.presetsHeading}</h2>
          </div>
          <div className="actions">
            <button type="button" className="btn" onClick={clearAllColumns}>
              <IconTrash size={17} aria-hidden />
              {ui.clearAll}
            </button>
            <button type="button" className="btn" onClick={resetAll}>
              <IconRestore size={17} aria-hidden />
              {common.reset}
            </button>
          </div>
        </div>
        <div className="actions" style={{ flexWrap: 'wrap' }}>
          {KEYWORD_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={activePreset === preset.id ? 'btn primary' : 'btn'}
              aria-pressed={activePreset === preset.id}
              onClick={() => applyPreset(preset.id)}
            >
              {ui[PRESET_LABEL_KEYS[preset.id]]}
            </button>
          ))}
        </div>
        {notice && (
          <p className="meta" role="status" aria-live="polite">
            {notice}
          </p>
        )}
      </div>

      {/* 4-Column Interactive Keyword Builder */}
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <div className="row" style={{ gap: '0.4rem' }}>
            <IconColumns size={18} aria-hidden />
            <h2>{ui.columnsHeading}</h2>
          </div>
          <span className="meta">
            {interpolate(ui.columnsMeta, {
              limit: formatNumber(lang, MAX_COLUMN_TERMS),
            })}
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
            gap: '0.9rem',
          }}
        >
          {columns.map((col) => {
            const labels = COLUMN_LABEL_KEYS[col.key];
            const stat = colStatMap[col.key];
            const textareaId = `kw-col-${col.key}`;
            return (
              <div
                key={col.key}
                className="stack"
                style={{
                  gap: '0.45rem',
                  padding: '0.75rem',
                  border: '1px solid var(--border, rgba(128,128,128,0.28))',
                  borderRadius: '0.5rem',
                }}
              >
                <div className="row" style={{ gap: '0.4rem', flexWrap: 'wrap' }}>
                  <label htmlFor={textareaId} style={{ fontWeight: 600 }}>
                    {ui[labels.title]}
                  </label>
                  <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(lang, stat?.uniqueCount ?? 0)}{' '}
                    {col.optional && (stat?.uniqueCount ?? 0) > 0
                      ? `(+1)`
                      : ''}
                  </span>
                </div>
                <span className="meta" style={{ fontSize: '0.82rem' }}>
                  {ui[labels.hint]}
                </span>
                <textarea
                  id={textareaId}
                  rows={6}
                  dir="auto"
                  placeholder={ui[labels.placeholder]}
                  value={col.rawText}
                  onChange={(e) => updateColumnText(col.key, e.target.value)}
                />
                <label className="check" style={{ fontSize: '0.88rem' }}>
                  <input
                    type="checkbox"
                    checked={col.optional}
                    onChange={(e) => toggleColumnOptional(col.key, e.target.checked)}
                  />
                  {ui.includeEmptyOptional}
                </label>
                <div className="actions" style={{ gap: '0.35rem' }}>
                  <button
                    type="button"
                    className="btn"
                    style={{ fontSize: '0.82rem', padding: '0.28rem 0.55rem' }}
                    disabled={!col.rawText.trim()}
                    onClick={() => cleanColumn(col.key)}
                  >
                    <IconEraser size={15} aria-hidden />
                    {ui.trimDedupeBtn}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    style={{ fontSize: '0.82rem', padding: '0.28rem 0.55rem' }}
                    disabled={!col.rawText}
                    onClick={() => clearColumn(col.key)}
                  >
                    <IconTrash size={15} aria-hidden />
                    {ui.clearColumnBtn}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {errorText && (
          <p role="alert" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <IconAlertTriangle size={18} aria-hidden />
            {errorText}
          </p>
        )}
      </div>

      {/* Match Types, Formatting & Filters */}
      <div className="split">
        <div className="panel stack">
          <h2>{ui.matchFormatHeading}</h2>
          <div className="pair">
            <label>
              {ui.matchTypeLabel}
              <select
                value={options.matchType}
                onChange={(e) => updateOption('matchType', e.target.value as MatchType)}
              >
                {MATCH_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {ui[opt.key]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {ui.separatorLabel}
              <select
                value={options.separator}
                onChange={(e) => updateOption('separator', e.target.value as SeparatorId)}
              >
                {SEPARATOR_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {ui[opt.key]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="pair">
            <label>
              {ui.prefixLabel}
              <input
                type="text"
                maxLength={120}
                placeholder={ui.prefixPlaceholder}
                value={options.prefix}
                onChange={(e) => updateOption('prefix', e.target.value)}
              />
            </label>
            <label>
              {ui.suffixLabel}
              <input
                type="text"
                maxLength={120}
                placeholder={ui.suffixPlaceholder}
                value={options.suffix}
                onChange={(e) => updateOption('suffix', e.target.value)}
              />
            </label>
          </div>
          <div className="pair">
            <label>
              {ui.caseLabel}
              <select
                value={options.caseMode}
                onChange={(e) => updateOption('caseMode', e.target.value as CaseMode)}
              >
                {CASE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {ui[opt.key]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {ui.sortLabel}
              <select
                value={options.sortMode}
                onChange={(e) => updateOption('sortMode', e.target.value as SortMode)}
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {ui[opt.key]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="pair">
            <label>
              {ui.campaignLabel}
              <input
                type="text"
                maxLength={120}
                placeholder={ui.campaignPlaceholder}
                value={options.campaignName}
                onChange={(e) => updateOption('campaignName', e.target.value)}
              />
            </label>
            <label>
              {ui.adGroupLabel}
              <input
                type="text"
                maxLength={120}
                placeholder={ui.adGroupPlaceholder}
                value={options.adGroupName}
                onChange={(e) => updateOption('adGroupName', e.target.value)}
              />
            </label>
          </div>
        </div>

        <div className="panel stack">
          <h2>{ui.filtersHeading}</h2>
          <label>
            {ui.includeFilterLabel}
            <input
              type="text"
              placeholder={ui.includeFilterPlaceholder}
              value={options.includeTerms}
              onChange={(e) => updateOption('includeTerms', e.target.value)}
            />
          </label>
          <label>
            {ui.excludeFilterLabel}
            <input
              type="text"
              placeholder={ui.excludeFilterPlaceholder}
              value={options.excludeTerms}
              onChange={(e) => updateOption('excludeTerms', e.target.value)}
            />
          </label>
          <div className="pair">
            <Range
              label={ui.minWordsLabel}
              value={options.minWords}
              min={MIN_WORD_LIMIT}
              max={options.maxWords}
              onChange={(val) => updateOption('minWords', val)}
            />
            <Range
              label={ui.maxWordsLabel}
              value={options.maxWords}
              min={options.minWords}
              max={MAX_WORD_LIMIT}
              onChange={(val) => updateOption('maxWords', val)}
            />
          </div>
          <div className="pair">
            <label className="check">
              <input
                type="checkbox"
                checked={options.dedupeExact}
                onChange={(e) => updateOption('dedupeExact', e.target.checked)}
              />
              {ui.dedupeExactLabel}
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={options.dedupeWordOrder}
                onChange={(e) => updateOption('dedupeWordOrder', e.target.checked)}
              />
              {ui.dedupeWordOrderLabel}
            </label>
          </div>
          <div className="pair">
            <label className="check">
              <input
                type="checkbox"
                checked={options.stripExtraSpaces}
                onChange={(e) => updateOption('stripExtraSpaces', e.target.checked)}
              />
              {ui.stripSpacesLabel}
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={options.slugify}
                onChange={(e) => updateOption('slugify', e.target.checked)}
              />
              {ui.slugifyLabel}
            </label>
          </div>
        </div>
      </div>

      {/* Live Stats & Combination Scale Chart */}
      {data && (
        <div className="panel stack" aria-live="polite">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2>{ui.statsHeading}</h2>
            <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {ui.theoreticalLabel}: {formatNumber(lang, data.stats.theoreticalTotal)}
            </span>
          </div>

          {data.stats.capped && (
            <p role="status" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconAlertTriangle size={18} aria-hidden />
              {interpolate(ui.capWarning, {
                cap: formatNumber(lang, MAX_OUTPUT_CAP),
              })}
            </p>
          )}

          <div className="pair">
            <div className="stat">
              <span>{ui.statFinalKeywords}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatNumber(lang, data.stats.finalCount)}
              </strong>
            </div>
            <div className="stat">
              <span>{ui.statRetention}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {data.stats.rawGeneratedBase > 0
                  ? formatPercent(lang, data.stats.retentionRatio)
                  : formatPercent(lang, 0)}
              </strong>
            </div>
          </div>

          <div className="pair">
            <div className="stat">
              <span>{ui.statAvgWords}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatOneDecimal(lang, data.stats.avgWords)}
              </strong>
            </div>
            <div className="stat">
              <span>{ui.statAvgChars}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatOneDecimal(lang, data.stats.avgChars)}
              </strong>
            </div>
          </div>

          <ScaleBreakdownChart lang={lang} ui={ui} stats={data.stats} />
        </div>
      )}

      {/* Paginated Results Preview & Export */}
      {data && (
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <div className="stack" style={{ gap: '0.2rem' }}>
              <h2>{ui.resultsHeading}</h2>
              <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {data.rows.length > 0
                  ? interpolate(ui.showingRange, {
                      start: formatNumber(lang, paged.startIndex),
                      end: formatNumber(lang, paged.endIndex),
                      total: formatNumber(lang, data.rows.length),
                    })
                  : ui.emptyState}
              </span>
            </div>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <Copy common={common} text={txtOutput}>
                {ui.copyAllTxt}
              </Copy>
              <Copy common={common} text={csvOutput}>
                {ui.copyCsv}
              </Copy>
              <Copy common={common} text={tsvOutput}>
                {ui.copyTsv}
              </Copy>
              <Download
                common={common}
                text={txtOutput}
                name="keywords.txt"
                type="text/plain"
              />
              <Download
                common={common}
                text={csvOutput}
                name="google-ads-keywords.csv"
                type="text/csv"
              />
            </div>
          </div>

          {data.rows.length > 0 && (
            <>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colIndex}</th>
                      <th>{ui.colKeyword}</th>
                      <th>{ui.colMatchType}</th>
                      <th>{ui.colWords}</th>
                      <th>{ui.colChars}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paged.items.map((row) => (
                      <tr key={`${row.index}-${row.matchType}-${row.keyword}`}>
                        <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {formatNumber(lang, row.index)}
                        </td>
                        <td>
                          <code className="output" dir="ltr" style={{ overflowWrap: 'anywhere' }}>
                            {row.keyword}
                          </code>
                        </td>
                        <td>{row.matchType}</td>
                        <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {formatNumber(lang, row.wordCount)}
                        </td>
                        <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {formatNumber(lang, row.charCount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {paged.totalPages > 1 && (
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <button
                    type="button"
                    className="btn"
                    disabled={paged.page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <PrevIcon size={17} aria-hidden />
                    {ui.prevPage}
                  </button>
                  <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {interpolate(ui.pageStatus, {
                      page: formatNumber(lang, paged.page),
                      pages: formatNumber(lang, paged.totalPages),
                    })}
                  </span>
                  <button
                    type="button"
                    className="btn"
                    disabled={paged.page >= paged.totalPages}
                    onClick={() => setPage((p) => Math.min(paged.totalPages, p + 1))}
                  >
                    {ui.nextPage}
                    <NextIcon size={17} aria-hidden />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
