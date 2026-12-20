import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeResume,
  buildResumeFilename,
  countWords,
  createEmptyResume,
  createSampleResume,
  extractLeadingWord,
  hasNonWinAnsi,
  hasQuantifiedMetric,
  isStrongActionVerb,
  markdownToResume,
  normalizeHexColor,
  parseHexColor,
  parseResumeDraft,
  resumeToMarkdown,
  resumeToPlainText,
  sanitizeForWinAnsi,
  serializeResumeDraft,
  validateResumeDocument,
  DRAFT_SCHEMA_APP,
  MAX_BULLET_TEXT,
  MAX_DRAFT_BYTES,
  MAX_EXPERIENCE_ITEMS,
  MAX_FONT_SIZE_PT,
  MAX_MARGIN_IN,
  MAX_MARKDOWN_LENGTH,
  MAX_SUMMARY_TEXT,
  MIN_FONT_SIZE_PT,
  MIN_MARGIN_IN,
  type ResumeDocument,
} from '../src/apps/ats-resume-builder/resume.ts';

describe('ats-resume-builder pure logic', () => {
  it('validates the sample resume cleanly and passes core ATS checks', () => {
    const sample = createSampleResume();
    const validation = validateResumeDocument(sample);
    if (!validation.ok) assert.fail(`Expected valid sample resume, got ${validation.error.code}`);

    assert.equal(validation.value.fontFamily, 'Helvetica');
    assert.equal(validation.value.fontSizePt, 9.5);
    assert.equal(validation.value.marginIn, 0.5);
    assert.equal(validation.value.marginPt, 36);
    assert.equal(validation.value.paperSize, 'letter');
    assert.equal(validation.value.accentHex, '#111827');

    const diag = analyzeResume(sample);
    assert.equal(diag.hasNonWinAnsi, false);
    assert.equal(diag.wordCount, 359);
    assert.equal(diag.experienceBulletCount, 10);
    assert.equal(diag.projectBulletCount, 2);
    assert.equal(diag.totalBulletCount, 12);
    assert.equal(diag.quantifiedBulletCount, 12);
    assert.equal(diag.strongVerbCount, 10);
    assert.equal(diag.uniqueLeadingVerbCount, 10);
    assert.equal(diag.estimatedPages, 1);
    assert.equal(diag.totalChecks, 8);
    assert.equal(diag.passedChecks, 8);
  });

  it('round-trips structured resume data through Markdown parser and serializer', () => {
    const sample = createSampleResume();
    const md = resumeToMarkdown(sample.data);
    assert.ok(md.includes('# Maya Chen'));
    assert.ok(md.includes('## Experience'));
    assert.ok(md.includes('### Senior Frontend Engineer | Northbeam Analytics'));
    assert.ok(md.includes('## Skills'));
    assert.ok(md.includes('- **Languages:** TypeScript, JavaScript, HTML, CSS, SQL, Python'));

    const parsed = markdownToResume(md);
    if (!parsed.ok) assert.fail(`Expected markdown parse ok, got ${parsed.error}`);

    assert.equal(parsed.value.contact.fullName, sample.data.contact.fullName);
    assert.equal(parsed.value.contact.headline, sample.data.contact.headline);
    assert.equal(parsed.value.contact.email, sample.data.contact.email);
    assert.equal(parsed.value.contact.phone, sample.data.contact.phone);
    assert.equal(parsed.value.contact.location, sample.data.contact.location);
    assert.equal(parsed.value.contact.website, sample.data.contact.website);
    assert.equal(parsed.value.contact.linkedin, sample.data.contact.linkedin);
    assert.equal(parsed.value.summary, sample.data.summary);
    assert.equal(parsed.value.experience.length, sample.data.experience.length);
    assert.equal(parsed.value.experience[0].role, 'Senior Frontend Engineer');
    assert.equal(parsed.value.experience[0].company, 'Northbeam Analytics');
    assert.equal(parsed.value.experience[0].dateRange, '2022 - Present');
    assert.equal(parsed.value.experience[0].bullets.length, 4);
    assert.equal(parsed.value.education.length, 1);
    assert.equal(parsed.value.education[0].degree, 'B.S. in Computer Science');
    assert.equal(parsed.value.education[0].school, 'University of Washington');
    assert.equal(parsed.value.skills.length, 3);
    assert.equal(parsed.value.skills[0].category, 'Languages');
    assert.equal(parsed.value.projects.length, 1);
    assert.equal(parsed.value.projects[0].name, 'MetricKit');
    assert.equal(parsed.value.projects[0].bullets.length, 2);
  });

  it('parses alternative Markdown heading separators and rejects oversized Markdown', () => {
    const altMd = [
      '# Jordan Lee',
      'Product Designer',
      'Austin, TX | jordan@example.com | (512) 555-0148',
      '',
      '## Work Experience',
      '### Staff Designer at Civic Labs',
      '2021 - Present',
      '* Led redesign of 14 citizen forms, increasing completion by 29%.',
      '',
      '## Technical Skills',
      'Design: Figma, Prototyping, Research',
    ].join('\n');

    const res = markdownToResume(altMd);
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.value.contact.fullName, 'Jordan Lee');
    assert.equal(res.value.experience.length, 1);
    assert.equal(res.value.experience[0].role, 'Staff Designer');
    assert.equal(res.value.experience[0].company, 'Civic Labs');
    assert.equal(res.value.experience[0].bullets.length, 1);
    assert.equal(res.value.skills.length, 1);
    assert.equal(res.value.skills[0].category, 'Design');

    const tooLong = markdownToResume('a'.repeat(MAX_MARKDOWN_LENGTH + 1));
    assert.equal(tooLong.ok, false);
    if (!tooLong.ok) assert.equal(tooLong.error, 'markdownTooLong');
  });

  it('detects metrics, action verbs, and word counts accurately', () => {
    assert.equal(countWords('  one   two\tthree\nfour '), 4);
    assert.equal(countWords('   '), 0);

    assert.equal(hasQuantifiedMetric('Reduced LCP by 42% across mobile traffic.'), true);
    assert.equal(hasQuantifiedMetric('Saved $120K annually in cloud spend.'), true);
    assert.equal(hasQuantifiedMetric('Built a 2.4 KB telemetry script.'), true);
    assert.equal(hasQuantifiedMetric('Collaborated with design and product teams.'), false);

    assert.equal(extractLeadingWord('- Architected a scalable API'), 'architected');
    assert.equal(isStrongActionVerb('Architected'), true);
    assert.equal(isStrongActionVerb('helped'), false);
  });

  it('flags missing contact details, low bullet count, and non-WinAnsi characters', () => {
    const empty = createEmptyResume();
    const diagEmpty = analyzeResume(empty);
    const byId = new Map(diagEmpty.checks.map((c) => [c.id, c.status]));
    assert.equal(byId.get('singleColumnPdf'), 'pass');
    assert.equal(byId.get('contactEmailPhone'), 'fail');
    assert.equal(byId.get('wordCountOptimal'), 'fail');
    assert.equal(byId.get('bulletCount'), 'fail');
    assert.equal(byId.get('winAnsiSafe'), 'pass');

    const vnDoc = createSampleResume();
    vnDoc.data.contact.fullName = 'Nguyễn Minh Anh';
    vnDoc.data.summary = 'Kỹ sư phần mềm với 5 năm kinh nghiệm, tiết kiệm 50.000.000₫ mỗi năm.';
    assert.equal(hasNonWinAnsi(vnDoc.data.contact.fullName), true);
    assert.equal(sanitizeForWinAnsi('Nguyễn Minh Anh'), 'Nguyen Minh Anh');
    assert.equal(sanitizeForWinAnsi('50.000₫'), '50.000VND');
    assert.equal(sanitizeForWinAnsi('→ ≤ ≥'), '-> <= >=');

    const vnDiag = analyzeResume(vnDoc);
    assert.equal(vnDiag.hasNonWinAnsi, true);
    const winAnsiCheck = vnDiag.checks.find((c) => c.id === 'winAnsiSafe');
    assert.equal(winAnsiCheck?.status, 'warn');
  });

  it('enforces validation bounds on typography, color, and field lengths', () => {
    const base = createSampleResume();

    const badFontSize: ResumeDocument = {
      ...base,
      style: { ...base.style, fontSizePt: MIN_FONT_SIZE_PT - 0.5 },
    };
    const r1 = validateResumeDocument(badFontSize);
    assert.equal(r1.ok, false);
    if (!r1.ok) assert.equal(r1.error.code, 'invalidFontSize');

    const highFontSize: ResumeDocument = {
      ...base,
      style: { ...base.style, fontSizePt: MAX_FONT_SIZE_PT + 0.5 },
    };
    const r2 = validateResumeDocument(highFontSize);
    assert.equal(r2.ok, false);

    const badMargin: ResumeDocument = {
      ...base,
      style: { ...base.style, marginIn: MIN_MARGIN_IN - 0.1 },
    };
    const r3 = validateResumeDocument(badMargin);
    assert.equal(r3.ok, false);
    if (!r3.ok) assert.equal(r3.error.code, 'invalidMargin');

    const highMargin: ResumeDocument = {
      ...base,
      style: { ...base.style, marginIn: MAX_MARGIN_IN + 0.2 },
    };
    assert.equal(validateResumeDocument(highMargin).ok, false);

    const badColor: ResumeDocument = {
      ...base,
      style: { ...base.style, accentColor: 'not-a-hex' },
    };
    const r4 = validateResumeDocument(badColor);
    assert.equal(r4.ok, false);
    if (!r4.ok) assert.equal(r4.error.code, 'invalidColor');

    assert.equal(normalizeHexColor('1E3A8A'), '#1e3a8a');
    assert.deepEqual(parseHexColor('#00ff00'), { r: 0, g: 1, b: 0 });

    const longSummary: ResumeDocument = {
      ...base,
      data: { ...base.data, summary: 'x'.repeat(MAX_SUMMARY_TEXT + 1) },
    };
    const r5 = validateResumeDocument(longSummary);
    assert.equal(r5.ok, false);
    if (!r5.ok) assert.equal(r5.error.code, 'summaryTooLong');

    const longBullet: ResumeDocument = {
      ...base,
      data: {
        ...base.data,
        experience: [
          { ...base.data.experience[0], bullets: ['x'.repeat(MAX_BULLET_TEXT + 1)] },
        ],
      },
    };
    const r6 = validateResumeDocument(longBullet);
    assert.equal(r6.ok, false);
    if (!r6.ok) assert.equal(r6.error.code, 'bulletTooLong');

    const manyExp: ResumeDocument = {
      ...base,
      data: {
        ...base.data,
        experience: Array.from({ length: MAX_EXPERIENCE_ITEMS + 1 }, (_, i: number) => ({
          id: `e-${i}`,
          role: 'Engineer',
          company: 'Co',
          location: '',
          dateRange: '2024',
          bullets: [],
        })),
      },
    };
    const r7 = validateResumeDocument(manyExp);
    assert.equal(r7.ok, false);
    if (!r7.ok) assert.equal(r7.error.code, 'tooManyExperience');
  });

  it('serializes and parses portable JSON drafts safely', () => {
    const sample = createSampleResume();
    const json = serializeResumeDraft(sample);
    const parsed = parseResumeDraft(json);
    if (!parsed.ok) assert.fail(`Expected draft parse ok, got ${parsed.error}`);
    assert.deepEqual(parsed.value, sample);

    const invalidJson = parseResumeDraft('{not json');
    assert.equal(invalidJson.ok, false);
    if (!invalidJson.ok) assert.equal(invalidJson.error, 'invalidJson');

    const wrongApp = parseResumeDraft(JSON.stringify({ app: 'other-tool', version: 1 }));
    assert.equal(wrongApp.ok, false);
    if (!wrongApp.ok) assert.equal(wrongApp.error, 'invalidSchema');

    const wrongVersion = parseResumeDraft(
      JSON.stringify({ app: DRAFT_SCHEMA_APP, version: 99, resume: sample }),
    );
    assert.equal(wrongVersion.ok, false);
    if (!wrongVersion.ok) assert.equal(wrongVersion.error, 'unsupportedVersion');

    const badData = parseResumeDraft(
      JSON.stringify({
        app: DRAFT_SCHEMA_APP,
        version: 1,
        resume: { ...sample, style: { ...sample.style, fontSizePt: 40 } },
      }),
    );
    assert.equal(badData.ok, false);
    if (!badData.ok) assert.equal(badData.error, 'invalidResumeData');

    const oversized = parseResumeDraft(' '.repeat(MAX_DRAFT_BYTES + 10));
    assert.equal(oversized.ok, false);
    if (!oversized.ok) assert.equal(oversized.error, 'draftTooLarge');
  });

  it('builds safe filenames and ATS-friendly plain text output', () => {
    assert.equal(buildResumeFilename('Maya Chen', 'pdf'), 'maya-chen-resume.pdf');
    assert.equal(buildResumeFilename('Nguyễn Văn Đạt', 'md'), 'nguyen-van-dat-resume.md');
    assert.equal(buildResumeFilename('   ', 'json'), 'resume-resume.json');

    const sample = createSampleResume();
    const txt = resumeToPlainText(sample.data, {
      summary: 'Summary',
      experience: 'Experience',
      education: 'Education',
      skills: 'Skills',
      projects: 'Projects',
    });
    assert.ok(txt.startsWith('Maya Chen\nSenior Frontend Engineer'));
    assert.ok(txt.includes('EXPERIENCE'));
    assert.ok(txt.includes('EDUCATION'));
    assert.ok(txt.includes('SKILLS'));
    assert.ok(txt.includes('PROJECTS'));
    assert.ok(!txt.includes('**'));
    assert.ok(!txt.includes('##'));
  });
});
