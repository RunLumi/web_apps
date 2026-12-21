import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCode,
  IconDownload,
  IconEye,
  IconLayoutGrid,
  IconPhotoUp,
  IconRefresh,
  IconSparkles,
  IconTable,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  ACCEPTED_MIME_TYPES,
  compareAlgorithms,
  DEFAULT_CLASS_PREFIX,
  DEFAULT_IMAGE_NAME,
  DEMO_SPRITES,
  generateExportCode,
  keyFromFilename,
  MAX_BORDER_PX,
  MAX_FILE_BYTES,
  MAX_PADDING_PX,
  MAX_SPRITE_DIM,
  MAX_SPRITES,
  PACKING_ALGORITHMS,
  packSprites,
  sanitizeImageFilename,
  type CodeExportFormat,
  type PackedSprite,
  type PackErrorCode,
  type PackingAlgorithm,
  type PackResult,
} from './packer';

type SpriteAsset = {
  id: string;
  key: string;
  width: number;
  height: number;
  source: CanvasImageSource;
  previewUrl: string;
  bitmap?: ImageBitmap;
};

type DemoIconKey = (typeof DEMO_SPRITES)[number]['key'];

function drawDemoIcon(ctx: CanvasRenderingContext2D, key: DemoIconKey, w: number, h: number): void {
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = false;

  const px = (x: number, y: number, rw: number, rh: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, rw, rh);
  };

  switch (key) {
    case 'chest': {
      // Treasure chest (48x40)
      px(2, 10, 44, 28, '#3b1d0c');
      px(4, 4, 40, 8, '#3b1d0c');
      px(4, 12, 40, 24, '#7c3f1c');
      px(6, 6, 36, 8, '#a0522d');
      px(6, 14, 36, 4, '#b86535');
      // Gold horizontal & vertical bands
      px(2, 17, 44, 5, '#f59e0b');
      px(2, 17, 44, 2, '#fde68a');
      px(6, 6, 6, 30, '#d97706');
      px(36, 6, 6, 30, '#d97706');
      px(8, 6, 2, 30, '#fef08a');
      px(38, 6, 2, 30, '#fef08a');
      // Center lock clasp
      px(19, 14, 10, 12, '#78350f');
      px(20, 15, 8, 10, '#fbbf24');
      px(22, 18, 4, 4, '#1e293b');
      // Corner rivets
      px(4, 32, 4, 4, '#fbbf24');
      px(40, 32, 4, 4, '#fbbf24');
      break;
    }
    case 'map': {
      // Rolled treasure map (44x36)
      px(2, 4, 40, 28, '#451a03');
      px(4, 6, 36, 24, '#fde68a');
      px(6, 8, 32, 20, '#fef3c7');
      // Rolled scroll top & bottom shadows
      px(2, 3, 6, 30, '#b45309');
      px(4, 5, 3, 26, '#f59e0b');
      px(36, 3, 6, 30, '#b45309');
      px(38, 5, 3, 26, '#f59e0b');
      // Coastline water patch
      px(9, 10, 10, 8, '#38bdf8');
      px(11, 12, 6, 4, '#7dd3fc');
      // Green hills
      px(12, 21, 8, 4, '#22c55e');
      px(14, 19, 4, 2, '#4ade80');
      // Dotted trail
      px(18, 14, 3, 2, '#92400e');
      px(22, 16, 3, 2, '#92400e');
      px(25, 19, 3, 2, '#92400e');
      // Red X treasure mark
      px(28, 12, 2, 2, '#dc2626');
      px(32, 12, 2, 2, '#dc2626');
      px(30, 14, 2, 2, '#ef4444');
      px(28, 16, 2, 2, '#dc2626');
      px(32, 16, 2, 2, '#dc2626');
      break;
    }
    case 'shield': {
      // Heraldic heater shield (36x42)
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(4, 2);
      ctx.lineTo(32, 2);
      ctx.lineTo(32, 22);
      ctx.lineTo(18, 40);
      ctx.lineTo(4, 22);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(6, 4);
      ctx.lineTo(30, 4);
      ctx.lineTo(30, 21);
      ctx.lineTo(18, 37);
      ctx.lineTo(6, 21);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.moveTo(9, 7);
      ctx.lineTo(27, 7);
      ctx.lineTo(27, 20);
      ctx.lineTo(18, 33);
      ctx.lineTo(9, 20);
      ctx.closePath();
      ctx.fill();

      // Lighter left bevel highlight
      ctx.fillStyle = '#3b82f6';
      ctx.beginPath();
      ctx.moveTo(9, 7);
      ctx.lineTo(18, 7);
      ctx.lineTo(18, 33);
      ctx.lineTo(9, 20);
      ctx.closePath();
      ctx.fill();

      // Cross emblem
      px(16, 10, 4, 18, '#fef08a');
      px(11, 15, 14, 4, '#fef08a');
      break;
    }
    case 'sword': {
      // Broadsword angled slightly (32x44)
      ctx.save();
      ctx.translate(16, 22);
      // Blade
      px(-4, -19, 8, 28, '#1e293b');
      px(-3, -18, 6, 26, '#cbd5e1');
      px(-2, -16, 2, 23, '#f8fafc');
      // Tip triangle
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(0, -21);
      ctx.lineTo(4, -16);
      ctx.lineTo(-4, -16);
      ctx.closePath();
      ctx.fill();
      // Fuller groove
      px(-1, -12, 2, 16, '#64748b');
      // Gold crossguard
      px(-11, 7, 22, 5, '#78350f');
      px(-10, 8, 20, 3, '#fbbf24');
      px(-9, 8, 18, 1, '#fef08a');
      // Leather grip
      px(-3, 12, 6, 6, '#451a03');
      px(-2, 12, 4, 6, '#92400e');
      // Ruby pommel
      px(-4, 17, 8, 4, '#7f1d1d');
      px(-3, 18, 6, 2, '#ef4444');
      px(-2, 18, 2, 1, '#fecaca');
      ctx.restore();
      break;
    }
    case 'potion': {
      // Ruby health potion (28x36)
      // Cork & neck
      px(10, 2, 8, 5, '#92400e');
      px(11, 2, 6, 3, '#d97706');
      px(8, 6, 12, 4, '#1e293b');
      px(10, 7, 8, 5, '#e2e8f0');
      // Flask body
      px(6, 12, 16, 22, '#1e293b');
      px(3, 16, 22, 15, '#1e293b');
      px(5, 14, 18, 18, '#e2e8f0');
      px(5, 19, 18, 13, '#dc2626');
      px(7, 21, 14, 10, '#ef4444');
      px(6, 19, 16, 3, '#fca5a5');
      // Bubbles & glass glint
      px(7, 15, 3, 12, 'rgba(255,255,255,0.75)');
      px(15, 24, 3, 3, '#fecaca');
      px(19, 21, 2, 2, '#fee2e2');
      break;
    }
    case 'star': {
      // Faceted golden star (32x32)
      const cx = 16;
      const cy = 16;
      const outerR = 14;
      const innerR = 6.2;
      const drawStar = (scale: number, color: string) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        for (let i = 0; i < 10; i += 1) {
          const angle = -Math.PI / 2 + (i * Math.PI) / 5;
          const r = (i % 2 === 0 ? outerR : innerR) * scale;
          const sx = cx + Math.cos(angle) * r;
          const sy = cy + Math.sin(angle) * r;
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.closePath();
        ctx.fill();
      };
      drawStar(1.06, '#78350f');
      drawStar(0.92, '#f59e0b');
      drawStar(0.7, '#fde047');
      px(14, 10, 4, 4, '#fefce8');
      break;
    }
    case 'key': {
      // Brass dungeon key (30x18)
      px(2, 4, 10, 10, '#78350f');
      px(3, 5, 8, 8, '#f59e0b');
      px(5, 7, 4, 4, '#78350f');
      px(11, 7, 17, 4, '#78350f');
      px(11, 8, 16, 2, '#fde047');
      // Teeth
      px(20, 10, 3, 6, '#78350f');
      px(21, 10, 2, 5, '#f59e0b');
      px(24, 10, 4, 5, '#78350f');
      px(25, 10, 2, 4, '#fde047');
      break;
    }
    case 'coin': {
      // Gold coin (24x24)
      px(6, 2, 12, 20, '#78350f');
      px(2, 6, 20, 12, '#78350f');
      px(4, 4, 16, 16, '#d97706');
      px(6, 3, 12, 18, '#f59e0b');
      px(5, 5, 14, 14, '#fde047');
      px(9, 7, 6, 10, '#f59e0b');
      px(11, 8, 2, 8, '#fef9c3');
      px(6, 6, 3, 3, '#ffffff');
      break;
    }
    case 'heart': {
      // Pixel crimson heart (24x22)
      const rows = [
        '0001110000111000',
        '0012221001222100',
        '0123322112222210',
        '0123222222222210',
        '0122222222222410',
        '0122222222222410',
        '0012222222224100',
        '0001222222241000',
        '0000122222410000',
        '0000012224100000',
        '0000001241000000',
        '0000000110000000',
      ];
      const colors: Record<string, string> = {
        '1': '#7f1d1d',
        '2': '#ef4444',
        '3': '#fecaca',
        '4': '#b91c1c',
      };
      const offsetX = 4;
      const offsetY = 5;
      rows.forEach((row, ry) => {
        for (let rx = 0; rx < row.length; rx += 1) {
          const ch = row[rx];
          if (ch !== '0' && colors[ch]) {
            px(offsetX + rx, offsetY + ry, 1, 1, colors[ch]);
          }
        }
      });
      break;
    }
    case 'gem': {
      // Faceted emerald gem (22x28)
      ctx.fillStyle = '#064e3b';
      ctx.beginPath();
      ctx.moveTo(11, 1);
      ctx.lineTo(20, 10);
      ctx.lineTo(11, 27);
      ctx.lineTo(2, 10);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.moveTo(11, 3);
      ctx.lineTo(18, 10);
      ctx.lineTo(11, 24);
      ctx.lineTo(4, 10);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#34d399';
      ctx.beginPath();
      ctx.moveTo(11, 3);
      ctx.lineTo(11, 24);
      ctx.lineTo(4, 10);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#a7f3d0';
      ctx.beginPath();
      ctx.moveTo(11, 5);
      ctx.lineTo(14, 10);
      ctx.lineTo(8, 10);
      ctx.closePath();
      ctx.fill();
      break;
    }
    default:
      break;
  }
}

function createDemoSpriteAssets(): SpriteAsset[] {
  return DEMO_SPRITES.map((spec) => {
    const canvas = document.createElement('canvas');
    canvas.width = spec.width;
    canvas.height = spec.height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      drawDemoIcon(ctx, spec.key, spec.width, spec.height);
    }
    return {
      id: spec.id,
      key: spec.key,
      width: spec.width,
      height: spec.height,
      source: canvas,
      previewUrl: canvas.toDataURL('image/png'),
    };
  });
}

function drawExtrudedSprite(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  sprite: PackedSprite,
): void {
  const { x, y, width: w, height: h, extrude: e } = sprite;

  if (e > 0) {
    // 4 edge strips
    ctx.drawImage(source, 0, 0, w, 1, x, y - e, w, e);
    ctx.drawImage(source, 0, h - 1, w, 1, x, y + h, w, e);
    ctx.drawImage(source, 0, 0, 1, h, x - e, y, e, h);
    ctx.drawImage(source, w - 1, 0, 1, h, x + w, y, e, h);

    // 4 corner pixels
    ctx.drawImage(source, 0, 0, 1, 1, x - e, y - e, e, e);
    ctx.drawImage(source, w - 1, 0, 1, 1, x + w, y - e, e, e);
    ctx.drawImage(source, 0, h - 1, 1, 1, x - e, y + h, e, e);
    ctx.drawImage(source, w - 1, h - 1, 1, 1, x + w, y + h, e, e);
  }

  // Main artwork
  ctx.drawImage(source, 0, 0, w, h, x, y, w, h);
}

function renderCleanSheetCanvas(
  result: PackResult,
  assetMap: Map<string, SpriteAsset>,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = result.sheetWidth;
  canvas.height = result.sheetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.clearRect(0, 0, result.sheetWidth, result.sheetHeight);
  ctx.imageSmoothingEnabled = false;

  for (const sprite of result.sprites) {
    const asset = assetMap.get(sprite.id);
    if (!asset) continue;
    drawExtrudedSprite(ctx, asset.source, sprite);
  }
  return canvas;
}

function formatDimensions(w: number, h: number): string {
  return `${w} × ${h} px`;
}

function formatEfficiency(lang: AppProps['lang'], fraction: number): string {
  return `${formatNumber(lang, fraction * 100, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}%`;
}

function formatArea(lang: AppProps['lang'], area: number, unit: string): string {
  return `${formatNumber(lang, area, { maximumFractionDigits: 0 })}${unit}`;
}

export default function App({ lang, ui, common }: AppProps) {
  const [assets, setAssets] = useState<SpriteAsset[]>([]);
  const [over, setOver] = useState(false);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const [algorithm, setAlgorithm] = useState<PackingAlgorithm>('guillotine');
  const [padding, setPadding] = useState<number>(2);
  const [border, setBorder] = useState<number>(2);
  const [extrudeEnabled, setExtrudeEnabled] = useState<boolean>(true);
  const [powerOfTwo, setPowerOfTwo] = useState<boolean>(true);
  const [imageName, setImageName] = useState<string>(DEFAULT_IMAGE_NAME);
  const [classPrefix, setClassPrefix] = useState<string>(DEFAULT_CLASS_PREFIX);

  const [showChecker, setShowChecker] = useState<boolean>(true);
  const [showBoxes, setShowBoxes] = useState<boolean>(true);
  const [showExtrudeOverlay, setShowExtrudeOverlay] = useState<boolean>(true);
  const [zoom, setZoom] = useState<number>(3);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<CodeExportFormat>('css');

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const assetsRef = useRef<SpriteAsset[]>([]);
  const idCounterRef = useRef<number>(1);
  assetsRef.current = assets;

  const disposeAsset = useCallback((asset: SpriteAsset) => {
    asset.bitmap?.close();
    if (asset.previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(asset.previewUrl);
    }
  }, []);

  const loadDemoPack = useCallback(() => {
    setError('');
    setSelectedId(null);
    const demos = createDemoSpriteAssets();
    setAssets((prev) => {
      prev.forEach(disposeAsset);
      return demos;
    });
    setStatusMessage(ui.demoLoadedStatus);
  }, [disposeAsset, ui.demoLoadedStatus]);

  useEffect(() => {
    loadDemoPack();
    return () => {
      assetsRef.current.forEach((a) => {
        a.bitmap?.close();
        if (a.previewUrl.startsWith('blob:')) {
          URL.revokeObjectURL(a.previewUrl);
        }
      });
    };
    // Run only once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const extrude = extrudeEnabled ? 1 : 0;

  const spriteInputs = useMemo(
    () =>
      assets.map((a) => ({
        id: a.id,
        key: a.key,
        width: a.width,
        height: a.height,
      })),
    [assets],
  );

  const assetMap = useMemo(() => {
    const map = new Map<string, SpriteAsset>();
    for (const a of assets) {
      map.set(a.id, a);
    }
    return map;
  }, [assets]);

  const packOutcome = useMemo(
    () =>
      packSprites(spriteInputs, {
        algorithm,
        padding,
        border,
        extrude,
        powerOfTwo,
      }),
    [spriteInputs, algorithm, padding, border, extrude, powerOfTwo],
  );

  const comparison = useMemo(
    () =>
      spriteInputs.length > 0
        ? compareAlgorithms(spriteInputs, {
            padding,
            border,
            extrude,
            powerOfTwo,
          })
        : [],
    [spriteInputs, padding, border, extrude, powerOfTwo],
  );

  const packed = packOutcome.ok ? packOutcome.value : null;

  const exportBundle = useMemo(() => {
    if (!packed) return null;
    return generateExportCode(activeTab, packed, { imageName, classPrefix });
  }, [activeTab, packed, imageName, classPrefix]);

  const codeDownloadName = useMemo(() => {
    const stem = sanitizeImageFilename(imageName).replace(/\.png$/i, '');
    return `${stem || 'sprites'}.${exportBundle?.extension ?? 'css'}`;
  }, [imageName, exportBundle?.extension]);

  // Draw interactive preview canvas whenever layout or overlay toggles change
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;

    if (!packed) {
      canvas.width = 1;
      canvas.height = 1;
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, 1, 1);
      return;
    }

    const scale = Math.max(1, Math.min(6, Math.round(zoom)));
    const cw = packed.sheetWidth * scale;
    const ch = packed.sheetHeight * scale;
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, cw, ch);

    // Optional checkerboard transparency pattern
    if (showChecker) {
      const tile = Math.max(6, scale * 4);
      for (let y = 0; y < ch; y += tile) {
        for (let x = 0; x < cw; x += tile) {
          const isEven = (Math.floor(x / tile) + Math.floor(y / tile)) % 2 === 0;
          ctx.fillStyle = isEven ? '#f1f5f9' : '#cbd5e1';
          ctx.fillRect(x, y, tile, tile);
        }
      }
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, cw, ch);
    }

    // Draw clean composited sprite sheet scaled crisply
    const sheetCanvas = renderCleanSheetCanvas(packed, assetMap);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sheetCanvas, 0, 0, cw, ch);

    // Optional extrude margin highlight
    if (showExtrudeOverlay && packed.extrude > 0) {
      ctx.fillStyle = 'rgba(245, 158, 11, 0.32)';
      for (const s of packed.sprites) {
        const ox = s.outerX * scale;
        const oy = s.outerY * scale;
        const ow = s.outerWidth * scale;
        const oh = s.outerHeight * scale;
        const e = s.extrude * scale;
        ctx.fillRect(ox, oy, ow, e);
        ctx.fillRect(ox, oy + oh - e, ow, e);
        ctx.fillRect(ox, oy + e, e, oh - e * 2);
        ctx.fillRect(ox + ow - e, oy + e, e, oh - e * 2);
      }
    }

    // Optional bounding boxes & key labels
    if (showBoxes || selectedId) {
      const fontSize = Math.max(10, Math.min(13, scale * 3 + 3));
      ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;
      ctx.textBaseline = 'top';

      for (const s of packed.sprites) {
        const isSelected = s.id === selectedId;
        if (!showBoxes && !isSelected) continue;

        const rx = s.x * scale;
        const ry = s.y * scale;
        const rw = s.width * scale;
        const rh = s.height * scale;

        if (isSelected) {
          ctx.fillStyle = 'rgba(37, 99, 235, 0.22)';
          ctx.fillRect(rx, ry, rw, rh);
        }

        ctx.strokeStyle = isSelected ? '#2563eb' : 'rgba(14, 165, 233, 0.85)';
        ctx.lineWidth = isSelected ? 2.5 : 1;
        ctx.strokeRect(rx + 0.5, ry + 0.5, Math.max(1, rw - 1), Math.max(1, rh - 1));

        if (isSelected || (showBoxes && rw >= 48 && rh >= 24)) {
          const label = s.key;
          const metrics = ctx.measureText(label);
          const padX = 4;
          const tagW = Math.min(metrics.width + padX * 2, Math.max(rw, 40));
          const tagH = fontSize + 4;
          ctx.fillStyle = isSelected ? '#2563eb' : 'rgba(15, 23, 42, 0.78)';
          ctx.fillRect(rx, ry, tagW, tagH);
          ctx.fillStyle = '#ffffff';
          ctx.fillText(label, rx + padX, ry + 2, tagW - padX * 2);
        }
      }
    }

    sheetCanvas.width = 0;
    sheetCanvas.height = 0;
  }, [packed, assetMap, showChecker, showBoxes, showExtrudeOverlay, zoom, selectedId]);

  const handleFiles = useCallback(
    async (fileList: FileList | File[]) => {
      setError('');
      setStatusMessage('');
      const files = Array.from(fileList);
      if (files.length === 0) return;

      const availableSlots = MAX_SPRITES - assetsRef.current.length;
      if (availableSlots <= 0) {
        setError(ui.errorTooMany);
        return;
      }

      const toProcess = files.slice(0, availableSlots);
      const nextAssets: SpriteAsset[] = [];
      let lastError = '';

      if (files.length > availableSlots) {
        lastError = ui.errorTooMany;
      }

      for (const file of toProcess) {
        const mime = file.type.toLowerCase();
        if (!ACCEPTED_MIME_TYPES.includes(mime)) {
          lastError = ui.errorType;
          continue;
        }
        if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
          lastError = ui.errorFileSize;
          continue;
        }

        let bitmap: ImageBitmap | undefined;
        let previewUrl = '';
        try {
          bitmap = await createImageBitmap(file);
          if (
            bitmap.width <= 0 ||
            bitmap.height <= 0 ||
            bitmap.width > MAX_SPRITE_DIM ||
            bitmap.height > MAX_SPRITE_DIM
          ) {
            bitmap.close();
            lastError = ui.errorDimensions;
            continue;
          }
          previewUrl = URL.createObjectURL(file);
          const id = `sprite-${Date.now()}-${idCounterRef.current++}`;
          nextAssets.push({
            id,
            key: keyFromFilename(file.name),
            width: bitmap.width,
            height: bitmap.height,
            source: bitmap,
            previewUrl,
            bitmap,
          });
          bitmap = undefined;
          previewUrl = '';
        } catch {
          bitmap?.close();
          if (previewUrl) URL.revokeObjectURL(previewUrl);
          lastError = ui.errorDecode;
        }
      }

      if (nextAssets.length > 0) {
        setAssets((prev) => [...prev, ...nextAssets]);
        setStatusMessage(`${ui.addedStatusPrefix} ${nextAssets.length}`);
      }
      if (lastError) {
        setError(lastError);
      }
    },
    [
      ui.addedStatusPrefix,
      ui.errorDecode,
      ui.errorDimensions,
      ui.errorFileSize,
      ui.errorTooMany,
      ui.errorType,
    ],
  );

  const handleRenameKey = (id: string, nextKey: string) => {
    setAssets((prev) => prev.map((a) => (a.id === id ? { ...a, key: nextKey } : a)));
  };

  const handleRemove = (id: string) => {
    setAssets((prev) => {
      const target = prev.find((a) => a.id === id);
      if (target) disposeAsset(target);
      return prev.filter((a) => a.id !== id);
    });
    if (selectedId === id) setSelectedId(null);
  };

  const handleMove = (index: number, delta: -1 | 1) => {
    setAssets((prev) => {
      const targetIndex = index + delta;
      if (targetIndex < 0 || targetIndex >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(targetIndex, 0, item);
      return copy;
    });
  };

  const handleClearAll = () => {
    setError('');
    setStatusMessage('');
    setSelectedId(null);
    setAssets((prev) => {
      prev.forEach(disposeAsset);
      return [];
    });
  };

  const handleResetSettings = () => {
    setAlgorithm('guillotine');
    setPadding(2);
    setBorder(2);
    setExtrudeEnabled(true);
    setPowerOfTwo(true);
    setImageName(DEFAULT_IMAGE_NAME);
    setClassPrefix(DEFAULT_CLASS_PREFIX);
  };

  const handleDownloadPng = () => {
    if (!packed) return;
    const sheetCanvas = renderCleanSheetCanvas(packed, assetMap);
    sheetCanvas.toBlob((blob) => {
      sheetCanvas.width = 0;
      sheetCanvas.height = 0;
      if (!blob) {
        setError(ui.errorExport);
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = sanitizeImageFilename(imageName);
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    }, 'image/png');
  };

  const handleCanvasClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    if (!packed) return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const sheetX = ((event.clientX - rect.left) / rect.width) * packed.sheetWidth;
    const sheetY = ((event.clientY - rect.top) / rect.height) * packed.sheetHeight;

    const hit = packed.sprites.find(
      (s) =>
        sheetX >= s.outerX &&
        sheetX <= s.outerX + s.outerWidth &&
        sheetY >= s.outerY &&
        sheetY <= s.outerY + s.outerHeight,
    );
    setSelectedId(hit ? (hit.id === selectedId ? null : hit.id) : null);
  };

  const algorithmLabel = (alg: PackingAlgorithm): string => {
    if (alg === 'shelf') return ui.algShelf;
    if (alg === 'grid') return ui.algGrid;
    return ui.algGuillotine;
  };

  const algorithmShort = (alg: PackingAlgorithm): string => {
    if (alg === 'shelf') return ui.algShelfShort;
    if (alg === 'grid') return ui.algGridShort;
    return ui.algGuillotineShort;
  };

  const packErrorText = (code: PackErrorCode): string => {
    switch (code) {
      case 'empty':
        return ui.errorPackEmpty;
      case 'too_many_sprites':
        return ui.errorTooMany;
      case 'sheet_overflow':
        return ui.errorPackOverflow;
      case 'invalid_dimensions':
      case 'invalid_options':
      default:
        return ui.errorPackInvalid;
    }
  };

  const selectedSprite = packed?.sprites.find((s) => s.id === selectedId) ?? null;
  const activeError = error || (!packOutcome.ok && assets.length > 0 ? packErrorText(packOutcome.error) : '');

  return (
    <div className="split">
      {/* Left column: Upload, Sprites List, Packing Settings */}
      <div className="stack">
        <div className="panel stack">
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <h2 className="row" style={{ gap: 8 }}>
              <IconPhotoUp size={20} aria-hidden />
              {ui.spritesHeading}
            </h2>
            <span className="meta" dir="ltr">
              {assets.length} / {MAX_SPRITES}
            </span>
          </div>

          <div
            className={'drop' + (over ? ' over' : '')}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              if (e.dataTransfer.files.length) void handleFiles(e.dataTransfer.files);
            }}
          >
            <IconPhotoUp size={30} color="var(--blue)" aria-hidden />
            <p>{ui.dropPrompt}</p>
            <div className="actions" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
              <label>
                <span className="file-btn">
                  {ui.addSprites}
                  <input
                    type="file"
                    multiple
                    accept={ACCEPTED_MIME_TYPES.join(',')}
                    onChange={(e) => {
                      if (e.target.files?.length) void handleFiles(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </span>
              </label>
              <button type="button" className="btn" onClick={loadDemoPack}>
                <IconSparkles size={16} aria-hidden />
                {ui.loadDemo}
              </button>
              <button
                type="button"
                className="btn"
                disabled={assets.length === 0}
                onClick={handleClearAll}
              >
                <IconTrash size={16} aria-hidden />
                {ui.clearAll}
              </button>
            </div>
            <span className="meta">{ui.formatsHint}</span>
          </div>

          {statusMessage && (
            <p className="meta" aria-live="polite">
              {statusMessage}
            </p>
          )}
          {activeError && (
            <p role="alert" className="row" style={{ gap: 6 }}>
              <IconAlertTriangle size={18} aria-hidden />
              <span>{activeError}</span>
            </p>
          )}

          {assets.length > 0 ? (
            <div
              className="stack"
              aria-label={ui.spriteListLabel}
              style={{ maxHeight: 280, overflowY: 'auto', paddingInlineEnd: 4, gap: 6 }}
            >
              {assets.map((asset, idx) => {
                const isSelected = asset.id === selectedId;
                return (
                  <div
                    key={asset.id}
                    className="row"
                    style={{
                      gap: 8,
                      padding: '6px 8px',
                      borderRadius: 8,
                      border: isSelected
                        ? '1px solid var(--blue, #2563eb)'
                        : '1px solid var(--line, rgba(148,163,184,0.3))',
                      background: isSelected ? 'rgba(37, 99, 235, 0.08)' : 'transparent',
                      flexWrap: 'nowrap',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(isSelected ? null : asset.id)}
                      aria-label={asset.key}
                      style={{
                        width: 34,
                        height: 34,
                        minWidth: 34,
                        padding: 2,
                        borderRadius: 6,
                        border: '1px solid var(--line, rgba(148,163,184,0.35))',
                        background: '#e2e8f0',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <img
                        src={asset.previewUrl}
                        alt={asset.key}
                        style={{
                          maxWidth: '100%',
                          maxHeight: '100%',
                          imageRendering: 'pixelated',
                          display: 'block',
                        }}
                      />
                    </button>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <input
                        type="text"
                        aria-label={ui.spriteKeyLabel}
                        value={asset.key}
                        onChange={(e) => handleRenameKey(asset.id, e.target.value)}
                        style={{ width: '100%', padding: '4px 6px', fontSize: 13 }}
                      />
                      <span className="meta" dir="ltr" style={{ display: 'block', fontSize: 11 }}>
                        {formatDimensions(asset.width, asset.height)}
                      </span>
                    </div>

                    <div className="row" style={{ gap: 4 }}>
                      <button
                        type="button"
                        className="btn"
                        disabled={idx === 0}
                        aria-label={ui.moveUp}
                        title={ui.moveUp}
                        onClick={() => handleMove(idx, -1)}
                        style={{ padding: '4px 7px', minHeight: 28 }}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className="btn"
                        disabled={idx === assets.length - 1}
                        aria-label={ui.moveDown}
                        title={ui.moveDown}
                        onClick={() => handleMove(idx, 1)}
                        style={{ padding: '4px 7px', minHeight: 28 }}
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        className="btn"
                        aria-label={ui.removeSprite}
                        title={ui.removeSprite}
                        onClick={() => handleRemove(asset.id)}
                        style={{ padding: '4px 7px', minHeight: 28 }}
                      >
                        <IconX size={14} aria-hidden />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="meta">{ui.emptySprites}</p>
          )}
        </div>

        <div className="panel stack">
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <h2 className="row" style={{ gap: 8 }}>
              <IconAdjustments size={20} aria-hidden />
              {ui.settingsHeading}
            </h2>
            <button type="button" className="btn" onClick={handleResetSettings}>
              <IconRefresh size={15} aria-hidden />
              {ui.resetSettings}
            </button>
          </div>

          <label>
            {ui.algorithmLabel}
            <select
              value={algorithm}
              onChange={(e) => setAlgorithm(e.target.value as PackingAlgorithm)}
            >
              {PACKING_ALGORITHMS.map((alg) => (
                <option key={alg} value={alg}>
                  {algorithmLabel(alg)}
                </option>
              ))}
            </select>
          </label>

          <Range
            label={ui.paddingLabel}
            min={0}
            max={MAX_PADDING_PX}
            step={1}
            value={padding}
            unit={ui.pxUnit}
            onChange={setPadding}
          />

          <Range
            label={ui.borderLabel}
            min={0}
            max={MAX_BORDER_PX}
            step={1}
            value={border}
            unit={ui.pxUnit}
            onChange={setBorder}
          />

          <label className="row" style={{ cursor: 'pointer', gap: 8 }}>
            <input
              type="checkbox"
              checked={extrudeEnabled}
              onChange={(e) => setExtrudeEnabled(e.target.checked)}
              style={{ width: 'auto' }}
            />
            <span>{ui.extrudeToggle}</span>
          </label>

          <label className="row" style={{ cursor: 'pointer', gap: 8 }}>
            <input
              type="checkbox"
              checked={powerOfTwo}
              onChange={(e) => setPowerOfTwo(e.target.checked)}
              style={{ width: 'auto' }}
            />
            <span>{ui.potToggle}</span>
          </label>

          <div className="pair">
            <label>
              {ui.imageNameLabel}
              <input
                type="text"
                dir="ltr"
                value={imageName}
                onChange={(e) => setImageName(e.target.value)}
              />
            </label>
            <label>
              {ui.classPrefixLabel}
              <input
                type="text"
                dir="ltr"
                value={classPrefix}
                onChange={(e) => setClassPrefix(e.target.value)}
              />
            </label>
          </div>
        </div>
      </div>

      {/* Right column: Preview Canvas, Stats, Comparison, Coordinates Table, Export Code */}
      <div className="stack">
        <div className="panel stack" aria-live="polite">
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <h2 className="row" style={{ gap: 8 }}>
              <IconEye size={20} aria-hidden />
              {ui.previewHeading}
            </h2>
            {packed && (
              <span className="meta" dir="ltr">
                {`${ui.sheetSummaryPrefix}: ${packed.sprites.length} · ${formatDimensions(packed.sheetWidth, packed.sheetHeight)}`}
              </span>
            )}
          </div>

          {packed ? (
            <>
              <div className="row" style={{ flexWrap: 'wrap', gap: 14 }}>
                <label className="row" style={{ cursor: 'pointer', gap: 6 }}>
                  <input
                    type="checkbox"
                    checked={showChecker}
                    onChange={(e) => setShowChecker(e.target.checked)}
                    style={{ width: 'auto' }}
                  />
                  <span>{ui.toggleChecker}</span>
                </label>
                <label className="row" style={{ cursor: 'pointer', gap: 6 }}>
                  <input
                    type="checkbox"
                    checked={showBoxes}
                    onChange={(e) => setShowBoxes(e.target.checked)}
                    style={{ width: 'auto' }}
                  />
                  <span>{ui.toggleBoxes}</span>
                </label>
                <label className="row" style={{ cursor: 'pointer', gap: 6 }}>
                  <input
                    type="checkbox"
                    checked={showExtrudeOverlay}
                    onChange={(e) => setShowExtrudeOverlay(e.target.checked)}
                    style={{ width: 'auto' }}
                  />
                  <span>{ui.toggleExtrude}</span>
                </label>
              </div>

              <Range
                label={ui.zoomLabel}
                min={1}
                max={6}
                step={1}
                value={zoom}
                unit="×"
                onChange={setZoom}
              />

              <div
                style={{
                  width: '100%',
                  overflow: 'auto',
                  maxHeight: 520,
                  borderRadius: 12,
                  border: '1px solid var(--line, rgba(148,163,184,0.35))',
                  background: showChecker ? '#cbd5e1' : '#0f172a',
                  padding: 12,
                  textAlign: 'center',
                }}
              >
                <canvas
                  ref={previewCanvasRef}
                  role="img"
                  aria-label={ui.previewCanvasAria}
                  onClick={handleCanvasClick}
                  style={{
                    display: 'inline-block',
                    maxWidth: '100%',
                    height: 'auto',
                    imageRendering: 'pixelated',
                    cursor: 'pointer',
                    borderRadius: 4,
                    boxShadow: '0 2px 10px rgba(15, 23, 42, 0.25)',
                  }}
                />
              </div>

              {selectedSprite && (
                <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <span className="meta">
                    {`${ui.selectedHint} `}
                    <code className="output" dir="ltr">
                      {`${selectedSprite.key} (${selectedSprite.x}, ${selectedSprite.y}, ${selectedSprite.width} × ${selectedSprite.height} px)`}
                    </code>
                  </span>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setSelectedId(null)}
                  >
                    {ui.clearSelection}
                  </button>
                </div>
              )}

              <div className="pair">
                <div className="stat">
                  <span>{ui.statSheetSize}</span>
                  <strong dir="ltr">{formatDimensions(packed.sheetWidth, packed.sheetHeight)}</strong>
                </div>
                <div className="stat">
                  <span>{ui.statEfficiency}</span>
                  <strong dir="ltr">{formatEfficiency(lang, packed.efficiency)}</strong>
                </div>
                <div className="stat">
                  <span>{ui.statWasted}</span>
                  <strong dir="ltr">{formatArea(lang, packed.wastedArea, ui.pxSqUnit)}</strong>
                </div>
                <div className="stat">
                  <span>{ui.statSprites}</span>
                  <strong dir="ltr">{packed.sprites.length}</strong>
                </div>
                <div className="stat">
                  <span>{ui.statArtworkArea}</span>
                  <strong dir="ltr">{formatArea(lang, packed.spriteArea, ui.pxSqUnit)}</strong>
                </div>
                <div className="stat">
                  <span>{ui.statContentBounds}</span>
                  <strong dir="ltr">{formatDimensions(packed.contentWidth, packed.contentHeight)}</strong>
                </div>
              </div>

              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn primary"
                  onClick={handleDownloadPng}
                >
                  <IconDownload size={18} aria-hidden />
                  {ui.downloadPng}
                </button>
              </div>
            </>
          ) : (
            <div className="stack" style={{ alignItems: 'center', textAlign: 'center', padding: 24 }}>
              <p>{ui.emptySprites}</p>
              <button type="button" className="btn primary" onClick={loadDemoPack}>
                <IconSparkles size={16} aria-hidden />
                {ui.loadDemo}
              </button>
            </div>
          )}
        </div>

        {/* Algorithm comparison */}
        {comparison.length > 0 && (
          <div className="panel stack">
            <h2 className="row" style={{ gap: 8 }}>
              <IconLayoutGrid size={20} aria-hidden />
              {ui.comparisonHeading}
            </h2>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colAlgorithm}</th>
                    <th>{ui.colSheet}</th>
                    <th>{ui.colEfficiency}</th>
                    <th>{ui.colWasted}</th>
                  </tr>
                </thead>
                <tbody>
                  {comparison.map(({ algorithm: alg, outcome }) => {
                    const isActive = alg === algorithm;
                    return (
                      <tr
                        key={alg}
                        onClick={() => setAlgorithm(alg)}
                        style={{
                          cursor: 'pointer',
                          background: isActive ? 'rgba(37, 99, 235, 0.08)' : undefined,
                          fontWeight: isActive ? 600 : undefined,
                        }}
                      >
                        <td>
                          {algorithmShort(alg)}
                          {isActive ? ` (${ui.activeBadge})` : ''}
                        </td>
                        <td dir="ltr">
                          {outcome.ok
                            ? formatDimensions(outcome.value.sheetWidth, outcome.value.sheetHeight)
                            : ui.overflowLabel}
                        </td>
                        <td dir="ltr">
                          {outcome.ok ? formatPercent(lang, outcome.value.efficiency) : '—'}
                        </td>
                        <td dir="ltr">
                          {outcome.ok
                            ? formatArea(lang, outcome.value.wastedArea, ui.pxSqUnit)
                            : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Export code tabs */}
        {packed && exportBundle && (
          <div className="panel stack">
            <h2 className="row" style={{ gap: 8 }}>
              <IconCode size={20} aria-hidden />
              {ui.codeHeading}
            </h2>

            <div className="actions" role="tablist" style={{ flexWrap: 'wrap' }}>
              {(
                [
                  ['css', ui.tabCss],
                  ['scss', ui.tabScss],
                  ['json-hash', ui.tabJsonHash],
                  ['json-array', ui.tabJsonArray],
                ] as const
              ).map(([tabKey, label]) => (
                <button
                  key={tabKey}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tabKey}
                  className={'btn' + (activeTab === tabKey ? ' primary' : '')}
                  onClick={() => setActiveTab(tabKey)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <Copy text={exportBundle.code} common={common} />
              <Download
                common={common}
                text={exportBundle.code}
                name={codeDownloadName}
                type={exportBundle.mimeType}
              />
            </div>

            <div
              className="table-scroll"
              style={{
                maxHeight: 320,
                borderRadius: 10,
                border: '1px solid var(--line, rgba(148,163,184,0.35))',
                padding: 12,
                background: 'var(--bg-soft, rgba(15, 23, 42, 0.04))',
              }}
            >
              <pre
                dir="ltr"
                aria-label={ui.codeAriaLabel}
                style={{ margin: 0, fontSize: 12.5, lineHeight: 1.5 }}
              >
                <code className="output" dir="ltr">
                  {exportBundle.code}
                </code>
              </pre>
            </div>
          </div>
        )}

        {/* Coordinates table */}
        {packed && (
          <div className="panel stack">
            <h2 className="row" style={{ gap: 8 }}>
              <IconTable size={20} aria-hidden />
              {ui.coordsHeading}
            </h2>
            <p className="meta">{ui.coordsHint}</p>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colKey}</th>
                    <th>{ui.colPosition}</th>
                    <th>{ui.colSize}</th>
                    <th>{ui.colExtrude}</th>
                    <th>{ui.colCssPos}</th>
                  </tr>
                </thead>
                <tbody>
                  {packed.sprites.map((sprite) => {
                    const isSelected = sprite.id === selectedId;
                    const cssX = sprite.x === 0 ? '0' : `-${sprite.x}px`;
                    const cssY = sprite.y === 0 ? '0' : `-${sprite.y}px`;
                    return (
                      <tr
                        key={sprite.id}
                        onClick={() => setSelectedId(isSelected ? null : sprite.id)}
                        style={{
                          cursor: 'pointer',
                          background: isSelected ? 'rgba(37, 99, 235, 0.1)' : undefined,
                        }}
                      >
                        <td>
                          <code className="output" dir="ltr">
                            {sprite.key}
                          </code>
                        </td>
                        <td dir="ltr">{`${sprite.x}, ${sprite.y}`}</td>
                        <td dir="ltr">{`${sprite.width} × ${sprite.height}`}</td>
                        <td dir="ltr">{`${sprite.extrude}${ui.pxUnit}`}</td>
                        <td>
                          <code className="output" dir="ltr">
                            {`${cssX} ${cssY}`}
                          </code>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
