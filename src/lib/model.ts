export const languages = ['en', 'vi'] as const;
export type Lang = (typeof languages)[number];
export type AppProps = { lang: Lang };
export const groups = {
  files: { en: 'Files & media', vi: 'Tệp và ảnh' },
  daily: { en: 'Everyday', vi: 'Đời sống' },
  build: { en: 'Code & design', vi: 'Lập trình và thiết kế' },
  work: { en: 'Productivity', vi: 'Công việc' },
};
export type Group = keyof typeof groups;
export const groupKeys = Object.keys(groups) as Group[];
export type Copy = {
  name: string;
  title: string;
  summary: string;
  description: string;
  keywords: string;
  steps: [string, string, string];
  example: string;
  question: string;
  answer: string;
};
export type Meta = {
  published: boolean;
  group: Group;
  order: number;
  icon: string;
  en: Copy;
  vi: Copy;
};
export type Tool = Meta & { slug: string };
export type Card = Pick<Tool, 'slug' | 'group' | 'icon'> & Pick<Copy, 'name' | 'summary' | 'keywords'>;
export const pageSize = 24;
export const origin = 'https://runlumi.app';
export const base = '/webapps';
export const url = (lang: Lang, path = '') =>
  base + (lang === 'vi' ? '/vi' : '') + (path ? '/' + path : '');
export const browse = (group?: Group, page = 1) =>
  [group && 'category/' + group, page > 1 && 'page/' + page].filter(Boolean).join('/');
export const abs = (path: string) => new URL(path, origin).href;
export const local = (lang: Lang) => (en: string, vi: string) => (lang === 'vi' ? vi : en);

export function directories<T extends { group: Group }>(tools: T[]) {
  return [undefined, ...groupKeys].flatMap((group) => {
    const members = group ? tools.filter((t) => t.group === group) : tools;
    const pages = Math.ceil(members.length / pageSize);
    return Array.from({ length: pages }, (_, i) => ({
      path: browse(group, i + 1),
      group,
      page: i + 1,
      pages,
      total: members.length,
      items: members.slice(i * pageSize, (i + 1) * pageSize),
    }));
  });
}

function normalize(s: string) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function searchCards(cards: Card[], query: string, lang: Lang): Card[] {
  const phrase = normalize(query);
  if (!phrase) return cards;
  const words = phrase.split(' ');
  const last = words.pop()!;
  const results: { card: Card; rank: number }[] = [];
  for (const card of cards) {
    const name = normalize(card.name);
    const terms = normalize(
      [name, card.slug, card.keywords, card.summary, groups[card.group][lang]].join(' '),
    );
    // Match completed short words exactly. "phu de" must not match "phút đếm".
    // Keep prefix search for the word being typed and longer stems like "compress".
    const tokens = terms.split(' ');
    if (!tokens.some((t) => t.startsWith(last))) continue;
    if (
      !words.every((word) =>
        word.length <= 3 ? tokens.includes(word) : tokens.some((t) => t.startsWith(word)),
      )
    )
      continue;
    const rank =
      name === phrase
        ? 0
        : name.startsWith(phrase)
          ? 1
          : name.includes(' ' + phrase)
            ? 2
            : terms.includes(phrase)
              ? 3
              : 4;
    results.push({ card, rank });
  }
  return results.sort((a, b) => a.rank - b.rank).map((result) => result.card);
}
