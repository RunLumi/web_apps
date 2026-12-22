export type Role = 'owner' | 'group' | 'others';
export type PermBit = 'read' | 'write' | 'execute';
export type SpecialBit = 'setuid' | 'setgid' | 'sticky';
export type FileType = 'file' | 'directory';

export type RolePerms = {
  read: boolean;
  write: boolean;
  execute: boolean;
};

export type PermissionMode = {
  owner: RolePerms;
  group: RolePerms;
  others: RolePerms;
  setuid: boolean;
  setgid: boolean;
  sticky: boolean;
};

export type Result<T, E> = { ok: true; data: T } | { ok: false; error: E };

export type OctalErrorCode = 'empty' | 'invalid-format' | 'out-of-range';
export type SymbolicErrorCode = 'empty' | 'invalid-format';

export type OctalBreakdown = {
  octal3: string;
  octal4: string;
  compact: string;
  specialDigit: number;
  ownerDigit: number;
  groupDigit: number;
  othersDigit: number;
};

export type ParsedSymbolic = {
  mode: PermissionMode;
  detectedType: FileType | null;
  format: 'ls' | 'clause';
};

export type UmaskResult = {
  umaskOctal: string;
  umaskMode: PermissionMode;
  fileOctal: string;
  fileSymbolic: string;
  fileMode: PermissionMode;
  dirOctal: string;
  dirSymbolic: string;
  dirMode: PermissionMode;
};

export type AuditSeverity = 'critical' | 'warning' | 'info' | 'ok';

export type AuditFindingCode =
  | 'setuid-world-writable'
  | 'world-writable-exec'
  | 'world-writable'
  | 'group-writable-exec'
  | 'setuid-setgid-active'
  | 'setgid-shared-dir'
  | 'sticky-shared-dir'
  | 'ssh-private-key-tip'
  | 'ssh-dir-tip'
  | 'no-owner-access'
  | 'readonly-safe'
  | 'standard-safe';

export type AuditFinding = {
  code: AuditFindingCode;
  severity: AuditSeverity;
};

export type PresetItem = {
  id: string;
  octal: string;
  fileType: FileType;
};

export type CliCommands = {
  standard: string;
  recursive: string;
  symbolic: string;
  findDirs: string;
  findFiles: string;
};

export const PRESETS: readonly PresetItem[] = [
  { id: '644', octal: '644', fileType: 'file' },
  { id: '755', octal: '755', fileType: 'directory' },
  { id: '600', octal: '600', fileType: 'file' },
  { id: '700', octal: '700', fileType: 'directory' },
  { id: '400', octal: '400', fileType: 'file' },
  { id: '1777', octal: '1777', fileType: 'directory' },
  { id: '2775', octal: '2775', fileType: 'directory' },
  { id: '4755', octal: '4755', fileType: 'file' },
];

export const UMASK_PRESETS: readonly string[] = ['022', '002', '027', '077'];

export const MAX_PATH_LENGTH = 260;

export function cloneMode(mode: PermissionMode): PermissionMode {
  return {
    owner: { ...mode.owner },
    group: { ...mode.group },
    others: { ...mode.others },
    setuid: mode.setuid,
    setgid: mode.setgid,
    sticky: mode.sticky,
  };
}

export function roleToDigit(role: RolePerms): number {
  return (role.read ? 4 : 0) + (role.write ? 2 : 0) + (role.execute ? 1 : 0);
}

export function digitToRole(digit: number): RolePerms {
  const d = digit & 7;
  return {
    read: (d & 4) !== 0,
    write: (d & 2) !== 0,
    execute: (d & 1) !== 0,
  };
}

export function modeToNumeric(mode: PermissionMode): number {
  const special =
    (mode.setuid ? 0o4000 : 0) +
    (mode.setgid ? 0o2000 : 0) +
    (mode.sticky ? 0o1000 : 0);
  const owner = roleToDigit(mode.owner) << 6;
  const group = roleToDigit(mode.group) << 3;
  const others = roleToDigit(mode.others);
  return special | owner | group | others;
}

export function numericToMode(value: number): PermissionMode {
  const masked = value & 0o7777;
  return {
    setuid: (masked & 0o4000) !== 0,
    setgid: (masked & 0o2000) !== 0,
    sticky: (masked & 0o1000) !== 0,
    owner: digitToRole((masked >> 6) & 7),
    group: digitToRole((masked >> 3) & 7),
    others: digitToRole(masked & 7),
  };
}

export function modeToOctal(mode: PermissionMode): OctalBreakdown {
  const specialDigit =
    (mode.setuid ? 4 : 0) + (mode.setgid ? 2 : 0) + (mode.sticky ? 1 : 0);
  const ownerDigit = roleToDigit(mode.owner);
  const groupDigit = roleToDigit(mode.group);
  const othersDigit = roleToDigit(mode.others);
  const octal3 = `${ownerDigit}${groupDigit}${othersDigit}`;
  const octal4 = `${specialDigit}${octal3}`;
  return {
    octal3,
    octal4,
    compact: specialDigit > 0 ? octal4 : octal3,
    specialDigit,
    ownerDigit,
    groupDigit,
    othersDigit,
  };
}

export function parseOctal(input: string): Result<PermissionMode, OctalErrorCode> {
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, error: 'empty' };
  }
  if (!/^\d{3,4}$/.test(trimmed)) {
    return { ok: false, error: 'invalid-format' };
  }
  if (!/^[0-7]{3,4}$/.test(trimmed)) {
    return { ok: false, error: 'out-of-range' };
  }
  const value = Number.parseInt(trimmed, 8);
  return { ok: true, data: numericToMode(value) };
}

function formatRoleLs(role: RolePerms, specialChar: 's' | 't' | null, specialOn: boolean): string {
  const r = role.read ? 'r' : '-';
  const w = role.write ? 'w' : '-';
  let x = role.execute ? 'x' : '-';
  if (specialChar && specialOn) {
    x = role.execute ? specialChar : specialChar.toUpperCase();
  }
  return `${r}${w}${x}`;
}

export function modeToLsSymbolic(mode: PermissionMode, fileType: FileType): string {
  const prefix = fileType === 'directory' ? 'd' : '-';
  const u = formatRoleLs(mode.owner, 's', mode.setuid);
  const g = formatRoleLs(mode.group, 's', mode.setgid);
  const o = formatRoleLs(mode.others, 't', mode.sticky);
  return `${prefix}${u}${g}${o}`;
}

function formatRoleClause(role: RolePerms, specialChar: 's' | 't' | null, specialOn: boolean): string {
  let out = '';
  if (role.read) out += 'r';
  if (role.write) out += 'w';
  if (role.execute) out += 'x';
  if (specialChar && specialOn) out += specialChar;
  return out;
}

export function modeToClauseSymbolic(mode: PermissionMode): string {
  const u = formatRoleClause(mode.owner, 's', mode.setuid);
  const g = formatRoleClause(mode.group, 's', mode.setgid);
  const o = formatRoleClause(mode.others, 't', mode.sticky);
  return `u=${u},g=${g},o=${o}`;
}

export function formatBinary(value: number, groups = 4): string {
  const masked = value & (groups === 3 ? 0o777 : 0o7777);
  const parts: string[] = [];
  for (let i = groups - 1; i >= 0; i -= 1) {
    parts.push(((masked >> (i * 3)) & 7).toString(2).padStart(3, '0'));
  }
  return parts.join(' ');
}

function parseLsTriad(
  triad: string,
  roleName: Role,
): Result<{ perms: RolePerms; special: boolean }, SymbolicErrorCode> {
  if (triad.length !== 3) {
    return { ok: false, error: 'invalid-format' };
  }
  const [rc, wc, xc] = triad;
  if (rc !== 'r' && rc !== '-') return { ok: false, error: 'invalid-format' };
  if (wc !== 'w' && wc !== '-') return { ok: false, error: 'invalid-format' };

  const read = rc === 'r';
  const write = wc === 'w';
  let execute = false;
  let special = false;

  if (xc === 'x') {
    execute = true;
  } else if (xc === '-') {
    execute = false;
  } else if ((roleName === 'owner' || roleName === 'group') && (xc === 's' || xc === 'S')) {
    execute = xc === 's';
    special = true;
  } else if (roleName === 'others' && (xc === 't' || xc === 'T')) {
    execute = xc === 't';
    special = true;
  } else {
    return { ok: false, error: 'invalid-format' };
  }

  return { ok: true, data: { perms: { read, write, execute }, special } };
}

function tryParseLsSymbolic(trimmed: string): Result<ParsedSymbolic, SymbolicErrorCode> | null {
  let detectedType: FileType | null = null;
  let body = trimmed;

  if (trimmed.length === 10) {
    const typeChar = trimmed[0];
    if (!/^[-dlbcps]$/.test(typeChar)) {
      return null;
    }
    detectedType = typeChar === 'd' ? 'directory' : typeChar === '-' ? 'file' : null;
    body = trimmed.slice(1);
  } else if (trimmed.length !== 9) {
    return null;
  }

  if (!/^[rwxstST-]{9}$/.test(body)) {
    return null;
  }

  const ownerRes = parseLsTriad(body.slice(0, 3), 'owner');
  if (!ownerRes.ok) return ownerRes;
  const groupRes = parseLsTriad(body.slice(3, 6), 'group');
  if (!groupRes.ok) return groupRes;
  const othersRes = parseLsTriad(body.slice(6, 9), 'others');
  if (!othersRes.ok) return othersRes;

  return {
    ok: true,
    data: {
      mode: {
        owner: ownerRes.data.perms,
        group: groupRes.data.perms,
        others: othersRes.data.perms,
        setuid: ownerRes.data.special,
        setgid: groupRes.data.special,
        sticky: othersRes.data.special,
      },
      detectedType,
      format: 'ls',
    },
  };
}

function applyClauseOperator(
  current: PermissionMode,
  who: string,
  op: '=' | '+' | '-',
  perms: string,
  baseExec: boolean,
): PermissionMode {
  const next = cloneMode(current);
  const targets: Role[] = [];
  if (!who || who.includes('a')) {
    targets.push('owner', 'group', 'others');
  } else {
    if (who.includes('u')) targets.push('owner');
    if (who.includes('g')) targets.push('group');
    if (who.includes('o')) targets.push('others');
  }

  const hasR = perms.includes('r');
  const hasW = perms.includes('w');
  const hasX = perms.includes('x') || (perms.includes('X') && baseExec);
  const hasS = perms.includes('s');
  const hasT = perms.includes('t');

  for (const role of targets) {
    if (op === '=') {
      next[role].read = hasR;
      next[role].write = hasW;
      next[role].execute = hasX;
      if (role === 'owner') next.setuid = hasS;
      if (role === 'group') next.setgid = hasS;
      if (role === 'others') next.sticky = hasT;
    } else if (op === '+') {
      if (hasR) next[role].read = true;
      if (hasW) next[role].write = true;
      if (hasX) next[role].execute = true;
      if (hasS && role === 'owner') next.setuid = true;
      if (hasS && role === 'group') next.setgid = true;
      if (hasT && role === 'others') next.sticky = true;
    } else {
      if (hasR) next[role].read = false;
      if (hasW) next[role].write = false;
      if (hasX) next[role].execute = false;
      if (hasS && role === 'owner') next.setuid = false;
      if (hasS && role === 'group') next.setgid = false;
      if (hasT && role === 'others') next.sticky = false;
    }
  }

  return next;
}

export function parseSymbolic(
  input: string,
  baseMode?: PermissionMode,
  fileType: FileType = 'file',
): Result<ParsedSymbolic, SymbolicErrorCode> {
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, error: 'empty' };
  }

  const lsAttempt = tryParseLsSymbolic(trimmed);
  if (lsAttempt !== null) {
    return lsAttempt;
  }

  const clauses = trimmed.split(',');
  const base = baseMode ? cloneMode(baseMode) : numericToMode(0);
  // X adds execute for directories, and for files that already have an execute bit (GNU chmod).
  const baseExec =
    fileType === 'directory' || base.owner.execute || base.group.execute || base.others.execute;
  let current = cloneMode(base);

  for (const rawClause of clauses) {
    const clause = rawClause.trim();
    if (!clause) {
      return { ok: false, error: 'invalid-format' };
    }
    const match = /^([ugoa]*)([=+-][rwxXst]*)+$/.exec(clause);
    if (!match) {
      return { ok: false, error: 'invalid-format' };
    }
    const who = match[1];
    const opsText = clause.slice(who.length);
    const opRegex = /([=+-])([rwxXst]*)/g;
    let opMatch: RegExpExecArray | null = opRegex.exec(opsText);
    while (opMatch !== null) {
      const op = opMatch[1] as '=' | '+' | '-';
      const perms = opMatch[2];
      current = applyClauseOperator(current, who, op, perms, baseExec);
      opMatch = opRegex.exec(opsText);
    }
  }

  return {
    ok: true,
    data: {
      mode: current,
      detectedType: null,
      format: 'clause',
    },
  };
}

export function simulateUmask(umaskInput: string): Result<UmaskResult, OctalErrorCode> {
  const parsed = parseOctal(umaskInput);
  if (!parsed.ok) {
    return parsed;
  }
  const umaskVal = modeToNumeric(parsed.data) & 0o777;
  const umaskOctal = umaskVal.toString(8).padStart(3, '0');
  const fileVal = 0o666 & (~umaskVal & 0o777);
  const dirVal = 0o777 & (~umaskVal & 0o777);
  const fileMode = numericToMode(fileVal);
  const dirMode = numericToMode(dirVal);

  return {
    ok: true,
    data: {
      umaskOctal,
      umaskMode: numericToMode(umaskVal),
      fileOctal: fileVal.toString(8).padStart(3, '0'),
      fileSymbolic: modeToLsSymbolic(fileMode, 'file'),
      fileMode,
      dirOctal: dirVal.toString(8).padStart(3, '0'),
      dirSymbolic: modeToLsSymbolic(dirMode, 'directory'),
      dirMode,
    },
  };
}

function looksLikeSshPrivateKeyPath(path: string): boolean {
  const normalized = path.trim().toLowerCase().replaceAll('\\', '/');
  if (!normalized) return false;
  return (
    /(?:^|\/)(?:id_rsa|id_ed25519|id_ecdsa|id_dsa|identity)$/.test(normalized) ||
    /\.pem$/.test(normalized) ||
    /\/\.ssh\/config$/.test(normalized) ||
    /\/\.ssh\/authorized_keys$/.test(normalized)
  );
}

function looksLikeSshDirPath(path: string): boolean {
  const normalized = path.trim().toLowerCase().replaceAll('\\', '/').replace(/\/+$/, '');
  if (!normalized) return false;
  return normalized === '.ssh' || normalized.endsWith('/.ssh');
}

export function auditPermissions(
  mode: PermissionMode,
  fileType: FileType,
  targetPath = '',
): AuditFinding[] {
  const findings: AuditFinding[] = [];
  const num = modeToNumeric(mode);
  const groupOrOthers = (num & 0o077) !== 0;
  const isSshKeyPath = looksLikeSshPrivateKeyPath(targetPath);
  const isSshDirPath = looksLikeSshDirPath(targetPath);

  if (mode.setuid && mode.others.write) {
    findings.push({ code: 'setuid-world-writable', severity: 'critical' });
  }

  if (mode.others.write && mode.others.execute && !mode.sticky) {
    findings.push({ code: 'world-writable-exec', severity: 'critical' });
  } else if (mode.others.write && !(fileType === 'directory' && mode.sticky)) {
    findings.push({ code: 'world-writable', severity: 'warning' });
  }

  if (mode.group.write && mode.group.execute && !mode.others.write && !mode.setgid) {
    findings.push({ code: 'group-writable-exec', severity: 'info' });
  }

  if (mode.sticky && fileType === 'directory') {
    findings.push({ code: 'sticky-shared-dir', severity: 'info' });
  }

  if (mode.setgid && fileType === 'directory') {
    findings.push({ code: 'setgid-shared-dir', severity: 'info' });
  }

  if (
    (mode.setuid || (mode.setgid && fileType === 'file')) &&
    !(mode.setuid && mode.others.write)
  ) {
    findings.push({ code: 'setuid-setgid-active', severity: 'warning' });
  }

  if (isSshKeyPath && groupOrOthers) {
    findings.push({ code: 'ssh-private-key-tip', severity: 'warning' });
  } else if (isSshDirPath && (num & 0o777) !== 0o700) {
    findings.push({ code: 'ssh-dir-tip', severity: 'warning' });
  }

  if (!mode.owner.read && !mode.owner.write && !mode.owner.execute) {
    findings.push({ code: 'no-owner-access', severity: 'warning' });
  }

  const hasIssue = findings.some((f) => f.severity === 'critical' || f.severity === 'warning');
  if (!hasIssue && ((num & 0o777) === 0o400 || (num & 0o777) === 0o444)) {
    findings.push({ code: 'readonly-safe', severity: 'ok' });
  } else if (!hasIssue && num !== 0) {
    findings.push({ code: 'standard-safe', severity: 'ok' });
  }

  return findings;
}

export function sanitizeShellPath(raw: string): string {
  const trimmed = raw.trim().slice(0, MAX_PATH_LENGTH);
  if (!trimmed) return '';
  if (/^[A-Za-z0-9._/~:@%+=,-]+$/.test(trimmed)) {
    return trimmed;
  }
  return `'${trimmed.replaceAll("'", "'\\''")}'`;
}

export function buildCliCommands(
  mode: PermissionMode,
  fileType: FileType,
  targetPath = '',
): CliCommands {
  const { compact } = modeToOctal(mode);
  const clause = modeToClauseSymbolic(mode);
  const safePath = sanitizeShellPath(targetPath);
  const defaultTarget = fileType === 'directory' ? 'path/to/dir' : 'path/to/file';
  const target = safePath || defaultTarget;
  const recursiveTarget = safePath || 'path/to/dir';
  const findBase = safePath || '.';
  const dirOctal = fileType === 'directory' ? compact : '755';
  const fileOctal = fileType === 'file' ? compact : '644';

  return {
    standard: `chmod ${compact} ${target}`,
    recursive: `chmod -R ${compact} ${recursiveTarget}`,
    symbolic: `chmod ${clause} ${target}`,
    findDirs: `find ${findBase} -type d -exec chmod ${dirOctal} {} +`,
    findFiles: `find ${findBase} -type f -exec chmod ${fileOctal} {} +`,
  };
}
