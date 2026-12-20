import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CUBE_PRESETS,
  FACE_IDS,
  TRUE_ISOMETRIC_X,
  TRUE_ISOMETRIC_Y,
  applyPreset,
  buildCubeTransformCss,
  buildDownloadHtmlDocument,
  clamp,
  computeBoxMetrics,
  computeFaceGeometries,
  computeFaceLightFactor,
  computeRotationMatrix,
  computeTransformMatrix,
  createDefaultState,
  formatMatrix3d,
  formatOutput,
  generateCssCode,
  generateHtmlCode,
  generateMatrixCode,
  hexToRgb,
  hexToRgba,
  identityMat4,
  isValidHexColor,
  makePerspectiveMat4,
  matrixToRows,
  multiplyMat4,
  rgbToHex,
  roundTo,
  shadeHex,
  transformVec3ByMat4,
  utf8ByteLength,
  validateCubeState,
  wrapAngle,
  type CubeState,
  type FaceId,
} from '../src/apps/css-3d-cube-playground/cube3d.ts';

function assertClose(actual: number, expected: number, tolerance = 1e-4, msg?: string): void {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${msg ? msg + ': ' : ''}expected ${actual} to be within ${tolerance} of ${expected}`,
  );
}

test('default True Isometric preset matches verified worked example', () => {
  const state = createDefaultState();
  const valid = validateCubeState(state);
  if (!valid.ok) assert.fail(valid.error);

  assert.equal(state.presetId, 'true-isometric');
  assert.equal(state.width, 140);
  assert.equal(state.height, 140);
  assert.equal(state.depth, 140);
  assert.equal(state.projection, 'orthographic');
  assert.equal(state.rotateX, TRUE_ISOMETRIC_X);
  assert.equal(state.rotateY, TRUE_ISOMETRIC_Y);
  assert.equal(state.rotateZ, 0);

  assert.equal(buildCubeTransformCss(state), 'rotateX(-35.264deg) rotateY(45deg) rotateZ(0deg)');

  const metrics = computeBoxMetrics(state);
  assert.equal(metrics.volumePx3, 2744000);
  assert.equal(metrics.surfaceAreaPx2, 117600);
  assert.equal(metrics.diagonalPx, 242.5);

  const faces = computeFaceGeometries(state);
  assert.equal(faces.length, 6);
  for (const face of faces) {
    assert.equal(face.translateZ, 70);
    assert.equal(face.offsetX, 0);
    assert.equal(face.offsetY, 0);
  }

  const mat = computeTransformMatrix(state);
  assert.equal(
    formatMatrix3d(mat, 6),
    'matrix3d(0.707107, -0.408244, -0.577353, 0, 0, 0.816501, -0.577345, 0, 0.707107, 0.408244, 0.577353, 0, 0, 0, 0, 1)',
  );

  // Body diagonal (1, 1, -1) aligns straight along view -Z axis
  const diag = transformVec3ByMat4(mat, [1, 1, -1]);
  assertClose(diag[0], 0, 1e-4, 'diag.x');
  assertClose(diag[1], 0, 1e-4, 'diag.y');
  assertClose(diag[2], -Math.sqrt(3), 1e-4, 'diag.z');

  const css = generateCssCode(state, { includeKeyframes: false });
  assert.equal(utf8ByteLength(css), 1275);
});

test('all 8 presets are valid and inside strict bounds', () => {
  assert.equal(CUBE_PRESETS.length, 8);
  const ids: string[] = [];
  for (const preset of CUBE_PRESETS) {
    ids.push(preset.id);
    const applied = applyPreset(preset.id);
    const res = validateCubeState(applied);
    if (!res.ok) assert.fail(`${preset.id} failed validation: ${res.error}`);
    assert.equal(applied.presetId, preset.id);
  }
  assert.equal(new Set(ids).size, 8);
});

test('rectangular box face geometries compute exact dimensions, offsets, and explode offset', () => {
  const state: CubeState = {
    ...createDefaultState(),
    width: 200,
    height: 120,
    depth: 100,
    explode: 24,
  };
  const faces = computeFaceGeometries(state);
  const byId = new Map<FaceId, (typeof faces)[number]>();
  for (const face of faces) {
    byId.set(face.id, face);
  }

  const front = byId.get('front');
  const back = byId.get('back');
  const right = byId.get('right');
  const left = byId.get('left');
  const top = byId.get('top');
  const bottom = byId.get('bottom');
  assert.ok(front && back && right && left && top && bottom);

  assert.equal(front.width, 200);
  assert.equal(front.height, 120);
  assert.equal(front.translateZ, 74); // 100/2 + 24

  assert.equal(back.translateZ, 74);
  assert.equal(back.transform, 'rotateY(180deg) translateZ(74px)');

  assert.equal(right.width, 100);
  assert.equal(right.height, 120);
  assert.equal(right.offsetX, 50); // (200 - 100)/2
  assert.equal(right.translateZ, 124); // 200/2 + 24

  assert.equal(left.offsetX, 50);
  assert.equal(left.transform, 'rotateY(-90deg) translateZ(124px)');

  assert.equal(top.width, 200);
  assert.equal(top.height, 100);
  assert.equal(top.offsetY, 10); // (120 - 100)/2
  assert.equal(top.translateZ, 84); // 120/2 + 24

  assert.equal(bottom.offsetY, 10);
  assert.equal(bottom.transform, 'rotateX(-90deg) translateZ(84px)');
});

test('perspective matrix3d puts -1/d in m43 row-major and preserves identity at 0deg', () => {
  const identity = identityMat4();
  const rotZero = computeRotationMatrix(0, 0, 0);
  for (let i = 0; i < 16; i += 1) {
    assertClose(rotZero[i], identity[i], 1e-9);
  }

  const state: CubeState = {
    ...createDefaultState(),
    projection: 'perspective',
    perspective: 800,
    rotateX: 0,
    rotateY: 0,
    rotateZ: 0,
  };
  const mat = computeTransformMatrix(state);
  assertClose(mat[11], -1 / 800, 1e-9, 'm43 perspective factor');

  const pOnly = makePerspectiveMat4(500);
  const rotated = computeRotationMatrix(20, -35, 10);
  const combined = multiplyMat4(pOnly, rotated);
  const rows = matrixToRows(combined);
  assert.equal(rows.length, 4);
  assertClose(rows[3][0], combined[3], 1e-9);
  assertClose(rows[3][1], combined[7], 1e-9);
  assertClose(rows[3][2], combined[11], 1e-9);
  assertClose(rows[3][3], combined[15], 1e-9);
});

test('directional lighting factors respond to face orientation and respect toggle', () => {
  const rot = computeRotationMatrix(TRUE_ISOMETRIC_X, TRUE_ISOMETRIC_Y, 0);
  assert.equal(computeFaceLightFactor('top', rot, false), 1);

  const topLit = computeFaceLightFactor('top', rot, true);
  const bottomLit = computeFaceLightFactor('bottom', rot, true);
  assert.ok(topLit > bottomLit, 'top face should be brighter than bottom face under upper key light');
  assert.ok(topLit >= 0.64 && topLit <= 1.18);
  assert.ok(bottomLit >= 0.64 && bottomLit <= 1.18);
});

test('CSS, HTML, matrix3d, and download generators output expected markup', () => {
  const state: CubeState = {
    ...applyPreset('exploded-wireframe'),
    autoSpin: true,
    spinDuration: 6,
  };
  const css = generateCssCode(state);
  assert.ok(css.includes('perspective: 950px;'));
  assert.ok(css.includes('animation: cube-spin 6s linear infinite;'));
  assert.ok(css.includes('@keyframes cube-spin'));
  assert.ok(css.includes('backface-visibility: visible;'));
  assert.ok(css.includes('border: 2px solid #22d3ee;'));

  const solid = applyPreset('packaging-box');
  const solidCss = generateCssCode(solid, { includeKeyframes: false, includeHeader: 'Header Note' });
  assert.ok(solidCss.startsWith('/* Header Note */'));
  assert.ok(solidCss.includes('backface-visibility: hidden;'));
  assert.ok(!solidCss.includes('@keyframes cube-spin'));

  const htmlLabeled = generateHtmlCode(solid);
  for (const id of FACE_IDS) {
    assert.ok(htmlLabeled.includes(`cube__face--${id}`));
  }
  assert.ok(htmlLabeled.includes('Front'));

  const htmlUnlabeled = generateHtmlCode({ ...solid, showLabels: false });
  assert.ok(htmlUnlabeled.includes('<div class="cube__face cube__face--front"></div>'));

  const matrixOut = generateMatrixCode(solid);
  assert.ok(matrixOut.includes('transform: matrix3d('));

  assert.equal(formatOutput(solid, 'css', { includeKeyframes: false }), generateCssCode(solid, { includeKeyframes: false }));
  assert.equal(formatOutput(solid, 'html'), generateHtmlCode(solid));
  assert.equal(formatOutput(solid, 'matrix'), generateMatrixCode(solid));

  const doc = buildDownloadHtmlDocument(solid, 'Test <Cube> "3D" & Box');
  assert.ok(doc.includes('<!doctype html>'));
  assert.ok(doc.includes('<title>Test Cube 3D  Box</title>'));
  assert.ok(doc.includes('<div class="scene">'));
});

test('color and angle utility helpers work cleanly', () => {
  assert.equal(isValidHexColor('#3b82f6'), true);
  assert.equal(isValidHexColor('#FFF'), false);
  assert.equal(isValidHexColor('blue'), false);
  assert.deepEqual(hexToRgb('#3b82f6'), [59, 130, 246]);
  assert.equal(rgbToHex(59, 130, 246), '#3b82f6');
  assert.equal(hexToRgba('#3b82f6', 0.5), 'rgba(59, 130, 246, 0.5)');
  assert.notEqual(shadeHex('#3b82f6', 0.8), '#3b82f6');
  assert.notEqual(shadeHex('#3b82f6', 1.2), '#3b82f6');

  assert.equal(clamp(300, 80, 260), 260);
  assert.equal(clamp(10, 80, 260), 80);
  assert.equal(clamp(Number.NaN, 80, 260), 80);
  assert.equal(wrapAngle(190), -170);
  assert.equal(wrapAngle(-190), 170);
  assert.equal(roundTo(-0, 2), 0);
});

test('validateCubeState rejects every invalid boundary condition', () => {
  const base = createDefaultState();

  const cases: { patch: Partial<CubeState>; expected: string }[] = [
    { patch: { width: Number.NaN }, expected: 'INVALID_NUMBER' },
    { patch: { width: 79 }, expected: 'DIM_OUT_OF_RANGE' },
    { patch: { height: 261 }, expected: 'DIM_OUT_OF_RANGE' },
    { patch: { depth: 40 }, expected: 'DIM_OUT_OF_RANGE' },
    { patch: { perspective: 249 }, expected: 'PERSPECTIVE_OUT_OF_RANGE' },
    { patch: { perspective: 2001 }, expected: 'PERSPECTIVE_OUT_OF_RANGE' },
    { patch: { rotateX: 181 }, expected: 'ROTATION_OUT_OF_RANGE' },
    { patch: { rotateY: -181 }, expected: 'ROTATION_OUT_OF_RANGE' },
    { patch: { rotateZ: 270 }, expected: 'ROTATION_OUT_OF_RANGE' },
    { patch: { explode: -1 }, expected: 'EXPLODE_OUT_OF_RANGE' },
    { patch: { explode: 81 }, expected: 'EXPLODE_OUT_OF_RANGE' },
    { patch: { opacity: 0.19 }, expected: 'OPACITY_OUT_OF_RANGE' },
    { patch: { opacity: 1.01 }, expected: 'OPACITY_OUT_OF_RANGE' },
    { patch: { spinDuration: 1 }, expected: 'INVALID_DURATION' },
    { patch: { spinDuration: 25 }, expected: 'INVALID_DURATION' },
    { patch: { colors: { ...base.colors, front: 'not-a-hex' } }, expected: 'INVALID_COLOR' },
  ];

  for (const tc of cases) {
    const res = validateCubeState({ ...base, ...tc.patch });
    assert.equal(res.ok, false, `expected ${tc.expected}`);
    if (!res.ok) {
      assert.equal(res.error, tc.expected);
    }
  }
});
