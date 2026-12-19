import { readFileSync } from 'node:fs';

export function GET() {
  const notices = [
    'public/brand/NOTICE.md',
    'node_modules/@tabler/icons/LICENSE',
    'node_modules/@fontsource-variable/geist/LICENSE',
    'node_modules/@fontsource-variable/geist-mono/LICENSE',
    'node_modules/react/LICENSE',
    'node_modules/react-dom/LICENSE',
    'node_modules/astro/LICENSE',
  ].map((file) => file + '\n\n' + readFileSync(file, 'utf8'));
  return new Response(notices.join('\n\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
