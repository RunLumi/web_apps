import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LIMITS,
  SCENE_HEIGHT,
  SCENE_WIDTH,
  bringForward,
  buildElementPaths,
  canRedo,
  canUndo,
  createEmptyScene,
  createHistory,
  createRng,
  createSampleScene,
  deleteElement,
  duplicateElement,
  escapeXml,
  exportSceneSvg,
  findTopElementAt,
  getElementBounds,
  getSceneStats,
  getStrokeDasharray,
  hitTestElement,
  isValidFillColor,
  isValidHexColor,
  moveElement,
  normalizeBox,
  normalizeElementGeometry,
  normalizeHexColor,
  parseAndValidateScene,
  pointToSegmentDistance,
  pushHistory,
  redoHistory,
  sendBackward,
  serializeScene,
  undoHistory,
  updateElement,
  type BoardElement,
} from '../src/apps/quick-sketch-whiteboard-pad/whiteboard.ts';

function makeRect(overrides: Partial<BoardElement> = {}): BoardElement {
  return {
    id: 'r1',
    type: 'rect',
    x: 100,
    y: 80,
    w: 160,
    h: 90,
    stroke: '#1e293b',
    fill: '#dbeafe',
    strokeWidth: 2,
    strokeStyle: 'solid',
    opacity: 100,
    seed: 42,
    ...overrides,
  };
}

test('createSampleScene returns iconic valid 4-box architecture flow diagram', () => {
  const scene = createSampleScene();
  assert.equal(scene.version, 1);
  assert.equal(scene.width, SCENE_WIDTH);
  assert.equal(scene.height, SCENE_HEIGHT);
  assert.equal(scene.backdrop, 'paper');
  assert.equal(scene.roughness, 'rough');
  assert.equal(scene.elements.length, 23);

  const stats = getSceneStats(scene);
  assert.equal(stats.byType.rect, 4);
  assert.equal(stats.byType.diamond, 1);
  assert.equal(stats.byType.ellipse, 1);
  assert.equal(stats.byType.arrow, 6);
  assert.equal(stats.byType.line, 1);
  assert.equal(stats.byType.pen, 1);
  assert.equal(stats.byType.text, 9);
  assert.ok(stats.svgBytes > 1000);
  assert.ok(stats.jsonBytes > 1000);

  const roundtrip = parseAndValidateScene(serializeScene(scene));
  assert.equal(roundtrip.ok, true);
  if (roundtrip.ok) {
    assert.equal(roundtrip.scene.elements.length, scene.elements.length);
  }
});

test('createRng and buildElementPaths are deterministic across repeated calls', () => {
  const a = createRng(12345);
  const b = createRng(12345);
  assert.deepEqual(
    [a(), a(), a()],
    [b(), b(), b()],
  );

  const rect = makeRect();
  const rough1 = buildElementPaths(rect, 'rough');
  const rough2 = buildElementPaths(rect, 'rough');
  assert.deepEqual(rough1, rough2);
  assert.ok(rough1.primary.length > 0);
  assert.ok(rough1.secondary.length > 0);
  assert.ok(rough1.fillPath.length > 0);

  const crisp = buildElementPaths(rect, 'crisp');
  assert.equal(crisp.secondary, '');
  assert.equal(crisp.primary, crisp.fillPath);

  const diffSeed = buildElementPaths(makeRect({ seed: 99 }), 'rough');
  assert.notEqual(diffSeed.primary, rough1.primary);
});

test('buildElementPaths handles diamond, ellipse, line, arrow, pen, and text', () => {
  for (const type of ['diamond', 'ellipse', 'line', 'arrow'] as const) {
    const el = makeRect({ id: `el-${type}`, type });
    const rough = buildElementPaths(el, 'rough');
    const crisp = buildElementPaths(el, 'crisp');
    assert.ok(rough.primary.startsWith('M '), `rough ${type}`);
    assert.ok(crisp.primary.startsWith('M '), `crisp ${type}`);
    assert.equal(crisp.secondary, '');
  }

  const pen = makeRect({
    id: 'pen-1',
    type: 'pen',
    points: [
      { x: 10, y: 10 },
      { x: 30, y: 20 },
      { x: 50, y: 15 },
    ],
  });
  assert.ok(buildElementPaths(pen, 'rough').primary.includes('Q '));
  assert.equal(buildElementPaths(makeRect({ type: 'text', text: 'Hi' }), 'rough').primary, '');
});

test('color validation, normalization, and stroke dasharray', () => {
  assert.equal(isValidHexColor('#fff'), true);
  assert.equal(isValidHexColor('#2563EB'), true);
  assert.equal(isValidHexColor('red'), false);
  assert.equal(normalizeHexColor('#f0a'), '#ff00aa');
  assert.equal(normalizeHexColor('#1E293B'), '#1e293b');
  assert.equal(normalizeHexColor('bad'), null);
  assert.equal(isValidFillColor('none'), true);
  assert.equal(isValidFillColor('#dbeafe'), true);
  assert.equal(isValidFillColor('transparent'), false);

  assert.equal(getStrokeDasharray('solid', 2), undefined);
  assert.ok(getStrokeDasharray('dashed', 2)?.includes(' '));
  assert.ok(getStrokeDasharray('dotted', 2)?.startsWith('0.5 '));
});

test('geometry normalization, bounding boxes, and point distance', () => {
  assert.deepEqual(normalizeBox(200, 150, -50, -30), { x: 150, y: 120, w: 50, h: 30 });
  const normalized = normalizeElementGeometry(makeRect({ x: 200, y: 150, w: -50, h: -30 }));
  assert.deepEqual([normalized.x, normalized.y, normalized.w, normalized.h], [150, 120, 50, 30]);

  const arrow = makeRect({ type: 'arrow', x: 200, y: 150, w: -50, h: -30 });
  const normArrow = normalizeElementGeometry(arrow);
  assert.equal(normArrow.x, 200);
  assert.equal(normArrow.w, -50);

  const pen = makeRect({
    type: 'pen',
    points: [
      { x: 10, y: 20 },
      { x: 40, y: 5 },
      { x: 25, y: 50 },
    ],
  });
  assert.deepEqual(getElementBounds(pen), { x: 10, y: 5, w: 30, h: 45 });

  assert.equal(pointToSegmentDistance(5, 3, 0, 0, 10, 0), 3);
  assert.equal(pointToSegmentDistance(-3, 4, 0, 0, 10, 0), 5);
});

test('hitTestElement and findTopElementAt respect z-order and fills', () => {
  const filledRect = makeRect({ id: 'bottom', x: 50, y: 50, w: 120, h: 80, fill: '#dbeafe' });
  const hollowRect = makeRect({ id: 'hollow', x: 300, y: 50, w: 120, h: 80, fill: 'none' });
  const topDiamond = makeRect({
    id: 'top',
    type: 'diamond',
    x: 80,
    y: 40,
    w: 100,
    h: 100,
    fill: '#fef3c7',
  });
  const line = makeRect({ id: 'line', type: 'line', x: 200, y: 200, w: 100, h: 0 });
  const ellipse = makeRect({ id: 'ell', type: 'ellipse', x: 500, y: 200, w: 100, h: 60, fill: '#dcfce7' });

  assert.equal(hitTestElement(filledRect, 110, 90), true);
  assert.equal(hitTestElement(hollowRect, 360, 90), false);
  assert.equal(hitTestElement(hollowRect, 300, 90), true);
  assert.equal(hitTestElement(line, 250, 203), true);
  assert.equal(hitTestElement(line, 250, 230), false);
  assert.equal(hitTestElement(ellipse, 550, 230), true);
  assert.equal(hitTestElement(ellipse, 500, 200), false);

  const hit = findTopElementAt([filledRect, topDiamond], 130, 90);
  assert.equal(hit?.id, 'top');
  assert.equal(findTopElementAt([filledRect, topDiamond], 10, 10), null);
});

test('element manipulation helpers are pure and preserve invariants', () => {
  const pen = makeRect({
    id: 'p1',
    type: 'pen',
    x: 10,
    y: 10,
    w: 20,
    h: 20,
    points: [
      { x: 10, y: 10 },
      { x: 30, y: 30 },
    ],
  });
  const moved = moveElement(pen, 15, -5);
  assert.equal(moved.x, 25);
  assert.equal(moved.y, 5);
  assert.deepEqual(moved.points, [
    { x: 25, y: 5 },
    { x: 45, y: 25 },
  ]);
  assert.equal(pen.x, 10);

  const dup = duplicateElement(pen, 'p2', 20);
  assert.equal(dup.id, 'p2');
  assert.notEqual(dup.seed, pen.seed);
  assert.notEqual(dup.points, pen.points);

  const list = [makeRect({ id: 'a' }), makeRect({ id: 'b' }), makeRect({ id: 'c' })];
  assert.deepEqual(
    bringForward(list, 'a').map((e) => e.id),
    ['b', 'a', 'c'],
  );
  assert.deepEqual(
    sendBackward(list, 'c').map((e) => e.id),
    ['a', 'c', 'b'],
  );
  assert.deepEqual(
    deleteElement(list, 'b').map((e) => e.id),
    ['a', 'c'],
  );
  assert.equal(updateElement(list, 'a', { stroke: '#dc2626' })[0].stroke, '#dc2626');
});

test('history stack supports multi-step undo, redo, branching, and capping', () => {
  let h = createHistory(0);
  assert.equal(canUndo(h), false);
  assert.equal(canRedo(h), false);

  h = pushHistory(h, 1, 3);
  h = pushHistory(h, 2, 3);
  h = pushHistory(h, 3, 3);
  h = pushHistory(h, 4, 3);
  assert.equal(h.past.length, 3);
  assert.equal(h.present, 4);

  h = undoHistory(h);
  assert.equal(h.present, 3);
  assert.equal(canRedo(h), true);

  h = redoHistory(h);
  assert.equal(h.present, 4);
  assert.equal(canRedo(h), false);

  h = undoHistory(h);
  h = pushHistory(h, 99, 3);
  assert.equal(canRedo(h), false);
  assert.equal(h.present, 99);
});

test('exportSceneSvg escapes XML cleanly, emits grid defs, and has zero external URLs or <title>', () => {
  assert.equal(escapeXml('<a & "b" \'c\'>'), '&lt;a &amp; &quot;b&quot; &apos;c&apos;&gt;');

  const scene = createEmptyScene('dot-grid', 'rough');
  scene.elements.push(
    makeRect({
      id: 'txt-xss',
      type: 'text',
      x: 40,
      y: 60,
      text: '<script>alert("x")</script> & OK',
      fontSize: 18,
    }),
  );
  const svg = exportSceneSvg(scene);
  assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));
  assert.ok(svg.includes('<pattern id="board-grid"'));
  assert.ok(svg.includes('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; OK'));
  assert.ok(!svg.includes('<script>'));
  assert.ok(!svg.includes('<title>'));
  assert.ok(!svg.includes('dir='));

  const transparentSvg = exportSceneSvg(scene, { transparent: true });
  assert.ok(!transparentSvg.includes('<pattern id="board-grid"'));
  assert.ok(!transparentSvg.includes('fill="#ffffff"'));
});

test('parseAndValidateScene rejects malformed, oversized, and invalid scenes strictly', () => {
  assert.deepEqual(parseAndValidateScene('   '), { ok: false, code: 'empty' });
  assert.deepEqual(parseAndValidateScene('not json'), { ok: false, code: 'invalidJson' });
  assert.deepEqual(parseAndValidateScene('[]'), { ok: false, code: 'invalidSchema' });
  assert.deepEqual(parseAndValidateScene('{"version":2}'), { ok: false, code: 'invalidSchema' });

  const huge = 'a'.repeat(LIMITS.maxJsonBytes + 10);
  assert.deepEqual(parseAndValidateScene(huge), { ok: false, code: 'tooLarge' });

  const badBackdrop = serializeScene({
    ...createEmptyScene(),
    backdrop: 'lava' as unknown as 'white',
  });
  assert.deepEqual(parseAndValidateScene(badBackdrop), { ok: false, code: 'invalidBackdrop' });

  const badRough = serializeScene({
    ...createEmptyScene(),
    roughness: 'wild' as unknown as 'rough',
  });
  assert.deepEqual(parseAndValidateScene(badRough), { ok: false, code: 'invalidRoughness' });

  const tooMany = createEmptyScene();
  tooMany.elements = Array.from({ length: LIMITS.maxElements + 1 }, (_, i) =>
    makeRect({ id: `r-${i}` }),
  );
  assert.deepEqual(parseAndValidateScene(serializeScene(tooMany)), {
    ok: false,
    code: 'tooManyElements',
  });

  const badColor = createEmptyScene();
  badColor.elements = [makeRect({ stroke: 'javascript:alert(1)' })];
  assert.deepEqual(parseAndValidateScene(serializeScene(badColor)), {
    ok: false,
    code: 'invalidColor',
  });

  const badText = createEmptyScene();
  badText.elements = [makeRect({ type: 'text', text: 'x'.repeat(LIMITS.maxTextLength + 1) })];
  assert.deepEqual(parseAndValidateScene(serializeScene(badText)), {
    ok: false,
    code: 'invalidText',
  });

  const dupIds = createEmptyScene();
  dupIds.elements = [makeRect({ id: 'same' }), makeRect({ id: 'same' })];
  assert.deepEqual(parseAndValidateScene(serializeScene(dupIds)), {
    ok: false,
    code: 'invalidElement',
  });
});
