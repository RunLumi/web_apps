import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyPreset,
  buildExportFilename,
  buildPolicyDocument,
  computeReadinessChecklist,
  createDefaultInput,
  escapeHtml,
  isValidEmail,
  isValidIsoDate,
  isValidWebsiteUrl,
  renderMarkdown,
  renderPlainText,
  renderSemanticHtml,
  resolveTemplateLang,
  validatePolicyInput,
} from '../src/apps/privacy-terms-template-generator/policyBuilder.ts';

test('default SaaS combined input validates cleanly and matches worked example metrics', () => {
  const input = createDefaultInput();
  const errors = validatePolicyInput(input);
  assert.deepEqual(errors, []);

  const privacyDoc = buildPolicyDocument({ ...input, docMode: 'privacy' }, 'en');
  const termsDoc = buildPolicyDocument({ ...input, docMode: 'terms' }, 'en');
  const combinedEn = buildPolicyDocument(input, 'en');
  const combinedVi = buildPolicyDocument(input, 'vi');

  assert.equal(combinedEn.sections.length, privacyDoc.sections.length + termsDoc.sections.length);
  assert.equal(combinedVi.sections.length, combinedEn.sections.length);

  // Verify worked example section counts (update locales if these ever change intentionally)
  assert.equal(privacyDoc.sections.length, 10);
  assert.equal(termsDoc.sections.length, 11);
  assert.equal(combinedEn.sections.length, 21);

  const readiness = computeReadinessChecklist(input);
  assert.equal(readiness.totalCount, 9);
  assert.equal(readiness.completedCount, 8);
  assert.equal(Math.round(readiness.scoreFraction * 100), 89);

  const placeholderItem = readiness.items.find((item) => item.id === 'placeholder');
  assert.equal(placeholderItem?.done, false);

  // Replacing placeholder contact & URL brings score to 100%
  const readyInput = {
    ...input,
    contactEmail: 'privacy@orbitnote.app',
    websiteUrl: 'https://orbitnote.app',
  };
  const readyReport = computeReadinessChecklist(readyInput);
  assert.equal(readyReport.completedCount, 9);
  assert.equal(readyReport.scoreFraction, 1);
});

test('static-tool preset reflects zero-server local architecture in EN and VI', () => {
  const input = applyPreset(createDefaultInput(), 'static-tool');
  const privacyEn = buildPolicyDocument({ ...input, docMode: 'privacy' }, 'en');
  const privacyVi = buildPolicyDocument({ ...input, docMode: 'privacy' }, 'vi');
  const cookieEn = buildPolicyDocument({ ...input, docMode: 'cookie' }, 'en');

  const mdEn = renderMarkdown(privacyEn);
  const mdVi = renderMarkdown(privacyVi);
  const mdCookie = renderMarkdown(cookieEn);

  assert.match(mdEn, /locally in your browser/i);
  assert.match(mdEn, /Client-Side Files/i);
  assert.doesNotMatch(mdEn, /Account & Authentication Data/i);
  assert.doesNotMatch(mdEn, /Payment & Billing Information/i);

  assert.match(mdVi, /cục bộ ngay trên trình duyệt/i);
  assert.match(mdVi, /Tệp xử lý phía client/i);

  assert.match(mdCookie, /do not use advertising or cross-site tracking cookies/i);
});

test('mobile-app preset includes App Store & Google Play account deletion disclosure', () => {
  const input = applyPreset(createDefaultInput(), 'mobile-app');
  const doc = buildPolicyDocument({ ...input, docMode: 'privacy' }, 'en');
  const text = renderPlainText(doc);

  assert.match(text, /App Store \/ Google Play/);
  assert.match(text, /Account & Data Deletion/);

  const withoutStoreToggle = {
    ...input,
    compliance: { ...input.compliance, appStores: false },
  };
  const readiness = computeReadinessChecklist(withoutStoreToggle);
  const storeCheck = readiness.items.find((item) => item.id === 'stores');
  assert.equal(storeCheck?.done, false);
});

test('browser-extension and ecommerce presets configure distinct clauses cleanly', () => {
  const ext = applyPreset(createDefaultInput(), 'browser-extension');
  assert.equal(ext.data.offlineDeviceStorage, true);
  assert.equal(ext.data.paymentBilling, false);

  const ecom = applyPreset(createDefaultInput(), 'ecommerce');
  assert.equal(ecom.data.paymentBilling, true);
  assert.equal(ecom.compliance.cookies, true);
  assert.equal(ecom.minimumAge, 18);
});

test('DPO contact and COPPA toggles reflect accurately in generated sections', () => {
  const input = {
    ...createDefaultInput(),
    docMode: 'privacy' as const,
    dpoEmail: 'dpo@orbitnote.app',
    compliance: {
      ...createDefaultInput().compliance,
      gdpr: true,
      hasDpo: true,
      coppa: true,
    },
  };
  const doc = buildPolicyDocument(input, 'en');
  const md = renderMarkdown(doc);
  assert.match(md, /Data Protection Officer \(DPO\) contact: dpo@orbitnote\.app/);
  assert.match(md, /Children's Privacy \(COPPA\)/);
});

test('HTML exporter escapes untrusted user input and emits zero inline scripts', () => {
  const input = {
    ...createDefaultInput(),
    docMode: 'privacy' as const,
    productName: '<script>alert("xss")</script> & Co',
    legalEntity: 'Bad "Entity" <LLC>',
  };
  const doc = buildPolicyDocument(input, 'en');
  const html = renderSemanticHtml(doc, 'en');

  assert.doesNotMatch(html, /<script>/i);
  assert.match(html, /&lt;script&gt;alert\(&quot;xss&quot;\)&lt;\/script&gt; &amp; Co/);
  assert.match(html, /Bad &quot;Entity&quot; &lt;LLC&gt;/);
  assert.equal(escapeHtml(`a<b>c&d"e'f`), 'a&lt;b&gt;c&amp;d&quot;e&#39;f');
  assert.match(html, /^<article lang="en">/);
  assert.match(html, /<\/article>\s*$/);
});

test('validation enforces bounds and rejects invalid emails, URLs, dates, and integers', () => {
  const base = createDefaultInput();
  const invalid = {
    ...base,
    productName: '   ',
    legalEntity: '',
    contactEmail: 'not-an-email',
    websiteUrl: 'javascript:alert(1)',
    effectiveDate: '2026-02-30',
    jurisdiction: '',
    dpoEmail: 'bad-dpo',
    refundWindowDays: 999,
    liabilityMonths: 0,
    compliance: { ...base.compliance, hasDpo: true },
    terms: { ...base.terms, changesNoticeDays: -5 },
  };

  const errors = validatePolicyInput(invalid);
  assert.ok(errors.includes('errProductName'));
  assert.ok(errors.includes('errLegalEntity'));
  assert.ok(errors.includes('errContactEmail'));
  assert.ok(errors.includes('errWebsiteUrl'));
  assert.ok(errors.includes('errEffectiveDate'));
  assert.ok(errors.includes('errJurisdiction'));
  assert.ok(errors.includes('errDpoEmail'));
  assert.ok(errors.includes('errNoticeDays'));
  assert.ok(errors.includes('errRefundDays'));
  assert.ok(errors.includes('errLiabilityMonths'));

  assert.equal(isValidEmail('team@studio.app'), true);
  assert.equal(isValidEmail('bad@'), false);
  assert.equal(isValidWebsiteUrl(''), true);
  assert.equal(isValidWebsiteUrl('https://studio.app'), true);
  assert.equal(isValidWebsiteUrl('ftp://studio.app'), false);
  assert.equal(isValidIsoDate('2024-02-29'), true);
  assert.equal(isValidIsoDate('2026-02-29'), false);
});

test('export filename slugifies Unicode product names safely', () => {
  const input = { ...createDefaultInput(), productName: 'Ứng dụng Việt Nam!', docMode: 'cookie' as const };
  assert.equal(buildExportFilename(input, 'html'), 'ung-dung-viet-nam-cookie-notice.html');
  assert.equal(buildExportFilename({ ...input, docMode: 'privacy' }, 'markdown'), 'ung-dung-viet-nam-privacy-policy.md');
  assert.equal(buildExportFilename({ ...input, docMode: 'combined' }, 'text'), 'ung-dung-viet-nam-legal-pack.txt');
  assert.equal(resolveTemplateLang('vi'), 'vi');
  assert.equal(resolveTemplateLang('fr'), 'en');
});
