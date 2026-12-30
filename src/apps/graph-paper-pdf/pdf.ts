import {
  buildGridGeometry,
  parseHexColor,
  type GridConfig,
  type GridError,
  type GridGeometry,
} from './grid';

export class GridPdfError extends Error {
  readonly code: 'invalidConfig' | 'failed';
  readonly gridError?: GridError;

  constructor(code: 'invalidConfig' | 'failed', message?: string, gridError?: GridError) {
    super(message ?? code);
    this.name = 'GridPdfError';
    this.code = code;
    this.gridError = gridError;
  }
}

export interface GeneratedGridPdf {
  bytes: Uint8Array;
  geometry: GridGeometry;
  filename: string;
}

/**
 * Lazily loads pdf-lib and generates a multi-page printable vector PDF
 * containing the exact geometry returned by buildGridGeometry.
 */
export async function generateGridPdf(config: GridConfig): Promise<GeneratedGridPdf> {
  const result = buildGridGeometry(config);
  if (!result.ok) {
    throw new GridPdfError(
      'invalidConfig',
      `Invalid grid config: ${result.error.code}`,
      result.error,
    );
  }

  const geometry = result.value;

  try {
    const { PDFDocument, PDFName, rgb } = await import('pdf-lib');
    const doc = await PDFDocument.create();
    doc.setTitle(geometry.filename.replace(/\.pdf$/i, ''));
    doc.setCreator('Lumi Web Apps');

    const colorCache = new Map<string, ReturnType<typeof rgb>>();
    const resolveColor = (hex: string) => {
      const existing = colorCache.get(hex);
      if (existing) return existing;
      const parsed = parseHexColor(hex) ?? { r: 0.58, g: 0.64, b: 0.72 };
      const c = rgb(parsed.r, parsed.g, parsed.b);
      colorCache.set(hex, c);
      return c;
    };

    const size: [number, number] = [geometry.pageWidthPt, geometry.pageHeightPt];
    const first = doc.addPage(size);

    for (const line of geometry.lines) {
      first.drawLine({
        start: { x: line.x1, y: line.y1 },
        end: { x: line.x2, y: line.y2 },
        thickness: line.thicknessPt,
        color: resolveColor(line.colorHex),
        opacity: line.opacity,
      });
    }

    for (const dot of geometry.dots) {
      first.drawCircle({
        x: dot.x,
        y: dot.y,
        size: dot.radiusPt,
        color: resolveColor(dot.colorHex),
        opacity: dot.opacity,
      });
    }

    // Every sheet is identical, so later pages reference the first page's drawing
    // instead of repeating it.
    const contents = first.node.get(PDFName.Contents)!;
    const resources = doc.context.register(first.node.Resources()!);
    for (let pageIdx = 0; pageIdx < geometry.config.pageCount; pageIdx++) {
      const page = pageIdx === 0 ? first : doc.addPage(size);
      page.node.set(PDFName.Contents, contents);
      page.node.set(PDFName.Resources, resources);
    }

    const bytes = await doc.save();
    return {
      bytes,
      geometry,
      filename: geometry.filename,
    };
  } catch (err) {
    if (err instanceof GridPdfError) throw err;
    throw new GridPdfError('failed', 'Failed to generate PDF.');
  }
}
