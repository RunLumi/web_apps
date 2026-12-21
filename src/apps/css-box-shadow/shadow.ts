export const initial = { x: 0, y: 12, blur: 28, spread: -6, alpha: 24, color: '#102a43', inset: false };
export type Shadow = typeof initial;
export const ranges = { x: [-60, 60], y: [-60, 60], blur: [0, 120], spread: [-40, 40], alpha: [0, 100] };
export type Dimension = keyof typeof ranges;
export const dimensions = Object.keys(ranges) as Dimension[];
export const serialize = (s: Shadow) =>
  [...dimensions.map((k) => s[k]), s.color.slice(1), Number(s.inset)].join(',');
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
/** An empty fragment means the defaults. A malformed link shows the defaults and is flagged. */
export function stateFromHash(hash: string): { shadow: Shadow; invalid: boolean } {
  if (!hash) return { shadow: initial, invalid: false };
  const shadow = parseHash(hash);
  return shadow ? { shadow, invalid: false } : { shadow: initial, invalid: true };
}
export function css(s: Shadow) {
  const rgb = [1, 3, 5].map((i) => parseInt(s.color.slice(i, i + 2), 16)).join(' ');
  return (
    (s.inset ? 'inset ' : '') + `${s.x}px ${s.y}px ${s.blur}px ${s.spread}px rgb(${rgb} / ${s.alpha}%)`
  );
}
