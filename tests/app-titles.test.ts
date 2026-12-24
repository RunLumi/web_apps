import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { titleBrandSuffix } from '../src/lib/model.ts';

// src/pages/[...path].astro appends titleBrandSuffix (" | Lumi") to every page title, so a pack
// title that already ends with the brand (with any separator) renders the brand twice in <title>.
const DUPLICATE_BRAND = /\s[|—–-]\s*Lumi(?:\s+Web\s+Apps)?\s*$/;

const appsDir = fileURLToPath(new URL('../src/apps/', import.meta.url));

function titlesWithDuplicateBrand(): string[] {
  const offenders: string[] = [];
  for (const slug of readdirSync(appsDir)) {
    const localesDir = join(appsDir, slug, 'locales');
    if (!existsSync(localesDir)) continue;
    for (const file of readdirSync(localesDir)) {
      if (!file.endsWith('.json')) continue;
      const pack = JSON.parse(readFileSync(join(localesDir, file), 'utf8')) as { title?: unknown };
      if (typeof pack.title === 'string' && DUPLICATE_BRAND.test(pack.title)) {
        offenders.push(`${slug}/${file}: ${pack.title}`);
      }
    }
  }
  return offenders;
}

describe('app titles and the brand suffix the page template adds', () => {
  it('flags a trailing Lumi brand with any separator and keeps Lumi mid-title', () => {
    assert.equal(DUPLICATE_BRAND.test('Focus Timer | Lumi'), true);
    assert.equal(DUPLICATE_BRAND.test('Focus Timer | Lumi Web Apps'), true);
    assert.equal(DUPLICATE_BRAND.test(`Focus Timer${titleBrandSuffix}`), true);
    assert.equal(DUPLICATE_BRAND.test('401(k) Simulator — Lumi'), true);
    assert.equal(DUPLICATE_BRAND.test('Focus Timer'), false);
    assert.equal(DUPLICATE_BRAND.test('Lumi Colour Picker — Hex & RGB'), false);
    assert.equal(DUPLICATE_BRAND.test('Illumination — Moon Phase Calendar'), false);
  });

  it('no app pack title repeats the brand that the page template appends', () => {
    assert.deepEqual(titlesWithDuplicateBrand(), []);
  });
});
