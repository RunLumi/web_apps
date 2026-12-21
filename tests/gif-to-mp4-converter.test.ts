import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEMO_GIF_DELAY_CS,
  DEMO_GIF_FRAME_COUNT,
  DEMO_GIF_HEIGHT,
  DEMO_GIF_WIDTH,
  buildDemoAnimatedGif,
  buildFfmpegMp4Command,
  buildFfmpegWebmCommand,
  buildOutputFileName,
  computeConvertedDurationMs,
  computeEvenDimensions,
  decodeAnimatedGif,
  deinterlaceIndices,
  encodeGif89a,
  estimateVideoBytes,
  formatDurationMs,
  interlaceIndices,
  lzwDecode,
  lzwEncode,
  pickVideoMimeType,
  recommendVideoMimeTypes,
} from '../src/apps/gif-to-mp4-converter/gifDecoder.ts';

function solidColorTable(colors: [number, number, number][]): Uint8Array {
  const table = new Uint8Array(colors.length * 3);
  for (let i = 0; i < colors.length; i++) {
    table[i * 3] = colors[i][0];
    table[i * 3 + 1] = colors[i][1];
    table[i * 3 + 2] = colors[i][2];
  }
  return table;
}

function rgbaAt(rgba: Uint8ClampedArray, width: number, x: number, y: number): number[] {
  const i = (y * width + x) * 4;
  return [rgba[i], rgba[i + 1], rgba[i + 2], rgba[i + 3]];
}

test('LZW round-trip handles KwKwK, variable widths (3..12 bits), and 4096 clear-code reset', () => {
  // KwKwK pattern: AAA and ABABABAB
  const kwk = new Uint8Array([0, 0, 0, 0, 0, 1, 0, 1, 0, 1, 0, 1, 2, 2, 2, 2]);
  const encKwk = lzwEncode(kwk, 2);
  const decKwk = lzwDecode(encKwk, 2, kwk.length);
  assert.ok(decKwk);
  assert.deepEqual(Array.from(decKwk), Array.from(kwk));

  // Large pseudo-random stream (minCodeSize = 8) forcing dictionary > 4096 & clear resets
  const n = 20_000;
  const src = new Uint8Array(n);
  let seed = 1337;
  for (let i = 0; i < n; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    src[i] = (seed >>> 16) & 0xff;
  }
  const encoded = lzwEncode(src, 8);
  const decoded = lzwDecode(encoded, 8, n);
  assert.ok(decoded);
  assert.deepEqual(Array.from(decoded), Array.from(src));
});

test('interlaceIndices and deinterlaceIndices round-trip cleanly', () => {
  const w = 11;
  const h = 19;
  const linear = new Uint8Array(w * h);
  for (let i = 0; i < linear.length; i++) linear[i] = i % 256;
  const interlaced = interlaceIndices(linear, w, h);
  assert.notDeepEqual(Array.from(interlaced), Array.from(linear));
  const restored = deinterlaceIndices(interlaced, w, h);
  assert.deepEqual(Array.from(restored), Array.from(linear));
});

test('decodeAnimatedGif handles built-in demo GIF89a round-trip accurately', () => {
  const gifBytes = buildDemoAnimatedGif();
  assert.ok(gifBytes.byteLength > 2000);

  const result = decodeAnimatedGif(gifBytes);
  assert.equal(result.ok, true);
  if (!result.ok) return;

  const gif = result.value;
  assert.equal(gif.version, 'GIF89a');
  assert.equal(gif.width, DEMO_GIF_WIDTH);
  assert.equal(gif.height, DEMO_GIF_HEIGHT);
  assert.equal(gif.frames.length, DEMO_GIF_FRAME_COUNT);
  assert.equal(gif.loopCount, 0);
  assert.equal(gif.hasGlobalColorTable, true);
  assert.equal(gif.globalColorCount, 32);
  assert.equal(gif.hasTransparency, true);
  assert.equal(gif.totalDurationMs, DEMO_GIF_FRAME_COUNT * DEMO_GIF_DELAY_CS * 10);
  assert.equal(gif.minDelayMs, DEMO_GIF_DELAY_CS * 10);
  assert.equal(gif.maxDelayMs, DEMO_GIF_DELAY_CS * 10);
  assert.equal(Math.round(gif.avgFps * 10) / 10, 12.5);
  assert.equal(gif.disposalCounts.keep, DEMO_GIF_FRAME_COUNT);

  // Corner pixel (0,0) is outside rounded radius so must be transparent
  assert.deepEqual(rgbaAt(gif.frames[0].rgba, gif.width, 0, 0), [0, 0, 0, 0]);
  // Interior pixel near center top-left must be opaque
  assert.equal(rgbaAt(gif.frames[0].rgba, gif.width, 120, 20)[3], 255);
  // Frame 0 and Frame 4 must differ due to animation motion
  let diffPixels = 0;
  for (let i = 0; i < gif.frames[0].rgba.length; i += 4) {
    if (
      gif.frames[0].rgba[i] !== gif.frames[4].rgba[i] ||
      gif.frames[0].rgba[i + 1] !== gif.frames[4].rgba[i + 1] ||
      gif.frames[0].rgba[i + 2] !== gif.frames[4].rgba[i + 2]
    ) {
      diffPixels += 1;
    }
  }
  assert.ok(diffPixels > 100);
});

test('decodeAnimatedGif composites disposal methods 1 (keep), 2 (restore bg), and 3 (restore previous)', () => {
  const gct = solidColorTable([
    [0, 0, 0], // 0: transparent
    [255, 0, 0], // 1: red
    [0, 255, 0], // 2: green
    [0, 0, 255], // 3: blue
  ]);

  const encoded = encodeGif89a({
    width: 4,
    height: 4,
    globalColorTable: gct,
    loopCount: 3,
    frames: [
      // Frame 0: disposal 1 (keep), paint red at (0,0)-(1,1)
      {
        left: 0,
        top: 0,
        width: 2,
        height: 2,
        indices: new Uint8Array([1, 1, 1, 1]),
        delayCs: 10,
        disposal: 1,
        transparentIndex: 0,
      },
      // Frame 1: disposal 2 (restore bg), paint green at (2,0)-(3,1)
      {
        left: 2,
        top: 0,
        width: 2,
        height: 2,
        indices: new Uint8Array([2, 2, 2, 2]),
        delayCs: 20,
        disposal: 2,
        transparentIndex: 0,
      },
      // Frame 2: disposal 3 (restore previous), paint blue at (0,2)-(1,3)
      {
        left: 0,
        top: 2,
        width: 2,
        height: 2,
        indices: new Uint8Array([3, 3, 3, 3]),
        delayCs: 15,
        disposal: 3,
        transparentIndex: 0,
      },
      // Frame 3: disposal 1 (keep), transparent pixel at (0,0) only
      {
        left: 0,
        top: 0,
        width: 1,
        height: 1,
        indices: new Uint8Array([0]),
        delayCs: 5,
        disposal: 1,
        transparentIndex: 0,
      },
    ],
  });

  const res = decodeAnimatedGif(encoded);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const gif = res.value;
  assert.equal(gif.loopCount, 3);
  assert.equal(gif.totalDurationMs, 500);
  assert.equal(gif.minDelayMs, 50);
  assert.equal(gif.maxDelayMs, 200);
  assert.deepEqual(gif.disposalCounts, {
    keep: 2,
    restoreBackground: 1,
    restorePrevious: 1,
  });

  // Frame 0: red at (0,0), transparent at (2,0)
  assert.deepEqual(rgbaAt(gif.frames[0].rgba, 4, 0, 0), [255, 0, 0, 255]);
  assert.deepEqual(rgbaAt(gif.frames[0].rgba, 4, 2, 0), [0, 0, 0, 0]);

  // Frame 1: red kept at (0,0), green drawn at (2,0)
  assert.deepEqual(rgbaAt(gif.frames[1].rgba, 4, 0, 0), [255, 0, 0, 255]);
  assert.deepEqual(rgbaAt(gif.frames[1].rgba, 4, 2, 0), [0, 255, 0, 255]);

  // Frame 2: red still at (0,0), green CLEARED by disposal=2 at (2,0), blue at (0,2)
  assert.deepEqual(rgbaAt(gif.frames[2].rgba, 4, 0, 0), [255, 0, 0, 255]);
  assert.deepEqual(rgbaAt(gif.frames[2].rgba, 4, 2, 0), [0, 0, 0, 0]);
  assert.deepEqual(rgbaAt(gif.frames[2].rgba, 4, 0, 2), [0, 0, 255, 255]);

  // Frame 3: blue REVERTED by disposal=3 at (0,2), red preserved through transparency at (0,0)
  assert.deepEqual(rgbaAt(gif.frames[3].rgba, 4, 0, 0), [255, 0, 0, 255]);
  assert.deepEqual(rgbaAt(gif.frames[3].rgba, 4, 0, 2), [0, 0, 0, 0]);
});

test('decodeAnimatedGif decodes interlaced frame & local color table accurately', () => {
  const gct = solidColorTable([
    [10, 10, 10],
    [200, 200, 200],
  ]);
  const lct = solidColorTable([
    [255, 100, 0], // 0: orange
    [0, 180, 255], // 1: cyan
    [255, 0, 180], // 2: magenta
    [120, 255, 0], // 3: lime
  ]);

  const w = 4;
  const h = 12;
  const indices = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      indices[y * w + x] = y % 4;
    }
  }

  const encoded = encodeGif89a({
    width: w,
    height: h,
    globalColorTable: gct,
    frames: [
      {
        left: 0,
        top: 0,
        width: w,
        height: h,
        indices,
        delayCs: 10,
        interlaced: true,
        localColorTable: lct,
      },
    ],
  });

  const res = decodeAnimatedGif(encoded);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const frame = res.value.frames[0];
  assert.equal(frame.interlaced, true);
  assert.equal(frame.hasLocalColorTable, true);
  assert.equal(res.value.interlacedFrameCount, 1);

  for (let y = 0; y < h; y++) {
    const ci = y % 4;
    assert.deepEqual(rgbaAt(frame.rgba, w, 1, y), [lct[ci * 3], lct[ci * 3 + 1], lct[ci * 3 + 2], 255]);
  }
});

test('decodeAnimatedGif rejects invalid, empty, and truncated inputs cleanly', () => {
  assert.deepEqual(decodeAnimatedGif(new Uint8Array(0)), { ok: false, error: 'emptyFile' });
  assert.deepEqual(decodeAnimatedGif(new Uint8Array([1, 2, 3, 4])), { ok: false, error: 'invalidHeader' });
  assert.deepEqual(
    decodeAnimatedGif(new TextEncoder().encode('PNG89a01234567890')),
    { ok: false, error: 'invalidHeader' },
  );
  // Valid header claiming GCT but truncated before table completes
  const truncated = new Uint8Array([
    0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x02, 0x00, 0x02, 0x00, 0x80, 0x00, 0x00, 0xff,
  ]);
  assert.deepEqual(decodeAnimatedGif(truncated), { ok: false, error: 'truncatedData' });
  // Valid header + GCT + immediate trailer with zero frames
  const noFrames = new Uint8Array([
    0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00, 0x01, 0x00, 0x80, 0x00, 0x00,
    0x00, 0x00, 0x00, 0xff, 0xff, 0xff, 0x3b,
  ]);
  assert.deepEqual(decodeAnimatedGif(noFrames), { ok: false, error: 'noFrames' });
});

test('computeEvenDimensions enforces positive even H.264 dimensions', () => {
  assert.deepEqual(computeEvenDimensions(241, 139, 1), { width: 242, height: 140 });
  assert.deepEqual(computeEvenDimensions(240, 140, 1.5), { width: 360, height: 210 });
  assert.deepEqual(computeEvenDimensions(3, 1, 0.5), { width: 2, height: 2 });
  assert.deepEqual(computeEvenDimensions(500, 333, 0.75), { width: 376, height: 250 });
});

test('computeConvertedDurationMs scales cleanly by loopRepeat and speed', () => {
  assert.equal(computeConvertedDurationMs(1280, 1, 1), 1280);
  assert.equal(computeConvertedDurationMs(1280, 3, 1), 3840);
  assert.equal(computeConvertedDurationMs(1280, 3, 2), 1920);
  assert.equal(computeConvertedDurationMs(1280, 2, 0.5), 5120);
});

test('recommendVideoMimeTypes and pickVideoMimeType honor preference and browser support', () => {
  const onlyWebm = (m: string) => m.startsWith('video/webm;codecs=vp9');
  const picked = pickVideoMimeType(onlyWebm, 'auto');
  assert.equal(picked?.container, 'webm');
  assert.equal(picked?.mimeType, 'video/webm;codecs=vp9');

  const bothSupported = (m: string) => m === 'video/mp4;codecs=avc1' || m === 'video/webm;codecs=vp9';
  assert.equal(pickVideoMimeType(bothSupported, 'auto')?.container, 'mp4');
  assert.equal(pickVideoMimeType(bothSupported, 'webm')?.container, 'webm');
  assert.equal(recommendVideoMimeTypes(() => false, 'auto').filter((c) => c.supported).length, 0);
});

test('estimateVideoBytes reports typical 70%–92% savings vs GIF', () => {
  const est = estimateVideoBytes({
    gifBytes: 1_000_000,
    width: 480,
    height: 270,
    durationMs: 3000,
    avgFps: 15,
    loopRepeat: 2,
    speed: 1,
    bitrateMbps: 2,
  });
  assert.equal(est.gifBytes, 1_000_000);
  assert.ok(est.mp4EstimatedBytes < est.gifBytes * 0.35);
  assert.ok(est.webmVp9EstimatedBytes < est.mp4EstimatedBytes);
  assert.ok(est.webmVp8EstimatedBytes > est.mp4EstimatedBytes);
  assert.ok(est.mp4SavingsFraction >= 0.66 && est.mp4SavingsFraction <= 0.92);
  assert.equal(est.targetBitrateBytes, 1_500_000);
});

test('FFmpeg commands and output filenames format cleanly and safely', () => {
  assert.equal(buildOutputFileName('my cool clip.gif', 'mp4'), 'my-cool-clip.mp4');
  assert.equal(buildOutputFileName('banner.gif', 'webm'), 'banner.webm');

  const mp4 = buildFfmpegMp4Command('demo-prism-wave.gif', {
    scale: 1,
    speed: 1,
    loopRepeat: 3,
    bitrateMbps: 2,
    matteColor: '#0f172a',
  });
  assert.match(mp4, /-stream_loop 2/);
  assert.match(mp4, /-movflags faststart/);
  assert.match(mp4, /-pix_fmt yuv420p/);
  assert.match(mp4, /scale=trunc\(iw\/2\)\*2:trunc\(ih\/2\)\*2/);

  const webm = buildFfmpegWebmCommand('demo-prism-wave.gif', {
    scale: 1.5,
    speed: 2,
    loopRepeat: 1,
    bitrateMbps: 4,
  });
  assert.match(webm, /-c:v libvpx-vp9/);
  assert.match(webm, /-b:v 4000k/);
  assert.match(webm, /setpts=0\.500\*PTS/);
  assert.match(webm, /scale=trunc\(iw\*1\.5\/2\)\*2:trunc\(ih\*1\.5\/2\)\*2/);

  assert.equal(formatDurationMs(1280), '1.28 s');
  assert.equal(formatDurationMs(75_500), '1:15.50');
});
