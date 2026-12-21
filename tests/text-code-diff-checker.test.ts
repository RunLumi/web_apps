import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_DIFF_OPTIONS,
  DIFF_PRESETS,
  MAX_CHARS,
  MAX_LINES,
  buildDisplayItems,
  buildMinimapSegments,
  computeDiff,
  computeInlineDiff,
  generateUnifiedPatch,
  splitLines,
} from '../src/apps/text-code-diff-checker/diff.ts';

test('worked example matches exact documented numbers', () => {
  const left = [
    'port = 3000',
    'host = localhost',
    'debug = true',
    'timeout = 5000',
  ].join('\n');
  const right = [
    'port = 3000',
    'host = 0.0.0.0',
    'debug = false',
    'timeout = 5000',
    'retries = 3',
  ].join('\n');

  const result = computeDiff(left, right);
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.summary.leftLines, 4);
  assert.equal(result.summary.rightLines, 5);
  assert.equal(result.summary.unchanged, 2);
  assert.equal(result.summary.modified, 2);
  assert.equal(result.summary.added, 1);
  assert.equal(result.summary.removed, 0);
  assert.equal(result.summary.totalHunks, 2);
  assert.equal(result.summary.algorithm, 'myers');
  assert.equal(result.summary.truncatedFallback, false);
  assert.ok(Math.abs(result.summary.similarity - 4 / 9) < 1e-12);
  assert.equal((result.summary.similarity * 100).toFixed(1), '44.4');

  const patch = generateUnifiedPatch(result, 'config-a.ini', 'config-b.ini', 3);
  assert.match(patch, /^--- a\/config-a\.ini\n\+\+\+ b\/config-b\.ini\n/);
  assert.match(patch, /@@ -1,4 \+1,5 @@/);
  assert.match(patch, /\+retries = 3/);
});

test('splitLines handles empty, CRLF, CR, and trailing newline consistently', () => {
  assert.deepEqual(splitLines(''), []);
  assert.deepEqual(splitLines('a\nb'), ['a', 'b']);
  assert.deepEqual(splitLines('a\nb\n'), ['a', 'b']);
  assert.deepEqual(splitLines('a\r\nb\r\n'), ['a', 'b']);
  assert.deepEqual(splitLines('a\rb\r'), ['a', 'b']);
  assert.deepEqual(splitLines('\n'), ['']);
});

test('handles empty vs empty, empty vs text, and text vs empty', () => {
  const bothEmpty = computeDiff('', '');
  assert.equal(bothEmpty.ok, true);
  if (bothEmpty.ok) {
    assert.equal(bothEmpty.summary.totalHunks, 0);
    assert.equal(bothEmpty.summary.similarity, 1);
    assert.equal(generateUnifiedPatch(bothEmpty, 'a.txt', 'b.txt', 3), '');
  }

  const onlyRight = computeDiff('', 'alpha\nbeta');
  assert.equal(onlyRight.ok, true);
  if (onlyRight.ok) {
    assert.equal(onlyRight.summary.added, 2);
    assert.equal(onlyRight.summary.removed, 0);
    assert.equal(onlyRight.summary.modified, 0);
    assert.equal(onlyRight.summary.totalHunks, 1);
    assert.equal(onlyRight.summary.similarity, 0);
    const patch = generateUnifiedPatch(onlyRight, 'a.txt', 'b.txt', 3);
    assert.match(patch, /@@ -0,0 \+1,2 @@/);
  }

  const onlyLeft = computeDiff('alpha\nbeta\ngamma', '');
  assert.equal(onlyLeft.ok, true);
  if (onlyLeft.ok) {
    assert.equal(onlyLeft.summary.removed, 3);
    assert.equal(onlyLeft.summary.added, 0);
    assert.equal(onlyLeft.summary.totalHunks, 1);
    const patch = generateUnifiedPatch(onlyLeft, 'a.txt', 'b.txt', 0);
    assert.match(patch, /@@ -1,3 \+0,0 @@/);
  }
});

test('CRLF and trailing newline differences produce identical result', () => {
  const result = computeDiff('line 1\r\nline 2\r\n', 'line 1\nline 2');
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.summary.totalHunks, 0);
  assert.equal(result.summary.unchanged, 2);
  assert.equal(result.summary.similarity, 1);
});

test('diff options filter whitespace, leading/trailing spaces, blank lines, and case', () => {
  const ws = computeDiff('const x =  1;', 'const x=1;', {
    ...DEFAULT_DIFF_OPTIONS,
    ignoreWhitespace: true,
  });
  assert.equal(ws.ok, true);
  if (ws.ok) {
    assert.equal(ws.summary.totalHunks, 0);
    assert.equal(ws.summary.similarity, 1);
  }

  const trimOnly = computeDiff('  hello world  ', 'hello world', {
    ...DEFAULT_DIFF_OPTIONS,
    ignoreLeadingTrailing: true,
  });
  assert.equal(trimOnly.ok, true);
  if (trimOnly.ok) {
    assert.equal(trimOnly.summary.totalHunks, 0);
  }

  const trimInternalDiff = computeDiff('  hello   world  ', 'hello world', {
    ...DEFAULT_DIFF_OPTIONS,
    ignoreLeadingTrailing: true,
  });
  assert.equal(trimInternalDiff.ok, true);
  if (trimInternalDiff.ok) {
    assert.equal(trimInternalDiff.summary.modified, 1);
  }

  const blank = computeDiff('a\n\n\nb', 'a\nb', {
    ...DEFAULT_DIFF_OPTIONS,
    ignoreBlankLines: true,
  });
  assert.equal(blank.ok, true);
  if (blank.ok) {
    assert.equal(blank.summary.totalHunks, 0);
    assert.equal(blank.summary.unchanged, 2);
    // Original 1-based line numbers remain accurate
    assert.equal(blank.rows[0].leftLine, 1);
    assert.equal(blank.rows[1].leftLine, 4);
    assert.equal(blank.rows[1].rightLine, 2);
  }

  const ci = computeDiff('Hello World', 'hello world', {
    ...DEFAULT_DIFF_OPTIONS,
    ignoreCase: true,
  });
  assert.equal(ci.ok, true);
  if (ci.ok) {
    assert.equal(ci.summary.totalHunks, 0);
    assert.equal(ci.summary.similarity, 1);
  }
});

test('computeInlineDiff highlights changed words, preserves Unicode, and handles case', () => {
  const res = computeInlineDiff(
    'timeoutMs = 5000 // cũ 🚀',
    'timeoutMs = 12000 // mới 🚀',
  );
  assert.equal(
    res.leftSpans.map((s) => s.text).join(''),
    'timeoutMs = 5000 // cũ 🚀',
  );
  assert.equal(
    res.rightSpans.map((s) => s.text).join(''),
    'timeoutMs = 12000 // mới 🚀',
  );
  assert.deepEqual(
    res.leftSpans.filter((s) => s.kind === 'remove').map((s) => s.text),
    ['5000', 'cũ'],
  );
  assert.deepEqual(
    res.rightSpans.filter((s) => s.kind === 'add').map((s) => s.text),
    ['12000', 'mới'],
  );

  // Case-insensitive keeps original casing inside equal spans
  const ci = computeInlineDiff('Hello OLD world', 'hello NEW world', {
    ...DEFAULT_DIFF_OPTIONS,
    ignoreCase: true,
  });
  assert.equal(ci.leftSpans[0].kind, 'equal');
  assert.equal(ci.leftSpans[0].text, 'Hello ');
  assert.equal(ci.rightSpans[0].kind, 'equal');
  assert.equal(ci.rightSpans[0].text, 'hello ');

  // Oversized line falls back safely without throwing
  const bigA = 'a'.repeat(1200);
  const bigB = 'b'.repeat(1200);
  const bigRes = computeInlineDiff(bigA, bigB);
  assert.equal(bigRes.leftSpans[0].kind, 'remove');
  assert.equal(bigRes.rightSpans[0].kind, 'add');
});

test('generateUnifiedPatch respects context lines, merges overlapping hunks, and sanitizes headers', () => {
  const left = ['L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'L7', 'L8', 'L9', 'L10'].join('\n');
  const right = ['L1', 'L2_mod', 'L3', 'L4', 'L5', 'L6', 'L7', 'L8_mod', 'L9', 'L10'].join('\n');
  const res = computeDiff(left, right);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.summary.totalHunks, 2);

  // With context 0, two distinct hunks appear
  const p0 = generateUnifiedPatch(res, 'a\nname.txt', 'b\r\nname.txt', 0);
  assert.equal((p0.match(/^@@ /gm) ?? []).length, 2);
  assert.match(p0, /^--- a\/a name\.txt\n\+\+\+ b\/b name\.txt\n/);

  // With context 1, still two separate hunks (lines 1-3 and lines 7-9)
  const p1 = generateUnifiedPatch(res, 'a.txt', 'b.txt', 1);
  assert.equal((p1.match(/^@@ /gm) ?? []).length, 2);

  // With context 3, windows overlap and merge into 1 hunk
  const p3 = generateUnifiedPatch(res, 'a.txt', 'b.txt', 3);
  assert.equal((p3.match(/^@@ /gm) ?? []).length, 1);

  // Context 'all' includes every line in 1 hunk
  const pAll = generateUnifiedPatch(res, 'a.txt', 'b.txt', 'all');
  assert.match(pAll, /@@ -1,10 \+1,10 @@/);
});

test('buildDisplayItems folds unchanged lines and buildMinimapSegments plots changed runs', () => {
  const left = Array.from({ length: 12 }, (_, i) => `row ${i + 1}`).join('\n');
  const rightArr = Array.from({ length: 12 }, (_, i) => `row ${i + 1}`);
  rightArr[5] = 'row 6 changed';
  const res = computeDiff(left, rightArr.join('\n'));
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const folded = buildDisplayItems(res.rows, 1, true);
  assert.equal(folded.length, 5);
  assert.equal(folded[0].kind, 'fold');
  if (folded[0].kind === 'fold') assert.equal(folded[0].count, 4);
  assert.equal(folded[4].kind, 'fold');
  if (folded[4].kind === 'fold') assert.equal(folded[4].count, 5);

  const unfolded = buildDisplayItems(res.rows, 'all', true);
  assert.equal(unfolded.length, 12);

  const segs = buildMinimapSegments(res.rows);
  assert.equal(segs.length, 1);
  assert.equal(segs[0].kind, 'modify');
  assert.ok(Math.abs(segs[0].startFraction - 5 / 12) < 1e-12);
  assert.ok(Math.abs(segs[0].endFraction - 6 / 12) < 1e-12);
});

test('enforces character and line limits cleanly', () => {
  const tooManyChars = computeDiff('x'.repeat(MAX_CHARS + 1), 'y');
  assert.deepEqual(tooManyChars, { ok: false, error: 'limit-chars' });

  const tooManyLines = computeDiff(
    Array.from({ length: MAX_LINES + 1 }, () => 'a').join('\n'),
    'a',
  );
  assert.deepEqual(tooManyLines, { ok: false, error: 'limit-lines' });
});

test('switches to anchor LCS fallback safely when edit distance exceeds Myers limit', () => {
  const leftLines = Array.from({ length: 900 }, (_, i) =>
    i % 100 === 0 ? `ANCHOR_${i}` : `old_${i}`,
  );
  const rightLines = Array.from({ length: 900 }, (_, i) =>
    i % 100 === 0 ? `ANCHOR_${i}` : `new_${i}`,
  );

  const res = computeDiff(leftLines.join('\n'), rightLines.join('\n'));
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.summary.algorithm, 'lcs-fallback');
  assert.equal(res.summary.truncatedFallback, true);
  assert.equal(res.summary.unchanged, 9);
  assert.equal(res.summary.modified, 891);
});

test('all built-in presets produce valid non-empty diffs', () => {
  assert.equal(DIFF_PRESETS.length, 4);
  for (const preset of DIFF_PRESETS) {
    const res = computeDiff(preset.leftText, preset.rightText);
    assert.equal(res.ok, true, `Preset ${preset.id} should succeed`);
    if (res.ok) {
      assert.ok(res.summary.totalHunks > 0, `Preset ${preset.id} should have changes`);
      const patch = generateUnifiedPatch(res, preset.leftName, preset.rightName, 3);
      assert.ok(patch.includes(`--- a/${preset.leftName}`));
      assert.ok(patch.includes(`+++ b/${preset.rightName}`));
    }
  }
});
