import { localImage } from './local-image.ts';
import { createServer as listen } from 'node:http';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createServer } from './tools.ts';

export function httpServer() {
  return listen(async (req, res) => {
    const addr = req.socket.localPort;
    if (req.headers.host !== '127.0.0.1:' + addr || req.headers.origin !== undefined)
      return res.writeHead(403).end();
    if (req.url !== '/mcp') return res.writeHead(404).end();
    if (req.method !== 'POST') return res.writeHead(405, { Allow: 'POST' }).end();
    if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json')
      return res.writeHead(415).end();
    const server = createServer(localImage);
    res.once('close', () => void server.close());
    try {
      let size = 0;
      const chunks: Buffer[] = [];
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 28000000) return res.writeHead(413).end();
        chunks.push(chunk);
      }
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
        enableJsonResponse: true,
      });
      await server.connect(transport);
      await transport.handleRequest(req, res, body);
    } catch {
      if (!res.headersSent) res.writeHead(400);
      res.end();
    }
  });
}
if (import.meta.main)
  httpServer().listen(8788, '127.0.0.1', () => console.error('Listening on http://127.0.0.1:8788/mcp'));
