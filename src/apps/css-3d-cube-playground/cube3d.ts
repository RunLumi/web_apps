export type FaceId = 'front' | 'back' | 'right' | 'left' | 'top' | 'bottom';

export type ProjectionMode = 'perspective' | 'orthographic';

export type OutputTab = 'css' | 'html' | 'matrix';

export type PresetId =
  | 'true-isometric'
  | 'dimetric-stack'
  | 'floating-monolith'
  | 'exploded-wireframe'
  | 'glass-prism'
  | 'packaging-box'
  | 'flat-card-tilt'
  | 'retro-terminal';

export type CubeColors = {
  front: string;
  top: string;
  right: string;
  accent: string;
};

export type CubeState = {
  presetId: PresetId | null;
  width: number;
  height: number;
  depth: number;
  projection: ProjectionMode;
  perspective: number;
  rotateX: number;
  rotateY: number;
  rotateZ: number;
  explode: number;
  opacity: number;
  backfaceHidden: boolean;
  showLabels: boolean;
  directionalShading: boolean;
  wireframe: boolean;
  autoSpin: boolean;
  spinDuration: number;
  colors: CubeColors;
};

export type CubeErrorCode =
  | 'INVALID_NUMBER'
  | 'DIM_OUT_OF_RANGE'
  | 'PERSPECTIVE_OUT_OF_RANGE'
  | 'ROTATION_OUT_OF_RANGE'
  | 'EXPLODE_OUT_OF_RANGE'
  | 'OPACITY_OUT_OF_RANGE'
  | 'INVALID_COLOR'
  | 'INVALID_DURATION';

export type Result<T> = { ok: true; value: T } | { ok: false; error: CubeErrorCode };

export type FaceGeometry = {
  id: FaceId;
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
  translateZ: number;
  rotationTransform: string;
  transform: string;
  baseHex: string;
  shadedHex: string;
  lightFactor: number;
};

export type Matrix4 = [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

export type CubePreset = {
  id: PresetId;
  state: Omit<CubeState, 'presetId'>;
};

export const FACE_IDS: readonly FaceId[] = ['front', 'back', 'right', 'left', 'top', 'bottom'];

export const MIN_DIM = 80;
export const MAX_DIM = 260;
export const MIN_PERSPECTIVE = 250;
export const MAX_PERSPECTIVE = 2000;
export const MIN_ROTATE = -180;
export const MAX_ROTATE = 180;
export const MIN_EXPLODE = 0;
export const MAX_EXPLODE = 80;
export const MIN_OPACITY = 0.2;
export const MAX_OPACITY = 1;
export const MIN_SPIN_DURATION = 2;
export const MAX_SPIN_DURATION = 24;

export const TRUE_ISOMETRIC_X = -35.264;
export const TRUE_ISOMETRIC_Y = 45;

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

const FACE_NORMALS: Record<FaceId, [number, number, number]> = {
  front: [0, 0, 1],
  back: [0, 0, -1],
  right: [1, 0, 0],
  left: [-1, 0, 0],
  top: [0, -1, 0],
  bottom: [0, 1, 0],
};

// Normalized key light coming from upper-right-front in CSS space (Y points down)
const KEY_LIGHT: [number, number, number] = normalizeVec3(0.45, -0.72, 0.53);

function normalizeVec3(x: number, y: number, z: number): [number, number, number] {
  const len = Math.sqrt(x * x + y * y + z * z);
  if (len === 0) return [0, 0, 1];
  return [x / len, y / len, z / len];
}

export const CUBE_PRESETS: readonly CubePreset[] = [
  {
    id: 'true-isometric',
    state: {
      width: 140,
      height: 140,
      depth: 140,
      projection: 'orthographic',
      perspective: 900,
      rotateX: TRUE_ISOMETRIC_X,
      rotateY: TRUE_ISOMETRIC_Y,
      rotateZ: 0,
      explode: 0,
      opacity: 0.96,
      backfaceHidden: false,
      showLabels: true,
      directionalShading: true,
      wireframe: false,
      autoSpin: false,
      spinDuration: 8,
      colors: {
        front: '#3b82f6',
        top: '#93c5fd',
        right: '#1d4ed8',
        accent: '#0f172a',
      },
    },
  },
  {
    id: 'dimetric-stack',
    state: {
      width: 200,
      height: 80,
      depth: 160,
      projection: 'perspective',
      perspective: 900,
      rotateX: -28,
      rotateY: 36,
      rotateZ: 0,
      explode: 10,
      opacity: 0.94,
      backfaceHidden: false,
      showLabels: true,
      directionalShading: true,
      wireframe: false,
      autoSpin: false,
      spinDuration: 10,
      colors: {
        front: '#6366f1',
        top: '#c4b5fd',
        right: '#3730a3',
        accent: '#14b8a6',
      },
    },
  },
  {
    id: 'floating-monolith',
    state: {
      width: 110,
      height: 240,
      depth: 110,
      projection: 'perspective',
      perspective: 1100,
      rotateX: -18,
      rotateY: -34,
      rotateZ: 4,
      explode: 0,
      opacity: 0.98,
      backfaceHidden: true,
      showLabels: false,
      directionalShading: true,
      wireframe: false,
      autoSpin: false,
      spinDuration: 12,
      colors: {
        front: '#334155',
        top: '#64748b',
        right: '#0f172a',
        accent: '#38bdf8',
      },
    },
  },
  {
    id: 'exploded-wireframe',
    state: {
      width: 140,
      height: 140,
      depth: 140,
      projection: 'perspective',
      perspective: 950,
      rotateX: -24,
      rotateY: 38,
      rotateZ: 0,
      explode: 44,
      opacity: 0.32,
      backfaceHidden: false,
      showLabels: true,
      directionalShading: false,
      wireframe: true,
      autoSpin: false,
      spinDuration: 9,
      colors: {
        front: '#0ea5e9',
        top: '#38bdf8',
        right: '#0284c7',
        accent: '#22d3ee',
      },
    },
  },
  {
    id: 'glass-prism',
    state: {
      width: 160,
      height: 160,
      depth: 120,
      projection: 'perspective',
      perspective: 800,
      rotateX: -22,
      rotateY: 32,
      rotateZ: -6,
      explode: 0,
      opacity: 0.42,
      backfaceHidden: false,
      showLabels: false,
      directionalShading: true,
      wireframe: false,
      autoSpin: false,
      spinDuration: 10,
      colors: {
        front: '#38bdf8',
        top: '#f0abfc',
        right: '#2dd4bf',
        accent: '#e0f2fe',
      },
    },
  },
  {
    id: 'packaging-box',
    state: {
      width: 200,
      height: 130,
      depth: 140,
      projection: 'perspective',
      perspective: 1000,
      rotateX: -20,
      rotateY: -38,
      rotateZ: 0,
      explode: 0,
      opacity: 1,
      backfaceHidden: true,
      showLabels: true,
      directionalShading: true,
      wireframe: false,
      autoSpin: false,
      spinDuration: 11,
      colors: {
        front: '#d97706',
        top: '#fcd34d',
        right: '#b45309',
        accent: '#451a03',
      },
    },
  },
  {
    id: 'flat-card-tilt',
    state: {
      width: 230,
      height: 150,
      depth: 80,
      projection: 'perspective',
      perspective: 750,
      rotateX: 16,
      rotateY: -22,
      rotateZ: 2,
      explode: 0,
      opacity: 0.95,
      backfaceHidden: true,
      showLabels: true,
      directionalShading: true,
      wireframe: false,
      autoSpin: false,
      spinDuration: 8,
      colors: {
        front: '#e11d48',
        top: '#fda4af',
        right: '#9f1239',
        accent: '#fde68a',
      },
    },
  },
  {
    id: 'retro-terminal',
    state: {
      width: 180,
      height: 140,
      depth: 160,
      projection: 'perspective',
      perspective: 680,
      rotateX: -14,
      rotateY: 28,
      rotateZ: 0,
      explode: 8,
      opacity: 0.96,
      backfaceHidden: false,
      showLabels: true,
      directionalShading: true,
      wireframe: false,
      autoSpin: false,
      spinDuration: 8,
      colors: {
        front: '#059669',
        top: '#6ee7b7',
        right: '#065f46',
        accent: '#a7f3d0',
      },
    },
  },
];

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function wrapAngle(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  let result = ((deg + 180) % 360 + 360) % 360 - 180;
  if (result === -180 && deg > 0) result = 180;
  return roundTo(result, 1);
}

export function roundTo(value: number, decimals = 3): number {
  const factor = Math.pow(10, decimals);
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function formatNum(value: number, decimals = 2): string {
  const r = roundTo(value, decimals);
  return String(r);
}

export function createDefaultState(): CubeState {
  const first = CUBE_PRESETS[0];
  return {
    presetId: first.id,
    ...first.state,
    colors: { ...first.state.colors },
  };
}

export function applyPreset(presetId: PresetId): CubeState {
  const preset = CUBE_PRESETS.find((p) => p.id === presetId) ?? CUBE_PRESETS[0];
  return {
    presetId: preset.id,
    ...preset.state,
    colors: { ...preset.state.colors },
  };
}

export function isValidHexColor(hex: string): boolean {
  return HEX_COLOR_RE.test(hex.trim());
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.trim().replace('#', '');
  if (clean.length !== 6 || !/^[0-9a-fA-F]{6}$/.test(clean)) {
    return [59, 130, 246];
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [r, g, b];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number): string => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  const a = roundTo(clamp(alpha, 0, 1), 2);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

export function shadeHex(hex: string, factor: number): string {
  const [r, g, b] = hexToRgb(hex);
  if (factor <= 1) {
    return rgbToHex(r * factor, g * factor, b * factor);
  }
  const lift = clamp(factor - 1, 0, 1);
  return rgbToHex(r + (255 - r) * lift, g + (255 - g) * lift, b + (255 - b) * lift);
}

export function validateCubeState(state: CubeState): Result<CubeState> {
  const nums: number[] = [
    state.width,
    state.height,
    state.depth,
    state.perspective,
    state.rotateX,
    state.rotateY,
    state.rotateZ,
    state.explode,
    state.opacity,
    state.spinDuration,
  ];
  if (nums.some((n) => !Number.isFinite(n))) {
    return { ok: false, error: 'INVALID_NUMBER' };
  }
  if (
    state.width < MIN_DIM ||
    state.width > MAX_DIM ||
    state.height < MIN_DIM ||
    state.height > MAX_DIM ||
    state.depth < MIN_DIM ||
    state.depth > MAX_DIM
  ) {
    return { ok: false, error: 'DIM_OUT_OF_RANGE' };
  }
  if (state.perspective < MIN_PERSPECTIVE || state.perspective > MAX_PERSPECTIVE) {
    return { ok: false, error: 'PERSPECTIVE_OUT_OF_RANGE' };
  }
  if (
    state.rotateX < MIN_ROTATE ||
    state.rotateX > MAX_ROTATE ||
    state.rotateY < MIN_ROTATE ||
    state.rotateY > MAX_ROTATE ||
    state.rotateZ < MIN_ROTATE ||
    state.rotateZ > MAX_ROTATE
  ) {
    return { ok: false, error: 'ROTATION_OUT_OF_RANGE' };
  }
  if (state.explode < MIN_EXPLODE || state.explode > MAX_EXPLODE) {
    return { ok: false, error: 'EXPLODE_OUT_OF_RANGE' };
  }
  if (state.opacity < MIN_OPACITY || state.opacity > MAX_OPACITY) {
    return { ok: false, error: 'OPACITY_OUT_OF_RANGE' };
  }
  if (state.spinDuration < MIN_SPIN_DURATION || state.spinDuration > MAX_SPIN_DURATION) {
    return { ok: false, error: 'INVALID_DURATION' };
  }
  if (
    !isValidHexColor(state.colors.front) ||
    !isValidHexColor(state.colors.top) ||
    !isValidHexColor(state.colors.right) ||
    !isValidHexColor(state.colors.accent)
  ) {
    return { ok: false, error: 'INVALID_COLOR' };
  }
  return { ok: true, value: state };
}

export function multiplyMat4(a: Matrix4, b: Matrix4): Matrix4 {
  const out: number[] = new Array<number>(16).fill(0);
  // Column-major multiplication: out[col * 4 + row] = sum_k a[k * 4 + row] * b[col * 4 + k]
  for (let col = 0; col < 4; col += 1) {
    for (let row = 0; row < 4; row += 1) {
      let sum = 0;
      for (let k = 0; k < 4; k += 1) {
        sum += a[k * 4 + row] * b[col * 4 + k];
      }
      out[col * 4 + row] = sum;
    }
  }
  return out as Matrix4;
}

export function identityMat4(): Matrix4 {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

export function makeRotateXMat4(deg: number): Matrix4 {
  const rad = (deg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1];
}

export function makeRotateYMat4(deg: number): Matrix4 {
  const rad = (deg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1];
}

export function makeRotateZMat4(deg: number): Matrix4 {
  const rad = (deg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

export function makePerspectiveMat4(distance: number): Matrix4 {
  const d = Math.max(1, distance);
  // Column-major: m43 = -1 / d sits at index 11
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, -1 / d, 0, 0, 0, 1];
}

export function computeRotationMatrix(
  rotateX: number,
  rotateY: number,
  rotateZ: number,
): Matrix4 {
  const rx = makeRotateXMat4(rotateX);
  const ry = makeRotateYMat4(rotateY);
  const rz = makeRotateZMat4(rotateZ);
  return multiplyMat4(multiplyMat4(rx, ry), rz);
}

export function computeTransformMatrix(state: CubeState): Matrix4 {
  const rot = computeRotationMatrix(state.rotateX, state.rotateY, state.rotateZ);
  if (state.projection === 'perspective') {
    const p = makePerspectiveMat4(state.perspective);
    return multiplyMat4(p, rot);
  }
  return rot;
}

export function transformVec3ByMat4(
  m: Matrix4,
  v: [number, number, number],
): [number, number, number] {
  const [x, y, z] = v;
  const nx = m[0] * x + m[4] * y + m[8] * z;
  const ny = m[1] * x + m[5] * y + m[9] * z;
  const nz = m[2] * x + m[6] * y + m[10] * z;
  return [nx, ny, nz];
}

export function formatMatrix3d(matrix: Matrix4, decimals = 6): string {
  const parts = matrix.map((v) => {
    const rounded = roundTo(v, decimals);
    return Math.abs(rounded) < 1e-9 ? '0' : String(rounded);
  });
  return `matrix3d(${parts.join(', ')})`;
}

export function matrixToRows(matrix: Matrix4): [number, number, number, number][] {
  // Convert column-major matrix into 4 display rows
  const rows: [number, number, number, number][] = [];
  for (let r = 0; r < 4; r += 1) {
    rows.push([matrix[r], matrix[4 + r], matrix[8 + r], matrix[12 + r]]);
  }
  return rows;
}

export function computeFaceLightFactor(
  faceId: FaceId,
  rotationMatrix: Matrix4,
  directionalShading: boolean,
): number {
  if (!directionalShading) return 1;
  const normal = FACE_NORMALS[faceId];
  const worldNormal = transformVec3ByMat4(rotationMatrix, normal);
  const dot =
    worldNormal[0] * KEY_LIGHT[0] +
    worldNormal[1] * KEY_LIGHT[1] +
    worldNormal[2] * KEY_LIGHT[2];
  // Map dot [-1, 1] -> [0.64, 1.18]
  return roundTo(0.91 + dot * 0.27, 3);
}

export function getFaceBaseColor(faceId: FaceId, colors: CubeColors): string {
  switch (faceId) {
    case 'front':
      return colors.front;
    case 'back':
      return shadeHex(colors.front, 0.78);
    case 'top':
      return colors.top;
    case 'bottom':
      return shadeHex(colors.top, 0.7);
    case 'right':
      return colors.right;
    case 'left':
      return shadeHex(colors.right, 0.85);
    default:
      return colors.front;
  }
}

export function computeFaceGeometries(state: CubeState): FaceGeometry[] {
  const w = clamp(state.width, MIN_DIM, MAX_DIM);
  const h = clamp(state.height, MIN_DIM, MAX_DIM);
  const d = clamp(state.depth, MIN_DIM, MAX_DIM);
  const e = clamp(state.explode, MIN_EXPLODE, MAX_EXPLODE);
  const rotMat = computeRotationMatrix(state.rotateX, state.rotateY, state.rotateZ);

  const buildFace = (
    id: FaceId,
    fw: number,
    fh: number,
    offsetX: number,
    offsetY: number,
    baseZ: number,
    rotationTransform: string,
  ): FaceGeometry => {
    const translateZ = roundTo(baseZ + e, 2);
    const transform = rotationTransform
      ? `${rotationTransform} translateZ(${translateZ}px)`
      : `translateZ(${translateZ}px)`;
    const baseHex = getFaceBaseColor(id, state.colors);
    const lightFactor = computeFaceLightFactor(id, rotMat, state.directionalShading);
    const shadedHex = state.directionalShading ? shadeHex(baseHex, lightFactor) : baseHex;
    return {
      id,
      width: fw,
      height: fh,
      offsetX: roundTo(offsetX, 2),
      offsetY: roundTo(offsetY, 2),
      translateZ,
      rotationTransform,
      transform,
      baseHex,
      shadedHex,
      lightFactor,
    };
  };

  return [
    buildFace('front', w, h, 0, 0, d / 2, ''),
    buildFace('back', w, h, 0, 0, d / 2, 'rotateY(180deg)'),
    buildFace('right', d, h, (w - d) / 2, 0, w / 2, 'rotateY(90deg)'),
    buildFace('left', d, h, (w - d) / 2, 0, w / 2, 'rotateY(-90deg)'),
    buildFace('top', w, d, 0, (h - d) / 2, h / 2, 'rotateX(90deg)'),
    buildFace('bottom', w, d, 0, (h - d) / 2, h / 2, 'rotateX(-90deg)'),
  ];
}

export function buildCubeTransformCss(state: CubeState): string {
  const rx = formatNum(state.rotateX, 3);
  const ry = formatNum(state.rotateY, 3);
  const rz = formatNum(state.rotateZ, 3);
  return `rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg)`;
}

export function computeBoxMetrics(state: CubeState): {
  volumePx3: number;
  surfaceAreaPx2: number;
  diagonalPx: number;
} {
  const w = clamp(state.width, MIN_DIM, MAX_DIM);
  const h = clamp(state.height, MIN_DIM, MAX_DIM);
  const d = clamp(state.depth, MIN_DIM, MAX_DIM);
  return {
    volumePx3: Math.round(w * h * d),
    surfaceAreaPx2: Math.round(2 * (w * h + w * d + h * d)),
    diagonalPx: roundTo(Math.sqrt(w * w + h * h + d * d), 1),
  };
}

export function generateCssCode(
  state: CubeState,
  options: { includeKeyframes?: boolean; includeHeader?: string } = {},
): string {
  const includeKeyframes = options.includeKeyframes ?? state.autoSpin;
  const faces = computeFaceGeometries(state);
  const transform = buildCubeTransformCss(state);
  const lines: string[] = [];

  if (options.includeHeader) {
    lines.push(`/* ${options.includeHeader} */`, '');
  }

  lines.push('.scene {');
  lines.push(`  width: ${Math.round(state.width)}px;`);
  lines.push(`  height: ${Math.round(state.height)}px;`);
  if (state.projection === 'perspective') {
    lines.push(`  perspective: ${Math.round(state.perspective)}px;`);
  } else {
    lines.push('  perspective: none; /* orthographic / isometric */');
  }
  lines.push('}', '');

  lines.push('.cube {');
  lines.push('  position: relative;');
  lines.push('  width: 100%;');
  lines.push('  height: 100%;');
  lines.push('  transform-style: preserve-3d;');
  lines.push(`  transform: ${transform};`);
  if (includeKeyframes) {
    lines.push(
      `  animation: cube-spin ${formatNum(state.spinDuration, 1)}s linear infinite;`,
    );
  }
  lines.push('}', '');

  lines.push('.cube__face {');
  lines.push('  position: absolute;');
  lines.push('  display: grid;');
  lines.push('  place-items: center;');
  lines.push(`  backface-visibility: ${state.backfaceHidden ? 'hidden' : 'visible'};`);
  lines.push(
    state.wireframe
      ? `  border: 2px solid ${state.colors.accent};`
      : `  border: 1px solid ${hexToRgba(state.colors.accent, 0.35)};`,
  );
  lines.push('  box-sizing: border-box;');
  lines.push('}', '');

  for (const face of faces) {
    lines.push(`.cube__face--${face.id} {`);
    lines.push(`  width: ${Math.round(face.width)}px;`);
    lines.push(`  height: ${Math.round(face.height)}px;`);
    if (face.offsetX !== 0) lines.push(`  left: ${formatNum(face.offsetX, 1)}px;`);
    if (face.offsetY !== 0) lines.push(`  top: ${formatNum(face.offsetY, 1)}px;`);
    lines.push(`  background: ${hexToRgba(face.shadedHex, state.opacity)};`);
    lines.push(`  transform: ${face.transform};`);
    lines.push('}', '');
  }

  if (includeKeyframes) {
    const startRx = formatNum(state.rotateX, 3);
    const startRy = formatNum(state.rotateY, 3);
    const endRy = formatNum(state.rotateY + 360, 3);
    const startRz = formatNum(state.rotateZ, 3);
    lines.push('@keyframes cube-spin {');
    lines.push('  from {');
    lines.push(
      `    transform: rotateX(${startRx}deg) rotateY(${startRy}deg) rotateZ(${startRz}deg);`,
    );
    lines.push('  }');
    lines.push('  to {');
    lines.push(
      `    transform: rotateX(${startRx}deg) rotateY(${endRy}deg) rotateZ(${startRz}deg);`,
    );
    lines.push('  }');
    lines.push('}');
  }

  return lines.join('\n').trimEnd();
}

export function generateHtmlCode(
  state: CubeState,
  faceLabels?: Record<FaceId, string>,
): string {
  const defaultLabels: Record<FaceId, string> = {
    front: 'Front',
    back: 'Back',
    right: 'Right',
    left: 'Left',
    top: 'Top',
    bottom: 'Bottom',
  };
  const labels = faceLabels ?? defaultLabels;
  const lines: string[] = ['<div class="scene">', '  <div class="cube">'];
  for (const id of FACE_IDS) {
    const text = state.showLabels ? labels[id] : '';
    lines.push(`    <div class="cube__face cube__face--${id}">${text}</div>`);
  }
  lines.push('  </div>', '</div>');
  return lines.join('\n');
}

export function generateMatrixCode(state: CubeState): string {
  const mat = computeTransformMatrix(state);
  const expr = formatMatrix3d(mat, 6);
  const lines: string[] = [
    '.cube {',
    '  transform-style: preserve-3d;',
    `  transform: ${expr};`,
    '}',
  ];
  return lines.join('\n');
}

export function formatOutput(
  state: CubeState,
  tab: OutputTab,
  options: {
    includeKeyframes?: boolean;
    faceLabels?: Record<FaceId, string>;
  } = {},
): string {
  switch (tab) {
    case 'css':
      return generateCssCode(state, { includeKeyframes: options.includeKeyframes });
    case 'html':
      return generateHtmlCode(state, options.faceLabels);
    case 'matrix':
      return generateMatrixCode(state);
    default:
      return generateCssCode(state, { includeKeyframes: options.includeKeyframes });
  }
}

export function buildDownloadHtmlDocument(
  state: CubeState,
  title: string,
  faceLabels?: Record<FaceId, string>,
): string {
  const css = generateCssCode(state, { includeKeyframes: state.autoSpin });
  const html = generateHtmlCode(state, faceLabels);
  const safeTitle = title.replace(/[<>&"]/g, '');
  return [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '  <meta charset="utf-8">',
    '  <meta name="viewport" content="width=device-width, initial-scale=1">',
    `  <title>${safeTitle}</title>`,
    '  <style>',
    '    body {',
    '      margin: 0;',
    '      min-height: 100vh;',
    '      display: grid;',
    '      place-items: center;',
    '      background: #0f172a;',
    '      color: #f8fafc;',
    '      font-family: system-ui, sans-serif;',
    '    }',
    ...css.split('\n').map((line) => `    ${line}`),
    '  </style>',
    '</head>',
    '<body>',
    ...html.split('\n').map((line) => `  ${line}`),
    '</body>',
    '</html>',
  ].join('\n');
}

export function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}
