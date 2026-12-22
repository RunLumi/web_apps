import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildLlmsTxt, mdText, type LlmsTxtInput } from '../src/lib/llms-txt.ts';

const pt: LlmsTxtInput = {
  lang: 'pt-br',
  siteName: 'Lumi Web Apps',
  tagline: 'Aplicativos gratuitos que rodam no seu navegador. Sem cadastro, sem envio de arquivos.',
  homeTitle: 'Ferramentas gratuitas para tarefas do dia a dia',
  labels: {
    languages: 'Idiomas',
    sitemap: 'Mapa do site',
    localeSitemap: 'Mapa do site do idioma',
  },
  categories: [
    { id: 'text', name: 'Texto', summary: 'Ferramentas para contar e formatar texto.' },
    { id: 'calculators', name: 'Calculadoras', summary: 'Cálculos rápidos do dia a dia.' },
    { id: 'pdf', name: 'PDF', summary: 'Ferramentas para PDF.' },
  ],
  tools: [
    {
      slug: 'word-counter',
      category: 'text',
      name: 'Contador de palavras',
      summary: 'Conte palavras e caracteres.',
    },
    {
      slug: 'percentage-calculator',
      category: 'calculators',
      name: 'Calculadora de porcentagem',
      summary: 'Calcule variações [percentuais] passo a passo.',
    },
  ],
  languages: ['en', 'pt-br', 'es-419'],
};

test('starts with an H1, a blockquote summary and a link to the locale home page', () => {
  const text = buildLlmsTxt(pt);
  assert.ok(
    text.startsWith(
      '# Lumi Web Apps\n\n> Aplicativos gratuitos que rodam no seu navegador. Sem cadastro, sem envio de arquivos.\n\n',
    ),
  );
  assert.ok(
    text.includes(
      '- [Ferramentas gratuitas para tarefas do dia a dia](https://runlumi.app/webapps/pt-br)',
    ),
  );
  assert.ok(text.endsWith('\n'));
});

test('lists each category with its tools as absolute, locale-prefixed links in directory order', () => {
  const text = buildLlmsTxt(pt);
  assert.ok(
    text.includes(
      '## Texto\n\nFerramentas para contar e formatar texto. https://runlumi.app/webapps/pt-br/category/text\n\n' +
        '- [Contador de palavras](https://runlumi.app/webapps/pt-br/word-counter): Conte palavras e caracteres.\n',
    ),
  );
  assert.ok(
    text.includes(
      '- [Calculadora de porcentagem](https://runlumi.app/webapps/pt-br/percentage-calculator): ' +
        'Calcule variações \\[percentuais\\] passo a passo.\n',
    ),
  );
  assert.ok(text.indexOf('## Texto') < text.indexOf('## Calculadoras'));
});

test('skips categories that have no tools in this locale', () => {
  const text = buildLlmsTxt(pt);
  assert.equal(text.includes('## PDF'), false);
  assert.equal(text.includes('/category/pdf'), false);
});

test('links every other active locale llms.txt and never links the current one', () => {
  const text = buildLlmsTxt(pt);
  assert.ok(text.includes('## Idiomas\n\n- [English](https://runlumi.app/webapps/llms.txt)\n'));
  assert.ok(text.includes('- [Español (Latinoamérica)](https://runlumi.app/webapps/es-419/llms.txt)'));
  assert.equal(text.includes('https://runlumi.app/webapps/pt-br/llms.txt'), false);
});

test('ends with the locale sitemap and the root sitemap index', () => {
  const text = buildLlmsTxt(pt);
  assert.ok(
    text.endsWith(
      '## Mapa do site\n\n' +
        '- [Mapa do site do idioma (PT-BR)](https://runlumi.app/webapps/sitemaps/pt-br.xml)\n' +
        '- [Mapa do site](https://runlumi.app/webapps/sitemap.xml)\n',
    ),
  );
});

test('English is served at the root and its tool links have no locale prefix', () => {
  const text = buildLlmsTxt({
    ...pt,
    lang: 'en',
    homeTitle: 'Free browser tools',
    tagline: 'Free web apps.',
    labels: { languages: 'Languages', sitemap: 'Sitemap', localeSitemap: 'Locale sitemap' },
    tools: [{ ...pt.tools[0], name: 'Word counter', summary: 'Count words.' }],
    categories: [{ id: 'text', name: 'Text', summary: 'Text tools.' }],
  });
  assert.ok(text.includes('- [Word counter](https://runlumi.app/webapps/word-counter): Count words.'));
  assert.ok(text.includes('- [Español (Latinoamérica)](https://runlumi.app/webapps/es-419/llms.txt)'));
  assert.ok(text.includes('- [Locale sitemap (EN)](https://runlumi.app/webapps/sitemaps/en.xml)'));
});

test('mdText collapses whitespace and escapes square brackets', () => {
  assert.equal(mdText('  a\n\nb  [c] '), 'a b \\[c\\]');
  assert.equal(mdText('Plain text'), 'Plain text');
});
