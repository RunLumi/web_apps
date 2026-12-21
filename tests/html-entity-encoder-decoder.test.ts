import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  DEFAULT_PRESET,
  ENTITY_CATEGORIES,
  ENTITY_REFERENCE,
  MAX_INPUT_LENGTH,
  PRESETS,
  countCodePoints,
  decodeHtmlEntities,
  encodeHtmlEntities,
  filterReferenceEntities,
  formatDecimalEntity,
  formatHexEntity,
  formatUnicodeHex,
  formatUtf8Bytes,
  getEntityCount,
  inspectCharacters,
} from '../src/apps/html-entity-encoder-decoder/entities.ts';

test('curated HTML5 entity table integrity and count', () => {
  assert.ok(getEntityCount() >= 200, 'Should include 200+ curated HTML5 entities');
  assert.equal(getEntityCount(), 248);

  const seenNames = new Set<string>();
  const validCategories = new Set<string>(ENTITY_CATEGORIES);

  for (const entry of ENTITY_REFERENCE) {
    assert.ok(!seenNames.has(entry.name), `Duplicate entity name: ${entry.name}`);
    seenNames.add(entry.name);
    assert.ok(validCategories.has(entry.category), `Invalid category: ${entry.category}`);
    assert.equal(entry.char, String.fromCodePoint(entry.codePoint));
    assert.ok(entry.label.trim().length > 0);
  }
});

test('worked example numbers match EN/VI documentation exactly', () => {
  const sample = 'Café © 2026 — €19.99 & 🚀';
  assert.equal(countCodePoints(sample), 24);

  const named = encodeHtmlEntities(sample, { mode: 'named' });
  assert.equal(named.ok, true);
  if (named.ok) {
    assert.equal(
      named.value,
      'Caf&eacute; &copy; 2026 &mdash; &euro;19.99 &amp; &#x1F680;',
    );
    assert.equal(named.inputChars, 24);
    assert.equal(named.outputChars, 59);
    assert.equal(named.encodedCount, 6);
    assert.equal(named.namedCount, 5);
    assert.equal(named.numericCount, 1);
  }

  const decimal = encodeHtmlEntities(sample, { mode: 'decimal' });
  assert.equal(decimal.ok, true);
  if (decimal.ok) {
    assert.equal(
      decimal.value,
      'Caf&#233; &#169; 2026 &#8212; &#8364;19.99 &#38; &#128640;',
    );
    assert.equal(decimal.outputChars, 58);
  }

  const hex = encodeHtmlEntities(sample, { mode: 'hex' });
  assert.equal(hex.ok, true);
  if (hex.ok) {
    assert.equal(
      hex.value,
      'Caf&#xE9; &#xA9; 2026 &#x2014; &#x20AC;19.99 &#x26; &#x1F680;',
    );
    assert.equal(hex.outputChars, 61);
  }

  const dblInput =
    '&amp;lt;p&amp;gt;Caf&amp;eacute; &amp;amp; Tea &amp;#x2014; &amp;copy; 2026&amp;lt;/p&amp;gt;';
  const dblDecoded = decodeHtmlEntities(dblInput, { multiPass: true });
  assert.equal(dblDecoded.ok, true);
  if (dblDecoded.ok) {
    assert.equal(dblDecoded.value, '<p>Café & Tea — © 2026</p>');
    assert.equal(dblDecoded.outputChars, 26);
    assert.equal(dblDecoded.entitiesDecoded, 16);
    assert.equal(dblDecoded.passesUsed, 2);
    assert.equal(dblDecoded.doubleEncodedDetected, true);
    assert.equal(dblDecoded.stillEncoded, false);
  }
});

test('minimal XSS-safe mode escapes &, <, >, ", and apostrophe options', () => {
  const payload = `<script>alert("XSS & 'cookies'!")</script>`;
  const defaultRes = encodeHtmlEntities(payload, { mode: 'minimal' });
  assert.equal(defaultRes.ok, true);
  if (defaultRes.ok) {
    assert.equal(
      defaultRes.value,
      '&lt;script&gt;alert(&quot;XSS &amp; &#39;cookies&#39;!&quot;)&lt;/script&gt;',
    );
    assert.equal(defaultRes.encodedCount, 9);
    assert.equal(defaultRes.namedCount, 7);
    assert.equal(defaultRes.numericCount, 2);
  }

  const aposRes = encodeHtmlEntities(`it's`, { mode: 'minimal', useAposEntity: true });
  assert.equal(aposRes.ok, true);
  if (aposRes.ok) {
    assert.equal(aposRes.value, 'it&apos;s');
    assert.equal(aposRes.namedCount, 1);
    assert.equal(aposRes.numericCount, 0);
  }
});

test('non-ascii only mode keeps HTML tags intact while escaping Unicode and emoji', () => {
  const html = `<a href="https://example.com?a=1&b=2">Tiếng Việt © 🚀</a>`;
  const res = encodeHtmlEntities(html, { mode: 'non-ascii' });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.ok(res.value.startsWith('<a href="https://example.com?a=1&b=2">'));
    assert.ok(res.value.endsWith('</a>'));
    assert.ok(res.value.includes('&#169;'));
    assert.ok(res.value.includes('&#128640;'));
    assert.ok(!res.value.includes('🚀'));
    const roundTrip = decodeHtmlEntities(res.value);
    assert.equal(roundTrip.ok && roundTrip.value, html);
  }
});

test('encode all characters obfuscates ASCII while keeping newlines readable', () => {
  const res = encodeHtmlEntities('a@b\nc', { mode: 'all' });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.value, '&#97;&#64;&#98;\n&#99;');
    assert.equal(res.encodedCount, 4);
    const decoded = decodeHtmlEntities(res.value);
    assert.equal(decoded.ok && decoded.value, 'a@b\nc');
  }
});

test('decode handles single-pass vs multi-pass double-encoding and safety limit', () => {
  const triple = '&amp;amp;lt;div&amp;amp;gt;';
  const onePass = decodeHtmlEntities(triple, { multiPass: false });
  assert.equal(onePass.ok, true);
  if (onePass.ok) {
    assert.equal(onePass.value, '&amp;lt;div&amp;gt;');
    assert.equal(onePass.doubleEncodedDetected, true);
    assert.equal(onePass.stillEncoded, true);
    assert.equal(onePass.passesUsed, 1);
  }

  const fullPass = decodeHtmlEntities(triple, { multiPass: true, maxPasses: 5 });
  assert.equal(fullPass.ok, true);
  if (fullPass.ok) {
    assert.equal(fullPass.value, '<div>');
    assert.equal(fullPass.passesUsed, 3);
    assert.equal(fullPass.stillEncoded, false);
  }

  const limited = decodeHtmlEntities(triple, { multiPass: true, maxPasses: 2 });
  assert.equal(limited.ok, true);
  if (limited.ok) {
    assert.equal(limited.value, '&lt;div&gt;');
    assert.equal(limited.passesUsed, 2);
    assert.equal(limited.stillEncoded, true);
  }
});

test('legacy HTML4 semicolon-less entities decode safely without corrupting query strings', () => {
  const raw = 'Rock &amp Roll &copy 2026 &nbsp! URL: ?foo=1&copy=2 &ampbar';
  const strictRes = decodeHtmlEntities(raw, { allowLegacy: false });
  assert.equal(strictRes.ok, true);
  if (strictRes.ok) {
    assert.equal(strictRes.value, raw);
    assert.equal(strictRes.legacyDecoded, 0);
  }

  const legacyRes = decodeHtmlEntities(raw, { allowLegacy: true });
  assert.equal(legacyRes.ok, true);
  if (legacyRes.ok) {
    assert.equal(
      legacyRes.value,
      'Rock & Roll © 2026 \u00A0! URL: ?foo=1&copy=2 &ampbar',
    );
    assert.equal(legacyRes.legacyDecoded, 3);
  }
});

test('Windows-1252 numeric remapping and invalid numeric reference replacement', () => {
  const win = decodeHtmlEntities('&#128; &#147; &#151; &#153;', { mapWin1252: true });
  assert.equal(win.ok, true);
  if (win.ok) {
    assert.equal(win.value, '€ “ — ™');
    assert.equal(win.win1252Remapped, 4);
  }

  const invalid = decodeHtmlEntities('A &#0; B &#xD800; C &#x110000; D');
  assert.equal(invalid.ok, true);
  if (invalid.ok) {
    assert.equal(invalid.value, 'A \uFFFD B \uFFFD C \uFFFD D');
    assert.equal(invalid.invalidNumericReplaced, 3);
  }
});

test('UTF-8 byte formatter, Unicode hex, and entity formatters handle BMP and astral planes', () => {
  assert.equal(formatUnicodeHex(0x26), 'U+0026');
  assert.equal(formatUnicodeHex(0xa9), 'U+00A9');
  assert.equal(formatUnicodeHex(0x1f680), 'U+1F680');

  assert.equal(formatUtf8Bytes(0x41), '41');
  assert.equal(formatUtf8Bytes(0xa9), 'C2 A9');
  assert.equal(formatUtf8Bytes(0x20ac), 'E2 82 AC');
  assert.equal(formatUtf8Bytes(0x2014), 'E2 80 94');
  assert.equal(formatUtf8Bytes(0x1f680), 'F0 9F 9A 80');

  assert.equal(formatDecimalEntity(0x1f680), '&#128640;');
  assert.equal(formatHexEntity(0x1f680), '&#x1F680;');
});

test('inspector highlights reserved/non-ASCII characters, falls back on plain ASCII, and truncates', () => {
  const mixed = inspectCharacters('Hi © & © 🚀');
  assert.equal(mixed.rows.length, 3);
  assert.equal(mixed.rows[0].displayChar, '©');
  assert.equal(mixed.rows[0].count, 2);
  assert.equal(mixed.rows[0].namedEntity, '&copy;');
  assert.equal(mixed.rows[1].displayChar, '&');
  assert.equal(mixed.rows[1].isReserved, true);
  assert.equal(mixed.rows[2].displayChar, '🚀');
  assert.equal(mixed.rows[2].utf8Hex, 'F0 9F 9A 80');
  assert.equal(mixed.rows[2].namedEntity, null);

  const plain = inspectCharacters('abca');
  assert.equal(plain.rows.length, 3);
  assert.equal(plain.rows[0].count, 2);

  const trunc = inspectCharacters('abcdefghij', 4);
  assert.equal(trunc.rows.length, 4);
  assert.equal(trunc.truncatedCount, 6);
});

test('reference sheet search and category filtering', () => {
  const all = filterReferenceEntities('', 'all');
  assert.equal(all.length, ENTITY_REFERENCE.length);

  const euroByName = filterReferenceEntities('&euro;', 'all');
  assert.equal(euroByName.length, 1);
  assert.equal(euroByName[0].char, '€');

  const euroByUni = filterReferenceEntities('u+20ac', 'currency');
  assert.equal(euroByUni.length, 1);
  assert.equal(euroByUni[0].name, 'euro');

  const alphaByGlyph = filterReferenceEntities('α', 'greek');
  assert.ok(alphaByGlyph.some((e) => e.name === 'alpha'));

  const byDecimal = filterReferenceEntities('&#169;', 'all');
  assert.equal(byDecimal.length, 1);
  assert.equal(byDecimal[0].name, 'copy');
});

test('input size limit and empty input edge cases', () => {
  const emptyEnc = encodeHtmlEntities('', { mode: 'named' });
  assert.equal(emptyEnc.ok, true);
  if (emptyEnc.ok) {
    assert.equal(emptyEnc.value, '');
    assert.equal(emptyEnc.ratio, 0);
  }

  const emptyDec = decodeHtmlEntities('');
  assert.equal(emptyDec.ok, true);
  if (emptyDec.ok) {
    assert.equal(emptyDec.value, '');
    assert.equal(emptyDec.entitiesDecoded, 0);
  }

  const huge = 'a'.repeat(MAX_INPUT_LENGTH + 1);
  assert.deepEqual(encodeHtmlEntities(huge, { mode: 'minimal' }), {
    ok: false,
    error: 'limit',
  });
  assert.deepEqual(decodeHtmlEntities(huge), {
    ok: false,
    error: 'limit',
  });
});

test('all presets work and default preset is typography', () => {
  assert.equal(DEFAULT_PRESET.id, 'typography');
  assert.equal(PRESETS.length, 5);
  for (const preset of PRESETS) {
    if (preset.direction === 'encode') {
      const res = encodeHtmlEntities(preset.sample, { mode: preset.encodeMode });
      assert.equal(res.ok, true);
      if (res.ok) assert.ok(res.encodedCount > 0);
    } else {
      const res = decodeHtmlEntities(preset.sample, { multiPass: preset.multiPass });
      assert.equal(res.ok, true);
      if (res.ok) assert.ok(res.entitiesDecoded > 0);
    }
  }
});

test('EN and VI locale JSON files have identical ui keys and no empty values', () => {
  const en = JSON.parse(
    readFileSync(
      new URL(
        '../src/apps/html-entity-encoder-decoder/locales/en.json',
        import.meta.url,
      ),
      'utf8',
    ),
  );
  const vi = JSON.parse(
    readFileSync(
      new URL(
        '../src/apps/html-entity-encoder-decoder/locales/vi.json',
        import.meta.url,
      ),
      'utf8',
    ),
  );

  const enKeys = Object.keys(en.ui).sort();
  const viKeys = Object.keys(vi.ui).sort();
  assert.deepEqual(enKeys, viKeys);

  for (const key of enKeys) {
    assert.ok(String(en.ui[key]).trim().length > 0, `Empty en.ui.${key}`);
    assert.ok(String(vi.ui[key]).trim().length > 0, `Empty vi.ui.${key}`);
  }
});
