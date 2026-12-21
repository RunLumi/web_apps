export type ContainerFormat = 'mp4' | 'mov' | 'm4v' | 'webm' | 'mkv' | 'avi' | 'unknown';

export type TrackKind = 'video' | 'audio' | 'subtitle' | 'other';

export type SampleSizeMethod = 'stsz' | 'estimated' | 'none';

export type InspectionErrorCode =
  | 'emptyFile'
  | 'invalidContainer'
  | 'truncatedBox'
  | 'fileTooLarge'
  | 'parseError';

export type TrackInfo = {
  id: number;
  kind: TrackKind;
  handlerType: string;
  handlerName: string;
  codec: string;
  codecLabel: string;
  durationSeconds: number;
  width: number;
  height: number;
  sampleRateHz: number;
  channelCount: number;
  sampleCount: number;
  exactSampleBytes: number | null;
  estimatedBytes: number;
  estimatedBitrateKbps: number;
  sharePercent: number;
};

export type BoxSummary = {
  type: string;
  offset: number;
  size: number;
  isExtended: boolean;
  childCount: number;
};

export type MediaInspection = {
  fileName: string;
  format: ContainerFormat;
  isIsoBmff: boolean;
  majorBrand: string;
  compatibleBrands: string[];
  fileSizeBytes: number;
  durationSeconds: number;
  width: number;
  height: number;
  hasVideo: boolean;
  hasAudio: boolean;
  totalBoxes: number;
  moovOffset: number;
  mdatOffset: number;
  mdatBytes: number;
  overheadBytes: number;
  tracks: TrackInfo[];
  videoBytes: number;
  audioBytes: number;
  subtitleBytes: number;
  otherBytes: number;
  estimatedMutedBytes: number;
  audioSavingsPercent: number;
  totalBitrateKbps: number;
  topBoxes: BoxSummary[];
  sampleSizeMethod: SampleSizeMethod;
  isDemo: boolean;
};

export type InspectionResult =
  | { ok: true; value: MediaInspection }
  | { ok: false; error: InspectionErrorCode };

export type OutputPreference = 'auto' | 'mp4' | 'webm';

export type FfmpegCommandOptions = {
  fastStart?: boolean;
  stripMetadata?: boolean;
  stripSubtitles?: boolean;
};

export type SupportedOutputFormat = {
  mimeType: string;
  ext: 'mp4' | 'webm';
};

export type TopBoxRange = {
  type: string;
  offset: number;
  size: number;
  headerSize: number;
  isExtended: boolean;
};

export const MAX_INSPECT_BUFFER_BYTES = 256 * 1024 * 1024;
export const DEMO_FILE_NAME = 'demo-street-scene-720p.mp4';
export const DEMO_DURATION_SECONDS = 12;
export const DEMO_VIDEO_WIDTH = 1280;
export const DEMO_VIDEO_HEIGHT = 720;
export const DEMO_VIDEO_BYTES = 5_400_000;
export const DEMO_AUDIO_BYTES = 288_000;
export const DEMO_SUBTITLE_BYTES = 2_400;
export const DEMO_OVERHEAD_BYTES = 19_600;
export const DEMO_FILE_SIZE_BYTES =
  DEMO_VIDEO_BYTES + DEMO_AUDIO_BYTES + DEMO_SUBTITLE_BYTES + DEMO_OVERHEAD_BYTES;

const CONTAINER_BOX_TYPES: ReadonlySet<string> = new Set([
  'moov',
  'trak',
  'mdia',
  'minf',
  'stbl',
  'edts',
  'udta',
]);

const KNOWN_TOP_LEVEL_TYPES: ReadonlySet<string> = new Set([
  'ftyp',
  'moov',
  'mdat',
  'free',
  'skip',
  'wide',
  'uuid',
  'meta',
  'moof',
  'mfra',
  'pdin',
  'styp',
  'sidx',
  'prft',
  'emsg',
]);

const CODEC_LABELS: Readonly<Record<string, string>> = {
  avc1: 'H.264 / AVC',
  avc3: 'H.264 / AVC',
  hvc1: 'H.265 / HEVC',
  hev1: 'H.265 / HEVC',
  vp08: 'VP8',
  vp09: 'VP9',
  av01: 'AV1',
  mp4v: 'MPEG-4 Part 2',
  prores: 'Apple ProRes',
  apch: 'Apple ProRes 422 HQ',
  apcn: 'Apple ProRes 422',
  apcs: 'Apple ProRes 422 LT',
  apco: 'Apple ProRes 422 Proxy',
  ap4h: 'Apple ProRes 4444',
  dvh1: 'Dolby Vision (HEVC)',
  dvhe: 'Dolby Vision (HEVC)',
  mp4a: 'AAC Audio',
  'ac-3': 'Dolby Digital (AC-3)',
  'ec-3': 'Dolby Digital+ (E-AC-3)',
  Opus: 'Opus Audio',
  fLaC: 'FLAC Lossless',
  alac: 'Apple Lossless (ALAC)',
  sowt: 'PCM Uncompressed (LE)',
  twos: 'PCM Uncompressed (BE)',
  lpcm: 'Linear PCM',
  samr: 'AMR Narrowband',
  sawb: 'AMR Wideband',
  tx3g: 'Timed Text (3GPP)',
  wvtt: 'WebVTT',
  c608: 'CEA-608 Captions',
  c708: 'CEA-708 Captions',
  stpp: 'TTML Subtitles',
};

export const MIME_CANDIDATES: readonly SupportedOutputFormat[] = [
  { mimeType: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4' },
  { mimeType: 'video/mp4', ext: 'mp4' },
  { mimeType: 'video/webm;codecs=vp9', ext: 'webm' },
  { mimeType: 'video/webm;codecs=vp8', ext: 'webm' },
  { mimeType: 'video/webm', ext: 'webm' },
];

export const BITRATE_PRESETS = [
  { id: 'standard', bps: 2_500_000, mbps: 2.5 },
  { id: 'high', bps: 5_000_000, mbps: 5 },
  { id: 'ultra', bps: 10_000_000, mbps: 10 },
] as const;

export const FPS_PRESETS = [24, 30, 60] as const;

function readFourCC(bytes: Uint8Array, offset: number): string {
  if (offset < 0 || offset + 4 > bytes.byteLength) return '';
  let out = '';
  for (let i = 0; i < 4; i++) {
    const code = bytes[offset + i];
    out += code >= 32 && code <= 126 ? String.fromCharCode(code) : '?';
  }
  return out;
}

function readUint64(view: DataView, offset: number): number {
  const high = view.getUint32(offset, false);
  const low = view.getUint32(offset + 4, false);
  return high * 4294967296 + low;
}

function readAsciiString(bytes: Uint8Array, start: number, maxLen: number): string {
  const end = Math.min(bytes.byteLength, start + maxLen);
  let out = '';
  for (let i = start; i < end; i++) {
    const code = bytes[i];
    if (code === 0) break;
    if (code >= 32 && code <= 126) {
      out += String.fromCharCode(code);
    }
  }
  return out.trim();
}

export function getCodecLabel(codec: string): string {
  const key = codec.trim();
  if (!key) return 'Unknown';
  return CODEC_LABELS[key] ?? key;
}

function detectFormatFromBrand(brand: string, compatible: readonly string[]): ContainerFormat {
  const all = [brand, ...compatible];
  if (brand === 'qt  ' || (all.includes('qt  ') && !all.includes('isom') && !all.includes('mp42'))) {
    return 'mov';
  }
  if (brand === 'M4V ' || brand === 'm4v ') {
    return 'm4v';
  }
  if (
    brand === 'isom' ||
    brand === 'iso2' ||
    brand === 'mp41' ||
    brand === 'mp42' ||
    brand === 'avc1' ||
    brand === 'mp4v' ||
    brand === 'dash' ||
    brand === 'f4v ' ||
    brand.startsWith('3gp') ||
    brand.startsWith('M4A')
  ) {
    return 'mp4';
  }
  return 'mp4';
}

function handlerTypeToKind(handlerType: string): TrackKind {
  switch (handlerType) {
    case 'vide':
      return 'video';
    case 'soun':
      return 'audio';
    case 'subt':
    case 'sbtl':
    case 'text':
    case 'clcp':
      return 'subtitle';
    default:
      return 'other';
  }
}

export function readBoxHeader(
  bytes: Uint8Array,
  offset: number,
  totalLength = bytes.byteLength,
): TopBoxRange | null {
  if (offset < 0 || offset + 8 > bytes.byteLength) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const size32 = view.getUint32(offset, false);
  const type = readFourCC(bytes, offset + 4);
  if (size32 === 1) {
    if (offset + 16 > bytes.byteLength) return null;
    const size64 = readUint64(view, offset + 8);
    if (!Number.isFinite(size64) || size64 < 16) return null;
    return { type, offset, size: size64, headerSize: 16, isExtended: true };
  }
  if (size32 === 0) {
    const remaining = totalLength - offset;
    if (remaining < 8) return null;
    return { type, offset, size: remaining, headerSize: 8, isExtended: false };
  }
  if (size32 < 8) return null;
  return { type, offset, size: size32, headerSize: 8, isExtended: false };
}

function parseFtyp(
  bytes: Uint8Array,
  dataStart: number,
  dataEnd: number,
): { majorBrand: string; compatibleBrands: string[] } {
  const majorBrand = dataStart + 4 <= dataEnd ? readFourCC(bytes, dataStart) : '';
  const compatibleBrands: string[] = [];
  for (let pos = dataStart + 8; pos + 4 <= dataEnd; pos += 4) {
    const b = readFourCC(bytes, pos);
    if (b && !compatibleBrands.includes(b)) {
      compatibleBrands.push(b);
    }
  }
  return { majorBrand, compatibleBrands };
}

function parseMvhd(
  bytes: Uint8Array,
  dataStart: number,
  dataEnd: number,
): { timescale: number; durationSeconds: number } {
  if (dataStart + 20 > dataEnd) return { timescale: 0, durationSeconds: 0 };
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const version = bytes[dataStart];
  if (version === 1) {
    if (dataStart + 32 > dataEnd) return { timescale: 0, durationSeconds: 0 };
    const timescale = view.getUint32(dataStart + 20, false);
    const duration = readUint64(view, dataStart + 24);
    return {
      timescale,
      durationSeconds: timescale > 0 ? duration / timescale : 0,
    };
  }
  const timescale = view.getUint32(dataStart + 12, false);
  const duration = view.getUint32(dataStart + 16, false);
  return {
    timescale,
    durationSeconds: timescale > 0 ? duration / timescale : 0,
  };
}

function parseTkhd(
  bytes: Uint8Array,
  dataStart: number,
  dataEnd: number,
): { trackId: number; width: number; height: number } {
  if (dataStart + 84 > dataEnd) return { trackId: 0, width: 0, height: 0 };
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const version = bytes[dataStart];
  const idOffset = version === 1 ? dataStart + 20 : dataStart + 12;
  const widthOffset = version === 1 ? dataStart + 88 : dataStart + 76;
  const heightOffset = widthOffset + 4;
  if (heightOffset + 4 > dataEnd) return { trackId: 0, width: 0, height: 0 };
  const trackId = view.getUint32(idOffset, false);
  const width = view.getUint32(widthOffset, false) / 65536;
  const height = view.getUint32(heightOffset, false) / 65536;
  return {
    trackId,
    width: Math.round(width),
    height: Math.round(height),
  };
}

function parseMdhd(
  bytes: Uint8Array,
  dataStart: number,
  dataEnd: number,
): { timescale: number; durationSeconds: number } {
  if (dataStart + 20 > dataEnd) return { timescale: 0, durationSeconds: 0 };
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const version = bytes[dataStart];
  if (version === 1) {
    if (dataStart + 32 > dataEnd) return { timescale: 0, durationSeconds: 0 };
    const timescale = view.getUint32(dataStart + 20, false);
    const duration = readUint64(view, dataStart + 24);
    return { timescale, durationSeconds: timescale > 0 ? duration / timescale : 0 };
  }
  const timescale = view.getUint32(dataStart + 12, false);
  const duration = view.getUint32(dataStart + 16, false);
  return { timescale, durationSeconds: timescale > 0 ? duration / timescale : 0 };
}

function parseHdlr(
  bytes: Uint8Array,
  dataStart: number,
  dataEnd: number,
): { handlerType: string; handlerName: string } {
  if (dataStart + 12 > dataEnd) return { handlerType: '', handlerName: '' };
  const handlerType = readFourCC(bytes, dataStart + 8);
  let handlerName = '';
  const nameStart = dataStart + 24;
  if (nameStart < dataEnd) {
    const firstByte = bytes[nameStart];
    const remaining = dataEnd - nameStart - 1;
    // QuickTime uses Pascal length-prefixed strings; ISO MP4 uses null-terminated UTF-8
    if (firstByte > 0 && firstByte <= remaining && bytes[nameStart + firstByte] !== 0) {
      handlerName = readAsciiString(bytes, nameStart + 1, firstByte);
    } else if (firstByte > 0 && firstByte === remaining) {
      handlerName = readAsciiString(bytes, nameStart + 1, firstByte);
    } else {
      handlerName = readAsciiString(bytes, nameStart, dataEnd - nameStart);
    }
  }
  return { handlerType, handlerName };
}

function parseStsd(
  bytes: Uint8Array,
  dataStart: number,
  dataEnd: number,
  kind: TrackKind,
): { codec: string; width: number; height: number; channelCount: number; sampleRateHz: number } {
  const empty = { codec: '', width: 0, height: 0, channelCount: 0, sampleRateHz: 0 };
  if (dataStart + 16 > dataEnd) return empty;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const entryCount = view.getUint32(dataStart + 4, false);
  if (entryCount === 0) return empty;

  const entryOffset = dataStart + 8;
  const entrySize = view.getUint32(entryOffset, false);
  const codec = readFourCC(bytes, entryOffset + 4);
  const entryEnd = Math.min(dataEnd, entryOffset + Math.max(entrySize, 8));

  let width = 0;
  let height = 0;
  let channelCount = 0;
  let sampleRateHz = 0;

  if (kind === 'video' && entryOffset + 36 <= entryEnd) {
    width = view.getUint16(entryOffset + 32, false);
    height = view.getUint16(entryOffset + 34, false);
  } else if (kind === 'audio' && entryOffset + 36 <= entryEnd) {
    channelCount = view.getUint16(entryOffset + 24, false);
    sampleRateHz = Math.round(view.getUint32(entryOffset + 32, false) / 65536);
  }

  return { codec, width, height, channelCount, sampleRateHz };
}

function parseStsz(
  bytes: Uint8Array,
  dataStart: number,
  dataEnd: number,
): { sampleCount: number; totalSampleBytes: number | null } {
  if (dataStart + 12 > dataEnd) return { sampleCount: 0, totalSampleBytes: null };
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const uniformSize = view.getUint32(dataStart + 4, false);
  const sampleCount = view.getUint32(dataStart + 8, false);
  if (sampleCount === 0) return { sampleCount: 0, totalSampleBytes: null };
  if (uniformSize > 0) {
    return { sampleCount, totalSampleBytes: uniformSize * sampleCount };
  }
  const availableEntries = Math.floor((dataEnd - (dataStart + 12)) / 4);
  const entriesToRead = Math.min(sampleCount, availableEntries);
  if (entriesToRead === 0) return { sampleCount, totalSampleBytes: null };
  let sum = 0;
  for (let i = 0; i < entriesToRead; i++) {
    sum += view.getUint32(dataStart + 12 + i * 4, false);
  }
  if (entriesToRead < sampleCount) {
    const avg = sum / entriesToRead;
    return { sampleCount, totalSampleBytes: Math.round(avg * sampleCount) };
  }
  return { sampleCount, totalSampleBytes: sum };
}

function listDirectBoxes(bytes: Uint8Array, start: number, end: number): TopBoxRange[] {
  const boxes: TopBoxRange[] = [];
  let pos = start;
  while (pos + 8 <= end && boxes.length < 4096) {
    const header = readBoxHeader(bytes, pos, end);
    if (!header) break;
    if (pos + header.size > end) break;
    boxes.push(header);
    pos += header.size;
  }
  return boxes;
}

function countChildBoxes(bytes: Uint8Array, box: TopBoxRange): number {
  if (!CONTAINER_BOX_TYPES.has(box.type)) return 0;
  return listDirectBoxes(bytes, box.offset + box.headerSize, box.offset + box.size).length;
}

function parseTrak(bytes: Uint8Array, trakBox: TopBoxRange, index: number): TrackInfo {
  const children = listDirectBoxes(
    bytes,
    trakBox.offset + trakBox.headerSize,
    trakBox.offset + trakBox.size,
  );
  let trackId = index + 1;
  let tkhdWidth = 0;
  let tkhdHeight = 0;
  let durationSeconds = 0;
  let handlerType = 'unkn';
  let handlerName = '';
  let codec = '';
  let stsdWidth = 0;
  let stsdHeight = 0;
  let channelCount = 0;
  let sampleRateHz = 0;
  let sampleCount = 0;
  let exactSampleBytes: number | null = null;

  for (const child of children) {
    const dataStart = child.offset + child.headerSize;
    const dataEnd = child.offset + child.size;
    if (child.type === 'tkhd') {
      const tkhd = parseTkhd(bytes, dataStart, dataEnd);
      if (tkhd.trackId > 0) trackId = tkhd.trackId;
      tkhdWidth = tkhd.width;
      tkhdHeight = tkhd.height;
    } else if (child.type === 'mdia') {
      const mdiaChildren = listDirectBoxes(bytes, dataStart, dataEnd);
      for (const mc of mdiaChildren) {
        const ms = mc.offset + mc.headerSize;
        const me = mc.offset + mc.size;
        if (mc.type === 'mdhd') {
          durationSeconds = parseMdhd(bytes, ms, me).durationSeconds;
        } else if (mc.type === 'hdlr') {
          const hdlr = parseHdlr(bytes, ms, me);
          handlerType = hdlr.handlerType || handlerType;
          handlerName = hdlr.handlerName;
        } else if (mc.type === 'minf') {
          const minfChildren = listDirectBoxes(bytes, ms, me);
          for (const minfc of minfChildren) {
            if (minfc.type === 'stbl') {
              const stblChildren = listDirectBoxes(
                bytes,
                minfc.offset + minfc.headerSize,
                minfc.offset + minfc.size,
              );
              const kindSoFar = handlerTypeToKind(handlerType);
              for (const sc of stblChildren) {
                const ss = sc.offset + sc.headerSize;
                const se = sc.offset + sc.size;
                if (sc.type === 'stsd') {
                  const stsd = parseStsd(bytes, ss, se, kindSoFar);
                  codec = stsd.codec;
                  stsdWidth = stsd.width;
                  stsdHeight = stsd.height;
                  channelCount = stsd.channelCount;
                  sampleRateHz = stsd.sampleRateHz;
                } else if (sc.type === 'stsz') {
                  const stsz = parseStsz(bytes, ss, se);
                  sampleCount = stsz.sampleCount;
                  exactSampleBytes = stsz.totalSampleBytes;
                }
              }
            }
          }
        }
      }
    }
  }

  const kind = handlerTypeToKind(handlerType);
  const width = tkhdWidth > 0 ? tkhdWidth : stsdWidth;
  const height = tkhdHeight > 0 ? tkhdHeight : stsdHeight;

  return {
    id: trackId,
    kind,
    handlerType,
    handlerName,
    codec,
    codecLabel: getCodecLabel(codec),
    durationSeconds,
    width,
    height,
    sampleRateHz,
    channelCount,
    sampleCount,
    exactSampleBytes,
    estimatedBytes: exactSampleBytes ?? 0,
    estimatedBitrateKbps: 0,
    sharePercent: 0,
  };
}

function detectEbmlFormat(bytes: Uint8Array): ContainerFormat | null {
  if (bytes.byteLength < 4) return null;
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    const scanLen = Math.min(bytes.byteLength, 4096);
    let ascii = '';
    for (let i = 0; i < scanLen; i++) {
      const c = bytes[i];
      ascii += c >= 32 && c <= 126 ? String.fromCharCode(c).toLowerCase() : ' ';
    }
    if (ascii.includes('webm')) return 'webm';
    return 'mkv';
  }
  return null;
}

function detectAviFormat(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 12) return false;
  return readFourCC(bytes, 0) === 'RIFF' && readFourCC(bytes, 8) === 'AVI ';
}

function buildFallbackTrackEstimate(
  format: ContainerFormat,
  fileSizeBytes: number,
  durationSeconds: number,
  fileName: string,
): MediaInspection {
  const safeDuration = Math.max(durationSeconds, 0);
  const overheadBytes = Math.round(fileSizeBytes * 0.015);
  const payloadBytes = Math.max(0, fileSizeBytes - overheadBytes);
  const estimatedAudioBytes =
    safeDuration > 0
      ? Math.min(Math.round(payloadBytes * 0.15), Math.round((160_000 / 8) * safeDuration))
      : Math.round(payloadBytes * 0.05);
  const estimatedVideoBytes = Math.max(0, payloadBytes - estimatedAudioBytes);
  const videoCodec = format === 'webm' ? 'vp09' : format === 'mkv' ? 'avc1' : 'avc1';
  const audioCodec = format === 'webm' ? 'Opus' : 'mp4a';

  const tracks: TrackInfo[] = [
    {
      id: 1,
      kind: 'video',
      handlerType: 'vide',
      handlerName: 'Video Track',
      codec: videoCodec,
      codecLabel: getCodecLabel(videoCodec),
      durationSeconds: safeDuration,
      width: 0,
      height: 0,
      sampleRateHz: 0,
      channelCount: 0,
      sampleCount: 0,
      exactSampleBytes: null,
      estimatedBytes: estimatedVideoBytes,
      estimatedBitrateKbps: safeDuration > 0 ? (estimatedVideoBytes * 8) / safeDuration / 1000 : 0,
      sharePercent: fileSizeBytes > 0 ? (estimatedVideoBytes / fileSizeBytes) * 100 : 0,
    },
    {
      id: 2,
      kind: 'audio',
      handlerType: 'soun',
      handlerName: 'Audio Track',
      codec: audioCodec,
      codecLabel: getCodecLabel(audioCodec),
      durationSeconds: safeDuration,
      width: 0,
      height: 0,
      sampleRateHz: 48000,
      channelCount: 2,
      sampleCount: 0,
      exactSampleBytes: null,
      estimatedBytes: estimatedAudioBytes,
      estimatedBitrateKbps: safeDuration > 0 ? (estimatedAudioBytes * 8) / safeDuration / 1000 : 0,
      sharePercent: fileSizeBytes > 0 ? (estimatedAudioBytes / fileSizeBytes) * 100 : 0,
    },
  ];

  const estimatedMutedBytes = Math.max(0, fileSizeBytes - estimatedAudioBytes);
  return {
    fileName,
    format,
    isIsoBmff: false,
    majorBrand: format.toUpperCase(),
    compatibleBrands: [],
    fileSizeBytes,
    durationSeconds: safeDuration,
    width: 0,
    height: 0,
    hasVideo: true,
    hasAudio: true,
    totalBoxes: 0,
    moovOffset: -1,
    mdatOffset: -1,
    mdatBytes: payloadBytes,
    overheadBytes,
    tracks,
    videoBytes: estimatedVideoBytes,
    audioBytes: estimatedAudioBytes,
    subtitleBytes: 0,
    otherBytes: 0,
    estimatedMutedBytes,
    audioSavingsPercent: fileSizeBytes > 0 ? estimatedAudioBytes / fileSizeBytes : 0,
    totalBitrateKbps: safeDuration > 0 ? (fileSizeBytes * 8) / safeDuration / 1000 : 0,
    topBoxes: [],
    sampleSizeMethod: 'estimated',
    isDemo: false,
  };
}

function finalizeTrackSizes(
  rawTracks: TrackInfo[],
  fileSizeBytes: number,
  movieDuration: number,
  mdatBytes: number,
): {
  tracks: TrackInfo[];
  videoBytes: number;
  audioBytes: number;
  subtitleBytes: number;
  otherBytes: number;
  overheadBytes: number;
  sampleSizeMethod: SampleSizeMethod;
} {
  const payloadBudget = mdatBytes > 0 ? Math.min(mdatBytes, fileSizeBytes) : fileSizeBytes;
  const tracksWithExact: TrackInfo[] = rawTracks.filter(
    (t) => t.exactSampleBytes !== null && t.exactSampleBytes >= 0,
  );
  const allExact = rawTracks.length > 0 && tracksWithExact.length === rawTracks.length;
  const someExact = tracksWithExact.length > 0;

  let sampleSizeMethod: SampleSizeMethod = 'none';
  const sized: TrackInfo[] = rawTracks.map((track) => ({ ...track }));

  if (allExact) {
    sampleSizeMethod = 'stsz';
    for (const track of sized) {
      track.estimatedBytes = track.exactSampleBytes ?? 0;
    }
  } else if (someExact) {
    sampleSizeMethod = 'stsz';
    const exactNums: number[] = tracksWithExact.map((t) => t.exactSampleBytes ?? 0);
    const knownSum = exactNums.reduce((acc, n) => acc + n, 0);
    const unknownTracks: TrackInfo[] = sized.filter((t) => t.exactSampleBytes === null);
    const remaining = Math.max(0, payloadBudget - knownSum);
    for (const track of sized) {
      if (track.exactSampleBytes !== null) {
        track.estimatedBytes = track.exactSampleBytes;
      } else {
        track.estimatedBytes = Math.round(remaining / Math.max(1, unknownTracks.length));
      }
    }
  } else if (sized.length > 0) {
    sampleSizeMethod = 'estimated';
    const weights: number[] = sized.map((t) => {
      if (t.kind === 'video') return 92;
      if (t.kind === 'audio') return 7;
      if (t.kind === 'subtitle') return 0.5;
      return 0.5;
    });
    const totalWeight = weights.reduce((acc, w) => acc + w, 0);
    for (let i = 0; i < sized.length; i++) {
      sized[i].estimatedBytes = Math.round((payloadBudget * weights[i]) / Math.max(1, totalWeight));
    }
  }

  for (const track of sized) {
    const dur = track.durationSeconds > 0 ? track.durationSeconds : movieDuration;
    track.estimatedBitrateKbps = dur > 0 ? (track.estimatedBytes * 8) / dur / 1000 : 0;
    track.sharePercent = fileSizeBytes > 0 ? (track.estimatedBytes / fileSizeBytes) * 100 : 0;
  }

  const videoNums: number[] = sized
    .filter((t) => t.kind === 'video')
    .map((t) => t.estimatedBytes);
  const audioNums: number[] = sized
    .filter((t) => t.kind === 'audio')
    .map((t) => t.estimatedBytes);
  const subtitleNums: number[] = sized
    .filter((t) => t.kind === 'subtitle')
    .map((t) => t.estimatedBytes);
  const otherNums: number[] = sized
    .filter((t) => t.kind === 'other')
    .map((t) => t.estimatedBytes);

  const videoBytes = videoNums.reduce((acc, n) => acc + n, 0);
  const audioBytes = audioNums.reduce((acc, n) => acc + n, 0);
  const subtitleBytes = subtitleNums.reduce((acc, n) => acc + n, 0);
  const otherBytes = otherNums.reduce((acc, n) => acc + n, 0);
  const totalTrackBytes = videoBytes + audioBytes + subtitleBytes + otherBytes;
  const overheadBytes = Math.max(0, fileSizeBytes - totalTrackBytes);

  return {
    tracks: sized,
    videoBytes,
    audioBytes,
    subtitleBytes,
    otherBytes,
    overheadBytes,
    sampleSizeMethod,
  };
}

export function inspectMp4Buffer(
  bytes: Uint8Array,
  options?: {
    fileName?: string;
    totalFileSize?: number;
    fallbackDurationSeconds?: number;
    isDemo?: boolean;
  },
): InspectionResult {
  const fileName = options?.fileName ?? 'video.mp4';
  const totalFileSize = options?.totalFileSize ?? bytes.byteLength;
  const fallbackDuration = options?.fallbackDurationSeconds ?? 0;
  const isDemo = Boolean(options?.isDemo);

  if (bytes.byteLength === 0 || totalFileSize === 0) {
    return { ok: false, error: 'emptyFile' };
  }

  const ebmlFormat = detectEbmlFormat(bytes);
  if (ebmlFormat) {
    return {
      ok: true,
      value: buildFallbackTrackEstimate(ebmlFormat, totalFileSize, fallbackDuration, fileName),
    };
  }

  if (detectAviFormat(bytes)) {
    return {
      ok: true,
      value: buildFallbackTrackEstimate('avi', totalFileSize, fallbackDuration, fileName),
    };
  }

  // Parse top-level ISOBMFF boxes
  const topBoxes: BoxSummary[] = [];
  const boxRanges: TopBoxRange[] = [];
  let pos = 0;
  let truncated = false;
  let majorBrand = '';
  let compatibleBrands: string[] = [];
  let moovBox: TopBoxRange | null = null;
  let moovOffset = -1;
  let mdatOffset = -1;
  let mdatBytes = 0;

  while (pos + 8 <= bytes.byteLength && boxRanges.length < 4096) {
    const header = readBoxHeader(bytes, pos, totalFileSize);
    if (!header) {
      truncated = true;
      break;
    }
    if (!KNOWN_TOP_LEVEL_TYPES.has(header.type) && boxRanges.length === 0) {
      return { ok: false, error: 'invalidContainer' };
    }
    boxRanges.push(header);
    const childCount = header.offset + header.size <= bytes.byteLength ? countChildBoxes(bytes, header) : 0;
    topBoxes.push({
      type: header.type,
      offset: header.offset,
      size: header.size,
      isExtended: header.isExtended,
      childCount,
    });

    if (header.type === 'ftyp' && header.offset + header.size <= bytes.byteLength) {
      const parsedFtyp = parseFtyp(bytes, header.offset + header.headerSize, header.offset + header.size);
      majorBrand = parsedFtyp.majorBrand;
      compatibleBrands = parsedFtyp.compatibleBrands;
    } else if (header.type === 'moov') {
      moovOffset = header.offset;
      if (header.offset + header.size <= bytes.byteLength) {
        moovBox = header;
      } else {
        truncated = true;
      }
    } else if (header.type === 'mdat') {
      if (mdatOffset === -1) mdatOffset = header.offset;
      mdatBytes += Math.max(0, header.size - header.headerSize);
    }

    const nextPos = pos + header.size;
    if (nextPos <= pos) break;
    if (nextPos > bytes.byteLength) {
      // Allow skipping an mdat that extends past a partial buffer when totalFileSize is larger
      if (totalFileSize > bytes.byteLength && header.type === 'mdat') {
        break;
      }
      if (header.type !== 'mdat') {
        truncated = true;
      }
      break;
    }
    pos = nextPos;
  }

  if (boxRanges.length === 0) {
    return { ok: false, error: truncated ? 'truncatedBox' : 'invalidContainer' };
  }

  const hasFtypOrMoov = boxRanges.some((b) => b.type === 'ftyp' || b.type === 'moov');
  if (!hasFtypOrMoov) {
    return { ok: false, error: 'invalidContainer' };
  }

  const format = detectFormatFromBrand(majorBrand, compatibleBrands);
  let movieDuration = fallbackDuration;
  const rawTracks: TrackInfo[] = [];

  if (moovBox) {
    const moovChildren = listDirectBoxes(
      bytes,
      moovBox.offset + moovBox.headerSize,
      moovBox.offset + moovBox.size,
    );
    let trakIndex = 0;
    for (const child of moovChildren) {
      if (child.type === 'mvhd') {
        const parsed = parseMvhd(bytes, child.offset + child.headerSize, child.offset + child.size);
        if (parsed.durationSeconds > 0) movieDuration = parsed.durationSeconds;
      } else if (child.type === 'trak') {
        rawTracks.push(parseTrak(bytes, child, trakIndex));
        trakIndex += 1;
      }
    }
  } else if (truncated && totalFileSize === bytes.byteLength) {
    return { ok: false, error: 'truncatedBox' };
  }

  const primaryVideo = rawTracks.find((t) => t.kind === 'video');
  const maxTrackDuration = rawTracks.reduce((max, t) => Math.max(max, t.durationSeconds), 0);
  const durationSeconds = movieDuration > 0 ? movieDuration : maxTrackDuration;

  const finalized = finalizeTrackSizes(rawTracks, totalFileSize, durationSeconds, mdatBytes);
  const hasVideo = finalized.tracks.some((t) => t.kind === 'video');
  const hasAudio = finalized.tracks.some((t) => t.kind === 'audio');
  const estimatedMutedBytes = Math.max(0, totalFileSize - finalized.audioBytes);
  const audioSavingsPercent = totalFileSize > 0 ? finalized.audioBytes / totalFileSize : 0;
  const totalBitrateKbps = durationSeconds > 0 ? (totalFileSize * 8) / durationSeconds / 1000 : 0;

  return {
    ok: true,
    value: {
      fileName,
      format,
      isIsoBmff: true,
      majorBrand: majorBrand || 'isom',
      compatibleBrands,
      fileSizeBytes: totalFileSize,
      durationSeconds,
      width: primaryVideo ? primaryVideo.width : 0,
      height: primaryVideo ? primaryVideo.height : 0,
      hasVideo,
      hasAudio,
      totalBoxes: topBoxes.length,
      moovOffset,
      mdatOffset,
      mdatBytes,
      overheadBytes: finalized.overheadBytes,
      tracks: finalized.tracks,
      videoBytes: finalized.videoBytes,
      audioBytes: finalized.audioBytes,
      subtitleBytes: finalized.subtitleBytes,
      otherBytes: finalized.otherBytes,
      estimatedMutedBytes,
      audioSavingsPercent,
      totalBitrateKbps,
      topBoxes,
      sampleSizeMethod: finalized.sampleSizeMethod,
      isDemo,
    },
  };
}

// --- Synthetic ISOBMFF binary builder (used for demo showcase and unit tests) ---

function concatBytes(chunks: readonly Uint8Array[]): Uint8Array {
  let total = 0;
  for (const chunk of chunks) total += chunk.byteLength;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

function writeFourCC(target: Uint8Array, offset: number, code: string): void {
  for (let i = 0; i < 4; i++) {
    target[offset + i] = i < code.length ? code.charCodeAt(i) : 0x20;
  }
}

export function makeBox(type: string, payload: Uint8Array): Uint8Array {
  const out = new Uint8Array(8 + payload.byteLength);
  const view = new DataView(out.buffer);
  view.setUint32(0, out.byteLength, false);
  writeFourCC(out, 4, type);
  out.set(payload, 8);
  return out;
}

export function makeExtendedBox(type: string, payload: Uint8Array): Uint8Array {
  const out = new Uint8Array(16 + payload.byteLength);
  const view = new DataView(out.buffer);
  view.setUint32(0, 1, false);
  writeFourCC(out, 4, type);
  view.setUint32(8, 0, false);
  view.setUint32(12, out.byteLength, false);
  out.set(payload, 16);
  return out;
}

function makeFtypBox(majorBrand: string, compatibleBrands: readonly string[]): Uint8Array {
  const payload = new Uint8Array(8 + compatibleBrands.length * 4);
  writeFourCC(payload, 0, majorBrand);
  for (let i = 0; i < compatibleBrands.length; i++) {
    writeFourCC(payload, 8 + i * 4, compatibleBrands[i]);
  }
  return makeBox('ftyp', payload);
}

function makeMvhdBox(timescale: number, durationTicks: number, version: 0 | 1 = 0): Uint8Array {
  if (version === 1) {
    const payload = new Uint8Array(108);
    const view = new DataView(payload.buffer);
    payload[0] = 1;
    view.setUint32(20, timescale, false);
    const high = Math.floor(durationTicks / 4294967296);
    const low = durationTicks >>> 0;
    view.setUint32(24, high, false);
    view.setUint32(28, low, false);
    return makeBox('mvhd', payload);
  }
  const payload = new Uint8Array(96);
  const view = new DataView(payload.buffer);
  payload[0] = 0;
  view.setUint32(12, timescale, false);
  view.setUint32(16, durationTicks, false);
  return makeBox('mvhd', payload);
}

function makeTkhdBox(trackId: number, width: number, height: number): Uint8Array {
  const payload = new Uint8Array(84);
  const view = new DataView(payload.buffer);
  payload[0] = 0;
  view.setUint32(12, trackId, false);
  view.setUint32(76, width * 65536, false);
  view.setUint32(80, height * 65536, false);
  return makeBox('tkhd', payload);
}

function makeMdhdBox(timescale: number, durationTicks: number): Uint8Array {
  const payload = new Uint8Array(24);
  const view = new DataView(payload.buffer);
  view.setUint32(12, timescale, false);
  view.setUint32(16, durationTicks, false);
  return makeBox('mdhd', payload);
}

function makeHdlrBox(handlerType: string, name: string): Uint8Array {
  const nameBytes = new Uint8Array(name.length + 1);
  for (let i = 0; i < name.length; i++) {
    nameBytes[i] = name.charCodeAt(i);
  }
  const payload = new Uint8Array(24 + nameBytes.length);
  writeFourCC(payload, 8, handlerType);
  payload.set(nameBytes, 24);
  return makeBox('hdlr', payload);
}

function makeStsdBox(params: {
  kind: TrackKind;
  codec: string;
  width?: number;
  height?: number;
  channels?: number;
  sampleRateHz?: number;
}): Uint8Array {
  const entryLen = params.kind === 'video' ? 86 : params.kind === 'audio' ? 36 : 16;
  const entry = new Uint8Array(entryLen);
  const eView = new DataView(entry.buffer);
  eView.setUint32(0, entryLen, false);
  writeFourCC(entry, 4, params.codec);
  if (params.kind === 'video') {
    eView.setUint16(32, params.width ?? 0, false);
    eView.setUint16(34, params.height ?? 0, false);
  } else if (params.kind === 'audio') {
    eView.setUint16(24, params.channels ?? 2, false);
    eView.setUint32(32, (params.sampleRateHz ?? 48000) * 65536, false);
  }
  const header = new Uint8Array(8);
  const hView = new DataView(header.buffer);
  hView.setUint32(4, 1, false);
  return makeBox('stsd', concatBytes([header, entry]));
}

function makeStszUniformBox(uniformSize: number, sampleCount: number): Uint8Array {
  const payload = new Uint8Array(12);
  const view = new DataView(payload.buffer);
  view.setUint32(4, uniformSize, false);
  view.setUint32(8, sampleCount, false);
  return makeBox('stsz', payload);
}

function makeStszTableBox(sizes: readonly number[]): Uint8Array {
  const payload = new Uint8Array(12 + sizes.length * 4);
  const view = new DataView(payload.buffer);
  view.setUint32(4, 0, false);
  view.setUint32(8, sizes.length, false);
  for (let i = 0; i < sizes.length; i++) {
    view.setUint32(12 + i * 4, sizes[i], false);
  }
  return makeBox('stsz', payload);
}

export type SyntheticTrackSpec = {
  id: number;
  kind: TrackKind;
  handlerName: string;
  codec: string;
  durationSeconds: number;
  width?: number;
  height?: number;
  channels?: number;
  sampleRateHz?: number;
  uniformSampleSize?: number;
  sampleCount?: number;
  variableSampleSizes?: readonly number[];
};

export function buildSyntheticMp4(params: {
  majorBrand?: string;
  compatibleBrands?: readonly string[];
  durationSeconds: number;
  mvhdVersion?: 0 | 1;
  tracks: readonly SyntheticTrackSpec[];
  mdatPayloadBytes?: number;
  useExtendedMdat?: boolean;
}): Uint8Array {
  const majorBrand = params.majorBrand ?? 'isom';
  const compatible = params.compatibleBrands ?? ['isom', 'iso2', 'avc1', 'mp41'];
  const timescale = 1000;
  const ftyp = makeFtypBox(majorBrand, compatible);
  const mvhd = makeMvhdBox(timescale, Math.round(params.durationSeconds * timescale), params.mvhdVersion ?? 0);

  const traks: Uint8Array[] = params.tracks.map((track) => {
    const handlerType =
      track.kind === 'video'
        ? 'vide'
        : track.kind === 'audio'
          ? 'soun'
          : track.kind === 'subtitle'
            ? 'sbtl'
            : 'meta';
    const stsd = makeStsdBox({
      kind: track.kind,
      codec: track.codec,
      width: track.width,
      height: track.height,
      channels: track.channels,
      sampleRateHz: track.sampleRateHz,
    });
    const stblParts: Uint8Array[] = [stsd];
    if (track.variableSampleSizes && track.variableSampleSizes.length > 0) {
      stblParts.push(makeStszTableBox(track.variableSampleSizes));
    } else if (track.uniformSampleSize && track.sampleCount) {
      stblParts.push(makeStszUniformBox(track.uniformSampleSize, track.sampleCount));
    }
    const stbl = makeBox('stbl', concatBytes(stblParts));
    const minf = makeBox('minf', stbl);
    const mdia = makeBox(
      'mdia',
      concatBytes([
        makeMdhdBox(timescale, Math.round(track.durationSeconds * timescale)),
        makeHdlrBox(handlerType, track.handlerName),
        minf,
      ]),
    );
    return makeBox(
      'trak',
      concatBytes([makeTkhdBox(track.id, track.width ?? 0, track.height ?? 0), mdia]),
    );
  });

  const moov = makeBox('moov', concatBytes([mvhd, ...traks]));
  const mdatPayload = new Uint8Array(params.mdatPayloadBytes ?? 64);
  const mdat = params.useExtendedMdat
    ? makeExtendedBox('mdat', mdatPayload)
    : makeBox('mdat', mdatPayload);
  return concatBytes([ftyp, moov, mdat]);
}

export function buildDemoMp4Bytes(): Uint8Array {
  return buildSyntheticMp4({
    majorBrand: 'isom',
    compatibleBrands: ['isom', 'iso2', 'avc1', 'mp41'],
    durationSeconds: DEMO_DURATION_SECONDS,
    tracks: [
      {
        id: 1,
        kind: 'video',
        handlerName: 'VideoHandler',
        codec: 'avc1',
        durationSeconds: DEMO_DURATION_SECONDS,
        width: DEMO_VIDEO_WIDTH,
        height: DEMO_VIDEO_HEIGHT,
        uniformSampleSize: 15_000,
        sampleCount: 360,
      },
      {
        id: 2,
        kind: 'audio',
        handlerName: 'SoundHandler',
        codec: 'mp4a',
        durationSeconds: DEMO_DURATION_SECONDS,
        channels: 2,
        sampleRateHz: 48_000,
        uniformSampleSize: 500,
        sampleCount: 576,
      },
      {
        id: 3,
        kind: 'subtitle',
        handlerName: 'SubtitleHandler',
        codec: 'tx3g',
        durationSeconds: DEMO_DURATION_SECONDS,
        uniformSampleSize: 400,
        sampleCount: 6,
      },
    ],
    mdatPayloadBytes: 32,
  });
}

export function getDemoInspection(): MediaInspection {
  const result = inspectMp4Buffer(buildDemoMp4Bytes(), {
    fileName: DEMO_FILE_NAME,
    totalFileSize: DEMO_FILE_SIZE_BYTES,
    isDemo: true,
  });
  if (!result.ok) {
    throw new Error('Built-in demo MP4 failed inspection: ' + result.error);
  }
  return result.value;
}

// --- Filename & CLI command helpers ---

export function sanitizeFileName(raw: string): string {
  const base = raw.split(/[/\\]/).pop() ?? 'video.mp4';
  const cleaned = base
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim();
  return cleaned || 'video.mp4';
}

export function buildMutedFileName(inputName: string, overrideExt?: string): string {
  const safe = sanitizeFileName(inputName);
  const dot = safe.lastIndexOf('.');
  const stem = dot > 0 ? safe.slice(0, dot) : safe;
  const originalExt = dot > 0 ? safe.slice(dot + 1).toLowerCase() : 'mp4';
  const ext = (overrideExt ?? originalExt).replace(/^\./, '') || 'mp4';
  return `${stem}-muted.${ext}`;
}

export function shellQuote(value: string): string {
  if (/^[a-zA-Z0-9._-]+$/.test(value)) {
    return value;
  }
  return `'${value.replace(/'/g, "'\\''")}'`;
}

export function buildFfmpegMuteCommand(
  inputName: string,
  options?: FfmpegCommandOptions,
): string {
  const safeIn = sanitizeFileName(inputName);
  const safeOut = buildMutedFileName(safeIn);
  const lower = safeIn.toLowerCase();
  const isIso = lower.endsWith('.mp4') || lower.endsWith('.mov') || lower.endsWith('.m4v');

  const flags: string[] = ['-i', shellQuote(safeIn), '-c', 'copy', '-an'];
  if (options?.stripSubtitles) {
    flags.push('-sn');
  }
  if (options?.stripMetadata) {
    flags.push('-map_metadata', '-1');
  }
  if (options?.fastStart && isIso) {
    flags.push('-movflags', '+faststart');
  }
  flags.push(shellQuote(safeOut));
  return `ffmpeg ${flags.join(' ')}`;
}

export function buildFfmpegVideoOnlyMapCommand(inputName: string): string {
  const safeIn = sanitizeFileName(inputName);
  const safeOut = buildMutedFileName(safeIn);
  return `ffmpeg -i ${shellQuote(safeIn)} -map 0:v:0 -c:v copy -an ${shellQuote(safeOut)}`;
}

export function buildMkvmergeMuteCommand(inputName: string): string {
  const safeIn = sanitizeFileName(inputName);
  const safeOut = buildMutedFileName(safeIn, 'mkv');
  return `mkvmerge -o ${shellQuote(safeOut)} --no-audio ${shellQuote(safeIn)}`;
}

export function pickSupportedMimeType(
  isTypeSupported: (mime: string) => boolean,
  preferred: OutputPreference = 'auto',
): SupportedOutputFormat | null {
  const ordered: SupportedOutputFormat[] =
    preferred === 'webm'
      ? [
          ...MIME_CANDIDATES.filter((c) => c.ext === 'webm'),
          ...MIME_CANDIDATES.filter((c) => c.ext === 'mp4'),
        ]
      : preferred === 'mp4'
        ? [
            ...MIME_CANDIDATES.filter((c) => c.ext === 'mp4'),
            ...MIME_CANDIDATES.filter((c) => c.ext === 'webm'),
          ]
        : [...MIME_CANDIDATES];

  for (const candidate of ordered) {
    try {
      if (isTypeSupported(candidate.mimeType)) {
        return candidate;
      }
    } catch {
      // Ignore browser quirks
    }
  }
  return null;
}

export function formatTimecode(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.round(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function formatTrackBitrateKbps(kbps: number): string {
  if (!Number.isFinite(kbps) || kbps <= 0) return '0 kbps';
  if (kbps >= 1000) {
    return `${(kbps / 1000).toFixed(2)} Mbps`;
  }
  if (kbps >= 10) {
    return `${Math.round(kbps)} kbps`;
  }
  return `${kbps.toFixed(1)} kbps`;
}
