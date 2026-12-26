import { useId, useMemo, useState } from 'react';
import { IconRestore } from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { csvLayoutFor } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_IPV4_CIDR,
  DEFAULT_IPV6_CIDR,
  MAX_SPLIT_PREVIEW,
  SUBNET_PRESETS,
  formatCountFor,
  formatSubnetCsv,
  formatTotalFor,
  parseAndCalculateCidr,
  splitIpv4Subnet,
  type CalcMode,
  type CsvLabels,
  type HostCountNote,
  type Ipv4Scope,
  type Ipv6Scope,
  type SubnetErrorCode,
} from './subnet';

function getErrorMessage(ui: Record<string, string>, code: SubnetErrorCode): string {
  switch (code) {
    case 'empty':
      return ui.errEmpty;
    case 'input_too_long':
      return ui.errInputTooLong;
    case 'missing_prefix':
      return ui.errMissingPrefix;
    case 'invalid_cidr_format':
      return ui.errInvalidCidrFormat;
    case 'mode_mismatch_ipv4':
      return ui.errModeMismatchIpv4;
    case 'mode_mismatch_ipv6':
      return ui.errModeMismatchIpv6;
    case 'invalid_ipv4':
      return ui.errInvalidIpv4;
    case 'invalid_ipv4_prefix':
      return ui.errInvalidIpv4Prefix;
    case 'invalid_ipv6':
      return ui.errInvalidIpv6;
    case 'invalid_ipv6_prefix':
      return ui.errInvalidIpv6Prefix;
    case 'invalid_split_prefix':
      return ui.errInvalidSplitPrefix;
  }
}

function getIpv4ScopeLabel(ui: Record<string, string>, scope: Ipv4Scope): string {
  switch (scope) {
    case 'private_rfc1918':
      return ui.scopePrivateRfc1918;
    case 'loopback':
      return ui.scopeLoopback;
    case 'link_local':
      return ui.scopeLinkLocal;
    case 'cgnat':
      return ui.scopeCgnat;
    case 'documentation':
      return ui.scopeDocumentation;
    case 'multicast':
      return ui.scopeMulticast;
    case 'reserved':
      return ui.scopeReserved;
    case 'this_network':
      return ui.scopeThisNetwork;
    case 'public':
      return ui.scopePublic;
  }
}

function getIpv6ScopeLabel(ui: Record<string, string>, scope: Ipv6Scope): string {
  switch (scope) {
    case 'global_unicast':
      return ui.scopeGlobalUnicast;
    case 'documentation':
      return ui.scopeDocumentation;
    case 'link_local':
      return ui.scopeLinkLocal;
    case 'unique_local':
      return ui.scopeUniqueLocal;
    case 'loopback':
      return ui.scopeLoopback;
    case 'unspecified':
      return ui.scopeUnspecified;
    case 'ipv4_mapped':
      return ui.scopeIpv4Mapped;
    case 'multicast':
      return ui.scopeMulticast;
    case 'reserved':
      return ui.scopeReserved;
  }
}

function getHostNoteLabel(ui: Record<string, string>, note: HostCountNote): string {
  switch (note) {
    case 'standard':
      return ui.hostNoteStandard;
    case 'rfc3021':
      return ui.hostNoteRfc3021;
    case 'single_host':
      return ui.hostNoteSingle;
  }
}

function BinaryBitsRow({
  label,
  binaryDotted,
  prefix,
}: {
  label: string;
  binaryDotted: string;
  prefix: number;
}) {
  const octets = binaryDotted.split('.');
  return (
    <div className="stack" style={{ gap: '0.2rem', minWidth: 0 }}>
      <span className="meta">{label}</span>
      <code
        className="output"
        dir="ltr"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.15rem 0.4rem',
          fontSize: '0.875rem',
          lineHeight: 1.5,
          wordBreak: 'break-all',
        }}
      >
        {octets.map((octet, octetIdx) => (
          <span key={octetIdx} style={{ display: 'inline-flex', whiteSpace: 'nowrap' }}>
            {octet.split('').map((bit, bitIdx) => {
              const globalIndex = octetIdx * 8 + bitIdx;
              const isNetworkBit = globalIndex < prefix;
              return (
                <span
                  key={bitIdx}
                  style={
                    isNetworkBit
                      ? {
                          fontWeight: 700,
                          backgroundColor: 'color-mix(in srgb, currentColor 14%, transparent)',
                          padding: '0 0.08rem',
                        }
                      : {
                          opacity: 0.65,
                          padding: '0 0.08rem',
                        }
                  }
                >
                  {bit}
                </span>
              );
            })}
            {octetIdx < 3 && <span style={{ opacity: 0.45 }}>.</span>}
          </span>
        ))}
      </code>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<CalcMode>('auto');
  const [cidrInput, setCidrInput] = useState(DEFAULT_IPV4_CIDR);
  const [splitPrefix, setSplitPrefix] = useState<number>(26);
  const errorId = useId();

  const parsed = useMemo(() => parseAndCalculateCidr(cidrInput, mode), [cidrInput, mode]);
  const result = parsed.ok ? parsed.value : null;

  const effectiveSplitPrefix = useMemo(() => {
    if (!result || result.version !== 4 || result.prefix >= 32) return null;
    if (splitPrefix > result.prefix && splitPrefix <= 32) return splitPrefix;
    return Math.min(32, result.prefix + 1);
  }, [result, splitPrefix]);

  const splitResult = useMemo(() => {
    if (!result || result.version !== 4 || effectiveSplitPrefix === null) return null;
    const res = splitIpv4Subnet(result, effectiveSplitPrefix, MAX_SPLIT_PREVIEW);
    return res.ok ? res.value : null;
  }, [result, effectiveSplitPrefix]);

  const scopeLabel = useMemo(() => {
    if (!result) return '';
    return result.version === 4
      ? getIpv4ScopeLabel(ui, result.scope)
      : getIpv6ScopeLabel(ui, result.scope);
  }, [result, ui]);

  const summaryText = useMemo(() => {
    if (!result) return '';
    if (result.version === 4) {
      return [
        `${ui.versionLabel}: ${ui.modeIpv4}`,
        `${ui.canonicalCidrLabel}: ${result.canonicalCidr}`,
        `${ui.networkAddressLabel}: ${result.network}`,
        `${ui.broadcastAddressLabel}: ${result.broadcast}`,
        `${ui.subnetMaskLabel}: ${result.subnetMask}`,
        `${ui.wildcardMaskLabel}: ${result.wildcardMask}`,
        `${ui.usableRangeLabel}: ${result.firstUsable} – ${result.lastUsable}`,
        `${ui.usableHostsLabel}: ${formatCountFor(lang, result.usableHosts)}`,
        `${ui.totalAddressesLabel}: ${formatCountFor(lang, result.totalAddresses)}`,
        `${ui.ipClassLabel}: ${ui.classPrefix} ${result.ipClass}`,
        `${ui.scopeLabel}: ${scopeLabel}`,
        `${ui.binaryMaskLabel}: ${result.maskBinary}`,
      ].join('\n');
    }

    return [
      `${ui.versionLabel}: ${ui.modeIpv6}`,
      `${ui.canonicalCidrLabel}: ${result.canonicalCidr}`,
      `${ui.ipv6ExpandedInput}: ${result.inputExpanded}`,
      `${ui.ipv6CompressedInput}: ${result.inputCompressed}`,
      `${ui.ipv6NetworkStartExpanded}: ${result.networkStartExpanded}`,
      `${ui.ipv6NetworkEndExpanded}: ${result.networkEndExpanded}`,
      `${ui.ipv6PrefixMaskExpanded}: ${result.prefixMaskExpanded}`,
      `${ui.ipv6PrefixMaskCompressed}: ${result.prefixMaskCompressed}`,
      `${ui.totalAddressesLabel}: ${formatCountFor(lang, result.totalAddresses.raw)}`,
      `${ui.scopeLabel}: ${scopeLabel}`,
    ].join('\n');
  }, [lang, result, scopeLabel, ui]);

  const csvText = useMemo(() => {
    if (!result) return '';
    const labels: CsvLabels = {
      field: ui.fieldCol,
      value: ui.valueCol,
      canonicalCidr: ui.canonicalCidrLabel,
      inputCidr: ui.inputCidrLabel,
      version: ui.versionLabel,
      networkAddress: ui.networkAddressLabel,
      broadcastAddress: ui.broadcastAddressLabel,
      subnetMask: ui.subnetMaskLabel,
      wildcardMask: ui.wildcardMaskLabel,
      firstUsable: ui.csvColFirstHost,
      lastUsable: ui.csvColLastHost,
      totalAddresses: ui.totalAddressesLabel,
      usableHosts: ui.usableHostsLabel,
      ipClass: ui.ipClassLabel,
      scope: ui.scopeLabel,
      scopeValue: scopeLabel,
      binaryMask: ui.binaryMaskLabel,
      expandedInput: ui.ipv6ExpandedInput,
      compressedInput: ui.ipv6CompressedInput,
      networkStartExpanded: ui.ipv6NetworkStartExpanded,
      networkEndExpanded: ui.ipv6NetworkEndExpanded,
      prefixMaskExpanded: ui.ipv6PrefixMaskExpanded,
      prefixMaskCompressed: ui.ipv6PrefixMaskCompressed,
      prefixLength: ui.prefixLengthLabel,
      hostBits: ui.hostBitsLabel,
      splitSection: ui.csvSplitSection,
      colIndex: ui.splitColIndex,
      colCidr: ui.splitColCidr,
      colNetwork: ui.splitColNetwork,
      colBroadcast: ui.splitColBroadcast,
      colFirstHost: ui.csvColFirstHost,
      colLastHost: ui.csvColLastHost,
      colUsable: ui.splitColUsable,
      colTotal: ui.splitColTotal,
    };
    return formatSubnetCsv(result, labels, splitResult, csvLayoutFor(lang).delimiter);
  }, [lang, result, scopeLabel, splitResult, ui]);

  const csvFileName = useMemo(() => {
    if (!result) return 'subnet-cidr.csv';
    const safe = result.canonicalCidr.replaceAll('/', '-').replaceAll(':', '_');
    return `subnet-${safe}.csv`;
  }, [result]);

  function handleModeChange(nextMode: CalcMode) {
    setMode(nextMode);
    if (nextMode === 'ipv4' && cidrInput.includes(':')) {
      setCidrInput(DEFAULT_IPV4_CIDR);
      setSplitPrefix(26);
    } else if (nextMode === 'ipv6' && !cidrInput.includes(':')) {
      setCidrInput(DEFAULT_IPV6_CIDR);
    }
  }

  function handlePreset(cidr: string, version: 4 | 6) {
    setCidrInput(cidr);
    if (mode !== 'auto' && ((mode === 'ipv4' && version === 6) || (mode === 'ipv6' && version === 4))) {
      setMode('auto');
    }
    if (version === 4) {
      const prefix = Number(cidr.split('/')[1]);
      if (Number.isInteger(prefix) && prefix < 32) {
        setSplitPrefix(Math.min(32, prefix + 2));
      }
    }
  }

  function handleReset() {
    setMode('auto');
    setCidrInput(DEFAULT_IPV4_CIDR);
    setSplitPrefix(26);
  }

  const splitPrefixOptions = useMemo(() => {
    if (!result || result.version !== 4 || result.prefix >= 32) return [];
    const options: number[] = [];
    for (let p = result.prefix + 1; p <= 32; p++) {
      options.push(p);
    }
    return options;
  }, [result]);

  const ipv6Rows =
    result && result.version === 6
      ? [
          { key: 'exp-in', label: ui.ipv6ExpandedInput, value: result.inputExpanded },
          { key: 'cmp-in', label: ui.ipv6CompressedInput, value: result.inputCompressed },
          { key: 'exp-start', label: ui.ipv6NetworkStartExpanded, value: result.networkStartExpanded },
          { key: 'cmp-start', label: ui.ipv6NetworkStartCompressed, value: result.networkStartCompressed },
          { key: 'exp-end', label: ui.ipv6NetworkEndExpanded, value: result.networkEndExpanded },
          { key: 'cmp-end', label: ui.ipv6NetworkEndCompressed, value: result.networkEndCompressed },
          { key: 'exp-mask', label: ui.ipv6PrefixMaskExpanded, value: result.prefixMaskExpanded },
          { key: 'cmp-mask', label: ui.ipv6PrefixMaskCompressed, value: result.prefixMaskCompressed },
        ]
      : [];

  return (
    <div className="stack" style={{ gap: '1.25rem' }}>
      <div className="panel stack">
        <div className="stack" style={{ gap: '0.4rem' }}>
          <span className="meta">{ui.modeLabel}</span>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            {(['auto', 'ipv4', 'ipv6'] as const).map((m) => (
              <button
                key={m}
                type="button"
                className={mode === m ? 'btn primary' : 'btn'}
                aria-pressed={mode === m}
                onClick={() => handleModeChange(m)}
              >
                {m === 'auto' ? ui.modeAuto : m === 'ipv4' ? ui.modeIpv4 : ui.modeIpv6}
              </button>
            ))}
          </div>
        </div>

        <label>
          <span className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
            <span>{ui.cidrLabel}</span>
            {result && (
              <span className="meta">
                {result.version === 4 ? ui.detectedIpv4Badge : ui.detectedIpv6Badge}
              </span>
            )}
          </span>
          <input
            type="text"
            dir="ltr"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={!parsed.ok}
            aria-describedby={parsed.ok ? undefined : errorId}
            value={cidrInput}
            placeholder={ui.cidrPlaceholder}
            onChange={(e) => setCidrInput(e.target.value)}
          />
          <span className="meta">{ui.cidrHint}</span>
        </label>

        {!parsed.ok && (
          <p id={errorId} role="alert">
            {getErrorMessage(ui, parsed.error)}
          </p>
        )}

        {result && result.isHostAddress && (
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            <span className="meta">{ui.hostNormalizedNotice}</span>
            <code className="output" dir="ltr">
              {result.canonicalCidr}
            </code>
          </div>
        )}

        <div className="stack" style={{ gap: '0.45rem' }}>
          <span className="meta">{ui.presetsHeading}</span>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            {SUBNET_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={cidrInput.trim() === preset.cidr ? 'btn primary' : 'btn'}
                onClick={() => handlePreset(preset.cidr, preset.version)}
              >
                {ui[preset.labelKey]}{' '}
                <span className="meta" dir="ltr" style={{ opacity: 0.9 }}>
                  {preset.cidr}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="actions" style={{ flexWrap: 'wrap' }}>
          {result && (
            <>
              <Copy common={common} text={summaryText}>
                {ui.copySummary}
              </Copy>
              <Download
                common={common}
                text={csvText}
                name={csvFileName}
                type="text/csv"
              />
            </>
          )}
          <button type="button" className="btn" onClick={handleReset}>
            <IconRestore size={18} aria-hidden />
            {common.reset}
          </button>
        </div>
      </div>

      {result && result.version === 4 && (
        <>
          <div className="panel stack">
            <strong>{ui.summaryHeading}</strong>
            <div className="pair" style={{ gap: '0.75rem' }}>
              <div className="stat" style={{ minWidth: 0 }}>
                <span className="meta">{ui.networkAddressLabel}</span>
                <strong dir="ltr" style={{ wordBreak: 'break-all' }}>
                  {result.network}
                </strong>
              </div>
              <div className="stat" style={{ minWidth: 0 }}>
                <span className="meta">{ui.broadcastAddressLabel}</span>
                <strong dir="ltr" style={{ wordBreak: 'break-all' }}>
                  {result.broadcast}
                </strong>
              </div>
              <div className="stat" style={{ minWidth: 0 }}>
                <span className="meta">{ui.usableRangeLabel}</span>
                <strong dir="ltr" style={{ wordBreak: 'break-all' }}>
                  {result.firstUsable} – {result.lastUsable}
                </strong>
              </div>
              <div className="stat" style={{ minWidth: 0 }}>
                <span className="meta">{ui.usableHostsLabel}</span>
                <strong dir="ltr">{formatCountFor(lang, result.usableHosts)}</strong>
                <span className="meta">{getHostNoteLabel(ui, result.hostNote)}</span>
              </div>
            </div>
          </div>

          <div className="panel stack">
            <strong>{ui.detailsHeading}</strong>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.fieldCol}</th>
                    <th>{ui.valueCol}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>{ui.canonicalCidrLabel}</td>
                    <td dir="ltr">{result.canonicalCidr}</td>
                  </tr>
                  <tr>
                    <td>{ui.subnetMaskLabel}</td>
                    <td dir="ltr">{result.subnetMask}</td>
                  </tr>
                  <tr>
                    <td>{ui.wildcardMaskLabel}</td>
                    <td dir="ltr">{result.wildcardMask}</td>
                  </tr>
                  <tr>
                    <td>{ui.totalAddressesLabel}</td>
                    <td dir="ltr">{formatCountFor(lang, result.totalAddresses)}</td>
                  </tr>
                  <tr>
                    <td>{ui.prefixLengthLabel}</td>
                    <td dir="ltr">
                      /{result.prefix} ({result.prefix} {ui.networkBitsLabel} / {result.hostBits} {ui.hostBitsLabel})
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.ipClassLabel}</td>
                    <td>
                      {ui.classPrefix} {result.ipClass}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.scopeLabel}</td>
                    <td>{scopeLabel}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel stack">
            <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong>{ui.binaryHeading}</strong>
              <span className="meta" dir="ltr">
                {result.prefix} {ui.legendNetworkBits} · {result.hostBits} {ui.legendHostBits} ({ui.bitsUnit})
              </span>
            </div>
            <div className="stack" style={{ gap: '0.6rem' }}>
              <BinaryBitsRow label={ui.binaryIpLabel} binaryDotted={result.ipBinary} prefix={result.prefix} />
              <BinaryBitsRow label={ui.binaryNetworkLabel} binaryDotted={result.networkBinary} prefix={result.prefix} />
              <BinaryBitsRow label={ui.binaryBroadcastLabel} binaryDotted={result.broadcastBinary} prefix={result.prefix} />
              <BinaryBitsRow label={ui.binaryMaskLabel} binaryDotted={result.maskBinary} prefix={result.prefix} />
              <BinaryBitsRow label={ui.binaryWildcardLabel} binaryDotted={result.wildcardBinary} prefix={result.prefix} />
            </div>
          </div>

          <div className="panel stack">
            <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
              <strong>{ui.splitHeading}</strong>
              {result.prefix < 32 && effectiveSplitPrefix !== null && (
                <label className="row" style={{ gap: '0.5rem' }}>
                  <span className="meta">{ui.splitTargetLabel}</span>
                  <select
                    dir="ltr"
                    value={effectiveSplitPrefix}
                    onChange={(e) => setSplitPrefix(Number(e.target.value))}
                  >
                    {splitPrefixOptions.map((p) => (
                      <option key={p} value={p}>
                        /{p}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            {result.prefix === 32 ? (
              <p className="meta">{ui.splitUnavailable32}</p>
            ) : (
              splitResult && (
                <>
                  <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <span className="meta">
                      {ui.splitSubnetsCount}:{' '}
                      <strong dir="ltr">{formatCountFor(lang, splitResult.totalSubnets)}</strong>
                    </span>
                    {splitResult.truncated && (
                      <span className="meta">
                        {ui.splitPreviewNotice} {formatCountFor(lang, splitResult.totalSubnets)}{' '}
                        {ui.splitSubnetsUnit}
                      </span>
                    )}
                  </div>

                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>{ui.splitColIndex}</th>
                          <th>{ui.splitColCidr}</th>
                          <th>{ui.splitColNetwork}</th>
                          <th>{ui.splitColBroadcast}</th>
                          <th>{ui.splitColUsableRange}</th>
                          <th>{ui.splitColUsable}</th>
                          <th>{ui.splitColTotal}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {splitResult.subnets.map((sub) => (
                          <tr key={sub.index}>
                            <td dir="ltr">{sub.index}</td>
                            <td dir="ltr" style={{ whiteSpace: 'nowrap' }}>
                              {sub.cidr}
                            </td>
                            <td dir="ltr" style={{ whiteSpace: 'nowrap' }}>
                              {sub.network}
                            </td>
                            <td dir="ltr" style={{ whiteSpace: 'nowrap' }}>
                              {sub.broadcast}
                            </td>
                            <td dir="ltr" style={{ whiteSpace: 'nowrap' }}>
                              {sub.firstUsable} – {sub.lastUsable}
                            </td>
                            <td dir="ltr">{formatCountFor(lang, sub.usableHosts)}</td>
                            <td dir="ltr">{formatCountFor(lang, sub.totalAddresses)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )
            )}
          </div>
        </>
      )}

      {result && result.version === 6 && (
        <>
          <div className="panel stack">
            <strong>{ui.summaryHeading}</strong>
            <div className="pair" style={{ gap: '0.75rem' }}>
              <div className="stat" style={{ minWidth: 0 }}>
                <span className="meta">{ui.canonicalCidrLabel}</span>
                <strong dir="ltr" style={{ wordBreak: 'break-all' }}>
                  {result.canonicalCidr}
                </strong>
              </div>
              <div className="stat" style={{ minWidth: 0 }}>
                <span className="meta">{ui.scopeLabel}</span>
                <strong>{scopeLabel}</strong>
              </div>
              <div className="stat" style={{ minWidth: 0 }}>
                <span className="meta">{ui.prefixLengthLabel}</span>
                <strong dir="ltr">
                  /{result.prefix} ({result.prefix} / {result.hostBits} {ui.bitsUnit})
                </strong>
              </div>
              <div className="stat" style={{ minWidth: 0 }}>
                <span className="meta">{ui.totalAddressesLabel}</span>
                <strong dir="ltr" style={{ wordBreak: 'break-all' }}>
                  {formatTotalFor(lang, result.totalAddresses)}
                </strong>
                {result.totalAddresses.isScientific && (
                  <span className="meta">{ui.scientificNote}</span>
                )}
              </div>
            </div>

            {result.totalAddresses.isScientific && (
              <details>
                <summary className="meta" style={{ cursor: 'pointer' }}>
                  {ui.showExactInteger}
                </summary>
                <div className="stack" style={{ gap: '0.5rem', marginTop: '0.5rem' }}>
                  <pre
                    className="output"
                    dir="ltr"
                    style={{
                      margin: 0,
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-all',
                    }}
                  >
                    {formatCountFor(lang, result.totalAddresses.raw)}
                  </pre>
                  <div className="actions">
                    <Copy common={common} text={result.totalAddresses.raw.toString()}>
                      {ui.copyExactInteger}
                    </Copy>
                  </div>
                </div>
              </details>
            )}
          </div>

          <div className="panel stack">
            <strong>{ui.ipv6Heading}</strong>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.fieldCol}</th>
                    <th>{ui.valueCol}</th>
                    <th>{ui.copyValue}</th>
                  </tr>
                </thead>
                <tbody>
                  {ipv6Rows.map((row) => (
                    <tr key={row.key}>
                      <td>{row.label}</td>
                      <td>
                        <code className="output" dir="ltr" style={{ wordBreak: 'break-all' }}>
                          {row.value}
                        </code>
                      </td>
                      <td>
                        <Copy common={common} text={row.value}>
                          {common.copy}
                        </Copy>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
