import { test, expect } from '@playwright/test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import sharp from 'sharp';
import examples from '../mcp/examples.json' with { type: 'json' };

const path = '/webapps/mcp';
test('public MCP rejects unsafe requests and prevents caching', async ({ request }) => {
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };
  const response = await request.get(path);
  expect(response.status()).toBe(405);
  expect(response.headers().allow).toBe('POST');
  expect(response.headers()['cache-control']).toContain('no-store');
  expect(response.headers()['access-control-allow-origin']).toBeUndefined();
  expect(
    (
      await request.post(path, { headers: { ...headers, Origin: 'https://example.org' }, data: '{}' })
    ).status(),
  ).toBe(403);
  expect((await request.post(path, { data: 'a' })).status()).toBe(415);
  expect((await request.post(path + '?x=1', { headers, data: '{}' })).status()).toBe(400);
  for (const data of ['null', '[]', '{"private":"test-value"']) {
    const bad = await request.post(path, { headers, data });
    expect(bad.status()).toBe(400);
    expect(await bad.text()).not.toContain('test-value');
  }
  expect((await request.post(path, { headers, data: 'x'.repeat(1048577) })).status()).toBe(413);
});
test('Cloudflare MCP executes every example and returns decodable images', async ({ baseURL }) => {
  const client = new Client({ name: 'edge-check', version: '1' });
  await client.connect(new StreamableHTTPClientTransport(new URL(path, baseURL)));
  try {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(Object.keys(examples).sort());
    for (const tool of tools) {
      expect(tool.description).toContain('non-sensitive');
      const args = examples[tool.name as keyof typeof examples];
      const result = await client.callTool({ name: tool.name, arguments: args });
      expect(result.isError, tool.name).toBeFalsy();
      expect(result.structuredContent).toBeTruthy();
      if (tool.name === 'image-compressor') {
        const output = result.structuredContent as { base64: string };
        const pixels = await sharp(Buffer.from(output.base64, 'base64')).removeAlpha().raw().toBuffer();
        expect([...pixels]).toEqual([255, 0, 0, 255, 0, 0]);
      }
    }
    const name = 'image-compressor';
    const jpeg = await client.callTool({ name, arguments: { ...examples[name], format: 'jpeg' } });
    const meta = await sharp(
      Buffer.from((jpeg.structuredContent as { base64: string }).base64, 'base64'),
    ).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(['jpeg', 2, 1]);
    const big = await sharp({ create: { width: 1001, height: 1000, channels: 3, background: 'white' } })
      .png()
      .toBuffer();
    expect(
      (await client.callTool({ name, arguments: { base64: big.toString('base64') } })).isError,
    ).toBe(true);
  } finally {
    await client.close();
  }
});
