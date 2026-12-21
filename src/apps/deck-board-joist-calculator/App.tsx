import { useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCalculator,
  IconInfoCircle,
  IconLayoutGrid,
  IconRefresh,
  IconStack2,
  IconTable,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  BOARD_PROFILES,
  buildBomCsv,
  buildBomRows,
  buildBomText,
  calculateDeck,
  convertDeckUnitSystem,
  DEFAULT_DECK_CONFIG,
  getLengthPresets,
  inchesToUnitLength,
  MAX_DIM_FT,
  MAX_DIM_M,
  MAX_WASTE_PCT,
  MIN_DIM_FT,
  MIN_DIM_M,
  MIN_WASTE_PCT,
  round2,
  type BoardGapPreset,
  type BoardProfileId,
  type BomExportLabels,
  type CurrencyCode,
  type DeckBlueprint,
  type DeckConfig,
  type DeckOrientation,
  type DeckShape,
  type DeckValidationError,
  type DeckWarningCode,
  type FastenerType,
  type JoistSpacingPreset,
  type PictureFrameMode,
  type UnitSystem,
} from './deck';

type BlueprintView = 'decking' | 'framing';

const CURRENCY_OPTIONS: readonly { code: CurrencyCode; symbol: string }[] = [
  { code: 'USD', symbol: '$' },
  { code: 'EUR', symbol: '€' },
  { code: 'GBP', symbol: '£' },
  { code: 'VND', symbol: '₫' },
];

function formatTpl(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  );
}

function currencySymbol(code: CurrencyCode): string {
  return CURRENCY_OPTIONS.find((c) => c.code === code)?.symbol ?? '$';
}

function formatMoney(lang: AppProps['lang'], amount: number, code: CurrencyCode): string {
  const digits = code === 'VND' ? 0 : 2;
  const formatted = formatNumber(lang, amount, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  const sym = currencySymbol(code);
  return code === 'VND' ? `${formatted} ${sym}` : `${sym}${formatted}`;
}

function boardProfileLabel(id: BoardProfileId, ui: Record<string, string>): string {
  switch (id) {
    case '5/4x6':
      return ui.board54x6;
    case '2x6':
      return ui.board2x6;
    case '2x4':
      return ui.board2x4;
    case 'composite-5.5':
      return ui.boardComposite;
    case 'metric-140':
      return ui.boardMetric140;
    case 'metric-120':
      return ui.boardMetric120;
  }
}

function validationErrorText(error: DeckValidationError, ui: Record<string, string>): string {
  switch (error) {
    case 'invalid_width':
      return ui.errInvalidWidth;
    case 'invalid_depth':
      return ui.errInvalidDepth;
    case 'invalid_ext_width':
      return ui.errInvalidExtWidth;
    case 'ext_width_too_wide':
      return ui.errExtWidthTooWide;
    case 'invalid_ext_depth':
      return ui.errInvalidExtDepth;
    case 'invalid_gap':
      return ui.errInvalidGap;
    case 'invalid_waste':
      return ui.errInvalidWaste;
    case 'invalid_board_length':
      return ui.errInvalidBoardLength;
    case 'deck_too_small_for_border':
      return ui.errTooSmallForBorder;
    case 'invalid_price':
      return ui.errInvalidPrice;
  }
}

function warningText(code: DeckWarningCode, ui: Record<string, string>): string {
  switch (code) {
    case 'composite_diagonal_12':
      return ui.warnCompositeDiag12;
    case 'composite_24_unsupported':
      return ui.warnComposite24;
    case 'wood_diagonal_spacing':
      return ui.warnWoodDiag;
    case 'perpendicular_framing':
      return ui.warnPerpendicular;
    case 'picture_frame_blocking':
      return ui.warnPictureFrame;
    case 'long_joist_span':
      return ui.warnLongSpan;
  }
}

function joistSpacingLabel(
  preset: JoistSpacingPreset,
  unitSystem: UnitSystem,
  ui: Record<string, string>,
): string {
  if (unitSystem === 'imperial') {
    if (preset === '12') return ui.spacing12Imp;
    if (preset === '16') return ui.spacing16Imp;
    return ui.spacing24Imp;
  }
  if (preset === '12') return ui.spacing12Met;
  if (preset === '16') return ui.spacing16Met;
  return ui.spacing24Met;
}

function pointsAttr(pts: { x: number; y: number }[], scale: number, ox: number, oy: number): string {
  return pts.map((p) => `${(ox + p.x * scale).toFixed(2)},${(oy + p.y * scale).toFixed(2)}`).join(' ');
}

function DeckBlueprintSvg({
  blueprint,
  view,
  unitSystem,
  lang,
  areaLabel,
  ui,
}: {
  blueprint: DeckBlueprint;
  view: BlueprintView;
  unitSystem: UnitSystem;
  lang: AppProps['lang'];
  areaLabel: string;
  ui: Record<string, string>;
}) {
  const vbWidth = 640;
  const vbHeight = 440;
  const padTop = 58;
  const padBottom = 56;
  const padSide = 68;

  const availW = vbWidth - padSide * 2;
  const availH = vbHeight - padTop - padBottom;
  const scale = Math.min(availW / blueprint.boxWidthIn, availH / blueprint.boxDepthIn);

  const drawW = blueprint.boxWidthIn * scale;
  const drawH = blueprint.boxDepthIn * scale;
  const ox = (vbWidth - drawW) / 2;
  const oy = padTop + (availH - drawH) / 2;

  const lenUnit = unitSystem === 'imperial' ? ui.unitFt : ui.unitM;
  const fmtDim = (inches: number): string =>
    `${formatNumber(lang, round2(inchesToUnitLength(inches, unitSystem)), {
      maximumFractionDigits: 2,
    })} ${lenUnit}`;

  const { widthIn, depthIn, extWidthIn, extDepthIn, shape } = blueprint.dimensionMeta;
  const wingX = ox + (widthIn - extWidthIn) * scale;
  const mainBottomY = oy + depthIn * scale;
  const totalBottomY = oy + (depthIn + extDepthIn) * scale;

  const ariaLabel = formatTpl(
    view === 'decking' ? ui.blueprintAriaDecking : ui.blueprintAriaFraming,
    { area: areaLabel },
  );

  const strokeLine = 'var(--line, #cbd5e1)';
  const textFill = 'var(--ink, #1e293b)';
  const mutedFill = 'var(--muted, #64748b)';
  const accentStroke = 'var(--accent, #2563eb)';

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox={`0 0 ${vbWidth} ${vbHeight}`}
      style={{
        width: '100%',
        height: 'auto',
        display: 'block',
        background: 'var(--bg-soft, #f8fafc)',
        border: '1px solid var(--line, #cbd5e1)',
        borderRadius: '10px',
      }}
    >
      <defs>
        <pattern
          id="deck-ledger-hatch"
          width="8"
          height="8"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <line x1="0" y1="0" x2="0" y2="8" stroke="#64748b" strokeWidth="2" opacity="0.55" />
        </pattern>
      </defs>

      {/* House ledger wall strip above y=0 */}
      <rect
        x={ox - 10}
        y={oy - 14}
        width={drawW + 20}
        height={14}
        fill="url(#deck-ledger-hatch)"
        stroke="#475569"
        strokeWidth="1.2"
      />
      <text
        x={ox + drawW / 2}
        y={oy - 22}
        textAnchor="middle"
        fontSize="11"
        fontWeight="700"
        fill={textFill}
      >
        {ui.legendLedger} · {fmtDim(widthIn)}
      </text>

      {/* Deck footprint fill */}
      <polygon
        points={pointsAttr(blueprint.outline, scale, ox, oy)}
        fill={view === 'decking' ? '#fef3c7' : '#f1f5f9'}
        stroke="#334155"
        strokeWidth="1.6"
      />

      {view === 'decking' ? (
        <g>
          {/* Picture-frame border bands */}
          {blueprint.borderBands.map((band, idx) => (
            <rect
              key={`border-${idx}`}
              x={ox + band.x * scale}
              y={oy + band.y * scale}
              width={Math.max(1, band.w * scale)}
              height={Math.max(1, band.h * scale)}
              fill="#b45309"
              opacity="0.32"
              stroke="#92400e"
              strokeWidth="0.6"
            />
          ))}

          {/* Board centerlines */}
          {blueprint.boardSegments.map((seg, idx) => (
            <line
              key={`board-${idx}`}
              x1={ox + seg.x1 * scale}
              y1={oy + seg.y1 * scale}
              x2={ox + seg.x2 * scale}
              y2={oy + seg.y2 * scale}
              stroke="#92400e"
              strokeWidth="1.1"
              opacity="0.82"
            />
          ))}

          {/* Re-stroke infield boundary if picture-framed */}
          {blueprint.borderBands.length > 0 && (
            <polygon
              points={pointsAttr(blueprint.infieldOutline, scale, ox, oy)}
              fill="none"
              stroke="#78350f"
              strokeWidth="1"
            />
          )}
        </g>
      ) : (
        <g>
          {/* Beams (double-ply) */}
          {blueprint.beams.map((beam, idx) => (
            <line
              key={`beam-${idx}`}
              x1={ox + beam.x1 * scale}
              y1={oy + beam.y1 * scale}
              x2={ox + beam.x2 * scale}
              y2={oy + beam.y2 * scale}
              stroke="#b45309"
              strokeWidth="5"
              strokeLinecap="round"
              opacity="0.8"
            />
          ))}

          {/* Field joists */}
          {blueprint.joists.map((joist, idx) => (
            <line
              key={`joist-${idx}`}
              x1={ox + joist.x1 * scale}
              y1={oy + joist.y1 * scale}
              x2={ox + joist.x2 * scale}
              y2={oy + joist.y2 * scale}
              stroke={accentStroke}
              strokeWidth="1.3"
            />
          ))}

          {/* Concrete footings / piers */}
          {blueprint.footings.map((pt, idx) => (
            <g key={`foot-${idx}`}>
              <circle
                cx={ox + pt.x * scale}
                cy={oy + pt.y * scale}
                r="6.5"
                fill="#ffffff"
                stroke="#0f172a"
                strokeWidth="2"
              />
              <circle cx={ox + pt.x * scale} cy={oy + pt.y * scale} r="2.2" fill="#0f172a" />
            </g>
          ))}
        </g>
      )}

      {/* Re-stroke bold outer perimeter */}
      <polygon
        points={pointsAttr(blueprint.outline, scale, ox, oy)}
        fill="none"
        stroke="#0f172a"
        strokeWidth="1.8"
      />

      {/* Strong ledger contact line */}
      <line
        x1={ox + blueprint.ledger.x1 * scale}
        y1={oy + blueprint.ledger.y1 * scale}
        x2={ox + blueprint.ledger.x2 * scale}
        y2={oy + blueprint.ledger.y2 * scale}
        stroke="#0f172a"
        strokeWidth="3.2"
      />

      {/* Left dimension callout (main depth) */}
      <line x1={ox - 20} y1={oy} x2={ox - 20} y2={mainBottomY} stroke={strokeLine} strokeWidth="1.2" />
      <line x1={ox - 25} y1={oy} x2={ox - 15} y2={oy} stroke={mutedFill} strokeWidth="1.2" />
      <line
        x1={ox - 25}
        y1={mainBottomY}
        x2={ox - 15}
        y2={mainBottomY}
        stroke={mutedFill}
        strokeWidth="1.2"
      />
      <text
        x={ox - 28}
        y={oy + (mainBottomY - oy) / 2}
        textAnchor="middle"
        fontSize="11"
        fontWeight="600"
        fill={textFill}
        transform={`rotate(-90 ${ox - 28} ${oy + (mainBottomY - oy) / 2})`}
      >
        {fmtDim(depthIn)}
      </text>

      {/* Bottom & right dimension callouts for L-shape or rectangle */}
      {shape === 'rect' ? (
        <>
          <line
            x1={ox}
            y1={mainBottomY + 20}
            x2={ox + drawW}
            y2={mainBottomY + 20}
            stroke={strokeLine}
            strokeWidth="1.2"
          />
          <text
            x={ox + drawW / 2}
            y={mainBottomY + 36}
            textAnchor="middle"
            fontSize="11"
            fontWeight="600"
            fill={textFill}
          >
            {fmtDim(widthIn)}
          </text>
        </>
      ) : (
        <>
          {/* Right total depth */}
          <line
            x1={ox + drawW + 20}
            y1={oy}
            x2={ox + drawW + 20}
            y2={totalBottomY}
            stroke={strokeLine}
            strokeWidth="1.2"
          />
          <line
            x1={ox + drawW + 15}
            y1={oy}
            x2={ox + drawW + 25}
            y2={oy}
            stroke={mutedFill}
            strokeWidth="1.2"
          />
          <line
            x1={ox + drawW + 15}
            y1={totalBottomY}
            x2={ox + drawW + 25}
            y2={totalBottomY}
            stroke={mutedFill}
            strokeWidth="1.2"
          />
          <text
            x={ox + drawW + 32}
            y={oy + (totalBottomY - oy) / 2}
            textAnchor="middle"
            fontSize="11"
            fontWeight="600"
            fill={textFill}
            transform={`rotate(90 ${ox + drawW + 32} ${oy + (totalBottomY - oy) / 2})`}
          >
            {fmtDim(depthIn + extDepthIn)}
          </text>

          {/* Wing width bottom callout */}
          <line
            x1={wingX}
            y1={totalBottomY + 18}
            x2={ox + drawW}
            y2={totalBottomY + 18}
            stroke={strokeLine}
            strokeWidth="1.2"
          />
          <text
            x={wingX + (ox + drawW - wingX) / 2}
            y={totalBottomY + 34}
            textAnchor="middle"
            fontSize="11"
            fontWeight="600"
            fill={textFill}
          >
            {fmtDim(extWidthIn)}
          </text>
        </>
      )}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [config, setConfig] = useState<DeckConfig>(DEFAULT_DECK_CONFIG);
  const [blueprintView, setBlueprintView] = useState<BlueprintView>('decking');

  const isImp = config.unitSystem === 'imperial';
  const dimMin = isImp ? MIN_DIM_FT : MIN_DIM_M;
  const dimMax = isImp ? MAX_DIM_FT : MAX_DIM_M;
  const dimStep = isImp ? 0.5 : 0.1;
  const lenUnit = isImp ? ui.unitFt : ui.unitM;
  const smallUnit = isImp ? ui.unitIn : ui.unitMm;
  const lengthPresets = getLengthPresets(config.unitSystem);

  const result = useMemo(() => calculateDeck(config), [config]);

  const exportLabels: BomExportLabels = useMemo(
    () => ({
      colCategory: ui.colCategory,
      colItem: ui.colItem,
      colQty: ui.colQty,
      colUnit: ui.colUnit,
      colNotes: ui.colNotes,
      colSubtotal: ui.colSubtotal,
      catDecking: ui.catDecking,
      catFraming: ui.catFraming,
      catHardware: ui.catHardware,
      catFoundation: ui.catFoundation,
      itemDeckBoards: ui.itemDeckBoards,
      itemCutMix: ui.itemCutMix,
      itemJoists: ui.itemJoists,
      itemLedger: ui.itemLedger,
      itemRimJoists: ui.itemRimJoists,
      itemBlocking: ui.itemBlocking,
      itemBeams: ui.itemBeams,
      itemFastenersScrews: ui.itemFastenersScrews,
      itemFastenersHidden: ui.itemFastenersHidden,
      itemBorderScrews: ui.itemBorderScrews,
      itemHangers: ui.itemHangers,
      itemFootings: ui.itemFootings,
      itemConcrete: ui.itemConcrete,
      unitPieces: ui.unitPieces,
      unitBoxes: ui.unitBoxes,
      unitBags: ui.unitBags,
      unitM3: ui.unitM3,
      unitLengthShort: lenUnit,
      unitAreaSq: isImp ? ui.unitSqFt : ui.unitSqM,
      headerTitle: ui.bomHeading,
      totalEstimate: ui.noteTotalEstimate,
      noteStockLen: ui.noteStockLen,
      noteLinear: ui.noteLinear,
      noteFramingLen: ui.noteFramingLen,
      notePier: ui.notePier,
      noteFastenerBox: ui.noteFastenerBox,
      noteHangers: ui.noteHangers,
      noteBorderMiter: ui.noteBorderMiter,
      noteMixWaste: ui.noteMixWaste,
    }),
    [ui, lenUnit, isImp],
  );

  const bomRows = useMemo(
    () => (result.ok ? buildBomRows(result.estimate, exportLabels) : []),
    [result, exportLabels],
  );
  const bomCsv = useMemo(
    () => (result.ok ? buildBomCsv(result.estimate, exportLabels) : ''),
    [result, exportLabels],
  );
  const bomText = useMemo(
    () => (result.ok ? buildBomText(result.estimate, exportLabels) : ''),
    [result, exportLabels],
  );

  const update = <K extends keyof DeckConfig>(key: K, value: DeckConfig[K]) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  };

  const updatePricing = <K extends keyof DeckConfig['pricing']>(
    key: K,
    value: DeckConfig['pricing'][K],
  ) => {
    setConfig((prev) => ({
      ...prev,
      pricing: { ...prev.pricing, [key]: value },
    }));
  };

  const handleUnitSwitch = (nextUnit: UnitSystem) => {
    setConfig((prev) => convertDeckUnitSystem(prev, nextUnit));
  };

  const areaDisplay = result.ok
    ? `${formatNumber(lang, isImp ? result.estimate.areaSqFt : result.estimate.areaSqM, {
        maximumFractionDigits: 2,
      })} ${isImp ? ui.unitSqFt : ui.unitSqM}`
    : '';

  return (
    <div className="split">
      {/* LEFT: Controls */}
      <div className="stack">
        {/* Geometry */}
        <section className="panel stack">
          <h2 className="row" style={{ gap: '0.4rem', alignItems: 'center', margin: 0 }}>
            <IconCalculator size={18} aria-hidden />
            <span>{ui.sectionGeometry}</span>
          </h2>

          <div className="pair">
            <label>
              {ui.shapeLabel}
              <select
                value={config.shape}
                onChange={(e) => update('shape', e.target.value as DeckShape)}
              >
                <option value="rect">{ui.shapeRect}</option>
                <option value="l-shape">{ui.shapeL}</option>
              </select>
            </label>

            <label>
              {ui.unitsLabel}
              <select
                value={config.unitSystem}
                onChange={(e) => handleUnitSwitch(e.target.value as UnitSystem)}
              >
                <option value="imperial">{ui.unitsImperial}</option>
                <option value="metric">{ui.unitsMetric}</option>
              </select>
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.widthLabel} ({lenUnit})
              <input
                type="number"
                min={dimMin}
                max={dimMax}
                step={dimStep}
                value={config.width}
                onChange={(e) => update('width', Number(e.target.value))}
              />
            </label>

            <label>
              {ui.depthLabel} ({lenUnit})
              <input
                type="number"
                min={dimMin}
                max={dimMax}
                step={dimStep}
                value={config.depth}
                onChange={(e) => update('depth', Number(e.target.value))}
              />
            </label>
          </div>

          {config.shape === 'l-shape' && (
            <div className="pair">
              <label>
                {ui.extWidthLabel} ({lenUnit})
                <input
                  type="number"
                  min={dimMin}
                  max={dimMax}
                  step={dimStep}
                  value={config.extWidth}
                  onChange={(e) => update('extWidth', Number(e.target.value))}
                />
              </label>

              <label>
                {ui.extDepthLabel} ({lenUnit})
                <input
                  type="number"
                  min={isImp ? 1 : 0.3}
                  max={dimMax}
                  step={dimStep}
                  value={config.extDepth}
                  onChange={(e) => update('extDepth', Number(e.target.value))}
                />
              </label>
            </div>
          )}
        </section>

        {/* Decking Boards & Layout */}
        <section className="panel stack">
          <h2 className="row" style={{ gap: '0.4rem', alignItems: 'center', margin: 0 }}>
            <IconStack2 size={18} aria-hidden />
            <span>{ui.sectionDecking}</span>
          </h2>

          <label>
            {ui.boardProfileLabel}
            <select
              value={config.boardProfile}
              onChange={(e) => update('boardProfile', e.target.value as BoardProfileId)}
            >
              {BOARD_PROFILES.map((bp) => (
                <option key={bp.id} value={bp.id}>
                  {boardProfileLabel(bp.id, ui)}
                </option>
              ))}
            </select>
          </label>

          <div className="pair">
            <label>
              {ui.gapLabel}
              <select
                value={config.gapPreset}
                onChange={(e) => update('gapPreset', e.target.value as BoardGapPreset)}
              >
                <option value="1/8">{ui.gapPreset18}</option>
                <option value="3/16">{ui.gapPreset316}</option>
                <option value="1/4">{ui.gapPreset14}</option>
                <option value="custom">{ui.gapPresetCustom}</option>
              </select>
            </label>

            <label>
              {ui.stockLengthLabel} ({lenUnit})
              <select
                value={config.boardLength}
                onChange={(e) => update('boardLength', Number(e.target.value))}
              >
                {lengthPresets.map((len) => (
                  <option key={len} value={len}>
                    {formatNumber(lang, len, { maximumFractionDigits: 1 })} {lenUnit}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {config.gapPreset === 'custom' && (
            <label>
              {ui.customGapLabel} ({smallUnit})
              <input
                type="number"
                min={0}
                max={isImp ? 1 : 25.4}
                step={isImp ? 0.0625 : 0.5}
                value={config.customGap}
                onChange={(e) => update('customGap', Number(e.target.value))}
              />
            </label>
          )}

          <div className="pair">
            <label>
              {ui.orientationLabel}
              <select
                value={config.orientation}
                onChange={(e) => update('orientation', e.target.value as DeckOrientation)}
              >
                <option value="parallel">{ui.orientParallel}</option>
                <option value="perpendicular">{ui.orientPerpendicular}</option>
                <option value="diagonal">{ui.orientDiagonal}</option>
              </select>
            </label>

            <label>
              {ui.pictureFrameLabel}
              <select
                value={config.pictureFrame}
                onChange={(e) => update('pictureFrame', e.target.value as PictureFrameMode)}
              >
                <option value="none">{ui.frameNone}</option>
                <option value="single">{ui.frameSingle}</option>
                <option value="double">{ui.frameDouble}</option>
              </select>
            </label>
          </div>

          <Range
            label={ui.wasteLabel}
            value={config.wastePct}
            min={MIN_WASTE_PCT}
            max={MAX_WASTE_PCT}
            step={1}
            unit="%"
            onChange={(val) => update('wastePct', val)}
          />
        </section>

        {/* Joists & Fasteners */}
        <section className="panel stack">
          <h2 className="row" style={{ gap: '0.4rem', alignItems: 'center', margin: 0 }}>
            <IconAdjustments size={18} aria-hidden />
            <span>{ui.sectionFraming}</span>
          </h2>

          <div className="pair">
            <label>
              {ui.joistSpacingLabel}
              <select
                value={config.joistSpacing}
                onChange={(e) => update('joistSpacing', e.target.value as JoistSpacingPreset)}
              >
                <option value="12">{joistSpacingLabel('12', config.unitSystem, ui)}</option>
                <option value="16">{joistSpacingLabel('16', config.unitSystem, ui)}</option>
                <option value="24">{joistSpacingLabel('24', config.unitSystem, ui)}</option>
              </select>
            </label>

            <label>
              {ui.fastenerLabel}
              <select
                value={config.fastenerType}
                onChange={(e) => update('fastenerType', e.target.value as FastenerType)}
              >
                <option value="screws">{ui.fastenerScrews}</option>
                <option value="hidden">{ui.fastenerHidden}</option>
              </select>
            </label>
          </div>
        </section>

        {/* Optional Pricing */}
        <section className="panel stack">
          <label className="row" style={{ gap: '0.5rem', alignItems: 'center' }}>
            <input
              type="checkbox"
              checked={config.pricing.enabled}
              onChange={(e) => updatePricing('enabled', e.target.checked)}
            />
            <strong>{ui.enablePricingLabel}</strong>
          </label>

          {config.pricing.enabled && (
            <div className="stack">
              <div className="pair">
                <label>
                  {ui.currencyLabel}
                  <select
                    value={config.pricing.currency}
                    onChange={(e) => updatePricing('currency', e.target.value as CurrencyCode)}
                  >
                    {CURRENCY_OPTIONS.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} ({c.symbol})
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  {ui.priceDeckBoardLabel}
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={config.pricing.deckBoardPrice}
                    onChange={(e) => updatePricing('deckBoardPrice', Number(e.target.value))}
                  />
                </label>
              </div>

              <div className="pair">
                <label>
                  {ui.priceFramingLabel}
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={config.pricing.framingPiecePrice}
                    onChange={(e) => updatePricing('framingPiecePrice', Number(e.target.value))}
                  />
                </label>

                <label>
                  {ui.priceFastenerBoxLabel}
                  <input
                    type="number"
                    min={0}
                    step="1"
                    value={config.pricing.fastenerBoxPrice}
                    onChange={(e) => updatePricing('fastenerBoxPrice', Number(e.target.value))}
                  />
                </label>
              </div>

              <div className="pair">
                <label>
                  {ui.priceHangerLabel}
                  <input
                    type="number"
                    min={0}
                    step="0.25"
                    value={config.pricing.hangerPrice}
                    onChange={(e) => updatePricing('hangerPrice', Number(e.target.value))}
                  />
                </label>

                <label>
                  {ui.priceFootingLabel}
                  <input
                    type="number"
                    min={0}
                    step="1"
                    value={config.pricing.footingPrice}
                    onChange={(e) => updatePricing('footingPrice', Number(e.target.value))}
                  />
                </label>
              </div>
            </div>
          )}

          <div className="actions">
            <button
              type="button"
              className="btn"
              onClick={() => setConfig(DEFAULT_DECK_CONFIG)}
            >
              <IconRefresh size={16} aria-hidden />
              {ui.resetDefaults}
            </button>
          </div>
        </section>
      </div>

      {/* RIGHT: Results, Blueprint SVG, Warnings, BOM, Export */}
      <div className="stack">
        {!result.ok ? (
          <div className="panel" role="alert" style={{ borderColor: '#dc2626' }}>
            <p className="row" style={{ gap: '0.5rem', alignItems: 'center', margin: 0 }}>
              <IconAlertTriangle size={18} aria-hidden />
              <span>{validationErrorText(result.error, ui)}</span>
            </p>
          </div>
        ) : (
          <>
            {/* Key stats summary */}
            <section className="panel stack">
              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.statArea}</span>
                  <strong>{areaDisplay}</strong>
                </div>

                <div className="stat">
                  <span className="meta">
                    {formatTpl(ui.statBoards, {
                      len: formatNumber(lang, result.estimate.stockLengthDisplay, {
                        maximumFractionDigits: 1,
                      }),
                      unit: lenUnit,
                    })}
                  </span>
                  <strong>
                    {formatNumber(lang, result.estimate.deckBoardCount)} {ui.unitPieces}
                  </strong>
                </div>
              </div>

              <div className="pair">
                <div className="stat">
                  <span className="meta">
                    {formatTpl(ui.statJoists, {
                      oc: joistSpacingLabel(config.joistSpacing, config.unitSystem, ui),
                    })}
                  </span>
                  <strong>
                    {formatNumber(lang, result.estimate.joistCount)} {ui.unitPieces}
                  </strong>
                </div>

                <div className="stat">
                  <span className="meta">{ui.statFasteners}</span>
                  <strong>
                    {formatNumber(lang, result.estimate.fastenerCount)} ({result.estimate.fastenerBoxes}{' '}
                    {ui.unitBoxes})
                  </strong>
                </div>
              </div>

              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.statFootings}</span>
                  <strong>
                    {formatNumber(lang, result.estimate.footingCount)} {ui.unitPieces}
                  </strong>
                </div>

                {result.estimate.cost && (
                  <div className="stat">
                    <span className="meta">{ui.statTotalCost}</span>
                    <strong>
                      {formatMoney(lang, result.estimate.cost.totalCost, result.estimate.cost.currency)}
                    </strong>
                  </div>
                )}
              </div>
            </section>

            {/* Blueprint SVG preview */}
            <section className="panel stack">
              <div
                className="row"
                style={{
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                }}
              >
                <h2 className="row" style={{ gap: '0.4rem', alignItems: 'center', margin: 0 }}>
                  <IconLayoutGrid size={18} aria-hidden />
                  <span>{ui.blueprintHeading}</span>
                </h2>

                <div className="actions" style={{ margin: 0 }}>
                  <button
                    type="button"
                    className={`btn${blueprintView === 'decking' ? ' primary' : ''}`}
                    onClick={() => setBlueprintView('decking')}
                  >
                    {ui.viewDecking}
                  </button>
                  <button
                    type="button"
                    className={`btn${blueprintView === 'framing' ? ' primary' : ''}`}
                    onClick={() => setBlueprintView('framing')}
                  >
                    {ui.viewFraming}
                  </button>
                </div>
              </div>

              <DeckBlueprintSvg
                blueprint={result.estimate.blueprint}
                view={blueprintView}
                unitSystem={config.unitSystem}
                lang={lang}
                areaLabel={areaDisplay}
                ui={ui}
              />

              <div
                className="row meta"
                style={{ flexWrap: 'wrap', gap: '0.85rem', fontSize: '0.85rem' }}
              >
                <span>▪ {ui.legendLedger}</span>
                {blueprintView === 'decking' ? (
                  <>
                    <span style={{ color: '#92400e' }}>━ {ui.legendBoard}</span>
                    {result.estimate.borderCourseCount > 0 && (
                      <span style={{ color: '#b45309' }}>■ {ui.legendBorder}</span>
                    )}
                  </>
                ) : (
                  <>
                    <span style={{ color: '#2563eb' }}>━ {ui.legendJoist}</span>
                    <span style={{ color: '#b45309' }}>━ {ui.legendBeam}</span>
                    <span>◎ {ui.legendFooting}</span>
                  </>
                )}
              </div>

              {result.estimate.blueprint.boardSegmentsTruncated && (
                <p className="meta" style={{ margin: 0 }}>
                  {ui.blueprintTruncatedNote}
                </p>
              )}

              {result.estimate.diagonalExtraPct > 0 && (
                <p className="meta" style={{ margin: 0 }}>
                  {formatTpl(ui.diagonalNote, {
                    pct: formatNumber(lang, result.estimate.diagonalExtraPct, {
                      maximumFractionDigits: 1,
                    }),
                  })}
                </p>
              )}
            </section>

            {/* Warnings */}
            {result.estimate.warnings.length > 0 && (
              <section className="panel stack" style={{ borderColor: '#d97706' }}>
                <h2 className="row" style={{ gap: '0.4rem', alignItems: 'center', margin: 0 }}>
                  <IconAlertTriangle size={18} aria-hidden />
                  <span>{ui.warningsHeading}</span>
                </h2>
                <ul className="stack" style={{ margin: 0, paddingInlineStart: '1.25rem', gap: '0.35rem' }}>
                  {result.estimate.warnings.map((code) => (
                    <li key={code}>{warningText(code, ui)}</li>
                  ))}
                </ul>
              </section>
            )}

            {/* Optimized Cut-Length Mix */}
            {result.estimate.cutMix.length > 0 && (
              <section className="panel stack">
                <h2 className="row" style={{ gap: '0.4rem', alignItems: 'center', margin: 0 }}>
                  <IconInfoCircle size={18} aria-hidden />
                  <span>{ui.cutMixHeading}</span>
                </h2>
                <code className="output" dir="ltr">
                  {result.estimate.cutMix
                    .map(
                      (entry) =>
                        `${entry.count}× ${formatNumber(lang, entry.stockLength, {
                          maximumFractionDigits: 1,
                        })} ${lenUnit}`,
                    )
                    .join(' + ')}
                </code>
                <p className="meta" style={{ margin: 0 }}>
                  {formatTpl(ui.cutMixSummary, {
                    total: formatNumber(lang, result.estimate.cutMixTotalBoards),
                    pct: formatPercent(lang, result.estimate.cutMixWastePct / 100),
                  })}
                </p>
              </section>
            )}

            {/* Complete Bill of Materials Table */}
            <section className="panel stack">
              <h2 className="row" style={{ gap: '0.4rem', alignItems: 'center', margin: 0 }}>
                <IconTable size={18} aria-hidden />
                <span>{ui.bomHeading}</span>
              </h2>

              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colCategory}</th>
                      <th>{ui.colItem}</th>
                      <th>{ui.colQty}</th>
                      <th>{ui.colUnit}</th>
                      <th>{ui.colNotes}</th>
                      {result.estimate.cost && <th>{ui.colSubtotal}</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {bomRows.map((row, idx) => (
                      <tr key={`bom-${idx}`}>
                        <td>{row.category}</td>
                        <td>{row.item}</td>
                        <td>
                          <strong>
                            {formatNumber(lang, row.quantity, { maximumFractionDigits: 2 })}
                          </strong>
                        </td>
                        <td>{row.unit}</td>
                        <td>{row.notes}</td>
                        {result.estimate.cost && (
                          <td>
                            {row.subtotal !== null
                              ? formatMoney(lang, row.subtotal, result.estimate.cost.currency)
                              : '—'}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Export Shopping List */}
            <section className="panel stack">
              <h2 style={{ margin: 0 }}>{ui.exportHeading}</h2>
              <div className="actions">
                <Download
                  common={common}
                  text={bomCsv}
                  name="deck-bom.csv"
                  type="text/csv"
                />
                <Download
                  common={common}
                  text={bomText}
                  name="deck-shopping-list.txt"
                  type="text/plain"
                />
                <Copy text={bomText} common={common}>
                  {ui.copyBomLabel}
                </Copy>
              </div>
              <p className="meta" style={{ margin: 0 }}>
                {ui.disclaimerNote}
              </p>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
