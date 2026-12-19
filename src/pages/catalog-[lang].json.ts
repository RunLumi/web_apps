import { activeLocales, card, toolsForLocale } from '../lib/catalog';
import type { LocaleId } from '../lib/model';

export const getStaticPaths = () => activeLocales.map((lang) => ({ params: { lang } }));

export function GET({ params }: { params: { lang: LocaleId } }) {
  return Response.json(toolsForLocale(params.lang).map((tool) => card(tool, params.lang)));
}
