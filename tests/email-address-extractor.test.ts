import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  classifyEmail,
  DEFAULT_OPTIONS,
  extractEmails,
  formatEmails,
  isDisposableDomain,
  isRoleLocalPart,
  MAX_INPUT_LENGTH,
  parseDomainFilter,
  SAMPLE_TEXT,
  type ExtractOptions,
} from '../src/apps/email-address-extractor/extractor.ts';

function withOpts(overrides: Partial<ExtractOptions>): ExtractOptions {
  return { ...DEFAULT_OPTIONS, ...overrides };
}

describe('email-address-extractor', () => {
  it('matches the worked example numbers on SAMPLE_TEXT with default options', () => {
    const res = extractEmails(SAMPLE_TEXT, DEFAULT_OPTIONS);
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.stats.totalFound, 10);
    assert.equal(res.stats.uniqueEmails, 7);
    assert.equal(res.stats.duplicatesRemoved, 3);
    assert.equal(res.stats.uniqueDomains, 4);
    assert.equal(res.stats.roleCount, 3);
    assert.equal(res.stats.disposableCount, 0);
    assert.equal(res.stats.obfuscatedDecoded, 1);
    assert.equal(res.stats.excludedCount, 0);

    const emails: string[] = res.emails.map((e) => e.email);
    assert.deepEqual(emails, [
      'ada@example.com',
      'sales@example.com',
      'grace.hopper@acme.org',
      'noreply@acme.org',
      'linus@devteam.io',
      'maya.chen@devteam.io',
      'info@example.org',
    ]);

    assert.deepEqual(res.domains, [
      { domain: 'example.com', uniqueCount: 2, totalOccurrences: 4 },
      { domain: 'acme.org', uniqueCount: 2, totalOccurrences: 3 },
      { domain: 'devteam.io', uniqueCount: 2, totalOccurrences: 2 },
      { domain: 'example.org', uniqueCount: 1, totalOccurrences: 1 },
    ]);
  });

  it('excludes role-based addresses cleanly on SAMPLE_TEXT', () => {
    const res = extractEmails(SAMPLE_TEXT, withOpts({ excludeRole: true }));
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.stats.uniqueEmails, 4);
    assert.equal(res.stats.totalFound, 6);
    assert.equal(res.stats.duplicatesRemoved, 2);
    assert.equal(res.stats.uniqueDomains, 3);
    assert.equal(res.stats.excludedCount, 4);

    assert.deepEqual(
      res.emails.map((e) => e.email),
      ['ada@example.com', 'grace.hopper@acme.org', 'linus@devteam.io', 'maya.chen@devteam.io'],
    );
  });

  it('keeps duplicates when dedupe is disabled', () => {
    const res = extractEmails(SAMPLE_TEXT, withOpts({ dedupe: false }));
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.emails.length, 10);
    assert.equal(res.stats.totalFound, 10);
    assert.equal(res.stats.uniqueEmails, 7);
    assert.equal(res.stats.duplicatesRemoved, 0);
  });

  it('supports case-sensitive local part deduplication while always lowercasing domain', () => {
    const input = 'Ada@Example.COM, ada@example.com, ADA@example.org, Ada@example.com';
    const res = extractEmails(
      input,
      withOpts({ caseSensitiveLocal: true, lowercase: false, dedupe: true }),
    );
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.stats.totalFound, 4);
    assert.equal(res.stats.uniqueEmails, 3);
    assert.equal(res.stats.duplicatesRemoved, 1);
    assert.deepEqual(
      res.emails.map((e) => ({ email: e.email, count: e.occurrences })),
      [
        { email: 'Ada@example.com', count: 2 },
        { email: 'ada@example.com', count: 1 },
        { email: 'ADA@example.org', count: 1 },
      ],
    );
  });

  it('decodes obfuscated patterns when enabled and skips them when disabled', () => {
    const input = [
      'a [at] example [dot] com',
      'b(at)mail(dot)example(dot)org',
      'c {at} sub {dot} test.io',
      'd @ spaced.dev',
      'meet at desk dot com',
      'plain@valid.org',
    ].join('\n');

    const decoded = extractEmails(input, withOpts({ decodeObfuscated: true }));
    if (!decoded.ok) assert.fail(decoded.error);
    assert.deepEqual(
      decoded.emails.map((e) => e.email),
      ['a@example.com', 'b@mail.example.org', 'c@sub.test.io', 'd@spaced.dev', 'plain@valid.org'],
    );
    assert.equal(decoded.stats.obfuscatedDecoded, 4);

    const strict = extractEmails(input, withOpts({ decodeObfuscated: false }));
    if (!strict.ok) assert.fail(strict.error);
    assert.deepEqual(
      strict.emails.map((e) => e.email),
      ['plain@valid.org'],
    );
    assert.equal(strict.stats.obfuscatedDecoded, 0);
  });

  it('filters by includeDomains and excludeDomains including subdomains', () => {
    const input = 'a@acme.org, b@mail.acme.org, c@example.com, d@spam.acme.org, e@other.net';
    const res = extractEmails(
      input,
      withOpts({ includeDomains: '@acme.org, example.com', excludeDomains: 'spam.acme.org' }),
    );
    if (!res.ok) assert.fail(res.error);

    assert.deepEqual(
      res.emails.map((e) => e.email),
      ['a@acme.org', 'b@mail.acme.org', 'c@example.com'],
    );
    assert.equal(res.stats.excludedCount, 2);
  });

  it('classifies role-based and disposable emails accurately and supports excluding disposable', () => {
    assert.equal(isRoleLocalPart('noreply'), true);
    assert.equal(isRoleLocalPart('support+billing'), true);
    assert.equal(isRoleLocalPart('mailer-daemon'), true);
    assert.equal(isRoleLocalPart('alice'), false);

    assert.equal(isDisposableDomain('mailinator.com'), true);
    assert.equal(isDisposableDomain('sub.yopmail.com'), true);
    assert.equal(isDisposableDomain('example.com'), false);

    assert.equal(classifyEmail('admin', 'mailinator.com'), 'disposable');
    assert.equal(classifyEmail('postmaster', 'example.com'), 'role');
    assert.equal(classifyEmail('grace', 'example.com'), 'standard');

    const input = 'alice@example.com, temp@mailinator.com, info@example.com, throw@sub.yopmail.com';
    const res = extractEmails(input, withOpts({ excludeDisposable: true }));
    if (!res.ok) assert.fail(res.error);
    assert.deepEqual(
      res.emails.map((e) => e.email),
      ['alice@example.com', 'info@example.com'],
    );
    assert.equal(res.stats.excludedCount, 2);
  });

  it('rejects malformed addresses and static asset filenames', () => {
    const input = [
      'logo@2x.png',
      'icon@3x.webp',
      'hero@1x.jpg',
      'bad..local@example.com',
      '.leading@example.com',
      'trailing.@example.com',
      'user@localhost',
      'user@-bad.com',
      'user@bad-.com',
      'user@domain.c',
      'good.user+tag@sub.example.co.uk',
    ].join('\n');

    const res = extractEmails(input, DEFAULT_OPTIONS);
    if (!res.ok) assert.fail(res.error);

    assert.deepEqual(
      res.emails.map((e) => e.email),
      ['good.user+tag@sub.example.co.uk'],
    );
  });

  it('sorts emails by original order, alpha, and domain then local part', () => {
    const input = 'zoe@b.com, amy@c.com, bob@a.com, ada@b.com';

    const alpha = extractEmails(input, withOpts({ sortOrder: 'alpha' }));
    if (!alpha.ok) assert.fail(alpha.error);
    assert.deepEqual(
      alpha.emails.map((e) => e.email),
      ['ada@b.com', 'amy@c.com', 'bob@a.com', 'zoe@b.com'],
    );

    const byDomain = extractEmails(input, withOpts({ sortOrder: 'domain' }));
    if (!byDomain.ok) assert.fail(byDomain.error);
    assert.deepEqual(
      byDomain.emails.map((e) => e.email),
      ['bob@a.com', 'ada@b.com', 'zoe@b.com', 'amy@c.com'],
    );
  });

  it('formats output in lines, comma, semicolon, JSON, and RFC-4180 CSV', () => {
    const input = 'Ada@Example.com, sales@example.com, Ada@Example.com, temp@yopmail.com';
    const res = extractEmails(input, DEFAULT_OPTIONS);
    if (!res.ok) assert.fail(res.error);

    assert.equal(
      formatEmails(res.emails, 'lines'),
      'ada@example.com\nsales@example.com\ntemp@yopmail.com',
    );
    assert.equal(
      formatEmails(res.emails, 'comma'),
      'ada@example.com, sales@example.com, temp@yopmail.com',
    );
    assert.equal(
      formatEmails(res.emails, 'semicolon'),
      'ada@example.com; sales@example.com; temp@yopmail.com',
    );
    assert.deepEqual(JSON.parse(formatEmails(res.emails, 'json')), [
      'ada@example.com',
      'sales@example.com',
      'temp@yopmail.com',
    ]);
    assert.equal(
      formatEmails(res.emails, 'csv'),
      [
        'Email,Local Part,Domain,Occurrences,Type',
        'ada@example.com,ada,example.com,2,standard',
        'sales@example.com,sales,example.com,1,role',
        'temp@yopmail.com,temp,yopmail.com,1,disposable',
      ].join('\r\n'),
    );
    assert.equal(formatEmails([], 'csv'), '');
  });

  it('handles empty input and enforces MAX_INPUT_LENGTH', () => {
    const empty = extractEmails('   \n\t  ', DEFAULT_OPTIONS);
    if (!empty.ok) assert.fail(empty.error);
    assert.equal(empty.stats.totalFound, 0);
    assert.equal(empty.emails.length, 0);
    assert.equal(empty.domains.length, 0);

    const tooBig = extractEmails('a'.repeat(MAX_INPUT_LENGTH + 1), DEFAULT_OPTIONS);
    assert.equal(tooBig.ok, false);
    if (!tooBig.ok) {
      assert.equal(tooBig.error, 'INPUT_TOO_LARGE');
    }
  });

  it('parses domain filter strings flexibly', () => {
    assert.deepEqual(parseDomainFilter(' @Example.com, *.acme.org; example.com\nfoo.bar. '), [
      'example.com',
      'acme.org',
      'foo.bar',
    ]);
    assert.deepEqual(parseDomainFilter('  , ;  '), []);
  });
});
