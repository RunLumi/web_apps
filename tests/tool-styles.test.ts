import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

// The site's CSP blocks inline <style> elements, so one in a component silently does nothing.
// Exported HTML and SVG text may contain <style>; JSX puts an expression straight after the tag.
test('no component renders an inline <style> element', () => {
  const offenders = readdirSync('src', { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.tsx'))
    .filter((file) => /<style[^>]*>\s*\{/.test(readFileSync(`src/${file}`, 'utf8')));
  assert.deepEqual(offenders, [], 'Link an App.css with ?url&no-inline instead');
});
