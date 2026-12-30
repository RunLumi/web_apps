import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { PDFDocument, PDFName } from 'pdf-lib';
import { DEFAULT_GRID_CONFIG } from '../src/apps/graph-paper-pdf/grid.ts';

// pdf.ts imports './grid' without an extension, which node does not resolve by itself.
registerHooks({
  resolve: (specifier, context, next) => next(specifier === './grid' ? './grid.ts' : specifier, context),
});
const { generateGridPdf } = await import('../src/apps/graph-paper-pdf/pdf.ts');

test('extra pages reuse the first page drawing instead of repeating it', async () => {
  const build = (pageCount: number) =>
    generateGridPdf({ ...DEFAULT_GRID_CONFIG, pattern: 'hex', pageCount });
  const one = await build(1);
  const many = await build(20);
  assert.ok(many.bytes.length < one.bytes.length * 2, `${many.bytes.length} bytes`);

  const pages = (await PDFDocument.load(many.bytes)).getPages();
  assert.equal(pages.length, 20);
  const drawing = (index: number) =>
    [PDFName.Contents, PDFName.Resources].map((name) => String(pages[index].node.get(name)));
  for (let i = 0; i < pages.length; i++) {
    assert.deepEqual(drawing(i), drawing(0));
    assert.deepEqual(pages[i].getSize(), pages[0].getSize());
  }
  assert.ok(pages[0].node.Contents());
});

test('preview strokes end where the PDF strokes end (default butt cap)', () => {
  const app = fs.readFileSync(new URL('../src/apps/graph-paper-pdf/App.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(app, /strokeLinecap/);
});
