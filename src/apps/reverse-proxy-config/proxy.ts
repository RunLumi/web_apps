export type ProxyFormat = 'nginx' | 'caddy';
export type UploadSize = '10m' | '50m' | '100m';
export type ProxyTimeout = 60 | 120 | 300;
export type WwwRedirectMode = 'off' | 'www-to-apex' | 'apex-to-www';
export type PresetId = 'node-api' | 'websocket-app' | 'static-api' | 'https-prod';

export type ExtraRoute = {
  id: string;
  path: string;
  upstream: string;
};

export type ProxyConfigInput = {
  domain: string;
  upstream: string;
  pathPrefix: string;
  extraRoutes: ExtraRoute[];
  https: boolean;
  hsts: boolean;
  websocket: boolean;
  uploadSize: UploadSize;
  compression: boolean;
  securityHeaders: boolean;
  timeout: ProxyTimeout;
  rateLimit: boolean;
  spaFallback: boolean;
  wwwRedirect: WwwRedirectMode;
};

export type ValidationErrorCode =
  | 'domain-empty'
  | 'domain-invalid'
  | 'domain-injection'
  | 'domain-www-invalid'
  | 'upstream-empty'
  | 'upstream-invalid'
  | 'upstream-injection'
  | 'upstream-port'
  | 'path-invalid'
  | 'path-injection'
  | 'path-duplicate'
  | 'extra-limit'
  | 'extra-upstream-empty'
  | 'extra-upstream-invalid'
  | 'extra-upstream-injection'
  | 'extra-upstream-port'
  | 'extra-path-invalid'
  | 'extra-path-injection';

export type ValidationError = {
  code: ValidationErrorCode;
  field: 'domain' | 'upstream' | 'pathPrefix' | 'extraRoutes';
  routeIndex?: number;
};

export type NormalizedUpstream = {
  scheme: 'http' | 'https';
  host: string;
  port: number | null;
  url: string;
};

export type GenerateResult =
  | {
      ok: true;
      config: string;
      filename: string;
      format: ProxyFormat;
      canonicalDomain: string;
      redirectDomain: string | null;
      normalizedPath: string;
      normalizedUpstream: string;
      lineCount: number;
    }
  | {
      ok: false;
      error: ValidationError;
    };

export const MAX_DOMAIN_LENGTH = 253;
export const MAX_UPSTREAM_LENGTH = 256;
export const MAX_PATH_LENGTH = 128;
export const MAX_EXTRA_ROUTES = 10;

export const UPLOAD_SIZES: readonly UploadSize[] = ['10m', '50m', '100m'];
export const PROXY_TIMEOUTS: readonly ProxyTimeout[] = [60, 120, 300];
export const WWW_REDIRECT_MODES: readonly WwwRedirectMode[] = ['off', 'www-to-apex', 'apex-to-www'];

export const DEFAULT_CONFIG: ProxyConfigInput = {
  domain: 'app.example.com',
  upstream: 'http://127.0.0.1:3000',
  pathPrefix: '/',
  extraRoutes: [],
  https: true,
  hsts: true,
  websocket: true,
  uploadSize: '50m',
  compression: true,
  securityHeaders: true,
  timeout: 60,
  rateLimit: false,
  spaFallback: false,
  wwwRedirect: 'off',
};

export const PRESETS: Record<PresetId, ProxyConfigInput> = {
  'node-api': {
    domain: 'api.example.com',
    upstream: 'http://127.0.0.1:3000',
    pathPrefix: '/',
    extraRoutes: [],
    https: true,
    hsts: true,
    websocket: false,
    uploadSize: '10m',
    compression: true,
    securityHeaders: true,
    timeout: 60,
    rateLimit: true,
    spaFallback: false,
    wwwRedirect: 'off',
  },
  'websocket-app': {
    domain: 'ws.example.com',
    upstream: 'http://127.0.0.1:8080',
    pathPrefix: '/',
    extraRoutes: [],
    https: true,
    hsts: true,
    websocket: true,
    uploadSize: '10m',
    compression: false,
    securityHeaders: true,
    timeout: 300,
    rateLimit: false,
    spaFallback: false,
    wwwRedirect: 'off',
  },
  'static-api': {
    domain: 'app.example.com',
    upstream: 'http://127.0.0.1:3000',
    pathPrefix: '/api/',
    extraRoutes: [],
    https: true,
    hsts: true,
    websocket: true,
    uploadSize: '50m',
    compression: true,
    securityHeaders: true,
    timeout: 60,
    rateLimit: false,
    spaFallback: true,
    wwwRedirect: 'www-to-apex',
  },
  'https-prod': {
    domain: 'example.com',
    upstream: 'http://127.0.0.1:3000',
    pathPrefix: '/',
    extraRoutes: [],
    https: true,
    hsts: true,
    websocket: true,
    uploadSize: '50m',
    compression: true,
    securityHeaders: true,
    timeout: 120,
    rateLimit: true,
    spaFallback: false,
    wwwRedirect: 'www-to-apex',
  },
};

const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f]/;
const INJECTION_CHAR_RE = /[;{}\$"\\'`#<>]/;
const WHITESPACE_RE = /\s/;
const LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const TLD_RE = /^(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/;
const IPV4_RE = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
const IPV6_INNER_RE = /^[0-9a-fA-F:]+$/;
const PATH_SAFE_RE = /^[A-Za-z0-9/_.-]+$/;

const CADDY_SIZE_MAP: Record<UploadSize, string> = {
  '10m': '10MB',
  '50m': '50MB',
  '100m': '100MB',
};

function hasUnsafeControlOrInjection(value: string): boolean {
  return CONTROL_CHAR_RE.test(value) || INJECTION_CHAR_RE.test(value) || WHITESPACE_RE.test(value);
}

function isValidIpv4(host: string): boolean {
  const match = IPV4_RE.exec(host);
  if (!match) return false;
  for (let i = 1; i <= 4; i++) {
    const octet = Number(match[i]);
    if (octet > 255 || (match[i].length > 1 && match[i].startsWith('0'))) return false;
  }
  return true;
}

function isValidIpv6Bracketed(host: string): boolean {
  if (!host.startsWith('[') || !host.endsWith(']')) return false;
  const inner = host.slice(1, -1);
  if (!inner || !IPV6_INNER_RE.test(inner) || !inner.includes(':')) return false;
  if (inner.includes(':::')) return false;
  const halves = inner.split('::');
  if (halves.length > 2) return false;
  const groups = halves.flatMap((part) => (part === '' ? [] : part.split(':')));
  if (groups.some((g) => g.length === 0 || g.length > 4)) return false;
  return halves.length === 2 ? groups.length < 8 : groups.length === 8;
}

function isValidDomainLabels(domain: string): boolean {
  if (domain === 'localhost') return true;
  if (!domain.includes('.')) return false;
  const labels = domain.split('.');
  if (labels.some((label) => !LABEL_RE.test(label))) return false;
  const tld = labels[labels.length - 1];
  return TLD_RE.test(tld);
}

function isValidUpstreamHost(host: string): boolean {
  if (!host) return false;
  if (host.startsWith('[')) return isValidIpv6Bracketed(host);
  if (IPV4_RE.test(host)) return isValidIpv4(host);
  if (/^\d+(\.\d+)*$/.test(host)) return false;
  const labels = host.split('.');
  return labels.every((label) => LABEL_RE.test(label));
}

export function validateDomain(
  raw: string,
  wwwRedirect: WwwRedirectMode,
): { ok: true; domain: string; canonicalDomain: string; redirectDomain: string | null } | { ok: false; error: ValidationError } {
  if (CONTROL_CHAR_RE.test(raw) || INJECTION_CHAR_RE.test(raw)) {
    return { ok: false, error: { code: 'domain-injection', field: 'domain' } };
  }
  const domain = raw.trim().toLowerCase();
  if (!domain) {
    return { ok: false, error: { code: 'domain-empty', field: 'domain' } };
  }
  if (WHITESPACE_RE.test(domain) || domain.includes('/') || domain.includes(':') || domain.includes('?') || domain.includes('@')) {
    return { ok: false, error: { code: 'domain-injection', field: 'domain' } };
  }
  if (domain.length > MAX_DOMAIN_LENGTH || !isValidDomainLabels(domain)) {
    return { ok: false, error: { code: 'domain-invalid', field: 'domain' } };
  }

  if (wwwRedirect === 'off') {
    return { ok: true, domain, canonicalDomain: domain, redirectDomain: null };
  }

  if (domain === 'localhost') {
    return { ok: false, error: { code: 'domain-www-invalid', field: 'domain' } };
  }

  const apex = domain.startsWith('www.') ? domain.slice(4) : domain;
  if (!apex.includes('.') || !isValidDomainLabels(apex)) {
    return { ok: false, error: { code: 'domain-www-invalid', field: 'domain' } };
  }
  const www = `www.${apex}`;
  if (www.length > MAX_DOMAIN_LENGTH) {
    return { ok: false, error: { code: 'domain-www-invalid', field: 'domain' } };
  }

  return wwwRedirect === 'www-to-apex'
    ? { ok: true, domain, canonicalDomain: apex, redirectDomain: www }
    : { ok: true, domain, canonicalDomain: www, redirectDomain: apex };
}

export function validateUpstream(
  raw: string,
  field: 'upstream' | 'extraRoutes' = 'upstream',
  routeIndex?: number,
): { ok: true; upstream: NormalizedUpstream } | { ok: false; error: ValidationError } {
  const err = (code: ValidationErrorCode): { ok: false; error: ValidationError } => ({
    ok: false,
    error: routeIndex === undefined ? { code, field } : { code, field, routeIndex },
  });
  const isExtra = field === 'extraRoutes';

  if (CONTROL_CHAR_RE.test(raw) || INJECTION_CHAR_RE.test(raw)) {
    return err(isExtra ? 'extra-upstream-injection' : 'upstream-injection');
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return err(isExtra ? 'extra-upstream-empty' : 'upstream-empty');
  }
  if (trimmed.length > MAX_UPSTREAM_LENGTH) {
    return err(isExtra ? 'extra-upstream-invalid' : 'upstream-invalid');
  }
  if (hasUnsafeControlOrInjection(trimmed) || trimmed.includes('@') || trimmed.includes('?')) {
    return err(isExtra ? 'extra-upstream-injection' : 'upstream-injection');
  }

  let scheme: 'http' | 'https' = 'http';
  let rest = trimmed;
  const schemeMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*):\/\//.exec(rest);
  if (schemeMatch) {
    const candidate = schemeMatch[1].toLowerCase();
    if (candidate !== 'http' && candidate !== 'https') {
      return err(isExtra ? 'extra-upstream-invalid' : 'upstream-invalid');
    }
    scheme = candidate;
    rest = rest.slice(schemeMatch[0].length);
  }

  // A pasted URL often ends in one slash; drop it so proxy_pass gets no URI part.
  if (rest.endsWith('/')) rest = rest.slice(0, -1);

  if (!rest || rest.includes('/')) {
    return err(isExtra ? 'extra-upstream-invalid' : 'upstream-invalid');
  }

  let host: string;
  let portStr: string | null = null;

  if (rest.startsWith('[')) {
    const closeIdx = rest.indexOf(']');
    if (closeIdx === -1) {
      return err(isExtra ? 'extra-upstream-invalid' : 'upstream-invalid');
    }
    host = rest.slice(0, closeIdx + 1).toLowerCase();
    const after = rest.slice(closeIdx + 1);
    if (after) {
      if (!after.startsWith(':')) {
        return err(isExtra ? 'extra-upstream-invalid' : 'upstream-invalid');
      }
      portStr = after.slice(1);
    }
  } else {
    const colonCount = (rest.match(/:/g) ?? []).length;
    if (colonCount > 1) {
      return err(isExtra ? 'extra-upstream-invalid' : 'upstream-invalid');
    }
    if (colonCount === 1) {
      const idx = rest.indexOf(':');
      host = rest.slice(0, idx).toLowerCase();
      portStr = rest.slice(idx + 1);
    } else {
      host = rest.toLowerCase();
    }
  }

  if (!isValidUpstreamHost(host)) {
    return err(isExtra ? 'extra-upstream-invalid' : 'upstream-invalid');
  }

  let port: number | null = null;
  if (portStr !== null) {
    if (!/^\d+$/.test(portStr)) {
      return err(isExtra ? 'extra-upstream-port' : 'upstream-port');
    }
    port = Number(portStr);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      return err(isExtra ? 'extra-upstream-port' : 'upstream-port');
    }
  }

  const url = `${scheme}://${host}${port !== null ? `:${port}` : ''}`;
  return { ok: true, upstream: { scheme, host, port, url } };
}

export function validatePathPrefix(
  raw: string,
  field: 'pathPrefix' | 'extraRoutes' = 'pathPrefix',
  routeIndex?: number,
): { ok: true; path: string } | { ok: false; error: ValidationError } {
  const err = (code: ValidationErrorCode): { ok: false; error: ValidationError } => ({
    ok: false,
    error: routeIndex === undefined ? { code, field } : { code, field, routeIndex },
  });
  const isExtra = field === 'extraRoutes';

  if (CONTROL_CHAR_RE.test(raw) || INJECTION_CHAR_RE.test(raw)) {
    return err(isExtra ? 'extra-path-injection' : 'path-injection');
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    if (isExtra) return err('extra-path-invalid');
    return { ok: true, path: '/' };
  }
  if (hasUnsafeControlOrInjection(trimmed) || trimmed.includes('?')) {
    return err(isExtra ? 'extra-path-injection' : 'path-injection');
  }
  if (
    trimmed.length > MAX_PATH_LENGTH ||
    !trimmed.startsWith('/') ||
    trimmed.includes('..') ||
    trimmed.includes('//') ||
    !PATH_SAFE_RE.test(trimmed)
  ) {
    return err(isExtra ? 'extra-path-invalid' : 'path-invalid');
  }

  const normalized = trimmed === '/' ? '/' : trimmed.endsWith('/') ? trimmed : `${trimmed}/`;
  return { ok: true, path: normalized };
}

/** Which input of an extra route caused the error, so only that one is marked invalid. */
export function extraRouteErrorInput(code: ValidationErrorCode): 'path' | 'upstream' {
  return code.startsWith('extra-upstream-') ? 'upstream' : 'path';
}

/** ARIA attributes that tie the visible error message to the input that caused it. */
export function inputErrorProps(invalid: boolean, errorId: string) {
  return { 'aria-invalid': invalid, 'aria-describedby': invalid ? errorId : undefined };
}

function buildNginxLocationBlock(
  locationPath: string,
  upstreamUrl: string,
  input: ProxyConfigInput,
  indent = '    ',
): string[] {
  const lines: string[] = [];
  const inner = `${indent}    `;
  lines.push(`${indent}location ${locationPath} {`);
  if (input.rateLimit) {
    lines.push(`${inner}limit_req zone=app_limit burst=20 nodelay;`);
  }
  lines.push(`${inner}proxy_pass ${upstreamUrl};`);
  if (upstreamUrl.startsWith('https://')) {
    // nginx sends no SNI to HTTPS upstreams unless asked; many backends then fail the handshake.
    lines.push(`${inner}proxy_ssl_server_name on;`);
  }
  lines.push(`${inner}proxy_http_version 1.1;`);
  lines.push(`${inner}proxy_set_header Host $host;`);
  lines.push(`${inner}proxy_set_header X-Real-IP $remote_addr;`);
  lines.push(`${inner}proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`);
  lines.push(`${inner}proxy_set_header X-Forwarded-Proto $scheme;`);
  if (input.websocket) {
    lines.push(`${inner}proxy_set_header Upgrade $http_upgrade;`);
    lines.push(`${inner}proxy_set_header Connection "upgrade";`);
    lines.push(`${inner}proxy_cache_bypass $http_upgrade;`);
  }
  lines.push(`${inner}proxy_connect_timeout ${Math.min(input.timeout, 60)}s;`);
  lines.push(`${inner}proxy_send_timeout ${input.timeout}s;`);
  lines.push(`${inner}proxy_read_timeout ${input.timeout}s;`);
  lines.push(`${indent}}`);
  return lines;
}

function renderNginx(
  input: ProxyConfigInput,
  canonicalDomain: string,
  redirectDomain: string | null,
  normalizedPath: string,
  normalizedUpstream: string,
  extraRoutes: { path: string; upstream: string }[],
): string {
  const lines: string[] = [];
  const scheme = input.https ? 'https' : 'http';

  if (input.rateLimit) {
    lines.push('# Place this zone directive inside your http {} block (e.g. /etc/nginx/nginx.conf):');
    lines.push('# limit_req_zone $binary_remote_addr zone=app_limit:10m rate=10r/s;');
    lines.push('');
  }

  if (input.https) {
    const allHttpHosts = redirectDomain ? `${canonicalDomain} ${redirectDomain}` : canonicalDomain;
    lines.push('server {');
    lines.push('    listen 80;');
    lines.push('    listen [::]:80;');
    lines.push(`    server_name ${allHttpHosts};`);
    lines.push('');
    lines.push('    location /.well-known/acme-challenge/ {');
    lines.push('        root /var/www/certbot;');
    lines.push('    }');
    lines.push('');
    lines.push(`    return 301 https://${canonicalDomain}$request_uri;`);
    lines.push('}');
    lines.push('');
  }

  if (redirectDomain) {
    lines.push('server {');
    if (input.https) {
      lines.push('    listen 443 ssl;');
      lines.push('    listen [::]:443 ssl;');
      lines.push('    http2 on;');
      lines.push(`    server_name ${redirectDomain};`);
      lines.push('');
      lines.push(`    ssl_certificate /etc/letsencrypt/live/${canonicalDomain}/fullchain.pem;`);
      lines.push(`    ssl_certificate_key /etc/letsencrypt/live/${canonicalDomain}/privkey.pem;`);
      lines.push('    include /etc/letsencrypt/options-ssl-nginx.conf;');
      lines.push('    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;');
    } else {
      lines.push('    listen 80;');
      lines.push('    listen [::]:80;');
      lines.push(`    server_name ${redirectDomain};`);
    }
    lines.push('');
    lines.push(`    return 301 ${scheme}://${canonicalDomain}$request_uri;`);
    lines.push('}');
    lines.push('');
  }

  lines.push('server {');
  if (input.https) {
    lines.push('    listen 443 ssl;');
    lines.push('    listen [::]:443 ssl;');
    lines.push('    # For Nginx < 1.25.1, remove "http2 on;" and use: listen 443 ssl http2;');
    lines.push('    http2 on;');
    lines.push(`    server_name ${canonicalDomain};`);
    lines.push('');
    lines.push(`    ssl_certificate /etc/letsencrypt/live/${canonicalDomain}/fullchain.pem;`);
    lines.push(`    ssl_certificate_key /etc/letsencrypt/live/${canonicalDomain}/privkey.pem;`);
    lines.push('    include /etc/letsencrypt/options-ssl-nginx.conf;');
    lines.push('    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;');
  } else {
    lines.push('    listen 80;');
    lines.push('    listen [::]:80;');
    lines.push(`    server_name ${canonicalDomain};`);
  }

  lines.push('');
  lines.push(`    client_max_body_size ${input.uploadSize};`);

  if (input.compression) {
    lines.push('');
    lines.push('    gzip on;');
    lines.push('    gzip_vary on;');
    lines.push('    gzip_min_length 1024;');
    lines.push('    gzip_proxied any;');
    lines.push('    gzip_types text/plain text/css application/json application/javascript text/xml application/xml image/svg+xml;');
  }

  if (input.securityHeaders || (input.https && input.hsts)) {
    lines.push('');
    if (input.https && input.hsts) {
      lines.push('    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;');
    }
    if (input.securityHeaders) {
      lines.push('    add_header X-Content-Type-Options "nosniff" always;');
      lines.push('    add_header X-Frame-Options "SAMEORIGIN" always;');
      lines.push('    add_header Referrer-Policy "strict-origin-when-cross-origin" always;');
    }
  }

  const allRoutes = [
    { path: normalizedPath, upstream: normalizedUpstream },
    ...extraRoutes,
  ].sort((a, b) => b.path.length - a.path.length);

  for (const route of allRoutes) {
    lines.push('');
    lines.push(...buildNginxLocationBlock(route.path, route.upstream, input));
  }

  if (input.spaFallback) {
    const hasRootRoute = allRoutes.some((r) => r.path === '/');
    lines.push('');
    if (hasRootRoute) {
      lines.push('    # SPA static fallback example (replace root proxy location if serving a built SPA):');
      lines.push(`    # root /var/www/${canonicalDomain}/dist;`);
      lines.push('    # index index.html;');
      lines.push('    # location / {');
      lines.push('    #     try_files $uri $uri/ /index.html;');
      lines.push('    # }');
    } else {
      lines.push(`    root /var/www/${canonicalDomain}/dist;`);
      lines.push('    index index.html;');
      lines.push('');
      lines.push('    location / {');
      lines.push('        try_files $uri $uri/ /index.html;');
      lines.push('    }');
    }
  }

  lines.push('}');
  return lines.join('\n') + '\n';
}

function buildCaddyReverseProxy(
  upstreamUrl: string,
  input: ProxyConfigInput,
  indent: string,
): string[] {
  const inner = `${indent}    `;
  const lines = [
    `${indent}reverse_proxy ${upstreamUrl} {`,
    `${inner}transport http {`,
    `${inner}    dial_timeout 10s`,
    `${inner}    read_timeout ${input.timeout}s`,
    `${inner}    write_timeout ${input.timeout}s`,
    `${inner}}`,
    `${indent}}`,
  ];
  return lines;
}

function renderCaddy(
  input: ProxyConfigInput,
  canonicalDomain: string,
  redirectDomain: string | null,
  normalizedPath: string,
  normalizedUpstream: string,
  extraRoutes: { path: string; upstream: string }[],
): string {
  const lines: string[] = [];
  const schemePrefix = input.https ? '' : 'http://';
  const targetScheme = input.https ? 'https' : 'http';

  if (input.https) {
    lines.push('# Caddy automatically provisions and renews TLS certificates via Let\'s Encrypt.');
  } else {
    lines.push('# Plain HTTP mode: Caddy will not provision a TLS certificate.');
  }
  if (input.websocket) {
    lines.push('# WebSocket upgrades are handled automatically by Caddy reverse_proxy.');
  }
  if (input.rateLimit) {
    lines.push('# Note: rate limiting in Caddy requires the third-party caddy-ratelimit plugin.');
    lines.push(
      '# Example inside this site block:',
      '# rate_limit {',
      '#     zone app_limit {',
      '#         key {remote_host}',
      '#         events 10',
      '#         window 1s',
      '#     }',
      '# }',
    );
  }
  lines.push('');

  if (redirectDomain) {
    lines.push(`${schemePrefix}${redirectDomain} {`);
    lines.push(`    redir ${targetScheme}://${canonicalDomain}{uri} permanent`);
    lines.push('}');
    lines.push('');
  }

  lines.push(`${schemePrefix}${canonicalDomain} {`);

  if (input.compression) {
    lines.push('    encode zstd gzip');
    lines.push('');
  }

  lines.push('    request_body {');
  lines.push(`        max_size ${CADDY_SIZE_MAP[input.uploadSize]}`);
  lines.push('    }');

  if (input.securityHeaders || (input.https && input.hsts)) {
    lines.push('');
    lines.push('    header {');
    if (input.https && input.hsts) {
      lines.push('        Strict-Transport-Security "max-age=31536000; includeSubDomains"');
    }
    if (input.securityHeaders) {
      lines.push('        X-Content-Type-Options "nosniff"');
      lines.push('        X-Frame-Options "SAMEORIGIN"');
      lines.push('        Referrer-Policy "strict-origin-when-cross-origin"');
    }
    lines.push('    }');
  }

  const allRoutes = [
    { path: normalizedPath, upstream: normalizedUpstream },
    ...extraRoutes,
  ].sort((a, b) => b.path.length - a.path.length);

  const nonRootRoutes = allRoutes.filter((r) => r.path !== '/');
  const rootRoute = allRoutes.find((r) => r.path === '/');

  if (nonRootRoutes.length === 0 && rootRoute) {
    lines.push('');
    lines.push(...buildCaddyReverseProxy(rootRoute.upstream, input, '    '));
  } else {
    for (const [index, route] of nonRootRoutes.entries()) {
      // `/api/*` alone misses the exact path `/api`, so the named matcher lists both.
      const matcher = `@route_${index + 1}`;
      lines.push('');
      lines.push(`    ${matcher} path ${route.path.slice(0, -1)} ${route.path}*`);
      lines.push(`    handle ${matcher} {`);
      lines.push(...buildCaddyReverseProxy(route.upstream, input, '        '));
      lines.push('    }');
    }

    if (rootRoute) {
      lines.push('');
      lines.push('    handle {');
      lines.push(...buildCaddyReverseProxy(rootRoute.upstream, input, '        '));
      lines.push('    }');
    } else if (input.spaFallback) {
      lines.push('');
      lines.push('    handle {');
      lines.push(`        root * /var/www/${canonicalDomain}/dist`);
      lines.push('        try_files {path} /index.html');
      lines.push('        file_server');
      lines.push('    }');
    }
  }

  if (input.spaFallback && rootRoute) {
    lines.push('');
    lines.push('    # SPA static fallback example (use instead of root reverse_proxy if serving a built SPA):');
    lines.push(`    # root * /var/www/${canonicalDomain}/dist`);
    lines.push('    # try_files {path} /index.html');
    lines.push('    # file_server');
  }

  lines.push('}');
  return lines.join('\n') + '\n';
}

export function generateProxyConfig(input: ProxyConfigInput, format: ProxyFormat): GenerateResult {
  const domainRes = validateDomain(input.domain, input.wwwRedirect);
  if (!domainRes.ok) {
    return { ok: false, error: domainRes.error };
  }

  const upstreamRes = validateUpstream(input.upstream, 'upstream');
  if (!upstreamRes.ok) {
    return { ok: false, error: upstreamRes.error };
  }

  const pathRes = validatePathPrefix(input.pathPrefix, 'pathPrefix');
  if (!pathRes.ok) {
    return { ok: false, error: pathRes.error };
  }

  if (input.extraRoutes.length > MAX_EXTRA_ROUTES) {
    return { ok: false, error: { code: 'extra-limit', field: 'extraRoutes' } };
  }

  const seenPaths = new Set<string>([pathRes.path]);
  const validatedExtras: { path: string; upstream: string }[] = [];

  for (let i = 0; i < input.extraRoutes.length; i++) {
    const route = input.extraRoutes[i];
    const rPath = validatePathPrefix(route.path, 'extraRoutes', i);
    if (!rPath.ok) {
      return { ok: false, error: rPath.error };
    }
    if (seenPaths.has(rPath.path)) {
      return { ok: false, error: { code: 'path-duplicate', field: 'extraRoutes', routeIndex: i } };
    }
    const rUp = validateUpstream(route.upstream, 'extraRoutes', i);
    if (!rUp.ok) {
      return { ok: false, error: rUp.error };
    }
    seenPaths.add(rPath.path);
    validatedExtras.push({ path: rPath.path, upstream: rUp.upstream.url });
  }

  const uploadSize: UploadSize = UPLOAD_SIZES.includes(input.uploadSize) ? input.uploadSize : '50m';
  const timeout: ProxyTimeout = PROXY_TIMEOUTS.includes(input.timeout) ? input.timeout : 60;
  const safeInput: ProxyConfigInput = { ...input, uploadSize, timeout };

  const config =
    format === 'nginx'
      ? renderNginx(
          safeInput,
          domainRes.canonicalDomain,
          domainRes.redirectDomain,
          pathRes.path,
          upstreamRes.upstream.url,
          validatedExtras,
        )
      : renderCaddy(
          safeInput,
          domainRes.canonicalDomain,
          domainRes.redirectDomain,
          pathRes.path,
          upstreamRes.upstream.url,
          validatedExtras,
        );

  const filename = format === 'nginx' ? `${domainRes.canonicalDomain}.conf` : 'Caddyfile';
  return {
    ok: true,
    config,
    filename,
    format,
    canonicalDomain: domainRes.canonicalDomain,
    redirectDomain: domainRes.redirectDomain,
    normalizedPath: pathRes.path,
    normalizedUpstream: upstreamRes.upstream.url,
    lineCount: config.trimEnd().split('\n').length,
  };
}
