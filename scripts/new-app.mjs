import { createApp } from './scaffold.mjs';

const [, , slug, category] = process.argv;
createApp(process.cwd(), slug, category);
console.log(
  `Created unpublished draft in src/apps/${slug}/ with locales/en.json and locales/vi.json.\n` +
    `Add more locales under src/apps/${slug}/locales/<locale-id>.json, add tests, and set published: true.`,
);
