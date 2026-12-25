import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { createServer } from './tools.ts';
import { edgeImage } from './edge-image.ts';

const limit = 1048576;
const headers = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'X-Robots-Tag': 'noindex',
};
function reject(status: number, message: string, extra = {}) {
  return Response.json({ error: message }, { status, headers: { ...headers, ...extra } });
}
async function readBody(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let total = 0,
    text = '';
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > limit) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
  return { message: JSON.parse(text + decoder.decode()) };
}

export default {
  async fetch(req: Request, env: Env) {
    const url = new URL(req.url);
    if (url.pathname !== '/webapps/mcp') return env.ASSETS.fetch(req);
    if (url.protocol !== 'https:' && !['127.0.0.1', 'localhost'].includes(url.hostname))
      return reject(403, 'HTTPS required');
    if (url.search) return reject(400, 'Use the request body only');
    const origin = req.headers.get('Origin');
    if (origin !== null && origin !== url.origin) return reject(403, 'Origin denied');
    if (req.method !== 'POST')
      return reject(
        405,
        'MCP Streamable HTTP. POST non-sensitive data only. Cloudflare processes inputs remotely. Use local MCP for private data.',
        { Allow: 'POST' },
      );
    if (
      req.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json' ||
      req.headers.has('Content-Encoding')
    )
      return reject(415, 'Use uncompressed application/json');
    if (Number(req.headers.get('Content-Length')) > limit) return reject(413, 'Maximum 1 MiB');
    if (!req.body) return reject(400, 'Missing request');
    try {
      const key = req.headers.get('CF-Connecting-IP') ?? 'local';
      if (!(await env.MCP_LIMIT.limit({ key })).success)
        return reject(429, 'Retry later', { 'Retry-After': '60' });
    } catch {
      return reject(503, 'Temporarily unavailable');
    }
    try {
      const body = await readBody(req.body);
      if (body === null) return reject(413, 'Maximum 1 MiB');
      const parsedBody = body.message;
      if (
        !parsedBody ||
        typeof parsedBody !== 'object' ||
        Array.isArray(parsedBody) ||
        typeof parsedBody.method !== 'string'
      )
        return reject(400, 'Send a single MCP request');
      const server = createServer(edgeImage, true);
      const transport = new WebStandardStreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
        enableJsonResponse: true,
      });
      await server.connect(transport);
      try {
        const response = await transport.handleRequest(req, { parsedBody });
        const result = new Response(response.body, response);
        for (const [name, value] of Object.entries(headers)) result.headers.set(name, value);
        return result;
      } finally {
        await server.close();
      }
    } catch {
      return reject(400, 'Invalid MCP request');
    }
  },
};
