import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { categoryIds, defaultLocale, isCategoryId, reservedSlugs } from '../src/lib/model.ts';

export function createApp(root, slug, category, fixture = 0, extraLocales = ['vi']) {
  if (
    !slug ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
    reservedSlugs.has(slug) ||
    !isCategoryId(category)
  ) {
    throw new Error(
      `Expected a new lowercase slug and category (${categoryIds.join('|')}). Example: npm run new -- photo-cropper images`,
    );
  }
  const dir = root + '/src/apps/' + slug;
  if (existsSync(dir)) throw new Error('App already exists: ' + slug);
  mkdirSync(dir + '/locales', { recursive: true });

  function write(name, content) {
    writeFileSync(dir + '/' + name, content.trim() + '\n', { flag: 'wx' });
  }

  function makeCopy(lang) {
    const label = fixture ? `${lang} fixture ${fixture}` : 'TODO';
    return {
      name: label,
      title: fixture ? `${label} browser tool` : 'TODO',
      summary: fixture ? `Summary for ${label}.` : 'TODO',
      description: fixture ? `Description for ${label} running locally in your browser.` : 'TODO',
      keywords: fixture ? `${lang} fixture ${category} ${fixture}` : 'TODO',
      steps: [
        fixture ? `Open ${label}.` : 'TODO',
        fixture ? `Configure ${label}.` : 'TODO',
        fixture ? `Export result from ${label}.` : 'TODO',
      ],
      example: fixture ? `Worked example for ${label}.` : 'TODO',
      faqs: [
        {
          q: fixture ? `How does ${label} work?` : 'TODO',
          a: fixture ? `${label} runs entirely inside your browser tab.` : 'TODO',
        },
      ],
      ui: {
        prompt: fixture ? `Ready: ${label}` : 'TODO',
      },
    };
  }

  const meta = {
    published: !!fixture,
    category,
    tags: [category, slug.split('-')[0]],
    order: 1000 + fixture,
    icon: 'tools',
  };

  write(
    'meta.ts',
    `import type { Meta } from '../../lib/model';

export default ${JSON.stringify(meta, null, 2)} satisfies Meta;`,
  );

  const localeList = [defaultLocale, ...extraLocales.filter((l) => l !== defaultLocale)];
  for (const lang of localeList) {
    write(`locales/${lang}.json`, JSON.stringify(makeCopy(lang), null, 2));
  }

  write(
    'View.astro',
    `---
import App from './App';
import type { AppProps as Props } from '../../lib/model';
---

<App lang={Astro.props.lang} ui={Astro.props.ui} common={Astro.props.common} client:load />`,
  );

  write(
    'App.tsx',
    `import type { AppProps } from '../../lib/model';

export default function App({ ui }: AppProps) {
  return <p>{ui.prompt}</p>;
}`,
  );
}
