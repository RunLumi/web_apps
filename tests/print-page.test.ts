import assert from 'node:assert/strict';
import { test } from 'node:test';
import { printPageRule } from '../src/lib/print-page.ts';

test('printPageRule builds valid @page rules and trims whitespace', () => {
  assert.equal(printPageRule('A4 portrait', '15mm'), '@page { size: A4 portrait; margin: 15mm; }');
  assert.equal(printPageRule(' 297mm 210mm ', ' 0 '), '@page { size: 297mm 210mm; margin: 0; }');
  assert.equal(
    printPageRule('letter landscape', '0.5in'),
    '@page { size: letter landscape; margin: 0.5in; }',
  );
});

test('printPageRule rejects empty values and CSS rule injection', () => {
  for (const [size, margin] of [
    ['', '0'],
    ['A4', ''],
    ['A4; } body { display: none', '0'],
    ['A4', '10mm\n}'],
    ['url(https://evil.test)', '0'],
    ['A4', '10mm!important'],
  ]) {
    assert.throws(() => printPageRule(size, margin), RangeError);
  }
});
