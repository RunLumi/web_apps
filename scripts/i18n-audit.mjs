import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { locales } from '../src/lib/i18n/locales.ts';

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

function flatten(obj, prefix = '', out = new Map()) {
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [key, value] of Object.entries(obj)) {
      flatten(value, prefix ? `${prefix}.${key}` : key, out);
    }
  } else if (Array.isArray(obj)) {
    obj.forEach((item, idx) => flatten(item, `${prefix}[${idx}]`, out));
  } else {
    out.set(prefix, obj);
  }
  return out;
}

function placeholders(value) {
  if (typeof value !== 'string') return [];
  const matches = value.match(/\{[a-zA-Z0-9_]+\}/g);
  return matches ? [...new Set(matches)].sort() : [];
}

// serp-snippet-preview's example quotes the tool's default sample title, which keeps the
// " | Lumi" suffix on purpose: the example's character and pixel measurements depend on it.
const brandSuffixExempt = new Set([
  'apps/serp-snippet-preview/en.example',
  'apps/serp-snippet-preview/vi.example',
  'apps/serp-snippet-preview/de.example',
  'apps/serp-snippet-preview/es-419.example',
  'apps/serp-snippet-preview/es-es.example',
  'apps/serp-snippet-preview/ja.example',
  'apps/serp-snippet-preview/fr.example',
  'apps/serp-snippet-preview/pt-br.example',
  'apps/serp-snippet-preview/pt-pt.example',
  'apps/serp-snippet-preview/it.example',
  'apps/serp-snippet-preview/nl.example',
  'apps/serp-snippet-preview/ko.example',
  'apps/serp-snippet-preview/zh-hans.example',
  'apps/serp-snippet-preview/zh-hant.example',
]);

function checkTextQuality(label, value, errors) {
  if (typeof value !== 'string' || !value.trim()) {
    errors.push(`${label}: empty or non-string value`);
    return;
  }
  if (/\bTODO\b/.test(value)) errors.push(`${label}: contains TODO`);
  if (/\bnoindex\b/i.test(value)) errors.push(`${label}: contains noindex`);
  if (value.includes(' | Lumi') && !brandSuffixExempt.has(label)) {
    errors.push(`${label}: title contains " | Lumi" suffix`);
  }
}

function englishOverlapRatio(enMap, locMap, ignoreKeys = new Set()) {
  let checked = 0;
  let same = 0;
  for (const [key, enVal] of enMap.entries()) {
    if (ignoreKeys.has(key)) continue;
    if (typeof enVal !== 'string' || enVal.length < 18) continue;
    if (/^[\d\s.,:%+\-*/=<>()[\]{}|/\\_#"'`]+$/.test(enVal)) continue;
    checked += 1;
    if (locMap.get(key) === enVal) same += 1;
  }
  return checked === 0 ? 0 : same / checked;
}

const errors = [];
const warnings = [];
const seenCatTitles = new Map();
const seenCatDescs = new Map();
const seenAppTitles = new Map();
const seenAppDescs = new Map();

// 1. Validate site UI packs
const uiEn = readJson('src/i18n/ui/en.json');
const uiEnFlat = flatten(uiEn);
let uiCount = 0;

for (const loc of locales) {
  const path = `src/i18n/ui/${loc.id}.json`;
  if (!existsSync(path)) continue;
  uiCount += 1;
  const data = readJson(path);
  const flat = flatten(data);

  for (const key of uiEnFlat.keys()) {
    if (!flat.has(key)) errors.push(`ui/${loc.id}.json: missing key ${key}`);
  }
  for (const key of flat.keys()) {
    if (!uiEnFlat.has(key)) errors.push(`ui/${loc.id}.json: extra key ${key}`);
  }
  for (const [key, val] of flat.entries()) {
    checkTextQuality(`ui/${loc.id}.json:${key}`, val, errors);
    if (uiEnFlat.has(key)) {
      const enPh = placeholders(uiEnFlat.get(key));
      const locPh = placeholders(val);
      if (enPh.join(',') !== locPh.join(',')) {
        errors.push(`ui/${loc.id}.json:${key}: placeholder mismatch en=[${enPh}] vs [${locPh}]`);
      }
    }
  }
  if (loc.id !== 'en') {
    const overlap = englishOverlapRatio(uiEnFlat, flat, new Set(['footer.copyright']));
    if (overlap > 0.25) {
      errors.push(
        `ui/${loc.id}.json: high untranslated English overlap (${(overlap * 100).toFixed(1)}%)`,
      );
    }
  }
}

// 2. Validate category packs & global SEO uniqueness
const catEn = readJson('src/i18n/categories/en.json');
const catEnFlat = flatten(catEn);
let catCount = 0;

for (const loc of locales) {
  const path = `src/i18n/categories/${loc.id}.json`;
  if (!existsSync(path)) continue;
  catCount += 1;
  const data = readJson(path);
  const flat = flatten(data);

  for (const key of catEnFlat.keys()) {
    if (!flat.has(key)) errors.push(`categories/${loc.id}.json: missing key ${key}`);
  }
  for (const key of flat.keys()) {
    if (!catEnFlat.has(key)) errors.push(`categories/${loc.id}.json: extra key ${key}`);
  }
  for (const [key, val] of flat.entries()) {
    checkTextQuality(`categories/${loc.id}.json:${key}`, val, errors);
  }
  for (const [catId, copy] of Object.entries(data)) {
    const titleKey = `${copy.title}`.trim();
    const descKey = `${copy.description}`.trim();
    if (seenCatTitles.has(titleKey)) {
      errors.push(
        `categories/${loc.id}.json:${catId}: duplicate title with ${seenCatTitles.get(titleKey)} -> "${titleKey}"`,
      );
    } else {
      seenCatTitles.set(titleKey, `${loc.id}/${catId}`);
    }
    if (seenCatDescs.has(descKey)) {
      errors.push(
        `categories/${loc.id}.json:${catId}: duplicate description with ${seenCatDescs.get(descKey)}`,
      );
    } else {
      seenCatDescs.set(descKey, `${loc.id}/${catId}`);
    }
  }
  if (loc.id !== 'en') {
    const overlap = englishOverlapRatio(catEnFlat, flat);
    if (overlap > 0.2) {
      errors.push(
        `categories/${loc.id}.json: high untranslated English overlap (${(overlap * 100).toFixed(1)}%)`,
      );
    }
  }
}

// 3. Validate installed per-app locale packs
const appsDir = 'src/apps';
const apps = readdirSync(appsDir, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();

const perLocaleCounts = new Map(locales.map((l) => [l.id, 0]));
let appLocaleFiles = 0;

for (const app of apps) {
  const locDir = `${appsDir}/${app}/locales`;
  const enPath = `${locDir}/en.json`;
  if (!existsSync(enPath)) {
    errors.push(`apps/${app}: missing en.json`);
    continue;
  }
  const enData = readJson(enPath);
  const enUiKeys = Object.keys(enData.ui ?? {});
  const enFlat = flatten(enData);

  for (const file of readdirSync(locDir)
    .filter((f) => f.endsWith('.json'))
    .sort()) {
    const lang = file.slice(0, -5);
    if (!perLocaleCounts.has(lang)) {
      errors.push(`apps/${app}/locales/${file}: unknown locale id`);
      continue;
    }
    appLocaleFiles += 1;
    perLocaleCounts.set(lang, perLocaleCounts.get(lang) + 1);
    const data = readJson(`${locDir}/${file}`);
    const flat = flatten(data);

    for (const req of ['name', 'title', 'summary', 'description', 'keywords', 'example']) {
      checkTextQuality(`apps/${app}/${lang}.${req}`, data[req], errors);
    }
    if (!Array.isArray(data.steps) || data.steps.length === 0) {
      errors.push(`apps/${app}/${lang}: missing steps`);
    } else {
      data.steps.forEach((s, i) => checkTextQuality(`apps/${app}/${lang}.steps[${i}]`, s, errors));
    }
    if (!Array.isArray(data.faqs) || data.faqs.length === 0) {
      errors.push(`apps/${app}/${lang}: missing faqs`);
    } else {
      data.faqs.forEach((f, i) => {
        checkTextQuality(`apps/${app}/${lang}.faqs[${i}].q`, f?.q, errors);
        checkTextQuality(`apps/${app}/${lang}.faqs[${i}].a`, f?.a, errors);
      });
    }
    for (const key of enUiKeys) {
      if (!(key in (data.ui ?? {}))) {
        errors.push(`apps/${app}/${lang}: missing ui.${key}`);
      } else {
        checkTextQuality(`apps/${app}/${lang}.ui.${key}`, data.ui[key], errors);
        const enPh = placeholders(enData.ui[key]);
        const locPh = placeholders(data.ui[key]);
        if (enPh.join(',') !== locPh.join(',')) {
          errors.push(`apps/${app}/${lang}.ui.${key}: placeholder mismatch en=[${enPh}] vs [${locPh}]`);
        }
      }
    }

    const title = String(data.title ?? '').trim();
    const desc = String(data.description ?? '').trim();
    if (seenAppTitles.has(title)) {
      errors.push(`apps/${app}/${lang}: duplicate title with ${seenAppTitles.get(title)} -> "${title}"`);
    } else {
      seenAppTitles.set(title, `${app}/${lang}`);
    }
    if (seenAppDescs.has(desc)) {
      errors.push(`apps/${app}/${lang}: duplicate description with ${seenAppDescs.get(desc)}`);
    } else {
      seenAppDescs.set(desc, `${app}/${lang}`);
    }

    if (lang !== 'en') {
      const overlap = englishOverlapRatio(enFlat, flat);
      if (overlap > 0.35) {
        warnings.push(`apps/${app}/${lang}: ${(overlap * 100).toFixed(1)}% English overlap`);
      }
    }
  }
}

console.log(
  `i18n SEO Audit: ${uiCount}/${locales.length} UI packs, ${catCount}/${locales.length} category packs, ${appLocaleFiles} app locale files across ${apps.length} apps.`,
);
const activeAppLocales = [...perLocaleCounts.entries()].filter(([, n]) => n > 0);
console.log(
  `Active app locales (${activeAppLocales.length}): ${activeAppLocales.map(([id, n]) => `${id}=${n}`).join(', ')}`,
);
if (warnings.length > 0) {
  console.log(`\nWarnings (${warnings.length}):`);
  warnings.slice(0, 20).forEach((w) => console.log(`  WARN: ${w}`));
}
if (errors.length > 0) {
  console.error(`\nErrors (${errors.length}):`);
  errors.slice(0, 60).forEach((e) => console.error(`  ERR: ${e}`));
  process.exit(1);
}
console.log('\nPASS: zero errors.');
