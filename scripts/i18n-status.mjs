import { existsSync, readdirSync } from 'node:fs';
import { locales } from '../src/lib/i18n/locales.ts';

const uiDir = 'src/i18n/ui';
const catDir = 'src/i18n/categories';
const appsDir = 'src/apps';

const installedUi = new Set(
  existsSync(uiDir) ? readdirSync(uiDir).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)) : [],
);
const installedCat = new Set(
  existsSync(catDir) ? readdirSync(catDir).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)) : [],
);
const apps = existsSync(appsDir)
  ? readdirSync(appsDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort()
  : [];

const appLocales = new Map();
for (const app of apps) {
  const locDir = `${appsDir}/${app}/locales`;
  const langs = existsSync(locDir)
    ? readdirSync(locDir).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5))
    : [];
  appLocales.set(app, new Set(langs));
}

console.log(`Lumi Web Apps — 86-Locale Coverage Report (${apps.length} apps, ${locales.length} target locales)\n`);

for (const tier of [1, 2, 3, 4]) {
  const tierLocales = locales.filter((l) => l.tier === tier);
  const ready = tierLocales.filter((l) => installedUi.has(l.id) && installedCat.has(l.id));
  const fullApps = ready.filter((l) => apps.length > 0 && apps.every((a) => appLocales.get(a).has(l.id)));
  const adTag = tier <= 3 ? 'AdSense-eligible' : 'AdSense-EXCLUDED';
  console.log(
    `Tier ${tier} (${adTag}): ${ready.length}/${tierLocales.length} site packs installed, ` +
      `${fullApps.length}/${tierLocales.length} cover all ${apps.length} apps` +
      (ready.length ? ` [${ready.map((l) => l.id).join(', ')}]` : ''),
  );
}

console.log('\nPer-app locale counts:');
for (const app of apps) {
  const langs = [...appLocales.get(app)].sort();
  console.log(`  - ${app}: ${langs.length}/${locales.length} (${langs.join(', ')})`);
}
