import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { stripDiacritics, type StripOptions } from '../src/apps/diacritics-stripper/strip.ts';

const base: StripOptions = {
  mode: 'plain',
  expandLigatures: true,
  lowercase: false,
  collapseSpaces: true,
};

describe('diacritics-stripper Dutch IJ ligature', () => {
  it('expands the IJ ligature in plain mode and keeps the case of each letter', () => {
    assert.equal(stripDiacritics('ĳsselmeer en Ĳ', base).output, 'ijsselmeer en IJ');
  });

  it('keeps the expanded letters in ASCII and URL slug modes', () => {
    assert.equal(stripDiacritics('Ĳsselmeer', { ...base, mode: 'ascii' }).output, 'IJsselmeer');
    assert.equal(stripDiacritics('Ĳsselmeer', { ...base, mode: 'slug' }).output, 'ijsselmeer');
  });

  it('drops the ligature in ASCII mode when ligature expansion is off', () => {
    const result = stripDiacritics('ĳsselmeer', { ...base, mode: 'ascii', expandLigatures: false });
    assert.equal(result.output, 'sselmeer');
  });

  it('leaves the ligature untouched in plain mode when ligature expansion is off', () => {
    assert.equal(stripDiacritics('ĳsselmeer', { ...base, expandLigatures: false }).output, 'ĳsselmeer');
  });
});
