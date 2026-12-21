import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_DIFF_OPTIONS,
  DIFF_PRESETS,
  MAX_DEPTH,
  MAX_IGNORE_PATTERNS,
  MAX_INPUT_CHARS,
  applyJsonPatch,
  canonicalizeJson,
  diffJsonStrings,
  escapePointerToken,
  formatJsonText,
  parseIgnorePatterns,
  unescapePointerToken,
  type DiffOptions,
  type JsonValue,
} from '../src/apps/json-semantic-diff-viewer/semanticDiff.ts';

function opts(overrides: Partial<DiffOptions>): DiffOptions {
  return { ...DEFAULT_DIFF_OPTIONS, ...overrides };
}

describe('RFC 6901 JSON Pointer escaping', () => {
  it('escapes and unescapes tilde and slash tokens per RFC 6901', () => {
    assert.equal(escapePointerToken('a/b'), 'a~1b');
    assert.equal(escapePointerToken('m~n'), 'm~0n');
    assert.equal(escapePointerToken('~0/~1'), '~00~1~01');
    assert.equal(unescapePointerToken('~01'), '~1');
    assert.equal(unescapePointerToken('~1'), '/');
    assert.equal(unescapePointerToken(escapePointerToken('x~1/y~0z')), 'x~1/y~0z');
  });

  it('handles special characters in object keys when generating JSON Pointer and JSONPath', () => {
    const res = diffJsonStrings('{"a/b":{"m~n":1}}', '{"a/b":{"m~n":2}}');
    assert.equal(res.ok, true);
    if (!res.ok) return;
    const mod = res.entries.find((e) => e.kind === 'modified');
    assert.ok(mod);
    assert.equal(mod.pointer, '/a~1b/m~0n');
    assert.equal(mod.path, "$['a/b']['m~n']");
    assert.deepEqual(res.patch, [{ op: 'replace', path: '/a~1b/m~0n', value: 2 }]);
  });
});

describe('Preset worked examples', () => {
  it('reordered-api preset reports 0 semantic diffs while detecting key order differences', () => {
    const p = DIFF_PRESETS['reordered-api'];
    const res = diffJsonStrings(p.left, p.right, p.options);
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.summary.identical, true);
    assert.equal(res.summary.totalChanges, 0);
    assert.equal(res.summary.keyOrderDifferences, 4);
    assert.equal(res.patch.length, 0);
    assert.equal(res.canonicalLeft, res.canonicalRight);
    assert.equal(res.summary.similarity, 1);
  });

  it('reordered-api preset detects moved keys when ignoreKeyOrder is disabled', () => {
    const p = DIFF_PRESETS['reordered-api'];
    const res = diffJsonStrings(p.left, p.right, { ...p.options, ignoreKeyOrder: false });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.summary.identical, false);
    assert.ok(res.summary.moved > 0);
    assert.equal(res.summary.modified, 0);
    assert.equal(res.summary.added, 0);
    assert.equal(res.summary.removed, 0);
  });

  it('config-drift preset ignores updatedAt and requestId and round-trips RFC 6902 patch', () => {
    const p = DIFF_PRESETS['config-drift'];
    const res = diffJsonStrings(p.left, p.right, p.options);
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.summary.ignored, 2);
    assert.deepEqual(res.ignoredPaths.sort(), ['$.meta.requestId', '$.updatedAt']);
    assert.equal(res.summary.added, 2);
    assert.equal(res.summary.removed, 1);
    assert.equal(res.summary.modified, 5);
    assert.equal(res.summary.typeChanged, 0);
    assert.equal(res.summary.moved, 0);
    assert.equal(res.summary.totalChanges, 8);

    const patched = applyJsonPatch(JSON.parse(p.left) as JsonValue, res.patch);
    const verify = diffJsonStrings(JSON.stringify(patched), p.right, p.options);
    assert.equal(verify.ok, true);
    if (!verify.ok) return;
    assert.equal(verify.summary.identical, true);
  });

  it('array-reorder preset matches items by id, ignores timestamps, and produces valid RFC 6902 patch', () => {
    const p = DIFF_PRESETS['array-reorder'];
    const res = diffJsonStrings(p.left, p.right, p.options);
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.summary.moved, 3);
    assert.equal(res.summary.added, 1);
    assert.equal(res.summary.removed, 0);
    assert.equal(res.summary.modified, 1);
    assert.equal(res.summary.ignored, 3);
    assert.equal(res.summary.totalChanges, 5);

    const priceDiff = res.entries.find((e) => e.kind === 'modified');
    assert.ok(priceDiff);
    assert.equal(priceDiff.path, '$.items[id=101].price');
    assert.equal(priceDiff.pointer, '/items/1/price');
    assert.equal(priceDiff.leftValue, 129);
    assert.equal(priceDiff.rightValue, 119);

    const patched = applyJsonPatch(JSON.parse(p.left) as JsonValue, res.patch);
    const verify = diffJsonStrings(JSON.stringify(patched), p.right, p.options);
    assert.equal(verify.ok, true);
    if (!verify.ok) return;
    assert.equal(verify.summary.identical, true);
  });

  it('type-precision preset applies epsilon, null-as-missing, case-insensitive, and multiset tags', () => {
    const p = DIFF_PRESETS['type-precision'];
    const res = diffJsonStrings(p.left, p.right, p.options);
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.summary.typeChanged, 1);
    assert.equal(res.summary.added, 1);
    assert.equal(res.summary.removed, 0);
    assert.equal(res.summary.modified, 0);
    assert.equal(res.summary.totalChanges, 2);

    const typeDiff = res.entries.find((e) => e.kind === 'type-changed');
    assert.ok(typeDiff);
    assert.equal(typeDiff.path, '$.httpCode');
    assert.equal(typeDiff.leftType, 'number');
    assert.equal(typeDiff.rightType, 'string');
  });
});

describe('Structural diff options and array matching', () => {
  it('supports numeric epsilon tolerance accurately', () => {
    const strict = diffJsonStrings('{"x":1.0001}', '{"x":1.0004}', opts({ numericEpsilon: 0 }));
    assert.equal(strict.ok, true);
    if (!strict.ok) return;
    assert.equal(strict.summary.modified, 1);

    const tolerant = diffJsonStrings(
      '{"x":1.0001}',
      '{"x":1.0004}',
      opts({ numericEpsilon: 0.001 }),
    );
    assert.equal(tolerant.ok, true);
    if (!tolerant.ok) return;
    assert.equal(tolerant.summary.identical, true);
  });

  it('treats null vs missing key as equal only when enabled', () => {
    const off = diffJsonStrings('{"a":1,"b":null}', '{"a":1}', opts({ treatNullAsMissing: false }));
    assert.equal(off.ok, true);
    if (!off.ok) return;
    assert.equal(off.summary.removed, 1);

    const on = diffJsonStrings('{"a":1,"b":null}', '{"a":1}', opts({ treatNullAsMissing: true }));
    assert.equal(on.ok, true);
    if (!on.ok) return;
    assert.equal(on.summary.identical, true);
  });

  it('compares strings case-insensitively when enabled', () => {
    const res = diffJsonStrings(
      '{"env":"PROD","code":"OK"}',
      '{"env":"prod","code":"ok"}',
      opts({ caseInsensitiveStrings: true }),
    );
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.summary.identical, true);
  });

  it('performs true multiset matching preserving duplicate counts', () => {
    const equal = diffJsonStrings(
      '["a","b","a"]',
      '["a","a","b"]',
      opts({ ignoreArrayOrder: true, arrayMatchMode: 'multiset' }),
    );
    assert.equal(equal.ok, true);
    if (!equal.ok) return;
    assert.equal(equal.summary.identical, true);

    const diffCount = diffJsonStrings(
      '["a","b","a"]',
      '["a","b","b"]',
      opts({ ignoreArrayOrder: true, arrayMatchMode: 'multiset' }),
    );
    assert.equal(diffCount.ok, true);
    if (!diffCount.ok) return;
    assert.equal(diffCount.summary.removed, 1);
    assert.equal(diffCount.summary.added, 1);
    assert.equal(diffCount.summary.unchanged, 2);
  });

  it('supports multiset matching with numeric epsilon tolerance', () => {
    const res = diffJsonStrings(
      '[1.0001, 2.5002]',
      '[2.5004, 1.0005]',
      opts({ ignoreArrayOrder: true, numericEpsilon: 0.001 }),
    );
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.summary.identical, true);
  });

  it('falls back to index matching with warning when identity key is missing or duplicated', () => {
    const dup = diffJsonStrings(
      '[{"id":1,"v":"a"},{"id":1,"v":"b"}]',
      '[{"id":1,"v":"b"},{"id":1,"v":"a"}]',
      opts({ arrayMatchMode: 'identity', identityKey: 'id' }),
    );
    assert.equal(dup.ok, true);
    if (!dup.ok) return;
    assert.equal(dup.warnings.length, 1);
    assert.equal(dup.warnings[0].code, 'identity-fallback');
  });

  it('handles identity mode removals, additions, reorders, and nested edits with exact RFC 6902 patch', () => {
    const left = JSON.stringify({
      users: [
        { id: 'u1', role: 'viewer' },
        { id: 'u2', role: 'admin' },
        { id: 'u3', role: 'editor' },
      ],
    });
    const right = JSON.stringify({
      users: [
        { id: 'u3', role: 'owner' },
        { id: 'u4', role: 'viewer' },
        { id: 'u1', role: 'viewer' },
      ],
    });
    const res = diffJsonStrings(left, right, opts({ arrayMatchMode: 'identity', identityKey: 'id' }));
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.summary.removed, 1);
    assert.equal(res.summary.added, 1);
    assert.equal(res.summary.modified, 1);
    assert.ok(res.summary.moved >= 1);

    const patched = applyJsonPatch(JSON.parse(left) as JsonValue, res.patch);
    assert.deepEqual(patched, JSON.parse(right));
  });

  it('handles index mode array truncation and growth with descending remove patch ops', () => {
    const left = '[10, 20, 30, 40]';
    const right = '[10, 25]';
    const res = diffJsonStrings(left, right, opts({ arrayMatchMode: 'index' }));
    assert.equal(res.ok, true);
    if (!res.ok) return;
    const patched = applyJsonPatch(JSON.parse(left) as JsonValue, res.patch);
    assert.deepEqual(patched, JSON.parse(right));
  });

  it('supports ignore patterns with JSONPath wildcards, deep descent, globs, and RFC 6901 pointers', () => {
    const left = JSON.stringify({
      updatedAt: 't1',
      meta: { requestId: 'r1', x_trace: '1', keep: 'a' },
      items: [{ id: 1, debug: 'old' }, { id: 2, debug: 'old2' }],
    });
    const right = JSON.stringify({
      updatedAt: 't2',
      meta: { requestId: 'r2', x_trace: '2', keep: 'a' },
      items: [{ id: 1, debug: 'new' }, { id: 2, debug: 'new2' }],
    });
    const res = diffJsonStrings(
      left,
      right,
      opts({
        ignorePaths: '$.updatedAt\n/meta/requestId, $.meta.x_*, $..debug',
      }),
    );
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.summary.identical, true);
    assert.equal(res.summary.ignored, 5);
  });

  it('handles empty objects, empty arrays, and root primitive diffs', () => {
    assert.equal(diffJsonStrings('{}', '{}').ok, true);
    const emptyArr = diffJsonStrings('[]', '[]');
    assert.equal(emptyArr.ok, true);
    if (emptyArr.ok) assert.equal(emptyArr.summary.identical, true);

    const rootDiff = diffJsonStrings('"hello"', '"world"');
    assert.equal(rootDiff.ok, true);
    if (rootDiff.ok) {
      assert.equal(rootDiff.summary.modified, 1);
      assert.deepEqual(rootDiff.patch, [{ op: 'replace', path: '', value: 'world' }]);
      assert.equal(applyJsonPatch('hello', rootDiff.patch), 'world');
    }
  });

  it('normalizes -0 to 0 in canonical JSON output', () => {
    const res = canonicalizeJson(-0, DEFAULT_DIFF_OPTIONS);
    assert.equal(res, '0');
  });
});

describe('Input validation and bounds', () => {
  it('rejects empty inputs cleanly', () => {
    const l = diffJsonStrings('   ', '{}');
    assert.equal(l.ok, false);
    if (!l.ok) assert.equal(l.error.code, 'left-empty');

    const r = diffJsonStrings('{}', '');
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.error.code, 'right-empty');
  });

  it('rejects malformed JSON with side and location', () => {
    const res = diffJsonStrings('{\n  "a": 1,\n}', '{}');
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.error.code, 'left-invalid-json');
      assert.equal(res.error.side, 'left');
      assert.ok(typeof res.error.detail === 'string');
    }
  });

  it('rejects oversized inputs exceeding MAX_INPUT_CHARS', () => {
    const big = `"${'a'.repeat(MAX_INPUT_CHARS + 5)}"`;
    const res = diffJsonStrings(big, '""');
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.error.code, 'left-too-large');
  });

  it('rejects deeply nested JSON exceeding MAX_DEPTH', () => {
    const deep = `${'['.repeat(MAX_DEPTH + 4)}1${']'.repeat(MAX_DEPTH + 4)}`;
    const res = diffJsonStrings(deep, deep);
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.error.code, 'max-depth');
  });

  it('rejects negative or non-finite numeric epsilon', () => {
    const neg = diffJsonStrings('{}', '{}', opts({ numericEpsilon: -0.1 }));
    assert.equal(neg.ok, false);
    if (!neg.ok) assert.equal(neg.error.code, 'invalid-epsilon');

    const nan = diffJsonStrings('{}', '{}', opts({ numericEpsilon: Number.NaN }));
    assert.equal(nan.ok, false);
    if (!nan.ok) assert.equal(nan.error.code, 'invalid-epsilon');
  });

  it('validates ignore pattern syntax and count limit', () => {
    const bad = parseIgnorePatterns('$.items[abc]');
    assert.equal(bad.ok, false);
    if (!bad.ok) assert.equal(bad.error.code, 'invalid-ignore-pattern');

    const tooMany = Array.from({ length: MAX_IGNORE_PATTERNS + 1 }, (_, i) => `$.k${i}`).join(',');
    const over = parseIgnorePatterns(tooMany);
    assert.equal(over.ok, false);
    if (!over.ok) assert.equal(over.error.code, 'too-many-ignore-patterns');
  });

  it('formats and optionally sorts JSON text', () => {
    const res = formatJsonText('{"z":1,"a":2}', true);
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.formatted, '{\n  "a": 2,\n  "z": 1\n}');
  });
});
