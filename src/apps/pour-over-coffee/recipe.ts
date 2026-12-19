export function recipe(grams: number, ratio: number) {
  if (!(grams >= 5 && grams <= 100 && ratio >= 10 && ratio <= 22)) return null;
  const total = Math.round(grams * ratio);
  return [Math.round(grams * 3), Math.round(total / 2), Math.round(total * 0.75), total];
}
