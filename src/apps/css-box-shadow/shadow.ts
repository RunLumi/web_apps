export const initial = { x: 0, y: 12, blur: 28, spread: -6, alpha: 24, color: '#102a43', inset: false };
export type Shadow = typeof initial;
export const MAX_LAYERS = 6;
export const ranges = { x: [-60, 60], y: [-60, 60], blur: [0, 120], spread: [-40, 40], alpha: [0, 100] };
export type Dimension = keyof typeof ranges;
export const dimensions = Object.keys(ranges) as Dimension[];
export const serialize = (s: Shadow) =>
  [...dimensions.map((k) => s[k]), s.color.slice(1), Number(s.inset)].join(',');
export const serializeLayers = (layers: readonly Shadow[]) => layers.map(serialize).join(';');
export function moveLayer(layers: readonly Shadow[], from: number, to: number): Shadow[] {
  const next = [...layers];
  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from < 0 ||
    to < 0 ||
    from >= next.length ||
    to >= next.length ||
    from === to
  ) {
    return next;
  }
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}
export function parseHash(hash: string): Shadow | null {
  const fields = hash.split(',');
  if (fields.length !== 7 || !/^[0-9a-f]{6}$/i.test(fields[5]) || !/^[01]$/.test(fields[6])) return null;
  const s = { ...initial, color: '#' + fields[5], inset: fields[6] === '1' };
  for (const [i, key] of dimensions.entries()) {
    const n = Number(fields[i]);
    if (!/^-?\d{1,3}$/.test(fields[i]) || n < ranges[key][0] || n > ranges[key][1]) return null;
    s[key] = n;
  }
  return s;
}
export function parseLayersHash(hash: string): Shadow[] | null {
  if (!hash || hash.length > 240) return null;
  const parts = hash.split(';');
  if (parts.length > MAX_LAYERS) return null;
  const parsed: Shadow[] = [];
  for (const part of parts) {
    const layer = parseHash(part);
    if (!layer) return null;
    parsed.push(layer);
  }
  return parsed;
}
/** An empty fragment means the defaults. A malformed link shows the defaults and is flagged. */
export function stateFromHash(hash: string): { shadow: Shadow; invalid: boolean } {
  if (!hash) return { shadow: initial, invalid: false };
  const shadow = parseHash(hash);
  return shadow ? { shadow, invalid: false } : { shadow: initial, invalid: true };
}
export function layersFromHash(hash: string): { layers: Shadow[]; invalid: boolean } {
  if (!hash) return { layers: [initial], invalid: false };
  const layers = parseLayersHash(hash);
  return layers ? { layers, invalid: false } : { layers: [initial], invalid: true };
}
export function css(s: Shadow) {
  const rgb = [1, 3, 5].map((i) => parseInt(s.color.slice(i, i + 2), 16)).join(' ');
  return (
    (s.inset ? 'inset ' : '') + `${s.x}px ${s.y}px ${s.blur}px ${s.spread}px rgb(${rgb} / ${s.alpha}%)`
  );
}
export const cssLayers = (layers: readonly Shadow[]) => layers.map(css).join(', ');
