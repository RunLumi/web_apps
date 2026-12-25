import { localImage } from './local-image.ts';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createServer } from './tools.ts';
await createServer(localImage).connect(new StdioServerTransport());
