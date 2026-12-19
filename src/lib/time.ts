export function time(seconds: number) {
  const total = Math.round(seconds);
  const pad = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(total / 3600);
  return (h ? h + ':' : '') + pad(Math.floor(total / 60) % 60) + ':' + pad(total % 60);
}
