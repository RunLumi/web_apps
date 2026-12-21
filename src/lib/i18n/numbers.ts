/**
 * Locale-aware number reading for typed amounts and sorted lists.
 *
 * Group and decimal separators come from Intl for the given BCP 47 tag, so "1,5" reads as 1.5 in
 * Italian or Dutch, "1.250,5" reads as 1250.5 there, and "1,250.5" reads as 1250.5 in English.
 * A plain dot that is not a valid group in the locale still reads as a decimal point ("1.5" in
 * Italian is 1.5). Only ASCII digits are read. Functions return null for text that is not a
 * number, so callers decide how to report it. Nothing is sent or stored.
 */

export type NumberSeparators = { group: string; decimal: string };

type CompiledLocale = {
  separators: NumberSeparators;
  groupPattern: string;
  groupRe: RegExp;
  full: RegExp;
  leading: RegExp;
};

const DEFAULT_SEPARATORS: NumberSeparators = { group: ',', decimal: '.' };
const SPACE_GROUPS = [' ', '\u00A0', '\u202F'];
const PLAIN_DECIMAL = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
const PLAIN_DOT_PREFIX = /^\s*([+-]?\d+\.\d+)/;
const compiledCache = new Map<string, CompiledLocale>();

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Canonical BCP 47 tag for `locale`, or 'en' when it is missing or not a valid tag. */
export function canonicalLocale(locale: string | undefined): string {
  try {
    return Intl.getCanonicalLocales(locale || 'en')[0] ?? 'en';
  } catch {
    return 'en';
  }
}

function compile(locale: string | undefined): CompiledLocale {
  const tag = canonicalLocale(locale);
  const cached = compiledCache.get(tag);
  if (cached) return cached;

  let separators = DEFAULT_SEPARATORS;
  try {
    const parts = new Intl.NumberFormat(tag).formatToParts(1234567.5);
    const group = parts.find((part) => part.type === 'group')?.value;
    const decimal = parts.find((part) => part.type === 'decimal')?.value;
    if (group && decimal && group !== decimal) {
      separators = { group, decimal };
    }
  } catch {
    // Intl could not describe the locale: keep the English separators.
  }

  // Spaces are accepted as grouping for every space-like group, because keyboards send a plain space.
  const groupPattern = SPACE_GROUPS.includes(separators.group)
    ? `[${SPACE_GROUPS.join('')}]`
    : escapeRegExp(separators.group);
  const decimalPattern = escapeRegExp(separators.decimal);
  const body = `(?:\\d{1,3}(?:${groupPattern}\\d{3})+|\\d+)?(?:${decimalPattern}\\d+)?`;

  const compiled: CompiledLocale = {
    separators,
    groupPattern,
    groupRe: new RegExp(groupPattern, 'g'),
    full: new RegExp(`^[+-]?${body}$`),
    leading: new RegExp(`^\\s*([+-]?${body})`),
  };
  compiledCache.set(tag, compiled);
  return compiled;
}

/** Group and decimal separators the locale uses (English separators when Intl cannot tell). */
export function numberSeparators(locale?: string): NumberSeparators {
  return compile(locale).separators;
}

function toNumber(token: string, compiled: CompiledLocale): number | null {
  const cleaned = token.replace(compiled.groupRe, '').replace(compiled.separators.decimal, '.');
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

/**
 * Reads a whole typed amount such as "1,5", "1.250,5" (Italian) or "1,250.5" (English).
 * Surrounding spaces are ignored. Returns null for empty, partial or non-numeric text.
 */
export function parseLocalizedNumber(raw: string, locale?: string): number | null {
  const text = raw.trim();
  if (!/\d/.test(text)) return null;
  const compiled = compile(locale);
  if (compiled.full.test(text)) {
    return toNumber(text, compiled);
  }
  return PLAIN_DECIMAL.test(text) ? finiteOrNull(Number(text)) : null;
}

/**
 * Reads the number at the start of a line for numeric sorting, using the locale's separators.
 * Returns null when the line does not start with a number.
 */
export function leadingLocalizedNumber(text: string, locale?: string): number | null {
  const compiled = compile(locale);
  const match = compiled.leading.exec(text);
  if (!match) return null;
  const token = match[1];
  if (!/\d/.test(token)) return null;

  const rest = text.slice(match[0].length);
  if (!token.includes(compiled.separators.decimal) && /^\.\d/.test(rest)) {
    // The locale did not take this dot as a group, so it is a decimal point (for example "1.5 kg" in Italian).
    const plain = PLAIN_DOT_PREFIX.exec(text);
    if (plain) return finiteOrNull(Number(plain[1]));
  }
  return toNumber(token, compiled);
}

function finiteOrNull(value: number): number | null {
  return Number.isFinite(value) ? value : null;
}
