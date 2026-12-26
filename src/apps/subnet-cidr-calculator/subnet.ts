import { formatNumber } from '../../lib/i18n/format.ts';
import type { LocaleId } from '../../lib/i18n/locales.ts';

export type IpVersion = 4 | 6;
export type CalcMode = 'auto' | 'ipv4' | 'ipv6';

export type Ipv4Scope =
  | 'private_rfc1918'
  | 'loopback'
  | 'link_local'
  | 'cgnat'
  | 'documentation'
  | 'multicast'
  | 'reserved'
  | 'this_network'
  | 'public';

export type Ipv6Scope =
  | 'global_unicast'
  | 'documentation'
  | 'link_local'
  | 'unique_local'
  | 'loopback'
  | 'unspecified'
  | 'ipv4_mapped'
  | 'multicast'
  | 'reserved';

export type Ipv4Class = 'A' | 'B' | 'C' | 'D' | 'E';

export type HostCountNote = 'standard' | 'rfc3021' | 'single_host';

export type SubnetErrorCode =
  | 'empty'
  | 'input_too_long'
  | 'missing_prefix'
  | 'invalid_cidr_format'
  | 'mode_mismatch_ipv4'
  | 'mode_mismatch_ipv6'
  | 'invalid_ipv4'
  | 'invalid_ipv4_prefix'
  | 'invalid_ipv6'
  | 'invalid_ipv6_prefix'
  | 'invalid_split_prefix';

export type Result<T, E extends string = SubnetErrorCode> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export type FormattedBigInt = {
  raw: bigint;
  exact: string;
  display: string;
  isScientific: boolean;
  exponent: number;
};

export type Ipv4SubnetInfo = {
  version: 4;
  inputCidr: string;
  inputIp: string;
  canonicalCidr: string;
  isHostAddress: boolean;
  prefix: number;
  hostBits: number;
  ipInt: number;
  networkInt: number;
  broadcastInt: number;
  maskInt: number;
  wildcardInt: number;
  network: string;
  broadcast: string;
  subnetMask: string;
  wildcardMask: string;
  firstUsable: string;
  lastUsable: string;
  totalAddresses: bigint;
  totalAddressesFormatted: string;
  usableHosts: bigint;
  usableHostsFormatted: string;
  hostNote: HostCountNote;
  ipClass: Ipv4Class;
  scope: Ipv4Scope;
  ipBinary: string;
  networkBinary: string;
  broadcastBinary: string;
  maskBinary: string;
  wildcardBinary: string;
};

export type Ipv6SubnetInfo = {
  version: 6;
  inputCidr: string;
  canonicalCidr: string;
  isHostAddress: boolean;
  prefix: number;
  hostBits: number;
  inputExpanded: string;
  inputCompressed: string;
  networkStartExpanded: string;
  networkStartCompressed: string;
  networkEndExpanded: string;
  networkEndCompressed: string;
  prefixMaskExpanded: string;
  prefixMaskCompressed: string;
  totalAddresses: FormattedBigInt;
  scope: Ipv6Scope;
};

export type SubnetInfo = Ipv4SubnetInfo | Ipv6SubnetInfo;

export type Ipv4SplitEntry = {
  index: number;
  cidr: string;
  network: string;
  broadcast: string;
  firstUsable: string;
  lastUsable: string;
  usableHosts: bigint;
  usableHostsFormatted: string;
  totalAddresses: bigint;
  totalAddressesFormatted: string;
};

export type Ipv4SplitResult = {
  baseCidr: string;
  targetPrefix: number;
  totalSubnets: bigint;
  totalSubnetsFormatted: string;
  previewCount: number;
  truncated: boolean;
  subnets: Ipv4SplitEntry[];
};

export type SubnetPreset = {
  id: string;
  cidr: string;
  version: IpVersion;
  labelKey: string;
};

export const DEFAULT_IPV4_CIDR = '192.168.1.0/24';
export const DEFAULT_IPV6_CIDR = '2001:db8::/48';
export const MAX_SPLIT_PREVIEW = 64;
export const MAX_INPUT_LENGTH = 128;

export const SUBNET_PRESETS: readonly SubnetPreset[] = [
  { id: 'lan24', cidr: '192.168.1.0/24', version: 4, labelKey: 'presetLan24' },
  { id: 'vpc16', cidr: '10.0.0.0/16', version: 4, labelKey: 'presetVpc16' },
  { id: 'priv20', cidr: '172.16.0.0/20', version: 4, labelKey: 'presetPrivate20' },
  { id: 'doc28', cidr: '198.51.100.14/28', version: 4, labelKey: 'presetDoc28' },
  { id: 'ptp31', cidr: '192.0.2.0/31', version: 4, labelKey: 'presetPtp31' },
  { id: 'v6doc48', cidr: '2001:db8::/48', version: 6, labelKey: 'presetIpv648' },
];

const STRICT_UINT_PATTERN = /^(?:0|[1-9]\d*)$/;
const HEX_GROUP_PATTERN = /^[0-9a-fA-F]{1,4}$/;
const SCIENTIFIC_THRESHOLD = 1_000_000_000_000_000n; // 10^15
const ALL_128_BITS = (1n << 128n) - 1n;

export function formatBigIntGrouped(value: bigint): string {
  const negative = value < 0n;
  const digits = (negative ? -value : value).toString();
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return negative ? `-${grouped}` : grouped;
}

export function formatBigIntCount(value: bigint): FormattedBigInt {
  const exact = formatBigIntGrouped(value);
  const abs = value < 0n ? -value : value;
  const rawStr = abs.toString();
  const exponent = rawStr.length - 1;

  if (abs < SCIENTIFIC_THRESHOLD) {
    return {
      raw: value,
      exact,
      display: exact,
      isScientific: false,
      exponent,
    };
  }

  const sigDigits = 4;
  const leading = rawStr.slice(0, sigDigits);
  const nextDigit = rawStr.charCodeAt(sigDigits) - 48;
  let rounded = Number(leading);
  if (nextDigit >= 5) rounded += 1;

  let exp = exponent;
  if (rounded >= 10 ** sigDigits) {
    rounded = Math.round(rounded / 10);
    exp += 1;
  }

  const mantissa = (rounded / 10 ** (sigDigits - 1)).toFixed(sigDigits - 1);
  const sign = value < 0n ? '-' : '';
  return {
    raw: value,
    exact,
    display: `${sign}${mantissa} × 10^${exp}`,
    isScientific: true,
    exponent: exp,
  };
}

/** Groups a count the way the page locale writes it. */
export function formatCountFor(lang: LocaleId, value: bigint): string {
  // Intl formats a bigint exactly; the shared helper is only typed for number.
  return formatNumber(lang, value as unknown as number);
}

/** Like `FormattedBigInt.display`, with the locale's grouping or decimal mark. */
export function formatTotalFor(lang: LocaleId, total: FormattedBigInt): string {
  if (!total.isScientific) return formatCountFor(lang, total.raw);
  return total.display.replace('.', formatNumber(lang, 1.5).charAt(1));
}

export function ipv4ToUint32(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;

  let result = 0;
  for (const part of parts) {
    if (!STRICT_UINT_PATTERN.test(part)) return null;
    const octet = Number(part);
    if (octet < 0 || octet > 255) return null;
    result = ((result << 8) | octet) >>> 0;
  }
  return result >>> 0;
}

export function uint32ToIpv4(value: number): string {
  const u = value >>> 0;
  return `${(u >>> 24) & 255}.${(u >>> 16) & 255}.${(u >>> 8) & 255}.${u & 255}`;
}

export function uint32ToBinaryDotted(value: number): string {
  const u = value >>> 0;
  return [
    ((u >>> 24) & 255).toString(2).padStart(8, '0'),
    ((u >>> 16) & 255).toString(2).padStart(8, '0'),
    ((u >>> 8) & 255).toString(2).padStart(8, '0'),
    (u & 255).toString(2).padStart(8, '0'),
  ].join('.');
}

export function prefixToIpv4Mask(prefix: number): number {
  if (prefix <= 0) return 0;
  if (prefix >= 32) return 0xffffffff;
  return (0xffffffff << (32 - prefix)) >>> 0;
}

function isInIpv4Range(ip: number, base: string, prefix: number): boolean {
  const baseInt = ipv4ToUint32(base);
  if (baseInt === null) return false;
  const mask = prefixToIpv4Mask(prefix);
  return ((ip & mask) >>> 0) === ((baseInt & mask) >>> 0);
}

export function classifyIpv4Class(ip: number): Ipv4Class {
  const firstOctet = (ip >>> 24) & 255;
  if (firstOctet <= 127) return 'A';
  if (firstOctet <= 191) return 'B';
  if (firstOctet <= 223) return 'C';
  if (firstOctet <= 239) return 'D';
  return 'E';
}

export function classifyIpv4Scope(ip: number): Ipv4Scope {
  if (
    isInIpv4Range(ip, '10.0.0.0', 8) ||
    isInIpv4Range(ip, '172.16.0.0', 12) ||
    isInIpv4Range(ip, '192.168.0.0', 16)
  ) {
    return 'private_rfc1918';
  }
  if (isInIpv4Range(ip, '127.0.0.0', 8)) return 'loopback';
  if (isInIpv4Range(ip, '169.254.0.0', 16)) return 'link_local';
  if (isInIpv4Range(ip, '100.64.0.0', 10)) return 'cgnat';
  if (
    isInIpv4Range(ip, '192.0.2.0', 24) ||
    isInIpv4Range(ip, '198.51.100.0', 24) ||
    isInIpv4Range(ip, '203.0.113.0', 24)
  ) {
    return 'documentation';
  }
  if (isInIpv4Range(ip, '224.0.0.0', 4)) return 'multicast';
  if (isInIpv4Range(ip, '240.0.0.0', 4)) return 'reserved';
  if (isInIpv4Range(ip, '0.0.0.0', 8)) return 'this_network';
  return 'public';
}

function ipv4HostStats(
  networkInt: number,
  broadcastInt: number,
  prefix: number,
): {
  firstUsable: string;
  lastUsable: string;
  totalAddresses: bigint;
  usableHosts: bigint;
  hostNote: HostCountNote;
} {
  const totalAddresses = 1n << BigInt(32 - prefix);

  if (prefix === 32) {
    const addr = uint32ToIpv4(networkInt);
    return {
      firstUsable: addr,
      lastUsable: addr,
      totalAddresses,
      usableHosts: 1n,
      hostNote: 'single_host',
    };
  }

  if (prefix === 31) {
    return {
      firstUsable: uint32ToIpv4(networkInt),
      lastUsable: uint32ToIpv4(broadcastInt),
      totalAddresses,
      usableHosts: 2n,
      hostNote: 'rfc3021',
    };
  }

  return {
    firstUsable: uint32ToIpv4((networkInt + 1) >>> 0),
    lastUsable: uint32ToIpv4((broadcastInt - 1) >>> 0),
    totalAddresses,
    usableHosts: totalAddresses - 2n,
    hostNote: 'standard',
  };
}

export function calculateIpv4(ipPart: string, prefixPart: string): Result<Ipv4SubnetInfo> {
  const ipInt = ipv4ToUint32(ipPart);
  if (ipInt === null) return { ok: false, error: 'invalid_ipv4' };

  if (!STRICT_UINT_PATTERN.test(prefixPart)) {
    return { ok: false, error: 'invalid_ipv4_prefix' };
  }
  const prefix = Number(prefixPart);
  if (prefix < 0 || prefix > 32) {
    return { ok: false, error: 'invalid_ipv4_prefix' };
  }

  const maskInt = prefixToIpv4Mask(prefix);
  const wildcardInt = (~maskInt) >>> 0;
  const networkInt = (ipInt & maskInt) >>> 0;
  const broadcastInt = (networkInt | wildcardInt) >>> 0;

  const stats = ipv4HostStats(networkInt, broadcastInt, prefix);
  const inputIp = uint32ToIpv4(ipInt);
  const network = uint32ToIpv4(networkInt);
  const broadcast = uint32ToIpv4(broadcastInt);

  return {
    ok: true,
    value: {
      version: 4,
      inputCidr: `${inputIp}/${prefix}`,
      inputIp,
      canonicalCidr: `${network}/${prefix}`,
      isHostAddress: ipInt !== networkInt,
      prefix,
      hostBits: 32 - prefix,
      ipInt,
      networkInt,
      broadcastInt,
      maskInt,
      wildcardInt,
      network,
      broadcast,
      subnetMask: uint32ToIpv4(maskInt),
      wildcardMask: uint32ToIpv4(wildcardInt),
      firstUsable: stats.firstUsable,
      lastUsable: stats.lastUsable,
      totalAddresses: stats.totalAddresses,
      totalAddressesFormatted: formatBigIntGrouped(stats.totalAddresses),
      usableHosts: stats.usableHosts,
      usableHostsFormatted: formatBigIntGrouped(stats.usableHosts),
      hostNote: stats.hostNote,
      ipClass: classifyIpv4Class(ipInt),
      scope: classifyIpv4Scope(ipInt),
      ipBinary: uint32ToBinaryDotted(ipInt),
      networkBinary: uint32ToBinaryDotted(networkInt),
      broadcastBinary: uint32ToBinaryDotted(broadcastInt),
      maskBinary: uint32ToBinaryDotted(maskInt),
      wildcardBinary: uint32ToBinaryDotted(wildcardInt),
    },
  };
}

export function splitIpv4Subnet(
  base: Ipv4SubnetInfo,
  targetPrefix: number,
  limit = MAX_SPLIT_PREVIEW,
): Result<Ipv4SplitResult> {
  if (!Number.isInteger(targetPrefix) || targetPrefix <= base.prefix || targetPrefix > 32) {
    return { ok: false, error: 'invalid_split_prefix' };
  }

  const safeLimit = Math.max(1, Math.min(MAX_SPLIT_PREVIEW, Math.floor(limit)));
  const totalSubnets = 1n << BigInt(targetPrefix - base.prefix);
  const blockSize = 1n << BigInt(32 - targetPrefix);
  const previewCount = totalSubnets < BigInt(safeLimit) ? Number(totalSubnets) : safeLimit;
  const maskInt = prefixToIpv4Mask(targetPrefix);
  const wildcardInt = (~maskInt) >>> 0;

  const subnets: Ipv4SplitEntry[] = [];
  const startBig = BigInt(base.networkInt);

  for (let i = 0; i < previewCount; i++) {
    const netInt = Number(startBig + BigInt(i) * blockSize) >>> 0;
    const bcastInt = (netInt | wildcardInt) >>> 0;
    const netIp = uint32ToIpv4(netInt);
    const stats = ipv4HostStats(netInt, bcastInt, targetPrefix);

    subnets.push({
      index: i + 1,
      cidr: `${netIp}/${targetPrefix}`,
      network: netIp,
      broadcast: uint32ToIpv4(bcastInt),
      firstUsable: stats.firstUsable,
      lastUsable: stats.lastUsable,
      usableHosts: stats.usableHosts,
      usableHostsFormatted: formatBigIntGrouped(stats.usableHosts),
      totalAddresses: stats.totalAddresses,
      totalAddressesFormatted: formatBigIntGrouped(stats.totalAddresses),
    });
  }

  return {
    ok: true,
    value: {
      baseCidr: base.canonicalCidr,
      targetPrefix,
      totalSubnets,
      totalSubnetsFormatted: formatBigIntGrouped(totalSubnets),
      previewCount,
      truncated: totalSubnets > BigInt(previewCount),
      subnets,
    },
  };
}

function parseIpv6Groups(raw: string): number[] | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const halves = trimmed.split('::');
  if (halves.length > 2) return null;

  const parseSide = (side: string, allowEmbeddedIpv4: boolean): number[] | null => {
    if (side === '') return [];
    const tokens = side.split(':');
    const out: number[] = [];

    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      if (token.includes('.')) {
        if (!allowEmbeddedIpv4 || i !== tokens.length - 1) return null;
        const v4 = ipv4ToUint32(token);
        if (v4 === null) return null;
        out.push((v4 >>> 16) & 0xffff, v4 & 0xffff);
      } else {
        if (!HEX_GROUP_PATTERN.test(token)) return null;
        out.push(parseInt(token, 16));
      }
    }
    return out;
  };

  if (halves.length === 1) {
    const groups = parseSide(halves[0], true);
    if (!groups || groups.length !== 8) return null;
    return groups;
  }

  const left = parseSide(halves[0], false);
  const right = parseSide(halves[1], true);
  if (!left || !right) return null;

  const missing = 8 - (left.length + right.length);
  if (missing < 1) return null;

  return [...left, ...new Array<number>(missing).fill(0), ...right];
}

export function ipv6ToBigInt(ip: string): bigint | null {
  const groups = parseIpv6Groups(ip);
  if (!groups) return null;
  let value = 0n;
  for (const g of groups) {
    value = (value << 16n) | BigInt(g);
  }
  return value;
}

export function bigIntToIpv6Groups(value: bigint): number[] {
  const groups = new Array<number>(8).fill(0);
  let cur = value & ALL_128_BITS;
  for (let i = 7; i >= 0; i--) {
    groups[i] = Number(cur & 0xffffn);
    cur >>= 16n;
  }
  return groups;
}

export function expandIpv6(value: bigint): string {
  return bigIntToIpv6Groups(value)
    .map((g) => g.toString(16).padStart(4, '0'))
    .join(':');
}

export function compressIpv6(value: bigint): string {
  // RFC 5952 section 5: IPv4-mapped addresses end in dotted IPv4 notation.
  if (value >> 32n === 0xffffn) return `::ffff:${uint32ToIpv4(Number(value & 0xffffffffn))}`;

  const groups = bigIntToIpv6Groups(value).map((g) => g.toString(16));

  let bestStart = -1;
  let bestLen = 0;
  let curStart = -1;
  let curLen = 0;

  for (let i = 0; i < groups.length; i++) {
    if (groups[i] === '0') {
      if (curStart === -1) curStart = i;
      curLen += 1;
      if (curLen > bestLen) {
        bestStart = curStart;
        bestLen = curLen;
      }
    } else {
      curStart = -1;
      curLen = 0;
    }
  }

  // RFC 5952: do not compress a single 16-bit 0 field
  if (bestLen < 2) {
    return groups.join(':');
  }

  const left = groups.slice(0, bestStart).join(':');
  const right = groups.slice(bestStart + bestLen).join(':');
  return `${left}::${right}`;
}

export function prefixToIpv6Mask(prefix: number): bigint {
  if (prefix <= 0) return 0n;
  if (prefix >= 128) return ALL_128_BITS;
  return (ALL_128_BITS << BigInt(128 - prefix)) & ALL_128_BITS;
}

function isInIpv6Range(ip: bigint, base: string, prefix: number): boolean {
  const baseInt = ipv6ToBigInt(base);
  if (baseInt === null) return false;
  const mask = prefixToIpv6Mask(prefix);
  return (ip & mask) === (baseInt & mask);
}

export function classifyIpv6Scope(ip: bigint): Ipv6Scope {
  if (ip === 1n) return 'loopback';
  if (ip === 0n) return 'unspecified';
  if (isInIpv6Range(ip, '::ffff:0:0', 96)) return 'ipv4_mapped';
  if (isInIpv6Range(ip, '2001:db8::', 32)) return 'documentation';
  if (isInIpv6Range(ip, 'fe80::', 10)) return 'link_local';
  if (isInIpv6Range(ip, 'fc00::', 7)) return 'unique_local';
  if (isInIpv6Range(ip, 'ff00::', 8)) return 'multicast';
  if (isInIpv6Range(ip, '2000::', 3)) return 'global_unicast';
  return 'reserved';
}

export function calculateIpv6(ipPart: string, prefixPart: string): Result<Ipv6SubnetInfo> {
  const ipInt = ipv6ToBigInt(ipPart);
  if (ipInt === null) return { ok: false, error: 'invalid_ipv6' };

  if (!STRICT_UINT_PATTERN.test(prefixPart)) {
    return { ok: false, error: 'invalid_ipv6_prefix' };
  }
  const prefix = Number(prefixPart);
  if (prefix < 0 || prefix > 128) {
    return { ok: false, error: 'invalid_ipv6_prefix' };
  }

  const hostBits = 128 - prefix;
  const maskInt = prefixToIpv6Mask(prefix);
  const wildcardInt = ALL_128_BITS ^ maskInt;
  const networkInt = ipInt & maskInt;
  const endInt = networkInt | wildcardInt;
  const totalRaw = 1n << BigInt(hostBits);

  const inputCompressed = compressIpv6(ipInt);
  const networkStartCompressed = compressIpv6(networkInt);

  return {
    ok: true,
    value: {
      version: 6,
      inputCidr: `${inputCompressed}/${prefix}`,
      canonicalCidr: `${networkStartCompressed}/${prefix}`,
      isHostAddress: ipInt !== networkInt,
      prefix,
      hostBits,
      inputExpanded: expandIpv6(ipInt),
      inputCompressed,
      networkStartExpanded: expandIpv6(networkInt),
      networkStartCompressed,
      networkEndExpanded: expandIpv6(endInt),
      networkEndCompressed: compressIpv6(endInt),
      prefixMaskExpanded: expandIpv6(maskInt),
      prefixMaskCompressed: compressIpv6(maskInt),
      totalAddresses: formatBigIntCount(totalRaw),
      scope: classifyIpv6Scope(ipInt),
    },
  };
}

export function detectVersionFromAddress(addr: string): IpVersion | null {
  if (addr.includes(':')) return 6;
  if (addr.includes('.')) return 4;
  return null;
}

export function parseAndCalculateCidr(
  rawInput: string,
  mode: CalcMode = 'auto',
): Result<SubnetInfo> {
  const trimmed = rawInput.trim();
  if (!trimmed) return { ok: false, error: 'empty' };
  if (trimmed.length > MAX_INPUT_LENGTH) return { ok: false, error: 'input_too_long' };

  const slashParts = trimmed.split('/');
  if (slashParts.length === 1) return { ok: false, error: 'missing_prefix' };
  if (slashParts.length !== 2) return { ok: false, error: 'invalid_cidr_format' };

  const ipPart = slashParts[0].trim();
  const prefixPart = slashParts[1].trim();
  if (!ipPart || !prefixPart) return { ok: false, error: 'invalid_cidr_format' };

  const detected = detectVersionFromAddress(ipPart);

  if (mode === 'ipv4') {
    if (detected === 6) return { ok: false, error: 'mode_mismatch_ipv4' };
    return calculateIpv4(ipPart, prefixPart);
  }

  if (mode === 'ipv6') {
    if (detected === 4) return { ok: false, error: 'mode_mismatch_ipv6' };
    return calculateIpv6(ipPart, prefixPart);
  }

  if (detected === 6) return calculateIpv6(ipPart, prefixPart);
  if (detected === 4) return calculateIpv4(ipPart, prefixPart);
  return { ok: false, error: 'invalid_cidr_format' };
}

function escapeCsvCell(value: string, delimiter: string): string {
  const needsFormulaGuard = /^[=+\-@\t\r]/.test(value);
  const safe = needsFormulaGuard ? `'${value}` : value;
  if (safe.includes(delimiter) || /["\r\n]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export type CsvLabels = {
  field: string;
  value: string;
  canonicalCidr: string;
  inputCidr: string;
  version: string;
  networkAddress: string;
  broadcastAddress: string;
  subnetMask: string;
  wildcardMask: string;
  firstUsable: string;
  lastUsable: string;
  totalAddresses: string;
  usableHosts: string;
  ipClass: string;
  scope: string;
  scopeValue: string;
  binaryMask: string;
  expandedInput: string;
  compressedInput: string;
  networkStartExpanded: string;
  networkEndExpanded: string;
  prefixMaskExpanded: string;
  prefixMaskCompressed: string;
  prefixLength: string;
  hostBits: string;
  splitSection: string;
  colIndex: string;
  colCidr: string;
  colNetwork: string;
  colBroadcast: string;
  colFirstHost: string;
  colLastHost: string;
  colUsable: string;
  colTotal: string;
};

export function formatSubnetCsv(
  info: SubnetInfo,
  labels: CsvLabels,
  split: Ipv4SplitResult | null = null,
  delimiter: ',' | ';' = ',',
): string {
  const rows: string[][] = [[labels.field, labels.value]];

  if (info.version === 4) {
    rows.push(
      [labels.version, 'IPv4'],
      [labels.inputCidr, info.inputCidr],
      [labels.canonicalCidr, info.canonicalCidr],
      [labels.networkAddress, info.network],
      [labels.broadcastAddress, info.broadcast],
      [labels.subnetMask, info.subnetMask],
      [labels.wildcardMask, info.wildcardMask],
      [labels.firstUsable, info.firstUsable],
      [labels.lastUsable, info.lastUsable],
      [labels.totalAddresses, info.totalAddresses.toString()],
      [labels.usableHosts, info.usableHosts.toString()],
      [labels.prefixLength, `/${info.prefix}`],
      [labels.hostBits, String(info.hostBits)],
      [labels.ipClass, info.ipClass],
      [labels.scope, labels.scopeValue],
      [labels.binaryMask, info.maskBinary],
    );

    if (split) {
      rows.push([]);
      rows.push([labels.splitSection, `/${split.targetPrefix}`]);
      rows.push([
        labels.colIndex,
        labels.colCidr,
        labels.colNetwork,
        labels.colBroadcast,
        labels.colFirstHost,
        labels.colLastHost,
        labels.colUsable,
        labels.colTotal,
      ]);
      for (const s of split.subnets) {
        rows.push([
          String(s.index),
          s.cidr,
          s.network,
          s.broadcast,
          s.firstUsable,
          s.lastUsable,
          s.usableHosts.toString(),
          s.totalAddresses.toString(),
        ]);
      }
    }
  } else {
    rows.push(
      [labels.version, 'IPv6'],
      [labels.inputCidr, info.inputCidr],
      [labels.canonicalCidr, info.canonicalCidr],
      [labels.expandedInput, info.inputExpanded],
      [labels.compressedInput, info.inputCompressed],
      [labels.networkStartExpanded, info.networkStartExpanded],
      [labels.networkEndExpanded, info.networkEndExpanded],
      [labels.prefixMaskExpanded, info.prefixMaskExpanded],
      [labels.prefixMaskCompressed, info.prefixMaskCompressed],
      [labels.totalAddresses, info.totalAddresses.raw.toString()],
      [labels.prefixLength, `/${info.prefix}`],
      [labels.hostBits, String(info.hostBits)],
      [labels.scope, labels.scopeValue],
    );
  }

  const body = rows
    .map((row) => row.map((cell) => escapeCsvCell(cell, delimiter)).join(delimiter))
    .join('\r\n');
  // Excel reads a CSV without a byte order mark as ANSI and garbles non-ASCII labels.
  return `\uFEFF${body}`;
}
