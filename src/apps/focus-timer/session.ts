// Pure helpers for the focus timer. Clock state and rendering stay in App.tsx.

export type PresetWords = { focus: string; break: string; min: string };

// Accessible name for a preset button. It starts with the visible "25 / 5" so
// speech-input users can say the label, then says what each number measures.
export function presetLabel(focusMin: number, breakMin: number, words: PresetWords): string {
  const focus = `${words.focus} ${focusMin} ${words.min}`;
  const rest = `${words.break} ${breakMin} ${words.min}`;
  return `${focusMin} / ${breakMin}, ${focus}, ${rest}`;
}
