import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, it } from 'node:test';
import { calculateLeaseVsBuy, DEFAULT_INPUT } from '../src/apps/lease-vs-buy-car/auto.ts';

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
});
