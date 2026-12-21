import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  computeFormatBits,
  computeVersionBits,
  encodeQr,
  encodeUtf8Bytes,
  getMaxByteCapacity,
  getVersionStats,
  gfMul,
  rsComputeEc,
} from '../src/apps/vcard-qr-code-generator/qr.ts';
import {
  buildContactCardSvg,
  buildStandaloneQrSvg,
  buildVCardString,
  CARD_TEMPLATE_IDS,
  collectCardInfoLines,
  DEFAULT_CARD_DESIGN,
  DEFAULT_VCARD_INPUT,
  escapeVCardValue,
  evaluateVCard,
  foldVCardLine,
  isValidBirthday,
  isValidHttpUrl,
  isValidPhone,
  normalizeTelUri,
  sanitizeFilenameSegment,
  suggestLowerEcc,
  type VCardCardLabels,
  type VCardContactInput,
} from '../src/apps/vcard-qr-code-generator/vcard.ts';

const SAMPLE_LABELS: VCardCardLabels = {
  scanLabel: 'Scan to save contact',
  phoneLabel: 'Tel',
  emailLabel: 'Email',
  websiteLabel: 'Web',
  cardAria: 'Digital contact card for Maya Lin',
  socialLinkedIn: 'LinkedIn',
  socialGitHub: 'GitHub',
  socialX: 'X',
};

describe('ISO/IEC 18004 QR Encoder (qr.ts)', () => {
  it('computes expected Version 15 byte capacities per ECC level', () => {
    assert.equal(getMaxByteCapacity('L'), 520);
    assert.equal(getMaxByteCapacity('M'), 412);
    assert.equal(getMaxByteCapacity('Q'), 292);
    assert.equal(getMaxByteCapacity('H'), 220);
  });

  it('computes valid GF(256) multiplication and Reed-Solomon EC codewords', () => {
    assert.equal(gfMul(0, 42), 0);
    assert.equal(gfMul(1, 0x57), 0x57);
    assert.equal(gfMul(0x57, 0x83), 0x31); // mod QR primitive poly 0x11D
    const ec = rsComputeEc(new Uint8Array([32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236]), 13);
    assert.equal(ec.length, 13);
  });

  it('matches known BCH format and version bit vectors', () => {
    assert.equal(computeFormatBits('M', 0), 0x5412);
    assert.equal(computeFormatBits('L', 0), 0x77c4);
    assert.equal(computeVersionBits(6), 0);
    assert.equal(computeVersionBits(7), 0x07c94);
  });

  it('encodes empty and oversized payloads with structured errors', () => {
    const empty = encodeQr('', 'M');
    assert.equal(empty.ok, false);
    if (!empty.ok) assert.equal(empty.error, 'empty-payload');

    const huge = encodeQr('A'.repeat(600), 'L');
    assert.equal(huge.ok, false);
    if (!huge.ok) {
      assert.equal(huge.error, 'payload-too-long');
      assert.equal(huge.byteLength, 600);
      assert.equal(huge.maxBytes, 520);
    }
  });

  it('encodes multi-byte UTF-8 text and keeps valid finder & dark modules', () => {
    const text = 'Nguyễn Minh Anh · Thiết kế sản phẩm';
    const res = encodeQr(text, 'M');
    assert.equal(res.ok, true);
    if (!res.ok) return;
    const { matrix } = res;
    assert.equal(matrix.byteLength, encodeUtf8Bytes(text).length);
    assert.equal(matrix.size, 17 + 4 * matrix.version);
    assert.equal(matrix.maskPenalties.length, 8);
    // Top-left finder corners and center must be dark
    assert.equal(matrix.modules[0][0], true);
    assert.equal(matrix.modules[0][6], true);
    assert.equal(matrix.modules[3][3], true);
    // ISO dark module
    assert.equal(matrix.modules[matrix.size - 8][8], true);
    // Timing pattern alternates starting dark at (6, 8)
    assert.equal(matrix.modules[6][8], true);
    assert.equal(matrix.modules[6][9], false);
    assert.equal(matrix.totalModules, matrix.size * matrix.size);
    assert.ok(matrix.darkModules > 0 && matrix.darkModules < matrix.totalModules);
  });

  it('verifies getVersionStats dimensions and codeword counts', () => {
    const v1M = getVersionStats(1, 'M');
    assert.equal(v1M.size, 21);
    assert.equal(v1M.dataCodewords, 16);
    assert.equal(v1M.ecCodewords, 10);
    assert.equal(v1M.byteCapacity, 14);
  });
});

describe('vCard Builder & Worked Example (vcard.ts)', () => {
  it('matches exact worked example metrics for default sample contact', () => {
    const ev3M = evaluateVCard(DEFAULT_VCARD_INPUT);
    assert.equal(ev3M.valid, true);
    assert.equal(ev3M.fullName, 'Maya Lin');
    assert.equal(ev3M.initials, 'ML');
    assert.equal(ev3M.byteLength, 348);
    assert.equal(ev3M.maxBytes, 412);
    assert.ok(ev3M.matrix);
    assert.equal(ev3M.matrix.version, 14);
    assert.equal(ev3M.matrix.size, 73);
    assert.equal(ev3M.matrix.capacityBytes, 362);
    assert.equal(ev3M.matrix.mask, 5);
    assert.ok(ev3M.warnings.includes('dense-payload'));
    assert.ok(ev3M.warnings.includes('suggest-lower-ecc'));
    assert.equal(ev3M.suggestedEcc, 'L');
    assert.equal(ev3M.suggestedVersion, 12);

    const ev3L = evaluateVCard({ ...DEFAULT_VCARD_INPUT, ecc: 'L' });
    assert.equal(ev3L.valid, true);
    assert.equal(ev3L.byteLength, 348);
    assert.ok(ev3L.matrix);
    assert.equal(ev3L.matrix.version, 12);
    assert.equal(ev3L.matrix.size, 65);
    assert.equal(ev3L.matrix.capacityBytes, 367);

    const ev4M = evaluateVCard({ ...DEFAULT_VCARD_INPUT, version: '4.0' });
    assert.equal(ev4M.valid, true);
    assert.equal(ev4M.byteLength, 353);
    assert.ok(ev4M.matrix);
    assert.equal(ev4M.matrix.version, 14);
    assert.ok(ev4M.warnings.includes('vcard4-compat'));
  });

  it('properly escapes backslash, comma, semicolon, and newline per RFC 2426 / 6350', () => {
    assert.equal(
      escapeVCardValue('A\\B, C; D\nE\r\nF'),
      'A\\\\B\\, C\\; D\\nE\\nF',
    );
  });

  it('builds valid vCard 3.0 and 4.0 payloads including optional fields', () => {
    const rich: VCardContactInput = {
      ...DEFAULT_VCARD_INPUT,
      prefix: 'Dr.',
      suffix: 'PhD',
      displayName: 'Dr. Maya Lin, PhD',
      phoneWork: '+1 415 555 0100',
      phoneHome: '+1 (415) 555-0199',
      emailPersonal: 'maya.home@northline.studio',
      birthday: '1991-06-15',
      github: 'mayalin',
      xHandle: '@mayalin',
      note: 'Line 1\nLine 2; yes, ok',
    };
    const v3 = buildVCardString({ ...rich, version: '3.0', foldLines: false });
    assert.ok(v3.includes('VERSION:3.0\r\n'));
    assert.ok(v3.includes('N:Lin;Maya;;Dr.;PhD\r\n'));
    assert.ok(v3.includes('FN:Dr. Maya Lin\\, PhD\r\n'));
    assert.ok(v3.includes('TEL;TYPE=WORK,VOICE:+1 415 555 0100\r\n'));
    assert.ok(v3.includes('TEL;TYPE=HOME,VOICE:+1 (415) 555-0199\r\n'));
    assert.ok(v3.includes('EMAIL;TYPE=INTERNET,HOME:maya.home@northline.studio\r\n'));
    assert.ok(v3.includes('BDAY:1991-06-15\r\n'));
    assert.ok(v3.includes('GitHub: https://github.com/mayalin'));
    assert.ok(v3.includes('X: https://x.com/mayalin'));
    assert.ok(v3.includes('Line 1\\nLine 2\\; yes\\, ok'));

    const v4 = buildVCardString({ ...rich, version: '4.0', foldLines: false });
    assert.ok(v4.includes('VERSION:4.0\r\n'));
    assert.ok(v4.includes('TEL;TYPE=cell;VALUE=uri:tel:+1-415-555-0194\r\n'));
    assert.ok(v4.includes('TEL;TYPE=work,voice;VALUE=uri:tel:+14155550100\r\n'));
    assert.ok(v4.includes('EMAIL;TYPE=work:maya@northline.studio\r\n'));
    assert.ok(v4.includes('BDAY:19910615\r\n'));
  });

  it('folds long UTF-8 lines at 75 octets without splitting multi-byte characters', () => {
    const line = `NOTE:${'Tiếng Việt có dấu rất đẹp — '.repeat(5)}`;
    const folded = foldVCardLine(line, 75);
    const parts = folded.split('\r\n');
    assert.ok(parts.length > 1);
    for (let i = 0; i < parts.length; i++) {
      assert.ok(encodeUtf8Bytes(parts[i]).length <= 75, `Line ${i} exceeded 75 octets`);
      if (i > 0) assert.ok(parts[i].startsWith(' '));
      assert.equal(parts[i].includes('\uFFFD'), false);
    }
    const unfolded = parts.map((p, idx) => (idx === 0 ? p : p.slice(1))).join('');
    assert.equal(unfolded, line);
  });

  it('validates names, emails, URLs, phones, and calendar birthdays', () => {
    assert.equal(isValidHttpUrl('https://northline.studio'), true);
    assert.equal(isValidHttpUrl('javascript:alert(1)'), false);
    assert.equal(isValidHttpUrl('northline.studio'), false);
    assert.equal(isValidPhone('+1 (415) 555-0194'), true);
    assert.equal(isValidPhone('12'), false);
    assert.equal(isValidPhone('abc-def'), false);
    assert.equal(normalizeTelUri('+1 (415) 555-0194'), 'tel:+1415555-0194');
    assert.equal(isValidBirthday('2024-02-29'), true);
    assert.equal(isValidBirthday('2025-02-29'), false);
    assert.equal(isValidBirthday('1990-13-01'), false);

    const bad = evaluateVCard({
      ...DEFAULT_VCARD_INPUT,
      firstName: '',
      lastName: '',
      displayName: '',
      emailWork: 'not-an-email',
      emailPersonal: 'bad@',
      website: 'ftp://northline.studio',
      phoneMobile: '1',
      phoneWork: 'xyz',
      phoneHome: '00',
      birthday: '2025-02-29',
    });
    assert.equal(bad.valid, false);
    assert.equal(bad.matrix, null);
    assert.ok(bad.errors.includes('empty-name'));
    assert.ok(bad.errors.includes('invalid-email-work'));
    assert.ok(bad.errors.includes('invalid-email-personal'));
    assert.ok(bad.errors.includes('invalid-url'));
    assert.ok(bad.errors.includes('invalid-phone-mobile'));
    assert.ok(bad.errors.includes('invalid-phone-work'));
    assert.ok(bad.errors.includes('invalid-phone-home'));
    assert.ok(bad.errors.includes('invalid-birthday'));
  });

  it('flags payload-too-long and suggests lower ECC when available', () => {
    const dense = evaluateVCard({
      ...DEFAULT_VCARD_INPUT,
      ecc: 'H',
      note: 'Schedule a product architecture review session anytime.',
    });
    assert.equal(dense.valid, false);
    assert.ok(dense.errors.includes('payload-too-long'));
    assert.ok(dense.suggestedEcc !== null);

    assert.equal(suggestLowerEcc(250, 'H')?.ecc, 'Q');
    assert.equal(suggestLowerEcc(600, 'H'), null);
  });

  it('renders clean XML-escaped SVGs for all 5 templates and standalone QR', () => {
    const ev = evaluateVCard(DEFAULT_VCARD_INPUT);
    assert.ok(ev.matrix);

    for (const tpl of CARD_TEMPLATE_IDS) {
      const svg = buildContactCardSvg({
        matrix: ev.matrix,
        input: DEFAULT_VCARD_INPUT,
        design: { ...DEFAULT_CARD_DESIGN, template: tpl, roundedModules: tpl !== 'obsidian' },
        labels: SAMPLE_LABELS,
      });
      assert.ok(svg.includes('<svg '));
      assert.ok(svg.includes('role="img"'));
      assert.equal(svg.includes('<title>'), false);
      assert.equal(svg.includes('<image '), false);
      assert.equal(/\sdir=/.test(svg), false);
      assert.equal(svg.includes('fontVariantNumeric='), false);
      assert.ok(svg.includes('Maya Lin'));
    }

    const qrRounded = buildStandaloneQrSvg(ev.matrix, DEFAULT_CARD_DESIGN, 'QR', 1024);
    assert.ok(qrRounded.includes('viewBox="0 0 81 81"'));
    assert.equal(qrRounded.includes('shape-rendering="crispEdges"'), false);

    const qrSquare = buildStandaloneQrSvg(
      ev.matrix,
      { ...DEFAULT_CARD_DESIGN, roundedModules: false },
      'QR',
      1024,
    );
    assert.ok(qrSquare.includes('shape-rendering="crispEdges"'));
    assert.equal(qrSquare.includes('<title>'), false);
  });

  it('toggles visible card info lines and sanitizes filenames', () => {
    const hidden = collectCardInfoLines(DEFAULT_VCARD_INPUT, {
      ...DEFAULT_CARD_DESIGN,
      showPhone: false,
      showEmail: false,
      showWebsite: false,
      showLocation: false,
    });
    assert.equal(hidden.length, 0);
    assert.equal(sanitizeFilenameSegment('Nguyễn Minh Anh!'), 'nguyen-minh-anh');
    assert.equal(sanitizeFilenameSegment('   '), 'contact');
  });

  it('keeps EN and VI locale ui key sets 1:1 with zero empty strings or TODOs', () => {
    const en = JSON.parse(
      readFileSync(new URL('../src/apps/vcard-qr-code-generator/locales/en.json', import.meta.url), 'utf8'),
    );
    const vi = JSON.parse(
      readFileSync(new URL('../src/apps/vcard-qr-code-generator/locales/vi.json', import.meta.url), 'utf8'),
    );
    const enKeys = Object.keys(en.ui).sort();
    const viKeys = Object.keys(vi.ui).sort();
    assert.deepEqual(enKeys, viKeys);
    for (const key of enKeys) {
      assert.ok(en.ui[key].trim().length > 0, `Empty en.ui.${key}`);
      assert.ok(vi.ui[key].trim().length > 0, `Empty vi.ui.${key}`);
      assert.equal(/TODO/i.test(en.ui[key]), false);
      assert.equal(/TODO/i.test(vi.ui[key]), false);
    }
    assert.equal(JSON.stringify(en).includes('example.com'), false);
    assert.equal(JSON.stringify(vi).includes('example.com'), false);
    assert.equal(en.steps.length, 3);
    assert.equal(vi.steps.length, 3);
    assert.ok(en.faqs.length >= 2 && vi.faqs.length >= 2);
  });
});
