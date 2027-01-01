export const MIN_SIZE = 3;
export const MAX_SIZE = 65;
export const DEFAULT_DIAMETER = 17;
export const STACK_SIZE = 64;

export type ShapeMode = 'circle' | 'disc' | 'ellipse' | 'dome' | 'sphere';
export type ThicknessMode = 'thin' | 'thick' | 'filled';
export type VoxelError = 'invalidSize' | 'sizeOutOfBounds' | 'layerOutOfBounds';

export type VoxelResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: VoxelError };

export type StackBreakdown = {
  total: number;
  stacks: number;
  remainder: number;
};

export type PlanOptions = {
  mode: ShapeMode;
  thickness: ThicknessMode;
  width: number;
  height: number;
  layerY?: number;
  csvDelimiter?: ',' | ';';
};

export type GridSlice = {
  width: number;
  height: number;
  y: number;
  maxY: number;
  cells: boolean[][];
  ghost: boolean[][] | null;
  blockCount: number;
  stacks: StackBreakdown;
  centerX: number;
  centerZ: number;
};

export type LayerSummary = {
  y: number;
  blocks: number;
  cumulativeBlocks: number;
  stacks: number;
  remainder: number;
  spanX: number;
  spanZ: number;
};

export type ShapePlan = {
  mode: ShapeMode;
  thickness: ThicknessMode;
  width: number;
  height: number;
  totalLayers: number;
  activeY: number;
  slice: GridSlice;
  totalBlocks: number;
  totalStacks: StackBreakdown;
  layers: LayerSummary[];
  ascii: string;
  csv: string;
};

export type SvgExportOptions = {
  showGrid?: boolean;
  showCenter?: boolean;
  showQuadrants?: boolean;
  showGhost?: boolean;
  ariaLabel?: string;
};

export function isShapeMode(value: string): value is ShapeMode {
  return (
    value === 'circle' ||
    value === 'disc' ||
    value === 'ellipse' ||
    value === 'dome' ||
    value === 'sphere'
  );
}

export function isThicknessMode(value: string): value is ThicknessMode {
  return value === 'thin' || value === 'thick' || value === 'filled';
}

export function is3dMode(mode: ShapeMode): boolean {
  return mode === 'dome' || mode === 'sphere';
}

export function computeStacks(total: number): StackBreakdown {
  const safe = Number.isFinite(total) && total > 0 ? Math.floor(total) : 0;
  return {
    total: safe,
    stacks: Math.floor(safe / STACK_SIZE),
    remainder: safe % STACK_SIZE,
  };
}

/** Stack noun for a count by the locale's plural rule (French and pt-BR use the singular for 0). */
export function stackUnit(code: string, stacks: number, one: string, many: string): string {
  return new Intl.PluralRules(code).select(stacks) === 'one' ? one : many;
}

/** Accessible name of a layer row's button. */
export function viewLayerLabel(view: string, column: string, layer: string): string {
  return `${view}: ${column} ${layer}`;
}

export function effectiveThickness(mode: ShapeMode, thickness: ThicknessMode): ThicknessMode {
  if (mode === 'disc') return 'filled';
  return thickness;
}

/** Blocks across the exact middle on each axis: 1 for an odd size, 2 for an even one. */
export function centerFootprint(width: number, height: number): { x: 1 | 2; z: 1 | 2 } {
  return { x: width % 2 === 1 ? 1 : 2, z: height % 2 === 1 ? 1 : 2 };
}

export function totalLayersFor(mode: ShapeMode, size: number): number {
  if (mode === 'sphere') return size;
  if (mode === 'dome') return Math.ceil(size / 2);
  return 1;
}

function insideEllipse(dx: number, dz: number, rx: number, rz: number): boolean {
  const nx = dx / rx;
  const nz = dz / rz;
  return nx * nx + nz * nz <= 1 + 1e-9;
}

function insideSphere(dx: number, dy: number, dz: number, r: number): boolean {
  return dx * dx + dy * dy + dz * dz <= r * r + 1e-9;
}

function buildFilled2d(width: number, height: number): boolean[][] {
  const cx = (width - 1) / 2;
  const cz = (height - 1) / 2;
  const rx = width / 2;
  const rz = height / 2;
  const grid: boolean[][] = [];

  for (let z = 0; z < height; z++) {
    const row: boolean[] = [];
    const dz = z - cz;
    for (let x = 0; x < width; x++) {
      const dx = x - cx;
      row.push(insideEllipse(dx, dz, rx, rz));
    }
    grid.push(row);
  }
  return grid;
}

function apply2dThickness(filled: boolean[][], thickness: ThicknessMode): boolean[][] {
  if (thickness === 'filled') return filled;
  const height = filled.length;
  const width = height > 0 ? filled[0].length : 0;
  const out: boolean[][] = [];

  for (let z = 0; z < height; z++) {
    const row: boolean[] = [];
    for (let x = 0; x < width; x++) {
      if (!filled[z][x]) {
        row.push(false);
        continue;
      }
      if (thickness === 'thin') {
        const hasOut =
          x === 0 ||
          z === 0 ||
          x === width - 1 ||
          z === height - 1 ||
          !filled[z][x - 1] ||
          !filled[z][x + 1] ||
          !filled[z - 1][x] ||
          !filled[z + 1][x];
        row.push(hasOut);
      } else {
        let hasOut = false;
        for (let oz = -1; oz <= 1 && !hasOut; oz++) {
          for (let ox = -1; ox <= 1; ox++) {
            if (ox === 0 && oz === 0) continue;
            const nx = x + ox;
            const nz = z + oz;
            if (nx < 0 || nz < 0 || nx >= width || nz >= height || !filled[nz][nx]) {
              hasOut = true;
              break;
            }
          }
        }
        row.push(hasOut);
      }
    }
    out.push(row);
  }
  return out;
}

function dyForLayer(mode: 'dome' | 'sphere', diameter: number, layerY: number): number {
  const c = (diameter - 1) / 2;
  if (mode === 'sphere') {
    return layerY - 1 - c;
  }
  const equatorOffset = diameter % 2 === 1 ? 0 : 0.5;
  return equatorOffset + (layerY - 1);
}

function build3dLayer(
  mode: 'dome' | 'sphere',
  diameter: number,
  layerY: number,
  thickness: ThicknessMode,
): boolean[][] {
  const c = (diameter - 1) / 2;
  const r = diameter / 2;
  const dy = dyForLayer(mode, diameter, layerY);
  const grid: boolean[][] = [];

  for (let z = 0; z < diameter; z++) {
    const row: boolean[] = [];
    const dz = z - c;
    for (let x = 0; x < diameter; x++) {
      const dx = x - c;
      if (!insideSphere(dx, dy, dz, r)) {
        row.push(false);
        continue;
      }
      if (thickness === 'filled') {
        row.push(true);
        continue;
      }
      if (thickness === 'thin') {
        // 6-connected 3D boundary keeps polar caps watertight and leaves dome base open.
        const hasOut =
          !insideSphere(dx - 1, dy, dz, r) ||
          !insideSphere(dx + 1, dy, dz, r) ||
          !insideSphere(dx, dy - 1, dz, r) ||
          !insideSphere(dx, dy + 1, dz, r) ||
          !insideSphere(dx, dy, dz - 1, r) ||
          !insideSphere(dx, dy, dz + 1, r);
        row.push(hasOut);
      } else {
        // 26-connected conservative boundary for thick hollow walls.
        let hasOut = false;
        for (let oy = -1; oy <= 1 && !hasOut; oy++) {
          for (let oz = -1; oz <= 1 && !hasOut; oz++) {
            for (let ox = -1; ox <= 1; ox++) {
              if (ox === 0 && oy === 0 && oz === 0) continue;
              if (!insideSphere(dx + ox, dy + oy, dz + oz, r)) {
                hasOut = true;
                break;
              }
            }
          }
        }
        row.push(hasOut);
      }
    }
    grid.push(row);
  }
  return grid;
}

function countBlocks(grid: boolean[][]): number {
  let count = 0;
  for (let z = 0; z < grid.length; z++) {
    const row = grid[z];
    for (let x = 0; x < row.length; x++) {
      if (row[x]) count++;
    }
  }
  return count;
}

function measureSpans(grid: boolean[][]): { spanX: number; spanZ: number } {
  let minX = Infinity;
  let maxX = -1;
  let minZ = Infinity;
  let maxZ = -1;

  for (let z = 0; z < grid.length; z++) {
    const row = grid[z];
    for (let x = 0; x < row.length; x++) {
      if (!row[x]) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
  }
  if (maxX < 0) return { spanX: 0, spanZ: 0 };
  return {
    spanX: maxX - minX + 1,
    spanZ: maxZ - minZ + 1,
  };
}

export function formatAsciiSchematic(
  slice: GridSlice,
  mode: ShapeMode,
  thickness: ThicknessMode,
): string {
  const header = is3dMode(mode)
    ? `# ${mode} (${thickness}) ${slice.width}x${slice.height} | Y=${slice.y}/${slice.maxY} | blocks=${slice.blockCount}`
    : `# ${mode} (${thickness}) ${slice.width}x${slice.height} | blocks=${slice.blockCount}`;
  const lines: string[] = [header];
  for (let z = 0; z < slice.cells.length; z++) {
    lines.push(slice.cells[z].map((on) => (on ? '#' : '.')).join(' '));
  }
  return lines.join('\n');
}

export function formatLayerCsv(layers: LayerSummary[], delimiter: ',' | ';' = ','): string {
  const header = ['Y', 'Blocks', 'CumulativeBlocks', 'Stacks', 'Remainder', 'SpanX', 'SpanZ'];
  const rows = layers.map((layer) =>
    [
      layer.y,
      layer.blocks,
      layer.cumulativeBlocks,
      layer.stacks,
      layer.remainder,
      layer.spanX,
      layer.spanZ,
    ].join(delimiter),
  );
  return [header.join(delimiter), ...rows].join('\n');
}

export function generateShapePlan(options: PlanOptions): VoxelResult<ShapePlan> {
  const rawW = options.width;
  const rawH = options.mode === 'ellipse' ? options.height : options.width;

  if (!Number.isFinite(rawW) || !Number.isFinite(rawH) || !Number.isInteger(rawW) || !Number.isInteger(rawH)) {
    return { ok: false, error: 'invalidSize' };
  }
  if (rawW < MIN_SIZE || rawW > MAX_SIZE || rawH < MIN_SIZE || rawH > MAX_SIZE) {
    return { ok: false, error: 'sizeOutOfBounds' };
  }

  const width = rawW;
  const height = rawH;
  const thickness = effectiveThickness(options.mode, options.thickness);
  const totalLayers = totalLayersFor(options.mode, width);

  let activeY = options.layerY ?? 1;
  if (!Number.isFinite(activeY) || !Number.isInteger(activeY)) {
    return { ok: false, error: 'layerOutOfBounds' };
  }
  if (activeY < 1 || activeY > totalLayers) {
    return { ok: false, error: 'layerOutOfBounds' };
  }

  const allGrids: boolean[][][] = [];
  const layers: LayerSummary[] = [];
  let cumulative = 0;

  if (options.mode === 'dome' || options.mode === 'sphere') {
    for (let y = 1; y <= totalLayers; y++) {
      const grid = build3dLayer(options.mode, width, y, thickness);
      allGrids.push(grid);
      const blocks = countBlocks(grid);
      cumulative += blocks;
      const st = computeStacks(blocks);
      const { spanX, spanZ } = measureSpans(grid);
      layers.push({
        y,
        blocks,
        cumulativeBlocks: cumulative,
        stacks: st.stacks,
        remainder: st.remainder,
        spanX,
        spanZ,
      });
    }
  } else {
    const filled = buildFilled2d(width, height);
    const grid = apply2dThickness(filled, thickness);
    allGrids.push(grid);
    const blocks = countBlocks(grid);
    cumulative = blocks;
    const st = computeStacks(blocks);
    const { spanX, spanZ } = measureSpans(grid);
    layers.push({
      y: 1,
      blocks,
      cumulativeBlocks: cumulative,
      stacks: st.stacks,
      remainder: st.remainder,
      spanX,
      spanZ,
    });
    activeY = 1;
  }

  const activeCells = allGrids[activeY - 1];
  const ghostCells = activeY > 1 ? allGrids[activeY - 2] : null;
  const activeBlockCount = layers[activeY - 1].blocks;

  const slice: GridSlice = {
    width,
    height,
    y: activeY,
    maxY: totalLayers,
    cells: activeCells,
    ghost: ghostCells,
    blockCount: activeBlockCount,
    stacks: computeStacks(activeBlockCount),
    centerX: (width - 1) / 2,
    centerZ: (height - 1) / 2,
  };

  const totalStacks = computeStacks(cumulative);
  const ascii = formatAsciiSchematic(slice, options.mode, thickness);
  const csv = formatLayerCsv(layers, options.csvDelimiter);

  return {
    ok: true,
    value: {
      mode: options.mode,
      thickness,
      width,
      height,
      totalLayers,
      activeY,
      slice,
      totalBlocks: cumulative,
      totalStacks,
      layers,
      ascii,
      csv,
    },
  };
}

export function buildBlueprintSvg(plan: ShapePlan, options: SvgExportOptions = {}): string {
  const {
    showGrid = true,
    showCenter = true,
    showQuadrants = false,
    showGhost = true,
    ariaLabel = `${plan.mode} ${plan.width}x${plan.height}`,
  } = options;

  const { slice } = plan;
  const cell = 16;
  const pad = 20;
  const gridW = slice.width * cell;
  const gridH = slice.height * cell;
  const viewW = gridW + pad * 2;
  const viewH = gridH + pad * 2;
  const safeLabel = ariaLabel
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewW} ${viewH}" role="img" aria-label="${safeLabel}" style="direction:ltr">`,
    `<rect x="0" y="0" width="${viewW}" height="${viewH}" fill="#ffffff"/>`,
    `<rect x="${pad}" y="${pad}" width="${gridW}" height="${gridH}" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>`,
  ];

  if (showQuadrants) {
    const midX = pad + gridW / 2;
    const midY = pad + gridH / 2;
    parts.push(`<rect x="${pad}" y="${pad}" width="${gridW / 2}" height="${gridH / 2}" fill="#e0f2fe" fill-opacity="0.45"/>`);
    parts.push(`<rect x="${midX}" y="${midY}" width="${gridW / 2}" height="${gridH / 2}" fill="#e0f2fe" fill-opacity="0.45"/>`);
    parts.push(`<rect x="${midX}" y="${pad}" width="${gridW / 2}" height="${gridH / 2}" fill="#fef3c7" fill-opacity="0.35"/>`);
    parts.push(`<rect x="${pad}" y="${midY}" width="${gridW / 2}" height="${gridH / 2}" fill="#fef3c7" fill-opacity="0.35"/>`);
  }

  if (showGhost && slice.ghost) {
    for (let z = 0; z < slice.height; z++) {
      for (let x = 0; x < slice.width; x++) {
        if (!slice.ghost[z][x] || slice.cells[z][x]) continue;
        parts.push(
          `<rect x="${pad + x * cell}" y="${pad + z * cell}" width="${cell}" height="${cell}" fill="#94a3b8" fill-opacity="0.32" stroke="#64748b" stroke-opacity="0.3" stroke-width="0.6"/>`,
        );
      }
    }
  }

  for (let z = 0; z < slice.height; z++) {
    for (let x = 0; x < slice.width; x++) {
      if (!slice.cells[z][x]) continue;
      parts.push(
        `<rect x="${pad + x * cell}" y="${pad + z * cell}" width="${cell}" height="${cell}" fill="#2563eb" stroke="#1e3a8a" stroke-width="0.8"/>`,
      );
    }
  }

  if (showGrid) {
    for (let x = 0; x <= slice.width; x++) {
      const px = pad + x * cell;
      const major = x % 4 === 0;
      parts.push(
        `<line x1="${px}" y1="${pad}" x2="${px}" y2="${pad + gridH}" stroke="${major ? '#94a3b8' : '#cbd5e1'}" stroke-width="${major ? '0.9' : '0.45'}" stroke-opacity="${major ? '0.65' : '0.6'}"/>`,
      );
    }
    for (let z = 0; z <= slice.height; z++) {
      const pz = pad + z * cell;
      const major = z % 4 === 0;
      parts.push(
        `<line x1="${pad}" y1="${pz}" x2="${pad + gridW}" y2="${pz}" stroke="${major ? '#94a3b8' : '#cbd5e1'}" stroke-width="${major ? '0.9' : '0.45'}" stroke-opacity="${major ? '0.65' : '0.6'}"/>`,
      );
    }
  }

  if (showCenter) {
    const cx = pad + (slice.centerX + 0.5) * cell;
    const cz = pad + (slice.centerZ + 0.5) * cell;
    parts.push(
      `<line x1="${cx}" y1="${pad}" x2="${cx}" y2="${pad + gridH}" stroke="#dc2626" stroke-width="1.2" stroke-dasharray="4 3" stroke-opacity="0.85"/>`,
    );
    parts.push(
      `<line x1="${pad}" y1="${cz}" x2="${pad + gridW}" y2="${cz}" stroke="#dc2626" stroke-width="1.2" stroke-dasharray="4 3" stroke-opacity="0.85"/>`,
    );
    parts.push(
      `<circle cx="${cx}" cy="${cz}" r="3.2" fill="#dc2626" stroke="#ffffff" stroke-width="1"/>`,
    );
  }

  parts.push('</svg>');
  return parts.join('');
}
