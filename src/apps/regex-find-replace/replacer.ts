export type MatchMode = 'plain' | 'regex';

export type RegexFlags = {
  g: boolean;
  i: boolean;
  m: boolean;
  s: boolean;
  u: boolean;
};

export type ReplaceRule = {
  id: string;
  enabled: boolean;
  find: string;
  replace: string;
  mode: MatchMode;
  wholeWord: boolean;
  flags: RegexFlags;
  interpretEscapes: boolean;
};

export type MatchRecord = {
  index: number;
  ruleIndex: number;
  start: number;
  end: number;
  line: number;
  column: number;
  match: string;
  replacement: string;
  changed: boolean;
  zeroLength: boolean;
};

export type HighlightSegment = {
  text: string;
  matched: boolean;
  matchIndex?: number;
  replacement?: string;
  zeroLength?: boolean;
};

export type RuleErrorCode =
  | 'sourceTooLong'
  | 'tooManyRules'
  | 'patternTooLong'
  | 'outputTooLong'
  | 'invalidRegex';

export type ReplaceWarning = 'matchLimitReached' | 'zeroLengthAdjusted';

export type ReplaceStats = {
  matchesFound: number;
  replacementsMade: number;
  linesChanged: number;
  lengthDelta: number;
  sourceLength: number;
  outputLength: number;
  activeRules: number;
};

export type ReplaceSuccess = {
  ok: true;
  output: string;
  matches: MatchRecord[];
  segments: HighlightSegment[];
  highlightRuleIndex: number | null;
  stats: ReplaceStats;
  warnings: ReplaceWarning[];
  truncated: boolean;
  zeroLengthCount: number;
  perRuleMatches: number[];
};

export type ReplaceFailure = {
  ok: false;
  error: RuleErrorCode;
  ruleIndex?: number;
  detail?: string;
};

export type ReplaceResult = ReplaceSuccess | ReplaceFailure;

export type PresetId =
  | 'stripHtml'
  | 'collapseSpaces'
  | 'swapNames'
  | 'normalizeLineEndings'
  | 'removeBlankLines'
  | 'wrapUrls';

export type PresetDefinition = {
  id: PresetId;
  find: string;
  replace: string;
  mode: MatchMode;
  wholeWord: boolean;
  flags: RegexFlags;
  interpretEscapes: boolean;
};

export const MAX_SOURCE_LENGTH = 500_000;
export const MAX_PATTERN_LENGTH = 10_000;
export const MAX_RULES = 20;
export const DEFAULT_MAX_MATCHES = 10_000;
export const MAX_OUTPUT_LENGTH = 5_000_000;

export const DEFAULT_FLAGS: RegexFlags = {
  g: true,
  i: false,
  m: true,
  s: false,
  u: false,
};

export const DEFAULT_SAMPLE = `Ada Lovelace  <ada@example.com>
Alan Turing   <alan@example.org>
Grace Hopper  <grace@example.net>

Visit https://runlumi.app for more tools.`;

export const DEFAULT_RULE: ReplaceRule = {
  id: 'rule-1',
  enabled: true,
  find: '^(\\w+)\\s+(\\w+)\\s+<([^>]+)>$',
  replace: '$2, $1 ($3)',
  mode: 'regex',
  wholeWord: false,
  flags: { g: true, i: false, m: true, s: false, u: false },
  interpretEscapes: false,
};

export const PRESETS: readonly PresetDefinition[] = [
  {
    id: 'stripHtml',
    find: '<[^>]+>',
    replace: '',
    mode: 'regex',
    wholeWord: false,
    flags: { g: true, i: false, m: false, s: false, u: false },
    interpretEscapes: false,
  },
  {
    id: 'collapseSpaces',
    find: '[ \\t]{2,}',
    replace: ' ',
    mode: 'regex',
    wholeWord: false,
    flags: { g: true, i: false, m: false, s: false, u: false },
    interpretEscapes: false,
  },
  {
    id: 'swapNames',
    find: '^(\\p{L}+)[ \\t]+(\\p{L}+)$',
    replace: '$2, $1',
    mode: 'regex',
    wholeWord: false,
    flags: { g: true, i: false, m: true, s: false, u: true },
    interpretEscapes: false,
  },
  {
    id: 'normalizeLineEndings',
    find: '\\r\\n|\\r',
    replace: '\\n',
    mode: 'regex',
    wholeWord: false,
    flags: { g: true, i: false, m: false, s: false, u: false },
    interpretEscapes: true,
  },
  {
    id: 'removeBlankLines',
    find: '^[ \\t]*\\r?\\n',
    replace: '',
    mode: 'regex',
    wholeWord: false,
    flags: { g: true, i: false, m: true, s: false, u: false },
    interpretEscapes: false,
  },
  {
    id: 'wrapUrls',
    find: 'https?://[^\\s<>"]+',
    replace: '[$&]($&)',
    mode: 'regex',
    wholeWord: false,
    flags: { g: true, i: true, m: false, s: false, u: false },
    interpretEscapes: false,
  },
];

export const ESCAPE_TOKENS: readonly string[] = [
  '\\n',
  '\\t',
  '\\r',
  '\\\\',
  '$&',
  '$1',
  '$2',
  '$<name>',
];

export function createRule(id: string, overrides?: Partial<Omit<ReplaceRule, 'id'>>): ReplaceRule {
  return {
    id,
    enabled: overrides?.enabled ?? true,
    find: overrides?.find ?? '',
    replace: overrides?.replace ?? '',
    mode: overrides?.mode ?? 'regex',
    wholeWord: overrides?.wholeWord ?? false,
    flags: overrides?.flags ? { ...overrides.flags } : { ...DEFAULT_FLAGS },
    interpretEscapes: overrides?.interpretEscapes ?? false,
  };
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function unescapeReplacement(raw: string): string {
  let out = '';
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (ch === '\\' && i + 1 < raw.length) {
      const next = raw[i + 1];
      if (next === 'n') {
        out += '\n';
        i += 1;
        continue;
      }
      if (next === 'r') {
        out += '\r';
        i += 1;
        continue;
      }
      if (next === 't') {
        out += '\t';
        i += 1;
        continue;
      }
      if (next === '\\') {
        out += '\\';
        i += 1;
        continue;
      }
    }
    out += ch;
  }
  return out;
}

export function buildFlagString(flags: RegexFlags, forceUnicode = false): string {
  let out = '';
  if (flags.g) out += 'g';
  if (flags.i) out += 'i';
  if (flags.m) out += 'm';
  if (flags.s) out += 's';
  if (flags.u || forceUnicode) out += 'u';
  return out;
}

export function compileRuleRegex(
  rule: Pick<ReplaceRule, 'find' | 'mode' | 'wholeWord' | 'flags'>,
): { ok: true; regex: RegExp } | { ok: false; error: RuleErrorCode; detail?: string } {
  if (rule.find.length > MAX_PATTERN_LENGTH) {
    return { ok: false, error: 'patternTooLong' };
  }

  let pattern = rule.find;
  let forceUnicode = false;

  if (rule.mode === 'plain') {
    const escaped = escapeRegex(rule.find);
    if (rule.wholeWord) {
      // A combining mark (NFD accent, Indic vowel sign) belongs to the letter or number before
      // it, so it counts as part of that word. Marks after a symbol or emoji do not.
      const wordChar = '[\\p{L}\\p{N}_]';
      const afterWord = `(?<=${wordChar}\\p{M}*)`;
      pattern = `(?<!${wordChar}\\p{M}*)${escaped}(?!${wordChar})(?!${afterWord}\\p{M})`;
      forceUnicode = true;
    } else {
      pattern = escaped;
    }
  }

  const flagStr = buildFlagString(rule.flags, forceUnicode);

  try {
    return { ok: true, regex: new RegExp(pattern, flagStr) };
  } catch (err) {
    return {
      ok: false,
      error: 'invalidRegex',
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

export function applyRegexReplacementTemplate(
  match: RegExpExecArray,
  input: string,
  template: string,
  maxLength: number = MAX_OUTPUT_LENGTH,
): string {
  let out = '';
  const matchText = match[0];
  const matchStart = match.index;
  const matchEnd = matchStart + matchText.length;

  // Stops once past maxLength: repeated $` or $' tokens can outgrow the largest JavaScript string.
  for (let i = 0; i < template.length && out.length <= maxLength; i += 1) {
    const ch = template[i];
    if (ch !== '$' || i + 1 >= template.length) {
      out += ch;
      continue;
    }

    const next = template[i + 1];

    if (next === '$') {
      out += '$';
      i += 1;
      continue;
    }
    if (next === '&') {
      out += matchText;
      i += 1;
      continue;
    }
    if (next === '`') {
      out += input.slice(0, matchStart);
      i += 1;
      continue;
    }
    if (next === "'") {
      out += input.slice(matchEnd);
      i += 1;
      continue;
    }
    if (next === '<') {
      const closeIdx = template.indexOf('>', i + 2);
      if (closeIdx !== -1 && match.groups) {
        const name = template.slice(i + 2, closeIdx);
        out += Object.hasOwn(match.groups, name) ? (match.groups[name] ?? '') : '';
        i = closeIdx;
        continue;
      }
      out += '$';
      continue;
    }
    if (next >= '0' && next <= '9') {
      const twoDigit =
        i + 2 < template.length && template[i + 2] >= '0' && template[i + 2] <= '9'
          ? template.slice(i + 1, i + 3)
          : '';
      if (twoDigit) {
        const num = Number(twoDigit);
        if (num >= 1 && num < match.length) {
          out += match[num] ?? '';
          i += 2;
          continue;
        }
      }
      const singleNum = Number(next);
      if (singleNum >= 1 && singleNum < match.length) {
        out += match[singleNum] ?? '';
        i += 1;
        continue;
      }
      out += '$';
      continue;
    }

    out += '$';
  }

  return out;
}

function buildLineStarts(text: string): number[] {
  const starts = [0];
  for (let i = 0; i < text.length; i += 1) {
    const ch = text.charCodeAt(i);
    if (ch === 13) {
      if (i + 1 < text.length && text.charCodeAt(i + 1) === 10) {
        i += 1;
      }
      starts.push(i + 1);
    } else if (ch === 10) {
      starts.push(i + 1);
    }
  }
  return starts;
}

function getLineCol(lineStarts: readonly number[], offset: number): { line: number; column: number } {
  let low = 0;
  let high = lineStarts.length - 1;
  while (low < high) {
    const mid = (low + high + 1) >> 1;
    if (lineStarts[mid] <= offset) {
      low = mid;
    } else {
      high = mid - 1;
    }
  }
  return { line: low + 1, column: offset - lineStarts[low] + 1 };
}

function advanceIndex(text: string, index: number, unicode: boolean): number {
  if (index >= text.length) return index + 1;
  if (unicode) {
    const cp = text.codePointAt(index);
    if (cp !== undefined && cp > 0xffff) return index + 2;
  }
  return index + 1;
}

// Lines changed, estimated by content: lines are matched by content, not by position, so one
// inserted or removed line does not mark every later line as changed. The result is the larger
// of the unmatched source lines and the unmatched output lines. Lines that only moved (for
// example two swapped lines) are counted by position instead.
function countLinesChanged(source: string, output: string): number {
  if (source === output) return 0;
  const unused = new Map<string, number>();
  const outputLines = output.split('\n');
  for (const line of outputLines) unused.set(line, (unused.get(line) ?? 0) + 1);
  let sourceOnly = 0;
  let matched = 0;
  const sourceLines = source.split('\n');
  for (const line of sourceLines) {
    const count = unused.get(line) ?? 0;
    if (count > 0) {
      unused.set(line, count - 1);
      matched += 1;
    } else {
      sourceOnly += 1;
    }
  }
  const changed = Math.max(sourceOnly, outputLines.length - matched);
  if (changed > 0) return changed;
  // The same lines in another order: count the positions whose line differs.
  let moved = 0;
  for (let i = 0; i < outputLines.length; i += 1) {
    if (outputLines[i] !== sourceLines[i]) moved += 1;
  }
  return moved;
}

function buildSegments(source: string, matches: readonly MatchRecord[]): HighlightSegment[] {
  if (matches.length === 0) {
    return source ? [{ text: source, matched: false }] : [];
  }

  const segments: HighlightSegment[] = [];
  let cursor = 0;

  for (const m of matches) {
    if (m.start > cursor) {
      segments.push({ text: source.slice(cursor, m.start), matched: false });
    }
    if (m.zeroLength) {
      segments.push({
        text: '',
        matched: true,
        matchIndex: m.index,
        replacement: m.replacement,
        zeroLength: true,
      });
      cursor = Math.max(cursor, m.start);
    } else {
      segments.push({
        text: source.slice(m.start, m.end),
        matched: true,
        matchIndex: m.index,
        replacement: m.replacement,
        zeroLength: false,
      });
      cursor = m.end;
    }
  }

  if (cursor < source.length) {
    segments.push({ text: source.slice(cursor), matched: false });
  }

  return segments;
}

function runSingleRule(
  input: string,
  rule: ReplaceRule,
  ruleIndex: number,
  maxMatches: number,
  startGlobalIndex: number,
):
  | {
      ok: true;
      output: string;
      matches: MatchRecord[];
      truncated: boolean;
      zeroLengthCount: number;
    }
  | { ok: false; error: RuleErrorCode; ruleIndex: number; detail?: string } {
  const compiled = compileRuleRegex(rule);
  if (!compiled.ok) {
    return {
      ok: false,
      error: compiled.error,
      ruleIndex,
      detail: compiled.detail,
    };
  }

  const regex = compiled.regex;
  const lineStarts = buildLineStarts(input);
  const template = rule.interpretEscapes ? unescapeReplacement(rule.replace) : rule.replace;
  const parts: string[] = [];
  const matches: MatchRecord[] = [];
  let cursor = 0;
  let zeroLengthCount = 0;
  let truncated = false;
  let outputLength = 0;

  regex.lastIndex = 0;

  while (true) {
    const execResult = regex.exec(input);
    if (!execResult) break;

    if (matches.length >= maxMatches) {
      truncated = true;
      break;
    }

    const start = execResult.index;
    const matchText = execResult[0];
    const end = start + matchText.length;
    const isZero = matchText.length === 0;
    const replacementText =
      rule.mode === 'plain'
        ? template
        : applyRegexReplacementTemplate(execResult, input, template);

    outputLength += start - cursor + replacementText.length;
    if (outputLength > MAX_OUTPUT_LENGTH) {
      return { ok: false, error: 'outputTooLong', ruleIndex };
    }

    const { line, column } = getLineCol(lineStarts, start);

    matches.push({
      index: startGlobalIndex + matches.length,
      ruleIndex,
      start,
      end,
      line,
      column,
      match: matchText,
      replacement: replacementText,
      changed: replacementText !== matchText,
      zeroLength: isZero,
    });

    parts.push(input.slice(cursor, start));
    parts.push(replacementText);
    cursor = end;

    if (!regex.global) break;

    if (isZero) {
      zeroLengthCount += 1;
      const nextIdx = advanceIndex(input, regex.lastIndex, regex.unicode);
      if (nextIdx > input.length) break;
      regex.lastIndex = nextIdx;
    }
  }

  if (outputLength + input.length - cursor > MAX_OUTPUT_LENGTH) {
    return { ok: false, error: 'outputTooLong', ruleIndex };
  }
  parts.push(input.slice(cursor));

  return {
    ok: true,
    output: parts.join(''),
    matches,
    truncated,
    zeroLengthCount,
  };
}

export function runReplaceRules(
  source: string,
  rules: readonly ReplaceRule[],
  maxMatches: number = DEFAULT_MAX_MATCHES,
): ReplaceResult {
  if (source.length > MAX_SOURCE_LENGTH) {
    return { ok: false, error: 'sourceTooLong' };
  }
  if (rules.length > MAX_RULES) {
    return { ok: false, error: 'tooManyRules' };
  }

  const limit = Math.max(1, Math.min(Math.floor(maxMatches), DEFAULT_MAX_MATCHES));
  let current = source;
  const allMatches: MatchRecord[] = [];
  const perRuleMatches: number[] = [];
  let highlightMatches: MatchRecord[] = [];
  let highlightRuleIndex: number | null = null;
  let activeRules = 0;
  let truncated = false;
  let zeroLengthCount = 0;
  const warningSet = new Set<ReplaceWarning>();

  for (let i = 0; i < rules.length; i += 1) {
    const rule = rules[i];
    const ruleNumber = i + 1;

    if (!rule.enabled || rule.find.length === 0) {
      perRuleMatches.push(0);
      continue;
    }

    activeRules += 1;
    const remaining = Math.max(0, limit - allMatches.length);
    // With no budget left the rule still runs: it validates the pattern and reports
    // the limit only if there was a match to skip.
    const res = runSingleRule(current, rule, ruleNumber, remaining, allMatches.length + 1);
    if (!res.ok) {
      return res;
    }

    if (highlightRuleIndex === null) {
      highlightRuleIndex = ruleNumber;
      highlightMatches = res.matches;
    }

    current = res.output;
    perRuleMatches.push(res.matches.length);
    allMatches.push(...res.matches);
    zeroLengthCount += res.zeroLengthCount;

    if (res.zeroLengthCount > 0) {
      warningSet.add('zeroLengthAdjusted');
    }
    if (res.truncated) {
      truncated = true;
      warningSet.add('matchLimitReached');
    }
  }

  const replacementsMade = allMatches.filter((m) => m.changed).length;
  const linesChanged = countLinesChanged(source, current);

  return {
    ok: true,
    output: current,
    matches: allMatches,
    segments: buildSegments(source, highlightMatches),
    highlightRuleIndex,
    stats: {
      matchesFound: allMatches.length,
      replacementsMade,
      linesChanged,
      lengthDelta: current.length - source.length,
      sourceLength: source.length,
      outputLength: current.length,
      activeRules,
    },
    warnings: Array.from(warningSet),
    truncated,
    zeroLengthCount,
    perRuleMatches,
  };
}
