import assert from 'node:assert/strict';
import { test } from 'node:test';
import { extractUrls, type ExtractOptions } from '../src/apps/url-extractor/extract.ts';

const options: ExtractOptions = {
  dedupe: false,
  stripWww: false,
  stripTracking: false,
  sortOrder: 'original',
};

const urls = (input: string): string[] => extractUrls(input, options).urls.map((item) => item.url);

test('a Markdown link whose text is a URL yields the text and the target separately', () => {
  assert.deepEqual(urls('[https://a.example/x](https://b.example/y)'), [
    'https://a.example/x',
    'https://b.example/y',
  ]);
  // Without a path the two used to fuse into an invalid host, and both links were lost.
  assert.deepEqual(urls('[https://a.example](https://a.example)'), [
    'https://a.example',
    'https://a.example',
  ]);
  assert.deepEqual(urls('[www.a.example/p](www.b.example/q)'), [
    'https://www.a.example/p',
    'https://www.b.example/q',
  ]);
});

test('brackets that do not open a Markdown target stay in the URL', () => {
  assert.deepEqual(urls('https://a.example/s?ids[]=1&f[0]x=(2) http://[::1]:8080/a'), [
    'https://a.example/s?ids[]=1&f[0]x=(2)',
    'http://[::1]:8080/a',
  ]);
});

test('drops Markdown emphasis markers that wrap a link', () => {
  assert.deepEqual(
    urls(
      '**https://a.example/1** *www.a.example/2*, ~~https://a.example/3~~. (***https://a.example/4***) **https://a.example/5.**',
    ),
    [
      'https://a.example/1',
      'https://www.a.example/2',
      'https://a.example/3',
      'https://a.example/4',
      'https://a.example/5',
    ],
  );
});

test('keeps asterisks and tildes that have no matching opener', () => {
  assert.deepEqual(urls('https://a.example/files/* https://a.example/~~ **see https://a.example/x**'), [
    'https://a.example/files/*',
    'https://a.example/~~',
    'https://a.example/x**',
  ]);
  // A marker that only opens leaves the URL unchanged.
  assert.deepEqual(urls('**https://a.example/y'), ['https://a.example/y']);
});
