import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildElectronConfiguration,
  clampTemperatureK,
  formatShellDistribution,
  getElementByZ,
  getHeatmapColors,
  getMolarMass,
  getPhaseAtTemperature,
  getPhaseCounts,
  getValenceElectrons,
  HEATMAP_MODES,
  kelvinToCelsius,
  kelvinToFahrenheit,
  PERIODIC_ELEMENTS,
  searchElements,
} from '../src/apps/interactive-periodic-table/elements.ts';

test('dataset contains all 118 unique elements H through Og with unique grid positions', () => {
  assert.equal(PERIODIC_ELEMENTS.length, 118);

  const zSet = new Set<number>();
  const symbolSet = new Set<string>();
  const gridSet = new Set<string>();

  for (let i = 0; i < PERIODIC_ELEMENTS.length; i += 1) {
    const el = PERIODIC_ELEMENTS[i];
    assert.equal(el.z, i + 1, `expected sequential atomic number ${i + 1}, got ${el.z}`);
    assert.ok(!zSet.has(el.z), `duplicate Z: ${el.z}`);
    assert.ok(!symbolSet.has(el.symbol), `duplicate symbol: ${el.symbol}`);
    const cellKey = `${el.gridRow}:${el.gridCol}`;
    assert.ok(!gridSet.has(cellKey), `grid collision at ${cellKey} for ${el.symbol}`);
    zSet.add(el.z);
    symbolSet.add(el.symbol);
    gridSet.add(cellKey);
    assert.ok(el.mass > 0, `invalid mass for ${el.symbol}`);
    assert.ok(el.gridRow >= 1 && el.gridRow <= 10);
    assert.ok(el.gridCol >= 1 && el.gridCol <= 18);
  }

  assert.equal(PERIODIC_ELEMENTS[0].symbol, 'H');
  assert.equal(PERIODIC_ELEMENTS[117].symbol, 'Og');
});

test('every element shells array and subshells sum strictly to atomic number Z', () => {
  for (const el of PERIODIC_ELEMENTS) {
    const shellSum = el.shells.reduce((sum, count) => sum + count, 0);
    const subshellSum = el.subshells.reduce((sum, sub) => sum + sub.electrons, 0);
    assert.equal(shellSum, el.z, `shells sum mismatch for ${el.symbol} (Z=${el.z}): [${el.shells.join(', ')}]`);
    assert.equal(subshellSum, el.z, `subshells sum mismatch for ${el.symbol} (Z=${el.z})`);
    assert.ok(el.shells.length >= 1 && el.shells.length <= 7);
    assert.ok(el.shells.every((c) => c > 0), `empty shell found in ${el.symbol}`);
  }
});

test('electron configurations match NIST ground states including Aufbau exceptions', () => {
  const cases: readonly {
    z: number;
    symbol: string;
    shortPlain: string;
    shortUnicode: string;
    fullPlain: string;
    shells: readonly number[];
    exception: boolean;
  }[] = [
    {
      z: 1,
      symbol: 'H',
      shortPlain: '1s1',
      shortUnicode: '1s¹',
      fullPlain: '1s1',
      shells: [1],
      exception: false,
    },
    {
      z: 6,
      symbol: 'C',
      shortPlain: '[He] 2s2 2p2',
      shortUnicode: '[He] 2s² 2p²',
      fullPlain: '1s2 2s2 2p2',
      shells: [2, 4],
      exception: false,
    },
    {
      z: 24,
      symbol: 'Cr',
      shortPlain: '[Ar] 3d5 4s1',
      shortUnicode: '[Ar] 3d⁵ 4s¹',
      fullPlain: '1s2 2s2 2p6 3s2 3p6 3d5 4s1',
      shells: [2, 8, 13, 1],
      exception: true,
    },
    {
      z: 26,
      symbol: 'Fe',
      shortPlain: '[Ar] 3d6 4s2',
      shortUnicode: '[Ar] 3d⁶ 4s²',
      fullPlain: '1s2 2s2 2p6 3s2 3p6 3d6 4s2',
      shells: [2, 8, 14, 2],
      exception: false,
    },
    {
      z: 29,
      symbol: 'Cu',
      shortPlain: '[Ar] 3d10 4s1',
      shortUnicode: '[Ar] 3d¹⁰ 4s¹',
      fullPlain: '1s2 2s2 2p6 3s2 3p6 3d10 4s1',
      shells: [2, 8, 18, 1],
      exception: true,
    },
    {
      z: 46,
      symbol: 'Pd',
      shortPlain: '[Kr] 4d10',
      shortUnicode: '[Kr] 4d¹⁰',
      fullPlain: '1s2 2s2 2p6 3s2 3p6 3d10 4s2 4p6 4d10',
      shells: [2, 8, 18, 18],
      exception: true,
    },
    {
      z: 47,
      symbol: 'Ag',
      shortPlain: '[Kr] 4d10 5s1',
      shortUnicode: '[Kr] 4d¹⁰ 5s¹',
      fullPlain: '1s2 2s2 2p6 3s2 3p6 3d10 4s2 4p6 4d10 5s1',
      shells: [2, 8, 18, 18, 1],
      exception: true,
    },
    {
      z: 79,
      symbol: 'Au',
      shortPlain: '[Xe] 4f14 5d10 6s1',
      shortUnicode: '[Xe] 4f¹⁴ 5d¹⁰ 6s¹',
      fullPlain: '1s2 2s2 2p6 3s2 3p6 3d10 4s2 4p6 4d10 4f14 5s2 5p6 5d10 6s1',
      shells: [2, 8, 18, 32, 18, 1],
      exception: true,
    },
    {
      z: 103,
      symbol: 'Lr',
      shortPlain: '[Rn] 5f14 7s2 7p1',
      shortUnicode: '[Rn] 5f¹⁴ 7s² 7p¹',
      fullPlain: '1s2 2s2 2p6 3s2 3p6 3d10 4s2 4p6 4d10 4f14 5s2 5p6 5d10 5f14 6s2 6p6 7s2 7p1',
      shells: [2, 8, 18, 32, 32, 8, 3],
      exception: true,
    },
    {
      z: 118,
      symbol: 'Og',
      shortPlain: '[Rn] 5f14 6d10 7s2 7p6',
      shortUnicode: '[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p⁶',
      fullPlain: '1s2 2s2 2p6 3s2 3p6 3d10 4s2 4p6 4d10 4f14 5s2 5p6 5d10 5f14 6s2 6p6 6d10 7s2 7p6',
      shells: [2, 8, 18, 32, 32, 18, 8],
      exception: false,
    },
  ];

  for (const tc of cases) {
    const el = getElementByZ(tc.z);
    assert.ok(el, `missing Z=${tc.z}`);
    assert.equal(el.symbol, tc.symbol);
    assert.equal(el.configShortPlain, tc.shortPlain, `${tc.symbol} shortPlain`);
    assert.equal(el.configShortUnicode, tc.shortUnicode, `${tc.symbol} shortUnicode`);
    assert.equal(el.configPlain, tc.fullPlain, `${tc.symbol} fullPlain`);
    assert.deepEqual(el.shells, tc.shells, `${tc.symbol} shells`);
    assert.equal(el.isAufbauException, tc.exception, `${tc.symbol} exception flag`);
  }
});

test('phase-at-temperature evaluator matches physical reality and edge cases', () => {
  const hg = getElementByZ(80)!;
  const br = getElementByZ(35)!;
  const fe = getElementByZ(26)!;
  const he = getElementByZ(2)!;
  const arsenic = getElementByZ(33)!;
  const og = getElementByZ(118)!;

  assert.equal(getPhaseAtTemperature(hg, 298), 'liquid');
  assert.equal(getPhaseAtTemperature(hg, 200), 'solid');
  assert.equal(getPhaseAtTemperature(hg, 700), 'gas');

  assert.equal(getPhaseAtTemperature(br, 298), 'liquid');
  assert.equal(getPhaseAtTemperature(fe, 298), 'solid');
  assert.equal(getPhaseAtTemperature(fe, 2000), 'liquid');
  assert.equal(getPhaseAtTemperature(fe, 3200), 'gas');

  assert.equal(getPhaseAtTemperature(he, 298), 'gas');
  assert.equal(getPhaseAtTemperature(he, 2), 'liquid');

  // Arsenic sublimates at 1 atm (bp 887 K < mp 1090 K)
  assert.equal(getPhaseAtTemperature(arsenic, 800), 'solid');
  assert.equal(getPhaseAtTemperature(arsenic, 950), 'gas');

  // Superheavy with unmeasured phase transitions
  assert.equal(getPhaseAtTemperature(og, 298), 'unknown');
  // Invalid temperature input
  assert.equal(getPhaseAtTemperature(fe, -10), 'unknown');
  assert.equal(getPhaseAtTemperature(fe, Number.NaN), 'unknown');
});

test('worked example values for Iron (Fe) and Copper (Cu) match locale copy exactly', () => {
  const fe = getElementByZ(26)!;
  assert.equal(formatShellDistribution(fe.shells), '2 · 8 · 14 · 2');
  assert.equal(fe.configShortUnicode, '[Ar] 3d⁶ 4s²');
  assert.equal(fe.mass, 55.845);
  assert.equal(fe.electronegativity, 1.83);
  assert.equal(fe.meltingPointK, 1811);
  assert.equal(Math.round(kelvinToCelsius(1811) * 100) / 100, 1537.85);
  assert.equal(Math.round(kelvinToFahrenheit(1811) * 100) / 100, 2800.13);
  assert.equal(fe.boilingPointK, 3134);
  assert.equal(Math.round(kelvinToCelsius(3134) * 100) / 100, 2860.85);
  assert.equal(Math.round(kelvinToFahrenheit(3134) * 100) / 100, 5181.53);
  assert.equal(getValenceElectrons(fe), 2);

  const cu = getElementByZ(29)!;
  assert.equal(cu.configShortUnicode, '[Ar] 3d¹⁰ 4s¹');
  assert.equal(formatShellDistribution(cu.shells), '2 · 8 · 18 · 1');
});

test('molar mass lookup, search, phase counts, clamping, heatmaps, and error bounds', () => {
  assert.equal(getMolarMass('Fe'), 55.845);
  assert.equal(getMolarMass('au'), 196.967);
  assert.equal(getMolarMass(1), 1.008);
  assert.equal(getMolarMass(999), null);
  assert.equal(getMolarMass('Xx'), null);
  assert.equal(getMolarMass('   '), null);

  assert.equal(searchElements(PERIODIC_ELEMENTS, '').size, 118);
  assert.ok(searchElements(PERIODIC_ELEMENTS, '79').has(79));
  assert.ok(searchElements(PERIODIC_ELEMENTS, 'gold').has(79));
  assert.ok(searchElements(PERIODIC_ELEMENTS, 'Fe').has(26));
  assert.equal(searchElements(PERIODIC_ELEMENTS, 'zzznomatch').size, 0);

  for (const temp of [0, 298, 2000, 6000]) {
    const counts = getPhaseCounts(PERIODIC_ELEMENTS, temp);
    assert.equal(counts.solid + counts.liquid + counts.gas + counts.unknown, 118);
  }
  const roomCounts = getPhaseCounts(PERIODIC_ELEMENTS, 298);
  assert.equal(roomCounts.liquid, 2); // Hg and Br

  assert.equal(clampTemperatureK(-50), 0);
  assert.equal(clampTemperatureK(9000), 6000);
  assert.equal(clampTemperatureK(Number.NaN), 298);

  const fe = getElementByZ(26)!;
  for (const mode of HEATMAP_MODES) {
    const colors = getHeatmapColors(fe, mode, 298);
    assert.ok(colors.bg.length > 0 && colors.border.length > 0 && colors.text.length > 0);
  }

  assert.throws(() => buildElectronConfiguration(0), RangeError);
  assert.throws(() => buildElectronConfiguration(119), RangeError);
  assert.throws(() => buildElectronConfiguration(2.5), RangeError);
});
