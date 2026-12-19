import { readFileSync } from 'node:fs';
import { tools } from '../../lib/catalog';

export const getStaticPaths = () =>
  [...new Set(tools.map((t) => t.icon))].map((name) => ({ params: { name } }));
export function GET({ params }: { params: { name: string } }) {
  const icon = readFileSync(`node_modules/@tabler/icons/icons/outline/${params.name}.svg`, 'utf8');
  return new Response(icon.replace('currentColor', '#006093'), {
    headers: { 'Content-Type': 'image/svg+xml' },
  });
}
