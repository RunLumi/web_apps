import assert from 'node:assert/strict';
import fs from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';
import * as grid from '../src/apps/graph-paper-pdf/grid.ts';

const app = new URL('../src/apps/graph-paper-pdf/', import.meta.url);
const source = fs.readFileSync(new URL('App.tsx', app), 'utf8').replace(/\r\n/g, '\n');

// App.tsx holds JSX, which node cannot load, so only the two pure helpers are evaluated.
const slice = (from: string, to: string) => source.slice(source.indexOf(from), source.indexOf(to));
const code = stripTypeScriptTypes(
  slice('function formatTemplate', 'function fmtSvg') +
    slice('function mapGridError', 'interface SvgLineGroup'),
);
const names = Object.keys(grid).filter((name) => /^(MIN|MAX)_/.test(name));
const mapGridError = new Function(...names, `${code}; return mapGridError;`)(
  ...names.map((name) => grid[name as keyof typeof grid]),
) as (error: grid.GridError, ui: Record<string, string>, numFmt: Intl.NumberFormat) => string;

const message = (lang: string, override: Partial<grid.GridConfig>) => {
  const ui = JSON.parse(fs.readFileSync(new URL(`locales/${lang}.json`, app), 'utf8')).ui;
  const result = grid.buildGridGeometry({ ...grid.DEFAULT_GRID_CONFIG, ...override });
  if (result.ok) assert.fail('expected a validation error');
  return mapGridError(result.error, ui, new Intl.NumberFormat(lang, { maximumFractionDigits: 2 }));
};

test('limit messages use the decimal separator of the page locale', () => {
  assert.match(message('de', { thicknessPt: 9 }), /zwischen 0,2 und 3 pt/);
  assert.match(message('es-es', { opacity: 0 }), /entre 0,1 y 1\./);
  assert.match(message('en', { opacity: 0 }), /between 0\.1 and 1\./);
});

// The pattern switch has no tab panels or arrow-key handling, so it must not announce itself as tabs.
test('the pattern switch is a group of pressed-state buttons, not an incomplete tab list', () => {
  assert.doesNotMatch(source, /role="tab(list)?"|aria-selected/);
  assert.match(source, /role="group"\s+aria-label=\{ui\.patternLabel\}/);
  assert.match(
    source,
    /aria-pressed=\{active\}\s+className=\{active \? 'btn primary' : 'btn'\}\s+onClick=\{\(\) => \{\s+setPattern\(item\);/,
  );
});
