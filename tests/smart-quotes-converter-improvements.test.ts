import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { convertQuotes } from '../src/apps/smart-quotes-converter/quotes.ts';

const localeDir = new URL('../src/apps/smart-quotes-converter/locales/', import.meta.url);

describe('smart-quotes-converter improvements', () => {
  it('normalizes the whole U+2000 to U+200A space block, including en quad and em quad', () => {
    for (let code = 0x2000; code <= 0x200a; code += 1) {
      const result = convertQuotes(`a${String.fromCharCode(code)}b`);
      assert.equal(result.output, 'a b', `U+${code.toString(16)}`);
      assert.equal(result.counts.spaces, 1, `U+${code.toString(16)}`);
    }
  });

  it('keeps every locale title and description within search limits without an offline claim', () => {
    for (const file of readdirSync(localeDir)) {
      const pack = JSON.parse(readFileSync(new URL(file, localeDir), 'utf8'));
      assert.ok(pack.title.length <= 60, `${file} title ${pack.title.length}`);
      assert.ok(pack.description.length <= 155, `${file} description ${pack.description.length}`);
    }
    const english = JSON.parse(readFileSync(new URL('en.json', localeDir), 'utf8'));
    assert.doesNotMatch(english.description, /offline/i);
  });
});

describe('smart-quotes-converter quote after an elision', () => {
  it('opens a double quote that follows an elision apostrophe', () => {
    const smarten = (input: string, style: 'english' | 'french' | 'german') =>
      convertQuotes(input, { mode: 'smarten', style }).output;

    assert.equal(smarten('l\'"amour"', 'french'), 'l’«\u00A0amour\u00A0»');
    assert.equal(smarten('dell\'"opera"', 'english'), 'dell’“opera”');
    assert.equal(smarten('l’"Ode"', 'german'), 'l’„Ode“');
    // A closing quote after a trailing possessive stays closing.
    assert.equal(smarten('"the dogs\'" end', 'english'), '“the dogs’” end');
  });
});

describe('smart-quotes-converter other Unicode dashes', () => {
  it('straightens hyphen, non-breaking hyphen, figure dash and horizontal bar', () => {
    const result = convertQuotes('a\u2010b\u2011c\u2012d\u2015e');
    assert.equal(result.output, 'a-b-c-d--e');
    assert.equal(result.counts.dashes, 4);
    assert.equal(result.counts.total, 4);
  });

  it('leaves the minus sign and the double vertical line unchanged', () => {
    const input = '5\u22123 \u2016x\u2016';
    const result = convertQuotes(input);
    assert.equal(result.output, input);
    assert.equal(result.counts.total, 0);
  });

  it('keeps every dash when the dash option is off', () => {
    const input = '\u2010\u2011\u2012\u2015';
    const result = convertQuotes(input, { convertDashes: false });
    assert.equal(result.output, input);
    assert.equal(result.counts.dashes, 0);
  });
});
