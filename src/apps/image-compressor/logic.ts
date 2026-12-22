// Whole-number percentage of bytes removed by a re-encode. Zero or less means
// no saving. A zero or invalid original size returns 0 instead of NaN.
export function savingPercent(originalBytes: number, outputBytes: number): number {
  if (!(originalBytes > 0) || !Number.isFinite(outputBytes)) return 0;
  return Math.round(100 * (1 - outputBytes / originalBytes));
}

// Size-row label. A saving that rounds to 0% (or an output that grows) shows the
// no-saving text instead of a misleading "−0%".
export function savingLabel(originalBytes: number, outputBytes: number, noSaving: string): string {
  const percent = savingPercent(originalBytes, outputBytes);
  return percent > 0 ? '\u2212' + percent + '%' : noSaving;
}
