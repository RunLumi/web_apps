import assert from 'node:assert/strict';
import test from 'node:test';
import {
  analyzeSubject,
  compareVariants,
  estimatePixelWidth,
  findSpamMatches,
  MAX_PREHEADER_LENGTH,
  MAX_SENDER_LENGTH,
  MAX_SUBJECT_LENGTH,
  MAX_VARIANTS,
  SPAM_CATEGORIES,
  SPAM_TRIGGER_COUNT,
  SPAM_TRIGGERS,
  SUBJECT_PRESETS,
} from '../src/apps/email-subject-spam-checker/emailCheck.ts';

test('spam trigger dictionary has 120+ unique entries covering all 5 categories', () => {
  assert.ok(SPAM_TRIGGER_COUNT >= 120, `Expected >= 120 triggers, got ${SPAM_TRIGGER_COUNT}`);
  const unique = new Set(SPAM_TRIGGERS.map((t) => t.phrase));
  assert.equal(unique.size, SPAM_TRIGGER_COUNT);
  for (const cat of SPAM_CATEGORIES) {
    const count = SPAM_TRIGGERS.filter((t) => t.category === cat).length;
    assert.ok(count >= 20, `Expected >= 20 triggers in ${cat}, got ${count}`);
  }
});

test('categorized spam detection matches phrases across all 5 categories with longest-match priority', () => {
  const urgency = findSpamMatches('Act now — final notice expires today');
  assert.deepEqual(
    urgency.map((m) => m.phrase),
    ['act now', 'final notice', 'expires today'],
  );
  assert.ok(urgency.every((m) => m.category === 'urgency'));

  const money = findSpamMatches('Make money with wire transfer');
  assert.deepEqual(
    money.map((m) => m.phrase),
    ['make money', 'wire transfer'],
  );
  assert.ok(money.every((m) => m.category === 'money'));

  const free = findSpamMatches('100% free gift for the lucky winner');
  assert.deepEqual(
    free.map((m) => m.phrase),
    ['100% free', 'winner'],
  );
  // Longest phrase "free gift" vs "100% free": "100% free" starts earlier and has same length (9).
  assert.ok(free.every((m) => m.category === 'free'));

  // Word boundary: "freedom" and "carefree" must NOT trigger "free".
  assert.equal(findSpamMatches('Carefree weekend planning').length, 0);

  const hype = findSpamMatches('Unbelievable miracle with 100% guaranteed results');
  assert.deepEqual(
    hype.map((m) => m.phrase),
    ['unbelievable', 'miracle', '100% guaranteed'],
  );
  assert.ok(hype.every((m) => m.category === 'hype'));

  const suspicious = findSpamMatches('Click here to verify your account');
  assert.deepEqual(
    suspicious.map((m) => m.phrase),
    ['click here', 'verify your account'],
  );
  assert.ok(suspicious.every((m) => m.category === 'suspicious'));
});

test('worked example: clean newsletter scores high vs spammy promo scores low', () => {
  const clean = analyzeSubject(
    'Your Q3 roadmap summary (3 updates)',
    'Faster exports, offline presets, and keyboard shortcuts are now live.',
    'Lumi Product Team',
  );
  const spammy = analyzeSubject(
    'URGENT!!! 100% FREE CASH — ACT NOW$$$',
    'Last chance! Click here for your guaranteed risk-free bonus gift.',
    'MEGA DEALS VIP',
  );

  assert.equal(clean.score, 100);
  assert.equal(clean.band, 'excellent');
  assert.equal(clean.matches.length, 0);
  assert.equal(clean.heuristics.charCount, 35);
  assert.equal(clean.heuristics.pixelWidth, 257);
  assert.equal(clean.heuristics.hasNumbers, true);

  // Spammy preset: base 82 + len(8) + preheader(2) - triggers(28) - caps(18) - punct(28) = 18
  assert.equal(spammy.score, 18);
  assert.equal(spammy.band, 'risky');
  assert.equal(spammy.heuristics.charCount, 37);
  assert.equal(spammy.heuristics.pixelWidth, estimatePixelWidth('URGENT!!! 100% FREE CASH — ACT NOW$$$', 14, 1.05));
  assert.equal(spammy.heuristics.hasExclamationStack, true);
  assert.equal(spammy.heuristics.hasDollarStack, true);
  assert.equal(spammy.heuristics.capsRatio, 1);
  assert.equal(spammy.heuristics.hasNumbers, false);
  assert.equal(spammy.penaltyBreakdown.triggers, 28);
  assert.equal(spammy.penaltyBreakdown.caps, 18);
  assert.equal(spammy.penaltyBreakdown.punctuation, 28);
  assert.equal(spammy.matches.length, 3);
  assert.ok(clean.score - spammy.score >= 70);
});

test('ALL CAPS, exclamation stacking, dollar stacking, and emoji penalties apply properly', () => {
  const baseline = analyzeSubject('Weekly engineering digest for your team', 'Highlights inside.');
  const caps = analyzeSubject('WEEKLY ENGINEERING DIGEST FOR YOUR TEAM', 'Highlights inside.');
  const bangs = analyzeSubject('Weekly engineering digest for your team!!!', 'Highlights inside.');
  const dollars = analyzeSubject('Weekly engineering digest for your team $$$', 'Highlights inside.');
  const emojis = analyzeSubject('🎉🚀🔥✨ Weekly engineering digest', 'Highlights inside.');

  assert.ok(caps.score < baseline.score);
  assert.equal(caps.penaltyBreakdown.caps, 18);

  assert.ok(bangs.score < baseline.score);
  assert.equal(bangs.heuristics.hasExclamationStack, true);
  assert.equal(bangs.penaltyBreakdown.punctuation, 18);

  assert.ok(dollars.score < baseline.score);
  assert.equal(dollars.heuristics.hasDollarStack, true);
  assert.equal(dollars.penaltyBreakdown.punctuation, 10);

  assert.ok(emojis.score < baseline.score);
  assert.equal(emojis.heuristics.emojiCount, 4);
  assert.equal(emojis.penaltyBreakdown.emoji, 10);
});

test('fake Re:/Fwd: prefix is flagged and penalized', () => {
  const reSub = analyzeSubject('Re: Your invoice is ready for review', 'Please check attached PDF.');
  const fwdSub = analyzeSubject('Fwd: Quick question about tomorrow', 'Checking in before noon.');
  const normal = analyzeSubject('Your invoice is ready for review', 'Please check attached PDF.');

  assert.equal(reSub.heuristics.hasFakeReply, true);
  assert.equal(reSub.penaltyBreakdown.fakeReply, 14);
  assert.ok(reSub.suggestions.some((s) => s.key === 'fakeReply' && s.severity === 'high'));

  assert.equal(fwdSub.heuristics.hasFakeReply, true);
  assert.equal(normal.heuristics.hasFakeReply, false);
  assert.ok(reSub.score < normal.score);
});

test('personalization tokens are detected, highlighted, and excluded from ALL CAPS ratio', () => {
  const res = analyzeSubject(
    '{{FIRST_NAME}}, your Q4 plan is ready',
    'Review your goals before Friday morning.',
  );
  assert.deepEqual(res.heuristics.personalizationTokens, ['{{FIRST_NAME}}']);
  assert.equal(res.bonusBreakdown.personalization, 4);
  assert.ok(res.segments.some((s) => s.isToken && s.text === '{{FIRST_NAME}}'));
  assert.ok(res.heuristics.capsRatio < 0.15);
});

test('pixel width estimation and multi-client truncation across all 4 clients', () => {
  const narrow = estimatePixelWidth('iiiiiiiiii');
  const wide = estimatePixelWidth('WWWWWWWWWW');
  assert.ok(wide > narrow * 2);

  const longSubject =
    'A comprehensive quarterly engineering reliability review covering latency, uptime, and roadmap priorities for next year';
  const res = analyzeSubject(
    longSubject,
    'Includes p95 charts, deployment velocity metrics, and team staffing plans for Q1.',
    'Very Long Sender Organization Name Inc.',
  );

  assert.equal(res.previews.length, 4);
  for (const preview of res.previews) {
    assert.equal(preview.isSubjectTruncated, true);
    assert.equal(preview.fitStatus, 'truncated');
    assert.ok(preview.visibleSubject.endsWith('…'));
    assert.ok(preview.hiddenSubject.length > 0);
    assert.ok(Array.from(preview.visibleSubject).length <= preview.maxSubjectChars);
  }
  assert.equal(res.truncatedClientCount, 4);

  // Medium subject fits Gmail Desktop, Apple Mail iOS, Outlook Desktop, but truncates on Gmail Mobile.
  const medium = analyzeSubject('Your Q3 roadmap summary (3 updates)', 'Now live for everyone.');
  const gmailDesktop = medium.previews.find((p) => p.id === 'gmailDesktop')!;
  const gmailMobile = medium.previews.find((p) => p.id === 'gmailMobile')!;
  assert.equal(gmailDesktop.isSubjectTruncated, false);
  assert.equal(gmailMobile.isSubjectTruncated, true);
});

test('empty input and all starter presets behave safely', () => {
  const empty = analyzeSubject('   ', '', '');
  assert.equal(empty.isEmpty, true);
  assert.equal(empty.score, 0);
  assert.equal(empty.matches.length, 0);
  assert.equal(empty.suggestions.length, 0);

  for (const preset of SUBJECT_PRESETS) {
    const out = analyzeSubject(preset.subject, preset.preheader, preset.sender);
    assert.equal(out.isEmpty, false);
    assert.ok(out.score >= 0 && out.score <= 100);
    assert.equal(out.previews.length, 4);
  }
});

test('A/B comparator ranks variants by score, trigger count, and limits to 4 variants', () => {
  const ranked = compareVariants([
    {
      id: 'a',
      label: 'A',
      subject: 'URGENT!!! FREE MONEY ACT NOW$$$',
      preheader: 'Hurry up!',
    },
    {
      id: 'b',
      label: 'B',
      subject: 'Your weekly team notes (3 highlights)',
      preheader: 'Shipped features, customer wins, and next sprint goals.',
    },
    {
      id: 'c',
      label: 'C',
      subject: 'Limited time offer on annual plans',
      preheader: 'Save on your team workspace before Friday.',
    },
    {
      id: 'd',
      label: 'D',
      subject: '{{first_name}}, your 2026 audit is ready',
      preheader: 'Open your 2-minute summary with 4 quick wins for your team.',
    },
    {
      id: 'e',
      label: 'E',
      subject: 'Ignored fifth variant',
      preheader: '',
    },
  ]);

  assert.equal(ranked.length, MAX_VARIANTS);
  assert.equal(ranked[0]!.isWinner, true);
  assert.equal(ranked[0]!.rank, 1);
  assert.ok(ranked[0]!.analysis.score >= ranked[1]!.analysis.score);
  assert.ok(ranked[1]!.analysis.score >= ranked[2]!.analysis.score);
  assert.ok(ranked[2]!.analysis.score >= ranked[3]!.analysis.score);
  assert.equal(ranked[ranked.length - 1]!.id, 'a');
  assert.ok(!ranked.some((r) => r.id === 'e'));
});

test('strict input bounds throw typed error codes', () => {
  assert.throws(() => analyzeSubject('a'.repeat(MAX_SUBJECT_LENGTH + 1)), /subjectTooLong/);
  assert.throws(() => analyzeSubject('Valid subject', 'b'.repeat(MAX_PREHEADER_LENGTH + 1)), /preheaderTooLong/);
  assert.throws(() => analyzeSubject('Valid subject', '', 'c'.repeat(MAX_SENDER_LENGTH + 1)), /senderTooLong/);
});
