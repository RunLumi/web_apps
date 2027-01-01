import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CLASSIC_OPENING_LIST_ITEM,
  CLASSIC_OPENING_SENTENCE,
  DEFAULT_OPTIONS,
  MAX_SEED,
  THEME_IDS,
  UNIT_BOUNDS,
  generateLorem,
  mulberry32,
  parseSeedInput,
} from '../src/apps/lorem-ipsum-generator/lorem.ts';

test('worked example matches exact deterministic output and stats', () => {
  const res = generateLorem({
    theme: 'latin',
    unit: 'paragraphs',
    amount: 1,
    length: 'short',
    format: 'plain',
    startWithClassic: true,
    includeSubheadings: false,
    seed: 42,
  });

  if (!res.ok) assert.fail(res.error);

  assert.equal(
    res.text,
    'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ex enim non voluptas laborum lorem sint adipisci. Id sit ullamco adipiscing aliqua nesciunt.',
  );
  assert.deepEqual(res.stats, {
    words: 33,
    characters: 216,
    sentences: 3,
    readingSeconds: 10,
  });
  assert.equal(res.seed, 42);
  assert.equal(res.extension, 'txt');
  assert.equal(res.mimeType, 'text/plain');
});

test('mulberry32 PRNG is deterministic and bounded in [0, 1)', () => {
  const rngA = mulberry32(12345);
  const rngB = mulberry32(12345);
  const seqA = Array.from({ length: 10 }, () => rngA());
  const seqB = Array.from({ length: 10 }, () => rngB());

  assert.deepEqual(seqA, seqB);
  for (const n of seqA) {
    assert.ok(n >= 0 && n < 1, `Expected ${n} in [0, 1)`);
  }
});

test('same seed produces identical output; different seeds produce different output', () => {
  const a = generateLorem({ ...DEFAULT_OPTIONS, seed: 99 });
  const b = generateLorem({ ...DEFAULT_OPTIONS, seed: 99 });
  const c = generateLorem({ ...DEFAULT_OPTIONS, seed: 100 });

  if (!a.ok) assert.fail(a.error);
  if (!b.ok) assert.fail(b.error);
  if (!c.ok) assert.fail(c.error);

  assert.equal(a.text, b.text);
  assert.notEqual(a.text, c.text);
});

test('all 6 themes generate rich non-empty prose and subheadings', () => {
  for (const theme of THEME_IDS) {
    const res = generateLorem({
      ...DEFAULT_OPTIONS,
      theme,
      amount: 3,
      includeSubheadings: true,
      seed: 7,
    });
    if (!res.ok) assert.fail(`${theme}: ${res.error}`);
    assert.ok(res.blocks.some((b) => b.type === 'heading'), `${theme} should have a heading`);
    assert.equal(res.blocks.filter((b) => b.type === 'paragraph').length, 3);
    assert.ok(res.stats.words >= 40, `${theme} should have substantial word count`);
    assert.ok(res.stats.characters > 150, `${theme} should have substantial character count`);
  }
});

test('vietnamese theme preserves Vietnamese diacritics', () => {
  const res = generateLorem({
    ...DEFAULT_OPTIONS,
    theme: 'vietnamese',
    amount: 2,
    length: 'medium',
    seed: 12,
  });
  if (!res.ok) assert.fail(res.error);
  assert.match(res.text, /[ăâđêôơưáàảãạ]/iu);
});

test('words unit produces exact requested word count across themes', () => {
  for (const theme of THEME_IDS) {
    for (const amount of [5, 17, 50, 120]) {
      const res = generateLorem({
        ...DEFAULT_OPTIONS,
        theme,
        unit: 'words',
        amount,
        includeSubheadings: false,
        seed: 2025,
      });
      if (!res.ok) assert.fail(`${theme}/${amount}: ${res.error}`);
      assert.equal(res.stats.words, amount, `Expected ${amount} words for ${theme}`);
      assert.ok(res.text.endsWith('.'));
    }
  }
});

test('startWithClassic affects latin theme across units and ignores other themes', () => {
  const pRes = generateLorem({
    ...DEFAULT_OPTIONS,
    theme: 'latin',
    unit: 'paragraphs',
    amount: 1,
    startWithClassic: true,
  });
  if (!pRes.ok) assert.fail(pRes.error);
  assert.ok(pRes.text.startsWith(CLASSIC_OPENING_SENTENCE));

  const pNoClassic = generateLorem({
    ...DEFAULT_OPTIONS,
    theme: 'latin',
    unit: 'paragraphs',
    amount: 1,
    startWithClassic: false,
    seed: 123,
  });
  if (!pNoClassic.ok) assert.fail(pNoClassic.error);
  assert.ok(!pNoClassic.text.startsWith(CLASSIC_OPENING_SENTENCE));

  const listRes = generateLorem({
    ...DEFAULT_OPTIONS,
    theme: 'latin',
    unit: 'list',
    amount: 3,
    startWithClassic: true,
  });
  if (!listRes.ok) assert.fail(listRes.error);
  assert.ok(listRes.text.startsWith(`- ${CLASSIC_OPENING_LIST_ITEM}`));

  const wordsRes = generateLorem({
    ...DEFAULT_OPTIONS,
    theme: 'latin',
    unit: 'words',
    amount: 5,
    startWithClassic: true,
  });
  if (!wordsRes.ok) assert.fail(wordsRes.error);
  assert.equal(wordsRes.text, 'Lorem ipsum dolor sit amet.');

  const saasRes = generateLorem({
    ...DEFAULT_OPTIONS,
    theme: 'saas',
    unit: 'paragraphs',
    amount: 1,
    startWithClassic: true,
  });
  if (!saasRes.ok) assert.fail(saasRes.error);
  assert.ok(!saasRes.text.startsWith('Lorem ipsum'));
});

test('HTML and Markdown formats render tags/markers without inflating prose stats', () => {
  const plain = generateLorem({
    ...DEFAULT_OPTIONS,
    unit: 'list',
    amount: 8,
    includeSubheadings: true,
    format: 'plain',
    seed: 55,
  });
  const html = generateLorem({
    ...DEFAULT_OPTIONS,
    unit: 'list',
    amount: 8,
    includeSubheadings: true,
    format: 'html',
    seed: 55,
  });
  const md = generateLorem({
    ...DEFAULT_OPTIONS,
    unit: 'list',
    amount: 8,
    includeSubheadings: true,
    format: 'markdown',
    seed: 55,
  });

  if (!plain.ok) assert.fail(plain.error);
  if (!html.ok) assert.fail(html.error);
  if (!md.ok) assert.fail(md.error);

  assert.match(html.text, /<h2>.*<\/h2>/);
  assert.match(html.text, /<ul>\n  <li>.*<\/li>/);
  assert.equal(html.extension, 'html');
  assert.equal(html.mimeType, 'text/html');

  assert.match(md.text, /^## /m);
  assert.match(md.text, /^- /m);
  assert.equal(md.extension, 'md');
  assert.equal(md.mimeType, 'text/markdown');

  assert.deepEqual(html.stats, plain.stats);
  assert.deepEqual(md.stats, plain.stats);
});

test('length presets monotonically increase paragraph word counts on prose themes', () => {
  const shortRes = generateLorem({
    ...DEFAULT_OPTIONS,
    theme: 'coffee',
    unit: 'paragraphs',
    amount: 4,
    length: 'short',
    seed: 314,
  });
  const medRes = generateLorem({
    ...DEFAULT_OPTIONS,
    theme: 'coffee',
    unit: 'paragraphs',
    amount: 4,
    length: 'medium',
    seed: 314,
  });
  const longRes = generateLorem({
    ...DEFAULT_OPTIONS,
    theme: 'coffee',
    unit: 'paragraphs',
    amount: 4,
    length: 'long',
    seed: 314,
  });

  if (!shortRes.ok) assert.fail(shortRes.error);
  if (!medRes.ok) assert.fail(medRes.error);
  if (!longRes.ok) assert.fail(longRes.error);

  assert.ok(shortRes.stats.words < medRes.stats.words);
  assert.ok(medRes.stats.words < longRes.stats.words);
});

test('sentences unit respects exact amount and bounds', () => {
  const minRes = generateLorem({
    ...DEFAULT_OPTIONS,
    theme: 'startup',
    unit: 'sentences',
    amount: UNIT_BOUNDS.sentences.min,
  });
  const maxRes = generateLorem({
    ...DEFAULT_OPTIONS,
    theme: 'startup',
    unit: 'sentences',
    amount: UNIT_BOUNDS.sentences.max,
  });

  if (!minRes.ok) assert.fail(minRes.error);
  if (!maxRes.ok) assert.fail(maxRes.error);

  assert.equal(minRes.stats.sentences, 1);
  assert.equal(maxRes.stats.sentences, 100);
});

test('boundary values work for all units and max seed', () => {
  const maxP = generateLorem({
    ...DEFAULT_OPTIONS,
    unit: 'paragraphs',
    amount: UNIT_BOUNDS.paragraphs.max,
    seed: MAX_SEED,
  });
  const maxW = generateLorem({
    ...DEFAULT_OPTIONS,
    unit: 'words',
    amount: UNIT_BOUNDS.words.max,
    seed: 0,
  });
  const maxL = generateLorem({
    ...DEFAULT_OPTIONS,
    unit: 'list',
    amount: UNIT_BOUNDS.list.max,
    seed: 1,
  });

  if (!maxP.ok) assert.fail(maxP.error);
  if (!maxW.ok) assert.fail(maxW.error);
  if (!maxL.ok) assert.fail(maxL.error);

  assert.equal(maxP.blocks.filter((b) => b.type === 'paragraph').length, 50);
  assert.equal(maxW.stats.words, 1000);
  assert.equal(maxL.blocks[0].type === 'list' ? maxL.blocks[0].items.length : 0, 50);
});

test('validation rejects out-of-bounds amounts, seeds, and invalid enum values', () => {
  const tooFewWords = generateLorem({ ...DEFAULT_OPTIONS, unit: 'words', amount: 4 });
  assert.equal(tooFewWords.ok, false);
  if (!tooFewWords.ok) assert.equal(tooFewWords.error, 'invalid-amount');

  const tooManyWords = generateLorem({ ...DEFAULT_OPTIONS, unit: 'words', amount: 1001 });
  assert.equal(tooManyWords.ok, false);
  if (!tooManyWords.ok) assert.equal(tooManyWords.error, 'invalid-amount');

  const floatAmount = generateLorem({ ...DEFAULT_OPTIONS, unit: 'paragraphs', amount: 2.5 });
  assert.equal(floatAmount.ok, false);
  if (!floatAmount.ok) assert.equal(floatAmount.error, 'invalid-amount');

  const negSeed = generateLorem({ ...DEFAULT_OPTIONS, seed: -1 });
  assert.equal(negSeed.ok, false);
  if (!negSeed.ok) assert.equal(negSeed.error, 'invalid-seed');

  const hugeSeed = generateLorem({ ...DEFAULT_OPTIONS, seed: MAX_SEED + 1 });
  assert.equal(hugeSeed.ok, false);
  if (!hugeSeed.ok) assert.equal(hugeSeed.error, 'invalid-seed');

  assert.deepEqual(parseSeedInput('42'), { ok: true, seed: 42 });
  assert.deepEqual(parseSeedInput('0'), { ok: true, seed: 0 });
  assert.deepEqual(parseSeedInput(String(MAX_SEED)), { ok: true, seed: MAX_SEED });
  assert.deepEqual(parseSeedInput(''), { ok: false });
  assert.deepEqual(parseSeedInput('-5'), { ok: false });
  assert.deepEqual(parseSeedInput('abc'), { ok: false });
  assert.deepEqual(parseSeedInput('12.3'), { ok: false });
  assert.deepEqual(parseSeedInput(String(MAX_SEED + 1)), { ok: false });
});

test('length presets change list items on every theme, Latin included', () => {
  for (const theme of THEME_IDS) {
    for (const amount of [UNIT_BOUNDS.list.min + 1, UNIT_BOUNDS.list.max]) {
      const words = (['short', 'medium', 'long'] as const).map((length) => {
        const res = generateLorem({ ...DEFAULT_OPTIONS, theme, unit: 'list', amount, length });
        if (!res.ok) assert.fail(res.error);
        return res.stats.words;
      });
      assert.ok(words[0] < words[1] && words[1] < words[2], `${theme}/${amount}: ${words.join(', ')}`);
    }
  }
  const tooMany = generateLorem({
    ...DEFAULT_OPTIONS,
    unit: 'list',
    amount: UNIT_BOUNDS.list.max + 1,
    length: 'medium',
  });
  assert.deepEqual(tooMany, { ok: false, error: 'invalid-amount' });
});
