import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import {
  MAX_SPLIT_PREVIEW,
  SUBNET_PRESETS,
  compressIpv6,
  expandIpv6,
  formatSubnetCsv,
  ipv4ToUint32,
  ipv6ToBigInt,
  parseAndCalculateCidr,
  splitIpv4Subnet,
  type CsvLabels,
} from '../src/apps/subnet-cidr-calculator/subnet.ts';

test('worked example: 192.168.1.0/24 exact values and binary mask', () => {
  const res = parseAndCalculateCidr('192.168.1.0/24');
  if (!res.ok) assert.fail(res.error);
  const v = res.value;
  assert.equal(v.version, 4);
  if (v.version !== 4) assert.fail('expected IPv4');

  assert.equal(v.canonicalCidr, '192.168.1.0/24');
  assert.equal(v.isHostAddress, false);
  assert.equal(v.network, '192.168.1.0');
  assert.equal(v.broadcast, '192.168.1.255');
  assert.equal(v.subnetMask, '255.255.255.0');
  assert.equal(v.wildcardMask, '0.0.0.255');
  assert.equal(v.firstUsable, '192.168.1.1');
  assert.equal(v.lastUsable, '192.168.1.254');
  assert.equal(v.totalAddresses, 256n);
  assert.equal(v.usableHosts, 254n);
  assert.equal(v.usableHostsFormatted, '254');
  assert.equal(v.hostNote, 'standard');
  assert.equal(v.ipClass, 'C');
  assert.equal(v.scope, 'private_rfc1918');
  assert.equal(v.maskBinary, '11111111.11111111.11111111.00000000');
  assert.equal(v.wildcardBinary, '00000000.00000000.00000000.11111111');
  assert.equal(v.networkBinary, '11000000.10101000.00000001.00000000');
});

test('IPv4 10.0.0.0/16 and 172.16.0.0/20 private blocks', () => {
  const res10 = parseAndCalculateCidr('10.0.0.0/16');
  if (!res10.ok) assert.fail(res10.error);
  if (res10.value.version !== 4) assert.fail('expected IPv4');
  assert.equal(res10.value.subnetMask, '255.255.0.0');
  assert.equal(res10.value.wildcardMask, '0.0.255.255');
  assert.equal(res10.value.broadcast, '10.0.255.255');
  assert.equal(res10.value.firstUsable, '10.0.0.1');
  assert.equal(res10.value.lastUsable, '10.0.255.254');
  assert.equal(res10.value.totalAddresses, 65536n);
  assert.equal(res10.value.usableHosts, 65534n);
  assert.equal(res10.value.ipClass, 'A');
  assert.equal(res10.value.scope, 'private_rfc1918');

  const res172 = parseAndCalculateCidr('172.16.0.0/20');
  if (!res172.ok) assert.fail(res172.error);
  if (res172.value.version !== 4) assert.fail('expected IPv4');
  assert.equal(res172.value.subnetMask, '255.255.240.0');
  assert.equal(res172.value.broadcast, '172.16.15.255');
  assert.equal(res172.value.usableHosts, 4094n);
  assert.equal(res172.value.ipClass, 'B');
  assert.equal(res172.value.scope, 'private_rfc1918');
});

test('IPv4 host address normalization: 198.51.100.14/28', () => {
  const res = parseAndCalculateCidr('198.51.100.14/28');
  if (!res.ok) assert.fail(res.error);
  if (res.value.version !== 4) assert.fail('expected IPv4');

  assert.equal(res.value.isHostAddress, true);
  assert.equal(res.value.inputIp, '198.51.100.14');
  assert.equal(res.value.canonicalCidr, '198.51.100.0/28');
  assert.equal(res.value.network, '198.51.100.0');
  assert.equal(res.value.broadcast, '198.51.100.15');
  assert.equal(res.value.firstUsable, '198.51.100.1');
  assert.equal(res.value.lastUsable, '198.51.100.14');
  assert.equal(res.value.usableHosts, 14n);
  assert.equal(res.value.scope, 'documentation');
});

test('IPv4 /31 RFC 3021, /32 single host, and /0 boundary', () => {
  const res31 = parseAndCalculateCidr('192.0.2.0/31');
  if (!res31.ok) assert.fail(res31.error);
  if (res31.value.version !== 4) assert.fail('expected IPv4');
  assert.equal(res31.value.totalAddresses, 2n);
  assert.equal(res31.value.usableHosts, 2n);
  assert.equal(res31.value.firstUsable, '192.0.2.0');
  assert.equal(res31.value.lastUsable, '192.0.2.1');
  assert.equal(res31.value.hostNote, 'rfc3021');
  assert.equal(res31.value.scope, 'documentation');

  const res32 = parseAndCalculateCidr('203.0.113.5/32');
  if (!res32.ok) assert.fail(res32.error);
  if (res32.value.version !== 4) assert.fail('expected IPv4');
  assert.equal(res32.value.totalAddresses, 1n);
  assert.equal(res32.value.usableHosts, 1n);
  assert.equal(res32.value.firstUsable, '203.0.113.5');
  assert.equal(res32.value.lastUsable, '203.0.113.5');
  assert.equal(res32.value.subnetMask, '255.255.255.255');
  assert.equal(res32.value.wildcardMask, '0.0.0.0');
  assert.equal(res32.value.hostNote, 'single_host');

  const res0 = parseAndCalculateCidr('0.0.0.0/0');
  if (!res0.ok) assert.fail(res0.error);
  if (res0.value.version !== 4) assert.fail('expected IPv4');
  assert.equal(res0.value.subnetMask, '0.0.0.0');
  assert.equal(res0.value.wildcardMask, '255.255.255.255');
  assert.equal(res0.value.broadcast, '255.255.255.255');
  assert.equal(res0.value.totalAddresses, 4294967296n);
  assert.equal(res0.value.usableHosts, 4294967294n);
});

test('IPv4 scope detection across RFC ranges', () => {
  const cases: [string, string][] = [
    ['8.8.8.0/24', 'public'],
    ['1.1.1.1/32', 'public'],
    ['10.20.30.0/24', 'private_rfc1918'],
    ['172.31.255.0/24', 'private_rfc1918'],
    ['192.168.100.0/24', 'private_rfc1918'],
    ['127.0.0.0/8', 'loopback'],
    ['169.254.1.0/24', 'link_local'],
    ['100.64.0.0/10', 'cgnat'],
    ['192.0.2.0/24', 'documentation'],
    ['198.51.100.0/24', 'documentation'],
    ['203.0.113.0/24', 'documentation'],
    ['224.0.0.0/24', 'multicast'],
    ['240.0.0.0/24', 'reserved'],
  ];

  for (const [cidr, expectedScope] of cases) {
    const res = parseAndCalculateCidr(cidr);
    if (!res.ok) assert.fail(`${cidr}: ${res.error}`);
    if (res.value.version !== 4) assert.fail(`expected IPv4 for ${cidr}`);
    assert.equal(res.value.scope, expectedScope, `scope mismatch for ${cidr}`);
  }
});

test('IPv4 subnet splitting and 64-subnet preview limit', () => {
  const baseRes = parseAndCalculateCidr('192.168.1.0/24');
  if (!baseRes.ok) assert.fail(baseRes.error);
  if (baseRes.value.version !== 4) assert.fail('expected IPv4');

  const split26 = splitIpv4Subnet(baseRes.value, 26);
  if (!split26.ok) assert.fail(split26.error);
  assert.equal(split26.value.totalSubnets, 4n);
  assert.equal(split26.value.truncated, false);
  assert.deepEqual(
    split26.value.subnets.map((s) => s.cidr),
    ['192.168.1.0/26', '192.168.1.64/26', '192.168.1.128/26', '192.168.1.192/26'],
  );
  assert.equal(split26.value.subnets[0].usableHosts, 62n);
  assert.equal(split26.value.subnets[3].broadcast, '192.168.1.255');

  const split31 = splitIpv4Subnet(baseRes.value, 31);
  if (!split31.ok) assert.fail(split31.error);
  assert.equal(split31.value.totalSubnets, 128n);
  assert.equal(split31.value.previewCount, MAX_SPLIT_PREVIEW);
  assert.equal(split31.value.truncated, true);
  assert.equal(split31.value.subnets[0].usableHosts, 2n);

  const badSame = splitIpv4Subnet(baseRes.value, 24);
  assert.equal(badSame.ok, false);
  if (!badSame.ok) assert.equal(badSame.error, 'invalid_split_prefix');

  const badOver = splitIpv4Subnet(baseRes.value, 33);
  assert.equal(badOver.ok, false);
  if (!badOver.ok) assert.equal(badOver.error, 'invalid_split_prefix');
});

test('IPv6 2001:db8::/48 exact BigInt math, expansion, and compression', () => {
  const res = parseAndCalculateCidr('2001:0DB8:0000:0000:0000:0000:0000:0000/48');
  if (!res.ok) assert.fail(res.error);
  const v = res.value;
  assert.equal(v.version, 6);
  if (v.version !== 6) assert.fail('expected IPv6');

  assert.equal(v.canonicalCidr, '2001:db8::/48');
  assert.equal(v.inputExpanded, '2001:0db8:0000:0000:0000:0000:0000:0000');
  assert.equal(v.inputCompressed, '2001:db8::');
  assert.equal(v.networkStartExpanded, '2001:0db8:0000:0000:0000:0000:0000:0000');
  assert.equal(v.networkEndExpanded, '2001:0db8:0000:ffff:ffff:ffff:ffff:ffff');
  assert.equal(v.networkEndCompressed, '2001:db8:0:ffff:ffff:ffff:ffff:ffff');
  assert.equal(v.prefixMaskExpanded, 'ffff:ffff:ffff:0000:0000:0000:0000:0000');
  assert.equal(v.prefixMaskCompressed, 'ffff:ffff:ffff::');
  assert.equal(v.totalAddresses.raw, 1n << 80n);
  assert.equal(v.totalAddresses.exact, '1,208,925,819,614,629,174,706,176');
  assert.equal(v.totalAddresses.isScientific, true);
  assert.equal(v.scope, 'documentation');
});

test('IPv6 RFC 5952 compression edge cases and scopes', () => {
  const compressionCases: [string, string, string][] = [
    ['0:0:0:0:0:0:0:0', '0000:0000:0000:0000:0000:0000:0000:0000', '::'],
    ['0:0:0:0:0:0:0:1', '0000:0000:0000:0000:0000:0000:0000:0001', '::1'],
    // RFC 5952: single zero group must not be compressed
    ['2001:db8:0:1:1:1:1:1', '2001:0db8:0000:0001:0001:0001:0001:0001', '2001:db8:0:1:1:1:1:1'],
    // Longest run wins
    ['2001:0:0:1:0:0:0:1', '2001:0000:0000:0001:0000:0000:0000:0001', '2001:0:0:1::1'],
    // Tie goes to leftmost run
    ['2001:db8:0:0:1:0:0:1', '2001:0db8:0000:0000:0001:0000:0000:0001', '2001:db8::1:0:0:1'],
  ];

  for (const [input, expectedExpanded, expectedCompressed] of compressionCases) {
    const val = ipv6ToBigInt(input);
    assert.notEqual(val, null, `failed to parse ${input}`);
    assert.equal(expandIpv6(val!), expectedExpanded);
    assert.equal(compressIpv6(val!), expectedCompressed);
  }

  const scopeCases: [string, string][] = [
    ['::1/128', 'loopback'],
    ['::/128', 'unspecified'],
    ['::ffff:192.0.2.1/96', 'ipv4_mapped'],
    ['2001:db8::/32', 'documentation'],
    ['fe80::/64', 'link_local'],
    ['fd12:3456:789a::/48', 'unique_local'],
    ['ff02::1/128', 'multicast'],
    ['2606:4700:4700::/48', 'global_unicast'],
  ];

  for (const [cidr, expectedScope] of scopeCases) {
    const res = parseAndCalculateCidr(cidr);
    if (!res.ok) assert.fail(`${cidr}: ${res.error}`);
    if (res.value.version !== 6) assert.fail(`expected IPv6 for ${cidr}`);
    assert.equal(res.value.scope, expectedScope, `scope mismatch for ${cidr}`);
  }
});

test('all built-in presets parse cleanly', () => {
  for (const preset of SUBNET_PRESETS) {
    const res = parseAndCalculateCidr(preset.cidr);
    if (!res.ok) assert.fail(`preset ${preset.cidr} failed: ${res.error}`);
    assert.equal(res.value.version, preset.version);
  }
});

test('validation errors: invalid IP, prefix, format, and mode mismatches', () => {
  const errorCases: [string, 'auto' | 'ipv4' | 'ipv6', string][] = [
    ['', 'auto', 'empty'],
    ['   ', 'auto', 'empty'],
    ['1'.repeat(129), 'auto', 'input_too_long'],
    ['192.168.1.0', 'auto', 'missing_prefix'],
    ['192.168.1.0/24/1', 'auto', 'invalid_cidr_format'],
    ['192.168.1.0/', 'auto', 'invalid_cidr_format'],
    ['2001:db8::/48', 'ipv4', 'mode_mismatch_ipv4'],
    ['192.168.1.0/24', 'ipv6', 'mode_mismatch_ipv6'],
    ['256.168.1.0/24', 'auto', 'invalid_ipv4'],
    ['192.168.01.0/24', 'auto', 'invalid_ipv4'],
    ['192.168.1/24', 'auto', 'invalid_ipv4'],
    ['192.168.1.0/33', 'auto', 'invalid_ipv4_prefix'],
    ['192.168.1.0/-1', 'auto', 'invalid_ipv4_prefix'],
    ['192.168.1.0/24.5', 'auto', 'invalid_ipv4_prefix'],
    ['2001::db8::1/64', 'auto', 'invalid_ipv6'],
    ['2001:db8:zzzz::/48', 'auto', 'invalid_ipv6'],
    ['2001:db8::/129', 'auto', 'invalid_ipv6_prefix'],
    ['2001:db8::/-8', 'auto', 'invalid_ipv6_prefix'],
  ];

  for (const [input, mode, expectedErr] of errorCases) {
    const res = parseAndCalculateCidr(input, mode);
    assert.equal(res.ok, false, `expected error for "${input}" (${mode})`);
    if (!res.ok) assert.equal(res.error, expectedErr, `wrong error for "${input}"`);
  }

  assert.equal(ipv4ToUint32('999.0.0.1'), null);
});

test('CSV export includes subnet fields and split rows', () => {
  const res = parseAndCalculateCidr('192.168.1.0/24');
  if (!res.ok) assert.fail(res.error);
  if (res.value.version !== 4) assert.fail('expected IPv4');
  const split = splitIpv4Subnet(res.value, 25);
  if (!split.ok) assert.fail(split.error);

  const labels: CsvLabels = {
    field: 'Field',
    value: 'Value',
    canonicalCidr: 'Canonical CIDR',
    inputCidr: 'Input CIDR',
    version: 'IP version',
    networkAddress: 'Network address',
    broadcastAddress: 'Broadcast address',
    subnetMask: 'Subnet mask',
    wildcardMask: 'Wildcard mask',
    firstUsable: 'First usable',
    lastUsable: 'Last usable',
    totalAddresses: 'Total addresses',
    usableHosts: 'Usable hosts',
    ipClass: 'IP class',
    scope: 'Scope',
    scopeValue: 'Private (RFC 1918)',
    binaryMask: 'Binary mask',
    expandedInput: 'Expanded',
    compressedInput: 'Compressed',
    networkStartExpanded: 'Start',
    networkEndExpanded: 'End',
    prefixMaskExpanded: 'Mask',
    prefixMaskCompressed: 'Mask compressed',
    prefixLength: 'Prefix length',
    hostBits: 'Host bits',
    splitSection: 'Split',
    colIndex: '#',
    colCidr: 'CIDR',
    colNetwork: 'Network',
    colBroadcast: 'Broadcast',
    colFirstHost: 'First',
    colLastHost: 'Last',
    colUsable: 'Usable',
    colTotal: 'Total',
  };

  const csv = formatSubnetCsv(res.value, labels, split.value);
  assert.ok(csv.includes('192.168.1.0/24'));
  assert.ok(csv.includes('255.255.255.0'));
  assert.ok(csv.includes('192.168.1.0/25'));
  assert.ok(csv.includes('192.168.1.128/25'));
});

test('IPv4-mapped IPv6 addresses keep the dotted IPv4 tail (RFC 5952 section 5)', () => {
  assert.equal(compressIpv6(ipv6ToBigInt('::ffff:192.0.2.1')!), '::ffff:192.0.2.1');
  // Boundary: both ends of the mapped block.
  assert.equal(compressIpv6(ipv6ToBigInt('::ffff:0:0')!), '::ffff:0.0.0.0');
  assert.equal(compressIpv6(ipv6ToBigInt('::ffff:ffff:ffff')!), '::ffff:255.255.255.255');
  // Outside ::ffff:0:0/96 the address stays hexadecimal.
  assert.equal(compressIpv6(ipv6ToBigInt('::fffe:c000:201')!), '::fffe:c000:201');
  assert.equal(compressIpv6(ipv6ToBigInt('::1:ffff:c000:201')!), '::1:ffff:c000:201');
});

test('a rejected CIDR is linked to its input for assistive technology', () => {
  const app = readFileSync(
    new URL('../src/apps/subnet-cidr-calculator/App.tsx', import.meta.url),
    'utf8',
  );
  assert.match(app, /aria-invalid=\{!parsed\.ok\}/);
  assert.match(app, /aria-describedby=\{parsed\.ok\s*\?\s*undefined\s*:\s*errorId\}/);
  assert.match(app, /<p\s+id=\{errorId\}\s+role="alert"\s*>/);
});
