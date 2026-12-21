import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  buildMarkdownNda,
  buildNdaDocument,
  buildPlainTextNda,
  countActiveClauses,
  createDefaultForm,
  createSampleForm,
  isValidIsoDate,
  sanitizeOutputBasename,
  sanitizeWinAnsi,
  sanitizeWinAnsiMultiline,
  validateNda,
  type NdaDocumentLabels,
} from '../src/apps/nda-template-pdf-generator/nda.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const enLocale = JSON.parse(
  readFileSync(
    resolve(__dirname, '../src/apps/nda-template-pdf-generator/locales/en.json'),
    'utf8',
  ),
) as { ui: Record<string, string> };
const viLocale = JSON.parse(
  readFileSync(
    resolve(__dirname, '../src/apps/nda-template-pdf-generator/locales/vi.json'),
    'utf8',
  ),
) as { ui: Record<string, string> };

function makeDocLabels(ui: Record<string, string>): NdaDocumentLabels {
  return {
    docTitleMutual: ui.docTitleMutual,
    docTitleOneWay: ui.docTitleOneWay,
    subtitleMutual: ui.subtitleMutual,
    subtitleOneWay: ui.subtitleOneWay,
    refLabel: ui.docRefShort,
    effectiveDateLabel: ui.docEffectiveShort,
    termLabel: ui.docTermShort,
    governingLawLabel: ui.docGoverningShort,
    notProvided: ui.notProvided,
    partyARoleMutual: ui.partyARoleMutual,
    partyBRoleMutual: ui.partyBRoleMutual,
    partyARoleOneWay: ui.partyARoleOneWay,
    partyBRoleOneWay: ui.partyBRoleOneWay,
    entityLabels: {
      llc: ui.entityLlc,
      corporation: ui.entityCorp,
      partnership: ui.entityPartnership,
      sole_proprietor: ui.entitySoleProp,
      individual: ui.entityIndividual,
      nonprofit: ui.entityNonprofit,
    },
    purposePresetTexts: {
      product_partnership: ui.purposeTextProductPartnership,
      software_dev: ui.purposeTextSoftwareDev,
      investor_pitch: ui.purposeTextInvestorPitch,
      ma_exploration: ui.purposeTextMaExploration,
    },
    termIndefiniteText: ui.termIndefiniteShort,
    termYearsText: ui.termYearsShort,
    preambleMutual: ui.preambleMutual,
    preambleOneWay: ui.preambleOneWay,
    recitalsHeading: ui.recitalsHeading,
    purposeText: ui.purposeBody,
    sec1Heading: ui.sec1Heading,
    sec1BodyMutual: ui.sec1BodyMutual,
    sec1BodyOneWay: ui.sec1BodyOneWay,
    sec2Heading: ui.sec2Heading,
    sec2BodyMutual: ui.sec2BodyMutual,
    sec2BodyOneWay: ui.sec2BodyOneWay,
    secCarveOutsHeading: ui.secCarveOutsHeading,
    secCarveOutsIntro: ui.secCarveOutsIntro,
    carveOutPublic: ui.carveOutPublic,
    carveOutPrior: ui.carveOutPrior,
    carveOutThirdParty: ui.carveOutThirdParty,
    carveOutIndependent: ui.carveOutIndependent,
    carveOutCompelled: ui.carveOutCompelled,
    secTermHeading: ui.secTermHeading,
    secTermFixedMutual: ui.secTermFixedMutual,
    secTermFixedOneWay: ui.secTermFixedOneWay,
    secTermIndefiniteMutual: ui.secTermIndefiniteMutual,
    secTermIndefiniteOneWay: ui.secTermIndefiniteOneWay,
    secTermTradeSecret: ui.secTermTradeSecret,
    secReturnHeading: ui.secReturnHeading,
    secReturnBody: ui.secReturnBody,
    secNoLicenseHeading: ui.secNoLicenseHeading,
    secNoLicenseBody: ui.secNoLicenseBody,
    secResidualHeading: ui.secResidualHeading,
    secResidualBody: ui.secResidualBody,
    secNonSolicitHeading: ui.secNonSolicitHeading,
    secNonSolicitBodyMutual: ui.secNonSolicitBodyMutual,
    secNonSolicitBodyOneWay: ui.secNonSolicitBodyOneWay,
    secInjunctiveHeading: ui.secInjunctiveHeading,
    secInjunctiveBody: ui.secInjunctiveBody,
    secGoverningHeading: ui.secGoverningHeading,
    secGoverningBodyWithVenue: ui.secGoverningBodyWithVenue,
    secGoverningBodyNoVenue: ui.secGoverningBodyNoVenue,
    secGeneralHeading: ui.secGeneralHeading,
    secGeneralBody: ui.secGeneralBody,
    secGeneralCounterparts: ui.secGeneralCounterparts,
    secNotesHeading: ui.secNotesHeading,
    signaturesHeading: ui.signaturesHeading,
    signaturesIntro: ui.signaturesIntro,
    signatureLineLabel: ui.signatureLineLabel,
    printNameLabel: ui.printNameLabel,
    titleLabel: ui.titleLabel,
    entityLabel: ui.entityLabel,
    dateSignedLabel: ui.dateSignedLabel,
    disclaimerText: ui.pdfDisclaimer,
  };
}

const enLabels = makeDocLabels(enLocale.ui);
const viLabels = makeDocLabels(viLocale.ui);

test('locale ui keys have exact 1:1 parity and zero empty values', () => {
  const enKeys = Object.keys(enLocale.ui).sort();
  const viKeys = Object.keys(viLocale.ui).sort();
  assert.deepEqual(enKeys, viKeys);
  for (const key of enKeys) {
    assert.ok(enLocale.ui[key].trim().length > 0, `en.json ui.${key} is empty`);
    assert.ok(viLocale.ui[key].trim().length > 0, `vi.json ui.${key} is empty`);
  }
});

test('worked example: Mutual NDA sample matches documented specs', () => {
  const form = createSampleForm('mutual');
  const issues = validateNda(form);
  const errors = issues.filter((i) => i.severity === 'error');
  assert.equal(errors.length, 0);

  const doc = buildNdaDocument(form, enLabels);
  assert.equal(doc.title, 'Mutual Non-Disclosure Agreement');
  assert.equal(doc.partyAHeading, 'Party A');
  assert.equal(doc.partyBHeading, 'Party B');
  assert.equal(doc.sections.length, 9);
  assert.equal(countActiveClauses(form), 9);

  // Verify contiguous numbering 1..9
  assert.deepEqual(
    doc.sections.map((s) => s.number),
    [1, 2, 3, 4, 5, 6, 7, 8, 9],
  );

  // Verify 5 standard carve-outs in section 3
  const carveOuts = doc.sections[2];
  assert.equal(carveOuts.heading, 'Exclusions from Confidential Information');
  assert.equal(carveOuts.bullets.length, 5);

  // Verify Delaware governing law & venue
  const govSec = doc.sections[7];
  assert.ok(govSec.paragraphs[0].includes('State of Delaware'));
  assert.ok(govSec.paragraphs[0].includes('New Castle County, Delaware'));

  // Verify return/destroy 15 days
  const returnSec = doc.sections[4];
  assert.ok(returnSec.paragraphs[0].includes('15 calendar days'));

  // Verify trade secret survival paragraph present
  const termSec = doc.sections[3];
  assert.equal(termSec.paragraphs.length, 2);
  assert.ok(termSec.paragraphs[1].toLowerCase().includes('trade secret'));

  // Verify counterparts included in general provisions
  const genSec = doc.sections[8];
  assert.equal(genSec.paragraphs.length, 2);
  assert.ok(genSec.paragraphs[1].includes('DocuSign'));

  // Verify output filename
  assert.equal(
    sanitizeOutputBasename(form.agreementType, form.documentRef, form.partyA.name),
    'nda-mutual-nda-2026-014',
  );
});

test('One-Way NDA switches titles, roles, and obligations wording properly', () => {
  const form = createSampleForm('one_way');
  const errors = validateNda(form).filter((i) => i.severity === 'error');
  assert.equal(errors.length, 0);

  const doc = buildNdaDocument(form, enLabels);
  assert.equal(doc.title, 'Non-Disclosure Agreement');
  assert.equal(doc.partyAHeading, 'Disclosing Party');
  assert.equal(doc.partyBHeading, 'Receiving Party');
  assert.ok(doc.preamble.includes('the "Disclosing Party"'));
  assert.ok(doc.preamble.includes('the "Receiving Party"'));
  assert.ok(doc.sections[0].paragraphs[0].includes('Northstar Labs LLC'));
  assert.ok(doc.sections[0].paragraphs[0].includes('Jordan Rivera'));

  // Non-solicitation is enabled in one-way sample with 12 months
  const nonSolicit = doc.sections.find((s) => s.heading === 'Non-Solicitation of Employees');
  assert.ok(nonSolicit);
  assert.ok(nonSolicit.paragraphs[0].includes('12 months'));
  assert.ok(nonSolicit.paragraphs[0].includes('the Receiving Party shall not directly solicit'));

  // Filename slug
  assert.equal(
    sanitizeOutputBasename(form.agreementType, form.documentRef, form.partyA.name),
    'nda-one-way-nda-2026-019',
  );
});

test('clause toggles maintain contiguous section numbering', () => {
  const minimal = createSampleForm('mutual');
  minimal.includeCarveOuts = false;
  minimal.includeReturnDestroy = false;
  minimal.includeNoLicense = false;
  minimal.includeNonSolicitation = false;
  minimal.includeInjunctiveRelief = false;
  minimal.includeResidualKnowledge = false;
  minimal.includeCounterparts = false;
  minimal.additionalNotes = '';

  const minDoc = buildNdaDocument(minimal, enLabels);
  assert.equal(minDoc.sections.length, 5);
  assert.equal(countActiveClauses(minimal), 5);
  assert.deepEqual(
    minDoc.sections.map((s) => s.number),
    [1, 2, 3, 4, 5],
  );

  // Enable ALL optional clauses + custom notes
  const maximal = { ...minimal };
  maximal.includeCarveOuts = true;
  maximal.includeReturnDestroy = true;
  maximal.returnDestroyDays = 30;
  maximal.includeNoLicense = true;
  maximal.includeNonSolicitation = true;
  maximal.nonSolicitMonths = 24;
  maximal.includeInjunctiveRelief = true;
  maximal.includeResidualKnowledge = true;
  maximal.includeCounterparts = true;
  maximal.term = 'indefinite';
  maximal.additionalNotes = 'Project codename: Helios.';

  const maxDoc = buildNdaDocument(maximal, enLabels);
  assert.equal(maxDoc.sections.length, 12);
  assert.equal(countActiveClauses(maximal), 12);
  assert.deepEqual(
    maxDoc.sections.map((s) => s.number),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  );
  assert.equal(maxDoc.termSummary, 'Indefinite');
  assert.ok(maxDoc.sections[11].paragraphs[0].includes('Helios'));
  assert.ok(
    maxDoc.sections.some(
      (s) => s.heading === 'Return or Destruction of Materials' && s.paragraphs[0].includes('30'),
    ),
  );
  assert.ok(
    maxDoc.sections.some(
      (s) => s.heading === 'Non-Solicitation of Employees' && s.paragraphs[0].includes('24'),
    ),
  );
});

test('validateNda reports errors and helpful drafting warnings', () => {
  const blank = createDefaultForm('mutual');
  blank.effectiveDate = '2026-02-29'; // Not a leap year
  blank.purposePreset = 'custom';
  blank.customPurpose = '   ';
  blank.governingLaw = '';
  blank.includeResidualKnowledge = true;

  const issues = validateNda(blank);
  const errorCodes = issues.filter((i) => i.severity === 'error').map((i) => i.code);
  const warningCodes = issues.filter((i) => i.severity === 'warning').map((i) => i.code);

  assert.deepEqual(errorCodes.sort(), [
    'effective_date_invalid',
    'governing_law_required',
    'party_a_name_required',
    'party_b_name_required',
    'purpose_required',
  ]);
  assert.ok(warningCodes.includes('dispute_venue_recommended'));
  assert.ok(warningCodes.includes('residual_knowledge_caution'));

  // Signatory warnings appear once party names are filled without signatories
  const partial = createDefaultForm('mutual');
  partial.partyA.name = 'Alpha Corp';
  partial.partyB.name = 'Beta LLC';
  const partialWarns = validateNda(partial)
    .filter((i) => i.severity === 'warning')
    .map((i) => i.code);
  assert.ok(partialWarns.includes('party_a_signatory_recommended'));
  assert.ok(partialWarns.includes('party_b_signatory_recommended'));
});

test('isValidIsoDate rejects impossible calendar dates and accepts leap day', () => {
  assert.equal(isValidIsoDate('2026-10-15'), true);
  assert.equal(isValidIsoDate('2024-02-29'), true);
  assert.equal(isValidIsoDate('2026-02-29'), false);
  assert.equal(isValidIsoDate('2026-13-01'), false);
  assert.equal(isValidIsoDate('15/10/2026'), false);
  assert.equal(isValidIsoDate(''), false);
});

test('sanitizeWinAnsi safely transliterates Vietnamese and smart typography', () => {
  assert.equal(
    sanitizeWinAnsi('Thỏa thuận bảo mật — “Đặc biệt” • 2026…'),
    'Thoa thuan bao mat - "Dac biet" - 2026...',
  );
  assert.equal(sanitizeWinAnsi('Đường Nguyễn Huệ, TP.HCM'), 'Duong Nguyen Hue, TP.HCM');
  assert.equal(
    sanitizeWinAnsiMultiline('Line 1\r\n  Line   2\n\nLine 3'),
    'Line 1\nLine 2\n\nLine 3',
  );
});

test('plain text and Markdown exporters include key content cleanly', () => {
  const form = createSampleForm('mutual');
  const doc = buildNdaDocument(form, enLabels);

  const txt = buildPlainTextNda(doc, form, enLabels);
  assert.ok(txt.includes('MUTUAL NON-DISCLOSURE AGREEMENT'));
  assert.ok(txt.includes('Northstar Labs LLC'));
  assert.ok(txt.includes('Horizon Design Studio Inc.'));
  assert.ok(txt.includes('Elena Vance'));
  assert.ok(txt.includes('Marcus Chen'));
  assert.ok(txt.includes('1. DEFINITION OF CONFIDENTIAL INFORMATION'));

  const md = buildMarkdownNda(doc, form, enLabels);
  assert.ok(md.startsWith('# Mutual Non-Disclosure Agreement'));
  assert.ok(md.includes('## 1. Definition of Confidential Information'));
  assert.ok(md.includes('| Party A | Party B |'));
  assert.ok(md.includes('**Northstar Labs LLC**'));
  assert.ok(md.includes('- is or becomes generally available'));

  // Vietnamese locale renders cleanly too
  const viDoc = buildNdaDocument(form, viLabels);
  const viTxt = buildPlainTextNda(viDoc, form, viLabels);
  assert.ok(viTxt.includes('THỎA THUẬN BẢO MẬT THÔNG TIN HAI CHIỀU'));
  assert.equal(sanitizeWinAnsi(viDoc.title), 'Thoa thuan Bao mat Thong tin Hai chieu');
});

test('sanitizeOutputBasename falls back safely and strips special characters', () => {
  assert.equal(
    sanitizeOutputBasename('mutual', 'NDA / 2026 #01!', 'Northstar Labs'),
    'nda-mutual-nda-2026-01',
  );
  assert.equal(
    sanitizeOutputBasename('one_way', '', 'Công ty TNHH Việt'),
    'nda-one-way-cong-ty-tnhh-viet',
  );
  assert.equal(sanitizeOutputBasename('mutual', '', ''), 'nda-mutual-draft');
});
