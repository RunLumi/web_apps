import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  DEFAULT_COMMITS,
  DEFAULT_VERSION,
  MAX_COMMITS_LENGTH,
  MAX_COMMIT_LINES,
  MAX_VERSION_LENGTH,
  PRESETS,
  calculateSemVerBump,
  formatSemVer,
  parseCommits,
  invalidField,
  parseSemVer,
} from '../src/apps/semver-bump-calculator/semver.ts';

describe('parseSemVer', () => {
  it('parses standard, v-prefixed, prerelease, and build metadata versions', () => {
    const plain = parseSemVer('1.4.2');
    assert.equal(plain.ok, true);
    if (plain.ok) {
      assert.equal(plain.value.hasVPrefix, false);
      assert.equal(plain.value.major, 1);
      assert.equal(plain.value.minor, 4);
      assert.equal(plain.value.patch, 2);
      assert.deepEqual(plain.value.prerelease, []);
      assert.deepEqual(plain.value.build, []);
    }

    const withV = parseSemVer('v1.4.2');
    assert.equal(withV.ok, true);
    if (withV.ok) {
      assert.equal(withV.value.hasVPrefix, true);
      assert.equal(formatSemVer(withV.value), 'v1.4.2');
    }

    const pre = parseSemVer('1.4.2-alpha.1+build.42');
    assert.equal(pre.ok, true);
    if (pre.ok) {
      assert.deepEqual(pre.value.prerelease, ['alpha', '1']);
      assert.deepEqual(pre.value.build, ['build', '42']);
    }

    const zero = parseSemVer('0.3.1');
    assert.equal(zero.ok, true);
  });

  it('rejects empty, oversized, and invalid SemVer strings', () => {
    assert.deepEqual(parseSemVer('   '), { ok: false, error: 'empty' });
    assert.deepEqual(parseSemVer('1'.repeat(MAX_VERSION_LENGTH + 1)), {
      ok: false,
      error: 'too-long',
    });

    for (const bad of ['1.4', '01.2.3', '1.02.3', '1.2.3-', '1.2.3-01', 'abc', '1.2.3.4']) {
      assert.deepEqual(parseSemVer(bad), { ok: false, error: 'invalid-format' }, bad);
    }
  });
});

describe('calculateSemVerBump - core bump rules', () => {
  it('matches the default worked example (1.4.2 -> 1.5.0 minor)', () => {
    const res = calculateSemVerBump(DEFAULT_VERSION, DEFAULT_COMMITS);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.rawBump, 'minor');
    assert.equal(res.effectiveBump, 'minor');
    assert.equal(res.nextFormatted, '1.5.0');
    assert.equal(res.recognizedCount, 3);
    assert.equal(res.unrecognizedCount, 0);
    assert.equal(res.breakingCount, 0);
    assert.equal(res.initialDevApplied, false);
    assert.equal(res.gitTagCommand, 'git tag -a 1.5.0 -m "Release 1.5.0"');
    assert.equal(
      res.changelog,
      [
        '## 1.5.0',
        '',
        '### Features',
        '- **auth**: add OAuth2 login',
        '',
        '### Bug Fixes',
        '- **api**: handle empty query string',
        '',
        '### Other Changes',
        '- **docs**: update README',
      ].join('\n'),
    );
  });

  it('bumps patch for fix and perf commits, and respects perfAsPatch toggle', () => {
    const fixRes = calculateSemVerBump('1.4.2', 'fix(api): handle timeout');
    assert.equal(fixRes.ok, true);
    if (fixRes.ok) {
      assert.equal(fixRes.effectiveBump, 'patch');
      assert.equal(fixRes.nextFormatted, '1.4.3');
    }

    const perfRes = calculateSemVerBump('1.4.2', 'perf(db): add composite index');
    assert.equal(perfRes.ok, true);
    if (perfRes.ok) {
      assert.equal(perfRes.effectiveBump, 'patch');
      assert.equal(perfRes.nextFormatted, '1.4.3');
    }

    const perfOff = calculateSemVerBump('1.4.2', 'perf(db): add composite index', {
      perfAsPatch: false,
    });
    assert.equal(perfOff.ok, true);
    if (perfOff.ok) {
      assert.equal(perfOff.effectiveBump, 'none');
      assert.equal(perfOff.nextFormatted, '1.4.2');
      assert.equal(perfOff.changelog, '');
      assert.equal(perfOff.gitTagCommand, '');
    }
  });

  it('bumps major for ! marker, BREAKING CHANGE:, and BREAKING-CHANGE: footers', () => {
    const bangRes = calculateSemVerBump('1.4.2', 'feat(api)!: drop legacy v1 auth endpoints');
    assert.equal(bangRes.ok, true);
    if (bangRes.ok) {
      assert.equal(bangRes.effectiveBump, 'major');
      assert.equal(bangRes.nextFormatted, '2.0.0');
      assert.equal(bangRes.breakingCount, 1);
      assert.match(bangRes.changelog, /### Breaking Changes/);
    }

    const footerWithBlank = calculateSemVerBump(
      '1.4.2',
      [
        'feat(api): change auth header format',
        '',
        'Additional explanation line.',
        'BREAKING CHANGE: use Bearer token prefix',
        'Reviewed-by: Alice',
      ].join('\n'),
    );
    assert.equal(footerWithBlank.ok, true);
    if (footerWithBlank.ok) {
      assert.equal(footerWithBlank.effectiveBump, 'major');
      assert.equal(footerWithBlank.nextFormatted, '2.0.0');
      assert.equal(footerWithBlank.recognizedCount, 1);
      assert.equal(footerWithBlank.unrecognizedCount, 0);
      assert.match(footerWithBlank.changelog, /use Bearer token prefix/);
    }

    const hyphenFooterNoBlank = calculateSemVerBump(
      '1.4.2',
      ['chore(runtime): drop Node 18 support', 'BREAKING-CHANGE: minimum Node version is now 20'].join('\n'),
    );
    assert.equal(hyphenFooterNoBlank.ok, true);
    if (hyphenFooterNoBlank.ok) {
      assert.equal(hyphenFooterNoBlank.effectiveBump, 'major');
      assert.equal(hyphenFooterNoBlank.nextFormatted, '2.0.0');
      assert.equal(hyphenFooterNoBlank.breakingCount, 1);
      assert.match(hyphenFooterNoBlank.changelog, /minimum Node version is now 20/);
    }
  });

  it('does not bump for docs, style, refactor, test, build, ci, chore, or revert', () => {
    const types = ['docs', 'style', 'refactor', 'test', 'build', 'ci', 'chore', 'revert'];
    const log = types.map((t) => `${t}: sample change`).join('\n');
    const res = calculateSemVerBump('1.4.2', log);
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.effectiveBump, 'none');
      assert.equal(res.nextFormatted, '1.4.2');
      assert.equal(res.recognizedCount, types.length);
      assert.equal(res.unrecognizedCount, 0);
    }
  });

  it('respects v prefix option for output and git tag command', () => {
    const res = calculateSemVerBump('v1.4.2', 'feat: add export');
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.nextFormatted, 'v1.5.0');
      assert.equal(res.gitTagCommand, 'git tag -a v1.5.0 -m "Release v1.5.0"');
    }

    const forcedOff = calculateSemVerBump('v1.4.2', 'feat: add export', { includeVPrefix: false });
    assert.equal(forcedOff.ok, true);
    if (forcedOff.ok) {
      assert.equal(forcedOff.nextFormatted, '1.5.0');
      assert.equal(forcedOff.gitTagCommand, 'git tag -a 1.5.0 -m "Release 1.5.0"');
    }
  });
});

describe('0.x initial development mode', () => {
  it('bumps breaking -> minor and feat -> patch when major === 0 and enabled', () => {
    const breakingRes = calculateSemVerBump('0.3.1', 'feat(sdk)!: rename option', {
      initialDevMode: true,
    });
    assert.equal(breakingRes.ok, true);
    if (breakingRes.ok) {
      assert.equal(breakingRes.rawBump, 'major');
      assert.equal(breakingRes.effectiveBump, 'minor');
      assert.equal(breakingRes.initialDevApplied, true);
      assert.equal(breakingRes.nextFormatted, '0.4.0');
    }

    const featRes = calculateSemVerBump('0.3.1', 'feat(sdk): add retry helper', {
      initialDevMode: true,
    });
    assert.equal(featRes.ok, true);
    if (featRes.ok) {
      assert.equal(featRes.rawBump, 'minor');
      assert.equal(featRes.effectiveBump, 'patch');
      assert.equal(featRes.initialDevApplied, true);
      assert.equal(featRes.nextFormatted, '0.3.2');
    }

    const fixRes = calculateSemVerBump('0.3.1', 'fix(sdk): trim slash', {
      initialDevMode: true,
    });
    assert.equal(fixRes.ok, true);
    if (fixRes.ok) {
      assert.equal(fixRes.effectiveBump, 'patch');
      assert.equal(fixRes.initialDevApplied, false);
      assert.equal(fixRes.nextFormatted, '0.3.2');
    }
  });

  it('uses standard SemVer rules on 0.x when initialDevMode is disabled', () => {
    const res = calculateSemVerBump('0.3.1', 'feat(sdk)!: rename option', {
      initialDevMode: false,
    });
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.effectiveBump, 'major');
      assert.equal(res.initialDevApplied, false);
      assert.equal(res.nextFormatted, '1.0.0');
    }
  });
});

describe('prerelease bumps', () => {
  it('supports alpha, beta, and rc prerelease workflows', () => {
    const firstBeta = calculateSemVerBump('1.4.2', 'feat: add search', { prerelease: 'beta' });
    assert.equal(firstBeta.ok, true);
    if (firstBeta.ok) {
      assert.equal(firstBeta.nextFormatted, '1.5.0-beta.0');
    }

    const nextBeta = calculateSemVerBump('1.5.0-beta.0', 'fix: typo in search', {
      prerelease: 'beta',
    });
    assert.equal(nextBeta.ok, true);
    if (nextBeta.ok) {
      assert.equal(nextBeta.nextFormatted, '1.5.0-beta.1');
    }

    const promoteRc = calculateSemVerBump('1.5.0-beta.1', 'docs: update guide', {
      prerelease: 'rc',
    });
    assert.equal(promoteRc.ok, true);
    if (promoteRc.ok) {
      assert.equal(promoteRc.nextFormatted, '1.5.0-rc.0');
    }

    const escalateMajor = calculateSemVerBump('1.5.0-beta.0', 'feat!: redesign API', {
      prerelease: 'beta',
    });
    assert.equal(escalateMajor.ok, true);
    if (escalateMajor.ok) {
      assert.equal(escalateMajor.nextFormatted, '2.0.0-beta.0');
    }

    const incAlpha = calculateSemVerBump('1.4.2-alpha.1', 'chore: tidy scripts', {
      prerelease: 'alpha',
    });
    assert.equal(incAlpha.ok, true);
    if (incAlpha.ok) {
      assert.equal(incAlpha.nextFormatted, '1.4.2-alpha.2');
    }
  });
});

describe('unrecognized commits and input bounds', () => {
  it('flags non-conventional lines clearly without crashing', () => {
    const parsed = parseCommits(
      [
        'Update README manually',
        'feat(ui): add dark toggle',
        'just some random text',
        'fix(ui): fix focus ring',
      ].join('\n'),
    );

    assert.equal(parsed.length, 4);
    assert.equal(parsed[0].recognized, false);
    assert.equal(parsed[0].bump, 'none');
    assert.equal(parsed[1].recognized, true);
    assert.equal(parsed[1].bump, 'minor');
    assert.equal(parsed[2].recognized, false);
    assert.equal(parsed[3].recognized, true);
    assert.equal(parsed[3].bump, 'patch');

    const standaloneBreaking = parseCommits('BREAKING CHANGE: orphan footer');
    assert.equal(standaloneBreaking.length, 1);
    assert.equal(standaloneBreaking[0].recognized, false);
  });

  it('enforces input bounds for invalid versions, oversized commit logs, and line limits', () => {
    assert.deepEqual(calculateSemVerBump('', 'feat: x'), { ok: false, error: 'empty-version' });
    assert.deepEqual(calculateSemVerBump('not-a-semver', 'feat: x'), {
      ok: false,
      error: 'invalid-version',
    });
    assert.deepEqual(calculateSemVerBump('1.0.0', 'a'.repeat(MAX_COMMITS_LENGTH + 1)), {
      ok: false,
      error: 'commits-too-long',
    });
    assert.deepEqual(
      calculateSemVerBump('1.0.0', Array.from({ length: MAX_COMMIT_LINES + 1 }, () => 'fix: a').join('\n')),
      { ok: false, error: 'too-many-lines' },
    );
  });

  it('produces valid results for all quick presets', () => {
    assert.equal(calculateSemVerBump(PRESETS.patch.version, PRESETS.patch.commits, PRESETS.patch).ok, true);
    assert.equal(calculateSemVerBump(PRESETS.minor.version, PRESETS.minor.commits, PRESETS.minor).ok, true);
    assert.equal(calculateSemVerBump(PRESETS.major.version, PRESETS.major.commits, PRESETS.major).ok, true);
    const pre1 = calculateSemVerBump(PRESETS.pre1.version, PRESETS.pre1.commits, PRESETS.pre1);
    assert.equal(pre1.ok, true);
    if (pre1.ok) {
      assert.equal(pre1.nextFormatted, '0.4.0');
      assert.equal(pre1.effectiveBump, 'minor');
    }
  });
});

describe('stable release from a prerelease', () => {
  const next = (version: string, commits: string) => {
    const res = calculateSemVerBump(version, commits);
    assert.equal(res.ok, true);
    return res.ok ? res.nextFormatted : '';
  };

  it('finalizes a prerelease that already covers the bump', () => {
    assert.equal(next('1.4.2-alpha.1', 'fix: a'), '1.4.2');
    assert.equal(next('1.5.0-beta.1', 'feat: a'), '1.5.0');
    assert.equal(next('2.0.0-rc.0', 'feat!: a'), '2.0.0');
  });

  it('still bumps when the commits outgrow the prerelease', () => {
    assert.equal(next('1.4.2-alpha.1', 'feat: a'), '1.5.0');
    assert.equal(next('1.5.0-beta.1', 'feat!: a'), '2.0.0');
  });
});

describe('commits that require no release', () => {
  it('keeps build metadata and offers no changelog or tag', () => {
    for (const prerelease of ['', 'beta'] as const) {
      const res = calculateSemVerBump('1.4.2+build.7', 'docs: a', { prerelease });
      assert.equal(res.ok, true);
      if (!res.ok) return;
      assert.equal(res.nextFormatted, '1.4.2+build.7');
      assert.equal(res.changelog, '');
      assert.equal(res.gitTagCommand, '');
    }
  });

  it('drops build metadata once a commit does require a release', () => {
    const res = calculateSemVerBump('1.4.2+build.7', 'fix: a');
    assert.equal(res.ok && res.nextFormatted, '1.4.3');
  });

  it('still reports an invalid version with build metadata', () => {
    assert.deepEqual(calculateSemVerBump('1.4.2+', 'docs: a'), {
      ok: false,
      error: 'invalid-version',
    });
  });
});

describe('privacy note', () => {
  it('limits the claim to the input, since every page loads analytics', () => {
    const file = new URL('../src/apps/semver-bump-calculator/locales/en.json', import.meta.url);
    const note = (JSON.parse(readFileSync(file, 'utf8')) as { ui: { privacyNote: string } }).ui
      .privacyNote;
    assert.match(note, /never sent or stored/);
    assert.doesNotMatch(note, /zero network|locally/);
  });
});

describe('line limit boundary', () => {
  const lines = Array.from({ length: MAX_COMMIT_LINES }, () => 'fix: a').join('\n');

  it('accepts the maximum number of lines followed by a final line break', () => {
    for (const eol of ['\n', '\r\n', '\r']) {
      assert.equal(calculateSemVerBump('1.0.0', `${lines}${eol}`).ok, true, JSON.stringify(eol));
    }
  });

  it('still rejects one line more, including a trailing blank line', () => {
    for (const extra of ['\nfix: b', '\nfix: b\n', '\n\n']) {
      assert.deepEqual(calculateSemVerBump('1.0.0', `${lines}${extra}`), {
        ok: false,
        error: 'too-many-lines',
      });
    }
  });
});

describe('invalid input field', () => {
  it('points each error code at the field that caused it', () => {
    assert.equal(invalidField('empty-version'), 'version');
    assert.equal(invalidField('version-too-long'), 'version');
    assert.equal(invalidField('invalid-version'), 'version');
    assert.equal(invalidField('commits-too-long'), 'commits');
    assert.equal(invalidField('too-many-lines'), 'commits');
  });

  it('is wired to both inputs', () => {
    const app = readFileSync(
      new URL('../src/apps/semver-bump-calculator/App.tsx', import.meta.url),
      'utf8',
    );
    assert.match(app, /aria-invalid=\{badField === 'version'\}/);
    assert.match(app, /aria-invalid=\{badField === 'commits'\}/);
  });
});
