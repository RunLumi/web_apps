import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeFormatBits,
  computePenaltyScore,
  computeVersionBits,
  countAvailableDataSlots,
  encodeQr,
  getMaxByteCapacity,
  getVersionStats,
  gfMul,
  rsComputeEc,
  rsGeneratorPoly,
  selectVersion,
} from '../src/apps/wifi-qr-card-maker/qr.ts';
import {
  buildCardSvg,
  buildQrModulesPath,
  buildSheetSvg,
  buildWifiPayload,
  CARD_TEMPLATE_IDS,
  DEFAULT_WIFI_INPUT,
  escapeWifiField,
  evaluatePasswordStrength,
  evaluateWifiCard,
  isValidHexColor,
  isValidWepKey,
  sanitizeFilenameSegment,
  TEMPLATE_PALETTES,
  wrapSvgText,
  xmlEscape,
  type CardLabels,
  type WifiCardDesign,
} from '../src/apps/wifi-qr-card-maker/wifiCard.ts';

const SAMPLE_LABELS: CardLabels = {
  networkLabel: 'Network',
  passwordLabel: 'Password',
  openLabel: 'No password needed',
  hiddenBadge: 'HIDDEN',
  foldHereLabel: 'FOLD HERE',
  cutHereLabel: 'CUT ALONG DASHED LINE',
  scanToJoinAria: 'Printable Wi-Fi QR code card for HarborRoasters-Guest',
};

const BASE_DESIGN: WifiCardDesign = {
  template: 'minimal',
  layout: 'single',
  heading: 'Free Guest Wi-Fi',
  venue: 'Harbor Roasters',
  footer: 'Point your camera at the QR code to join automatically.',
  accentColor: '#111827',
  showPassword: true,
  showSsid: true,
  roundedModules: true,
  showCutGuides: true,
};

describe('QR Code ISO/IEC 18004 engine (qr.ts)', () => {
  it('computes GF(256) multiplication and generator polynomials accurately', () => {
    assert.equal(gfMul(0, 123), 0);
    assert.equal(gfMul(1, 0x57), 0x57);
    assert.equal(gfMul(0x53, 0xca), gfMul(0xca, 0x53));

    // Generator poly for 7 EC codewords has degree 7 (length 8) and leading coeff 1
    const gen7 = rsGeneratorPoly(7);
    assert.equal(gen7.length, 8);
    assert.equal(gen7[0], 1);

    // Known ISO/IEC 18004 Annex A / Thonky Version 1-M vector: "HELLO WORLD" (alnum) or simple data block
    const v1mData = new Uint8Array([
      32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17,
    ]);
    const ec = rsComputeEc(v1mData, 10);
    assert.deepEqual(Array.from(ec), [196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
  });

  it('computes exact ISO/IEC 18004 BCH format and version info bits', () => {
    // ISO/IEC 18004 Annex C: L + mask 0 = 0x77C4, M + mask 0 = 0x5412, Q + mask 0 = 0x355F, H + mask 0 = 0x1689
    assert.equal(computeFormatBits('L', 0), 0x77c4);
    assert.equal(computeFormatBits('M', 0), 0x5412);
    assert.equal(computeFormatBits('Q', 0), 0x355f);
    assert.equal(computeFormatBits('H', 0), 0x1689);

    // ISO/IEC 18004 Annex D: Version 7 = 0x07C94, Version 10 = 0x0A4D3
    assert.equal(computeVersionBits(6), 0);
    assert.equal(computeVersionBits(7), 0x07c94);
    assert.equal(computeVersionBits(10), 0x0a4d3);
  });

  it('matches exact available data codewords & remainder bits for versions 1 through 10', () => {
    for (let v = 1; v <= 10; v++) {
      const slotInfo = countAvailableDataSlots(v);
      const statsM = getVersionStats(v, 'M');
      assert.equal(slotInfo.codewords, statsM.totalCodewords, `v${v} codeword mismatch`);
      assert.ok(slotInfo.remainderBits === 0 || slotInfo.remainderBits === 7);
    }
    assert.equal(getMaxByteCapacity('L'), 271);
    assert.equal(getMaxByteCapacity('M'), 213);
    assert.equal(getMaxByteCapacity('Q'), 151);
    assert.equal(getMaxByteCapacity('H'), 119);
  });

  it('selects minimal version and rejects oversized payloads cleanly', () => {
    assert.equal(selectVersion(14, 'M'), 1);
    assert.equal(selectVersion(15, 'M'), 2);
    assert.equal(selectVersion(42, 'M'), 3);
    assert.equal(selectVersion(43, 'M'), 4);
    assert.equal(selectVersion(214, 'M'), null);

    const empty = encodeQr('', 'M');
    assert.equal(empty.ok, false);
    if (!empty.ok) assert.equal(empty.error, 'empty-payload');

    const tooLong = encodeQr('A'.repeat(220), 'M');
    assert.equal(tooLong.ok, false);
    if (!tooLong.ok) {
      assert.equal(tooLong.error, 'payload-too-long');
      assert.equal(tooLong.byteLength, 220);
      assert.equal(tooLong.maxBytes, 213);
    }
  });

  it('places finder patterns, dark module, and picks optimal mask penalty', () => {
    const res = encodeQr('WIFI:T:WPA;S:Guest;P:12345678;;', 'M');
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const m = res.matrix;
    assert.equal(m.size, 17 + 4 * m.version);
    // Dark module at (size - 8, 8)
    assert.equal(m.modules[m.size - 8][8], true);
    // Top-left finder corners and center
    assert.equal(m.modules[0][0], true);
    assert.equal(m.modules[3][3], true);
    assert.equal(m.modules[1][1], false);
    // Optimal mask penalty equals minimum across all 8 masks
    assert.equal(m.maskPenalties.length, 8);
    assert.equal(m.penalty, Math.min(...m.maskPenalties));
    assert.equal(m.penalty, computePenaltyScore(m.modules));
  });

  it('encodes multibyte UTF-8 Vietnamese text without truncation', () => {
    const text = 'WIFI:T:WPA;S:Cà Phê Sáng;P:SàiGòn@2026;;';
    const expectedBytes = new TextEncoder().encode(text).length;
    const res = encodeQr(text, 'Q');
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.matrix.byteLength, expectedBytes);
    assert.ok(res.matrix.version >= 3);
  });
});

describe('Wi-Fi URI builder & escaping (wifiCard.ts)', () => {
  it('escapes backslash, semicolon, comma, colon, and double quote in order', () => {
    assert.equal(escapeWifiField('a\\b;c,d:e"f'), 'a\\\\b\\;c\\,d\\:e\\"f');
    assert.equal(escapeWifiField('PlainText123'), 'PlainText123');
  });

  it('builds standards-compliant WPA, WEP, nopass, and hidden URIs', () => {
    assert.equal(
      buildWifiPayload({ ssid: 'Office', password: 'secret', auth: 'WPA', hidden: false }),
      'WIFI:T:WPA;S:Office;P:secret;;',
    );
    assert.equal(
      buildWifiPayload({ ssid: 'Lobby', password: 'abcde', auth: 'WEP', hidden: true }),
      'WIFI:T:WEP;S:Lobby;P:abcde;H:true;;',
    );
    assert.equal(
      buildWifiPayload({ ssid: 'PublicFree', password: 'ignored', auth: 'nopass', hidden: false }),
      'WIFI:T:nopass;S:PublicFree;;',
    );
    assert.equal(
      buildWifiPayload({ ssid: 'HiddenNet', password: '', auth: 'nopass', hidden: true }),
      'WIFI:T:nopass;S:HiddenNet;H:true;;',
    );
  });

  it('matches the exact worked example published in locales/en.json and vi.json', () => {
    const result = evaluateWifiCard({
      ssid: 'Cafe;Luna',
      password: 'latte:2026\\a',
      auth: 'WPA',
      hidden: false,
      ecc: 'M',
    });

    assert.equal(result.valid, true);
    assert.equal(result.payload, 'WIFI:T:WPA;S:Cafe\\;Luna;P:latte\\:2026\\\\a;;');
    assert.equal(result.byteLength, 42);
    assert.ok(result.matrix !== null);
    assert.equal(result.matrix.version, 3);
    assert.equal(result.matrix.size, 29);
    assert.equal(result.matrix.mask, 2);
    assert.equal(result.matrix.dataCodewords, 44);
    assert.equal(result.matrix.ecCodewords, 26);
    assert.equal(result.matrix.capacityBytes, 42);
  });

  it('reports blocking errors and non-blocking warnings properly', () => {
    const emptySsid = evaluateWifiCard({
      ssid: '   ',
      password: 'password123',
      auth: 'WPA',
      hidden: false,
      ecc: 'M',
    });
    assert.equal(emptySsid.valid, false);
    assert.ok(emptySsid.errors.includes('empty-ssid'));

    const emptyPwd = evaluateWifiCard({
      ssid: 'Guest',
      password: '',
      auth: 'WPA',
      hidden: false,
      ecc: 'M',
    });
    assert.equal(emptyPwd.valid, false);
    assert.ok(emptyPwd.errors.includes('empty-password'));

    const shortWpa = evaluateWifiCard({
      ssid: 'Guest',
      password: 'short',
      auth: 'WPA',
      hidden: false,
      ecc: 'M',
    });
    assert.equal(shortWpa.valid, true);
    assert.ok(shortWpa.warnings.includes('wpa-too-short'));

    const longSsidAndWpa = evaluateWifiCard({
      ssid: 'A'.repeat(35),
      password: 'B'.repeat(65),
      auth: 'WPA',
      hidden: true,
      ecc: 'M',
    });
    assert.equal(longSsidAndWpa.valid, true);
    assert.ok(longSsidAndWpa.warnings.includes('ssid-over-32-bytes'));
    assert.ok(longSsidAndWpa.warnings.includes('wpa-too-long'));
    assert.ok(longSsidAndWpa.warnings.includes('hidden-network-note'));

    const badWep = evaluateWifiCard({
      ssid: 'Legacy',
      password: '123',
      auth: 'WEP',
      hidden: false,
      ecc: 'M',
    });
    assert.equal(badWep.valid, true);
    assert.ok(badWep.warnings.includes('wep-invalid-length'));

    const openNet = evaluateWifiCard({
      ssid: 'ParkFree',
      password: '',
      auth: 'nopass',
      hidden: false,
      ecc: 'M',
    });
    assert.equal(openNet.valid, true);
    assert.ok(openNet.warnings.includes('open-network-warning'));

    const tooLongPayload = evaluateWifiCard({
      ssid: 'LongNetwork',
      password: 'X'.repeat(180),
      auth: 'WPA',
      hidden: false,
      ecc: 'H',
    });
    assert.equal(tooLongPayload.valid, false);
    assert.ok(tooLongPayload.errors.includes('payload-too-long'));
  });

  it('validates WEP keys, hex colors, filename slugs, and password strength', () => {
    assert.equal(isValidWepKey('12345'), true);
    assert.equal(isValidWepKey('1234567890123'), true);
    assert.equal(isValidWepKey('0123456789'), true);
    assert.equal(isValidWepKey('0123456789abcdef0123456789'), true);
    assert.equal(isValidWepKey('1234'), false);
    assert.equal(isValidWepKey('zzzzzzzzzz'), false);

    assert.equal(isValidHexColor('#0f766e'), true);
    assert.equal(isValidHexColor('#FFF'), false);
    assert.equal(sanitizeFilenameSegment('Cà Phê / Guest #1!'), 'ca-phe-guest-1');

    assert.equal(evaluatePasswordStrength('', 'nopass').level, 'open');
    assert.equal(evaluatePasswordStrength('1234567', 'WPA').level, 'weak');
    assert.equal(evaluatePasswordStrength('abcdefgh', 'WPA').level, 'fair');
    assert.equal(evaluatePasswordStrength('1234567890', 'WEP').level, 'weak');
    assert.equal(evaluatePasswordStrength('HarborCoffee!2026#', 'WPA').level, 'strong');
  });
});

describe('Vector SVG card & print-sheet generator (wifiCard.ts)', () => {
  it('escapes XML characters and wraps long lines cleanly', () => {
    assert.equal(xmlEscape('<a & "b">'), '&lt;a &amp; &quot;b&quot;&gt;');
    const wrapped = wrapSvgText('Welcome to our cozy harbor espresso lounge', 18, 2);
    assert.equal(wrapped.length, 2);
    assert.ok(wrapped[0].length <= 18);
  });

  it('keeps every word on the last allowed line and shortens it only when it does not fit', () => {
    assert.deepEqual(wrapSvgText('Hướng camera vào mã QR để tự động kết nối.', 36, 2), [
      'Hướng camera vào mã QR để tự động',
      'kết nối.',
    ]);
    // The second line is exactly at the limit, so nothing is cut.
    assert.deepEqual(wrapSvgText('aaaa bb cc', 5, 2), ['aaaa', 'bb cc']);
    assert.deepEqual(wrapSvgText('aaaa bbbb cc dd', 5, 2), ['aaaa', 'bbbb…']);
    assert.deepEqual(wrapSvgText('one two three', 7, 1), ['one tw…']);
    // A word longer than a line continues on the next one, without a mark if nothing is cut.
    assert.deepEqual(wrapSvgText('abcdefg', 6, 2), ['abcdef', 'g']);
    assert.deepEqual(wrapSvgText('abcdefghij kl', 6, 2), ['abcdef', 'ghij…']);
    assert.deepEqual(wrapSvgText('   ', 10, 2), []);
  });

  it('prints the whole Vietnamese footer in the compact layouts', () => {
    const { matrix } = evaluateWifiCard(DEFAULT_WIFI_INPUT);
    assert.ok(matrix);
    const footer = 'Hướng camera vào mã QR để tự động kết nối.';
    const variants = [
      { layout: 'half', template: 'minimal' },
      { layout: 'quad', template: 'minimal' },
      { layout: 'single', template: 'tent' },
    ] as const;
    for (const variant of variants) {
      const svg = buildSheetSvg({
        matrix,
        input: DEFAULT_WIFI_INPUT,
        design: { ...BASE_DESIGN, ...variant, footer },
        labels: SAMPLE_LABELS,
      });
      assert.match(svg, />kết nối\.</);
    }
  });

  it('leaves clear vertical separation for Vietnamese diacritics between venue, heading, and wrapped heading lines', () => {
    const evaluation = evaluateWifiCard(DEFAULT_WIFI_INPUT);
    assert.ok(evaluation.matrix !== null);
    const readY = (svg: string, text: string) => {
      const escaped = text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const m = svg.match(new RegExp(`<text[^>]*\\by="([0-9.]+)"[^>]*>${escaped}</text>`));
      assert.ok(m, `Expected text "${text}" in SVG`);
      return Number(m[1]);
    };

    const singleSvg = buildCardSvg({
      matrix: evaluation.matrix,
      input: DEFAULT_WIFI_INPUT,
      design: { ...BASE_DESIGN, venue: 'Cà Phê Mộc', heading: 'Wi-Fi Miễn Phí' },
      labels: SAMPLE_LABELS,
    });
    assert.ok(
      readY(singleSvg, 'Wi-Fi Miễn Phí') - readY(singleSvg, 'CÀ PHÊ MỘC') >= 38,
      'Single card needs >= 38px baseline gap between venue and Vietnamese heading',
    );

    const tentSvg = buildCardSvg({
      matrix: evaluation.matrix,
      input: DEFAULT_WIFI_INPUT,
      design: { ...BASE_DESIGN, template: 'tent', venue: 'Cà Phê Mộc', heading: 'Wi-Fi Miễn Phí' },
      labels: SAMPLE_LABELS,
    });
    assert.ok(
      readY(tentSvg, 'Wi-Fi Miễn Phí') - readY(tentSvg, 'CÀ PHÊ MỘC') >= 26,
      'Compact tent card needs >= 26px baseline gap between venue and Vietnamese heading',
    );

    const twoLineSvg = buildCardSvg({
      matrix: evaluation.matrix,
      input: DEFAULT_WIFI_INPUT,
      design: {
        ...BASE_DESIGN,
        venue: 'Cà Phê Mộc',
        heading: 'Kết Nối Wi-Fi Miễn Phí Dành Cho Khách',
      },
      labels: SAMPLE_LABELS,
    });
    const headingYs = [...twoLineSvg.matchAll(/<text[^>]*\by="([0-9.]+)"[^>]*font-size="28"[^>]*>/g)].map(
      (m) => Number(m[1]),
    );
    assert.equal(headingYs.length, 2);
    assert.ok(headingYs[1] - headingYs[0] >= 38, 'Wrapped heading lines need >= 38px spacing');
  });

  it('renders crisp standalone SVG for all 5 templates without embedded raster images', () => {
    const evaluation = evaluateWifiCard(DEFAULT_WIFI_INPUT);
    assert.ok(evaluation.matrix !== null);

    for (const template of CARD_TEMPLATE_IDS) {
      const design: WifiCardDesign = {
        ...BASE_DESIGN,
        template,
        accentColor: TEMPLATE_PALETTES[template].defaultAccent,
      };
      const svg = buildCardSvg({
        matrix: evaluation.matrix,
        input: DEFAULT_WIFI_INPUT,
        design,
        labels: SAMPLE_LABELS,
      });

      assert.ok(svg.startsWith('<svg '));
      assert.ok(svg.endsWith('</svg>'));
      assert.ok(svg.includes('role="img"'));
      assert.ok(svg.includes('aria-label="'));
      assert.ok(!svg.includes('<image '), 'Must not embed raster images inside SVG');
      assert.ok(!svg.includes('<script'), 'Must not contain script tags');

      if (template === 'tent') {
        assert.ok(svg.includes('rotate(180'), 'Tent card must mirror top half 180 degrees');
        assert.ok(svg.includes(SAMPLE_LABELS.foldHereLabel));
      }
      if (template === 'dark' || template === 'hotel') {
        assert.ok(svg.includes('fill="#ffffff"'), 'Dark templates must keep crisp white QR quiet zone');
      }
    }
  });

  it('supports rounded vs square QR module paths and 1x/2x/4x print sheets', () => {
    const evaluation = evaluateWifiCard(DEFAULT_WIFI_INPUT);
    assert.ok(evaluation.matrix !== null);

    const sqPath = buildQrModulesPath(evaluation.matrix, 0, 0, 4, false);
    const rdPath = buildQrModulesPath(evaluation.matrix, 0, 0, 4, true);
    assert.ok(sqPath.length > 0 && rdPath.length > 0);
    assert.ok(!sqPath.includes('a'), 'Square path should not contain arc commands');
    assert.ok(rdPath.includes('a'), 'Rounded path should use arc commands for data modules');

    const halfSheet = buildSheetSvg({
      matrix: evaluation.matrix,
      input: DEFAULT_WIFI_INPUT,
      design: { ...BASE_DESIGN, layout: 'half' },
      labels: SAMPLE_LABELS,
    });
    assert.ok(halfSheet.includes('viewBox="0 0 840 1188"'));
    assert.ok(halfSheet.includes('stroke-dasharray="8 6"'));

    const quadNoGuides = buildSheetSvg({
      matrix: evaluation.matrix,
      input: DEFAULT_WIFI_INPUT,
      design: { ...BASE_DESIGN, layout: 'quad', showCutGuides: false },
      labels: SAMPLE_LABELS,
    });
    assert.ok(quadNoGuides.includes('viewBox="0 0 840 1188"'));
    assert.ok(!quadNoGuides.includes('CUT ALONG DASHED LINE'));
  });
});
