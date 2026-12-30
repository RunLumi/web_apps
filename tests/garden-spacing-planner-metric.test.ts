import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { build } from 'esbuild';
import {
  calculateGardenPlan,
  convertFieldUnits,
  DEFAULT_GARDEN_INPUT,
} from '../src/apps/garden-spacing-planner/garden.ts';

test('switching the default bed to metric keeps the plant counts', () => {
  const { width, length, depth, spacing } = DEFAULT_GARDEN_INPUT;
  const res = calculateGardenPlan({
    ...DEFAULT_GARDEN_INPUT,
    units: 'metric',
    width: Number(convertFieldUnits(String(width), 'bed', 'metric')),
    length: Number(convertFieldUnits(String(length), 'bed', 'metric')),
    depth: Number(convertFieldUnits(String(depth), 'depth', 'metric')),
    spacing: Number(convertFieldUnits(String(spacing), 'spacing', 'metric')),
  });
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.value.rectangular.totalPlants, 72);
  assert.equal(res.value.triangular.totalPlants, 84);
});

test('metric crop buttons use the locale decimal separator', async () => {
  // Renders the real component on the server, with the form state forced to metric units.
  const app = fileURLToPath(new URL('../src/apps/garden-spacing-planner/App.tsx', import.meta.url));
  const { outputFiles } = await build({
    stdin: {
      contents: `
        import { createElement } from 'react';
        import { renderToStaticMarkup } from 'react-dom/server';
        import App from ${JSON.stringify(app)};
        export const render = (lang) =>
          renderToStaticMarkup(createElement(App, { lang, ui: new Proxy({}, { get: (_, k) => (k === 'unitCm' ? 'cm' : String(k)) }), common: {} }));
      `,
      resolveDir: fileURLToPath(new URL('..', import.meta.url)),
    },
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    jsx: 'automatic',
    plugins: [
      {
        name: 'metric-state',
        setup(b) {
          b.onLoad({ filter: /garden-spacing-planner[\\/]App\.tsx$/ }, async (args) => {
            const { readFile } = await import('node:fs/promises');
            const source = await readFile(args.path, 'utf8');
            const forced = source.replace(
              'toFormState(DEFAULT_GARDEN_INPUT))',
              "toFormState({ ...DEFAULT_GARDEN_INPUT, units: 'metric' }))",
            );
            assert.notEqual(forced, source);
            return { contents: forced, loader: 'tsx' };
          });
        },
      },
    ],
  });
  const { createRequire } = await import('node:module');
  const module = { exports: {} as { render: (lang: string) => string } };
  new Function('module', 'exports', 'require', outputFiles[0].text)(
    module,
    module.exports,
    createRequire(import.meta.url),
  );
  assert.ok(module.exports.render('de').includes('>7,5 cm<'));
  assert.ok(module.exports.render('en').includes('>7.5 cm<'));
});
