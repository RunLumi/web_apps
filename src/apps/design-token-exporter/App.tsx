import { useMemo, useRef, useState, type ChangeEvent, type CSSProperties } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCircleCheck,
  IconCode,
  IconContrast,
  IconCopy,
  IconEye,
  IconMoon,
  IconPalette,
  IconPlus,
  IconRefresh,
  IconStack2,
  IconSun,
  IconTrash,
  IconTypography,
  IconUpload,
  IconX,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BOUNDS,
  DEFAULT_EXPORT_OPTIONS,
  EXPORT_FORMATS,
  NAMING_CASES,
  PRESET_IDS,
  TOKEN_CATEGORIES,
  auditContrastPairs,
  clampBaseFontSize,
  createPreset,
  exportTokens,
  getFormatMeta,
  getPreviewTokens,
  importTokensFromJson,
  parseColorToRgb,
  resolveTokenValue,
  rgbToHex6,
  sanitizeTokenName,
  summarizeTokens,
  tokenKey,
  type ContrastLevel,
  type DesignToken,
  type DimensionUnit,
  type ExportFormat,
  type ExportOptions,
  type ImportErrorCode,
  type NamingCase,
  type PresetId,
  type ThemeMode,
  type TokenCategory,
} from './tokens';

const PRESET_LABEL_KEYS: Record<PresetId, string> = {
  'editorial-minimal': 'presetEditorial',
  'developer-slate': 'presetSlate',
  'warm-botanical': 'presetBotanical',
};

const CATEGORY_LABEL_KEYS: Record<TokenCategory, string> = {
  color: 'catColor',
  spacing: 'catSpacing',
  radius: 'catRadius',
  typography: 'catTypography',
  shadow: 'catShadow',
};

const FORMAT_LABEL_KEYS: Record<ExportFormat, string> = {
  dtcg: 'formatDtcg',
  css: 'formatCss',
  'tailwind-v4': 'formatTailwindV4',
  'tailwind-v3': 'formatTailwindV3',
  scss: 'formatScss',
  typescript: 'formatTypescript',
  swift: 'formatSwift',
  'android-xml': 'formatAndroidXml',
};

const CASE_LABEL_KEYS: Record<NamingCase, string> = {
  kebab: 'caseKebab',
  camel: 'caseCamel',
  snake: 'caseSnake',
  pascal: 'casePascal',
};

const IMPORT_ERROR_KEYS: Record<ImportErrorCode, string> = {
  empty: 'importErrorEmpty',
  'invalid-json': 'importErrorInvalid',
  'too-large': 'importErrorTooLarge',
  'too-many': 'importErrorTooMany',
  'no-tokens': 'importErrorNoTokens',
  'max-depth': 'importErrorDepth',
};

const CONTRAST_LEVEL_KEYS: Record<ContrastLevel, string> = {
  AAA: 'contrastLevelAAA',
  AA: 'contrastLevelAA',
  'AA-large': 'contrastLevelAALarge',
  fail: 'contrastLevelFail',
};

const DEFAULT_NEW_VALUE: Record<TokenCategory, string> = {
  color: '#3b82f6',
  spacing: '20px',
  radius: '12px',
  typography: '18px',
  shadow: '0 2px 6px rgba(15, 23, 42, 0.1)',
};

function badgeStyle(tone: 'ok' | 'warn' | 'fail' | 'neutral'): CSSProperties {
  const map: Record<typeof tone, { bg: string; fg: string; border: string }> = {
    ok: { bg: 'rgba(16, 185, 129, 0.14)', fg: '#047857', border: 'rgba(16, 185, 129, 0.4)' },
    warn: { bg: 'rgba(245, 158, 11, 0.16)', fg: '#92400e', border: 'rgba(245, 158, 11, 0.45)' },
    fail: { bg: 'rgba(220, 38, 38, 0.14)', fg: '#b91c1c', border: 'rgba(220, 38, 38, 0.4)' },
    neutral: { bg: 'rgba(100, 116, 139, 0.12)', fg: '#334155', border: 'rgba(100, 116, 139, 0.35)' },
  };
  const colors = map[tone];
  return {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    paddingBlock: 2,
    paddingInline: 8,
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 600,
    background: colors.bg,
    color: colors.fg,
    border: `1px solid ${colors.border}`,
    whiteSpace: 'nowrap',
  };
}

function contrastTone(level: ContrastLevel): 'ok' | 'warn' | 'fail' {
  if (level === 'AAA' || level === 'AA') return 'ok';
  if (level === 'AA-large') return 'warn';
  return 'fail';
}

function normalizePickerHex(raw: string): string | null {
  const rgb = parseColorToRgb(raw);
  return rgb ? rgbToHex6(rgb) : null;
}

function formatRatio(lang: AppProps['lang'], ratio: number): string {
  return `${formatNumber(lang, ratio, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}:1`;
}

function CategoryIcon({ category }: { category: TokenCategory }) {
  if (category === 'color') return <IconPalette size={15} aria-hidden />;
  if (category === 'typography') return <IconTypography size={15} aria-hidden />;
  if (category === 'shadow') return <IconStack2 size={15} aria-hidden />;
  return <IconAdjustments size={15} aria-hidden />;
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const [activePreset, setActivePreset] = useState<PresetId>('editorial-minimal');
  const [tokens, setTokens] = useState<DesignToken[]>(() => createPreset('editorial-minimal'));
  const [activeCategory, setActiveCategory] = useState<TokenCategory>('color');
  const [exportFormat, setExportFormat] = useState<ExportFormat>('css');
  const [previewMode, setPreviewMode] = useState<ThemeMode>('light');
  const [options, setOptions] = useState<ExportOptions>(DEFAULT_EXPORT_OPTIONS);
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<ImportErrorCode | null>(null);
  const [importStatus, setImportStatus] = useState<{ count: number; skipped: number } | null>(null);
  const [editorAlert, setEditorAlert] = useState<string | null>(null);
  const nextIdRef = useRef(1);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const summary = useMemo(() => summarizeTokens(tokens), [tokens]);
  const visibleTokens = useMemo(
    () => tokens.filter((t) => t.category === activeCategory),
    [tokens, activeCategory],
  );
  const duplicateKeys = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of tokens) {
      const k = tokenKey(t.category, t.name);
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    const dups = new Set<string>();
    for (const [k, c] of counts.entries()) {
      if (c > 1) dups.add(k);
    }
    return dups;
  }, [tokens]);

  const exportedCode = useMemo(
    () => exportTokens(tokens, exportFormat, options),
    [tokens, exportFormat, options],
  );
  const formatMeta = getFormatMeta(exportFormat);
  const lineCount = useMemo(
    () => (exportedCode ? exportedCode.split('\n').length : 0),
    [exportedCode],
  );

  const previewTokens = useMemo(
    () => getPreviewTokens(tokens, previewMode, options),
    [tokens, previewMode, options],
  );
  const contrastAudit = useMemo(
    () => auditContrastPairs(tokens, previewMode),
    [tokens, previewMode],
  );

  const maxCategoryCount = useMemo(
    () => Math.max(1, ...TOKEN_CATEGORIES.map((c) => summary.byCategory[c])),
    [summary],
  );

  const handleSelectPreset = (id: PresetId) => {
    setActivePreset(id);
    setTokens(createPreset(id));
    setEditorAlert(null);
    setImportStatus(null);
    setImportError(null);
  };

  const handleUpdateToken = (
    id: string,
    patch: Partial<Pick<DesignToken, 'name' | 'value' | 'darkValue' | 'description'>>,
  ) => {
    setTokens((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    setEditorAlert(null);
  };

  const handleAddToken = () => {
    if (tokens.length >= BOUNDS.maxTokens) {
      setEditorAlert(ui.tokenLimitError);
      return;
    }
    const seq = nextIdRef.current++;
    const baseName = `custom.${seq}`;
    const newToken: DesignToken = {
      id: `custom-${Date.now()}-${seq}`,
      category: activeCategory,
      name: baseName,
      value: DEFAULT_NEW_VALUE[activeCategory],
      ...(activeCategory === 'color' ? { darkValue: '#93c5fd' } : {}),
      description: '',
    };
    setTokens((prev) => [...prev, newToken]);
    setEditorAlert(null);
  };

  const handleDuplicateToken = (source: DesignToken) => {
    if (tokens.length >= BOUNDS.maxTokens) {
      setEditorAlert(ui.tokenLimitError);
      return;
    }
    const seq = nextIdRef.current++;
    const copy: DesignToken = {
      ...source,
      id: `dup-${Date.now()}-${seq}`,
      name: `${source.name}-${seq}`.slice(0, BOUNDS.maxNameLength),
    };
    setTokens((prev) => {
      const idx = prev.findIndex((t) => t.id === source.id);
      if (idx === -1) return [...prev, copy];
      return [...prev.slice(0, idx + 1), copy, ...prev.slice(idx + 1)];
    });
    setEditorAlert(null);
  };

  const handleDeleteToken = (id: string) => {
    setTokens((prev) => prev.filter((t) => t.id !== id));
    setEditorAlert(null);
  };

  const handleApplyImport = () => {
    const result = importTokensFromJson(importText);
    if (!result.ok) {
      setImportError(result.error);
      setImportStatus(null);
      return;
    }
    setTokens(result.tokens);
    setImportError(null);
    setImportStatus({ count: result.count, skipped: result.skipped });
    setShowImport(false);
    setEditorAlert(null);
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > BOUNDS.maxImportBytes) {
      setImportError('too-large');
      setImportStatus(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setImportText(content);
      setImportError(null);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const hasHealthIssues = summary.cycleCount > 0 || summary.missingRefCount > 0;
  const chartHeight = 40 + TOKEN_CATEGORIES.length * 36;
  const chartBarMaxWidth = 240;

  return (
    <div className="stack" dir={dir}>
      {/* Preset & Import Toolbar */}
      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <span className="meta" style={{ fontWeight: 600 }}>
              {ui.presetsHeading}
            </span>
            {PRESET_IDS.map((id) => (
              <button
                key={id}
                type="button"
                className={activePreset === id ? 'btn primary' : 'btn'}
                aria-pressed={activePreset === id}
                onClick={() => handleSelectPreset(id)}
              >
                {ui[PRESET_LABEL_KEYS[id]]}
              </button>
            ))}
          </div>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn"
              aria-expanded={showImport}
              onClick={() => {
                setShowImport((v) => !v);
                setImportError(null);
              }}
            >
              <IconUpload size={16} aria-hidden />
              {ui.importButton}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => handleSelectPreset(activePreset)}
            >
              <IconRefresh size={16} aria-hidden />
              {ui.resetButton}
            </button>
          </div>
        </div>

        {showImport && (
          <div className="stack" style={{ paddingTop: 8, borderTop: '1px solid var(--line, #e2e8f0)' }}>
            <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <strong>{ui.importHeading}</strong>
              <label className="btn" style={{ cursor: 'pointer' }}>
                <IconUpload size={15} aria-hidden />
                {ui.uploadJsonLabel}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileUpload}
                  style={{ display: 'none' }}
                />
              </label>
            </div>
            <textarea
              rows={6}
              dir="ltr"
              value={importText}
              onChange={(e) => {
                setImportText(e.target.value);
                setImportError(null);
              }}
              placeholder={ui.importPlaceholder}
              style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 13 }}
            />
            {importError && (
              <div role="alert" style={badgeStyle('fail')}>
                <IconAlertTriangle size={14} aria-hidden />
                {ui[IMPORT_ERROR_KEYS[importError]]}
              </div>
            )}
            <div className="actions">
              <button type="button" className="btn primary" onClick={handleApplyImport}>
                {ui.importApply}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setShowImport(false);
                  setImportError(null);
                }}
              >
                <IconX size={15} aria-hidden />
                {ui.importCancel}
              </button>
            </div>
          </div>
        )}

        {importStatus && (
          <div role="status" className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <span style={badgeStyle('ok')}>
              <IconCircleCheck size={14} aria-hidden />
              {ui.importSuccess} {formatNumber(lang, importStatus.count)}
            </span>
            {importStatus.skipped > 0 && (
              <span className="meta">
                {ui.importSkipped} {formatNumber(lang, importStatus.skipped)}
              </span>
            )}
          </div>
        )}
      </section>

      {/* Summary KPIs + Token Breakdown Chart */}
      <div className="split">
        <section className="panel stack">
          <div className="pair" style={{ gap: 12 }}>
            <div className="stat">
              <span className="meta">{ui.statTotal}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatNumber(lang, summary.total)}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statAliases}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatNumber(lang, summary.aliasCount)}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statCoverage}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatPercent(lang, summary.aliasFraction)}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statHealth}</span>
              <span style={badgeStyle(hasHealthIssues ? 'fail' : 'ok')}>
                {hasHealthIssues ? (
                  <IconAlertTriangle size={14} aria-hidden />
                ) : (
                  <IconCircleCheck size={14} aria-hidden />
                )}
                {hasHealthIssues ? ui.healthIssues : ui.healthOk}
              </span>
            </div>
          </div>
          {hasHealthIssues && (
            <div role="alert" className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              {summary.cycleCount > 0 && (
                <span style={badgeStyle('fail')}>
                  {ui.cycleWarning}: {formatNumber(lang, summary.cycleCount)}
                </span>
              )}
              {summary.missingRefCount > 0 && (
                <span style={badgeStyle('warn')}>
                  {ui.missingRefWarning}: {formatNumber(lang, summary.missingRefCount)}
                </span>
              )}
            </div>
          )}
          <p className="meta" style={{ margin: 0 }}>
            {ui.privacyNote}
          </p>
        </section>

        <section className="panel stack">
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <strong>{ui.chartHeading}</strong>
            <div className="row" style={{ gap: 12, fontSize: 12 }}>
              <span className="row" style={{ gap: 5, alignItems: 'center' }}>
                <span
                  aria-hidden
                  style={{ width: 10, height: 10, borderRadius: 3, background: '#2563eb', display: 'inline-block' }}
                />
                {ui.chartLegendDirect}
              </span>
              <span className="row" style={{ gap: 5, alignItems: 'center' }}>
                <span
                  aria-hidden
                  style={{ width: 10, height: 10, borderRadius: 3, background: '#10b981', display: 'inline-block' }}
                />
                {ui.chartLegendAlias}
              </span>
            </div>
          </div>
          <svg
            role="img"
            aria-label={ui.chartAriaLabel}
            viewBox={`0 0 420 ${chartHeight}`}
            width="100%"
            style={{ display: 'block', maxHeight: 240 }}
          >
            {TOKEN_CATEGORIES.map((cat, idx) => {
              const total = summary.byCategory[cat];
              const aliases = summary.aliasByCategory[cat];
              const direct = Math.max(0, total - aliases);
              const directW = (direct / maxCategoryCount) * chartBarMaxWidth;
              const aliasW = (aliases / maxCategoryCount) * chartBarMaxWidth;
              const y = 16 + idx * 36;
              return (
                <g key={cat}>
                  <text
                    x={4}
                    y={y + 16}
                    fontSize={12}
                    fill="currentColor"
                    style={{ opacity: 0.85 }}
                  >
                    {ui[CATEGORY_LABEL_KEYS[cat]]}
                  </text>
                  <rect
                    x={116}
                    y={y + 3}
                    width={chartBarMaxWidth}
                    height={18}
                    rx={5}
                    fill="currentColor"
                    fillOpacity={0.08}
                  />
                  {directW > 0 && (
                    <rect x={116} y={y + 3} width={directW} height={18} rx={5} fill="#2563eb" />
                  )}
                  {aliasW > 0 && (
                    <rect
                      x={116 + directW}
                      y={y + 3}
                      width={aliasW}
                      height={18}
                      rx={5}
                      fill="#10b981"
                    />
                  )}
                  <text
                    x={368}
                    y={y + 16}
                    fontSize={12}
                    fontWeight={600}
                    fill="currentColor"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {formatNumber(lang, total)}
                  </text>
                </g>
              );
            })}
          </svg>
        </section>
      </div>

      {/* Token Editor */}
      <section className="panel stack">
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <IconPalette size={17} aria-hidden />
            {ui.editorHeading}
          </strong>
          <button type="button" className="btn primary" onClick={handleAddToken}>
            <IconPlus size={16} aria-hidden />
            {ui.addToken}
          </button>
        </div>

        <div className="row" role="tablist" style={{ flexWrap: 'wrap', gap: 6 }}>
          {TOKEN_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={activeCategory === cat}
              className={activeCategory === cat ? 'btn primary' : 'btn'}
              onClick={() => setActiveCategory(cat)}
            >
              <CategoryIcon category={cat} />
              {ui[CATEGORY_LABEL_KEYS[cat]]} ({formatNumber(lang, summary.byCategory[cat])})
            </button>
          ))}
        </div>

        {editorAlert && (
          <div role="alert" style={badgeStyle('fail')}>
            <IconAlertTriangle size={14} aria-hidden />
            {editorAlert}
          </div>
        )}

        {visibleTokens.length === 0 ? (
          <p className="meta">{ui.emptyCategory}</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colName}</th>
                  <th>{ui.colValue}</th>
                  {activeCategory === 'color' && <th>{ui.colDark}</th>}
                  <th>{ui.colResolved}</th>
                  <th>{ui.colDescription}</th>
                  <th>{ui.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {visibleTokens.map((token) => {
                  const resLight = resolveTokenValue(token, tokens, 'light');
                  const resDark =
                    activeCategory === 'color' ? resolveTokenValue(token, tokens, 'dark') : null;
                  const lightHex =
                    activeCategory === 'color' ? normalizePickerHex(resLight.value) : null;
                  const darkHex =
                    activeCategory === 'color' && resDark ? normalizePickerHex(resDark.value) : null;
                  const isDup = duplicateKeys.has(tokenKey(token.category, token.name));

                  return (
                    <tr key={token.id}>
                      <td style={{ minWidth: 145 }}>
                        <input
                          type="text"
                          dir="ltr"
                          aria-label={ui.colName}
                          value={token.name}
                          placeholder={ui.newTokenNamePlaceholder}
                          onChange={(e) =>
                            handleUpdateToken(token.id, {
                              name: sanitizeTokenName(e.target.value),
                            })
                          }
                          style={{
                            width: '100%',
                            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                            fontSize: 13,
                          }}
                        />
                        {isDup && (
                          <div style={{ marginTop: 4 }}>
                            <span role="alert" style={badgeStyle('warn')}>
                              {ui.duplicateNameWarning}
                            </span>
                          </div>
                        )}
                      </td>
                      <td style={{ minWidth: 170 }}>
                        <div className="row" style={{ gap: 6, alignItems: 'center' }}>
                          {activeCategory === 'color' && lightHex && (
                            <input
                              type="color"
                              aria-label={ui.colValue}
                              value={lightHex}
                              onChange={(e) =>
                                handleUpdateToken(token.id, { value: e.target.value })
                              }
                              style={{ width: 32, height: 32, padding: 2, borderRadius: 6, flexShrink: 0 }}
                            />
                          )}
                          <input
                            type="text"
                            dir="ltr"
                            aria-label={ui.colValue}
                            value={token.value}
                            onChange={(e) =>
                              handleUpdateToken(token.id, { value: e.target.value })
                            }
                            style={{
                              width: '100%',
                              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                              fontSize: 13,
                            }}
                          />
                        </div>
                      </td>
                      {activeCategory === 'color' && (
                        <td style={{ minWidth: 170 }}>
                          <div className="row" style={{ gap: 6, alignItems: 'center' }}>
                            {darkHex && (
                              <input
                                type="color"
                                aria-label={ui.colDark}
                                value={darkHex}
                                onChange={(e) =>
                                  handleUpdateToken(token.id, { darkValue: e.target.value })
                                }
                                style={{ width: 32, height: 32, padding: 2, borderRadius: 6, flexShrink: 0 }}
                              />
                            )}
                            <input
                              type="text"
                              dir="ltr"
                              aria-label={ui.colDark}
                              value={token.darkValue ?? ''}
                              placeholder={ui.newTokenDarkPlaceholder}
                              onChange={(e) =>
                                handleUpdateToken(token.id, {
                                  darkValue: e.target.value,
                                })
                              }
                              style={{
                                width: '100%',
                                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                                fontSize: 13,
                              }}
                            />
                          </div>
                        </td>
                      )}
                      <td style={{ minWidth: 140 }}>
                        <div className="row" style={{ gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                          {activeCategory === 'color' && lightHex && (
                            <span
                              aria-hidden
                              style={{
                                width: 16,
                                height: 16,
                                borderRadius: 4,
                                background: lightHex,
                                border: '1px solid rgba(15, 23, 42, 0.2)',
                                display: 'inline-block',
                              }}
                            />
                          )}
                          <code dir="ltr" style={{ fontSize: 12 }}>
                            {resLight.value}
                          </code>
                          {resLight.error === 'cycle' && (
                            <span role="alert" style={badgeStyle('fail')}>
                              {ui.errorCycleShort}
                            </span>
                          )}
                          {resLight.error === 'missing' && (
                            <span role="alert" style={badgeStyle('warn')}>
                              {ui.errorMissingShort}
                            </span>
                          )}
                          {!resLight.error && resLight.isAlias && (
                            <span style={badgeStyle('ok')}>{ui.aliasBadge}</span>
                          )}
                        </div>
                      </td>
                      <td style={{ minWidth: 150 }}>
                        <input
                          type="text"
                          aria-label={ui.colDescription}
                          value={token.description ?? ''}
                          placeholder={ui.newTokenDescPlaceholder}
                          onChange={(e) =>
                            handleUpdateToken(token.id, { description: e.target.value })
                          }
                          style={{ width: '100%', fontSize: 13 }}
                        />
                      </td>
                      <td>
                        <div className="row" style={{ gap: 4 }}>
                          <button
                            type="button"
                            className="btn"
                            title={ui.duplicateToken}
                            aria-label={ui.duplicateToken}
                            onClick={() => handleDuplicateToken(token)}
                          >
                            <IconCopy size={14} aria-hidden />
                          </button>
                          <button
                            type="button"
                            className="btn"
                            title={ui.deleteToken}
                            aria-label={ui.deleteToken}
                            onClick={() => handleDeleteToken(token.id)}
                          >
                            <IconTrash size={14} aria-hidden />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Export Options + Code Output */}
      <div className="split">
        <section className="panel stack">
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <IconAdjustments size={17} aria-hidden />
            {ui.optionsHeading}
          </strong>

          <div className="pair" style={{ gap: 12 }}>
            <label className="stack" style={{ gap: 4 }}>
              <span className="meta">{ui.prefixLabel}</span>
              <input
                type="text"
                dir="ltr"
                value={options.prefix}
                placeholder={ui.prefixPlaceholder}
                maxLength={BOUNDS.maxPrefixLength}
                onChange={(e) => setOptions((o) => ({ ...o, prefix: e.target.value }))}
              />
            </label>

            <label className="stack" style={{ gap: 4 }}>
              <span className="meta">{ui.namingCaseLabel}</span>
              <select
                value={options.namingCase}
                onChange={(e) =>
                  setOptions((o) => ({ ...o, namingCase: e.target.value as NamingCase }))
                }
              >
                {NAMING_CASES.map((nc) => (
                  <option key={nc} value={nc}>
                    {ui[CASE_LABEL_KEYS[nc]]}
                  </option>
                ))}
              </select>
            </label>

            <div className="stack" style={{ gap: 4 }}>
              <span className="meta">{ui.unitLabel}</span>
              <div className="row" style={{ gap: 6 }}>
                {(['px', 'rem'] as DimensionUnit[]).map((u) => (
                  <button
                    key={u}
                    type="button"
                    className={options.unit === u ? 'btn primary' : 'btn'}
                    aria-pressed={options.unit === u}
                    onClick={() => setOptions((o) => ({ ...o, unit: u }))}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>

            <label className="stack" style={{ gap: 4 }}>
              <span className="meta">{ui.baseFontLabel}</span>
              <input
                type="number"
                min={BOUNDS.minBaseFontSize}
                max={BOUNDS.maxBaseFontSize}
                value={options.baseFontSize}
                onChange={(e) =>
                  setOptions((o) => ({
                    ...o,
                    baseFontSize: clampBaseFontSize(Number(e.target.value)),
                  }))
                }
              />
            </label>
          </div>

          <label className="row" style={{ gap: 8, alignItems: 'center', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={options.resolveAliases}
              onChange={(e) =>
                setOptions((o) => ({ ...o, resolveAliases: e.target.checked }))
              }
            />
            <span>{ui.resolveAliasesLabel}</span>
          </label>
        </section>

        <section className="panel stack">
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <IconCode size={17} aria-hidden />
              {ui.exportHeading}
            </strong>
            <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {formatNumber(lang, lineCount)} {ui.lineCountLabel}
            </span>
          </div>

          <div className="row" role="tablist" style={{ flexWrap: 'wrap', gap: 6 }}>
            {EXPORT_FORMATS.map((fmt) => (
              <button
                key={fmt}
                type="button"
                role="tab"
                aria-selected={exportFormat === fmt}
                className={exportFormat === fmt ? 'btn primary' : 'btn'}
                onClick={() => setExportFormat(fmt)}
              >
                {ui[FORMAT_LABEL_KEYS[fmt]]}
              </button>
            ))}
          </div>

          <pre
            className="output"
            dir="ltr"
            aria-label={ui.outputAriaLabel}
            style={{
              maxHeight: 340,
              overflow: 'auto',
              margin: 0,
              fontSize: 12.5,
              lineHeight: 1.5,
            }}
          >
            <code dir="ltr">{exportedCode}</code>
          </pre>

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <Copy text={exportedCode} common={common} />
            <Download
              common={common}
              text={exportedCode}
              name={`${activePreset}.${formatMeta.ext}`}
              type={formatMeta.mime}
            />
          </div>
        </section>
      </div>

      {/* Live Component Preview + WCAG Contrast Audit */}
      <div className="split">
        <section className="panel stack">
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <IconEye size={17} aria-hidden />
              {ui.previewHeading}
            </strong>
            <div className="row" style={{ gap: 6 }}>
              <button
                type="button"
                className={previewMode === 'light' ? 'btn primary' : 'btn'}
                aria-pressed={previewMode === 'light'}
                onClick={() => setPreviewMode('light')}
              >
                <IconSun size={15} aria-hidden />
                {ui.modeLight}
              </button>
              <button
                type="button"
                className={previewMode === 'dark' ? 'btn primary' : 'btn'}
                aria-pressed={previewMode === 'dark'}
                onClick={() => setPreviewMode('dark')}
              >
                <IconMoon size={15} aria-hidden />
                {ui.modeDark}
              </button>
            </div>
          </div>

          <div
            style={{
              background: previewTokens.bg,
              color: previewTokens.text,
              padding: previewTokens.space4,
              borderRadius: previewTokens.radiusLg,
              border: `1px solid ${previewTokens.border}`,
              display: 'flex',
              flexDirection: 'column',
              gap: previewTokens.space3,
            }}
          >
            <div
              style={{
                background: previewTokens.surface,
                border: `1px solid ${previewTokens.border}`,
                borderRadius: previewTokens.radiusMd,
                padding: previewTokens.space4,
                boxShadow: previewTokens.shadowMd,
                display: 'flex',
                flexDirection: 'column',
                gap: previewTokens.space3,
              }}
            >
              <span
                style={{
                  alignSelf: 'flex-start',
                  background: previewTokens.primary,
                  color: previewTokens.onPrimary,
                  borderRadius: previewTokens.radiusFull,
                  padding: `${previewTokens.space2} ${previewTokens.space3}`,
                  fontSize: previewTokens.fontXs,
                  fontWeight: 600,
                  lineHeight: 1,
                }}
              >
                {ui.previewBadge}
              </span>

              <div style={{ display: 'flex', flexDirection: 'column', gap: previewTokens.space2 }}>
                <strong style={{ fontSize: previewTokens.fontLg, color: previewTokens.text }}>
                  {ui.previewCardTitle}
                </strong>
                <p
                  style={{
                    margin: 0,
                    fontSize: previewTokens.fontSm,
                    color: previewTokens.textMuted,
                    lineHeight: 1.5,
                  }}
                >
                  {ui.previewCardBody}
                </p>
              </div>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span style={{ fontSize: previewTokens.fontXs, fontWeight: 600, color: previewTokens.text }}>
                  {ui.previewInputLabel}
                </span>
                <input
                  type="text"
                  readOnly
                  value={ui.previewInputPlaceholder}
                  style={{
                    background: previewTokens.bg,
                    color: previewTokens.text,
                    border: `1px solid ${previewTokens.border}`,
                    borderRadius: previewTokens.radiusSm,
                    padding: `${previewTokens.space2} ${previewTokens.space3}`,
                    fontSize: previewTokens.fontBase,
                  }}
                />
              </label>

              <div className="row" style={{ gap: previewTokens.space2, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  style={{
                    background: previewTokens.primary,
                    color: previewTokens.onPrimary,
                    border: 'none',
                    borderRadius: previewTokens.radiusMd,
                    padding: `${previewTokens.space2} ${previewTokens.space4}`,
                    fontSize: previewTokens.fontSm,
                    fontWeight: 600,
                    boxShadow: previewTokens.shadowSm,
                    cursor: 'pointer',
                  }}
                >
                  {ui.previewBtnPrimary}
                </button>
                <button
                  type="button"
                  style={{
                    background: 'transparent',
                    color: previewTokens.text,
                    border: `1px solid ${previewTokens.border}`,
                    borderRadius: previewTokens.radiusMd,
                    padding: `${previewTokens.space2} ${previewTokens.space4}`,
                    fontSize: previewTokens.fontSm,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {ui.previewBtnSecondary}
                </button>
              </div>

              <div
                style={{
                  border: `1px solid ${previewTokens.success}`,
                  borderRadius: previewTokens.radiusSm,
                  padding: `${previewTokens.space2} ${previewTokens.space3}`,
                  fontSize: previewTokens.fontXs,
                  color: previewTokens.success,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <IconCircleCheck size={14} aria-hidden />
                {ui.previewAlertSuccess}
              </div>

              <div
                style={{
                  border: `1px solid ${previewTokens.danger}`,
                  borderRadius: previewTokens.radiusSm,
                  padding: `${previewTokens.space2} ${previewTokens.space3}`,
                  fontSize: previewTokens.fontXs,
                  color: previewTokens.danger,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <IconAlertTriangle size={14} aria-hidden />
                {ui.previewAlertDanger}
              </div>
            </div>
          </div>
        </section>

        <section className="panel stack">
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <IconContrast size={17} aria-hidden />
            {ui.contrastHeading} ({previewMode === 'light' ? ui.modeLight : ui.modeDark})
          </strong>

          {contrastAudit.length === 0 ? (
            <p className="meta">{ui.contrastEmpty}</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.contrastPair}</th>
                    <th>{ui.contrastRatio}</th>
                    <th>{ui.contrastLevel}</th>
                  </tr>
                </thead>
                <tbody>
                  {contrastAudit.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                          <span
                            aria-hidden
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              width: 28,
                              height: 22,
                              borderRadius: 5,
                              background: item.bgHex,
                              color: item.fgHex,
                              border: '1px solid rgba(15, 23, 42, 0.2)',
                              fontSize: 11,
                              fontWeight: 700,
                            }}
                          >
                            Aa
                          </span>
                          <code dir="ltr" style={{ fontSize: 12 }}>
                            {item.fgName} / {item.bgName}
                          </code>
                        </div>
                      </td>
                      <td style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>
                        {formatRatio(lang, item.ratio)}
                      </td>
                      <td>
                        <span style={badgeStyle(contrastTone(item.level))}>
                          {ui[CONTRAST_LEVEL_KEYS[item.level]]}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
