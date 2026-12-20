import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyStylePreset,
  buildFenceCsv,
  buildShoppingListText,
  calculateFence,
  convertFenceInputUnits,
  DEFAULT_FENCE_INPUT,
  type FenceInput,
  type FenceRun,
} from '../src/apps/fence-material-estimator/fence.ts';

function cloneDefault(): FenceInput {
  return {
    ...DEFAULT_FENCE_INPUT,
    runs: DEFAULT_FENCE_INPUT.runs.map((r: FenceRun) => ({ ...r })),
    prices: { ...DEFAULT_FENCE_INPUT.prices },
  };
}

describe('fence-material-estimator', () => {
  it('matches the verified default 100 ft straight privacy fence example', () => {
    const res = calculateFence(DEFAULT_FENCE_INPUT);
    if (!res.ok) assert.fail(res.error);
    const v = res.value;

    assert.equal(v.totalGrossLength, 100);
    assert.equal(v.totalGateWidth, 4);
    assert.equal(v.totalNetSpan, 96);
    assert.equal(v.totalBays, 12);
    assert.equal(v.totalGates, 1);
    assert.equal(v.sharedCorners, 0);

    // Posts: 10 line + 2 end/corner + 2 gate = 14 total; 6 ft + 2 ft = 8 ft stock
    assert.equal(v.totalPosts, 14);
    assert.equal(v.linePosts, 10);
    assert.equal(v.endCornerPosts, 2);
    assert.equal(v.gatePosts, 2);
    assert.equal(v.recommendedPostLength, 8);

    // Rails & brackets
    assert.equal(v.netRails, 36);
    assert.equal(v.orderRails, 40);
    assert.equal(v.railBrackets, 72);

    // Pickets: 1200 in / 5.75 in = 208.6956 -> 209 net; * 1.1 = 229.9 -> 230 order
    assert.equal(v.picketEffectivePitch, 5.75);
    assert.equal(v.netPickets, 209);
    assert.equal(v.orderPickets, 230);

    // Concrete cylinder minus submerged post
    const expectedHoleCuFt = (Math.PI * 25 * 24) / 1728;
    const expectedPostCuFt = (3.5 * 3.5 * 24) / 1728;
    const expectedNetHole = expectedHoleCuFt - expectedPostCuFt;
    assert.ok(Math.abs(v.holeVolumeMajor - expectedHoleCuFt) < 1e-9);
    assert.ok(Math.abs(v.postDisplacedMajor - expectedPostCuFt) < 1e-9);
    assert.ok(Math.abs(v.concretePerHoleMajor - expectedNetHole) < 1e-9);
    assert.ok(Math.abs(v.concreteBagsPerHoleNet - expectedNetHole / 0.6) < 1e-9);
    assert.equal(v.concreteBagsNet, 22);
    assert.equal(v.concreteBagsOrder, 24);
    assert.ok(Math.abs(v.concreteTotalCuYd - (expectedNetHole * 14 * 1.1) / 27) < 1e-9);

    // Fasteners & total cost
    assert.equal(v.netFasteners, 1254);
    assert.equal(v.orderFasteners, 1380);
    assert.equal(v.screwBoxes, 14);
    assert.equal(v.totalCost, 1522.5);
  });

  it('excludes gate pickets when includeGatePickets is false', () => {
    const input = cloneDefault();
    input.includeGatePickets = false;
    const res = calculateFence(input);
    if (!res.ok) assert.fail(res.error);

    // 96 ft = 1152 in / 5.75 in = 200.3478 -> 201 net; * 1.1 = 221.1 -> 222 order
    assert.equal(res.value.netPickets, 201);
    assert.equal(res.value.orderPickets, 222);
    assert.equal(res.value.netFasteners, 201 * 2 * 3);
  });

  it('computes 60 lb bag counts accurately', () => {
    const input = cloneDefault();
    input.bagType = '60lb';
    const res = calculateFence(input);
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.value.bagYieldMajor, 0.45);
    // Net 12.8897 / 0.45 = 28.64 -> 29; Order 14.1787 / 0.45 = 31.51 -> 32
    assert.equal(res.value.concreteBagsNet, 29);
    assert.equal(res.value.concreteBagsOrder, 32);
  });

  it('counts shared corner posts cleanly for L-shape, U-shape, and closed loops', () => {
    // U-shape: Back 60 ft (8 bays), Left 40 ft (5 bays), Right 40 ft w/ 4 ft gate (36 ft net = 5 bays)
    const uShape = cloneDefault();
    uShape.runs = [
      { id: 'r1', label: 'Back', length: 60, gates: 0, gateWidth: 4, connectedToPrev: false },
      { id: 'r2', label: 'Left', length: 40, gates: 0, gateWidth: 4, connectedToPrev: true },
      { id: 'r3', label: 'Right', length: 40, gates: 1, gateWidth: 4, connectedToPrev: true },
    ];
    const uRes = calculateFence(uShape);
    if (!uRes.ok) assert.fail(uRes.error);
    assert.equal(uRes.value.totalBays, 18);
    assert.equal(uRes.value.sharedCorners, 2);
    assert.equal(uRes.value.totalPosts, 20); // 18 + 1 gate + 3 runs - 2 shared
    assert.equal(uRes.value.linePosts + uRes.value.endCornerPosts + uRes.value.gatePosts, 20);

    // Closed 4-sided 40x40x40x40 loop (20 bays, 4 shared corners -> 20 posts)
    const loop = cloneDefault();
    loop.closedLoop = true;
    loop.runs = [
      { id: 's1', label: 'North', length: 40, gates: 0, gateWidth: 4, connectedToPrev: false },
      { id: 's2', label: 'East', length: 40, gates: 0, gateWidth: 4, connectedToPrev: true },
      { id: 's3', label: 'South', length: 40, gates: 0, gateWidth: 4, connectedToPrev: true },
      { id: 's4', label: 'West', length: 40, gates: 0, gateWidth: 4, connectedToPrev: true },
    ];
    const loopRes = calculateFence(loop);
    if (!loopRes.ok) assert.fail(loopRes.error);
    assert.equal(loopRes.value.sharedCorners, 4);
    assert.equal(loopRes.value.totalPosts, 20);
    assert.equal(loopRes.value.endCornerPosts, 4);
    assert.equal(loopRes.value.linePosts, 16);
    assert.equal(loopRes.value.gatePosts, 0);
  });

  it('handles board-on-board overlap and split-rail presets', () => {
    const bob = applyStylePreset(cloneDefault(), 'board-on-board');
    const bobRes = calculateFence(bob);
    if (!bobRes.ok) assert.fail(bobRes.error);
    // 5.5 in width - 1 in overlap = 4.5 in effective pitch; 1200 / 4.5 = 266.67 -> 267 net
    assert.equal(bobRes.value.picketEffectivePitch, 4.5);
    assert.equal(bobRes.value.netPickets, 267);
    assert.equal(bobRes.value.orderPickets, 294);

    const ranch = applyStylePreset(cloneDefault(), 'split-rail');
    const ranchRes = calculateFence(ranch);
    if (!ranchRes.ok) assert.fail(ranchRes.error);
    assert.equal(ranchRes.value.netPickets, 0);
    assert.equal(ranchRes.value.orderPickets, 0);
    assert.equal(ranchRes.value.netFasteners, 0);
    assert.equal(ranchRes.value.screwBoxes, 0);
    assert.equal(ranchRes.value.totalPosts, 14);
    assert.equal(ranchRes.value.orderRails, 40);
  });

  it('converts imperial inputs to metric and calculates 25 kg and 20 kg concrete bags', () => {
    const metric = convertFenceInputUnits(DEFAULT_FENCE_INPUT, 'metric');
    assert.equal(metric.units, 'metric');
    assert.equal(metric.bagType, '25kg');
    assert.equal(metric.runs[0].length, 30.48);

    const res25 = calculateFence(metric);
    if (!res25.ok) assert.fail(res25.error);
    assert.equal(res25.value.bagYieldMajor, 0.0125);
    assert.ok(res25.value.concretePerHoleMajor > 0.02);

    const metric20: FenceInput = { ...metric, bagType: '20kg' };
    const res20 = calculateFence(metric20);
    if (!res20.ok) assert.fail(res20.error);
    assert.equal(res20.value.bagYieldMajor, 0.01);
    assert.ok(res20.value.concreteBagsOrder >= res25.value.concreteBagsOrder);
  });

  it('handles full-gate run, short rail stock, and zero waste cleanly', () => {
    const gateOnly = cloneDefault();
    gateOnly.wastePct = 0;
    gateOnly.runs = [
      { id: 'g1', label: 'Gate only', length: 4, gates: 1, gateWidth: 4, connectedToPrev: false },
    ];
    const gateRes = calculateFence(gateOnly);
    if (!gateRes.ok) assert.fail(gateRes.error);
    assert.equal(gateRes.value.totalBays, 0);
    assert.equal(gateRes.value.totalPosts, 2);
    assert.equal(gateRes.value.gatePosts, 2);
    assert.equal(gateRes.value.endCornerPosts, 0);
    assert.equal(gateRes.value.linePosts, 0);
    assert.equal(gateRes.value.netRails, 0);

    const shortRail = cloneDefault();
    shortRail.runs[0].gates = 0;
    shortRail.runs[0].length = 30;
    shortRail.postSpacing = 10;
    shortRail.railStockLength = 6;
    shortRail.railsPerBay = 2;
    const srRes = calculateFence(shortRail);
    if (!srRes.ok) assert.fail(srRes.error);
    // 3 bays * 2 = 6 by bay, but 30 * 2 / 6 = 10 rails by stock length
    assert.equal(srRes.value.netRails, 10);
  });

  it('rejects invalid inputs with structured error codes', () => {
    const noRuns = cloneDefault();
    noRuns.runs = [];
    const r1 = calculateFence(noRuns);
    assert.equal(r1.ok, false);
    if (!r1.ok) assert.equal(r1.error, 'noRuns');

    const badGate = cloneDefault();
    badGate.runs[0].gates = 3;
    badGate.runs[0].gateWidth = 40;
    const r2 = calculateFence(badGate);
    assert.equal(r2.ok, false);
    if (!r2.ok) assert.equal(r2.error, 'gateExceedsRun');

    const tinyHole = cloneDefault();
    tinyHole.postWidth = 5.5;
    tinyHole.holeDiameter = 6; // diagonal is 5.5 * sqrt(2) = 7.778 > 6
    const r3 = calculateFence(tinyHole);
    assert.equal(r3.ok, false);
    if (!r3.ok) assert.equal(r3.error, 'holeTooSmall');

    const badOverlap = applyStylePreset(cloneDefault(), 'board-on-board');
    badOverlap.picketSpacing = badOverlap.picketWidth;
    const r4 = calculateFence(badOverlap);
    assert.equal(r4.ok, false);
    if (!r4.ok) assert.equal(r4.error, 'invalidPicketSpacing');

    const badWaste = cloneDefault();
    badWaste.wastePct = 75;
    const r5 = calculateFence(badWaste);
    assert.equal(r5.ok, false);
    if (!r5.ok) assert.equal(r5.error, 'invalidWaste');

    const badPrice = cloneDefault();
    badPrice.prices.post = -5;
    const r6 = calculateFence(badPrice);
    assert.equal(r6.ok, false);
    if (!r6.ok) assert.equal(r6.error, 'invalidPrice');

    const badDims = cloneDefault();
    badDims.railsPerBay = 0;
    const r7 = calculateFence(badDims);
    assert.equal(r7.ok, false);
    if (!r7.ok) assert.equal(r7.error, 'invalidDimensions');

    const badRun = cloneDefault();
    badRun.runs[0].length = 0;
    const r8 = calculateFence(badRun);
    assert.equal(r8.ok, false);
    if (!r8.ok) assert.equal(r8.error, 'invalidRun');
  });

  it('builds valid CSV and shopping list outputs', () => {
    const res = calculateFence(DEFAULT_FENCE_INPUT);
    if (!res.ok) assert.fail(res.error);

    const ui: Record<string, string> = {
      csvItem: 'Item, Name',
      csvNetQty: 'Net',
      csvOrderQty: 'Order',
      csvUnitPrice: 'Price',
      csvSubtotal: 'Subtotal',
      bomPosts: 'Posts',
      bomRails: 'Rails',
      bomPickets: 'Pickets',
      bomConcrete: 'Concrete bags',
      bomGateHardware: 'Gate kits',
      bomScrewBoxes: 'Screw boxes',
      totalCostLabel: 'Total',
      summaryTitle: 'Fence BOM',
    };

    const csv = buildFenceCsv(res.value, ui);
    const lines: string[] = csv.split('\n');
    assert.equal(lines[0], '"Item, Name",Net,Order,Price,Subtotal');
    assert.equal(lines.length, 8); // header + 6 items + total
    assert.ok(lines[lines.length - 1].endsWith('1522.50'));

    const text = buildShoppingListText(res.value, ui);
    assert.ok(text.includes('Fence BOM'));
    assert.ok(text.includes('1522.50'));
    assert.ok(text.includes('Posts: 14'));
  });
});
