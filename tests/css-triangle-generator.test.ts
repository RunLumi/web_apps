import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_COLOR,
  DEFAULT_HEIGHT,
  DEFAULT_WIDTH,
  DIRECTIONS,
  SIZE_MAX,
  SIZE_MIN,
  clampDimension,
  clampOffset,
  createDefaultInput,
  equilateralHeight,
  generateTriangle,
  getTooltipPosition,
  previewName,
  splitSelectorList,
  validateDimension,
  validateHexColor,
  validateOffset,
  validateSelector,
  type Direction,
} from '../src/apps/css-triangle-generator/triangle.ts';

test('default worked example matches exact documented CSS', () => {
  const res = generateTriangle(createDefaultInput());
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.value.direction, 'top');
  assert.equal(res.value.technique, 'border');
  assert.equal(res.value.shape, 'isosceles');
  assert.equal(res.value.boxWidth, DEFAULT_WIDTH);
  assert.equal(res.value.boxHeight, DEFAULT_HEIGHT);
  assert.equal(res.value.color, DEFAULT_COLOR);
  assert.equal(res.value.borderWidth, '0 20px 24px 20px');
  assert.equal(res.value.borderColor, 'transparent transparent #2563eb transparent');
  assert.equal(
    res.value.declaration,
    [
      'width: 0;',
      'height: 0;',
      'border-style: solid;',
      'border-width: 0 20px 24px 20px;',
      'border-color: transparent transparent #2563eb transparent;',
    ].join('\n'),
  );
  assert.ok(res.value.css.startsWith('.triangle {\n'));
  assert.ok(res.value.css.endsWith('}'));
});

test('all 8 directions generate valid border trick CSS', () => {
  const expected: Record<Direction, { width: string; color: string }> = {
    top: { width: '0 20px 24px 20px', color: 'transparent transparent #2563eb transparent' },
    'top-right': { width: '0 40px 24px 0', color: 'transparent #2563eb transparent transparent' },
    right: { width: '12px 0 12px 40px', color: 'transparent transparent transparent #2563eb' },
    'bottom-right': { width: '0 0 24px 40px', color: 'transparent transparent #2563eb transparent' },
    bottom: { width: '24px 20px 0 20px', color: '#2563eb transparent transparent transparent' },
    'bottom-left': { width: '24px 0 0 40px', color: 'transparent transparent transparent #2563eb' },
    left: { width: '12px 40px 12px 0', color: 'transparent #2563eb transparent transparent' },
    'top-left': { width: '24px 40px 0 0', color: '#2563eb transparent transparent transparent' },
  };

  for (const direction of DIRECTIONS) {
    const res = generateTriangle({
      ...createDefaultInput(),
      direction,
      technique: 'border',
    });
    if (!res.ok) assert.fail(`${direction}: ${res.error}`);

    assert.equal(res.value.borderWidth, expected[direction].width, `borderWidth for ${direction}`);
    assert.equal(res.value.borderColor, expected[direction].color, `borderColor for ${direction}`);
    assert.ok(res.value.css.includes(`border-width: ${expected[direction].width};`));
    assert.ok(res.value.css.includes(`border-color: ${expected[direction].color};`));
  }
});

test('all 8 directions generate valid clip-path polygon CSS', () => {
  const expectedPolygon: Record<Direction, string> = {
    top: 'polygon(50% 0%, 0% 100%, 100% 100%)',
    'top-right': 'polygon(0% 0%, 100% 0%, 100% 100%)',
    right: 'polygon(0% 0%, 100% 50%, 0% 100%)',
    'bottom-right': 'polygon(100% 0%, 100% 100%, 0% 100%)',
    bottom: 'polygon(0% 0%, 100% 0%, 50% 100%)',
    'bottom-left': 'polygon(0% 0%, 0% 100%, 100% 100%)',
    left: 'polygon(100% 0%, 0% 50%, 100% 100%)',
    'top-left': 'polygon(0% 0%, 100% 0%, 0% 100%)',
  };

  for (const direction of DIRECTIONS) {
    const res = generateTriangle({
      ...createDefaultInput(),
      direction,
      technique: 'clip-path',
    });
    if (!res.ok) assert.fail(`${direction}: ${res.error}`);

    assert.equal(res.value.clipPath, expectedPolygon[direction], `clipPath for ${direction}`);
    assert.ok(res.value.css.includes('width: 40px;'));
    assert.ok(res.value.css.includes('height: 24px;'));
    assert.ok(res.value.css.includes('background-color: #2563eb;'));
    assert.ok(res.value.css.includes(`clip-path: ${expectedPolygon[direction]};`));
  }
});

test('equilateral height math and box dimensions across directions', () => {
  assert.equal(equilateralHeight(40), 34.6);
  assert.equal(equilateralHeight(100), 86.6);

  const topRes = generateTriangle({
    direction: 'top',
    technique: 'border',
    shape: 'equilateral',
    width: 100,
    height: 20,
    color: '#000',
  });
  if (!topRes.ok) assert.fail(topRes.error);
  assert.equal(topRes.value.boxWidth, 100);
  assert.equal(topRes.value.boxHeight, 86.6);
  assert.equal(topRes.value.borderWidth, '0 50px 86.6px 50px');
  assert.equal(topRes.value.color, '#000000');

  const rightRes = generateTriangle({
    direction: 'right',
    technique: 'clip-path',
    shape: 'equilateral',
    width: 100,
    height: 20,
    color: '#0f0',
  });
  if (!rightRes.ok) assert.fail(rightRes.error);
  assert.equal(rightRes.value.boxWidth, 86.6);
  assert.equal(rightRes.value.boxHeight, 100);
  assert.ok(rightRes.value.css.includes('width: 86.6px;'));
  assert.ok(rightRes.value.css.includes('height: 100px;'));

  const cornerRes = generateTriangle({
    direction: 'top-left',
    technique: 'border',
    shape: 'equilateral',
    width: 60,
    height: 20,
    color: '#123456',
  });
  if (!cornerRes.ok) assert.fail(cornerRes.error);
  assert.equal(cornerRes.value.boxWidth, 60);
  assert.equal(cornerRes.value.boxHeight, 60);
  assert.equal(cornerRes.value.borderWidth, '60px 60px 0 0');
});

test('scalene asymmetric offsets compute exact borders and clip-path apex', () => {
  const verticalRes = generateTriangle({
    direction: 'top',
    technique: 'clip-path',
    shape: 'scalene',
    width: 40,
    height: 30,
    left: 10,
    right: 30,
    color: '#ef4444',
  });
  if (!verticalRes.ok) assert.fail(verticalRes.error);
  assert.equal(verticalRes.value.boxWidth, 40);
  assert.equal(verticalRes.value.boxHeight, 30);
  assert.equal(verticalRes.value.borderWidth, '0 30px 30px 10px');
  assert.equal(verticalRes.value.clipPath, 'polygon(25% 0%, 0% 100%, 100% 100%)');

  const horizontalRes = generateTriangle({
    direction: 'left',
    technique: 'border',
    shape: 'scalene',
    width: 50,
    height: 40,
    top: 8,
    bottom: 32,
    color: '#10b981',
  });
  if (!horizontalRes.ok) assert.fail(horizontalRes.error);
  assert.equal(horizontalRes.value.boxWidth, 50);
  assert.equal(horizontalRes.value.boxHeight, 40);
  assert.equal(horizontalRes.value.borderWidth, '8px 50px 32px 0');
  assert.equal(horizontalRes.value.clipPath, 'polygon(100% 0%, 0% 20%, 100% 100%)');

  const tooSmallOffset = generateTriangle({
    direction: 'top',
    technique: 'border',
    shape: 'scalene',
    width: 40,
    height: 20,
    left: 1,
    right: 2,
    color: '#10b981',
  });
  assert.deepEqual(tooSmallOffset, { ok: false, error: 'invalid_offset' });
});

test('tooltip ::after mode generates parent and pseudo-element CSS for all directions', () => {
  for (const direction of DIRECTIONS) {
    const res = generateTriangle({
      ...createDefaultInput(),
      direction,
      tooltip: true,
      selector: undefined,
    });
    if (!res.ok) assert.fail(`${direction}: ${res.error}`);

    assert.equal(res.value.selector, '.tooltip');
    assert.ok(res.value.css.includes('.tooltip {\n  position: relative;'));
    assert.ok(res.value.css.includes('.tooltip::after {\n  content: "";\n  position: absolute;'));

    const pos = getTooltipPosition(direction);
    if (pos.top !== undefined) assert.ok(res.value.css.includes(`  top: ${pos.top};`));
    if (pos.right !== undefined) assert.ok(res.value.css.includes(`  right: ${pos.right};`));
    if (pos.bottom !== undefined) assert.ok(res.value.css.includes(`  bottom: ${pos.bottom};`));
    if (pos.left !== undefined) assert.ok(res.value.css.includes(`  left: ${pos.left};`));
    if (pos.transform !== undefined) assert.ok(res.value.css.includes(`  transform: ${pos.transform};`));
  }
});

test('hex validation expands 3-digit codes and rejects invalid inputs', () => {
  assert.deepEqual(validateHexColor('#fff'), { ok: true, value: '#ffffff' });
  assert.deepEqual(validateHexColor(' #AbC '), { ok: true, value: '#aabbcc' });
  assert.deepEqual(validateHexColor('#2563EB'), { ok: true, value: '#2563eb' });

  for (const bad of ['', '2563eb', '#12', '#1234', '#1234567', '#gggggg', 'rgb(0,0,0)']) {
    assert.deepEqual(validateHexColor(bad), { ok: false, error: 'invalid_hex' }, `bad hex: ${bad}`);
  }
});

test('dimension/offset clamping and validation errors enforce bounds', () => {
  assert.equal(clampDimension(-10), SIZE_MIN);
  assert.equal(clampDimension(0), SIZE_MIN);
  assert.equal(clampDimension(999), SIZE_MAX);
  assert.equal(clampDimension(Number.NaN), DEFAULT_WIDTH);
  assert.equal(clampDimension(Number.POSITIVE_INFINITY), DEFAULT_WIDTH);
  assert.equal(clampDimension(42.6), 43);

  assert.equal(clampOffset(-5), 0);
  assert.equal(clampOffset(500), SIZE_MAX);
  assert.equal(clampOffset(Number.NaN), 0);
  assert.equal(clampOffset(19.4), 19);

  assert.deepEqual(validateDimension(SIZE_MIN - 0.1), { ok: false, error: 'invalid_dimension' });
  assert.deepEqual(validateDimension(SIZE_MAX + 0.1), { ok: false, error: 'invalid_dimension' });
  assert.deepEqual(validateDimension(Number.NaN), { ok: false, error: 'invalid_dimension' });
  assert.deepEqual(validateDimension(24), { ok: true, value: 24 });

  assert.deepEqual(validateOffset(-1), { ok: false, error: 'invalid_offset' });
  assert.deepEqual(validateOffset(SIZE_MAX + 1), { ok: false, error: 'invalid_offset' });
  assert.deepEqual(validateOffset(0), { ok: true, value: 0 });

  assert.deepEqual(validateSelector('.my-arrow'), { ok: true, value: '.my-arrow' });
  assert.deepEqual(validateSelector(''), { ok: false, error: 'invalid_selector' });
  assert.deepEqual(validateSelector('123bad'), { ok: false, error: 'invalid_selector' });

  const badHexRes = generateTriangle({ ...createDefaultInput(), color: 'blue' });
  assert.deepEqual(badHexRes, { ok: false, error: 'invalid_hex' });

  const badSizeRes = generateTriangle({ ...createDefaultInput(), width: 2 });
  assert.deepEqual(badSizeRes, { ok: false, error: 'invalid_dimension' });

  const badSelectorRes = generateTriangle({ ...createDefaultInput(), selector: '999!' });
  assert.deepEqual(badSelectorRes, { ok: false, error: 'invalid_selector' });
});

test('tooltip mode adds ::after to every selector of a list', () => {
  const res = generateTriangle({
    ...createDefaultInput(),
    tooltip: true,
    selector: '.tip, .hint[data-x="a,b"]',
  });
  if (!res.ok) assert.fail(res.error);
  assert.ok(res.value.css.includes('\n.tip::after, .hint[data-x="a,b"]::after {\n'));
  assert.deepEqual(splitSelectorList('.a'), ['.a']);
});

test('a selector list with an empty entry is rejected', () => {
  for (const bad of ['.a,', '.a,,.b', '.a, ']) {
    assert.deepEqual(validateSelector(bad), { ok: false, error: 'invalid_selector' }, bad);
  }
  assert.deepEqual(validateSelector('.a, .b'), { ok: true, value: '.a, .b' });
});

test('a selector that would break the generated rule is rejected', () => {
  for (const bad of ['.a[', '.a]', '.a[data-x="y"', '.a"', ".a[x='y]", '.a >', '.a., .b', '.a:']) {
    assert.deepEqual(validateSelector(bad), { ok: false, error: 'invalid_selector' }, bad);
  }
  for (const good of ['.a[data-x="]"]', ".a[x='[']", '.a > .b', '#a:hover', '.a-']) {
    assert.deepEqual(validateSelector(good), { ok: true, value: good }, good);
  }
});

test('preview accessible name carries the direction and box size', () => {
  assert.equal(previewName('Live preview', 'Top', 40, 24), 'Live preview: Top, 40 × 24 px');
  assert.equal(previewName('Aperçu', 'Droite', 34.6, 40), 'Aperçu: Droite, 34.6 × 40 px');
});
