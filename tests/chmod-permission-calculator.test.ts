import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRESETS,
  UMASK_PRESETS,
  auditPermissions,
  buildCliCommands,
  formatBinary,
  modeToClauseSymbolic,
  modeToLsSymbolic,
  modeToNumeric,
  modeToOctal,
  numericToMode,
  parseOctal,
  parseSymbolic,
  sanitizeShellPath,
  simulateUmask,
} from '../src/apps/chmod-permission-calculator/chmod.ts';

test('worked example: 4755 file and umask 022 match exact outputs', () => {
  const res = parseOctal('4755');
  if (!res.ok) assert.fail(res.error);

  const octal = modeToOctal(res.data);
  assert.equal(octal.octal4, '4755');
  assert.equal(octal.octal3, '755');
  assert.equal(octal.compact, '4755');
  assert.equal(octal.specialDigit, 4);

  assert.equal(modeToLsSymbolic(res.data, 'file'), '-rwsr-xr-x');
  assert.equal(modeToClauseSymbolic(res.data), 'u=rwxs,g=rx,o=rx');
  assert.equal(formatBinary(modeToNumeric(res.data), 4), '100 111 101 101');

  const findings = auditPermissions(res.data, 'file');
  assert.ok(findings.some((f) => f.code === 'setuid-setgid-active' && f.severity === 'warning'));

  const cli = buildCliCommands(res.data, 'file');
  assert.equal(cli.standard, 'chmod 4755 path/to/file');

  const umask = simulateUmask('022');
  if (!umask.ok) assert.fail(umask.error);
  assert.equal(umask.data.fileOctal, '644');
  assert.equal(umask.data.fileSymbolic, '-rw-r--r--');
  assert.equal(umask.data.dirOctal, '755');
  assert.equal(umask.data.dirSymbolic, 'drwxr-xr-x');
});

test('all 8 built-in presets parse and format accurately', () => {
  assert.equal(PRESETS.length, 8);
  const expected: Record<string, string> = {
    '644': '-rw-r--r--',
    '755': 'drwxr-xr-x',
    '600': '-rw-------',
    '700': 'drwx------',
    '400': '-r--------',
    '1777': 'drwxrwxrwt',
    '2775': 'drwxrwsr-x',
    '4755': '-rwsr-xr-x',
  };

  for (const preset of PRESETS) {
    const res = parseOctal(preset.octal);
    if (!res.ok) assert.fail(`preset ${preset.octal}: ${res.error}`);
    assert.equal(modeToLsSymbolic(res.data, preset.fileType), expected[preset.octal]);
    assert.equal(modeToOctal(res.data).compact, preset.octal);
  }
});

test('round-trip consistency across all 4096 possible 4-digit modes', () => {
  for (let value = 0; value <= 0o7777; value += 1) {
    const mode = numericToMode(value);
    assert.equal(modeToNumeric(mode), value);

    const octal4 = modeToOctal(mode).octal4;
    const parsedOctal = parseOctal(octal4);
    if (!parsedOctal.ok) assert.fail(`octal ${octal4}: ${parsedOctal.error}`);
    assert.equal(modeToNumeric(parsedOctal.data), value);

    const ls = modeToLsSymbolic(mode, 'file');
    const parsedLs = parseSymbolic(ls);
    if (!parsedLs.ok) assert.fail(`ls ${ls}: ${parsedLs.error}`);
    assert.equal(modeToNumeric(parsedLs.data.mode), value);
    assert.equal(parsedLs.data.detectedType, 'file');

    const clause = modeToClauseSymbolic(mode);
    const parsedClause = parseSymbolic(clause);
    if (!parsedClause.ok) assert.fail(`clause ${clause}: ${parsedClause.error}`);
    assert.equal(modeToNumeric(parsedClause.data.mode), value);
  }
});

test('parseOctal validation handles empty, malformed, and out-of-range digits', () => {
  const emptyRes = parseOctal('   ');
  assert.equal(emptyRes.ok, false);
  if (!emptyRes.ok) assert.equal(emptyRes.error, 'empty');

  const shortRes = parseOctal('75');
  assert.equal(shortRes.ok, false);
  if (!shortRes.ok) assert.equal(shortRes.error, 'invalid-format');

  const longRes = parseOctal('00755');
  assert.equal(longRes.ok, false);
  if (!longRes.ok) assert.equal(longRes.error, 'invalid-format');

  const alphaRes = parseOctal('7a5');
  assert.equal(alphaRes.ok, false);
  if (!alphaRes.ok) assert.equal(alphaRes.error, 'invalid-format');

  const rangeRes = parseOctal('789');
  assert.equal(rangeRes.ok, false);
  if (!rangeRes.ok) assert.equal(rangeRes.error, 'out-of-range');
});

test('parseSymbolic handles ls -l uppercase S/T, 9-char strings, and chmod clauses', () => {
  const uppercaseS = parseSymbolic('-rwSr--r--');
  if (!uppercaseS.ok) assert.fail(uppercaseS.error);
  assert.equal(modeToOctal(uppercaseS.data.mode).octal4, '4644');
  assert.equal(uppercaseS.data.detectedType, 'file');

  const uppercaseT = parseSymbolic('drwxrwxr-T');
  if (!uppercaseT.ok) assert.fail(uppercaseT.error);
  assert.equal(modeToOctal(uppercaseT.data.mode).octal4, '1774');
  assert.equal(uppercaseT.data.detectedType, 'directory');

  const nineChar = parseSymbolic('rwxr-xr-x');
  if (!nineChar.ok) assert.fail(nineChar.error);
  assert.equal(modeToOctal(nineChar.data.mode).octal3, '755');
  assert.equal(nineChar.data.detectedType, null);

  const clause = parseSymbolic('u=rwx,go=rx');
  if (!clause.ok) assert.fail(clause.error);
  assert.equal(modeToOctal(clause.data.mode).octal3, '755');
  assert.equal(clause.data.format, 'clause');

  const emptyOthers = parseSymbolic('u=rw,g=r,o=');
  if (!emptyOthers.ok) assert.fail(emptyOthers.error);
  assert.equal(modeToOctal(emptyOthers.data.mode).octal3, '640');

  const relative = parseSymbolic('g+w,o-rwx,u+s', numericToMode(0o755));
  if (!relative.ok) assert.fail(relative.error);
  assert.equal(modeToOctal(relative.data.mode).octal4, '4770');

  const stickyAdd = parseSymbolic('+t', numericToMode(0o777));
  if (!stickyAdd.ok) assert.fail(stickyAdd.error);
  assert.equal(modeToOctal(stickyAdd.data.mode).octal4, '1777');

  const bad1 = parseSymbolic('');
  assert.equal(bad1.ok, false);
  if (!bad1.ok) assert.equal(bad1.error, 'empty');

  const bad2 = parseSymbolic('not-a-mode');
  assert.equal(bad2.ok, false);
  if (!bad2.ok) assert.equal(bad2.error, 'invalid-format');

  const bad3 = parseSymbolic('zrwxr-xr-x');
  assert.equal(bad3.ok, false);
  if (!bad3.ok) assert.equal(bad3.error, 'invalid-format');
});

test('symbolic X adds execute for directories and only for files that already have one', () => {
  // GNU chmod: X sets execute when the target is a directory or already has an execute bit.
  const dir = parseSymbolic('a+X', numericToMode(0o644), 'directory');
  if (!dir.ok) assert.fail(dir.error);
  assert.equal(modeToNumeric(dir.data.mode), 0o755);

  const plainFile = parseSymbolic('a+X', numericToMode(0o644), 'file');
  if (!plainFile.ok) assert.fail(plainFile.error);
  assert.equal(modeToNumeric(plainFile.data.mode), 0o644);

  const execFile = parseSymbolic('a+X', numericToMode(0o744), 'file');
  if (!execFile.ok) assert.fail(execFile.error);
  assert.equal(modeToNumeric(execFile.data.mode), 0o755);

  const setDir = parseSymbolic('=X', numericToMode(0o600), 'directory');
  if (!setDir.ok) assert.fail(setDir.error);
  assert.equal(modeToNumeric(setDir.data.mode), 0o111);
});

test('simulateUmask matches POSIX bitwise masking including edge cases', () => {
  assert.deepEqual([...UMASK_PRESETS], ['022', '002', '027', '077']);

  const cases: [string, string, string][] = [
    ['022', '644', '755'],
    ['002', '664', '775'],
    ['027', '640', '750'],
    ['077', '600', '700'],
    ['033', '644', '744'], // Bitwise edge case: 0o666 & ~0o033 = 0o644, NOT 633
    ['0022', '644', '755'],
  ];

  for (const [mask, expFile, expDir] of cases) {
    const res = simulateUmask(mask);
    if (!res.ok) assert.fail(`umask ${mask}: ${res.error}`);
    assert.equal(res.data.fileOctal, expFile);
    assert.equal(res.data.dirOctal, expDir);
  }

  const invalid = simulateUmask('088');
  assert.equal(invalid.ok, false);
  if (!invalid.ok) assert.equal(invalid.error, 'out-of-range');
});

test('auditPermissions detects critical risks, SSH recommendations, and safe modes', () => {
  const setuidWorld = auditPermissions(numericToMode(0o4777), 'file');
  assert.ok(setuidWorld.some((f) => f.code === 'setuid-world-writable' && f.severity === 'critical'));

  const mode777 = auditPermissions(numericToMode(0o777), 'directory');
  assert.ok(mode777.some((f) => f.code === 'world-writable-exec' && f.severity === 'critical'));

  const mode666 = auditPermissions(numericToMode(0o666), 'file');
  assert.ok(mode666.some((f) => f.code === 'world-writable' && f.severity === 'warning'));

  const tmpSticky = auditPermissions(numericToMode(0o1777), 'directory');
  assert.ok(tmpSticky.some((f) => f.code === 'sticky-shared-dir' && f.severity === 'info'));
  assert.ok(!tmpSticky.some((f) => f.severity === 'critical'));

  const sharedTeam = auditPermissions(numericToMode(0o2775), 'directory');
  assert.ok(sharedTeam.some((f) => f.code === 'setgid-shared-dir' && f.severity === 'info'));

  const sshKeyWarn = auditPermissions(numericToMode(0o644), 'file', '~/.ssh/id_rsa');
  assert.ok(sshKeyWarn.some((f) => f.code === 'ssh-private-key-tip' && f.severity === 'warning'));

  const sshKeyOk = auditPermissions(numericToMode(0o600), 'file', '~/.ssh/id_rsa');
  assert.ok(!sshKeyOk.some((f) => f.code === 'ssh-private-key-tip'));
  assert.ok(sshKeyOk.some((f) => f.code === 'standard-safe' && f.severity === 'ok'));

  const sshDirWarn = auditPermissions(numericToMode(0o755), 'directory', '~/.ssh');
  assert.ok(sshDirWarn.some((f) => f.code === 'ssh-dir-tip' && f.severity === 'warning'));

  const noOwner = auditPermissions(numericToMode(0o000), 'file');
  assert.ok(noOwner.some((f) => f.code === 'no-owner-access' && f.severity === 'warning'));

  const readonlyCert = auditPermissions(numericToMode(0o400), 'file');
  assert.ok(readonlyCert.some((f) => f.code === 'readonly-safe' && f.severity === 'ok'));
});

test('buildCliCommands and sanitizeShellPath generate safe shell commands', () => {
  assert.equal(sanitizeShellPath('/var/www/app'), '/var/www/app');
  assert.equal(sanitizeShellPath("/tmp/my app's dir"), "'/tmp/my app'\\''s dir'");

  const dirCli = buildCliCommands(numericToMode(0o755), 'directory');
  assert.equal(dirCli.standard, 'chmod 755 path/to/dir');
  assert.equal(dirCli.recursive, 'chmod -R 755 path/to/dir');
  assert.equal(dirCli.symbolic, 'chmod u=rwx,g=rx,o=rx path/to/dir');
  assert.equal(dirCli.findDirs, 'find . -type d -exec chmod 755 {} +');
  assert.equal(dirCli.findFiles, 'find . -type f -exec chmod 644 {} +');

  const spacedCli = buildCliCommands(numericToMode(0o600), 'file', '/home/user/my key.pem');
  assert.equal(spacedCli.standard, "chmod 600 '/home/user/my key.pem'");
  assert.equal(spacedCli.findFiles, "find '/home/user/my key.pem' -type f -exec chmod 600 {} +");
});
