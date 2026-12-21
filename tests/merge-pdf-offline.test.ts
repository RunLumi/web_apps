import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeMergePlan,
  computeTargetPageDimensions,
  createDefaultMergeConfig,
  createDemoQueueItems,
  duplicateItem,
  formatTemplate,
  hasPdfMagicBytes,
  isPdfFilename,
  MAX_TOTAL_PAGES,
  PAGE_SIZE_PRESETS,
  parsePageRange,
  removeItem,
  reorderItems,
  reverseItems,
  sanitizeOutputBasename,
  sanitizeWinAnsi,
  sortItemsByName,
} from '../src/apps/merge-pdf-offline/mergePlan.ts';

describe('parsePageRange', () => {
  it('selects all pages when input is empty or whitespace', () => {
    assert.deepEqual(parsePageRange('', 4), {
      ok: true,
      indices: [0, 1, 2, 3],
      isDefault: true,
    });
    assert.deepEqual(parsePageRange('   ', 3), {
      ok: true,
      indices: [0, 1, 2],
      isDefault: true,
    });
  });

  it('supports single pages, ranges, open-ended bounds, and keywords', () => {
    assert.deepEqual(parsePageRange('1-3, 5, 8-end', 10), {
      ok: true,
      indices: [0, 1, 2, 4, 7, 8, 9],
      isDefault: false,
    });
    assert.deepEqual(parsePageRange('-2, 5-', 6), {
      ok: true,
      indices: [0, 1, 4, 5],
      isDefault: false,
    });
    assert.deepEqual(parsePageRange('odd', 5), {
      ok: true,
      indices: [0, 2, 4],
      isDefault: false,
    });
    assert.deepEqual(parsePageRange('even', 5), {
      ok: true,
      indices: [1, 3],
      isDefault: false,
    });
    assert.deepEqual(parsePageRange('reverse', 4), {
      ok: true,
      indices: [3, 2, 1, 0],
      isDefault: false,
    });
    assert.deepEqual(parsePageRange('4-2', 5), {
      ok: true,
      indices: [3, 2, 1],
      isDefault: false,
    });
    assert.deepEqual(parsePageRange('all', 3), {
      ok: true,
      indices: [0, 1, 2],
      isDefault: false,
    });
  });

  it('rejects out-of-range, invalid syntax, empty selections, and excessive lengths', () => {
    assert.equal(parsePageRange('0', 5).ok, false);
    assert.deepEqual(parsePageRange('6', 5), {
      ok: false,
      error: 'page_out_of_range',
      token: '6',
    });
    assert.deepEqual(parsePageRange('1-9', 5), {
      ok: false,
      error: 'page_out_of_range',
      token: '1-9',
    });
    assert.deepEqual(parsePageRange('abc', 5), {
      ok: false,
      error: 'invalid_token',
      token: 'abc',
    });
    assert.deepEqual(parsePageRange('1-2-3', 5), {
      ok: false,
      error: 'invalid_token',
      token: '1-2-3',
    });
    assert.deepEqual(parsePageRange('-', 5), {
      ok: false,
      error: 'invalid_token',
      token: '-',
    });
    assert.deepEqual(parsePageRange('even', 1), {
      ok: false,
      error: 'empty_selection',
    });
    assert.deepEqual(parsePageRange('1', 0), {
      ok: false,
      error: 'empty_selection',
    });
    assert.deepEqual(parsePageRange('1,'.repeat(120), 5), {
      ok: false,
      error: 'range_too_long',
    });
  });
});

describe('queue helpers', () => {
  it('reorders, reverses, removes, duplicates, and sorts naturally', () => {
    const items = [
      { id: 'a', filename: '10-notes.pdf' },
      { id: 'b', filename: '2-report.pdf' },
      { id: 'c', filename: '1-cover.pdf' },
    ];

    assert.deepEqual(
      sortItemsByName(items, 'asc').map((x) => x.id),
      ['c', 'b', 'a'],
    );
    assert.deepEqual(
      sortItemsByName(items, 'desc').map((x) => x.id),
      ['a', 'b', 'c'],
    );
    assert.deepEqual(
      reorderItems(items, 2, 0).map((x) => x.id),
      ['c', 'a', 'b'],
    );
    assert.deepEqual(
      reverseItems(items).map((x) => x.id),
      ['c', 'b', 'a'],
    );
    assert.deepEqual(
      removeItem(items, 1).map((x) => x.id),
      ['a', 'c'],
    );
    assert.deepEqual(
      duplicateItem(items, 1, 'b-copy').map((x) => x.id),
      ['a', 'b', 'b-copy', 'c'],
    );
    // Out-of-bounds reorder leaves order unchanged
    assert.deepEqual(
      reorderItems(items, -1, 2).map((x) => x.id),
      ['a', 'b', 'c'],
    );
  });
});

describe('computeMergePlan (worked example verification)', () => {
  it('matches default demo append plan (6 pages, 3 bookmarks, 14,800 B)', () => {
    const demos = createDemoQueueItems();
    const config = createDefaultMergeConfig();
    const plan = computeMergePlan(demos, config);

    assert.equal(plan.hasRangeErrors, false);
    assert.equal(plan.exceedsMaxPages, false);
    assert.equal(plan.totalSourcePages, 6);
    assert.equal(plan.totalSelectedPages, 6);
    assert.equal(plan.blankPagesAdded, 0);
    assert.equal(plan.totalOutputPages, 6);
    assert.equal(plan.estimatedBytes, 14800);
    assert.equal(plan.outline.length, 3);
    assert.equal(plan.files[0].startOutputPage, 1);
    assert.equal(plan.files[0].endOutputPage, 2);
    assert.equal(plan.files[1].startOutputPage, 3);
    assert.equal(plan.files[1].endOutputPage, 5);
    assert.equal(plan.files[2].startOutputPage, 6);
    assert.equal(plan.files[2].endOutputPage, 6);
  });

  it('matches duplex print pack (blank separators + Letter + page numbers = 8 pages, 19,400 B)', () => {
    const demos = createDemoQueueItems();
    const config = {
      ...createDefaultMergeConfig(),
      addBlankBetweenFiles: true,
      pageSize: 'letter' as const,
      addPageNumbers: true,
    };
    const plan = computeMergePlan(demos, config);

    assert.equal(plan.blankPagesAdded, 2);
    assert.equal(plan.totalOutputPages, 8);
    assert.equal(plan.pages[2].kind, 'blank');
    assert.equal(plan.pages[6].kind, 'blank');
    assert.equal(plan.files[0].startOutputPage, 1);
    assert.equal(plan.files[0].endOutputPage, 2);
    assert.equal(plan.files[1].startOutputPage, 4);
    assert.equal(plan.files[1].endOutputPage, 6);
    assert.equal(plan.files[2].startOutputPage, 8);
    assert.equal(plan.files[2].endOutputPage, 8);
    assert.equal(plan.estimatedBytes, 19400);
  });

  it('interleaves duplex scan stacks with optional reverse second doc', () => {
    const demos = createDemoQueueItems();
    const revPlan = computeMergePlan(demos, {
      ...createDefaultMergeConfig(),
      mode: 'interleave',
      reverseSecondDoc: true,
    });
    assert.equal(revPlan.interleaveNote, 'extra_files_appended');
    assert.deepEqual(
      revPlan.pages.map((p) => `${p.sourceOrderIndex}:${p.sourcePageNumber}`),
      ['0:1', '1:3', '0:2', '1:2', '1:1', '2:1'],
    );

    const fwdPlan = computeMergePlan(demos, {
      ...createDefaultMergeConfig(),
      mode: 'interleave',
      reverseSecondDoc: false,
    });
    assert.deepEqual(
      fwdPlan.pages.map((p) => `${p.sourceOrderIndex}:${p.sourcePageNumber}`),
      ['0:1', '1:1', '0:2', '1:2', '1:3', '2:1'],
    );

    const singlePlan = computeMergePlan([demos[0]], {
      ...createDefaultMergeConfig(),
      mode: 'interleave',
    });
    assert.equal(singlePlan.interleaveNote, 'single_file');
    assert.equal(singlePlan.totalOutputPages, 2);
  });

  it('handles per-file page ranges and flags invalid ranges cleanly', () => {
    const demos = createDemoQueueItems();
    demos[1] = { ...demos[1], pageRange: 'odd' }; // selects p.1 and p.3 of 3-page doc
    const validPlan = computeMergePlan(demos, createDefaultMergeConfig());
    assert.equal(validPlan.hasRangeErrors, false);
    assert.equal(validPlan.totalOutputPages, 5);
    assert.deepEqual(validPlan.files[1].selectedIndices, [0, 2]);

    demos[1] = { ...demos[1], pageRange: '99' };
    const invalidPlan = computeMergePlan(demos, createDefaultMergeConfig());
    assert.equal(invalidPlan.hasRangeErrors, true);
    assert.equal(invalidPlan.files[1].rangeError, 'page_out_of_range');
  });

  it('flags when merged page count exceeds MAX_TOTAL_PAGES', () => {
    const huge = [
      {
        id: 'big',
        filename: 'big.pdf',
        pageCount: MAX_TOTAL_PAGES + 1,
        sizeBytes: 10000,
        pageRange: '',
        isDemo: false,
        colorIndex: 0,
      },
    ];
    const plan = computeMergePlan(huge, createDefaultMergeConfig());
    assert.equal(plan.exceedsMaxPages, true);
  });
});

describe('computeTargetPageDimensions', () => {
  it('preserves original dimensions when mode is original', () => {
    const dims = computeTargetPageDimensions(500, 700, 'original');
    assert.deepEqual(dims, {
      width: 500,
      height: 700,
      drawX: 0,
      drawY: 0,
      drawW: 500,
      drawH: 700,
      needsScale: false,
    });
  });

  it('preserves landscape orientation when normalizing to US Letter or A4', () => {
    const letterLandscape = computeTargetPageDimensions(841.89, 595.28, 'letter');
    assert.equal(letterLandscape.width, PAGE_SIZE_PRESETS.letter.height);
    assert.equal(letterLandscape.height, PAGE_SIZE_PRESETS.letter.width);
    assert.equal(letterLandscape.needsScale, true);

    const a4Portrait = computeTargetPageDimensions(612, 792, 'a4');
    assert.equal(a4Portrait.width, PAGE_SIZE_PRESETS.a4.width);
    assert.equal(a4Portrait.height, PAGE_SIZE_PRESETS.a4.height);
    assert.ok(a4Portrait.drawX >= 0 && a4Portrait.drawY >= 0);
  });
});

describe('sanitization and PDF detection helpers', () => {
  it('sanitizes filenames safely and strips .pdf extension', () => {
    assert.equal(sanitizeOutputBasename('../Q4 Report:.pdf'), 'Q4-Report');
    assert.equal(sanitizeOutputBasename('   ', 'fallback'), 'fallback');
    assert.equal(sanitizeOutputBasename('merged.PDF'), 'merged');
  });

  it('normalizes Vietnamese and punctuation to WinAnsi-safe text', () => {
    assert.equal(sanitizeWinAnsi('Tài liệu — Đề xuất 2026…'), 'Tai lieu - De xuat 2026...');
  });

  it('detects PDF filenames and %PDF- magic bytes', () => {
    assert.equal(isPdfFilename('contract.PDF'), true);
    assert.equal(isPdfFilename('notes.txt'), false);

    const validHeader = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
    const paddedHeader = new Uint8Array(64);
    paddedHeader.set(validHeader, 12);
    const badHeader = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);

    assert.equal(hasPdfMagicBytes(validHeader), true);
    assert.equal(hasPdfMagicBytes(paddedHeader), true);
    assert.equal(hasPdfMagicBytes(badHeader), false);
    assert.equal(hasPdfMagicBytes(new Uint8Array(2)), false);
  });

  it('formats template strings cleanly', () => {
    assert.equal(
      formatTemplate('Page {current} of {total}', { current: 2, total: 6 }),
      'Page 2 of 6',
    );
  });
});
