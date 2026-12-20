export type StatusClass = '1xx' | '2xx' | '3xx' | '4xx' | '5xx';
export type ClassFilter = 'all' | StatusClass;
export type SnippetTarget = 'http' | 'express' | 'fastapi' | 'go' | 'nginx';
export type SpecFamily = 'core' | 'webdav' | 'extension' | 'nonstandard';
export type ComparisonGroupId =
  | '401-vs-403'
  | '301-302-307-308'
  | '400-vs-422'
  | '502-503-504'
  | '200-201-204';

export type HttpStatusCode = {
  code: number;
  phrase: string;
  statusClass: StatusClass;
  rfc: string;
  specFamily: SpecFamily;
  common: boolean;
  cacheableByDefault: boolean;
  retryable: boolean;
  allowsBody: boolean;
  keyHeaders: string[];
  goConstant: string;
  summary: string;
  description: string;
  triggers: string[];
  fixes: string[];
  sampleHeaders: Record<string, string>;
  sampleBody: string;
  comparisonId?: ComparisonGroupId;
  keywords: string[];
};

export type StatusFilterOptions = {
  query: string;
  classFilter: ClassFilter;
  cacheableOnly: boolean;
  retryableOnly: boolean;
  commonOnly: boolean;
};

export type SearchValidationResult =
  | { ok: true; value: string }
  | { ok: false; error: 'query-too-long' };

export type ComparisonGroup = {
  id: ComparisonGroupId;
  label: string;
  codes: number[];
  note: string;
  methodPreserved: Record<number, string>;
  whenToUse: Record<number, string>;
};

export type CatalogStats = {
  showing: number;
  total: number;
  ratio: number;
  cacheableCount: number;
  retryableCount: number;
  commonCount: number;
};

export const MAX_QUERY_LENGTH = 120;

export const STATUS_CLASSES: readonly StatusClass[] = ['1xx', '2xx', '3xx', '4xx', '5xx'];

export const CLASS_FILTERS: readonly ClassFilter[] = ['all', '1xx', '2xx', '3xx', '4xx', '5xx'];

export const SNIPPET_TARGETS: readonly SnippetTarget[] = [
  'http',
  'express',
  'fastapi',
  'go',
  'nginx',
];

export const DEFAULT_SELECTED_CODE = 429;

export const DEFAULT_FILTER_OPTIONS: StatusFilterOptions = {
  query: '',
  classFilter: 'all',
  cacheableOnly: false,
  retryableOnly: false,
  commonOnly: false,
};

export const HTTP_STATUS_CODES: readonly HttpStatusCode[] = [
  // 1xx Informational
  {
    code: 100,
    phrase: 'Continue',
    statusClass: '1xx',
    rfc: 'RFC 9110 §15.2.1',
    specFamily: 'core',
    common: false,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: false,
    keyHeaders: ['Expect'],
    goConstant: 'http.StatusContinue',
    summary: 'Initial request headers received; client should proceed to send the request body.',
    description:
      'Sent when a client includes Expect: 100-continue before uploading a large payload so the server can reject unauthorized or oversized requests before bandwidth is wasted.',
    triggers: [
      'Large file uploads using curl or SDKs that send Expect: 100-continue automatically',
      'Streaming PUT or POST uploads through reverse proxies',
    ],
    fixes: [
      'Ensure proxies forward 100 Continue interim responses without stalling',
      'If rejected early, respond with 401, 403, or 413 instead of 100',
    ],
    sampleHeaders: {},
    sampleBody: '',
    keywords: ['interim', 'expect', 'upload', 'continue', 'headers'],
  },
  {
    code: 101,
    phrase: 'Switching Protocols',
    statusClass: '1xx',
    rfc: 'RFC 9110 §15.2.2',
    specFamily: 'core',
    common: true,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: false,
    keyHeaders: ['Upgrade', 'Connection', 'Sec-WebSocket-Accept'],
    goConstant: 'http.StatusSwitchingProtocols',
    summary: 'Server agrees to switch the connection to the protocol requested in Upgrade.',
    description:
      'Most commonly seen during the HTTP/1.1 WebSocket opening handshake when upgrading from HTTP to ws:// or wss://.',
    triggers: [
      'Establishing a WebSocket connection from a browser or mobile client',
      'Upgrading a plain HTTP/1.1 connection to h2c',
    ],
    fixes: [
      'Verify your reverse proxy passes Upgrade and Connection headers (e.g. proxy_http_version 1.1)',
      'Check Sec-WebSocket-Accept matches the SHA-1 hash of the client key plus GUID',
    ],
    sampleHeaders: {
      Upgrade: 'websocket',
      Connection: 'Upgrade',
      'Sec-WebSocket-Accept': 's3pPLMBiTxaQ9kYGzzhZRbK+xOo=',
    },
    sampleBody: '',
    keywords: ['websocket', 'upgrade', 'ws', 'wss', 'handshake', 'protocol'],
  },
  {
    code: 102,
    phrase: 'Processing',
    statusClass: '1xx',
    rfc: 'RFC 2518 §10.1',
    specFamily: 'webdav',
    common: false,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: false,
    keyHeaders: [],
    goConstant: 'http.StatusProcessing',
    summary: 'Server accepted a WebDAV request and is still working on it.',
    description:
      'Legacy WebDAV interim response intended to prevent client timeouts during long multi-resource operations. Deprecated in modern WebDAV and HTTP/2+ stacks.',
    triggers: [
      'Legacy WebDAV servers running long COPY, MOVE, or PROPPATCH operations',
    ],
    fixes: [
      'For modern APIs, return 202 Accepted with a polling URL instead of 102',
    ],
    sampleHeaders: {},
    sampleBody: '',
    keywords: ['webdav', 'deprecated', 'interim', 'long-running', 'timeout'],
  },
  {
    code: 103,
    phrase: 'Early Hints',
    statusClass: '1xx',
    rfc: 'RFC 8297 §2',
    specFamily: 'extension',
    common: false,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: false,
    keyHeaders: ['Link'],
    goConstant: 'http.StatusEarlyHints',
    summary: 'Sends preliminary Link headers before the final response is ready.',
    description:
      'Allows CDNs and servers to tell browsers to preload critical CSS, fonts, or preconnect to origins while the origin server is still rendering the HTML document.',
    triggers: [
      'CDN edge servers (such as Cloudflare) returning cached preload Link headers during TTFB',
      'SSR frameworks warming critical stylesheets and JavaScript modules early',
    ],
    fixes: [
      'Include only stable, high-priority Link preload/preconnect assets in 103 responses',
      'Ensure clients gracefully ignore 103 when using HTTP/1.1 intermediaries',
    ],
    sampleHeaders: {
      Link: '</assets/app.css>; rel=preload; as=style',
    },
    sampleBody: '',
    keywords: ['preload', 'link', 'performance', 'cdn', 'ttfb', 'early hints'],
  },

  // 2xx Success
  {
    code: 200,
    phrase: 'OK',
    statusClass: '2xx',
    rfc: 'RFC 9110 §15.3.1',
    specFamily: 'core',
    common: true,
    cacheableByDefault: true,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Content-Type', 'Cache-Control', 'ETag'],
    goConstant: 'http.StatusOK',
    summary: 'Request succeeded and the response contains the requested representation or result.',
    description:
      'Standard success response for GET, HEAD, PUT, PATCH, and RPC-style POST requests. Cacheable by default for GET/HEAD unless Cache-Control or Vary forbids it.',
    triggers: [
      'GET endpoint returning a JSON resource or list',
      'POST search/query endpoint returning matched records',
      'Health check returning service status',
    ],
    fixes: [
      'Return 201 Created when a POST creates a new addressable resource',
      'Return 204 No Content when an action succeeds with no response body',
      'Add explicit Cache-Control headers on private or user-specific JSON responses',
    ],
    sampleHeaders: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=60',
    },
    sampleBody: '{"status":"ok","items":[]}',
    comparisonId: '200-201-204',
    keywords: ['success', 'ok', 'get', 'json', 'healthy', 'response'],
  },
  {
    code: 201,
    phrase: 'Created',
    statusClass: '2xx',
    rfc: 'RFC 9110 §15.3.2',
    specFamily: 'core',
    common: true,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Location', 'ETag', 'Content-Type'],
    goConstant: 'http.StatusCreated',
    summary: 'Request succeeded and led to one or more new resources being created.',
    description:
      'Canonical response for POST (or PUT creating a new resource) in REST APIs. Include a Location header pointing to the newly created resource URI.',
    triggers: [
      'POST /v1/orders creating a new order record',
      'POST /v1/users registering a new account',
      'PUT /v1/files/report.pdf uploading a brand-new file',
    ],
    fixes: [
      'Set the Location header to the canonical URL of the newly created resource',
      'Return the created object representation (or ID) in the response body',
      'Use 202 Accepted instead if creation happens asynchronously in a queue',
    ],
    sampleHeaders: {
      'Content-Type': 'application/json; charset=utf-8',
      Location: '/v1/orders/ord_1042',
    },
    sampleBody: '{"id":"ord_1042","status":"created"}',
    comparisonId: '200-201-204',
    keywords: ['created', 'post', 'rest', 'new resource', 'location'],
  },
  {
    code: 202,
    phrase: 'Accepted',
    statusClass: '2xx',
    rfc: 'RFC 9110 §15.3.3',
    specFamily: 'core',
    common: true,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Location', 'Retry-After'],
    goConstant: 'http.StatusAccepted',
    summary: 'Request accepted for asynchronous processing, but processing is not yet complete.',
    description:
      'Ideal for background jobs, webhooks, video transcoding, or batch exports where blocking the HTTP request until completion would time out.',
    triggers: [
      'Queueing an email broadcast, PDF generation, or data export job',
      'Webhook receivers acknowledging delivery before running slow downstream logic',
    ],
    fixes: [
      'Return a job ID and status endpoint URL in Location or the JSON body',
      'Include Retry-After to advise clients how often to poll job status',
    ],
    sampleHeaders: {
      'Content-Type': 'application/json; charset=utf-8',
      Location: '/v1/jobs/job_89',
      'Retry-After': '5',
    },
    sampleBody: '{"jobId":"job_89","status":"queued"}',
    keywords: ['async', 'queued', 'background', 'job', 'webhook', 'polling'],
  },
  {
    code: 203,
    phrase: 'Non-Authoritative Information',
    statusClass: '2xx',
    rfc: 'RFC 9110 §15.3.4',
    specFamily: 'core',
    common: false,
    cacheableByDefault: true,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Content-Type', 'Cache-Control'],
    goConstant: 'http.StatusNonAuthoritativeInfo',
    summary: 'Payload succeeded but was modified by a transforming proxy or intermediary.',
    description:
      'Signals that the metadata or body came from a mirror, gateway, or transforming proxy rather than verbatim from the origin server.',
    triggers: [
      'API gateways transforming or filtering fields on an upstream 200 response',
      'Caching mirrors serving modified representations',
    ],
    fixes: [
      'Use 200 OK when returning unmodified origin responses',
      'Document any fields altered or stripped by the gateway',
    ],
    sampleHeaders: {
      'Content-Type': 'application/json; charset=utf-8',
    },
    sampleBody: '{"data":"transformed-by-proxy"}',
    keywords: ['proxy', 'mirror', 'transformed', 'non-authoritative', 'cacheable'],
  },
  {
    code: 204,
    phrase: 'No Content',
    statusClass: '2xx',
    rfc: 'RFC 9110 §15.3.5',
    specFamily: 'core',
    common: true,
    cacheableByDefault: true,
    retryable: false,
    allowsBody: false,
    keyHeaders: ['ETag', 'Access-Control-Allow-Origin'],
    goConstant: 'http.StatusNoContent',
    summary: 'Request succeeded, and the server intentionally returns no response body.',
    description:
      'Standard response for DELETE actions, CORS OPTIONS preflight responses, and PUT/PATCH updates where the client does not need the resource echoed back.',
    triggers: [
      'DELETE /v1/sessions/current logging out a user',
      'OPTIONS preflight responses for CORS checks',
      'PATCH request updating state with no body required',
    ],
    fixes: [
      'Never include a response body or JSON.parse() a 204 response on the client',
      'Omit Content-Type when there is no payload',
    ],
    sampleHeaders: {
      'Access-Control-Allow-Origin': 'https://app.example.com',
    },
    sampleBody: '',
    comparisonId: '200-201-204',
    keywords: ['empty', 'delete', 'preflight', 'options', 'cors', 'no body'],
  },
  {
    code: 205,
    phrase: 'Reset Content',
    statusClass: '2xx',
    rfc: 'RFC 9110 §15.3.6',
    specFamily: 'core',
    common: false,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: false,
    keyHeaders: [],
    goConstant: 'http.StatusResetContent',
    summary: 'Request succeeded; client should reset the document view or form that sent it.',
    description:
      'Tells user agents to clear form inputs, reset canvas state, or refresh the view without returning a message body.',
    triggers: [
      'Data-entry workflows instructing the client UI to reset form state after submission',
    ],
    fixes: [
      'Do not send a message body with 205',
      'Prefer 204 No Content for standard API deletes and updates',
    ],
    sampleHeaders: {},
    sampleBody: '',
    keywords: ['reset', 'form', 'clear', 'no body'],
  },
  {
    code: 206,
    phrase: 'Partial Content',
    statusClass: '2xx',
    rfc: 'RFC 9110 §15.3.7',
    specFamily: 'core',
    common: true,
    cacheableByDefault: true,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Content-Range', 'Accept-Ranges', 'ETag', 'Content-Length'],
    goConstant: 'http.StatusPartialContent',
    summary: 'Server delivered only the byte range(s) requested via the Range header.',
    description:
      'Powers video/audio scrubbing, resumable file downloads, and parallel chunked downloads across CDNs and object storage.',
    triggers: [
      'HTML5 video player sending Range: bytes=0-1048575',
      'Resuming an interrupted download from an object store',
    ],
    fixes: [
      'Always include a valid Content-Range header (e.g. bytes 0-1023/20480)',
      'Return 416 Range Not Satisfiable if the requested range exceeds file size',
    ],
    sampleHeaders: {
      'Content-Type': 'video/mp4',
      'Content-Range': 'bytes 0-1023/20480',
      'Accept-Ranges': 'bytes',
      'Content-Length': '1024',
    },
    sampleBody: '<binary byte range 0-1023>',
    keywords: ['range', 'streaming', 'video', 'chunk', 'resume', 'partial'],
  },
  {
    code: 207,
    phrase: 'Multi-Status',
    statusClass: '2xx',
    rfc: 'RFC 4918 §11.1',
    specFamily: 'webdav',
    common: false,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Content-Type'],
    goConstant: 'http.StatusMultiStatus',
    summary: 'Conveys status codes for multiple independent resources in a single response body.',
    description:
      'Defined by WebDAV (typically returning XML) and occasionally reused by batch REST APIs when some items succeed while others fail.',
    triggers: [
      'WebDAV PROPFIND, CalDAV, or CardDAV sync requests',
      'Batch/bulk API endpoints returning mixed per-item statuses',
    ],
    fixes: [
      'Inspect individual status entries inside the response body; HTTP 207 does not mean every item succeeded',
      'Set Content-Type to application/xml or application/json matching the payload',
    ],
    sampleHeaders: {
      'Content-Type': 'application/json; charset=utf-8',
    },
    sampleBody: '{"results":[{"id":1,"status":200},{"id":2,"status":404}]}',
    keywords: ['webdav', 'batch', 'bulk', 'caldav', 'partial failure', 'multi-status'],
  },
  {
    code: 208,
    phrase: 'Already Reported',
    statusClass: '2xx',
    rfc: 'RFC 5842 §7.1',
    specFamily: 'webdav',
    common: false,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['DAV'],
    goConstant: 'http.StatusAlreadyReported',
    summary: 'Avoids repeating WebDAV binding members already enumerated in an earlier 207 response.',
    description:
      'Used inside DAV multistatus responses to prevent duplicating already-listed collection members when cyclic bindings exist.',
    triggers: ['WebDAV collections containing symbolic bindings or loops'],
    fixes: ['Use standard 200 or 409 Conflict for non-WebDAV duplicate resource checks'],
    sampleHeaders: {
      'Content-Type': 'application/xml; charset=utf-8',
    },
    sampleBody: '<multistatus/>',
    keywords: ['webdav', 'binding', 'duplicate', 'multistatus'],
  },
  {
    code: 226,
    phrase: 'IM Used',
    statusClass: '2xx',
    rfc: 'RFC 3229 §10.4.1',
    specFamily: 'extension',
    common: false,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['IM', 'A-IM', 'ETag'],
    goConstant: 'http.StatusIMUsed',
    summary: 'GET succeeded and the body represents one or more instance manipulations applied to it.',
    description:
      'Supports HTTP delta encoding where a server sends only the diff relative to a cached version requested via A-IM.',
    triggers: ['Specialized HTTP delta-encoding proxies or feed synchronization clients'],
    fixes: ['Confirm the client sent A-IM and understands the IM encoding returned'],
    sampleHeaders: {
      IM: 'vcdiff',
      'Content-Type': 'application/octet-stream',
    },
    sampleBody: '<delta payload>',
    keywords: ['delta', 'diff', 'instance manipulation', 'a-im'],
  },

  // 3xx Redirection
  {
    code: 300,
    phrase: 'Multiple Choices',
    statusClass: '3xx',
    rfc: 'RFC 9110 §15.4.1',
    specFamily: 'core',
    common: false,
    cacheableByDefault: true,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Location', 'Link'],
    goConstant: 'http.StatusMultipleChoices',
    summary: 'Target resource has multiple representations or URLs; agent or user must choose one.',
    description:
      'Rarely used in modern APIs, which typically negotiate formats automatically via Accept headers and Content-Type.',
    triggers: ['Ambiguous resource identifiers offering multiple formats or languages'],
    fixes: [
      'Use HTTP content negotiation (Accept header) or return structured links in JSON with 200 OK',
    ],
    sampleHeaders: {
      'Content-Type': 'application/json; charset=utf-8',
      Location: '/v1/docs/guide.json',
    },
    sampleBody: '{"choices":["/v1/docs/guide.json","/v1/docs/guide.xml"]}',
    keywords: ['choices', 'negotiation', 'ambiguous', 'redirect', 'cacheable'],
  },
  {
    code: 301,
    phrase: 'Moved Permanently',
    statusClass: '3xx',
    rfc: 'RFC 9110 §15.4.2',
    specFamily: 'core',
    common: true,
    cacheableByDefault: true,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Location', 'Cache-Control'],
    goConstant: 'http.StatusMovedPermanently',
    summary: 'Resource permanently moved to the Location URI; clients may switch POST to GET.',
    description:
      'The classic SEO and URL migration redirect. Search engines transfer ranking signals to the new URI and browsers cache it aggressively. Historical clients often convert POST/PUT to GET.',
    triggers: [
      'HTTP to HTTPS or www to apex domain canonicalization',
      'Permanent documentation or blog slug migrations',
    ],
    fixes: [
      'Use 308 Permanent Redirect instead if POST/PUT/DELETE methods and bodies must be preserved',
      'Avoid redirect chains (A → B → C); point directly to the final canonical URL',
      'Always include an absolute or valid relative Location header',
    ],
    sampleHeaders: {
      Location: 'https://api.example.com/v2/items',
      'Cache-Control': 'public, max-age=86400',
    },
    sampleBody: 'Moved Permanently to https://api.example.com/v2/items',
    comparisonId: '301-302-307-308',
    keywords: ['permanent', 'redirect', 'seo', 'canonical', 'location', 'cacheable'],
  },
  {
    code: 302,
    phrase: 'Found',
    statusClass: '3xx',
    rfc: 'RFC 9110 §15.4.3',
    specFamily: 'core',
    common: true,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Location', 'Cache-Control'],
    goConstant: 'http.StatusFound',
    summary: 'Resource temporarily resides at another URI; browsers commonly change POST to GET.',
    description:
      'Widely used for temporary redirects, OAuth login redirects, and Post/Redirect/Get flows. Not cached by default unless Cache-Control specifies freshness.',
    triggers: [
      'Redirecting unauthenticated browser users to a login page or OAuth provider',
      'Temporary A/B tests, geo-routing, or maintenance redirects',
    ],
    fixes: [
      'Use 303 See Other explicitly for Post/Redirect/Get form submissions',
      'Use 307 Temporary Redirect for API endpoints where POST/PUT must stay POST/PUT',
      'Check CORS — cross-origin fetch requests often fail on unexpected login 302 redirects',
    ],
    sampleHeaders: {
      Location: 'https://auth.example.com/login',
      'Cache-Control': 'no-store',
    },
    sampleBody: 'Found. Redirecting to https://auth.example.com/login',
    comparisonId: '301-302-307-308',
    keywords: ['temporary', 'redirect', 'found', 'oauth', 'login', 'location'],
  },
  {
    code: 303,
    phrase: 'See Other',
    statusClass: '3xx',
    rfc: 'RFC 9110 §15.4.4',
    specFamily: 'core',
    common: true,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Location'],
    goConstant: 'http.StatusSeeOther',
    summary: 'Directs the client to fetch a different URI using GET (Post/Redirect/Get pattern).',
    description:
      'Guarantees the follow-up request uses GET regardless of whether the original request was POST, PUT, or DELETE. Prevents duplicate form submissions on browser refresh.',
    triggers: [
      'Redirecting a user to a confirmation or receipt page after submitting a POST form',
      'Async API returning a status URI to retrieve with GET',
    ],
    fixes: [
      'Ensure the Location URL accepts GET requests',
      'Use 307 Temporary Redirect if you need the client to resend the original method and body',
    ],
    sampleHeaders: {
      Location: '/orders/ord_1042/receipt',
    },
    sampleBody: 'See Other: /orders/ord_1042/receipt',
    keywords: ['prg', 'post-redirect-get', 'redirect', 'get', 'form'],
  },
  {
    code: 304,
    phrase: 'Not Modified',
    statusClass: '3xx',
    rfc: 'RFC 9110 §15.4.5',
    specFamily: 'core',
    common: true,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: false,
    keyHeaders: ['ETag', 'Cache-Control', 'Vary', 'Date'],
    goConstant: 'http.StatusNotModified',
    summary: 'Cached representation is still fresh; reuse local copy without downloading a body.',
    description:
      'Response to conditional GET/HEAD requests carrying If-None-Match or If-Modified-Since. Saves bandwidth by telling the client its cached version matches the server.',
    triggers: [
      'Browser revalidating JS/CSS bundles with ETag / If-None-Match',
      'API clients polling an endpoint with If-Modified-Since',
    ],
    fixes: [
      'Never send a response body with 304',
      'Include ETag, Cache-Control, Date, and Vary headers matching what 200 OK would send',
      'Note: fetch() automatically handles 304 and exposes 200 OK when using browser HTTP cache',
    ],
    sampleHeaders: {
      ETag: '"v4-a1b2c3d4"',
      'Cache-Control': 'public, max-age=300',
    },
    sampleBody: '',
    keywords: ['cache', 'etag', 'if-none-match', 'if-modified-since', 'conditional', 'revalidation'],
  },
  {
    code: 305,
    phrase: 'Use Proxy',
    statusClass: '3xx',
    rfc: 'RFC 9110 §15.4.6',
    specFamily: 'core',
    common: false,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: false,
    keyHeaders: ['Location'],
    goConstant: 'http.StatusUseProxy',
    summary: 'Deprecated redirect requiring access through a proxy listed in Location.',
    description:
      'Deprecated due to security concerns regarding in-band configuration of proxies. Modern browsers ignore this status code.',
    triggers: ['Legacy HTTP/1.0/1.1 appliances from deprecated configurations'],
    fixes: ['Configure proxies out-of-band via system/PAC/VPN settings instead of returning 305'],
    sampleHeaders: {},
    sampleBody: '',
    keywords: ['deprecated', 'proxy', 'unused'],
  },
  {
    code: 306,
    phrase: 'Unused',
    statusClass: '3xx',
    rfc: 'RFC 9110 §15.4.7',
    specFamily: 'core',
    common: false,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: false,
    keyHeaders: [],
    goConstant: '306',
    summary: 'Reserved and unused status code (formerly Switch Proxy).',
    description:
      'No longer defined or used in HTTP semantics, though reserved in the IANA registry so it is not reassigned.',
    triggers: ['Rare test suites checking complete status code registries'],
    fixes: ['Never emit 306 in production APIs; use 302, 303, or 307 instead'],
    sampleHeaders: {},
    sampleBody: '',
    keywords: ['reserved', 'unused', 'switch proxy'],
  },
  {
    code: 307,
    phrase: 'Temporary Redirect',
    statusClass: '3xx',
    rfc: 'RFC 9110 §15.4.8',
    specFamily: 'core',
    common: true,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Location', 'Cache-Control'],
    goConstant: 'http.StatusTemporaryRedirect',
    summary: 'Temporary redirect that strictly preserves HTTP method and request body.',
    description:
      'Modern replacement for 302 when APIs need a temporary redirect without turning a POST, PUT, or DELETE into a GET. Browsers also emit 307 internally for HSTS upgrades.',
    triggers: [
      'Temporary API gateway routing or blue/green traffic switch on POST/PUT endpoints',
      'Chrome internal HSTS upgrade from http:// to https:// (shown as 307 Internal Redirect)',
    ],
    fixes: [
      'Verify the target Location accepts the exact same HTTP method and body',
      'Use 308 Permanent Redirect if the move is permanent',
    ],
    sampleHeaders: {
      Location: 'https://staging-api.example.com/v1/webhooks',
      'Cache-Control': 'no-store',
    },
    sampleBody: 'Temporary Redirect to https://staging-api.example.com/v1/webhooks',
    comparisonId: '301-302-307-308',
    keywords: ['temporary', 'redirect', 'hsts', 'preserve method', 'post', 'location'],
  },
  {
    code: 308,
    phrase: 'Permanent Redirect',
    statusClass: '3xx',
    rfc: 'RFC 9110 §15.4.9',
    specFamily: 'core',
    common: true,
    cacheableByDefault: true,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Location', 'Cache-Control'],
    goConstant: 'http.StatusPermanentRedirect',
    summary: 'Permanent redirect that strictly preserves HTTP method and request body.',
    description:
      'The method-safe counterpart to 301. Clients must resend POST/PUT/DELETE with the same body to the new URL. Cacheable by default.',
    triggers: [
      'Trailing-slash normalization or HTTP-to-HTTPS redirect for REST/GraphQL APIs',
      'Permanent API version or hostname migration for webhook receivers',
    ],
    fixes: [
      'Prefer 308 over 301 for API routes so POST/PUT payloads are never silently converted to GET',
      'Avoid redirecting preflight OPTIONS requests (browsers reject CORS preflights that redirect)',
    ],
    sampleHeaders: {
      Location: 'https://api.example.com/v2/webhooks',
      'Cache-Control': 'public, max-age=86400',
    },
    sampleBody: 'Permanent Redirect to https://api.example.com/v2/webhooks',
    comparisonId: '301-302-307-308',
    keywords: ['permanent', 'redirect', 'preserve method', 'api', 'location', 'cacheable'],
  },

  // 4xx Client Error
  {
    code: 400,
    phrase: 'Bad Request',
    statusClass: '4xx',
    rfc: 'RFC 9110 §15.5.1',
    specFamily: 'core',
    common: true,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Content-Type'],
    goConstant: 'http.StatusBadRequest',
    summary: 'Server cannot process the request due to malformed syntax or invalid framing.',
    description:
      'Catch-all client error for broken JSON, missing required headers, invalid query parameter types, or deceptive routing.',
    triggers: [
      'Malformed JSON syntax in request body',
      'Invalid query parameter format (e.g. ?limit=abc)',
      'Missing required query param or malformed Host header',
    ],
    fixes: [
      'Return structured error JSON describing the exact field or syntax failure',
      'Use 422 Unprocessable Content if JSON syntax is valid but domain/schema validation failed',
      'Do not retry blindly — fix the client request payload first',
    ],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
    },
    sampleBody: '{"title":"Bad Request","detail":"Invalid JSON at position 14"}',
    comparisonId: '400-vs-422',
    keywords: ['syntax', 'malformed', 'invalid json', 'bad request', 'validation'],
  },
  {
    code: 401,
    phrase: 'Unauthorized',
    statusClass: '4xx',
    rfc: 'RFC 9110 §15.5.2',
    specFamily: 'core',
    common: true,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['WWW-Authenticate', 'Content-Type'],
    goConstant: 'http.StatusUnauthorized',
    summary: 'Authentication is required or failed (actually means "Unauthenticated").',
    description:
      'Despite its historical name, 401 means the server does not know who you are: credentials are missing, expired, malformed, or revoked. RFC 9110 requires a WWW-Authenticate header.',
    triggers: [
      'Missing Authorization: Bearer <token> header',
      'Expired or invalid JWT signature / API key',
      'Invalid username or password on login endpoint',
    ],
    fixes: [
      'Include a WWW-Authenticate challenge header (e.g. Bearer realm="api")',
      'Refresh the access token or prompt the user to sign in again',
      'Return 403 Forbidden instead if the user IS authenticated but lacks permission',
    ],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
      'WWW-Authenticate': 'Bearer realm="api", error="invalid_token"',
    },
    sampleBody: '{"title":"Unauthorized","detail":"Access token has expired"}',
    comparisonId: '401-vs-403',
    keywords: ['auth', 'unauthenticated', 'jwt', 'token', 'expired', 'login', 'bearer'],
  },
  {
    code: 402,
    phrase: 'Payment Required',
    statusClass: '4xx',
    rfc: 'RFC 9110 §15.5.3',
    specFamily: 'core',
    common: false,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Content-Type'],
    goConstant: 'http.StatusPaymentRequired',
    summary: 'Reserved for future payment flows; adopted by SaaS APIs for billing or quota blocks.',
    description:
      'Originally reserved for digital cash systems, 402 is now widely used by APIs and SaaS platforms when a subscription expires, credits run out, or a paid feature is locked.',
    triggers: [
      'API credit balance depleted or overdue invoice',
      'Account exceeded monthly paid tier quota',
    ],
    fixes: [
      'Return a clear error code and billing URL so clients can direct users to upgrade',
      'Use 429 Too Many Requests for temporary rate-limit bursts rather than unpaid plans',
    ],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
    },
    sampleBody: '{"title":"Payment Required","detail":"Monthly API credits exhausted"}',
    keywords: ['billing', 'payment', 'subscription', 'credits', 'quota'],
  },
  {
    code: 403,
    phrase: 'Forbidden',
    statusClass: '4xx',
    rfc: 'RFC 9110 §15.5.4',
    specFamily: 'core',
    common: true,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Content-Type'],
    goConstant: 'http.StatusForbidden',
    summary: 'Server understood the request and identity, but refuses to authorize access.',
    description:
      'Unlike 401, re-authenticating with the same account will not help. The authenticated caller lacks the required role, scope, IP allowlist match, or CSRF token.',
    triggers: [
      'Valid JWT missing an admin or write scope (RBAC failure)',
      'Blocked by WAF, IP allowlist, or invalid CSRF token',
      'Accessing another tenant or user resource without permission',
    ],
    fixes: [
      'Verify user roles, OAuth scopes, and resource ownership policies',
      'Do not leak sensitive resource existence; consider 404 if hiding private IDs is required',
      'Check WAF rules, CORS origin policies, and signed URL expirations',
    ],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
    },
    sampleBody: '{"title":"Forbidden","detail":"Missing required scope: orders:write"}',
    comparisonId: '401-vs-403',
    keywords: ['permission', 'rbac', 'scope', 'access denied', 'waf', 'csrf', 'authorization'],
  },
  {
    code: 404,
    phrase: 'Not Found',
    statusClass: '4xx',
    rfc: 'RFC 9110 §15.5.5',
    specFamily: 'core',
    common: true,
    cacheableByDefault: true,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Content-Type', 'Cache-Control'],
    goConstant: 'http.StatusNotFound',
    summary: 'Server cannot find the requested resource or chooses not to disclose it.',
    description:
      'Indicates the endpoint path or resource ID does not exist right now. Cacheable by default in shared caches unless Cache-Control restricts it.',
    triggers: [
      'Unknown URL path, typo in API version (/v1 vs /v2), or missing SPA rewrite rule',
      'Resource ID deleted or never created in the database',
      'Hiding unauthorized private records to prevent ID enumeration',
    ],
    fixes: [
      'Double-check route registration, base path, and trailing slashes',
      'Add a short Cache-Control TTL on dynamic 404s so newly created records appear quickly',
      'Use 410 Gone if the resource was permanently removed and should be de-indexed',
    ],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
      'Cache-Control': 'no-cache',
    },
    sampleBody: '{"title":"Not Found","detail":"Order ord_999 does not exist"}',
    keywords: ['missing', 'not found', 'route', '404', 'deleted', 'cacheable'],
  },
  {
    code: 405,
    phrase: 'Method Not Allowed',
    statusClass: '4xx',
    rfc: 'RFC 9110 §15.5.6',
    specFamily: 'core',
    common: true,
    cacheableByDefault: true,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Allow'],
    goConstant: 'http.StatusMethodNotAllowed',
    summary: 'HTTP method is recognized by the server but not supported on this resource.',
    description:
      'Per RFC 9110, the server MUST send an Allow header listing the supported HTTP methods for the target resource.',
    triggers: [
      'Sending GET to a POST-only endpoint (or DELETE to a read-only collection)',
      'A 301/302 redirect converting POST into GET on a POST-only route',
      'Server rejecting OPTIONS during CORS preflight',
    ],
    fixes: [
      'Return the Allow header (e.g. Allow: GET, HEAD, OPTIONS)',
      'Check if an upstream redirect downgraded POST to GET',
      'Use 501 Not Implemented only if the server does not implement the method anywhere',
    ],
    sampleHeaders: {
      Allow: 'GET, HEAD, OPTIONS',
      'Content-Type': 'application/problem+json',
    },
    sampleBody: '{"title":"Method Not Allowed","detail":"Use GET or HEAD for this resource"}',
    keywords: ['method', 'allow', 'post', 'get', 'options', 'cacheable'],
  },
  {
    code: 406,
    phrase: 'Not Acceptable',
    statusClass: '4xx',
    rfc: 'RFC 9110 §15.5.7',
    specFamily: 'core',
    common: false,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Content-Type', 'Vary'],
    goConstant: 'http.StatusNotAcceptable',
    summary: 'Server cannot produce a response matching the client Accept negotiation headers.',
    description:
      'Triggered during proactive content negotiation when the client requests a media type, language, or encoding the server does not offer.',
    triggers: [
      'Client sends Accept: application/xml to a JSON-only API',
      'Unsupported Accept-Language or Accept-Encoding requirement',
    ],
    fixes: [
      'Verify the client Accept header includes a supported format (e.g. application/json)',
      'List available media types in the 406 error payload',
    ],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
      Vary: 'Accept',
    },
    sampleBody: '{"title":"Not Acceptable","supported":["application/json"]}',
    keywords: ['accept', 'content negotiation', 'media type', 'xml', 'json'],
  },
  {
    code: 407,
    phrase: 'Proxy Authentication Required',
    statusClass: '4xx',
    rfc: 'RFC 9110 §15.5.8',
    specFamily: 'core',
    common: false,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Proxy-Authenticate'],
    goConstant: 'http.StatusProxyAuthRequired',
    summary: 'Client must first authenticate with an outbound HTTP proxy.',
    description:
      'Analogous to 401 Unauthorized, except the challenge is issued by an intermediary corporate or forward proxy rather than the origin server.',
    triggers: [
      'Corporate network proxy blocking outbound API calls lacking Proxy-Authorization',
      'Misconfigured HTTP_PROXY / HTTPS_PROXY credentials in CI or containers',
    ],
    fixes: [
      'Supply valid Proxy-Authorization credentials or bypass the proxy via NO_PROXY',
      'Include Proxy-Authenticate when implementing a forward proxy',
    ],
    sampleHeaders: {
      'Proxy-Authenticate': 'Basic realm="corporate-proxy"',
    },
    sampleBody: 'Proxy authentication required',
    keywords: ['proxy', 'authenticate', 'corporate', 'forward proxy'],
  },
  {
    code: 408,
    phrase: 'Request Timeout',
    statusClass: '4xx',
    rfc: 'RFC 9110 §15.5.9',
    specFamily: 'core',
    common: true,
    cacheableByDefault: false,
    retryable: true,
    allowsBody: true,
    keyHeaders: ['Connection'],
    goConstant: 'http.StatusRequestTimeout',
    summary: 'Server closed an idle connection because the full request did not arrive in time.',
    description:
      'Clients may safely repeat the request (with idempotency awareness) without modification. Commonly sent with Connection: close.',
    triggers: [
      'Slow or stalled mobile network upload',
      'Server keep-alive race where client reuses a socket just as server closes it',
    ],
    fixes: [
      'Retry with jittered exponential backoff (use idempotency keys for non-idempotent POSTs)',
      'Align client idle connection pool timeout slightly below the server keep-alive timeout',
    ],
    sampleHeaders: {
      Connection: 'close',
      'Content-Type': 'application/problem+json',
    },
    sampleBody: '{"title":"Request Timeout","detail":"Client request did not finish in time"}',
    keywords: ['timeout', 'retryable', 'keep-alive', 'slow upload', 'idle'],
  },
  {
    code: 409,
    phrase: 'Conflict',
    statusClass: '4xx',
    rfc: 'RFC 9110 §15.5.10',
    specFamily: 'core',
    common: true,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Content-Type', 'ETag'],
    goConstant: 'http.StatusConflict',
    summary: 'Request conflicts with the current state of the target resource.',
    description:
      'Standard code for unique constraint violations, optimistic concurrency conflicts, or illegal state machine transitions.',
    triggers: [
      'Registering an email address or username that already exists',
      'Updating an outdated document version (stale revision/ETag conflict)',
      'Trying to cancel an order that has already shipped',
    ],
    fixes: [
      'Return the conflicting field or current state so the client can reconcile',
      'Re-fetch the latest resource version before prompting or retrying the edit',
    ],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
    },
    sampleBody: '{"title":"Conflict","detail":"An account with this email already exists"}',
    keywords: ['duplicate', 'conflict', 'unique', 'optimistic lock', 'state'],
  },
  {
    code: 410,
    phrase: 'Gone',
    statusClass: '4xx',
    rfc: 'RFC 9110 §15.5.11',
    specFamily: 'core',
    common: false,
    cacheableByDefault: true,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Content-Type', 'Cache-Control'],
    goConstant: 'http.StatusGone',
    summary: 'Resource is permanently removed and will not return.',
    description:
      'Stronger signal than 404 Not Found. Tells search crawlers and API consumers to drop bookmarks, purge caches, and remove links permanently. Cacheable by default.',
    triggers: [
      'Retired API endpoints after a deprecation window',
      'Permanently purged products or expired one-time download links',
    ],
    fixes: [
      'Use 301/308 if a direct replacement URL exists',
      'Include deprecation notes and migration links in the response body',
    ],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
      'Cache-Control': 'public, max-age=86400',
    },
    sampleBody: '{"title":"Gone","detail":"API v1 was retired on 2026-01-01"}',
    keywords: ['deleted', 'retired', 'deprecated', 'permanent', 'seo', 'cacheable'],
  },
  {
    code: 411,
    phrase: 'Length Required',
    statusClass: '4xx',
    rfc: 'RFC 9110 §15.5.12',
    specFamily: 'core',
    common: false,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Content-Length'],
    goConstant: 'http.StatusLengthRequired',
    summary: 'Server requires an explicit Content-Length header on the request.',
    description:
      'Occurs when a server or gateway rejects Transfer-Encoding: chunked or empty-length POST/PUT requests without Content-Length.',
    triggers: [
      'Streaming HTTP/1.1 uploads to servers or CDNs that disallow chunked encoding',
      'Proxy stripping Content-Length on a POST/PUT request',
    ],
    fixes: [
      'Buffer the payload or compute and send the exact Content-Length header in bytes',
    ],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
    },
    sampleBody: '{"title":"Length Required","detail":"Provide a valid Content-Length header"}',
    keywords: ['content-length', 'chunked', 'upload', 'length'],
  },
  {
    code: 412,
    phrase: 'Precondition Failed',
    statusClass: '4xx',
    rfc: 'RFC 9110 §15.5.13',
    specFamily: 'core',
    common: false,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['ETag', 'If-Match', 'If-Unmodified-Since'],
    goConstant: 'http.StatusPreconditionFailed',
    summary: 'One or more conditional request headers evaluated to false on the server.',
    description:
      'Protects against lost updates during concurrent edits when clients send If-Match: "<etag>" or If-Unmodified-Since.',
    triggers: [
      'PUT/PATCH request sending a stale ETag in If-Match after another user edited the item',
      'S3/object storage conditional upload failing an If-None-Match: * check',
    ],
    fixes: [
      'Fetch the latest resource and ETag, merge changes, and re-submit',
    ],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
      ETag: '"v5-99aa11bb"',
    },
    sampleBody: '{"title":"Precondition Failed","detail":"ETag mismatch; reload latest version"}',
    keywords: ['etag', 'if-match', 'concurrency', 'lost update', 'precondition'],
  },
  {
    code: 413,
    phrase: 'Content Too Large',
    statusClass: '4xx',
    rfc: 'RFC 9110 §15.5.14',
    specFamily: 'core',
    common: true,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Content-Length', 'Retry-After'],
    goConstant: 'http.StatusRequestEntityTooLarge',
    summary: 'Request payload exceeds the maximum size limit allowed by the server.',
    description:
      'Renamed from "Payload Too Large" in RFC 9110. Frequently raised by Nginx (client_max_body_size defaults to 1 MB) or serverless gateways (often 4.5–10 MB).',
    triggers: [
      'Uploading an image or PDF larger than Nginx client_max_body_size',
      'Sending a huge base64-encoded JSON body through an API gateway',
    ],
    fixes: [
      'Use direct-to-storage presigned URLs for large file uploads',
      'Increase client_max_body_size in Nginx or bodyParser limits in Express when appropriate',
    ],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
    },
    sampleBody: '{"title":"Content Too Large","detail":"Maximum upload size is 5 MB"}',
    keywords: ['payload too large', 'upload limit', 'nginx', 'client_max_body_size', 'size'],
  },
  {
    code: 414,
    phrase: 'URI Too Long',
    statusClass: '4xx',
    rfc: 'RFC 9110 §15.5.15',
    specFamily: 'core',
    common: false,
    cacheableByDefault: true,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Content-Type'],
    goConstant: 'http.StatusRequestURITooLong',
    summary: 'Request URI exceeds the maximum length the server is willing to parse.',
    description:
      'Usually caused by encoding huge filter lists, tokens, or base64 data inside GET query parameters. Cacheable by default.',
    triggers: [
      'GET endpoint called with hundreds of ?id=... query parameters',
      'Infinite redirect loop appending returnUrl repeatedly',
    ],
    fixes: [
      'Switch bulky search/filter requests from GET query strings to POST with a JSON body',
      'Fix redirect loops that recursively append query parameters',
    ],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
    },
    sampleBody: '{"title":"URI Too Long","detail":"Use POST with a JSON body for large queries"}',
    keywords: ['url too long', 'query string', 'get', 'redirect loop', 'cacheable'],
  },
  {
    code: 415,
    phrase: 'Unsupported Media Type',
    statusClass: '4xx',
    rfc: 'RFC 9110 §15.5.16',
    specFamily: 'core',
    common: true,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Accept-Post', 'Accept-Patch', 'Content-Type'],
    goConstant: 'http.StatusUnsupportedMediaType',
    summary: 'Request Content-Type or Content-Encoding is not supported by the server.',
    description:
      'Classic API bug when clients send JSON with text/plain or omit Content-Type: application/json on POST/PUT/PATCH requests.',
    triggers: [
      'curl -d \'{"a":1}\' forgetting -H "Content-Type: application/json"',
      'Sending multipart/form-data to an endpoint expecting application/json',
    ],
    fixes: [
      'Set the exact Content-Type header required by the endpoint',
      'Optionally return Accept-Post or Accept-Patch listing supported formats',
    ],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
      'Accept-Post': 'application/json',
    },
    sampleBody: '{"title":"Unsupported Media Type","detail":"Expected application/json"}',
    keywords: ['content-type', 'json', 'media type', 'multipart', 'header'],
  },
  {
    code: 416,
    phrase: 'Range Not Satisfiable',
    statusClass: '4xx',
    rfc: 'RFC 9110 §15.5.17',
    specFamily: 'core',
    common: false,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Content-Range'],
    goConstant: 'http.StatusRequestedRangeNotSatisfiable',
    summary: 'Requested byte Range lies outside the current size of the target resource.',
    description:
      'Returned for invalid or out-of-bounds Range headers. RFC 9110 recommends including Content-Range: bytes */<size>.',
    triggers: [
      'Resuming a download with an offset past the end of a replaced file',
      'Requesting bytes=0-0 on a 0-byte empty file',
    ],
    fixes: [
      'Return Content-Range: bytes */<total-length> so clients know the actual size',
      'Restart the download from byte 0 without a Range header',
    ],
    sampleHeaders: {
      'Content-Range': 'bytes */2048',
    },
    sampleBody: 'Requested range not satisfiable',
    keywords: ['range', 'bytes', 'content-range', 'download', 'resume'],
  },
  {
    code: 417,
    phrase: 'Expectation Failed',
    statusClass: '4xx',
    rfc: 'RFC 9110 §15.5.18',
    specFamily: 'core',
    common: false,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Expect'],
    goConstant: 'http.StatusExpectationFailed',
    summary: 'Server cannot satisfy the requirements given in the Expect request header.',
    description:
      'Most often triggered when an older proxy or server rejects Expect: 100-continue sent by curl or HTTP clients on large POST requests.',
    triggers: ['HTTP client sending Expect: 100-continue to a server that rejects it'],
    fixes: ['Remove the Expect header (e.g. curl -H "Expect:") and resend the request'],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
    },
    sampleBody: '{"title":"Expectation Failed","detail":"Expect header is not supported"}',
    keywords: ['expect', '100-continue', 'curl'],
  },
  {
    code: 418,
    phrase: "I'm a teapot",
    statusClass: '4xx',
    rfc: 'RFC 9110 §15.5.19 / RFC 2324',
    specFamily: 'extension',
    common: false,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Content-Type'],
    goConstant: 'http.StatusTeapot',
    summary: 'April Fools HTCPCP code for refusing to brew coffee in a teapot; reserved in RFC 9110.',
    description:
      'Originating in RFC 2324 (1998) Hyper Text Coffee Pot Control Protocol. Reserved permanently by RFC 9110 so it will not be reassigned. Occasionally used as a playful easter egg or bot tarpit.',
    triggers: ['Easter egg endpoints', 'Mock/demo servers testing custom 4xx handling'],
    fixes: ['Do not use 418 for real business errors; choose 400, 403, or 422 instead'],
    sampleHeaders: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
    sampleBody: "I'm a teapot. Short and stout.",
    keywords: ['teapot', 'coffee', 'htcpcp', 'easter egg', 'april fools', 'rfc 2324'],
  },
  {
    code: 421,
    phrase: 'Misdirected Request',
    statusClass: '4xx',
    rfc: 'RFC 9110 §15.5.20',
    specFamily: 'core',
    common: false,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Host'],
    goConstant: 'http.StatusMisdirectedRequest',
    summary: 'Request was routed to a server unable to produce a response for that scheme/authority.',
    description:
      'Common in HTTP/2 and HTTP/3 connection coalescing when a browser reuses a TLS connection across two domains sharing an IP and SAN certificate, but the server rejects the second Host.',
    triggers: [
      'HTTP/2 connection coalescing across wildcard TLS certificates with different virtual hosts',
      'Mismatched SNI hostname and HTTP Host header on a reverse proxy',
    ],
    fixes: [
      'Ensure TLS SNI and virtual host configurations match for coalesced domains',
      'Clients may retry 421 on a fresh connection dedicated to the target authority',
    ],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
    },
    sampleBody: '{"title":"Misdirected Request","detail":"Server is not authoritative for host"}',
    keywords: ['http2', 'http3', 'coalescing', 'sni', 'tls', 'host'],
  },
  {
    code: 422,
    phrase: 'Unprocessable Content',
    statusClass: '4xx',
    rfc: 'RFC 9110 §15.5.21',
    specFamily: 'core',
    common: true,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Content-Type'],
    goConstant: 'http.StatusUnprocessableEntity',
    summary: 'Payload syntax is valid, but semantic/validation rules failed.',
    description:
      'Renamed from "Unprocessable Entity" in RFC 9110. Default validation error in FastAPI, Rails, and Laravel when JSON parses cleanly but fields violate schema or business rules.',
    triggers: [
      'Valid JSON with an invalid email format, negative quantity, or missing required field',
      'Pydantic / Zod / JSON Schema validation failure in REST APIs',
    ],
    fixes: [
      'Return field-level error details so forms can highlight exact inputs',
      'Use 400 Bad Request for broken JSON syntax or unparseable HTTP framing',
    ],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
    },
    sampleBody: '{"title":"Unprocessable Content","errors":{"email":"Must be a valid address"}}',
    comparisonId: '400-vs-422',
    keywords: ['validation', 'unprocessable entity', 'fastapi', 'schema', 'zod', 'pydantic'],
  },
  {
    code: 423,
    phrase: 'Locked',
    statusClass: '4xx',
    rfc: 'RFC 4918 §11.3',
    specFamily: 'webdav',
    common: false,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Content-Type'],
    goConstant: 'http.StatusLocked',
    summary: 'Target WebDAV resource is currently locked and cannot be modified.',
    description:
      'Part of WebDAV locking extensions. Occasionally reused by APIs when an entity is frozen for editing or awaiting review.',
    triggers: ['Concurrent WebDAV file edits holding an exclusive lock'],
    fixes: ['Wait for the lock holder to release the lock or inspect lock ownership'],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
    },
    sampleBody: '{"title":"Locked","detail":"Resource is locked by another session"}',
    keywords: ['webdav', 'lock', 'frozen', 'exclusive'],
  },
  {
    code: 424,
    phrase: 'Failed Dependency',
    statusClass: '4xx',
    rfc: 'RFC 4918 §11.4',
    specFamily: 'webdav',
    common: false,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Content-Type'],
    goConstant: 'http.StatusFailedDependency',
    summary: 'Action could not proceed because a required prior or dependent action failed.',
    description:
      'Defined in WebDAV for atomic multi-step requests. Also used in payment or workflow APIs when an upstream partner request failed.',
    triggers: ['WebDAV PROPPATCH where one property failed', 'Dependent step failing in a transaction'],
    fixes: ['Resolve the root failed step before repeating the dependent request'],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
    },
    sampleBody: '{"title":"Failed Dependency","detail":"Required prerequisite step failed"}',
    keywords: ['webdav', 'dependency', 'transaction', 'prerequisite'],
  },
  {
    code: 425,
    phrase: 'Too Early',
    statusClass: '4xx',
    rfc: 'RFC 8470 §5.2',
    specFamily: 'extension',
    common: false,
    cacheableByDefault: false,
    retryable: true,
    allowsBody: true,
    keyHeaders: ['Early-Data'],
    goConstant: 'http.StatusTooEarly',
    summary: 'Server declines to process a TLS 1.3 0-RTT request that risks replay attacks.',
    description:
      'Protects non-idempotent endpoints from replay risks when browsers or clients send HTTP data inside TLS 1.3 early data.',
    triggers: ['POST/PUT requests arriving via TLS 1.3 0-RTT Early-Data'],
    fixes: [
      'Retry automatically after the full TLS handshake finishes',
      'Disable 0-RTT forwarding for mutating API routes at the CDN edge',
    ],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
    },
    sampleBody: '{"title":"Too Early","detail":"Retry after TLS handshake completes"}',
    keywords: ['0-rtt', 'tls 1.3', 'early data', 'replay', 'retryable'],
  },
  {
    code: 426,
    phrase: 'Upgrade Required',
    statusClass: '4xx',
    rfc: 'RFC 9110 §15.5.22',
    specFamily: 'core',
    common: false,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Upgrade', 'Connection'],
    goConstant: 'http.StatusUpgradeRequired',
    summary: 'Server refuses the request on the current protocol until the client upgrades.',
    description:
      'Requires an Upgrade header specifying the minimum required protocol (such as TLS/1.2 or WebSocket).',
    triggers: ['Hitting a WebSocket endpoint with a plain HTTP request', 'Deprecated TLS version'],
    fixes: [
      'Include the Upgrade and Connection headers when responding with 426',
      'Update the client to connect using wss:// or a supported TLS version',
    ],
    sampleHeaders: {
      Upgrade: 'TLS/1.2, HTTP/1.1',
      Connection: 'Upgrade',
    },
    sampleBody: 'Protocol upgrade required',
    keywords: ['upgrade', 'websocket', 'tls', 'protocol'],
  },
  {
    code: 428,
    phrase: 'Precondition Required',
    statusClass: '4xx',
    rfc: 'RFC 6585 §3',
    specFamily: 'extension',
    common: false,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['If-Match', 'ETag'],
    goConstant: 'http.StatusPreconditionRequired',
    summary: 'Server requires the request to be conditional to prevent lost updates.',
    description:
      'Instructs clients to include headers such as If-Match or If-Unmodified-Since so concurrent edits never silently overwrite each other.',
    triggers: ['PUT/PATCH request omitting required If-Match ETag header'],
    fixes: ['Fetch the current resource ETag and resend with If-Match: "<etag>"'],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
    },
    sampleBody: '{"title":"Precondition Required","detail":"Include an If-Match header"}',
    keywords: ['if-match', 'etag', 'conditional', 'lost update'],
  },
  {
    code: 429,
    phrase: 'Too Many Requests',
    statusClass: '4xx',
    rfc: 'RFC 6585 §4',
    specFamily: 'extension',
    common: true,
    cacheableByDefault: false,
    retryable: true,
    allowsBody: true,
    keyHeaders: ['Retry-After', 'RateLimit-Limit', 'RateLimit-Remaining', 'RateLimit-Reset'],
    goConstant: 'http.StatusTooManyRequests',
    summary: 'Client has sent too many requests in a given amount of time (rate limited).',
    description:
      'Standard API throttling response. Servers should include Retry-After (seconds or HTTP date) so clients know exactly when to resume without hammering the endpoint.',
    triggers: [
      'Exceeding per-IP, per-token, or per-plan API request limits',
      'Aggressive polling loops, retries without jitter, or burst scraping traffic',
      'Cloud/AI API token-per-minute or concurrency quotas hit',
    ],
    fixes: [
      'Honor the Retry-After header before issuing the next request',
      'Use exponential backoff with random jitter and client-side rate limiting',
      'Cache GET responses, batch requests, or request a higher quota tier',
    ],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
      'Retry-After': '60',
      'RateLimit-Limit': '100',
      'RateLimit-Remaining': '0',
    },
    sampleBody: '{"title":"Too Many Requests","detail":"Rate limit exceeded. Retry in 60s."}',
    keywords: ['rate limit', 'throttle', 'quota', 'retry-after', 'backoff', '429', 'retryable'],
  },
  {
    code: 431,
    phrase: 'Request Header Fields Too Large',
    statusClass: '4xx',
    rfc: 'RFC 6585 §5',
    specFamily: 'extension',
    common: false,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Cookie', 'Authorization'],
    goConstant: 'http.StatusRequestHeaderFieldsTooLarge',
    summary: 'A single header field or all request headers combined exceed server limits.',
    description:
      'Most often caused by bloated Cookie jars or oversized JWT tokens stuffed with too many roles/claims.',
    triggers: [
      'Accumulated browser cookies on localhost or a wildcard domain',
      'Oversized JWT Bearer tokens exceeding Node.js max-http-header-size (16 KB default)',
    ],
    fixes: [
      'Clear stale cookies and shrink session/cookie payloads',
      'Store large claim sets server-side and keep JWTs compact',
    ],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
    },
    sampleBody: '{"title":"Request Header Fields Too Large","detail":"Header size exceeds limit"}',
    keywords: ['header', 'cookie', 'jwt', 'size', 'max-http-header-size'],
  },
  {
    code: 451,
    phrase: 'Unavailable For Legal Reasons',
    statusClass: '4xx',
    rfc: 'RFC 7725 §3',
    specFamily: 'extension',
    common: false,
    cacheableByDefault: true,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Link'],
    goConstant: 'http.StatusUnavailableForLegalReasons',
    summary: 'Resource access is denied due to legal demands, sanctions, or takedown orders.',
    description:
      'Named in homage to Ray Bradbury’s Fahrenheit 451. Servers may include a Link header with rel="blocked-by" identifying the authority imposing the restriction. Cacheable by default.',
    triggers: [
      'DMCA copyright takedowns or court-ordered blocking',
      'Geographic licensing restrictions or GDPR regional blocks',
    ],
    fixes: [
      'Provide clear legal explanation and optional Link: <url>; rel="blocked-by"',
      'Do not retry automatically; handle as a permanent or regional restriction',
    ],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
      Link: '<https://example.com/legal/notice>; rel="blocked-by"',
    },
    sampleBody: '{"title":"Unavailable For Legal Reasons","detail":"Blocked in your jurisdiction"}',
    keywords: ['legal', 'dmca', 'blocked', 'gdpr', 'censorship', 'cacheable'],
  },
  {
    code: 499,
    phrase: 'Client Closed Request',
    statusClass: '4xx',
    rfc: 'Nginx (Non-Standard)',
    specFamily: 'nonstandard',
    common: true,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: false,
    keyHeaders: [],
    goConstant: '499',
    summary: 'Nginx access-log code recorded when the client closed the connection early.',
    description:
      'Not an official IANA/RFC code, but essential when reading Nginx, Envoy, or Ingress logs. The client disconnected or timed out before the server finished sending a response.',
    triggers: [
      'Browser aborted fetch() via AbortController or user navigated away',
      'API client timeout is shorter than the upstream endpoint latency',
      'Mobile app backgrounded or lost signal mid-request',
    ],
    fixes: [
      'Profile slow upstream queries so responses finish before client timeouts fire',
      'Check if client timeout budgets are unrealistically aggressive',
      'Ensure cancellation propagates to database queries to avoid wasted work',
    ],
    sampleHeaders: {},
    sampleBody: '',
    keywords: ['nginx', 'abort', 'cancelled', 'disconnect', 'client timeout', 'ingress'],
  },

  // 5xx Server Error
  {
    code: 500,
    phrase: 'Internal Server Error',
    statusClass: '5xx',
    rfc: 'RFC 9110 §15.6.1',
    specFamily: 'core',
    common: true,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Content-Type'],
    goConstant: 'http.StatusInternalServerError',
    summary: 'Unexpected server-side exception prevented fulfilling the request.',
    description:
      'Generic fallback when an unhandled exception, null reference, misconfiguration, or database crash occurs. Never expose raw stack traces or secrets to clients.',
    triggers: [
      'Unhandled application exception or runtime crash',
      'Missing environment variable or failed database query',
      'Broken server template or serialization error',
    ],
    fixes: [
      'Inspect server logs using the request correlation ID',
      'Return a safe generic JSON error with a requestId for debugging',
      'Caution: do not blindly retry non-idempotent POSTs on 500 — the write may have committed',
    ],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
    },
    sampleBody: '{"title":"Internal Server Error","requestId":"req_4f92a1"}',
    keywords: ['crash', 'exception', 'bug', 'server error', '500', 'unhandled'],
  },
  {
    code: 501,
    phrase: 'Not Implemented',
    statusClass: '5xx',
    rfc: 'RFC 9110 §15.6.2',
    specFamily: 'core',
    common: false,
    cacheableByDefault: true,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Content-Type'],
    goConstant: 'http.StatusNotImplemented',
    summary: 'Server does not recognize or support the HTTP method required by the request.',
    description:
      'Unlike 405 Method Not Allowed (where the method exists elsewhere on the server), 501 means the server lacks support for that capability altogether. Cacheable by default.',
    triggers: [
      'Custom/non-standard HTTP method sent to a minimal server',
      'Stubbed API handler explicitly throwing Not Implemented',
    ],
    fixes: [
      'Use standard HTTP methods (GET, POST, PUT, PATCH, DELETE)',
      'Use 405 Method Not Allowed if the route exists but rejects a standard method',
    ],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
    },
    sampleBody: '{"title":"Not Implemented","detail":"Method is not supported by this server"}',
    keywords: ['unsupported', 'method', 'stub', 'cacheable'],
  },
  {
    code: 502,
    phrase: 'Bad Gateway',
    statusClass: '5xx',
    rfc: 'RFC 9110 §15.6.3',
    specFamily: 'core',
    common: true,
    cacheableByDefault: false,
    retryable: true,
    allowsBody: true,
    keyHeaders: ['Content-Type', 'Retry-After'],
    goConstant: 'http.StatusBadGateway',
    summary: 'Proxy or gateway received an invalid, malformed, or dropped response from upstream.',
    description:
      'Classic reverse-proxy failure. Nginx, Cloudflare, or an ALB is alive and reachable, but the upstream app server crashed, refused connections, returned corrupted HTTP, or closed the socket prematurely.',
    triggers: [
      'App container crashed or restarted mid-request (OOMKilled, deploy gap)',
      'Nginx/ALB pointing at the wrong upstream port or dead Unix socket',
      'Upstream closed keep-alive connection before headers finished',
    ],
    fixes: [
      'Check upstream service health, crash logs, memory usage, and port bindings',
      'Add graceful shutdown draining during deployments so in-flight requests finish',
      'Retry safely with exponential backoff for idempotent requests',
    ],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
    },
    sampleBody: '{"title":"Bad Gateway","detail":"Upstream service returned an invalid response"}',
    comparisonId: '502-503-504',
    keywords: ['proxy', 'gateway', 'upstream', 'nginx', 'crash', 'cloudflare', 'retryable'],
  },
  {
    code: 503,
    phrase: 'Service Unavailable',
    statusClass: '5xx',
    rfc: 'RFC 9110 §15.6.4',
    specFamily: 'core',
    common: true,
    cacheableByDefault: false,
    retryable: true,
    allowsBody: true,
    keyHeaders: ['Retry-After', 'Content-Type'],
    goConstant: 'http.StatusServiceUnavailable',
    summary: 'Server is temporarily overloaded, unhealthy, or down for maintenance.',
    description:
      'Signals a temporary outage where the client should back off and try again. Always attach Retry-After when possible.',
    triggers: [
      'Planned maintenance window or load-shedding under traffic spikes',
      'Kubernetes readiness probe failing on all backend pods',
      'Exhausted database connection pool or downstream circuit breaker open',
    ],
    fixes: [
      'Include Retry-After header indicating seconds or expected recovery time',
      'Scale replicas, add queue backpressure, or tune readiness probes',
      'Use exponential backoff with jitter on clients',
    ],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
      'Retry-After': '120',
    },
    sampleBody: '{"title":"Service Unavailable","detail":"Scheduled maintenance in progress"}',
    comparisonId: '502-503-504',
    keywords: ['maintenance', 'overload', 'outage', 'retry-after', 'readiness', 'retryable'],
  },
  {
    code: 504,
    phrase: 'Gateway Timeout',
    statusClass: '5xx',
    rfc: 'RFC 9110 §15.6.5',
    specFamily: 'core',
    common: true,
    cacheableByDefault: false,
    retryable: true,
    allowsBody: true,
    keyHeaders: ['Content-Type', 'Retry-After'],
    goConstant: 'http.StatusGatewayTimeout',
    summary: 'Proxy or gateway did not receive a timely response from the upstream server.',
    description:
      'The upstream app accepted the connection but ran longer than the proxy read timeout (e.g., Nginx proxy_read_timeout 60s, AWS API Gateway 29s, Cloudflare 100s).',
    triggers: [
      'Slow unindexed SQL query or deadlocked database transaction',
      'Long synchronous report/export exceeding reverse proxy timeout',
      'Upstream waiting on a hung third-party API call without a timeout',
    ],
    fixes: [
      'Optimize slow queries, add indexes, and set explicit timeouts on outbound calls',
      'Move slow tasks to async background jobs returning 202 Accepted',
      'Be cautious retrying non-idempotent POSTs — the upstream may still finish the work',
    ],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
    },
    sampleBody: '{"title":"Gateway Timeout","detail":"Upstream did not respond within 30s"}',
    comparisonId: '502-503-504',
    keywords: ['timeout', 'proxy', 'gateway', 'slow query', 'upstream', 'retryable'],
  },
  {
    code: 505,
    phrase: 'HTTP Version Not Supported',
    statusClass: '5xx',
    rfc: 'RFC 9110 §15.6.6',
    specFamily: 'core',
    common: false,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Content-Type'],
    goConstant: 'http.StatusHTTPVersionNotSupported',
    summary: 'Server refuses to support the major HTTP protocol version used in the request.',
    description:
      'Rarely seen outside legacy HTTP/1.0 tools or malformed request lines with invalid protocol versions.',
    triggers: ['Client sending malformed HTTP version token in request line'],
    fixes: ['Upgrade client HTTP stack to HTTP/1.1, HTTP/2, or HTTP/3'],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
    },
    sampleBody: '{"title":"HTTP Version Not Supported","supported":["HTTP/1.1","HTTP/2"]}',
    keywords: ['version', 'http1', 'http2', 'protocol'],
  },
  {
    code: 506,
    phrase: 'Variant Also Negotiates',
    statusClass: '5xx',
    rfc: 'RFC 2295 §8.1',
    specFamily: 'extension',
    common: false,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Content-Type'],
    goConstant: 'http.StatusVariantAlsoNegotiates',
    summary: 'Internal server configuration error in transparent content negotiation.',
    description:
      'Indicates a circular reference where a chosen variant resource is itself configured to engage in transparent negotiation.',
    triggers: ['Misconfigured Apache MultiViews or content negotiation rules'],
    fixes: ['Review server negotiation mappings to remove self-referential variants'],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
    },
    sampleBody: '{"title":"Variant Also Negotiates"}',
    keywords: ['negotiation', 'apache', 'multiviews', 'variant'],
  },
  {
    code: 507,
    phrase: 'Insufficient Storage',
    statusClass: '5xx',
    rfc: 'RFC 4918 §11.5',
    specFamily: 'webdav',
    common: false,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Content-Type'],
    goConstant: 'http.StatusInsufficientStorage',
    summary: 'Server cannot store the representation needed to complete the request.',
    description:
      'Defined by WebDAV when disk space or storage quota is exhausted; also used by object stores and upload APIs.',
    triggers: ['Full server disk, inode exhaustion, or exceeded tenant storage quota'],
    fixes: ['Free disk space, expand volume capacity, or enforce user storage quotas'],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
    },
    sampleBody: '{"title":"Insufficient Storage","detail":"Server storage quota reached"}',
    keywords: ['webdav', 'disk full', 'quota', 'storage'],
  },
  {
    code: 508,
    phrase: 'Loop Detected',
    statusClass: '5xx',
    rfc: 'RFC 5842 §7.2',
    specFamily: 'webdav',
    common: false,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Content-Type'],
    goConstant: 'http.StatusLoopDetected',
    summary: 'Server terminated an operation because it detected an infinite loop.',
    description:
      'Defined for WebDAV Depth: infinity cycles, and also returned by some CDNs/reverse proxies when request forwarding loops back onto itself.',
    triggers: ['Proxy forwarding loop between two edges', 'Cyclic WebDAV directory bindings'],
    fixes: ['Inspect proxy upstream rules, DNS CNAME chains, and forwarding headers'],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
    },
    sampleBody: '{"title":"Loop Detected","detail":"Infinite request loop aborted"}',
    keywords: ['loop', 'infinite', 'webdav', 'proxy', 'cname'],
  },
  {
    code: 510,
    phrase: 'Not Extended',
    statusClass: '5xx',
    rfc: 'RFC 2774 §7',
    specFamily: 'extension',
    common: false,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Content-Type'],
    goConstant: 'http.StatusNotExtended',
    summary: 'Further HTTP extensions are required before the server can fulfill the request.',
    description:
      'Part of the historic HTTP Extension Framework (RFC 2774, now Historic status). Rarely seen in modern services.',
    triggers: ['Legacy servers expecting mandatory RFC 2774 extension headers'],
    fixes: ['Check API documentation for missing custom headers or protocol extensions'],
    sampleHeaders: {
      'Content-Type': 'application/problem+json',
    },
    sampleBody: '{"title":"Not Extended","detail":"Required extension not provided"}',
    keywords: ['extension', 'historic', 'rfc 2774'],
  },
  {
    code: 511,
    phrase: 'Network Authentication Required',
    statusClass: '5xx',
    rfc: 'RFC 6585 §6',
    specFamily: 'extension',
    common: false,
    cacheableByDefault: false,
    retryable: false,
    allowsBody: true,
    keyHeaders: ['Content-Type'],
    goConstant: 'http.StatusNetworkAuthenticationRequired',
    summary: 'Client must authenticate to gain network access (captive portal).',
    description:
      'Used by hotel, airport, and cafe Wi-Fi captive portals to intercept traffic without breaking origin authentication semantics (401) or corrupting caches.',
    triggers: ['Public Wi-Fi captive portal intercepting HTTP requests before terms accepted'],
    fixes: ['Complete the network sign-in flow in a browser; do not send origin API credentials'],
    sampleHeaders: {
      'Content-Type': 'text/html; charset=utf-8',
    },
    sampleBody: 'Please sign in to the Wi-Fi network portal.',
    keywords: ['captive portal', 'wifi', 'network auth', 'hotel', 'airport'],
  },
];

export const COMPARISON_GROUPS: readonly ComparisonGroup[] = [
  {
    id: '401-vs-403',
    label: '401 vs 403',
    codes: [401, 403],
    note: '401 means "who are you?" (authentication missing/invalid). 403 means "I know who you are, no" (authorization denied).',
    methodPreserved: { 401: 'N/A', 403: 'N/A' },
    whenToUse: {
      401: 'Missing, invalid, or expired token/session. Include WWW-Authenticate.',
      403: 'Authenticated user lacks role, scope, or IP/CSRF permission.',
    },
  },
  {
    id: '301-302-307-308',
    label: '301 vs 302 vs 307 vs 308',
    codes: [301, 302, 307, 308],
    note: '301/308 are permanent (cacheable by default). 307/308 strictly guarantee POST/PUT/DELETE stay the same method.',
    methodPreserved: {
      301: 'May change to GET',
      302: 'May change to GET',
      307: 'Always preserved',
      308: 'Always preserved',
    },
    whenToUse: {
      301: 'Permanent web/SEO URL move where GET is expected.',
      302: 'Temporary redirect or OAuth/login browser flow.',
      307: 'Temporary API redirect preserving method and body.',
      308: 'Permanent API redirect preserving method and body.',
    },
  },
  {
    id: '400-vs-422',
    label: '400 vs 422',
    codes: [400, 422],
    note: 'Use 400 when the request cannot even be parsed. Use 422 when JSON parses fine but fails schema or business validation.',
    methodPreserved: { 400: 'N/A', 422: 'N/A' },
    whenToUse: {
      400: 'Malformed JSON, bad HTTP framing, or invalid query syntax.',
      422: 'Valid JSON violating field constraints (e.g. bad email, out-of-range).',
    },
  },
  {
    id: '502-503-504',
    label: '502 vs 503 vs 504',
    codes: [502, 503, 504],
    note: 'All three are retryable with backoff (use idempotency keys for writes), but point to different failure layers.',
    methodPreserved: { 502: 'N/A', 503: 'N/A', 504: 'N/A' },
    whenToUse: {
      502: 'Proxy reached upstream, got invalid/dropped response (crash/port mismatch).',
      503: 'Server intentionally unavailable, overloaded, or in maintenance (Retry-After).',
      504: 'Upstream accepted request but took longer than proxy timeout.',
    },
  },
  {
    id: '200-201-204',
    label: '200 vs 201 vs 204',
    codes: [200, 201, 204],
    note: 'Pick the 2xx code that best communicates whether a resource was created and whether a body is returned.',
    methodPreserved: { 200: 'N/A', 201: 'N/A', 204: 'N/A' },
    whenToUse: {
      200: 'Standard success with a response body (GET, search, updates returning JSON).',
      201: 'New resource created (POST/PUT). Include Location header.',
      204: 'Success with intentionally empty body (DELETE, CORS OPTIONS preflight).',
    },
  },
];

const CODE_INDEX: ReadonlyMap<number, HttpStatusCode> = new Map(
  HTTP_STATUS_CODES.map((item) => [item.code, item]),
);

const COMPARISON_INDEX: ReadonlyMap<ComparisonGroupId, ComparisonGroup> = new Map(
  COMPARISON_GROUPS.map((group) => [group.id, group]),
);

export function findStatusCode(code: number): HttpStatusCode | undefined {
  return CODE_INDEX.get(code);
}

export function findComparisonGroup(id: ComparisonGroupId): ComparisonGroup | undefined {
  return COMPARISON_INDEX.get(id);
}

function normalizeSearchToken(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function validateSearchQuery(raw: string): SearchValidationResult {
  if (raw.length > MAX_QUERY_LENGTH) {
    return { ok: false, error: 'query-too-long' };
  }
  return { ok: true, value: raw.trim() };
}

export function filterStatusCodes(
  options: StatusFilterOptions,
  source: readonly HttpStatusCode[] = HTTP_STATUS_CODES,
): HttpStatusCode[] {
  const normalizedQuery = normalizeSearchToken(options.query);
  const tokens: string[] = normalizedQuery ? normalizedQuery.split(' ') : [];

  const matches: { entry: HttpStatusCode; rank: number }[] = [];

  for (const entry of source) {
    if (options.classFilter !== 'all' && entry.statusClass !== options.classFilter) {
      continue;
    }
    if (options.cacheableOnly && !entry.cacheableByDefault) {
      continue;
    }
    if (options.retryableOnly && !entry.retryable) {
      continue;
    }
    if (options.commonOnly && !entry.common) {
      continue;
    }

    if (tokens.length === 0) {
      matches.push({ entry, rank: 0 });
      continue;
    }

    const codeStr = String(entry.code);
    const phraseNorm = normalizeSearchToken(entry.phrase);
    const rfcNorm = normalizeSearchToken(entry.rfc);
    const headersNorm = normalizeSearchToken(entry.keyHeaders.join(' '));
    const keywordsNorm = normalizeSearchToken(entry.keywords.join(' '));
    const bodyNorm = normalizeSearchToken(`${entry.summary} ${entry.description}`);

    const haystack = `${codeStr} ${phraseNorm} ${rfcNorm} ${headersNorm} ${keywordsNorm} ${bodyNorm}`;
    const compactHaystack = haystack.replaceAll('-', '');

    const allMatched = tokens.every((tok) => {
      const compactTok = tok.replaceAll('-', '');
      return haystack.includes(tok) || (compactTok.length > 0 && compactHaystack.includes(compactTok));
    });

    if (!allMatched) {
      continue;
    }

    let rank = 5;
    if (codeStr === normalizedQuery) {
      rank = 0;
    } else if (codeStr.startsWith(normalizedQuery)) {
      rank = 1;
    } else if (phraseNorm.includes(normalizedQuery)) {
      rank = 2;
    } else if (headersNorm.includes(normalizedQuery) || rfcNorm.includes(normalizedQuery)) {
      rank = 3;
    } else if (keywordsNorm.includes(normalizedQuery)) {
      rank = 4;
    }

    matches.push({ entry, rank });
  }

  return matches
    .sort((a, b) => a.rank - b.rank || a.entry.code - b.entry.code)
    .map((m) => m.entry);
}

export function computeCatalogStats(
  filtered: readonly HttpStatusCode[],
  total: number = HTTP_STATUS_CODES.length,
): CatalogStats {
  const safeTotal = Math.max(0, total);
  const showing = filtered.length;
  let cacheableCount = 0;
  let retryableCount = 0;
  let commonCount = 0;
  for (const item of filtered) {
    if (item.cacheableByDefault) cacheableCount += 1;
    if (item.retryable) retryableCount += 1;
    if (item.common) commonCount += 1;
  }
  return {
    showing,
    total: safeTotal,
    ratio: safeTotal === 0 ? 0 : showing / safeTotal,
    cacheableCount,
    retryableCount,
    commonCount,
  };
}

function escapeSingleQuoted(val: string): string {
  return val.replaceAll('\\', '\\\\').replaceAll("'", "\\'");
}

function escapeDoubleQuoted(val: string): string {
  return val.replaceAll('\\', '\\\\').replaceAll('"', '\\"');
}

export function generateSnippet(entry: HttpStatusCode, target: SnippetTarget): string {
  const headers: [string, string][] = Object.entries(entry.sampleHeaders);

  if (target === 'http') {
    const lines: string[] = [`HTTP/1.1 ${entry.code} ${entry.phrase}`];
    for (const [k, v] of headers) {
      lines.push(`${k}: ${v}`);
    }
    if (entry.allowsBody && entry.sampleBody) {
      lines.push(`Content-Length: ${entry.sampleBody.length}`);
      lines.push('');
      lines.push(entry.sampleBody);
    }
    return lines.join('\n');
  }

  if (target === 'express') {
    const lines: string[] = [];
    if (entry.statusClass === '3xx' && entry.sampleHeaders.Location) {
      lines.push(
        `res.redirect(${entry.code}, '${escapeSingleQuoted(entry.sampleHeaders.Location)}');`,
      );
      return lines.join('\n');
    }
    for (const [k, v] of headers) {
      if (k.toLowerCase() === 'content-type') continue;
      lines.push(`res.set('${escapeSingleQuoted(k)}', '${escapeSingleQuoted(v)}');`);
    }
    if (!entry.allowsBody || !entry.sampleBody) {
      lines.push(`res.sendStatus(${entry.code});`);
    } else if (entry.sampleHeaders['Content-Type']?.includes('json')) {
      lines.push(`res.status(${entry.code}).json(${entry.sampleBody});`);
    } else {
      lines.push(
        `res.status(${entry.code}).send('${escapeSingleQuoted(entry.sampleBody)}');`,
      );
    }
    return lines.join('\n');
  }

  if (target === 'fastapi') {
    const headerEntries = headers
      .filter(([k]) => k.toLowerCase() !== 'content-type')
      .map(([k, v]) => `"${escapeDoubleQuoted(k)}": "${escapeDoubleQuoted(v)}"`)
      .join(', ');
    const headerArg = headerEntries ? `, headers={${headerEntries}}` : '';
    if (entry.statusClass === '3xx' && entry.sampleHeaders.Location) {
      return `from fastapi.responses import RedirectResponse\n\nreturn RedirectResponse(url="${escapeDoubleQuoted(entry.sampleHeaders.Location)}", status_code=${entry.code})`;
    }
    if (!entry.allowsBody || !entry.sampleBody) {
      return `from fastapi import Response\n\nreturn Response(status_code=${entry.code}${headerArg})`;
    }
    if (entry.statusClass === '4xx' || entry.statusClass === '5xx') {
      return `from fastapi import HTTPException\n\nraise HTTPException(status_code=${entry.code}, detail="${escapeDoubleQuoted(entry.summary)}"${headerArg})`;
    }
    return `from fastapi.responses import JSONResponse\n\nreturn JSONResponse(status_code=${entry.code}, content={"message": "${escapeDoubleQuoted(entry.phrase)}"}${headerArg})`;
  }

  if (target === 'go') {
    const statusExpr = entry.goConstant;
    const lines: string[] = [];
    for (const [k, v] of headers) {
      lines.push(`w.Header().Set("${escapeDoubleQuoted(k)}", "${escapeDoubleQuoted(v)}")`);
    }
    if (entry.statusClass === '3xx' && entry.sampleHeaders.Location) {
      lines.push(
        `http.Redirect(w, r, "${escapeDoubleQuoted(entry.sampleHeaders.Location)}", ${statusExpr})`,
      );
      return lines.join('\n');
    }
    lines.push(`w.WriteHeader(${statusExpr})`);
    if (entry.allowsBody && entry.sampleBody) {
      lines.push(`_, _ = w.Write([]byte("${escapeDoubleQuoted(entry.sampleBody)}"))`);
    }
    return lines.join('\n');
  }

  // nginx
  const lines: string[] = [];
  for (const [k, v] of headers) {
    if (k.toLowerCase() === 'content-type' || k.toLowerCase() === 'location') continue;
    lines.push(`add_header ${k} "${escapeDoubleQuoted(v)}" always;`);
  }
  if (entry.statusClass === '3xx' && entry.sampleHeaders.Location) {
    lines.push(`return ${entry.code} "${escapeDoubleQuoted(entry.sampleHeaders.Location)}";`);
  } else if (entry.allowsBody && entry.sampleBody) {
    lines.push(`return ${entry.code} '${escapeSingleQuoted(entry.sampleBody)}';`);
  } else {
    lines.push(`return ${entry.code};`);
  }
  return lines.join('\n');
}

function csvCell(value: string | number | boolean): string {
  const str = String(value);
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export function exportAsCsv(entries: readonly HttpStatusCode[]): string {
  const header = [
    'code',
    'phrase',
    'class',
    'rfc',
    'cacheable_by_default',
    'retryable',
    'common',
    'allows_body',
    'key_headers',
    'summary',
  ].join(',');

  const rows: string[] = [header];
  for (const item of entries) {
    rows.push(
      [
        csvCell(item.code),
        csvCell(item.phrase),
        csvCell(item.statusClass),
        csvCell(item.rfc),
        csvCell(item.cacheableByDefault),
        csvCell(item.retryable),
        csvCell(item.common),
        csvCell(item.allowsBody),
        csvCell(item.keyHeaders.join('; ')),
        csvCell(item.summary),
      ].join(','),
    );
  }
  return rows.join('\n');
}

export function exportAsJson(entries: readonly HttpStatusCode[]): string {
  const payload = entries.map((item) => ({
    code: item.code,
    phrase: item.phrase,
    class: item.statusClass,
    rfc: item.rfc,
    cacheableByDefault: item.cacheableByDefault,
    retryable: item.retryable,
    common: item.common,
    allowsBody: item.allowsBody,
    keyHeaders: item.keyHeaders,
    summary: item.summary,
  }));
  return JSON.stringify(payload, null, 2);
}
