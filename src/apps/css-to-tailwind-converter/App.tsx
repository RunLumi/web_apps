import { useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconCode,
  IconPalette,
  IconRefresh,
  IconSparkles,
  IconTable,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_OPTIONS,
  MAX_REM_BASE,
  MIN_REM_BASE,
  PRESETS,
  SUPPORTED_PROPERTY_COUNT,
  convertCssToTailwind,
  formatReport,
  type AuditEntry,
  type ColorMatchMode,
  type MatchStatus,
  type OutputFormat,
  type PresetId,
  type TailwindVersion,
  type ValidationErrorCode,
} from './converter';

type StatusFilter = 'all' | MatchStatus;

function presetLabel(ui: Record<string, string>, id: PresetId): string {
  switch (id) {
    case 'saas-card':
      return ui.presetSaasCard;
    case 'responsive-navbar':
      return ui.presetNavbar;
    case 'primary-button':
      return ui.presetButton;
    case 'form-input-group':
      return ui.presetInput;
  }
}

function errorLabel(ui: Record<string, string>, code: ValidationErrorCode): string {
  switch (code) {
    case 'empty':
      return ui.errEmpty;
    case 'too_large':
      return ui.errTooLarge;
    case 'too_many_declarations':
      return ui.errTooManyDeclarations;
    case 'invalid_rem_base':
      return ui.errInvalidRemBase;
    case 'no_declarations':
      return ui.errNoDeclarations;
  }
}

function statusLabel(ui: Record<string, string>, status: MatchStatus): string {
  switch (status) {
    case 'exact':
      return ui.statusExact;
    case 'nearest':
      return ui.statusNearest;
    case 'arbitrary':
      return ui.statusArbitrary;
    case 'unmapped':
      return ui.statusUnmapped;
  }
}

function noteLabel(ui: Record<string, string>, code: AuditEntry['noteCode']): string {
  switch (code) {
    case 'shorthand_expanded':
      return ui.noteShorthand;
    case 'nearest_palette':
      return ui.noteNearest;
    case 'arbitrary_value':
      return ui.noteArbitrary;
    case 'logical_mapped':
      return ui.noteLogical;
    case 'unsupported_rule':
      return ui.noteUnsupportedRule;
    case 'unknown_property':
      return ui.noteUnknownProperty;
    case 'unsupported_value':
      return ui.noteUnsupportedValue;
    case 'v4_syntax':
      return ui.noteV4Syntax;
    case 'custom_property':
      return ui.noteCustomProperty;
    default:
      return '';
  }
}

function statusBadgeStyle(status: MatchStatus): { color: string; borderColor: string; background: string } {
  switch (status) {
    case 'exact':
      return {
        color: '#047857',
        borderColor: 'rgba(16, 185, 129, 0.35)',
        background: 'rgba(16, 185, 129, 0.1)',
      };
    case 'nearest':
      return {
        color: '#1d4ed8',
        borderColor: 'rgba(59, 130, 246, 0.35)',
        background: 'rgba(59, 130, 246, 0.1)',
      };
    case 'arbitrary':
      return {
        color: '#b45309',
        borderColor: 'rgba(245, 158, 11, 0.35)',
        background: 'rgba(245, 158, 11, 0.1)',
      };
    case 'unmapped':
      return {
        color: '#b91c1c',
        borderColor: 'rgba(239, 68, 68, 0.35)',
        background: 'rgba(239, 68, 68, 0.1)',
      };
  }
}

function formatCount(lang: AppProps['lang'], n: number): string {
  return formatNumber(lang, n, { maximumFractionDigits: 0 });
}

function formatDeltaE(lang: AppProps['lang'], deltaE: number): string {
  return formatNumber(lang, deltaE, { minimumFractionDigits: 0, maximumFractionDigits: 1 });
}

export default function App({ lang, ui, common }: AppProps) {
  const [cssInput, setCssInput] = useState<string>(PRESETS[0].css);
  const [activePreset, setActivePreset] = useState<PresetId | null>('saas-card');
  const [version, setVersion] = useState<TailwindVersion>(DEFAULT_OPTIONS.version);
  const [prefix, setPrefix] = useState<string>(DEFAULT_OPTIONS.prefix);
  const [remBaseInput, setRemBaseInput] = useState<string>(String(DEFAULT_OPTIONS.remBase));
  const [logicalProperties, setLogicalProperties] = useState<boolean>(DEFAULT_OPTIONS.logicalProperties);
  const [colorMode, setColorMode] = useState<ColorMatchMode>(DEFAULT_OPTIONS.colorMode);
  const [sortClasses, setSortClasses] = useState<boolean>(DEFAULT_OPTIONS.sortClasses);
  const [outputFormat, setOutputFormat] = useState<OutputFormat>(DEFAULT_OPTIONS.outputFormat);
  const [filter, setFilter] = useState<StatusFilter>('all');

  const remBase = Number(remBaseInput);

  const outcome = useMemo(
    () =>
      convertCssToTailwind(cssInput, {
        version,
        prefix,
        remBase,
        logicalProperties,
        colorMode,
        sortClasses,
        outputFormat,
      }),
    [cssInput, version, prefix, remBase, logicalProperties, colorMode, sortClasses, outputFormat],
  );

  const filteredAudit = useMemo(() => {
    if (!outcome.ok) return [];
    if (filter === 'all') return outcome.audit;
    return outcome.audit.filter((row) => row.status === filter);
  }, [outcome, filter]);

  const reportText = useMemo(() => {
    if (!outcome.ok) return '';
    return formatReport(outcome, {
      title: ui.reportTitle,
      coverage: ui.reportCoverage,
      classes: ui.reportClasses,
      audit: ui.reportAudit,
      status: ui.reportStatus,
      declaration: ui.reportDeclaration,
      output: ui.reportOutput,
      deltaE: ui.reportDeltaE,
    });
  }, [outcome, ui]);

  const applyPreset = (id: PresetId) => {
    const found = PRESETS.find((p) => p.id === id);
    if (!found) return;
    setCssInput(found.css);
    setActivePreset(id);
    setFilter('all');
  };

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <IconSparkles size={18} aria-hidden />
                {ui.presetsHeading}
              </strong>
              <span className="meta">
                {formatCount(lang, SUPPORTED_PROPERTY_COUNT)} {ui.supportedPropsLabel}
              </span>
            </div>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={`btn${activePreset === preset.id ? ' primary' : ''}`}
                  onClick={() => applyPreset(preset.id)}
                >
                  {presetLabel(ui, preset.id)}
                </button>
              ))}
            </div>
          </section>

          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <IconCode size={18} aria-hidden />
                {ui.inputHeading}
              </strong>
              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  onClick={() => applyPreset('saas-card')}
                >
                  <IconRefresh size={16} aria-hidden />
                  {ui.resetBtn}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setCssInput('');
                    setActivePreset(null);
                  }}
                >
                  <IconTrash size={16} aria-hidden />
                  {ui.clearBtn}
                </button>
              </div>
            </div>

            <label className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">{ui.inputLabel}</span>
              <textarea
                dir="ltr"
                rows={12}
                value={cssInput}
                placeholder={ui.inputPlaceholder}
                spellCheck={false}
                style={{
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                  fontSize: '0.88rem',
                  lineHeight: 1.5,
                  width: '100%',
                  boxSizing: 'border-box',
                }}
                onChange={(e) => {
                  setCssInput(e.target.value);
                  setActivePreset(null);
                }}
              />
            </label>

            {!outcome.ok && (
              <div
                role="alert"
                className="panel"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  borderColor: 'rgba(239, 68, 68, 0.4)',
                  background: 'rgba(239, 68, 68, 0.08)',
                  color: '#b91c1c',
                  padding: '0.75rem',
                }}
              >
                <IconAlertTriangle size={18} aria-hidden />
                <span>{errorLabel(ui, outcome.errorCode)}</span>
              </div>
            )}
          </section>

          <section className="panel stack">
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconAdjustments size={18} aria-hidden />
              {ui.optionsHeading}
            </strong>

            <div className="pair">
              <label className="stack" style={{ gap: '0.25rem' }}>
                <span className="meta">{ui.versionLabel}</span>
                <select
                  value={version}
                  onChange={(e) => setVersion(e.target.value as TailwindVersion)}
                >
                  <option value="v4">{ui.versionV4}</option>
                  <option value="v3">{ui.versionV3}</option>
                </select>
              </label>

              <label className="stack" style={{ gap: '0.25rem' }}>
                <span className="meta">{ui.outputFormatLabel}</span>
                <select
                  value={outputFormat}
                  onChange={(e) => setOutputFormat(e.target.value as OutputFormat)}
                >
                  <option value="classes">{ui.formatClasses}</option>
                  <option value="html">{ui.formatHtml}</option>
                  <option value="jsx">{ui.formatJsx}</option>
                </select>
              </label>
            </div>

            <div className="pair">
              <label className="stack" style={{ gap: '0.25rem' }}>
                <span className="meta">{ui.colorModeLabel}</span>
                <select
                  value={colorMode}
                  onChange={(e) => setColorMode(e.target.value as ColorMatchMode)}
                >
                  <option value="nearest">{ui.colorNearest}</option>
                  <option value="arbitrary">{ui.colorArbitrary}</option>
                </select>
              </label>

              <label className="stack" style={{ gap: '0.25rem' }}>
                <span className="meta">{ui.prefixLabel}</span>
                <input
                  type="text"
                  dir="ltr"
                  value={prefix}
                  placeholder={ui.prefixPlaceholder}
                  onChange={(e) => setPrefix(e.target.value)}
                />
              </label>
            </div>

            <div className="pair">
              <label className="stack" style={{ gap: '0.25rem' }}>
                <span className="meta">{ui.remBaseLabel}</span>
                <input
                  type="number"
                  min={MIN_REM_BASE}
                  max={MAX_REM_BASE}
                  step={1}
                  value={remBaseInput}
                  onChange={(e) => setRemBaseInput(e.target.value)}
                />
              </label>
              <div />
            </div>

            <div className="stack" style={{ gap: '0.45rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={logicalProperties}
                  onChange={(e) => setLogicalProperties(e.target.checked)}
                />
                <span>{ui.logicalLabel}</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={sortClasses}
                  onChange={(e) => setSortClasses(e.target.checked)}
                />
                <span>{ui.sortLabel}</span>
              </label>
            </div>
          </section>
        </div>

        <div className="stack">
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <IconPalette size={18} aria-hidden />
                {ui.outputHeading}
              </strong>
              {outcome.ok && (
                <span className="meta">
                  {formatCount(lang, outcome.stats.uniqueClasses)} {ui.statsUnique}
                </span>
              )}
            </div>

            <div className="pair">
              <div className="stat">
                <span className="meta">{ui.statsCoverage}</span>
                <strong>{outcome.ok ? formatPercent(lang, outcome.stats.coverage) : '—'}</strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.statsExact}</span>
                <strong>{outcome.ok ? formatCount(lang, outcome.stats.exact) : '—'}</strong>
              </div>
            </div>
            <div className="pair">
              <div className="stat">
                <span className="meta">{ui.statsFallback}</span>
                <strong>
                  {outcome.ok
                    ? formatCount(lang, outcome.stats.nearest + outcome.stats.arbitrary)
                    : '—'}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.statsUnmapped}</span>
                <strong>{outcome.ok ? formatCount(lang, outcome.stats.unmapped) : '—'}</strong>
              </div>
            </div>

            <code
              className="output"
              dir="ltr"
              style={{
                display: 'block',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                minHeight: '4.5rem',
                padding: '0.85rem',
              }}
            >
              {outcome.ok ? outcome.formattedOutput : ''}
            </code>

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <Copy text={outcome.ok ? outcome.rawOutput : ''} common={common}>
                {ui.copyClasses}
              </Copy>
              <Copy text={outcome.ok ? outcome.jsxOutput : ''} common={common}>
                {ui.copyJsx}
              </Copy>
              <Copy text={outcome.ok ? outcome.htmlOutput : ''} common={common}>
                {ui.copyHtml}
              </Copy>
              <Download
                common={common}
                text={reportText}
                name="tailwind-conversion-report.md"
                type="text/markdown"
              />
            </div>
          </section>

          {outcome.ok && outcome.rules.length > 1 && (
            <section className="panel stack">
              <strong>{ui.rulesHeading}</strong>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colSelector}</th>
                      <th>{ui.colClasses}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {outcome.rules.map((rule, idx) => (
                      <tr key={`${rule.selector}-${idx}`}>
                        <td>
                          <code dir="ltr">{rule.selector === 'inline' ? ui.inlineSelector : rule.selector}</code>
                        </td>
                        <td>
                          <code dir="ltr" style={{ wordBreak: 'break-word' }}>
                            {rule.formatted}
                          </code>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      </div>

      {outcome.ok && (
        <section className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconTable size={18} aria-hidden />
              {ui.auditHeading}
            </strong>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {(
                [
                  ['all', ui.filterAll, outcome.stats.total],
                  ['exact', ui.filterExact, outcome.stats.exact],
                  ['nearest', ui.filterNearest, outcome.stats.nearest],
                  ['arbitrary', ui.filterArbitrary, outcome.stats.arbitrary],
                  ['unmapped', ui.filterUnmapped, outcome.stats.unmapped],
                ] as const
              ).map(([key, label, count]) => (
                <button
                  key={key}
                  type="button"
                  className={`btn${filter === key ? ' primary' : ''}`}
                  onClick={() => setFilter(key)}
                >
                  {label} ({formatCount(lang, count)})
                </button>
              ))}
            </div>
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colIndex}</th>
                  <th>{ui.colDeclaration}</th>
                  <th>{ui.colOutput}</th>
                  <th>{ui.colStatus}</th>
                  <th>{ui.colDetails}</th>
                </tr>
              </thead>
              <tbody>
                {filteredAudit.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="meta">
                      {ui.emptyFilterMsg}
                    </td>
                  </tr>
                ) : (
                  filteredAudit.map((row) => {
                    const badge = statusBadgeStyle(row.status);
                    const note = noteLabel(ui, row.noteCode);
                    return (
                      <tr key={row.id}>
                        <td>{formatCount(lang, row.id)}</td>
                        <td>
                          <div className="stack" style={{ gap: '0.15rem' }}>
                            <code dir="ltr" style={{ wordBreak: 'break-word' }}>
                              {row.property}: {row.value}
                              {row.important ? ` ${ui.importantFlag}` : ''}
                            </code>
                            {row.variants.length > 0 && (
                              <span className="meta" dir="ltr">
                                {row.variants.join(':')}
                              </span>
                            )}
                          </div>
                        </td>
                        <td>
                          {row.classes.length > 0 ? (
                            <code dir="ltr" style={{ wordBreak: 'break-word' }}>
                              {row.classes.join(' ')}
                            </code>
                          ) : (
                            <span className="meta">—</span>
                          )}
                        </td>
                        <td>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.25rem',
                              padding: '0.15rem 0.5rem',
                              borderRadius: '999px',
                              border: `1px solid ${badge.borderColor}`,
                              background: badge.background,
                              color: badge.color,
                              fontSize: '0.8rem',
                              fontWeight: 600,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {row.status === 'exact' && <IconCheck size={14} aria-hidden />}
                            {statusLabel(ui, row.status)}
                          </span>
                        </td>
                        <td>
                          <div className="stack" style={{ gap: '0.2rem' }}>
                            {row.color && (
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem',
                                  fontSize: '0.82rem',
                                  flexWrap: 'wrap',
                                }}
                              >
                                <span
                                  aria-hidden="true"
                                  style={{
                                    width: '0.8rem',
                                    height: '0.8rem',
                                    borderRadius: '3px',
                                    backgroundColor: row.color.inputHex,
                                    border: '1px solid rgba(128,128,128,0.4)',
                                    display: 'inline-block',
                                  }}
                                />
                                <code dir="ltr">{row.color.inputHex}</code>
                                {row.color.deltaE > 0 && (
                                  <>
                                    <span
                                      aria-hidden="true"
                                      style={{
                                        width: '0.8rem',
                                        height: '0.8rem',
                                        borderRadius: '3px',
                                        backgroundColor: row.color.matchedHex,
                                        border: '1px solid rgba(128,128,128,0.4)',
                                        display: 'inline-block',
                                      }}
                                    />
                                    <span dir="ltr">
                                      {row.color.matchedName} ({ui.deltaELabel} {formatDeltaE(lang, row.color.deltaE)})
                                    </span>
                                  </>
                                )}
                              </span>
                            )}
                            {note && <span className="meta">{note}</span>}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
