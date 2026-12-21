import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_URL,
  ECC_LEVELS,
  MAX_VERSION,
  MIN_VERSION,
  REMAINDER_BITS,
  ALIGNMENT_PATTERNS,
  analyzeContrast,
  buildEmailPayload,
  buildQrSvgMarkup,
  buildQrSvgParts,
  buildSmsPayload,
  buildTextPayload,
  buildUrlPayload,
  buildVCardPayload,
  buildWifiPayload,
  computeFormatBits,
  computeLogoCutout,
  computePenaltyScore,
  computeVersionBits,
  countAvailableDataSlots,
  encodeQr,
  encodeUtf8Bytes,
  escapeWifiField,
  getVersionStats,
  gfMul,
  normalizeHexColor,
  rsComputeEc,
  rsGeneratorPoly,
  selectVersion,
  shouldInvertMask,
} from '../src/apps/qr-code-generator-svg-png/qr.ts';

describe('ISO/IEC 18004 geometry & capacity tables (Versions 1–15)', () => {
  it('matches exact available data codewords and remainder bits for every version 1–15', () => {
    for (let v = MIN_VERSION; v <= MAX_VERSION; v++) {
      const available = countAvailableDataSlots(v);
      assert.equal(
        available.remainderBits,
        REMAINDER_BITS[v],
        `v${v} remainder bits mismatch`,
      );
      for (const ecc of ECC_LEVELS) {
        const stats = getVersionStats(v, ecc);
        assert.equal(
          available.codewords,
          stats.totalCodewords,
          `v${v}-${ecc} total codewords mismatch (slots=${available.slots})`,
        );
      }
    }
  });

  it('produces exact module counts (21×21 for v1, 57×57 for v10, 77×77 for v15)', () => {
    assert.equal(getVersionStats(1, 'M').size, 21);
    assert.equal(getVersionStats(2, 'M').size, 25);
    assert.equal(getVersionStats(10, 'M').size, 57);
    assert.equal(getVersionStats(15, 'M').size, 77);
  });

  it('selects expected minimum versions for byte payload boundaries', () => {
    // Version 1 byte capacities: L=17, M=14, Q=11, H=7
    assert.equal(selectVersion(17, 'L'), 1);
    assert.equal(selectVersion(18, 'L'), 2);
    assert.equal(selectVersion(14, 'M'), 1);
    assert.equal(selectVersion(15, 'M'), 2);
    assert.equal(selectVersion(11, 'Q'), 1);
    assert.equal(selectVersion(12, 'Q'), 2);
    assert.equal(selectVersion(7, 'H'), 1);
    assert.equal(selectVersion(8, 'H'), 2);
    // Overflow beyond v15 returns null
    assert.equal(selectVersion(900, 'L'), null);
  });
});

describe('GF(256) Reed-Solomon & BCH format/version bits', () => {
  it('computes textbook GF(256) multiplication with primitive poly 0x11D', () => {
    assert.equal(gfMul(0, 123), 0);
    assert.equal(gfMul(1, 219), 219);
    assert.equal(gfMul(2, 128), 0x1d); // 256 ^ 0x11D = 0x1D
    assert.equal(gfMul(0x57, 0x83), 0x31); // QR GF(256) uses 0x11D (not AES 0x11B)
  });

  it('matches known ISO/IEC 18004 Reed-Solomon example for "HELLO WORLD" / 1-M', () => {
    // Generator poly of degree 2 has coefficients [1, 3, 2] (x + 1)(x + 2) = x^2 + 3x + 2
    const g2 = rsGeneratorPoly(2);
    assert.deepEqual(Array.from(g2), [1, 3, 2]);

    // Standard ISO/IEC 18004 Annex I / Thonky worked vector for 1-M (16 data, 10 EC)
    const data1M = new Uint8Array([
      32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17,
    ]);
    const ec1M = rsComputeEc(data1M, 10);
    assert.deepEqual(Array.from(ec1M), [
      196, 35, 39, 119, 235, 215, 231, 226, 93, 23,
    ]);
  });

  it('computes exact BCH(15,5) format bits and BCH(18,6) version bits', () => {
    // M (00), mask 0 (000) -> 0x5412
    assert.equal(computeFormatBits('M', 0), 0x5412);
    // L (01), mask 0 (000) -> 0x77C4
    assert.equal(computeFormatBits('L', 0), 0x77c4);
    // H (10), mask 3 (011) -> 0x19D0 (ISO/IEC 18004 Table C.1)
    assert.equal(computeFormatBits('H', 3), 0x19d0);
    // H (10), mask 0 (000) -> 0x1689 (ISO/IEC 18004 Table C.1)
    assert.equal(computeFormatBits('H', 0), 0x1689);
    // Q (11), mask 0 (000) -> 0x355F (ISO/IEC 18004 Table C.1)
    assert.equal(computeFormatBits('Q', 0), 0x355f);
    // Version 7 -> 0x07C94
    assert.equal(computeVersionBits(7), 0x07c94);
    // Version 10 -> 0x0A4D3
    assert.equal(computeVersionBits(10), 0x0a4d3);
    // Version < 7 -> 0
    assert.equal(computeVersionBits(6), 0);
  });
});

describe('QR matrix structural patterns (finder, timing, dark module, alignment, version)', () => {
  it('places valid finder patterns, separators, timing patterns, and dark module', () => {
    const res = encodeQr(DEFAULT_URL, 'M');
    assert.equal(res.ok, true);
    if (!res.ok) return;
    const { modules, size, version, remainderBits, mask, maskPenalties } = res.matrix;

    // Worked check: verify mask chosen is minimum penalty across all 8 masks
    assert.equal(maskPenalties.length, 8);
    assert.equal(res.matrix.penalty, Math.min(...maskPenalties));
    assert.ok(mask >= 0 && mask <= 7);
    assert.equal(remainderBits, REMAINDER_BITS[version]);

    // Verify all 3 finder patterns (7x7 outer ring + 3x3 dark core)
    const origins: [number, number][] = [
      [0, 0],
      [0, size - 7],
      [size - 7, 0],
    ];
    for (const [top, left] of origins) {
      for (let dr = 0; dr < 7; dr++) {
        for (let dc = 0; dc < 7; dc++) {
          const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
          const inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
          const expected = onBorder || inCore;
          assert.equal(
            modules[top + dr][left + dc],
            expected,
            `Finder mismatch at (${top + dr}, ${left + dc})`,
          );
        }
      }
    }

    // Separators around top-left finder must be light
    for (let i = 0; i <= 7; i++) {
      assert.equal(modules[7][i], false);
      assert.equal(modules[i][7], false);
    }

    // Timing patterns alternating along row 6 and col 6
    for (let i = 8; i < size - 8; i++) {
      assert.equal(modules[6][i], i % 2 === 0);
      assert.equal(modules[i][6], i % 2 === 0);
    }

    // Fixed dark module at (size - 8, 8)
    assert.equal(modules[size - 8][8], true);
  });

  it('places alignment patterns and version info blocks correctly for Version 7+', () => {
    // 140 bytes at ECC L forces Version 7 (v6-L cap 134, v7-L cap 154)
    const payload = 'A'.repeat(140);
    const res = encodeQr(payload, 'L');
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.matrix.version, 7);
    assert.equal(res.matrix.size, 45);

    const { modules, size } = res.matrix;
    const coords = ALIGNMENT_PATTERNS[7];
    // Check non-corner alignment centers: (6,22), (22,6), (22,22), (22,38), (38,22), (38,38)
    for (let i = 0; i < coords.length; i++) {
      for (let j = 0; j < coords.length; j++) {
        const corner =
          (i === 0 && j === 0) ||
          (i === 0 && j === coords.length - 1) ||
          (i === coords.length - 1 && j === 0);
        if (corner) continue;
        const cr = coords[i];
        const cc = coords[j];
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const expected = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
            assert.equal(
              modules[cr + dr][cc + dc],
              expected,
              `Alignment mismatch at (${cr + dr}, ${cc + dc})`,
            );
          }
        }
      }
    }

    // Verify BCH version bits match in both bottom-left and top-right blocks
    const expectedBits = computeVersionBits(7);
    for (let i = 0; i < 18; i++) {
      const bit = ((expectedBits >>> i) & 1) === 1;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      assert.equal(modules[a][b], bit);
      assert.equal(modules[b][a], bit);
    }
  });

  it('encodes multi-byte UTF-8 text accurately (Vietnamese diacritics)', () => {
    const sample = 'Xin chào Việt Nam — RunLumi QR!';
    const bytes = encodeUtf8Bytes(sample);
    assert.ok(bytes.length > sample.length);
    const res = encodeQr(sample, 'M');
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.matrix.byteLength, bytes.length);
  });

  it('returns exact format info bits mirrored in both copies', () => {
    const res = encodeQr('RunLumi', 'H');
    assert.equal(res.ok, true);
    if (!res.ok) return;
    const { modules, size, ecc, mask } = res.matrix;
    const expected = computeFormatBits(ecc, mask);

    const copy1: [number, number][] = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
    ];
    for (let i = 0; i < 15; i++) {
      const bit = ((expected >>> (14 - i)) & 1) === 1;
      assert.equal(modules[copy1[i][0]][copy1[i][1]], bit, `Format copy1 bit ${i}`);
      const r2 = i < 7 ? size - 1 - i : 8;
      const c2 = i < 7 ? 8 : size - 15 + i;
      assert.equal(modules[r2][c2], bit, `Format copy2 bit ${i}`);
    }
  });

  it('rejects empty and oversized payloads cleanly', () => {
    const empty = encodeQr('', 'M');
    assert.equal(empty.ok, false);
    if (!empty.ok) assert.equal(empty.error, 'empty-payload');

    const huge = encodeQr('X'.repeat(600), 'H');
    assert.equal(huge.ok, false);
    if (!huge.ok) {
      assert.equal(huge.error, 'payload-too-long');
      assert.equal(huge.byteLength, 600);
      assert.equal(huge.maxBytes, 220);
    }
  });
});

describe('Payload builders & escaping', () => {
  it('validates URLs and rejects unsafe schemes', () => {
    assert.deepEqual(buildUrlPayload(DEFAULT_URL), {
      ok: true,
      payload: DEFAULT_URL,
    });
    assert.deepEqual(buildUrlPayload('javascript:alert(1)'), {
      ok: false,
      error: 'invalid-url-scheme',
    });
    assert.deepEqual(buildUrlPayload('not a url'), {
      ok: false,
      error: 'invalid-url',
    });
  });

  it('validates Plain Text payloads', () => {
    assert.deepEqual(buildTextPayload('   '), {
      ok: false,
      error: 'empty-payload',
    });
    assert.deepEqual(buildTextPayload('Hello QR'), {
      ok: true,
      payload: 'Hello QR',
    });
  });

  it('builds escaped Wi-Fi strings per ZXing convention', () => {
    assert.equal(escapeWifiField('My;Home:Net\\1,"x"'), 'My\\;Home\\:Net\\\\1\\,\\"x\\"');
    const res = buildWifiPayload({
      ssid: 'Cafe;Guest',
      password: 'p@ss:word\\1',
      auth: 'WPA',
      hidden: true,
    });
    assert.deepEqual(res, {
      ok: true,
      payload: 'WIFI:T:WPA;S:Cafe\\;Guest;P:p@ss\\:word\\\\1;H:true;;',
    });
    const open = buildWifiPayload({
      ssid: 'OpenLobby',
      password: '',
      auth: 'nopass',
      hidden: false,
    });
    assert.deepEqual(open, {
      ok: true,
      payload: 'WIFI:T:nopass;S:OpenLobby;;',
    });
    assert.deepEqual(
      buildWifiPayload({ ssid: '', password: '123', auth: 'WPA', hidden: false }),
      { ok: false, error: 'empty-wifi-ssid' },
    );
  });

  it('builds Email, SMS, and vCard 3.0 payloads accurately', () => {
    const email = buildEmailPayload({
      to: 'hello@runlumi.app',
      subject: 'Hello World',
      body: 'Line 1\nLine 2',
    });
    assert.equal(email.ok, true);
    if (email.ok) {
      assert.equal(
        email.payload,
        'mailto:hello@runlumi.app?subject=Hello%20World&body=Line%201%0ALine%202',
      );
    }
    assert.deepEqual(buildEmailPayload({ to: 'bad', subject: '', body: '' }), {
      ok: false,
      error: 'invalid-email',
    });

    const sms = buildSmsPayload({ phone: '+84 912-345-678', message: 'Hi there!' });
    assert.deepEqual(sms, {
      ok: true,
      payload: 'sms:+84912345678?body=Hi%20there!',
    });
    assert.deepEqual(buildSmsPayload({ phone: 'abc', message: '' }), {
      ok: false,
      error: 'invalid-phone',
    });

    const vcard = buildVCardPayload({
      firstName: 'Minh',
      lastName: 'Nguyen',
      org: 'RunLumi, Labs',
      phone: '+84912345678',
      email: 'minh@runlumi.app',
      url: 'https://runlumi.app/webapps/',
    });
    assert.equal(vcard.ok, true);
    if (vcard.ok) {
      assert.ok(vcard.payload.startsWith('BEGIN:VCARD\nVERSION:3.0\n'));
      assert.ok(vcard.payload.includes('N:Nguyen;Minh;;;'));
      assert.ok(vcard.payload.includes('FN:Minh Nguyen'));
      assert.ok(vcard.payload.includes('ORG:RunLumi\\, Labs'));
      assert.ok(vcard.payload.endsWith('END:VCARD'));
    }
  });
});

describe('WCAG contrast, styling, logo cutout & SVG output', () => {
  it('detects excellent, low, and inverted color contrast accurately', () => {
    const blackOnWhite = analyzeContrast('#000000', '#FFFFFF');
    assert.equal(blackOnWhite.status, 'excellent');
    assert.equal(blackOnWhite.inverted, false);
    assert.ok(Math.abs(blackOnWhite.ratio - 21) < 0.01);

    const low = analyzeContrast('#9CA3AF', '#FFFFFF');
    assert.equal(low.status, 'low');
    assert.ok(low.ratio < 4.5);

    const inverted = analyzeContrast('#FFFFFF', '#111827');
    assert.equal(inverted.status, 'inverted');
    assert.equal(inverted.inverted, true);

    assert.equal(normalizeHexColor('#abc'), '#AABBCC');
    assert.equal(normalizeHexColor('nope'), null);
  });

  it('produces valid SVG with module styles, eye styles, transparent bg, and logo cutout', () => {
    const res = encodeQr(DEFAULT_URL, 'H');
    assert.equal(res.ok, true);
    if (!res.ok) return;
    const matrix = res.matrix;

    const cutout = computeLogoCutout(matrix, 0.2);
    assert.equal(cutout.spanMods % 2, 1);
    assert.ok(cutout.occludedRatio > 0 && cutout.occludedRatio < 0.15);

    const svg = buildQrSvgMarkup(
      matrix,
      {
        moduleStyle: 'dots',
        eyeStyle: 'circle',
        foreground: '#0F172A',
        background: '#FFFFFF',
        transparentBg: true,
        quietZone: 4,
        logoDataUrl: 'data:image/png;base64,AAAA',
      },
      1024,
    );
    assert.ok(svg.includes('viewBox="0 0 '));
    assert.ok(svg.includes('width="1024" height="1024"'));
    assert.ok(svg.includes('fill-rule="evenodd"'));
    assert.ok(svg.includes('<image href="data:image/png;base64,AAAA"'));
    assert.ok(!svg.includes('<rect width="')); // transparent background omits full bg rect

    const parts = buildQrSvgParts(matrix, {
      moduleStyle: 'rounded',
      eyeStyle: 'rounded',
      foreground: '#111827',
      background: '#FFFFFF',
      transparentBg: false,
      quietZone: 4,
    });
    assert.equal(parts.finderPaths.length, 3);
    assert.equal(parts.cutout, null);
  });

  it('verifies penalty & mask helper functions', () => {
    assert.equal(shouldInvertMask(0, 0, 0), true);
    assert.equal(shouldInvertMask(0, 0, 1), false);
    assert.equal(shouldInvertMask(1, 2, 5), true);
    assert.equal(shouldInvertMask(2, 1, 6), true);

    const uniform = Array.from({ length: 21 }, () => Array<boolean>(21).fill(false));
    assert.ok(computePenaltyScore(uniform) > 0);
  });
});
