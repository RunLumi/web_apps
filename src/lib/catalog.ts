import { languages, groupKeys, directories, type Card, type Lang, type Meta, type Tool } from './model';

const manifests = import.meta.glob<Meta>('../apps/*/meta.ts', { eager: true, import: 'default' });
export const tools: Tool[] = Object.entries(manifests)
  .filter(([, meta]) => meta.published || import.meta.env.DEV)
  .map(([file, meta]) => ({ ...meta, slug: file.split('/').at(-2)! }))
  .sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));

for (const tool of tools) {
  if (
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(tool.slug) ||
    ['vi', 'category', 'page', '404', 'index'].includes(tool.slug) ||
    !groupKeys.includes(tool.group) ||
    !/^[a-z0-9-]+$/.test(tool.icon)
  ) {
    throw new Error('Invalid manifest for ' + tool.slug);
  }
  if (!tool.published) continue;
  for (const lang of languages) {
    if (
      Object.values(tool[lang])
        .flat()
        .some((v) => !v.trim() || v.includes('TODO'))
    ) {
      throw new Error('Incomplete copy for ' + tool.slug + ' in ' + lang);
    }
  }
}
if (!tools.length) throw new Error('The directory needs at least one published app.');
export const card = (t: Tool, lang: Lang): Card => ({
  slug: t.slug,
  group: t.group,
  icon: t.icon,
  name: t[lang].name,
  summary: t[lang].summary,
  keywords: t[lang].keywords,
});
export const sections = directories(tools);
export const paths = [...sections.map((s) => s.path), ...tools.map((t) => t.slug)];
