import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  buildComparisonCsv,
  calculateLeaseVsBuy,
  DEFAULT_INPUT,
  type CsvLabels,
} from '../src/apps/lease-vs-buy-car/auto.ts';
import { csvLayoutFor } from '../src/lib/i18n/format.ts';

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
});
