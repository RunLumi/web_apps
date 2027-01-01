import { useId, useState } from 'react';
import { Copy } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  computeParabolaPlot,
  DEFAULT_COEFFICIENTS,
  formatNumberPlain,
  MAX_COEFFICIENT,
  parseCoefficient,
  solveQuadratic,
  type QuadraticSolution,
  type SolutionKind,
} from './quadratic';

type Preset = {
  id: string;
  labelKey: string;
  a: string;
  b: string;
  c: string;
};

const PRESETS: readonly Preset[] = [
  { id: 'two-real', labelKey: 'presetTwoReal', a: '1', b: '-5', c: '6' },
  { id: 'double-real', labelKey: 'presetDouble', a: '1', b: '-6', c: '9' },
  { id: 'complex', labelKey: 'presetComplex', a: '1', b: '2', c: '5' },
  { id: 'downward', labelKey: 'presetDownward', a: '-2', b: '4', c: '6' },
  { id: 'linear', labelKey: 'presetLinear', a: '0', b: '2', c: '-6' },
];

function fillTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
}

function getRootTypeLabel(ui: Record<string, string>, kind: SolutionKind): string {
  switch (kind) {
    case 'two-real':
      return ui.rootTypeTwoReal;
    case 'double-real':
      return ui.rootTypeDoubleReal;
    case 'complex':
      return ui.rootTypeComplex;
    case 'linear':
      return ui.rootTypeLinear;
    case 'no-solution':
      return ui.rootTypeNoSolution;
    case 'infinite':
      return ui.rootTypeInfinite;
    default:
      return ui.rootTypeNoSolution;
  }
}

function getRootsStatDisplay(ui: Record<string, string>, sol: QuadraticSolution): string {
  if (sol.kind === 'no-solution') return ui.noSolutionShort;
  if (sol.kind === 'infinite') return ui.infiniteShort;
  if (sol.kind === 'linear' || sol.kind === 'double-real') return `x = ${sol.root1Text}`;
  if (sol.kind === 'two-real') return `x₁ = ${sol.root1Text}, x₂ = ${sol.root2Text}`;
  if (sol.complexRoot) {
    const imag =
      sol.complexRoot.imag === 1 ? 'i' : `${formatNumberPlain(sol.complexRoot.imag)}i`;
    if (sol.complexRoot.real === 0) return `±${imag}`;
    return `${formatNumberPlain(sol.complexRoot.real)} ± ${imag}`;
  }
  return ui.noSolutionShort;
}

function buildCopySummary(ui: Record<string, string>, sol: QuadraticSolution): string {
  const rootType = getRootTypeLabel(ui, sol.kind);
  const lines: string[] = [
    ui.summaryTitle,
    `${ui.equationPreviewLabel}: ${sol.equation}`,
    `${ui.rootTypeStatLabel}: ${rootType}`,
    `${ui.rootsStatLabel}: ${getRootsStatDisplay(ui, sol)}`,
  ];

  if (sol.discriminant !== null && sol.discriminantSubstitution && sol.discriminantCalculation) {
    const vertexText = sol.vertex
      ? `(${formatNumberPlain(sol.vertex.h)}, ${formatNumberPlain(sol.vertex.k)})`
      : ui.notApplicable;
    lines.push(
      `${ui.discriminantStatLabel}: ${formatNumberPlain(sol.discriminant)}`,
      `${ui.vertexStatLabel}: ${vertexText}`,
      `${ui.vertexFormLabel}: ${sol.vertexForm ?? ui.notApplicable}`,
      `${ui.axisOfSymmetryLabel}: x = ${formatNumberPlain(sol.axisOfSymmetry ?? 0)}`,
      `${ui.yInterceptLabel}: (0, ${formatNumberPlain(sol.yIntercept ?? 0)})`,
      `${ui.concavityLabel}: ${sol.concavity === 'up' ? ui.concavityUp : ui.concavityDown}`,
      `${ui.vietaSumLabel}: ${formatNumberPlain(sol.vietaSum ?? 0)}`,
      `${ui.vietaProductLabel}: ${formatNumberPlain(sol.vietaProduct ?? 0)}`,
      '',
      ui.discriminantStepHeading,
      `Δ = b² - 4ac`,
      `Δ = ${sol.discriminantSubstitution}`,
      `Δ = ${sol.discriminantCalculation}`,
    );

    if (sol.quadraticSteps) {
      lines.push(
        '',
        ui.formulaStepHeading,
        `x = (-b ± √Δ) / (2a)`,
        sol.quadraticSteps.substitution,
        sol.quadraticSteps.simplified,
        sol.quadraticSteps.result,
      );
    }

    if (sol.completingSquareSteps) {
      lines.push(
        '',
        ui.ctsStepHeading,
        sol.completingSquareSteps.isolateAndDivide,
        sol.completingSquareSteps.addSquareTerm,
        sol.completingSquareSteps.factoredSquare,
        sol.completingSquareSteps.takeRoot,
        sol.completingSquareSteps.solved,
      );
    }
  } else if (sol.kind === 'linear' && sol.linearSteps) {
    lines.push(
      `${ui.yInterceptLabel}: (0, ${formatNumberPlain(sol.yIntercept ?? 0)})`,
      '',
      ui.linearStepsHeading,
      sol.linearSteps.isolate,
      sol.linearSteps.result,
    );
  } else if (sol.kind === 'no-solution') {
    lines.push(
      fillTemplate(ui.degenerateNoSolutionNote, { c: formatNumberPlain(sol.c) }),
    );
  } else {
    lines.push(ui.degenerateInfiniteNote);
  }

  return lines.join('\n');
}

export default function App({ ui, common }: AppProps) {
  const clipId = useId();
  const [aInput, setAInput] = useState<string>(String(DEFAULT_COEFFICIENTS.a));
  const [bInput, setBInput] = useState<string>(String(DEFAULT_COEFFICIENTS.b));
  const [cInput, setCInput] = useState<string>(String(DEFAULT_COEFFICIENTS.c));

  const applyPreset = (preset: Preset) => {
    setAInput(preset.a);
    setBInput(preset.b);
    setCInput(preset.c);
  };

  const handleReset = () => {
    setAInput(String(DEFAULT_COEFFICIENTS.a));
    setBInput(String(DEFAULT_COEFFICIENTS.b));
    setCInput(String(DEFAULT_COEFFICIENTS.c));
  };

  const parsedA = parseCoefficient(aInput);
  const parsedB = parseCoefficient(bInput);
  const parsedC = parseCoefficient(cInput);

  let errorMsg = '';
  let solution: QuadraticSolution | null = null;

  if (parsedA === null || parsedB === null || parsedC === null) {
    errorMsg = ui.errorInvalidNumber;
  } else {
    const res = solveQuadratic(parsedA, parsedB, parsedC);
    if (!res.ok) {
      if (res.error === 'out-of-bounds') errorMsg = ui.errorOutOfBounds;
      else if (res.error === 'too-small') errorMsg = ui.errorTooSmall;
      else errorMsg = ui.errorInvalidNumber;
    } else {
      solution = res.data;
    }
  }

  const plot = solution ? computeParabolaPlot(solution, 420, 280) : null;
  const rootTypeLabel = solution ? getRootTypeLabel(ui, solution.kind) : '';
  const rootsStatText = solution ? getRootsStatDisplay(ui, solution) : '';
  const discStatText =
    solution && solution.discriminant !== null
      ? formatNumberPlain(solution.discriminant)
      : ui.notApplicable;
  const vertexStatText =
    solution && solution.vertex
      ? `(${formatNumberPlain(solution.vertex.h)}, ${formatNumberPlain(solution.vertex.k)})`
      : ui.notApplicable;
  const summaryText = solution ? buildCopySummary(ui, solution) : '';

  const graphAriaLabel = solution
    ? solution.vertex
      ? fillTemplate(ui.graphAriaQuadratic, {
          equation: solution.equation,
          vertex: vertexStatText,
          rootType: rootTypeLabel,
        })
      : fillTemplate(ui.graphAriaLinear, {
          equation: solution.equation,
          rootType: rootTypeLabel,
        })
    : '';

  const activePresetId = PRESETS.find(
    (p) => p.a === aInput.trim() && p.b === bInput.trim() && p.c === cInput.trim(),
  )?.id;

  return (
    <div className="split">
      <div className="stack">
        <div className="stack">
          <h2>{ui.inputsHeading}</h2>
          <label>
            {ui.coeffALabel}
            <input
              type="number"
              inputMode="decimal"
              step="any"
              min={-MAX_COEFFICIENT}
              max={MAX_COEFFICIENT}
              dir="ltr"
              value={aInput}
              placeholder="1"
              onChange={(e) => setAInput(e.target.value)}
            />
          </label>
          <label>
            {ui.coeffBLabel}
            <input
              type="number"
              inputMode="decimal"
              step="any"
              min={-MAX_COEFFICIENT}
              max={MAX_COEFFICIENT}
              dir="ltr"
              value={bInput}
              placeholder="-5"
              onChange={(e) => setBInput(e.target.value)}
            />
          </label>
          <label>
            {ui.coeffCLabel}
            <input
              type="number"
              inputMode="decimal"
              step="any"
              min={-MAX_COEFFICIENT}
              max={MAX_COEFFICIENT}
              dir="ltr"
              value={cInput}
              placeholder="6"
              onChange={(e) => setCInput(e.target.value)}
            />
          </label>
          <p className="meta">{ui.coeffHint}</p>
        </div>

        {solution && (
          <div className="panel stack">
            <span className="meta">{ui.equationPreviewLabel}</span>
            <code className="output" dir="ltr" style={{ fontSize: '1.05rem', fontWeight: 600 }}>
              {solution.equation}
            </code>
          </div>
        )}

        <div className="stack">
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions">
            {PRESETS.map((preset) => (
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
        {errorMsg || !solution || !plot ? (
          <p role="alert">{errorMsg || ui.errorInvalidNumber}</p>
        ) : (
          <div className="stack" aria-live="polite">
            <div className="pair">
              <div className="stack" style={{ minWidth: 0, gap: '0.2rem' }}>
                <span className="meta">{ui.rootsStatLabel}</span>
                <span
                  className="stat"
                  dir="ltr"
                  style={{ fontSize: '1.35rem', overflowWrap: 'anywhere' }}
                >
                  {rootsStatText}
                </span>
              </div>
              <div className="stack" style={{ minWidth: 0, gap: '0.2rem' }}>
                <span className="meta">{ui.discriminantStatLabel}</span>
                <span
                  className="stat"
                  dir="ltr"
                  style={{ fontSize: '1.35rem', overflowWrap: 'anywhere' }}
                >
                  {discStatText}
                </span>
              </div>
              <div className="stack" style={{ minWidth: 0, gap: '0.2rem' }}>
                <span className="meta">{ui.vertexStatLabel}</span>
                <span
                  className="stat"
                  dir="ltr"
                  style={{ fontSize: '1.2rem', overflowWrap: 'anywhere' }}
                >
                  {vertexStatText}
                </span>
              </div>
              <div className="stack" style={{ minWidth: 0, gap: '0.2rem' }}>
                <span className="meta">{ui.rootTypeStatLabel}</span>
                <span className="stat" style={{ fontSize: '1.05rem', lineHeight: 1.3 }}>
                  {rootTypeLabel}
                </span>
              </div>
            </div>

            <div className="stack">
              <span className="meta">
                {solution.a !== 0 ? ui.graphHeading : ui.graphHeadingLinear}
              </span>
              <div dir="ltr" style={{ maxWidth: '100%', overflow: 'hidden' }}>
                <svg
                  viewBox={`0 0 ${plot.width} ${plot.height}`}
                  role="img"
                  aria-label={graphAriaLabel}
                  style={{
                    direction: 'ltr',
                    width: '100%',
                    maxWidth: '460px',
                    height: 'auto',
                    display: 'block',
                  }}
                >
                  <defs>
                    <clipPath id={clipId}>
                      <rect
                        x={plot.plotLeft}
                        y={plot.plotTop}
                        width={plot.plotRight - plot.plotLeft}
                        height={plot.plotBottom - plot.plotTop}
                      />
                    </clipPath>
                  </defs>

                  <rect
                    x={plot.plotLeft}
                    y={plot.plotTop}
                    width={plot.plotRight - plot.plotLeft}
                    height={plot.plotBottom - plot.plotTop}
                    fill="currentColor"
                    fillOpacity="0.03"
                    stroke="currentColor"
                    strokeOpacity="0.2"
                    strokeWidth="1"
                  />

                  {plot.xTicks.map((tick) => (
                    <g key={`xt-${tick.value}`}>
                      <line
                        x1={tick.pos}
                        y1={plot.plotTop}
                        x2={tick.pos}
                        y2={plot.plotBottom}
                        stroke="currentColor"
                        strokeOpacity="0.1"
                        strokeWidth="1"
                      />
                      <text
                        x={tick.pos}
                        y={plot.plotBottom + 16}
                        fill="currentColor"
                        fillOpacity="0.7"
                        fontSize="10"
                        textAnchor="middle"
                      >
                        {tick.label}
                      </text>
                    </g>
                  ))}

                  {plot.yTicks.map((tick) => (
                    <g key={`yt-${tick.value}`}>
                      <line
                        x1={plot.plotLeft}
                        y1={tick.pos}
                        x2={plot.plotRight}
                        y2={tick.pos}
                        stroke="currentColor"
                        strokeOpacity="0.1"
                        strokeWidth="1"
                      />
                      <text
                        x={plot.plotLeft - 6}
                        y={tick.pos + 3.5}
                        fill="currentColor"
                        fillOpacity="0.7"
                        fontSize="10"
                        textAnchor="end"
                      >
                        {tick.label}
                      </text>
                    </g>
                  ))}

                  {plot.xAxisY !== null && (
                    <line
                      x1={plot.plotLeft}
                      y1={plot.xAxisY}
                      x2={plot.plotRight}
                      y2={plot.xAxisY}
                      stroke="currentColor"
                      strokeOpacity="0.55"
                      strokeWidth="1.25"
                    />
                  )}
                  {plot.yAxisX !== null && (
                    <line
                      x1={plot.yAxisX}
                      y1={plot.plotTop}
                      x2={plot.yAxisX}
                      y2={plot.plotBottom}
                      stroke="currentColor"
                      strokeOpacity="0.55"
                      strokeWidth="1.25"
                    />
                  )}

                  {plot.xAxisY !== null && (
                    <text
                      x={plot.plotRight - 4}
                      y={plot.xAxisY - 6}
                      fill="currentColor"
                      fillOpacity="0.75"
                      fontSize="11"
                      fontStyle="italic"
                      textAnchor="end"
                    >
                      x
                    </text>
                  )}
                  {plot.yAxisX !== null && (
                    <text
                      x={plot.yAxisX + 6}
                      y={plot.plotTop + 12}
                      fill="currentColor"
                      fillOpacity="0.75"
                      fontSize="11"
                      fontStyle="italic"
                    >
                      y
                    </text>
                  )}

                  {plot.axisOfSymmetryX !== null && (
                    <line
                      x1={plot.axisOfSymmetryX}
                      y1={plot.plotTop}
                      x2={plot.axisOfSymmetryX}
                      y2={plot.plotBottom}
                      stroke="currentColor"
                      strokeOpacity="0.4"
                      strokeWidth="1.25"
                      strokeDasharray="4 4"
                      clipPath={`url(#${clipId})`}
                    />
                  )}

                  <path
                    d={plot.curvePath}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    clipPath={`url(#${clipId})`}
                  />

                  {plot.yInterceptPoint && (
                    <circle
                      cx={plot.yInterceptPoint.x}
                      cy={plot.yInterceptPoint.y}
                      r="4.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeOpacity="0.85"
                    />
                  )}

                  {plot.vertexPoint && (
                    <rect
                      x={plot.vertexPoint.x - 4}
                      y={plot.vertexPoint.y - 4}
                      width="8"
                      height="8"
                      transform={`rotate(45 ${plot.vertexPoint.x} ${plot.vertexPoint.y})`}
                      fill="currentColor"
                      fillOpacity="0.85"
                    />
                  )}

                  {plot.rootPoints.map((pt) => (
                    <circle
                      key={`root-${pt.label}`}
                      cx={pt.x}
                      cy={pt.y}
                      r="4.5"
                      fill="currentColor"
                    />
                  ))}
                </svg>
              </div>
              <div
                className="row"
                style={{ flexWrap: 'wrap', gap: '0.75rem', fontSize: '0.82rem' }}
              >
                <span className="meta row" style={{ gap: '0.35rem', alignItems: 'center' }}>
                  <span
                    aria-hidden="true"
                    style={{
                      display: 'inline-block',
                      width: '14px',
                      height: '2.5px',
                      backgroundColor: 'currentColor',
                    }}
                  />
                  {ui.legendCurve}
                </span>
                {plot.rootPoints.length > 0 && (
                  <span className="meta row" style={{ gap: '0.35rem', alignItems: 'center' }}>
                    <span
                      aria-hidden="true"
                      style={{
                        display: 'inline-block',
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        backgroundColor: 'currentColor',
                      }}
                    />
                    {ui.legendRoots}
                  </span>
                )}
                {plot.vertexPoint && (
                  <span className="meta row" style={{ gap: '0.35rem', alignItems: 'center' }}>
                    <span
                      aria-hidden="true"
                      style={{
                        display: 'inline-block',
                        width: '8px',
                        height: '8px',
                        transform: 'rotate(45deg)',
                        backgroundColor: 'currentColor',
                        opacity: 0.85,
                      }}
                    />
                    {ui.legendVertex}
                  </span>
                )}
                {plot.yInterceptPoint && (
                  <span className="meta row" style={{ gap: '0.35rem', alignItems: 'center' }}>
                    <span
                      aria-hidden="true"
                      style={{
                        display: 'inline-block',
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        border: '2px solid currentColor',
                        opacity: 0.85,
                      }}
                    />
                    {ui.legendYIntercept}
                  </span>
                )}
                {plot.axisOfSymmetryX !== null && (
                  <span className="meta row" style={{ gap: '0.35rem', alignItems: 'center' }}>
                    <span
                      aria-hidden="true"
                      style={{
                        display: 'inline-block',
                        width: '14px',
                        borderTop: '1.5px dashed currentColor',
                        opacity: 0.5,
                      }}
                    />
                    {ui.legendSymmetry}
                  </span>
                )}
              </div>
            </div>

            <div className="stack">
              <h3>{ui.propertiesHeading}</h3>
              <div className="table-scroll">
                <table>
                  <tbody>
                    {solution.kind === 'two-real' || solution.kind === 'complex' ? (
                      <>
                        <tr>
                          <th scope="row">{ui.root1Label}</th>
                          <td>
                            <code className="output" dir="ltr">
                              {solution.root1Text}
                            </code>
                          </td>
                        </tr>
                        <tr>
                          <th scope="row">{ui.root2Label}</th>
                          <td>
                            <code className="output" dir="ltr">
                              {solution.root2Text}
                            </code>
                          </td>
                        </tr>
                      </>
                    ) : solution.kind === 'double-real' || solution.kind === 'linear' ? (
                      <tr>
                        <th scope="row">{ui.singleRootLabel}</th>
                        <td>
                          <code className="output" dir="ltr">
                            {solution.root1Text}
                          </code>
                        </td>
                      </tr>
                    ) : null}

                    {solution.a !== 0 && solution.vertex && (
                      <>
                        <tr>
                          <th scope="row">{ui.vertexFormLabel}</th>
                          <td>
                            <code className="output" dir="ltr">
                              {solution.vertexForm}
                            </code>
                          </td>
                        </tr>
                        {solution.factoredForm && (
                          <tr>
                            <th scope="row">{ui.factoredFormLabel}</th>
                            <td>
                              <code className="output" dir="ltr">
                                {solution.factoredForm}
                              </code>
                            </td>
                          </tr>
                        )}
                        <tr>
                          <th scope="row">{ui.axisOfSymmetryLabel}</th>
                          <td>
                            <code className="output" dir="ltr">
                              x = {formatNumberPlain(solution.axisOfSymmetry ?? 0)}
                            </code>
                          </td>
                        </tr>
                        <tr>
                          <th scope="row">{ui.yInterceptLabel}</th>
                          <td>
                            <code className="output" dir="ltr">
                              (0, {formatNumberPlain(solution.yIntercept ?? 0)})
                            </code>
                          </td>
                        </tr>
                        <tr>
                          <th scope="row">{ui.concavityLabel}</th>
                          <td>
                            {solution.concavity === 'up' ? ui.concavityUp : ui.concavityDown}
                          </td>
                        </tr>
                        <tr>
                          <th scope="row">{ui.vietaSumLabel}</th>
                          <td>
                            <code className="output" dir="ltr">
                              {formatNumberPlain(solution.vietaSum ?? 0)}
                            </code>
                          </td>
                        </tr>
                        <tr>
                          <th scope="row">{ui.vietaProductLabel}</th>
                          <td>
                            <code className="output" dir="ltr">
                              {formatNumberPlain(solution.vietaProduct ?? 0)}
                            </code>
                          </td>
                        </tr>
                      </>
                    )}

                    {solution.kind === 'linear' && (
                      <tr>
                        <th scope="row">{ui.yInterceptLabel}</th>
                        <td>
                          <code className="output" dir="ltr">
                            (0, {formatNumberPlain(solution.yIntercept ?? 0)})
                          </code>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="stack">
              <h3>{ui.stepsHeading}</h3>

              {solution.discriminant !== null &&
              solution.discriminantSubstitution &&
              solution.discriminantCalculation ? (
                <div className="stack">
                  <div className="panel stack">
                    <strong>{ui.discriminantStepHeading}</strong>
                    <div className="table-scroll">
                      <table>
                        <tbody>
                          <tr>
                            <th scope="row">{ui.stepFormulaLabel}</th>
                            <td>
                              <code className="output" dir="ltr">
                                Δ = b² - 4ac
                              </code>
                            </td>
                          </tr>
                          <tr>
                            <th scope="row">{ui.stepSubstituteLabel}</th>
                            <td>
                              <code className="output" dir="ltr">
                                Δ = {solution.discriminantSubstitution}
                              </code>
                            </td>
                          </tr>
                          <tr>
                            <th scope="row">{ui.stepResultLabel}</th>
                            <td>
                              <code className="output" dir="ltr">
                                Δ = {solution.discriminantCalculation}
                              </code>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {solution.quadraticSteps && (
                    <div className="panel stack">
                      <strong>{ui.formulaStepHeading}</strong>
                      <div className="table-scroll">
                        <table>
                          <tbody>
                            <tr>
                              <th scope="row">{ui.stepFormulaLabel}</th>
                              <td>
                                <code className="output" dir="ltr">
                                  x = (-b ± √Δ) / (2a)
                                </code>
                              </td>
                            </tr>
                            <tr>
                              <th scope="row">{ui.stepSubstituteLabel}</th>
                              <td>
                                <code className="output" dir="ltr">
                                  {solution.quadraticSteps.substitution}
                                </code>
                              </td>
                            </tr>
                            <tr>
                              <th scope="row">{ui.stepSimplifyLabel}</th>
                              <td>
                                <code className="output" dir="ltr">
                                  {solution.quadraticSteps.simplified}
                                </code>
                              </td>
                            </tr>
                            <tr>
                              <th scope="row">{ui.stepResultLabel}</th>
                              <td>
                                <code className="output" dir="ltr">
                                  {solution.quadraticSteps.result}
                                </code>
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {solution.completingSquareSteps && (
                    <div className="panel stack">
                      <strong>{ui.ctsStepHeading}</strong>
                      <div className="table-scroll">
                        <table>
                          <tbody>
                            <tr>
                              <th scope="row">{ui.stepIsolateLabel}</th>
                              <td>
                                <code className="output" dir="ltr">
                                  {solution.completingSquareSteps.isolateAndDivide}
                                </code>
                              </td>
                            </tr>
                            <tr>
                              <th scope="row">{ui.stepAddSquareLabel}</th>
                              <td>
                                <code className="output" dir="ltr">
                                  {solution.completingSquareSteps.addSquareTerm}
                                </code>
                              </td>
                            </tr>
                            <tr>
                              <th scope="row">{ui.stepFactorSquareLabel}</th>
                              <td>
                                <code className="output" dir="ltr">
                                  {solution.completingSquareSteps.factoredSquare}
                                </code>
                              </td>
                            </tr>
                            <tr>
                              <th scope="row">{ui.stepTakeRootLabel}</th>
                              <td>
                                <code className="output" dir="ltr">
                                  {solution.completingSquareSteps.takeRoot}
                                </code>
                              </td>
                            </tr>
                            <tr>
                              <th scope="row">{ui.stepSolvedLabel}</th>
                              <td>
                                <code className="output" dir="ltr">
                                  {solution.completingSquareSteps.solved}
                                </code>
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              ) : solution.kind === 'linear' && solution.linearSteps ? (
                <div className="panel stack">
                  <strong>{ui.linearStepsHeading}</strong>
                  <p className="meta">{ui.degenerateLinearNote}</p>
                  <div className="table-scroll">
                    <table>
                      <tbody>
                        <tr>
                          <th scope="row">{ui.stepIsolateLabel}</th>
                          <td>
                            <code className="output" dir="ltr">
                              {solution.linearSteps.isolate}
                            </code>
                          </td>
                        </tr>
                        <tr>
                          <th scope="row">{ui.stepResultLabel}</th>
                          <td>
                            <code className="output" dir="ltr">
                              {solution.linearSteps.result}
                            </code>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : solution.kind === 'no-solution' ? (
                <div className="panel stack">
                  <p>
                    {fillTemplate(ui.degenerateNoSolutionNote, {
                      c: formatNumberPlain(solution.c),
                    })}
                  </p>
                </div>
              ) : (
                <div className="panel stack">
                  <p>{ui.degenerateInfiniteNote}</p>
                </div>
              )}
            </div>

            <div className="actions">
              <Copy common={common} text={summaryText}>
                {ui.copyButtonLabel}
              </Copy>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
