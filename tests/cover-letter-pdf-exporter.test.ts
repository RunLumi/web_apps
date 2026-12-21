import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ACCENT_COLOR_IDS,
  ACCENT_PALETTES,
  analyzeLetter,
  buildMarkdownLetter,
  buildPlainTextLetter,
  buildSenderContactItems,
  countWords,
  createEmptyForm,
  createSampleForm,
  detectCliches,
  extractJobKeywords,
  formatTemplate,
  getKeywordMatchCorpus,
  getTemplateLayoutMetrics,
  isValidEmail,
  isValidIsoDate,
  matchJobKeywords,
  SAMPLE_IDS,
  sanitizeOutputBasename,
  sanitizeWinAnsi,
  sanitizeWinAnsiMultiline,
  splitReadingTime,
  TEMPLATE_IDS,
  validateCoverLetter,
} from '../src/apps/cover-letter-pdf-exporter/coverLetter.ts';

describe('cover-letter-pdf-exporter samples & worked example', () => {
  it('loads all 3 starter samples in ideal word range, single page, with zero errors or clichés', () => {
    for (const sampleId of SAMPLE_IDS) {
      const form = createSampleForm(sampleId);
      const analysis = analyzeLetter(form);
      const issues = validateCoverLetter(form, analysis);
      const errors = issues.filter((i) => i.severity === 'error');

      assert.equal(errors.length, 0, `${sampleId} should have zero validation errors`);
      assert.equal(analysis.wordRangeStatus, 'ideal', `${sampleId} words=${analysis.wordCount}`);
      assert.equal(analysis.fitsOnePage, true, `${sampleId} should fit on 1 page`);
      assert.equal(analysis.estimatedPages, 1);
      assert.equal(analysis.overflowLines, 0);
      assert.deepEqual(analysis.clicheMatches, [], `${sampleId} should avoid cliché openers`);
    }
  });

  it('matches the documented Senior Frontend Engineer worked example exactly', () => {
    const form = createSampleForm('frontend_engineer');
    const analysis = analyzeLetter(form);
    const kw = matchJobKeywords(getKeywordMatchCorpus(form), form.jobDescription);

    assert.equal(analysis.wordCount, 264);
    assert.equal(analysis.wordRangeStatus, 'ideal');
    assert.equal(analysis.readingTimeSeconds, 70);
    assert.equal(analysis.paragraphCount, 4);
    assert.equal(Math.round(analysis.estimatedFillFraction * 100), 85);
    assert.equal(analysis.fitsOnePage, true);

    assert.equal(kw.totalKeywords, 24);
    assert.equal(kw.matched.length, 19);
    assert.equal(Math.round(kw.matchFraction * 100), 79);
    assert.deepEqual(
      kw.missing.map((m) => m.term),
      ['Next.js', 'Cypress', 'optimization', 'testing', 'visualization'],
    );
    assert.equal(sanitizeOutputBasename(form), 'cover-letter-maya-chen-northstar-cloud');
  });

  it('defines layout metrics for all 4 templates and palettes for all 5 accents', () => {
    for (const id of TEMPLATE_IDS) {
      const metrics = getTemplateLayoutMetrics(id);
      assert.ok(metrics.marginX >= 40);
      assert.ok(metrics.lineHeightFactor >= 1.3);
      assert.ok(metrics.headerHeight > 0);
    }
    for (const id of ACCENT_COLOR_IDS) {
      const palette = ACCENT_PALETTES[id];
      assert.match(palette.hex, /^#[0-9a-f]{6}$/i);
      assert.equal(palette.rgb.length, 3);
      assert.equal(palette.tintRgb.length, 3);
    }
  });
});

describe('analysis, overflow detection & readability helpers', () => {
  it('computes word counts and reading time splits cleanly', () => {
    assert.equal(countWords(''), 0);
    assert.equal(countWords('   hello   world\nagain  '), 3);
    assert.deepEqual(splitReadingTime(0), { minutes: 0, seconds: 0 });
    assert.deepEqual(splitReadingTime(70), { minutes: 1, seconds: 10 });
    assert.deepEqual(splitReadingTime(120), { minutes: 2, seconds: 0 });
    assert.deepEqual(splitReadingTime(-5), { minutes: 0, seconds: 0 });
  });

  it('flags single-page overflow and warns when letter spills onto page 2', () => {
    const form = createSampleForm('frontend_engineer');
    form.fontSizePt = 12;
    const filler = 'We delivered measurable improvements across distributed frontend services. '.repeat(12);
    form.openingParagraph = `${form.openingParagraph} ${filler}`;
    form.closingParagraph = `${form.closingParagraph} ${filler}`;

    const analysis = analyzeLetter(form, true);
    const issues = validateCoverLetter(form, analysis);

    assert.equal(analysis.fitsOnePage, false);
    assert.ok(analysis.estimatedPages >= 2);
    assert.ok(analysis.overflowLines > 0);
    assert.ok(issues.some((i) => i.code === 'one_page_overflow' && i.severity === 'warning'));
    assert.ok(issues.some((i) => i.code === 'word_count_long' && i.severity === 'warning'));
  });

  it('detects common cliché openers deterministically', () => {
    const matches = detectCliches('To whom it may concern, I am writing to express my keen interest in the role.');
    assert.ok(matches.includes('to whom it may concern'));
    assert.ok(matches.includes('i am writing to express my keen interest'));

    const form = createSampleForm('product_designer');
    form.salutation = 'To Whom It May Concern,';
    const issues = validateCoverLetter(form);
    assert.ok(issues.some((i) => i.code === 'cliche_opener_detected'));
  });
});

describe('validation bounds & edge cases', () => {
  it('validates dates and emails accurately', () => {
    assert.equal(isValidIsoDate('2026-10-15'), true);
    assert.equal(isValidIsoDate('2026-02-29'), false);
    assert.equal(isValidIsoDate('2024-02-29'), true);
    assert.equal(isValidIsoDate('15/10/2026'), false);

    assert.equal(isValidEmail(''), true);
    assert.equal(isValidEmail('maya.chen@example.com'), true);
    assert.equal(isValidEmail('not-an-email'), false);
    assert.equal(isValidEmail('missing@domain'), false);
  });

  it('reports all required errors on an empty form with invalid fields', () => {
    const form = createEmptyForm();
    form.senderEmail = 'bad-email';
    form.letterDate = '2026-02-30';
    form.fontSizePt = 15;

    const issues = validateCoverLetter(form);
    const codes = new Set(issues.filter((i) => i.severity === 'error').map((i) => i.code));

    assert.ok(codes.has('sender_name_required'));
    assert.ok(codes.has('sender_email_invalid'));
    assert.ok(codes.has('letter_date_invalid'));
    assert.ok(codes.has('company_name_required'));
    assert.ok(codes.has('body_required'));
    assert.ok(codes.has('font_size_out_of_range'));
  });
});

describe('job-description keyword matcher', () => {
  it('returns empty match result for blank job description', () => {
    const res = matchJobKeywords('TypeScript and React engineer', '   ');
    assert.equal(res.totalKeywords, 0);
    assert.equal(res.matchFraction, 0);
    assert.deepEqual(res.matched, []);
    assert.deepEqual(res.missing, []);
  });

  it('preserves technical tokens and handles plural forms without stop-word noise', () => {
    const jd = 'Seeking an engineer skilled in TypeScript, Next.js, CI/CD, WCAG, SQL, and dashboards.';
    const extracted = extractJobKeywords(jd).map((k) => k.term);

    assert.ok(extracted.includes('TypeScript'));
    assert.ok(extracted.includes('Next.js'));
    assert.ok(extracted.includes('CI/CD'));
    assert.ok(extracted.includes('WCAG'));
    assert.ok(extracted.includes('SQL'));
    assert.ok(!extracted.includes('and'));

    const res = matchJobKeywords('Built an accessible WCAG dashboard with TypeScript and CI/CD pipelines.', jd);
    const hitTerms = new Set(res.matched.map((m) => m.term));
    const missTerms = new Set(res.missing.map((m) => m.term));

    assert.ok(hitTerms.has('TypeScript'));
    assert.ok(hitTerms.has('CI/CD'));
    assert.ok(hitTerms.has('WCAG'));
    assert.ok(hitTerms.has('dashboards')); // plural matches singular "dashboard"
    assert.ok(missTerms.has('Next.js'));
    assert.ok(missTerms.has('SQL'));
  });
});

describe('WinAnsi sanitizer & text/Markdown exporters', () => {
  it('transliterates Vietnamese diacritics, punctuation, and strips emojis safely', () => {
    const raw = 'Nguyễn Đặng “Chào” — ứng tuyển… • Rocket 🚀\t2026';
    assert.equal(sanitizeWinAnsi(raw), 'Nguyen Dang "Chao" - ung tuyen... - Rocket 2026');
    assert.equal(
      sanitizeWinAnsiMultiline('Dòng 1: Đặng\r\nDòng 2: “OK”'),
      'Dong 1: Dang\nDong 2: "OK"',
    );
  });

  it('builds plain-text and Markdown exports respecting toggles and preserving Unicode', () => {
    const form = createSampleForm('operations_manager');
    form.senderName = 'Trần Minh Anh';
    form.openingParagraph = 'Ứng tuyển quản lý vận hành với 6 năm kinh nghiệm chuỗi cung ứng.';

    const txt = buildPlainTextLetter(form);
    const md = buildMarkdownLetter(form);

    assert.ok(txt.includes('TRẦN MINH ANH'));
    assert.ok(txt.includes('Ứng tuyển quản lý vận hành'));
    assert.ok(txt.includes('- Reduced wholesale fulfillment lead time'));
    assert.ok(md.includes('# Trần Minh Anh'));
    assert.ok(md.includes('**Application for Operations Manager'));

    form.showBullets = false;
    form.showSubjectLine = false;
    const txtNoExtras = buildPlainTextLetter(form);
    assert.ok(!txtNoExtras.includes('Reduced wholesale fulfillment lead time'));
    assert.ok(!txtNoExtras.includes('Application for Operations Manager'));
  });

  it('formats contact items and template placeholders cleanly', () => {
    const form = createSampleForm('frontend_engineer');
    assert.equal(buildSenderContactItems(form).length, 4);
    assert.equal(formatTemplate('{a} of {b} ({missing})', { a: 3, b: 5 }), '3 of 5 ({missing})');
  });
});
