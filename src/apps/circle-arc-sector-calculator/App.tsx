import { useState } from 'react';
import { Copy } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  angleToRadians,
  computeCircleDiagram,
  formatCircleNumber,
  maxAngleForUnit,
  MAX_RADIUS,
  parseCircleInput,
  radiansToAngle,
  solveCircle,
  type AngleUnit,
  type ArcType,
  type CircleErrorCode,
  type CircleFormulaId,
  type CircleMode,
} from './circle';

type FieldKind = 'positive' | 'angle' | 'arc' | 'chord' | 'sagitta' | 'sectorArea';

type ModeField = {
  labelKey: string;
  kind: FieldKind;
};

type ModeConfig = {
  labelKey: string;
  descKey: string;
  defaults: readonly [string, string];
  fields: readonly [ModeField, ModeField];
  hasAngleInput: boolean;
  hasBranchToggle: boolean;
};

const MODE_ORDER: readonly CircleMode[] = [
  'r-theta',
  'd-theta',
  'r-arc',
  'r-chord',
  'r-sagitta',
  'chord-sagitta',
  'r-sector',
  'arc-theta',
];

const ANGLE_UNITS: readonly AngleUnit[] = ['deg', 'rad', 'gon'];

const ANGLE_UNIT_LABEL_KEYS: Record<AngleUnit, string> = {
  deg: 'unitDeg',
  rad: 'unitRad',
  gon: 'unitGon',
};

const ANGLE_UNIT_SYMBOLS: Record<AngleUnit, string> = {
  deg: '°',
  rad: 'rad',
  gon: 'gon',
};

const MODE_META: Record<CircleMode, ModeConfig> = {
  'r-theta': {
    labelKey: 'modeRTheta',
    descKey: 'modeRThetaDesc',
    defaults: ['10', '90'],
    fields: [
      { labelKey: 'fieldRadius', kind: 'positive' },
      { labelKey: 'fieldAngle', kind: 'angle' },
    ],
    hasAngleInput: true,
    hasBranchToggle: false,
  },
  'd-theta': {
    labelKey: 'modeDTheta',
    descKey: 'modeDThetaDesc',
    defaults: ['20', '90'],
    fields: [
      { labelKey: 'fieldDiameter', kind: 'positive' },
      { labelKey: 'fieldAngle', kind: 'angle' },
    ],
    hasAngleInput: true,
    hasBranchToggle: false,
  },
  'r-arc': {
    labelKey: 'modeRArc',
    descKey: 'modeRArcDesc',
    defaults: ['10', '15.708'],
    fields: [
      { labelKey: 'fieldRadius', kind: 'positive' },
      { labelKey: 'fieldArc', kind: 'arc' },
    ],
    hasAngleInput: false,
    hasBranchToggle: false,
  },
  'r-chord': {
    labelKey: 'modeRChord',
    descKey: 'modeRChordDesc',
    defaults: ['10', '14.1421'],
    fields: [
      { labelKey: 'fieldRadius', kind: 'positive' },
      { labelKey: 'fieldChord', kind: 'chord' },
    ],
    hasAngleInput: false,
    hasBranchToggle: true,
  },
  'r-sagitta': {
    labelKey: 'modeRSagitta',
    descKey: 'modeRSagittaDesc',
    defaults: ['10', '2.9289'],
    fields: [
      { labelKey: 'fieldRadius', kind: 'positive' },
      { labelKey: 'fieldSagitta', kind: 'sagitta' },
    ],
    hasAngleInput: false,
    hasBranchToggle: false,
  },
  'chord-sagitta': {
    labelKey: 'modeChordSagitta',
    descKey: 'modeChordSagittaDesc',
    defaults: ['12', '2'],
    fields: [
      { labelKey: 'fieldChord', kind: 'positive' },
      { labelKey: 'fieldSagitta', kind: 'positive' },
    ],
    hasAngleInput: false,
    hasBranchToggle: false,
  },
  'r-sector': {
    labelKey: 'modeRSector',
    descKey: 'modeRSectorDesc',
    defaults: ['10', '78.5398'],
    fields: [
      { labelKey: 'fieldRadius', kind: 'positive' },
      { labelKey: 'fieldSectorArea', kind: 'sectorArea' },
    ],
    hasAngleInput: false,
    hasBranchToggle: false,
  },
  'arc-theta': {
    labelKey: 'modeArcTheta',
    descKey: 'modeArcThetaDesc',
    defaults: ['15.708', '90'],
    fields: [
      { labelKey: 'fieldArc', kind: 'positive' },
      { labelKey: 'fieldAngle', kind: 'angle' },
    ],
    hasAngleInput: true,
    hasBranchToggle: false,
  },
};

type Preset = {
  id: string;
  labelKey: string;
  mode: CircleMode;
  values: readonly [string, string];
  angleUnit?: AngleUnit;
};

const PRESETS: readonly Preset[] = [
  { id: 'quarter', labelKey: 'presetQuarter', mode: 'r-theta', values: ['10', '90'], angleUnit: 'deg' },
  { id: 'semi', labelKey: 'presetSemi', mode: 'r-theta', values: ['10', '180'], angleUnit: 'deg' },
  { id: 'wedge60', labelKey: 'presetWedge60', mode: 'r-theta', values: ['10', '60'], angleUnit: 'deg' },
  { id: 'arch', labelKey: 'presetArch', mode: 'chord-sagitta', values: ['12', '2'] },
  { id: 'full', labelKey: 'presetFull', mode: 'r-theta', values: ['10', '360'], angleUnit: 'deg' },
];

const ERROR_KEY_MAP: Record<CircleErrorCode, string> = {
  invalidNumber: 'errorInvalidNumber',
  nonPositive: 'errorNonPositive',
  radiusOutOfBounds: 'errorRadiusOutOfBounds',
  angleOutOfBounds: 'errorAngleOutOfBounds',
  arcTooLong: 'errorArcTooLong',
  chordTooLong: 'errorChordTooLong',
  sagittaTooLarge: 'errorSagittaTooLarge',
  sectorAreaTooLarge: 'errorSectorAreaTooLarge',
  geometryInvalid: 'errorGeometryInvalid',
};

const ARC_TYPE_KEY_MAP: Record<ArcType, string> = {
  minor: 'arcTypeMinor',
  semicircle: 'arcTypeSemicircle',
  major: 'arcTypeMajor',
  full: 'arcTypeFull',
};

const FORMULA_LABEL_KEY_MAP: Record<CircleFormulaId, string> = {
  radius: 'formulaRadius',
  diameter: 'formulaDiameter',
  angle: 'formulaAngle',
  circumference: 'formulaCircumference',
  circleArea: 'formulaCircleArea',
  arcLength: 'formulaArcLength',
  chordLength: 'formulaChordLength',
  sagitta: 'formulaSagitta',
  apothem: 'formulaApothem',
  sectorArea: 'formulaSectorArea',
  segmentArea: 'formulaSegmentArea',
};

function fillTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
}

function getHintText(ui: Record<string, string>, kind: FieldKind, unit: AngleUnit): string {
  if (kind === 'angle') {
    if (unit === 'rad') return ui.hintAngleRad;
    if (unit === 'gon') return ui.hintAngleGon;
    return ui.hintAngleDeg;
  }
  if (kind === 'arc') return ui.hintArc;
  if (kind === 'chord') return ui.hintChord;
  if (kind === 'sagitta') return ui.hintSagitta;
  if (kind === 'sectorArea') return ui.hintSectorArea;
  return ui.hintPositive;
}

export default function App({ ui, common }: AppProps) {
  const [mode, setMode] = useState<CircleMode>('r-theta');
  const [angleUnit, setAngleUnit] = useState<AngleUnit>('deg');
  const [preferMajor, setPreferMajor] = useState<boolean>(false);
  const [inputs, setInputs] = useState<readonly [string, string]>(['10', '90']);

  const [showSector, setShowSector] = useState<boolean>(true);
  const [showSegment, setShowSegment] = useState<boolean>(true);
  const [showSagitta, setShowSagitta] = useState<boolean>(true);
  const [showLabels, setShowLabels] = useState<boolean>(true);

  const handleModeChange = (nextMode: CircleMode) => {
    const nextMeta = MODE_META[nextMode];
    let secondDefault = nextMeta.defaults[1];
    if (nextMeta.hasAngleInput && angleUnit !== 'deg') {
      const degVal = Number(secondDefault);
      secondDefault = formatCircleNumber(radiansToAngle(angleToRadians(degVal, 'deg'), angleUnit), 6);
    }
    setMode(nextMode);
    setPreferMajor(false);
    setInputs([nextMeta.defaults[0], secondDefault]);
  };

  const handleAngleUnitChange = (nextUnit: AngleUnit) => {
    if (nextUnit === angleUnit) return;
    if (MODE_META[mode].hasAngleInput) {
      const currentVal = parseCircleInput(inputs[1]);
      if (currentVal !== null && currentVal > 0) {
        const rad = angleToRadians(currentVal, angleUnit);
        const converted = radiansToAngle(rad, nextUnit);
        setInputs([inputs[0], formatCircleNumber(converted, 6)]);
      }
    }
    setAngleUnit(nextUnit);
  };

  const handlePreset = (preset: Preset) => {
    setMode(preset.mode);
    setPreferMajor(false);
    if (preset.angleUnit) {
      setAngleUnit(preset.angleUnit);
    }
    setInputs(preset.values);
  };

  const updateInput = (index: 0 | 1, value: string) => {
    setInputs((prev) => (index === 0 ? [value, prev[1]] : [prev[0], value]));
  };

  const activeMeta = MODE_META[mode];
  const parsed0 = parseCircleInput(inputs[0]);
  const parsed1 = parseCircleInput(inputs[1]);

  const result =
    parsed0 === null || parsed1 === null
      ? ({ ok: false, error: 'invalidNumber' } as const)
      : solveCircle(mode, parsed0, parsed1, { angleUnit, preferMajor });

  const errorMessage = !result.ok ? ui[ERROR_KEY_MAP[result.error]] : '';
  const solution = result.ok ? result.solution : null;
  const diagram = solution ? computeCircleDiagram(solution) : null;

  const rText = solution ? formatCircleNumber(solution.radius, 4) : '';
  const dText = solution ? formatCircleNumber(solution.diameter, 4) : '';
  const cCircText = solution ? formatCircleNumber(solution.circumference, 4) : '';
  const areaText = solution ? formatCircleNumber(solution.circleArea, 4) : '';
  const degText = solution ? formatCircleNumber(solution.angleDeg, 2) : '';
  const radText = solution ? formatCircleNumber(solution.angleRad, 4) : '';
  const gonText = solution ? formatCircleNumber(solution.angleGon, 2) : '';
  const turnsText = solution ? formatCircleNumber(solution.turns, 4) : '';
  const pctText = solution ? formatCircleNumber(solution.turns * 100, 1) : '';
  const arcText = solution ? formatCircleNumber(solution.arcLength, 4) : '';
  const chordText = solution ? formatCircleNumber(solution.chordLength, 4) : '';
  const sagittaText = solution ? formatCircleNumber(solution.sagitta, 4) : '';
  const apothemText = solution ? formatCircleNumber(solution.apothem, 4) : '';
  const signedApothemText = solution ? formatCircleNumber(solution.signedApothem, 4) : '';
  const sectorAreaText = solution ? formatCircleNumber(solution.sectorArea, 4) : '';
  const segmentAreaText = solution ? formatCircleNumber(solution.segmentArea, 4) : '';
  const sectorPerimText = solution ? formatCircleNumber(solution.sectorPerimeter, 4) : '';
  const segmentPerimText = solution ? formatCircleNumber(solution.segmentPerimeter, 4) : '';

  const angleValueDisplay = solution
    ? `${degText}° · ${radText} rad${solution.piRatio ? ` (${solution.piRatio})` : ''} · ${gonText} gon · ${turnsText} ${ui.turnsUnit}`
    : '';

  const arcTypeLabel = solution ? ui[ARC_TYPE_KEY_MAP[solution.arcType]] : '';
  const shareLabel = solution ? fillTemplate(ui.shareOfCircle, { pct: pctText }) : '';

  const diagramAriaLabel = solution
    ? fillTemplate(ui.diagramAlt, {
        r: rText,
        deg: degText,
        s: arcText,
        c: chordText,
        h: sagittaText,
        a: apothemText,
      })
    : '';

  const summaryText = solution
    ? [
        `${ui.summaryTitle} (${ui[activeMeta.labelKey]})`,
        `${ui.propRadius}: ${rText}`,
        `${ui.propDiameter}: ${dText}`,
        `${ui.propCircumference}: ${cCircText}`,
        `${ui.propCircleArea}: ${areaText}`,
        `${ui.propAngle}: ${angleValueDisplay}`,
        `${ui.propArcLength}: ${arcText}`,
        `${ui.propChordLength}: ${chordText}`,
        `${ui.propSagitta}: ${sagittaText}`,
        `${ui.propApothem}: ${apothemText}`,
        `${ui.propSectorArea}: ${sectorAreaText}`,
        `${ui.propSegmentArea}: ${segmentAreaText}`,
        `${ui.propSectorPerimeter}: ${sectorPerimText}`,
        `${ui.propSegmentPerimeter}: ${segmentPerimText}`,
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
                dir="ltr"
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
          <span className="meta">{ui.angleUnitLabel}</span>
          <div className="actions" role="group" aria-label={ui.angleUnitLabel}>
            {ANGLE_UNITS.map((unit) => (
              <button
                key={unit}
                type="button"
                className="btn"
                dir="ltr"
                aria-pressed={angleUnit === unit}
                onClick={() => handleAngleUnitChange(unit)}
              >
                {ui[ANGLE_UNIT_LABEL_KEYS[unit]]}
              </button>
            ))}
          </div>
        </div>

        <div className="stack">
          <h2>{ui.inputsHeading}</h2>
          <div className="pair">
            {activeMeta.fields.map((field, index) => (
              <label key={`${mode}-${field.labelKey}`}>
                {field.kind === 'angle'
                  ? `${ui[field.labelKey]} (${ANGLE_UNIT_SYMBOLS[angleUnit]})`
                  : ui[field.labelKey]}
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min={0}
                  max={field.kind === 'angle' ? maxAngleForUnit(angleUnit) : MAX_RADIUS * 2}
                  dir="ltr"
                  value={inputs[index]}
                  placeholder={activeMeta.defaults[index]}
                  onChange={(e) => updateInput(index as 0 | 1, e.target.value)}
                />
                <span className="meta">{getHintText(ui, field.kind, angleUnit)}</span>
              </label>
            ))}
          </div>

          {activeMeta.hasBranchToggle && (
            <div className="stack">
              <span className="meta">{ui.arcBranchLabel}</span>
              <div className="actions" role="group" aria-label={ui.arcBranchLabel}>
                <button
                  type="button"
                  className="btn"
                  aria-pressed={!preferMajor}
                  onClick={() => setPreferMajor(false)}
                >
                  {ui.branchMinor}
                </button>
                <button
                  type="button"
                  className="btn"
                  aria-pressed={preferMajor}
                  onClick={() => setPreferMajor(true)}
                >
                  {ui.branchMajor}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="stack">
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions">
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="btn"
                onClick={() => handlePreset(preset)}
              >
                {ui[preset.labelKey]}
              </button>
            ))}
          </div>
        </div>

        <div className="stack">
          <span className="meta">{ui.layersLabel}</span>
          <div className="actions" role="group" aria-label={ui.layersLabel}>
            <button
              type="button"
              className="btn"
              aria-pressed={showSector}
              onClick={() => setShowSector((v) => !v)}
            >
              {ui.layerSector}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={showSegment}
              onClick={() => setShowSegment((v) => !v)}
            >
              {ui.layerSegment}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={showSagitta}
              onClick={() => setShowSagitta((v) => !v)}
            >
              {ui.layerSagitta}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={showLabels}
              onClick={() => setShowLabels((v) => !v)}
            >
              {ui.layerLabels}
            </button>
          </div>
        </div>
      </div>

      <div className="stack panel">
        <h2>{ui.resultHeading}</h2>
        {errorMessage || !solution || !diagram ? (
          <p role="alert">{errorMessage || ui.errorGeometryInvalid}</p>
        ) : (
          <div className="stack" aria-live="polite">
            <div className="pair">
              <div>
                <p className="meta">{ui.statArc}</p>
                <span className="stat" dir="ltr" style={{ overflowWrap: 'anywhere' }}>
                  {arcText}
                </span>
              </div>
              <div>
                <p className="meta">{ui.statSectorArea}</p>
                <span className="stat" dir="ltr" style={{ overflowWrap: 'anywhere' }}>
                  {sectorAreaText}
                </span>
              </div>
            </div>

            <div className="pair">
              <div>
                <p className="meta">{ui.statChord}</p>
                <span className="stat" dir="ltr" style={{ overflowWrap: 'anywhere' }}>
                  {chordText}
                </span>
              </div>
              <div>
                <p className="meta">{ui.statSagitta}</p>
                <span className="stat" dir="ltr" style={{ overflowWrap: 'anywhere' }}>
                  {sagittaText}
                </span>
              </div>
            </div>

            <div className="row">
              <span className="meta">{arcTypeLabel}</span>
              <span className="meta" dir="ltr">
                {shareLabel}
                {solution.piRatio ? ` · ${solution.piRatio} rad` : ''}
              </span>
            </div>

            <div className="stack">
              <span className="meta">{ui.diagramLabel}</span>
              <div dir="ltr" style={{ maxWidth: '100%' }}>
                <svg
                  viewBox={`0 0 ${diagram.width} ${diagram.height}`}
                  role="img"
                  aria-label={diagramAriaLabel}
                  style={{
                    width: '100%',
                    maxWidth: '340px',
                    height: 'auto',
                    display: 'block',
                    direction: 'ltr',
                  }}
                >
                  <circle
                    cx={diagram.cx}
                    cy={diagram.cy}
                    r={diagram.r}
                    fill="none"
                    stroke="currentColor"
                    strokeOpacity="0.25"
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                  />

                  {showSector && (
                    <path
                      d={diagram.sectorPath}
                      fill="#2563eb"
                      fillOpacity="0.14"
                      stroke="#2563eb"
                      strokeOpacity="0.45"
                      strokeWidth="1.25"
                    />
                  )}

                  {showSegment && (
                    <path
                      d={diagram.segmentPath}
                      fill="#0d9488"
                      fillOpacity="0.24"
                      stroke="none"
                    />
                  )}

                  {showSector && !diagram.isFull && (
                    <>
                      <line
                        x1={diagram.cx}
                        y1={diagram.cy}
                        x2={diagram.p1.x}
                        y2={diagram.p1.y}
                        stroke="#2563eb"
                        strokeWidth="1.75"
                      />
                      <line
                        x1={diagram.cx}
                        y1={diagram.cy}
                        x2={diagram.p2.x}
                        y2={diagram.p2.y}
                        stroke="#2563eb"
                        strokeWidth="1.75"
                      />
                    </>
                  )}

                  <path
                    d={diagram.arcPath}
                    fill="none"
                    stroke="#2563eb"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />

                  {diagram.angleArcPath && (
                    <path
                      d={diagram.angleArcPath}
                      fill="none"
                      stroke="#d97706"
                      strokeWidth="2"
                    />
                  )}

                  {diagram.chordLine && (
                    <line
                      x1={diagram.chordLine.x1}
                      y1={diagram.chordLine.y1}
                      x2={diagram.chordLine.x2}
                      y2={diagram.chordLine.y2}
                      stroke="#0f766e"
                      strokeWidth="2.5"
                    />
                  )}

                  {showSagitta && (
                    <>
                      {diagram.apothemLine && (
                        <line
                          x1={diagram.apothemLine.x1}
                          y1={diagram.apothemLine.y1}
                          x2={diagram.apothemLine.x2}
                          y2={diagram.apothemLine.y2}
                          stroke="currentColor"
                          strokeOpacity="0.7"
                          strokeWidth="1.75"
                          strokeDasharray="4 3"
                        />
                      )}
                      <line
                        x1={diagram.sagittaLine.x1}
                        y1={diagram.sagittaLine.y1}
                        x2={diagram.sagittaLine.x2}
                        y2={diagram.sagittaLine.y2}
                        stroke="#dc2626"
                        strokeWidth="2.25"
                      />
                      {diagram.rightAngleMarker && (
                        <polyline
                          points={diagram.rightAngleMarker}
                          fill="none"
                          stroke="currentColor"
                          strokeOpacity="0.65"
                          strokeWidth="1.25"
                        />
                      )}
                    </>
                  )}

                  <circle cx={diagram.cx} cy={diagram.cy} r="3.5" fill="currentColor" />
                  {!diagram.isFull && (
                    <>
                      <circle cx={diagram.p1.x} cy={diagram.p1.y} r="3.5" fill="#2563eb" />
                      <circle cx={diagram.p2.x} cy={diagram.p2.y} r="3.5" fill="#2563eb" />
                    </>
                  )}
                  <circle cx={diagram.apex.x} cy={diagram.apex.y} r="2.75" fill="#dc2626" />

                  {showLabels && (
                    <>
                      <text
                        x={diagram.labelArc.x}
                        y={diagram.labelArc.y}
                        fill="#2563eb"
                        fontSize="12"
                        fontWeight="700"
                        textAnchor="middle"
                        dominantBaseline="central"
                      >
                        s = {arcText}
                      </text>
                      {diagram.labelChord && (
                        <text
                          x={diagram.labelChord.x}
                          y={diagram.labelChord.y}
                          fill="#0f766e"
                          fontSize="11.5"
                          fontWeight="600"
                          textAnchor="middle"
                          dominantBaseline="central"
                        >
                          c = {chordText}
                        </text>
                      )}
                      {showSagitta && (
                        <text
                          x={diagram.labelSagitta.x}
                          y={diagram.labelSagitta.y}
                          fill="#dc2626"
                          fontSize="11.5"
                          fontWeight="600"
                          textAnchor="start"
                          dominantBaseline="central"
                        >
                          h
                        </text>
                      )}
                      {showSagitta && diagram.labelApothem && (
                        <text
                          x={diagram.labelApothem.x}
                          y={diagram.labelApothem.y}
                          fill="currentColor"
                          fillOpacity="0.85"
                          fontSize="11.5"
                          fontWeight="600"
                          textAnchor="end"
                          dominantBaseline="central"
                        >
                          a
                        </text>
                      )}
                      {!diagram.isFull && (
                        <text
                          x={diagram.labelRadius.x}
                          y={diagram.labelRadius.y}
                          fill="#2563eb"
                          fontSize="11.5"
                          fontWeight="600"
                          textAnchor="start"
                          dominantBaseline="central"
                        >
                          r
                        </text>
                      )}
                      <text
                        x={diagram.labelAngle.x}
                        y={diagram.labelAngle.y}
                        fill="#d97706"
                        fontSize="11.5"
                        fontWeight="700"
                        textAnchor="middle"
                        dominantBaseline="central"
                      >
                        {degText}°
                      </text>
                      <text
                        x={diagram.labelCenter.x}
                        y={diagram.labelCenter.y}
                        fill="currentColor"
                        fontSize="11"
                        fontWeight="600"
                        textAnchor="middle"
                        dominantBaseline="central"
                      >
                        O
                      </text>
                    </>
                  )}
                </svg>
              </div>
            </div>

            <div className="stack">
              <h3>{ui.propsHeading}</h3>
              <div className="table-scroll">
                <table>
                  <tbody>
                    <tr>
                      <th scope="row">{ui.propRadius}</th>
                      <td>
                        <code className="output" dir="ltr">
                          {rText}
                        </code>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.propDiameter}</th>
                      <td>
                        <code className="output" dir="ltr">
                          {dText}
                        </code>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.propCircumference}</th>
                      <td>
                        <code className="output" dir="ltr">
                          {cCircText}
                        </code>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.propCircleArea}</th>
                      <td>
                        <code className="output" dir="ltr">
                          {areaText}
                        </code>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.propAngle}</th>
                      <td>
                        <code className="output" dir="ltr">
                          {angleValueDisplay}
                        </code>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.propArcLength}</th>
                      <td>
                        <code className="output" dir="ltr">
                          {arcText}
                        </code>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.propChordLength}</th>
                      <td>
                        <code className="output" dir="ltr">
                          {chordText}
                        </code>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.propSagitta}</th>
                      <td>
                        <code className="output" dir="ltr">
                          {sagittaText}
                        </code>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.propApothem}</th>
                      <td>
                        <code className="output" dir="ltr">
                          {apothemText}
                          {solution.signedApothem < -1e-6
                            ? ` (${fillTemplate(ui.reflexApothemNote, { val: signedApothemText })})`
                            : ''}
                        </code>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.propSectorArea}</th>
                      <td>
                        <code className="output" dir="ltr">
                          {sectorAreaText}
                        </code>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.propSegmentArea}</th>
                      <td>
                        <code className="output" dir="ltr">
                          {segmentAreaText}
                        </code>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.propSectorPerimeter}</th>
                      <td>
                        <code className="output" dir="ltr">
                          {sectorPerimText}
                        </code>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.propSegmentPerimeter}</th>
                      <td>
                        <code className="output" dir="ltr">
                          {segmentPerimText}
                        </code>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <details className="stack">
              <summary>{ui.formulasHeading}</summary>
              <div className="table-scroll">
                <table>
                  <tbody>
                    {solution.formulas.map((step) => (
                      <tr key={step.id}>
                        <th scope="row">{ui[FORMULA_LABEL_KEY_MAP[step.id]]}</th>
                        <td>
                          <code className="output" dir="ltr">
                            {step.expression}
                          </code>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>

            <div className="actions">
              <Copy common={common} text={summaryText} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
