export function recipe(grams: number, ratio: number) {
  if (!(grams >= 5 && grams <= 100 && ratio >= 10 && ratio <= 22)) return null;
  // Trim binary float noise before rounding: 8.2 × 12.5 is 102.49999999999999 and must give 103.
  const total = Math.round(Number((grams * ratio).toFixed(6)));
  return [Math.round(grams * 3), Math.round(total / 2), Math.round(total * 0.75), total];
}
