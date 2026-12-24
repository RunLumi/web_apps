import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  MAX_INPUT_CHARS,
  SAMPLE_CHAPTERS,
  escapeXml,
  formatPodloveTimestamp,
  formatTimestamp,
  parseDurationInput,
  prependZeroChapter,
  processChapters,
} from '../src/apps/podcast-chapter-formatter/chapters.ts';

describe('podcast-chapter-formatter', () => {
  it('parses all supported chapter line formats', () => {
    const input = [
      '0:00 Intro',
      '00:05:12 Topic name',
      '[01:30] Deep dive',
      '(12:45) - Q&A',
      'Intro trailing - 02:15',
      '01:02:03.500 Finale',
      '00:00\tWelcome',
      '',
      '   ',
      'Unparseable line with no timestamp',
      '04:00',
    ].join('\n');

    const result = processChapters(input, { autoSort: false });

    assert.equal(result.chapters.length, 7);
    assert.deepEqual(
      result.chapters.map((c) => ({ s: c.startTime, t: c.title })),
      [
        { s: 0, t: 'Intro' },
        { s: 312, t: 'Topic name' },
        { s: 90, t: 'Deep dive' },
        { s: 765, t: 'Q&A' },
        { s: 135, t: 'Intro trailing' },
        { s: 3723.5, t: 'Finale' },
        { s: 0, t: 'Welcome' },
      ],
    );
    assert.equal(result.parseIssues.length, 2);
    assert.deepEqual(result.parseIssues[0], {
      lineNumber: 10,
      raw: 'Unparseable line with no timestamp',
      reason: 'unparseable',
    });
    assert.deepEqual(result.parseIssues[1], {
      lineNumber: 11,
      raw: '04:00',
      reason: 'missing-title',
    });
    assert.ok(result.warnings.some((w) => w.code === 'duplicate-timestamp'));
  });

  it('supports trailing bracketed and plain timestamps without matching mid-sentence numbers', () => {
    const input = [
      '00:00 Episode 42: Ratio 3:14 explained',
      'Mid roll sponsor (05:10)',
      'Outro remarks [10:20]',
      'Notes about 1:30 ratio inside a line',
    ].join('\n');

    const result = processChapters(input);
    assert.equal(result.chapters.length, 3);
    assert.deepEqual(
      result.chapters.map((c) => [c.startTime, c.title]),
      [
        [0, 'Episode 42: Ratio 3:14 explained'],
        [310, 'Mid roll sponsor'],
        [620, 'Outro remarks'],
      ],
    );
    assert.equal(result.parseIssues.length, 1);
    assert.equal(result.parseIssues[0].lineNumber, 4);
  });

  it('applies positive and negative offsets with clamping at zero', () => {
    const input = ['00:00 Intro', '00:20 Ad read', '01:00 Main topic'].join('\n');
    const pulled = processChapters(input, { offsetSeconds: -30 });

    assert.deepEqual(
      pulled.chapters.map((c) => c.startTime),
      [0, 0, 30],
    );
    assert.equal(pulled.clampedCount, 2);
    assert.equal(
      pulled.warnings.filter((w) => w.code === 'clamped-negative').length,
      2,
    );
    assert.ok(pulled.warnings.some((w) => w.code === 'duplicate-timestamp'));

    const deduped = processChapters(input, { offsetSeconds: -30, dedupeTimestamps: true });
    assert.equal(deduped.chapters.length, 2);
    assert.equal(deduped.dedupedCount, 1);
    assert.ok(!deduped.warnings.some((w) => w.code === 'duplicate-timestamp'));
  });

  it('sorts chapters by timestamp and verifies worked example', () => {
    const messy = ['[00:00] Cold open', '(02:15) - Main topic', 'Q&A - 05:30'].join('\n');
    const shifted = processChapters(messy, { offsetSeconds: 30 });

    assert.deepEqual(
      shifted.chapters.map((c) => c.timestamp),
      ['00:30', '02:45', '06:00'],
    );
    assert.ok(shifted.warnings.some((w) => w.code === 'missing-start'));

    const withIntro = processChapters(prependZeroChapter(messy, 'Intro'), { offsetSeconds: 0 });
    assert.equal(withIntro.chapters[0].startTime, 0);

    // Exact worked example: 00:00 Intro + shifted original chapters (00:30, 02:45, 06:00)
    const finalInput = prependZeroChapter(shifted.outputs.youtube, 'Intro');
    const finalResult = processChapters(finalInput);

    assert.equal(
      finalResult.outputs.youtube,
      ['00:00 Intro', '00:30 Cold open', '02:45 Main topic', '06:00 Q&A'].join('\n'),
    );
    const json = JSON.parse(finalResult.outputs.json) as {
      version: string;
      chapters: Array<{ startTime: number; title: string }>;
    };
    assert.equal(json.version, '1.2.0');
    assert.deepEqual(
      json.chapters.map((c) => c.startTime),
      [0, 30, 165, 360],
    );
  });

  it('emits YouTube validation warnings for missing 00:00, <3 chapters, <10s duration, and after-duration', () => {
    const input = ['00:10 Start', '00:15 Too short'].join('\n');
    const result = processChapters(input, { episodeDuration: '00:20' });

    const codes = new Set(result.warnings.map((w) => w.code));
    assert.ok(codes.has('missing-start'));
    assert.ok(codes.has('too-few-chapters'));
    assert.ok(codes.has('short-chapter'));
    assert.equal(
      result.warnings.filter((w) => w.code === 'short-chapter').length,
      2,
    );

    const pastDuration = processChapters(
      ['00:00 A', '01:00 B', '02:30 C'].join('\n'),
      { episodeDuration: '02:00' },
    );
    assert.ok(pastDuration.warnings.some((w) => w.code === 'after-duration'));
  });

  it('computes final chapter duration when episode duration is given', () => {
    const result = processChapters(SAMPLE_CHAPTERS, { episodeDuration: '40:00' });
    assert.equal(result.chapters.length, 6);
    assert.equal(result.chapters[5].duration, 340); // 40:00 (2400) - 34:20 (2060) = 340s
    assert.equal(result.warnings.length, 0);
  });

  it('formats YouTube, Podcasting 2.0 JSON, Podlove XML (with escaping), and Markdown', () => {
    const input = [
      '00:00 Q&A <Live> "Special" \'Ed\'',
      '05:30 Deep dive',
      '01:02:03.500 Finale',
    ].join('\n');

    const result = processChapters(input);
    assert.equal(result.useHours, true);
    assert.equal(
      result.outputs.youtube,
      [
        '00:00:00 Q&A <Live> "Special" \'Ed\'',
        '00:05:30 Deep dive',
        '01:02:03 Finale',
      ].join('\n'),
    );

    const parsedJson = JSON.parse(result.outputs.json) as {
      version: string;
      chapters: Array<{ startTime: number; title: string }>;
    };
    assert.equal(parsedJson.version, '1.2.0');
    assert.equal(parsedJson.chapters[2].startTime, 3723.5);

    assert.ok(
      result.outputs.podlove.includes(
        '<psc:chapters version="1.2" xmlns:psc="http://podlove.org/simple-chapters">',
      ),
    );
    assert.ok(
      result.outputs.podlove.includes(
        'title="Q&amp;A &lt;Live&gt; &quot;Special&quot; &apos;Ed&apos;"',
      ),
    );
    assert.ok(result.outputs.podlove.includes('start="01:02:03.500"'));

    assert.equal(
      result.outputs.markdown,
      [
        '- **00:00:00** — Q&A <Live> "Special" \'Ed\'',
        '- **00:05:30** — Deep dive',
        '- **01:02:03** — Finale',
      ].join('\n'),
    );
  });

  it('handles forceHours, formatters, duration parsing, and bounds checks', () => {
    assert.equal(formatTimestamp(90, false), '01:30');
    assert.equal(formatTimestamp(90, true), '00:01:30');
    assert.equal(formatPodloveTimestamp(90), '00:01:30');
    assert.equal(formatPodloveTimestamp(90.25), '00:01:30.250');
    assert.equal(escapeXml('&<>"\''), '&amp;&lt;&gt;&quot;&apos;');

    assert.equal(parseDurationInput(''), null);
    assert.equal(parseDurationInput('42:30'), 2550);
    assert.equal(parseDurationInput('01:02:03'), 3723);
    assert.equal(parseDurationInput('120'), 120);
    assert.equal(parseDurationInput('01:99'), 'invalid');
    assert.equal(parseDurationInput('-10'), 'invalid');

    const forced = processChapters(['00:00 A', '01:00 B', '02:00 C'].join('\n'), {
      forceHours: true,
    });
    assert.equal(forced.outputs.youtube.split('\n')[0], '00:00:00 A');

    assert.throws(() => processChapters('a'.repeat(MAX_INPUT_CHARS + 1)));
    assert.throws(() => processChapters('00:00 A', { offsetSeconds: 999_999 }));
    assert.throws(() => processChapters('00:00 A', { episodeDuration: 'bad' }));
  });

  it('warns about descending timestamps when sorting is off', () => {
    const input = ['00:00 Intro', '05:00 Second', '02:00 Third'].join('\n');
    const unsorted = processChapters(input, { autoSort: false });
    const found = unsorted.warnings.filter((w) => w.code === 'out-of-order');
    assert.equal(found.length, 1);
    assert.equal(found[0].lineNumber, 3);
    assert.equal(found[0].timestamp, '02:00');

    assert.ok(!processChapters(input).warnings.some((w) => w.code === 'out-of-order'));
    // Equal timestamps are reported as duplicates, not as out of order.
    const equal = processChapters('00:00 A\n01:00 B\n01:00 C', { autoSort: false });
    assert.ok(!equal.warnings.some((w) => w.code === 'out-of-order'));
  });

  it('treats a sub-second first timestamp as 00:00 but still flags 00:01', () => {
    const codes = (first: string) =>
      processChapters([`${first} A`, '01:00 B', '02:00 C'].join('\n')).warnings.map((w) => w.code);
    assert.ok(!codes('00:00.500').includes('missing-start'));
    assert.ok(!codes('00:00.999').includes('missing-start'));
    assert.ok(codes('00:01').includes('missing-start'));
  });

  it('keeps every locale title and description within search limits', () => {
    const dir = new URL('../src/apps/podcast-chapter-formatter/locales/', import.meta.url);
    const files = readdirSync(dir).filter((file) => file.endsWith('.json'));
    assert.ok(files.length >= 6);
    for (const file of files) {
      const pack = JSON.parse(readFileSync(new URL(file, dir), 'utf8')) as {
        title: string;
        description: string;
      };
      assert.ok(pack.title.length > 0 && pack.title.length <= 60, `${file} title`);
      assert.ok(pack.description.length > 0 && pack.description.length <= 155, `${file} description`);
    }
  });
});

describe('podcast-chapter-formatter CJK input punctuation', () => {
  const read = (input: string) => {
    const result = processChapters(input);
    assert.deepEqual(result.parseIssues, []);
    return result.chapters.map((c) => [c.startTime, c.title]);
  };

  it('reads full-width colons in timestamps and as separators', () => {
    assert.deepEqual(read('00：00 开场\n02：15：主要话题\n问答：05：30\n01：02：03 尾声'), [
      [0, '开场'],
      [135, '主要话题'],
      [330, '问答'],
      [3723, '尾声'],
    ]);
    assert.equal(parseDurationInput('42：30'), 2550);
    assert.equal(parseDurationInput('42：99'), 'invalid');
  });

  it('reads full-width brackets and titles written right after a bracket', () => {
    assert.deepEqual(read('【00:00】开场\n（02:15）主要话题\n[05:30]Q&A\n问答（06:00）'), [
      [0, '开场'],
      [135, '主要话题'],
      [330, 'Q&A'],
      [360, '问答'],
    ]);
  });

  it('still rejects a bare timestamp glued to text and a bracket with no title', () => {
    const result = processChapters('1:30pm call\n【00:10】');
    assert.deepEqual(
      result.parseIssues.map((issue) => issue.reason),
      ['unparseable', 'missing-title'],
    );
  });
});
