import assert from 'node:assert/strict';
import test from 'node:test';
import { csvLayoutFor } from '../src/lib/i18n/format.ts';

test('csvLayoutFor pairs a ; delimiter with decimal commas and keeps comma locales on decimal points', () => {
  assert.deepEqual(csvLayoutFor('en'), { delimiter: ',', decimal: '.' });
  assert.deepEqual(csvLayoutFor('ja'), { delimiter: ',', decimal: '.' });
  assert.deepEqual(csvLayoutFor('es-419'), { delimiter: ',', decimal: '.' });
  assert.deepEqual(csvLayoutFor('de'), { delimiter: ';', decimal: ',' });
  assert.deepEqual(csvLayoutFor('es-es'), { delimiter: ';', decimal: ',' });
  assert.deepEqual(csvLayoutFor('pt-br'), { delimiter: ';', decimal: ',' });
});
