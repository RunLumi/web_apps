import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildExtractedPdfFilename } from '../src/apps/pdf-page-extractor/pages.ts';

const app = readFileSync(new URL('../src/apps/pdf-page-extractor/App.tsx', import.meta.url), 'utf8');

describe('non-ASCII source names', () => {
  it('keeps accented and non-Latin letters instead of cutting them out', () => {
    assert.equal(buildExtractedPdfFilename('résumé.pdf', '1'), 'résumé-pages-1.pdf');
    assert.equal(buildExtractedPdfFilename('Báo cáo.pdf', '1'), 'Báo-cáo-pages-1.pdf');
    assert.equal(buildExtractedPdfFilename('Отчёт.pdf', '1'), 'Отчёт-pages-1.pdf');
    assert.equal(buildExtractedPdfFilename('報告書.pdf', '1'), '報告書-pages-1.pdf');
    // Decomposed accents, as macOS reports them.
    const nfd = 're\u0301sume\u0301';
    assert.equal(buildExtractedPdfFilename(`${nfd}.pdf`, '1'), `${nfd}-pages-1.pdf`);
  });

  it('still replaces reserved, control and bidi characters', () => {
    assert.equal(buildExtractedPdfFilename('a<b>:"c|?*\u202Ed.pdf', '1'), 'a-b-c-d-pages-1.pdf');
  });

  it('keeps a long multi-byte name within the 255-byte file name limit', () => {
    const pages = Array.from({ length: 40 }, (_, i) => String(100 + i * 2)).join(', ');
    for (const char of ['報', '𠮷']) {
      const name = buildExtractedPdfFilename(`${char.repeat(100)}.pdf`, pages);
      assert.ok(Buffer.byteLength(name) <= 255, `${Buffer.byteLength(name)} bytes`);
      assert.ok(name.isWellFormed(), 'no split surrogate pair');
      assert.ok(name.startsWith(char));
    }
  });
});

describe('file loading guards', () => {
  it('ignores a drop while a file is being read or extracted', () => {
    const drop = app.slice(app.indexOf('function handleDrop'), app.indexOf('function applyQuick'));
    assert.match(drop, /if \(loadingPdf \|\| extracting\) return;/);
  });

  it('resets the file input after a failed load so the same file can be chosen again', () => {
    const load = app.slice(
      app.indexOf('async function loadPdfFile'),
      app.indexOf('function handleClearFile'),
    );
    assert.equal(load.match(/resetFileInput\(\);/g)?.length, 2);
  });
});

describe('zero-width joiners and symbol-only names', () => {
  it('keeps zero-width joiners between letters of a Persian name', () => {
    assert.equal(buildExtractedPdfFilename('می\u200Cخواهم.pdf', '1'), 'می\u200Cخواهم-pages-1.pdf');
  });

  it('falls back to document when the name has no letter or digit', () => {
    assert.equal(buildExtractedPdfFilename('\u2764\uFE0F.pdf', '1'), 'document-pages-1.pdf');
    assert.equal(buildExtractedPdfFilename('\u200D.pdf', '1'), 'document-pages-1.pdf');
  });
});
