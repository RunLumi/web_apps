import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DEFAULT_POD_INPUT,
  invalidPodFields,
  parsePodField,
} from '../src/apps/pod-profit-calculator/pod.ts';

// Portuguese (Portugal) and French write a space for thousands and a comma for decimals. A typed
// "1.000" used to read as 1 with no warning, so these fields now read dotted thousands as amounts.
test('pod fields read dotted thousands in Portuguese (Portugal) and French as amounts', () => {
  assert.equal(parsePodField('1.000', 'pt-PT'), 1000);
  assert.equal(parsePodField('1.000.000', 'fr'), 1000000);
  assert.equal(parsePodField('1.250,5', 'fr'), 1250.5);
  assert.equal(parsePodField('0.250', 'pt-PT'), 0.25);
  assert.equal(parsePodField('1.5', 'fr'), 1.5);
});

test('a typed amount with a broken dot group is not a number, so its field is marked', () => {
  for (const bad of ['1 000.000', '1.00.000', '1.000.5']) {
    assert.ok(Number.isNaN(parsePodField(bad, 'pt-PT')), bad);
  }
  const broken = { ...DEFAULT_POD_INPUT, retailPrice: parsePodField('1 000.000', 'pt-PT') };
  assert.deepEqual(invalidPodFields(broken), ['retailPrice']);
  const thousand = { ...DEFAULT_POD_INPUT, retailPrice: parsePodField('1.000', 'pt-PT') };
  assert.deepEqual(invalidPodFields(thousand), []);
});

test('a percentage typed with a dot group is flagged as too high instead of being used silently', () => {
  const input = { ...DEFAULT_POD_INPUT, transactionPct: parsePodField('2.900', 'fr') };
  assert.equal(input.transactionPct, 2900);
  assert.deepEqual(invalidPodFields(input), ['transactionPct']);
});
