export const AGREEMENT_TYPES = ['mutual', 'one_way'] as const;
export type AgreementType = (typeof AGREEMENT_TYPES)[number];

export const PURPOSE_PRESETS = [
  'product_partnership',
  'software_dev',
  'investor_pitch',
  'ma_exploration',
  'custom',
] as const;
export type PurposePreset = (typeof PURPOSE_PRESETS)[number];

export const ENTITY_TYPES = [
  'llc',
  'corporation',
  'partnership',
  'sole_proprietor',
  'individual',
  'nonprofit',
] as const;
export type EntityType = (typeof ENTITY_TYPES)[number];

export const TERM_OPTIONS = ['1', '2', '3', '5', 'indefinite'] as const;
export type TermOption = (typeof TERM_OPTIONS)[number];

export const RETURN_DAYS_OPTIONS = [10, 15, 30] as const;
export type ReturnDaysOption = (typeof RETURN_DAYS_OPTIONS)[number];

export const NON_SOLICIT_MONTHS_OPTIONS = [12, 24] as const;
export type NonSolicitMonthsOption = (typeof NON_SOLICIT_MONTHS_OPTIONS)[number];

export const PRINT_PRESETS = ['classic_serif', 'modern_sans', 'minimal_brief'] as const;
export type PrintPreset = (typeof PRINT_PRESETS)[number];

export const PAPER_SIZE_IDS = ['letter', 'a4'] as const;
export type PaperSizeId = (typeof PAPER_SIZE_IDS)[number];

export const SIGNATURE_MODES = ['blank', 'drawn'] as const;
export type SignatureMode = (typeof SIGNATURE_MODES)[number];

export const MAX_NAME_LENGTH = 140;
export const MAX_ADDRESS_LENGTH = 200;
export const MAX_FIELD_LENGTH = 100;
export const MAX_PURPOSE_LENGTH = 400;
export const MAX_NOTES_LENGTH = 600;

export interface PaperSpec {
  widthPt: number;
  heightPt: number;
  aspectCss: string;
}

export const PAPER_SPECS: Record<PaperSizeId, PaperSpec> = {
  letter: { widthPt: 612, heightPt: 792, aspectCss: '8.5 / 11' },
  a4: { widthPt: 595.28, heightPt: 841.89, aspectCss: '210 / 297' },
};

export interface NdaParty {
  name: string;
  entityType: EntityType;
  address: string;
  signatoryName: string;
  signatoryTitle: string;
}

export interface NdaForm {
  agreementType: AgreementType;
  documentRef: string;
  effectiveDate: string;
  paperSize: PaperSizeId;
  printPreset: PrintPreset;
  purposePreset: PurposePreset;
  customPurpose: string;
  partyA: NdaParty;
  partyB: NdaParty;
  governingLaw: string;
  disputeVenue: string;
  term: TermOption;
  includeTradeSecretSurvival: boolean;
  includeCarveOuts: boolean;
  includeReturnDestroy: boolean;
  returnDestroyDays: ReturnDaysOption;
  includeNoLicense: boolean;
  includeNonSolicitation: boolean;
  nonSolicitMonths: NonSolicitMonthsOption;
  includeInjunctiveRelief: boolean;
  includeResidualKnowledge: boolean;
  includeCounterparts: boolean;
  additionalNotes: string;
  signatureMode: SignatureMode;
}

export type ValidationCode =
  | 'party_a_name_required'
  | 'party_b_name_required'
  | 'effective_date_invalid'
  | 'purpose_required'
  | 'governing_law_required'
  | 'party_a_signatory_recommended'
  | 'party_b_signatory_recommended'
  | 'dispute_venue_recommended'
  | 'residual_knowledge_caution';

export interface ValidationIssue {
  code: ValidationCode;
  severity: 'error' | 'warning';
}

export interface NdaSection {
  number: number;
  heading: string;
  paragraphs: string[];
  bullets: string[];
}

export interface NdaDocumentLabels {
  docTitleMutual: string;
  docTitleOneWay: string;
  subtitleMutual: string;
  subtitleOneWay: string;
  refLabel: string;
  effectiveDateLabel: string;
  termLabel: string;
  governingLawLabel: string;
  notProvided: string;
  partyARoleMutual: string;
  partyBRoleMutual: string;
  partyARoleOneWay: string;
  partyBRoleOneWay: string;
  entityLabels: Record<EntityType, string>;
  purposePresetTexts: Record<Exclude<PurposePreset, 'custom'>, string>;
  termIndefiniteText: string;
  termYearsText: string;
  preambleMutual: string;
  preambleOneWay: string;
  recitalsHeading: string;
  purposeText: string;
  sec1Heading: string;
  sec1BodyMutual: string;
  sec1BodyOneWay: string;
  sec2Heading: string;
  sec2BodyMutual: string;
  sec2BodyOneWay: string;
  secCarveOutsHeading: string;
  secCarveOutsIntro: string;
  carveOutPublic: string;
  carveOutPrior: string;
  carveOutThirdParty: string;
  carveOutIndependent: string;
  carveOutCompelled: string;
  secTermHeading: string;
  secTermFixedMutual: string;
  secTermFixedOneWay: string;
  secTermIndefiniteMutual: string;
  secTermIndefiniteOneWay: string;
  secTermTradeSecret: string;
  secReturnHeading: string;
  secReturnBody: string;
  secNoLicenseHeading: string;
  secNoLicenseBody: string;
  secResidualHeading: string;
  secResidualBody: string;
  secNonSolicitHeading: string;
  secNonSolicitBodyMutual: string;
  secNonSolicitBodyOneWay: string;
  secInjunctiveHeading: string;
  secInjunctiveBody: string;
  secGoverningHeading: string;
  secGoverningBodyWithVenue: string;
  secGoverningBodyNoVenue: string;
  secGeneralHeading: string;
  secGeneralBody: string;
  secGeneralCounterparts: string;
  secNotesHeading: string;
  signaturesHeading: string;
  signaturesIntro: string;
  signatureLineLabel: string;
  printNameLabel: string;
  titleLabel: string;
  entityLabel: string;
  dateSignedLabel: string;
  disclaimerText: string;
}

export interface NdaDocument {
  title: string;
  subtitle: string;
  metaLine: string;
  preamble: string;
  purposeParagraph: string;
  sections: NdaSection[];
  signaturesHeading: string;
  signaturesIntro: string;
  partyAHeading: string;
  partyBHeading: string;
  partyAEntityLine: string;
  partyBEntityLine: string;
  disclaimerText: string;
  termSummary: string;
  wordCount: number;
}

const WINANSI_MAP: Record<string, string> = {
  '\u2018': "'",
  '\u2019': "'",
  '\u201A': "'",
  '\u201C': '"',
  '\u201D': '"',
  '\u201E': '"',
  '\u2013': '-',
  '\u2014': '-',
  '\u2212': '-',
  '\u2022': '-',
  '\u2026': '...',
  '\u00A0': ' ',
  '\u200B': '',
  '\u200C': '',
  '\u200D': '',
  '\uFEFF': '',
  '\u0111': 'd',
  '\u0110': 'D',
  '\u0142': 'l',
  '\u0141': 'L',
  '\u00DF': 'ss',
  '\u20AC': 'EUR',
  '\u00A7': 'Sec.',
};

/**
 * Normalizes text so standard PDF Type 1 fonts (WinAnsiEncoding) never throw.
 * Preserves Latin-1 characters supported by WinAnsi and transliterates Vietnamese
 * diacritics and common typography safely to ASCII.
 */
export function sanitizeWinAnsi(input: string): string {
  if (!input) return '';
  let out = '';
  for (const ch of input) {
    if (Object.prototype.hasOwnProperty.call(WINANSI_MAP, ch)) {
      out += WINANSI_MAP[ch];
      continue;
    }
    const code = ch.charCodeAt(0);
    if (code >= 0x20 && code <= 0x7e) {
      out += ch;
      continue;
    }
    // Keep safe non-letter Latin-1 symbols (e.g., £, ©, °) supported by WinAnsi
    if (code >= 0xa1 && code <= 0xbf && code !== 0xad) {
      out += ch;
      continue;
    }
    // Strip combining marks (accents/diacritics) uniformly for clean WinAnsi output
    const decomposed = ch.normalize('NFD').replace(/\p{M}/gu, '');
    for (const d of decomposed) {
      const dCode = d.charCodeAt(0);
      if (Object.prototype.hasOwnProperty.call(WINANSI_MAP, d)) {
        out += WINANSI_MAP[d];
      } else if (dCode >= 0x20 && dCode <= 0x7e) {
        out += d;
      } else if (dCode >= 0xa1 && dCode <= 0xbf && dCode !== 0xad) {
        out += d;
      }
    }
  }
  return out.replace(/[^\x20-\x7E\xA1-\xFF]/g, '').replace(/[ \t]+/g, ' ').trim();
}

export function sanitizeWinAnsiMultiline(input: string): string {
  if (!input) return '';
  return input
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => sanitizeWinAnsi(line))
    .join('\n')
    .trim();
}

export function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  );
}

export function isValidIsoDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [yStr, mStr, dStr] = dateStr.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (y < 1900 || y > 2200 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function createDefaultForm(agreementType: AgreementType = 'mutual'): NdaForm {
  return {
    agreementType,
    documentRef: '',
    effectiveDate: '2026-10-15',
    paperSize: 'letter',
    printPreset: 'classic_serif',
    purposePreset: agreementType === 'mutual' ? 'product_partnership' : 'software_dev',
    customPurpose: '',
    partyA: {
      name: '',
      entityType: 'llc',
      address: '',
      signatoryName: '',
      signatoryTitle: '',
    },
    partyB: {
      name: '',
      entityType: agreementType === 'mutual' ? 'corporation' : 'individual',
      address: '',
      signatoryName: '',
      signatoryTitle: '',
    },
    governingLaw: 'State of Delaware',
    disputeVenue: '',
    term: '3',
    includeTradeSecretSurvival: true,
    includeCarveOuts: true,
    includeReturnDestroy: true,
    returnDestroyDays: 15,
    includeNoLicense: true,
    includeNonSolicitation: false,
    nonSolicitMonths: 12,
    includeInjunctiveRelief: true,
    includeResidualKnowledge: false,
    includeCounterparts: true,
    additionalNotes: '',
    signatureMode: 'blank',
  };
}

export function createSampleForm(agreementType: AgreementType = 'mutual'): NdaForm {
  if (agreementType === 'one_way') {
    return {
      agreementType: 'one_way',
      documentRef: 'NDA-2026-019',
      effectiveDate: '2026-10-15',
      paperSize: 'letter',
      printPreset: 'modern_sans',
      purposePreset: 'software_dev',
      customPurpose: '',
      partyA: {
        name: 'Northstar Labs LLC',
        entityType: 'llc',
        address: '548 Market St, Suite 41200, San Francisco, CA 94104',
        signatoryName: 'Elena Vance',
        signatoryTitle: 'Founder & CEO',
      },
      partyB: {
        name: 'Jordan Rivera',
        entityType: 'sole_proprietor',
        address: '912 Congress Ave, Unit 3B, Austin, TX 78701',
        signatoryName: 'Jordan Rivera',
        signatoryTitle: 'Independent Software Engineer',
      },
      governingLaw: 'State of California',
      disputeVenue: 'San Francisco County, California',
      term: '2',
      includeTradeSecretSurvival: true,
      includeCarveOuts: true,
      includeReturnDestroy: true,
      returnDestroyDays: 10,
      includeNoLicense: true,
      includeNonSolicitation: true,
      nonSolicitMonths: 12,
      includeInjunctiveRelief: true,
      includeResidualKnowledge: false,
      includeCounterparts: true,
      additionalNotes: '',
      signatureMode: 'blank',
    };
  }

  return {
    agreementType: 'mutual',
    documentRef: 'NDA-2026-014',
    effectiveDate: '2026-10-15',
    paperSize: 'letter',
    printPreset: 'classic_serif',
    purposePreset: 'product_partnership',
    customPurpose: '',
    partyA: {
      name: 'Northstar Labs LLC',
      entityType: 'llc',
      address: '548 Market St, Suite 41200, San Francisco, CA 94104',
      signatoryName: 'Elena Vance',
      signatoryTitle: 'Chief Executive Officer',
    },
    partyB: {
      name: 'Horizon Design Studio Inc.',
      entityType: 'corporation',
      address: '1201 Third Ave, Floor 18, Seattle, WA 98101',
      signatoryName: 'Marcus Chen',
      signatoryTitle: 'Managing Partner',
    },
    governingLaw: 'State of Delaware',
    disputeVenue: 'New Castle County, Delaware',
    term: '3',
    includeTradeSecretSurvival: true,
    includeCarveOuts: true,
    includeReturnDestroy: true,
    returnDestroyDays: 15,
    includeNoLicense: true,
    includeNonSolicitation: false,
    nonSolicitMonths: 12,
    includeInjunctiveRelief: true,
    includeResidualKnowledge: false,
    includeCounterparts: true,
    additionalNotes: '',
    signatureMode: 'blank',
  };
}

export function validateNda(form: NdaForm): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!form.partyA.name.trim()) {
    issues.push({ code: 'party_a_name_required', severity: 'error' });
  }
  if (!form.partyB.name.trim()) {
    issues.push({ code: 'party_b_name_required', severity: 'error' });
  }
  if (!isValidIsoDate(form.effectiveDate.trim())) {
    issues.push({ code: 'effective_date_invalid', severity: 'error' });
  }
  if (form.purposePreset === 'custom' && !form.customPurpose.trim()) {
    issues.push({ code: 'purpose_required', severity: 'error' });
  }
  if (!form.governingLaw.trim()) {
    issues.push({ code: 'governing_law_required', severity: 'error' });
  }

  if (form.partyA.name.trim() && !form.partyA.signatoryName.trim()) {
    issues.push({ code: 'party_a_signatory_recommended', severity: 'warning' });
  }
  if (form.partyB.name.trim() && !form.partyB.signatoryName.trim()) {
    issues.push({ code: 'party_b_signatory_recommended', severity: 'warning' });
  }
  if (!form.disputeVenue.trim()) {
    issues.push({ code: 'dispute_venue_recommended', severity: 'warning' });
  }
  if (form.includeResidualKnowledge) {
    issues.push({ code: 'residual_knowledge_caution', severity: 'warning' });
  }

  return issues;
}

export function countActiveClauses(form: NdaForm): number {
  // Base sections: Definition, Obligations, Term & Survival, Governing Law, General Provisions = 5
  let count = 5;
  if (form.includeCarveOuts) count += 1;
  if (form.includeReturnDestroy) count += 1;
  if (form.includeNoLicense) count += 1;
  if (form.includeResidualKnowledge) count += 1;
  if (form.includeNonSolicitation) count += 1;
  if (form.includeInjunctiveRelief) count += 1;
  if (form.additionalNotes.trim()) count += 1;
  return count;
}

function slugifySegment(raw: string, maxLen = 28): string {
  const ascii = raw
    .replace(/\u0111/g, 'd')
    .replace(/\u0110/g, 'D')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();
  const cleaned = ascii
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned.slice(0, maxLen).replace(/-+$/g, '');
}

export function sanitizeOutputBasename(
  agreementType: AgreementType,
  documentRef: string,
  partyAName: string,
): string {
  const typeSeg = agreementType === 'mutual' ? 'mutual' : 'one-way';
  const refSeg = slugifySegment(documentRef, 24);
  const partySeg = slugifySegment(partyAName, 20);
  const suffix = refSeg || partySeg || 'draft';
  return `nda-${typeSeg}-${suffix}`;
}

export function formatPartyDescriptor(
  party: NdaParty,
  labels: NdaDocumentLabels,
): string {
  const name = party.name.trim() || labels.notProvided;
  const entity = labels.entityLabels[party.entityType];
  const addr = party.address.trim();
  const parts = [`${name} (${entity})`];
  if (addr) parts.push(addr);
  return parts.join(', ');
}

export function resolvePurposeText(form: NdaForm, labels: NdaDocumentLabels): string {
  if (form.purposePreset === 'custom') {
    return form.customPurpose.trim() || labels.notProvided;
  }
  return labels.purposePresetTexts[form.purposePreset];
}

export function buildNdaDocument(form: NdaForm, labels: NdaDocumentLabels): NdaDocument {
  const isMutual = form.agreementType === 'mutual';
  const title = isMutual ? labels.docTitleMutual : labels.docTitleOneWay;
  const subtitle = isMutual ? labels.subtitleMutual : labels.subtitleOneWay;

  const partyAName = form.partyA.name.trim() || labels.notProvided;
  const partyBName = form.partyB.name.trim() || labels.notProvided;
  const partyAEntity = labels.entityLabels[form.partyA.entityType];
  const partyBEntity = labels.entityLabels[form.partyB.entityType];
  const partyADesc = formatPartyDescriptor(form.partyA, labels);
  const partyBDesc = formatPartyDescriptor(form.partyB, labels);
  const effectiveDate = form.effectiveDate.trim() || labels.notProvided;
  const governingLaw = form.governingLaw.trim() || labels.notProvided;
  const disputeVenue = form.disputeVenue.trim();
  const purposeDesc = resolvePurposeText(form, labels);

  const termSummary =
    form.term === 'indefinite'
      ? labels.termIndefiniteText
      : formatTemplate(labels.termYearsText, { years: form.term });

  const metaParts: string[] = [];
  if (form.documentRef.trim()) {
    metaParts.push(`${labels.refLabel}: ${form.documentRef.trim()}`);
  }
  metaParts.push(`${labels.effectiveDateLabel}: ${effectiveDate}`);
  metaParts.push(`${labels.termLabel}: ${termSummary}`);
  const metaLine = metaParts.join('  |  ');

  const preamble = formatTemplate(isMutual ? labels.preambleMutual : labels.preambleOneWay, {
    date: effectiveDate,
    partyA: partyADesc,
    partyB: partyBDesc,
    partyAName,
    partyBName,
  });

  const purposeParagraph = formatTemplate(labels.purposeText, {
    purpose: purposeDesc,
  });

  const sections: NdaSection[] = [];
  let secNum = 1;
  const addSection = (heading: string, paragraphs: string[], bullets: string[] = []) => {
    sections.push({
      number: secNum,
      heading,
      paragraphs: paragraphs.filter((p) => p.trim().length > 0),
      bullets: bullets.filter((b) => b.trim().length > 0),
    });
    secNum += 1;
  };

  // 1. Definition of Confidential Information
  addSection(labels.sec1Heading, [
    formatTemplate(isMutual ? labels.sec1BodyMutual : labels.sec1BodyOneWay, {
      partyAName,
      partyBName,
      purpose: purposeDesc,
    }),
  ]);

  // 2. Obligations & Standard of Care
  addSection(labels.sec2Heading, [
    formatTemplate(isMutual ? labels.sec2BodyMutual : labels.sec2BodyOneWay, {
      partyAName,
      partyBName,
    }),
  ]);

  // 3. Optional Exclusions / Carve-outs
  if (form.includeCarveOuts) {
    addSection(
      labels.secCarveOutsHeading,
      [labels.secCarveOutsIntro],
      [
        labels.carveOutPublic,
        labels.carveOutPrior,
        labels.carveOutThirdParty,
        labels.carveOutIndependent,
        labels.carveOutCompelled,
      ],
    );
  }

  // 4. Term & Survival
  const termParagraphs: string[] = [];
  if (form.term === 'indefinite') {
    termParagraphs.push(
      formatTemplate(
        isMutual ? labels.secTermIndefiniteMutual : labels.secTermIndefiniteOneWay,
        { date: effectiveDate },
      ),
    );
  } else {
    termParagraphs.push(
      formatTemplate(isMutual ? labels.secTermFixedMutual : labels.secTermFixedOneWay, {
        years: form.term,
        date: effectiveDate,
      }),
    );
  }
  if (form.includeTradeSecretSurvival) {
    termParagraphs.push(labels.secTermTradeSecret);
  }
  addSection(labels.secTermHeading, termParagraphs);

  // 5. Optional Return or Destruction
  if (form.includeReturnDestroy) {
    addSection(labels.secReturnHeading, [
      formatTemplate(labels.secReturnBody, { days: form.returnDestroyDays }),
    ]);
  }

  // 6. Optional No License / IP Retention
  if (form.includeNoLicense) {
    addSection(labels.secNoLicenseHeading, [labels.secNoLicenseBody]);
  }

  // 7. Optional Residual Knowledge
  if (form.includeResidualKnowledge) {
    addSection(labels.secResidualHeading, [labels.secResidualBody]);
  }

  // 8. Optional Non-Solicitation
  if (form.includeNonSolicitation) {
    addSection(labels.secNonSolicitHeading, [
      formatTemplate(isMutual ? labels.secNonSolicitBodyMutual : labels.secNonSolicitBodyOneWay, {
        months: form.nonSolicitMonths,
      }),
    ]);
  }

  // 9. Optional Remedies & Injunctive Relief
  if (form.includeInjunctiveRelief) {
    addSection(labels.secInjunctiveHeading, [labels.secInjunctiveBody]);
  }

  // 10. Governing Law & Dispute Venue
  addSection(labels.secGoverningHeading, [
    disputeVenue
      ? formatTemplate(labels.secGoverningBodyWithVenue, {
          governingLaw,
          venue: disputeVenue,
        })
      : formatTemplate(labels.secGoverningBodyNoVenue, {
          governingLaw,
        }),
  ]);

  // 11. General Provisions (+ optional Counterparts & E-Signature)
  const generalParagraphs = [labels.secGeneralBody];
  if (form.includeCounterparts) {
    generalParagraphs.push(labels.secGeneralCounterparts);
  }
  addSection(labels.secGeneralHeading, generalParagraphs);

  // 12. Optional Additional Notes / Custom Provisions
  if (form.additionalNotes.trim()) {
    addSection(labels.secNotesHeading, [form.additionalNotes.trim()]);
  }

  // Compute approximate word count for the live stats bar
  const wordParts: string[] = [title, subtitle, preamble, purposeParagraph];
  for (const s of sections) {
    wordParts.push(s.heading, ...s.paragraphs, ...s.bullets);
  }
  const wordCount = wordParts
    .join(' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  return {
    title,
    subtitle,
    metaLine,
    preamble,
    purposeParagraph,
    sections,
    signaturesHeading: labels.signaturesHeading,
    signaturesIntro: labels.signaturesIntro,
    partyAHeading: isMutual ? labels.partyARoleMutual : labels.partyARoleOneWay,
    partyBHeading: isMutual ? labels.partyBRoleMutual : labels.partyBRoleOneWay,
    partyAEntityLine: `${partyAName} — ${partyAEntity}`,
    partyBEntityLine: `${partyBName} — ${partyBEntity}`,
    disclaimerText: labels.disclaimerText,
    termSummary,
    wordCount,
  };
}

export function buildPlainTextNda(
  doc: NdaDocument,
  form: NdaForm,
  labels: NdaDocumentLabels,
): string {
  const lines: string[] = [
    doc.title.toUpperCase(),
    doc.subtitle,
    doc.metaLine,
    '='.repeat(68),
    '',
    doc.preamble,
    '',
    `${labels.recitalsHeading.toUpperCase()}`,
    doc.purposeParagraph,
    '',
  ];

  for (const sec of doc.sections) {
    lines.push(`${sec.number}. ${sec.heading.toUpperCase()}`);
    for (const p of sec.paragraphs) {
      lines.push(p);
    }
    for (const b of sec.bullets) {
      lines.push(`  - ${b}`);
    }
    lines.push('');
  }

  lines.push(doc.signaturesHeading.toUpperCase());
  lines.push(doc.signaturesIntro);
  lines.push('');

  const addPartySig = (heading: string, party: NdaParty) => {
    const entity = labels.entityLabels[party.entityType];
    lines.push(`${heading}: ${party.name.trim() || labels.notProvided} (${entity})`);
    lines.push(`  ${labels.signatureLineLabel}: ________________________________`);
    lines.push(`  ${labels.printNameLabel}: ${party.signatoryName.trim() || '________________________'}`);
    lines.push(`  ${labels.titleLabel}: ${party.signatoryTitle.trim() || '________________________'}`);
    lines.push(`  ${labels.dateSignedLabel}: ________________________`);
    lines.push('');
  };

  addPartySig(doc.partyAHeading, form.partyA);
  addPartySig(doc.partyBHeading, form.partyB);
  lines.push('='.repeat(68));
  lines.push(doc.disclaimerText);

  return lines.join('\n');
}

export function buildMarkdownNda(
  doc: NdaDocument,
  form: NdaForm,
  labels: NdaDocumentLabels,
): string {
  const lines: string[] = [
    `# ${doc.title}`,
    '',
    `*${doc.subtitle}*`,
    '',
    `> ${doc.metaLine}`,
    '',
    doc.preamble,
    '',
    `## ${labels.recitalsHeading}`,
    '',
    doc.purposeParagraph,
    '',
  ];

  for (const sec of doc.sections) {
    lines.push(`## ${sec.number}. ${sec.heading}`);
    lines.push('');
    for (const p of sec.paragraphs) {
      lines.push(p);
      lines.push('');
    }
    if (sec.bullets.length > 0) {
      for (const b of sec.bullets) {
        lines.push(`- ${b}`);
      }
      lines.push('');
    }
  }

  lines.push(`## ${doc.signaturesHeading}`);
  lines.push('');
  lines.push(doc.signaturesIntro);
  lines.push('');
  lines.push(`| ${doc.partyAHeading} | ${doc.partyBHeading} |`);
  lines.push('| --- | --- |');
  lines.push(
    `| **${form.partyA.name.trim() || labels.notProvided}** (${labels.entityLabels[form.partyA.entityType]}) | **${form.partyB.name.trim() || labels.notProvided}** (${labels.entityLabels[form.partyB.entityType]}) |`,
  );
  lines.push(`| ${labels.signatureLineLabel}: ____________________ | ${labels.signatureLineLabel}: ____________________ |`);
  lines.push(
    `| ${labels.printNameLabel}: ${form.partyA.signatoryName.trim() || '______________'} | ${labels.printNameLabel}: ${form.partyB.signatoryName.trim() || '______________'} |`,
  );
  lines.push(
    `| ${labels.titleLabel}: ${form.partyA.signatoryTitle.trim() || '______________'} | ${labels.titleLabel}: ${form.partyB.signatoryTitle.trim() || '______________'} |`,
  );
  lines.push(`| ${labels.dateSignedLabel}: ______________ | ${labels.dateSignedLabel}: ______________ |`);
  lines.push('');
  lines.push('---');
  lines.push('');
  lines.push(`*${doc.disclaimerText}*`);

  return lines.join('\n');
}
