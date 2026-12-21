import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { processLines, type LineOptions } from '../src/apps/dedupe-sort-lines/lines.ts';

const base: LineOptions = {
  dedupe: true,
  caseSensitive: false,
  trimLines: true,
  removeEmpty: true,
  sort: 'numeric-asc',
  locale: 'en',
};

describe('dedupe-sort-lines numeric sort follows the selected language', () => {
  it('sorts Italian decimal commas by value, not by the digits before the comma', () => {
    const result = processLines('1,5 kg\n1,25 kg\n0,75 kg', { ...base, locale: 'it' });
    assert.equal(result.output, '0,75 kg\n1,25 kg\n1,5 kg');
  });

  it('sorts Dutch decimal commas and dot-grouped thousands by value', () => {
    const result = processLines('1.250 stuks\n999 stuks\n2,5 stuks', { ...base, locale: 'nl' });
    assert.equal(result.output, '2,5 stuks\n999 stuks\n1.250 stuks');
  });

  it('keeps English thousands together when sorting numerically', () => {
    const result = processLines('1,000 users\n999 users\n20 users', { ...base, locale: 'en' });
    assert.equal(result.output, '20 users\n999 users\n1,000 users');
  });

  it('sorts English decimals by value in descending order', () => {
    const result = processLines('1.5 m\n1.25 m\n10 m', { ...base, locale: 'en', sort: 'numeric-desc' });
    assert.equal(result.output, '10 m\n1.5 m\n1.25 m');
  });

  it('places lines without a leading number after the numeric lines', () => {
    const result = processLines('banana\n2,5 it\n1 it', { ...base, locale: 'it' });
    assert.equal(result.output, '1 it\n2,5 it\nbanana');
  });
});

describe('dedupe-sort-lines case folding follows the selected language', () => {
  it('treats Turkish I and dotless ı as one letter only when the language is Turkish', () => {
    assert.equal(processLines('I\nı', { ...base, sort: 'none', locale: 'tr' }).outputLines, 1);
    assert.equal(processLines('I\nı', { ...base, sort: 'none', locale: 'en' }).outputLines, 2);
  });

  it('removes case-only duplicates for an ordinary language and keeps the first spelling', () => {
    const result = processLines('ITEM\nitem\nItem', { ...base, sort: 'none', locale: 'nl' });
    assert.equal(result.output, 'ITEM');
    assert.equal(result.removedDuplicates, 2);
  });

  it('falls back to English for an invalid locale tag instead of throwing', () => {
    const result = processLines('Apple\napple\n2\n10', { ...base, locale: 'not a locale!' });
    assert.equal(result.output, '2\n10\nApple');
    assert.equal(result.removedDuplicates, 1);
  });
});
