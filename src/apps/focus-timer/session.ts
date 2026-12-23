// Pure helpers for the focus timer. Clock state and rendering stay in App.tsx.

export type PresetWords = { focus: string; break: string; min: string };

// Accessible name for a preset button. It starts with the visible "25 / 5" so
// speech-input users can say the label, then says what each number measures.
export function presetLabel(focusMin: number, breakMin: number, words: PresetWords): string {
  const focus = `${words.focus} ${focusMin} ${words.min}`;
  const rest = `${words.break} ${breakMin} ${words.min}`;
  return `${focusMin} / ${breakMin}, ${focus}, ${rest}`;
}

// A session field is usable only as plain digits for a whole number of minutes from 1 to 180.
// JavaScript would also read "1e2" and "0x10" as numbers, which a timer field should not accept.
export function isSessionMinutes(value: string): boolean {
  return /^\d+$/.test(value) && +value >= 1 && +value <= 180;
}
