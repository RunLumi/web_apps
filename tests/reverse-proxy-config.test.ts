import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_CONFIG,
  MAX_EXTRA_ROUTES,
  PRESETS,
  extraRouteErrorInput,
  inputErrorProps,
  generateProxyConfig,
  type ProxyConfigInput,
} from '../src/apps/reverse-proxy-config/proxy.ts';
import en from '../src/apps/reverse-proxy-config/locales/en.json' with { type: 'json' };

function makeConfig(overrides: Partial<ProxyConfigInput> = {}): ProxyConfigInput {
  return {
    ...DEFAULT_CONFIG,
    extraRoutes: [],
    ...overrides,
  };
}

describe('reverse-proxy-config generator', () => {
  it('generates default Nginx config matching worked example', () => {
    const res = generateProxyConfig(DEFAULT_CONFIG, 'nginx');
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.filename, 'app.example.com.conf');
    assert.equal(res.canonicalDomain, 'app.example.com');
    assert.equal(res.redirectDomain, null);
    assert.equal(res.normalizedUpstream, 'http://127.0.0.1:3000');
    assert.equal(res.normalizedPath, '/');

    assert.match(res.config, /listen 80;/);
    assert.match(res.config, /return 301 https:\/\/app\.example\.com\$request_uri;/);
    assert.match(res.config, /ssl_certificate \/etc\/letsencrypt\/live\/app\.example\.com\/fullchain\.pem;/);
    assert.match(res.config, /ssl_certificate_key \/etc\/letsencrypt\/live\/app\.example\.com\/privkey\.pem;/);
    assert.match(res.config, /client_max_body_size 50m;/);
    assert.match(res.config, /gzip on;/);
    assert.match(res.config, /add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;/);
    assert.match(res.config, /add_header X-Content-Type-Options "nosniff" always;/);
    assert.match(res.config, /add_header X-Frame-Options "SAMEORIGIN" always;/);
    assert.match(res.config, /add_header Referrer-Policy "strict-origin-when-cross-origin" always;/);
    assert.match(res.config, /proxy_pass http:\/\/127\.0\.0\.1:3000;/);
    assert.match(res.config, /proxy_http_version 1\.1;/);
    assert.match(res.config, /proxy_set_header Upgrade \$http_upgrade;/);
    assert.match(res.config, /proxy_set_header Connection "upgrade";/);
    assert.match(res.config, /proxy_read_timeout 60s;/);
    assert.match(res.config, /proxy_send_timeout 60s;/);
    assert.match(res.config, /proxy_connect_timeout 60s;/);
  });

  it('generates default Caddy config matching worked example', () => {
    const res = generateProxyConfig(DEFAULT_CONFIG, 'caddy');
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.filename, 'Caddyfile');
    assert.match(res.config, /^# Caddy automatically provisions/m);
    assert.match(res.config, /^app\.example\.com \{$/m);
    assert.doesNotMatch(res.config, /^http:\/\/app\.example\.com/m);
    assert.match(res.config, /encode zstd gzip/);
    assert.match(res.config, /request_body \{\n\s+max_size 50MB\n\s+\}/);
    assert.match(res.config, /Strict-Transport-Security "max-age=31536000; includeSubDomains"/);
    assert.match(res.config, /X-Content-Type-Options "nosniff"/);
    assert.match(res.config, /X-Frame-Options "SAMEORIGIN"/);
    assert.match(res.config, /Referrer-Policy "strict-origin-when-cross-origin"/);
    assert.match(res.config, /reverse_proxy http:\/\/127\.0\.0\.1:3000 \{/);
    assert.match(res.config, /read_timeout 60s/);
    assert.match(res.config, /write_timeout 60s/);
    assert.match(res.config, /dial_timeout 10s/);
  });

  it('supports disabling HTTPS, HSTS, WebSocket, compression, and security headers', () => {
    const cfg = makeConfig({
      upstream: 'localhost:8080',
      https: false,
      hsts: true, // ignored when https is false
      websocket: false,
      compression: false,
      securityHeaders: false,
      uploadSize: '10m',
      timeout: 300,
    });

    const nginx = generateProxyConfig(cfg, 'nginx');
    assert.equal(nginx.ok, true);
    if (nginx.ok) {
      assert.equal(nginx.normalizedUpstream, 'http://localhost:8080');
      assert.doesNotMatch(nginx.config, /listen 443/);
      assert.doesNotMatch(nginx.config, /ssl_certificate/);
      assert.doesNotMatch(nginx.config, /Strict-Transport-Security/);
      assert.doesNotMatch(nginx.config, /Upgrade \$http_upgrade/);
      assert.doesNotMatch(nginx.config, /Connection "upgrade"/);
      assert.doesNotMatch(nginx.config, /gzip on;/);
      assert.doesNotMatch(nginx.config, /X-Content-Type-Options/);
      assert.match(nginx.config, /client_max_body_size 10m;/);
      assert.match(nginx.config, /proxy_read_timeout 300s;/);
      assert.match(nginx.config, /proxy_send_timeout 300s;/);
      assert.match(nginx.config, /proxy_connect_timeout 60s;/);
    }

    const caddy = generateProxyConfig(cfg, 'caddy');
    assert.equal(caddy.ok, true);
    if (caddy.ok) {
      assert.match(caddy.config, /^http:\/\/app\.example\.com \{$/m);
      assert.doesNotMatch(caddy.config, /Strict-Transport-Security/);
      assert.doesNotMatch(caddy.config, /encode zstd gzip/);
      assert.doesNotMatch(caddy.config, /header \{/);
      assert.match(caddy.config, /max_size 10MB/);
      assert.match(caddy.config, /read_timeout 300s/);
      assert.match(caddy.config, /write_timeout 300s/);
    }
  });

  it('handles www redirect modes accurately for both Nginx and Caddy', () => {
    const wwwToApex = makeConfig({ domain: 'www.example.com', wwwRedirect: 'www-to-apex' });
    const nginxApex = generateProxyConfig(wwwToApex, 'nginx');
    assert.equal(nginxApex.ok, true);
    if (nginxApex.ok) {
      assert.equal(nginxApex.canonicalDomain, 'example.com');
      assert.equal(nginxApex.redirectDomain, 'www.example.com');
      assert.match(nginxApex.config, /server_name www\.example\.com;/);
      assert.match(nginxApex.config, /return 301 https:\/\/example\.com\$request_uri;/);
    }

    const caddyApex = generateProxyConfig(wwwToApex, 'caddy');
    assert.equal(caddyApex.ok, true);
    if (caddyApex.ok) {
      assert.match(caddyApex.config, /^www\.example\.com \{\n\s+redir https:\/\/example\.com\{uri\} permanent\n\}/m);
      assert.match(caddyApex.config, /^example\.com \{$/m);
    }

    const apexToWww = makeConfig({ domain: 'example.com', wwwRedirect: 'apex-to-www', https: false });
    const nginxWww = generateProxyConfig(apexToWww, 'nginx');
    assert.equal(nginxWww.ok, true);
    if (nginxWww.ok) {
      assert.equal(nginxWww.canonicalDomain, 'www.example.com');
      assert.equal(nginxWww.redirectDomain, 'example.com');
      assert.match(nginxWww.config, /return 301 http:\/\/www\.example\.com\$request_uri;/);
    }

    const caddyWww = generateProxyConfig(apexToWww, 'caddy');
    assert.equal(caddyWww.ok, true);
    if (caddyWww.ok) {
      assert.match(caddyWww.config, /^http:\/\/example\.com \{\n\s+redir http:\/\/www\.example\.com\{uri\} permanent\n\}/m);
      assert.match(caddyWww.config, /^http:\/\/www\.example\.com \{$/m);
    }
  });

  it('supports upload limits, rate limiting, SPA fallback, and extra routes', () => {
    const cfg = makeConfig({
      pathPrefix: '/api',
      uploadSize: '100m',
      rateLimit: true,
      spaFallback: true,
      extraRoutes: [
        { id: 'r1', path: '/ws', upstream: 'http://[::1]:8081' },
      ],
    });

    const nginx = generateProxyConfig(cfg, 'nginx');
    assert.equal(nginx.ok, true);
    if (nginx.ok) {
      assert.equal(nginx.normalizedPath, '/api/');
      assert.match(nginx.config, /client_max_body_size 100m;/);
      assert.match(nginx.config, /# limit_req_zone \$binary_remote_addr zone=app_limit:10m rate=10r\/s;/);
      assert.match(nginx.config, /limit_req zone=app_limit burst=20 nodelay;/);
      assert.match(nginx.config, /location \/api\/ \{/);
      assert.match(nginx.config, /location \/ws\/ \{/);
      assert.match(nginx.config, /proxy_pass http:\/\/\[::1\]:8081;/);
      assert.match(nginx.config, /try_files \$uri \$uri\/ \/index\.html;/);
    }

    const caddy = generateProxyConfig(cfg, 'caddy');
    assert.equal(caddy.ok, true);
    if (caddy.ok) {
      assert.match(caddy.config, /max_size 100MB/);
      assert.match(caddy.config, /caddy-ratelimit/);
      assert.match(caddy.config, /@route_1 path \/api \/api\/\*/);
      assert.match(caddy.config, /@route_2 path \/ws \/ws\/\*/);
      assert.match(caddy.config, /reverse_proxy http:\/\/\[::1\]:8081 \{/);
      assert.match(caddy.config, /try_files \{path\} \/index\.html/);
      assert.match(caddy.config, /file_server/);
    }
  });

  it('validates all 4 presets produce valid Nginx and Caddy configs', () => {
    for (const [id, preset] of Object.entries(PRESETS)) {
      const nginx = generateProxyConfig(preset, 'nginx');
      assert.equal(nginx.ok, true, `Preset ${id} failed for nginx`);
      const caddy = generateProxyConfig(preset, 'caddy');
      assert.equal(caddy.ok, true, `Preset ${id} failed for caddy`);
    }

    const staticNginx = generateProxyConfig(PRESETS['static-api'], 'nginx');
    assert.equal(staticNginx.ok, true);
    if (staticNginx.ok) {
      assert.match(staticNginx.config, /location \/api\/ \{/);
      assert.match(staticNginx.config, /try_files \$uri \$uri\/ \/index\.html;/);
      assert.equal(staticNginx.redirectDomain, 'www.app.example.com');
    }

    const wsNginx = generateProxyConfig(PRESETS['websocket-app'], 'nginx');
    assert.equal(wsNginx.ok, true);
    if (wsNginx.ok) {
      assert.match(wsNginx.config, /proxy_set_header Upgrade \$http_upgrade;/);
      assert.match(wsNginx.config, /proxy_read_timeout 300s;/);
    }

    const nodeNginx = generateProxyConfig(PRESETS['node-api'], 'nginx');
    assert.equal(nodeNginx.ok, true);
    if (nodeNginx.ok) {
      assert.match(nodeNginx.config, /limit_req_zone/);
      assert.doesNotMatch(nodeNginx.config, /Upgrade \$http_upgrade/);
    }
  });

  it('rejects newline and config injection in domain, upstream, and path', () => {
    const badDomains = [
      '',
      'app.example.com\nserver { listen 80; }',
      'app.example.com; return 200 "pwn";',
      'app.example.com { bad }',
      'https://app.example.com',
      'app.example.com/path',
      'app.example.com:443',
      'not a domain',
      'bad..example.com',
      'singlelabel',
    ];
    for (const domain of badDomains) {
      const res = generateProxyConfig(makeConfig({ domain }), 'nginx');
      assert.equal(res.ok, false, `Should reject domain: ${JSON.stringify(domain)}`);
      if (!res.ok) assert.equal(res.error.field, 'domain');
    }

    const badUpstreams = [
      '',
      'http://127.0.0.1:3000\nproxy_pass http://evil.com',
      'http://127.0.0.1:3000; # injected',
      'http://user:pass@127.0.0.1:3000',
      'ftp://127.0.0.1:21',
      'http://127.0.0.1:99999',
      'http://127.0.0.1:0',
      'http://999.0.0.1:3000',
      'http://127.0.0.1:3000/subpath',
      'http://127.0.0.1:3000?a=1',
      'http://127.0.0.1:abc',
    ];
    for (const upstream of badUpstreams) {
      const res = generateProxyConfig(makeConfig({ upstream }), 'caddy');
      assert.equal(res.ok, false, `Should reject upstream: ${JSON.stringify(upstream)}`);
      if (!res.ok) assert.equal(res.error.field, 'upstream');
    }

    const badPaths = [
      'api',
      '/api\nreturn 200;',
      '/api; }',
      '/api/../admin',
      '/api//v1',
      '/api?foo=bar',
      '/api$host',
      '/api test',
    ];
    for (const pathPrefix of badPaths) {
      const res = generateProxyConfig(makeConfig({ pathPrefix }), 'nginx');
      assert.equal(res.ok, false, `Should reject path: ${JSON.stringify(pathPrefix)}`);
      if (!res.ok) assert.equal(res.error.field, 'pathPrefix');
    }
  });

  it('rejects localhost www-redirect, duplicate extra routes, and exceeding route limit', () => {
    const localWww = generateProxyConfig(
      makeConfig({ domain: 'localhost', wwwRedirect: 'www-to-apex' }),
      'nginx',
    );
    assert.equal(localWww.ok, false);
    if (!localWww.ok) assert.equal(localWww.error.code, 'domain-www-invalid');

    const dupRoute = generateProxyConfig(
      makeConfig({
        pathPrefix: '/api/',
        extraRoutes: [{ id: '1', path: '/api', upstream: 'http://127.0.0.1:4000' }],
      }),
      'nginx',
    );
    assert.equal(dupRoute.ok, false);
    if (!dupRoute.ok) {
      assert.equal(dupRoute.error.code, 'path-duplicate');
      assert.equal(dupRoute.error.routeIndex, 0);
    }

    const tooMany = generateProxyConfig(
      makeConfig({
        extraRoutes: Array.from({ length: MAX_EXTRA_ROUTES + 1 }, (_, i) => ({
          id: String(i),
          path: `/svc${i}/`,
          upstream: `http://127.0.0.1:${4000 + i}`,
        })),
      }),
      'nginx',
    );
    assert.equal(tooMany.ok, false);
    if (!tooMany.ok) assert.equal(tooMany.error.code, 'extra-limit');
  });

  it('rejects injection in extra routes and blames only the offending input', () => {
    const cases = [
      { path: '/ws/ {', upstream: 'http://127.0.0.1:8080', input: 'path' },
      { path: '/ws/\n}', upstream: 'http://127.0.0.1:8080', input: 'path' },
      { path: '/', upstream: 'http://127.0.0.1:8080', input: 'path' },
      { path: '/ws/', upstream: 'http://127.0.0.1:8080;}', input: 'upstream' },
      { path: '/ws/', upstream: 'http://127.0.0.1:70000', input: 'upstream' },
      { path: '/ws/', upstream: '', input: 'upstream' },
    ];
    for (const { path, upstream, input } of cases) {
      const res = generateProxyConfig(makeConfig({ extraRoutes: [{ id: '1', path, upstream }] }), 'nginx');
      assert.equal(res.ok, false, JSON.stringify({ path, upstream }));
      if (!res.ok) assert.equal(extraRouteErrorInput(res.error.code), input, res.error.code);
    }
  });

  it('does not claim that nothing is stored', () => {
    assert.doesNotMatch(en.ui.privacyNote, /nothing is (uploaded or )?stored/i);
    assert.match(en.ui.privacyNote, /what you type is never sent or stored/i);
  });
});

describe('reverse-proxy-config upstream handling', () => {
  it('sends SNI only to HTTPS upstreams in Nginx', () => {
    const https = generateProxyConfig(
      makeConfig({ upstream: 'https://backend.internal:8443' }),
      'nginx',
    );
    assert.ok(https.ok);
    assert.match(https.config, /proxy_ssl_server_name on;/);

    const http = generateProxyConfig(DEFAULT_CONFIG, 'nginx');
    assert.ok(http.ok);
    assert.doesNotMatch(http.config, /proxy_ssl_server_name/);
  });

  it('accepts one trailing slash on an upstream and strips it', () => {
    for (const upstream of ['http://127.0.0.1:3000/', 'localhost:8080/', 'http://[::1]:8081/']) {
      const res = generateProxyConfig(makeConfig({ upstream }), 'nginx');
      assert.ok(res.ok, upstream);
      assert.equal(res.normalizedUpstream.endsWith('/'), false);
      assert.match(res.config, /proxy_pass http:\/\/[^/]+;/);
    }
    for (const upstream of ['http://127.0.0.1:3000//', 'http:///', '/', 'localhost/api/']) {
      const res = generateProxyConfig(makeConfig({ upstream }), 'nginx');
      assert.equal(res.ok, false, upstream);
    }
  });
});

describe('reverse-proxy-config Caddy route matchers', () => {
  it('matches both the exact path and its subtree, longest route first', () => {
    const res = generateProxyConfig(
      makeConfig({
        pathPrefix: '/api',
        extraRoutes: [{ id: '1', path: '/api/v2/', upstream: 'http://127.0.0.1:8080' }],
      }),
      'caddy',
    );
    assert.ok(res.ok);
    assert.match(res.config, /@route_1 path \/api\/v2 \/api\/v2\/\*\n {4}handle @route_1 \{/);
    assert.match(res.config, /@route_2 path \/api \/api\/\*\n {4}handle @route_2 \{/);
  });
});

describe('reverse-proxy-config rate-limit example', () => {
  it('can be uncommented as a valid multi-line Caddyfile block', () => {
    const res = generateProxyConfig(makeConfig({ rateLimit: true }), 'caddy');
    assert.ok(res.ok);
    assert.ok(
      res.config.includes(
        [
          '# rate_limit {',
          '#     zone app_limit {',
          '#         key {remote_host}',
          '#         events 10',
          '#         window 1s',
          '#     }',
          '# }',
        ].join('\n'),
      ),
    );
  });
});

describe('reverse-proxy-config input error linking', () => {
  it('describes only the invalid input with the error message', () => {
    assert.deepEqual(inputErrorProps(true, 'err'), {
      'aria-invalid': true,
      'aria-describedby': 'err',
    });
    assert.deepEqual(inputErrorProps(false, 'err'), {
      'aria-invalid': false,
      'aria-describedby': undefined,
    });
  });
});
