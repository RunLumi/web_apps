import { useId, useState, type CSSProperties } from 'react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps, LocaleId } from '../../lib/model';
import {
  computeCross,
  describeCellPhenotype,
  formatCrossSummary,
  formatRatioAnnouncement,
  resolvePhenotypeNames,
  type CrossErrorCode,
  type CrossMode,
  type DominanceMode,
} from './punnett';

type Preset = {
  id: string;
  mode: CrossMode;
  p1: string;
  p2: string;
  dominance: DominanceMode;
};

const MONO_PRESETS: readonly Preset[] = [
  { id: 'Aa-Aa', mode: 'monohybrid', p1: 'Aa', p2: 'Aa', dominance: 'complete' },
  { id: 'AA-aa', mode: 'monohybrid', p1: 'AA', p2: 'aa', dominance: 'complete' },
  { id: 'Aa-aa', mode: 'monohybrid', p1: 'Aa', p2: 'aa', dominance: 'complete' },
];

const DI_PRESETS: readonly Preset[] = [
  { id: 'AaBb-AaBb', mode: 'dihybrid', p1: 'AaBb', p2: 'AaBb', dominance: 'complete' },
  { id: 'AaBb-aabb', mode: 'dihybrid', p1: 'AaBb', p2: 'aabb', dominance: 'complete' },
];

const SHADE_STYLES: readonly CSSProperties[] = [
  {
    backgroundColor: 'color-mix(in srgb, var(--blue) 16%, var(--white))',
    color: 'var(--ink)',
  },
  {
    backgroundColor: 'color-mix(in srgb, var(--green) 15%, var(--white))',
    color: 'var(--ink)',
  },
  {
    backgroundColor: 'color-mix(in srgb, var(--risk) 12%, var(--white))',
    color: 'var(--ink)',
  },
  {
    backgroundColor: 'color-mix(in srgb, var(--slate) 14%, var(--white))',
    color: 'var(--ink)',
  },
];

const SWATCH_BASE: CSSProperties = {
  display: 'inline-block',
  width: '0.85rem',
  height: '0.85rem',
  borderRadius: '0.2rem',
  border: '1px solid var(--border)',
  verticalAlign: 'middle',
  flexShrink: 0,
};

const SR_ONLY: CSSProperties = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  margin: '-1px',
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
};

function formatExactPercent(lang: LocaleId, fraction: number): string {
  const pct = fraction * 100;
  if (Math.abs(pct - Math.round(pct)) < 1e-9) {
    return formatPercent(lang, fraction);
  }
  return formatNumber(lang, fraction, {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  });
}

function getErrorMessage(
  code: CrossErrorCode,
  mode: CrossMode,
  ui: Record<string, string>,
): string {
  switch (code) {
    case 'empty_input':
      return ui.errorEmptyInput;
    case 'letter_mismatch':
      return ui.errorLetterMismatch;
    case 'duplicate_gene':
      return ui.errorDuplicateGene;
    default:
      return mode === 'monohybrid' ? ui.errorInvalidMono : ui.errorInvalidDi;
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const errorId = useId();
  const gametesId = useId();
  const [mode, setMode] = useState<CrossMode>('monohybrid');
  const [dominance, setDominance] = useState<DominanceMode>('complete');
  const [parent1, setParent1] = useState('Aa');
  const [parent2, setParent2] = useState('Aa');

  const [dom1Label, setDom1Label] = useState('');
  const [rec1Label, setRec1Label] = useState('');
  const [intLabel, setIntLabel] = useState('');
  const [dom2Label, setDom2Label] = useState('');
  const [rec2Label, setRec2Label] = useState('');

  const handleModeChange = (nextMode: CrossMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    if (nextMode === 'monohybrid') {
      setParent1('Aa');
      setParent2('Aa');
    } else {
      setParent1('AaBb');
      setParent2('AaBb');
      setDominance('complete');
    }
  };

  const applyPreset = (preset: Preset) => {
    setMode(preset.mode);
    setParent1(preset.p1);
    setParent2(preset.p2);
    setDominance(preset.dominance);
  };

  const swapParents = () => {
    setParent1(parent2);
    setParent2(parent1);
  };

  const outcome = computeCross(parent1, parent2, mode, dominance);
  const presets = mode === 'monohybrid' ? MONO_PRESETS : DI_PRESETS;

  const phenotypeNames = resolvePhenotypeNames(
    { dom1: dom1Label, rec1: rec1Label, intermediate: intLabel, dom2: dom2Label, rec2: rec2Label },
    {
      dom1: mode === 'dihybrid' ? ui.traitPlaceholderDom1 : ui.phenoDominant,
      rec1: mode === 'dihybrid' ? ui.traitPlaceholderRec1 : ui.phenoRecessive,
      intermediate: ui.phenoIntermediate,
      dom2: ui.traitPlaceholderDom2,
      rec2: ui.traitPlaceholderRec2,
    },
  );

  const summaryText = outcome.ok
    ? formatCrossSummary(outcome, {
        title: ui.summaryTitle,
        crossLabel: ui.crossLabel,
        dominanceLabel: ui.dominanceLabel,
        dominanceNames: { complete: ui.dominanceComplete, incomplete: ui.dominanceIncomplete },
        genotypeRatioLabel: ui.genotypeRatioLabel,
        phenotypeRatioLabel: ui.phenotypeRatioLabel,
        genotypesHeading: ui.genotypesHeading,
        phenotypesHeading: ui.phenotypesHeading,
        phenotypeNames,
        formatPercent: (fraction) => formatExactPercent(lang, fraction),
      })
    : '';

  return (
    <div className="split">
      <div className="stack">
        <div className="actions" role="group" aria-label={ui.modeLabel}>
          <button
            type="button"
            className="btn"
            aria-pressed={mode === 'monohybrid'}
            onClick={() => handleModeChange('monohybrid')}
          >
            {ui.modeMonohybrid}
          </button>
          <button
            type="button"
            className="btn"
            aria-pressed={mode === 'dihybrid'}
            onClick={() => handleModeChange('dihybrid')}
          >
            {ui.modeDihybrid}
          </button>
        </div>

        <div className="stack">
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions">
            {presets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="btn"
                dir="ltr"
                onClick={() => applyPreset(preset)}
              >
                {`${preset.p1} × ${preset.p2}`}
              </button>
            ))}
          </div>
        </div>

        <div className="stack">
          <h2>{ui.parentsHeading}</h2>
          <div className="pair">
            <label>
              {ui.parent1Label}
              <input
                type="text"
                dir="ltr"
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                maxLength={mode === 'monohybrid' ? 4 : 8}
                value={parent1}
                placeholder={
                  mode === 'monohybrid'
                    ? ui.parent1MonoPlaceholder
                    : ui.parent1DiPlaceholder
                }
                aria-invalid={!outcome.ok && outcome.field !== 'parent2'}
                aria-describedby={!outcome.ok && outcome.field !== 'parent2' ? errorId : undefined}
                onChange={(e) => setParent1(e.target.value)}
              />
            </label>
            <label>
              {ui.parent2Label}
              <input
                type="text"
                dir="ltr"
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                maxLength={mode === 'monohybrid' ? 4 : 8}
                value={parent2}
                placeholder={
                  mode === 'monohybrid'
                    ? ui.parent2MonoPlaceholder
                    : ui.parent2DiPlaceholder
                }
                aria-invalid={!outcome.ok && outcome.field !== 'parent1'}
                aria-describedby={!outcome.ok && outcome.field !== 'parent1' ? errorId : undefined}
                onChange={(e) => setParent2(e.target.value)}
              />
            </label>
          </div>
          <div className="actions">
            <button type="button" className="btn" onClick={swapParents}>
              {ui.swapParents}
            </button>
          </div>
        </div>

        {mode === 'monohybrid' && (
          <div className="stack">
            <span className="meta">{ui.dominanceLabel}</span>
            <div className="actions" role="group" aria-label={ui.dominanceLabel}>
              <button
                type="button"
                className="btn"
                aria-pressed={dominance === 'complete'}
                onClick={() => setDominance('complete')}
              >
                {ui.dominanceComplete}
              </button>
              <button
                type="button"
                className="btn"
                aria-pressed={dominance === 'incomplete'}
                onClick={() => setDominance('incomplete')}
              >
                {ui.dominanceIncomplete}
              </button>
            </div>
          </div>
        )}

        <div className="stack">
          <h3>{ui.traitLabelsHeading}</h3>
          <div className="pair">
            <label>
              {ui.gene1DominantLabel}
              <input
                type="text"
                maxLength={40}
                value={dom1Label}
                placeholder={
                  mode === 'monohybrid'
                    ? ui.traitPlaceholderDom
                    : ui.traitPlaceholderDom1
                }
                onChange={(e) => setDom1Label(e.target.value)}
              />
            </label>
            <label>
              {ui.gene1RecessiveLabel}
              <input
                type="text"
                maxLength={40}
                value={rec1Label}
                placeholder={
                  mode === 'monohybrid'
                    ? ui.traitPlaceholderRec
                    : ui.traitPlaceholderRec1
                }
                onChange={(e) => setRec1Label(e.target.value)}
              />
            </label>
          </div>

          {mode === 'monohybrid' && dominance === 'incomplete' && (
            <label>
              {ui.gene1IntermediateLabel}
              <input
                type="text"
                maxLength={40}
                value={intLabel}
                placeholder={ui.traitPlaceholderInt}
                onChange={(e) => setIntLabel(e.target.value)}
              />
            </label>
          )}

          {mode === 'dihybrid' && (
            <div className="pair">
              <label>
                {ui.gene2DominantLabel}
                <input
                  type="text"
                  maxLength={40}
                  value={dom2Label}
                  placeholder={ui.traitPlaceholderDom2}
                  onChange={(e) => setDom2Label(e.target.value)}
                />
              </label>
              <label>
                {ui.gene2RecessiveLabel}
                <input
                  type="text"
                  maxLength={40}
                  value={rec2Label}
                  placeholder={ui.traitPlaceholderRec2}
                  onChange={(e) => setRec2Label(e.target.value)}
                />
              </label>
            </div>
          )}
        </div>
      </div>

      <div className="stack panel">
        <h2>{ui.resultHeading}</h2>
        <p role="status" style={SR_ONLY}>
          {formatRatioAnnouncement(outcome, {
            genotypeRatioLabel: ui.genotypeRatioLabel,
            phenotypeRatioLabel: ui.phenotypeRatioLabel,
          })}
        </p>
        {!outcome.ok ? (
          <p role="alert" id={errorId}>
            {getErrorMessage(outcome.code, mode, ui)}
          </p>
        ) : (
          <div className="stack">
            <div className="pair">
              <div>
                <p className="meta">{ui.phenotypeRatioLabel}</p>
                <span className="stat" dir="ltr">
                  {outcome.phenotypeRatio}
                </span>
              </div>
              <div>
                <p className="meta">{ui.genotypeRatioLabel}</p>
                <span className="stat" dir="ltr">
                  {outcome.genotypeRatio}
                </span>
              </div>
            </div>

            <p className="meta">
              {ui.crossLabel}:{' '}
              <code className="output" dir="ltr">
                {`${outcome.parent1.canonical} × ${outcome.parent2.canonical}`}
              </code>{' '}
              · {ui.totalOffspringLabel}:{' '}
              <strong dir="ltr">{formatNumber(lang, outcome.totalCells)}</strong>
            </p>

            <div className="stack">
              <h3>{ui.punnettHeading}</h3>
              <p className="meta" id={gametesId}>
                {ui.gametesCaption}
              </p>
              <div className="table-scroll">
                <table
                  aria-label={ui.punnettHeading}
                  aria-describedby={gametesId}
                  dir="ltr"
                  style={{
                    borderCollapse: 'collapse',
                    textAlign: 'center',
                    width: '100%',
                  }}
                >
                  <thead>
                    <tr>
                      <th
                        scope="col"
                        style={{
                          border: '1px solid var(--border)',
                          padding: '0.5rem',
                          textAlign: 'center',
                        }}
                      >
                        {ui.cornerHeader}
                      </th>
                      {outcome.parent2Gametes.map((gamete, colIdx) => (
                        <th
                          key={colIdx}
                          scope="col"
                          style={{
                            border: '1px solid var(--border)',
                            padding: '0.5rem',
                            textAlign: 'center',
                            fontFamily: 'var(--mono)',
                          }}
                        >
                          {gamete}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {outcome.grid.map((row, rowIdx) => (
                      <tr key={rowIdx}>
                        <th
                          scope="row"
                          style={{
                            border: '1px solid var(--border)',
                            padding: '0.5rem',
                            textAlign: 'center',
                            fontFamily: 'var(--mono)',
                          }}
                        >
                          {outcome.parent1Gametes[rowIdx]}
                        </th>
                        {row.map((cell) => (
                          <td
                            key={`${cell.row}-${cell.col}`}
                            style={{
                              ...SHADE_STYLES[cell.shadeClass % SHADE_STYLES.length],
                              border: '1px solid var(--border)',
                              padding: mode === 'monohybrid' ? '0.75rem' : '0.5rem',
                              textAlign: 'center',
                              fontFamily: 'var(--mono)',
                              fontWeight: 600,
                              position: 'relative',
                            }}
                          >
                            {cell.genotype}
                            <span style={SR_ONLY}>{describeCellPhenotype(cell, phenotypeNames)}</span>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="stack">
              <h3>{ui.genotypesHeading}</h3>
              <div className="table-scroll">
                <table aria-label={ui.genotypesHeading}>
                  <thead>
                    <tr>
                      <th scope="col">{ui.colGenotype}</th>
                      <th scope="col">{ui.colCount}</th>
                      <th scope="col">{ui.colShare}</th>
                      <th scope="col">{ui.colRatio}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {outcome.genotypes.map((entry) => (
                      <tr key={entry.genotype}>
                        <th scope="row">
                          <span
                            className="row"
                            style={{ justifyContent: 'flex-start', gap: '0.5rem' }}
                          >
                            <span
                              aria-hidden="true"
                              style={{
                                ...SWATCH_BASE,
                                ...SHADE_STYLES[entry.shadeClass % SHADE_STYLES.length],
                              }}
                            />
                            <code className="output" dir="ltr">
                              {entry.genotype}
                            </code>
                          </span>
                        </th>
                        <td dir="ltr">
                          {`${formatNumber(lang, entry.count)}/${formatNumber(lang, outcome.totalCells)}`}
                        </td>
                        <td dir="ltr">{formatExactPercent(lang, entry.fraction)}</td>
                        <td dir="ltr">{formatNumber(lang, entry.simplifiedCount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="stack">
              <h3>{ui.phenotypesHeading}</h3>
              <div className="table-scroll">
                <table aria-label={ui.phenotypesHeading}>
                  <thead>
                    <tr>
                      <th scope="col">{ui.colPhenotype}</th>
                      <th scope="col">{ui.colCount}</th>
                      <th scope="col">{ui.colShare}</th>
                      <th scope="col">{ui.colRatio}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {outcome.phenotypes.map((entry) => (
                      <tr key={entry.key}>
                        <th scope="row">
                          <span
                            className="row"
                            style={{ justifyContent: 'flex-start', gap: '0.5rem' }}
                          >
                            <span
                              aria-hidden="true"
                              style={{
                                ...SWATCH_BASE,
                                ...SHADE_STYLES[entry.shadeClass % SHADE_STYLES.length],
                              }}
                            />
                            <span>
                              {phenotypeNames[entry.key]}{' '}
                              <code className="output" dir="ltr">
                                {entry.code}
                              </code>
                            </span>
                          </span>
                        </th>
                        <td dir="ltr">
                          {`${formatNumber(lang, entry.count)}/${formatNumber(lang, outcome.totalCells)}`}
                        </td>
                        <td dir="ltr">{formatExactPercent(lang, entry.fraction)}</td>
                        <td dir="ltr">{formatNumber(lang, entry.simplifiedCount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="actions">
              <Copy common={common} text={summaryText} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
