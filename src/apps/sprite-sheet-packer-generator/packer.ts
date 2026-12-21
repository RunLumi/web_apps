export type PackingAlgorithm = 'shelf' | 'guillotine' | 'grid';

export type CodeExportFormat = 'css' | 'scss' | 'json-hash' | 'json-array';

export type SpriteInput = {
  id: string;
  key: string;
  width: number;
  height: number;
};

export type PackOptions = {
  algorithm: PackingAlgorithm;
  padding: number;
  border: number;
  extrude: number;
  powerOfTwo: boolean;
};

export type PackedSprite = {
  id: string;
  rawKey: string;
  key: string;
  /** Inner artwork top-left X coordinate inside the packed sheet (px). */
  x: number;
  /** Inner artwork top-left Y coordinate inside the packed sheet (px). */
  y: number;
  /** Inner artwork width (px). */
  width: number;
  /** Inner artwork height (px). */
  height: number;
  /** Outer box X coordinate including edge extrusion (px). */
  outerX: number;
  /** Outer box Y coordinate including edge extrusion (px). */
  outerY: number;
  /** Outer box width including 2x edge extrusion (px). */
  outerWidth: number;
  /** Outer box height including 2x edge extrusion (px). */
  outerHeight: number;
  /** Edge extrusion applied on every side (px). */
  extrude: number;
};

export type PackResult = {
  algorithm: PackingAlgorithm;
  sheetWidth: number;
  sheetHeight: number;
  contentWidth: number;
  contentHeight: number;
  sprites: PackedSprite[];
  spriteArea: number;
  sheetArea: number;
  wastedArea: number;
  efficiency: number;
  padding: number;
  border: number;
  extrude: number;
  powerOfTwo: boolean;
};

export type PackErrorCode =
  | 'empty'
  | 'too_many_sprites'
  | 'invalid_dimensions'
  | 'invalid_options'
  | 'sheet_overflow';

export type PackOutcome =
  | { ok: true; value: PackResult }
  | { ok: false; error: PackErrorCode };

export type AlgorithmComparison = {
  algorithm: PackingAlgorithm;
  outcome: PackOutcome;
};

export type CodeGenOptions = {
  imageName: string;
  classPrefix: string;
};

export type DemoSpriteSpec = {
  id: string;
  key: string;
  width: number;
  height: number;
};

export const MAX_SPRITES = 200;
export const MAX_SPRITE_DIM = 2048;
export const MAX_SHEET_DIM = 4096;
export const MAX_PADDING_PX = 16;
export const MAX_BORDER_PX = 32;
export const MAX_EXTRUDE_PX = 4;
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const DEFAULT_IMAGE_NAME = 'sprites.png';
export const DEFAULT_CLASS_PREFIX = 'sprite';
export const ACCEPTED_MIME_TYPES: readonly string[] = [
  'image/png',
  'image/svg+xml',
  'image/webp',
  'image/jpeg',
];

export const PACKING_ALGORITHMS: readonly PackingAlgorithm[] = [
  'guillotine',
  'shelf',
  'grid',
];

export const DEMO_SPRITES: readonly DemoSpriteSpec[] = [
  { id: 'demo-chest', key: 'chest', width: 48, height: 40 },
  { id: 'demo-map', key: 'map', width: 44, height: 36 },
  { id: 'demo-shield', key: 'shield', width: 36, height: 42 },
  { id: 'demo-sword', key: 'sword', width: 32, height: 44 },
  { id: 'demo-potion', key: 'potion', width: 28, height: 36 },
  { id: 'demo-star', key: 'star', width: 32, height: 32 },
  { id: 'demo-key', key: 'key', width: 30, height: 18 },
  { id: 'demo-coin', key: 'coin', width: 24, height: 24 },
  { id: 'demo-heart', key: 'heart', width: 24, height: 22 },
  { id: 'demo-gem', key: 'gem', width: 22, height: 28 },
];

type InternalItem = {
  id: string;
  rawKey: string;
  key: string;
  width: number;
  height: number;
  outerWidth: number;
  outerHeight: number;
  cellWidth: number;
  cellHeight: number;
};

type FreeRect = {
  x: number;
  y: number;
  w: number;
  h: number;
};

type PlacedOuter = {
  item: InternalItem;
  outerX: number;
  outerY: number;
};

export function nextPowerOfTwo(value: number): number {
  const n = Math.max(1, Math.ceil(value));
  let p = 1;
  while (p < n && p < 65536) {
    p *= 2;
  }
  return p;
}

export function sanitizeSpriteKey(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '');

  if (!cleaned) return 'sprite';
  if (/^[0-9]/.test(cleaned)) return `s-${cleaned}`;
  return cleaned;
}

export function keyFromFilename(filename: string): string {
  const dot = filename.lastIndexOf('.');
  const stem = dot > 0 ? filename.slice(0, dot) : filename;
  return sanitizeSpriteKey(stem);
}

export function sanitizeCssPrefix(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-_0-9]+|[-_]+$/g, '');
  return cleaned || DEFAULT_CLASS_PREFIX;
}

export function sanitizeImageFilename(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[\r\n"'<>\\]/g, '')
    .replace(/\s+/g, '-');
  if (!cleaned) return DEFAULT_IMAGE_NAME;
  return cleaned.toLowerCase().endsWith('.png') ? cleaned : `${cleaned}.png`;
}

export function ensureUniqueSpriteKeys(
  sprites: readonly SpriteInput[],
): Array<{ sprite: SpriteInput; sanitizedKey: string }> {
  const counts = new Map<string, number>();
  return sprites.map((sprite) => {
    const base = sanitizeSpriteKey(sprite.key);
    const seen = counts.get(base) ?? 0;
    if (seen === 0 && !counts.has(base)) {
      counts.set(base, 1);
      return { sprite, sanitizedKey: base };
    }
    let nextNum = seen + 1;
    let candidate = `${base}-${nextNum}`;
    while (counts.has(candidate)) {
      nextNum += 1;
      candidate = `${base}-${nextNum}`;
    }
    counts.set(base, nextNum);
    counts.set(candidate, 1);
    return { sprite, sanitizedKey: candidate };
  });
}

function validateOptions(options: PackOptions): boolean {
  if (
    !Number.isInteger(options.padding) ||
    options.padding < 0 ||
    options.padding > MAX_PADDING_PX
  ) {
    return false;
  }
  if (
    !Number.isInteger(options.border) ||
    options.border < 0 ||
    options.border > MAX_BORDER_PX
  ) {
    return false;
  }
  if (
    !Number.isInteger(options.extrude) ||
    options.extrude < 0 ||
    options.extrude > MAX_EXTRUDE_PX
  ) {
    return false;
  }
  return (
    options.algorithm === 'shelf' ||
    options.algorithm === 'guillotine' ||
    options.algorithm === 'grid'
  );
}

function buildInternalItems(
  sprites: readonly SpriteInput[],
  padding: number,
  extrude: number,
): InternalItem[] | null {
  const unique = ensureUniqueSpriteKeys(sprites);
  const items: InternalItem[] = [];
  for (const { sprite, sanitizedKey } of unique) {
    if (
      !Number.isInteger(sprite.width) ||
      !Number.isInteger(sprite.height) ||
      sprite.width <= 0 ||
      sprite.height <= 0 ||
      sprite.width > MAX_SPRITE_DIM ||
      sprite.height > MAX_SPRITE_DIM
    ) {
      return null;
    }
    const outerWidth = sprite.width + extrude * 2;
    const outerHeight = sprite.height + extrude * 2;
    items.push({
      id: sprite.id,
      rawKey: sprite.key,
      key: sanitizedKey,
      width: sprite.width,
      height: sprite.height,
      outerWidth,
      outerHeight,
      cellWidth: outerWidth + padding,
      cellHeight: outerHeight + padding,
    });
  }
  return items;
}

function packShelf(
  items: readonly InternalItem[],
  padding: number,
  border: number,
  powerOfTwo: boolean,
): PlacedOuter[] | null {
  const sorted = [...items].sort(
    (a, b) =>
      b.outerHeight - a.outerHeight ||
      b.outerWidth - a.outerWidth ||
      a.key.localeCompare(b.key),
  );

  const maxOuterW = Math.max(...sorted.map((s) => s.outerWidth));
  const totalCellArea = sorted.reduce(
    (sum, s) => sum + s.cellWidth * s.cellHeight,
    0,
  );
  const maxUsableWidth = MAX_SHEET_DIM - border * 2;
  if (maxOuterW > maxUsableWidth) return null;

  const baseTarget = Math.max(maxOuterW, Math.ceil(Math.sqrt(totalCellArea)));
  const candidates = new Set<number>([
    Math.min(maxUsableWidth, baseTarget),
    Math.min(maxUsableWidth, Math.ceil(baseTarget * 1.15)),
    Math.min(maxUsableWidth, Math.ceil(baseTarget * 1.35)),
  ]);
  if (powerOfTwo) {
    const potInner = nextPowerOfTwo(baseTarget + border * 2) - border * 2;
    if (potInner >= maxOuterW && potInner <= maxUsableWidth) {
      candidates.add(potInner);
    }
    const nextPotInner = nextPowerOfTwo(baseTarget + border * 2 + 1) - border * 2;
    if (nextPotInner >= maxOuterW && nextPotInner <= maxUsableWidth) {
      candidates.add(nextPotInner);
    }
  }

  let bestPlacements: PlacedOuter[] | null = null;
  let bestSheetArea = Infinity;
  let bestRatio = Infinity;

  for (const targetWidth of candidates) {
    const placed: PlacedOuter[] = [];
    let cursorX = 0;
    let shelfY = 0;
    let shelfHeight = 0;
    let maxRight = 0;
    let maxBottom = 0;

    for (const item of sorted) {
      if (cursorX > 0 && cursorX + item.outerWidth > targetWidth) {
        shelfY += shelfHeight + padding;
        cursorX = 0;
        shelfHeight = 0;
      }
      const outerX = border + cursorX;
      const outerY = border + shelfY;
      placed.push({ item, outerX, outerY });
      maxRight = Math.max(maxRight, outerX + item.outerWidth);
      maxBottom = Math.max(maxBottom, outerY + item.outerHeight);
      cursorX += item.outerWidth + padding;
      shelfHeight = Math.max(shelfHeight, item.outerHeight);
    }

    const contentW = maxRight + border;
    const contentH = maxBottom + border;
    if (contentW > MAX_SHEET_DIM || contentH > MAX_SHEET_DIM) continue;

    const sheetW = powerOfTwo ? nextPowerOfTwo(contentW) : contentW;
    const sheetH = powerOfTwo ? nextPowerOfTwo(contentH) : contentH;
    if (sheetW > MAX_SHEET_DIM || sheetH > MAX_SHEET_DIM) continue;

    const area = sheetW * sheetH;
    const ratio = Math.max(sheetW / sheetH, sheetH / sheetW);
    if (area < bestSheetArea || (area === bestSheetArea && ratio < bestRatio)) {
      bestSheetArea = area;
      bestRatio = ratio;
      bestPlacements = placed;
    }
  }

  return bestPlacements;
}

function isContained(inner: FreeRect, outer: FreeRect): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.w <= outer.x + outer.w &&
    inner.y + inner.h <= outer.y + outer.h
  );
}

function pruneFreeRects(rects: FreeRect[]): FreeRect[] {
  const keep: FreeRect[] = [];
  for (let i = 0; i < rects.length; i += 1) {
    let contained = false;
    for (let j = 0; j < rects.length; j += 1) {
      if (i === j) continue;
      if (isContained(rects[i], rects[j])) {
        if (
          rects[i].x === rects[j].x &&
          rects[i].y === rects[j].y &&
          rects[i].w === rects[j].w &&
          rects[i].h === rects[j].h &&
          j > i
        ) {
          continue;
        }
        contained = true;
        break;
      }
    }
    if (!contained) keep.push(rects[i]);
  }
  return keep;
}

function tryGuillotineAtWidth(
  sorted: readonly InternalItem[],
  usableWidth: number,
  usableHeight: number,
  padding: number,
  border: number,
): PlacedOuter[] | null {
  let freeRects: FreeRect[] = [{ x: 0, y: 0, w: usableWidth, h: usableHeight }];
  const placed: PlacedOuter[] = [];

  for (const item of sorted) {
    const reqW = item.outerWidth + padding;
    const reqH = item.outerHeight + padding;

    let bestIndex = -1;
    let bestAreaFit = Infinity;
    let bestShortSideFit = Infinity;
    let bestY = Infinity;
    let bestX = Infinity;

    for (let i = 0; i < freeRects.length; i += 1) {
      const r = freeRects[i];
      // Allow sprite to touch the right/bottom boundary without trailing padding
      const fitW = r.x + r.w === usableWidth ? item.outerWidth : reqW;
      const fitH = r.y + r.h === usableHeight ? item.outerHeight : reqH;
      if (fitW <= r.w && fitH <= r.h) {
        const areaFit = r.w * r.h - fitW * fitH;
        const shortSideFit = Math.min(r.w - fitW, r.h - fitH);
        if (
          areaFit < bestAreaFit ||
          (areaFit === bestAreaFit && shortSideFit < bestShortSideFit) ||
          (areaFit === bestAreaFit &&
            shortSideFit === bestShortSideFit &&
            r.y < bestY) ||
          (areaFit === bestAreaFit &&
            shortSideFit === bestShortSideFit &&
            r.y === bestY &&
            r.x < bestX)
        ) {
          bestIndex = i;
          bestAreaFit = areaFit;
          bestShortSideFit = shortSideFit;
          bestY = r.y;
          bestX = r.x;
        }
      }
    }

    if (bestIndex === -1) return null;

    const chosen = freeRects[bestIndex];
    const usedW = Math.min(chosen.w, reqW);
    const usedH = Math.min(chosen.h, reqH);

    placed.push({
      item,
      outerX: border + chosen.x,
      outerY: border + chosen.y,
    });

    const rightW = chosen.w - usedW;
    const bottomH = chosen.h - usedH;
    freeRects.splice(bestIndex, 1);

    // Shorter-axis split minimizes fragmentation of the remaining space
    if (rightW <= bottomH) {
      if (rightW > 0) {
        freeRects.push({
          x: chosen.x + usedW,
          y: chosen.y,
          w: rightW,
          h: usedH,
        });
      }
      if (bottomH > 0) {
        freeRects.push({
          x: chosen.x,
          y: chosen.y + usedH,
          w: chosen.w,
          h: bottomH,
        });
      }
    } else {
      if (bottomH > 0) {
        freeRects.push({
          x: chosen.x,
          y: chosen.y + usedH,
          w: usedW,
          h: bottomH,
        });
      }
      if (rightW > 0) {
        freeRects.push({
          x: chosen.x + usedW,
          y: chosen.y,
          w: rightW,
          h: chosen.h,
        });
      }
    }

    if (freeRects.length > 48) {
      freeRects = pruneFreeRects(freeRects);
    }
  }

  return placed;
}

function packGuillotine(
  items: readonly InternalItem[],
  padding: number,
  border: number,
  powerOfTwo: boolean,
): PlacedOuter[] | null {
  const sortStrategies: InternalItem[][] = [
    [...items].sort(
      (a, b) =>
        Math.max(b.outerWidth, b.outerHeight) -
          Math.max(a.outerWidth, a.outerHeight) ||
        b.outerWidth * b.outerHeight - a.outerWidth * a.outerHeight ||
        a.key.localeCompare(b.key),
    ),
    [...items].sort(
      (a, b) =>
        b.outerHeight - a.outerHeight ||
        b.outerWidth - a.outerWidth ||
        a.key.localeCompare(b.key),
    ),
    [...items].sort(
      (a, b) =>
        b.outerWidth * b.outerHeight - a.outerWidth * a.outerHeight ||
        b.outerHeight - a.outerHeight ||
        a.key.localeCompare(b.key),
    ),
  ];

  const maxOuterW = Math.max(...items.map((s) => s.outerWidth));
  const totalOuterArea = items.reduce(
    (sum, s) => sum + s.outerWidth * s.outerHeight,
    0,
  );
  const totalCellArea = items.reduce(
    (sum, s) => sum + s.cellWidth * s.cellHeight,
    0,
  );
  const maxUsableDim = MAX_SHEET_DIM - border * 2;
  if (maxOuterW > maxUsableDim) return null;

  const minWidth = Math.max(maxOuterW, Math.ceil(Math.sqrt(totalOuterArea)));
  const baseTarget = Math.max(minWidth, Math.ceil(Math.sqrt(totalCellArea)));
  const candidates = new Set<number>([
    Math.min(maxUsableDim, minWidth),
    Math.min(maxUsableDim, baseTarget),
    Math.min(maxUsableDim, Math.ceil(baseTarget * 1.05)),
    Math.min(maxUsableDim, Math.ceil(baseTarget * 1.15)),
    Math.min(maxUsableDim, Math.ceil(baseTarget * 1.28)),
    Math.min(maxUsableDim, Math.ceil(baseTarget * 1.5)),
  ]);

  if (powerOfTwo) {
    for (let dim = 32; dim <= MAX_SHEET_DIM; dim *= 2) {
      const inner = dim - border * 2;
      if (inner >= maxOuterW && inner >= minWidth * 0.7 && inner <= maxUsableDim) {
        candidates.add(inner);
      }
    }
  }

  let bestPlacements: PlacedOuter[] | null = null;
  let bestSheetArea = Infinity;
  let bestRatio = Infinity;

  for (const sorted of sortStrategies) {
    for (const width of candidates) {
      const placed = tryGuillotineAtWidth(
        sorted,
        width,
        maxUsableDim,
        padding,
        border,
      );
      if (!placed) continue;

      const maxRight = Math.max(
        ...placed.map((p) => p.outerX + p.item.outerWidth),
      );
      const maxBottom = Math.max(
        ...placed.map((p) => p.outerY + p.item.outerHeight),
      );
      const contentW = maxRight + border;
      const contentH = maxBottom + border;
      if (contentW > MAX_SHEET_DIM || contentH > MAX_SHEET_DIM) continue;

      const sheetW = powerOfTwo ? nextPowerOfTwo(contentW) : contentW;
      const sheetH = powerOfTwo ? nextPowerOfTwo(contentH) : contentH;
      if (sheetW > MAX_SHEET_DIM || sheetH > MAX_SHEET_DIM) continue;

      const area = sheetW * sheetH;
      const ratio = Math.max(sheetW / sheetH, sheetH / sheetW);
      if (area < bestSheetArea || (area === bestSheetArea && ratio < bestRatio)) {
        bestSheetArea = area;
        bestRatio = ratio;
        bestPlacements = placed;
      }
    }
  }

  return bestPlacements;
}

function packGrid(
  items: readonly InternalItem[],
  padding: number,
  border: number,
): PlacedOuter[] | null {
  const maxOuterW = Math.max(...items.map((s) => s.outerWidth));
  const maxOuterH = Math.max(...items.map((s) => s.outerHeight));
  const n = items.length;
  const cols = Math.max(
    1,
    Math.min(
      n,
      Math.ceil(Math.sqrt(n * ((maxOuterH + padding) / (maxOuterW + padding)))),
    ),
  );
  const rows = Math.ceil(n / cols);
  const contentW = cols * maxOuterW + (cols - 1) * padding + border * 2;
  const contentH = rows * maxOuterH + (rows - 1) * padding + border * 2;
  if (contentW > MAX_SHEET_DIM || contentH > MAX_SHEET_DIM) return null;

  return items.map((item, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    return {
      item,
      outerX: border + col * (maxOuterW + padding),
      outerY: border + row * (maxOuterH + padding),
    };
  });
}

export function packSprites(
  sprites: readonly SpriteInput[],
  options: PackOptions,
): PackOutcome {
  if (!validateOptions(options)) {
    return { ok: false, error: 'invalid_options' };
  }
  if (sprites.length === 0) {
    return { ok: false, error: 'empty' };
  }
  if (sprites.length > MAX_SPRITES) {
    return { ok: false, error: 'too_many_sprites' };
  }

  const items = buildInternalItems(sprites, options.padding, options.extrude);
  if (!items) {
    return { ok: false, error: 'invalid_dimensions' };
  }

  const placed =
    options.algorithm === 'shelf'
      ? packShelf(items, options.padding, options.border, options.powerOfTwo)
      : options.algorithm === 'grid'
        ? packGrid(items, options.padding, options.border)
        : packGuillotine(
            items,
            options.padding,
            options.border,
            options.powerOfTwo,
          );

  if (!placed || placed.length !== items.length) {
    return { ok: false, error: 'sheet_overflow' };
  }

  const maxRight = Math.max(
    ...placed.map((p) => p.outerX + p.item.outerWidth),
  );
  const maxBottom = Math.max(
    ...placed.map((p) => p.outerY + p.item.outerHeight),
  );
  const contentWidth = maxRight + options.border;
  const contentHeight = maxBottom + options.border;
  const sheetWidth = options.powerOfTwo
    ? nextPowerOfTwo(contentWidth)
    : contentWidth;
  const sheetHeight = options.powerOfTwo
    ? nextPowerOfTwo(contentHeight)
    : contentHeight;

  if (sheetWidth > MAX_SHEET_DIM || sheetHeight > MAX_SHEET_DIM) {
    return { ok: false, error: 'sheet_overflow' };
  }

  const packedSprites: PackedSprite[] = placed.map(({ item, outerX, outerY }) => ({
    id: item.id,
    rawKey: item.rawKey,
    key: item.key,
    x: outerX + options.extrude,
    y: outerY + options.extrude,
    width: item.width,
    height: item.height,
    outerX,
    outerY,
    outerWidth: item.outerWidth,
    outerHeight: item.outerHeight,
    extrude: options.extrude,
  }));

  const spriteArea = packedSprites.reduce(
    (sum, s) => sum + s.width * s.height,
    0,
  );
  const sheetArea = sheetWidth * sheetHeight;
  const wastedArea = Math.max(0, sheetArea - spriteArea);
  const efficiency = sheetArea > 0 ? spriteArea / sheetArea : 0;

  return {
    ok: true,
    value: {
      algorithm: options.algorithm,
      sheetWidth,
      sheetHeight,
      contentWidth,
      contentHeight,
      sprites: packedSprites,
      spriteArea,
      sheetArea,
      wastedArea,
      efficiency,
      padding: options.padding,
      border: options.border,
      extrude: options.extrude,
      powerOfTwo: options.powerOfTwo,
    },
  };
}

export function compareAlgorithms(
  sprites: readonly SpriteInput[],
  options: Omit<PackOptions, 'algorithm'>,
): AlgorithmComparison[] {
  return PACKING_ALGORITHMS.map((algorithm) => ({
    algorithm,
    outcome: packSprites(sprites, { ...options, algorithm }),
  }));
}

function formatCssOffset(px: number): string {
  return px === 0 ? '0' : `-${px}px`;
}

export function generateCss(
  result: PackResult,
  options: CodeGenOptions,
): string {
  const imageName = sanitizeImageFilename(options.imageName);
  const prefix = sanitizeCssPrefix(options.classPrefix);

  const header = [
    `/* Generated sprite sheet: ${result.sheetWidth}x${result.sheetHeight}px (${(result.efficiency * 100).toFixed(1)}% packed) */`,
    `.${prefix} {`,
    `  display: inline-block;`,
    `  background-image: url("${imageName}");`,
    `  background-repeat: no-repeat;`,
    `  background-size: ${result.sheetWidth}px ${result.sheetHeight}px;`,
    `}`,
  ];

  const rules = result.sprites.map((s) =>
    [
      `.${prefix}-${s.key} {`,
      `  width: ${s.width}px;`,
      `  height: ${s.height}px;`,
      `  background-position: ${formatCssOffset(s.x)} ${formatCssOffset(s.y)};`,
      `}`,
    ].join('\n'),
  );

  return `${header.join('\n')}\n\n${rules.join('\n\n')}\n`;
}

export function generateScss(
  result: PackResult,
  options: CodeGenOptions,
): string {
  const imageName = sanitizeImageFilename(options.imageName);
  const prefix = sanitizeCssPrefix(options.classPrefix);

  const mapEntries = result.sprites.map(
    (s) => `  "${s.key}": (${s.x}px, ${s.y}px, ${s.width}px, ${s.height}px),`,
  );

  return [
    `// Generated sprite sheet: ${result.sheetWidth}x${result.sheetHeight}px`,
    `$${prefix}-image: "${imageName}";`,
    `$${prefix}-sheet-width: ${result.sheetWidth}px;`,
    `$${prefix}-sheet-height: ${result.sheetHeight}px;`,
    `$${prefix}-map: (`,
    ...mapEntries,
    `);`,
    ``,
    `@mixin ${prefix}($name) {`,
    `  $data: map-get($${prefix}-map, $name);`,
    `  @if $data == null {`,
    `    @error "Unknown sprite: #{$name}";`,
    `  }`,
    `  $x: nth($data, 1);`,
    `  $y: nth($data, 2);`,
    `  $w: nth($data, 3);`,
    `  $h: nth($data, 4);`,
    `  display: inline-block;`,
    `  width: $w;`,
    `  height: $h;`,
    `  background-image: url($${prefix}-image);`,
    `  background-repeat: no-repeat;`,
    `  background-size: $${prefix}-sheet-width $${prefix}-sheet-height;`,
    `  background-position: (-$x) (-$y);`,
    `}`,
    ``,
    `@mixin ${prefix}-classes {`,
    `  @each $name, $data in $${prefix}-map {`,
    `    .${prefix}-#{$name} {`,
    `      @include ${prefix}($name);`,
    `    }`,
    `  }`,
    `}`,
    ``,
  ].join('\n');
}

function buildAtlasMeta(result: PackResult, imageName: string) {
  return {
    app: 'RunLumi Sprite Sheet Packer',
    version: '1.0',
    image: imageName,
    format: 'RGBA8888',
    size: { w: result.sheetWidth, h: result.sheetHeight },
    scale: '1',
  };
}

function buildFrameEntry(s: PackedSprite) {
  return {
    frame: { x: s.x, y: s.y, w: s.width, h: s.height },
    rotated: false,
    trimmed: false,
    spriteSourceSize: { x: 0, y: 0, w: s.width, h: s.height },
    sourceSize: { w: s.width, h: s.height },
  };
}

export function generateJsonHash(
  result: PackResult,
  options: Pick<CodeGenOptions, 'imageName'>,
): string {
  const imageName = sanitizeImageFilename(options.imageName);
  const frames: Record<string, ReturnType<typeof buildFrameEntry>> = {};
  for (const s of result.sprites) {
    frames[s.key] = buildFrameEntry(s);
  }
  return `${JSON.stringify({ frames, meta: buildAtlasMeta(result, imageName) }, null, 2)}\n`;
}

export function generateJsonArray(
  result: PackResult,
  options: Pick<CodeGenOptions, 'imageName'>,
): string {
  const imageName = sanitizeImageFilename(options.imageName);
  const frames = result.sprites.map((s) => ({
    filename: s.key,
    ...buildFrameEntry(s),
  }));
  return `${JSON.stringify({ frames, meta: buildAtlasMeta(result, imageName) }, null, 2)}\n`;
}

export function generateHtmlPreview(
  result: PackResult,
  options: CodeGenOptions,
): string {
  const prefix = sanitizeCssPrefix(options.classPrefix);
  const cssStem = sanitizeImageFilename(options.imageName).replace(/\.png$/i, '');
  const items = result.sprites.map(
    (s) =>
      `  <span class="${prefix} ${prefix}-${s.key}" title="${s.key} (${s.width}x${s.height})"></span>`,
  );
  return [
    `<!doctype html>`,
    `<html lang="en">`,
    `<head>`,
    `  <meta charset="utf-8" />`,
    `  <title>${cssStem} sprite preview</title>`,
    `  <link rel="stylesheet" href="${cssStem}.css" />`,
    `</head>`,
    `<body>`,
    ...items,
    `</body>`,
    `</html>`,
    ``,
  ].join('\n');
}

export function generateExportCode(
  format: CodeExportFormat,
  result: PackResult,
  options: CodeGenOptions,
): { code: string; extension: string; mimeType: string } {
  switch (format) {
    case 'scss':
      return {
        code: generateScss(result, options),
        extension: 'scss',
        mimeType: 'text/x-scss',
      };
    case 'json-hash':
      return {
        code: generateJsonHash(result, options),
        extension: 'json',
        mimeType: 'application/json',
      };
    case 'json-array':
      return {
        code: generateJsonArray(result, options),
        extension: 'json',
        mimeType: 'application/json',
      };
    case 'css':
    default:
      return {
        code: generateCss(result, options),
        extension: 'css',
        mimeType: 'text/css',
      };
  }
}

export function hasOverlappingOuterBounds(result: PackResult): boolean {
  const sprites = result.sprites;
  for (let i = 0; i < sprites.length; i += 1) {
    const a = sprites[i];
    for (let j = i + 1; j < sprites.length; j += 1) {
      const b = sprites[j];
      const overlapX = a.outerX < b.outerX + b.outerWidth && a.outerX + a.outerWidth > b.outerX;
      const overlapY = a.outerY < b.outerY + b.outerHeight && a.outerY + a.outerHeight > b.outerY;
      if (overlapX && overlapY) return true;
    }
  }
  return false;
}
