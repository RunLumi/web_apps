import { useState, type CSSProperties } from 'react';
import {
  IconArrowDown,
  IconArrowDownLeft,
  IconArrowDownRight,
  IconArrowLeft,
  IconArrowRight,
  IconArrowUp,
  IconArrowUpLeft,
  IconArrowUpRight,
  IconRestore,
  IconTriangle,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_SELECTOR,
  DEFAULT_TOOLTIP_SELECTOR,
  SHAPES,
  SIZE_MAX,
  SIZE_MIN,
  TECHNIQUES,
  createDefaultInput,
  equilateralHeight,
  generateTriangle,
  isCardinalDirection,
  isHorizontalCardinal,
  isVerticalCardinal,
  previewName,
  validateHexColor,
  type Direction,
  type Shape,
  type Technique,
  type TriangleInput,
  type ValidationError,
} from './triangle';

const COMPASS_CELLS: readonly (Direction | null)[] = [
  'top-left',
  'top',
  'top-right',
  'left',
  null,
  'right',
  'bottom-left',
  'bottom',
  'bottom-right',
];

const DIRECTION_ICONS: Record<Direction, typeof IconArrowUp> = {
  top: IconArrowUp,
  'top-right': IconArrowUpRight,
  right: IconArrowRight,
  'bottom-right': IconArrowDownRight,
  bottom: IconArrowDown,
  'bottom-left': IconArrowDownLeft,
  left: IconArrowLeft,
  'top-left': IconArrowUpLeft,
};

function getDirectionLabel(direction: Direction, ui: Record<string, string>): string {
  switch (direction) {
    case 'top':
      return ui.dirTop;
    case 'top-right':
      return ui.dirTopRight;
    case 'right':
      return ui.dirRight;
    case 'bottom-right':
      return ui.dirBottomRight;
    case 'bottom':
      return ui.dirBottom;
    case 'bottom-left':
      return ui.dirBottomLeft;
    case 'left':
      return ui.dirLeft;
    case 'top-left':
      return ui.dirTopLeft;
  }
}

function getTechniqueLabel(technique: Technique, ui: Record<string, string>): string {
  return technique === 'border' ? ui.techniqueBorder : ui.techniqueClipPath;
}

function getShapeLabel(shape: Shape, ui: Record<string, string>): string {
  switch (shape) {
    case 'isosceles':
      return ui.shapeIsosceles;
    case 'equilateral':
      return ui.shapeEquilateral;
    case 'scalene':
      return ui.shapeScalene;
  }
}

function getErrorMessage(error: ValidationError, ui: Record<string, string>): string {
  switch (error) {
    case 'invalid_hex':
      return ui.errorHex;
    case 'invalid_offset':
      return ui.errorOffset;
    case 'invalid_selector':
      return ui.errorSelector;
    case 'invalid_direction':
    case 'invalid_technique':
    case 'invalid_shape':
    case 'invalid_dimension':
      return ui.errorDimension;
  }
}

export default function App({ ui, common }: AppProps) {
  const [input, setInput] = useState<TriangleInput>(() => createDefaultInput());
  const [hexInput, setHexInput] = useState<string>(() => createDefaultInput().color);
  const [selectorInput, setSelectorInput] = useState<string>(DEFAULT_SELECTOR);

  const result = generateTriangle({
    ...input,
    color: hexInput,
    selector: selectorInput,
  });

  const colorValidation = validateHexColor(hexInput);
  const pickerColor = colorValidation.ok ? colorValidation.value : input.color;

  const isVertical = isVerticalCardinal(input.direction);
  const isHorizontal = isHorizontalCardinal(input.direction);
  const isCardinal = isCardinalDirection(input.direction);

  const leftOffset = input.left ?? Math.round(input.width / 2);
  const rightOffset = input.right ?? Math.round(input.width / 2);
  const topOffset = input.top ?? Math.round(input.height / 2);
  const bottomOffset = input.bottom ?? Math.round(input.height / 2);

  function handleReset() {
    const next = createDefaultInput();
    setInput(next);
    setHexInput(next.color);
    setSelectorInput(DEFAULT_SELECTOR);
  }

  function handleColorPicker(nextColor: string) {
    setHexInput(nextColor);
    setInput((prev) => ({ ...prev, color: nextColor }));
  }

  function handleHexChange(nextHex: string) {
    setHexInput(nextHex);
    const parsed = validateHexColor(nextHex);
    if (parsed.ok) {
      setInput((prev) => ({ ...prev, color: parsed.value }));
    }
  }

  function handleTooltipToggle(checked: boolean) {
    setInput((prev) => ({ ...prev, tooltip: checked }));
    setSelectorInput((prev) => {
      const trimmed = prev.trim();
      if (checked && trimmed === DEFAULT_SELECTOR) return DEFAULT_TOOLTIP_SELECTOR;
      if (!checked && trimmed === DEFAULT_TOOLTIP_SELECTOR) return DEFAULT_SELECTOR;
      return prev;
    });
  }

  function handleWidthChange(value: number) {
    const half = Math.round(value / 2);
    setInput((prev) => ({
      ...prev,
      width: value,
      ...(prev.shape === 'isosceles' ? { left: half, right: value - half } : {}),
    }));
  }

  function handleHeightChange(value: number) {
    const half = Math.round(value / 2);
    setInput((prev) => ({
      ...prev,
      height: value,
      ...(prev.shape === 'isosceles' ? { top: half, bottom: value - half } : {}),
    }));
  }

  let triangleStyle: CSSProperties | undefined;
  let tooltipContainerStyle: CSSProperties | undefined;
  let tooltipArrowStyle: CSSProperties | undefined;
  let errorMessage: string | null = null;

  if (!result.ok) {
    errorMessage = getErrorMessage(result.error, ui);
  } else {
    const val = result.value;
    triangleStyle =
      val.technique === 'border'
        ? {
            width: 0,
            height: 0,
            borderStyle: 'solid',
            borderWidth: val.borderWidth,
            borderColor: val.borderColor,
            flexShrink: 0,
          }
        : {
            width: `${val.boxWidth}px`,
            height: `${val.boxHeight}px`,
            backgroundColor: val.color,
            clipPath: val.clipPath,
            flexShrink: 0,
          };

    tooltipContainerStyle = {
      position: 'relative',
      backgroundColor: val.color,
      color: '#ffffff',
      padding: '8px 12px',
      borderRadius: '6px',
      maxWidth: '100%',
      fontSize: '0.9rem',
      fontWeight: 500,
    };

    tooltipArrowStyle = {
      ...triangleStyle,
      position: 'absolute',
      ...val.tooltipPosition,
    };
  }

  const cssText = result.ok ? result.value.css : '';
  const downloadName = input.tooltip ? 'tooltip-arrow.css' : 'triangle.css';

  return (
    <div className="split">
      <div className="stack">
        <div className="panel stack">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <strong>{ui.directionLabel}</strong>
            <span className="meta">{getDirectionLabel(input.direction, ui)}</span>
          </div>
          <div
            dir="ltr"
            role="group"
            aria-label={ui.directionLabel}
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: '8px',
              maxWidth: '216px',
              width: '100%',
              marginInline: 'auto',
            }}
          >
            {COMPASS_CELLS.map((dir) => {
              if (!dir) {
                return (
                  <div
                    key="center"
                    aria-hidden="true"
                    style={{
                      display: 'grid',
                      placeItems: 'center',
                      borderRadius: '8px',
                      border: '1px dashed var(--line, currentColor)',
                      opacity: 0.45,
                      minHeight: '42px',
                    }}
                  >
                    <IconTriangle size={16} aria-hidden />
                  </div>
                );
              }
              const Icon = DIRECTION_ICONS[dir];
              const label = getDirectionLabel(dir, ui);
              const active = input.direction === dir;
              return (
                <button
                  key={dir}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  aria-label={label}
                  aria-pressed={active}
                  title={label}
                  onClick={() => setInput((prev) => ({ ...prev, direction: dir }))}
                  style={{
                    minHeight: '42px',
                    padding: '8px',
                    justifyContent: 'center',
                  }}
                >
                  <Icon size={18} aria-hidden />
                </button>
              );
            })}
          </div>
        </div>

        <div className="panel stack">
          <strong>{ui.techniqueLabel}</strong>
          <div
            role="tablist"
            aria-label={ui.techniqueLabel}
            style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}
          >
            {TECHNIQUES.map((tech) => {
              const active = input.technique === tech;
              return (
                <button
                  key={tech}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={active ? 'btn primary' : 'btn'}
                  onClick={() => setInput((prev) => ({ ...prev, technique: tech }))}
                >
                  {getTechniqueLabel(tech, ui)}
                </button>
              );
            })}
          </div>

          <strong>{ui.shapeLabel}</strong>
          <div
            role="group"
            aria-label={ui.shapeLabel}
            style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}
          >
            {SHAPES.map((shape) => {
              const active = input.shape === shape;
              return (
                <button
                  key={shape}
                  type="button"
                  aria-pressed={active}
                  className={active ? 'btn primary' : 'btn'}
                  onClick={() => setInput((prev) => ({ ...prev, shape }))}
                >
                  {getShapeLabel(shape, ui)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="panel stack">
          <strong>{ui.dimensionsLabel}</strong>
          {input.shape === 'equilateral' && (
            <>
              <Range
                label={ui.sideLength}
                value={input.width}
                min={SIZE_MIN}
                max={SIZE_MAX}
                unit="px"
                onChange={handleWidthChange}
              />
              {isCardinal ? (
                <p className="meta">
                  {ui.computedHeight}: <strong>{equilateralHeight(input.width)}px</strong>
                </p>
              ) : (
                <p className="meta">{ui.equilateralCornerNote}</p>
              )}
            </>
          )}

          {input.shape === 'isosceles' && (
            <>
              <Range
                label={ui.width}
                value={input.width}
                min={SIZE_MIN}
                max={SIZE_MAX}
                unit="px"
                onChange={handleWidthChange}
              />
              <Range
                label={ui.height}
                value={input.height}
                min={SIZE_MIN}
                max={SIZE_MAX}
                unit="px"
                onChange={handleHeightChange}
              />
            </>
          )}

          {input.shape === 'scalene' && isVertical && (
            <>
              <Range
                label={ui.offsetLeft}
                value={leftOffset}
                min={0}
                max={SIZE_MAX}
                unit="px"
                onChange={(value) => setInput((prev) => ({ ...prev, left: value }))}
              />
              <Range
                label={ui.offsetRight}
                value={rightOffset}
                min={0}
                max={SIZE_MAX}
                unit="px"
                onChange={(value) => setInput((prev) => ({ ...prev, right: value }))}
              />
              <Range
                label={ui.height}
                value={input.height}
                min={SIZE_MIN}
                max={SIZE_MAX}
                unit="px"
                onChange={handleHeightChange}
              />
              <p className="meta">
                {ui.computedTotalWidth}: <strong>{leftOffset + rightOffset}px</strong>
              </p>
            </>
          )}

          {input.shape === 'scalene' && isHorizontal && (
            <>
              <Range
                label={ui.offsetTop}
                value={topOffset}
                min={0}
                max={SIZE_MAX}
                unit="px"
                onChange={(value) => setInput((prev) => ({ ...prev, top: value }))}
              />
              <Range
                label={ui.offsetBottom}
                value={bottomOffset}
                min={0}
                max={SIZE_MAX}
                unit="px"
                onChange={(value) => setInput((prev) => ({ ...prev, bottom: value }))}
              />
              <Range
                label={ui.width}
                value={input.width}
                min={SIZE_MIN}
                max={SIZE_MAX}
                unit="px"
                onChange={handleWidthChange}
              />
              <p className="meta">
                {ui.computedTotalHeight}: <strong>{topOffset + bottomOffset}px</strong>
              </p>
            </>
          )}

          {input.shape === 'scalene' && !isCardinal && (
            <>
              <Range
                label={ui.width}
                value={input.width}
                min={SIZE_MIN}
                max={SIZE_MAX}
                unit="px"
                onChange={handleWidthChange}
              />
              <Range
                label={ui.height}
                value={input.height}
                min={SIZE_MIN}
                max={SIZE_MAX}
                unit="px"
                onChange={handleHeightChange}
              />
            </>
          )}
        </div>

        <div className="panel stack">
          <strong>{ui.colorLabel}</strong>
          <div className="pair">
            <label>
              {ui.colorPickerLabel}
              <input
                type="color"
                aria-label={ui.colorPickerLabel}
                value={pickerColor}
                onChange={(e) => handleColorPicker(e.target.value)}
              />
            </label>
            <label>
              {ui.hexLabel}
              <input
                type="text"
                dir="ltr"
                spellCheck={false}
                placeholder={ui.hexPlaceholder}
                aria-invalid={!colorValidation.ok}
                value={hexInput}
                onChange={(e) => handleHexChange(e.target.value)}
              />
            </label>
          </div>

          <label className="check">
            <input
              type="checkbox"
              checked={Boolean(input.tooltip)}
              onChange={(e) => handleTooltipToggle(e.target.checked)}
            />
            {ui.tooltipToggle}
          </label>

          <label>
            {ui.selectorLabel}
            <input
              type="text"
              dir="ltr"
              spellCheck={false}
              placeholder={input.tooltip ? ui.selectorTooltipPlaceholder : ui.selectorPlaceholder}
              aria-invalid={!result.ok && result.error === 'invalid_selector'}
              value={selectorInput}
              onChange={(e) => setSelectorInput(e.target.value)}
            />
          </label>
        </div>

        {errorMessage && <p role="alert">{errorMessage}</p>}
      </div>

      <div className="stack">
        <div className="panel stack">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <strong>{ui.previewLabel}</strong>
            {result.ok && (
              <span className="meta" dir="ltr">
                {ui.boxSizeMeta}: {result.value.boxWidth} × {result.value.boxHeight} px
              </span>
            )}
          </div>
          <div
            className="preview"
            style={{
              minHeight: '240px',
              padding: '32px',
              overflow: 'auto',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            {result.ok &&
              (input.tooltip ? (
                <div style={tooltipContainerStyle}>
                  {ui.tooltipSampleText}
                  <span aria-hidden="true" style={tooltipArrowStyle} />
                </div>
              ) : (
                <div
                  role="img"
                  aria-label={previewName(
                    ui.previewLabel,
                    getDirectionLabel(input.direction, ui),
                    result.value.boxWidth,
                    result.value.boxHeight,
                  )}
                  style={triangleStyle}
                />
              ))}
          </div>
        </div>

        <div className="panel stack">
          <strong>{ui.outputLabel}</strong>
          <pre
            className="output"
            dir="ltr"
            style={{
              margin: 0,
              overflowX: 'auto',
              whiteSpace: 'pre',
            }}
          >
            {cssText}
          </pre>
          <div className="actions">
            <Copy common={common} text={cssText}>
              {ui.copyCss}
            </Copy>
            <Download common={common} text={cssText} name={downloadName} type="text/css" />
            <button type="button" className="btn" onClick={handleReset}>
              <IconRestore size={18} aria-hidden />
              {common.reset}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
