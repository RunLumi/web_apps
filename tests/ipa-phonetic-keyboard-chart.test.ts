import assert from 'node:assert/strict';
import test from 'node:test';
import {
  IPA_SYMBOLS,
  MAX_INPUT_LENGTH,
  PULMONIC_MANNERS,
  PULMONIC_PLACES,
  applyWrapper,
  backspaceAtCursor,
  detectWrapper,
  findSymbol,
  formatCodepoints,
  getDiacritics,
  getPulmonicCell,
  getSuprasegmentals,
  getSymbolDisplayLabel,
  getSymbolsByLanguage,
  getVowels,
  insertAtCursor,
  inspectUnicode,
  ipaToXsampa,
  stripWrapper,
  xsampaToIpa,
} from '../src/apps/ipa-phonetic-keyboard-chart/ipa.ts';

test('catalog contains unique non-empty IPA symbols across all categories', () => {
  const seen = new Set<string>();
  for (const entry of IPA_SYMBOLS) {
    assert.ok(entry.symbol.length > 0, `Empty symbol for ${entry.name}`);
    assert.ok(!seen.has(entry.symbol), `Duplicate symbol detected: ${entry.symbol}`);
    seen.add(entry.symbol);
    assert.ok(entry.name.length > 0, `Missing name for ${entry.symbol}`);
  }
  assert.ok(getVowels().length >= 28);
  assert.ok(getSuprasegmentals().length >= 16);
  assert.ok(getDiacritics().length >= 16);
});

test('pulmonic consonant grid returns accurate voiceless/voiced pairs', () => {
  const bilabialPlosive = getPulmonicCell('plosive', 'bilabial');
  assert.equal(bilabialPlosive.voiceless?.symbol, 'p');
  assert.equal(bilabialPlosive.voiced?.symbol, 'b');

  const postalveolarFricative = getPulmonicCell('fricative', 'postalveolar');
  assert.equal(postalveolarFricative.voiceless?.symbol, 'ʃ');
  assert.equal(postalveolarFricative.voiced?.symbol, 'ʒ');

  const velarNasal = getPulmonicCell('nasal', 'velar');
  assert.equal(velarNasal.voiceless, undefined);
  assert.equal(velarNasal.voiced?.symbol, 'ŋ');

  // Empty cell: pharyngeal plosive is empty in standard IPA
  const emptyCell = getPulmonicCell('plosive', 'pharyngeal');
  assert.equal(emptyCell.voiceless, undefined);
  assert.equal(emptyCell.voiced, undefined);

  // Every pulmonic cell entry belongs to declared manners & places
  for (const manner of PULMONIC_MANNERS) {
    for (const place of PULMONIC_PLACES) {
      const cell = getPulmonicCell(manner, place);
      if (cell.voiceless) {
        assert.equal(cell.voiceless.voiced, false);
        assert.equal(cell.voiceless.manner, manner);
        assert.equal(cell.voiceless.place, place);
      }
      if (cell.voiced) {
        assert.equal(cell.voiced.voiced, true);
        assert.equal(cell.voiced.manner, manner);
        assert.equal(cell.voiced.place, place);
      }
    }
  }
});

test('vowel trapezoid coordinates are defined and inside viewBox bounds', () => {
  const vowels = getVowels();
  for (const v of vowels) {
    assert.equal(typeof v.svgX, 'number', `Missing svgX for vowel ${v.symbol}`);
    assert.equal(typeof v.svgY, 'number', `Missing svgY for vowel ${v.symbol}`);
    assert.ok((v.svgX ?? -1) >= 40 && (v.svgX ?? 999) <= 620, `svgX out of bounds for ${v.symbol}`);
    assert.ok((v.svgY ?? -1) >= 40 && (v.svgY ?? 999) <= 390, `svgY out of bounds for ${v.symbol}`);
  }
});

test('formatCodepoints and inspectUnicode match worked example for ʃ', () => {
  assert.equal(formatCodepoints(''), '');
  assert.equal(formatCodepoints('ʃ'), 'U+0283');
  assert.equal(formatCodepoints('e\u0303'), 'U+0065 U+0303');

  const details = inspectUnicode('ʃ');
  assert.equal(details.length, 1);
  assert.equal(details[0].hex, 'U+0283');
  assert.equal(details[0].decimal, 643);
  assert.equal(details[0].name, 'Voiceless postalveolar fricative');
  assert.equal(details[0].knownSymbol?.xsampa, 'S');
});

test('combining diacritics display dotted circle prefix while inserting pure mark', () => {
  const nasal = findSymbol('\u0303');
  assert.ok(nasal);
  assert.equal(nasal.displayPrefix, true);
  assert.equal(getSymbolDisplayLabel(nasal), '◌\u0303');
  assert.equal(nasal.symbol, '\u0303');

  const aspirated = findSymbol('ʰ');
  assert.ok(aspirated);
  assert.equal(getSymbolDisplayLabel(aspirated), 'ʰ');
});

test('X-SAMPA and IPA conversion matches worked example and standard mappings', () => {
  // Worked example from locales
  assert.equal(xsampaToIpa('f@"nEtIks'), 'fəˈnɛtɪks');
  assert.equal(ipaToXsampa('fəˈnɛtɪks'), 'f@"nEtIks');
  assert.equal(applyWrapper(xsampaToIpa('f@"nEtIks'), 'phonemic'), '/fəˈnɛtɪks/');

  // Core prompt mappings
  assert.equal(xsampaToIpa('S'), 'ʃ');
  assert.equal(xsampaToIpa('Z'), 'ʒ');
  assert.equal(xsampaToIpa('T'), 'θ');
  assert.equal(xsampaToIpa('D'), 'ð');
  assert.equal(xsampaToIpa('N'), 'ŋ');
  assert.equal(xsampaToIpa('@'), 'ə');
  assert.equal(xsampaToIpa('E'), 'ɛ');
  assert.equal(xsampaToIpa('O'), 'ɔ');
  assert.equal(xsampaToIpa('"'), 'ˈ');
  assert.equal(xsampaToIpa('%'), 'ˌ');
  assert.equal(xsampaToIpa(':'), 'ː');

  // Multi-character tokens
  assert.equal(xsampaToIpa('r\\'), 'ɹ');
  assert.equal(xsampaToIpa('p_hIn'), 'pʰɪn');
  assert.equal(xsampaToIpa('p_hin'), 'pʰin');
  assert.equal(xsampaToIpa('bO~'), 'bɔ\u0303');
  assert.equal(xsampaToIpa('bO_~'), 'bɔ\u0303');
  assert.equal(xsampaToIpa('tS'), 'tʃ');
  assert.equal(xsampaToIpa('dZ'), 'dʒ');

  // Reverse round-trip
  assert.equal(ipaToXsampa('ʃɪp'), 'SIp');
  assert.equal(ipaToXsampa('θɪŋk'), 'TINk');
  assert.equal(ipaToXsampa('ˈmɛʒər'), '"mEZ@r');
  assert.equal(ipaToXsampa('siː'), 'si:');
  assert.equal(ipaToXsampa('ɡoʊ'), 'goU');
  assert.equal(ipaToXsampa('pʰɪn'), 'p_hIn');
});

test('language filters return accurate subsets for all supported languages', () => {
  assert.equal(getSymbolsByLanguage('all').length, IPA_SYMBOLS.length);

  const en = getSymbolsByLanguage('en').map((s) => s.symbol);
  assert.ok(en.includes('θ'));
  assert.ok(en.includes('ð'));
  assert.ok(en.includes('ʃ'));
  assert.ok(en.includes('æ'));
  assert.ok(en.includes('ə'));

  const vi = getSymbolsByLanguage('vi').map((s) => s.symbol);
  assert.ok(vi.includes('ɣ'));
  assert.ok(vi.includes('ɲ'));
  assert.ok(vi.includes('ɯ'));
  assert.ok(vi.includes('˧˥'));
  assert.ok(vi.includes('˧˩˧'));

  const fr = getSymbolsByLanguage('fr').map((s) => s.symbol);
  assert.ok(fr.includes('ʁ'));
  assert.ok(fr.includes('y'));
  assert.ok(fr.includes('\u0303'));

  const es = getSymbolsByLanguage('es').map((s) => s.symbol);
  assert.ok(es.includes('ɾ'));
  assert.ok(es.includes('r'));
  assert.ok(es.includes('ɲ'));

  const de = getSymbolsByLanguage('de').map((s) => s.symbol);
  assert.ok(de.includes('ç'));
  assert.ok(de.includes('ø'));
  assert.ok(de.includes('œ'));

  const ja = getSymbolsByLanguage('ja').map((s) => s.symbol);
  assert.ok(ja.includes('ɸ'));
  assert.ok(ja.includes('ɯ'));
  assert.ok(ja.includes('ɴ'));
});

test('cursor insertion and backspace handle start, middle, end, selection, and bounds', () => {
  // Insert in middle
  const mid = insertAtCursor('fɪ', 'ʃ', 1, 1);
  assert.equal(mid.text, 'fʃɪ');
  assert.equal(mid.cursor, 2);

  // Replace selection
  const repl = insertAtCursor('/abc/', 'əˈn', 1, 4);
  assert.equal(repl.text, '/əˈn/');
  assert.equal(repl.cursor, 4);

  // Clamp out-of-range indices
  const clamped = insertAtCursor('ab', 'c', -5, 99);
  assert.equal(clamped.text, 'c');
  assert.equal(clamped.cursor, 1);

  // Max length guard on insert
  const full = 'a'.repeat(MAX_INPUT_LENGTH);
  const blocked = insertAtCursor(full, 'ʃ', full.length, full.length);
  assert.equal(blocked.text.length, MAX_INPUT_LENGTH);

  // Backspace deletes code point before cursor
  const bs1 = backspaceAtCursor('/ʃɪp/', 3, 3);
  assert.equal(bs1.text, '/ʃp/');
  assert.equal(bs1.cursor, 2);

  // Backspace deletes active selection
  const bs2 = backspaceAtCursor('/ʃɪp/', 1, 4);
  assert.equal(bs2.text, '//');
  assert.equal(bs2.cursor, 1);

  // Backspace at index 0 is no-op
  const bs3 = backspaceAtCursor('abc', 0, 0);
  assert.equal(bs3.text, 'abc');
  assert.equal(bs3.cursor, 0);
});

test('slash and bracket wrapper detection, stripping, and toggling work without double-wrapping', () => {
  assert.equal(detectWrapper('fəˈnɛtɪks'), 'none');
  assert.equal(detectWrapper('/fəˈnɛtɪks/'), 'phonemic');
  assert.equal(detectWrapper('[pʰɪn]'), 'phonetic');
  assert.equal(detectWrapper('/'), 'none');

  assert.equal(stripWrapper('/fəˈnɛtɪks/'), 'fəˈnɛtɪks');
  assert.equal(stripWrapper('[pʰɪn]'), 'pʰɪn');
  assert.equal(stripWrapper('plain'), 'plain');

  assert.equal(applyWrapper('plain', 'phonemic'), '/plain/');
  assert.equal(applyWrapper('/plain/', 'phonemic'), '/plain/');
  assert.equal(applyWrapper('/plain/', 'phonetic'), '[plain]');
  assert.equal(applyWrapper('[plain]', 'none'), 'plain');
});

test('functions throw on input exceeding MAX_INPUT_LENGTH', () => {
  const tooLong = 'a'.repeat(MAX_INPUT_LENGTH + 1);
  assert.throws(() => inspectUnicode(tooLong));
  assert.throws(() => xsampaToIpa(tooLong));
  assert.throws(() => ipaToXsampa(tooLong));
});
