import assert from 'node:assert/strict';
import test from 'node:test';
import {
  bytesToBinary,
  bytesToHex,
  bytesToUlid,
  bytesToUuid,
  DEFAULT_FORMAT_OPTIONS,
  formatIdentifiers,
  formatUtcDateTimeInput,
  generateBatch,
  generateUlid,
  generateUuidV4,
  generateUuidV7,
  getExportFileMeta,
  hexToBytes,
  inspectIdentifier,
  isValidUlid,
  MAX_BULK_COUNT,
  MAX_UNIX_MS_48BIT,
  MAX_UUID,
  NIL_UUID,
  normalizeUuidInput,
  parseUtcDateTimeInput,
  ulidToBytes,
  ulidToUuid,
  unescapeSeparator,
  uuidToBytes,
  uuidToUlid,
  validateGenerateParams,
  type RngFn,
} from '../src/apps/uuid-ulid-bulk-generator/identifiers.ts';

function makeDeterministicRng(seed = 0x12): RngFn {
  let state = seed & 0xff;
  return (len: number) => {
    const out = new Uint8Array(len);
    for (let i = 0; i < len; i += 1) {
      state = (state * 73 + 41) & 0xff;
      out[i] = state;
    }
    return out;
  };
}

function makeConstantRng(byteVal: number): RngFn {
  return (len: number) => new Uint8Array(len).fill(byteVal & 0xff);
}

test('RFC 9562 UUID v4 sets version 4 and variant 10xx', () => {
  const uuid = generateUuidV4(makeConstantRng(0xff));
  assert.equal(uuid, 'ffffffff-ffff-4fff-bfff-ffffffffffff');
  const bytes = uuidToBytes(uuid);
  assert.equal((bytes[6] >> 4) & 0x0f, 4);
  assert.equal((bytes[8] >> 6) & 0x03, 0b10);

  const uuidZero = generateUuidV4(makeConstantRng(0x00));
  assert.equal(uuidZero, '00000000-0000-4000-8000-000000000000');
});

test('RFC 9562 Appendix B.2 UUID v7 test vector inspection & lossless ULID conversion', () => {
  // RFC 9562 Section 5.7 / Appendix A.6 reference UUIDv7:
  // timestamp 0x017F22E279B0 = 1645557742000 ms = 2022-02-22T19:22:22.000Z
  const rfcV7 = '017f22e2-79b0-7cc3-98c4-dc0c0c07398f';
  const res = inspectIdentifier(rfcV7, 1645557742000 + 60_000);
  assert.equal(res.valid, true);
  if (!res.valid) return;

  assert.equal(res.detectedFormat, 'uuid');
  assert.equal(res.version, 7);
  assert.equal(res.versionLabelKey, 'verV7');
  assert.equal(res.variantKey, 'variantRfc');
  assert.equal(res.variantBits, '10xx');
  assert.equal(res.timestampMs, 1645557742000);
  assert.equal(res.timestampIso, '2022-02-22T19:22:22.000Z');
  assert.equal(res.relativeOffsetMs, -60_000);

  // rand_a = 0xcc3 = 3267
  const randAField = res.extraFields.find((f) => f.labelKey === 'fieldRandA');
  assert.equal(randAField?.value, '0xcc3 (3267)');

  // Segment bit lengths sum exactly to 128
  const totalBits = res.segments.reduce((acc, s) => acc + s.bitCount, 0);
  assert.equal(totalBits, 128);

  // Lossless UUID <-> ULID round trip
  const ulid = uuidToUlid(rfcV7);
  assert.equal(ulid.length, 26);
  assert.equal(isValidUlid(ulid), true);
  assert.equal(ulidToUuid(ulid), rfcV7);

  // Inspecting the ULID produces the exact same timestamp & canonical UUID
  const ulidRes = inspectIdentifier(ulid, 1645557742000);
  assert.equal(ulidRes.valid, true);
  if (!ulidRes.valid) return;
  assert.equal(ulidRes.detectedFormat, 'ulid');
  assert.equal(ulidRes.canonicalUuid, rfcV7);
  assert.equal(ulidRes.timestampMs, 1645557742000);
  assert.equal(ulidRes.timestampIso, '2022-02-22T19:22:22.000Z');
});

test('RFC 9562 UUID v1 and UUID v6 Gregorian timestamp decoding', () => {
  // RFC 9562 Appendix A.1 UUIDv1: C232AB00-9414-11EC-B3C8-9F6BDECED846
  // Timestamp: Tuesday, February 22, 2022 2:22:22.000000 PM GMT-05:00 -> 2022-02-22T19:22:22.000Z
  const v1 = 'C232AB00-9414-11EC-B3C8-9F6BDECED846';
  const r1 = inspectIdentifier(v1);
  assert.equal(r1.valid, true);
  if (!r1.valid) return;
  assert.equal(r1.version, 1);
  assert.equal(r1.timestampIso, '2022-02-22T19:22:22.000Z');
  assert.equal(r1.extraFields.find((f) => f.labelKey === 'fieldNode')?.value, '9f:6b:de:ce:d8:46');
  assert.equal(r1.extraFields.find((f) => f.labelKey === 'fieldClockSeq')?.value, '0x33c8 (13256)');
  assert.equal(r1.segments.reduce((acc, s) => acc + s.bitCount, 0), 128);

  // RFC 9562 Appendix A.5 UUIDv6: 1EC9414C-232A-6B00-B3C8-9F6BDECED846
  const v6 = '1EC9414C-232A-6B00-B3C8-9F6BDECED846';
  const r6 = inspectIdentifier(v6);
  assert.equal(r6.valid, true);
  if (!r6.valid) return;
  assert.equal(r6.version, 6);
  assert.equal(r6.timestampIso, '2022-02-22T19:22:22.000Z');
  assert.equal(r6.segments.reduce((acc, s) => acc + s.bitCount, 0), 128);
});

test('NIL and MAX UUIDs inspect and convert cleanly', () => {
  const nilRes = inspectIdentifier(NIL_UUID);
  assert.equal(nilRes.valid, true);
  if (!nilRes.valid) return;
  assert.equal(nilRes.isNil, true);
  assert.equal(nilRes.versionLabelKey, 'verNil');
  assert.equal(nilRes.canonicalUlid, '00000000000000000000000000');

  const maxRes = inspectIdentifier(MAX_UUID);
  assert.equal(maxRes.valid, true);
  if (!maxRes.valid) return;
  assert.equal(maxRes.isMax, true);
  assert.equal(maxRes.versionLabelKey, 'verMax');
  assert.equal(maxRes.canonicalUlid, '7ZZZZZZZZZZZZZZZZZZZZZZZZZ');
});

test('UUID v3, v5, v8 and non-RFC variants inspect accurately', () => {
  const v3 = 'a3bb189e-8bf9-3888-9912-ace4e6543002';
  const r3 = inspectIdentifier(v3);
  assert.equal(r3.valid, true);
  if (r3.valid) {
    assert.equal(r3.version, 3);
    assert.equal(r3.versionLabelKey, 'verV3');
    assert.equal(r3.timestampMs, null);
  }

  const v5 = '886313e1-3b8a-5372-9b90-0c9aee199e5d';
  const r5 = inspectIdentifier(v5);
  assert.equal(r5.valid, true);
  if (r5.valid) {
    assert.equal(r5.version, 5);
    assert.equal(r5.versionLabelKey, 'verV5');
  }

  const v8 = '320c3d4d-cc00-875b-8ec9-32d5f69181c0';
  const r8 = inspectIdentifier(v8);
  assert.equal(r8.valid, true);
  if (r8.valid) {
    assert.equal(r8.version, 8);
    assert.equal(r8.versionLabelKey, 'verV8');
    assert.equal(r8.segments.reduce((acc, s) => acc + s.bitCount, 0), 128);
  }
});

test('UUID v7 monotonic generation guarantees strict sort order and reports overflow', () => {
  const fixedTs = 1700000000000;
  const batch = generateBatch({
    kind: 'uuidv7',
    count: MAX_BULK_COUNT,
    timestampMs: fixedTs,
    monotonic: true,
    rng: makeConstantRng(0xaa),
  });
  assert.equal(batch.items.length, MAX_BULK_COUNT);
  assert.equal(batch.isStrictlySorted, true);
  assert.ok(batch.timestampOverflows >= 1, '5000 IDs at fixed ms must overflow 12-bit rand_a');
  assert.equal(batch.finalTimestampMs, fixedTs + batch.timestampOverflows);

  for (let i = 1; i < batch.items.length; i += 1) {
    assert.ok(batch.items[i].value > batch.items[i - 1].value);
  }
});

test('ULID generation supports monotonic sub-ms increments and 80-bit rollover', () => {
  const fixedTs = 1700000000000;
  const batch = generateBatch({
    kind: 'ulid',
    count: 250,
    timestampMs: fixedTs,
    monotonic: true,
    rng: makeDeterministicRng(7),
  });
  assert.equal(batch.items.length, 250);
  assert.equal(batch.isStrictlySorted, true);
  assert.equal(batch.timestampOverflows, 0);
  for (const item of batch.items) {
    assert.equal(isValidUlid(item.value), true);
    assert.equal(item.value.length, 26);
  }

  // Force 80-bit overflow on second item using all-0xff RNG
  const overflowBatch = generateBatch({
    kind: 'ulid',
    count: 2,
    timestampMs: fixedTs,
    monotonic: true,
    rng: makeConstantRng(0xff),
  });
  assert.equal(overflowBatch.timestampOverflows, 1);
  assert.equal(overflowBatch.finalTimestampMs, fixedTs + 1);
  assert.equal(overflowBatch.isStrictlySorted, true);
});

test('Single UUID v7 and ULID encode custom timestamps accurately', () => {
  const ts = 1735689600123; // 2025-01-01T00:00:00.123Z
  const v7 = generateUuidV7(ts, makeDeterministicRng(11));
  const inspV7 = inspectIdentifier(v7);
  assert.equal(inspV7.valid, true);
  if (inspV7.valid) {
    assert.equal(inspV7.version, 7);
    assert.equal(inspV7.timestampMs, ts);
    assert.equal(inspV7.timestampIso, '2025-01-01T00:00:00.123Z');
  }

  const ulid = generateUlid(ts, makeDeterministicRng(19));
  const inspUlid = inspectIdentifier(ulid);
  assert.equal(inspUlid.valid, true);
  if (inspUlid.valid) {
    assert.equal(inspUlid.detectedFormat, 'ulid');
    assert.equal(inspUlid.timestampMs, ts);
    assert.equal(inspUlid.timestampIso, '2025-01-01T00:00:00.123Z');
  }
});

test('Formatting transforms: uppercase, strip hyphens, braces, URN, quotes, CSV, JSON, SQL, custom separator', () => {
  const sample = ['017f22e2-79b0-7cc3-98c4-dc0c0c07398f', '017f22e2-79b0-7cc4-98c4-dc0c0c073990'];

  const upperStripped = formatIdentifiers(sample, {
    ...DEFAULT_FORMAT_OPTIONS,
    letterCase: 'upper',
    stripHyphens: true,
    wrapper: 'braces',
    prefix: 'id_',
    suffix: ';',
    outputFormat: 'lines',
  });
  assert.equal(
    upperStripped,
    'id_{017F22E279B07CC398C4DC0C0C07398F};\nid_{017F22E279B07CC498C4DC0C0C073990};',
  );

  const urnLines = formatIdentifiers(sample, {
    ...DEFAULT_FORMAT_OPTIONS,
    wrapper: 'urn',
  });
  assert.equal(
    urnLines,
    'urn:uuid:017f22e2-79b0-7cc3-98c4-dc0c0c07398f\nurn:uuid:017f22e2-79b0-7cc4-98c4-dc0c0c073990',
  );

  const ulidUrn = formatIdentifiers(['01FXH1VFYGFSKRW66B1H90E9CF'], {
    ...DEFAULT_FORMAT_OPTIONS,
    kind: 'ulid',
    wrapper: 'urn',
  });
  assert.equal(ulidUrn, 'urn:ulid:01fxh1vfygfskrw66b1h90e9cf');

  const jsonOut = formatIdentifiers(sample, {
    ...DEFAULT_FORMAT_OPTIONS,
    outputFormat: 'json',
  });
  assert.deepEqual(JSON.parse(jsonOut), sample);

  const csvOut = formatIdentifiers(sample, {
    ...DEFAULT_FORMAT_OPTIONS,
    outputFormat: 'csv',
    prefix: 'a,b',
  });
  assert.equal(
    csvOut,
    'id\n"a,b017f22e2-79b0-7cc3-98c4-dc0c0c07398f"\n"a,b017f22e2-79b0-7cc4-98c4-dc0c0c073990"',
  );

  const sqlOut = formatIdentifiers(sample, {
    ...DEFAULT_FORMAT_OPTIONS,
    wrapper: 'single',
    prefix: "o'",
    outputFormat: 'sql',
  });
  assert.equal(
    sqlOut,
    "VALUES\n  ('o''017f22e2-79b0-7cc3-98c4-dc0c0c07398f'),\n  ('o''017f22e2-79b0-7cc4-98c4-dc0c0c073990');",
  );

  assert.equal(unescapeSeparator('\\t|\\n'), '\t|\n');
  const customOut = formatIdentifiers(sample, {
    ...DEFAULT_FORMAT_OPTIONS,
    outputFormat: 'custom',
    customSeparator: ' | ',
    wrapper: 'double',
  });
  assert.equal(
    customOut,
    '"017f22e2-79b0-7cc3-98c4-dc0c0c07398f" | "017f22e2-79b0-7cc4-98c4-dc0c0c073990"',
  );

  assert.deepEqual(getExportFileMeta('sql', 'uuidv7'), {
    filename: 'uuidv7-batch.sql',
    mimeType: 'application/sql',
  });
  assert.deepEqual(getExportFileMeta('json', 'ulid'), {
    filename: 'ulid-batch.json',
    mimeType: 'application/json',
  });
});

test('Input normalization, Crockford aliases, bounds, and error paths', () => {
  assert.equal(
    normalizeUuidInput('{017F22E2-79B0-7CC3-98C4-DC0C0C07398F}'),
    '017f22e2-79b0-7cc3-98c4-dc0c0c07398f',
  );
  assert.equal(
    normalizeUuidInput('urn:uuid:017f22e279b07cc398c4dc0c00c07398f'.replace('00c07', '0c07')),
    '017f22e2-79b0-7cc3-98c4-dc0c0c07398f',
  );
  assert.equal(normalizeUuidInput('not-a-uuid'), null);

  // Crockford Base32 aliases i/l -> 1, o -> 0
  assert.equal(isValidUlid('oi7f22e279b07cc398c4dc0c00'), true);
  assert.equal(isValidUlid('80000000000000000000000000'), false); // overflows 128 bits
  assert.equal(isValidUlid('01ARZ3NDEKTSV4RRFFQ69G5FAU'), false); // 'U' excluded

  assert.throws(() => ulidToBytes('80000000000000000000000000'));
  assert.throws(() => uuidToBytes('bad'));
  assert.throws(() => hexToBytes('xyz'));
  assert.throws(() => bytesToUuid(new Uint8Array(15)));
  assert.throws(() => bytesToUlid(new Uint8Array(15)));

  assert.equal(bytesToBinary(new Uint8Array([0x05, 0xa0])), '0000010110100000');
  assert.equal(bytesToHex(hexToBytes('deadbeef')), 'deadbeef');

  assert.deepEqual(validateGenerateParams(0, 'uuidv7', 'now', null), ['errCountInvalid']);
  assert.deepEqual(validateGenerateParams(5001, 'uuidv7', 'now', null), ['errCountInvalid']);
  assert.deepEqual(validateGenerateParams(10, 'uuidv7', 'custom', -1), ['errTimestampInvalid']);
  assert.deepEqual(validateGenerateParams(10, 'uuidv7', 'custom', MAX_UNIX_MS_48BIT + 1), [
    'errTimestampInvalid',
  ]);
  assert.deepEqual(validateGenerateParams(10, 'uuidv4', 'custom', null), []);

  assert.throws(() => generateBatch({ kind: 'uuidv4', count: 0 }));
  assert.throws(() => generateBatch({ kind: 'uuidv7', count: 5, timestampMs: -10 }));

  const emptyInsp = inspectIdentifier('   ');
  assert.equal(emptyInsp.valid, false);
  if (!emptyInsp.valid) assert.equal(emptyInsp.errorKey, 'errInspectEmpty');

  const badInsp = inspectIdentifier('hello-world');
  assert.equal(badInsp.valid, false);
  if (!badInsp.valid) assert.equal(badInsp.errorKey, 'errInspectInvalid');

  assert.equal(parseUtcDateTimeInput('2022-02-22T19:22:22.000'), 1645557742000);
  assert.equal(formatUtcDateTimeInput(1645557742000), '2022-02-22T19:22:22.000');
  assert.equal(parseUtcDateTimeInput('invalid'), null);
});
