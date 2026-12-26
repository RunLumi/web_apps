import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  DEFAULT_SAMPLE,
  MAX_INPUT_CHARS,
  MAX_RULES,
  escapeRegex,
  formatRules,
  generateRedirects,
  type GenerateOptions,
  type StatusCode,
} from '../src/apps/redirect-rule-generator/redirects.ts';

test('parses CSV, tab, space, and arrow syntaxes while ignoring blanks and comments', () => {
  const input = [
    '# Migration batch 1',
    '',
    '/old-csv,/new-csv',
    '/old-tab\t/new-tab',
    '/old-space /new-space',
    '/old-arrow -> /new-arrow',
    '/old-unicode → /new-unicode 302',
    '  # indented comment',
    '"/quoted,path","/target-path"',
  ].join('\n');

  const res = generateRedirects(input, { platform: 'cloudflare', defaultStatus: 301 });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.data.ruleCount, 6);
  assert.equal(res.data.issues.length, 0);
  assert.equal(res.data.fileName, '_redirects');
  assert.equal(
    res.data.output,
    [
      '/old-csv /new-csv 301',
      '/old-tab /new-tab 301',
      '/old-space /new-space 301',
      '/old-arrow /new-arrow 301',
      '/old-unicode /new-unicode 302',
      '/quoted,path /target-path 301',
    ].join('\n'),
  );
});

test('matches the worked example across Cloudflare, Netlify, Apache .htaccess, and Nginx', () => {
  const sample = '/old-blog -> /blog\n/about.html -> /about';

  const cf = generateRedirects(sample, { platform: 'cloudflare', defaultStatus: 301 });
  assert.equal(cf.ok, true);
  if (!cf.ok) return;
  assert.equal(cf.data.output, '/old-blog /blog 301\n/about.html /about 301');

  const netlify = generateRedirects(sample, {
    platform: 'netlify',
    defaultStatus: 301,
    netlifyForce: true,
  });
  assert.equal(netlify.ok, true);
  if (!netlify.ok) return;
  assert.equal(netlify.data.output, '/old-blog /blog 301!\n/about.html /about 301!');

  const htaccess = generateRedirects(sample, {
    platform: 'htaccess',
    defaultStatus: 301,
    preserveQuery: true,
  });
  assert.equal(htaccess.ok, true);
  if (!htaccess.ok) return;
  assert.equal(htaccess.data.fileName, '.htaccess');
  assert.equal(
    htaccess.data.output,
    [
      'RewriteEngine On',
      '',
      'RewriteRule ^old-blog$ /blog [R=301,L,QSA]',
      'RewriteRule ^about\\.html$ /about [R=301,L,QSA]',
    ].join('\n'),
  );

  const nginx = generateRedirects(sample, {
    platform: 'nginx',
    defaultStatus: 301,
    preserveQuery: true,
  });
  assert.equal(nginx.ok, true);
  if (!nginx.ok) return;
  assert.equal(nginx.data.fileName, 'redirects.conf');
  assert.equal(
    nginx.data.output,
    [
      'location = /old-blog { return 301 /blog$is_args$args; }',
      'location = /about.html { return 301 /about$is_args$args; }',
    ].join('\n'),
  );
});

test('DEFAULT_SAMPLE is clean with 4 active rules and zero issues', () => {
  const res = generateRedirects(DEFAULT_SAMPLE, { platform: 'cloudflare', defaultStatus: 301 });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.data.ruleCount, 4);
  assert.equal(res.data.issues.length, 0);
  assert.ok(res.data.output.includes('/old-blog /blog 301'));
  assert.ok(res.data.output.includes('/about.html /about 301'));
});

test('detects self-loops and multi-step redirect loops and omits them from active output', () => {
  const selfLoop = generateRedirects('/a -> /a', { platform: 'cloudflare', defaultStatus: 301 });
  assert.equal(selfLoop.ok, true);
  if (!selfLoop.ok) return;
  assert.equal(selfLoop.data.ruleCount, 0);
  assert.equal(selfLoop.data.errorCount, 1);
  assert.equal(selfLoop.data.issues[0].kind, 'loop');
  assert.deepEqual(selfLoop.data.issues[0].path, ['/a', '/a']);
  assert.ok(selfLoop.data.output.startsWith('# Skipped redirect loop'));

  const multiLoop = generateRedirects('/a -> /b\n/b -> /c\n/c -> /a', {
    platform: 'cloudflare',
    defaultStatus: 301,
  });
  assert.equal(multiLoop.ok, true);
  if (!multiLoop.ok) return;
  assert.equal(multiLoop.data.ruleCount, 0);
  assert.ok(multiLoop.data.issues.some((issue) => issue.kind === 'loop'));
  assert.ok(!multiLoop.data.issues.some((issue) => issue.kind === 'chain'));
});

test('detects redirect chains A -> B -> C', () => {
  const res = generateRedirects('/old-blog -> /blog\n/blog -> /news', {
    platform: 'cloudflare',
    defaultStatus: 301,
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.data.ruleCount, 2);
  assert.equal(res.data.warningCount, 1);
  const chainIssue = res.data.issues.find((i) => i.kind === 'chain');
  assert.ok(chainIssue);
  assert.deepEqual(chainIssue.path, ['/old-blog', '/blog', '/news']);
});

test('detects duplicate source paths and keeps only the first occurrence', () => {
  const res = generateRedirects('/dup -> /first\n/dup -> /second', {
    platform: 'nginx',
    defaultStatus: 301,
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.data.ruleCount, 1);
  assert.equal(res.data.warningCount, 1);
  assert.equal(res.data.issues[0].kind, 'duplicate');
  assert.equal(res.data.issues[0].line, 2);
  assert.ok(res.data.output.includes('/first'));
  assert.ok(!res.data.output.includes('/second'));
});

test('escapes regex metacharacters properly in Apache .htaccess and supports forceHttps and trailing slash', () => {
  assert.equal(escapeRegex('a.b+c?d(e)[f]{g}^h$i|j\\k'), 'a\\.b\\+c\\?d\\(e\\)\\[f\\]\\{g\\}\\^h\\$i\\|j\\\\k');

  const res = generateRedirects('/file.name+v1(old).html -> /new', {
    platform: 'htaccess',
    defaultStatus: 308,
    forceHttps: true,
    preserveQuery: false,
    wildcardTrailingSlash: true,
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.ok(res.data.output.includes('RewriteCond %{HTTPS} !=on'));
  assert.ok(res.data.output.includes('RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [R=301,L]'));
  assert.ok(res.data.output.includes('RewriteRule ^file\\.name\\+v1\\(old\\)\\.html/?$ /new [R=308,L]'));
});

test('handles Nginx wildcard trailing slash rewrites and preserves/drops query strings', () => {
  const withWildcard = generateRedirects('/old-blog -> /blog\n/temp -> /new 302\n/strict -> /dest 307', {
    platform: 'nginx',
    defaultStatus: 301,
    wildcardTrailingSlash: true,
    preserveQuery: true,
  });
  assert.equal(withWildcard.ok, true);
  if (!withWildcard.ok) return;

  assert.ok(withWildcard.data.output.includes('rewrite ^/old-blog/?$ /blog permanent;'));
  assert.ok(withWildcard.data.output.includes('rewrite ^/temp/?$ /new redirect;'));
  assert.ok(withWildcard.data.output.includes('location ~ ^/strict/?$ { return 307 /dest$is_args$args; }'));

  const dropQuery = generateRedirects('/old -> /new', {
    platform: 'nginx',
    defaultStatus: 301,
    wildcardTrailingSlash: true,
    preserveQuery: false,
  });
  assert.equal(dropQuery.ok, true);
  if (!dropQuery.ok) return;
  assert.equal(dropQuery.data.output, 'rewrite ^/old/?$ /new? permanent;');
});

test('supports 410 Gone across all platforms', () => {
  const input = '/removed-page\n/discontinued 410';

  const htaccess = generateRedirects(input, { platform: 'htaccess', defaultStatus: 410 });
  assert.equal(htaccess.ok, true);
  if (!htaccess.ok) return;
  assert.ok(htaccess.data.output.includes('RewriteRule ^removed-page$ - [G,L]'));
  assert.ok(htaccess.data.output.includes('RewriteRule ^discontinued$ - [G,L]'));

  const nginx = generateRedirects(input, { platform: 'nginx', defaultStatus: 410 });
  assert.equal(nginx.ok, true);
  if (!nginx.ok) return;
  assert.ok(nginx.data.output.includes('location = /removed-page { return 410; }'));
  assert.ok(nginx.data.output.includes('location = /discontinued { return 410; }'));

  const netlify = generateRedirects(input, {
    platform: 'netlify',
    defaultStatus: 410,
    netlifyForce: true,
  });
  assert.equal(netlify.ok, true);
  if (!netlify.ok) return;
  assert.ok(netlify.data.output.includes('/removed-page / 410!'));
  assert.ok(netlify.data.output.includes('/discontinued / 410!'));

  const cf = generateRedirects(input, { platform: 'cloudflare', defaultStatus: 410 });
  assert.equal(cf.ok, true);
  if (!cf.ok) return;
  assert.ok(cf.data.output.includes('# 410 Gone'));
  assert.ok(cf.data.output.includes('/removed-page'));
});

test('rejects unsafe protocols and protocol-relative open redirects', () => {
  const input = [
    '/xss1 -> javascript:alert(1)',
    '/xss2 -> data:text/html,<script>alert(1)</script>',
    '/xss3 -> vbscript:msgbox(1)',
    '/xss4 -> file:///etc/passwd',
    '/open -> //evil.example.com/phish',
    '/safe -> https://example.com/new-page',
  ].join('\n');

  const res = generateRedirects(input, { platform: 'cloudflare', defaultStatus: 301 });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.data.ruleCount, 1);
  assert.equal(res.data.output, '/safe https://example.com/new-page 301');
  assert.ok(!res.data.output.includes('javascript:'));
  assert.ok(!res.data.output.includes('data:'));
  assert.equal(res.data.issues.filter((i) => i.kind === 'unsafe-protocol').length, 4);
  assert.equal(res.data.issues.filter((i) => i.kind === 'invalid-destination').length, 1);
});

test('rejects newline injection, null bytes, invalid statuses, and oversized inputs', () => {
  const injected = formatRules(
    [{ line: 1, source: '/a\nRewriteRule ^ /evil [R=301]', destination: '/b', status: 301 }],
    { platform: 'htaccess', defaultStatus: 301 },
  );
  assert.equal(injected.ok, false);
  if (!injected.ok) {
    assert.equal(injected.error, 'newline-injection');
  }

  const nullRes = generateRedirects('/a\0 -> /b', { platform: 'cloudflare', defaultStatus: 301 });
  assert.equal(nullRes.ok, true);
  if (nullRes.ok) {
    assert.equal(nullRes.data.ruleCount, 0);
    assert.equal(nullRes.data.issues[0].kind, 'newline-injection');
  }

  const badStatus = generateRedirects('/a -> /b', {
    platform: 'cloudflare',
    defaultStatus: 999 as StatusCode,
  });
  assert.equal(badStatus.ok, false);
  if (!badStatus.ok) {
    assert.equal(badStatus.error, 'invalid-status');
  }

  const tooLong = generateRedirects('a'.repeat(MAX_INPUT_CHARS + 1), {
    platform: 'cloudflare',
    defaultStatus: 301,
  });
  assert.equal(tooLong.ok, false);
  if (!tooLong.ok) {
    assert.equal(tooLong.error, 'input-limit');
  }

  const manyLines = Array.from({ length: MAX_RULES + 1 }, (_, i) => `/p${i} -> /q${i}`).join('\n');
  const tooMany = generateRedirects(manyLines, {
    platform: 'cloudflare',
    defaultStatus: 301,
  });
  assert.equal(tooMany.ok, false);
  if (!tooMany.ok) {
    assert.equal(tooMany.error, 'too-many-rules');
  }
});

test('expands trailing slash variants cleanly on Cloudflare without duplicates', () => {
  const res = generateRedirects('/old-blog -> /blog\n/docs/ -> /documentation', {
    platform: 'cloudflare',
    defaultStatus: 301,
    wildcardTrailingSlash: true,
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(
    res.data.output,
    [
      '/old-blog /blog 301',
      '/old-blog/ /blog 301',
      '/docs /documentation 301',
      '/docs/ /documentation 301',
    ].join('\n'),
  );
});

test('reads a status code written after a CSV or tab separated destination', () => {
  const res = generateRedirects('/legacy\t/new 302\n/about.html, /about 308\n/a\t/b\t307', {
    platform: 'cloudflare',
    defaultStatus: 301,
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.deepEqual(res.data.issues, []);
  assert.equal(res.data.output, '/legacy /new 302\n/about.html /about 308\n/a /b 307');
});

test('quotes Nginx location and rewrite patterns that contain braces or semicolons', () => {
  const exact = generateRedirects('/a;b /new\n/c{d} 410', { platform: 'nginx', defaultStatus: 301 });
  assert.equal(exact.ok, true);
  if (!exact.ok) return;
  assert.equal(
    exact.data.output,
    'location = "/a;b" { return 301 /new; }\nlocation = "/c{d}" { return 410; }',
  );

  const slash = generateRedirects('/a{b} /new\n/c;d /new 307\n/e{f} 410', {
    platform: 'nginx',
    defaultStatus: 301,
    preserveQuery: true,
    wildcardTrailingSlash: true,
  });
  assert.equal(slash.ok, true);
  if (!slash.ok) return;
  assert.equal(
    slash.data.output,
    [
      'rewrite "^/a\\{b\\}/?$" /new permanent;',
      'location ~ "^/c;d/?$" { return 307 /new$is_args$args; }',
      'location ~ "^/e\\{f\\}/?$" { return 410; }',
    ].join('\n'),
  );
});

test('links the redirect pairs field to its hint and reported problems', () => {
  const app = readFileSync(
    new URL('../src/apps/redirect-rule-generator/App.tsx', import.meta.url),
    'utf8',
  );
  const textarea = app.match(/<textarea\b[\s\S]*?\/>/)?.[0] ?? '';

  assert.match(textarea, /aria-invalid=\{hasErrors\}/);
  assert.match(textarea, /aria-describedby=\{hasErrors \? `\$\{hintId\} \$\{problemId\}` : hintId\}/);
  assert.match(app, /<p id=\{hintId\} className="meta">/);
  assert.match(app, /<p id=\{problemId\} role="alert">/);
  assert.match(app, /<div id=\{problemId\} className="stack" role="alert">/);
});

test('rejects old paths with a query string or fragment, which no rule format can match', () => {
  for (const platform of ['cloudflare', 'netlify', 'htaccess', 'nginx'] as const) {
    const res = generateRedirects('/p?id=1 -> /new\n/q#top -> /new\n/gone?x 410\n/ok -> /new?ref=1#a', {
      platform,
      defaultStatus: 301,
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.deepEqual(
      res.data.issues.map((i) => [i.kind, i.line]),
      [
        ['invalid-source', 1],
        ['invalid-source', 2],
        ['invalid-source', 3],
      ],
    );
    assert.equal(res.data.ruleCount, 1);
    assert.ok(res.data.output.includes('/new?ref=1#a'));
  }
});

test('detects loops and chains through a destination query or fragment', () => {
  const options = { platform: 'cloudflare', defaultStatus: 301 } as const;
  for (const input of ['/a -> /a?x=1', '/a -> /a#top', '/a -> /b?x=1\n/b -> /a#top']) {
    const res = generateRedirects(input, options);
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.data.ruleCount, 0, input);
    assert.equal(res.data.issues[0].kind, 'loop', input);
  }

  const chain = generateRedirects('/a -> /b?x=1\n/b -> /c', options);
  assert.equal(chain.ok, true);
  if (!chain.ok) return;
  assert.equal(chain.data.issues[0].kind, 'chain');
  assert.deepEqual(chain.data.issues[0].path, ['/a', '/b?x=1', '/c']);

  const external = generateRedirects('/a -> https://example.com/a?x=1', options);
  assert.equal(external.ok, true);
  if (external.ok) assert.deepEqual(external.data.issues, []);
});

test('rejects a www host typed without a scheme instead of turning it into a path', () => {
  const res = generateRedirects(
    'www.example.com/old -> /new\n/old -> WWW.example.com/new\n/www.html -> /www\nwwwroot -> /w',
    { platform: 'cloudflare', defaultStatus: 301 },
  );
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.deepEqual(
    res.data.issues.map((i) => i.kind),
    ['invalid-source', 'invalid-destination'],
  );
  assert.equal(res.data.output, '/www.html /www 301\n/wwwroot /w 301');
});

function outputFor(input: string, options: GenerateOptions): string {
  const res = generateRedirects(input, options);
  assert.equal(res.ok, true);
  return res.ok ? res.data.output : '';
}

test('plain destinations keep the same query handling on Nginx and Apache', () => {
  assert.equal(
    outputFor('/old -> /new', { platform: 'nginx', defaultStatus: 301, preserveQuery: true }),
    'location = /old { return 301 /new$is_args$args; }',
  );
  assert.equal(
    outputFor('/old -> /new', { platform: 'nginx', defaultStatus: 301, preserveQuery: false }),
    'location = /old { return 301 /new; }',
  );
  assert.equal(
    outputFor('/old -> /new', { platform: 'htaccess', defaultStatus: 301, preserveQuery: true }),
    'RewriteEngine On\n\nRewriteRule ^old$ /new [R=301,L,QSA]',
  );
  assert.equal(
    outputFor('/old -> /new', { platform: 'htaccess', defaultStatus: 301, preserveQuery: false }),
    'RewriteEngine On\n\nRewriteRule ^old$ /new [R=301,L]',
  );
});

test('keeps a destination fragment last, with the query placed before it on Nginx and Apache', () => {
  const keep = { defaultStatus: 301, preserveQuery: true } as const;
  const drop = { defaultStatus: 301, preserveQuery: false } as const;

  assert.equal(
    outputFor('/old -> /new#top', { platform: 'nginx', ...keep }),
    'location = /old { return 301 /new$is_args$args#top; }',
  );
  assert.equal(
    outputFor('/old -> /new#top', { platform: 'nginx', ...drop }),
    'location = /old { return 301 /new#top; }',
  );
  // A '?' after the '#' belongs to the fragment, so the query still goes before the '#'.
  assert.equal(
    outputFor('/old -> /new#a?b', { platform: 'nginx', ...keep }),
    'location = /old { return 301 /new$is_args$args#a?b; }',
  );
  // Wildcard 301 and 302 rules with a fragment use return, because rewrite would append the
  // query after the fragment.
  assert.equal(
    outputFor('/old -> /new#top', { platform: 'nginx', wildcardTrailingSlash: true, ...keep }),
    'location ~ ^/old/?$ { return 301 /new$is_args$args#top; }',
  );
  assert.equal(
    outputFor('/old -> /new#top 302', { platform: 'nginx', wildcardTrailingSlash: true, ...keep }),
    'location ~ ^/old/?$ { return 302 /new$is_args$args#top; }',
  );
  const apacheFragment = [
    'RewriteEngine On',
    '',
    'RewriteCond %{QUERY_STRING} .',
    'RewriteRule ^old$ /new?%{QUERY_STRING}#top [R=301,L,NE]',
    'RewriteRule ^old$ /new#top [R=301,L,NE]',
  ].join('\n');
  assert.equal(outputFor('/old -> /new#top', { platform: 'htaccess', ...keep }), apacheFragment);
  // With no '?' in the destination, Apache passes the request query through even with preserve off.
  assert.equal(outputFor('/old -> /new#top', { platform: 'htaccess', ...drop }), apacheFragment);
  assert.equal(
    outputFor('/old -> /new#top', { platform: 'htaccess', wildcardTrailingSlash: true, ...keep }),
    [
      'RewriteEngine On',
      '',
      'RewriteCond %{QUERY_STRING} .',
      'RewriteRule ^old/?$ /new?%{QUERY_STRING}#top [R=301,L,NE]',
      'RewriteRule ^old/?$ /new#top [R=301,L,NE]',
    ].join('\n'),
  );
});

test('keeps a destination query as written on Nginx and combines it with the request query on Apache', () => {
  const keep = { defaultStatus: 301, preserveQuery: true } as const;

  assert.equal(
    outputFor('/old -> /new?ref=1', { platform: 'nginx', ...keep }),
    'location = /old { return 301 /new?ref=1; }',
  );
  assert.equal(
    outputFor('/old -> /new?ref=1#top', { platform: 'nginx', ...keep }),
    'location = /old { return 301 /new?ref=1#top; }',
  );
  assert.equal(
    outputFor('/old -> /new?ref=1', { platform: 'htaccess', ...keep }),
    'RewriteEngine On\n\nRewriteRule ^old$ /new?ref=1 [R=301,L,QSA]',
  );
  const drop = { defaultStatus: 301, preserveQuery: false } as const;
  assert.equal(
    outputFor('/old -> /new?ref=1#top', { platform: 'htaccess', ...keep }),
    [
      'RewriteEngine On',
      '',
      'RewriteCond %{QUERY_STRING} .',
      'RewriteRule ^old$ /new?ref=1&%{QUERY_STRING}#top [R=301,L,NE]',
      'RewriteRule ^old$ /new?ref=1#top [R=301,L,NE]',
    ].join('\n'),
  );
  // With preserve off, Apache drops the request query when the destination has its own query.
  assert.equal(
    outputFor('/old -> /new?ref=1#top', { platform: 'htaccess', ...drop }),
    'RewriteEngine On\n\nRewriteRule ^old$ /new?ref=1#top [R=301,L,NE]',
  );
});
