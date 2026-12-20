import assert from 'node:assert/strict';
import test from 'node:test';
import {
  analyzeSocialPost,
  countGraphemes,
  countMastodonWeighted,
  countXWeighted,
  DEFAULT_SAMPLE_POST,
  extractEntities,
  formatThreadAsText,
  getStatus,
  MAX_TEXT_LENGTH,
  measureSms,
  splitIntoThread,
  WORKED_EXAMPLE_POST,
  type ThreadPart,
} from '../src/apps/social-char-counter/limits.ts';

test('empty and whitespace-only inputs return zeroed stats and 9 platforms', () => {
  const empty = analyzeSocialPost('');
  if (!empty.ok) assert.fail(empty.error);

  assert.equal(empty.stats.words, 0);
  assert.equal(empty.stats.rawChars, 0);
  assert.equal(empty.stats.graphemes, 0);
  assert.equal(empty.stats.xWeighted, 0);
  assert.equal(empty.stats.urlCount, 0);
  assert.equal(empty.stats.hashtagCount, 0);
  assert.equal(empty.stats.mentionCount, 0);
  assert.equal(empty.stats.smsEncoding, 'GSM-7');
  assert.equal(empty.stats.smsSegments, 0);
  assert.equal(empty.platforms.length, 9);
  assert.equal(empty.platforms.every((p) => p.used === 0 && p.status === 'fit'), true);

  const blank = analyzeSocialPost('   \n\t  ');
  if (!blank.ok) assert.fail(blank.error);
  assert.equal(blank.stats.words, 0);
  assert.equal(blank.stats.rawChars, 7);
});

test('verifies every number in the worked example', () => {
  const res = analyzeSocialPost(WORKED_EXAMPLE_POST);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.stats.words, 16);
  assert.equal(res.stats.graphemes, 130);
  assert.equal(res.stats.rawChars, 130);
  assert.equal(res.stats.utf16Length, 131);
  assert.equal(res.stats.urlCount, 1);
  assert.equal(res.stats.hashtagCount, 2);
  assert.equal(res.stats.mentionCount, 0);
  assert.equal(res.stats.urlCharsSavedOnX, 50);
  assert.equal(res.stats.xWeighted, 81);
  assert.equal(res.stats.smsEncoding, 'UCS-2');
  assert.equal(res.stats.smsUsed, 131);
  assert.equal(res.stats.smsSegments, 2);

  const byId = Object.fromEntries(res.platforms.map((p) => [p.id, p]));
  assert.equal(byId.x.used, 81);
  assert.equal(byId.x.remaining, 199);
  assert.equal(byId.x.status, 'fit');

  assert.equal(byId.mastodon.used, 80);
  assert.equal(byId.mastodon.remaining, 420);

  assert.equal(byId.bluesky.used, 130);
  assert.equal(byId.threads.used, 130);

  assert.equal(byId.instagram.truncated, true);
  assert.equal(byId.instagram.truncateOver, 5);

  assert.equal(byId.youtubeTitle.used, 130);
  assert.equal(byId.youtubeTitle.remaining, -30);
  assert.equal(byId.youtubeTitle.status, 'over');

  assert.equal(byId.sms.used, 131);
  assert.equal(byId.sms.limit, 70);
  assert.equal(byId.sms.smsEncoding, 'UCS-2');
  assert.equal(byId.sms.smsSegments, 2);
});

test('verifies default sample post demonstrates fit, near, and over statuses', () => {
  const res = analyzeSocialPost(DEFAULT_SAMPLE_POST);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.stats.urlCount, 1);
  assert.equal(res.stats.hashtagCount, 3);
  assert.equal(res.stats.mentionCount, 1);
  assert.ok(res.stats.urlCharsSavedOnX > 0);

  const statuses = new Set(res.platforms.map((p) => p.status));
  assert.equal(statuses.has('fit'), true);
  assert.equal(statuses.has('near'), true);
  assert.equal(statuses.has('over'), true);
});

test('X weights URLs as 23, CJK and emoji as 2, and normalizes NFC', () => {
  const longUrl = 'https://example.com/a/very/long/path/with/many/segments?ref=newsletter';
  const xUrl = countXWeighted(`Check ${longUrl}!`);
  // "Check " (6) + URL (23) + "!" (1) = 30
  assert.equal(xUrl.weighted, 30);
  assert.equal(xUrl.urlCharsSaved, longUrl.length - 23);

  const shortUrl = 'https://a.co';
  const xShort = countXWeighted(shortUrl);
  // Even short URLs count as 23 on X via t.co.
  assert.equal(xShort.weighted, 23);
  assert.equal(xShort.urlCharsSaved, shortUrl.length - 23);

  // CJK characters count as 2 each.
  assert.equal(countXWeighted('日本語').weighted, 6);

  // Single emoji and compound ZWJ family emoji each count as 2 weighted chars.
  assert.equal(countXWeighted('🚀').weighted, 2);
  assert.equal(countXWeighted('👨‍👩‍👧‍👦').weighted, 2);

  // Combining accent normalizes via NFC so "e" + U+0301 counts as 1 ("é").
  assert.equal(countXWeighted('e\u0301').weighted, 1);

  // Mastodon shortens URLs to 23 but keeps emoji grapheme count at 1.
  assert.equal(countMastodonWeighted(`🚀 ${longUrl}`), 25);
});

test('grapheme counting groups emojis and combining marks as single characters', () => {
  assert.equal(countGraphemes('a\u0301'), 1);
  assert.equal(countGraphemes('👨‍👩‍👧‍👦'), 1);
  assert.equal(countGraphemes('Hi 🚀 🇻🇳'), 6);
  assert.equal(countGraphemes(''), 0);
});

test('entity extraction isolates URLs, hashtags, and mentions accurately', () => {
  const text =
    'Read https://example.com/docs#section-2, or www.test.org/page. Contact hi@example.com or @alice and @bob@mastodon.social #WebDev #TiếngViệt!';
  const entities = extractEntities(text);

  assert.deepEqual(entities.urls, [
    'https://example.com/docs#section-2',
    'www.test.org/page',
  ]);
  // #section-2 inside URL must NOT be extracted as a hashtag.
  assert.deepEqual(entities.hashtags, ['#WebDev', '#TiếngViệt']);
  // hi@example.com email must NOT be extracted as a mention.
  assert.deepEqual(entities.mentions, ['@alice', '@bob@mastodon.social']);
});

test('LinkedIn and Instagram truncation warnings and hashtag limit detection', () => {
  const tags: string[] = Array.from({ length: 31 }, (_, i) => `#tag${i + 1}`);
  const text = `${'Word '.repeat(45)}${tags.join(' ')}`;
  const res = analyzeSocialPost(text);
  if (!res.ok) assert.fail(res.error);

  const byId = Object.fromEntries(res.platforms.map((p) => [p.id, p]));
  assert.equal(byId.linkedin.truncated, true);
  assert.equal(byId.linkedin.truncateAt, 210);
  assert.ok((byId.linkedin.truncateOver ?? 0) > 0);

  assert.equal(byId.instagram.truncated, true);
  assert.equal(byId.instagram.truncateAt, 125);
  assert.equal(byId.instagram.hashtagOverLimit, true);
  assert.equal(res.stats.hashtagCount, 31);
});

test('SMS segment calculation handles GSM-7, extensions, and UCS-2 accurately', () => {
  const gsmSingle = measureSms('a'.repeat(160));
  assert.equal(gsmSingle.encoding, 'GSM-7');
  assert.equal(gsmSingle.used, 160);
  assert.equal(gsmSingle.segments, 1);

  const gsmMulti = measureSms('a'.repeat(161));
  assert.equal(gsmMulti.encoding, 'GSM-7');
  assert.equal(gsmMulti.segments, 2);

  // GSM-7 extension chars (e.g., € and { }) count as 2 septets each.
  const gsmExt = measureSms('€{}');
  assert.equal(gsmExt.encoding, 'GSM-7');
  assert.equal(gsmExt.used, 6);
  assert.equal(gsmExt.segments, 1);

  // Emoji switches to UCS-2; 🚀 is 2 UTF-16 code units.
  const ucsEmoji = measureSms('Hi 🚀');
  assert.equal(ucsEmoji.encoding, 'UCS-2');
  assert.equal(ucsEmoji.used, 5);
  assert.equal(ucsEmoji.singleLimit, 70);
  assert.equal(ucsEmoji.segments, 1);

  // Vietnamese characters outside GSM-7 switch to UCS-2.
  const ucsVi = measureSms('Chào bạn Việt Nam');
  assert.equal(ucsVi.encoding, 'UCS-2');
  assert.equal(ucsVi.segments, 1);

  const ucsMulti = measureSms('ă'.repeat(71));
  assert.equal(ucsMulti.encoding, 'UCS-2');
  assert.equal(ucsMulti.segments, 2);
});

test('getStatus classifies fit, near (>=90%), and over (>100%)', () => {
  assert.equal(getStatus(0, 100), 'fit');
  assert.equal(getStatus(89, 100), 'fit');
  assert.equal(getStatus(90, 100), 'near');
  assert.equal(getStatus(100, 100), 'near');
  assert.equal(getStatus(101, 100), 'over');
});

test('thread splitter leaves fitting drafts untouched and splits long drafts safely', () => {
  const short = splitIntoThread('Short note that fits easily.', 'x', true);
  if (!short.ok) assert.fail(short.error);
  assert.equal(short.parts.length, 1);
  assert.equal(short.parts[0].text, 'Short note that fits easily.');

  const sentence =
    'Shipping reliable browser tools requires clear typography, fast feedback loops, and predictable keyboard accessibility across mobile and desktop screens.';
  const longDraft = Array.from({ length: 12 }, (_, i) => `Section ${i + 1}: ${sentence}`).join('\n\n');

  for (const platform of ['x', 'bluesky', 'threads'] as const) {
    const threaded = splitIntoThread(longDraft, platform, true);
    if (!threaded.ok) assert.fail(threaded.error);
    assert.ok(threaded.parts.length >= 2);
    for (let i = 0; i < threaded.parts.length; i += 1) {
      const part: ThreadPart = threaded.parts[i];
      assert.equal(part.index, i + 1);
      assert.equal(part.total, threaded.parts.length);
      assert.ok(
        part.used <= part.limit,
        `${platform} part ${part.index}/${part.total} exceeded limit (${part.used} > ${part.limit})`,
      );
      assert.ok(part.text.endsWith(` ${part.index}/${part.total}`));
    }
    const exported = formatThreadAsText(threaded.parts);
    assert.ok(exported.includes('---'));
  }

  // Verify unnumbered mode omits trailing counter.
  const unnumbered = splitIntoThread(longDraft, 'x', false);
  if (!unnumbered.ok) assert.fail(unnumbered.error);
  assert.ok(unnumbered.parts.length >= 2);
  assert.equal(unnumbered.parts[0].text.endsWith(' 1/' + unnumbered.parts.length), false);

  // Verify oversized single unbroken token splits without overflowing limit.
  const unbroken = 'x'.repeat(650);
  const broken = splitIntoThread(unbroken, 'x', true);
  if (!broken.ok) assert.fail(broken.error);
  assert.ok(broken.parts.length >= 3);
  for (const part of broken.parts) {
    assert.ok(part.used <= 280);
  }
});

test('returns too_long error when input exceeds MAX_TEXT_LENGTH', () => {
  const oversized = 'a'.repeat(MAX_TEXT_LENGTH + 1);
  const analysis = analyzeSocialPost(oversized);
  assert.equal(analysis.ok, false);
  if (!analysis.ok) {
    assert.equal(analysis.error, 'too_long');
  }

  const thread = splitIntoThread(oversized, 'bluesky', true);
  assert.equal(thread.ok, false);
  if (!thread.ok) {
    assert.equal(thread.error, 'too_long');
  }
});
