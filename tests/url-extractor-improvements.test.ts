import assert from 'node:assert/strict';
import { test } from 'node:test';
import { extractUrls, formatOutput, type ExtractOptions } from '../src/apps/url-extractor/extract.ts';

const options: ExtractOptions = {
  dedupe: true,
  stripWww: false,
  stripTracking: false,
  sortOrder: 'original',
};

const urls = (input: string, extra: Partial<ExtractOptions> = {}): string[] =>
  extractUrls(input, { ...options, ...extra }).urls.map((item) => item.url);

test('stripping tracking parameters leaves the other parameters as written', () => {
  assert.deepEqual(
    urls('https://a.example/s?q=a%20b+c&utm_source=x&flag&sig=a%2Fb~', { stripTracking: true }),
    ['https://a.example/s?q=a%20b+c&flag&sig=a%2Fb~'],
  );
  assert.deepEqual(urls('https://a.example/s?utm%5Fsource=x&FBCLID=1', { stripTracking: true }), [
    'https://a.example/s',
  ]);
});

test('ends a URL at full-width CJK punctuation', () => {
  assert.deepEqual(
    urls(
      '詳しくはhttps://a.example/docs。次に「https://b.example/x」、（www.c.example）！https://d.example，e',
    ),
    ['https://a.example/docs', 'https://b.example/x', 'https://www.c.example', 'https://d.example'],
  );
});

test('trims German and Swiss closing quotes', () => {
  assert.deepEqual(
    urls('„https://a.example/1“ ‚https://a.example/2‘ »https://a.example/3« ›https://a.example/4‹'),
    [1, 2, 3, 4].map((n) => `https://a.example/${n}`),
  );
});

test('trims a very long run of unbalanced closers without stalling', () => {
  const url = 'https://a.example/x_(y)';
  const started = Date.now();
  assert.deepEqual(urls(url + ')'.repeat(100_000) + ']'.repeat(100_000)), [url]);
  assert.ok(Date.now() - started < 2000, 'trimming should take linear time');
});

test('Markdown output encodes parentheses that would break the link', () => {
  const input =
    'https://a.example/x(y https://a.example/a)b(c https://a.example/f_(g) https://a.example/h';
  assert.equal(
    formatOutput(extractUrls(input, options), 'markdown', 'original'),
    [
      '[a.example](https://a.example/x%28y)',
      '[a.example](https://a.example/a%29b%28c)',
      '[a.example](https://a.example/f_(g))',
      '[a.example](https://a.example/h)',
    ].join('\n'),
  );
});
