import { createApp } from './scaffold.mjs';
const [, , slug, group] = process.argv;
createApp(process.cwd(), slug, group);
console.log(
  'Created unpublished draft in src/apps/' +
    slug +
    '. Complete both languages, add tests and set published to true.',
);
