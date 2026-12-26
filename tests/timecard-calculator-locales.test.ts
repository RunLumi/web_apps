import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { csvLayoutFor } from '../src/lib/i18n/format.ts';
import {
  DEFAULT_OPTIONS,
  calculateTimecard,
  createDefaultWeek,
  formatTimecardCsv,
  type TimecardCsvLabels,
} from '../src/apps/timecard-calculator/timecard.ts';

const dir = new URL('../src/apps/timecard-calculator/locales/', import.meta.url);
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
  for (const id of [
    'en',
    'vi',
    'es-419',
    'es-es',
    'de',
    'ja',
    'fr',
    'pt-br',
    'pt-pt',
    'it',
    'nl',
    'ko',
    'zh-hans',
    'zh-hant',
  ])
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

const labels: TimecardCsvLabels = {
  day: 'Day',
  enabled: 'Enabled',
  start: 'Start',
  end: 'End',
  breakMinutes: 'Break; min',
  overnight: 'Overnight',
  duration: 'Duration',
  decimalHours: 'Hours',
  yes: 'Yes',
  no: 'No',
  total: 'Total',
  regularHours: 'Regular hours',
  overtimeHours: 'Overtime hours',
  regularPay: 'Regular pay',
  overtimePay: 'Overtime pay',
  totalGrossPay: 'Total gross pay',
  dayNames: { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' },
};

test('CSV follows the locale delimiter and decimal separator', () => {
  const week = createDefaultWeek();
  week[5] = { day: 'sat', enabled: true, start: '09:00', end: '13:00', breakMinutes: 0 };
  const res = calculateTimecard(week, DEFAULT_OPTIONS);
  if (!res.ok) assert.fail(res.error.message);

  for (const lang of ['de', 'es-es', 'nl', 'vi'] as const) {
    const layout = csvLayoutFor(lang);
    const lines: string[] = formatTimecardCsv(res.value, labels, layout).split('\r\n');
    if (lang === 'vi') {
      assert.equal(lines[1], 'Mon,Yes,09:00,17:30,30,No,8:00,8.00');
      continue;
    }
    assert.equal(lines[0], 'Day;Enabled;Start;End;"Break; min";Overnight;Duration;Hours');
    assert.equal(lines[1], 'Mon;Yes;09:00;17:30;30;No;8:00;8,00');
    assert.ok(lines.includes('Total;;;;;;44:00;44,00'));
    assert.ok(lines.includes('Overtime hours;4,00'));
    assert.ok(lines.includes('Total gross pay;1150,00'));
  }
});

test('the Dutch, Korean and Chinese packs leave no string in English', () => {
  const source = leaves(packs.get('en'));
  for (const id of ['nl', 'ko', 'zh-hans', 'zh-hant']) {
    const target = leaves(packs.get(id));
    assert.deepEqual(
      [...source.keys()].filter((key) => source.get(key) === target.get(key)),
      [],
      id,
    );
  }
});
