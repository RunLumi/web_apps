import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  buildHistoryText,
  classifyGs1Region,
  computeGs1CheckDigit,
  createScanEntry,
  csvEscape,
  dedupeAndAppendScan,
  DEMO_SCAN_PRESETS,
  exportHistoryCsv,
  exportHistoryJson,
  MAX_IMAGE_BYTES,
  MAX_PAYLOAD_LENGTH,
  normalizeBarcodeFormat,
  parseBarcodePayload,
  parseGeoUri,
  parseHttpUrl,
  parseMailto,
  parseSmsUri,
  parseTelUri,
  parseVCard,
  parseVEvent,
  parseWifiUri,
  unescapeWifiField,
  validateGtin,
  validateImageFile,
} from '../src/apps/qr-barcode-scanner/barcodeParse.ts';

describe('qr-barcode-scanner pure logic', () => {
  it('verifies worked example EAN-13 9780306406157 check digit math', () => {
    const res = parseBarcodePayload('9780306406157', 'ean_13');
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.parsed.kind, 'gs1_gtin');
    if (res.parsed.kind !== 'gs1_gtin') return;
    assert.equal(res.parsed.standard, 'EAN-13');
    assert.equal(res.parsed.weightedSum, 93);
    assert.equal(res.parsed.expectedCheckDigit, 7);
    assert.equal(res.parsed.actualCheckDigit, 7);
    assert.equal(res.parsed.valid, true);
    assert.equal(res.parsed.prefix, '978');
    assert.equal(res.parsed.regionCode, 'isbn');
    assert.equal(res.parsed.breakdown.length, 12);
    assert.deepEqual(res.flags, []);
  });

  it('verifies worked example Wi-Fi URI backslash unescaping', () => {
    const raw = 'WIFI:T:WPA;S:Studio_Cafe\\;North;P:WarmBrew\\:2026!;H:false;;';
    const parsed = parseWifiUri(raw);
    assert.ok(parsed);
    assert.equal(parsed.auth, 'WPA');
    assert.equal(parsed.ssid, 'Studio_Cafe;North');
    assert.equal(parsed.password, 'WarmBrew:2026!');
    assert.equal(parsed.hidden, false);
  });

  it('handles escaped backslashes before Wi-Fi delimiters', () => {
    assert.equal(unescapeWifiField('a\\\\b\\;c\\:d\\,e\\"f'), 'a\\b;c:d,e"f');
    const wifi = parseWifiUri('WIFI:T:nopass;S:Open\\\\Cafe;H:true;;');
    assert.ok(wifi);
    assert.equal(wifi.ssid, 'Open\\Cafe');
    assert.equal(wifi.auth, 'nopass');
    assert.equal(wifi.hidden, true);

    const full = parseBarcodePayload('WIFI:T:nopass;S:OpenCafe;;');
    assert.equal(full.ok, true);
    if (!full.ok) return;
    assert.ok(full.flags.includes('open_wifi'));
  });

  it('parses HTTP/HTTPS URLs and flags objective anomalies without modifying payload', () => {
    const okUrl = parseHttpUrl('https://runlumi.app/webapps/?ref=poster&utm=qr#top');
    assert.ok(okUrl);
    assert.equal(okUrl.isHttps, true);
    assert.equal(okUrl.host, 'runlumi.app');
    assert.equal(okUrl.pathname, '/webapps/');
    assert.equal(okUrl.hash, '#top');
    assert.deepEqual(okUrl.params, [
      { key: 'ref', value: 'poster' },
      { key: 'utm', value: 'qr' },
    ]);

    const risky = parseBarcodePayload('http://alice:secret@192.168.1.25:8080/login');
    assert.equal(risky.ok, true);
    if (!risky.ok) return;
    assert.ok(risky.flags.includes('insecure_http'));
    assert.ok(risky.flags.includes('user_info_in_url'));
    assert.ok(risky.flags.includes('ip_host_url'));
    assert.ok(risky.flags.includes('non_standard_port'));

    const puny = parseBarcodePayload('https://xn--bcher-kva.test/item');
    assert.equal(puny.ok, true);
    if (!puny.ok) return;
    assert.ok(puny.flags.includes('punycode_host'));
  });

  it('parses vCard including folded lines and N fallback', () => {
    const card = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      'N:Nguyen;Linh',
      'ORG:RunLumi Labs',
      'TITLE:QA Lead',
      'TEL;TYPE=CELL:+84987654321',
      'EMAIL:linh@runlumi.test',
      'URL:https://runlumi.app',
      'ADR;TYPE=WORK:;;123 Le Loi;Hanoi;;100000;Vietnam',
      'NOTE:First line',
      ' continued line\\, end',
      'END:VCARD',
    ].join('\r\n');
    const parsed = parseVCard(card);
    assert.ok(parsed);
    assert.equal(parsed.version, '3.0');
    assert.equal(parsed.fullName, 'Linh Nguyen');
    assert.equal(parsed.org, 'RunLumi Labs');
    assert.equal(parsed.title, 'QA Lead');
    assert.deepEqual(parsed.phones, ['+84987654321']);
    assert.deepEqual(parsed.emails, ['linh@runlumi.test']);
    assert.deepEqual(parsed.urls, ['https://runlumi.app']);
    assert.equal(parsed.address, '123 Le Loi, Hanoi, 100000, Vietnam');
    assert.equal(parsed.note, 'First linecontinued line, end');
  });

  it('parses calendar VEVENT wrapped inside VCALENDAR', () => {
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'BEGIN:VEVENT',
      'UID:evt-493@runlumi.test',
      'SUMMARY:Barcode Workshop',
      'DTSTART:20260515T090000Z',
      'DTEND:20260515T110000Z',
      'LOCATION:Room 4B\\, Lab',
      'ORGANIZER:mailto:host@runlumi.test',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\n');
    const ev = parseVEvent(ics);
    assert.ok(ev);
    assert.equal(ev.summary, 'Barcode Workshop');
    assert.equal(ev.start, '2026-05-15 09:00:00 UTC');
    assert.equal(ev.end, '2026-05-15 11:00:00 UTC');
    assert.equal(ev.location, 'Room 4B, Lab');
    assert.equal(ev.organizer, 'host@runlumi.test');
    assert.equal(ev.uid, 'evt-493@runlumi.test');
  });

  it('parses mailto, sms, smsto, tel, and geo URIs', () => {
    const email = parseMailto(
      'mailto:a@runlumi.test,b@runlumi.test?subject=Hi%20there&body=Body%20text&cc=c@runlumi.test',
    );
    assert.ok(email);
    assert.deepEqual(email.to, ['a@runlumi.test', 'b@runlumi.test']);
    assert.deepEqual(email.cc, ['c@runlumi.test']);
    assert.equal(email.subject, 'Hi there');
    assert.equal(email.body, 'Body text');

    const sms1 = parseSmsUri('sms:+84901234567?body=Hello%20QR');
    assert.ok(sms1);
    assert.deepEqual(sms1.recipients, ['+84901234567']);
    assert.equal(sms1.body, 'Hello QR');

    const sms2 = parseSmsUri('smsto:+84901234567:Quick reply');
    assert.ok(sms2);
    assert.deepEqual(sms2.recipients, ['+84901234567']);
    assert.equal(sms2.body, 'Quick reply');

    const tel = parseTelUri('tel:+1-555-0199');
    assert.ok(tel);
    assert.equal(tel.number, '+1-555-0199');

    const geo = parseGeoUri('geo:21.028511,105.804817,12.5?q=Hanoi');
    assert.ok(geo);
    assert.equal(geo.latitude, 21.028511);
    assert.equal(geo.longitude, 105.804817);
    assert.equal(geo.altitude, 12.5);
    assert.equal(geo.query, 'Hanoi');

    assert.equal(parseGeoUri('geo:999,10'), null);
  });

  it('validates EAN-8, UPC-A, EAN-13, UPC equivalence, GS1 regions, and bad check digits', () => {
    assert.equal(computeGs1CheckDigit('978030640615'), 7);
    assert.equal(computeGs1CheckDigit('03600029145'), 2); // UPC-A 036000291452
    assert.equal(computeGs1CheckDigit('9638507'), 4); // EAN-8 96385074
    assert.throws(() => computeGs1CheckDigit('123A'));

    const ean13Zero = validateGtin('0036000291452');
    assert.ok(ean13Zero);
    assert.equal(ean13Zero.valid, true);
    assert.equal(ean13Zero.upcEquivalent, '036000291452');
    assert.equal(ean13Zero.regionCode, 'us_ca');

    const ean8 = validateGtin('96385074');
    assert.ok(ean8);
    assert.equal(ean8.standard, 'EAN-8');
    assert.equal(ean8.valid, true);

    const invalid = parseBarcodePayload('9780306406150');
    assert.equal(invalid.ok, true);
    if (!invalid.ok) return;
    assert.equal(invalid.format, 'ean_13');
    assert.equal(invalid.inferredFormat, true);
    assert.equal(invalid.parsed.kind, 'gs1_gtin');
    if (invalid.parsed.kind === 'gs1_gtin') {
      assert.equal(invalid.parsed.valid, false);
      assert.equal(invalid.parsed.expectedCheckDigit, 7);
      assert.equal(invalid.parsed.actualCheckDigit, 0);
    }
    assert.ok(invalid.flags.includes('invalid_check_digit'));

    assert.equal(classifyGs1Region('893'), 'vn');
    assert.equal(classifyGs1Region('490'), 'jp');
    assert.equal(classifyGs1Region('400'), 'de');
    assert.equal(classifyGs1Region('690'), 'cn');
  });

  it('rejects empty and oversized payloads and flags control characters', () => {
    const empty = parseBarcodePayload('   \n\t  ');
    assert.deepEqual(empty, { ok: false, error: 'empty-payload' });

    const tooLong = parseBarcodePayload('A'.repeat(MAX_PAYLOAD_LENGTH + 1));
    assert.deepEqual(tooLong, { ok: false, error: 'payload-too-long' });

    const ctrl = parseBarcodePayload('HELLO\u0007WORLD');
    assert.equal(ctrl.ok, true);
    if (!ctrl.ok) return;
    assert.ok(ctrl.flags.includes('control_chars'));
  });

  it('validates image files and normalizes barcode formats', () => {
    assert.deepEqual(validateImageFile({ type: 'image/png', size: 1024, name: 'qr.png' }), {
      ok: true,
    });
    assert.deepEqual(validateImageFile({ type: '', size: 500, name: 'scan.WEBP' }), {
      ok: true,
    });
    assert.deepEqual(validateImageFile({ type: 'image/png', size: 0, name: 'empty.png' }), {
      ok: false,
      error: 'empty-file',
    });
    assert.deepEqual(
      validateImageFile({ type: 'image/svg+xml', size: 100, name: 'bad.svg' }),
      { ok: false, error: 'unsupported-image' },
    );
    assert.deepEqual(
      validateImageFile({ type: 'image/jpeg', size: MAX_IMAGE_BYTES + 1, name: 'huge.jpg' }),
      { ok: false, error: 'image-too-large' },
    );
    assert.equal(normalizeBarcodeFormat('QR-CODE'), 'qr_code');
    assert.equal(normalizeBarcodeFormat('auto'), null);
    assert.equal(normalizeBarcodeFormat('not_a_format'), null);
  });

  it('deduplicates, caps history, and exports valid CSV/JSON/text', () => {
    const p1 = parseBarcodePayload('9780306406157', 'ean_13');
    const p2 = parseBarcodePayload('WIFI:T:WPA;S:Cafe,1;P:"secret";;', 'qr_code');
    assert.equal(p1.ok && p2.ok, true);
    if (!p1.ok || !p2.ok) return;

    const e1 = createScanEntry(p1, 'demo', 'id-1', 1700000000000);
    const e1Dup = createScanEntry(p1, 'manual', 'id-2', 1700000001000);
    const e2 = createScanEntry(p2, 'image', 'id-3', 1700000002000);

    const step1 = dedupeAndAppendScan([], e1, true, 2);
    assert.equal(step1.duplicate, false);
    assert.equal(step1.items.length, 1);

    const stepDup = dedupeAndAppendScan(step1.items, e1Dup, true, 2);
    assert.equal(stepDup.duplicate, true);
    assert.equal(stepDup.items.length, 1);

    const stepAllowDup = dedupeAndAppendScan(step1.items, e1Dup, false, 2);
    assert.equal(stepAllowDup.duplicate, false);
    assert.equal(stepAllowDup.items.length, 2);

    const stepCap = dedupeAndAppendScan(stepAllowDup.items, e2, true, 2);
    assert.equal(stepCap.items.length, 2);
    assert.equal(stepCap.items[0].id, 'id-3');

    assert.equal(csvEscape('a,b"c'), '"a,b""c"');
    const csv = exportHistoryCsv(stepCap.items);
    assert.ok(csv.startsWith('timestamp,source,format,kind,check_digit,flags,summary,raw\n'));
    assert.ok(csv.includes('9780306406157'));

    const json = JSON.parse(exportHistoryJson(stepCap.items, '2026-01-01T00:00:00.000Z'));
    assert.equal(json.count, 2);
    assert.equal(json.exportedAt, '2026-01-01T00:00:00.000Z');
    assert.equal(json.scans[0].source, 'image');

    const txt = buildHistoryText(stepCap.items);
    assert.ok(txt.includes('(ean_13 / gs1_gtin) 9780306406157'));
  });

  it('parses every demo scan preset cleanly', () => {
    assert.ok(DEMO_SCAN_PRESETS.length >= 6);
    for (const preset of DEMO_SCAN_PRESETS) {
      const res = parseBarcodePayload(preset.raw, preset.format);
      assert.equal(res.ok, true, `demo preset ${preset.id} should parse cleanly`);
    }
  });

  it('maintains strict EN/VI locale parity and clean content', () => {
    const enPath = path.resolve('src/apps/qr-barcode-scanner/locales/en.json');
    const viPath = path.resolve('src/apps/qr-barcode-scanner/locales/vi.json');
    const en = JSON.parse(fs.readFileSync(enPath, 'utf8'));
    const vi = JSON.parse(fs.readFileSync(viPath, 'utf8'));

    const enKeys = Object.keys(en.ui).sort();
    const viKeys = Object.keys(vi.ui).sort();
    assert.deepEqual(enKeys, viKeys);

    for (const [label, pack] of [
      ['en', en],
      ['vi', vi],
    ] as const) {
      const raw = JSON.stringify(pack);
      assert.equal(/TODO|noindex|example\.com/i.test(raw), false, `${label} contains forbidden text`);
      for (const [k, v] of Object.entries(pack.ui)) {
        assert.equal(typeof v, 'string', `${label}.ui.${k} must be string`);
        assert.ok((v as string).trim().length > 0, `${label}.ui.${k} must not be empty`);
      }
      assert.equal(pack.steps.length, 3);
      assert.ok(pack.faqs.length >= 2);
      assert.ok(pack.example.length > 40);
    }
  });
});
