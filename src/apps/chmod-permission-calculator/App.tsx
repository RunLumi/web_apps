import { useMemo, useState } from 'react';
import {
  IconAlertTriangle,
  IconInfoCircle,
  IconRotate,
  IconShieldCheck,
  IconTerminal2,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  MAX_PATH_LENGTH,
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
  roleToDigit,
  simulateUmask,
  type AuditFindingCode,
  type FileType,
  type OctalErrorCode,
  type PermBit,
  type PermissionMode,
  type Role,
  type SpecialBit,
  type SymbolicErrorCode,
} from './chmod';

const DEFAULT_OCTAL = '755';
const DEFAULT_UMASK = '022';

function octalErrorLabel(code: OctalErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'empty':
      return ui.errOctalEmpty;
    case 'invalid-format':
      return ui.errOctalFormat;
    case 'out-of-range':
      return ui.errOctalRange;
  }
}

function symbolicErrorLabel(code: SymbolicErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'empty':
      return ui.errSymbolicEmpty;
    case 'invalid-format':
      return ui.errSymbolicFormat;
  }
}

function auditMessage(code: AuditFindingCode, ui: Record<string, string>): string {
  switch (code) {
    case 'setuid-world-writable':
      return ui.auditSetuidWorldWritable;
    case 'world-writable-exec':
      return ui.auditWorldWritableExec;
    case 'world-writable':
      return ui.auditWorldWritable;
    case 'group-writable-exec':
      return ui.auditGroupWritableExec;
    case 'setuid-setgid-active':
      return ui.auditSetuidSetgidActive;
    case 'setgid-shared-dir':
      return ui.auditSetgidSharedDir;
    case 'sticky-shared-dir':
      return ui.auditStickySharedDir;
    case 'ssh-private-key-tip':
      return ui.auditSshPrivateKey;
    case 'ssh-dir-tip':
      return ui.auditSshDir;
    case 'no-owner-access':
      return ui.auditNoOwnerAccess;
    case 'readonly-safe':
      return ui.auditReadonlySafe;
    case 'standard-safe':
      return ui.auditStandardSafe;
  }
}

function presetLabel(id: string, ui: Record<string, string>): string {
  switch (id) {
    case '644':
      return ui.preset644;
    case '755':
      return ui.preset755;
    case '600':
      return ui.preset600;
    case '700':
      return ui.preset700;
    case '400':
      return ui.preset400;
    case '1777':
      return ui.preset1777;
    case '2775':
      return ui.preset2775;
    case '4755':
      return ui.preset4755;
    default:
      return id;
  }
}

function roleLabel(role: Role, ui: Record<string, string>): string {
  switch (role) {
    case 'owner':
      return ui.roleOwner;
    case 'group':
      return ui.roleGroup;
    case 'others':
      return ui.roleOthers;
  }
}

const ROLES: readonly Role[] = ['owner', 'group', 'others'];
const PERM_BITS: readonly PermBit[] = ['read', 'write', 'execute'];

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<PermissionMode>(() => numericToMode(0o755));
  const [fileType, setFileType] = useState<FileType>('directory');
  const [targetPath, setTargetPath] = useState<string>('');
  const [octalText, setOctalText] = useState<string>(DEFAULT_OCTAL);
  const [symbolicText, setSymbolicText] = useState<string>(() =>
    modeToLsSymbolic(numericToMode(0o755), 'directory'),
  );
  const [octalError, setOctalError] = useState<OctalErrorCode | null>(null);
  const [symbolicError, setSymbolicError] = useState<SymbolicErrorCode | null>(null);
  const [umaskText, setUmaskText] = useState<string>(DEFAULT_UMASK);

  const octalInfo = useMemo(() => modeToOctal(mode), [mode]);
  const lsSymbolic = useMemo(() => modeToLsSymbolic(mode, fileType), [mode, fileType]);
  const clauseSymbolic = useMemo(() => modeToClauseSymbolic(mode), [mode]);
  const numericValue = useMemo(() => modeToNumeric(mode), [mode]);
  const binaryText = useMemo(() => formatBinary(numericValue, 4), [numericValue]);
  const findings = useMemo(
    () => auditPermissions(mode, fileType, targetPath),
    [mode, fileType, targetPath],
  );
  const cli = useMemo(
    () => buildCliCommands(mode, fileType, targetPath),
    [mode, fileType, targetPath],
  );
  const umaskResult = useMemo(() => simulateUmask(umaskText), [umaskText]);

  const syncFromMode = (nextMode: PermissionMode, nextType: FileType = fileType): void => {
    setMode(nextMode);
    setOctalText(modeToOctal(nextMode).compact);
    setSymbolicText(modeToLsSymbolic(nextMode, nextType));
    setOctalError(null);
    setSymbolicError(null);
  };

  const handleToggleBit = (role: Role, bit: PermBit): void => {
    const next: PermissionMode = {
      owner: { ...mode.owner },
      group: { ...mode.group },
      others: { ...mode.others },
      setuid: mode.setuid,
      setgid: mode.setgid,
      sticky: mode.sticky,
    };
    next[role][bit] = !next[role][bit];
    syncFromMode(next);
  };

  const handleToggleSpecial = (bit: SpecialBit): void => {
    const next: PermissionMode = {
      owner: { ...mode.owner },
      group: { ...mode.group },
      others: { ...mode.others },
      setuid: bit === 'setuid' ? !mode.setuid : mode.setuid,
      setgid: bit === 'setgid' ? !mode.setgid : mode.setgid,
      sticky: bit === 'sticky' ? !mode.sticky : mode.sticky,
    };
    syncFromMode(next);
  };

  const handleFileTypeChange = (nextType: FileType): void => {
    setFileType(nextType);
    setSymbolicText(modeToLsSymbolic(mode, nextType));
    setSymbolicError(null);
  };

  const handleOctalChange = (value: string): void => {
    setOctalText(value);
    const res = parseOctal(value);
    if (!res.ok) {
      setOctalError(res.error);
      return;
    }
    setOctalError(null);
    setMode(res.data);
    setSymbolicText(modeToLsSymbolic(res.data, fileType));
    setSymbolicError(null);
  };

  const handleSymbolicChange = (value: string): void => {
    setSymbolicText(value);
    const res = parseSymbolic(value, mode, fileType);
    if (!res.ok) {
      setSymbolicError(res.error);
      return;
    }
    setSymbolicError(null);
    if (res.data.detectedType) {
      setFileType(res.data.detectedType);
    }
    setMode(res.data.mode);
    setOctalText(modeToOctal(res.data.mode).compact);
    setOctalError(null);
  };

  const handlePreset = (octal: string, presetType: FileType): void => {
    const res = parseOctal(octal);
    if (!res.ok) return;
    setFileType(presetType);
    syncFromMode(res.data, presetType);
  };

  const handleReset = (): void => {
    setFileType('directory');
    setTargetPath('');
    setUmaskText(DEFAULT_UMASK);
    syncFromMode(numericToMode(0o755), 'directory');
  };

  const hasSshSpecificFinding = findings.some(
    (f) => f.code === 'ssh-private-key-tip' || f.code === 'ssh-dir-tip',
  );

  const cliRows: { id: string; label: string; cmd: string }[] = [
    { id: 'standard', label: ui.cmdStandard, cmd: cli.standard },
    { id: 'recursive', label: ui.cmdRecursive, cmd: cli.recursive },
    { id: 'symbolic', label: ui.cmdSymbolic, cmd: cli.symbolic },
    { id: 'findDirs', label: ui.cmdFindDirs, cmd: cli.findDirs },
    { id: 'findFiles', label: ui.cmdFindFiles, cmd: cli.findFiles },
  ];

  const specialRows: {
    bit: SpecialBit;
    label: string;
    desc: string;
    value: number;
    badge: string;
    active: boolean;
  }[] = [
    {
      bit: 'setuid',
      label: ui.specialSetuid,
      desc: ui.specialSetuidDesc,
      value: 4,
      badge: mode.setuid ? (mode.owner.execute ? 's' : 'S') : '-',
      active: mode.setuid,
    },
    {
      bit: 'setgid',
      label: ui.specialSetgid,
      desc: ui.specialSetgidDesc,
      value: 2,
      badge: mode.setgid ? (mode.group.execute ? 's' : 'S') : '-',
      active: mode.setgid,
    },
    {
      bit: 'sticky',
      label: ui.specialSticky,
      desc: ui.specialStickyDesc,
      value: 1,
      badge: mode.sticky ? (mode.others.execute ? 't' : 'T') : '-',
      active: mode.sticky,
    },
  ];

  return (
    <div className="stack">
      <div className="pair">
        <div className="stat">
          <span>{ui.statOctal}</span>
          <strong dir="ltr">{octalInfo.octal4}</strong>
        </div>
        <div className="stat">
          <span>{ui.statSymbolic}</span>
          <strong dir="ltr">{lsSymbolic}</strong>
        </div>
        <div className="stat">
          <span>{ui.statClause}</span>
          <strong dir="ltr">{clauseSymbolic}</strong>
        </div>
        <div className="stat">
          <span>{ui.statBinary}</span>
          <strong dir="ltr">{binaryText}</strong>
        </div>
      </div>

      <div className="panel stack">
        <div
          className="row"
          style={{ flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <div className="chips" role="group" aria-label={ui.entryTypeLabel}>
            <button
              type="button"
              className={fileType === 'file' ? 'btn primary' : 'btn'}
              aria-pressed={fileType === 'file'}
              onClick={() => handleFileTypeChange('file')}
            >
              {ui.typeFile}
            </button>
            <button
              type="button"
              className={fileType === 'directory' ? 'btn primary' : 'btn'}
              aria-pressed={fileType === 'directory'}
              onClick={() => handleFileTypeChange('directory')}
            >
              {ui.typeDirectory}
            </button>
          </div>
          <button type="button" className="btn" onClick={handleReset}>
            <IconRotate size={16} aria-hidden />
            {ui.resetBtn}
          </button>
        </div>

        <div className="pair">
          <div className="stack" style={{ gap: '0.35rem' }}>
            <label htmlFor="chmod-octal">{ui.octalInputLabel}</label>
            <input
              id="chmod-octal"
              type="text"
              dir="ltr"
              spellCheck={false}
              maxLength={8}
              value={octalText}
              placeholder={ui.octalPlaceholder}
              onChange={(e) => handleOctalChange(e.target.value)}
            />
            {octalError && (
              <p role="alert" style={{ margin: 0 }}>
                {octalErrorLabel(octalError, ui)}
              </p>
            )}
          </div>

          <div className="stack" style={{ gap: '0.35rem' }}>
            <label htmlFor="chmod-symbolic">{ui.symbolicInputLabel}</label>
            <input
              id="chmod-symbolic"
              type="text"
              dir="ltr"
              spellCheck={false}
              maxLength={40}
              value={symbolicText}
              placeholder={ui.symbolicPlaceholder}
              onChange={(e) => handleSymbolicChange(e.target.value)}
            />
            {symbolicError && (
              <p role="alert" style={{ margin: 0 }}>
                {symbolicErrorLabel(symbolicError, ui)}
              </p>
            )}
          </div>
        </div>

        <div className="stack" style={{ gap: '0.35rem' }}>
          <label htmlFor="chmod-path">{ui.targetPathLabel}</label>
          <input
            id="chmod-path"
            type="text"
            dir="ltr"
            spellCheck={false}
            maxLength={MAX_PATH_LENGTH}
            value={targetPath}
            placeholder={ui.targetPathPlaceholder}
            onChange={(e) => setTargetPath(e.target.value)}
          />
          <span className="meta">{ui.targetPathHint}</span>
        </div>

        <div className="stack" style={{ gap: '0.45rem' }}>
          <strong>{ui.presetsHeading}</strong>
          <div className="chips">
            {PRESETS.map((preset) => {
              const isSelected =
                octalInfo.compact === preset.octal && fileType === preset.fileType;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={isSelected ? 'btn primary' : 'btn'}
                  aria-pressed={isSelected}
                  onClick={() => handlePreset(preset.octal, preset.fileType)}
                >
                  <span dir="ltr">{preset.octal}</span> — {presetLabel(preset.id, ui)}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="split">
        <div className="panel stack">
          <h2>{ui.matrixHeading}</h2>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colRole}</th>
                  <th>
                    {ui.permRead} (<span dir="ltr">4</span>)
                  </th>
                  <th>
                    {ui.permWrite} (<span dir="ltr">2</span>)
                  </th>
                  <th>
                    {ui.permExecute} (<span dir="ltr">1</span>)
                  </th>
                  <th>{ui.colOctal}</th>
                </tr>
              </thead>
              <tbody>
                {ROLES.map((role) => (
                  <tr key={role}>
                    <th>{roleLabel(role, ui)}</th>
                    {PERM_BITS.map((bit) => (
                      <td key={bit}>
                        <label
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            cursor: 'pointer',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={mode[role][bit]}
                            aria-label={`${roleLabel(role, ui)} ${
                              bit === 'read'
                                ? ui.permRead
                                : bit === 'write'
                                  ? ui.permWrite
                                  : ui.permExecute
                            }`}
                            onChange={() => handleToggleBit(role, bit)}
                          />
                          <code dir="ltr">
                            {mode[role][bit]
                              ? bit === 'read'
                                ? 'r'
                                : bit === 'write'
                                  ? 'w'
                                  : 'x'
                              : '-'}
                          </code>
                        </label>
                      </td>
                    ))}
                    <td>
                      <strong dir="ltr">{formatNumber(lang, roleToDigit(mode[role]))}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="panel stack">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <h2>{ui.specialHeading}</h2>
            <span className="meta" dir="ltr">
              {ui.colOctal}: {octalInfo.specialDigit}
            </span>
          </div>
          <div className="stack" style={{ gap: '0.75rem' }}>
            {specialRows.map((item) => (
              <label
                key={item.bit}
                style={{
                  display: 'flex',
                  gap: '0.65rem',
                  alignItems: 'flex-start',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={item.active}
                  onChange={() => handleToggleSpecial(item.bit)}
                  style={{ marginTop: '0.2rem' }}
                />
                <span className="stack" style={{ gap: '0.15rem', flex: 1 }}>
                  <span
                    className="row"
                    style={{ justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}
                  >
                    <strong>
                      {item.label} (<span dir="ltr">{item.value}</span>)
                    </strong>
                    <code className="output" dir="ltr" style={{ padding: '0.05rem 0.45rem' }}>
                      {item.badge}
                    </code>
                  </span>
                  <span className="meta">{item.desc}</span>
                </span>
              </label>
            ))}
          </div>
        </div>
      </div>

      <div className="panel stack">
        <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <IconShieldCheck size={18} aria-hidden />
          {ui.auditHeading}
        </h2>
        <div className="stack" style={{ gap: '0.45rem' }} role="status">
          {findings.map((finding) => {
            const Icon =
              finding.severity === 'critical' || finding.severity === 'warning'
                ? IconAlertTriangle
                : finding.severity === 'ok'
                  ? IconShieldCheck
                  : IconInfoCircle;
            const color =
              finding.severity === 'critical'
                ? '#dc2626'
                : finding.severity === 'warning'
                  ? '#d97706'
                  : finding.severity === 'ok'
                    ? '#16a34a'
                    : 'inherit';
            return (
              <div
                key={finding.code}
                style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}
              >
                <Icon size={18} aria-hidden style={{ color, flexShrink: 0, marginTop: '0.15rem' }} />
                <span>{auditMessage(finding.code, ui)}</span>
              </div>
            );
          })}
        </div>
        {!hasSshSpecificFinding && (
          <p className="meta" style={{ margin: 0 }}>
            {ui.sshQuickTip}
          </p>
        )}
      </div>

      <div className="panel stack">
        <div
          className="row"
          style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}
        >
          <h2>{ui.umaskHeading}</h2>
          <div className="chips">
            {UMASK_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className={umaskText.trim() === preset ? 'btn primary' : 'btn'}
                aria-pressed={umaskText.trim() === preset}
                onClick={() => setUmaskText(preset)}
              >
                <span dir="ltr">{preset}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="stack" style={{ gap: '0.35rem', maxWidth: '18rem' }}>
          <label htmlFor="chmod-umask">{ui.umaskInputLabel}</label>
          <input
            id="chmod-umask"
            type="text"
            dir="ltr"
            spellCheck={false}
            maxLength={4}
            value={umaskText}
            placeholder={DEFAULT_UMASK}
            onChange={(e) => setUmaskText(e.target.value)}
          />
          {!umaskResult.ok && (
            <p role="alert" style={{ margin: 0 }}>
              {octalErrorLabel(umaskResult.error, ui)}
            </p>
          )}
        </div>

        {umaskResult.ok && (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.umaskColType}</th>
                  <th>{ui.umaskColBase}</th>
                  <th>{ui.umaskColMask}</th>
                  <th>{ui.umaskColOctal}</th>
                  <th>{ui.umaskColSymbolic}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th>{ui.umaskNewFiles}</th>
                  <td>
                    <code dir="ltr">666</code>
                  </td>
                  <td>
                    <code dir="ltr">{umaskResult.data.umaskOctal}</code>
                  </td>
                  <td>
                    <strong dir="ltr">{umaskResult.data.fileOctal}</strong>
                  </td>
                  <td>
                    <code className="output" dir="ltr" style={{ padding: '0.1rem 0.45rem' }}>
                      {umaskResult.data.fileSymbolic}
                    </code>
                  </td>
                </tr>
                <tr>
                  <th>{ui.umaskNewDirs}</th>
                  <td>
                    <code dir="ltr">777</code>
                  </td>
                  <td>
                    <code dir="ltr">{umaskResult.data.umaskOctal}</code>
                  </td>
                  <td>
                    <strong dir="ltr">{umaskResult.data.dirOctal}</strong>
                  </td>
                  <td>
                    <code className="output" dir="ltr" style={{ padding: '0.1rem 0.45rem' }}>
                      {umaskResult.data.dirSymbolic}
                    </code>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
        <p className="meta" style={{ margin: 0 }}>
          {ui.umaskNote}
        </p>
      </div>

      <div className="panel stack">
        <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <IconTerminal2 size={18} aria-hidden />
          {ui.cliHeading}
        </h2>
        <div className="stack" style={{ gap: '0.75rem' }}>
          {cliRows.map((row) => (
            <div key={row.id} className="stack" style={{ gap: '0.3rem' }}>
              <span className="meta">{row.label}</span>
              <div
                className="row"
                style={{ gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}
              >
                <code
                  className="output"
                  dir="ltr"
                  style={{ flex: '1 1 16rem', wordBreak: 'break-all' }}
                >
                  {row.cmd}
                </code>
                <Copy common={common} text={row.cmd} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
