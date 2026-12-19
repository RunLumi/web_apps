// Isolated static-build exercise only. Generated pages must never enter the real dist directory.
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createApp } from './scaffold.mjs';
import { groupKeys } from '../src/lib/model.ts';

const root = mkdtempSync(join(tmpdir(), 'lumi-scale-'));
const start = performance.now();
try {
  for (const file of [
    'src',
    'public',
    'scripts',
    'package.json',
    'astro.config.mjs',
    'tsconfig.json',
    'wrangler.jsonc',
  ]) {
    cpSync(file, join(root, file), { recursive: true });
  }
  symlinkSync(resolve('node_modules'), join(root, 'node_modules'), 'junction');
  for (let i = 1; i <= 1000; i++) createApp(root, 'scale-test-' + i, groupKeys[i % groupKeys.length], i);
  const run = (cmd, args) =>
    execFileSync(process.execPath, [resolve(cmd), ...args], {
      cwd: root,
      stdio: 'inherit',
      env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' },
    });
  // Use the temporary copies of post-processing scripts, which resolve paths from cwd.
  run('node_modules/astro/bin/astro.mjs', ['build', '--silent']);
  run(join(root, 'scripts/pack.mjs'), []);
  run(join(root, 'scripts/verify.mjs'), []);
  const catalog = JSON.parse(readFileSync(join(root, 'dist/webapps/catalog-en.json'), 'utf8'));
  const files = readdirSync(join(root, 'dist/webapps'), { recursive: true });
  console.log(
    `${catalog.length} apps, ${files.filter((f) => f.endsWith('.html')).length} HTML files, ${((performance.now() - start) / 1000).toFixed(1)}s including validation.`,
  );
} finally {
  rmSync(root, { recursive: true, force: true });
}
