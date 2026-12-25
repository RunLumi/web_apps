import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readdirSync } from 'node:fs';
import { once } from 'node:events';
import sharp from 'sharp';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { httpServer } from '../mcp/http.ts';

const published: string[] = [];
for (const dir of readdirSync(new URL('../src/apps/', import.meta.url), { withFileTypes: true })) {
  if (dir.isDirectory() && (await import('../src/apps/' + dir.name + '/meta.ts')).default.published)
    published.push(dir.name);
}
type Args = Record<string, unknown>;
const cases: Record<string, [Args, (r: Args) => void | Promise<void>]> = {
  'json-to-csv': [{ source: '[1]' }, (r) => assert.equal(r.csv, '"a.b"\r\n"\'=1"')],
  'subtitle-shifter': [
    { srt: 'bad', offsetMs: 0 },
    (r) => {
      assert.equal(r.removed, 1);
      assert.equal(r.text, '1\r\n00:00:00,000 --> 00:00:01,000\r\nBạn\r\n');
    },
  ],
  'css-box-shadow': [
    { alpha: 101 },
    (r) => assert.equal(r.declaration, 'box-shadow: 0px 12px 28px -6px rgb(16 42 67 / 0%);'),
  ],
  'focus-timer': [{ workMinutes: 181 }, (r) => assert.equal(r.remainingMs, 60000)],
  'image-compressor': [
    { base64: 'YmFk' },
    async (r) => {
      const meta = await sharp(Buffer.from(String(r.base64), 'base64')).metadata();
      assert.deepEqual([meta.width, meta.height, meta.format], [2, 1, 'webp']);
    },
  ],
  'pour-over-coffee': [
    { grams: 4 },
    (r) => assert.deepEqual((r.pours as Args[])[3], { startSeconds: 135, targetGrams: 80 }),
  ],
  'running-pace': [
    { km: 1, goal: '0:00:00' },
    (r) => assert.deepEqual(r.splits, [['0.1', '00:30', '00:30']]),
  ],
  'team-generator': [
    { names: ['a', 'b'], count: 3 },
    (r) => {
      const groups = r.groups as string[][];
      assert.deepEqual(
        groups.map((g) => g.length),
        [2, 1],
      );
      assert.deepEqual(groups.flat().sort(), ['a', 'b', 'c']);
    },
  ],
};
for (const mode of ['stdio', 'http'])
  test('published tools via ' + mode, { timeout: 30000 }, async (t) => {
    const client = new Client({ name: 'contract', version: '1' });
    if (mode === 'stdio')
      await client.connect(
        new StdioClientTransport({ command: process.execPath, args: ['mcp/stdio.ts'] }),
      );
    else {
      const server = httpServer().listen(0, '127.0.0.1');
      t.after(() => {
        server.closeAllConnections();
        server.close();
      });
      await once(server, 'listening');
      const address = server.address();
      assert.ok(address && typeof address === 'object');
      const url = new URL('http://127.0.0.1:' + address.port + '/mcp');
      assert.equal((await fetch(url, { headers: { Origin: 'https://example.org' } })).status, 403);
      assert.equal((await fetch(url)).status, 405);
      assert.equal((await fetch(new URL('/other', url))).status, 404);
      await client.connect(new StreamableHTTPClientTransport(url));
    }
    t.after(() => client.close());
    const { resources } = await client.listResources();
    const uri = 'lumi://web-apps/examples';
    assert.ok(resources.some((resource) => resource.uri === uri));
    const { contents } = await client.readResource({ uri });
    assert.ok('text' in contents[0]);
    const examples = JSON.parse(contents[0].text);
    assert.deepEqual(Object.keys(examples).sort(), published.sort());
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map((tool) => tool.name).sort(), published.sort());
    assert.deepEqual(Object.keys(cases).sort(), published);
    for (const tool of tools)
      await t.test(tool.name, async () => {
        const name = tool.name;
        assert.ok(tool.description && tool.outputSchema && tool.inputSchema.properties);
        const valid = examples[name];
        const [invalid, check] = cases[name];
        const result = await client.callTool({ name, arguments: valid });
        assert.ok(
          !result.isError && result.structuredContent,
          JSON.stringify(result.content).slice(0, 300),
        );
        await check(result.structuredContent as Args);
        assert.equal((await client.callTool({ name, arguments: invalid })).isError, true);
        assert.equal(
          (await client.callTool({ name, arguments: { ...valid, unexpected: true } })).isError,
          true,
        );
      });
    const expired = await client.callTool({ name: 'focus-timer', arguments: { deadlineMs: 0 } });
    assert.equal((expired.structuredContent as Args).done, true);
  });
