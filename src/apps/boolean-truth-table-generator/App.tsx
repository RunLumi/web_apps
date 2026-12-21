import { useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  IconAlertTriangle,
  IconCheck,
  IconCode,
  IconDownload,
  IconInfoCircle,
  IconRefresh,
  IconSparkles,
  IconTable,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  MAX_EXPRESSION_LENGTH,
  MAX_PAREN_DEPTH,
  analyzeExpression,
  buildEquivalenceTableData,
  buildSingleTableData,
  checkEquivalence,
  exportToCsv,
  exportToLatex,
  exportToMarkdown,
  formatBoolValue,
  type BooleanErrorCode,
  type Classification,
  type DisplayFormat,
  type KMapData,
} from './boolean';

type Mode = 'single' | 'equivalence';
type ExportFormat = 'csv' | 'markdown' | 'latex';
type PresetKey =
  | 'presetDeMorgan'
  | 'presetXorExpansion'
  | 'presetImplication'
  | 'presetMajority'
  | 'presetFullAdderCarry'
  | 'presetTautology';

type PresetConfig = {
  id: string;
  labelKey: PresetKey;
  mode: Mode;
  exprA: string;
  exprB?: string;
};

const PRESETS: readonly PresetConfig[] = [
  {
    id: 'demorgan',
    labelKey: 'presetDeMorgan',
    mode: 'equivalence',
    exprA: '!(A & B)',
    exprB: '!A | !B',
  },
  {
    id: 'xor-expansion',
    labelKey: 'presetXorExpansion',
    mode: 'equivalence',
    exprA: 'A ^ B',
    exprB: '(A & !B) | (!A & B)',
  },
  {
    id: 'implication',
    labelKey: 'presetImplication',
    mode: 'equivalence',
    exprA: 'A -> B',
    exprB: '!A | B',
  },
  {
    id: 'majority',
    labelKey: 'presetMajority',
    mode: 'single',
    exprA: '(A & B) | (B & C) | (A & C)',
  },
  {
    id: 'full-adder-carry',
    labelKey: 'presetFullAdderCarry',
    mode: 'single',
    exprA: '(A & B) | (Cin & (A ^ B))',
  },
  {
    id: 'tautology',
    labelKey: 'presetTautology',
    mode: 'single',
    exprA: '((A -> B) & (B -> C)) -> (A -> C)',
  },
];

const KEYPAD_TOKENS: readonly string[] = [
  '¬',
  '∧',
  '∨',
  '⊕',
  'NAND',
  'NOR',
  'XNOR',
  '→',
  '↔',
  '(',
  ')',
  '0',
  '1',
];

const GROUP_COLORS: readonly string[] = [
  '#2563eb',
  '#16a34a',
  '#ea580c',
  '#9333ea',
  '#dc2626',
  '#0891b2',
  '#ca8a04',
  '#db2777',
];

const DISPLAY_FORMATS: ReadonlyArray<{ value: DisplayFormat; labelKey: string }> = [
  { value: 'tf', labelKey: 'formatTF' },
  { value: '10', labelKey: 'format10' },
  { value: 'check', labelKey: 'formatCheck' },
];

const EXPORT_FORMATS: ReadonlyArray<{ value: ExportFormat; labelKey: string }> = [
  { value: 'csv', labelKey: 'exportCsv' },
  { value: 'markdown', labelKey: 'exportMarkdown' },
  { value: 'latex', labelKey: 'exportLatex' },
];

function formatPercentage(lang: AppProps['lang'], ratio: number): string {
  try {
    return new Intl.NumberFormat(lang, {
      style: 'percent',
      maximumFractionDigits: 1,
    }).format(ratio);
  } catch {
    return `${(ratio * 100).toFixed(1)}%`;
  }
}

function formatBooleanError(
  ui: Record<string, string>,
  code: BooleanErrorCode,
  detail?: string,
): string {
  switch (code) {
    case 'empty':
      return ui.errorEmpty;
    case 'tooLong':
      return ui.errorTooLong.replace('{max}', detail ?? String(MAX_EXPRESSION_LENGTH));
    case 'unexpectedChar':
      return ui.errorUnexpectedChar.replace('{detail}', detail ?? '');
    case 'unexpectedToken':
      return ui.errorUnexpectedToken.replace('{detail}', detail ?? '');
    case 'unbalancedParen':
      return ui.errorUnbalancedParen.replace('{detail}', detail ?? '');
    case 'missingOperand':
      return ui.errorMissingOperand;
    case 'tooManyVariables':
      return ui.errorTooManyVariables.replace('{detail}', detail ?? '');
    case 'maxDepth':
      return ui.errorMaxDepth.replace('{max}', detail ?? String(MAX_PAREN_DEPTH));
    default:
      return ui.errorMissingOperand;
  }
}

function classificationLabel(ui: Record<string, string>, cls: Classification): string {
  if (cls === 'tautology') return ui.classTautology;
  if (cls === 'contradiction') return ui.classContradiction;
  return ui.classContingency;
}

function classificationBadgeStyle(cls: Classification): CSSProperties {
  const color =
    cls === 'tautology' ? '#16a34a' : cls === 'contradiction' ? '#dc2626' : '#2563eb';
  return {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
    padding: '0.25rem 0.65rem',
    borderRadius: '999px',
    fontWeight: 700,
    fontSize: '0.85rem',
    border: `1px solid ${color}`,
    color,
    background: `color-mix(in srgb, ${color} 12%, transparent)`,
  };
}

function downloadBlob(content: string, filename: string, mimeType: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type: `${mimeType};charset=utf-8` }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

const monoWrapStyle: CSSProperties = {
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  fontSize: '0.84rem',
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-word',
  overflowWrap: 'anywhere',
  maxHeight: '14rem',
  overflowY: 'auto',
};

const exportPreviewStyle: CSSProperties = {
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  fontSize: '0.8rem',
  whiteSpace: 'pre',
  overflowX: 'auto',
  maxHeight: '16rem',
  overflowY: 'auto',
  margin: 0,
};

const keypadBtnStyle: CSSProperties = {
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  minWidth: '2.35rem',
  padding: '0.35rem 0.55rem',
  justifyContent: 'center',
  fontWeight: 600,
};

const cellCenterStyle: CSSProperties = {
  textAlign: 'center',
  fontVariantNumeric: 'tabular-nums',
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
};

function KarnaughMap({
  kmap,
  format,
  ui,
  essentialList,
}: {
  kmap: KMapData;
  format: DisplayFormat;
  ui: Record<string, string>;
  essentialList: boolean[];
}) {
  const [activeGroup, setActiveGroup] = useState<number | 'all'>('all');

  const activeGroups =
    activeGroup === 'all'
      ? kmap.groups
      : kmap.groups.filter((g) => g.id === activeGroup);

  const cellGroupColors = new Map<number, string[]>();
  for (const group of activeGroups) {
    const color = GROUP_COLORS[group.id % GROUP_COLORS.length];
    for (const m of group.minterms) {
      const existing = cellGroupColors.get(m);
      if (existing) existing.push(color);
      else cellGroupColors.set(m, [color]);
    }
  }

  return (
    <div className="panel stack">
      <div className="row">
        <h3>{ui.kmapHeading}</h3>
      </div>
      <p className="meta">{ui.kmapHint}</p>

      <div className="table-scroll">
        <table dir="ltr" style={{ tableLayout: 'fixed', minWidth: '18rem' }}>
          <thead>
            <tr>
              <th
                scope="col"
                style={{ ...cellCenterStyle, width: '4.5rem' }}
                aria-label={ui.kmapCornerAria
                  .replace('{row}', kmap.rowVarLabel)
                  .replace('{col}', kmap.colVarLabel)}
              >
                {kmap.rowVarLabel} \ {kmap.colVarLabel}
              </th>
              {kmap.colLabels.map((label) => (
                <th key={label} scope="col" style={cellCenterStyle}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {kmap.grid.map((rowCells, rIdx) => (
              <tr key={kmap.rowLabels[rIdx]}>
                <th scope="row" style={cellCenterStyle}>
                  {kmap.rowLabels[rIdx]}
                </th>
                {rowCells.map((cell) => {
                  const colors = cellGroupColors.get(cell.minterm) ?? [];
                  const primary = colors[0];
                  const valText = formatBoolValue(cell.value, format);
                  const style: CSSProperties = {
                    ...cellCenterStyle,
                    padding: '0.6rem 0.4rem',
                    fontWeight: cell.value ? 700 : 400,
                    background: primary
                      ? `color-mix(in srgb, ${primary} 16%, transparent)`
                      : undefined,
                    outline: primary ? `2px solid ${primary}` : undefined,
                    outlineOffset: '-2px',
                  };
                  return (
                    <td
                      key={cell.minterm}
                      style={style}
                      aria-label={ui.kmapCellAria
                        .replace('{index}', String(cell.minterm))
                        .replace('{assignment}', cell.assignment)
                        .replace('{value}', valText)}
                    >
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: '0.2rem',
                        }}
                      >
                        <span style={{ fontSize: '1.05rem' }}>{valText}</span>
                        <span className="meta" style={{ fontSize: '0.68rem', fontWeight: 400 }}>
                          m{cell.minterm}
                        </span>
                        {colors.length > 0 && (
                          <span
                            style={{
                              display: 'inline-flex',
                              gap: '0.2rem',
                              height: '0.4rem',
                              alignItems: 'center',
                            }}
                            aria-hidden="true"
                          >
                            {colors.slice(0, 4).map((c, ci) => (
                              <span
                                key={ci}
                                style={{
                                  width: '0.4rem',
                                  height: '0.4rem',
                                  borderRadius: '999px',
                                  background: c,
                                }}
                              />
                            ))}
                          </span>
                        )}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {kmap.groups.length === 0 ? (
        <p className="meta">{ui.kmapNoGroups}</p>
      ) : (
        <div className="actions">
          <button
            type="button"
            className={activeGroup === 'all' ? 'btn primary' : 'btn'}
            onClick={() => setActiveGroup('all')}
          >
            {ui.kmapAllGroups}
          </button>
          {kmap.groups.map((group, idx) => {
            const color = GROUP_COLORS[group.id % GROUP_COLORS.length];
            const isSelected = activeGroup === group.id;
            return (
              <button
                key={group.id}
                type="button"
                className={isSelected ? 'btn primary' : 'btn'}
                style={{
                  borderColor: color,
                  gap: '0.4rem',
                }}
                onClick={() => setActiveGroup(isSelected ? 'all' : group.id)}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: '0.55rem',
                    height: '0.55rem',
                    borderRadius: '999px',
                    background: color,
                    flexShrink: 0,
                  }}
                />
                <span dir="ltr">{group.term}</span>
                <span className="meta" style={{ fontSize: '0.72rem' }}>
                  ({ui.kmapGroupCount.replace('{count}', String(group.minterms.length))}
                  {essentialList[idx] ? `, ${ui.kmapEssentialTag}` : ''})
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<Mode>('single');
  const [exprA, setExprA] = useState('(A & B) | (!A & C)');
  const [exprB, setExprB] = useState('!A | !B');
  const [activeTarget, setActiveTarget] = useState<'a' | 'b'>('a');
  const [displayFormat, setDisplayFormat] = useState<DisplayFormat>('tf');
  const [showSubExpressions, setShowSubExpressions] = useState(true);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('csv');

  const inputARef = useRef<HTMLInputElement>(null);
  const inputBRef = useRef<HTMLInputElement>(null);

  const singleResult = useMemo(
    () => (mode === 'single' ? analyzeExpression(exprA) : null),
    [mode, exprA],
  );

  const equivResult = useMemo(
    () => (mode === 'equivalence' ? checkEquivalence(exprA, exprB) : null),
    [mode, exprA, exprB],
  );

  const insertToken = (token: string) => {
    const isB = mode === 'equivalence' && activeTarget === 'b';
    const ref = isB ? inputBRef.current : inputARef.current;
    const current = isB ? exprB : exprA;
    const setter = isB ? setExprB : setExprA;
    const needsSpaces = token === 'NAND' || token === 'NOR' || token === 'XNOR';
    const insertText = needsSpaces ? ` ${token} ` : token;

    if (ref && ref.selectionStart !== null && ref.selectionEnd !== null) {
      const start = ref.selectionStart;
      const end = ref.selectionEnd;
      const next = current.slice(0, start) + insertText + current.slice(end);
      setter(next);
      requestAnimationFrame(() => {
        ref.focus();
        const cursor = start + insertText.length;
        ref.setSelectionRange(cursor, cursor);
      });
    } else {
      setter(current + insertText);
    }
  };

  const applyPreset = (preset: PresetConfig) => {
    setMode(preset.mode);
    setExprA(preset.exprA);
    if (preset.exprB !== undefined) {
      setExprB(preset.exprB);
    }
    setActiveTarget('a');
  };

  const handleSwap = () => {
    const prevA = exprA;
    setExprA(exprB);
    setExprB(prevA);
  };

  const handleClear = () => {
    setExprA('');
    if (mode === 'equivalence') {
      setExprB('');
    }
  };

  const exportOutputs = useMemo(() => {
    if (mode === 'single' && singleResult?.ok) {
      const table = buildSingleTableData(singleResult.data, displayFormat, showSubExpressions);
      return {
        csv: exportToCsv(table),
        markdown: exportToMarkdown(table),
        latex: exportToLatex(table, singleResult.data.variables.length),
      };
    }
    if (mode === 'equivalence' && equivResult?.ok) {
      const table = buildEquivalenceTableData(equivResult.data, displayFormat, {
        exprA: ui.colExprA,
        exprB: ui.colExprB,
        status: ui.colStatus,
        match: ui.statusMatch,
        mismatch: ui.statusMismatch,
      });
      return {
        csv: exportToCsv(table),
        markdown: exportToMarkdown(table),
        latex: exportToLatex(table, equivResult.data.variables.length),
      };
    }
    return null;
  }, [
    mode,
    singleResult,
    equivResult,
    displayFormat,
    showSubExpressions,
    ui.colExprA,
    ui.colExprB,
    ui.colStatus,
    ui.statusMatch,
    ui.statusMismatch,
  ]);

  const activeExportText = exportOutputs ? exportOutputs[exportFormat] : '';
  const activeExportLabel =
    exportFormat === 'csv'
      ? ui.exportCsv
      : exportFormat === 'markdown'
        ? ui.exportMarkdown
        : ui.exportLatex;

  return (
    <div className="split">
      <div className="stack">
        <div className="panel stack">
          <div className="row">
            <h2>{ui.controlsHeading}</h2>
            <IconTable size={20} aria-hidden />
          </div>

          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta">{ui.modeLabel}</span>
            <div className="actions">
              <button
                type="button"
                className={mode === 'single' ? 'btn primary' : 'btn'}
                aria-pressed={mode === 'single'}
                onClick={() => {
                  setMode('single');
                  setActiveTarget('a');
                }}
              >
                {ui.modeSingle}
              </button>
              <button
                type="button"
                className={mode === 'equivalence' ? 'btn primary' : 'btn'}
                aria-pressed={mode === 'equivalence'}
                onClick={() => setMode('equivalence')}
              >
                {ui.modeEquivalence}
              </button>
            </div>
          </div>

          <label>
            {mode === 'equivalence' ? ui.expressionALabel : ui.expressionLabel}
            <input
              ref={inputARef}
              type="text"
              dir="ltr"
              autoComplete="off"
              spellCheck={false}
              maxLength={MAX_EXPRESSION_LENGTH}
              value={exprA}
              placeholder={
                mode === 'equivalence' ? ui.expressionAPlaceholder : ui.expressionPlaceholder
              }
              onFocus={() => setActiveTarget('a')}
              onChange={(e) => setExprA(e.target.value)}
            />
          </label>

          {mode === 'equivalence' && (
            <label>
              {ui.expressionBLabel}
              <input
                ref={inputBRef}
                type="text"
                dir="ltr"
                autoComplete="off"
                spellCheck={false}
                maxLength={MAX_EXPRESSION_LENGTH}
                value={exprB}
                placeholder={ui.expressionBPlaceholder}
                onFocus={() => setActiveTarget('b')}
                onChange={(e) => setExprB(e.target.value)}
              />
            </label>
          )}

          <div className="stack" style={{ gap: '0.35rem' }}>
            <div className="row">
              <span className="meta">{ui.keypadLabel}</span>
              {mode === 'equivalence' && (
                <div className="actions" style={{ gap: '0.3rem' }}>
                  <span className="meta">{ui.activeFieldLabel}:</span>
                  <button
                    type="button"
                    className={activeTarget === 'a' ? 'btn primary' : 'btn'}
                    style={{ padding: '0.2rem 0.5rem', fontSize: '0.78rem' }}
                    aria-pressed={activeTarget === 'a'}
                    onClick={() => setActiveTarget('a')}
                  >
                    {ui.targetA}
                  </button>
                  <button
                    type="button"
                    className={activeTarget === 'b' ? 'btn primary' : 'btn'}
                    style={{ padding: '0.2rem 0.5rem', fontSize: '0.78rem' }}
                    aria-pressed={activeTarget === 'b'}
                    onClick={() => setActiveTarget('b')}
                  >
                    {ui.targetB}
                  </button>
                </div>
              )}
            </div>
            <div className="actions" dir="ltr">
              {KEYPAD_TOKENS.map((tok) => (
                <button
                  key={tok}
                  type="button"
                  className="btn"
                  style={keypadBtnStyle}
                  onClick={() => insertToken(tok)}
                >
                  {tok}
                </button>
              ))}
            </div>
          </div>

          <div className="pair">
            <label>
              {ui.displayFormatLabel}
              <select
                value={displayFormat}
                onChange={(e) => setDisplayFormat(e.target.value as DisplayFormat)}
              >
                {DISPLAY_FORMATS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {ui[f.labelKey]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {mode === 'single' && (
            <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
              <input
                type="checkbox"
                checked={showSubExpressions}
                onChange={(e) => setShowSubExpressions(e.target.checked)}
              />
              <span>{ui.showSubExprLabel}</span>
            </label>
          )}

          <p className="meta">{ui.syntaxHint}</p>
          <p className="meta" dir="ltr">
            {ui.precedenceNote}
          </p>

          <div className="actions">
            {mode === 'equivalence' && (
              <button type="button" className="btn" onClick={handleSwap}>
                <IconRefresh size={16} aria-hidden />
                {ui.swapBtn}
              </button>
            )}
            <button type="button" className="btn" onClick={handleClear}>
              <IconTrash size={16} aria-hidden />
              {ui.clearBtn}
            </button>
          </div>
        </div>

        <div className="panel stack">
          <div className="row">
            <span className="meta">{ui.presetsLabel}</span>
            <IconSparkles size={16} aria-hidden />
          </div>
          <div className="actions">
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="btn"
                onClick={() => applyPreset(preset)}
              >
                {ui[preset.labelKey]}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="stack">
        {mode === 'single' && singleResult && !singleResult.ok && (
          <div className="panel stack">
            <p role="alert" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconAlertTriangle size={18} aria-hidden />
              <span>{formatBooleanError(ui, singleResult.error, singleResult.detail)}</span>
            </p>
          </div>
        )}

        {mode === 'equivalence' && equivResult && !equivResult.ok && (
          <div className="panel stack">
            <p role="alert" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconAlertTriangle size={18} aria-hidden />
              <span>{formatBooleanError(ui, equivResult.error, equivResult.detail)}</span>
            </p>
          </div>
        )}

        {mode === 'single' && singleResult?.ok && (
          <div className="stack" aria-live="polite">
            <div className="panel stack">
              <div className="row">
                <h2>{ui.analysisHeading}</h2>
                <span style={classificationBadgeStyle(singleResult.data.classification)}>
                  {singleResult.data.classification === 'tautology' ? (
                    <IconCheck size={16} aria-hidden />
                  ) : singleResult.data.classification === 'contradiction' ? (
                    <IconX size={16} aria-hidden />
                  ) : (
                    <IconInfoCircle size={16} aria-hidden />
                  )}
                  {classificationLabel(ui, singleResult.data.classification)}
                </span>
              </div>

              <div className="stack" style={{ gap: '0.25rem' }}>
                <span className="meta">{ui.parsedLabel}</span>
                <code className="output" dir="ltr" style={monoWrapStyle}>
                  {singleResult.data.canonical}
                </code>
              </div>

              {singleResult.data.variables.length === 0 && (
                <p className="meta">{ui.noVariablesNote}</p>
              )}

              <div className="pair">
                <div className="panel stack">
                  <span className="meta">{ui.statVariables}</span>
                  <span className="stat" dir="ltr">
                    {singleResult.data.variables.length}
                  </span>
                </div>
                <div className="panel stack">
                  <span className="meta">{ui.statRows}</span>
                  <span className="stat" dir="ltr">
                    {singleResult.data.rowCount}
                  </span>
                </div>
                <div className="panel stack">
                  <span className="meta">{ui.statTrueRows}</span>
                  <span className="stat" dir="ltr">
                    {singleResult.data.trueCount} / {singleResult.data.rowCount}
                  </span>
                </div>
                <div className="panel stack">
                  <span className="meta">{ui.statTrueShare}</span>
                  <span className="stat" dir="ltr">
                    {formatPercentage(
                      lang,
                      singleResult.data.trueCount / singleResult.data.rowCount,
                    )}
                  </span>
                </div>
              </div>

              <div className="pair">
                <div className="stack" style={{ gap: '0.2rem' }}>
                  <span className="meta">{ui.statMinterms}</span>
                  <code className="output" dir="ltr" style={monoWrapStyle}>
                    {singleResult.data.mintermNotation}
                  </code>
                </div>
                <div className="stack" style={{ gap: '0.2rem' }}>
                  <span className="meta">{ui.statMaxterms}</span>
                  <code className="output" dir="ltr" style={monoWrapStyle}>
                    {singleResult.data.maxtermNotation}
                  </code>
                </div>
              </div>
            </div>

            <div className="panel stack">
              <h3>{ui.formsHeading}</h3>

              <div className="stack" style={{ gap: '0.3rem' }}>
                <div className="row">
                  <span className="meta">{ui.minimizedSopLabel}</span>
                  <Copy common={common} text={singleResult.data.minimizedSop.expression}>
                    {ui.copyFormulaBtn}
                  </Copy>
                </div>
                <code className="output" dir="ltr" style={monoWrapStyle}>
                  {singleResult.data.minimizedSop.expression}
                </code>
                <span className="meta">
                  {ui.qmStats
                    .replace('{primes}', String(singleResult.data.minimizedSop.primeImplicantCount))
                    .replace('{essential}', String(singleResult.data.minimizedSop.essentialCount))
                    .replace('{literals}', String(singleResult.data.minimizedSop.literalCount))}
                </span>
              </div>

              <div className="stack" style={{ gap: '0.3rem' }}>
                <div className="row">
                  <span className="meta">{ui.canonicalDnfLabel}</span>
                  <Copy common={common} text={singleResult.data.canonicalDnf}>
                    {ui.copyFormulaBtn}
                  </Copy>
                </div>
                <code className="output" dir="ltr" style={monoWrapStyle}>
                  {singleResult.data.canonicalDnf}
                </code>
              </div>

              <div className="stack" style={{ gap: '0.3rem' }}>
                <div className="row">
                  <span className="meta">{ui.canonicalCnfLabel}</span>
                  <Copy common={common} text={singleResult.data.canonicalCnf}>
                    {ui.copyFormulaBtn}
                  </Copy>
                </div>
                <code className="output" dir="ltr" style={monoWrapStyle}>
                  {singleResult.data.canonicalCnf}
                </code>
              </div>
            </div>

            {singleResult.data.kmap ? (
              <KarnaughMap
                key={singleResult.data.canonical}
                kmap={singleResult.data.kmap}
                format={displayFormat}
                ui={ui}
                essentialList={singleResult.data.minimizedSop.terms.map((t) => t.isEssential)}
              />
            ) : (
              <div className="panel stack">
                <h3>{ui.kmapHeading}</h3>
                <p className="meta">
                  {ui.kmapUnavailable.replace(
                    '{count}',
                    String(singleResult.data.variables.length),
                  )}
                </p>
              </div>
            )}

            <div className="panel stack">
              <div className="row">
                <h3>{ui.tableHeading}</h3>
                {showSubExpressions && singleResult.data.subExpressions.length > 0 && (
                  <span className="meta">
                    {ui.subExprBadge.replace(
                      '{count}',
                      String(singleResult.data.subExpressions.length),
                    )}
                  </span>
                )}
              </div>
              <div className="table-scroll" style={{ maxHeight: '28rem', overflowY: 'auto' }}>
                <table dir="ltr">
                  <thead>
                    <tr>
                      <th scope="col" style={cellCenterStyle}>
                        {ui.rowIndexCol}
                      </th>
                      {singleResult.data.variables.map((v) => (
                        <th key={v} scope="col" style={cellCenterStyle}>
                          {v}
                        </th>
                      ))}
                      {showSubExpressions &&
                        singleResult.data.subExpressions.map((sub) => (
                          <th key={sub.id} scope="col" style={{ ...cellCenterStyle, opacity: 0.82 }}>
                            {sub.label}
                          </th>
                        ))}
                      <th scope="col" style={cellCenterStyle}>
                        {singleResult.data.canonical}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {singleResult.data.rows.map((row) => (
                      <tr key={row.index}>
                        <th scope="row" style={{ ...cellCenterStyle, opacity: 0.7 }}>
                          {row.index}
                        </th>
                        {row.inputs.map((val, idx) => (
                          <td key={idx} style={cellCenterStyle}>
                            {formatBoolValue(val, displayFormat)}
                          </td>
                        ))}
                        {showSubExpressions &&
                          row.subValues.map((val, idx) => (
                            <td key={idx} style={{ ...cellCenterStyle, opacity: 0.82 }}>
                              {formatBoolValue(val, displayFormat)}
                            </td>
                          ))}
                        <td
                          style={{
                            ...cellCenterStyle,
                            fontWeight: 700,
                            color: row.result ? '#16a34a' : '#dc2626',
                            background: row.result
                              ? 'color-mix(in srgb, #16a34a 9%, transparent)'
                              : 'color-mix(in srgb, #dc2626 7%, transparent)',
                          }}
                        >
                          {formatBoolValue(row.result, displayFormat)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {mode === 'equivalence' && equivResult?.ok && (
          <div className="stack" aria-live="polite">
            <div className="panel stack">
              <div className="row">
                <h2>{ui.equivHeading}</h2>
                <span
                  style={classificationBadgeStyle(
                    equivResult.data.equivalent ? 'tautology' : 'contradiction',
                  )}
                >
                  {equivResult.data.equivalent ? (
                    <IconCheck size={16} aria-hidden />
                  ) : (
                    <IconX size={16} aria-hidden />
                  )}
                  {equivResult.data.equivalent ? ui.equivBadgeTrue : ui.equivBadgeFalse}
                </span>
              </div>

              <p>
                {equivResult.data.equivalent
                  ? ui.equivSummaryTrue.replace('{total}', String(equivResult.data.rowCount))
                  : ui.equivSummaryFalse
                      .replace('{count}', String(equivResult.data.counterexamples.length))
                      .replace('{total}', String(equivResult.data.rowCount))}
              </p>

              <div className="pair">
                <div className="stack" style={{ gap: '0.2rem' }}>
                  <span className="meta">{ui.colExprA}</span>
                  <code className="output" dir="ltr" style={monoWrapStyle}>
                    {equivResult.data.canonicalA}
                  </code>
                </div>
                <div className="stack" style={{ gap: '0.2rem' }}>
                  <span className="meta">{ui.colExprB}</span>
                  <code className="output" dir="ltr" style={monoWrapStyle}>
                    {equivResult.data.canonicalB}
                  </code>
                </div>
              </div>

              <div className="stack" style={{ gap: '0.25rem' }}>
                <span className="meta">{ui.entailsLabel}</span>
                <div className="actions">
                  <span
                    style={classificationBadgeStyle(
                      equivResult.data.aEntailsB ? 'tautology' : 'contradiction',
                    )}
                  >
                    {equivResult.data.aEntailsB ? ui.aEntailsBTrue : ui.aEntailsBFalse}
                  </span>
                  <span
                    style={classificationBadgeStyle(
                      equivResult.data.bEntailsA ? 'tautology' : 'contradiction',
                    )}
                  >
                    {equivResult.data.bEntailsA ? ui.bEntailsATrue : ui.bEntailsAFalse}
                  </span>
                </div>
              </div>
            </div>

            {equivResult.data.counterexamples.length > 0 && (
              <div className="panel stack">
                <h3>{ui.counterexamplesHeading}</h3>
                <p className="meta">{ui.counterexamplesHint}</p>
                <div className="table-scroll">
                  <table dir="ltr">
                    <thead>
                      <tr>
                        <th scope="col" style={cellCenterStyle}>
                          {ui.rowIndexCol}
                        </th>
                        {equivResult.data.variables.map((v) => (
                          <th key={v} scope="col" style={cellCenterStyle}>
                            {v}
                          </th>
                        ))}
                        <th scope="col" style={cellCenterStyle}>
                          {ui.colExprA}
                        </th>
                        <th scope="col" style={cellCenterStyle}>
                          {ui.colExprB}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {equivResult.data.counterexamples.map((row) => (
                        <tr
                          key={row.index}
                          style={{ background: 'color-mix(in srgb, #dc2626 10%, transparent)' }}
                        >
                          <th scope="row" style={cellCenterStyle}>
                            {row.index}
                          </th>
                          {row.inputs.map((val, idx) => (
                            <td key={idx} style={cellCenterStyle}>
                              {formatBoolValue(val, displayFormat)}
                            </td>
                          ))}
                          <td style={{ ...cellCenterStyle, fontWeight: 700 }}>
                            {formatBoolValue(row.valueA, displayFormat)}
                          </td>
                          <td style={{ ...cellCenterStyle, fontWeight: 700 }}>
                            {formatBoolValue(row.valueB, displayFormat)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="panel stack">
              <h3>{ui.tableHeading}</h3>
              <div className="table-scroll" style={{ maxHeight: '28rem', overflowY: 'auto' }}>
                <table dir="ltr">
                  <thead>
                    <tr>
                      <th scope="col" style={cellCenterStyle}>
                        {ui.rowIndexCol}
                      </th>
                      {equivResult.data.variables.map((v) => (
                        <th key={v} scope="col" style={cellCenterStyle}>
                          {v}
                        </th>
                      ))}
                      <th scope="col" style={cellCenterStyle}>
                        {ui.colExprA}
                      </th>
                      <th scope="col" style={cellCenterStyle}>
                        {ui.colExprB}
                      </th>
                      <th scope="col" style={cellCenterStyle}>
                        {ui.colStatus}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {equivResult.data.rows.map((row) => (
                      <tr
                        key={row.index}
                        style={
                          row.matches
                            ? undefined
                            : { background: 'color-mix(in srgb, #dc2626 10%, transparent)' }
                        }
                      >
                        <th scope="row" style={{ ...cellCenterStyle, opacity: 0.7 }}>
                          {row.index}
                        </th>
                        {row.inputs.map((val, idx) => (
                          <td key={idx} style={cellCenterStyle}>
                            {formatBoolValue(val, displayFormat)}
                          </td>
                        ))}
                        <td style={cellCenterStyle}>
                          {formatBoolValue(row.valueA, displayFormat)}
                        </td>
                        <td style={cellCenterStyle}>
                          {formatBoolValue(row.valueB, displayFormat)}
                        </td>
                        <td
                          style={{
                            ...cellCenterStyle,
                            fontWeight: 700,
                            color: row.matches ? '#16a34a' : '#dc2626',
                          }}
                        >
                          {row.matches ? ui.statusMatch : ui.statusMismatch}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {exportOutputs && (
          <div className="panel stack">
            <div className="row">
              <h3>{ui.exportHeading}</h3>
              <IconCode size={18} aria-hidden />
            </div>

            <div className="actions">
              {EXPORT_FORMATS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  className={exportFormat === f.value ? 'btn primary' : 'btn'}
                  aria-pressed={exportFormat === f.value}
                  onClick={() => setExportFormat(f.value)}
                >
                  {ui[f.labelKey]}
                </button>
              ))}
            </div>

            <pre className="output" dir="ltr" style={exportPreviewStyle}>
              {activeExportText}
            </pre>

            <div className="actions">
              <Copy common={common} text={activeExportText}>
                {ui.copyExportBtn.replace('{format}', activeExportLabel)}
              </Copy>
              <button
                type="button"
                className="btn"
                onClick={() =>
                  downloadBlob(exportOutputs.csv, 'truth-table.csv', 'text/csv')
                }
              >
                <IconDownload size={16} aria-hidden />
                {ui.downloadCsvBtn}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() =>
                  downloadBlob(exportOutputs.markdown, 'truth-table.md', 'text/markdown')
                }
              >
                <IconDownload size={16} aria-hidden />
                {ui.downloadMdBtn}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() =>
                  downloadBlob(exportOutputs.latex, 'truth-table.tex', 'application/x-tex')
                }
              >
                <IconDownload size={16} aria-hidden />
                {ui.downloadTexBtn}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
