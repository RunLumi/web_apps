import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

// Search-result limits: a title is cut after about 60 characters and a description after about 155.
const TITLE_LIMIT = 60;
const DESCRIPTION_LIMIT = 155;

// Apps whose English source and every locale pack were shortened to those limits. Each app gets its
// own test, and the test reads every locale pack in the app's folder, so a new pack is checked as soon as it exists.
const APPS = [
  'focus-timer',
  'pour-over-coffee',
  'css-box-shadow',
  'team-generator',
  'running-pace',
  'diacritics-stripper',
  'rental-property-calculator',
  'markdown-to-html',
  'cups-to-grams-converter',
  'css-text-shadow',
  'url-extractor',
  'smart-quotes-converter',
  'lease-vs-buy-car',
  'reading-time-calculator',
  'hypergeometric-calculator',
  'golden-hour-calculator',
  'pdf-page-extractor',
  'freelance-rate-calculator',
  'reverse-proxy-config',
  'utm-link-builder',
  'redirect-rule-generator',
  'nether-portal-calculator',
  'dedupe-sort-lines',
  'llms-txt-generator',
  'fraction-calculator',
  'chord-transposer',
  'decision-matrix',
  'citation-generator',
  'house-flip-calculator',
  'scientific-notation-converter',
  'concrete-calculator',
  'business-days-calculator',
  'expense-splitter',
  'combinatorics-calculator',
  'json-to-go-rust',
  'duotone-photo-filter',
  'pixel-art-converter',
  'printable-calendar-generator',
  'html-tag-stripper',
  'marketing-funnel-calculator',
  'oven-temp-converter',
  'regex-tester',
  'number-to-words',
  'word-counter',
  'slug-generator',
  'molar-mass-calculator',
  'pdf-rotator',
  'timecard-calculator',
  'dca-calculator',
  'svg-color-replacer',
  'subnet-cidr-calculator',
  'subtitle-cps-checker',
  'gitignore-generator',
  'bayes-theorem-calculator',
  'drip-irrigation-calculator',
  'serp-snippet-preview',
  'aquarium-volume-calculator',
  'sourdough-calculator',
  'api-key-generator',
  'color-converter',
  'invisible-char-remover',
  'one-rep-max-calculator',
  'tire-size-calculator',
  'chess-clock',
  'css-clamp-calculator',
  'css-triangle-generator',
  'base-converter',
  'salary-hourly-converter',
  'cubic-bezier-generator',
  'font-stack-previewer',
  'color-blindness-simulator',
  'elevation-shadows',
  'prime-gcd-lcm-calculator',
  'matrix-calculator',
  'timecode-calculator',
  'debt-payoff-calculator',
  'video-storage-calculator',
  'mortgage-payoff-calculator',
  'tone-generator',
  'graph-paper-pdf',
  'garden-spacing-planner',
  'circle-pfp-cropper',
  'youtube-timestamp-validator',
  'interval-ear-trainer',
  'csv-to-json-sql',
  'regex-find-replace',
  'word-frequency-analyzer',
  'options-payoff-calculator',
  'carousel-image-splitter',
  'env-file-validator',
  'pdf-page-resizer',
  'css-grid-builder',
  'css-flexbox-playground',
  'lorem-ipsum-generator',
  'quadratic-equation-solver',
  'minecraft-circle-generator',
  'packing-slip-creator',
  'morse-code-translator',
  'ieee754-float-visualizer',
  'bitwise-operator-calculator',
  'anagram-palindrome-checker',
  'fuel-economy-trip-splitter',
] as const;

for (const slug of APPS) {
  test(`${slug} keeps every locale title within 60 and description within 155 characters`, () => {
    const localesDir = new URL(`../src/apps/${slug}/locales/`, import.meta.url);
    const files = readdirSync(localesDir)
      .filter((file) => file.endsWith('.json'))
      .sort();
    assert.ok(files.includes('en.json'), `${slug} has an English pack`);
    for (const file of files) {
      const id = file.replace(/\.json$/, '');
      const { title, description } = JSON.parse(readFileSync(new URL(file, localesDir), 'utf8')) as {
        title: string;
        description: string;
      };
      assert.ok(
        title.length > 0 && title.length <= TITLE_LIMIT,
        `${slug} ${id} title has ${title.length} characters`,
      );
      assert.ok(
        description.length > 0 && description.length <= DESCRIPTION_LIMIT,
        `${slug} ${id} description has ${description.length} characters`,
      );
    }
  });
}
