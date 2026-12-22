import { activeLocales } from '../../lib/catalog';
import { llmsTxtResponse } from '../../lib/llms-txt-data';
import { defaultLocale, type LocaleId } from '../../lib/model';

// English keeps its llms.txt at /webapps/llms.txt (src/pages/llms.txt.ts). Every other active
// locale gets /webapps/<locale>/llms.txt, which is the same root that its pages live under.
export const getStaticPaths = () =>
  activeLocales.filter((locale) => locale !== defaultLocale).map((locale) => ({ params: { locale } }));

export function GET({ params }: { params: { locale: LocaleId } }) {
  return llmsTxtResponse(params.locale);
}
