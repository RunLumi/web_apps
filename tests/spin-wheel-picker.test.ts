import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_FULL_ROTATIONS,
  HASH_PREFIX,
  MAX_ENTRIES,
  MAX_HASH_LENGTH,
  MAX_LABEL_LENGTH,
  MAX_WEIGHT,
  MIN_ENTRIES,
  MIN_WEIGHT,
  WHEEL_PALETTE,
  assignPaletteColor,
  buildSlicePath,
  buildSlices,
  computeSpinPlan,
  decodeWheelState,
  easeOutCubic,
  encodeWheelState,
  formatEntriesText,
  formatProbability,
  getPointerAngle,
  getSliceIndexAtRotation,
  normalizeAngle,
  parseEntries,
  pickTextColor,
  polarToCartesian,
  shuffleEntries,
} from '../src/apps/spin-wheel-picker/wheel.ts';

function seqRng(values: number[]): () => number {
  let index = 0;
  return () => {
    const value = values[index % values.length];
    index += 1;
    return value;
  };
}

test('parseEntries parses equal, weighted, decimal, and colon-containing labels', () => {
  const result = parseEntries('Pizza:3\nTacos:1\nSushi:2.5\nWatch: Star Wars\nMovie: Dune:2\n\n');
  assert.equal(result.ok, true);
  assert.equal(result.entries.length, 5);
  assert.equal(result.totalWeight, 9.5);
  assert.deepEqual(
    result.entries.map((entry) => ({ label: entry.label, weight: entry.weight })),
    [
      { label: 'Pizza', weight: 3 },
      { label: 'Tacos', weight: 1 },
      { label: 'Sushi', weight: 2.5 },
      { label: 'Watch: Star Wars', weight: 1 },
      { label: 'Movie: Dune', weight: 2 },
    ],
  );
  assert.equal(
    formatEntriesText(result.entries),
    'Pizza:3\nTacos\nSushi:2.5\nWatch: Star Wars\nMovie: Dune:2',
  );
});

test('parseEntries rejects empty, too few, too many, invalid weights, and overlong labels', () => {
  assert.deepEqual(parseEntries('   \n  '), { ok: false, error: 'empty' });
  assert.deepEqual(parseEntries('Only one'), { ok: false, error: 'tooFew' });

  const tooMany = Array.from({ length: MAX_ENTRIES + 1 }, (_, i) => `Opt ${i + 1}`).join('\n');
  const tooManyRes = parseEntries(tooMany);
  assert.equal(tooManyRes.ok, false);
  assert.equal(tooManyRes.error, 'tooMany');

  const exactMax = Array.from({ length: MAX_ENTRIES }, (_, i) => `Opt ${i + 1}`).join('\n');
  const exactMaxRes = parseEntries(exactMax);
  assert.equal(exactMaxRes.ok, true);
  assert.equal(exactMaxRes.entries.length, MAX_ENTRIES);

  for (const badWeight of ['0', '-2', String(MIN_WEIGHT - 0.05), String(MAX_WEIGHT + 1)]) {
    const res = parseEntries(`Pizza:${badWeight}\nSushi`);
    assert.equal(res.ok, false);
    assert.equal(res.error, 'invalidWeight');
    assert.equal(res.line, 1);
  }

  const emptyBeforeColon = parseEntries(':3\nSushi');
  assert.equal(emptyBeforeColon.ok, false);
  assert.equal(emptyBeforeColon.error, 'invalidWeight');

  const overlong = `${'A'.repeat(MAX_LABEL_LENGTH + 1)}\nValid`;
  const overlongRes = parseEntries(overlong);
  assert.equal(overlongRes.ok, false);
  assert.equal(overlongRes.error, 'labelTooLong');
});

test('worked example: Pizza:3, Tacos:1, Sushi:2 geometry and exact 2220deg rotation', () => {
  const parsed = parseEntries('Pizza:3\nTacos:1\nSushi:2');
  assert.equal(parsed.ok, true);
  assert.equal(parsed.totalWeight, 6);

  const slices = buildSlices(parsed.entries);
  assert.equal(slices.length, 3);

  assert.equal(slices[0].startAngle, 0);
  assert.equal(slices[0].endAngle, 180);
  assert.equal(slices[0].sweepAngle, 180);
  assert.equal(slices[0].midAngle, 90);
  assert.equal(formatProbability(slices[0].probability), '50%');

  assert.equal(slices[1].startAngle, 180);
  assert.equal(slices[1].endAngle, 240);
  assert.equal(slices[1].sweepAngle, 60);
  assert.equal(slices[1].midAngle, 210);
  assert.equal(formatProbability(slices[1].probability), '16.7%');

  assert.equal(slices[2].startAngle, 240);
  assert.equal(slices[2].endAngle, 360);
  assert.equal(slices[2].sweepAngle, 120);
  assert.equal(slices[2].midAngle, 300);
  assert.equal(formatProbability(slices[2].probability), '33.3%');

  const totalSweep = slices.reduce((sum, slice) => sum + slice.sweepAngle, 0);
  assert.equal(totalSweep, 360);

  // Pick Sushi (cumulative: 0.5 + 0.1666... = 0.6666...; uWinner = 0.9 hits Sushi).
  // Target midpoint 300deg inside [242.5, 357.5] corresponds to uOffset = 0.5.
  const plan = computeSpinPlan(
    slices,
    0,
    { fullRotations: DEFAULT_FULL_ROTATIONS },
    seqRng([0.9, 0.5]),
  );
  assert.ok(plan);
  assert.equal(plan.winnerIndex, 2);
  assert.equal(plan.winner.label, 'Sushi');
  assert.equal(plan.targetAngle, 300);
  assert.equal(plan.finalRotation, 2220);
  assert.equal(getPointerAngle(plan.finalRotation), 300);
  assert.equal(getSliceIndexAtRotation(slices, plan.finalRotation), 2);
});

test('buildSlices always sums to exactly 360deg and handles 1-entry full circle', () => {
  const equal3 = parseEntries('A\nB\nC');
  assert.equal(equal3.ok, true);
  const slices3 = buildSlices(equal3.entries);
  assert.equal(slices3[slices3.length - 1].endAngle, 360);
  assert.equal(
    slices3.reduce((sum, s) => sum + s.sweepAngle, 0),
    360,
  );

  const primeEntries = Array.from({ length: 13 }, (_, i) => ({
    id: `p-${i}`,
    label: `Item ${i + 1}`,
    weight: (i % 4) * 0.3 + 0.1,
  }));
  const slices13 = buildSlices(primeEntries);
  assert.equal(slices13[0].startAngle, 0);
  assert.equal(slices13[12].endAngle, 360);
  for (let i = 1; i < slices13.length; i += 1) {
    assert.equal(slices13[i].startAngle, slices13[i - 1].endAngle);
  }

  // Single slice (elimination remainder) uses two semicircular SVG arcs.
  const singlePath = buildSlicePath(200, 200, 178, 0, 360);
  assert.equal((singlePath.match(/ A /g) ?? []).length, 2);

  // Cardinal angles: 0deg = 12 o'clock, 90deg = 3 o'clock, 180deg = 6 o'clock, 270deg = 9 o'clock.
  const top = polarToCartesian(200, 200, 100, 0);
  assert.ok(Math.abs(top.x - 200) < 1e-9 && Math.abs(top.y - 100) < 1e-9);
  const right = polarToCartesian(200, 200, 100, 90);
  assert.ok(Math.abs(right.x - 300) < 1e-9 && Math.abs(right.y - 200) < 1e-9);
});

test('computeSpinPlan aligns winnerIndex and finalRotation across arbitrary starts and turns', () => {
  const parsed = parseEntries('Alpha:5\nBeta:1\nGamma:2\nDelta:3\nEpsilon:0.5');
  assert.equal(parsed.ok, true);
  const slices = buildSlices(parsed.entries);

  const startingAngles = [0, 37.5, 180, 359.9, 1450.25, -120];
  const winnerDraws = [0, 0.25, 0.48, 0.55, 0.72, 0.94, 0.999];
  const offsetDraws = [0, 0.15, 0.5, 0.85, 0.999];

  for (const startRot of startingAngles) {
    for (const uWin of winnerDraws) {
      for (const uOff of offsetDraws) {
        const plan = computeSpinPlan(
          slices,
          startRot,
          { fullRotations: 5 },
          seqRng([uWin, uOff]),
        );
        assert.ok(plan);
        assert.ok(plan.deltaRotation >= 5 * 360);
        assert.equal(
          getSliceIndexAtRotation(slices, plan.finalRotation),
          plan.winnerIndex,
        );
        assert.ok(plan.targetAngle >= slices[plan.winnerIndex].startAngle);
        assert.ok(plan.targetAngle < slices[plan.winnerIndex].endAngle);
      }
    }
  }

  // Default Web Crypto CSPRNG spin sanity check.
  for (let i = 0; i < 25; i += 1) {
    const plan = computeSpinPlan(slices, i * 173.4);
    assert.ok(plan);
    assert.equal(getSliceIndexAtRotation(slices, plan.finalRotation), plan.winnerIndex);
    assert.ok(plan.winnerIndex >= 0 && plan.winnerIndex < slices.length);
  }
});

test('angle normalization and easeOutCubic bounds', () => {
  assert.equal(normalizeAngle(-90), 270);
  assert.equal(normalizeAngle(725), 5);
  assert.equal(easeOutCubic(-1), 0);
  assert.equal(easeOutCubic(0), 0);
  assert.equal(easeOutCubic(0.5), 0.875);
  assert.equal(easeOutCubic(1), 1);
  assert.equal(easeOutCubic(2), 1);
});

test('palette colors prevent seam collisions and pick accessible text foregrounds', () => {
  assert.equal(pickTextColor('#f59e0b'), '#0f172a');
  assert.equal(pickTextColor('#2563eb'), '#ffffff');
  assert.equal(pickTextColor('#4f46e5'), '#ffffff');

  // When count = paletteSize + 1, final slice would normally wrap to palette[0].
  const count = WHEEL_PALETTE.length + 1;
  assert.notEqual(assignPaletteColor(0, count), assignPaletteColor(count - 1, count));
});

test('shuffleEntries preserves all elements and handles injectable RNG', () => {
  const input = ['A', 'B', 'C', 'D', 'E'];
  const shuffled = shuffleEntries(input, seqRng([0.1, 0.7, 0.3, 0.9]));
  assert.equal(shuffled.length, input.length);
  assert.deepEqual([...shuffled].sort(), [...input].sort());
  // Original array is untouched.
  assert.deepEqual(input, ['A', 'B', 'C', 'D', 'E']);
});

test('URL hash encodeWheelState and decodeWheelState round-trip Vietnamese & weights', () => {
  const parsed = parseEntries('Phở bò:3\nCơm tấm:1.5\nBún chả\nGỏi cuốn:2');
  assert.equal(parsed.ok, true);

  const hash = encodeWheelState(parsed.entries, true);
  assert.ok(hash);
  assert.ok(hash.startsWith(HASH_PREFIX));
  const token = hash.slice(HASH_PREFIX.length);
  assert.ok(!token.includes('+') && !token.includes('/') && !token.includes('='));

  const decoded = decodeWheelState(`#${hash}`);
  assert.deepEqual(decoded, {
    v: 1,
    entries: ['Phở bò:3', 'Cơm tấm:1.5', 'Bún chả', 'Gỏi cuốn:2'],
    removeAfterSpin: true,
  });

  // Also works when removeAfterSpin is false.
  const hashKeep = encodeWheelState(parsed.entries, false);
  assert.ok(hashKeep);
  const decodedKeep = decodeWheelState(hashKeep);
  assert.deepEqual(decodedKeep, {
    v: 1,
    entries: ['Phở bò:3', 'Cơm tấm:1.5', 'Bún chả', 'Gỏi cuốn:2'],
    removeAfterSpin: false,
  });
});

test('decodeWheelState rejects malformed, tampered, oversized, and out-of-bounds hashes', () => {
  assert.equal(decodeWheelState(''), null);
  assert.equal(decodeWheelState('#other=abc'), null);
  assert.equal(decodeWheelState('#wheel=!!!not-base64!!!'), null);
  assert.equal(decodeWheelState(`#wheel=${'A'.repeat(MAX_HASH_LENGTH)}`), null);

  const encodeRaw = (obj: unknown): string => {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    let bin = '';
    for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
    const token = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
    return `#wheel=${token}`;
  };

  assert.equal(decodeWheelState(encodeRaw({ v: 2, e: ['A', 'B'] })), null);
  assert.equal(decodeWheelState(encodeRaw({ v: 1, e: ['Only one'] })), null);
  assert.equal(decodeWheelState(encodeRaw({ v: 1, e: ['A:0', 'B'] })), null);
  assert.equal(decodeWheelState(encodeRaw({ v: 1, e: ['A', 'B'], r: 'yes' })), null);
  assert.equal(
    decodeWheelState(
      encodeRaw({
        v: 1,
        e: Array.from({ length: MAX_ENTRIES + 1 }, (_, i) => `X${i}`),
      }),
    ),
    null,
  );
  assert.equal(MIN_ENTRIES, 2);
});
