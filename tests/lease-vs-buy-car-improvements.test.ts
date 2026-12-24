import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  buildComparisonCsv,
  calculateLeaseVsBuy,
  DEFAULT_INPUT,
  type CsvLabels,
} from '../src/apps/lease-vs-buy-car/auto.ts';
import { csvLayoutFor, formatNumber } from '../src/lib/i18n/format.ts';
import type { LocaleId } from '../src/lib/i18n/locales.ts';

const LOCALES = new URL('../src/apps/lease-vs-buy-car/locales/', import.meta.url);
const packs = readdirSync(LOCALES).map((file) => ({
  file,
  pack: JSON.parse(readFileSync(new URL(file, LOCALES), 'utf8')),
}));

describe('lease-vs-buy-car improvements', () => {
  // $35,000 at a 58% residual leaves $14,700 of depreciation to prepay at most.
  it('keeps every title and description within the search snippet limits', () => {
    for (const { file, pack } of packs) {
      assert.ok(pack.title.length <= 60, `${file} title is ${pack.title.length}`);
      assert.ok(pack.description.length <= 155, `${file} description is ${pack.description.length}`);
    }
  });

  // Spreadsheets in ';' locales read "666.02" as text or as a date, not as a number.
  it('writes the CSV with the delimiter and decimal separator of the locale', () => {
    const res = calculateLeaseVsBuy(DEFAULT_INPUT);
    assert.ok(res.ok);
    const labels = new Proxy({} as CsvLabels, { get: (_, key) => String(key) });

    const french = buildComparisonCsv(res.data, labels, csvLayoutFor('fr')).split('\r\n');
    assert.ok(french.includes('monthlyPayment;666,02;487,65'));
    assert.ok(french.includes('moneyFactor;notApplicable;0,00250'));
    assert.ok(french.includes('salesTaxPct;7,00;7,00'));

    const english = buildComparisonCsv(res.data, labels, csvLayoutFor('en')).split('\r\n');
    assert.ok(english.includes('monthlyPayment,666.02,487.65'));

    const tricky = new Proxy({} as CsvLabels, {
      get: (_, key) => (key === 'metric' ? 'a;b' : String(key)),
    });
    const quoted = buildComparisonCsv(res.data, tricky, csvLayoutFor('fr'));
    assert.ok(quoted.startsWith('"a;b";buy;lease\r\n'));
  });

  // Dealers often say "2.5" for a money factor of 0.0025; a bare range does not say how to fix it.
  it('tells the user how to type the money factor in every locale', () => {
    for (const bad of [2.5, -0.0001]) {
      const res = calculateLeaseVsBuy({ ...DEFAULT_INPUT, leaseMoneyFactor: bad });
      assert.deepEqual(res, { ok: false, error: 'moneyFactorRange' });
    }
    assert.ok(calculateLeaseVsBuy({ ...DEFAULT_INPUT, leaseMoneyFactor: 0.05 }).ok);

    for (const { file, pack } of packs) {
      const locale = file.replace('.json', '') as LocaleId;
      const example = formatNumber(locale, 0.0025, { maximumFractionDigits: 4 });
      assert.ok(pack.ui.err_moneyFactorRange.includes(example), `${file} lacks ${example}`);
    }
  });

  // A screen reader can only announce "Monthly payment, Lease" if both axes are header cells.
  it('marks the comparison table headers for both columns and rows', () => {
    const app = readFileSync(new URL('../App.tsx', LOCALES), 'utf8');
    assert.equal(app.match(/<th scope="col">/g)?.length, 3);
    assert.match(app, /<th scope="row" className="row-head">\s*\{row\.label\}\s*<\/th>/);
    assert.ok(!app.includes('<td>{row.label}</td>'));
  });

  it('keeps row labels start-aligned and in the body weight, as the old cells were', () => {
    const css = readFileSync(new URL('../src/styles/tools.css', import.meta.url), 'utf8');
    assert.match(css, /th\.row-head\s*\{[^}]*text-align:\s*start/);
    assert.match(css, /th\.row-head\s*\{[^}]*font-weight:\s*inherit/);
  });
});
