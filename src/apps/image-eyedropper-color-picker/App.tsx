import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type DragEvent,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import {
  IconAlertTriangle,
  IconArrowsExchange,
  IconCheck,
  IconCode,
  IconContrast,
  IconCopy,
  IconDownload,
  IconEye,
  IconFocusCentered,
  IconInfoCircle,
  IconMapPin,
  IconPalette,
  IconRefresh,
  IconSparkles,
  IconTrash,
  IconUpload,
  IconX,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ACCEPTED_IMAGE_EXTENSIONS,
  ACCEPTED_IMAGE_MIMES,
  buildSwatchSheetSvg,
  clampCoordinate,
  CVD_MODES,
  DEFAULT_PALETTE_COUNT,
  DEMO_HEIGHT,
  DEMO_SCENE_IDS,
  DEMO_WIDTH,
  describeColor,
  evaluateContrast,
  EXPORT_FORMATS,
  extractDominantPalette,
  extractLoupeGrid,
  formatPaletteExport,
  LOUPE_GRID_SIZE,
  MAX_PINNED_COLORS,
  PALETTE_MAX_COUNT,
  PALETTE_MIN_COUNT,
  parseHex,
  pickReadableInk,
  rgbToHex,
  SAMPLE_RADII,
  sampleAverageRgba,
  simulateCvd,
  stepCoordinate,
  validateImageFileMeta,
  type ContrastGrade,
  type CvdMode,
  type DemoSceneId,
  type ExportFormat,
  type ExportSwatch,
  type PinnedColor,
  type Rgb,
  type SampleRadius,
} from './colorMath';

interface EyeDropperResult {
  sRGBHex: string;
}

interface EyeDropperInstance {
  open(): Promise<EyeDropperResult>;
}

interface WindowWithEyeDropper extends Window {
  EyeDropper?: new () => EyeDropperInstance;
}

type LoadedImageMeta = {
  width: number;
  height: number;
  labelKey: DemoSceneId | 'custom';
  customName: string;
};

type PixelBufferState = {
  width: number;
  height: number;
  data: Uint8ClampedArray;
};

type ActiveColorSource = 'preview' | 'pin' | 'screen';

type StarterPinCoords = readonly { x: number; y: number }[];

const STARTER_PINS: Record<DemoSceneId, StarterPinCoords> = {
  sunset: [
    { x: 245, y: 155 }, // warm amber sun glow
    { x: 710, y: 318 }, // coastal terracotta cliff / lighthouse tone
    { x: 480, y: 458 }, // deep ocean teal
  ],
  botanical: [
    { x: 480, y: 378 }, // cobalt ceramic vase
    { x: 375, y: 215 }, // emerald leaf
    { x: 585, y: 185 }, // saffron poppy bloom
  ],
  bauhaus: [
    { x: 268, y: 240 }, // vermilion circle
    { x: 642, y: 256 }, // cobalt arch
    { x: 446, y: 432 }, // ochre block
  ],
};

function drawSunsetCliffside(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const horizonY = h * 0.62;

  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0.0, '#1B2A4A');
  sky.addColorStop(0.28, '#4F426E');
  sky.addColorStop(0.56, '#C45B63');
  sky.addColorStop(0.82, '#F29B5C');
  sky.addColorStop(1.0, '#FBE0A2');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizonY + 4);

  // Solar glow and disk
  const sunX = w * 0.26;
  const sunY = h * 0.34;
  const halo = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, w * 0.36);
  halo.addColorStop(0.0, 'rgba(255, 245, 212, 0.95)');
  halo.addColorStop(0.18, 'rgba(251, 189, 108, 0.58)');
  halo.addColorStop(0.5, 'rgba(222, 102, 86, 0.16)');
  halo.addColorStop(1.0, 'rgba(222, 102, 86, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, horizonY + 10);

  ctx.fillStyle = '#FFF3CC';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 54, 0, Math.PI * 2);
  ctx.fill();

  // Layered silk clouds
  const clouds = [
    { x: 0.18, y: 0.16, rw: 150, rh: 14, color: 'rgba(255, 214, 168, 0.32)' },
    { x: 0.58, y: 0.14, rw: 210, rh: 18, color: 'rgba(244, 152, 122, 0.28)' },
    { x: 0.78, y: 0.26, rw: 180, rh: 15, color: 'rgba(255, 198, 138, 0.34)' },
    { x: 0.42, y: 0.30, rw: 140, rh: 11, color: 'rgba(255, 232, 184, 0.38)' },
  ];
  for (const c of clouds) {
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.ellipse(w * c.x, h * c.y, c.rw, c.rh, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant purple mountain range
  ctx.fillStyle = '#4A3E63';
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.lineTo(w * 0.12, h * 0.52);
  ctx.quadraticCurveTo(w * 0.26, h * 0.46, w * 0.4, h * 0.55);
  ctx.quadraticCurveTo(w * 0.56, h * 0.49, w * 0.72, h * 0.58);
  ctx.lineTo(w, horizonY);
  ctx.closePath();
  ctx.fill();

  // Ocean plane
  const sea = ctx.createLinearGradient(0, horizonY, 0, h);
  sea.addColorStop(0.0, '#3C6E85');
  sea.addColorStop(0.32, '#1E5A78');
  sea.addColorStop(0.72, '#133C55');
  sea.addColorStop(1.0, '#0B2436');
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // Shimmering sunset reflection on water
  for (let i = 0; i < 24; i++) {
    const ry = horizonY + 8 + i * 9;
    const rw = Math.max(22, 175 - i * 4.2 + Math.sin(i * 1.4) * 32);
    const rx = sunX - rw / 2 + Math.sin(i * 2.1) * 18;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 224, 152, 0.55)' : 'rgba(242, 146, 98, 0.36)';
    ctx.fillRect(rx, ry, rw, 3.2);
  }

  // Warm cliffside promontory on right
  ctx.fillStyle = '#B8543B';
  ctx.beginPath();
  ctx.moveTo(w * 0.56, h);
  ctx.lineTo(w * 0.62, h * 0.56);
  ctx.quadraticCurveTo(w * 0.72, h * 0.48, w * 0.86, h * 0.5);
  ctx.lineTo(w, h * 0.46);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Shadowed rock face facets
  ctx.fillStyle = '#70302A';
  ctx.beginPath();
  ctx.moveTo(w * 0.64, h);
  ctx.lineTo(w * 0.72, h * 0.54);
  ctx.lineTo(w * 0.88, h * 0.64);
  ctx.lineTo(w * 0.84, h);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#3B1E28';
  ctx.beginPath();
  ctx.moveTo(w * 0.78, h);
  ctx.lineTo(w * 0.86, h * 0.54);
  ctx.lineTo(w, h * 0.58);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Lighthouse tower
  const lx = w * 0.76;
  const ly = h * 0.49;
  ctx.fillStyle = '#F6E7C8';
  ctx.beginPath();
  ctx.moveTo(lx - 18, ly);
  ctx.lineTo(lx + 18, ly);
  ctx.lineTo(lx + 12, ly - 102);
  ctx.lineTo(lx - 12, ly - 102);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#C94438';
  ctx.fillRect(lx - 15, ly - 64, 30, 18);
  ctx.fillRect(lx - 13, ly - 32, 26, 14);

  // Lantern dome & warm beam
  ctx.fillStyle = '#FFF5CC';
  ctx.fillRect(lx - 10, ly - 118, 20, 16);
  ctx.fillStyle = '#222838';
  ctx.beginPath();
  ctx.moveTo(lx - 14, ly - 118);
  ctx.lineTo(lx, ly - 134);
  ctx.lineTo(lx + 14, ly - 118);
  ctx.closePath();
  ctx.fill();

  const beam = ctx.createLinearGradient(lx - 10, ly - 110, lx - 300, ly - 140);
  beam.addColorStop(0, 'rgba(255, 245, 198, 0.52)');
  beam.addColorStop(1, 'rgba(255, 245, 198, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(lx - 10, ly - 114);
  ctx.lineTo(lx - 300, ly - 156);
  ctx.lineTo(lx - 300, ly - 78);
  ctx.lineTo(lx - 10, ly - 104);
  ctx.closePath();
  ctx.fill();

  // Foreground headland silhouette left
  ctx.fillStyle = '#1D293B';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.72);
  ctx.quadraticCurveTo(w * 0.14, h * 0.68, w * 0.25, h * 0.84);
  ctx.lineTo(w * 0.34, h);
  ctx.closePath();
  ctx.fill();
}

function drawBotanicalStillLife(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Sunlit cream plaster wall
  const wall = ctx.createLinearGradient(0, 0, w, h * 0.76);
  wall.addColorStop(0.0, '#F4ECDC');
  wall.addColorStop(0.55, '#E4E6D8');
  wall.addColorStop(1.0, '#C2CFC2');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, h);

  // Diagonal architectural sunlight beam
  ctx.fillStyle = 'rgba(255, 249, 230, 0.52)';
  ctx.beginPath();
  ctx.moveTo(w * 0.08, 0);
  ctx.lineTo(w * 0.54, 0);
  ctx.lineTo(w * 0.82, h * 0.75);
  ctx.lineTo(w * 0.32, h * 0.75);
  ctx.closePath();
  ctx.fill();

  // Framed minimalist arch alcove behind vase
  ctx.fillStyle = '#D1DBD1';
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.35, w * 0.2, Math.PI, 0, false);
  ctx.lineTo(w * 0.7, h * 0.73);
  ctx.lineTo(w * 0.3, h * 0.73);
  ctx.closePath();
  ctx.fill();

  // Walnut tabletop
  const table = ctx.createLinearGradient(0, h * 0.72, 0, h);
  table.addColorStop(0.0, '#6A4730');
  table.addColorStop(0.42, '#4E3323');
  table.addColorStop(1.0, '#2F1F16');
  ctx.fillStyle = table;
  ctx.fillRect(0, h * 0.72, w, h * 0.28);

  // Tabletop rim highlight
  ctx.fillStyle = '#8F6446';
  ctx.fillRect(0, h * 0.72, w, 6);

  // Soft cast shadow under vase
  ctx.fillStyle = 'rgba(26, 16, 10, 0.42)';
  ctx.beginPath();
  ctx.ellipse(w * 0.56, h * 0.785, 138, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Stems
  ctx.strokeStyle = '#2F593D';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  const stems = [
    [0.5, 0.54, 0.34, 0.26],
    [0.5, 0.54, 0.44, 0.16],
    [0.5, 0.54, 0.56, 0.18],
    [0.5, 0.54, 0.65, 0.28],
    [0.5, 0.54, 0.4, 0.37],
    [0.5, 0.54, 0.62, 0.39],
  ];
  for (const [x1, y1, x2, y2] of stems) {
    ctx.beginPath();
    ctx.moveTo(w * x1, h * y1);
    ctx.quadraticCurveTo(w * ((x1 + x2) / 2), h * (y2 + 0.1), w * x2, h * y2);
    ctx.stroke();
  }

  // Layered botanical leaves
  const leaves = [
    { x: 0.35, y: 0.32, rx: 72, ry: 28, rot: -0.65, color: '#2E6F4E' },
    { x: 0.42, y: 0.24, rx: 64, ry: 26, rot: -1.1, color: '#4B8B59' },
    { x: 0.58, y: 0.31, rx: 76, ry: 30, rot: 0.55, color: '#245840' },
    { x: 0.64, y: 0.38, rx: 68, ry: 26, rot: 0.25, color: '#6E9A54' },
    { x: 0.38, y: 0.41, rx: 62, ry: 24, rot: -0.28, color: '#58824B' },
    { x: 0.48, y: 0.36, rx: 56, ry: 28, rot: -0.9, color: '#397852' },
  ];
  for (const leaf of leaves) {
    ctx.save();
    ctx.translate(w * leaf.x, h * leaf.y);
    ctx.rotate(leaf.rot);
    ctx.fillStyle = leaf.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, leaf.rx, leaf.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(220, 240, 210, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-leaf.rx * 0.78, 0);
    ctx.lineTo(leaf.rx * 0.78, 0);
    ctx.stroke();
    ctx.restore();
  }

  // Blush & saffron poppy blossoms
  const drawFlower = (cx: number, cy: number, r: number, petal: string, center: string) => {
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI * 2) / 6;
      ctx.fillStyle = petal;
      ctx.beginPath();
      ctx.ellipse(
        cx + Math.cos(angle) * r * 0.62,
        cy + Math.sin(angle) * r * 0.62,
        r * 0.58,
        r * 0.44,
        angle,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.fillStyle = center;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
  };

  drawFlower(w * 0.44, h * 0.21, 34, '#E89298', '#3F222A');
  drawFlower(w * 0.61, h * 0.31, 38, '#EFA83B', '#3E2716');
  drawFlower(w * 0.36, h * 0.34, 24, '#F5C496', '#5A3122');

  // Cobalt glazed ceramic vase
  const vx = w * 0.5;
  const vaseGrad = ctx.createLinearGradient(vx - 88, 0, vx + 88, 0);
  vaseGrad.addColorStop(0.0, '#162C59');
  vaseGrad.addColorStop(0.32, '#2B56A3');
  vaseGrad.addColorStop(0.55, '#4A7BC7');
  vaseGrad.addColorStop(0.84, '#1B3A75');
  vaseGrad.addColorStop(1.0, '#0F1F40');
  ctx.fillStyle = vaseGrad;
  ctx.beginPath();
  ctx.moveTo(vx - 40, h * 0.52);
  ctx.bezierCurveTo(vx - 118, h * 0.58, vx - 102, h * 0.76, vx - 54, h * 0.79);
  ctx.lineTo(vx + 54, h * 0.79);
  ctx.bezierCurveTo(vx + 102, h * 0.76, vx + 118, h * 0.58, vx + 40, h * 0.52);
  ctx.closePath();
  ctx.fill();

  // Vase collar & highlight
  ctx.fillStyle = '#254C93';
  ctx.fillRect(vx - 42, h * 0.49, 84, 34);
  ctx.fillStyle = '#13264D';
  ctx.beginPath();
  ctx.ellipse(vx, h * 0.49, 42, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(218, 236, 255, 0.32)';
  ctx.beginPath();
  ctx.ellipse(vx - 38, h * 0.64, 12, 44, -0.18, 0, Math.PI * 2);
  ctx.fill();

  // Foreground terracotta bowl
  ctx.fillStyle = '#C96845';
  ctx.beginPath();
  ctx.moveTo(w * 0.16, h * 0.76);
  ctx.quadraticCurveTo(w * 0.25, h * 0.87, w * 0.34, h * 0.76);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#E58E66';
  ctx.beginPath();
  ctx.ellipse(w * 0.25, h * 0.76, w * 0.09, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cream pear resting on right
  ctx.fillStyle = '#D9B650';
  ctx.beginPath();
  ctx.ellipse(w * 0.74, h * 0.75, 28, 34, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#E8CF78';
  ctx.beginPath();
  ctx.ellipse(w * 0.73, h * 0.74, 10, 16, 0.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawBauhausStudio(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Warm gallery paper background
  ctx.fillStyle = '#F3EFE6';
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural grid lines
  ctx.strokeStyle = 'rgba(30, 34, 42, 0.08)';
  ctx.lineWidth = 2;
  for (let x = 80; x < w; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 75; y < h; y += 75) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Soft lavender backdrop column
  ctx.fillStyle = '#C9BEDE';
  ctx.fillRect(w * 0.08, h * 0.12, w * 0.22, h * 0.76);

  // Bold vermilion circle
  ctx.fillStyle = '#D94330';
  ctx.beginPath();
  ctx.arc(w * 0.28, h * 0.4, 128, 0, Math.PI * 2);
  ctx.fill();

  // Cobalt half-arch block
  ctx.fillStyle = '#1D4FA8';
  ctx.beginPath();
  ctx.arc(w * 0.67, h * 0.43, 148, Math.PI, 0, false);
  ctx.lineTo(w * 0.67 + 148, h * 0.72);
  ctx.lineTo(w * 0.67 - 148, h * 0.72);
  ctx.closePath();
  ctx.fill();

  // Ochre yellow centerpiece rectangle
  ctx.fillStyle = '#E5AE2B';
  ctx.fillRect(w * 0.34, h * 0.56, w * 0.28, h * 0.3);

  // Sage green geometric triangle
  ctx.fillStyle = '#3E8268';
  ctx.beginPath();
  ctx.moveTo(w * 0.52, h * 0.14);
  ctx.lineTo(w * 0.68, h * 0.42);
  ctx.lineTo(w * 0.36, h * 0.42);
  ctx.closePath();
  ctx.fill();

  // Deep charcoal structural bars & dot
  ctx.fillStyle = '#1F242D';
  ctx.fillRect(w * 0.08, h * 0.72, w * 0.84, 24);
  ctx.fillRect(w * 0.58, h * 0.12, 22, h * 0.74);

  ctx.fillStyle = '#F3EFE6';
  ctx.beginPath();
  ctx.arc(w * 0.67, h * 0.53, 52, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#D94330';
  ctx.beginPath();
  ctx.arc(w * 0.67, h * 0.53, 22, 0, Math.PI * 2);
  ctx.fill();

  // Crisp coral stripe accent
  ctx.fillStyle = '#E98874';
  ctx.fillRect(w * 0.14, h * 0.16, 128, 34);
  ctx.fillStyle = '#1F242D';
  ctx.fillRect(w * 0.78, h * 0.79, 118, 42);
}

function renderDemoSceneToBuffer(scene: DemoSceneId): PixelBufferState {
  const canvas = document.createElement('canvas');
  canvas.width = DEMO_WIDTH;
  canvas.height = DEMO_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    if (scene === 'sunset') drawSunsetCliffside(ctx, DEMO_WIDTH, DEMO_HEIGHT);
    else if (scene === 'botanical') drawBotanicalStillLife(ctx, DEMO_WIDTH, DEMO_HEIGHT);
    else drawBauhausStudio(ctx, DEMO_WIDTH, DEMO_HEIGHT);
    const imgData = ctx.getImageData(0, 0, DEMO_WIDTH, DEMO_HEIGHT);
    return { width: DEMO_WIDTH, height: DEMO_HEIGHT, data: imgData.data };
  }
  return {
    width: DEMO_WIDTH,
    height: DEMO_HEIGHT,
    data: new Uint8ClampedArray(DEMO_WIDTH * DEMO_HEIGHT * 4),
  };
}

function buildStarterPins(buffer: PixelBufferState, scene: DemoSceneId, radius: SampleRadius): PinnedColor[] {
  return STARTER_PINS[scene].map((pt, idx) => {
    const coord = clampCoordinate(pt.x, pt.y, buffer.width, buffer.height);
    const sampled = sampleAverageRgba(buffer.data, buffer.width, buffer.height, coord.x, coord.y, radius);
    const described = describeColor(sampled.rgb);
    return {
      id: `starter-${scene}-${idx}`,
      x: coord.x,
      y: coord.y,
      rgb: sampled.rgb,
      hex: described.hex,
      nearestName: described.nearest.name,
    };
  });
}

function contrastBadgeStyle(grade: ContrastGrade): CSSProperties {
  if (grade === 'AAA') {
    return { background: '#14532D', color: '#DCFCE7', borderColor: '#166534' };
  }
  if (grade === 'AA') {
    return { background: '#1E3A8A', color: '#DBEAFE', borderColor: '#1D4ED8' };
  }
  if (grade === 'AA Large') {
    return { background: '#78350F', color: '#FEF3C7', borderColor: '#B45309' };
  }
  return { background: '#7F1D1D', color: '#FEE2E2', borderColor: '#991B1B' };
}

function formatGradeLabel(grade: ContrastGrade, ui: Record<string, string>): string {
  if (grade === 'AAA') return ui.gradeAAA;
  if (grade === 'AA') return ui.gradeAA;
  if (grade === 'AA Large') return ui.gradeAALarge;
  return ui.gradeFail;
}

function radiusLabel(radius: SampleRadius, ui: Record<string, string>): string {
  if (radius === 0) return ui.radius0;
  if (radius === 1) return ui.radius1;
  if (radius === 2) return ui.radius2;
  return ui.radius4;
}

function cvdLabel(mode: CvdMode, ui: Record<string, string>): string {
  if (mode === 'normal') return ui.cvdNormal;
  if (mode === 'protanopia') return ui.cvdProtanopia;
  if (mode === 'deuteranopia') return ui.cvdDeuteranopia;
  if (mode === 'tritanopia') return ui.cvdTritanopia;
  return ui.cvdAchromatopsia;
}

function sceneLabel(scene: DemoSceneId, ui: Record<string, string>): string {
  if (scene === 'sunset') return ui.sceneSunset;
  if (scene === 'botanical') return ui.sceneBotanical;
  return ui.sceneBauhaus;
}

function exportFormatLabel(format: ExportFormat, ui: Record<string, string>): string {
  if (format === 'css') return ui.formatCss;
  if (format === 'tailwind') return ui.formatTailwind;
  if (format === 'json') return ui.formatJson;
  return ui.formatScss;
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const isRtl = dir === 'rtl';

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pinCounterRef = useRef<number>(1);

  const [activeScene, setActiveScene] = useState<DemoSceneId>('sunset');
  const [imageMeta, setImageMeta] = useState<LoadedImageMeta>({
    width: DEMO_WIDTH,
    height: DEMO_HEIGHT,
    labelKey: 'sunset',
    customName: '',
  });
  const [buffer, setBuffer] = useState<PixelBufferState | null>(null);
  const [sampleRadius, setSampleRadius] = useState<SampleRadius>(1);
  const [cursor, setCursor] = useState<{ x: number; y: number }>({ x: 480, y: 458 });
  const [hovering, setHovering] = useState<boolean>(false);
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);

  const [activeSource, setActiveSource] = useState<ActiveColorSource>('pin');
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [screenRgb, setScreenRgb] = useState<Rgb | null>(null);
  const [pins, setPins] = useState<PinnedColor[]>([]);

  const [cvdMode, setCvdMode] = useState<CvdMode>('normal');
  const [applyCvdToCanvas, setApplyCvdToCanvas] = useState<boolean>(false);

  const [pairFgId, setPairFgId] = useState<string>('');
  const [pairBgId, setPairBgId] = useState<string>('');

  const [paletteCount, setPaletteCount] = useState<number>(8);
  const [exportSource, setExportSource] = useState<'pinned' | 'dominant'>('pinned');
  const [exportFormat, setExportFormat] = useState<ExportFormat>('css');

  const [errorMsg, setErrorMsg] = useState<string>('');
  const [copiedRowKey, setCopiedRowKey] = useState<string>('');
  const [hasNativeEyeDropper, setHasNativeEyeDropper] = useState<boolean>(false);

  // Feature-detect native Chromium EyeDropper API on client mount
  useEffect(() => {
    setHasNativeEyeDropper(typeof (window as WindowWithEyeDropper).EyeDropper === 'function');
  }, []);

  // Load initial built-in Sunset Cliffside artwork immediately
  const loadDemoScene = useCallback((scene: DemoSceneId, radius: SampleRadius) => {
    const nextBuffer = renderDemoSceneToBuffer(scene);
    const starterPins = buildStarterPins(nextBuffer, scene, radius);
    setActiveScene(scene);
    setImageMeta({
      width: nextBuffer.width,
      height: nextBuffer.height,
      labelKey: scene,
      customName: '',
    });
    setBuffer(nextBuffer);
    setPins(starterPins);
    setSelectedPinId(starterPins[2]?.id ?? starterPins[0]?.id ?? null);
    setPairFgId(starterPins[0]?.id ?? '');
    setPairBgId(starterPins[2]?.id ?? starterPins[1]?.id ?? '');
    setCursor({
      x: starterPins[2]?.x ?? Math.floor(nextBuffer.width / 2),
      y: starterPins[2]?.y ?? Math.floor(nextBuffer.height / 2),
    });
    setActiveSource('pin');
    setErrorMsg('');
  }, []);

  useEffect(() => {
    loadDemoScene('sunset', 1);
  }, [loadDemoScene]);

  // Paint the live pixel buffer onto the visible canvas (with optional CVD simulation filter)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !buffer) return;
    canvas.width = buffer.width;
    canvas.height = buffer.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!applyCvdToCanvas || cvdMode === 'normal') {
      const imgData = new ImageData(
        new Uint8ClampedArray(buffer.data),
        buffer.width,
        buffer.height,
      );
      ctx.putImageData(imgData, 0, 0);
      return;
    }

    const transformed = new Uint8ClampedArray(buffer.data.length);
    const src = buffer.data;
    for (let i = 0; i < src.length; i += 4) {
      const sim = simulateCvd({ r: src[i], g: src[i + 1], b: src[i + 2] }, cvdMode);
      transformed[i] = sim.r;
      transformed[i + 1] = sim.g;
      transformed[i + 2] = sim.b;
      transformed[i + 3] = src[i + 3];
    }
    ctx.putImageData(new ImageData(transformed, buffer.width, buffer.height), 0, 0);
  }, [buffer, applyCvdToCanvas, cvdMode]);

  // Reset inline row-copy confirmation timer
  useEffect(() => {
    if (!copiedRowKey) return;
    const id = window.setTimeout(() => setCopiedRowKey(''), 1800);
    return () => window.clearTimeout(id);
  }, [copiedRowKey]);

  // Keep pair comparison selectors valid whenever pins change
  useEffect(() => {
    if (pins.length === 0) {
      setPairFgId('');
      setPairBgId('');
      return;
    }
    if (!pins.some((p) => p.id === pairFgId)) {
      setPairFgId(pins[0].id);
    }
    if (!pins.some((p) => p.id === pairBgId) || (pins.length > 1 && pairBgId === pairFgId)) {
      const alt = pins.find((p) => p.id !== pins[0].id) ?? pins[0];
      setPairBgId(alt.id);
    }
  }, [pins, pairFgId, pairBgId]);

  const sampledAtCursor = useMemo(() => {
    if (!buffer) {
      return { rgb: { r: 30, g: 90, b: 120 }, alpha: 255, sampleCount: 1 };
    }
    return sampleAverageRgba(buffer.data, buffer.width, buffer.height, cursor.x, cursor.y, sampleRadius);
  }, [buffer, cursor.x, cursor.y, sampleRadius]);

  const loupeGrid = useMemo(() => {
    if (!buffer) {
      return { pixels: new Array<string | null>(LOUPE_GRID_SIZE * LOUPE_GRID_SIZE).fill(null), centerIndex: 60, size: LOUPE_GRID_SIZE };
    }
    return extractLoupeGrid(buffer.data, buffer.width, buffer.height, cursor.x, cursor.y, LOUPE_GRID_SIZE);
  }, [buffer, cursor.x, cursor.y]);

  const selectedPin = useMemo(
    () => pins.find((p) => p.id === selectedPinId) ?? null,
    [pins, selectedPinId],
  );

  const activeRgb: Rgb = useMemo(() => {
    if (activeSource === 'preview') return sampledAtCursor.rgb;
    if (activeSource === 'screen' && screenRgb) return screenRgb;
    if (selectedPin) return selectedPin.rgb;
    return sampledAtCursor.rgb;
  }, [activeSource, sampledAtCursor.rgb, screenRgb, selectedPin]);

  const activeInfo = useMemo(() => describeColor(activeRgb), [activeRgb]);

  const cvdSwatches = useMemo(
    () =>
      CVD_MODES.map((mode) => {
        const sim = simulateCvd(activeRgb, mode);
        return { mode, rgb: sim, hex: rgbToHex(sim), textColor: pickReadableInk(sim) };
      }),
    [activeRgb],
  );

  const dominantPalette = useMemo(() => {
    if (!buffer) return [];
    return extractDominantPalette(buffer.data, buffer.width, buffer.height, paletteCount, 12000);
  }, [buffer, paletteCount]);

  const pairFg = useMemo(() => pins.find((p) => p.id === pairFgId) ?? pins[0] ?? null, [pins, pairFgId]);
  const pairBg = useMemo(() => pins.find((p) => p.id === pairBgId) ?? pins[1] ?? null, [pins, pairBgId]);
  const pairContrast = useMemo(() => {
    if (!pairFg || !pairBg) return null;
    return evaluateContrast(pairFg.rgb, pairBg.rgb);
  }, [pairFg, pairBg]);

  const exportSwatches: ExportSwatch[] = useMemo(() => {
    if (exportSource === 'dominant') {
      return dominantPalette.map((s) => ({
        name: s.nearestName,
        hex: s.hex,
        rgb: s.rgb,
        oklch: describeColor(s.rgb).oklchText,
        subtitle: `${s.nearestName} · ${formatPercent(lang, s.share)}`,
        textColor: s.textColor,
      }));
    }
    return pins.map((p) => ({
      name: p.nearestName,
      hex: p.hex,
      rgb: p.rgb,
      oklch: describeColor(p.rgb).oklchText,
      subtitle: `${p.nearestName} (${p.x}, ${p.y})`,
      textColor: pickReadableInk(p.rgb),
    }));
  }, [exportSource, dominantPalette, pins, lang]);

  const exportCode = useMemo(
    () => formatPaletteExport(exportFormat, exportSwatches),
    [exportFormat, exportSwatches],
  );

  const jsonExportText = useMemo(
    () => formatPaletteExport('json', exportSwatches),
    [exportSwatches],
  );

  const svgSheetText = useMemo(() => {
    if (exportSwatches.length === 0) return '';
    const title =
      imageMeta.labelKey === 'custom' && imageMeta.customName
        ? imageMeta.customName
        : `${ui.sheetTitleDefault} — ${sceneLabel(activeScene, ui)}`;
    return buildSwatchSheetSvg(title, exportSwatches);
  }, [exportSwatches, imageMeta, activeScene, ui]);

  const pinColorAt = useCallback(
    (rgb: Rgb, x: number, y: number) => {
      const described = describeColor(rgb);
      const id = `pin-${Date.now()}-${pinCounterRef.current++}`;
      const newPin: PinnedColor = {
        id,
        x,
        y,
        rgb: described.rgb,
        hex: described.hex,
        nearestName: described.nearest.name,
      };
      setPins((prev) => {
        const next = [newPin, ...prev];
        return next.length > MAX_PINNED_COLORS ? next.slice(0, MAX_PINNED_COLORS) : next;
      });
      setSelectedPinId(id);
      setActiveSource('pin');
    },
    [],
  );

  const pointerToCanvasCoord = useCallback(
    (event: PointerEvent<HTMLCanvasElement>): { x: number; y: number } | null => {
      const canvas = canvasRef.current;
      if (!canvas || !buffer) return null;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const scaleX = buffer.width / rect.width;
      const scaleY = buffer.height / rect.height;
      return clampCoordinate(
        Math.floor((event.clientX - rect.left) * scaleX),
        Math.floor((event.clientY - rect.top) * scaleY),
        buffer.width,
        buffer.height,
      );
    },
    [buffer],
  );

  const handleCanvasPointerMove = useCallback(
    (event: PointerEvent<HTMLCanvasElement>) => {
      const coord = pointerToCanvasCoord(event);
      if (!coord) return;
      setCursor(coord);
      setHovering(true);
      setActiveSource('preview');
    },
    [pointerToCanvasCoord],
  );

  const handleCanvasPointerLeave = useCallback(() => {
    setHovering(false);
    if (selectedPinId) setActiveSource('pin');
  }, [selectedPinId]);

  const handleCanvasPointerDown = useCallback(
    (event: PointerEvent<HTMLCanvasElement>) => {
      const coord = pointerToCanvasCoord(event);
      if (!coord || !buffer) return;
      setCursor(coord);
      const sampled = sampleAverageRgba(buffer.data, buffer.width, buffer.height, coord.x, coord.y, sampleRadius);
      pinColorAt(sampled.rgb, coord.x, coord.y);
    },
    [pointerToCanvasCoord, buffer, sampleRadius, pinColorAt],
  );

  const handleCanvasKeyDown = useCallback(
    (event: KeyboardEvent<HTMLCanvasElement>) => {
      if (!buffer) return;
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        const sampled = sampleAverageRgba(
          buffer.data,
          buffer.width,
          buffer.height,
          cursor.x,
          cursor.y,
          sampleRadius,
        );
        pinColorAt(sampled.rgb, cursor.x, cursor.y);
        return;
      }
      const next = stepCoordinate(
        cursor.x,
        cursor.y,
        buffer.width,
        buffer.height,
        event.key,
        event.shiftKey,
      );
      if (next) {
        event.preventDefault();
        setCursor(next);
        setHovering(true);
        setActiveSource('preview');
      }
    },
    [buffer, cursor.x, cursor.y, sampleRadius, pinColorAt],
  );

  const loadImageFile = useCallback(
    (file: File) => {
      const validation = validateImageFileMeta(file.name, file.type, file.size);
      if (!validation.ok) {
        if (validation.code === 'empty') setErrorMsg(ui.errorFileEmpty);
        else if (validation.code === 'tooLarge') setErrorMsg(ui.errorFileTooLarge);
        else setErrorMsg(ui.errorFileType);
        return;
      }

      setErrorMsg('');
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 1600;
          const naturalW = Math.max(1, img.naturalWidth || 960);
          const naturalH = Math.max(1, img.naturalHeight || 600);
          const scale = Math.min(1, maxDim / Math.max(naturalW, naturalH));
          const w = Math.max(1, Math.round(naturalW * scale));
          const h = Math.max(1, Math.round(naturalH * scale));

          const offscreen = document.createElement('canvas');
          offscreen.width = w;
          offscreen.height = h;
          const ctx = offscreen.getContext('2d');
          if (!ctx) {
            setErrorMsg(ui.errorImageDecode);
            return;
          }
          ctx.drawImage(img, 0, 0, w, h);
          const imgData = ctx.getImageData(0, 0, w, h);
          setBuffer({ width: w, height: h, data: imgData.data });
          setImageMeta({
            width: w,
            height: h,
            labelKey: 'custom',
            customName: file.name,
          });
          const cx = Math.floor(w / 2);
          const cy = Math.floor(h / 2);
          setCursor({ x: cx, y: cy });
          setPins([]);
          setSelectedPinId(null);
          setActiveSource('preview');
        } catch {
          setErrorMsg(ui.errorImageDecode);
        } finally {
          URL.revokeObjectURL(objectUrl);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        setErrorMsg(ui.errorImageDecode);
      };
      img.src = objectUrl;
    },
    [ui],
  );

  const handleFileChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (file) loadImageFile(file);
    },
    [loadImageFile],
  );

  const handleDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setIsDraggingFile(false);
      const file = event.dataTransfer.files?.[0];
      if (file) loadImageFile(file);
    },
    [loadImageFile],
  );

  const handleNativeEyeDropper = useCallback(async () => {
    const EyeDropperCtor = (window as WindowWithEyeDropper).EyeDropper;
    if (!EyeDropperCtor) {
      setErrorMsg(ui.nativeUnavailable);
      return;
    }
    setErrorMsg('');
    try {
      const picker = new EyeDropperCtor();
      const result = await picker.open();
      const rgb = parseHex(result.sRGBHex);
      if (rgb) {
        setScreenRgb(rgb);
        setActiveSource('screen');
        pinColorAt(rgb, cursor.x, cursor.y);
      }
    } catch {
      setErrorMsg(ui.errorEyedropper);
    }
  }, [ui, cursor.x, cursor.y, pinColorAt]);

  const copyFormatRow = useCallback(async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedRowKey(key);
    } catch {
      setCopiedRowKey('');
    }
  }, []);

  const formatRows = useMemo(
    () => [
      { key: 'hex', label: ui.formatHex, value: activeInfo.hex },
      { key: 'rgb', label: ui.formatRgb, value: activeInfo.rgbText },
      { key: 'hsl', label: ui.formatHsl, value: activeInfo.hslText },
      { key: 'oklch', label: ui.formatOklch, value: activeInfo.oklchText },
      { key: 'hsv', label: ui.formatHsv, value: activeInfo.hsvText },
      { key: 'cmyk', label: ui.formatCmyk, value: activeInfo.cmykText },
      { key: 'oklab', label: ui.formatOklab, value: activeInfo.oklabText },
    ],
    [activeInfo, ui],
  );

  const activeFileExt =
    exportFormat === 'tailwind' || exportFormat === 'css'
      ? 'css'
      : exportFormat === 'scss'
        ? 'scss'
        : 'json';

  const statusText =
    activeSource === 'preview'
      ? ui.statusPreview
      : activeSource === 'screen'
        ? ui.statusScreenPick
        : ui.statusPinned;

  const sampleBoxPct = buffer
    ? {
        left: `${((cursor.x + 0.5) / buffer.width) * 100}%`,
        top: `${((cursor.y + 0.5) / buffer.height) * 100}%`,
        width: `${Math.max(1.2, ((sampleRadius * 2 + 1) / buffer.width) * 100)}%`,
        height: `${Math.max(1.8, ((sampleRadius * 2 + 1) / buffer.height) * 100)}%`,
      }
    : null;

  return (
    <div className="stack" dir={dir}>
      {errorMsg && (
        <div
          role="alert"
          className="panel row"
          style={{
            borderColor: '#DC2626',
            background: 'color-mix(in srgb, #DC2626 10%, transparent)',
            color: '#991B1B',
            gap: '0.6rem',
            justifyContent: 'flex-start',
          }}
        >
          <IconAlertTriangle size={18} aria-hidden />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Top stats strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
          gap: '0.75rem',
        }}
      >
        <div className="stat">
          <span>{ui.statImageSize}</span>
          <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {imageMeta.width} × {imageMeta.height} {ui.unitPx}
          </strong>
        </div>
        <div className="stat">
          <span>{ui.statCoords}</span>
          <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
            ({cursor.x}, {cursor.y})
          </strong>
        </div>
        <div className="stat">
          <span>{ui.statSamplePx}</span>
          <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {radiusLabel(sampleRadius, ui)} ({sampledAtCursor.sampleCount})
          </strong>
        </div>
        <div className="stat">
          <span>{ui.statPinnedCount}</span>
          <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {pins.length} / {MAX_PINNED_COLORS}
          </strong>
        </div>
      </div>

      {/* Main split workspace: Interactive Image Stage + Format Inspection Panel */}
      <div className="split" style={{ alignItems: 'start' }}>
        {/* Left: Stage + Controls + Loupe */}
        <section className="panel stack" style={{ minWidth: 0 }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconEye size={20} aria-hidden />
              {ui.stageHeading}
            </h2>
            <div className="actions" style={{ gap: '0.45rem' }}>
              <button
                type="button"
                className="btn primary"
                onClick={() => fileInputRef.current?.click()}
              >
                <IconUpload size={17} aria-hidden />
                {ui.uploadButton}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept={[...ACCEPTED_IMAGE_MIMES, ...ACCEPTED_IMAGE_EXTENSIONS].join(',')}
                onChange={handleFileChange}
                style={{ display: 'none' }}
              />
              {hasNativeEyeDropper && (
                <button type="button" className="btn" onClick={handleNativeEyeDropper}>
                  <IconFocusCentered size={17} aria-hidden />
                  {ui.nativeEyedropper}
                </button>
              )}
            </div>
          </div>

          {/* Demo scene switcher */}
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.45rem', justifyContent: 'flex-start' }}>
            <span className="meta" style={{ fontWeight: 600 }}>
              {ui.sceneLabel}:
            </span>
            {DEMO_SCENE_IDS.map((scene) => {
              const active = imageMeta.labelKey === scene;
              return (
                <button
                  key={scene}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  onClick={() => loadDemoScene(scene, sampleRadius)}
                  style={{ padding: '0.35rem 0.7rem', fontSize: '0.875rem' }}
                >
                  {sceneLabel(scene, ui)}
                </button>
              );
            })}
          </div>

          {/* Canvas dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFile(true);
            }}
            onDragLeave={() => setIsDraggingFile(false)}
            onDrop={handleDrop}
            style={{
              position: 'relative',
              width: '100%',
              maxWidth: '100%',
              borderRadius: '12px',
              overflow: 'hidden',
              border: isDraggingFile ? '2px dashed var(--accent, #2563EB)' : '1px solid var(--border, #CBD5E1)',
              background: '#0F172A',
            }}
          >
            <canvas
              ref={canvasRef}
              tabIndex={0}
              aria-label={ui.canvasAria}
              onPointerMove={handleCanvasPointerMove}
              onPointerLeave={handleCanvasPointerLeave}
              onPointerDown={handleCanvasPointerDown}
              onKeyDown={handleCanvasKeyDown}
              style={{
                display: 'block',
                width: '100%',
                height: 'auto',
                cursor: 'crosshair',
                touchAction: 'none',
              }}
            />

            {/* Live sampling crosshair box */}
            {sampleBoxPct && (
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: sampleBoxPct.left,
                  top: sampleBoxPct.top,
                  width: sampleBoxPct.width,
                  height: sampleBoxPct.height,
                  transform: 'translate(-50%, -50%)',
                  border: '2px solid #FFFFFF',
                  boxShadow: '0 0 0 1px rgba(15, 23, 42, 0.85)',
                  borderRadius: '2px',
                  pointerEvents: 'none',
                }}
              />
            )}

            {/* Pinned color dots on canvas */}
            {buffer &&
              pins.map((pin) => {
                const isSel = pin.id === selectedPinId && activeSource === 'pin';
                return (
                  <span
                    key={pin.id}
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      left: `${((pin.x + 0.5) / buffer.width) * 100}%`,
                      top: `${((pin.y + 0.5) / buffer.height) * 100}%`,
                      width: isSel ? '18px' : '14px',
                      height: isSel ? '18px' : '14px',
                      transform: 'translate(-50%, -50%)',
                      borderRadius: '999px',
                      background: pin.hex,
                      border: '2px solid #FFFFFF',
                      boxShadow: isSel
                        ? '0 0 0 2px #0F172A, 0 2px 8px rgba(0,0,0,0.45)'
                        : '0 0 0 1px rgba(15,23,42,0.75)',
                      pointerEvents: 'none',
                    }}
                  />
                );
              })}

            {isDraggingFile && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'rgba(15, 23, 42, 0.72)',
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 600,
                  padding: '1rem',
                  textAlign: 'center',
                }}
              >
                {ui.dropPrompt}
              </div>
            )}
          </div>

          <p className="meta" style={{ margin: 0 }}>
            {hovering ? ui.loupeHint : ui.keyboardHint} · {ui.acceptedHint}
          </p>

          {/* Sample radius + CVD canvas toggle */}
          <div className="pair" style={{ gap: '0.75rem', alignItems: 'center' }}>
            <div className="stack" style={{ gap: '0.35rem', minWidth: 0 }}>
              <span className="meta" style={{ fontWeight: 600 }}>
                {ui.sampleAreaLabel}
              </span>
              <div className="actions" style={{ gap: '0.35rem', flexWrap: 'wrap' }}>
                {SAMPLE_RADII.map((radius) => (
                  <button
                    key={radius}
                    type="button"
                    className={sampleRadius === radius ? 'btn primary' : 'btn'}
                    onClick={() => setSampleRadius(radius)}
                    style={{ padding: '0.3rem 0.6rem', fontSize: '0.825rem' }}
                  >
                    {radiusLabel(radius, ui)}
                  </button>
                ))}
              </div>
            </div>

            <label
              className="row"
              style={{
                justifyContent: 'flex-start',
                gap: '0.5rem',
                cursor: 'pointer',
                fontSize: '0.9rem',
                userSelect: 'none',
              }}
            >
              <input
                type="checkbox"
                checked={applyCvdToCanvas}
                onChange={(e) => setApplyCvdToCanvas(e.target.checked)}
              />
              <span>{ui.cvdViewToggle}</span>
            </label>
          </div>

          {/* Tactile 11×11 Pixel Loupe Magnifier */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '1rem',
              alignItems: 'center',
              padding: '0.75rem',
              borderRadius: '10px',
              border: '1px solid var(--border, #CBD5E1)',
              background: 'color-mix(in srgb, currentColor 3%, transparent)',
            }}
          >
            <div
              aria-hidden="true"
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${loupeGrid.size}, 1fr)`,
                width: '132px',
                height: '132px',
                flexShrink: 0,
                borderRadius: '8px',
                overflow: 'hidden',
                border: '2px solid #334155',
                background: '#CBD5E1',
              }}
            >
              {loupeGrid.pixels.map((hex, idx) => {
                const isCenter = idx === loupeGrid.centerIndex;
                return (
                  <span
                    key={idx}
                    style={{
                      display: 'block',
                      background: hex ?? 'repeating-conic-gradient(#cbd5e1 0% 25%, #e2e8f0 0% 50%) 50% / 6px 6px',
                      boxShadow: isCenter ? 'inset 0 0 0 1.5px #FFFFFF, inset 0 0 0 2.5px #0F172A' : undefined,
                    }}
                  />
                );
              })}
            </div>

            <div className="stack" style={{ gap: '0.35rem', minWidth: 0, flex: '1 1 160px' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <IconSparkles size={16} aria-hidden />
                {ui.loupeHeading}
              </strong>
              <div className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '6px',
                    background: rgbToHex(sampledAtCursor.rgb),
                    border: '1px solid rgba(15, 23, 42, 0.25)',
                  }}
                />
                <code className="output" dir="ltr" style={{ padding: '0.2rem 0.45rem', fontWeight: 700 }}>
                  {rgbToHex(sampledAtCursor.rgb)}
                </code>
              </div>
              <span className="meta" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                x: {cursor.x} · y: {cursor.y} · {radiusLabel(sampleRadius, ui)}
              </span>
              <span className="meta">{ui.loupeHint}</span>
            </div>
          </div>
        </section>

        {/* Right: Active Color Inspector, Formats, White/Black Contrast, CVD */}
        <section className="panel stack" style={{ minWidth: 0 }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ margin: 0 }}>{ui.formatsHeading}</h2>
            <span
              role="status"
              aria-live="polite"
              className="meta"
              style={{
                padding: '0.2rem 0.55rem',
                borderRadius: '999px',
                border: '1px solid var(--border, #CBD5E1)',
                fontWeight: 600,
              }}
            >
              {statusText}
            </span>
          </div>

          {/* Active swatch hero card */}
          <div
            style={{
              background: activeInfo.hex,
              color: activeInfo.bestInk,
              borderRadius: '12px',
              padding: '1rem',
              border: '1px solid rgba(15, 23, 42, 0.16)',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.75rem',
            }}
          >
            <div className="stack" style={{ gap: '0.2rem' }}>
              <strong dir="ltr" style={{ fontSize: '1.6rem', fontVariantNumeric: 'tabular-nums', letterSpacing: '0.02em' }}>
                {activeInfo.hex}
              </strong>
              <span style={{ fontSize: '0.9rem', opacity: 0.92 }}>
                {ui.nearestCssLabel}: <strong dir="ltr">{activeInfo.nearest.name}</strong> ({ui.deltaELabel}:{' '}
                <span dir="ltr">{activeInfo.nearest.distance}</span>)
              </span>
            </div>
            <button
              type="button"
              className="btn"
              onClick={() => pinColorAt(activeInfo.rgb, cursor.x, cursor.y)}
              style={{
                background: activeInfo.bestInk === '#FFFFFF' ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.1)',
                color: activeInfo.bestInk,
                borderColor: activeInfo.bestInk === '#FFFFFF' ? 'rgba(255,255,255,0.4)' : 'rgba(15,23,42,0.3)',
              }}
            >
              <IconMapPin size={16} aria-hidden />
              {ui.pinFromPalette}
            </button>
          </div>

          {/* Copyable format rows */}
          <div className="table-scroll">
            <table>
              <tbody>
                {formatRows.map((row) => {
                  const isCopied = copiedRowKey === row.key;
                  return (
                    <tr key={row.key}>
                      <th scope="row" style={{ whiteSpace: 'nowrap', width: '90px' }}>
                        {row.label}
                      </th>
                      <td>
                        <code className="output" dir="ltr" style={{ display: 'inline-block', padding: '0.15rem 0.4rem' }}>
                          {row.value}
                        </code>
                      </td>
                      <td style={{ textAlign: isRtl ? 'left' : 'right', width: '1%' }}>
                        <button
                          type="button"
                          className="btn"
                          aria-label={`${ui.copyValueAria} ${row.label}`}
                          onClick={() => copyFormatRow(row.key, row.value)}
                          style={{ padding: '0.28rem 0.55rem', fontSize: '0.8rem', whiteSpace: 'nowrap' }}
                        >
                          {isCopied ? <IconCheck size={15} aria-hidden /> : <IconCopy size={15} aria-hidden />}
                          {isCopied ? common.copied : common.copy}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* White vs Black WCAG 2.1 + APCA contrast */}
          <div className="stack" style={{ gap: '0.5rem' }}>
            <h3 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconContrast size={18} aria-hidden />
              {ui.contrastHeading}
            </h3>
            <div className="pair" style={{ gap: '0.75rem' }}>
              {[
                { key: 'white', label: ui.onWhiteLabel, fg: '#FFFFFF', report: activeInfo.whiteContrast },
                { key: 'black', label: ui.onBlackLabel, fg: '#000000', report: activeInfo.blackContrast },
              ].map((card) => {
                const isBest = activeInfo.bestInk === card.fg;
                return (
                  <div
                    key={card.key}
                    style={{
                      background: activeInfo.hex,
                      color: card.fg,
                      borderRadius: '10px',
                      padding: '0.75rem',
                      border: isBest ? `2px solid ${card.fg}` : '1px solid rgba(15, 23, 42, 0.2)',
                      display: 'grid',
                      gap: '0.35rem',
                    }}
                  >
                    <div className="row" style={{ gap: '0.4rem' }}>
                      <strong style={{ fontSize: '1.3rem' }}>{ui.sampleGlyph}</strong>
                      <span
                        style={{
                          ...contrastBadgeStyle(card.report.badge),
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          padding: '0.15rem 0.45rem',
                          borderRadius: '999px',
                          border: '1px solid',
                        }}
                      >
                        {formatGradeLabel(card.report.badge, ui)}
                      </span>
                    </div>
                    <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                      {card.label} {isBest ? `· ${ui.recommendedLabel}` : ''}
                    </span>
                    <span dir="ltr" style={{ fontSize: '0.85rem', fontVariantNumeric: 'tabular-nums' }}>
                      {card.report.ratio.toFixed(2)}
                      {ui.ratioSuffix} · {ui.apcaLabel} {card.report.apcaLc}
                    </span>
                    <span style={{ fontSize: '0.76rem', opacity: 0.9 }}>
                      {ui.wcagNormalLabel}: {card.report.levelNormal} · {ui.wcagLargeLabel}: {card.report.levelLarge}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Color vision deficiency strip */}
          <div className="stack" style={{ gap: '0.5rem' }}>
            <h3 style={{ margin: 0 }}>{ui.cvdHeading}</h3>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(92px, 1fr))',
                gap: '0.5rem',
              }}
            >
              {cvdSwatches.map((item) => {
                const active = cvdMode === item.mode;
                return (
                  <button
                    key={item.mode}
                    type="button"
                    onClick={() => setCvdMode(item.mode)}
                    style={{
                      padding: '0.45rem',
                      borderRadius: '8px',
                      border: active ? '2px solid var(--accent, #2563EB)' : '1px solid var(--border, #CBD5E1)',
                      background: 'transparent',
                      color: 'inherit',
                      cursor: 'pointer',
                      display: 'grid',
                      gap: '0.3rem',
                      textAlign: 'center',
                    }}
                  >
                    <span
                      style={{
                        display: 'block',
                        height: '28px',
                        borderRadius: '6px',
                        background: item.hex,
                        border: '1px solid rgba(15, 23, 42, 0.16)',
                      }}
                    />
                    <span style={{ fontSize: '0.74rem', fontWeight: 600 }}>{cvdLabel(item.mode, ui)}</span>
                    <span dir="ltr" className="meta" style={{ fontSize: '0.72rem', fontVariantNumeric: 'tabular-nums' }}>
                      {item.hex}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* Pinned swatches + Pair Contrast Matrix */}
      <div className="split" style={{ alignItems: 'start' }}>
        <section className="panel stack" style={{ minWidth: 0 }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconMapPin size={20} aria-hidden />
              {ui.pinsHeading}
            </h2>
            <div className="actions" style={{ gap: '0.4rem' }}>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  if (!buffer) return;
                  const starter = buildStarterPins(buffer, activeScene, sampleRadius);
                  setPins(starter);
                  setSelectedPinId(starter[0]?.id ?? null);
                  setActiveSource('pin');
                }}
                style={{ padding: '0.32rem 0.65rem', fontSize: '0.84rem' }}
              >
                <IconRefresh size={15} aria-hidden />
                {ui.restoreStarterPins}
              </button>
              <button
                type="button"
                className="btn"
                disabled={pins.length === 0}
                onClick={() => {
                  setPins([]);
                  setSelectedPinId(null);
                  setActiveSource('preview');
                }}
                style={{ padding: '0.32rem 0.65rem', fontSize: '0.84rem' }}
              >
                <IconTrash size={15} aria-hidden />
                {ui.clearPinsButton}
              </button>
            </div>
          </div>

          <p className="meta" style={{ margin: 0 }}>
            {ui.pinsLimitPrefix} {MAX_PINNED_COLORS} {ui.pinsLimitSuffix}
          </p>

          {pins.length === 0 ? (
            <p className="meta" style={{ margin: 0 }}>
              {ui.emptyPinsText}
            </p>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(136px, 1fr))',
                gap: '0.6rem',
              }}
            >
              {pins.map((pin) => {
                const isSelected = pin.id === selectedPinId && activeSource === 'pin';
                const ink = pickReadableInk(pin.rgb);
                return (
                  <div
                    key={pin.id}
                    style={{
                      position: 'relative',
                      borderRadius: '10px',
                      border: isSelected ? '2px solid var(--accent, #2563EB)' : '1px solid var(--border, #CBD5E1)',
                      overflow: 'hidden',
                    }}
                  >
                    <button
                      type="button"
                      aria-label={`${ui.selectPinAria} ${pin.hex}`}
                      onClick={() => {
                        setSelectedPinId(pin.id);
                        setCursor({ x: pin.x, y: pin.y });
                        setActiveSource('pin');
                      }}
                      style={{
                        width: '100%',
                        background: 'transparent',
                        border: 0,
                        padding: 0,
                        cursor: 'pointer',
                        textAlign: isRtl ? 'right' : 'left',
                        color: 'inherit',
                      }}
                    >
                      <div
                        style={{
                          height: '52px',
                          background: pin.hex,
                          color: ink,
                          padding: '0.35rem 0.5rem',
                          display: 'flex',
                          alignItems: 'flex-end',
                          fontWeight: 700,
                          fontSize: '0.82rem',
                        }}
                        dir="ltr"
                      >
                        {pin.hex}
                      </div>
                      <div style={{ padding: '0.4rem 0.5rem', fontSize: '0.76rem' }}>
                        <div dir="ltr" style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {pin.nearestName}
                        </div>
                        <div className="meta" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                          ({pin.x}, {pin.y})
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      aria-label={`${ui.removePinAria} ${pin.hex}`}
                      onClick={() => setPins((prev) => prev.filter((p) => p.id !== pin.id))}
                      style={{
                        position: 'absolute',
                        top: '4px',
                        insetInlineEnd: '4px',
                        width: '22px',
                        height: '22px',
                        borderRadius: '999px',
                        border: '1px solid rgba(255,255,255,0.65)',
                        background: 'rgba(15, 23, 42, 0.7)',
                        color: '#FFFFFF',
                        display: 'grid',
                        placeItems: 'center',
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    >
                      <IconX size={13} aria-hidden />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Pinned-pair WCAG / APCA contrast matrix */}
        <section className="panel stack" style={{ minWidth: 0 }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconContrast size={20} aria-hidden />
              {ui.pairMatrixHeading}
            </h2>
            <button
              type="button"
              className="btn"
              disabled={pins.length < 2}
              onClick={() => {
                setPairFgId(pairBgId);
                setPairBgId(pairFgId);
              }}
              style={{ padding: '0.32rem 0.65rem', fontSize: '0.84rem' }}
            >
              <IconArrowsExchange size={16} aria-hidden />
              {ui.swapPairButton}
            </button>
          </div>

          {pins.length < 2 || !pairFg || !pairBg || !pairContrast ? (
            <p className="meta" style={{ margin: 0 }}>
              {ui.pairNeedTwo}
            </p>
          ) : (
            <>
              <div className="pair" style={{ gap: '0.75rem' }}>
                <label className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                  <span className="meta" style={{ fontWeight: 600 }}>
                    {ui.pairFgLabel}
                  </span>
                  <select value={pairFg.id} onChange={(e) => setPairFgId(e.target.value)}>
                    {pins.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.hex} · {p.nearestName}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                  <span className="meta" style={{ fontWeight: 600 }}>
                    {ui.pairBgLabel}
                  </span>
                  <select value={pairBg.id} onChange={(e) => setPairBgId(e.target.value)}>
                    {pins.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.hex} · {p.nearestName}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div
                style={{
                  background: pairBg.hex,
                  color: pairFg.hex,
                  borderRadius: '12px',
                  padding: '1rem',
                  border: '1px solid rgba(15, 23, 42, 0.2)',
                  display: 'grid',
                  gap: '0.45rem',
                }}
              >
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <strong style={{ fontSize: '1.15rem' }}>{ui.pairSampleTitle}</strong>
                  <span
                    style={{
                      ...contrastBadgeStyle(pairContrast.badge),
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      padding: '0.18rem 0.55rem',
                      borderRadius: '999px',
                      border: '1px solid',
                    }}
                  >
                    {formatGradeLabel(pairContrast.badge, ui)}
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: '0.94rem', lineHeight: 1.5 }}>{ui.pairSampleBody}</p>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                  gap: '0.6rem',
                }}
              >
                <div className="stat">
                  <span>{ui.contrastHeading}</span>
                  <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {pairContrast.ratio.toFixed(2)}
                    {ui.ratioSuffix}
                  </strong>
                </div>
                <div className="stat">
                  <span>{ui.wcagNormalLabel}</span>
                  <strong>{pairContrast.levelNormal}</strong>
                </div>
                <div className="stat">
                  <span>{ui.wcagLargeLabel}</span>
                  <strong>{pairContrast.levelLarge}</strong>
                </div>
                <div className="stat">
                  <span>{ui.apcaLabel}</span>
                  <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {pairContrast.apcaLc}
                  </strong>
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Auto Dominant Palette Extractor + SVG Share Bar */}
      <section className="panel stack" style={{ minWidth: 0 }}>
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
          <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconPalette size={20} aria-hidden />
            {ui.paletteHeading}
          </h2>
          <div style={{ minWidth: '180px', maxWidth: '260px', flex: '1 1 180px' }}>
            <Range
              label={ui.paletteCountLabel}
              value={paletteCount}
              min={PALETTE_MIN_COUNT}
              max={PALETTE_MAX_COUNT}
              step={1}
              onChange={setPaletteCount}
            />
          </div>
        </div>

        {/* Proportional palette SVG bar */}
        {dominantPalette.length > 0 && (
          <div style={{ width: '100%', overflow: 'hidden', borderRadius: '10px', border: '1px solid var(--border, #CBD5E1)' }}>
            <svg
              role="img"
              aria-label={ui.paletteBarAria}
              viewBox="0 0 800 72"
              width="100%"
              height="72"
              style={{ display: 'block' }}
            >
              {(() => {
                let offset = 0;
                return dominantPalette.map((swatch) => {
                  const segW = Math.max(2, swatch.share * 800);
                  const x = offset;
                  offset += segW;
                  return (
                    <g key={swatch.hex}>
                      <rect x={x} y={0} width={segW} height={72} fill={swatch.hex} />
                      {segW >= 68 && (
                        <text
                          x={x + segW / 2}
                          y={40}
                          textAnchor="middle"
                          fill={swatch.textColor}
                          fontSize="12"
                          fontWeight="700"
                          style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                          {formatPercent(lang, swatch.share)}
                        </text>
                      )}
                    </g>
                  );
                });
              })()}
            </svg>
          </div>
        )}

        {/* Palette cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
            gap: '0.65rem',
          }}
        >
          {dominantPalette.map((swatch) => {
            const pinnedAlready = pins.some((p) => p.hex === swatch.hex);
            return (
              <div
                key={swatch.hex}
                style={{
                  borderRadius: '10px',
                  border: '1px solid var(--border, #CBD5E1)',
                  overflow: 'hidden',
                  display: 'grid',
                }}
              >
                <div
                  style={{
                    height: '58px',
                    background: swatch.hex,
                    color: swatch.textColor,
                    padding: '0.4rem 0.55rem',
                    display: 'flex',
                    alignItems: 'flex-end',
                    justifyContent: 'space-between',
                    gap: '0.3rem',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                  }}
                >
                  <span dir="ltr">{swatch.hex}</span>
                  <span dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatPercent(lang, swatch.share)}
                  </span>
                </div>
                <div className="row" style={{ padding: '0.45rem 0.55rem', gap: '0.35rem' }}>
                  <span
                    className="meta"
                    dir="ltr"
                    style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '0.78rem' }}
                  >
                    {swatch.nearestName}
                  </span>
                  <button
                    type="button"
                    className="btn"
                    disabled={pinnedAlready}
                    onClick={() => pinColorAt(swatch.rgb, cursor.x, cursor.y)}
                    style={{ padding: '0.2rem 0.5rem', fontSize: '0.74rem', whiteSpace: 'nowrap' }}
                  >
                    {pinnedAlready ? ui.alreadyPinned : ui.pinFromPalette}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Palette Export Studio */}
      <section className="panel stack" style={{ minWidth: 0 }}>
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconCode size={20} aria-hidden />
            {ui.exportHeading}
          </h2>
          <div className="actions" role="group" aria-label={ui.exportSourceLabel} style={{ gap: '0.4rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className={exportSource === 'pinned' ? 'btn primary' : 'btn'}
              onClick={() => setExportSource('pinned')}
              style={{ padding: '0.32rem 0.65rem', fontSize: '0.84rem' }}
            >
              {ui.sourcePinned}
            </button>
            <button
              type="button"
              className={exportSource === 'dominant' ? 'btn primary' : 'btn'}
              onClick={() => setExportSource('dominant')}
              style={{ padding: '0.32rem 0.65rem', fontSize: '0.84rem' }}
            >
              {ui.sourceDominant}
            </button>
          </div>
        </div>

        <div className="actions" role="group" aria-label={ui.exportFormatLabel} style={{ gap: '0.4rem', flexWrap: 'wrap' }}>
          {EXPORT_FORMATS.map((fmt) => (
            <button
              key={fmt}
              type="button"
              className={exportFormat === fmt ? 'btn primary' : 'btn'}
              onClick={() => setExportFormat(fmt)}
              style={{ padding: '0.32rem 0.68rem', fontSize: '0.84rem' }}
            >
              {exportFormatLabel(fmt, ui)}
            </button>
          ))}
        </div>

        {exportSwatches.length === 0 ? (
          <p className="meta" style={{ margin: 0 }}>
            {ui.exportEmptyHint}
          </p>
        ) : (
          <>
            <pre
              className="output"
              dir="ltr"
              style={{
                margin: 0,
                padding: '0.85rem',
                borderRadius: '10px',
                overflowX: 'auto',
                maxHeight: '260px',
                fontSize: '0.82rem',
                lineHeight: 1.5,
              }}
            >
              <code>{exportCode}</code>
            </pre>

            <div className="actions" style={{ gap: '0.55rem', flexWrap: 'wrap' }}>
              <Copy text={exportCode} common={common} />
              <Download
                common={common}
                text={exportCode}
                name={`palette.${activeFileExt}`}
                type={activeFileExt === 'json' ? 'application/json' : 'text/plain'}
              />
              {activeFileExt !== 'json' && (
                <Download
                  common={common}
                  text={jsonExportText}
                  name="palette.json"
                  type="application/json"
                />
              )}
              <button
                type="button"
                className="btn"
                disabled={!svgSheetText}
                onClick={() => {
                  const a = document.createElement('a');
                  a.href = URL.createObjectURL(
                    new Blob([svgSheetText], { type: 'image/svg+xml;charset=utf-8' }),
                  );
                  a.download = 'palette-swatches.svg';
                  a.click();
                  window.setTimeout(() => URL.revokeObjectURL(a.href), 30000);
                }}
              >
                <IconDownload size={17} aria-hidden />
                {ui.downloadSvgSheet}
              </button>
            </div>
          </>
        )}

        <p className="meta" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
          <IconInfoCircle size={16} aria-hidden />
          {ui.privacyNote}
        </p>
      </section>
    </div>
  );
}
