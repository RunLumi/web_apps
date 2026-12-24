import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import {
  MAX_URL_LENGTH,
  buildQueryString,
  decodeText,
  encodeText,
  hasMalformedQuery,
  parseUrlString,
  rebuildUrl,
  withAssumedScheme,
} from '../src/apps/url-encoder-parser/url.ts';

const SAMPLE_URL =
  'https://runlumi.app/webapps/json-to-csv?lang=vi&q=ch%C3%A0o%20b%E1%BA%A1n&tag=csv#preview';

test('encodeText encodes component vs uri scopes and enforces limit', () => {
  assert.equal(MAX_URL_LENGTH, 200_000);
  assert.equal(
    encodeText('chào bạn/1?a=b&c=d', 'component'),
    'ch%C3%A0o%20b%E1%BA%A1n%2F1%3Fa%3Db%26c%3Dd',
  );
  assert.equal(
    encodeText('https://runlumi.app/vi?q=chào bạn#top', 'uri'),
    'https://runlumi.app/vi?q=ch%C3%A0o%20b%E1%BA%A1n#top',
  );
  assert.equal(encodeText('', 'component'), '');
  assert.throws(() => encodeText('a'.repeat(MAX_URL_LENGTH + 1), 'component'), { message: 'limit' });
  assert.throws(() => encodeText('a'.repeat(MAX_URL_LENGTH + 1), 'uri'), { message: 'limit' });
});

test('decodeText handles plusAsSpace, scope differences, and malformed percent sequences', () => {
  assert.equal(decodeText('ch%C3%A0o%20b%E1%BA%A1n', 'component'), 'chào bạn');
  assert.equal(decodeText('hello+world%21', 'component', false), 'hello+world!');
  assert.equal(decodeText('hello+world%21', 'component', true), 'hello world!');
  assert.equal(decodeText('a%2Fb', 'component'), 'a/b');
  assert.equal(decodeText('a%2Fb', 'uri'), 'a%2Fb');
  assert.equal(decodeText('100%', 'component'), null);
  assert.equal(decodeText('%E1%BA', 'component'), null);
  assert.equal(decodeText('%ZZ', 'uri'), null);
  assert.equal(decodeText('a'.repeat(MAX_URL_LENGTH + 1), 'component'), null);
});

test('parseUrlString matches worked example and preserves duplicate keys', () => {
  const parsed = parseUrlString(SAMPLE_URL);
  assert.deepEqual(parsed, {
    protocol: 'https:',
    origin: 'https://runlumi.app',
    host: 'runlumi.app',
    pathname: '/webapps/json-to-csv',
    search: '?lang=vi&q=ch%C3%A0o%20b%E1%BA%A1n&tag=csv',
    hash: '#preview',
    params: [
      { key: 'lang', value: 'vi' },
      { key: 'q', value: 'chào bạn' },
      { key: 'tag', value: 'csv' },
    ],
  });

  const duplicateParsed = parseUrlString('https://example.com/search?tag=csv&tag=web&tag=json');
  assert.deepEqual(duplicateParsed?.params, [
    { key: 'tag', value: 'csv' },
    { key: 'tag', value: 'web' },
    { key: 'tag', value: 'json' },
  ]);

  assert.equal(parseUrlString('not a valid url'), null);
  assert.equal(parseUrlString('   '), null);
  assert.equal(parseUrlString(`https://example.com/${'x'.repeat(MAX_URL_LENGTH)}`), null);
});

test('buildQueryString encodes pairs cleanly and rebuildUrl round-trips sample', () => {
  const parsed = parseUrlString(SAMPLE_URL);
  assert.ok(parsed);
  assert.equal(buildQueryString(parsed.params), '?lang=vi&q=ch%C3%A0o%20b%E1%BA%A1n&tag=csv');
  assert.equal(rebuildUrl(SAMPLE_URL, parsed.params), SAMPLE_URL);

  assert.equal(buildQueryString([]), '');
  assert.equal(buildQueryString([{ key: '', value: '' }]), '');
  assert.equal(buildQueryString([{ key: 'flag', value: '' }]), '?flag=');
  assert.equal(
    buildQueryString([
      { key: 'tag', value: 'csv' },
      { key: 'tag', value: 'a b' },
    ]),
    '?tag=csv&tag=a%20b',
  );
  assert.equal(
    rebuildUrl(SAMPLE_URL, [
      { key: 'tag', value: 'csv' },
      { key: 'tag', value: 'web' },
    ]),
    'https://runlumi.app/webapps/json-to-csv?tag=csv&tag=web#preview',
  );
  assert.equal(rebuildUrl('invalid', [{ key: 'a', value: '1' }]), null);
});

test('withAssumedScheme adds https:// only to typed hosts and reports it', () => {
  assert.deepEqual(withAssumedScheme('example.com/a?x=1'), {
    value: 'https://example.com/a?x=1',
    assumed: true,
  });
  assert.deepEqual(withAssumedScheme('localhost:3000/api'), {
    value: 'https://localhost:3000/api',
    assumed: true,
  });
  assert.deepEqual(withAssumedScheme('http://example.com'), {
    value: 'http://example.com',
    assumed: false,
  });
  assert.deepEqual(withAssumedScheme('mailto:hello@runlumi.app'), {
    value: 'mailto:hello@runlumi.app',
    assumed: false,
  });
  assert.deepEqual(withAssumedScheme('tel:12345'), { value: 'tel:12345', assumed: false });
  assert.deepEqual(withAssumedScheme('not a url'), { value: 'not a url', assumed: false });
  assert.deepEqual(withAssumedScheme('user@example.com'), { value: 'user@example.com', assumed: false });
});

test('parseUrlString and rebuildUrl accept typed hosts and keep real schemes intact', () => {
  const typed = parseUrlString('runlumi.app/webapps/json-to-csv?lang=vi');
  assert.equal(typed?.origin, 'https://runlumi.app');
  assert.equal(typed?.pathname, '/webapps/json-to-csv');
  assert.deepEqual(typed?.params, [{ key: 'lang', value: 'vi' }]);

  const withPort = parseUrlString('localhost:3000/api?q=1');
  assert.equal(withPort?.protocol, 'https:');
  assert.equal(withPort?.host, 'localhost:3000');

  assert.equal(parseUrlString('mailto:hello@runlumi.app')?.protocol, 'mailto:');
  assert.equal(parseUrlString('tel:12345')?.protocol, 'tel:');
  assert.equal(parseUrlString('user@example.com'), null);

  assert.equal(rebuildUrl('runlumi.app/a?x=1', [{ key: 'y', value: '2' }]), 'https://runlumi.app/a?y=2');
});

test('hasMalformedQuery flags query escapes that parsing would silently rewrite', () => {
  assert.equal(hasMalformedQuery(SAMPLE_URL), false);
  assert.equal(hasMalformedQuery('example.com/?q=a+b%20c&flag&x=%EF%BF%BD'), false);
  // Path and fragment escapes are shown and rebuilt as typed, so only the query counts.
  assert.equal(hasMalformedQuery('https://example.com/%ZZ?a=1#%E4%'), false);
  for (const bad of ['%E4%', '%ZZ', '%E1%BA', '100%', '%ED%A0%80']) {
    assert.equal(hasMalformedQuery(`https://example.com/?q=${bad}`), true, bad);
    assert.equal(hasMalformedQuery(`https://example.com/?${bad}=1`), true, bad);
  }
  assert.equal(hasMalformedQuery('not a url ?q=%ZZ'), false);
  assert.equal(hasMalformedQuery(''), false);
});

test('every locale keeps titles within 60 and descriptions within 155 characters', () => {
  const dir = new URL('../src/apps/url-encoder-parser/locales/', import.meta.url);
  for (const file of readdirSync(dir).filter((name) => name.endsWith('.json'))) {
    const { title, description } = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
    assert.ok(title.length > 0 && title.length <= 60, `${file} title has ${title.length} characters`);
    assert.ok(
      description.length > 0 && description.length <= 155,
      `${file} description has ${description.length} characters`,
    );
  }
});
