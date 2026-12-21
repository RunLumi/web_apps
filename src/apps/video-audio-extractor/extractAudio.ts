export type ContainerFormat = 'mp4' | 'mov' | 'm4v' | 'webm' | 'mkv' | 'avi' | 'unknown';
export type TrackKind = 'video' | 'audio' | 'subtitle' | 'other';
export type SampleSizeMethod = 'stsz' | 'estimated' | 'none';
export type InspectionErrorCode =
  | 'emptyFile'
  | 'invalidContainer'
  | 'truncatedBox'
  | 'fileTooLarge'
  | 'parseError';

export type OutputAudioFormat = 'wav16' | 'wav24' | 'webm-opus' | 'm4a-aac';
export type CliTranscodeFormat = 'mp3-192' | 'mp3-320' | 'wav16' | 'wav24' | 'm4a-256' | 'opus-128' | 'flac';

export const SAMPLE_RATE_OPTIONS = [48000, 44100, 22050, 16000] as const;
export type TargetSampleRate = (typeof SAMPLE_RATE_OPTIONS)[number];

export const WAVEFORM_BARS = 120;
export const DEMO_DURATION_SECONDS = 8;
export const DEMO_SAMPLE_RATE = 48000;
export const DEMO_CHANNELS = 2;
export const DEMO_VIDEO_WIDTH = 1920;
export const DEMO_VIDEO_HEIGHT = 1080;
export const DEMO_TOTAL_FILE_SIZE = 12_800_000;
export const DEMO_FILE_NAME = 'demo-podcast-clip-1080p.mp4';
export const MAX_INSPECT_BUFFER_BYTES = 256 * 1024 * 1024;
export const NORMALIZE_TARGET_DBFS = -1;

export type BoxSummary = {
  type: string;
  offset: number;
  size: number;
  headerSize: number;
  isExtended: boolean;
  childCount: number;
};

export type MediaTrack = {
  id: number;
  kind: TrackKind;
  codec: string;
  codecLabel: string;
  durationSeconds: number;
  width: number;
  height: number;
  sampleRateHz: number;
  channelCount: number;
  bitDepth: number;
  language: string;
  sampleCount: number;
  estimatedBytes: number;
  estimatedBitrateKbps: number;
  shareFraction: number;
};

export type MediaAudioReport = {
  fileName: string;
  fileSizeBytes: number;
  format: ContainerFormat;
  majorBrand: string;
  isIsoBmff: boolean;
  isDemo: boolean;
  durationSeconds: number;
  width: number;
  height: number;
  hasAudio: boolean;
  videoBytes: number;
  audioBytes: number;
  subtitleBytes: number;
  otherBytes: number;
  overheadBytes: number;
  totalBitrateKbps: number;
  audioBitrateKbps: number;
  audioShareFraction: number;
  sampleSizeMethod: SampleSizeMethod;
  totalBoxes: number;
  topBoxes: BoxSummary[];
  tracks: MediaTrack[];
  primaryAudioCodec: string;
  primaryAudioSampleRate: number;
  primaryAudioChannels: number;
};

export type InspectResult =
  | { ok: true; value: MediaAudioReport }
  | { ok: false; error: InspectionErrorCode };

export type AudioLevelStats = {
  peakLinear: number;
  peakDbfs: number;
  rmsLinear: number;
  rmsDbfs: number;
  clippingSamples: number;
  sampleCount: number;
};

export type ExtractOptions = {
  startSec: number;
  endSec: number;
  targetSampleRate: number;
  mono: boolean;
  normalize: boolean;
  targetDbfs?: number;
  fadeInSec: number;
  fadeOutSec: number;
  bitDepth: 16 | 24;
};

export type ProcessedAudioResult = {
  channels: Float32Array[];
  sampleRate: number;
  durationSeconds: number;
  waveform: number[];
  rawStats: AudioLevelStats;
  processedStats: AudioLevelStats;
  gainDb: number;
  wavBytes: Uint8Array<ArrayBuffer>;
};

export type SizeEstimateId =
  | 'wav16'
  | 'wav24'
  | 'mp3_128'
  | 'mp3_192'
  | 'mp3_320'
  | 'm4a_128'
  | 'm4a_256'
  | 'opus_96'
  | 'opus_160';

export type SizeEstimate = {
  id: SizeEstimateId;
  lossless: boolean;
  kbps: number;
  bytes: number;
  ratioOfOriginal: number;
  savingsFraction: number;
};

export type BoxHeader = {
  type: string;
  offset: number;
  size: number;
  headerSize: number;
  isExtended: boolean;
  contentStart: number;
  end: number;
};

const AUDIO_CODEC_LABELS: Record<string, string> = {
  mp4a: 'AAC (mp4a)',
  'ac-3': 'AC-3 / Dolby Digital',
  'ec-3': 'E-AC-3 / Dolby Digital Plus',
  fLaC: 'FLAC',
  Opus: 'Opus',
  opus: 'Opus',
  alac: 'ALAC (Apple Lossless)',
  sowt: 'PCM 16-bit LE (sowt)',
  twos: 'PCM 16-bit BE (twos)',
  lpcm: 'Linear PCM (lpcm)',
  in24: 'PCM 24-bit (in24)',
  in32: 'PCM 32-bit (in32)',
  fl32: 'PCM 32-bit Float (fl32)',
  'mp3 ': 'MP3',
  '.mp3': 'MP3',
  samr: 'AMR-NB',
  sawb: 'AMR-WB',
  A_OPUS: 'Opus',
  A_VORBIS: 'Vorbis',
  A_AAC: 'AAC',
  A_FLAC: 'FLAC',
  'A_MPEG/L3': 'MP3',
  A_AC3: 'AC-3',
  A_EAC3: 'E-AC-3',
  'A_PCM/INT/LIT': 'PCM (LE)',
  A_ALAC: 'ALAC',
};

const VIDEO_CODEC_LABELS: Record<string, string> = {
  avc1: 'H.264 / AVC',
  avc3: 'H.264 / AVC',
  hvc1: 'H.265 / HEVC',
  hev1: 'H.265 / HEVC',
  av01: 'AV1',
  vp09: 'VP9',
  vp08: 'VP8',
  mp4v: 'MPEG-4 Visual',
  dvh1: 'Dolby Vision (HEVC)',
  dvhe: 'Dolby Vision (HEVC)',
  V_VP9: 'VP9',
  V_VP8: 'VP8',
  V_AV1: 'AV1',
  'V_MPEG4/ISO/AVC': 'H.264 / AVC',
  'V_MPEGH/ISO/HEVC': 'H.265 / HEVC',
};

const SUBTITLE_CODEC_LABELS: Record<string, string> = {
  tx3g: 'Timed Text (tx3g)',
  wvtt: 'WebVTT',
  stpp: 'TTML / XML',
  c608: 'CEA-608',
  c708: 'CEA-708',
};

const CONTAINER_BOX_TYPES = new Set([
  'moov',
  'trak',
  'mdia',
  'minf',
  'stbl',
  'edts',
  'udta',
  'dinf',
  'meta',
]);

function readAscii(bytes: Uint8Array, offset: number, length: number): string {
  let out = '';
  const end = Math.min(bytes.length, offset + length);
  for (let i = offset; i < end; i += 1) {
    const code = bytes[i];
    out += code >= 32 && code <= 126 ? String.fromCharCode(code) : '?';
  }
  return out;
}

function readUint16BE(bytes: Uint8Array, offset: number): number {
  if (offset + 2 > bytes.length) return 0;
  return (bytes[offset] << 8) | bytes[offset + 1];
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  if (offset + 4 > bytes.length) return 0;
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

function readUint64BE(bytes: Uint8Array, offset: number): number {
  if (offset + 8 > bytes.length) return 0;
  const hi = readUint32BE(bytes, offset);
  const lo = readUint32BE(bytes, offset + 4);
  return hi * 4294967296 + lo;
}

function decodeIso639Language(packed: number): string {
  const c1 = ((packed >> 10) & 0x1f) + 0x60;
  const c2 = ((packed >> 5) & 0x1f) + 0x60;
  const c3 = (packed & 0x1f) + 0x60;
  if (c1 < 97 || c1 > 122 || c2 < 97 || c2 > 122 || c3 < 97 || c3 > 122) return 'und';
  return String.fromCharCode(c1, c2, c3);
}

export function resolveCodecLabel(codec: string, kind: TrackKind): string {
  const trimmed = codec.trim();
  if (kind === 'audio') {
    return AUDIO_CODEC_LABELS[codec] ?? AUDIO_CODEC_LABELS[trimmed] ?? (trimmed || 'audio');
  }
  if (kind === 'video') {
    return VIDEO_CODEC_LABELS[codec] ?? VIDEO_CODEC_LABELS[trimmed] ?? (trimmed || 'video');
  }
  if (kind === 'subtitle') {
    return SUBTITLE_CODEC_LABELS[codec] ?? SUBTITLE_CODEC_LABELS[trimmed] ?? (trimmed || 'subtitle');
  }
  return trimmed || 'data';
}

export function readBoxHeader(
  bytes: Uint8Array,
  offset: number,
  containerEnd: number = bytes.length,
): BoxHeader | null {
  if (offset < 0 || offset + 8 > containerEnd || offset + 8 > bytes.length) {
    return null;
  }
  const size32 = readUint32BE(bytes, offset);
  const type = readAscii(bytes, offset + 4, 4);
  if (!/^[\x20-\x7e]{4}$/.test(type)) {
    return null;
  }

  let size = size32;
  let headerSize = 8;
  let isExtended = false;

  if (size32 === 1) {
    if (offset + 16 > bytes.length || offset + 16 > containerEnd) return null;
    size = readUint64BE(bytes, offset + 8);
    headerSize = 16;
    isExtended = true;
    if (size < 16 || !Number.isFinite(size)) return null;
  } else if (size32 === 0) {
    size = containerEnd - offset;
    if (size < 8) return null;
  } else if (size32 < 8) {
    return null;
  }

  const end = offset + size;
  return {
    type,
    offset,
    size,
    headerSize,
    isExtended,
    contentStart: offset + headerSize,
    end,
  };
}

function listChildBoxes(bytes: Uint8Array, start: number, end: number): BoxHeader[] {
  const children: BoxHeader[] = [];
  const limit = Math.min(bytes.length, end);
  let pos = start;
  let guard = 0;
  while (pos + 8 <= limit && guard < 4096) {
    guard += 1;
    const hdr = readBoxHeader(bytes, pos, limit);
    if (!hdr || hdr.end > limit || hdr.end <= pos) break;
    children.push(hdr);
    pos = hdr.end;
  }
  return children;
}

function findChild(children: readonly BoxHeader[], type: string): BoxHeader | undefined {
  return children.find((b) => b.type === type);
}

function countNestedBoxes(bytes: Uint8Array, box: BoxHeader, depth = 0): number {
  if (depth > 8 || !CONTAINER_BOX_TYPES.has(box.type)) return 0;
  const start = box.type === 'meta' ? box.contentStart + 4 : box.contentStart;
  if (start >= box.end || box.end > bytes.length) return 0;
  const children = listChildBoxes(bytes, start, box.end);
  let total = children.length;
  for (const child of children) {
    total += countNestedBoxes(bytes, child, depth + 1);
  }
  return total;
}

function detectIsoFormat(majorBrand: string, fileName: string): ContainerFormat {
  const brand = majorBrand.trim().toLowerCase();
  const ext = fileName.toLowerCase().split('.').pop() ?? '';
  if (brand === 'qt' || ext === 'mov') return 'mov';
  if (brand === 'm4v' || brand === 'm4vp' || ext === 'm4v') return 'm4v';
  return 'mp4';
}

function parseMvhdDuration(bytes: Uint8Array, box: BoxHeader): number {
  const p = box.contentStart;
  if (p + 4 > box.end) return 0;
  const version = bytes[p];
  if (version === 1) {
    if (p + 32 > box.end) return 0;
    const timescale = readUint32BE(bytes, p + 20);
    const duration = readUint64BE(bytes, p + 24);
    return timescale > 0 ? duration / timescale : 0;
  }
  if (p + 20 > box.end) return 0;
  const timescale = readUint32BE(bytes, p + 12);
  const duration = readUint32BE(bytes, p + 16);
  return timescale > 0 ? duration / timescale : 0;
}

function parseTkhd(bytes: Uint8Array, box: BoxHeader): { trackId: number; width: number; height: number } {
  const p = box.contentStart;
  if (p + 4 > box.end) return { trackId: 0, width: 0, height: 0 };
  const version = bytes[p];
  if (version === 1) {
    if (p + 96 > box.end) return { trackId: 0, width: 0, height: 0 };
    const trackId = readUint32BE(bytes, p + 20);
    const width = readUint32BE(bytes, p + 88) >>> 16;
    const height = readUint32BE(bytes, p + 92) >>> 16;
    return { trackId, width, height };
  }
  if (p + 84 > box.end) return { trackId: 0, width: 0, height: 0 };
  const trackId = readUint32BE(bytes, p + 12);
  const width = readUint32BE(bytes, p + 76) >>> 16;
  const height = readUint32BE(bytes, p + 80) >>> 16;
  return { trackId, width, height };
}

function parseMdhd(bytes: Uint8Array, box: BoxHeader): { durationSeconds: number; language: string } {
  const p = box.contentStart;
  if (p + 4 > box.end) return { durationSeconds: 0, language: 'und' };
  const version = bytes[p];
  if (version === 1) {
    if (p + 34 > box.end) return { durationSeconds: 0, language: 'und' };
    const timescale = readUint32BE(bytes, p + 20);
    const duration = readUint64BE(bytes, p + 24);
    const lang = decodeIso639Language(readUint16BE(bytes, p + 32));
    return { durationSeconds: timescale > 0 ? duration / timescale : 0, language: lang };
  }
  if (p + 22 > box.end) return { durationSeconds: 0, language: 'und' };
  const timescale = readUint32BE(bytes, p + 12);
  const duration = readUint32BE(bytes, p + 16);
  const lang = decodeIso639Language(readUint16BE(bytes, p + 20));
  return { durationSeconds: timescale > 0 ? duration / timescale : 0, language: lang };
}

function parseHdlr(bytes: Uint8Array, box: BoxHeader): TrackKind {
  const p = box.contentStart;
  if (p + 12 > box.end) return 'other';
  const handler = readAscii(bytes, p + 8, 4);
  if (handler === 'vide') return 'video';
  if (handler === 'soun') return 'audio';
  if (handler === 'sbtl' || handler === 'text' || handler === 'subt') return 'subtitle';
  return 'other';
}

function parseStsd(
  bytes: Uint8Array,
  box: BoxHeader,
  kind: TrackKind,
): {
  codec: string;
  width: number;
  height: number;
  channelCount: number;
  bitDepth: number;
  sampleRateHz: number;
} {
  const p = box.contentStart;
  if (p + 16 > box.end) {
    return { codec: '', width: 0, height: 0, channelCount: 0, bitDepth: 0, sampleRateHz: 0 };
  }
  const entryCount = readUint32BE(bytes, p + 4);
  if (entryCount < 1) {
    return { codec: '', width: 0, height: 0, channelCount: 0, bitDepth: 0, sampleRateHz: 0 };
  }
  const entryHdr = readBoxHeader(bytes, p + 8, box.end);
  if (!entryHdr) {
    return { codec: '', width: 0, height: 0, channelCount: 0, bitDepth: 0, sampleRateHz: 0 };
  }
  const codec = entryHdr.type;
  const e = entryHdr.contentStart;
  let width = 0;
  let height = 0;
  let channelCount = 0;
  let bitDepth = 0;
  let sampleRateHz = 0;

  if (kind === 'video' && e + 28 <= entryHdr.end) {
    width = readUint16BE(bytes, e + 24);
    height = readUint16BE(bytes, e + 26);
  } else if (kind === 'audio' && e + 28 <= entryHdr.end) {
    channelCount = readUint16BE(bytes, e + 16);
    bitDepth = readUint16BE(bytes, e + 18);
    sampleRateHz = readUint32BE(bytes, e + 24) >>> 16;
  }

  return { codec, width, height, channelCount, bitDepth, sampleRateHz };
}

function parseStsz(bytes: Uint8Array, box: BoxHeader): { sampleCount: number; totalBytes: number; valid: boolean } {
  const p = box.contentStart;
  if (p + 12 > box.end) return { sampleCount: 0, totalBytes: 0, valid: false };
  const sampleSize = readUint32BE(bytes, p + 4);
  const sampleCount = readUint32BE(bytes, p + 8);

  if (sampleSize > 0) {
    return {
      sampleCount,
      totalBytes: sampleSize * sampleCount,
      valid: true,
    };
  }

  const tableStart = p + 12;
  const maxEntries = Math.floor((box.end - tableStart) / 4);
  const count = Math.min(sampleCount, maxEntries);
  let sum = 0;
  for (let i = 0; i < count; i += 1) {
    sum += readUint32BE(bytes, tableStart + i * 4);
  }
  return {
    sampleCount,
    totalBytes: sum,
    valid: count === sampleCount,
  };
}

function isEbmlHeader(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x1a &&
    bytes[1] === 0x45 &&
    bytes[2] === 0xdf &&
    bytes[3] === 0xa3
  );
}

function isAviHeader(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 12 &&
    readAscii(bytes, 0, 4) === 'RIFF' &&
    readAscii(bytes, 8, 4) === 'AVI '
  );
}

function findAsciiSignature(bytes: Uint8Array, needle: string, limit: number): number {
  const max = Math.min(bytes.length, limit) - needle.length;
  for (let i = 0; i <= max; i += 1) {
    let matched = true;
    for (let j = 0; j < needle.length; j += 1) {
      if (bytes[i + j] !== needle.charCodeAt(j)) {
        matched = false;
        break;
      }
    }
    if (matched) return i;
  }
  return -1;
}

function inspectEbmlBuffer(
  bytes: Uint8Array,
  fileName: string,
  totalFileSize: number,
): MediaAudioReport {
  const scanLimit = Math.min(bytes.length, 512 * 1024);
  const isWebm = findAsciiSignature(bytes, 'webm', Math.min(bytes.length, 128)) >= 0;
  const format: ContainerFormat = isWebm ? 'webm' : 'mkv';
  const majorBrand = isWebm ? 'webm' : 'matroska';

  const tracks: MediaTrack[] = [];
  let nextId = 1;

  const videoCodecs = ['V_VP9', 'V_VP8', 'V_AV1', 'V_MPEG4/ISO/AVC', 'V_MPEGH/ISO/HEVC'];
  for (const vc of videoCodecs) {
    if (findAsciiSignature(bytes, vc, scanLimit) >= 0) {
      tracks.push({
        id: nextId,
        kind: 'video',
        codec: vc,
        codecLabel: resolveCodecLabel(vc, 'video'),
        durationSeconds: 0,
        width: 0,
        height: 0,
        sampleRateHz: 0,
        channelCount: 0,
        bitDepth: 0,
        language: 'und',
        sampleCount: 0,
        estimatedBytes: Math.round(totalFileSize * 0.92),
        estimatedBitrateKbps: 0,
        shareFraction: 0.92,
      });
      nextId += 1;
      break;
    }
  }

  const audioCodecs = [
    'A_OPUS',
    'A_VORBIS',
    'A_AAC',
    'A_FLAC',
    'A_MPEG/L3',
    'A_AC3',
    'A_EAC3',
    'A_PCM/INT/LIT',
    'A_ALAC',
  ];
  for (const ac of audioCodecs) {
    if (findAsciiSignature(bytes, ac, scanLimit) >= 0) {
      tracks.push({
        id: nextId,
        kind: 'audio',
        codec: ac,
        codecLabel: resolveCodecLabel(ac, 'audio'),
        durationSeconds: 0,
        width: 0,
        height: 0,
        sampleRateHz: ac === 'A_OPUS' ? 48000 : 0,
        channelCount: 0,
        bitDepth: 0,
        language: 'und',
        sampleCount: 0,
        estimatedBytes: Math.round(totalFileSize * 0.06),
        estimatedBitrateKbps: 0,
        shareFraction: 0.06,
      });
      nextId += 1;
    }
  }

  const primaryAudio = tracks.find((t) => t.kind === 'audio');
  const videoBytes = tracks.filter((t) => t.kind === 'video').reduce((a, b) => a + b.estimatedBytes, 0);
  const audioBytes = tracks.filter((t) => t.kind === 'audio').reduce((a, b) => a + b.estimatedBytes, 0);
  const overheadBytes = Math.max(0, totalFileSize - videoBytes - audioBytes);

  return {
    fileName,
    fileSizeBytes: totalFileSize,
    format,
    majorBrand,
    isIsoBmff: false,
    isDemo: false,
    durationSeconds: 0,
    width: 0,
    height: 0,
    hasAudio: Boolean(primaryAudio),
    videoBytes,
    audioBytes,
    subtitleBytes: 0,
    otherBytes: 0,
    overheadBytes,
    totalBitrateKbps: 0,
    audioBitrateKbps: 0,
    audioShareFraction: totalFileSize > 0 ? audioBytes / totalFileSize : 0,
    sampleSizeMethod: tracks.length > 0 ? 'estimated' : 'none',
    totalBoxes: 0,
    topBoxes: [],
    tracks,
    primaryAudioCodec: primaryAudio?.codec ?? '',
    primaryAudioSampleRate: primaryAudio?.sampleRateHz ?? 0,
    primaryAudioChannels: primaryAudio?.channelCount ?? 0,
  };
}

export function inspectMediaAudioTracks(
  bytes: Uint8Array,
  options: { fileName?: string; totalFileSize?: number; isDemo?: boolean } = {},
): InspectResult {
  const fileName = options.fileName ?? 'video.mp4';
  const totalFileSize = options.totalFileSize ?? bytes.length;

  if (bytes.length === 0 || totalFileSize === 0) {
    return { ok: false, error: 'emptyFile' };
  }

  if (isEbmlHeader(bytes)) {
    return { ok: true, value: inspectEbmlBuffer(bytes, fileName, totalFileSize) };
  }

  if (isAviHeader(bytes)) {
    return {
      ok: true,
      value: {
        fileName,
        fileSizeBytes: totalFileSize,
        format: 'avi',
        majorBrand: 'AVI ',
        isIsoBmff: false,
        isDemo: false,
        durationSeconds: 0,
        width: 0,
        height: 0,
        hasAudio: true,
        videoBytes: 0,
        audioBytes: 0,
        subtitleBytes: 0,
        otherBytes: 0,
        overheadBytes: totalFileSize,
        totalBitrateKbps: 0,
        audioBitrateKbps: 0,
        audioShareFraction: 0,
        sampleSizeMethod: 'none',
        totalBoxes: 0,
        topBoxes: [],
        tracks: [],
        primaryAudioCodec: '',
        primaryAudioSampleRate: 0,
        primaryAudioChannels: 0,
      },
    };
  }

  const firstHdr = readBoxHeader(bytes, 0, bytes.length);
  if (!firstHdr) {
    return { ok: false, error: 'invalidContainer' };
  }

  const topBoxes: BoxSummary[] = [];
  let pos = 0;
  let guard = 0;
  let totalBoxes = 0;
  let majorBrand = 'isom';
  let foundIsoBox = false;
  let moovBox: BoxHeader | null = null;
  let truncated = false;

  while (pos + 8 <= bytes.length && guard < 1024) {
    guard += 1;
    const hdr = readBoxHeader(bytes, pos, bytes.length);
    if (!hdr) break;

    if (hdr.type === 'ftyp' || hdr.type === 'moov' || hdr.type === 'mdat' || hdr.type === 'free') {
      foundIsoBox = true;
    }

    const inBoundsEnd = Math.min(bytes.length, hdr.end);
    const childCount = hdr.end <= bytes.length ? countNestedBoxes(bytes, hdr) : 0;
    topBoxes.push({
      type: hdr.type,
      offset: hdr.offset,
      size: hdr.size,
      headerSize: hdr.headerSize,
      isExtended: hdr.isExtended,
      childCount,
    });
    totalBoxes += 1 + childCount;

    if (hdr.type === 'ftyp' && hdr.contentStart + 4 <= inBoundsEnd) {
      majorBrand = readAscii(bytes, hdr.contentStart, 4);
    }
    if (hdr.type === 'moov') {
      moovBox = hdr;
      if (hdr.end > bytes.length) {
        truncated = true;
      }
    }

    if (hdr.end > bytes.length) {
      break;
    }
    pos = hdr.end;
  }

  if (!foundIsoBox) {
    return { ok: false, error: 'invalidContainer' };
  }

  if (truncated && !moovBox) {
    return { ok: false, error: 'truncatedBox' };
  }

  let movieDuration = 0;
  const tracks: MediaTrack[] = [];
  let hasStsz = false;

  if (moovBox && moovBox.end <= bytes.length) {
    const moovChildren = listChildBoxes(bytes, moovBox.contentStart, moovBox.end);
    const mvhd = findChild(moovChildren, 'mvhd');
    if (mvhd) {
      movieDuration = parseMvhdDuration(bytes, mvhd);
    }

    const trakBoxes = moovChildren.filter((b) => b.type === 'trak');
    for (let i = 0; i < trakBoxes.length; i += 1) {
      const trak = trakBoxes[i];
      const trakChildren = listChildBoxes(bytes, trak.contentStart, trak.end);
      const tkhd = findChild(trakChildren, 'tkhd');
      const mdia = findChild(trakChildren, 'mdia');

      const tkhdInfo = tkhd ? parseTkhd(bytes, tkhd) : { trackId: i + 1, width: 0, height: 0 };
      let kind: TrackKind = 'other';
      let durationSeconds = movieDuration;
      let language = 'und';
      let codec = '';
      let width = tkhdInfo.width;
      let height = tkhdInfo.height;
      let sampleRateHz = 0;
      let channelCount = 0;
      let bitDepth = 0;
      let sampleCount = 0;
      let estimatedBytes = 0;

      if (mdia) {
        const mdiaChildren = listChildBoxes(bytes, mdia.contentStart, mdia.end);
        const mdhd = findChild(mdiaChildren, 'mdhd');
        if (mdhd) {
          const parsedMdhd = parseMdhd(bytes, mdhd);
          if (parsedMdhd.durationSeconds > 0) durationSeconds = parsedMdhd.durationSeconds;
          language = parsedMdhd.language;
        }
        const hdlr = findChild(mdiaChildren, 'hdlr');
        if (hdlr) {
          kind = parseHdlr(bytes, hdlr);
        }
        const minf = findChild(mdiaChildren, 'minf');
        if (minf) {
          const minfChildren = listChildBoxes(bytes, minf.contentStart, minf.end);
          const stbl = findChild(minfChildren, 'stbl');
          if (stbl) {
            const stblChildren = listChildBoxes(bytes, stbl.contentStart, stbl.end);
            const stsd = findChild(stblChildren, 'stsd');
            if (stsd) {
              const info = parseStsd(bytes, stsd, kind);
              codec = info.codec;
              if (info.width > 0) width = info.width;
              if (info.height > 0) height = info.height;
              channelCount = info.channelCount;
              bitDepth = info.bitDepth;
              sampleRateHz = info.sampleRateHz;
            }
            const stsz = findChild(stblChildren, 'stsz');
            if (stsz) {
              const sz = parseStsz(bytes, stsz);
              sampleCount = sz.sampleCount;
              estimatedBytes = sz.totalBytes;
              if (sz.totalBytes > 0) hasStsz = true;
            }
          }
        }
      }

      const estimatedBitrateKbps =
        durationSeconds > 0 && estimatedBytes > 0 ? (estimatedBytes * 8) / durationSeconds / 1000 : 0;

      tracks.push({
        id: tkhdInfo.trackId || i + 1,
        kind,
        codec,
        codecLabel: resolveCodecLabel(codec, kind),
        durationSeconds,
        width,
        height,
        sampleRateHz,
        channelCount,
        bitDepth,
        language,
        sampleCount,
        estimatedBytes,
        estimatedBitrateKbps,
        shareFraction: totalFileSize > 0 ? estimatedBytes / totalFileSize : 0,
      });
    }
  }

  const videoByteList: number[] = tracks.filter((t) => t.kind === 'video').map((t) => t.estimatedBytes);
  const audioByteList: number[] = tracks.filter((t) => t.kind === 'audio').map((t) => t.estimatedBytes);
  const subtitleByteList: number[] = tracks.filter((t) => t.kind === 'subtitle').map((t) => t.estimatedBytes);
  const otherByteList: number[] = tracks.filter((t) => t.kind === 'other').map((t) => t.estimatedBytes);

  const videoBytes = videoByteList.reduce((acc, n) => acc + n, 0);
  const audioBytes = audioByteList.reduce((acc, n) => acc + n, 0);
  const subtitleBytes = subtitleByteList.reduce((acc, n) => acc + n, 0);
  const otherBytes = otherByteList.reduce((acc, n) => acc + n, 0);
  const knownSum = videoBytes + audioBytes + subtitleBytes + otherBytes;
  const overheadBytes = Math.max(0, totalFileSize - knownSum);

  const maxTrackDur = tracks.reduce((max, t) => (t.durationSeconds > max ? t.durationSeconds : max), 0);
  const durationSeconds = movieDuration > 0 ? movieDuration : maxTrackDur;
  const primaryVideo = tracks.find((t) => t.kind === 'video');
  const primaryAudio = tracks.find((t) => t.kind === 'audio');
  const audioBitrateList: number[] = tracks
    .filter((t) => t.kind === 'audio')
    .map((t) => t.estimatedBitrateKbps);
  const audioBitrateKbps = audioBitrateList.reduce((acc, n) => acc + n, 0);
  const totalBitrateKbps =
    durationSeconds > 0 ? (totalFileSize * 8) / durationSeconds / 1000 : 0;

  return {
    ok: true,
    value: {
      fileName,
      fileSizeBytes: totalFileSize,
      format: detectIsoFormat(majorBrand, fileName),
      majorBrand,
      isIsoBmff: true,
      isDemo: Boolean(options.isDemo),
      durationSeconds,
      width: primaryVideo?.width ?? 0,
      height: primaryVideo?.height ?? 0,
      hasAudio: tracks.some((t) => t.kind === 'audio'),
      videoBytes,
      audioBytes,
      subtitleBytes,
      otherBytes,
      overheadBytes,
      totalBitrateKbps,
      audioBitrateKbps,
      audioShareFraction: totalFileSize > 0 ? audioBytes / totalFileSize : 0,
      sampleSizeMethod: hasStsz ? 'stsz' : truncated ? 'none' : tracks.length > 0 ? 'estimated' : 'none',
      totalBoxes,
      topBoxes,
      tracks,
      primaryAudioCodec: primaryAudio?.codec ?? '',
      primaryAudioSampleRate: primaryAudio?.sampleRateHz ?? 0,
      primaryAudioChannels: primaryAudio?.channelCount ?? 0,
    },
  };
}

// ============================================================
// Audio DSP, Waveform, Normalization, and PCM WAV Encoding
// ============================================================

export function sliceChannels(
  channels: readonly Float32Array[],
  sampleRate: number,
  startSec: number,
  endSec: number,
): Float32Array[] {
  if (channels.length === 0 || sampleRate <= 0) return [];
  const totalSamples = channels[0].length;
  const totalDur = totalSamples / sampleRate;
  const clampedStart = Math.max(0, Math.min(totalDur, startSec));
  const clampedEnd = Math.max(clampedStart, Math.min(totalDur, endSec));
  const startIdx = Math.floor(clampedStart * sampleRate);
  const endIdx = Math.max(startIdx, Math.min(totalSamples, Math.round(clampedEnd * sampleRate)));
  return channels.map((ch) => ch.slice(startIdx, endIdx));
}

export function downmixToMono(channels: readonly Float32Array[]): Float32Array {
  if (channels.length === 0) return new Float32Array(0);
  if (channels.length === 1) return channels[0].slice();
  const len = channels[0].length;
  const out = new Float32Array(len);
  const inv = 1 / channels.length;
  for (let i = 0; i < len; i += 1) {
    let sum = 0;
    for (let c = 0; c < channels.length; c += 1) {
      sum += channels[c][i] ?? 0;
    }
    out[i] = sum * inv;
  }
  return out;
}

export function resampleLinear(
  samples: Float32Array,
  srcRate: number,
  dstRate: number,
): Float32Array {
  if (samples.length === 0 || srcRate <= 0 || dstRate <= 0 || srcRate === dstRate) {
    return samples.slice();
  }
  const ratio = srcRate / dstRate;
  const outLength = Math.max(1, Math.round(samples.length / ratio));
  const out = new Float32Array(outLength);
  const lastIdx = samples.length - 1;
  for (let i = 0; i < outLength; i += 1) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const s0 = samples[Math.min(lastIdx, idx)];
    const s1 = samples[Math.min(lastIdx, idx + 1)];
    out[i] = s0 + (s1 - s0) * frac;
  }
  return out;
}

export function applyFade(
  samples: Float32Array,
  sampleRate: number,
  fadeInSec: number,
  fadeOutSec: number,
): Float32Array {
  const out = samples.slice();
  const len = out.length;
  if (len === 0 || sampleRate <= 0) return out;

  const rawIn = Math.max(0, Math.round(fadeInSec * sampleRate));
  const rawOut = Math.max(0, Math.round(fadeOutSec * sampleRate));
  const sum = rawIn + rawOut;
  const scale = sum > len && sum > 0 ? len / sum : 1;
  const fadeInSamples = Math.floor(rawIn * scale);
  const fadeOutSamples = Math.floor(rawOut * scale);

  for (let i = 0; i < fadeInSamples; i += 1) {
    const gain = fadeInSamples > 1 ? i / (fadeInSamples - 1) : 1;
    out[i] *= gain;
  }
  for (let i = 0; i < fadeOutSamples; i += 1) {
    const idx = len - 1 - i;
    const gain = fadeOutSamples > 1 ? i / (fadeOutSamples - 1) : 1;
    out[idx] *= gain;
  }
  return out;
}

export function linearToDbfs(linear: number): number {
  if (!Number.isFinite(linear) || linear <= 1e-6) return -120;
  return Math.max(-120, 20 * Math.log10(linear));
}

export function analyzeAudioLevels(channels: readonly Float32Array[]): AudioLevelStats {
  if (channels.length === 0 || channels[0].length === 0) {
    return {
      peakLinear: 0,
      peakDbfs: -120,
      rmsLinear: 0,
      rmsDbfs: -120,
      clippingSamples: 0,
      sampleCount: 0,
    };
  }
  let peak = 0;
  let sumSq = 0;
  let clippingSamples = 0;
  let totalCount = 0;

  for (const ch of channels) {
    for (let i = 0; i < ch.length; i += 1) {
      const s = ch[i];
      const abs = Math.abs(s);
      if (abs > peak) peak = abs;
      if (abs >= 0.9999) clippingSamples += 1;
      sumSq += s * s;
      totalCount += 1;
    }
  }

  const rms = totalCount > 0 ? Math.sqrt(sumSq / totalCount) : 0;
  return {
    peakLinear: peak,
    peakDbfs: linearToDbfs(peak),
    rmsLinear: rms,
    rmsDbfs: linearToDbfs(rms),
    clippingSamples,
    sampleCount: channels[0].length,
  };
}

export function normalizeChannels(
  channels: readonly Float32Array[],
  targetDbfs: number = NORMALIZE_TARGET_DBFS,
): { channels: Float32Array[]; gainDb: number; appliedGainLinear: number } {
  const stats = analyzeAudioLevels(channels);
  if (stats.peakLinear <= 1e-6) {
    return {
      channels: channels.map((c) => c.slice()),
      gainDb: 0,
      appliedGainLinear: 1,
    };
  }
  const targetLinear = Math.pow(10, targetDbfs / 20);
  const gainLinear = targetLinear / stats.peakLinear;
  const gainDb = 20 * Math.log10(gainLinear);
  const out = channels.map((ch) => {
    const scaled = new Float32Array(ch.length);
    for (let i = 0; i < ch.length; i += 1) {
      scaled[i] = Math.max(-1, Math.min(1, ch[i] * gainLinear));
    }
    return scaled;
  });
  return {
    channels: out,
    gainDb,
    appliedGainLinear: gainLinear,
  };
}

export function generateWaveformPeaks(
  channels: readonly Float32Array[],
  barCount: number = WAVEFORM_BARS,
): number[] {
  const count = Math.max(1, Math.floor(barCount));
  if (channels.length === 0 || channels[0].length === 0) {
    return Array.from({ length: count }, () => 0);
  }
  const len = channels[0].length;
  const peaks = new Array<number>(count).fill(0);
  for (let b = 0; b < count; b += 1) {
    const start = Math.floor((b * len) / count);
    const end = Math.max(start + 1, Math.floor(((b + 1) * len) / count));
    let maxAmp = 0;
    for (const ch of channels) {
      for (let i = start; i < end && i < ch.length; i += 1) {
        const a = Math.abs(ch[i]);
        if (a > maxAmp) maxAmp = a;
      }
    }
    peaks[b] = Math.min(1, maxAmp);
  }
  return peaks;
}

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i += 1) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

export function encodeWavPcm16(
  channels: readonly Float32Array[],
  sampleRate: number,
): Uint8Array<ArrayBuffer> {
  const numChannels = Math.max(1, channels.length);
  const frameCount = channels.length > 0 ? channels[0].length : 0;
  const rate = Math.max(1, Math.round(sampleRate));
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = rate * blockAlign;
  const dataSize = frameCount * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < frameCount; i += 1) {
    for (let c = 0; c < numChannels; c += 1) {
      const sample = Math.max(-1, Math.min(1, channels[c][i] ?? 0));
      const pcm = sample < 0 ? Math.round(sample * 32768) : Math.round(sample * 32767);
      view.setInt16(offset, Math.max(-32768, Math.min(32767, pcm)), true);
      offset += 2;
    }
  }
  return new Uint8Array(buffer);
}

export function encodeWavPcm24(
  channels: readonly Float32Array[],
  sampleRate: number,
): Uint8Array<ArrayBuffer> {
  const numChannels = Math.max(1, channels.length);
  const frameCount = channels.length > 0 ? channels[0].length : 0;
  const rate = Math.max(1, Math.round(sampleRate));
  const bytesPerSample = 3;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = rate * blockAlign;
  const dataSize = frameCount * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 24, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < frameCount; i += 1) {
    for (let c = 0; c < numChannels; c += 1) {
      const sample = Math.max(-1, Math.min(1, channels[c][i] ?? 0));
      const pcm = sample < 0 ? Math.round(sample * 8388608) : Math.round(sample * 8388607);
      const clamped = Math.max(-8388608, Math.min(8388607, pcm));
      view.setUint8(offset, clamped & 0xff);
      view.setUint8(offset + 1, (clamped >> 8) & 0xff);
      view.setUint8(offset + 2, (clamped >> 16) & 0xff);
      offset += 3;
    }
  }
  return new Uint8Array(buffer);
}

export function processAndEncodeWav(
  inputChannels: readonly Float32Array[],
  inputSampleRate: number,
  options: ExtractOptions,
): ProcessedAudioResult {
  const sliced = sliceChannels(inputChannels, inputSampleRate, options.startSec, options.endSec);
  const rawStats = analyzeAudioLevels(sliced);

  const mixed: Float32Array[] = options.mono
    ? [downmixToMono(sliced)]
    : sliced.map((ch) => ch.slice());

  const resampled = mixed.map((ch) =>
    resampleLinear(ch, inputSampleRate, options.targetSampleRate),
  );

  let working = resampled;
  let gainDb = 0;
  if (options.normalize) {
    const norm = normalizeChannels(working, options.targetDbfs ?? NORMALIZE_TARGET_DBFS);
    working = norm.channels;
    gainDb = norm.gainDb;
  }

  const faded = working.map((ch) =>
    applyFade(ch, options.targetSampleRate, options.fadeInSec, options.fadeOutSec),
  );

  const processedStats = analyzeAudioLevels(faded);
  const waveform = generateWaveformPeaks(faded, WAVEFORM_BARS);
  const wavBytes =
    options.bitDepth === 24
      ? encodeWavPcm24(faded, options.targetSampleRate)
      : encodeWavPcm16(faded, options.targetSampleRate);
  const durationSeconds =
    faded.length > 0 && options.targetSampleRate > 0 ? faded[0].length / options.targetSampleRate : 0;

  return {
    channels: faded,
    sampleRate: options.targetSampleRate,
    durationSeconds,
    waveform,
    rawStats,
    processedStats,
    gainDb,
    wavBytes,
  };
}

// ============================================================
// Output File Size & Savings Calculator
// ============================================================

export function calculateFormatEstimates(
  originalVideoBytes: number,
  durationSec: number,
  channels: number = 2,
  sampleRate: number = 48000,
): SizeEstimate[] {
  const safeDur = Math.max(0, durationSec);
  const safeCh = Math.max(1, Math.min(2, Math.round(channels)));
  const safeRate = Math.max(8000, Math.round(sampleRate));
  const safeOrig = Math.max(0, originalVideoBytes);

  const makeRow = (id: SizeEstimateId, lossless: boolean, kbps: number, bytes: number): SizeEstimate => {
    const ratio = safeOrig > 0 ? bytes / safeOrig : 0;
    const savingsFraction = safeOrig > 0 ? 1 - ratio : 0;
    return {
      id,
      lossless,
      kbps,
      bytes,
      ratioOfOriginal: ratio,
      savingsFraction,
    };
  };

  const wav16Bytes = 44 + Math.round(safeDur * safeRate) * safeCh * 2;
  const wav24Bytes = 44 + Math.round(safeDur * safeRate) * safeCh * 3;
  const wav16Kbps = Math.round((safeRate * safeCh * 16) / 1000);
  const wav24Kbps = Math.round((safeRate * safeCh * 24) / 1000);

  return [
    makeRow('wav16', true, wav16Kbps, wav16Bytes),
    makeRow('wav24', true, wav24Kbps, wav24Bytes),
    makeRow('mp3_128', false, 128, Math.round((safeDur * 128 * 1000) / 8)),
    makeRow('mp3_192', false, 192, Math.round((safeDur * 192 * 1000) / 8)),
    makeRow('mp3_320', false, 320, Math.round((safeDur * 320 * 1000) / 8)),
    makeRow('m4a_128', false, 128, Math.round((safeDur * 128 * 1000) / 8)),
    makeRow('m4a_256', false, 256, Math.round((safeDur * 256 * 1000) / 8)),
    makeRow('opus_96', false, 96, Math.round((safeDur * 96 * 1000) / 8)),
    makeRow('opus_160', false, 160, Math.round((safeDur * 160 * 1000) / 8)),
  ];
}

// ============================================================
// Built-in Binary Demo MP4 & Synthetic Musical Clip
// ============================================================

function concatBytes(parts: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const lengths: number[] = parts.map((p) => p.byteLength);
  const total = lengths.reduce((a, b) => a + b, 0);
  const buf = new ArrayBuffer(total);
  const out = new Uint8Array(buf);
  let pos = 0;
  for (const part of parts) {
    out.set(part, pos);
    pos += part.byteLength;
  }
  return out;
}

function makeBox(type: string, payload: Uint8Array): Uint8Array<ArrayBuffer> {
  const buf = new ArrayBuffer(8 + payload.byteLength);
  const view = new DataView(buf);
  view.setUint32(0, 8 + payload.byteLength, false);
  writeAscii(view, 4, type);
  new Uint8Array(buf).set(payload, 8);
  return new Uint8Array(buf);
}

function makeFtypBox(majorBrand: string): Uint8Array<ArrayBuffer> {
  const buf = new ArrayBuffer(16);
  const view = new DataView(buf);
  writeAscii(view, 0, majorBrand);
  view.setUint32(4, 512, false);
  writeAscii(view, 8, 'isom');
  writeAscii(view, 12, 'mp42');
  return makeBox('ftyp', new Uint8Array(buf));
}

function makeMvhdBox(durationSec: number): Uint8Array<ArrayBuffer> {
  const buf = new ArrayBuffer(100);
  const view = new DataView(buf);
  view.setUint32(12, 1000, false);
  view.setUint32(16, Math.round(durationSec * 1000), false);
  return makeBox('mvhd', new Uint8Array(buf));
}

function makeTkhdBox(trackId: number, width: number, height: number): Uint8Array<ArrayBuffer> {
  const buf = new ArrayBuffer(84);
  const view = new DataView(buf);
  view.setUint32(12, trackId, false);
  view.setUint32(76, (width << 16) >>> 0, false);
  view.setUint32(80, (height << 16) >>> 0, false);
  return makeBox('tkhd', new Uint8Array(buf));
}

function makeMdhdBox(timescale: number, durationSec: number): Uint8Array<ArrayBuffer> {
  const buf = new ArrayBuffer(24);
  const view = new DataView(buf);
  view.setUint32(12, timescale, false);
  view.setUint32(16, Math.round(durationSec * timescale), false);
  // 'eng' packed ISO 639-2
  const eng = ((5 << 10) | (14 << 5) | 7) & 0x7fff;
  view.setUint16(20, eng, false);
  return makeBox('mdhd', new Uint8Array(buf));
}

function makeHdlrBox(handlerType: string): Uint8Array<ArrayBuffer> {
  const buf = new ArrayBuffer(24);
  const view = new DataView(buf);
  writeAscii(view, 8, handlerType);
  return makeBox('hdlr', new Uint8Array(buf));
}

function makeVideoStsdBox(codec: string, width: number, height: number): Uint8Array<ArrayBuffer> {
  const entry = new ArrayBuffer(78);
  const ev = new DataView(entry);
  ev.setUint16(24, width, false);
  ev.setUint16(26, height, false);
  const sampleBox = makeBox(codec, new Uint8Array(entry));

  const header = new Uint8Array(8);
  new DataView(header.buffer).setUint32(4, 1, false);
  return makeBox('stsd', concatBytes([header, sampleBox]));
}

function makeAudioStsdBox(
  codec: string,
  channels: number,
  bitDepth: number,
  sampleRateHz: number,
): Uint8Array<ArrayBuffer> {
  const entry = new ArrayBuffer(28);
  const ev = new DataView(entry);
  ev.setUint16(16, channels, false);
  ev.setUint16(18, bitDepth, false);
  ev.setUint32(24, (sampleRateHz << 16) >>> 0, false);
  const sampleBox = makeBox(codec, new Uint8Array(entry));

  const header = new Uint8Array(8);
  new DataView(header.buffer).setUint32(4, 1, false);
  return makeBox('stsd', concatBytes([header, sampleBox]));
}

function makeSubtitleStsdBox(codec: string): Uint8Array<ArrayBuffer> {
  const sampleBox = makeBox(codec, new Uint8Array(12));
  const header = new Uint8Array(8);
  new DataView(header.buffer).setUint32(4, 1, false);
  return makeBox('stsd', concatBytes([header, sampleBox]));
}

function makeConstantStszBox(sampleSize: number, sampleCount: number): Uint8Array<ArrayBuffer> {
  const buf = new ArrayBuffer(12);
  const view = new DataView(buf);
  view.setUint32(4, sampleSize, false);
  view.setUint32(8, sampleCount, false);
  return makeBox('stsz', new Uint8Array(buf));
}

export function buildDemoMp4Bytes(): Uint8Array<ArrayBuffer> {
  const videoTrack = makeBox(
    'trak',
    concatBytes([
      makeTkhdBox(1, DEMO_VIDEO_WIDTH, DEMO_VIDEO_HEIGHT),
      makeBox(
        'mdia',
        concatBytes([
          makeMdhdBox(30000, DEMO_DURATION_SECONDS),
          makeHdlrBox('vide'),
          makeBox(
            'minf',
            makeBox(
              'stbl',
              concatBytes([
                makeVideoStsdBox('avc1', DEMO_VIDEO_WIDTH, DEMO_VIDEO_HEIGHT),
                makeConstantStszBox(52500, 240), // 12,600,000 bytes (12.60 Mbps)
              ]),
            ),
          ),
        ]),
      ),
    ]),
  );

  const audioTrack = makeBox(
    'trak',
    concatBytes([
      makeTkhdBox(2, 0, 0),
      makeBox(
        'mdia',
        concatBytes([
          makeMdhdBox(DEMO_SAMPLE_RATE, DEMO_DURATION_SECONDS),
          makeHdlrBox('soun'),
          makeBox(
            'minf',
            makeBox(
              'stbl',
              concatBytes([
                makeAudioStsdBox('mp4a', DEMO_CHANNELS, 16, DEMO_SAMPLE_RATE),
                makeConstantStszBox(500, 384), // 192,000 bytes (192 kbps)
              ]),
            ),
          ),
        ]),
      ),
    ]),
  );

  const subtitleTrack = makeBox(
    'trak',
    concatBytes([
      makeTkhdBox(3, 0, 0),
      makeBox(
        'mdia',
        concatBytes([
          makeMdhdBox(1000, DEMO_DURATION_SECONDS),
          makeHdlrBox('sbtl'),
          makeBox(
            'minf',
            makeBox(
              'stbl',
              concatBytes([
                makeSubtitleStsdBox('tx3g'),
                makeConstantStszBox(400, 4), // 1,600 bytes
              ]),
            ),
          ),
        ]),
      ),
    ]),
  );

  const ftyp = makeFtypBox('isom');
  const moov = makeBox('moov', concatBytes([makeMvhdBox(DEMO_DURATION_SECONDS), videoTrack, audioTrack, subtitleTrack]));
  const mdat = makeBox('mdat', new Uint8Array(64));
  return concatBytes([ftyp, moov, mdat]);
}

export function buildDemoVideoReport(): MediaAudioReport {
  const bytes = buildDemoMp4Bytes();
  const parsed = inspectMediaAudioTracks(bytes, {
    fileName: DEMO_FILE_NAME,
    totalFileSize: DEMO_TOTAL_FILE_SIZE,
    isDemo: true,
  });
  if (!parsed.ok) {
    throw new Error('Failed to build demo MP4 inspection report');
  }
  return parsed.value;
}

export function generateDemoAudioChannels(
  sampleRate: number = DEMO_SAMPLE_RATE,
  durationSec: number = DEMO_DURATION_SECONDS,
): Float32Array[] {
  const frameCount = Math.max(1, Math.round(sampleRate * durationSec));
  const left = new Float32Array(frameCount);
  const right = new Float32Array(frameCount);

  // Warm 4-chord progression (2s per chord): Am7 -> Fmaj7 -> Cmaj7 -> G6
  const chords = [
    [220.0, 261.63, 329.63, 392.0],
    [174.61, 220.0, 261.63, 329.63],
    [261.63, 329.63, 392.0, 493.88],
    [196.0, 246.94, 293.66, 329.63],
  ];
  const segLen = Math.max(0.5, durationSec / chords.length);

  for (let i = 0; i < frameCount; i += 1) {
    const t = i / sampleRate;
    const chordIdx = Math.min(chords.length - 1, Math.floor(t / segLen));
    const localT = t - chordIdx * segLen;
    const chord = chords[chordIdx];

    // Rhythmic pluck envelope twice per bar
    const beatT = localT % 0.5;
    const pluckEnv = Math.exp(-beatT * 4.5);
    const padEnv = Math.min(1, localT / 0.08) * Math.exp(-localT * 0.45);
    const env = 0.48 * padEnv + 0.34 * pluckEnv;

    let sampleL = 0;
    let sampleR = 0;
    for (let n = 0; n < chord.length; n += 1) {
      const freq = chord[n];
      const phase = 2 * Math.PI * freq * t;
      const tone = Math.sin(phase) * 0.65 + Math.sin(phase * 2) * 0.22 + Math.sin(phase * 3) * 0.08;
      const pan = n / Math.max(1, chord.length - 1); // 0 (L) -> 1 (R)
      const wobble = 0.85 + 0.15 * Math.sin(2 * Math.PI * (0.4 + n * 0.12) * t);
      sampleL += tone * (1 - pan * 0.45) * wobble;
      sampleR += tone * (0.55 + pan * 0.45) * wobble;
    }

    // Gentle master fade in/out for seamless preview
    const masterFadeIn = Math.min(1, t / 0.05);
    const masterFadeOut = Math.min(1, (durationSec - t) / 0.15);
    const masterGain = 0.18 * env * masterFadeIn * masterFadeOut;
    left[i] = Math.max(-1, Math.min(1, sampleL * masterGain));
    right[i] = Math.max(-1, Math.min(1, sampleR * masterGain));
  }

  return [left, right];
}

export function generateDemoAudioWav(
  sampleRate: number = DEMO_SAMPLE_RATE,
  durationSec: number = DEMO_DURATION_SECONDS,
): Uint8Array<ArrayBuffer> {
  const channels = generateDemoAudioChannels(sampleRate, durationSec);
  return encodeWavPcm16(channels, sampleRate);
}

// ============================================================
// Formatting & Copyable FFmpeg CLI Generators
// ============================================================

export function formatTimecode(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe - Math.floor(safe)) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function formatTimecodeExact(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

export function formatDbfs(dbfs: number): string {
  if (!Number.isFinite(dbfs) || dbfs <= -119.9) return '-∞ dBFS';
  return `${dbfs.toFixed(1)} dBFS`;
}

export function formatBitrateKbps(kbps: number): string {
  if (!Number.isFinite(kbps) || kbps <= 0) return '—';
  if (kbps >= 1000) return `${(kbps / 1000).toFixed(2)} Mbps`;
  return `${Math.round(kbps)} kbps`;
}

export function buildExtractedFileName(sourceFileName: string, extension: string): string {
  const cleanExt = extension.replace(/^\.+/, '').toLowerCase() || 'wav';
  const trimmed = sourceFileName.trim() || 'video.mp4';
  const lastDot = trimmed.lastIndexOf('.');
  const base = lastDot > 0 ? trimmed.slice(0, lastDot) : trimmed;
  return `${base}-audio.${cleanExt}`;
}

function escapeDoubleQuotes(text: string): string {
  return text.replace(/"/g, '\\"');
}

export function extensionForDemuxCodec(codec: string): string {
  const c = codec.trim();
  if (c === 'mp4a' || c === 'alac' || c === 'A_AAC' || c === 'A_ALAC') return 'm4a';
  if (c === 'Opus' || c === 'opus' || c === 'A_OPUS') return 'opus';
  if (c === 'fLaC' || c === 'A_FLAC') return 'flac';
  if (c === 'ac-3' || c === 'A_AC3') return 'ac3';
  if (c === 'ec-3' || c === 'A_EAC3') return 'eac3';
  if (c === 'mp3 ' || c === '.mp3' || c === 'A_MPEG/L3') return 'mp3';
  if (c === 'sowt' || c === 'twos' || c === 'lpcm' || c === 'in24' || c === 'in32' || c === 'fl32' || c === 'A_PCM/INT/LIT') return 'wav';
  if (c === 'A_VORBIS') return 'ogg';
  return 'mka';
}

export function buildFfmpegDemuxCommand(
  sourceFileName: string,
  audioCodec: string = '',
  trim?: { startSec: number; endSec: number; totalDurationSec: number },
): string {
  const ext = extensionForDemuxCodec(audioCodec);
  const input = escapeDoubleQuotes(sourceFileName.trim() || 'input.mp4');
  const output = escapeDoubleQuotes(buildExtractedFileName(sourceFileName, ext));
  const trimFlags = buildTrimFlags(trim);
  return `ffmpeg -i "${input}"${trimFlags} -vn -acodec copy "${output}"`;
}

function buildTrimFlags(trim?: { startSec: number; endSec: number; totalDurationSec: number }): string {
  if (!trim) return '';
  const hasStart = trim.startSec > 0.05;
  const hasEnd = trim.totalDurationSec > 0 && trim.endSec > trim.startSec + 0.05 && trim.endSec < trim.totalDurationSec - 0.05;
  const parts: string[] = [];
  if (hasStart) parts.push(`-ss ${trim.startSec.toFixed(2)}`);
  if (hasEnd) parts.push(`-to ${trim.endSec.toFixed(2)}`);
  return parts.length > 0 ? ' ' + parts.join(' ') : '';
}

export function buildFfmpegTranscodeCommand(
  sourceFileName: string,
  format: CliTranscodeFormat,
  options: {
    mono?: boolean;
    sampleRate?: number;
    normalize?: boolean;
    trim?: { startSec: number; endSec: number; totalDurationSec: number };
  } = {},
): string {
  const input = escapeDoubleQuotes(sourceFileName.trim() || 'input.mp4');
  const trimFlags = buildTrimFlags(options.trim);
  const rateFlag = options.sampleRate ? ` -ar ${Math.round(options.sampleRate)}` : '';
  const chFlag = options.mono ? ' -ac 1' : '';
  const normFlag = options.normalize ? ' -af loudnorm=I=-16:TP=-1:LRA=11' : '';

  let codecFlags = '';
  let ext = 'mp3';
  switch (format) {
    case 'mp3-192':
      codecFlags = '-c:a libmp3lame -b:a 192k';
      ext = 'mp3';
      break;
    case 'mp3-320':
      codecFlags = '-c:a libmp3lame -b:a 320k';
      ext = 'mp3';
      break;
    case 'wav16':
      codecFlags = '-c:a pcm_s16le';
      ext = 'wav';
      break;
    case 'wav24':
      codecFlags = '-c:a pcm_s24le';
      ext = 'wav';
      break;
    case 'm4a-256':
      codecFlags = '-c:a aac -b:a 256k';
      ext = 'm4a';
      break;
    case 'opus-128':
      codecFlags = '-c:a libopus -b:a 128k';
      ext = 'opus';
      break;
    case 'flac':
      codecFlags = '-c:a flac';
      ext = 'flac';
      break;
  }

  const output = escapeDoubleQuotes(buildExtractedFileName(sourceFileName, ext));
  return `ffmpeg -i "${input}"${trimFlags} -vn ${codecFlags}${rateFlag}${chFlag}${normFlag} "${output}"`;
}

export function pickSupportedAudioRecorderMime(
  isSupported: (mime: string) => boolean,
  preference: 'webm-opus' | 'm4a-aac',
): { mimeType: string; ext: string } | null {
  const candidates =
    preference === 'm4a-aac'
      ? [
          { mimeType: 'audio/mp4;codecs=mp4a.40.2', ext: 'm4a' },
          { mimeType: 'audio/mp4', ext: 'm4a' },
          { mimeType: 'audio/webm;codecs=opus', ext: 'webm' },
          { mimeType: 'audio/webm', ext: 'webm' },
        ]
      : [
          { mimeType: 'audio/webm;codecs=opus', ext: 'webm' },
          { mimeType: 'audio/webm', ext: 'webm' },
          { mimeType: 'audio/ogg;codecs=opus', ext: 'ogg' },
          { mimeType: 'audio/mp4', ext: 'm4a' },
        ];
  for (const c of candidates) {
    if (isSupported(c.mimeType)) return c;
  }
  return null;
}
