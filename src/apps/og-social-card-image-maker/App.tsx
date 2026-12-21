import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconCode,
  IconContrast,
  IconCopy,
  IconDownload,
  IconEye,
  IconInfoCircle,
  IconPalette,
  IconPhoto,
  IconPhotoUp,
  IconRefresh,
  IconTrash,
  IconTypography,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  analyzeCardCopy,
  buildExportFilename,
  buildSocialMetaTags,
  CARD_PALETTES,
  CARD_SIZES,
  CARD_TEMPLATES,
  clampNumber,
  computeCoverDrawRect,
  computeHeadlineLayout,
  computeSafeZoneRect,
  DEFAULT_CARD_STYLE,
  DEFAULT_EXPORT_QUALITY,
  DEFAULT_IMAGE_URL,
  DEFAULT_PAGE_URL,
  evaluateContrast,
  extractMonogram,
  formatByteSize,
  getCanvasMimeType,
  getCardPalette,
  getCardSize,
  getCardTemplate,
  hexToRgba,
  isDarkColor,
  MAX_HEADLINE_SCALE,
  MAX_LOSSY_QUALITY,
  MAX_PADDING_SCALE,
  MAX_SCRIM_OPACITY,
  MIN_HEADLINE_SCALE,
  MIN_LOSSY_QUALITY,
  MIN_PADDING_SCALE,
  MIN_SCRIM_OPACITY,
  mixHexColors,
  normalizeHexColor,
  sanitizeDomain,
  SUBTITLE_WARN_CHARS,
  TITLE_WARN_CHARS,
  validateBackgroundFileMeta,
  validateImageDimensions,
  wrapTextLines,
  type CardContent,
  type CardPalette,
  type CardSizeId,
  type CardStyle,
  type CardTemplateId,
  type ExportFormat,
  type PaletteId,
  type SafeZoneId,
} from './ogCard';

type BgAsset = {
  source: CanvasImageSource;
  width: number;
  height: number;
  name: string;
  bitmap?: ImageBitmap;
};

type ExportArtifact = {
  url: string;
  bytes: number;
  filename: string;
  blob: Blob;
};

const SANS_STACK =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", "Inter", Roboto, "Helvetica Neue", Arial, sans-serif';
const MONO_STACK =
  'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';

function createInitialContent(ui: Record<string, string>): CardContent {
  return {
    eyebrow: ui.defaultEyebrow,
    headline: ui.defaultHeadline,
    subtitle: ui.defaultSubtitle,
    domain: ui.defaultDomain,
    author: ui.defaultAuthor,
    handle: ui.defaultHandle,
    version: ui.defaultVersion,
    pageUrl: DEFAULT_PAGE_URL,
    imageUrl: DEFAULT_IMAGE_URL,
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawDotGrid(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  color: string,
  spacing: number,
): void {
  ctx.save();
  ctx.fillStyle = color;
  const r = Math.max(1.2, spacing * 0.042);
  for (let y = spacing * 0.6; y < h; y += spacing) {
    for (let x = spacing * 0.6; x < w; x += spacing) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawAmbientGlow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  alpha: number,
): void {
  ctx.save();
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  grad.addColorStop(0, hexToRgba(color, alpha));
  grad.addColorStop(0.5, hexToRgba(color, alpha * 0.34));
  grad.addColorStop(1, hexToRgba(color, 0));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPill(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  opts: {
    fontSize: number;
    bg: string;
    fg: string;
    border?: string;
    dotColor?: string;
    mono?: boolean;
    centered?: boolean;
  },
): { width: number; height: number } {
  const label = text.trim();
  if (!label) return { width: 0, height: 0 };
  ctx.save();
  ctx.font = `${opts.mono ? '600' : '700'} ${opts.fontSize}px ${opts.mono ? MONO_STACK : SANS_STACK}`;
  const metrics = ctx.measureText(label);
  const padX = Math.round(opts.fontSize * 0.9);
  const height = Math.round(opts.fontSize * 2.05);
  const dotSpace = opts.dotColor ? Math.round(opts.fontSize * 0.85) : 0;
  const width = Math.ceil(metrics.width + padX * 2 + dotSpace);
  const left = opts.centered ? x - width / 2 : x;

  drawRoundedRect(ctx, left, y, width, height, height / 2);
  ctx.fillStyle = opts.bg;
  ctx.fill();
  if (opts.border) {
    ctx.strokeStyle = opts.border;
    ctx.lineWidth = Math.max(1.5, opts.fontSize * 0.08);
    ctx.stroke();
  }

  let textX = left + padX;
  if (opts.dotColor) {
    const dotR = Math.max(3, opts.fontSize * 0.22);
    ctx.fillStyle = opts.dotColor;
    ctx.beginPath();
    ctx.arc(textX + dotR, y + height / 2, dotR, 0, Math.PI * 2);
    ctx.fill();
    textX += dotSpace;
  }

  ctx.fillStyle = opts.fg;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(label, textX, y + height / 2 + 1);
  ctx.restore();
  return { width, height };
}

function drawBrandMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  accent: string,
  secondary: string,
  domain: string,
  textColor: string,
  mutedColor: string,
  showHandle?: string,
): void {
  ctx.save();
  const grad = ctx.createLinearGradient(x, y, x + size, y + size);
  grad.addColorStop(0, accent);
  grad.addColorStop(1, secondary);
  drawRoundedRect(ctx, x, y, size, size, Math.round(size * 0.26));
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.fillStyle = isDarkColor(accent) ? '#FFFFFF' : '#09090B';
  ctx.font = `800 ${Math.round(size * 0.46)}px ${SANS_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const monogram = extractMonogram(domain.split('.')[0] || 'OG');
  ctx.fillText(monogram.slice(0, 1), x + size / 2, y + size / 2 + 1);

  const label = sanitizeDomain(domain);
  ctx.textAlign = 'left';
  ctx.fillStyle = textColor;
  ctx.font = `700 ${Math.round(size * 0.56)}px ${SANS_STACK}`;
  const midY = showHandle ? y + size * 0.34 : y + size / 2 + 1;
  ctx.fillText(label, x + size + Math.round(size * 0.34), midY);

  if (showHandle) {
    ctx.fillStyle = mutedColor;
    ctx.font = `500 ${Math.round(size * 0.42)}px ${SANS_STACK}`;
    ctx.fillText(showHandle, x + size + Math.round(size * 0.34), y + size * 0.78);
  }
  ctx.restore();
}

function drawInnerFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  stroke: string,
  unit: number,
): void {
  ctx.save();
  const inset = Math.round(22 * unit);
  drawRoundedRect(ctx, inset, inset, w - inset * 2, h - inset * 2, Math.round(22 * unit));
  ctx.strokeStyle = stroke;
  ctx.lineWidth = Math.max(1.5, 2 * unit);
  ctx.stroke();
  ctx.restore();
}

function renderCardScene(
  canvas: HTMLCanvasElement,
  content: CardContent,
  style: CardStyle,
  palette: CardPalette,
  bgAsset: BgAsset | null,
): void {
  const preset = getCardSize(style.sizeId);
  const w = preset.width;
  const h = preset.height;
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const isSquare = h >= w * 0.9;
  const unit = Math.min(w / 1200, h / 630);
  const basePad = Math.round((isSquare ? 72 : 76) * unit * (style.paddingScale / 100));
  const padX = clampNumber(basePad, 32, Math.round(w * 0.14));
  const padY = clampNumber(Math.round(basePad * 0.9), 32, Math.round(h * 0.14));

  const bg = normalizeHexColor(style.bgColor, palette.bg);
  const text = normalizeHexColor(style.textColor, palette.text);
  const accent = normalizeHexColor(style.accentColor, palette.accent);
  const accent2 = mixHexColors(accent, palette.accentSecondary, 0.55);
  const darkBg = isDarkColor(bg);
  const muted = darkBg ? mixHexColors(text, bg, 0.36) : mixHexColors(text, bg, 0.38);
  const borderColor = darkBg ? hexToRgba('#FFFFFF', 0.14) : hexToRgba('#0F172A', 0.12);
  const dotColor = darkBg ? hexToRgba('#FFFFFF', 0.08) : hexToRgba('#0F172A', 0.075);
  const pillBg = darkBg ? hexToRgba(accent, 0.18) : hexToRgba(accent, 0.1);
  const pillBorder = darkBg ? hexToRgba(accent, 0.48) : hexToRgba(accent, 0.28);
  const pillText = darkBg ? mixHexColors(accent, '#FFFFFF', 0.62) : mixHexColors(accent, '#09090B', 0.42);

  const measureAt = (sample: string, fontSize: number, weight = '800', mono = false): number => {
    ctx.font = `${weight} ${fontSize}px ${mono ? MONO_STACK : SANS_STACK}`;
    return ctx.measureText(sample).width;
  };

  ctx.save();
  ctx.clearRect(0, 0, w, h);

  // Base background
  const bgGrad = ctx.createLinearGradient(0, 0, w, h);
  bgGrad.addColorStop(0, bg);
  bgGrad.addColorStop(1, mixHexColors(bg, darkBg ? '#020617' : '#E2E8F0', 0.28));
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  const tpl = style.templateId;
  const domainText = sanitizeDomain(content.domain);
  const headlineText = content.headline.trim();
  const subtitleText = content.subtitle.trim();
  const eyebrowText = content.eyebrow.trim();
  const versionText = content.version.trim();
  const authorText = content.author.trim();
  const handleText = content.handle.trim();
  const headlineFactor = style.headlineScale / 100;

  if (tpl === 'blog-photo') {
    if (bgAsset) {
      const rect = computeCoverDrawRect(bgAsset.width, bgAsset.height, w, h);
      ctx.drawImage(bgAsset.source, rect.sx, rect.sy, rect.sw, rect.sh, rect.dx, rect.dy, rect.dw, rect.dh);
    } else {
      // Tasteful mesh backdrop when no local photo is uploaded yet
      drawAmbientGlow(ctx, w * 0.22, h * 0.2, w * 0.55, accent, 0.72);
      drawAmbientGlow(ctx, w * 0.85, h * 0.25, w * 0.5, accent2, 0.65);
      drawAmbientGlow(ctx, w * 0.6, h * 0.92, w * 0.65, mixHexColors(accent, '#EC4899', 0.4), 0.45);
      if (style.showGrid) {
        drawDotGrid(ctx, w, h, hexToRgba('#FFFFFF', 0.08), Math.round(40 * unit));
      }
    }

    const scrim = clampNumber(style.scrimOpacity / 100, 0.2, 0.92);
    const scrimGrad = ctx.createLinearGradient(0, 0, 0, h);
    scrimGrad.addColorStop(0, hexToRgba('#09090B', scrim * 0.32));
    scrimGrad.addColorStop(0.45, hexToRgba('#09090B', scrim * 0.64));
    scrimGrad.addColorStop(1, hexToRgba('#09090B', Math.min(0.95, scrim + 0.22)));
    ctx.fillStyle = scrimGrad;
    ctx.fillRect(0, 0, w, h);

    if (style.showBorder) {
      drawInnerFrame(ctx, w, h, hexToRgba('#FFFFFF', 0.22), unit);
    }

    const photoText = '#FAFAFA';
    const photoMuted = hexToRgba('#F4F4F5', 0.82);

    if (eyebrowText) {
      drawPill(ctx, eyebrowText.toUpperCase(), padX, padY, {
        fontSize: Math.round(18 * unit),
        bg: hexToRgba('#09090B', 0.58),
        fg: '#FFFFFF',
        border: hexToRgba('#FFFFFF', 0.3),
        dotColor: accent,
      });
    }

    const footerY = h - padY - Math.round(46 * unit);
    const contentWidth = w - padX * 2;
    const hLayout = computeHeadlineLayout(
      headlineText,
      contentWidth,
      Math.round((isSquare ? 74 : 68) * unit * headlineFactor),
      Math.round(32 * unit),
      3,
      1.1,
      (s, sz) => measureAt(s, sz, '800'),
    );

    const subFont = Math.round(25 * unit);
    const subWrapped = wrapTextLines(
      subtitleText,
      contentWidth * 0.92,
      2,
      (s) => measureAt(s, subFont, '400'),
    );
    const subHeight = subWrapped.lines.length > 0 ? subWrapped.lines.length * Math.round(subFont * 1.38) + Math.round(18 * unit) : 0;
    const textBottom = footerY - Math.round(34 * unit);
    const headlineTop = textBottom - subHeight - hLayout.totalHeight;

    ctx.fillStyle = photoText;
    ctx.font = `800 ${hLayout.fontSize}px ${SANS_STACK}`;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    hLayout.lines.forEach((line, idx) => {
      ctx.fillText(line, padX, headlineTop + idx * hLayout.lineHeight);
    });

    if (subWrapped.lines.length > 0) {
      ctx.fillStyle = photoMuted;
      ctx.font = `400 ${subFont}px ${SANS_STACK}`;
      const subTop = headlineTop + hLayout.totalHeight + Math.round(16 * unit);
      subWrapped.lines.forEach((line, idx) => {
        ctx.fillText(line, padX, subTop + idx * Math.round(subFont * 1.38));
      });
    }

    // Bottom author & domain row
    const avatarSize = Math.round(44 * unit);
    drawBrandMark(
      ctx,
      padX,
      footerY,
      avatarSize,
      accent,
      accent2,
      authorText || domainText,
      photoText,
      photoMuted,
      authorText ? domainText : undefined,
    );

    ctx.fillStyle = hexToRgba('#FFFFFF', 0.8);
    ctx.font = `600 ${Math.round(20 * unit)}px ${MONO_STACK}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(domainText, w - padX, footerY + avatarSize / 2);
  } else if (tpl === 'minimal-type') {
    if (style.showGlow) {
      drawAmbientGlow(ctx, w * 0.92, h * 0.08, Math.round(420 * unit), accent, darkBg ? 0.24 : 0.14);
    }
    if (style.showGrid) {
      drawDotGrid(ctx, w, h, dotColor, Math.round(44 * unit));
    }
    if (style.showBorder) {
      drawInnerFrame(ctx, w, h, borderColor, unit);
    }

    // Top rule + eyebrow
    const barW = Math.round(64 * unit);
    const barH = Math.round(6 * unit);
    drawRoundedRect(ctx, padX, padY + Math.round(10 * unit), barW, barH, barH / 2);
    ctx.fillStyle = accent;
    ctx.fill();

    if (eyebrowText) {
      ctx.fillStyle = muted;
      ctx.font = `700 ${Math.round(20 * unit)}px ${SANS_STACK}`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(
        eyebrowText.toUpperCase(),
        padX + barW + Math.round(18 * unit),
        padY + Math.round(13 * unit),
      );
    }

    const contentWidth = w - padX * 2;
    const hLayout = computeHeadlineLayout(
      headlineText,
      contentWidth,
      Math.round((isSquare ? 88 : 82) * unit * headlineFactor),
      Math.round(36 * unit),
      isSquare ? 5 : 3,
      1.05,
      (s, sz) => measureAt(s, sz, '800'),
    );

    const subFont = Math.round(26 * unit);
    const subWrapped = wrapTextLines(
      subtitleText,
      contentWidth * 0.84,
      2,
      (s) => measureAt(s, subFont, '400'),
    );

    const blockHeight =
      hLayout.totalHeight +
      (subWrapped.lines.length > 0
        ? Math.round(26 * unit) + subWrapped.lines.length * Math.round(subFont * 1.42)
        : 0);
    const availTop = padY + Math.round(64 * unit);
    const availBottom = h - padY - Math.round(78 * unit);
    const startY = availTop + Math.max(0, (availBottom - availTop - blockHeight) / 2);

    ctx.fillStyle = text;
    ctx.font = `800 ${hLayout.fontSize}px ${SANS_STACK}`;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    hLayout.lines.forEach((line, idx) => {
      ctx.fillText(line, padX, startY + idx * hLayout.lineHeight);
    });

    if (subWrapped.lines.length > 0) {
      ctx.fillStyle = muted;
      ctx.font = `400 ${subFont}px ${SANS_STACK}`;
      const subY = startY + hLayout.totalHeight + Math.round(26 * unit);
      subWrapped.lines.forEach((line, idx) => {
        ctx.fillText(line, padX, subY + idx * Math.round(subFont * 1.42));
      });
    }

    // Swiss bottom hairline + domain
    const ruleY = h - padY - Math.round(62 * unit);
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = Math.max(1.5, 2 * unit);
    ctx.beginPath();
    ctx.moveTo(padX, ruleY);
    ctx.lineTo(w - padX, ruleY);
    ctx.stroke();

    drawBrandMark(ctx, padX, ruleY + Math.round(18 * unit), Math.round(40 * unit), accent, accent2, domainText, text, muted);

    ctx.fillStyle = muted;
    ctx.font = `600 ${Math.round(19 * unit)}px ${MONO_STACK}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${w}×${h}`, w - padX, ruleY + Math.round(38 * unit));
  } else if (tpl === 'gradient-poster') {
    if (style.showGlow) {
      drawAmbientGlow(ctx, w * 0.25, h * 0.22, Math.round(520 * unit), accent, darkBg ? 0.52 : 0.28);
      drawAmbientGlow(ctx, w * 0.78, h * 0.78, Math.round(500 * unit), accent2, darkBg ? 0.42 : 0.24);
      drawAmbientGlow(ctx, w * 0.5, h * 0.5, Math.round(360 * unit), mixHexColors(accent, accent2, 0.5), darkBg ? 0.22 : 0.12);
    }
    if (style.showGrid) {
      drawDotGrid(ctx, w, h, dotColor, Math.round(38 * unit));
    }
    if (style.showBorder) {
      drawInnerFrame(ctx, w, h, borderColor, unit);
    }

    const contentWidth = w - padX * 2.2;
    const hLayout = computeHeadlineLayout(
      headlineText,
      contentWidth,
      Math.round((isSquare ? 82 : 76) * unit * headlineFactor),
      Math.round(34 * unit),
      isSquare ? 4 : 3,
      1.08,
      (s, sz) => measureAt(s, sz, '800'),
    );

    const subFont = Math.round(25 * unit);
    const subWrapped = wrapTextLines(
      subtitleText,
      contentWidth * 0.85,
      2,
      (s) => measureAt(s, subFont, '400'),
    );

    const pillH = eyebrowText ? Math.round(44 * unit) : 0;
    const pillGap = eyebrowText ? Math.round(28 * unit) : 0;
    const subGap = subWrapped.lines.length > 0 ? Math.round(22 * unit) : 0;
    const subH = subWrapped.lines.length * Math.round(subFont * 1.4);
    const footerGap = Math.round(40 * unit);
    const footerH = Math.round(44 * unit);

    const totalH = pillH + pillGap + hLayout.totalHeight + subGap + subH + footerGap + footerH;
    let cursorY = Math.max(padY, (h - totalH) / 2);

    if (eyebrowText) {
      drawPill(ctx, eyebrowText.toUpperCase(), w / 2, cursorY, {
        fontSize: Math.round(18 * unit),
        bg: pillBg,
        fg: pillText,
        border: pillBorder,
        dotColor: accent,
        centered: true,
      });
      cursorY += pillH + pillGap;
    }

    ctx.fillStyle = text;
    ctx.font = `800 ${hLayout.fontSize}px ${SANS_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    hLayout.lines.forEach((line, idx) => {
      ctx.fillText(line, w / 2, cursorY + idx * hLayout.lineHeight);
    });
    cursorY += hLayout.totalHeight;

    if (subWrapped.lines.length > 0) {
      cursorY += subGap;
      ctx.fillStyle = muted;
      ctx.font = `400 ${subFont}px ${SANS_STACK}`;
      subWrapped.lines.forEach((line, idx) => {
        ctx.fillText(line, w / 2, cursorY + idx * Math.round(subFont * 1.4));
      });
      cursorY += subH;
    }

    cursorY += footerGap;
    const footerPillText = handleText ? `${domainText}  ·  ${handleText}` : domainText;
    drawPill(ctx, footerPillText, w / 2, cursorY, {
      fontSize: Math.round(19 * unit),
      bg: darkBg ? hexToRgba('#FFFFFF', 0.08) : hexToRgba('#09090B', 0.06),
      fg: text,
      border: borderColor,
      centered: true,
    });
  } else if (tpl === 'docs-changelog') {
    if (style.showGlow) {
      drawAmbientGlow(ctx, w * 0.85, h * 0.12, Math.round(460 * unit), accent, darkBg ? 0.3 : 0.16);
    }
    if (style.showGrid) {
      drawDotGrid(ctx, w, h, dotColor, Math.round(34 * unit));
    }

    // Terminal outer window frame
    const winX = Math.round(padX * 0.72);
    const winY = Math.round(padY * 0.72);
    const winW = w - winX * 2;
    const winH = h - winY * 2;
    const winR = Math.round(22 * unit);
    const headerH = Math.round(62 * unit);

    drawRoundedRect(ctx, winX, winY, winW, winH, winR);
    ctx.fillStyle = darkBg ? hexToRgba('#0F172A', 0.72) : hexToRgba('#FFFFFF', 0.88);
    ctx.fill();
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = Math.max(1.5, 2 * unit);
    ctx.stroke();

    // Header divider
    ctx.strokeStyle = borderColor;
    ctx.beginPath();
    ctx.moveTo(winX, winY + headerH);
    ctx.lineTo(winX + winW, winY + headerH);
    ctx.stroke();

    // Traffic lights
    const dotY = winY + headerH / 2;
    const dotR = Math.round(7 * unit);
    const dotColors = ['#EF4444', '#F59E0B', '#10B981'];
    dotColors.forEach((dc, idx) => {
      ctx.fillStyle = dc;
      ctx.beginPath();
      ctx.arc(winX + Math.round(32 * unit) + idx * Math.round(24 * unit), dotY, dotR, 0, Math.PI * 2);
      ctx.fill();
    });

    // Path label
    ctx.fillStyle = muted;
    ctx.font = `600 ${Math.round(18 * unit)}px ${MONO_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `${domainText} / changelog`,
      winX + Math.round(112 * unit),
      dotY + 1,
    );

    if (versionText) {
      ctx.save();
      const vFont = Math.round(17 * unit);
      ctx.font = `700 ${vFont}px ${MONO_STACK}`;
      const vw = Math.ceil(ctx.measureText(versionText).width + Math.round(28 * unit));
      const vh = Math.round(34 * unit);
      const vx = winX + winW - Math.round(24 * unit) - vw;
      const vy = dotY - vh / 2;
      drawRoundedRect(ctx, vx, vy, vw, vh, vh / 2);
      ctx.fillStyle = pillBg;
      ctx.fill();
      ctx.strokeStyle = pillBorder;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = pillText;
      ctx.textAlign = 'center';
      ctx.fillText(versionText, vx + vw / 2, dotY + 1);
      ctx.restore();
    }

    const innerX = winX + Math.round(48 * unit);
    const innerW = winW - Math.round(96 * unit);
    let cursorY = winY + headerH + Math.round(48 * unit);

    if (eyebrowText) {
      ctx.fillStyle = accent;
      ctx.font = `700 ${Math.round(20 * unit)}px ${MONO_STACK}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(`// ${eyebrowText.toUpperCase()}`, innerX, cursorY);
      cursorY += Math.round(44 * unit);
    }

    const hLayout = computeHeadlineLayout(
      headlineText,
      innerW - Math.round(28 * unit),
      Math.round((isSquare ? 72 : 66) * unit * headlineFactor),
      Math.round(30 * unit),
      3,
      1.12,
      (s, sz) => measureAt(s, sz, '800'),
    );

    // Left vertical accent bar next to headline
    drawRoundedRect(
      ctx,
      innerX,
      cursorY + Math.round(6 * unit),
      Math.round(7 * unit),
      Math.max(Math.round(52 * unit), hLayout.totalHeight - Math.round(12 * unit)),
      Math.round(4 * unit),
    );
    ctx.fillStyle = accent;
    ctx.fill();

    ctx.fillStyle = text;
    ctx.font = `800 ${hLayout.fontSize}px ${SANS_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    hLayout.lines.forEach((line, idx) => {
      ctx.fillText(line, innerX + Math.round(28 * unit), cursorY + idx * hLayout.lineHeight);
    });
    cursorY += hLayout.totalHeight + Math.round(28 * unit);

    const subFont = Math.round(23 * unit);
    const subWrapped = wrapTextLines(
      subtitleText,
      innerW,
      2,
      (s) => measureAt(s, subFont, '400'),
    );
    if (subWrapped.lines.length > 0) {
      ctx.fillStyle = muted;
      ctx.font = `400 ${subFont}px ${SANS_STACK}`;
      subWrapped.lines.forEach((line, idx) => {
        ctx.fillText(line, innerX, cursorY + idx * Math.round(subFont * 1.44));
      });
    }

    // Bottom status bar inside terminal
    const statusY = winY + winH - Math.round(58 * unit);
    ctx.fillStyle = muted;
    ctx.font = `600 ${Math.round(17 * unit)}px ${MONO_STACK}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(`$ ship --release ${versionText || 'latest'}`, innerX, statusY + Math.round(16 * unit));

    ctx.fillStyle = accent;
    ctx.textAlign = 'right';
    ctx.fillText(domainText, winX + winW - Math.round(48 * unit), statusY + Math.round(16 * unit));
  } else if (tpl === 'quote-editorial') {
    if (style.showGlow) {
      drawAmbientGlow(ctx, w * 0.14, h * 0.2, Math.round(440 * unit), accent, darkBg ? 0.26 : 0.14);
    }
    if (style.showGrid) {
      drawDotGrid(ctx, w, h, dotColor, Math.round(48 * unit));
    }
    if (style.showBorder) {
      drawInnerFrame(ctx, w, h, borderColor, unit);
    }

    // Oversized decorative opening quote mark
    ctx.save();
    ctx.fillStyle = hexToRgba(accent, darkBg ? 0.38 : 0.22);
    ctx.font = `800 ${Math.round((isSquare ? 210 : 190) * unit)}px Georgia, "Times New Roman", serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('“', padX - Math.round(10 * unit), padY - Math.round(36 * unit));
    ctx.restore();

    const contentWidth = w - padX * 2;
    const hLayout = computeHeadlineLayout(
      headlineText,
      contentWidth,
      Math.round((isSquare ? 68 : 62) * unit * headlineFactor),
      Math.round(30 * unit),
      4,
      1.18,
      (s, sz) => measureAt(s, sz, '700'),
    );

    const quoteTop = padY + Math.round(92 * unit);
    ctx.fillStyle = text;
    ctx.font = `700 ${hLayout.fontSize}px ${SANS_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    hLayout.lines.forEach((line, idx) => {
      ctx.fillText(line, padX, quoteTop + idx * hLayout.lineHeight);
    });

    const barY = quoteTop + hLayout.totalHeight + Math.round(32 * unit);
    drawRoundedRect(ctx, padX, barY, Math.round(72 * unit), Math.round(5 * unit), Math.round(3 * unit));
    ctx.fillStyle = accent;
    ctx.fill();

    // Footer author avatar monogram + handle
    const footerY = h - padY - Math.round(56 * unit);
    const avSize = Math.round(56 * unit);
    const avGrad = ctx.createLinearGradient(padX, footerY, padX + avSize, footerY + avSize);
    avGrad.addColorStop(0, accent);
    avGrad.addColorStop(1, accent2);
    ctx.beginPath();
    ctx.arc(padX + avSize / 2, footerY + avSize / 2, avSize / 2, 0, Math.PI * 2);
    ctx.fillStyle = avGrad;
    ctx.fill();

    ctx.fillStyle = isDarkColor(accent) ? '#FFFFFF' : '#09090B';
    ctx.font = `800 ${Math.round(22 * unit)}px ${SANS_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(extractMonogram(authorText || domainText), padX + avSize / 2, footerY + avSize / 2 + 1);

    ctx.textAlign = 'left';
    ctx.fillStyle = text;
    ctx.font = `700 ${Math.round(24 * unit)}px ${SANS_STACK}`;
    ctx.fillText(authorText || domainText, padX + avSize + Math.round(20 * unit), footerY + avSize * 0.34);

    if (handleText || eyebrowText) {
      ctx.fillStyle = muted;
      ctx.font = `500 ${Math.round(19 * unit)}px ${SANS_STACK}`;
      ctx.fillText(
        [handleText, eyebrowText].filter(Boolean).join(' · '),
        padX + avSize + Math.round(20 * unit),
        footerY + avSize * 0.74,
      );
    }

    ctx.fillStyle = muted;
    ctx.font = `600 ${Math.round(20 * unit)}px ${MONO_STACK}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(domainText, w - padX, footerY + avSize / 2);
  } else {
    // 'saas-split' — Bold SaaS Split
    if (style.showGlow) {
      drawAmbientGlow(ctx, w * 0.86, h * 0.28, Math.round(520 * unit), accent, darkBg ? 0.44 : 0.22);
      drawAmbientGlow(ctx, w * 0.14, h * 0.92, Math.round(380 * unit), accent2, darkBg ? 0.22 : 0.12);
    }
    if (style.showGrid) {
      drawDotGrid(ctx, w, h, dotColor, Math.round(38 * unit));
    }
    if (style.showBorder) {
      drawInnerFrame(ctx, w, h, borderColor, unit);
    }

    const leftWidth = isSquare ? w - padX * 2 : Math.round((w - padX * 2) * 0.67);
    let cursorY = padY + Math.round(10 * unit);

    if (eyebrowText) {
      const pill = drawPill(ctx, eyebrowText.toUpperCase(), padX, cursorY, {
        fontSize: Math.round(18 * unit),
        bg: pillBg,
        fg: pillText,
        border: pillBorder,
        dotColor: accent,
      });
      cursorY += pill.height + Math.round(30 * unit);
    }

    const hLayout = computeHeadlineLayout(
      headlineText,
      leftWidth,
      Math.round((isSquare ? 78 : 68) * unit * headlineFactor),
      Math.round(32 * unit),
      isSquare ? 4 : 3,
      1.08,
      (s, sz) => measureAt(s, sz, '800'),
    );

    ctx.fillStyle = text;
    ctx.font = `800 ${hLayout.fontSize}px ${SANS_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    hLayout.lines.forEach((line, idx) => {
      ctx.fillText(line, padX, cursorY + idx * hLayout.lineHeight);
    });
    cursorY += hLayout.totalHeight + Math.round(24 * unit);

    const subFont = Math.round(24 * unit);
    const subWrapped = wrapTextLines(
      subtitleText,
      leftWidth * 0.96,
      3,
      (s) => measureAt(s, subFont, '400'),
    );
    if (subWrapped.lines.length > 0) {
      ctx.fillStyle = muted;
      ctx.font = `400 ${subFont}px ${SANS_STACK}`;
      subWrapped.lines.forEach((line, idx) => {
        ctx.fillText(line, padX, cursorY + idx * Math.round(subFont * 1.42));
      });
    }

    // Decorative stacked SaaS UI card on the right (wide canvases)
    if (!isSquare) {
      const cardX = padX + leftWidth + Math.round(38 * unit);
      const cardW = w - padX - cardX;
      const cardH = Math.round(340 * unit);
      const cardY = Math.round((h - cardH) / 2);

      // Back tilted ghost card
      ctx.save();
      ctx.translate(cardX + cardW / 2, cardY + cardH / 2);
      ctx.rotate(0.085);
      drawRoundedRect(ctx, -cardW / 2, -cardH / 2, cardW, cardH, Math.round(24 * unit));
      ctx.fillStyle = hexToRgba(accent, darkBg ? 0.16 : 0.12);
      ctx.fill();
      ctx.strokeStyle = hexToRgba(accent, darkBg ? 0.4 : 0.25);
      ctx.lineWidth = Math.max(1.5, 2 * unit);
      ctx.stroke();
      ctx.restore();

      // Front glass card
      ctx.save();
      ctx.translate(cardX + cardW / 2, cardY + cardH / 2);
      ctx.rotate(-0.035);
      drawRoundedRect(ctx, -cardW / 2, -cardH / 2, cardW, cardH, Math.round(24 * unit));
      ctx.fillStyle = darkBg ? hexToRgba('#18181B', 0.86) : hexToRgba('#FFFFFF', 0.92);
      ctx.fill();
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = Math.max(1.5, 2 * unit);
      ctx.stroke();

      const gx = -cardW / 2 + Math.round(26 * unit);
      const gy = -cardH / 2 + Math.round(28 * unit);
      const gw = cardW - Math.round(52 * unit);

      // Top accent chip
      const chipGrad = ctx.createLinearGradient(gx, gy, gx + Math.round(48 * unit), gy + Math.round(48 * unit));
      chipGrad.addColorStop(0, accent);
      chipGrad.addColorStop(1, accent2);
      drawRoundedRect(ctx, gx, gy, Math.round(48 * unit), Math.round(48 * unit), Math.round(14 * unit));
      ctx.fillStyle = chipGrad;
      ctx.fill();

      // Placeholder title bars
      drawRoundedRect(ctx, gx + Math.round(64 * unit), gy + Math.round(8 * unit), gw - Math.round(70 * unit), Math.round(13 * unit), Math.round(6 * unit));
      ctx.fillStyle = darkBg ? hexToRgba('#FFFFFF', 0.72) : hexToRgba('#0F172A', 0.75);
      ctx.fill();
      drawRoundedRect(ctx, gx + Math.round(64 * unit), gy + Math.round(30 * unit), (gw - Math.round(70 * unit)) * 0.62, Math.round(10 * unit), Math.round(5 * unit));
      ctx.fillStyle = hexToRgba(muted, 0.55);
      ctx.fill();

      // Mini sparkline bars
      const chartTop = gy + Math.round(92 * unit);
      const barCount = 7;
      const barHeights = [0.36, 0.52, 0.44, 0.72, 0.64, 0.88, 1];
      const gap = Math.round(10 * unit);
      const bw = Math.floor((gw - gap * (barCount - 1)) / barCount);
      const maxBarH = Math.round(118 * unit);
      barHeights.forEach((ratio, i) => {
        const bh = Math.round(maxBarH * ratio);
        const bx = gx + i * (bw + gap);
        const by = chartTop + (maxBarH - bh);
        drawRoundedRect(ctx, bx, by, bw, bh, Math.round(7 * unit));
        ctx.fillStyle = i >= 5 ? accent : hexToRgba(accent, darkBg ? 0.34 : 0.25);
        ctx.fill();
      });

      // Bottom dimension pill inside mini card
      const dimY = cardH / 2 - Math.round(66 * unit);
      drawRoundedRect(ctx, gx, dimY, gw, Math.round(38 * unit), Math.round(10 * unit));
      ctx.fillStyle = pillBg;
      ctx.fill();
      ctx.fillStyle = pillText;
      ctx.font = `700 ${Math.round(16 * unit)}px ${MONO_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${w} × ${h} px`, 0, dimY + Math.round(19 * unit));
      ctx.restore();
    }

    // Bottom brand footer
    const footerY = h - padY - Math.round(44 * unit);
    drawBrandMark(
      ctx,
      padX,
      footerY,
      Math.round(44 * unit),
      accent,
      accent2,
      domainText,
      text,
      muted,
      handleText || undefined,
    );
  }

  ctx.restore();
}

function drawSafeZoneOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  zone: SafeZoneId,
  badgeLabel: string,
): void {
  if (zone === 'none') return;
  const rect = computeSafeZoneRect(w, h, zone);
  const unit = Math.min(w / 1200, h / 630);

  ctx.save();
  // Shaded crop strips outside platform frame
  ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
  if (rect.y > 0) {
    ctx.fillRect(0, 0, w, rect.y);
    ctx.fillRect(0, rect.y + rect.height, w, h - (rect.y + rect.height));
  }
  if (rect.x > 0) {
    ctx.fillRect(0, rect.y, rect.x, rect.height);
    ctx.fillRect(rect.x + rect.width, rect.y, w - (rect.x + rect.width), rect.height);
  }

  // Outer crop boundary
  if (rect.isCropped) {
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = Math.max(3, 4 * unit);
    ctx.setLineDash([Math.round(14 * unit), Math.round(10 * unit)]);
    ctx.strokeRect(rect.x + 2, rect.y + 2, rect.width - 4, rect.height - 4);
  }

  // Inner safe text rectangle
  ctx.strokeStyle = '#22D3EE';
  ctx.lineWidth = Math.max(2.5, 3 * unit);
  ctx.setLineDash([Math.round(10 * unit), Math.round(8 * unit)]);
  ctx.strokeRect(
    rect.x + rect.insetX,
    rect.y + rect.insetY,
    rect.width - rect.insetX * 2,
    rect.height - rect.insetY * 2,
  );
  ctx.setLineDash([]);

  // Small pill label at top of safe box
  const label = `${badgeLabel} · ${rect.width}×${rect.height}`;
  ctx.font = `700 ${Math.round(18 * unit)}px ${MONO_STACK}`;
  const lw = Math.ceil(ctx.measureText(label).width + Math.round(24 * unit));
  const lh = Math.round(32 * unit);
  const lx = rect.x + rect.insetX + Math.round(10 * unit);
  const ly = rect.y + rect.insetY + Math.round(10 * unit);
  drawRoundedRect(ctx, lx, ly, lw, lh, lh / 2);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.fill();
  ctx.strokeStyle = '#22D3EE';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#E0F2FE';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, lx + Math.round(12 * unit), ly + lh / 2 + 1);
  ctx.restore();
}

export default function App({ ui, common }: AppProps) {
  const [content, setContent] = useState<CardContent>(() => createInitialContent(ui));
  const [style, setStyle] = useState<CardStyle>(DEFAULT_CARD_STYLE);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('png');
  const [exportQuality, setExportQuality] = useState<number>(DEFAULT_EXPORT_QUALITY);
  const [bgAsset, setBgAsset] = useState<BgAsset | null>(null);
  const [photoError, setPhotoError] = useState<string>('');
  const [copyPngState, setCopyPngState] = useState<'idle' | 'copied' | 'unsupported'>('idle');
  const [artifact, setArtifact] = useState<ExportArtifact | null>(null);
  const [isEncoding, setIsEncoding] = useState<boolean>(false);

  const exportCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const feedXCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const feedLiCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const feedDcCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeObjectUrlRef = useRef<string | null>(null);

  const sizePreset = useMemo(() => getCardSize(style.sizeId), [style.sizeId]);
  const templatePreset = useMemo(() => getCardTemplate(style.templateId), [style.templateId]);
  const palettePreset = useMemo(() => getCardPalette(style.paletteId), [style.paletteId]);
  const safeZoneRect = useMemo(
    () => computeSafeZoneRect(sizePreset.width, sizePreset.height, style.safeZone),
    [sizePreset.width, sizePreset.height, style.safeZone],
  );
  const contrast = useMemo(
    () => evaluateContrast(style.textColor, style.bgColor),
    [style.textColor, style.bgColor],
  );
  const copyStats = useMemo(
    () => analyzeCardCopy(content.headline, content.subtitle),
    [content.headline, content.subtitle],
  );

  const displayDomain = sanitizeDomain(content.domain, ui.defaultDomain);

  const metaTags = useMemo(
    () =>
      buildSocialMetaTags({
        title: content.headline || ui.defaultHeadline,
        description: content.subtitle || ui.defaultSubtitle,
        pageUrl: content.pageUrl,
        imageUrl: content.imageUrl,
        siteName: displayDomain,
        twitterHandle: content.handle,
        width: sizePreset.width,
        height: sizePreset.height,
        imageAlt: content.headline || ui.defaultHeadline,
      }),
    [
      content.headline,
      content.subtitle,
      content.pageUrl,
      content.imageUrl,
      content.handle,
      displayDomain,
      sizePreset.width,
      sizePreset.height,
      ui.defaultHeadline,
      ui.defaultSubtitle,
    ],
  );

  // Clean up ImageBitmap and Blob URLs on unmount
  useEffect(() => {
    return () => {
      if (activeObjectUrlRef.current) {
        URL.revokeObjectURL(activeObjectUrlRef.current);
      }
      bgAsset?.bitmap?.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const syncFeedThumb = useCallback(
    (target: HTMLCanvasElement | null, source: HTMLCanvasElement, dstW: number, dstH: number) => {
      if (!target) return;
      if (target.width !== dstW) target.width = dstW;
      if (target.height !== dstH) target.height = dstH;
      const tCtx = target.getContext('2d');
      if (!tCtx) return;
      tCtx.clearRect(0, 0, dstW, dstH);
      const crop = computeCoverDrawRect(source.width, source.height, dstW, dstH);
      tCtx.drawImage(source, crop.sx, crop.sy, crop.sw, crop.sh, crop.dx, crop.dy, crop.dw, crop.dh);
    },
    [],
  );

  // Draw crisp export canvas, preview canvas with safe-zone overlay, and feed previews
  useEffect(() => {
    const exportCanvas = exportCanvasRef.current;
    const previewCanvas = previewCanvasRef.current;
    if (!exportCanvas || !previewCanvas) return;

    renderCardScene(exportCanvas, content, style, palettePreset, bgAsset);

    if (previewCanvas.width !== exportCanvas.width) previewCanvas.width = exportCanvas.width;
    if (previewCanvas.height !== exportCanvas.height) previewCanvas.height = exportCanvas.height;
    const pCtx = previewCanvas.getContext('2d');
    if (pCtx) {
      pCtx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
      pCtx.drawImage(exportCanvas, 0, 0);
      drawSafeZoneOverlay(pCtx, previewCanvas.width, previewCanvas.height, style.safeZone, ui.safeZoneBadge);
    }

    // Update crisp mini feed previews (X 16:9, LinkedIn 1.91:1, Discord 16:9)
    syncFeedThumb(feedXCanvasRef.current, exportCanvas, 640, 360);
    syncFeedThumb(feedLiCanvasRef.current, exportCanvas, 640, 335);
    syncFeedThumb(feedDcCanvasRef.current, exportCanvas, 640, 360);

    // Debounced blob encode for live file-size estimate and instant download
    setIsEncoding(true);
    let cancelled = false;
    const timer = window.setTimeout(() => {
      const mime = getCanvasMimeType(exportFormat);
      const qualityArg = exportFormat === 'png' ? undefined : exportQuality / 100;
      exportCanvas.toBlob(
        (blob) => {
          if (cancelled || !blob) {
            setIsEncoding(false);
            return;
          }
          const nextUrl = URL.createObjectURL(blob);
          const prevUrl = activeObjectUrlRef.current;
          activeObjectUrlRef.current = nextUrl;
          if (prevUrl) {
            window.setTimeout(() => URL.revokeObjectURL(prevUrl), 15000);
          }
          setArtifact({
            url: nextUrl,
            bytes: blob.size,
            filename: buildExportFilename(content.headline, style.sizeId, exportFormat),
            blob,
          });
          setIsEncoding(false);
        },
        mime,
        qualityArg,
      );
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [content, style, palettePreset, bgAsset, exportFormat, exportQuality, syncFeedThumb, ui.safeZoneBadge]);

  useEffect(() => {
    if (copyPngState !== 'copied') return;
    const id = window.setTimeout(() => setCopyPngState('idle'), 2200);
    return () => window.clearTimeout(id);
  }, [copyPngState]);

  const handlePaletteSelect = (paletteId: PaletteId) => {
    const pal = getCardPalette(paletteId);
    setStyle((prev) => ({
      ...prev,
      paletteId,
      bgColor: pal.bg,
      textColor: pal.text,
      accentColor: pal.accent,
    }));
  };

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setPhotoError('');
    const metaCheck = validateBackgroundFileMeta({ type: file.type, size: file.size });
    if (!metaCheck.ok) {
      setPhotoError(metaCheck.code === 'type' ? ui.errorPhotoType : ui.errorPhotoSize);
      return;
    }

    try {
      const bitmap = await createImageBitmap(file);
      const dimCheck = validateImageDimensions(bitmap.width, bitmap.height);
      if (!dimCheck.ok) {
        bitmap.close();
        setPhotoError(dimCheck.code === 'pixels' ? ui.errorPhotoPixels : ui.errorPhotoDimensions);
        return;
      }
      setBgAsset((prev) => {
        prev?.bitmap?.close();
        return {
          source: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          name: file.name,
          bitmap,
        };
      });
      setStyle((prev) => ({ ...prev, templateId: 'blog-photo' }));
    } catch {
      setPhotoError(ui.errorPhotoDecode);
    }
  };

  const handleRemovePhoto = () => {
    setBgAsset((prev) => {
      prev?.bitmap?.close();
      return null;
    });
    setPhotoError('');
  };

  const handleCopyPng = async () => {
    const exportCanvas = exportCanvasRef.current;
    if (!exportCanvas) return;
    if (
      typeof navigator === 'undefined' ||
      !navigator.clipboard ||
      typeof navigator.clipboard.write !== 'function' ||
      typeof ClipboardItem === 'undefined'
    ) {
      setCopyPngState('unsupported');
      return;
    }

    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        exportCanvas.toBlob((b) => resolve(b), 'image/png'),
      );
      if (!blob) {
        setCopyPngState('unsupported');
        return;
      }
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setCopyPngState('copied');
    } catch {
      setCopyPngState('unsupported');
    }
  };

  const handleReset = () => {
    setContent(createInitialContent(ui));
    setStyle(DEFAULT_CARD_STYLE);
    setExportFormat('png');
    setExportQuality(DEFAULT_EXPORT_QUALITY);
    setCopyPngState('idle');
    setPhotoError('');
    handleRemovePhoto();
  };

  const contrastLevelLabel =
    contrast.level === 'AAA'
      ? ui.contrastAAA
      : contrast.level === 'AA'
        ? ui.contrastAA
        : contrast.level === 'AA-large'
          ? ui.contrastAALarge
          : ui.contrastFail;

  const safeZoneLabels: Record<SafeZoneId, string> = {
    none: ui.safeZoneNone,
    twitter: ui.safeZoneTwitter,
    linkedin: ui.safeZoneLinkedin,
    discord: ui.safeZoneDiscord,
  };

  return (
    <div className="split">
      {/* Left column: Controls */}
      <div className="stack">
        <section className="panel stack">
          <div className="row" style={{ alignItems: 'center', gap: 8 }}>
            <IconTypography size={18} aria-hidden />
            <h2 style={{ margin: 0 }}>{ui.contentHeading}</h2>
          </div>

          <label>
            {ui.eyebrowLabel}
            <input
              type="text"
              value={content.eyebrow}
              placeholder={ui.eyebrowPlaceholder}
              maxLength={48}
              onChange={(e) => setContent((prev) => ({ ...prev, eyebrow: e.target.value }))}
            />
          </label>

          <label>
            <span className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span>{style.templateId === 'quote-editorial' ? ui.quoteLabel : ui.headlineLabel}</span>
              <span className="meta" dir="ltr">
                {`${copyStats.titleLength} / ${TITLE_WARN_CHARS} ${ui.charCountUnit}`}
              </span>
            </span>
            <textarea
              rows={3}
              value={content.headline}
              placeholder={ui.headlinePlaceholder}
              maxLength={140}
              onChange={(e) => setContent((prev) => ({ ...prev, headline: e.target.value }))}
            />
          </label>

          <p
            className="meta"
            role={copyStats.titleTruncated ? 'alert' : undefined}
            style={{ display: 'flex', alignItems: 'center', gap: 6, margin: 0 }}
          >
            {copyStats.titleTruncated ? (
              <IconAlertTriangle size={16} aria-hidden />
            ) : (
              <IconInfoCircle size={16} aria-hidden />
            )}
            <span>
              {copyStats.titleStatus === 'empty'
                ? ui.headlineEmpty
                : copyStats.titleTruncated
                  ? ui.headlineWarning
                  : ui.headlineOptimal}
            </span>
          </p>

          <label>
            <span className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span>{ui.subtitleLabel}</span>
              <span className="meta" dir="ltr">
                {`${copyStats.subtitleLength} / ${SUBTITLE_WARN_CHARS} ${ui.charCountUnit}`}
              </span>
            </span>
            <textarea
              rows={2}
              value={content.subtitle}
              placeholder={ui.subtitlePlaceholder}
              maxLength={240}
              onChange={(e) => setContent((prev) => ({ ...prev, subtitle: e.target.value }))}
            />
          </label>
          {copyStats.subtitleTruncated && (
            <p className="meta" role="alert" style={{ display: 'flex', alignItems: 'center', gap: 6, margin: 0 }}>
              <IconAlertTriangle size={16} aria-hidden />
              <span>{ui.subtitleWarning}</span>
            </p>
          )}

          <div className="pair">
            <label>
              {ui.domainLabel}
              <input
                type="text"
                dir="ltr"
                value={content.domain}
                placeholder={ui.domainPlaceholder}
                maxLength={80}
                onChange={(e) => setContent((prev) => ({ ...prev, domain: e.target.value }))}
              />
            </label>
            <label>
              {ui.handleLabel}
              <input
                type="text"
                dir="ltr"
                value={content.handle}
                placeholder={ui.handlePlaceholder}
                maxLength={40}
                onChange={(e) => setContent((prev) => ({ ...prev, handle: e.target.value }))}
              />
            </label>
          </div>

          {(templatePreset.supportsAuthor || templatePreset.supportsVersion) && (
            <div className="pair">
              {templatePreset.supportsAuthor && (
                <label>
                  {ui.authorLabel}
                  <input
                    type="text"
                    value={content.author}
                    placeholder={ui.authorPlaceholder}
                    maxLength={60}
                    onChange={(e) => setContent((prev) => ({ ...prev, author: e.target.value }))}
                  />
                </label>
              )}
              {templatePreset.supportsVersion && (
                <label>
                  {ui.versionLabel}
                  <input
                    type="text"
                    dir="ltr"
                    value={content.version}
                    placeholder={ui.versionPlaceholder}
                    maxLength={24}
                    onChange={(e) => setContent((prev) => ({ ...prev, version: e.target.value }))}
                  />
                </label>
              )}
            </div>
          )}
        </section>

        <section className="panel stack">
          <div className="row" style={{ alignItems: 'center', gap: 8 }}>
            <IconAdjustments size={18} aria-hidden />
            <h2 style={{ margin: 0 }}>{ui.designHeading}</h2>
          </div>

          <label>
            {ui.sizeLabel}
            <select
              value={style.sizeId}
              onChange={(e) => setStyle((prev) => ({ ...prev, sizeId: e.target.value as CardSizeId }))}
            >
              {CARD_SIZES.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {ui[preset.labelKey]}
                </option>
              ))}
            </select>
          </label>

          <label>
            {ui.templateLabel}
            <select
              value={style.templateId}
              onChange={(e) =>
                setStyle((prev) => ({ ...prev, templateId: e.target.value as CardTemplateId }))
              }
            >
              {CARD_TEMPLATES.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {ui[tpl.labelKey]}
                </option>
              ))}
            </select>
          </label>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
              gap: 8,
            }}
          >
            {CARD_TEMPLATES.map((tpl) => {
              const active = tpl.id === style.templateId;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  aria-pressed={active}
                  style={{ fontSize: '0.82rem', padding: '8px 10px', justifyContent: 'center' }}
                  onClick={() => setStyle((prev) => ({ ...prev, templateId: tpl.id }))}
                >
                  {ui[tpl.labelKey]}
                </button>
              );
            })}
          </div>
        </section>

        <section className="panel stack">
          <div className="row" style={{ alignItems: 'center', gap: 8 }}>
            <IconPalette size={18} aria-hidden />
            <h2 style={{ margin: 0 }}>{ui.paletteHeading}</h2>
          </div>

          <div
            role="group"
            aria-label={ui.paletteLabel}
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(126px, 1fr))',
              gap: 8,
            }}
          >
            {CARD_PALETTES.map((pal) => {
              const active = pal.id === style.paletteId;
              return (
                <button
                  key={pal.id}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  aria-pressed={active}
                  style={{
                    fontSize: '0.82rem',
                    padding: '7px 10px',
                    justifyContent: 'flex-start',
                    gap: 8,
                  }}
                  onClick={() => handlePaletteSelect(pal.id)}
                >
                  <span
                    aria-hidden
                    style={{
                      display: 'inline-flex',
                      width: 18,
                      height: 18,
                      borderRadius: 999,
                      overflow: 'hidden',
                      border: '1px solid rgba(148,163,184,0.5)',
                      flexShrink: 0,
                    }}
                  >
                    <span style={{ flex: 1, backgroundColor: pal.bg }} />
                    <span style={{ flex: 1, backgroundColor: pal.accent }} />
                  </span>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {ui[pal.labelKey]}
                  </span>
                </button>
              );
            })}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(96px, 1fr))',
              gap: 10,
            }}
          >
            <label>
              {ui.bgColorLabel}
              <div className="row" style={{ gap: 6, alignItems: 'center' }}>
                <input
                  type="color"
                  aria-label={ui.bgColorLabel}
                  value={normalizeHexColor(style.bgColor, palettePreset.bg)}
                  onChange={(e) => setStyle((prev) => ({ ...prev, bgColor: e.target.value }))}
                />
                <code className="output" dir="ltr" style={{ fontSize: '0.78rem', padding: '4px 6px' }}>
                  {normalizeHexColor(style.bgColor, palettePreset.bg)}
                </code>
              </div>
            </label>
            <label>
              {ui.textColorLabel}
              <div className="row" style={{ gap: 6, alignItems: 'center' }}>
                <input
                  type="color"
                  aria-label={ui.textColorLabel}
                  value={normalizeHexColor(style.textColor, palettePreset.text)}
                  onChange={(e) => setStyle((prev) => ({ ...prev, textColor: e.target.value }))}
                />
                <code className="output" dir="ltr" style={{ fontSize: '0.78rem', padding: '4px 6px' }}>
                  {normalizeHexColor(style.textColor, palettePreset.text)}
                </code>
              </div>
            </label>
            <label>
              {ui.accentColorLabel}
              <div className="row" style={{ gap: 6, alignItems: 'center' }}>
                <input
                  type="color"
                  aria-label={ui.accentColorLabel}
                  value={normalizeHexColor(style.accentColor, palettePreset.accent)}
                  onChange={(e) => setStyle((prev) => ({ ...prev, accentColor: e.target.value }))}
                />
                <code className="output" dir="ltr" style={{ fontSize: '0.78rem', padding: '4px 6px' }}>
                  {normalizeHexColor(style.accentColor, palettePreset.accent)}
                </code>
              </div>
            </label>
          </div>

          <div
            className="stat"
            style={{
              display: 'flex',
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <IconContrast size={16} aria-hidden />
              {ui.contrastLabel}
            </span>
            <strong dir="ltr" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {`${contrast.ratio.toFixed(2)}:1`}
              <span>{`· ${contrastLevelLabel}`}</span>
            </strong>
          </div>
          <p className="meta" style={{ margin: 0 }}>
            {ui.contrastTip}
          </p>

          <Range
            label={ui.headlineScaleLabel}
            min={MIN_HEADLINE_SCALE}
            max={MAX_HEADLINE_SCALE}
            step={5}
            value={style.headlineScale}
            unit={ui.percentUnit}
            onChange={(headlineScale) => setStyle((prev) => ({ ...prev, headlineScale }))}
          />

          <Range
            label={ui.paddingScaleLabel}
            min={MIN_PADDING_SCALE}
            max={MAX_PADDING_SCALE}
            step={5}
            value={style.paddingScale}
            unit={ui.percentUnit}
            onChange={(paddingScale) => setStyle((prev) => ({ ...prev, paddingScale }))}
          />

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn"
              aria-pressed={style.showGrid}
              onClick={() => setStyle((prev) => ({ ...prev, showGrid: !prev.showGrid }))}
            >
              {ui.showGridLabel}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={style.showGlow}
              onClick={() => setStyle((prev) => ({ ...prev, showGlow: !prev.showGlow }))}
            >
              {ui.showGlowLabel}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={style.showBorder}
              onClick={() => setStyle((prev) => ({ ...prev, showBorder: !prev.showBorder }))}
            >
              {ui.showBorderLabel}
            </button>
          </div>
        </section>

        <section className="panel stack">
          <div className="row" style={{ alignItems: 'center', gap: 8 }}>
            <IconPhoto size={18} aria-hidden />
            <h2 style={{ margin: 0 }}>{ui.bgPhotoHeading}</h2>
          </div>
          <p className="meta" style={{ margin: 0 }}>
            {ui.bgPhotoHint}
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            style={{ display: 'none' }}
            onChange={handlePhotoUpload}
          />
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn"
              onClick={() => fileInputRef.current?.click()}
            >
              <IconPhotoUp size={17} aria-hidden />
              {bgAsset ? ui.replacePhotoBtn : ui.uploadPhotoBtn}
            </button>
            {bgAsset && (
              <button type="button" className="btn" onClick={handleRemovePhoto}>
                <IconTrash size={17} aria-hidden />
                {ui.removePhotoBtn}
              </button>
            )}
          </div>
          {bgAsset && (
            <p className="meta" style={{ margin: 0 }} dir="ltr">
              {`${ui.photoLoadedLabel}: ${bgAsset.name} (${bgAsset.width}×${bgAsset.height})`}
            </p>
          )}
          {photoError && <p role="alert" style={{ margin: 0 }}>{photoError}</p>}

          {style.templateId === 'blog-photo' && (
            <Range
              label={ui.scrimLabel}
              min={MIN_SCRIM_OPACITY}
              max={MAX_SCRIM_OPACITY}
              step={1}
              value={style.scrimOpacity}
              unit={ui.percentUnit}
              onChange={(scrimOpacity) => setStyle((prev) => ({ ...prev, scrimOpacity }))}
            />
          )}
        </section>
      </div>

      {/* Right column: Studio preview, export, real feed mockups & meta tags */}
      <div className="stack">
        <section className="panel stack" aria-live="polite">
          <div
            className="row"
            style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}
          >
            <div className="row" style={{ alignItems: 'center', gap: 8 }}>
              <IconEye size={18} aria-hidden />
              <h2 style={{ margin: 0 }}>{ui.previewHeading}</h2>
            </div>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRefresh size={16} aria-hidden />
              {ui.resetBtn}
            </button>
          </div>

          {/* Safe-zone toggle strip */}
          <div className="actions" role="group" aria-label={ui.safeZoneLabel} style={{ flexWrap: 'wrap' }}>
            {(['none', 'twitter', 'linkedin', 'discord'] as const).map((zone) => (
              <button
                key={zone}
                type="button"
                className={style.safeZone === zone ? 'btn primary' : 'btn'}
                aria-pressed={style.safeZone === zone}
                style={{ fontSize: '0.82rem', padding: '6px 10px' }}
                onClick={() => setStyle((prev) => ({ ...prev, safeZone: zone }))}
              >
                {safeZoneLabels[zone]}
              </button>
            ))}
          </div>

          {/* Hidden clean export canvas (never receives overlays) */}
          <canvas ref={exportCanvasRef} style={{ display: 'none' }} aria-hidden />

          {/* Live visible preview canvas */}
          <div
            style={{
              width: '100%',
              borderRadius: 12,
              overflow: 'hidden',
              border: '1px solid rgba(148, 163, 184, 0.35)',
              backgroundColor: 'rgba(15, 23, 42, 0.08)',
            }}
          >
            <canvas
              ref={previewCanvasRef}
              width={sizePreset.width}
              height={sizePreset.height}
              role="img"
              aria-label={ui.canvasAriaLabel}
              style={{ display: 'block', width: '100%', height: 'auto' }}
            />
          </div>

          {style.safeZone !== 'none' && (
            <p className="meta" style={{ margin: 0 }}>
              {safeZoneRect.isCropped ? ui.safeZoneLegendCrop : ui.safeZoneLegendClean}
            </p>
          )}

          <div className="pair">
            <div className="stat">
              <span>{ui.statDimensions}</span>
              <strong dir="ltr">{`${sizePreset.width} × ${sizePreset.height} px`}</strong>
            </div>
            <div className="stat">
              <span>{ui.statRatio}</span>
              <strong dir="ltr">{sizePreset.aspectLabel}</strong>
            </div>
            <div className="stat">
              <span>{ui.statFileSize}</span>
              <strong dir="ltr">
                {isEncoding || !artifact ? ui.encodingLabel : formatByteSize(artifact.bytes)}
              </strong>
            </div>
            <div className="stat">
              <span>{ui.statCropTrim}</span>
              <strong dir="ltr">{`${safeZoneRect.cropX} / ${safeZoneRect.cropY} px`}</strong>
            </div>
          </div>

          <div className="pair">
            <label>
              {ui.exportFormatLabel}
              <select
                value={exportFormat}
                onChange={(e) => setExportFormat(e.target.value as ExportFormat)}
              >
                <option value="png">{ui.formatPng}</option>
                <option value="jpeg">{ui.formatJpeg}</option>
                <option value="webp">{ui.formatWebp}</option>
              </select>
            </label>
            {exportFormat !== 'png' && (
              <Range
                label={ui.qualityLabel}
                min={MIN_LOSSY_QUALITY}
                max={MAX_LOSSY_QUALITY}
                step={1}
                value={exportQuality}
                unit={ui.percentUnit}
                onChange={setExportQuality}
              />
            )}
          </div>

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            {artifact ? (
              <a
                href={artifact.url}
                download={artifact.filename}
                className="btn primary"
              >
                <IconDownload size={18} aria-hidden />
                {`${ui.downloadBtn} .${exportFormat}`}
              </a>
            ) : (
              <button type="button" className="btn primary" disabled>
                <IconDownload size={18} aria-hidden />
                {ui.encodingLabel}
              </button>
            )}
            <button type="button" className="btn" onClick={handleCopyPng}>
              {copyPngState === 'copied' ? (
                <IconCheck size={17} aria-hidden />
              ) : (
                <IconCopy size={17} aria-hidden />
              )}
              {copyPngState === 'copied' ? ui.copiedPngBtn : ui.copyPngBtn}
            </button>
          </div>
          {copyPngState === 'unsupported' && (
            <p className="meta" role="alert" style={{ margin: 0 }}>
              {ui.copyPngUnsupported}
            </p>
          )}
        </section>

        {/* Real Feed Preview Strip */}
        <section className="panel stack">
          <div className="stack" style={{ gap: 4 }}>
            <h2 style={{ margin: 0 }}>{ui.feedPreviewHeading}</h2>
            <p className="meta" style={{ margin: 0 }}>
              {ui.feedPreviewHint}
            </p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: 12,
            }}
          >
            {/* X / Twitter Feed Mock */}
            <div
              style={{
                borderRadius: 12,
                border: '1px solid rgba(148,163,184,0.35)',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div
                style={{
                  padding: '6px 10px',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  borderBottom: '1px solid rgba(148,163,184,0.2)',
                  display: 'flex',
                  justifyContent: 'space-between',
                }}
              >
                <span>{ui.feedXLabel}</span>
                <span className="meta" dir="ltr">16:9</span>
              </div>
              <div style={{ position: 'relative' }}>
                <canvas
                  ref={feedXCanvasRef}
                  width={640}
                  height={360}
                  style={{ display: 'block', width: '100%', height: 'auto' }}
                />
                <span
                  dir="ltr"
                  style={{
                    position: 'absolute',
                    left: 8,
                    bottom: 8,
                    background: 'rgba(9,9,11,0.78)',
                    color: '#FAFAFA',
                    fontSize: '0.7rem',
                    fontWeight: 600,
                    padding: '2px 7px',
                    borderRadius: 5,
                    maxWidth: 'calc(100% - 16px)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {displayDomain}
                </span>
              </div>
            </div>

            {/* LinkedIn Feed Mock */}
            <div
              style={{
                borderRadius: 10,
                border: '1px solid rgba(148,163,184,0.35)',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div
                style={{
                  padding: '6px 10px',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  borderBottom: '1px solid rgba(148,163,184,0.2)',
                  display: 'flex',
                  justifyContent: 'space-between',
                }}
              >
                <span>{ui.feedLinkedinLabel}</span>
                <span className="meta" dir="ltr">1.91:1</span>
              </div>
              <canvas
                ref={feedLiCanvasRef}
                width={640}
                height={335}
                style={{ display: 'block', width: '100%', height: 'auto' }}
              />
              <div style={{ padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {content.headline || ui.defaultHeadline}
                </span>
                <span className="meta" dir="ltr" style={{ fontSize: '0.72rem' }}>
                  {displayDomain}
                </span>
              </div>
            </div>

            {/* Discord / Slack Embed Mock */}
            <div
              style={{
                borderRadius: 10,
                border: '1px solid rgba(148,163,184,0.35)',
                borderInlineStartWidth: 4,
                borderInlineStartColor: normalizeHexColor(style.accentColor, palettePreset.accent),
                overflow: 'hidden',
                padding: '8px 10px',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem' }}>
                <span style={{ fontWeight: 700 }}>{ui.feedDiscordLabel}</span>
                <span className="meta">{ui.feedPreviewTime}</span>
              </div>
              <span
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {content.headline || ui.defaultHeadline}
              </span>
              <span
                className="meta"
                style={{
                  fontSize: '0.72rem',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {content.subtitle || ui.defaultSubtitle}
              </span>
              <canvas
                ref={feedDcCanvasRef}
                width={640}
                height={360}
                style={{ display: 'block', width: '100%', height: 'auto', borderRadius: 6 }}
              />
            </div>
          </div>
        </section>

        {/* Copyable HTML Meta Tags */}
        <section className="panel stack">
          <div className="row" style={{ alignItems: 'center', gap: 8 }}>
            <IconCode size={18} aria-hidden />
            <h2 style={{ margin: 0 }}>{ui.metaHeading}</h2>
          </div>
          <p className="meta" style={{ margin: 0 }}>
            {ui.metaHint}
          </p>

          <div className="pair">
            <label>
              {ui.pageUrlLabel}
              <input
                type="url"
                dir="ltr"
                value={content.pageUrl}
                onChange={(e) => setContent((prev) => ({ ...prev, pageUrl: e.target.value }))}
              />
            </label>
            <label>
              {ui.imageUrlLabel}
              <input
                type="url"
                dir="ltr"
                value={content.imageUrl}
                onChange={(e) => setContent((prev) => ({ ...prev, imageUrl: e.target.value }))}
              />
            </label>
          </div>

          <pre
            className="output"
            dir="ltr"
            style={{
              margin: 0,
              padding: 12,
              fontSize: '0.78rem',
              lineHeight: 1.5,
              overflowX: 'auto',
              whiteSpace: 'pre',
              borderRadius: 8,
            }}
          >
            <code>{metaTags}</code>
          </pre>

          <div className="actions">
            <Copy text={metaTags} common={common}>
              {ui.copyMetaBtn}
            </Copy>
          </div>
        </section>
      </div>
    </div>
  );
}
