import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  analyzeFrequencies,
  csvDownloadText,
  DEFAULT_SAMPLE_TEXT,
  detectStopWordLanguage,
  formatCsv,
  formatJson,
  MAX_INPUT_CHARS,
  MAX_MIN_COUNT,
  MAX_MIN_WORD_LENGTH,
  tokenizeWords,
} from '../src/apps/word-frequency-analyzer/analyzer.ts';

describe('tokenizeWords', () => {
  it('handles Unicode scripts, Vietnamese NFC/NFD, apostrophes, and hyphens', () => {
    const nfc = 'Tiếng Việt và café naïve well-known don’t foo-bar!';
    const nfd = nfc.normalize('NFD');
    assert.deepEqual(tokenizeWords(nfc), tokenizeWords(nfd));
    assert.deepEqual(tokenizeWords(nfc), [
      'Tiếng',
      'Việt',
      'và',
      'café',
      'naïve',
      'well-known',
      'don’t',
      'foo-bar',
    ]);
  });

  it('strips trailing hyphens/apostrophes and ignores standalone numbers or punctuation', () => {
    assert.deepEqual(tokenizeWords('--- 12345 word- "hello\' ...'), ['word', 'hello']);
  });

  it('supports Cyrillic and Greek words', () => {
    assert.deepEqual(tokenizeWords('Привет мир, Ελλάδα!'), ['Привет', 'мир', 'Ελλάδα']);
  });
});

describe('analyzeFrequencies — worked example verification', () => {
  const sample = 'Coffee beans make great coffee. Great coffee beans inspire coffee lovers.';

  it('matches the worked example for 1-grams', () => {
    const res = analyzeFrequencies(sample, { ngramSize: 1, ignoreStopWords: true });
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.data.totalWords, 11);
    assert.equal(res.data.uniqueWords, 6);
    assert.equal(res.data.lexicalDiversity.toFixed(4), (6 / 11).toFixed(4));
    assert.equal(res.data.totalNgrams, 11);
    assert.ok(res.data.topEntry);
    assert.equal(res.data.topEntry.term, 'coffee');
    assert.equal(res.data.topEntry.count, 4);
    assert.equal((res.data.topEntry.seoDensity * 100).toFixed(1), '36.4');
    assert.equal((res.data.topEntry.share * 100).toFixed(1), '36.4');
  });

  it('matches the worked example for 2-grams (SEO density vs share)', () => {
    const res = analyzeFrequencies(sample, { ngramSize: 2, ignoreStopWords: true });
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.data.totalWords, 11);
    assert.equal(res.data.totalNgrams, 10);

    const coffeeBeans = res.data.items.find((i) => i.term === 'coffee beans');
    const greatCoffee = res.data.items.find((i) => i.term === 'great coffee');
    assert.ok(coffeeBeans);
    assert.ok(greatCoffee);
    assert.equal(coffeeBeans.count, 2);
    assert.equal(greatCoffee.count, 2);
    assert.equal((coffeeBeans.seoDensity * 100).toFixed(1), '36.4');
    assert.equal((coffeeBeans.share * 100).toFixed(1), '20.0');
  });
});

describe('analyzeFrequencies — n-grams and density formulas', () => {
  it('allows overlapping repeated n-grams to exceed 100% under SEO density', () => {
    const res = analyzeFrequencies('alpha alpha alpha', { ngramSize: 2, ignoreStopWords: false });
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.data.totalWords, 3);
    assert.equal(res.data.totalNgrams, 2);
    assert.equal(res.data.items.length, 1);
    assert.equal(res.data.items[0]!.term, 'alpha alpha');
    assert.equal(res.data.items[0]!.count, 2);
    assert.equal((res.data.items[0]!.seoDensity * 100).toFixed(2), '133.33');
    assert.equal((res.data.items[0]!.share * 100).toFixed(2), '100.00');
  });

  it('extracts 3-grams and 4-grams cleanly', () => {
    const text = 'search engine optimization guide and search engine optimization checklist';
    const tri = analyzeFrequencies(text, { ngramSize: 3, ignoreStopWords: true });
    if (!tri.ok) assert.fail(tri.error);
    assert.equal(tri.data.items[0]!.term, 'search engine optimization');
    assert.equal(tri.data.items[0]!.count, 2);

    const four = analyzeFrequencies(
      'build fast web apps build fast web apps',
      { ngramSize: 4, ignoreStopWords: true },
    );
    if (!four.ok) assert.fail(four.error);
    assert.equal(four.data.items[0]!.term, 'build fast web apps');
    assert.equal(four.data.items[0]!.count, 2);
  });

  it('keeps interior stop words in multi-word phrases while excluding edge stop words', () => {
    const text = 'state of the art design and call to action';
    const four = analyzeFrequencies(text, { ngramSize: 4, ignoreStopWords: true, stopWordLang: 'en' });
    if (!four.ok) assert.fail(four.error);
    assert.ok(four.data.items.some((e) => e.term === 'state of the art'));

    const two = analyzeFrequencies(text, { ngramSize: 2, ignoreStopWords: true, stopWordLang: 'en' });
    if (!two.ok) assert.fail(two.error);
    assert.equal(two.data.items.some((e) => e.term === 'of the'), false);
    assert.equal(two.data.items.some((e) => e.term === 'to action'), false);
  });
});

describe('stop words, case sensitivity, and filters', () => {
  it('auto-detects Vietnamese stop words and filters them accurately', () => {
    const vi = 'Phân tích văn bản là một công cụ của chúng tôi và là giải pháp cho bạn';
    assert.equal(detectStopWordLanguage(tokenizeWords(vi)), 'vi');

    const res = analyzeFrequencies(vi, { ngramSize: 1, ignoreStopWords: true, stopWordLang: 'auto' });
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.data.activeStopWordLang, 'vi');
    assert.equal(res.data.items.some((e) => e.term === 'là'), false);
    assert.equal(res.data.items.some((e) => e.term === 'và'), false);
    assert.equal(res.data.items.some((e) => e.term === 'phân'), true);
  });

  it('respects custom stop words and case-sensitive mode', () => {
    const text = 'Brand brand Acme acme Rocket';
    const insensitive = analyzeFrequencies(text, {
      ignoreStopWords: true,
      stopWordLang: 'none',
      customStopWords: 'brand, acme',
      caseSensitive: false,
    });
    if (!insensitive.ok) assert.fail(insensitive.error);
    assert.deepEqual(
      insensitive.data.items.map((e) => e.term),
      ['rocket'],
    );

    const sensitive = analyzeFrequencies('Code code CODE', {
      ignoreStopWords: false,
      caseSensitive: true,
    });
    if (!sensitive.ok) assert.fail(sensitive.error);
    assert.equal(sensitive.data.uniqueWords, 3);
    assert.equal(sensitive.data.items.length, 3);
  });

  it('applies minWordLength, minCount, search, sort, topN, and preserves true rank', () => {
    const res = analyzeFrequencies('cat dog dog bird bird bird ant ant ant ant', {
      ignoreStopWords: false,
      minWordLength: 3,
      minCount: 2,
      sortBy: 'term',
      sortDir: 'asc',
      topN: 0,
    });
    if (!res.ok) assert.fail(res.error);
    assert.deepEqual(
      res.data.items.map((e) => ({ rank: e.rank, term: e.term, count: e.count })),
      [
        { rank: 1, term: 'ant', count: 4 },
        { rank: 2, term: 'bird', count: 3 },
        { rank: 3, term: 'dog', count: 2 },
      ],
    );

    const searched = analyzeFrequencies('cat dog dog bird bird bird ant ant ant ant', {
      ignoreStopWords: false,
      search: 'dog',
    });
    if (!searched.ok) assert.fail(searched.error);
    assert.equal(searched.data.items.length, 1);
    assert.equal(searched.data.items[0]!.rank, 3);

    const limited = analyzeFrequencies(DEFAULT_SAMPLE_TEXT, { topN: 3, ignoreStopWords: true });
    if (!limited.ok) assert.fail(limited.error);
    assert.equal(limited.data.items.length, 3);
    assert.ok(limited.data.matchedTerms > 3);
  });

  it('handles empty and punctuation-only input safely', () => {
    for (const input of ['', '   ', '!!! ... --- 123']) {
      const res = analyzeFrequencies(input);
      if (!res.ok) assert.fail(res.error);
      assert.equal(res.data.totalWords, 0);
      assert.equal(res.data.uniqueWords, 0);
      assert.equal(res.data.lexicalDiversity, 0);
      assert.equal(res.data.totalNgrams, 0);
      assert.equal(res.data.topEntry, null);
      assert.deepEqual(res.data.items, []);
    }
  });
});

describe('validation errors and exports', () => {
  it('returns discriminated union errors for out-of-bounds options', () => {
    const tooLong = analyzeFrequencies('a'.repeat(MAX_INPUT_CHARS + 1));
    assert.equal(tooLong.ok, false);
    if (!tooLong.ok) assert.equal(tooLong.error, 'INPUT_TOO_LONG');

    const badNgram = analyzeFrequencies('hello world', { ngramSize: 5 as 1 });
    assert.equal(badNgram.ok, false);
    if (!badNgram.ok) assert.equal(badNgram.error, 'INVALID_NGRAM_SIZE');

    const badMinLen = analyzeFrequencies('hello world', { minWordLength: MAX_MIN_WORD_LENGTH + 1 });
    assert.equal(badMinLen.ok, false);
    if (!badMinLen.ok) assert.equal(badMinLen.error, 'INVALID_MIN_LENGTH');

    const badMinCount = analyzeFrequencies('hello world', { minCount: MAX_MIN_COUNT + 1 });
    assert.equal(badMinCount.ok, false);
    if (!badMinCount.ok) assert.equal(badMinCount.error, 'INVALID_MIN_COUNT');

    const nonInt = analyzeFrequencies('hello world', { minWordLength: 1.5 });
    assert.equal(nonInt.ok, false);
    if (!nonInt.ok) assert.equal(nonInt.error, 'INVALID_MIN_LENGTH');
  });

  it('formats CSV and JSON exports cleanly', () => {
    const res = analyzeFrequencies('coffee beans coffee', { ngramSize: 2, ignoreStopWords: false });
    if (!res.ok) assert.fail(res.error);

    const csv = formatCsv(res.data);
    const lines = csv.split('\n');
    assert.equal(lines[0], 'rank,term,count,seo_density_pct,share_pct');
    assert.equal(lines.length, 3);
    assert.ok(lines[1]!.includes('beans coffee,1,66.67,50.00'));

    const parsed = JSON.parse(formatJson(res.data)) as {
      summary: { totalWords: number; ngramSize: number; totalNgrams: number };
      items: Array<{ rank: number; term: string; count: number; seoDensityPct: number; sharePct: number }>;
    };
    assert.equal(parsed.summary.totalWords, 3);
    assert.equal(parsed.summary.ngramSize, 2);
    assert.equal(parsed.summary.totalNgrams, 2);
    assert.equal(parsed.items.length, 2);
    assert.equal(parsed.items[0]!.seoDensityPct, 66.67);
    assert.equal(parsed.items[0]!.sharePct, 50);
  });
});

describe('tokenizer marks, digit-led words and Vietnamese detection', () => {
  it('keeps combining marks inside words and digit-led words whole', () => {
    assert.deepEqual(tokenizeWords('हिन्दी भाषा'), ['हिन्दी', 'भाषा']);
    assert.deepEqual(tokenizeWords('the 3rd 4K video'), ['the', '3rd', '4K', 'video']);
  });

  it('still ignores runs without a letter at the boundary', () => {
    assert.deepEqual(tokenizeWords('2026 3.5 1,000 10-20 5 x 7a'), ['x', '7a']);
    assert.deepEqual(tokenizeWords('\u0301 123'), []);
  });

  it('keeps decimal and grouped numbers attached to their letters', () => {
    assert.deepEqual(tokenizeWords('3.5mm 1,000th v2.0'), ['3.5mm', '1,000th', 'v2.0']);
    assert.deepEqual(tokenizeWords('2. a,b end.3 4,x'), ['a', 'b', 'end', 'x']);
  });

  it('does not take French circumflexes for Vietnamese', () => {
    assert.equal(detectStopWordLanguage(tokenizeWords('Être prêt, bientôt.')), 'en');
    assert.equal(detectStopWordLanguage(tokenizeWords('Đà Nẵng')), 'vi');
    assert.equal(detectStopWordLanguage(tokenizeWords('Hà Nội')), 'vi');
  });
});

describe('straight and curly apostrophes', () => {
  it('counts both spellings as one term, with and without case sensitivity', () => {
    const text = "don't don’t Don’t";
    const folded = analyzeFrequencies(text, { ignoreStopWords: false });
    if (!folded.ok) assert.fail(folded.error);
    assert.equal(folded.data.uniqueWords, 1);
    assert.deepEqual(
      folded.data.items.map((e) => [e.term, e.count]),
      [["don't", 3]],
    );

    const sensitive = analyzeFrequencies(text, { ignoreStopWords: false, caseSensitive: true });
    if (!sensitive.ok) assert.fail(sensitive.error);
    assert.deepEqual(
      sensitive.data.items.map((e) => [e.term, e.count]),
      [
        ["don't", 2],
        ["Don't", 1],
      ],
    );
  });

  it('finds a term whichever apostrophe the text or the search box uses', () => {
    for (const [text, search] of [
      ['l’acqua', "l'acqua"],
      ["l'acqua", 'l’acqua'],
    ] as const) {
      const res = analyzeFrequencies(text, { search });
      if (!res.ok) assert.fail(res.error);
      assert.equal(res.data.matchedTerms, 1);
    }
  });
});

describe('CSV layout and byte-order mark', () => {
  const sixteenWords =
    'alpha bravo charlie delta echo foxtrot golf hotel india juliet kilo lima mike november oscar papa';
  const european = { delimiter: ';', decimal: ',' } as const;

  it('writes the delimiter and decimal separator of a semicolon layout', () => {
    const res = analyzeFrequencies(sixteenWords, { ignoreStopWords: false, topN: 1 });
    if (!res.ok) assert.fail(res.error);
    assert.deepEqual(formatCsv(res.data, european).split('\n'), [
      'rank;term;count;seo_density_pct;share_pct',
      '1;alpha;1;6,25;6,25',
    ]);
  });

  it('quotes a term that contains the semicolon delimiter', () => {
    const res = analyzeFrequencies('alpha', { ignoreStopWords: false });
    if (!res.ok) assert.fail(res.error);
    const result = {
      ...res.data,
      items: [{ rank: 1, term: 'a;b', count: 1, seoDensity: 1, share: 1 }],
    };
    assert.equal(formatCsv(result, european).split('\n')[1], '1;"a;b";1;100,00;100,00');
    assert.equal(formatCsv(result).split('\n')[1], '1,a;b,1,100.00,100.00');
  });

  it('prefixes the download text with a UTF-8 byte-order mark', () => {
    const text = csvDownloadText('a,b');
    assert.equal(text.charCodeAt(0), 0xfeff);
    assert.equal(text.slice(1), 'a,b');
  });
});
