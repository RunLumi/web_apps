import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyOrientation,
  buildResizedPdfFilename,
  classifyOrientation,
  DEFAULT_OPTIONS,
  formatDimensionsPt,
  formatInputNumber,
  fromPoints,
  isLargePdfFile,
  LARGE_PDF_BYTES,
  PAPER_PRESETS,
  planPdfResize,
  PT_PER_INCH,
  PT_PER_MM,
  SAMPLE_MULTI_SIZE_PAGES,
  toPoints,
  validateResizeOptions,
} from '../src/apps/pdf-page-resizer/resize.ts';

function approx(actual: number, expected: number, tolerance = 0.01, msg?: string) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    msg ?? `Expected ${actual} to be within ${tolerance} of ${expected}`,
  );
}

describe('pdf-page-resizer unit conversions and presets', () => {
  it('converts inches, millimeters, and points accurately', () => {
    approx(toPoints(1, 'in'), 72, 1e-9);
    approx(toPoints(25.4, 'mm'), 72, 1e-9);
    approx(toPoints(100, 'pt'), 100, 1e-9);
    approx(PT_PER_INCH, 72, 1e-9);
    approx(PT_PER_MM, 72 / 25.4, 1e-9);

    approx(fromPoints(toPoints(210, 'mm'), 'mm'), 210, 1e-9);
    approx(fromPoints(toPoints(8.5, 'in'), 'in'), 8.5, 1e-9);
    approx(fromPoints(612, 'in'), 8.5, 1e-9);
  });

  it('defines exact standard paper preset dimensions in PDF points', () => {
    approx(PAPER_PRESETS.a4.widthPt, 595.2756, 0.01);
    approx(PAPER_PRESETS.a4.heightPt, 841.8898, 0.01);
    approx(PAPER_PRESETS.letter.widthPt, 612, 1e-9);
    approx(PAPER_PRESETS.letter.heightPt, 792, 1e-9);
    approx(PAPER_PRESETS.legal.widthPt, 612, 1e-9);
    approx(PAPER_PRESETS.legal.heightPt, 1008, 1e-9);
    approx(PAPER_PRESETS.a3.widthPt, 841.8898, 0.01);
    approx(PAPER_PRESETS.a3.heightPt, 1190.5512, 0.01);
    approx(PAPER_PRESETS.a5.widthPt, 419.5276, 0.01);
    approx(PAPER_PRESETS.a5.heightPt, 595.2756, 0.01);
    approx(PAPER_PRESETS.tabloid.widthPt, 792, 1e-9);
    approx(PAPER_PRESETS.tabloid.heightPt, 1224, 1e-9);
    approx(PAPER_PRESETS.b5.widthPt, 498.8976, 0.01);
    approx(PAPER_PRESETS.b5.heightPt, 708.6614, 0.01);
  });

  it('formats dimensions back into the selected display unit', () => {
    const res = formatDimensionsPt(612, 792, 'in');
    approx(res.width, 8.5, 1e-9);
    approx(res.height, 11, 1e-9);
    assert.equal(res.unit, 'in');
  });
});

describe('pdf-page-resizer worked example', () => {
  it('resizes handout.pdf (US Letter portrait) to A4 contain center with 0 mm margin', () => {
    const res = planPdfResize([{ width: 612, height: 792 }], {
      preset: 'a4',
      orientation: 'auto',
      fitMode: 'contain',
      marginValue: 0,
      marginUnit: 'mm',
      alignment: 'center',
      whiteBackground: true,
    });

    if (!res.ok) assert.fail(`Unexpected error: ${res.error.code}`);

    assert.equal(res.value.totalPages, 1);
    assert.equal(res.value.clippedCount, 0);
    assert.equal(res.value.paddedCount, 1);
    assert.equal(res.value.distortedCount, 0);

    const p = res.value.pages[0];
    assert.equal(p.targetOrientation, 'portrait');
    approx(p.targetWidthPt, 595.28, 0.02);
    approx(p.targetHeightPt, 841.89, 0.02);
    approx(p.scaleX, 0.9727, 0.001);
    approx(p.scaleY, 0.9727, 0.001);
    approx(p.drawWidthPt, 595.28, 0.02);
    approx(p.drawHeightPt, 770.36, 0.02);
    approx(p.x, 0, 0.01);
    approx(p.y, 35.77, 0.02);
    approx(p.padVerticalPt, 71.53, 0.03);
    approx(fromPoints(p.padVerticalPt, 'mm'), 25.24, 0.02);
    assert.equal(p.clipped, false);
    assert.equal(p.padded, true);
    assert.equal(p.aspectDistorted, false);
    assert.equal(buildResizedPdfFilename('handout.pdf', 'a4'), 'handout-a4.pdf');
  });
});

describe('pdf-page-resizer orientation, fit modes, margins, and alignment', () => {
  it('classifies portrait, landscape, and square orientations', () => {
    assert.equal(classifyOrientation(612, 792), 'portrait');
    assert.equal(classifyOrientation(792, 612), 'landscape');
    assert.equal(classifyOrientation(500, 500), 'square');
  });

  it('applies auto, portrait, and landscape orientation modes correctly', () => {
    const a4 = { width: PAPER_PRESETS.a4.widthPt, height: PAPER_PRESETS.a4.heightPt };
    const landscapeSrc = { width: 792, height: 612 };
    const portraitSrc = { width: 612, height: 792 };
    const squareSrc = { width: 500, height: 500 };

    const autoLand = applyOrientation(a4, landscapeSrc, 'auto');
    approx(autoLand.width, a4.height, 0.01);
    approx(autoLand.height, a4.width, 0.01);

    const autoPort = applyOrientation(a4, portraitSrc, 'auto');
    approx(autoPort.width, a4.width, 0.01);
    approx(autoPort.height, a4.height, 0.01);

    const autoSquare = applyOrientation(a4, squareSrc, 'auto');
    approx(autoSquare.width, a4.width, 0.01);
    approx(autoSquare.height, a4.height, 0.01);

    const forcedLand = applyOrientation(a4, portraitSrc, 'landscape');
    approx(forcedLand.width, a4.height, 0.01);
    approx(forcedLand.height, a4.width, 0.01);

    const forcedPort = applyOrientation(a4, landscapeSrc, 'portrait');
    approx(forcedPort.width, a4.width, 0.01);
    approx(forcedPort.height, a4.height, 0.01);
  });

  it('handles cover mode with clipping diagnostics', () => {
    const res = planPdfResize([{ width: 612, height: 792 }], {
      preset: 'a4',
      orientation: 'portrait',
      fitMode: 'cover',
      marginValue: 0,
      marginUnit: 'mm',
      alignment: 'center',
    });

    if (!res.ok) assert.fail(`Unexpected error: ${res.error.code}`);

    const p = res.value.pages[0];
    approx(p.scaleX, PAPER_PRESETS.a4.heightPt / 792, 0.001);
    approx(p.scaleY, p.scaleX, 1e-9);
    assert.equal(p.clipped, true);
    assert.equal(p.clippedPageEdge, true);
    assert.equal(p.aspectDistorted, false);
    assert.ok(p.cropHorizontalPt > 50);
    approx(p.cropVerticalPt, 0, 0.01);
    assert.equal(res.value.clippedCount, 1);
  });

  it('handles stretch mode with aspect distortion detection', () => {
    const res = planPdfResize([{ width: 612, height: 792 }], {
      preset: 'a4',
      orientation: 'portrait',
      fitMode: 'stretch',
      marginValue: 0,
      marginUnit: 'pt',
      alignment: 'center',
    });

    if (!res.ok) assert.fail(`Unexpected error: ${res.error.code}`);

    const p = res.value.pages[0];
    assert.equal(p.clipped, false);
    assert.equal(p.padded, false);
    assert.equal(p.aspectDistorted, true);
    assert.equal(res.value.distortedCount, 1);
    approx(p.drawWidthPt, p.targetWidthPt, 0.01);
    approx(p.drawHeightPt, p.targetHeightPt, 0.01);
    approx(p.x, 0, 0.01);
    approx(p.y, 0, 0.01);
  });

  it('handles center (100% scale) mode and top-left alignment with margins', () => {
    const res = planPdfResize([{ width: 300, height: 400 }], {
      preset: 'letter',
      orientation: 'portrait',
      fitMode: 'center',
      marginValue: 0.5,
      marginUnit: 'in',
      alignment: 'top-left',
    });

    if (!res.ok) assert.fail(`Unexpected error: ${res.error.code}`);

    const p = res.value.pages[0];
    assert.equal(p.scaleX, 1);
    assert.equal(p.scaleY, 1);
    approx(res.value.marginPt, 36, 1e-9);
    approx(p.x, 36, 1e-9);
    // top-left in PDF coordinates: targetHeight (792) - margin (36) - drawHeight (400) = 356
    approx(p.y, 356, 1e-9);
    assert.equal(p.padded, true);
    assert.equal(p.clipped, false);
  });

  it('clips oversized page in center (100% scale) mode when margin is applied', () => {
    const res = planPdfResize([{ width: 792, height: 1224 }], {
      preset: 'letter',
      orientation: 'portrait',
      fitMode: 'center',
      marginValue: 10,
      marginUnit: 'mm',
      alignment: 'center',
    });

    if (!res.ok) assert.fail(`Unexpected error: ${res.error.code}`);

    const p = res.value.pages[0];
    assert.equal(p.clipped, true);
    assert.ok(p.cropHorizontalPt > 0);
    assert.ok(p.cropVerticalPt > 0);
  });

  it('produces exact mixed-orientation plan for the 4-page sample PDF', () => {
    const res = planPdfResize(SAMPLE_MULTI_SIZE_PAGES, {
      ...DEFAULT_OPTIONS,
      preset: 'a4',
      orientation: 'auto',
      fitMode: 'contain',
    });

    if (!res.ok) assert.fail(`Unexpected error: ${res.error.code}`);

    assert.equal(res.value.totalPages, 4);
    assert.equal(res.value.pages[0].targetOrientation, 'portrait');
    assert.equal(res.value.pages[1].targetOrientation, 'landscape');
    assert.equal(res.value.pages[2].targetOrientation, 'portrait');
    assert.equal(res.value.pages[3].targetOrientation, 'portrait');
    // Page 2 is already A4 landscape -> exact fit (scale ~ 100%)
    approx(res.value.pages[1].scaleX, 1, 0.001);
    assert.equal(res.value.pages[1].clipped, false);
    assert.equal(res.value.pages[1].padded, false);
  });

  it('supports custom target dimensions in mm, in, and pt', () => {
    const res = planPdfResize([{ width: 612, height: 792 }], {
      preset: 'custom',
      customWidth: 6,
      customHeight: 9,
      customUnit: 'in',
      orientation: 'portrait',
      fitMode: 'contain',
      marginValue: 0,
      marginUnit: 'pt',
      alignment: 'center',
    });

    if (!res.ok) assert.fail(`Unexpected error: ${res.error.code}`);

    approx(res.value.baseTargetWidthPt, 432, 1e-9);
    approx(res.value.baseTargetHeightPt, 648, 1e-9);
    assert.equal(buildResizedPdfFilename('book.pdf', 'custom'), 'book-resized.pdf');
  });
});

describe('pdf-page-resizer validation errors and helpers', () => {
  it('rejects empty page list and invalid page dimensions', () => {
    const empty = validateResizeOptions(DEFAULT_OPTIONS, []);
    if (empty.ok) assert.fail('Expected empty page list to fail');
    assert.equal(empty.error.code, 'invalidPageCount');

    const badDim = validateResizeOptions(DEFAULT_OPTIONS, [{ width: 0, height: 792 }]);
    if (badDim.ok) assert.fail('Expected zero width to fail');
    assert.equal(badDim.error.code, 'invalidPageDimensions');
  });

  it('rejects invalid custom sizes and excessive or negative margins', () => {
    const tooSmall = planPdfResize([{ width: 612, height: 792 }], {
      preset: 'custom',
      customWidth: 10,
      customHeight: 20,
      customUnit: 'pt',
    });
    if (tooSmall.ok) assert.fail('Expected too-small custom size to fail');
    assert.equal(tooSmall.error.code, 'invalidCustomSize');

    const tooLarge = planPdfResize([{ width: 612, height: 792 }], {
      preset: 'custom',
      customWidth: 250,
      customHeight: 250,
      customUnit: 'in',
    });
    if (tooLarge.ok) assert.fail('Expected too-large custom size to fail');
    assert.equal(tooLarge.error.code, 'invalidCustomSize');

    const negMargin = planPdfResize([{ width: 612, height: 792 }], {
      preset: 'a4',
      marginValue: -5,
      marginUnit: 'mm',
    });
    if (negMargin.ok) assert.fail('Expected negative margin to fail');
    assert.equal(negMargin.error.code, 'invalidMargin');

    const hugeMargin = planPdfResize([{ width: 612, height: 792 }], {
      preset: 'a4',
      marginValue: 120,
      marginUnit: 'mm',
    });
    if (hugeMargin.ok) assert.fail('Expected excessive margin to fail');
    assert.equal(hugeMargin.error.code, 'marginTooLarge');
    assert.ok(typeof hugeMargin.error.max === 'number' && hugeMargin.error.max > 0);
  });

  it('builds safe output filenames without duplicating suffix or keeping paths', () => {
    assert.equal(buildResizedPdfFilename('report.pdf', 'a4'), 'report-a4.pdf');
    assert.equal(buildResizedPdfFilename('report.PDF', 'letter'), 'report-letter.pdf');
    assert.equal(buildResizedPdfFilename('C:\\docs\\deck.pdf', 'a3'), 'deck-a3.pdf');
    assert.equal(buildResizedPdfFilename('/tmp/notes-a4.pdf', 'a4'), 'notes-a4.pdf');
    assert.equal(buildResizedPdfFilename('   ', 'b5'), 'document-b5.pdf');
    assert.equal(buildResizedPdfFilename('poster.pdf', 'custom'), 'poster-resized.pdf');
  });

  it('strips only a trailing .pdf from the original name', () => {
    assert.equal(buildResizedPdfFilename('İzmir.pdf', 'a4'), 'İzmir-a4.pdf');
    assert.equal(buildResizedPdfFilename('Report.PDF', 'letter'), 'Report-letter.pdf');
    assert.equal(buildResizedPdfFilename('notes.pdf.bak', 'a4'), 'notes.pdf.bak-a4.pdf');
    assert.equal(buildResizedPdfFilename('.pdf', 'a4'), 'document-a4.pdf');
    assert.equal(buildResizedPdfFilename('x-a4.pdf', 'a4'), 'x-a4.pdf');
  });

  it('detects large PDF files above 50 MB', () => {
    assert.equal(isLargePdfFile(LARGE_PDF_BYTES), false);
    assert.equal(isLargePdfFile(LARGE_PDF_BYTES + 1), true);
    assert.equal(isLargePdfFile(Number.NaN), false);
  });
});

describe('pdf-page-resizer distortion detection and localized limits', () => {
  it('flags stretch distortion on very large pages where both scales are tiny', () => {
    const res = planPdfResize([{ width: 10000, height: 14000 }], { preset: 'a5', fitMode: 'stretch' });
    if (!res.ok) assert.fail(`Unexpected error: ${res.error.code}`);
    assert.equal(res.value.pages[0].aspectDistorted, true);
  });

  it('does not flag a rounded A4 page stretched onto A4', () => {
    const res = planPdfResize([{ width: 595, height: 842 }], { preset: 'a4', fitMode: 'stretch' });
    if (!res.ok) assert.fail(`Unexpected error: ${res.error.code}`);
    assert.equal(res.value.pages[0].aspectDistorted, false);
  });

  it('prints a margin limit with a dot decimal, the form the margin input reads back', () => {
    assert.equal(formatInputNumber(103.2), '103.2');
    assert.equal(formatInputNumber(300), '300');
    assert.equal(formatInputNumber(12.26), '12.3');
    for (const value of [0, 0.5, 42.7, 103.2, 396]) {
      assert.equal(Number(formatInputNumber(value)), value);
    }
  });
});

describe('pdf-page-resizer custom size limits', () => {
  it('accepts custom sizes at the 0.5 in and 200 in limits when entered in mm', () => {
    // 5080 mm * (72 / 25.4) is 14400.000000000002 in floating point, so a strict check rejected 200 in.
    const atMax = planPdfResize([{ width: 612, height: 792 }], {
      preset: 'custom',
      customWidth: 5080,
      customHeight: 5080,
      customUnit: 'mm',
    });
    if (!atMax.ok) assert.fail('Unexpected error: ' + atMax.error.code);
    approx(atMax.value.baseTargetWidthPt, 14400, 1e-6);
    approx(atMax.value.baseTargetHeightPt, 14400, 1e-6);

    const atMin = planPdfResize([{ width: 612, height: 792 }], {
      preset: 'custom',
      customWidth: 12.7,
      customHeight: 12.7,
      customUnit: 'mm',
    });
    if (!atMin.ok) assert.fail('Unexpected error: ' + atMin.error.code);
    approx(atMin.value.baseTargetWidthPt, 36, 1e-6);
  });

  it('still rejects custom sizes just beyond the 0.5 in and 200 in limits', () => {
    const tooLarge = planPdfResize([{ width: 612, height: 792 }], {
      preset: 'custom',
      customWidth: 5081,
      customHeight: 5080,
      customUnit: 'mm',
    });
    if (tooLarge.ok) assert.fail('Expected 5081 mm to exceed the 200 in limit');
    assert.equal(tooLarge.error.code, 'invalidCustomSize');

    const tooSmall = planPdfResize([{ width: 612, height: 792 }], {
      preset: 'custom',
      customWidth: 12.6,
      customHeight: 12.7,
      customUnit: 'mm',
    });
    if (tooSmall.ok) assert.fail('Expected 12.6 mm to fall below the 0.5 in limit');
    assert.equal(tooSmall.error.code, 'invalidCustomSize');
  });
});
