import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMatrixCsv,
  MAX_CRITERIA,
  MAX_HASH_LENGTH,
  MAX_LABEL,
  MAX_OPTIONS,
  MAX_SCORE,
  MAX_WEIGHT,
  MIN_SCORE,
  MIN_WEIGHT,
  nextMatrixId,
  parseMatrix,
  scoreMatrix,
  serializeMatrix,
  type MatrixState,
} from '../src/apps/decision-matrix/matrix.ts';

const WORKED_EXAMPLE: MatrixState = {
  criteria: [
    { id: 'c1', name: 'Price & value', weight: 8 },
    { id: 'c2', name: 'Performance', weight: 9 },
    { id: 'c3', name: 'Battery life', weight: 7 },
    { id: 'c4', name: 'Portability', weight: 6 },
  ],
  options: [
    { id: 'o1', name: 'Ultrabook Air', scores: [7, 8, 9, 10] },
    { id: 'o2', name: 'Pro Workstation', scores: [4, 10, 6, 5] },
    { id: 'o3', name: 'Budget Plus', scores: [9, 6, 7, 7] },
  ],
};

test('scoreMatrix matches worked 3x4 laptop example exactly', () => {
  const ranked = scoreMatrix(WORKED_EXAMPLE);
  assert.equal(ranked.length, 3);

  assert.equal(ranked[0].id, 'o1');
  assert.equal(ranked[0].name, 'Ultrabook Air');
  assert.equal(ranked[0].weightedTotal, 251);
  assert.equal(ranked[0].maxPossible, 300);
  assert.ok(Math.abs(ranked[0].pct - (251 / 300) * 100) < 1e-9);
  assert.equal(ranked[0].rank, 1);

  assert.equal(ranked[1].id, 'o3');
  assert.equal(ranked[1].name, 'Budget Plus');
  assert.equal(ranked[1].weightedTotal, 217);
  assert.equal(ranked[1].maxPossible, 300);
  assert.ok(Math.abs(ranked[1].pct - (217 / 300) * 100) < 1e-9);
  assert.equal(ranked[1].rank, 2);

  assert.equal(ranked[2].id, 'o2');
  assert.equal(ranked[2].name, 'Pro Workstation');
  assert.equal(ranked[2].weightedTotal, 194);
  assert.equal(ranked[2].maxPossible, 300);
  assert.ok(Math.abs(ranked[2].pct - (194 / 300) * 100) < 1e-9);
  assert.equal(ranked[2].rank, 3);
});

test('scoreMatrix assigns identical ranks on ties and skips subsequent ranks', () => {
  const state: MatrixState = {
    criteria: [
      { id: 'c1', name: 'Speed', weight: 6 },
      { id: 'c2', name: 'Cost', weight: 4 },
    ],
    options: [
      { id: 'o1', name: 'Alpha', scores: [8, 5] }, // 48 + 20 = 68
      { id: 'o2', name: 'Beta', scores: [6, 8] }, // 36 + 32 = 68
      { id: 'o3', name: 'Gamma', scores: [5, 5] }, // 30 + 20 = 50
      { id: 'o4', name: 'Delta', scores: [5, 5] }, // 50
    ],
  };

  const ranked = scoreMatrix(state);
  assert.deepEqual(
    ranked.map((r) => ({ id: r.id, total: r.weightedTotal, rank: r.rank })),
    [
      { id: 'o1', total: 68, rank: 1 },
      { id: 'o2', total: 68, rank: 1 },
      { id: 'o3', total: 50, rank: 3 },
      { id: 'o4', total: 50, rank: 3 },
    ],
  );
});

test('scoreMatrix handles min/max scores and decimal precision cleanly', () => {
  const state: MatrixState = {
    criteria: [
      { id: 'c1', name: 'Quality', weight: 3 },
      { id: 'c2', name: 'Support', weight: 7 },
    ],
    options: [
      { id: 'o1', name: 'Perfect', scores: [10, 10] },
      { id: 'o2', name: 'Zero', scores: [0, 0] },
      { id: 'o3', name: 'Decimal', scores: [7.1, 8.2] },
    ],
  };

  const ranked = scoreMatrix(state);
  assert.equal(ranked[0].weightedTotal, 100);
  assert.equal(ranked[0].pct, 100);
  assert.equal(ranked[1].weightedTotal, 78.7);
  assert.equal(ranked[2].weightedTotal, 0);
  assert.equal(ranked[2].pct, 0);
});

test('serializeMatrix and parseMatrix round-trip worked example, Unicode, and boundaries', () => {
  const encoded = serializeMatrix(WORKED_EXAMPLE);
  assert.match(encoded, /^[A-Za-z0-9\-_]+$/);
  assert.ok(encoded.length <= MAX_HASH_LENGTH);

  const decoded = parseMatrix(encoded);
  assert.deepEqual(decoded, WORKED_EXAMPLE);

  const decodedWithHash = parseMatrix('#' + encoded);
  assert.deepEqual(decodedWithHash, WORKED_EXAMPLE);

  const unicodeBoundary: MatrixState = {
    criteria: Array.from({ length: MAX_CRITERIA }, (_, i) => ({
      id: `c${i + 1}`,
      name: (i === 0 ? 'Giá cả hợp lý — ' : `Tiêu chí ${i + 1} `).padEnd(MAX_LABEL, 'x').slice(0, MAX_LABEL),
      weight: i === 0 ? MIN_WEIGHT : i === MAX_CRITERIA - 1 ? MAX_WEIGHT : 5,
    })),
    options: Array.from({ length: MAX_OPTIONS }, (_, i) => ({
      id: `o${i + 1}`,
      name: `Phương án ${i + 1}`.slice(0, MAX_LABEL),
      scores: Array.from({ length: MAX_CRITERIA }, (_, j) =>
        j === 0 ? MIN_SCORE : j === MAX_CRITERIA - 1 ? MAX_SCORE : 6.5,
      ),
    })),
  };

  const encodedUnicode = serializeMatrix(unicodeBoundary);
  assert.ok(encodedUnicode.length <= MAX_HASH_LENGTH);
  assert.deepEqual(parseMatrix(encodedUnicode), unicodeBoundary);
});

test('share links round-trip the largest form-valid matrix with long CJK names and decimals', () => {
  // 3-byte UTF-8 names at the 60-unit limit, plus scores and weights with many decimal digits.
  const heavy: MatrixState = {
    criteria: Array.from({ length: MAX_CRITERIA }, (_, i) => ({
      id: `c${i + 1}`,
      name: '中'.repeat(MAX_LABEL),
      weight: 1 + i * 0.9 + 1 / 3,
    })),
    options: Array.from({ length: MAX_OPTIONS }, (_, i) => ({
      id: `o${i + 1}`,
      name: '文'.repeat(MAX_LABEL),
      scores: Array.from({ length: MAX_CRITERIA }, (_, j) =>
        Math.min(MAX_SCORE, ((i + 1) * (j + 1)) / 9.7),
      ),
    })),
  };

  const encoded = serializeMatrix(heavy);
  assert.ok(encoded.length <= MAX_HASH_LENGTH, `share link is ${encoded.length} characters`);
  assert.deepEqual(parseMatrix(encoded), heavy);
});

test('serializeMatrix never cuts an emoji in half at the 60-unit name limit', () => {
  const state: MatrixState = {
    criteria: [{ id: 'c1', name: 'x'.repeat(MAX_LABEL - 1) + '😀', weight: 5 }],
    options: [{ id: 'o1', name: '😀'.repeat(40), scores: [7] }],
  };

  const decoded = parseMatrix(serializeMatrix(state));
  assert.ok(decoded);
  assert.equal(decoded.criteria[0].name, 'x'.repeat(MAX_LABEL - 1));
  assert.equal(decoded.options[0].name, '😀'.repeat(MAX_LABEL / 2));
});

test('serializeMatrix strips non-allowlisted properties from runtime objects', () => {
  const polluted = {
    criteria: [{ id: 'c1', name: 'Cost', weight: 5, extra: 'drop-me' }],
    options: [{ id: 'o1', name: 'Choice A', scores: [7], secret: 123 }],
    extraTop: true,
  } as unknown as MatrixState;

  const encoded = serializeMatrix(polluted);
  const decoded = parseMatrix(encoded);
  assert.deepEqual(decoded, {
    criteria: [{ id: 'c1', name: 'Cost', weight: 5 }],
    options: [{ id: 'o1', name: 'Choice A', scores: [7] }],
  });
});

function encodeRawPayload(payload: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

test('parseMatrix rejects malformed, oversized, out-of-bounds, and unallowlisted hashes', () => {
  const validPayload = {
    criteria: [{ name: 'Cost', weight: 5 }],
    options: [{ name: 'Option A', scores: [8] }],
  };
  const validHash = encodeRawPayload(validPayload);

  const invalidHashes = [
    '',
    '#',
    '##' + validHash,
    'not-valid-base64!',
    'abc+def/ghi=',
    'a', // invalid base64 length mod 4 === 1
    'A'.repeat(MAX_HASH_LENGTH + 1),
    '#' + 'A'.repeat(MAX_HASH_LENGTH),
    encodeRawPayload('just a string'),
    encodeRawPayload([1, 2, 3]),
    encodeRawPayload({ ...validPayload, extra: 1 }),
    encodeRawPayload({ criteria: validPayload.criteria }),
    encodeRawPayload({ criteria: [], options: validPayload.options }),
    encodeRawPayload({
      criteria: Array.from({ length: MAX_CRITERIA + 1 }, (_, i) => ({ name: `C${i}`, weight: 5 })),
      options: [{ name: 'O1', scores: Array(MAX_CRITERIA + 1).fill(5) }],
    }),
    encodeRawPayload({ criteria: validPayload.criteria, options: [] }),
    encodeRawPayload({
      criteria: validPayload.criteria,
      options: Array.from({ length: MAX_OPTIONS + 1 }, (_, i) => ({ name: `O${i}`, scores: [5] })),
    }),
    encodeRawPayload({
      criteria: [{ name: 'Cost', weight: 5, extra: 'nope' }],
      options: validPayload.options,
    }),
    encodeRawPayload({
      criteria: validPayload.criteria,
      options: [{ name: 'Option A', scores: [8], extra: 'nope' }],
    }),
    encodeRawPayload({
      criteria: [{ name: 'x'.repeat(MAX_LABEL + 1), weight: 5 }],
      options: validPayload.options,
    }),
    encodeRawPayload({
      criteria: validPayload.criteria,
      options: [{ name: 'x'.repeat(MAX_LABEL + 1), scores: [8] }],
    }),
    encodeRawPayload({
      criteria: [{ name: 'Cost', weight: MIN_WEIGHT - 1 }],
      options: validPayload.options,
    }),
    encodeRawPayload({
      criteria: [{ name: 'Cost', weight: MAX_WEIGHT + 1 }],
      options: validPayload.options,
    }),
    encodeRawPayload({
      criteria: [{ name: 'Cost', weight: '5' }],
      options: validPayload.options,
    }),
    encodeRawPayload({
      criteria: validPayload.criteria,
      options: [{ name: 'Option A', scores: [MIN_SCORE - 0.1] }],
    }),
    encodeRawPayload({
      criteria: validPayload.criteria,
      options: [{ name: 'Option A', scores: [MAX_SCORE + 0.1] }],
    }),
    encodeRawPayload({
      criteria: validPayload.criteria,
      options: [{ name: 'Option A', scores: [8, 9] }], // mismatched score count
    }),
  ];

  for (const bad of invalidHashes) {
    assert.equal(parseMatrix(bad), null, `Expected null for invalid hash: ${bad.slice(0, 48)}`);
  }
});

test('buildMatrixCsv outputs ranked rows and RFC 4180 escapes special characters', () => {
  const state: MatrixState = {
    criteria: [
      { id: 'c1', name: 'Price, Total', weight: 6 },
      { id: 'c2', name: 'Build "Quality"', weight: 4 },
    ],
    options: [
      { id: 'o1', name: 'Plan "A", Basic', scores: [5, 5] }, // 30 + 20 = 50
      { id: 'o2', name: 'Plan B', scores: [9, 8] }, // 54 + 32 = 86
    ],
  };

  const ranked = scoreMatrix(state);
  const csv = buildMatrixCsv(state, ranked, {
    option: 'Option',
    total: 'Weighted score',
    pct: 'Score %',
  });

  const lines = csv.split('\n');
  assert.equal(lines.length, 3);
  assert.equal(lines[0], 'Option,"Price, Total (6)","Build ""Quality"" (4)",Weighted score,Score %');
  assert.equal(lines[1], 'Plan B,9,8,86 / 100,86.0%');
  assert.equal(lines[2], '"Plan ""A"", Basic",5,5,50 / 100,50.0%');
});

test('buildMatrixCsv prefixes formula-like names so spreadsheets show them as text', () => {
  const state: MatrixState = {
    criteria: [{ id: 'c1', name: '=cmd|x', weight: 5 }],
    options: [
      { id: 'o1', name: '=HYPERLINK("https://example.com")', scores: [9] },
      { id: 'o2', name: '+1 plan', scores: [4] },
      { id: 'o3', name: '-cost plan', scores: [3] },
      { id: 'o4', name: '@team', scores: [2] },
      { id: 'o5', name: '1+1 plan', scores: [1] },
      { id: 'o6', name: 'Plan A', scores: [0] },
    ],
  };
  const csv = buildMatrixCsv(state, scoreMatrix(state), {
    option: 'Option',
    total: 'Total',
    pct: 'Pct',
  });
  const lines = csv.split('\n');
  assert.equal(lines.length, 7);
  assert.equal(lines[0], "Option,'=cmd|x (5),Total,Pct");
  assert.equal(lines[1], '"\'=HYPERLINK(""https://example.com"")",9,45 / 50,90.0%');
  assert.equal(lines[2], "'+1 plan,4,20 / 50,40.0%");
  assert.equal(lines[3], "'-cost plan,3,15 / 50,30.0%");
  assert.equal(lines[4], "'@team,2,10 / 50,20.0%");
  // A formula character that is not the first character, and ordinary names, stay unchanged.
  assert.equal(lines[5], '1+1 plan,1,5 / 50,10.0%');
  assert.equal(lines[6], 'Plan A,0,0 / 50,0.0%');
});

test('nextMatrixId picks lowest unused sequential id', () => {
  assert.equal(nextMatrixId('c', []), 'c1');
  assert.equal(nextMatrixId('c', ['c1', 'c2', 'c4']), 'c3');
  assert.equal(nextMatrixId('o', ['o1', 'o2']), 'o3');
});
