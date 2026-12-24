import { useState } from 'react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  breaksTriangleInequality,
  computeTriangleDiagram,
  formatTriangleNumber,
  MAX_SIDE,
  parseTriangleInput,
  solveTriangle,
  type TriangleAngleType,
  type TriangleMode,
  type TriangleSideType,
} from './triangle';

type FieldKind = 'side' | 'angle';

type ModeField = {
  labelKey: string;
  kind: FieldKind;
};

const MODE_ORDER: readonly TriangleMode[] = ['sss', 'sas', 'asa', 'aas'];

const MODE_META: Record<
  TriangleMode,
  {
    labelKey: string;
    descKey: string;
    defaults: readonly [string, string, string];
    fields: readonly [ModeField, ModeField, ModeField];
  }
> = {
  sss: {
    labelKey: 'modeSss',
    descKey: 'modeSssDesc',
    defaults: ['3', '4', '5'],
    fields: [
      { labelKey: 'sideA', kind: 'side' },
      { labelKey: 'sideB', kind: 'side' },
      { labelKey: 'sideC', kind: 'side' },
    ],
  },
  sas: {
    labelKey: 'modeSas',
    descKey: 'modeSasDesc',
    defaults: ['3', '90', '4'],
    fields: [
      { labelKey: 'sideA', kind: 'side' },
      { labelKey: 'angleC', kind: 'angle' },
      { labelKey: 'sideB', kind: 'side' },
    ],
  },
  asa: {
    labelKey: 'modeAsa',
    descKey: 'modeAsaDesc',
    defaults: ['36.87', '5', '53.13'],
    fields: [
      { labelKey: 'angleA', kind: 'angle' },
      { labelKey: 'sideC', kind: 'side' },
      { labelKey: 'angleB', kind: 'angle' },
    ],
  },
  aas: {
    labelKey: 'modeAas',
    descKey: 'modeAasDesc',
    defaults: ['36.87', '53.13', '3'],
    fields: [
      { labelKey: 'angleA', kind: 'angle' },
      { labelKey: 'angleB', kind: 'angle' },
      { labelKey: 'sideA', kind: 'side' },
    ],
  },
};

type Preset = {
  id: string;
  labelKey: string;
  values: readonly [string, string, string];
};

const PRESETS: readonly Preset[] = [
  { id: '3-4-5', labelKey: 'preset345', values: ['3', '4', '5'] },
  { id: '5-5-5', labelKey: 'preset555', values: ['5', '5', '5'] },
  { id: '5-5-6', labelKey: 'preset556', values: ['5', '5', '6'] },
];

function fillTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
}

function getSideTypeLabel(ui: Record<string, string>, type: TriangleSideType): string {
  if (type === 'equilateral') return ui.sideEquilateral;
  if (type === 'isosceles') return ui.sideIsosceles;
  return ui.sideScalene;
}

function getAngleTypeLabel(ui: Record<string, string>, type: TriangleAngleType): string {
  if (type === 'right') return ui.angleRight;
  if (type === 'obtuse') return ui.angleObtuse;
  return ui.angleAcute;
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<TriangleMode>('sss');
  const [inputs, setInputs] = useState<readonly [string, string, string]>(['3', '4', '5']);

  const handleModeChange = (nextMode: TriangleMode) => {
    setMode(nextMode);
    setInputs(MODE_META[nextMode].defaults);
  };

  const handlePreset = (preset: Preset) => {
    setMode('sss');
    setInputs(preset.values);
  };

  const updateInput = (index: 0 | 1 | 2, value: string) => {
    setInputs((prev) => {
      const next: [string, string, string] = [prev[0], prev[1], prev[2]];
      next[index] = value;
      return next;
    });
  };

  const activeMeta = MODE_META[mode];
  const parsed = [
    parseTriangleInput(inputs[0]),
    parseTriangleInput(inputs[1]),
    parseTriangleInput(inputs[2]),
  ] as const;

  let errorMsg = '';
  let solution = null;

  if (parsed[0] === null || parsed[1] === null || parsed[2] === null) {
    errorMsg = ui.errorInvalidNumber;
  } else {
    const outOfBounds = activeMeta.fields.some((field, index) => {
      const val = parsed[index]!;
      return field.kind === 'side' ? val <= 0 || val > MAX_SIDE : val <= 0 || val >= 180;
    });

    if (outOfBounds) {
      errorMsg = ui.errorBounds;
    } else if (mode === 'sss' && breaksTriangleInequality(parsed[0], parsed[1], parsed[2])) {
      errorMsg = ui.errorTriangleInequality;
    } else if ((mode === 'asa' && parsed[0] + parsed[2] >= 180) || (mode === 'aas' && parsed[0] + parsed[1] >= 180)) {
      errorMsg = ui.errorAngleSum;
    } else {
      solution = solveTriangle(mode, parsed[0], parsed[1], parsed[2]);
      if (!solution) {
        errorMsg = ui.errorInvalidTriangle;
      }
    }
  }

  const diagram = solution ? computeTriangleDiagram(solution) : null;

  // Shows results with the page locale's separators; very large or small values stay exponential.
  const format = (value: number, decimals: number) => {
    // formatTriangleNumber has already rounded, so the locale formatter must not round again.
    const text = formatTriangleNumber(value, decimals);
    return text.includes('e') ? text : formatNumber(lang, Number(text), { maximumFractionDigits: 20 });
  };

  const aText = solution ? format(solution.a, 4) : '';
  const bText = solution ? format(solution.b, 4) : '';
  const cText = solution ? format(solution.c, 4) : '';
  const angleAText = solution ? format(solution.angleA, 2) : '';
  const angleBText = solution ? format(solution.angleB, 2) : '';
  const angleCText = solution ? format(solution.angleC, 2) : '';
  const areaText = solution ? format(solution.area, 4) : '';
  const perimeterText = solution ? format(solution.perimeter, 4) : '';
  const semiperimeterText = solution ? format(solution.semiperimeter, 4) : '';
  const heightAText = solution ? format(solution.heightA, 4) : '';
  const heightBText = solution ? format(solution.heightB, 4) : '';
  const heightCText = solution ? format(solution.heightC, 4) : '';
  const inradiusText = solution ? format(solution.inradius, 4) : '';
  const circumradiusText = solution ? format(solution.circumradius, 4) : '';

  const classificationText = solution
    ? fillTemplate(ui.classificationPattern, {
        angleType: getAngleTypeLabel(ui, solution.typeByAngles),
        sideType: getSideTypeLabel(ui, solution.typeBySides),
      })
    : '';

  const diagramAriaLabel = solution
    ? fillTemplate(ui.diagramAlt, {
        a: aText,
        b: bText,
        c: cText,
        angleA: angleAText,
        angleB: angleBText,
        angleC: angleCText,
      })
    : '';

  const summaryText = solution
    ? [
        `${ui.summaryTitle} (${ui[activeMeta.labelKey]})`,
        `${ui.areaLabel}: ${areaText}`,
        `${ui.perimeterLabel}: ${perimeterText}`,
        `${ui.semiperimeterLabel}: ${semiperimeterText}`,
        `${ui.sideA}: ${aText}`,
        `${ui.sideB}: ${bText}`,
        `${ui.sideC}: ${cText}`,
        `${ui.angleA}: ${angleAText}°`,
        `${ui.angleB}: ${angleBText}°`,
        `${ui.angleC}: ${angleCText}°`,
        `${ui.heightALabel}: ${heightAText}`,
        `${ui.heightBLabel}: ${heightBText}`,
        `${ui.heightCLabel}: ${heightCText}`,
        `${ui.inradiusLabel}: ${inradiusText}`,
        `${ui.circumradiusLabel}: ${circumradiusText}`,
        `${ui.classificationLabel}: ${classificationText}`,
      ].join('\n')
    : '';

  return (
    <div className="split">
      <div className="stack">
        <div className="stack">
          <span className="meta">{ui.modeLabel}</span>
          <div className="actions" role="group" aria-label={ui.modeLabel}>
            {MODE_ORDER.map((m) => (
              <button
                key={m}
                type="button"
                className="btn"
                aria-pressed={mode === m}
                onClick={() => handleModeChange(m)}
              >
                {ui[MODE_META[m].labelKey]}
              </button>
            ))}
          </div>
          <p className="meta">{ui[activeMeta.descKey]}</p>
        </div>

        <div className="stack">
          <h2>{ui.inputsHeading}</h2>
          {activeMeta.fields.map((field, index) => (
            <label key={`${mode}-${field.labelKey}`}>
              {ui[field.labelKey]}
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min={field.kind === 'angle' ? 0 : 0}
                max={field.kind === 'angle' ? 180 : MAX_SIDE}
                dir="ltr"
                value={inputs[index]}
                placeholder={activeMeta.defaults[index]}
                onChange={(e) => updateInput(index as 0 | 1 | 2, e.target.value)}
              />
              <span className="meta">{field.kind === 'side' ? ui.sideHint : ui.angleHint}</span>
            </label>
          ))}
        </div>

        <div className="stack">
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions">
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="btn"
                dir="ltr"
                onClick={() => handlePreset(preset)}
              >
                {ui[preset.labelKey]}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="stack panel">
        <h2>{ui.resultHeading}</h2>
        {errorMsg || !solution || !diagram ? (
          <p role="alert">{errorMsg || ui.errorInvalidTriangle}</p>
        ) : (
          <div className="stack" aria-live="polite">
            <div>
              <p className="meta">{ui.areaLabel}</p>
              <span className="stat" dir="ltr">
                {areaText}
              </span>
              <p className="meta">{classificationText}</p>
            </div>

            <div className="stack">
              <span className="meta">{ui.diagramLabel}</span>
              <div dir="ltr" style={{ maxWidth: '100%' }}>
                <svg
                  viewBox={`0 0 ${diagram.width} ${diagram.height}`}
                  role="img"
                  aria-label={diagramAriaLabel}
                  style={{ width: '100%', maxWidth: '320px', height: 'auto', display: 'block' }}
                >
                  <polygon
                    points={diagram.points}
                    fill="currentColor"
                    fillOpacity="0.1"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  {diagram.rightAngleMarker && (
                    <polyline
                      points={diagram.rightAngleMarker}
                      fill="none"
                      stroke="currentColor"
                      strokeOpacity="0.7"
                      strokeWidth="1.5"
                    />
                  )}
                  <circle cx={diagram.vertexA.x} cy={diagram.vertexA.y} r="3" fill="currentColor" />
                  <circle cx={diagram.vertexB.x} cy={diagram.vertexB.y} r="3" fill="currentColor" />
                  <circle cx={diagram.vertexC.x} cy={diagram.vertexC.y} r="3" fill="currentColor" />
                  <text
                    x={diagram.labelA.x}
                    y={diagram.labelA.y}
                    fill="currentColor"
                    fontSize="13"
                    fontWeight="600"
                    textAnchor="middle"
                    dominantBaseline="central"
                  >
                    A
                  </text>
                  <text
                    x={diagram.labelB.x}
                    y={diagram.labelB.y}
                    fill="currentColor"
                    fontSize="13"
                    fontWeight="600"
                    textAnchor="middle"
                    dominantBaseline="central"
                  >
                    B
                  </text>
                  <text
                    x={diagram.labelC.x}
                    y={diagram.labelC.y}
                    fill="currentColor"
                    fontSize="13"
                    fontWeight="600"
                    textAnchor="middle"
                    dominantBaseline="central"
                  >
                    C
                  </text>
                  <text
                    x={diagram.labelSideA.x}
                    y={diagram.labelSideA.y}
                    fill="currentColor"
                    fillOpacity="0.8"
                    fontSize="12"
                    fontStyle="italic"
                    textAnchor="middle"
                    dominantBaseline="central"
                  >
                    a
                  </text>
                  <text
                    x={diagram.labelSideB.x}
                    y={diagram.labelSideB.y}
                    fill="currentColor"
                    fillOpacity="0.8"
                    fontSize="12"
                    fontStyle="italic"
                    textAnchor="middle"
                    dominantBaseline="central"
                  >
                    b
                  </text>
                  <text
                    x={diagram.labelSideC.x}
                    y={diagram.labelSideC.y}
                    fill="currentColor"
                    fillOpacity="0.8"
                    fontSize="12"
                    fontStyle="italic"
                    textAnchor="middle"
                    dominantBaseline="central"
                  >
                    c
                  </text>
                </svg>
              </div>
            </div>

            <div className="table-scroll">
              <table>
                <tbody>
                  <tr>
                    <th scope="row">{ui.sideA}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {aText}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.sideB}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {bText}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.sideC}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {cText}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.angleA}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {angleAText}°
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.angleB}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {angleBText}°
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.angleC}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {angleCText}°
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.perimeterLabel}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {perimeterText}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.semiperimeterLabel}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {semiperimeterText}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.heightALabel}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {heightAText}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.heightBLabel}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {heightBText}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.heightCLabel}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {heightCText}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.inradiusLabel}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {inradiusText}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.circumradiusLabel}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {circumradiusText}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.classificationLabel}</th>
                    <td>{classificationText}</td>
                  </tr>
                </tbody>
              </table>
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
