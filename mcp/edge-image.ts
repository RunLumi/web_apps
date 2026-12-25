import { PhotonImage, resize, SamplingFilter } from '@cf-wasm/photon/workerd';
import { imageSize } from 'image-size';
import { Buffer } from 'node:buffer';
import type { ImageArgs } from './tools.ts';

export function edgeImage({ base64, edge, quality, format }: ImageArgs) {
  const input = Buffer.from(base64, 'base64');
  if (input.length > 524288) throw Error();
  const { width, height, type, orientation } = imageSize(input);
  if (
    !['png', 'jpg', 'webp'].includes(type ?? '') ||
    !width ||
    !height ||
    width * height > 1000000 ||
    (orientation && orientation !== 1) ||
    (type === 'png' && input.includes('acTL')) ||
    (type === 'webp' && input.includes('ANIM'))
  )
    throw Error();
  const original = PhotonImage.new_from_byteslice(input);
  try {
    if (original.get_width() !== width || original.get_height() !== height) throw Error();
    const scale = Math.min(1, edge / Math.max(width, height));
    const w = Math.max(1, Math.round(width * scale)),
      h = Math.max(1, Math.round(height * scale));
    const result = resize(original, w, h, SamplingFilter.Triangle);
    try {
      const bytes = format === 'webp' ? result.get_bytes_webp() : jpeg(result, w, h, quality);
      if (bytes.length > 524288) throw Error();
      return {
        width: w,
        height: h,
        bytes: bytes.length,
        format,
        base64: Buffer.from(bytes).toString('base64'),
      };
    } finally {
      result.free();
    }
  } finally {
    original.free();
  }
}
function jpeg(image: PhotonImage, w: number, h: number, quality: number) {
  const pixels = image.get_raw_pixels();
  for (let i = 0; i < pixels.length; i += 4) {
    const alpha = pixels[i + 3] / 255;
    for (let c = i; c < i + 3; c++) pixels[c] = Math.round(pixels[c] * alpha + 255 * (1 - alpha));
    pixels[i + 3] = 255;
  }
  const opaque = new PhotonImage(pixels, w, h);
  try {
    return opaque.get_bytes_jpeg(quality);
  } finally {
    opaque.free();
  }
}
