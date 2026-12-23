import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { MAX_LENGTH, stripDiacritics, type StripOptions } from '../src/apps/diacritics-stripper/strip.ts';

const defaults: StripOptions = {
  mode: 'plain',
  expandLigatures: true,
  lowercase: false,
  collapseSpaces: true,
};

describe('diacritics-stripper', () => {
  it('strips Vietnamese tones and folds đ/Đ accurately', () => {
    const res = stripDiacritics('Hà Nội · Đà Nẵng · Phở bò · ĐƯỜNG', defaults);
    assert.equal(res.output, 'Ha Noi · Da Nang · Pho bo · DUONG');
    assert.equal(res.changedChars, 10);
    assert.equal(res.inputLength, 33);
    assert.equal(res.outputLength, 33);
  });

  it('matches the worked example for plain and slug modes', () => {
    const plain = stripDiacritics('Đà Nẵng & Straße', defaults);
    assert.equal(plain.output, 'Da Nang & Strasse');
    assert.equal(plain.changedChars, 4);
    assert.equal(plain.inputLength, 16);
    assert.equal(plain.outputLength, 17);

    const slug = stripDiacritics('Đà Nẵng & Straße', { ...defaults, mode: 'slug' });
    assert.equal(slug.output, 'da-nang-strasse');
  });

  it('folds special Latin characters and respects expandLigatures toggle', () => {
    const expanded = stripDiacritics('Straße Crème brûlée Łódź Øresund Cœur Þór ð ı İ ħ ŧ', defaults);
    assert.equal(expanded.output, 'Strasse Creme brulee Lodz Oresund Coeur THor d i I h t');

    const unexpanded = stripDiacritics('Straße æther œuf', {
      ...defaults,
      expandLigatures: false,
    });
    assert.equal(unexpanded.output, 'Straße æther œuf');
    assert.equal(unexpanded.changedChars, 0);
  });

  it('romanizes Cyrillic and Greek text in ascii and slug modes while keeping plain mode Latin-only', () => {
    const sample = 'Москва Ёлка Київ Ελλάδα Αθήνα';

    const plain = stripDiacritics(sample, defaults);
    assert.equal(plain.output, 'Москва Елка Киів Ελλαδα Αθηνα');

    const ascii = stripDiacritics(sample, { ...defaults, mode: 'ascii' });
    assert.equal(ascii.output, 'Moskva Yolka Kiyiv Ellada Athina');

    const slug = stripDiacritics(sample, { ...defaults, mode: 'slug' });
    assert.equal(slug.output, 'moskva-yolka-kiyiv-ellada-athina');
  });

  it('strips non-ASCII symbols in ascii mode while preserving newlines and tabs', () => {
    const res = stripDiacritics('Hà Nội · Đà Nẵng\n\tPhở — 100%', {
      ...defaults,
      mode: 'ascii',
      collapseSpaces: false,
    });
    assert.equal(res.output, 'Ha Noi  Da Nang\n\tPho  100%');

    const collapsed = stripDiacritics('Hà Nội · Đà Nẵng\n\tPhở — 100%', {
      ...defaults,
      mode: 'ascii',
      collapseSpaces: true,
    });
    assert.equal(collapsed.output, 'Ha Noi Da Nang\nPho 100%');
  });

  it('handles slug mode line by line and trims extra hyphens', () => {
    const res = stripDiacritics('  ---Hà Nội & Đà Nẵng--- \n\n  Łódź / Zürich 2026!  ', {
      ...defaults,
      mode: 'slug',
    });
    assert.equal(res.output, 'ha-noi-da-nang\n\nlodz-zurich-2026');
  });

  it('applies lowercase and collapseSpaces options properly', () => {
    const res = stripDiacritics('  ĐÀ   NẴNG\t\tPhở  ', {
      mode: 'plain',
      expandLigatures: true,
      lowercase: true,
      collapseSpaces: true,
    });
    assert.equal(res.output, 'da nang pho');

    const keptSpaces = stripDiacritics('  ĐÀ   NẴNG  ', {
      mode: 'plain',
      expandLigatures: true,
      lowercase: true,
      collapseSpaces: false,
    });
    assert.equal(keptSpaces.output, '  da   nang  ');
  });

  it('handles NFD decomposed input cleanly', () => {
    const nfd = 'Ha\u0300 No\u0323\u0302i · И\u0306';
    const res = stripDiacritics(nfd, { ...defaults, mode: 'ascii' });
    assert.equal(res.output, 'Ha Noi Y');
  });

  it('keeps Thai, Devanagari and Hangul text exactly as written in plain mode', () => {
    for (const text of ['ที่ ภาษาไทย', 'हिन्दी', 'कृपया', '한국어 텍스트']) {
      const res = stripDiacritics(text, defaults);
      assert.equal(res.output, text);
      assert.equal(res.changedChars, 0);
    }
  });

  it('removes Greek tonos in plain mode and keeps the Greek letters', () => {
    const greek = stripDiacritics('Ελληνικά ά', defaults);
    assert.equal(greek.output, 'Ελληνικα α');
    assert.equal(greek.changedChars, 2);
  });

  it('removes an accent that has no base letter in plain mode', () => {
    const res = stripDiacritics('a \u0301b', defaults);
    assert.equal(res.output, 'a b');
    assert.equal(res.changedChars, 1);
  });

  it('handles empty input and whitespace-only input', () => {
    const empty = stripDiacritics('', defaults);
    assert.deepEqual(empty, {
      output: '',
      changedChars: 0,
      inputLength: 0,
      outputLength: 0,
    });

    const spacesOnly = stripDiacritics('   \t  ', defaults);
    assert.equal(spacesOnly.output, '');
    assert.equal(spacesOnly.changedChars, 6);
  });

  it('throws limit error when input exceeds MAX_LENGTH and accepts exact MAX_LENGTH', () => {
    const atLimit = 'a'.repeat(MAX_LENGTH);
    const ok = stripDiacritics(atLimit, defaults);
    assert.equal(ok.outputLength, MAX_LENGTH);
    assert.equal(ok.changedChars, 0);

    assert.throws(() => stripDiacritics('a'.repeat(MAX_LENGTH + 1), defaults), {
      message: 'limit',
    });
  });
});
