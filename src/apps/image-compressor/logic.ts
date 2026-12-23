// The longest side must be a whole number of pixels from 1 to 8192, the largest canvas the tool draws.
export function isLongestSide(value: string): boolean {
  return Number.isInteger(+value) && +value >= 1 && +value <= 8192;
}

// Output size for a longest side. A photo is only ever shrunk, and each edge keeps at least 1 px.
export function fitSize(
  width: number,
  height: number,
  longestSide: number,
): { width: number; height: number } {
  const scale = Math.min(1, longestSide / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

// Whole-number percentage of bytes removed by a re-encode. Zero or less means
// no saving. A zero or invalid original size returns 0 instead of NaN.
export function savingPercent(originalBytes: number, outputBytes: number): number {
  if (!(originalBytes > 0) || !Number.isFinite(outputBytes)) return 0;
  const percent = Math.round(100 * (1 - outputBytes / originalBytes));
  // Only an empty output is a full saving. A non-empty output is capped at 99% so the label never implies a zero-byte file.
  return outputBytes > 0 ? Math.min(percent, 99) : percent;
}

// Size-row label. A saving that rounds to 0% (or an output that grows) shows the
// no-saving text instead of a misleading "−0%".
export function savingLabel(originalBytes: number, outputBytes: number, noSaving: string): string {
  const percent = savingPercent(originalBytes, outputBytes);
  return percent > 0 ? '\u2212' + percent + '%' : noSaving;
}

// Width and height from the first bytes of a JPEG, PNG or WebP file, read without decoding any
// pixels. Returns null when the header is missing or unrecognised, so the caller can fall back to
// decoding the file. Every read is bounds-checked, so truncated or hostile input returns null.
export function imageDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  const ascii = (at: number) => String.fromCharCode(...bytes.subarray(at, at + 4));
  const u16be = (at: number) => (bytes[at] << 8) | bytes[at + 1];
  const u16le = (at: number) => bytes[at] | (bytes[at + 1] << 8);
  const u24le = (at: number) => bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16);
  const u32be = (at: number) =>
    ((bytes[at] << 24) | (bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3]) >>> 0;
  const u32le = (at: number) =>
    ((bytes[at + 3] << 24) | (bytes[at + 2] << 16) | (bytes[at + 1] << 8) | bytes[at]) >>> 0;
  const size = (width: number, height: number) => (width > 0 && height > 0 ? { width, height } : null);

  // PNG: an 8-byte signature, then the IHDR chunk, which holds width and height as 32-bit values.
  if (bytes.length >= 24 && u32be(0) === 0x89504e47 && u32be(4) === 0x0d0a1a0a && ascii(12) === 'IHDR') {
    return size(u32be(16), u32be(20));
  }

  // WebP: a RIFF container whose first chunk is VP8 (lossy), VP8L (lossless) or VP8X (extended).
  if (bytes.length >= 20 && ascii(0) === 'RIFF' && ascii(8) === 'WEBP') {
    const chunk = ascii(12);
    if (
      chunk === 'VP8 ' &&
      bytes.length >= 30 &&
      bytes[23] === 0x9d &&
      bytes[24] === 0x01 &&
      bytes[25] === 0x2a
    ) {
      return size(u16le(26) & 0x3fff, u16le(28) & 0x3fff);
    }
    if (chunk === 'VP8L' && bytes.length >= 25 && bytes[20] === 0x2f) {
      const packed = u32le(21);
      return size((packed & 0x3fff) + 1, ((packed >>> 14) & 0x3fff) + 1);
    }
    if (chunk === 'VP8X' && bytes.length >= 30) {
      return size(u24le(24) + 1, u24le(27) + 1);
    }
    return null;
  }

  // JPEG: walk the marker segments up to the first frame header (SOF0 to SOF15, except DHT, JPG
  // and DAC). Its payload holds the height, then the width, as 16-bit big-endian numbers.
  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let at = 2;
    while (at + 4 <= bytes.length) {
      if (bytes[at] !== 0xff) return null;
      const marker = bytes[at + 1];
      if (marker === 0xff) {
        at += 1; // fill byte before a marker
      } else if (marker === 0x01 || marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7)) {
        at += 2; // standalone marker with no length field
      } else {
        // The image or the scan ends before any frame header, so there is nothing to read.
        if (marker === 0xd9 || marker === 0xda) return null;
        const length = u16be(at + 2);
        if (length < 2) return null;
        const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
        if (isFrame) return at + 9 <= bytes.length ? size(u16be(at + 7), u16be(at + 5)) : null;
        at += 2 + length;
      }
    }
  }
  return null;
}
