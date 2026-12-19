import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { groupKeys } from '../src/lib/model.ts';

export function createApp(root, slug, group, fixture = 0) {
  if (
    !slug ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
    ['vi', 'category', 'page', '404', 'index'].includes(slug) ||
    !groupKeys.includes(group)
  ) {
    throw new Error(
      'Expected a new lowercase slug and group. Example: npm run new -- photo-cropper files',
    );
  }
  const dir = root + '/src/apps/' + slug;
  if (existsSync(dir)) throw new Error('App already exists: ' + slug);
  mkdirSync(dir, { recursive: true });
  function write(name, content) {
    writeFileSync(dir + '/' + name, content.trim() + '\n', { flag: 'wx' });
  }
  function copy(lang) {
    const name = fixture ? lang + ' fixture ' + fixture : 'TODO';
    return {
      name,
      title: name,
      summary: name,
      description: name,
      keywords: name,
      steps: [name, name, name],
      example: name,
      question: name,
      answer: name,
    };
  }
  const meta = {
    published: !!fixture,
    group,
    order: 1000 + fixture,
    icon: 'tools',
    en: copy('en'),
    vi: copy('vi'),
  };
  write(
    'meta.ts',
    `import type { Meta } from '../../lib/model';

export default ${JSON.stringify(meta, null, 2)} satisfies Meta;`,
  );
  write(
    'View.astro',
    `---
import App from './App';
import type { AppProps as Props } from '../../lib/model';
---
<App lang={Astro.props.lang} client:load />`,
  );
  write(
    'App.tsx',
    `import { local, type AppProps } from '../../lib/model';

export default function App({lang}: AppProps) {
  const tr = local(lang);
  return <p>{tr('${fixture || 'TODO'}', '${fixture || 'TODO'}')}</p>;
}`,
  );
}
