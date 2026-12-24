/**
 * Locale-aware number reading for typed amounts and sorted lists.
 *
 * Group and decimal separators come from Intl for the given BCP 47 tag, so "1,5" reads as 1.5 in
 * Italian or Dutch, "1.250,5" reads as 1250.5 there, and "1,250.5" reads as 1250.5 in English.
 *
 * A group is one to three digits that do not start with 0, then groups of exactly three digits.
 * A dot is read as a group mark where the locale uses it ("1.250" is 1250 in Italian). Where
 * neither the group mark nor the decimal mark is a dot (French, Portuguese for Portugal), a dot is
 * also a group mark, so "1.000" reads as one thousand there. A dot that does not form a valid group
 * is a decimal point: "1.5" is 1.5 in Italian, "0.250" is 0.25 and "1000.000" is 1000. Each number
 * uses one group mark only, so "1 000.000" is not a number. Only ASCII digits are read. Functions
 * return null for text that is not a number, so callers decide how to report it. Nothing is sent or
 * stored.
 */

export type NumberSeparators = { group: string; decimal: string };

type CompiledLocale = {
  separators: NumberSeparators;
  groupRe: RegExp;
  full: RegExp;
  leading: RegExp;
};

const DEFAULT_SEPARATORS: NumberSeparators = { group: ',', decimal: '.' };
const SPACE_GROUPS = [' ', '\u00A0', '\u202F'];
const PLAIN_DECIMAL = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
const PLAIN_DOT_PREFIX = /^\s*([+-]?\d+\.\d+)/;
const BARE_INTEGER = /^[+-]?\d+$/;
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
  const groupPatterns = [
    SPACE_GROUPS.includes(separators.group)
      ? `[${SPACE_GROUPS.join('')}]`
      : escapeRegExp(separators.group),
  ];
  // Where neither mark is a dot, a dot also groups digits: "1.000" is one thousand in French.
  if (separators.group !== '.' && separators.decimal !== '.') {
    groupPatterns.push('\\.');
  }
  const decimalPattern = escapeRegExp(separators.decimal);
  // Each form uses one group mark only. The first group has one to three digits and no leading 0,
  // so "0.250" is a decimal and never a group.
  const grouped = groupPatterns.map((pattern) => `[1-9]\\d{0,2}(?:${pattern}\\d{3})+`);
  const body = `(?:${grouped.join('|')}|\\d+)?(?:${decimalPattern}\\d+)?`;

  const compiled: CompiledLocale = {
    separators,
    groupRe: new RegExp(groupPatterns.join('|'), 'g'),
    full: new RegExp(`^[+-]?${body}$`),
    // Not followed by another digit, so "1.5000" is not read as the group "1.500" plus a stray 0.
    leading: new RegExp(`^\\s*([+-]?${body})(?!\\d)`),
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
  if (BARE_INTEGER.test(token) && /^\.\d/.test(rest)) {
    // A bare integer followed by a dot and digits: the dot is a decimal point, because it does not
    // form a group (for example "1.5 kg" in Italian).
    const plain = PLAIN_DOT_PREFIX.exec(text);
    if (plain) return finiteOrNull(Number(plain[1]));
  }
  return toNumber(token, compiled);
}

function finiteOrNull(value: number): number | null {
  return Number.isFinite(value) ? value : null;
}
