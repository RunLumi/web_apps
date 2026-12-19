import { card, tools } from '../lib/catalog';
import { languages, type Lang } from '../lib/model';
export const getStaticPaths = () => languages.map((lang) => ({ params: { lang } }));
export function GET({ params }: { params: { lang: Lang } }) {
  return Response.json(tools.map((tool) => card(tool, params.lang)));
}
