import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applySingleReplacement,
  auditEmail,
  buildAutoTrimPreview,
  countSyllables,
  EMAIL_PRESETS,
  findJargonMatches,
  JARGON_DICTIONARY_COUNT,
  JARGON_RULES,
  MAX_BODY_CHARS,
  MAX_SUBJECT_CHARS,
} from '../src/apps/cold-email-readability-trimmer/emailAudit.ts';

test('jargon dictionary has 70+ unique entries with valid kinds', () => {
  assert.ok(JARGON_DICTIONARY_COUNT >= 70);
  assert.equal(JARGON_DICTIONARY_COUNT, 106);

  const ids = new Set(JARGON_RULES.map((r) => r.id));
  const phrases = new Set(JARGON_RULES.map((r) => r.phrase.toLowerCase()));
  assert.equal(ids.size, JARGON_RULES.length);
  assert.equal(phrases.size, JARGON_RULES.length);
  for (const rule of JARGON_RULES) {
    assert.ok(rule.kind === 'jargon' || rule.kind === 'hedge');
  }
});

test('countSyllables estimates English words accurately', () => {
  assert.equal(countSyllables(''), 0);
  assert.equal(countSyllables('Hi'), 1);
  assert.equal(countSyllables('email'), 2);
  assert.equal(countSyllables('business'), 2);
  assert.equal(countSyllables('synergy'), 3);
  assert.equal(countSyllables('leverage'), 3);
  assert.equal(countSyllables('simple'), 2);
  assert.equal(countSyllables('team'), 1);
  assert.equal(countSyllables('valuable'), 4);
});

test('worked example: Bloated Corporate Pitch before and after auto-trim', () => {
  const bloated = EMAIL_PRESETS.find((p) => p.id === 'bloatedPitch')!;
  const preview = buildAutoTrimPreview(bloated.subject, bloated.body, bloated.sender);

  assert.equal(preview.before.wordCount, 145);
  assert.equal(preview.before.readTimeSeconds, 39);
  assert.equal(preview.before.readingGrade, 9.2);
  assert.equal(preview.before.youCount, 7);
  assert.equal(preview.before.iWeCount, 13);
  assert.equal(preview.before.youToIRatio, 0.54);
  assert.equal(preview.before.jargonCount, 29);
  assert.equal(preview.before.hedgeCount, 3);
  assert.equal(preview.before.spam.totalFlags, 10);
  assert.equal(preview.before.ctaCount, 3);
  assert.equal(preview.before.score, 28);
  assert.equal(preview.before.band, 'bloated');
  assert.equal(preview.before.mobilePreview.subjectChars, 61);
  assert.equal(preview.before.mobilePreview.isSubjectTruncated, true);

  assert.equal(preview.hasChanges, true);
  assert.equal(preview.replacementsApplied, 34);
  assert.equal(preview.after.wordCount, 115);
  assert.equal(preview.after.readingGrade, 6.1);
  assert.equal(preview.after.score, 64);
  assert.equal(preview.after.band, 'solid');
  assert.equal(preview.wordDelta, -30);
  assert.equal(preview.gradeDelta, -3.1);
  assert.equal(preview.scoreDelta, 36);

  // URLs must stay intact after trimming
  assert.ok(preview.trimmedBody.includes('https://revboost.example/deck'));
  assert.ok(preview.trimmedBody.includes('https://revboost.example/call'));
});

test('Crisp Founder Cold Email and Follow-Up Bump score 100/100', () => {
  const crisp = EMAIL_PRESETS.find((p) => p.id === 'crispFounder')!;
  const crispAudit = auditEmail(crisp.subject, crisp.body, crisp.sender);
  assert.equal(crispAudit.wordCount, 53);
  assert.equal(crispAudit.readTimeSeconds, 14);
  assert.equal(crispAudit.readingGrade, 1.5);
  assert.equal(crispAudit.youCount, 3);
  assert.equal(crispAudit.iWeCount, 0);
  assert.equal(crispAudit.youToIRatio, null);
  assert.equal(crispAudit.jargonMatches.length, 0);
  assert.equal(crispAudit.spam.totalFlags, 0);
  assert.equal(crispAudit.ctaCount, 1);
  assert.equal(crispAudit.score, 100);
  assert.equal(crispAudit.band, 'ready');
  assert.equal(crispAudit.mobilePreview.isSubjectTruncated, false);

  const bump = EMAIL_PRESETS.find((p) => p.id === 'followUpBump')!;
  const bumpAudit = auditEmail(bump.subject, bump.body, bump.sender);
  assert.equal(bumpAudit.wordCount, 52);
  assert.equal(bumpAudit.readingGrade, 4.8);
  assert.equal(bumpAudit.youToIRatio, 4);
  assert.equal(bumpAudit.ctaCount, 1);
  assert.equal(bumpAudit.score, 100);
  assert.equal(bumpAudit.band, 'ready');
});

test('dimension scores always sum to the overall score', () => {
  for (const preset of EMAIL_PRESETS) {
    const audit = auditEmail(preset.subject, preset.body, preset.sender);
    const sum = audit.dimensions.reduce((acc, d) => acc + d.score, 0);
    assert.equal(sum, audit.score);
    const maxSum = audit.dimensions.reduce((acc, d) => acc + d.max, 0);
    assert.equal(maxSum, 100);
  }
});

test('highlight segments reconstruct the exact original body text', () => {
  for (const preset of EMAIL_PRESETS) {
    const audit = auditEmail(preset.subject, preset.body, preset.sender);
    const rebuilt = audit.segments.map((seg) => seg.text).join('');
    assert.equal(rebuilt, preset.body);
  }
});

test('applySingleReplacement handles both replacement and deletion cleanly', () => {
  const sample = 'I hope this email finds you well! We want to leverage your data.';
  const matches = findJargonMatches(sample);
  assert.equal(matches.length, 2);

  // Delete opener first
  const afterDelete = applySingleReplacement(sample, matches[0]!);
  assert.equal(afterDelete, 'We want to leverage your data.');

  // Replace single buzzword
  const nextMatches = findJargonMatches(afterDelete);
  const afterReplace = applySingleReplacement(afterDelete, nextMatches[0]!);
  assert.equal(afterReplace, 'We want to use your data.');
});

test('spam signals ignore allowed acronyms and URL query strings', () => {
  const body =
    'Your CRM and ROI metrics look strong. Check https://example.com/report?id=123 for details. Worth a quick look?';
  const audit = auditEmail('Quick CRM note', body, 'Alex');

  assert.equal(audit.spam.allCapsWords.length, 0);
  assert.equal(audit.questionCount, 1);
  assert.equal(audit.ctaCount, 1);
  assert.equal(audit.spam.linkCount, 1);
  assert.equal(audit.spam.hasDollarStack, false);

  const spammy = auditEmail('ACT NOW $$$', 'FREE guaranteed win!! Visit https://a.com and https://b.com', '');
  assert.ok(spammy.spam.allCapsWords.includes('ACT'));
  assert.ok(spammy.spam.allCapsWords.includes('NOW'));
  assert.ok(spammy.spam.allCapsWords.includes('FREE'));
  assert.equal(spammy.spam.hasDollarStack, true);
  assert.equal(spammy.spam.exclamationCount, 2);
  assert.equal(spammy.spam.linkCount, 2);
  assert.equal(spammy.mobilePreview.sender, 'Sender');
  assert.equal(spammy.mobilePreview.initials, 'S');
});

test('handles empty input and enforces subject/body length limits', () => {
  const empty = auditEmail('', '   ', '');
  assert.equal(empty.isEmpty, true);
  assert.equal(empty.wordCount, 0);
  assert.equal(empty.score, 0);
  assert.equal(empty.segments.length, 0);

  assert.throws(() => auditEmail('a'.repeat(MAX_SUBJECT_CHARS + 1), 'Hello'), {
    message: 'subjectTooLong',
  });
  assert.throws(() => auditEmail('Hi', 'b'.repeat(MAX_BODY_CHARS + 1)), {
    message: 'bodyTooLong',
  });
});

test('auto-trim returns no changes when email is already clean', () => {
  const clean = EMAIL_PRESETS.find((p) => p.id === 'crispFounder')!;
  const preview = buildAutoTrimPreview(clean.subject, clean.body, clean.sender);
  assert.equal(preview.hasChanges, false);
  assert.equal(preview.replacementsApplied, 0);
  assert.equal(preview.scoreDelta, 0);
});
