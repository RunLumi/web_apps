/**
 * Cuts text to at most `max` UTF-16 code units, for previews. If the cut would fall between the
 * two halves of an emoji or other surrogate pair, it steps back one unit so the preview never
 * ends in a broken character.
 */
export function clipText(text: string, max: number): string {
  if (text.length <= max) return text;
  const last = text.charCodeAt(max - 1);
  return text.slice(0, last >= 0xd800 && last <= 0xdbff ? max - 1 : max);
}
