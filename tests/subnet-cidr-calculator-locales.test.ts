import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { csvLayoutFor } from '../src/lib/i18n/format.ts';
import {
  formatCountFor,
  formatSubnetCsv,
  formatTotalFor,
  formatBigIntCount,
  parseAndCalculateCidr,
  type CsvLabels,
} from '../src/apps/subnet-cidr-calculator/subnet.ts';

const dir = new URL('../src/apps/subnet-cidr-calculator/locales/', import.meta.url);
const packs = new Map<string, unknown>(
  fs
    .readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .map((file) => [file.slice(0, -5), JSON.parse(fs.readFileSync(new URL(file, dir), 'utf8'))]),
);

function leaves(value: unknown, path = '', out = new Map<string, string>()): Map<string, string> {
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) leaves(child, `${path}.${key}`, out);
  } else {
    out.set(path, String(value));
  }
  return out;
}

const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join(',');

function packProblems(en: unknown, pack: unknown): string[] {
  const problems: string[] = [];
  const source = leaves(en);
  const target = leaves(pack);
  if ([...source.keys()].join('|') !== [...target.keys()].join('|')) problems.push('keys');
  for (const [key, text] of source) {
    const other = target.get(key);
    if (other !== undefined && placeholders(text) !== placeholders(other))
      problems.push(`placeholders ${key}`);
  }
  const { title = '', description = '' } = pack as { title?: string; description?: string };
  if (title.length > 60) problems.push('title length');
  if (description.length > 155) problems.push('description length');
  if (title.includes(' | Lumi')) problems.push('title suffix');
  return problems;
}

test('every pack matches en.json and fits the search result limits', () => {
  for (const id of ['en', 'vi', 'es-419', 'es-es', 'de', 'ja', 'fr', 'pt-br', 'pt-pt', 'it'])
    assert.ok(packs.has(id), id);
  for (const [id, pack] of packs) assert.deepEqual(packProblems(packs.get('en'), pack), [], id);
});

test('titles and descriptions are unique across packs', () => {
  for (const field of ['title', 'description'] as const) {
    const values = [...packs.values()].map((pack) => (pack as Record<string, string>)[field]);
    assert.equal(new Set(values).size, values.length, field);
  }
});

test('limits accept 60 and 155 characters and reject a broken pack', () => {
  const en = { title: 'T', description: 'D', steps: ['a', 'b'], ui: { include: 'Include {day}' } };
  const boundary = { ...en, title: 'x'.repeat(60), description: 'x'.repeat(155) };
  assert.deepEqual(packProblems(en, boundary), []);

  const broken = {
    title: `${'x'.repeat(50)} | Lumi ${'x'.repeat(10)}`,
    description: 'x'.repeat(156),
    steps: ['a'],
    ui: { include: 'Include {tag}' },
  };
  assert.deepEqual(packProblems(en, broken), [
    'keys',
    'placeholders .ui.include',
    'title length',
    'description length',
    'title suffix',
  ]);
});

// Protocol names, CIDR examples and terms that are spelled the same in the target language.
const IDENTICAL = new Set([
  'IPv4',
  'IPv6',
  'VPC',
  'LAN',
  'RFC 3021',
  '#',
  'Loopback',
  'Link-local',
  'Multicast',
  'Broadcast',
  'Total',
  'bits',
  // Vietnamese networking copy keeps these English terms.
  'Subnet mask',
  'Wildcard mask',
  'Global unicast',
  'Unique local (fc00::/7)',
]);

test('no translated leaf is left in English', () => {
  const source = leaves(packs.get('en'));
  for (const [id, pack] of packs) {
    if (id === 'en') continue;
    for (const [key, text] of leaves(pack)) {
      if (text === source.get(key)) assert.ok(IDENTICAL.has(text), `${id} ${key}: ${text}`);
    }
  }
});

function csvFor(lang: 'en' | 'vi' | 'de' | 'es-es' | 'ja'): string {
  const res = parseAndCalculateCidr('192.168.1.0/24');
  if (!res.ok) assert.fail(res.error);
  const labels = new Proxy({} as CsvLabels, {
    get: (_, key) => (key === 'scopeValue' ? 'Private; RFC 1918' : String(key)),
  });
  return formatSubnetCsv(res.value, labels, null, csvLayoutFor(lang).delimiter);
}

test('CSV starts with a BOM and uses the locale delimiter', () => {
  for (const lang of ['de', 'es-es'] as const) {
    const lines = csvFor(lang).split('\r\n');
    assert.equal(lines[0], '\uFEFFfield;value');
    assert.ok(lines.includes('canonicalCidr;192.168.1.0/24'));
    assert.ok(lines.includes('scope;"Private; RFC 1918"'));
  }
  for (const lang of ['en', 'vi', 'ja'] as const) {
    const lines = csvFor(lang).split('\r\n');
    assert.equal(lines[0], '\uFEFFfield,value');
    assert.ok(lines.includes('scope,Private; RFC 1918'));
  }
});

test('counts are grouped the way the page locale writes them', () => {
  for (const lang of ['en', 'ja', 'es-419'] as const) {
    assert.equal(formatCountFor(lang, 65534n), '65,534');
  }
  for (const lang of ['de', 'es-es', 'vi'] as const) {
    assert.equal(formatCountFor(lang, 65534n), '65.534');
    assert.equal(formatCountFor(lang, 0n), '0');
  }
  assert.equal(formatCountFor('de', 1n << 80n), '1.208.925.819.614.629.174.706.176');
  assert.equal(formatTotalFor('en', formatBigIntCount(1n << 80n)), '1.209 × 10^24');
  assert.equal(formatTotalFor('de', formatBigIntCount(1n << 80n)), '1,209 × 10^24');
  assert.equal(formatTotalFor('vi', formatBigIntCount(65536n)), '65.536');
});
