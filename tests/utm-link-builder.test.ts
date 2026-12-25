import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  buildUtmUrl,
  CHANNEL_PRESETS,
  createBulkRow,
  createPresetRows,
  DEFAULT_INPUT,
  DEFAULT_OPTIONS,
  errorField,
  escapeCsvField,
  exportBulkCsv,
  getPreset,
  MAX_BULK_ROWS,
  MAX_LABEL_LENGTH,
  MAX_PARAM_LENGTH,
  MAX_URL_LENGTH,
  normalizeUtmValue,
} from '../src/apps/utm-link-builder/utm.ts';

describe('utm-link-builder pure logic', () => {
  it('builds the default sample URL accurately', () => {
    const res = buildUtmUrl(DEFAULT_INPUT, DEFAULT_OPTIONS);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(
      res.url,
      'https://runlumi.app/webapps?utm_source=newsletter&utm_medium=email&utm_campaign=spring_launch',
    );
    assert.equal(res.preservedQueryCount, 0);
    assert.equal(res.overwrittenUtmCount, 0);
    assert.deepEqual(res.warnings, []);
  });

  it('matches the worked example with preserved query params and #hash fragment', () => {
    const res = buildUtmUrl(
      {
        baseUrl: 'https://example.com/pricing?plan=pro#faq',
        source: 'Newsletter',
        medium: 'Email',
        campaign: 'Spring Launch',
        content: 'Hero CTA',
      },
      { lowercase: true, replaceSpacesWith: '-' },
    );
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(
      res.url,
      'https://example.com/pricing?plan=pro&utm_source=newsletter&utm_medium=email&utm_campaign=spring-launch&utm_content=hero-cta#faq',
    );
    assert.equal(res.preservedQueryCount, 1);
    assert.equal(res.hash, '#faq');
    assert.ok(res.warnings.includes('HAS_HASH_FRAGMENT'));
  });

  it('supports all 6 GA4 UTM parameters', () => {
    const res = buildUtmUrl(
      {
        baseUrl: 'https://example.com/offer',
        source: 'google',
        medium: 'cpc',
        campaign: 'q2_sale',
        id: 'cmp_42',
        term: 'csv tool',
        content: 'headline_a',
      },
      { lowercase: true, replaceSpacesWith: '_' },
    );
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const parsed = new URL(res.url);
    assert.equal(parsed.searchParams.get('utm_source'), 'google');
    assert.equal(parsed.searchParams.get('utm_medium'), 'cpc');
    assert.equal(parsed.searchParams.get('utm_campaign'), 'q2_sale');
    assert.equal(parsed.searchParams.get('utm_id'), 'cmp_42');
    assert.equal(parsed.searchParams.get('utm_term'), 'csv_tool');
    assert.equal(parsed.searchParams.get('utm_content'), 'headline_a');
  });

  it('replaces spaces with hyphen, underscore, or literal plus without mangling non-UTM params', () => {
    const plusRes = buildUtmUrl(
      {
        baseUrl: 'https://example.com/search?q=c%2B%2B',
        source: 'paid search',
        medium: 'cpc',
        campaign: 'spring   sale',
      },
      { lowercase: true, replaceSpacesWith: '+' },
    );
    assert.equal(plusRes.ok, true);
    if (!plusRes.ok) return;

    assert.equal(
      plusRes.url,
      'https://example.com/search?q=c%2B%2B&utm_source=paid+search&utm_medium=cpc&utm_campaign=spring+sale',
    );
    assert.equal(plusRes.params.utm_source, 'paid+search');
    assert.equal(plusRes.params.utm_campaign, 'spring+sale');
  });

  it('preserves uppercase and emits MIXED_CASE_DISABLED warning when lowercase is false', () => {
    assert.equal(
      normalizeUtmValue('  Spring   Launch ', {
        lowercase: false,
        replaceSpacesWith: '_',
      }),
      'Spring_Launch',
    );

    const res = buildUtmUrl(
      {
        baseUrl: 'https://example.com/',
        source: 'Email',
        medium: 'Newsletter',
        campaign: 'Launch2026',
      },
      { lowercase: false, replaceSpacesWith: '-' },
    );
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.params.utm_source, 'Email');
    assert.ok(res.warnings.includes('MIXED_CASE_DISABLED'));
  });

  it('overwrites existing case-variant UTM parameters cleanly', () => {
    const res = buildUtmUrl(
      {
        baseUrl:
          'https://example.com/page?ref=nav&UTM_SOURCE=OldSource&utm_medium=old#section',
        source: 'new_source',
        medium: 'email',
        campaign: 'refresh',
      },
      DEFAULT_OPTIONS,
    );
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.overwrittenUtmCount, 2);
    assert.equal(res.preservedQueryCount, 1);
    assert.ok(res.warnings.includes('REPLACED_EXISTING_UTM'));
    assert.equal(
      res.url,
      'https://example.com/page?ref=nav&utm_medium=email&utm_source=new_source&utm_campaign=refresh#section',
    );
  });

  it('rejects dangerous protocols and malformed URLs', () => {
    const blocked = [
      'javascript:alert(1)',
      'JAVASCRIPT:void(0)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      'ftp://example.com/file',
      'file:///etc/passwd',
    ];
    for (const url of blocked) {
      const res = buildUtmUrl({ ...DEFAULT_INPUT, baseUrl: url });
      assert.equal(res.ok, false, `Expected ${url} to fail`);
      if (!res.ok) {
        assert.equal(res.error, 'INVALID_PROTOCOL', `Wrong error for ${url}`);
      }
    }

    const malformed = [
      'example.com/no-scheme',
      '/relative/path',
      'https://',
      'http://exa mple.com',
      'https://example.com/\u0000bad',
    ];
    for (const url of malformed) {
      const res = buildUtmUrl({ ...DEFAULT_INPUT, baseUrl: url });
      assert.equal(res.ok, false, `Expected ${url} to fail`);
      if (!res.ok) {
        assert.equal(res.error, 'INVALID_URL', `Wrong error for ${url}`);
      }
    }

    const emptyRes = buildUtmUrl({ ...DEFAULT_INPUT, baseUrl: '   ' });
    assert.equal(emptyRes.ok, false);
    if (!emptyRes.ok) assert.equal(emptyRes.error, 'EMPTY_URL');
  });

  it('enforces required fields and length bounds', () => {
    const noSource = buildUtmUrl({ ...DEFAULT_INPUT, source: '   ' });
    assert.equal(noSource.ok, false);
    if (!noSource.ok) assert.equal(noSource.error, 'MISSING_SOURCE');

    const noMedium = buildUtmUrl({ ...DEFAULT_INPUT, medium: '' });
    assert.equal(noMedium.ok, false);
    if (!noMedium.ok) assert.equal(noMedium.error, 'MISSING_MEDIUM');

    const noCampaign = buildUtmUrl({ ...DEFAULT_INPUT, campaign: '\t' });
    assert.equal(noCampaign.ok, false);
    if (!noCampaign.ok) assert.equal(noCampaign.error, 'MISSING_CAMPAIGN');

    const longUrl = `https://example.com/${'a'.repeat(MAX_URL_LENGTH)}`;
    const urlTooLong = buildUtmUrl({ ...DEFAULT_INPUT, baseUrl: longUrl });
    assert.equal(urlTooLong.ok, false);
    if (!urlTooLong.ok) assert.equal(urlTooLong.error, 'URL_TOO_LONG');

    const longParam = 'x'.repeat(MAX_PARAM_LENGTH + 1);
    const paramTooLong = buildUtmUrl({ ...DEFAULT_INPUT, campaign: longParam });
    assert.equal(paramTooLong.ok, false);
    if (!paramTooLong.ok) assert.equal(paramTooLong.error, 'PARAM_TOO_LONG');
  });

  it('escapes and exports RFC-4180 CSV properly', () => {
    assert.equal(escapeCsvField('plain'), 'plain');
    assert.equal(escapeCsvField('a, b'), '"a, b"');
    assert.equal(escapeCsvField('say "hi"'), '"say ""hi"""');
    assert.equal(escapeCsvField('line1\nline2'), '"line1\nline2"');

    const r1 = createBulkRow(
      'r1',
      'Header, "Hero" CTA',
      {
        baseUrl: 'https://example.com/landing?ref=1#top',
        source: 'newsletter',
        medium: 'email',
        campaign: 'spring_launch',
        id: 'cmp_1',
        term: '',
        content: 'hero_a',
      },
      DEFAULT_OPTIONS,
      0,
    );
    assert.equal(r1.ok, true);
    if (!r1.ok) return;

    const csv = exportBulkCsv([r1.row]);
    const lines = csv.split('\r\n');
    assert.equal(lines.length, 2);
    assert.equal(
      lines[0],
      'Label,Base URL,Source,Medium,Campaign,ID,Term,Content,Tagged URL',
    );
    assert.equal(
      lines[1],
      '"Header, ""Hero"" CTA",https://example.com/landing?ref=1#top,newsletter,email,spring_launch,cmp_1,,hero_a,https://example.com/landing?ref=1&utm_source=newsletter&utm_medium=email&utm_campaign=spring_launch&utm_id=cmp_1&utm_content=hero_a#top',
    );
  });

  it('enforces bulk row limit', () => {
    const res = createBulkRow('r-limit', 'Too many', DEFAULT_INPUT, DEFAULT_OPTIONS, MAX_BULK_ROWS);
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.error, 'TOO_MANY_ROWS');
  });

  it('provides all 5 valid channel presets', () => {
    assert.equal(CHANNEL_PRESETS.length, 5);
    const ids = CHANNEL_PRESETS.map((p) => p.id);
    assert.deepEqual(ids, [
      'newsletter',
      'paid-search',
      'social-post',
      'affiliate',
      'qr-print',
    ]);

    for (const preset of CHANNEL_PRESETS) {
      const fetched = getPreset(preset.id);
      assert.equal(fetched.id, preset.id);
      const res = buildUtmUrl(
        {
          baseUrl: 'https://runlumi.app/webapps',
          source: preset.source,
          medium: preset.medium,
          campaign: preset.campaign,
          id: preset.idValue,
          term: preset.term,
          content: preset.content,
        },
        DEFAULT_OPTIONS,
      );
      assert.equal(res.ok, true, `Preset ${preset.id} should produce a valid URL`);
    }
  });

  it('keeps non-UTM query segments byte for byte', () => {
    const res = buildUtmUrl({
      ...DEFAULT_INPUT,
      baseUrl: 'https://example.com/p?q=a%20b&flag&next=/x:y&UTM_Source=old&utm_source=older#top',
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(
      res.url,
      'https://example.com/p?q=a%20b&flag&next=/x:y&utm_source=newsletter&utm_medium=email&utm_campaign=spring_launch#top',
    );
    assert.equal(res.preservedQueryCount, 3);
    assert.equal(res.overwrittenUtmCount, 1);
  });

  it('warns about non-ASCII capitals when lowercase is off', () => {
    const res = buildUtmUrl(
      { ...DEFAULT_INPUT, campaign: 'Ưu_đãi' },
      { lowercase: false, replaceSpacesWith: '-' },
    );
    assert.equal(res.ok, true);
    if (res.ok) assert.ok(res.warnings.includes('MIXED_CASE_DISABLED'));
  });

  it('builds preset rows only for the destination the user gave', () => {
    let id = 0;
    const build = (url: string, existing = 0) =>
      createPresetRows(
        url,
        DEFAULT_OPTIONS,
        existing,
        () => `r${++id}`,
        (preset) => preset,
      );

    const ok = build('https://example.com/');
    assert.equal(ok.error, null);
    assert.equal(ok.rows.length, CHANNEL_PRESETS.length);
    assert.ok(ok.rows.every((row) => row.taggedUrl.startsWith('https://example.com/?utm_source=')));

    assert.deepEqual(build('   '), { rows: [], error: 'EMPTY_URL' });
    assert.deepEqual(build('not a url'), { rows: [], error: 'INVALID_URL' });

    const nearlyFull = build('https://example.com/', MAX_BULK_ROWS - 2);
    assert.equal(nearlyFull.rows.length, 2);
    assert.equal(nearlyFull.error, 'TOO_MANY_ROWS');
  });

  it('keeps a segment that starts with "?" instead of treating it as a UTM key', () => {
    const res = buildUtmUrl({ ...DEFAULT_INPUT, baseUrl: 'https://example.com/?x=1&?utm_source=2' });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(
      res.url,
      'https://example.com/?x=1&?utm_source=2&utm_source=newsletter&utm_medium=email&utm_campaign=spring_launch',
    );
  });
});

describe('utm-link-builder edge cases', () => {
  it('does not split a surrogate pair when truncating a bulk row label', () => {
    const res = createBulkRow('r-emoji', `${'a'.repeat(MAX_LABEL_LENGTH - 1)}😀`, DEFAULT_INPUT);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.row.label, 'a'.repeat(MAX_LABEL_LENGTH - 1));
  });

  it('names the input that an error belongs to, so it can be marked invalid', () => {
    for (const code of ['EMPTY_URL', 'URL_TOO_LONG', 'INVALID_PROTOCOL', 'INVALID_URL'] as const) {
      assert.equal(errorField(code), 'baseUrl', code);
    }
    assert.equal(errorField('MISSING_SOURCE'), 'source');
    assert.equal(errorField('MISSING_MEDIUM'), 'medium');
    assert.equal(errorField('MISSING_CAMPAIGN'), 'campaign');
    assert.equal(errorField('PARAM_TOO_LONG'), null);
    assert.equal(errorField('TOO_MANY_ROWS'), null);

    const app = readFileSync(new URL('../src/apps/utm-link-builder/App.tsx', import.meta.url), 'utf8');
    for (const field of ['baseUrl', 'source', 'medium', 'campaign']) {
      assert.ok(app.includes(`{...invalidProps('${field}')}`), `${field} input is not linked`);
    }
    assert.match(app, /<p id=\{errorId\} role="alert">/);
  });
});
