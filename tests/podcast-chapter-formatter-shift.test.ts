import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  escapeXml,
  prependZeroChapter,
  processChapters,
  shiftChapterLines,
} from '../src/apps/podcast-chapter-formatter/chapters.ts';

describe('podcast-chapter-formatter offset rewrite', () => {
  it('shifts chapter lines and keeps order, milliseconds and skipped lines', () => {
    const input = ['05:00.250 Later', 'note without a time', '', '00:29 Edge'].join('\n');
    assert.equal(
      shiftChapterLines(input, 30),
      ['05:30.250 Later', 'note without a time', '', '00:59 Edge'].join('\n'),
    );
  });

  it('handles the 60 s and 3600 s boundaries and clamps at zero', () => {
    assert.equal(shiftChapterLines('00:59 A', 1), '01:00 A');
    assert.equal(shiftChapterLines('59:59 A', 0), '59:59 A');
    assert.equal(shiftChapterLines('59:59 A', 1, true), '01:00:00 A');
    assert.equal(shiftChapterLines('00:10 A', -45), '00:00 A');
  });

  it('gives the same chapters after the rewrite as the offset did before it', () => {
    const input = ['00:00 Cold open', 'bad line', '02:15.500 Topic', 'Q&A - 59:45'].join('\n');
    const before = processChapters(input, { offsetSeconds: 30 });
    const rewritten = shiftChapterLines(input, 30, before.useHours);
    const after = processChapters(prependZeroChapter(rewritten, 'Intro'));
    assert.deepEqual(
      after.chapters.slice(1).map((c) => [c.startTime, c.title]),
      before.chapters.map((c) => [c.startTime, c.title]),
    );
    assert.equal(after.parseIssues.length, 1);
    assert.equal(after.parseIssues[0].raw, 'bad line');
  });

  it('leaves unreadable lines unchanged', () => {
    const input = ['00:60 Bad seconds', 'letters only', '04:00'].join('\n');
    assert.equal(shiftChapterLines(input, 30), input);
  });
});

describe('podcast-chapter-formatter clamped order', () => {
  const input = ['01:00 Second ad', '00:20 First ad', '02:00 Main'].join('\n');

  it('orders chapters clamped to 00:00 by their original time', () => {
    const result = processChapters(input, { offsetSeconds: -90 });
    assert.deepEqual(
      result.chapters.map((c) => c.title),
      ['First ad', 'Second ad', 'Main'],
    );
  });

  it('keeps line order for equal original times and when sorting is off', () => {
    const same = processChapters('00:20 B\n00:20 A', { offsetSeconds: -30 });
    assert.deepEqual(
      same.chapters.map((c) => c.title),
      ['B', 'A'],
    );
    const unsorted = processChapters(input, { offsetSeconds: -90, autoSort: false });
    assert.equal(unsorted.chapters[0].title, 'Second ad');
  });
});

describe('podcast-chapter-formatter Podlove XML characters', () => {
  it('drops control characters that XML 1.0 forbids and keeps tabs and text', () => {
    assert.equal(escapeXml('A\u0000B\u0008C\u001fD\ufffe'), 'ABCD');
    assert.equal(escapeXml('A\tB é 🎙'), 'A\tB é 🎙');
    const result = processChapters('00:00 Bell\u0007 & more');
    assert.ok(result.outputs.podlove.includes('title="Bell &amp; more"'));
  });
});
