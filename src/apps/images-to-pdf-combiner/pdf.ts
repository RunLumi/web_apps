import {
  computePdfLayout,
  sanitizeWinAnsi,
  toPdfBottomY,
  type ImageItemMeta,
  type PdfLayoutConfig,
  type RotationAngle,
} from './layout';

export interface LoadedImageItem extends ImageItemMeta {
  previewUrl: string;
  rawBytes: Uint8Array;
}

export interface GeneratedCombinedPdf {
  bytes: Uint8Array;
  pageCount: number;
  passthroughCount: number;
  convertedCount: number;
}

export interface PdfExportLabels {
  creatorApp: string;
  pageCounterTemplate: string; // e.g. "{current} / {total}"
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: 'image/png' | 'image/jpeg',
  quality?: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Canvas encoding failed'));
      },
      mimeType,
      quality,
    );
  });
}

function loadHtmlImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image decode failed'));
    img.src = url;
  });
}

export async function decodeImageDimensions(
  bytes: Uint8Array,
  mimeType: string,
): Promise<{ widthPx: number; heightPx: number; previewUrl: string }> {
  const safeBytes = new Uint8Array(bytes.byteLength);
  safeBytes.set(bytes);
  const blob = new Blob([safeBytes], { type: mimeType });
  const previewUrl = URL.createObjectURL(blob);
  try {
    const img = await loadHtmlImage(previewUrl);
    if (!img.naturalWidth || !img.naturalHeight) {
      throw new Error('Zero image dimensions');
    }
    return {
      widthPx: img.naturalWidth,
      heightPx: img.naturalHeight,
      previewUrl,
    };
  } catch (err) {
    URL.revokeObjectURL(previewUrl);
    throw err;
  }
}

async function renderImageForPdf(
  item: LoadedImageItem,
  outputWidthPx: number,
  outputHeightPx: number,
  rotation: RotationAngle,
  targetMime: 'image/jpeg' | 'image/png',
  jpegQuality: number,
  fillHex: string,
): Promise<Uint8Array> {
  const img = await loadHtmlImage(item.previewUrl);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(outputWidthPx));
  canvas.height = Math.max(1, Math.round(outputHeightPx));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  if (targetMime === 'image/jpeg') {
    ctx.fillStyle = fillHex;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  } else {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((rotation * Math.PI) / 180);

  if (rotation === 90 || rotation === 270) {
    ctx.drawImage(img, -canvas.height / 2, -canvas.width / 2, canvas.height, canvas.width);
  } else {
    ctx.drawImage(img, -canvas.width / 2, -canvas.height / 2, canvas.width, canvas.height);
  }
  ctx.restore();

  const blob = await canvasToBlob(
    canvas,
    targetMime,
    targetMime === 'image/jpeg' ? jpegQuality / 100 : undefined,
  );
  const buf = await blob.arrayBuffer();
  return new Uint8Array(buf);
}

function truncateTextToWidth(
  text: string,
  maxWidth: number,
  measure: (candidate: string) => number,
): string {
  if (measure(text) <= maxWidth) return text;
  const ellipsis = '...';
  if (measure(ellipsis) > maxWidth) return '';
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    const candidate = text.slice(0, mid).trimEnd() + ellipsis;
    if (measure(candidate) <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return text.slice(0, lo).trimEnd() + ellipsis;
}

/**
 * Combines queued images into a multi-page PDF using lazy-loaded pdf-lib.
 * Zero top-level pdf-lib import keeps the initial page bundle small.
 */
export async function buildCombinedPdf(
  items: readonly LoadedImageItem[],
  config: PdfLayoutConfig,
  labels: PdfExportLabels,
): Promise<GeneratedCombinedPdf> {
  if (items.length === 0) {
    throw new Error('No images to export');
  }

  const {
    PDFDocument,
    StandardFonts,
    LineCapStyle,
    rgb,
    pushGraphicsState,
    popGraphicsState,
    rectangle,
    clip,
    endPath,
  } = await import('pdf-lib');

  const plan = computePdfLayout(items, config);
  const byId = new Map<string, LoadedImageItem>(items.map((item) => [item.id, item]));

  const pdfDoc = await PDFDocument.create();
  const safeTitle = sanitizeWinAnsi(config.title);
  const safeAuthor = sanitizeWinAnsi(config.author);
  if (safeTitle) pdfDoc.setTitle(safeTitle);
  if (safeAuthor) pdfDoc.setAuthor(safeAuthor);
  pdfDoc.setCreator(sanitizeWinAnsi(labels.creatorApp));
  pdfDoc.setProducer(sanitizeWinAnsi(labels.creatorApp));

  const needsFont = config.showCaptions || config.showPageNumbers;
  const font = needsFont ? await pdfDoc.embedFont(StandardFonts.Helvetica) : null;

  const isDark = config.background === 'dark';
  const bgColor = isDark ? rgb(17 / 255, 24 / 255, 39 / 255) : rgb(1, 1, 1);
  const fillHex = isDark ? '#111827' : '#ffffff';
  const textColor = isDark ? rgb(229 / 255, 231 / 255, 235 / 255) : rgb(55 / 255, 65 / 255, 81 / 255);
  const ruleColor = isDark ? rgb(55 / 255, 65 / 255, 81 / 255) : rgb(229 / 255, 231 / 255, 235 / 255);

  let passthroughCount = 0;
  let convertedCount = 0;

  for (const plannedPage of plan.pages) {
    const page = pdfDoc.addPage([plannedPage.pageWidthPt, plannedPage.pageHeightPt]);

    if (isDark) {
      page.drawRectangle({
        x: 0,
        y: 0,
        width: plannedPage.pageWidthPt,
        height: plannedPage.pageHeightPt,
        color: bgColor,
      });
    }

    for (const placement of plannedPage.placements) {
      const source = byId.get(placement.imageId);
      if (!source) continue;

      const mime = source.mimeType.toLowerCase();
      const canPassthrough =
        config.compressionMode === 'original' &&
        source.rotation === 0 &&
        (mime === 'image/jpeg' || mime === 'image/png') &&
        source.rawBytes.byteLength > 0;

      let embeddedImage;
      if (canPassthrough) {
        if (mime === 'image/jpeg') {
          embeddedImage = await pdfDoc.embedJpg(source.rawBytes);
        } else {
          embeddedImage = await pdfDoc.embedPng(source.rawBytes);
        }
        passthroughCount += 1;
      } else {
        const targetMime: 'image/jpeg' | 'image/png' =
          config.compressionMode === 'jpeg' ? 'image/jpeg' : 'image/png';
        const encodedBytes = await renderImageForPdf(
          source,
          placement.outputWidthPx,
          placement.outputHeightPx,
          source.rotation,
          targetMime,
          config.jpegQuality,
          fillHex,
        );
        embeddedImage =
          targetMime === 'image/jpeg'
            ? await pdfDoc.embedJpg(encodedBytes)
            : await pdfDoc.embedPng(encodedBytes);
        convertedCount += 1;
      }

      const drawY = toPdfBottomY(
        placement.drawRect.y,
        placement.drawRect.h,
        plannedPage.pageHeightPt,
      );

      if (placement.isClipped) {
        const clipY = toPdfBottomY(
          placement.clipRect.y,
          placement.clipRect.h,
          plannedPage.pageHeightPt,
        );
        page.pushOperators(
          pushGraphicsState(),
          rectangle(placement.clipRect.x, clipY, placement.clipRect.w, placement.clipRect.h),
          clip(),
          endPath(),
        );
        page.drawImage(embeddedImage, {
          x: placement.drawRect.x,
          y: drawY,
          width: placement.drawRect.w,
          height: placement.drawRect.h,
        });
        page.pushOperators(popGraphicsState());
      } else {
        page.drawImage(embeddedImage, {
          x: placement.drawRect.x,
          y: drawY,
          width: placement.drawRect.w,
          height: placement.drawRect.h,
        });
      }

      if (config.showCaptions && placement.captionRect && font) {
        const safeCaption = sanitizeWinAnsi(placement.captionText);
        const fontSize = 8;
        const captionText = truncateTextToWidth(safeCaption, placement.captionRect.w - 4, (s) =>
          font.widthOfTextAtSize(s, fontSize),
        );
        if (captionText) {
          const textWidth = font.widthOfTextAtSize(captionText, fontSize);
          const textX = placement.captionRect.x + (placement.captionRect.w - textWidth) / 2;
          const textY =
            toPdfBottomY(
              placement.captionRect.y,
              placement.captionRect.h,
              plannedPage.pageHeightPt,
            ) + 4;
          page.drawText(captionText, {
            x: textX,
            y: textY,
            size: fontSize,
            font,
            color: textColor,
          });
        }
      }
    }

    if (config.showPageNumbers && plannedPage.footerRect && font) {
      const ruleY =
        toPdfBottomY(
          plannedPage.footerRect.y,
          plannedPage.footerRect.h,
          plannedPage.pageHeightPt,
        ) +
        plannedPage.footerRect.h -
        2;
      if (plannedPage.marginPt >= 12) {
        page.drawLine({
          start: { x: plannedPage.footerRect.x, y: ruleY },
          end: { x: plannedPage.footerRect.x + plannedPage.footerRect.w, y: ruleY },
          thickness: 0.5,
          color: ruleColor,
          lineCap: LineCapStyle.Butt,
          borderDashArray: [2, 3],
        });
      }
      const counterRaw = labels.pageCounterTemplate
        .replace('{current}', String(plannedPage.pageNumber))
        .replace('{total}', String(plan.totalPages));
      const counterText = sanitizeWinAnsi(counterRaw);
      const fontSize = 8.5;
      const textWidth = font.widthOfTextAtSize(counterText, fontSize);
      const textX = plannedPage.footerRect.x + (plannedPage.footerRect.w - textWidth) / 2;
      const textY =
        toPdfBottomY(
          plannedPage.footerRect.y,
          plannedPage.footerRect.h,
          plannedPage.pageHeightPt,
        ) + 4;
      page.drawText(counterText, {
        x: textX,
        y: textY,
        size: fontSize,
        font,
        color: textColor,
      });
    }
  }

  const bytes = await pdfDoc.save();
  return {
    bytes,
    pageCount: plan.totalPages,
    passthroughCount,
    convertedCount,
  };
}

/**
 * Generates 3 crisp editorial minimalist demo plates directly on offscreen canvas.
 * Distinct aspect ratios (4:3 landscape, 3:4 portrait, 1:1 square) immediately showcase
 * auto-orientation, contain vs cover, grid packing, and rotation with zero uploads.
 */
export async function createDemoImages(prefix = 'demo'): Promise<LoadedImageItem[]> {
  const specs: Array<{
    id: string;
    filename: string;
    width: number;
    height: number;
    draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  }> = [
    {
      id: `${prefix}-1`,
      filename: '01-architectural-study.png',
      width: 1200,
      height: 900,
      draw: (ctx, w, h) => {
        // Warm ivory archival ground
        ctx.fillStyle = '#F6F2EA';
        ctx.fillRect(0, 0, w, h);

        // Subtle Swiss drafting grid
        ctx.strokeStyle = 'rgba(30, 41, 59, 0.08)';
        ctx.lineWidth = 1;
        for (let x = 80; x < w; x += 80) {
          ctx.beginPath();
          ctx.moveTo(x, 60);
          ctx.lineTo(x, h - 60);
          ctx.stroke();
        }
        for (let y = 60; y < h; y += 80) {
          ctx.beginPath();
          ctx.moveTo(60, y);
          ctx.lineTo(w - 60, y);
          ctx.stroke();
        }

        // Outer hairline frame
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 2;
        ctx.strokeRect(56, 56, w - 112, h - 112);

        // Bauhaus arch composition
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(140, 220, 320, 500);

        ctx.fillStyle = '#B85D43';
        ctx.beginPath();
        ctx.arc(620, 470, 210, Math.PI, 0, false);
        ctx.lineTo(830, 720);
        ctx.lineTo(410, 720);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#F6F2EA';
        ctx.beginPath();
        ctx.arc(620, 540, 96, Math.PI, 0, false);
        ctx.lineTo(716, 720);
        ctx.lineTo(524, 720);
        ctx.closePath();
        ctx.fill();

        // Balanced floating brass disc
        ctx.fillStyle = '#C99A4E';
        ctx.beginPath();
        ctx.arc(935, 310, 92, 0, Math.PI * 2);
        ctx.fill();

        // Minimalist horizon bar
        ctx.fillStyle = '#334155';
        ctx.fillRect(140, 720, 920, 14);

        // Editorial typography
        ctx.fillStyle = '#1E293B';
        ctx.font = '700 22px Helvetica, Arial, sans-serif';
        ctx.fillText('PLATE 01', 96, 118);
        ctx.font = '400 18px Helvetica, Arial, sans-serif';
        ctx.fillStyle = '#475569';
        ctx.fillText('ARCHITECTURAL STUDY  /  4:3 LANDSCAPE', 228, 118);
        ctx.fillText('1200 x 900 PX', 976, 118);
        ctx.fillStyle = '#64748B';
        ctx.font = '500 16px Helvetica, Arial, sans-serif';
        ctx.fillText('MONOLITH ARCH SERIES  —  EDITION I', 140, 782);
        ctx.fillText('01 / 03', 1004, 782);
      },
    },
    {
      id: `${prefix}-2`,
      filename: '02-botanical-specimen.png',
      width: 900,
      height: 1200,
      draw: (ctx, w, h) => {
        // Crisp alabaster specimen card
        ctx.fillStyle = '#EEF2EE';
        ctx.fillRect(0, 0, w, h);

        ctx.fillStyle = '#FAFBF9';
        ctx.fillRect(48, 48, w - 96, h - 96);

        ctx.strokeStyle = '#2F4838';
        ctx.lineWidth = 2;
        ctx.strokeRect(48, 48, w - 96, h - 96);

        // Hairline specimen crosshairs
        ctx.strokeStyle = 'rgba(47, 72, 56, 0.16)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(w / 2, 160);
        ctx.lineTo(w / 2, 980);
        ctx.moveTo(140, 560);
        ctx.lineTo(w - 140, 560);
        ctx.stroke();

        // Geometric botanical stem & leaves
        ctx.strokeStyle = '#2F4838';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(w / 2, 930);
        ctx.quadraticCurveTo(w / 2 - 22, 620, w / 2 + 8, 250);
        ctx.stroke();

        const leaves: Array<{ x: number; y: number; rx: number; ry: number; rot: number; color: string }> = [
          { x: 356, y: 740, rx: 108, ry: 42, rot: -0.45, color: '#3F624D' },
          { x: 548, y: 690, rx: 112, ry: 44, rot: 0.42, color: '#557B63' },
          { x: 368, y: 555, rx: 104, ry: 40, rot: -0.5, color: '#557B63' },
          { x: 540, y: 500, rx: 98, ry: 38, rot: 0.48, color: '#3F624D' },
          { x: 388, y: 390, rx: 84, ry: 32, rot: -0.55, color: '#74967E' },
          { x: 522, y: 355, rx: 78, ry: 30, rot: 0.52, color: '#74967E' },
          { x: 458, y: 248, rx: 56, ry: 26, rot: -1.48, color: '#2F4838' },
        ];
        for (const leaf of leaves) {
          ctx.save();
          ctx.translate(leaf.x, leaf.y);
          ctx.rotate(leaf.rot);
          ctx.fillStyle = leaf.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, leaf.rx, leaf.ry, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(250, 251, 249, 0.55)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-leaf.rx + 12, 0);
          ctx.lineTo(leaf.rx - 12, 0);
          ctx.stroke();
          ctx.restore();
        }

        // Bottom metric ruler ticks
        ctx.strokeStyle = '#2F4838';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(140, 1020);
        ctx.lineTo(w - 140, 1020);
        ctx.stroke();
        for (let i = 0; i <= 12; i += 1) {
          const x = 140 + ((w - 280) * i) / 12;
          const tall = i % 3 === 0 ? 18 : 9;
          ctx.beginPath();
          ctx.moveTo(x, 1020);
          ctx.lineTo(x, 1020 - tall);
          ctx.stroke();
        }

        // Editorial metadata
        ctx.fillStyle = '#2F4838';
        ctx.font = '700 22px Helvetica, Arial, sans-serif';
        ctx.fillText('PLATE 02', 94, 118);
        ctx.font = '400 18px Helvetica, Arial, sans-serif';
        ctx.fillStyle = '#4B6353';
        ctx.fillText('BOTANICAL SPECIMEN', 228, 118);
        ctx.fillText('3:4 PORTRAIT', 686, 118);

        ctx.fillStyle = '#2F4838';
        ctx.font = '600 20px Helvetica, Arial, sans-serif';
        ctx.fillText('NO. 14 — OLIVE BRANCH STUDY', 140, 1076);
        ctx.font = '400 16px Helvetica, Arial, sans-serif';
        ctx.fillStyle = '#5B7062';
        ctx.fillText('900 x 1200 PX', 140, 1106);
        ctx.fillText('02 / 03', 706, 1106);
      },
    },
    {
      id: `${prefix}-3`,
      filename: '03-typographic-poster.png',
      width: 1080,
      height: 1080,
      draw: (ctx, w, h) => {
        // Deep charcoal ink poster
        ctx.fillStyle = '#181C24';
        ctx.fillRect(0, 0, w, h);

        // Subtle outer border
        ctx.strokeStyle = 'rgba(232, 224, 206, 0.28)';
        ctx.lineWidth = 2;
        ctx.strokeRect(54, 54, w - 108, h - 108);

        // Concentric geometric arcs
        const cx = w / 2;
        const cy = h / 2 + 12;
        const rings: Array<{ r: number; width: number; color: string; start: number; end: number }> = [
          { r: 340, width: 3, color: 'rgba(232, 224, 206, 0.18)', start: 0, end: Math.PI * 2 },
          { r: 290, width: 22, color: '#D4B475', start: -Math.PI * 0.72, end: Math.PI * 0.18 },
          { r: 230, width: 16, color: '#E8E0CE', start: Math.PI * 0.22, end: Math.PI * 1.15 },
          { r: 170, width: 12, color: '#7D92A8', start: -Math.PI * 0.45, end: Math.PI * 0.85 },
          { r: 110, width: 2, color: 'rgba(232, 224, 206, 0.5)', start: 0, end: Math.PI * 2 },
        ];
        for (const ring of rings) {
          ctx.strokeStyle = ring.color;
          ctx.lineWidth = ring.width;
          ctx.lineCap = 'butt';
          ctx.beginPath();
          ctx.arc(cx, cy, ring.r, ring.start, ring.end);
          ctx.stroke();
        }

        // Center focal dot
        ctx.fillStyle = '#E8E0CE';
        ctx.beginPath();
        ctx.arc(cx, cy, 24, 0, Math.PI * 2);
        ctx.fill();

        // Editorial Swiss grid copy
        ctx.fillStyle = '#E8E0CE';
        ctx.font = '700 24px Helvetica, Arial, sans-serif';
        ctx.fillText('PLATE 03', 96, 122);
        ctx.font = '400 18px Helvetica, Arial, sans-serif';
        ctx.fillStyle = '#A8B1BF';
        ctx.fillText('TYPOGRAPHIC POSTER  /  1:1 SQUARE', 238, 122);
        ctx.fillText('1080 x 1080 PX', 856, 122);

        ctx.fillStyle = '#D4B475';
        ctx.font = '700 42px Helvetica, Arial, sans-serif';
        ctx.fillText('FORM &', 96, 946);
        ctx.fillStyle = '#E8E0CE';
        ctx.fillText('RATIO', 268, 946);

        ctx.font = '400 16px Helvetica, Arial, sans-serif';
        ctx.fillStyle = '#A8B1BF';
        ctx.fillText('HARMONIC GRID  —  NO. 03', 96, 982);
        ctx.fillText('03 / 03', 924, 982);
      },
    },
  ];

  const items: LoadedImageItem[] = [];
  for (const spec of specs) {
    const canvas = document.createElement('canvas');
    canvas.width = spec.width;
    canvas.height = spec.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    spec.draw(ctx, spec.width, spec.height);
    const blob = await canvasToBlob(canvas, 'image/png');
    const buf = await blob.arrayBuffer();
    const rawBytes = new Uint8Array(buf);
    const previewUrl = URL.createObjectURL(blob);
    items.push({
      id: spec.id,
      filename: spec.filename,
      mimeType: 'image/png',
      sizeBytes: rawBytes.byteLength,
      widthPx: spec.width,
      heightPx: spec.height,
      rotation: 0,
      isDemo: true,
      previewUrl,
      rawBytes,
    });
  }
  return items;
}
