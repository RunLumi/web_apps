import { useId, useState } from 'react';
import { Copy } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  compute2DPlot,
  computeMatrixHeatmap,
  formatCoeffFactor,
  formatRationalFraction,
  getVariableNames,
  ratAbs,
  ratNeg,
  solveLinearSystem,
  type DeterminantBreakdown,
  type GaussianStep,
  type GeometricKind,
  type LinearSystemSolution,
  type Rational,
  type SolveError,
  type SolveMethod,
  type SystemSize,
} from './solver';

type Preset = {
  id: string;
  size: SystemSize;
  labelKey: string;
  matrix: string[][];
  rhs: string[];
};

const PRESETS: readonly Preset[] = [
  {
    id: '2-fraction',
    size: 2,
    labelKey: 'preset2Fraction',
    matrix: [
      ['2', '3'],
      ['1', '-2'],
    ],
    rhs: ['5', '1'],
  },
  {
    id: '2-unique',
    size: 2,
    labelKey: 'preset2Unique',
    matrix: [
      ['2', '3'],
      ['1', '-2'],
    ],
    rhs: ['13', '-4'],
  },
  {
    id: '2-frac-inputs',
    size: 2,
    labelKey: 'preset2FracInputs',
    matrix: [
      ['1/2', '1/3'],
      ['1', '-1/2'],
    ],
    rhs: ['1', '1/2'],
  },
  {
    id: '2-parallel',
    size: 2,
    labelKey: 'preset2Parallel',
    matrix: [
      ['2', '-1'],
      ['4', '-2'],
    ],
    rhs: ['3', '10'],
  },
  {
    id: '2-coincident',
    size: 2,
    labelKey: 'preset2Coincident',
    matrix: [
      ['1', '2'],
      ['2', '4'],
    ],
    rhs: ['4', '8'],
  },
  {
    id: '3-unique',
    size: 3,
    labelKey: 'preset3Unique',
    matrix: [
      ['2', '1', '-1'],
      ['-3', '-1', '2'],
      ['-2', '1', '2'],
    ],
    rhs: ['8', '-11', '-3'],
  },
  {
    id: '3-circuit',
    size: 3,
    labelKey: 'preset3Circuit',
    matrix: [
      ['1', '-1', '-1'],
      ['2', '4', '0'],
      ['0', '4', '-6'],
    ],
    rhs: ['0', '12', '0'],
  },
  {
    id: '3-infinite',
    size: 3,
    labelKey: 'preset3Infinite',
    matrix: [
      ['1', '1', '1'],
      ['2', '-1', '1'],
      ['3', '0', '2'],
    ],
    rhs: ['6', '3', '9'],
  },
  {
    id: '3-inconsistent',
    size: 3,
    labelKey: 'preset3Inconsistent',
    matrix: [
      ['1', '1', '1'],
      ['2', '2', '2'],
      ['1', '-1', '1'],
    ],
    rhs: ['2', '5', '0'],
  },
];

const DEFAULT_2X2_MATRIX: string[][] = [
  ['2', '3'],
  ['1', '-2'],
];
const DEFAULT_2X2_RHS: string[] = ['5', '1'];

const DEFAULT_3X3_MATRIX: string[][] = [
  ['2', '1', '-1'],
  ['-3', '-1', '2'],
  ['-2', '1', '2'],
];
const DEFAULT_3X3_RHS: string[] = ['8', '-11', '-3'];

function cloneStringMatrix(m: string[][]): string[][] {
  return m.map((row) => [...row]);
}

function fillTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
}

function getClassificationLabel(
  ui: Record<string, string>,
  classification: LinearSystemSolution['classification'],
): string {
  switch (classification) {
    case 'unique':
      return ui.classUnique;
    case 'infinite':
      return ui.classInfinite;
    case 'none':
      return ui.classNone;
    default:
      return ui.classNone;
  }
}

function getGeometricLabel(ui: Record<string, string>, kind: GeometricKind): string {
  switch (kind) {
    case 'intersecting-lines':
      return ui.geoIntersectingLines;
    case 'parallel-lines':
      return ui.geoParallelLines;
    case 'coincident-lines':
      return ui.geoCoincidentLines;
    case 'contradictory-equation':
      return ui.geoContradictoryEq;
    case 'all-plane':
      return ui.geoAllPlane;
    case 'unique-point-3d':
      return ui.geoUniquePoint3d;
    case 'line-in-3d':
      return ui.geoLineIn3d;
    case 'plane-in-3d':
      return ui.geoPlaneIn3d;
    case 'inconsistent-planes':
      return ui.geoInconsistentPlanes;
    case 'all-space':
      return ui.geoAllSpace;
    default:
      return ui.geoInconsistentPlanes;
  }
}

function formatError(ui: Record<string, string>, err: SolveError, size: SystemSize): string {
  if (err.kind === 'overflow') return ui.errorOverflow;
  const vars = getVariableNames(size);
  const row = String(err.row + 1);
  const target =
    err.col === size
      ? ui.targetRhs
      : fillTemplate(ui.targetCoeff, { var: vars[err.col] ?? '' });
  switch (err.error) {
    case 'empty':
      return fillTemplate(ui.errorEmpty, { row, target });
    case 'zero-denominator':
      return fillTemplate(ui.errorZeroDenominator, { row, target });
    case 'out-of-bounds':
      return fillTemplate(ui.errorOutOfBounds, { row, target });
    case 'overflow':
      return ui.errorOverflow;
    case 'invalid':
    default:
      return fillTemplate(ui.errorInvalid, { row, target });
  }
}

function formatRowOpLabel(ui: Record<string, string>, step: GaussianStep): string {
  switch (step.kind) {
    case 'initial':
      return ui.gaussianInitialOp;
    case 'swap':
      return fillTemplate(ui.gaussianSwapOp, {
        row: String(step.row),
        target: String(step.targetRow ?? step.row),
      });
    case 'scale':
      return fillTemplate(ui.gaussianScaleOp, {
        row: String(step.row),
        factor: step.factor ? formatCoeffFactor(step.factor) : '1',
      });
    case 'eliminate': {
      const f = step.factor;
      if (f && f.num < BigInt(0)) {
        return fillTemplate(ui.gaussianEliminateAddOp, {
          row: String(step.row),
          target: String(step.targetRow ?? step.row),
          factor: formatCoeffFactor(ratAbs(f)),
        });
      }
      return fillTemplate(ui.gaussianEliminateOp, {
        row: String(step.row),
        target: String(step.targetRow ?? step.row),
        factor: f ? formatCoeffFactor(f) : '0',
      });
    }
    default:
      return ui.gaussianInitialOp;
  }
}

function formatDetExpansion2x2(det: DeterminantBreakdown): string {
  const m = det.matrix;
  const main = det.mainTerms;
  if (!main) return formatRationalFraction(det.det);
  const lhs = `${formatCoeffFactor(m[0][0])}·${formatCoeffFactor(m[1][1])} − ${formatCoeffFactor(m[0][1])}·${formatCoeffFactor(m[1][0])}`;
  const mid = `${formatRationalFraction(main[0])} − ${formatCoeffFactor(main[1])}`;
  return `${lhs} = ${mid} = ${formatRationalFraction(det.det)}`;
}

function formatDetExpansion3x3(det: DeterminantBreakdown): string {
  const terms = det.cofactorTerms;
  if (!terms || terms.length !== 3) return formatRationalFraction(det.det);
  const parts = terms.map((t, idx) => {
    const signSymbol = t.sign === 1 ? (idx === 0 ? '' : ' + ') : idx === 0 ? '-' : ' − ';
    return `${signSymbol}${formatCoeffFactor(t.coeff)}·(${formatRationalFraction(t.minorDet)})`;
  });
  const vals = terms.map((t, idx) => {
    const v = t.termValue;
    if (idx === 0) return formatRationalFraction(v);
    if (v.num < BigInt(0)) return ` − ${formatRationalFraction(ratNeg(v))}`;
    return ` + ${formatRationalFraction(v)}`;
  });
  return `${parts.join('')} = ${vals.join('')} = ${formatRationalFraction(det.det)}`;
}

function formatSolutionShort(ui: Record<string, string>, sol: LinearSystemSolution): string {
  if (sol.classification === 'unique' && sol.solution) {
    return sol.solution.map((v) => `${v.variable} = ${v.fractionText}`).join(', ');
  }
  if (sol.classification === 'infinite') {
    return ui.infiniteShort;
  }
  return ui.noSolutionShort;
}

function buildCopySummary(ui: Record<string, string>, sol: LinearSystemSolution): string {
  const lines: string[] = [
    ui.summaryTitle,
    ...sol.equations.map((eq, i) => `(${i + 1}) ${eq}`),
    `${ui.classificationStatLabel}: ${getClassificationLabel(ui, sol.classification)}`,
    `${ui.detStatLabel}: ${formatRationalFraction(sol.detA)}`,
    `${ui.rankStatLabel}: ${sol.rank} / ${sol.nullity}`,
  ];

  if (sol.classification === 'unique' && sol.solution) {
    lines.push('', ui.solutionTableHeading);
    for (const v of sol.solution) {
      lines.push(
        `${v.variable} = ${v.fractionText}${v.fractionText !== v.decimalText ? ` (≈ ${v.decimalText})` : ''}`,
      );
    }
  } else if (sol.classification === 'infinite' && sol.parametric) {
    lines.push('', ui.parametricHeading);
    for (const p of sol.parametric) {
      lines.push(`${p.variable} = ${p.expression}`);
    }
  } else if (sol.classification === 'none' && sol.contradictionRow !== null && sol.contradictionRhs) {
    lines.push(
      '',
      fillTemplate(ui.inconsistentDetail, {
        row: String(sol.contradictionRow),
        rhs: formatRationalFraction(sol.contradictionRhs),
      }),
    );
  }

  if (sol.verification.length > 0) {
    lines.push('', ui.verificationHeading);
    for (const row of sol.verification) {
      lines.push(
        `${row.equation} -> ${formatRationalFraction(row.lhs)} = ${formatRationalFraction(row.rhs)} (Δ = ${formatRationalFraction(row.residual)})`,
      );
    }
  }

  return lines.join('\n');
}

function MatrixBlock({ matrix, augmented = false }: { matrix: Rational[][]; augmented?: boolean }) {
  const cols = matrix[0]?.length ?? 0;
  return (
    <div className="table-scroll" dir="ltr">
      <table style={{ width: 'auto', minWidth: '160px', fontVariantNumeric: 'tabular-nums' }}>
        <tbody>
          {matrix.map((row, r) => (
            <tr key={r}>
              {row.map((cell, c) => {
                const isRhs = augmented && c === cols - 1;
                return (
                  <td
                    key={c}
                    style={{
                      textAlign: 'center',
                      padding: '0.35rem 0.65rem',
                      borderInlineStart: isRhs ? '2px solid currentColor' : undefined,
                      fontWeight: isRhs ? 600 : 400,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {formatRationalFraction(cell)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DeterminantCard({
  heading,
  det,
  ui,
}: {
  heading: string;
  det: DeterminantBreakdown;
  ui: Record<string, string>;
}) {
  return (
    <div className="panel stack" style={{ gap: '0.6rem' }}>
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
        <strong>{heading}</strong>
        <code className="output" dir="ltr" style={{ fontWeight: 600 }}>
          {formatRationalFraction(det.det)}
        </code>
      </div>

      <div className="row" style={{ flexWrap: 'wrap', alignItems: 'center', gap: '0.75rem' }}>
        <MatrixBlock matrix={det.matrix} />
        <div className="stack" style={{ gap: '0.25rem', flex: '1 1 200px', minWidth: 0 }}>
          {det.size === 2 ? (
            <>
              <span className="meta">{ui.cramerFormula2d}</span>
              <code className="output" dir="ltr" style={{ overflowWrap: 'anywhere' }}>
                {formatDetExpansion2x2(det)}
              </code>
            </>
          ) : (
            <code className="output" dir="ltr" style={{ overflowWrap: 'anywhere' }}>
              {formatDetExpansion3x3(det)}
            </code>
          )}
        </div>
      </div>

      {det.size === 3 && det.cofactorTerms && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
            gap: '0.5rem',
          }}
        >
          {det.cofactorTerms.map((term) => (
            <div
              key={term.col}
              className="stack"
              style={{
                gap: '0.35rem',
                padding: '0.5rem',
                borderRadius: '0.5rem',
                border: '1px solid rgba(128, 128, 128, 0.25)',
                minWidth: 0,
              }}
            >
              <span className="meta">
                {fillTemplate(ui.cramerMinorLabel, { col: String(term.col + 1) })} ({term.sign === 1 ? '+' : '−'}
                {formatCoeffFactor(term.coeff)})
              </span>
              <MatrixBlock matrix={term.minorMatrix} />
              <span className="meta" dir="ltr">
                {ui.cramerTermLabel}: {formatRationalFraction(term.termValue)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App({ ui, common }: AppProps) {
  const clipId = useId();
  const [size, setSize] = useState<SystemSize>(2);
  const [method, setMethod] = useState<SolveMethod>('cramer');
  const [mat2, setMat2] = useState<string[][]>(() => cloneStringMatrix(DEFAULT_2X2_MATRIX));
  const [rhs2, setRhs2] = useState<string[]>(() => [...DEFAULT_2X2_RHS]);
  const [mat3, setMat3] = useState<string[][]>(() => cloneStringMatrix(DEFAULT_3X3_MATRIX));
  const [rhs3, setRhs3] = useState<string[]>(() => [...DEFAULT_3X3_RHS]);

  const currentMatrix = size === 2 ? mat2 : mat3;
  const currentRhs = size === 2 ? rhs2 : rhs3;
  const vars = getVariableNames(size);

  const updateCoeff = (row: number, col: number, value: string) => {
    if (size === 2) {
      setMat2((prev) => prev.map((r, ri) => (ri === row ? r.map((c, ci) => (ci === col ? value : c)) : r)));
    } else {
      setMat3((prev) => prev.map((r, ri) => (ri === row ? r.map((c, ci) => (ci === col ? value : c)) : r)));
    }
  };

  const updateRhs = (row: number, value: string) => {
    if (size === 2) {
      setRhs2((prev) => prev.map((v, ri) => (ri === row ? value : v)));
    } else {
      setRhs3((prev) => prev.map((v, ri) => (ri === row ? value : v)));
    }
  };

  const applyPreset = (preset: Preset) => {
    setSize(preset.size);
    if (preset.size === 2) {
      setMat2(cloneStringMatrix(preset.matrix));
      setRhs2([...preset.rhs]);
    } else {
      setMat3(cloneStringMatrix(preset.matrix));
      setRhs3([...preset.rhs]);
    }
  };

  const handleReset = () => {
    if (size === 2) {
      setMat2(cloneStringMatrix(DEFAULT_2X2_MATRIX));
      setRhs2([...DEFAULT_2X2_RHS]);
    } else {
      setMat3(cloneStringMatrix(DEFAULT_3X3_MATRIX));
      setRhs3([...DEFAULT_3X3_RHS]);
    }
  };

  const result = solveLinearSystem(size, currentMatrix, currentRhs);
  const errorMsg = !result.ok ? formatError(ui, result.error, size) : '';
  const solution = result.ok ? result.data : null;

  const plot2d = solution && solution.size === 2 ? compute2DPlot(solution, 440, 300) : null;
  const heatmap3d = solution && solution.size === 3 ? computeMatrixHeatmap(solution.coefficients) : null;
  const summaryText = solution ? buildCopySummary(ui, solution) : '';

  const visiblePresets = PRESETS.filter((p) => p.size === size);
  const activePresetId = visiblePresets.find(
    (p) =>
      p.rhs.every((val, i) => val === currentRhs[i]?.trim()) &&
      p.matrix.every((row, ri) => row.every((cell, ci) => cell === currentMatrix[ri]?.[ci]?.trim())),
  )?.id;

  const graphAriaLabel =
    solution && plot2d
      ? plot2d.intersection
        ? fillTemplate(ui.graphAriaUnique, {
            eq1: solution.equations[0],
            eq2: solution.equations[1],
            point: plot2d.intersection.label,
          })
        : fillTemplate(ui.graphAriaNoPoint, {
            eq1: solution.equations[0],
            eq2: solution.equations[1],
            classification: getClassificationLabel(ui, solution.classification),
          })
      : '';

  return (
    <div className="split">
      <div className="stack">
        <div className="stack">
          <h2>{ui.inputsHeading}</h2>

          <div className="stack" style={{ gap: '0.4rem' }}>
            <span className="meta">{ui.sizeLabel}</span>
            <div className="actions">
              <button
                type="button"
                className={size === 2 ? 'btn primary' : 'btn'}
                aria-pressed={size === 2}
                onClick={() => setSize(2)}
              >
                {ui.size2Label}
              </button>
              <button
                type="button"
                className={size === 3 ? 'btn primary' : 'btn'}
                aria-pressed={size === 3}
                onClick={() => setSize(3)}
              >
                {ui.size3Label}
              </button>
            </div>
          </div>

          <div className="table-scroll" dir="ltr">
            <table style={{ width: '100%' }}>
              <thead>
                <tr>
                  <th scope="col" style={{ textAlign: 'start', width: '2.5rem' }}>
                    {ui.equationColLabel}
                  </th>
                  {vars.map((v) => (
                    <th key={v} scope="col" style={{ textAlign: 'center' }}>
                      {v}
                    </th>
                  ))}
                  <th scope="col" style={{ textAlign: 'center', width: '1.5rem' }}>
                    =
                  </th>
                  <th scope="col" style={{ textAlign: 'center' }}>
                    {ui.constantColLabel}
                  </th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: size }, (_, r) => (
                  <tr key={r}>
                    <th scope="row" style={{ textAlign: 'start', whiteSpace: 'nowrap' }}>
                      E{r + 1}
                    </th>
                    {vars.map((v, c) => (
                      <td key={v} style={{ minWidth: '4.25rem', padding: '0.25rem' }}>
                        <input
                          type="text"
                          inputMode="text"
                          dir="ltr"
                          value={currentMatrix[r]?.[c] ?? ''}
                          aria-label={fillTemplate(ui.inputAriaCoeff, {
                            row: String(r + 1),
                            var: v,
                          })}
                          onChange={(e) => updateCoeff(r, c, e.target.value)}
                          style={{ width: '100%', textAlign: 'center' }}
                        />
                      </td>
                    ))}
                    <td style={{ textAlign: 'center', fontWeight: 600 }}>=</td>
                    <td style={{ minWidth: '4.25rem', padding: '0.25rem' }}>
                      <input
                        type="text"
                        inputMode="text"
                        dir="ltr"
                        value={currentRhs[r] ?? ''}
                        aria-label={fillTemplate(ui.inputAriaRhs, {
                          row: String(r + 1),
                        })}
                        onChange={(e) => updateRhs(r, e.target.value)}
                        style={{ width: '100%', textAlign: 'center' }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="meta">{ui.inputHint}</p>
        </div>

        {solution && (
          <div className="panel stack" style={{ gap: '0.35rem' }}>
            <span className="meta">{ui.previewHeading}</span>
            {solution.equations.map((eq, i) => (
              <code
                key={i}
                className="output"
                dir="ltr"
                style={{ fontSize: '0.98rem', fontWeight: 600, display: 'block' }}
              >
                {eq}
              </code>
            ))}
          </div>
        )}

        <div className="stack">
          <span className="meta">{ui.presetsHeading}</span>
          <div className="actions">
            {visiblePresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={activePresetId === preset.id ? 'btn primary' : 'btn'}
                aria-pressed={activePresetId === preset.id}
                onClick={() => applyPreset(preset)}
              >
                {ui[preset.labelKey]}
              </button>
            ))}
            <button type="button" className="btn" onClick={handleReset}>
              {ui.resetButton}
            </button>
          </div>
        </div>
      </div>

      <div className="stack panel">
        <h2>{ui.resultHeading}</h2>

        {errorMsg || !solution ? (
          <p role="alert">{errorMsg || ui.errorInvalid}</p>
        ) : (
          <div className="stack" aria-live="polite">
            <div className="pair">
              <div className="stack" style={{ minWidth: 0, gap: '0.2rem' }}>
                <span className="meta">{ui.classificationStatLabel}</span>
                <span className="stat" style={{ fontSize: '1.1rem', lineHeight: 1.3 }}>
                  {getClassificationLabel(ui, solution.classification)}
                </span>
              </div>
              <div className="stack" style={{ minWidth: 0, gap: '0.2rem' }}>
                <span className="meta">{ui.solutionStatLabel}</span>
                <span
                  className="stat"
                  dir="ltr"
                  style={{ fontSize: '1.15rem', overflowWrap: 'anywhere' }}
                >
                  {formatSolutionShort(ui, solution)}
                </span>
              </div>
              <div className="stack" style={{ minWidth: 0, gap: '0.2rem' }}>
                <span className="meta">{ui.detStatLabel}</span>
                <span
                  className="stat"
                  dir="ltr"
                  style={{ fontSize: '1.25rem', overflowWrap: 'anywhere' }}
                >
                  {formatRationalFraction(solution.detA)}
                </span>
              </div>
              <div className="stack" style={{ minWidth: 0, gap: '0.2rem' }}>
                <span className="meta">{ui.rankStatLabel}</span>
                <span className="stat" dir="ltr" style={{ fontSize: '1.2rem' }}>
                  {solution.rank} / {solution.nullity}
                </span>
              </div>
            </div>

            <p className="meta">{getGeometricLabel(ui, solution.geometricKind)}</p>

            {solution.classification === 'unique' && solution.solution && (
              <div className="stack">
                <h3>{ui.solutionTableHeading}</h3>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">{ui.varColLabel}</th>
                        <th scope="col">{ui.exactColLabel}</th>
                        <th scope="col">{ui.decimalColLabel}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {solution.solution.map((v) => (
                        <tr key={v.variable}>
                          <th scope="row" dir="ltr">
                            {v.variable}
                          </th>
                          <td>
                            <code className="output" dir="ltr" style={{ fontWeight: 600 }}>
                              {v.fractionText}
                            </code>
                          </td>
                          <td>
                            <code className="output" dir="ltr">
                              {v.decimalText}
                            </code>{' '}
                            <span className="meta">
                              ({v.isExactDecimal ? ui.exactBadge : ui.roundedBadge})
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {solution.classification === 'infinite' && solution.parametric && (
              <div className="panel stack" style={{ gap: '0.45rem' }}>
                <strong>{ui.parametricHeading}</strong>
                <span className="meta">
                  {ui.parametricHint}{' '}
                  <code className="output" dir="ltr">
                    {solution.freeParams.join(', ')} ∈ ℝ
                  </code>
                </span>
                <div className="stack" style={{ gap: '0.3rem' }}>
                  {solution.parametric.map((p) => (
                    <code key={p.variable} className="output" dir="ltr" style={{ fontWeight: 600 }}>
                      {p.variable} = {p.expression}
                    </code>
                  ))}
                </div>
              </div>
            )}

            {solution.classification === 'none' &&
              solution.contradictionRow !== null &&
              solution.contradictionRhs && (
                <div className="panel stack" style={{ gap: '0.35rem' }} role="status">
                  <strong>{ui.inconsistentHeading}</strong>
                  <p className="meta">
                    {fillTemplate(ui.inconsistentDetail, {
                      row: String(solution.contradictionRow),
                      rhs: formatRationalFraction(solution.contradictionRhs),
                    })}
                  </p>
                </div>
              )}

            {solution.size === 2 && plot2d && (
              <div className="stack">
                <h3>{ui.visual2dHeading}</h3>
                <div dir="ltr" style={{ maxWidth: '100%', overflow: 'hidden' }}>
                  <svg
                    viewBox={`0 0 ${plot2d.width} ${plot2d.height}`}
                    role="img"
                    aria-label={graphAriaLabel}
                    style={{
                      direction: 'ltr',
                      width: '100%',
                      maxWidth: '480px',
                      height: 'auto',
                      display: 'block',
                    }}
                  >
                    <defs>
                      <clipPath id={clipId}>
                        <rect
                          x={plot2d.plotLeft}
                          y={plot2d.plotTop}
                          width={plot2d.plotRight - plot2d.plotLeft}
                          height={plot2d.plotBottom - plot2d.plotTop}
                        />
                      </clipPath>
                    </defs>

                    <rect
                      x={plot2d.plotLeft}
                      y={plot2d.plotTop}
                      width={plot2d.plotRight - plot2d.plotLeft}
                      height={plot2d.plotBottom - plot2d.plotTop}
                      fill="currentColor"
                      fillOpacity="0.03"
                      stroke="currentColor"
                      strokeOpacity="0.22"
                      strokeWidth="1"
                    />

                    {plot2d.xTicks.map((tick) => (
                      <g key={`xt-${tick.value}`}>
                        <line
                          x1={tick.pos}
                          y1={plot2d.plotTop}
                          x2={tick.pos}
                          y2={plot2d.plotBottom}
                          stroke="currentColor"
                          strokeOpacity="0.1"
                          strokeWidth="1"
                        />
                        <text
                          x={tick.pos}
                          y={plot2d.plotBottom + 16}
                          fill="currentColor"
                          fillOpacity="0.72"
                          fontSize="10"
                          textAnchor="middle"
                        >
                          {tick.label}
                        </text>
                      </g>
                    ))}

                    {plot2d.yTicks.map((tick) => (
                      <g key={`yt-${tick.value}`}>
                        <line
                          x1={plot2d.plotLeft}
                          y1={tick.pos}
                          x2={plot2d.plotRight}
                          y2={tick.pos}
                          stroke="currentColor"
                          strokeOpacity="0.1"
                          strokeWidth="1"
                        />
                        <text
                          x={plot2d.plotLeft - 6}
                          y={tick.pos + 3.5}
                          fill="currentColor"
                          fillOpacity="0.72"
                          fontSize="10"
                          textAnchor="end"
                        >
                          {tick.label}
                        </text>
                      </g>
                    ))}

                    {plot2d.xAxisY !== null && (
                      <line
                        x1={plot2d.plotLeft}
                        y1={plot2d.xAxisY}
                        x2={plot2d.plotRight}
                        y2={plot2d.xAxisY}
                        stroke="currentColor"
                        strokeOpacity="0.55"
                        strokeWidth="1.25"
                      />
                    )}
                    {plot2d.yAxisX !== null && (
                      <line
                        x1={plot2d.yAxisX}
                        y1={plot2d.plotTop}
                        x2={plot2d.yAxisX}
                        y2={plot2d.plotBottom}
                        stroke="currentColor"
                        strokeOpacity="0.55"
                        strokeWidth="1.25"
                      />
                    )}

                    {plot2d.xAxisY !== null && (
                      <text
                        x={plot2d.plotRight - 4}
                        y={plot2d.xAxisY - 6}
                        fill="currentColor"
                        fillOpacity="0.8"
                        fontSize="11"
                        fontStyle="italic"
                        textAnchor="end"
                      >
                        x
                      </text>
                    )}
                    {plot2d.yAxisX !== null && (
                      <text
                        x={plot2d.yAxisX + 6}
                        y={plot2d.plotTop + 12}
                        fill="currentColor"
                        fillOpacity="0.8"
                        fontSize="11"
                        fontStyle="italic"
                      >
                        y
                      </text>
                    )}

                    <g clipPath={`url(#${clipId})`}>
                      {plot2d.lines[0]?.valid && (
                        <line
                          x1={plot2d.lines[0].x1}
                          y1={plot2d.lines[0].y1}
                          x2={plot2d.lines[0].x2}
                          y2={plot2d.lines[0].y2}
                          stroke="#0284c7"
                          strokeWidth="2.6"
                          strokeLinecap="round"
                        />
                      )}
                      {plot2d.lines[1]?.valid && (
                        <line
                          x1={plot2d.lines[1].x1}
                          y1={plot2d.lines[1].y1}
                          x2={plot2d.lines[1].x2}
                          y2={plot2d.lines[1].y2}
                          stroke="#ea580c"
                          strokeWidth="2.6"
                          strokeLinecap="round"
                          strokeDasharray={solution.classification === 'infinite' ? '7 5' : undefined}
                        />
                      )}
                    </g>

                    {plot2d.intersection && (
                      <g>
                        <circle
                          cx={plot2d.intersection.x}
                          cy={plot2d.intersection.y}
                          r="7"
                          fill="#10b981"
                          fillOpacity="0.22"
                        />
                        <circle
                          cx={plot2d.intersection.x}
                          cy={plot2d.intersection.y}
                          r="4.5"
                          fill="#10b981"
                          stroke="#ffffff"
                          strokeWidth="1.5"
                        />
                        <text
                          x={
                            plot2d.intersection.x > (plot2d.plotLeft + plot2d.plotRight) * 0.68
                              ? plot2d.intersection.x - 10
                              : plot2d.intersection.x + 10
                          }
                          y={
                            plot2d.intersection.y < plot2d.plotTop + 26
                              ? plot2d.intersection.y + 16
                              : plot2d.intersection.y - 10
                          }
                          fill="currentColor"
                          fontSize="11"
                          fontWeight="600"
                          textAnchor={
                            plot2d.intersection.x > (plot2d.plotLeft + plot2d.plotRight) * 0.68
                              ? 'end'
                              : 'start'
                          }
                        >
                          {plot2d.intersection.label}
                        </text>
                      </g>
                    )}
                  </svg>
                </div>

                <div className="row" style={{ flexWrap: 'wrap', gap: '0.85rem', fontSize: '0.85rem' }}>
                  <span className="meta row" style={{ gap: '0.35rem', alignItems: 'center' }}>
                    <span
                      aria-hidden="true"
                      style={{
                        display: 'inline-block',
                        width: '14px',
                        height: '3px',
                        borderRadius: '2px',
                        backgroundColor: '#0284c7',
                      }}
                    />
                    {ui.legendLine1}: <code dir="ltr">{solution.equations[0]}</code>
                  </span>
                  <span className="meta row" style={{ gap: '0.35rem', alignItems: 'center' }}>
                    <span
                      aria-hidden="true"
                      style={{
                        display: 'inline-block',
                        width: '14px',
                        height: '3px',
                        borderRadius: '2px',
                        backgroundColor: '#ea580c',
                      }}
                    />
                    {ui.legendLine2}: <code dir="ltr">{solution.equations[1]}</code>
                  </span>
                  {plot2d.intersection && (
                    <span className="meta row" style={{ gap: '0.35rem', alignItems: 'center' }}>
                      <span
                        aria-hidden="true"
                        style={{
                          display: 'inline-block',
                          width: '9px',
                          height: '9px',
                          borderRadius: '50%',
                          backgroundColor: '#10b981',
                        }}
                      />
                      {ui.legendIntersection}: <code dir="ltr">{plot2d.intersection.label}</code>
                    </span>
                  )}
                </div>
              </div>
            )}

            {solution.size === 3 && heatmap3d && (
              <div className="stack">
                <h3>{ui.visual3dHeading}</h3>
                <div className="table-scroll" dir="ltr">
                  <table style={{ width: 'auto', minWidth: '240px', fontVariantNumeric: 'tabular-nums' }}>
                    <thead>
                      <tr>
                        {vars.map((v) => (
                          <th key={v} scope="col" style={{ textAlign: 'center' }}>
                            {v}
                          </th>
                        ))}
                        <th scope="col" style={{ textAlign: 'center', borderInlineStart: '2px solid currentColor' }}>
                          {ui.constantColLabel}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {heatmap3d.map((row, r) => (
                        <tr key={r}>
                          {row.map((cell) => {
                            const alpha = 0.08 + cell.intensity * 0.34;
                            const bg =
                              cell.sign === 'positive'
                                ? `rgba(2, 132, 199, ${alpha.toFixed(2)})`
                                : cell.sign === 'negative'
                                  ? `rgba(234, 88, 12, ${alpha.toFixed(2)})`
                                  : 'rgba(128, 128, 128, 0.08)';
                            return (
                              <td
                                key={cell.col}
                                style={{
                                  textAlign: 'center',
                                  padding: '0.55rem 0.9rem',
                                  backgroundColor: bg,
                                  fontWeight: 600,
                                  borderRadius: '4px',
                                }}
                              >
                                {cell.text}
                              </td>
                            );
                          })}
                          <td
                            style={{
                              textAlign: 'center',
                              padding: '0.55rem 0.9rem',
                              borderInlineStart: '2px solid currentColor',
                              fontWeight: 600,
                            }}
                          >
                            {formatRationalFraction(solution.rhs[r])}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="meta">{ui.heatmapCaption}</p>

                {solution.cramer.detA.cofactorTerms && (
                  <div className="panel stack" style={{ gap: '0.4rem' }}>
                    <span className="meta">{ui.cofactorStripHeading}</span>
                    <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }} dir="ltr">
                      {solution.cramer.detA.cofactorTerms.map((term, idx) => (
                        <span
                          key={term.col}
                          className="output"
                          style={{
                            padding: '0.3rem 0.55rem',
                            borderRadius: '0.35rem',
                            border: '1px solid rgba(128, 128, 128, 0.25)',
                          }}
                        >
                          {term.sign === 1 ? (idx === 0 ? '' : '+ ') : '− '}
                          {formatCoeffFactor(term.coeff)}·({formatRationalFraction(term.minorDet)}) ={' '}
                          <strong>{formatRationalFraction(term.termValue)}</strong>
                        </span>
                      ))}
                      <span className="output" style={{ fontWeight: 700 }}>
                        = {formatRationalFraction(solution.detA)}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="stack">
              <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                <h3>{ui.methodHeading}</h3>
                <div className="actions">
                  <button
                    type="button"
                    className={method === 'cramer' ? 'btn primary' : 'btn'}
                    aria-pressed={method === 'cramer'}
                    onClick={() => setMethod('cramer')}
                  >
                    {ui.methodCramer}
                  </button>
                  <button
                    type="button"
                    className={method === 'gaussian' ? 'btn primary' : 'btn'}
                    aria-pressed={method === 'gaussian'}
                    onClick={() => setMethod('gaussian')}
                  >
                    {ui.methodGaussian}
                  </button>
                </div>
              </div>

              {method === 'cramer' ? (
                <div className="stack">
                  {!solution.cramer.canSolveUnique && (
                    <p className="meta" role="status">
                      {ui.cramerZeroDetNotice}
                    </p>
                  )}
                  <DeterminantCard
                    heading={ui.cramerDetAHeading}
                    det={solution.cramer.detA}
                    ui={ui}
                  />
                  {solution.cramer.variables.map((vStep) => (
                    <div key={vStep.variable} className="stack" style={{ gap: '0.4rem' }}>
                      <DeterminantCard
                        heading={fillTemplate(ui.cramerVarHeading, { var: vStep.variable })}
                        det={vStep.detAi}
                        ui={ui}
                      />
                      {vStep.value && (
                        <code className="output" dir="ltr" style={{ fontWeight: 600 }}>
                          {vStep.variable} = {formatRationalFraction(vStep.detAi.det)} /{' '}
                          {formatRationalFraction(solution.detA)} = {formatRationalFraction(vStep.value)}
                        </code>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="stack">
                  {solution.gaussianSteps.map((step, idx) => (
                    <div key={idx} className="panel stack" style={{ gap: '0.45rem' }}>
                      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <strong>
                          {idx === 0
                            ? ui.gaussianInitialOp
                            : `${fillTemplate(ui.stepLabel, { n: String(idx) })}: ${formatRowOpLabel(ui, step)}`}
                        </strong>
                      </div>
                      <MatrixBlock matrix={step.matrix} augmented />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="stack">
              <h3>{ui.verificationHeading}</h3>
              {solution.verification.length === 0 ? (
                <p className="meta">{ui.verifyUnavailable}</p>
              ) : (
                <>
                  {solution.classification === 'infinite' && solution.samplePoint && (
                    <p className="meta">
                      {fillTemplate(ui.verificationSampleNote, {
                        point: `(${solution.samplePoint.map((p) => formatRationalFraction(p)).join(', ')})`,
                      })}
                    </p>
                  )}
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th scope="col">{ui.verifyEqCol}</th>
                          <th scope="col">{ui.verifySubCol}</th>
                          <th scope="col">{ui.verifyLhsCol}</th>
                          <th scope="col">{ui.verifyRhsCol}</th>
                          <th scope="col">{ui.verifyResidualCol}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {solution.verification.map((row) => (
                          <tr key={row.row}>
                            <td>
                              <code className="output" dir="ltr">
                                {row.equation}
                              </code>
                            </td>
                            <td>
                              <code className="output" dir="ltr" style={{ whiteSpace: 'nowrap' }}>
                                {row.terms
                                  .map(
                                    (t) =>
                                      `${formatCoeffFactor(t.coeff)}·${formatCoeffFactor(t.value)}`,
                                  )
                                  .join(' + ')}
                              </code>
                            </td>
                            <td>
                              <code className="output" dir="ltr">
                                {formatRationalFraction(row.lhs)}
                              </code>
                            </td>
                            <td>
                              <code className="output" dir="ltr">
                                {formatRationalFraction(row.rhs)}
                              </code>
                            </td>
                            <td>
                              <code
                                className="output"
                                dir="ltr"
                                style={{ fontWeight: 600, color: row.satisfied ? '#059669' : '#dc2626' }}
                              >
                                {formatRationalFraction(row.residual)}
                              </code>{' '}
                              {row.satisfied && (
                                <span className="meta">({ui.verifyPassBadge})</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>

            <div className="actions">
              <Copy text={summaryText} common={common}>
                {ui.copyButtonLabel}
              </Copy>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
