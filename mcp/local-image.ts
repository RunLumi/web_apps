import type { ImageArgs } from './tools.ts';
export async function localImage({ base64, format, edge, quality }: ImageArgs) {
  const source = Buffer.from(base64, 'base64');
  if (
    source.length > 20000000 ||
    !(
      source.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' ||
      source.subarray(0, 3).toString('hex') === 'ffd8ff' ||
      (source.toString('latin1', 0, 4) === 'RIFF' && source.toString('latin1', 8, 12) === 'WEBP')
    )
  )
    throw Error();
  const { default: sharp } = await import('sharp');
  const image = sharp(source, { limitInputPixels: 24000000 });
  const meta = await image.metadata();
  if ((meta.pages ?? 1) > 1) throw Error();
  image.autoOrient().resize(edge, edge, { fit: 'inside', withoutEnlargement: true });
  if (format === 'jpeg') image.flatten({ background: '#fff' });
  const { data, info } = await image.toFormat(format, { quality }).toBuffer({ resolveWithObject: true });
  if (data.length > 20000000) throw Error();
  return {
    base64: data.toString('base64'),
    format,
    width: info.width,
    height: info.height,
    bytes: data.length,
  };
}
