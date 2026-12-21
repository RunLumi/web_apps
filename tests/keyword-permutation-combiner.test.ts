import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cleanColumnText,
  combineKeywords,
  DEFAULT_OPTIONS,
  escapeCsvCell,
  escapeTsvCell,
  formatKeywordsCsv,
  formatKeywordsTsv,
  formatKeywordsTxt,
  getPreset,
  makeColumnsFromPreset,
  MAX_COLUMN_TERMS,
  MAX_INPUT_CHARS,
  paginateRows,
  sanitizeFormulaCell,
  slugifyKeyword,
  toTitleCase,
  type ColumnInput,
  type CombinerOptions,
} from '../src/apps/keyword-permutation-combiner/combiner.ts';

function withOpts(overrides: Partial<CombinerOptions>): CombinerOptions {
  return { ...DEFAULT_OPTIONS, ...overrides };
}

test('worked example: SaaS SEO Long-Tail preset produces 180 Broad and 540 All rows', () => {
  const cols = makeColumnsFromPreset(getPreset('saas'));

  const broad = combineKeywords(cols, DEFAULT_OPTIONS);
  assert.equal(broad.ok, true);
  assert.equal(broad.stats.theoreticalBaseCombinations, 180);
  assert.equal(broad.stats.finalCount, 180);
  assert.equal(broad.stats.capped, false);
  assert.equal(broad.rows[0].keyword, 'free pdf converter for students 2026');
  assert.equal(broad.rows[0].wordCount, 6);
  assert.equal(broad.rows[0].charCount, 36);
  assert.equal(broad.rows[0].matchType, 'Broad');
  assert.equal(broad.stats.retentionRatio, 1);

  const all = combineKeywords(cols, withOpts({ matchType: 'all' }));
  assert.equal(all.ok, true);
  assert.equal(all.stats.matchMultiplier, 3);
  assert.equal(all.stats.theoreticalTotal, 540);
  assert.equal(all.stats.finalCount, 540);
  assert.deepEqual(
    all.rows.slice(0, 3).map((r) => [r.matchType, r.keyword]),
    [
      ['Broad', 'free pdf converter for students 2026'],
      ['Phrase', '"free pdf converter for students 2026"'],
      ['Exact', '[free pdf converter for students 2026]'],
    ],
  );
});

test('all four starter presets match expected Cartesian multipliers', () => {
  const expected: Record<string, number> = {
    saas: 180, // 5 * 3 * 4 * 3
    local: 240, // 5 * 3 * 4 * 4
    ecommerce: 180, // 5 * 3 * 4 * 3
    content: 144, // 4 * 3 * 4 * 3
  };
  for (const [id, count] of Object.entries(expected)) {
    const preset = getPreset(id as 'saas' | 'local' | 'ecommerce' | 'content');
    const result = combineKeywords(makeColumnsFromPreset(preset), DEFAULT_OPTIONS);
    assert.equal(result.ok, true);
    assert.equal(result.stats.theoreticalBaseCombinations, count, `preset ${id} theoretical`);
    assert.equal(result.stats.finalCount, count, `preset ${id} final`);
  }
});

test('all-empty columns return zero rows cleanly and all-optional excludes blank row', () => {
  const emptyCols: ColumnInput[] = [
    { key: 'a', rawText: '', optional: true },
    { key: 'b', rawText: '   \n\n  ', optional: false },
    { key: 'c', rawText: '', optional: true },
    { key: 'd', rawText: '', optional: true },
  ];
  const emptyRes = combineKeywords(emptyCols, DEFAULT_OPTIONS);
  assert.equal(emptyRes.ok, true);
  assert.equal(emptyRes.rows.length, 0);
  assert.equal(emptyRes.stats.theoreticalBaseCombinations, 0);
  assert.equal(emptyRes.stats.avgWords, 0);

  const allOpt: ColumnInput[] = [
    { key: 'a', rawText: 'fast\nsafe', optional: true },
    { key: 'b', rawText: 'editor', optional: true },
    { key: 'c', rawText: '', optional: true },
    { key: 'd', rawText: '', optional: true },
  ];
  // 3 * 2 = 6 minus the 1 all-empty branch = 5 non-empty combinations
  const optRes = combineKeywords(allOpt, DEFAULT_OPTIONS);
  assert.equal(optRes.ok, true);
  assert.equal(optRes.stats.theoreticalBaseCombinations, 5);
  assert.equal(optRes.rows.length, 5);
  assert.ok(optRes.rows.every((row) => row.keyword.length > 0));
});

test('match-type wrapping covers phrase, exact, and broad match modified', () => {
  const cols: ColumnInput[] = [
    { key: 'a', rawText: 'best', optional: false },
    { key: 'b', rawText: 'pdf tool', optional: false },
    { key: 'c', rawText: '', optional: true },
    { key: 'd', rawText: '', optional: true },
  ];

  const phrase = combineKeywords(cols, withOpts({ matchType: 'phrase' }));
  assert.equal(phrase.ok, true);
  assert.equal(phrase.rows[0].keyword, '"best pdf tool"');
  assert.equal(phrase.rows[0].matchType, 'Phrase');

  const exact = combineKeywords(cols, withOpts({ matchType: 'exact' }));
  assert.equal(exact.ok, true);
  assert.equal(exact.rows[0].keyword, '[best pdf tool]');
  assert.equal(exact.rows[0].matchType, 'Exact');

  const bmm = combineKeywords(cols, withOpts({ matchType: 'bmm' }));
  assert.equal(bmm.ok, true);
  assert.equal(bmm.rows[0].keyword, '+best +pdf +tool');
  assert.equal(bmm.rows[0].matchType, 'BMM');
});

test('prefix, suffix, separator, case mode, and slugify work accurately', () => {
  const cols: ColumnInput[] = [
    { key: 'a', rawText: 'Online', optional: false },
    { key: 'b', rawText: 'Công Cụ Ảnh', optional: false },
    { key: 'c', rawText: '', optional: true },
    { key: 'd', rawText: '', optional: true },
  ];

  const custom = combineKeywords(
    cols,
    withOpts({
      prefix: 'Try',
      suffix: 'Now',
      separator: 'underscore',
      caseMode: 'keep',
    }),
  );
  assert.equal(custom.ok, true);
  assert.equal(custom.rows[0].keyword, 'Try_Online_Công Cụ Ảnh_Now');

  const slugged = combineKeywords(
    cols,
    withOpts({
      prefix: 'Try',
      suffix: '2026!',
      separator: 'hyphen',
      slugify: true,
    }),
  );
  assert.equal(slugged.ok, true);
  assert.equal(slugged.rows[0].keyword, 'try-online-cong-cu-anh-2026');
  assert.equal(slugifyKeyword('Café & Đẹp 2026'), 'cafe-dep-2026');
  assert.equal(toTitleCase('free pdf converter'), 'Free Pdf Converter');
});

test('include, exclude negative keywords, and word-count filters update stats', () => {
  const cols = makeColumnsFromPreset(getPreset('saas'));
  const filtered = combineKeywords(
    cols,
    withOpts({
      includeTerms: 'pdf converter',
      excludeTerms: 'offline, 2026',
      minWords: 3,
      maxWords: 5,
    }),
  );
  assert.equal(filtered.ok, true);
  assert.ok(filtered.stats.filteredByWordCount > 0);
  assert.ok(filtered.stats.filteredByInclude > 0);
  assert.ok(filtered.stats.filteredByExclude > 0);
  for (const row of filtered.rows) {
    assert.ok(row.baseText.includes('pdf converter'));
    assert.ok(!row.baseText.includes('offline'));
    assert.ok(!row.baseText.includes('2026'));
    assert.ok(row.wordCount >= 3 && row.wordCount <= 5);
  }
  const accounted =
    filtered.stats.retainedBase +
    filtered.stats.filteredByInclude +
    filtered.stats.filteredByExclude +
    filtered.stats.filteredByWordCount +
    filtered.stats.removedDuplicatesExact +
    filtered.stats.removedDuplicatesWordOrder;
  assert.equal(accounted, filtered.stats.rawGeneratedBase);
});

test('exact and word-order deduplication remove reordered combinations', () => {
  const cols: ColumnInput[] = [
    { key: 'a', rawText: 'free\nbest', optional: false },
    { key: 'b', rawText: 'best\nfree', optional: false },
    { key: 'c', rawText: 'pdf', optional: false },
    { key: 'd', rawText: '', optional: true },
  ];

  // Combinations: "free best pdf", "free free pdf", "best best pdf", "best free pdf"
  const noOrderDedupe = combineKeywords(cols, withOpts({ dedupeWordOrder: false }));
  assert.equal(noOrderDedupe.ok, true);
  assert.equal(noOrderDedupe.rows.length, 4);

  const withOrderDedupe = combineKeywords(cols, withOpts({ dedupeWordOrder: true }));
  assert.equal(withOrderDedupe.ok, true);
  assert.equal(withOrderDedupe.rows.length, 3);
  assert.equal(withOrderDedupe.stats.removedDuplicatesWordOrder, 1);
});

test('sort modes order rows deterministically', () => {
  const cols: ColumnInput[] = [
    { key: 'a', rawText: 'zebra\nalpha', optional: false },
    { key: 'b', rawText: 'tool\nlong advanced tool', optional: false },
    { key: 'c', rawText: '', optional: true },
    { key: 'd', rawText: '', optional: true },
  ];

  const az = combineKeywords(cols, withOpts({ sortMode: 'az' }));
  assert.equal(az.ok, true);
  assert.equal(az.rows[0].keyword, 'alpha long advanced tool');
  assert.equal(az.rows[0].index, 1);

  const shortWords = combineKeywords(cols, withOpts({ sortMode: 'words_asc' }));
  assert.equal(shortWords.ok, true);
  assert.equal(shortWords.rows[0].wordCount, 2);
  assert.equal(shortWords.rows.at(-1)?.wordCount, 4);

  const longChars = combineKeywords(cols, withOpts({ sortMode: 'len_desc' }));
  assert.equal(longChars.ok, true);
  assert.ok(longChars.rows[0].charCount >= longChars.rows.at(-1)!.charCount);
});

test('cleanColumnText trims whitespace and deduplicates case-insensitively', () => {
  const cleaned = cleanColumnText('  Free  \n\nfree\nbest   online\nBEST online \n');
  assert.equal(cleaned.text, 'Free\nbest online');
  assert.equal(cleaned.removedDuplicates, 2);
  assert.equal(cleaned.removedEmpty, 2);
});

test('safety cap truncates runaway output and reports capped flag', () => {
  const cols = makeColumnsFromPreset(getPreset('local')); // 240 combinations
  const res = combineKeywords(cols, withOpts({ matchType: 'all' }), 30);
  assert.equal(res.ok, true);
  assert.equal(res.stats.capped, true);
  assert.equal(res.rows.length, 30);
  assert.equal(res.stats.theoreticalTotal, 720);
});

test('input validation rejects invalid word range, oversized input, and too many terms', () => {
  const baseCols = makeColumnsFromPreset(getPreset('saas'));

  const badRange = combineKeywords(baseCols, withOpts({ minWords: 6, maxWords: 3 }));
  assert.deepEqual(badRange, { ok: false, error: 'INVALID_WORD_RANGE' });

  const tooLong: ColumnInput[] = [
    { key: 'a', rawText: 'a'.repeat(MAX_INPUT_CHARS + 1), optional: false },
    { key: 'b', rawText: 'pdf', optional: false },
    { key: 'c', rawText: '', optional: true },
    { key: 'd', rawText: '', optional: true },
  ];
  assert.deepEqual(combineKeywords(tooLong, DEFAULT_OPTIONS), {
    ok: false,
    error: 'INPUT_TOO_LONG',
  });

  const manyTerms = Array.from({ length: MAX_COLUMN_TERMS + 1 }, (_, i) => `term${i}`).join('\n');
  const tooMany: ColumnInput[] = [
    { key: 'a', rawText: manyTerms, optional: false },
    { key: 'b', rawText: 'pdf', optional: false },
    { key: 'c', rawText: '', optional: true },
    { key: 'd', rawText: '', optional: true },
  ];
  assert.deepEqual(combineKeywords(tooMany, DEFAULT_OPTIONS), {
    ok: false,
    error: 'TOO_MANY_TERMS',
  });
});

test('formula-safe CSV/TSV/TXT builders and pagination work accurately', () => {
  assert.equal(sanitizeFormulaCell('=CMD()'), "'=CMD()");
  assert.equal(sanitizeFormulaCell('+free +pdf'), "'+free +pdf");
  assert.equal(sanitizeFormulaCell('-negative'), "'-negative");
  assert.equal(sanitizeFormulaCell('@sum'), "'@sum");
  assert.equal(escapeCsvCell('=1+1'), "'=1+1");
  assert.equal(escapeCsvCell('"phrase, one"'), '"""phrase, one"""');
  assert.equal(escapeTsvCell('+a\tb'), "'+a b");

  const cols: ColumnInput[] = [
    { key: 'a', rawText: 'free', optional: false },
    { key: 'b', rawText: 'pdf tool', optional: false },
    { key: 'c', rawText: '', optional: true },
    { key: 'd', rawText: '', optional: true },
  ];
  const res = combineKeywords(cols, withOpts({ matchType: 'all' }));
  assert.equal(res.ok, true);

  const txt = formatKeywordsTxt(res.rows);
  assert.equal(txt, 'free pdf tool\n"free pdf tool"\n[free pdf tool]');

  const csv = formatKeywordsCsv(res.rows, '=BadCamp', 'Group A');
  const lines = csv.split('\n');
  assert.equal(lines[0], 'Campaign,Ad Group,Keyword,Match Type,Words,Characters');
  assert.equal(lines[1], "'=BadCamp,Group A,free pdf tool,Broad,3,13");
  assert.equal(lines[2], "'=BadCamp,Group A,\"\"\"free pdf tool\"\"\",Phrase,3,13");

  const tsv = formatKeywordsTsv(res.rows, 'Camp\t1', 'Group');
  assert.equal(tsv.split('\n')[1], 'Camp 1\tGroup\tfree pdf tool\tBroad\t3\t13');

  const paged = paginateRows(res.rows, 99, 2);
  assert.equal(paged.page, 2);
  assert.equal(paged.totalPages, 2);
  assert.equal(paged.startIndex, 3);
  assert.equal(paged.endIndex, 3);
  assert.equal(paged.items.length, 1);

  const emptyPaged = paginateRows([], 1, 50);
  assert.equal(emptyPaged.startIndex, 0);
  assert.equal(emptyPaged.endIndex, 0);
  assert.equal(emptyPaged.totalPages, 1);
});
