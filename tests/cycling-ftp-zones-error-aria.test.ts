import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const app = readFileSync(new URL('../src/apps/cycling-ftp-zones/App.tsx', import.meta.url), 'utf8');

describe('cycling-ftp-zones error association', () => {
  it('gives the error alert the id the inputs point to', () => {
    assert.match(app, /const\s+errorId\s*=\s*useId\(\)/);
    assert.match(app, /<p\s+id=\{errorId\}\s+role="alert">/);
  });

  it('marks and describes only the input the error is about', () => {
    for (const field of ['power', 'weight']) {
      assert.match(app, new RegExp(`aria-invalid=\\{${field}Invalid\\s*\\|\\|\\s*undefined\\}`));
      assert.match(
        app,
        new RegExp(`aria-describedby=\\{${field}Invalid\\s*\\?\\s*errorId\\s*:\\s*undefined\\}`),
      );
      assert.match(app, new RegExp(`const\\s+${field}Invalid\\s*=[^;]*'${field}_range'`));
      assert.match(app, new RegExp(`const\\s+${field}Invalid\\s*=[^;]*'${field}_required'`));
    }
  });
});
