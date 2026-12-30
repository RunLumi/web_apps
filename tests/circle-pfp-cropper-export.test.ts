import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';
import * as cropper from '../src/apps/circle-pfp-cropper/cropper.ts';

const app = fs.readFileSync(new URL('../src/apps/circle-pfp-cropper/App.tsx', import.meta.url), 'utf8');

describe('circle-pfp-cropper export', () => {
  it('names the file after the type the browser really encoded', () => {
    assert.equal(cropper.resolveEncodedFormat('image/webp'), 'webp');
    // Browsers without a WebP encoder hand back a PNG blob.
    assert.equal(cropper.resolveEncodedFormat('image/png'), 'png');
    assert.equal(cropper.resolveEncodedFormat(''), 'png');
    assert.match(app, /buildExportFilename\(asset\.name, outputSize, encoded\)/);
    assert.match(app, /ui\.webpUnsupported/);
  });

  it('keeps combining marks in export file names', () => {
    // macOS reports file names in decomposed (NFD) form.
    for (const name of ['ảnh đại diện', 'がぞう', 'รูปที่']) {
      const decomposed = name.normalize('NFD');
      assert.equal(
        cropper.buildExportFilename(`${decomposed}.png`, 512, 'png'),
        `${decomposed.replace(/ /g, '-')}-pfp-512.png`,
      );
    }
    assert.equal(cropper.buildExportFilename('!!!.png', 512, 'png'), 'avatar-pfp-512.png');
  });

  it('moves to MB instead of printing 1024.0 KB', () => {
    assert.equal(cropper.formatByteSize(1_048_524), '1023.9 KB');
    assert.equal(cropper.formatByteSize(1_048_525), '1.00 MB');
    assert.equal(cropper.formatByteSize(1_048_575), '1.00 MB');
  });

  it('ignores a slow decode once a newer image choice was made', () => {
    const beginLoad = cropper.createLatestGuard();
    const first = beginLoad();
    assert.equal(first(), true);
    const second = beginLoad();
    assert.equal(first(), false);
    assert.equal(second(), true);
    const between = (from: string, to: string) => app.slice(app.indexOf(from), app.indexOf(to));
    assert.match(between('const loadSample', '// Auto-load'), /beginLoad\(\)/);
    assert.match(between('const handleClear', 'const handleResetAll'), /beginLoad\(\)/);
    assert.match(
      between('const handleFile', '// Compute exact output'),
      /await createImageBitmap\(file\);\s+if \(!isLatest\(\)\)/,
    );
  });

  it('drops the old download link before encoding again', () => {
    const effect = app.slice(
      app.indexOf('// Debounced full-resolution'),
      app.indexOf('const updatePan'),
    );
    const beforeTimer = effect.slice(
      effect.indexOf("let objectUrl = ''"),
      effect.indexOf('window.setTimeout'),
    );
    assert.match(beforeTimer, /setExportState\(null\)/);
  });
});
