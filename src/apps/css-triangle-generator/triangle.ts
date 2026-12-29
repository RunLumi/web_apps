export const DIRECTIONS = [
  'top',
  'top-right',
  'right',
  'bottom-right',
  'bottom',
  'bottom-left',
  'left',
  'top-left',
] as const;

export type Direction = (typeof DIRECTIONS)[number];

export const TECHNIQUES = ['border', 'clip-path'] as const;
export type Technique = (typeof TECHNIQUES)[number];

export const SHAPES = ['isosceles', 'equilateral', 'scalene'] as const;
export type Shape = (typeof SHAPES)[number];

export const SIZE_MIN = 4;
export const SIZE_MAX = 400;
export const DEFAULT_DIRECTION: Direction = 'top';
export const DEFAULT_TECHNIQUE: Technique = 'border';
export const DEFAULT_SHAPE: Shape = 'isosceles';
export const DEFAULT_WIDTH = 40;
export const DEFAULT_HEIGHT = 24;
export const DEFAULT_COLOR = '#2563eb';
export const DEFAULT_SELECTOR = '.triangle';
export const DEFAULT_TOOLTIP_SELECTOR = '.tooltip';

export type BorderSides = {
  top: number;
  right: number;
  bottom: number;
  left: number;
};

export type TooltipPosition = {
  top?: string;
  right?: string;
  bottom?: string;
  left?: string;
  transform?: string;
};

export type TriangleInput = {
  direction: Direction;
  technique: Technique;
  shape: Shape;
  width: number;
  height: number;
  color: string;
  left?: number;
  right?: number;
  top?: number;
  bottom?: number;
  tooltip?: boolean;
  selector?: string;
};

export type TriangleOutput = {
  direction: Direction;
  technique: Technique;
  shape: Shape;
  color: string;
  boxWidth: number;
  boxHeight: number;
  borders: BorderSides;
  borderWidth: string;
  borderColor: string;
  clipPath: string;
  tooltip: boolean;
  tooltipPosition: TooltipPosition;
  selector: string;
  declaration: string;
  css: string;
};

export type ValidationError =
  | 'invalid_direction'
  | 'invalid_technique'
  | 'invalid_shape'
  | 'invalid_dimension'
  | 'invalid_offset'
  | 'invalid_hex'
  | 'invalid_selector';

export type Result<T, E extends string = ValidationError> =
  | { ok: true; value: T }
  | { ok: false; error: E };

const HEX_PATTERN = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const SELECTOR_PATTERN = /^[.#]?[a-zA-Z_-][a-zA-Z0-9_.:[\]="'>+~,\-\s]*$/;

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function formatPx(value: number): string {
  const rounded = round1(value);
  return rounded === 0 ? '0' : `${rounded}px`;
}

function formatPct(value: number): string {
  const rounded = round1(value);
  return `${rounded}%`;
}

export function isCardinalDirection(direction: Direction): boolean {
  return (
    direction === 'top' ||
    direction === 'right' ||
    direction === 'bottom' ||
    direction === 'left'
  );
}

export function isHorizontalCardinal(direction: Direction): boolean {
  return direction === 'left' || direction === 'right';
}

export function isVerticalCardinal(direction: Direction): boolean {
  return direction === 'top' || direction === 'bottom';
}

export function isDirection(value: string): value is Direction {
  return (DIRECTIONS as readonly string[]).includes(value);
}

export function isTechnique(value: string): value is Technique {
  return (TECHNIQUES as readonly string[]).includes(value);
}

export function isShape(value: string): value is Shape {
  return (SHAPES as readonly string[]).includes(value);
}

export function clampDimension(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_WIDTH;
  return Math.min(SIZE_MAX, Math.max(SIZE_MIN, Math.round(value)));
}

export function clampOffset(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(SIZE_MAX, Math.max(0, Math.round(value)));
}

export function equilateralHeight(side: number): number {
  return round1((side * Math.sqrt(3)) / 2);
}

export function validateDimension(value: number): Result<number, 'invalid_dimension'> {
  if (!Number.isFinite(value) || value < SIZE_MIN || value > SIZE_MAX) {
    return { ok: false, error: 'invalid_dimension' };
  }
  return { ok: true, value: round1(value) };
}

export function validateOffset(value: number): Result<number, 'invalid_offset'> {
  if (!Number.isFinite(value) || value < 0 || value > SIZE_MAX) {
    return { ok: false, error: 'invalid_offset' };
  }
  return { ok: true, value: round1(value) };
}

export function validateHexColor(raw: string): Result<string, 'invalid_hex'> {
  const trimmed = raw.trim();
  if (!HEX_PATTERN.test(trimmed)) {
    return { ok: false, error: 'invalid_hex' };
  }
  if (trimmed.length === 4) {
    const [, r, g, b] = trimmed.toLowerCase();
    return { ok: true, value: `#${r}${r}${g}${g}${b}${b}` };
  }
  return { ok: true, value: trimmed.toLowerCase() };
}

/** Splits a selector list at its commas, leaving commas inside quoted attribute values alone. */
export function splitSelectorList(selector: string): string[] {
  return selector.split(/,(?=(?:[^"']|"[^"]*"|'[^']*')*$)/).map((part) => part.trim());
}

/** Accessible name of the triangle preview, built from labels that are already translated. */
export function previewName(
  previewLabel: string,
  directionName: string,
  boxWidth: number,
  boxHeight: number,
): string {
  return `${previewLabel}: ${directionName}, ${boxWidth} × ${boxHeight} px`;
}

export function validateSelector(raw: string): Result<string, 'invalid_selector'> {
  const trimmed = raw.trim();
  // Quoted attribute values are masked so that their brackets and commas are not counted.
  const bare = trimmed.replace(/"[^"]*"|'[^']*'/g, 'q');
  if (
    !trimmed ||
    trimmed.length > 64 ||
    !SELECTOR_PATTERN.test(trimmed) ||
    // An open quote or bracket would swallow the rule and the CSS pasted after it.
    /["'[\]]/.test(bare.replace(/\[[^[\]"']*\]/g, '')) ||
    splitSelectorList(bare).some((part) => !part || /[>+~.:]$/.test(part))
  ) {
    return { ok: false, error: 'invalid_selector' };
  }
  return { ok: true, value: trimmed };
}

export function getTooltipPosition(direction: Direction): TooltipPosition {
  switch (direction) {
    case 'top':
      return { bottom: '100%', left: '50%', transform: 'translateX(-50%)' };
    case 'bottom':
      return { top: '100%', left: '50%', transform: 'translateX(-50%)' };
    case 'left':
      return { right: '100%', top: '50%', transform: 'translateY(-50%)' };
    case 'right':
      return { left: '100%', top: '50%', transform: 'translateY(-50%)' };
    case 'top-right':
      return { top: '100%', right: '0' };
    case 'top-left':
      return { top: '100%', left: '0' };
    case 'bottom-right':
      return { bottom: '100%', right: '0' };
    case 'bottom-left':
      return { bottom: '100%', left: '0' };
  }
}

export function createDefaultInput(): TriangleInput {
  return {
    direction: DEFAULT_DIRECTION,
    technique: DEFAULT_TECHNIQUE,
    shape: DEFAULT_SHAPE,
    width: DEFAULT_WIDTH,
    height: DEFAULT_HEIGHT,
    color: DEFAULT_COLOR,
    left: DEFAULT_WIDTH / 2,
    right: DEFAULT_WIDTH / 2,
    top: DEFAULT_HEIGHT / 2,
    bottom: DEFAULT_HEIGHT / 2,
    tooltip: false,
    selector: DEFAULT_SELECTOR,
  };
}

function buildBorderColor(direction: Direction, color: string): string {
  switch (direction) {
    case 'top':
    case 'bottom-right':
      return `transparent transparent ${color} transparent`;
    case 'top-right':
    case 'left':
      return `transparent ${color} transparent transparent`;
    case 'right':
    case 'bottom-left':
      return `transparent transparent transparent ${color}`;
    case 'bottom':
    case 'top-left':
      return `${color} transparent transparent transparent`;
  }
}

function formatTooltipPositionLines(pos: TooltipPosition): string[] {
  const lines: string[] = [];
  if (pos.top !== undefined) lines.push(`  top: ${pos.top};`);
  if (pos.right !== undefined) lines.push(`  right: ${pos.right};`);
  if (pos.bottom !== undefined) lines.push(`  bottom: ${pos.bottom};`);
  if (pos.left !== undefined) lines.push(`  left: ${pos.left};`);
  if (pos.transform !== undefined) lines.push(`  transform: ${pos.transform};`);
  return lines;
}

export function generateTriangle(input: TriangleInput): Result<TriangleOutput> {
  if (!isDirection(input.direction)) {
    return { ok: false, error: 'invalid_direction' };
  }
  if (!isTechnique(input.technique)) {
    return { ok: false, error: 'invalid_technique' };
  }
  if (!isShape(input.shape)) {
    return { ok: false, error: 'invalid_shape' };
  }

  const colorRes = validateHexColor(input.color);
  if (!colorRes.ok) return colorRes;

  const widthRes = validateDimension(input.width);
  if (!widthRes.ok) return widthRes;

  const heightRes = validateDimension(input.height);
  if (!heightRes.ok) return heightRes;

  const tooltip = Boolean(input.tooltip);
  const rawSelector = input.selector ?? (tooltip ? DEFAULT_TOOLTIP_SELECTOR : DEFAULT_SELECTOR);
  const selectorRes = validateSelector(rawSelector);
  if (!selectorRes.ok) return selectorRes;

  const { direction, technique, shape } = input;
  const color = colorRes.value;
  const selector = selectorRes.value;

  let boxWidth = widthRes.value;
  let boxHeight = heightRes.value;
  let borders: BorderSides = { top: 0, right: 0, bottom: 0, left: 0 };
  let apexPct = 50;

  if (shape === 'equilateral') {
    if (isVerticalCardinal(direction)) {
      const side = widthRes.value;
      const alt = equilateralHeight(side);
      boxWidth = side;
      boxHeight = alt;
      const half = round1(side / 2);
      borders =
        direction === 'top'
          ? { top: 0, right: half, bottom: alt, left: half }
          : { top: alt, right: half, bottom: 0, left: half };
    } else if (isHorizontalCardinal(direction)) {
      const side = widthRes.value;
      const alt = equilateralHeight(side);
      boxWidth = alt;
      boxHeight = side;
      const half = round1(side / 2);
      borders =
        direction === 'right'
          ? { top: half, right: 0, bottom: half, left: alt }
          : { top: half, right: alt, bottom: half, left: 0 };
    } else {
      // Right-angle corner triangle with equal legs (45-45-90)
      const leg = widthRes.value;
      boxWidth = leg;
      boxHeight = leg;
      borders =
        direction === 'top-right'
          ? { top: 0, right: leg, bottom: leg, left: 0 }
          : direction === 'bottom-right'
            ? { top: 0, right: 0, bottom: leg, left: leg }
            : direction === 'bottom-left'
              ? { top: leg, right: 0, bottom: 0, left: leg }
              : { top: leg, right: leg, bottom: 0, left: 0 };
    }
  } else if (shape === 'isosceles') {
    const w = widthRes.value;
    const h = heightRes.value;
    boxWidth = w;
    boxHeight = h;
    const halfW = round1(w / 2);
    const halfH = round1(h / 2);

    switch (direction) {
      case 'top':
        borders = { top: 0, right: halfW, bottom: h, left: halfW };
        break;
      case 'bottom':
        borders = { top: h, right: halfW, bottom: 0, left: halfW };
        break;
      case 'right':
        borders = { top: halfH, right: 0, bottom: halfH, left: w };
        break;
      case 'left':
        borders = { top: halfH, right: w, bottom: halfH, left: 0 };
        break;
      case 'top-right':
        borders = { top: 0, right: w, bottom: h, left: 0 };
        break;
      case 'bottom-right':
        borders = { top: 0, right: 0, bottom: h, left: w };
        break;
      case 'bottom-left':
        borders = { top: h, right: 0, bottom: 0, left: w };
        break;
      case 'top-left':
        borders = { top: h, right: w, bottom: 0, left: 0 };
        break;
    }
  } else {
    // Scalene: allow asymmetric offsets on cardinal directions
    if (isVerticalCardinal(direction)) {
      const leftVal = input.left ?? round1(widthRes.value / 2);
      const rightVal = input.right ?? round1(widthRes.value / 2);
      const leftRes = validateOffset(leftVal);
      if (!leftRes.ok) return leftRes;
      const rightRes = validateOffset(rightVal);
      if (!rightRes.ok) return rightRes;
      if (leftRes.value + rightRes.value < SIZE_MIN) {
        return { ok: false, error: 'invalid_offset' };
      }

      boxWidth = round1(leftRes.value + rightRes.value);
      boxHeight = heightRes.value;
      apexPct = round1((leftRes.value / boxWidth) * 100);
      borders =
        direction === 'top'
          ? { top: 0, right: rightRes.value, bottom: boxHeight, left: leftRes.value }
          : { top: boxHeight, right: rightRes.value, bottom: 0, left: leftRes.value };
    } else if (isHorizontalCardinal(direction)) {
      const topVal = input.top ?? round1(heightRes.value / 2);
      const bottomVal = input.bottom ?? round1(heightRes.value / 2);
      const topRes = validateOffset(topVal);
      if (!topRes.ok) return topRes;
      const bottomRes = validateOffset(bottomVal);
      if (!bottomRes.ok) return bottomRes;
      if (topRes.value + bottomRes.value < SIZE_MIN) {
        return { ok: false, error: 'invalid_offset' };
      }

      boxWidth = widthRes.value;
      boxHeight = round1(topRes.value + bottomRes.value);
      apexPct = round1((topRes.value / boxHeight) * 100);
      borders =
        direction === 'right'
          ? { top: topRes.value, right: 0, bottom: bottomRes.value, left: boxWidth }
          : { top: topRes.value, right: boxWidth, bottom: bottomRes.value, left: 0 };
    } else {
      const w = widthRes.value;
      const h = heightRes.value;
      boxWidth = w;
      boxHeight = h;
      borders =
        direction === 'top-right'
          ? { top: 0, right: w, bottom: h, left: 0 }
          : direction === 'bottom-right'
            ? { top: 0, right: 0, bottom: h, left: w }
            : direction === 'bottom-left'
              ? { top: h, right: 0, bottom: 0, left: w }
              : { top: h, right: w, bottom: 0, left: 0 };
    }
  }

  const borderWidth = `${formatPx(borders.top)} ${formatPx(borders.right)} ${formatPx(borders.bottom)} ${formatPx(borders.left)}`;
  const borderColor = buildBorderColor(direction, color);

  let clipPath: string;
  switch (direction) {
    case 'top':
      clipPath = `polygon(${formatPct(apexPct)} 0%, 0% 100%, 100% 100%)`;
      break;
    case 'bottom':
      clipPath = `polygon(0% 0%, 100% 0%, ${formatPct(apexPct)} 100%)`;
      break;
    case 'right':
      clipPath = `polygon(0% 0%, 100% ${formatPct(apexPct)}, 0% 100%)`;
      break;
    case 'left':
      clipPath = `polygon(100% 0%, 0% ${formatPct(apexPct)}, 100% 100%)`;
      break;
    case 'top-right':
      clipPath = 'polygon(0% 0%, 100% 0%, 100% 100%)';
      break;
    case 'bottom-right':
      clipPath = 'polygon(100% 0%, 100% 100%, 0% 100%)';
      break;
    case 'bottom-left':
      clipPath = 'polygon(0% 0%, 0% 100%, 100% 100%)';
      break;
    case 'top-left':
      clipPath = 'polygon(0% 0%, 100% 0%, 0% 100%)';
      break;
  }

  const declLines =
    technique === 'border'
      ? [
          'width: 0;',
          'height: 0;',
          'border-style: solid;',
          `border-width: ${borderWidth};`,
          `border-color: ${borderColor};`,
        ]
      : [
          `width: ${formatPx(boxWidth)};`,
          `height: ${formatPx(boxHeight)};`,
          `background-color: ${color};`,
          `clip-path: ${clipPath};`,
        ];

  const declaration = declLines.join('\n');
  const tooltipPosition = getTooltipPosition(direction);

  let css: string;
  if (tooltip) {
    const posLines = formatTooltipPositionLines(tooltipPosition);
    css = [
      `${selector} {`,
      '  position: relative;',
      `  background-color: ${color};`,
      '  color: #ffffff;',
      '  padding: 8px 12px;',
      '  border-radius: 6px;',
      '}',
      '',
      // Every selector of a list needs its own ::after, not only the last one.
      `${splitSelectorList(selector)
        .map((part) => `${part}::after`)
        .join(', ')} {`,
      '  content: "";',
      '  position: absolute;',
      ...posLines,
      ...declLines.map((line) => `  ${line}`),
      '}',
    ].join('\n');
  } else {
    css = [`${selector} {`, ...declLines.map((line) => `  ${line}`), '}'].join('\n');
  }

  return {
    ok: true,
    value: {
      direction,
      technique,
      shape,
      color,
      boxWidth,
      boxHeight,
      borders,
      borderWidth,
      borderColor,
      clipPath,
      tooltip,
      tooltipPosition,
      selector,
      declaration,
      css,
    },
  };
}
