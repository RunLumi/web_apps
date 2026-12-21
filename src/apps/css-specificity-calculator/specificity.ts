export type SpecificityTuple = readonly [number, number, number];

export type TokenKind =
  | 'id'
  | 'class'
  | 'attr'
  | 'pseudo-class'
  | 'pseudo-element'
  | 'type'
  | 'zero'
  | 'combinator'
  | 'syntax';

export type TokenWeight = 'a' | 'b' | 'c' | 'zero' | 'none';

export type TokenNote =
  | 'where-zero'
  | 'is-max'
  | 'not-max'
  | 'has-max'
  | 'nth-of'
  | 'universal'
  | 'comment'
  | 'legacy-pe';

export type SelectorToken = {
  text: string;
  kind: TokenKind;
  weight: TokenWeight;
  note?: TokenNote;
  suppressed?: boolean;
  winningBranch?: boolean;
};

export type SelectorErrorCode =
  | 'empty'
  | 'too-long'
  | 'unbalanced-bracket'
  | 'unbalanced-paren'
  | 'unclosed-string'
  | 'unclosed-comment'
  | 'empty-branch'
  | 'invalid-pseudo'
  | 'invalid-selector';

export type SelectorBranchResult = {
  raw: string;
  specificity: SpecificityTuple;
  tokens: SelectorToken[];
};

export type ParsedSelectorResult = {
  raw: string;
  normalized: string;
  important: boolean;
  specificity: SpecificityTuple;
  branches: SelectorBranchResult[];
  winningBranchIndex: number;
  tokens: SelectorToken[];
  hasZeroWeightPseudo: boolean;
  hasMaxArgPseudo: boolean;
  hasNthOf: boolean;
};

export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

export type SelectorEntry = {
  id: string;
  raw: string;
  important: boolean;
  inline: boolean;
};

export type EvaluatedEntry = {
  id: string;
  raw: string;
  sourceIndex: number;
  order: number;
  effectiveImportant: boolean;
  inline: boolean;
  inlineImportantFromText: boolean;
  ok: boolean;
  error?: SelectorErrorCode;
  specificity: SpecificityTuple;
  numericScore: number;
  parsed?: ParsedSelectorResult;
  rank: number;
  isWinner: boolean;
  tieCount: number;
  tiedBySourceOrder: boolean;
};

export type PresetId = 'bem-vs-utility' | 'where-reset' | 'has-battle';

export type PresetEntry = {
  raw: string;
  important: boolean;
  inline: boolean;
};

export type SpecificityPreset = {
  id: PresetId;
  entries: readonly PresetEntry[];
};

export const MAX_SELECTORS = 12;
export const MAX_SELECTOR_LENGTH = 500;
export const DEFAULT_SINGLE_SELECTOR = '#header .nav > a:is(.active, [aria-current="page"]):hover';

export const PRESETS: readonly SpecificityPreset[] = [
  {
    id: 'bem-vs-utility',
    entries: [
      { raw: '.card__button--primary', important: false, inline: false },
      { raw: '.btn.btn-primary:hover', important: false, inline: false },
      { raw: '.card .actions .btn:hover', important: false, inline: false },
      { raw: '#sidebar .btn', important: false, inline: false },
      { raw: '.btn-override', important: true, inline: false },
    ],
  },
  {
    id: 'where-reset',
    entries: [
      { raw: ':where(html, body, #app) button', important: false, inline: false },
      { raw: ':where(#header .nav a:hover)', important: false, inline: false },
      { raw: 'button', important: false, inline: false },
      { raw: '.btn', important: false, inline: false },
      { raw: ':is(#header, .nav) a', important: false, inline: false },
    ],
  },
  {
    id: 'has-battle',
    entries: [
      { raw: '.card', important: false, inline: false },
      { raw: '.card:has(img)', important: false, inline: false },
      { raw: '.card:has(> .featured)', important: false, inline: false },
      { raw: '.card:not(.disabled, div#locked)', important: false, inline: false },
      { raw: 'main .grid .card:nth-child(2n+1 of .promo, .new)', important: false, inline: false },
    ],
  },
];

const ZERO_SPEC: SpecificityTuple = [0, 0, 0];

const LEGACY_PSEUDO_ELEMENTS: ReadonlySet<string> = new Set([
  'before',
  'after',
  'first-line',
  'first-letter',
]);

const ZERO_ARG_PSEUDO_CLASSES: ReadonlySet<string> = new Set(['where']);

const MAX_ARG_PSEUDO_CLASSES: ReadonlySet<string> = new Set([
  'is',
  'not',
  'has',
  'matches',
  '-webkit-any',
  '-moz-any',
]);

const NTH_OF_PSEUDO_CLASSES: ReadonlySet<string> = new Set(['nth-child', 'nth-last-child']);

const HOST_PSEUDO_CLASSES: ReadonlySet<string> = new Set(['host', 'host-context']);

export function addSpecificity(a: SpecificityTuple, b: SpecificityTuple): SpecificityTuple {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

export function compareSpecificity(a: SpecificityTuple, b: SpecificityTuple): number {
  if (a[0] !== b[0]) return a[0] - b[0];
  if (a[1] !== b[1]) return a[1] - b[1];
  return a[2] - b[2];
}

export function formatSpecificity(spec: SpecificityTuple, inline = false): string {
  if (inline) return '(1,0,0,0)';
  return `(${spec[0]},${spec[1]},${spec[2]})`;
}

export function specificityToWeight(spec: SpecificityTuple): number {
  return spec[0] * 10000 + spec[1] * 100 + spec[2];
}

function isHexDigit(ch: string): boolean {
  return /[0-9a-fA-F]/.test(ch);
}

function isWhitespace(ch: string): boolean {
  return ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\f';
}

function isIdentStart(ch: string): boolean {
  if (!ch) return false;
  const code = ch.codePointAt(0) ?? 0;
  return (
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122) ||
    code === 95 ||
    code === 45 ||
    code >= 128
  );
}

function isIdentChar(ch: string): boolean {
  if (!ch) return false;
  const code = ch.codePointAt(0) ?? 0;
  return isIdentStart(ch) || (code >= 48 && code <= 57);
}

/**
 * Reads a CSS escape sequence starting at `pos` (where input[pos] === '\\').
 * Returns the index immediately after the escape sequence.
 */
function skipEscape(input: string, pos: number): number {
  const len = input.length;
  if (pos + 1 >= len) return len;
  if (isHexDigit(input[pos + 1])) {
    let i = pos + 1;
    let count = 0;
    while (i < len && count < 6 && isHexDigit(input[i])) {
      i += 1;
      count += 1;
    }
    if (i < len && isWhitespace(input[i])) {
      i += 1;
    }
    return i;
  }
  return pos + 2;
}

/**
 * Reads a CSS identifier (supporting backslash escapes) starting at `pos`.
 */
function readIdent(input: string, pos: number): { value: string; end: number } {
  let i = pos;
  const len = input.length;
  while (i < len) {
    const ch = input[i];
    if (ch === '\\') {
      i = skipEscape(input, i);
    } else if (isIdentChar(ch)) {
      i += 1;
    } else {
      break;
    }
  }
  return { value: input.slice(pos, i), end: i };
}

/**
 * Strips trailing `!important` (case-insensitive) if present outside quotes/brackets/parens.
 */
export function extractImportantFlag(raw: string): { selector: string; important: boolean } {
  const trimmed = raw.trim();
  const match = trimmed.match(/\s*!\s*important\s*$/i);
  if (!match || match.index === undefined) {
    return { selector: trimmed, important: false };
  }
  // Ensure the `!` is at top-level depth (not inside quotes, [], (), or /* */)
  let depthParen = 0;
  let depthBracket = 0;
  let quote: string | null = null;
  let inComment = false;
  const bangPos = trimmed.indexOf('!', match.index);
  for (let i = 0; i < bangPos; i += 1) {
    const ch = trimmed[i];
    if (inComment) {
      if (ch === '*' && trimmed[i + 1] === '/') {
        inComment = false;
        i += 1;
      }
      continue;
    }
    if (quote) {
      if (ch === '\\') {
        i = skipEscape(trimmed, i) - 1;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '/' && trimmed[i + 1] === '*') {
      inComment = true;
      i += 1;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '\\') {
      i = skipEscape(trimmed, i) - 1;
    } else if (ch === '(') {
      depthParen += 1;
    } else if (ch === ')') {
      depthParen = Math.max(0, depthParen - 1);
    } else if (ch === '[') {
      depthBracket += 1;
    } else if (ch === ']') {
      depthBracket = Math.max(0, depthBracket - 1);
    }
  }
  if (depthParen === 0 && depthBracket === 0 && !quote && !inComment) {
    return { selector: trimmed.slice(0, match.index).trim(), important: true };
  }
  return { selector: trimmed, important: false };
}

/**
 * Splits a selector list on top-level commas, respecting quotes, escapes, comments, () and [].
 */
function splitTopLevelCommas(
  input: string,
): Result<{ raw: string; start: number; end: number }[], SelectorErrorCode> {
  const parts: { raw: string; start: number; end: number }[] = [];
  let depthParen = 0;
  let depthBracket = 0;
  let quote: string | null = null;
  let inComment = false;
  let start = 0;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (inComment) {
      if (ch === '*' && input[i + 1] === '/') {
        inComment = false;
        i += 1;
      }
      continue;
    }
    if (quote) {
      if (ch === '\\') {
        i = skipEscape(input, i) - 1;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '/' && input[i + 1] === '*') {
      inComment = true;
      i += 1;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '\\') {
      i = skipEscape(input, i) - 1;
    } else if (ch === '(') {
      depthParen += 1;
    } else if (ch === ')') {
      if (depthParen === 0) return { ok: false, error: 'unbalanced-paren' };
      depthParen -= 1;
    } else if (ch === '[') {
      depthBracket += 1;
    } else if (ch === ']') {
      if (depthBracket === 0) return { ok: false, error: 'unbalanced-bracket' };
      depthBracket -= 1;
    } else if (ch === ',' && depthParen === 0 && depthBracket === 0) {
      parts.push({ raw: input.slice(start, i), start, end: i });
      start = i + 1;
    }
  }

  if (inComment) return { ok: false, error: 'unclosed-comment' };
  if (quote) return { ok: false, error: 'unclosed-string' };
  if (depthBracket !== 0) return { ok: false, error: 'unbalanced-bracket' };
  if (depthParen !== 0) return { ok: false, error: 'unbalanced-paren' };

  parts.push({ raw: input.slice(start), start, end: input.length });
  return { ok: true, value: parts };
}

/**
 * Finds the matching closing delimiter (`)` or `]`) starting at the opening index `openPos`.
 */
function findMatchingClose(
  input: string,
  openPos: number,
  openChar: '(' | '[',
  closeChar: ')' | ']',
): Result<number, SelectorErrorCode> {
  let depth = 1;
  let quote: string | null = null;
  let inComment = false;
  for (let i = openPos + 1; i < input.length; i += 1) {
    const ch = input[i];
    if (inComment) {
      if (ch === '*' && input[i + 1] === '/') {
        inComment = false;
        i += 1;
      }
      continue;
    }
    if (quote) {
      if (ch === '\\') {
        i = skipEscape(input, i) - 1;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '/' && input[i + 1] === '*') {
      inComment = true;
      i += 1;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '\\') {
      i = skipEscape(input, i) - 1;
    } else if (ch === openChar) {
      depth += 1;
    } else if (ch === closeChar) {
      depth -= 1;
      if (depth === 0) return { ok: true, value: i };
    }
  }
  if (inComment) return { ok: false, error: 'unclosed-comment' };
  if (quote) return { ok: false, error: 'unclosed-string' };
  return { ok: false, error: openChar === '(' ? 'unbalanced-paren' : 'unbalanced-bracket' };
}

/**
 * Finds top-level `of` keyword inside `:nth-child(An+B of S)` / `:nth-last-child(An+B of S)`.
 * Returns `{ prefix, selectorList }` if found, otherwise null.
 */
function splitNthOf(args: string): { prefix: string; selectorList: string } | null {
  let depthParen = 0;
  let depthBracket = 0;
  let quote: string | null = null;
  let inComment = false;

  for (let i = 0; i < args.length; i += 1) {
    const ch = args[i];
    if (inComment) {
      if (ch === '*' && args[i + 1] === '/') {
        inComment = false;
        i += 1;
      }
      continue;
    }
    if (quote) {
      if (ch === '\\') {
        i = skipEscape(args, i) - 1;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '/' && args[i + 1] === '*') {
      inComment = true;
      i += 1;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '\\') {
      i = skipEscape(args, i) - 1;
    } else if (ch === '(') {
      depthParen += 1;
    } else if (ch === ')') {
      depthParen = Math.max(0, depthParen - 1);
    } else if (ch === '[') {
      depthBracket += 1;
    } else if (ch === ']') {
      depthBracket = Math.max(0, depthBracket - 1);
    } else if (depthParen === 0 && depthBracket === 0) {
      const slice = args.slice(i, i + 2).toLowerCase();
      const prev = i > 0 ? args[i - 1] : '';
      const next = i + 2 < args.length ? args[i + 2] : '';
      if (slice === 'of' && isWhitespace(prev) && isWhitespace(next)) {
        return {
          prefix: args.slice(0, i + 2),
          selectorList: args.slice(i + 2),
        };
      }
    }
  }
  return null;
}

type ParseFlags = {
  hasZeroWeightPseudo: boolean;
  hasMaxArgPseudo: boolean;
  hasNthOf: boolean;
};

type ParseContext = {
  inWhere: boolean;
  suppressed: boolean;
  winningBranch: boolean;
  flags: ParseFlags;
};

function parseSelectorListInternal(
  input: string,
  ctx: ParseContext,
  allowForgivingEmpty: boolean,
): Result<{ branches: SelectorBranchResult[]; winningIndex: number }, SelectorErrorCode> {
  const split = splitTopLevelCommas(input);
  if (!split.ok) return split;

  const branches: SelectorBranchResult[] = [];
  for (const part of split.value) {
    const trimmed = part.raw.trim();
    if (!trimmed) {
      if (allowForgivingEmpty && split.value.length === 1) {
        return {
          ok: true,
          value: {
            branches: [{ raw: '', specificity: ZERO_SPEC, tokens: [] }],
            winningIndex: 0,
          },
        };
      }
      if (allowForgivingEmpty) continue;
      return { ok: false, error: 'empty-branch' };
    }
    const parsed = parseSingleComplexSelector(part.raw, ctx);
    if (!parsed.ok) return parsed;
    branches.push(parsed.value);
  }

  if (branches.length === 0) {
    if (allowForgivingEmpty) {
      return {
        ok: true,
        value: {
          branches: [{ raw: '', specificity: ZERO_SPEC, tokens: [] }],
          winningIndex: 0,
        },
      };
    }
    return { ok: false, error: 'empty-branch' };
  }

  let winningIndex = 0;
  for (let i = 1; i < branches.length; i += 1) {
    if (compareSpecificity(branches[i].specificity, branches[winningIndex].specificity) > 0) {
      winningIndex = i;
    }
  }

  return { ok: true, value: { branches, winningIndex } };
}

function suppressTokens(tokens: SelectorToken[], note?: TokenNote): SelectorToken[] {
  return tokens.map((token) => {
    if (token.kind === 'combinator' || token.kind === 'syntax') return token;
    return {
      ...token,
      weight: note === 'where-zero' ? 'zero' : token.weight,
      suppressed: true,
      winningBranch: false,
      note: token.note ?? note,
    };
  });
}

function markWinningTokens(tokens: SelectorToken[]): SelectorToken[] {
  return tokens.map((token) => {
    if (
      token.kind === 'combinator' ||
      token.kind === 'syntax' ||
      token.suppressed ||
      token.weight === 'zero' ||
      token.weight === 'none'
    ) {
      return token;
    }
    return { ...token, winningBranch: true };
  });
}

function parseSingleComplexSelector(
  raw: string,
  ctx: ParseContext,
): Result<SelectorBranchResult, SelectorErrorCode> {
  const input = raw.trim();
  if (!input) return { ok: false, error: 'empty-branch' };

  let spec: SpecificityTuple = ZERO_SPEC;
  const tokens: SelectorToken[] = [];
  let i = 0;
  const len = input.length;

  const pushSpec = (delta: SpecificityTuple): void => {
    if (!ctx.inWhere) {
      spec = addSpecificity(spec, delta);
    }
  };

  while (i < len) {
    const ch = input[i];

    // Comments /* ... */
    if (ch === '/' && input[i + 1] === '*') {
      const closeIdx = input.indexOf('*/', i + 2);
      if (closeIdx === -1) return { ok: false, error: 'unclosed-comment' };
      tokens.push({
        text: input.slice(i, closeIdx + 2),
        kind: 'zero',
        weight: 'zero',
        note: 'comment',
        suppressed: ctx.suppressed || ctx.inWhere,
      });
      i = closeIdx + 2;
      continue;
    }

    // Whitespace (descendant combinator)
    if (isWhitespace(ch)) {
      let j = i;
      while (j < len && isWhitespace(input[j])) j += 1;
      tokens.push({
        text: input.slice(i, j),
        kind: 'combinator',
        weight: 'none',
      });
      i = j;
      continue;
    }

    // Explicit combinators: >, +, ~, ||
    if (ch === '>' || ch === '+' || ch === '~') {
      tokens.push({ text: ch, kind: 'combinator', weight: 'none' });
      i += 1;
      continue;
    }
    if (ch === '|' && input[i + 1] === '|') {
      tokens.push({ text: '||', kind: 'combinator', weight: 'none' });
      i += 2;
      continue;
    }

    // Universal selector * or namespace prefix *|
    if (ch === '*') {
      if (input[i + 1] === '|') {
        tokens.push({
          text: '*|',
          kind: 'zero',
          weight: 'zero',
          note: 'universal',
          suppressed: ctx.suppressed || ctx.inWhere,
        });
        i += 2;
        continue;
      }
      tokens.push({
        text: '*',
        kind: 'zero',
        weight: 'zero',
        note: 'universal',
        suppressed: ctx.suppressed || ctx.inWhere,
      });
      i += 1;
      continue;
    }

    // Default/empty namespace prefix |
    if (ch === '|') {
      tokens.push({ text: '|', kind: 'syntax', weight: 'none' });
      i += 1;
      continue;
    }

    // ID selector #ident
    if (ch === '#') {
      const ident = readIdent(input, i + 1);
      if (ident.end === i + 1) return { ok: false, error: 'invalid-selector' };
      const text = input.slice(i, ident.end);
      pushSpec([1, 0, 0]);
      tokens.push({
        text,
        kind: 'id',
        weight: ctx.inWhere ? 'zero' : 'a',
        note: ctx.inWhere ? 'where-zero' : undefined,
        suppressed: ctx.suppressed || ctx.inWhere,
        winningBranch: ctx.winningBranch && !ctx.inWhere && !ctx.suppressed,
      });
      i = ident.end;
      continue;
    }

    // Class selector .ident
    if (ch === '.') {
      const ident = readIdent(input, i + 1);
      if (ident.end === i + 1) return { ok: false, error: 'invalid-selector' };
      const text = input.slice(i, ident.end);
      pushSpec([0, 1, 0]);
      tokens.push({
        text,
        kind: 'class',
        weight: ctx.inWhere ? 'zero' : 'b',
        note: ctx.inWhere ? 'where-zero' : undefined,
        suppressed: ctx.suppressed || ctx.inWhere,
        winningBranch: ctx.winningBranch && !ctx.inWhere && !ctx.suppressed,
      });
      i = ident.end;
      continue;
    }

    // Attribute selector [...]
    if (ch === '[') {
      const closeRes = findMatchingClose(input, i, '[', ']');
      if (!closeRes.ok) return closeRes;
      const closeIdx = closeRes.value;
      const text = input.slice(i, closeIdx + 1);
      if (text.trim() === '[]') return { ok: false, error: 'invalid-selector' };
      pushSpec([0, 1, 0]);
      tokens.push({
        text,
        kind: 'attr',
        weight: ctx.inWhere ? 'zero' : 'b',
        note: ctx.inWhere ? 'where-zero' : undefined,
        suppressed: ctx.suppressed || ctx.inWhere,
        winningBranch: ctx.winningBranch && !ctx.inWhere && !ctx.suppressed,
      });
      i = closeIdx + 1;
      continue;
    }

    // Pseudo-element ::ident or ::func(...)
    if (ch === ':' && input[i + 1] === ':') {
      const ident = readIdent(input, i + 2);
      if (ident.end === i + 2) return { ok: false, error: 'invalid-pseudo' };
      const nameLower = ident.value.toLowerCase();
      if (input[ident.end] === '(') {
        const closeRes = findMatchingClose(input, ident.end, '(', ')');
        if (!closeRes.ok) return closeRes;
        const closeIdx = closeRes.value;
        const inner = input.slice(ident.end + 1, closeIdx);
        pushSpec([0, 0, 1]);
        if (nameLower === 'slotted') {
          tokens.push({
            text: `::${ident.value}(`,
            kind: 'pseudo-element',
            weight: ctx.inWhere ? 'zero' : 'c',
            note: ctx.inWhere ? 'where-zero' : undefined,
            suppressed: ctx.suppressed || ctx.inWhere,
          });
          const innerRes = parseSelectorListInternal(
            inner,
            {
              inWhere: ctx.inWhere,
              suppressed: ctx.suppressed,
              winningBranch: ctx.winningBranch,
              flags: ctx.flags,
            },
            false,
          );
          if (!innerRes.ok) return innerRes;
          const winIdx = innerRes.value.winningIndex;
          pushSpec(innerRes.value.branches[winIdx].specificity);
          innerRes.value.branches.forEach((branch, bIdx) => {
            if (bIdx > 0) tokens.push({ text: ', ', kind: 'syntax', weight: 'none' });
            tokens.push(
              ...(bIdx === winIdx
                ? markWinningTokens(branch.tokens)
                : suppressTokens(branch.tokens)),
            );
          });
          tokens.push({ text: ')', kind: 'syntax', weight: 'none' });
        } else {
          tokens.push({
            text: input.slice(i, closeIdx + 1),
            kind: 'pseudo-element',
            weight: ctx.inWhere ? 'zero' : 'c',
            note: ctx.inWhere ? 'where-zero' : undefined,
            suppressed: ctx.suppressed || ctx.inWhere,
          });
        }
        i = closeIdx + 1;
      } else {
        pushSpec([0, 0, 1]);
        tokens.push({
          text: input.slice(i, ident.end),
          kind: 'pseudo-element',
          weight: ctx.inWhere ? 'zero' : 'c',
          note: ctx.inWhere ? 'where-zero' : undefined,
          suppressed: ctx.suppressed || ctx.inWhere,
          winningBranch: ctx.winningBranch && !ctx.inWhere && !ctx.suppressed,
        });
        i = ident.end;
      }
      continue;
    }

    // Pseudo-class :ident or :func(...)
    if (ch === ':') {
      const ident = readIdent(input, i + 1);
      if (ident.end === i + 1) return { ok: false, error: 'invalid-pseudo' };
      const nameLower = ident.value.toLowerCase();

      // Functional pseudo-class :func(...)
      if (input[ident.end] === '(') {
        const closeRes = findMatchingClose(input, ident.end, '(', ')');
        if (!closeRes.ok) return closeRes;
        const closeIdx = closeRes.value;
        const inner = input.slice(ident.end + 1, closeIdx);

        if (ZERO_ARG_PSEUDO_CLASSES.has(nameLower)) {
          ctx.flags.hasZeroWeightPseudo = true;
          tokens.push({
            text: `:${ident.value}(`,
            kind: 'zero',
            weight: 'zero',
            note: 'where-zero',
            suppressed: true,
          });
          const innerRes = parseSelectorListInternal(
            inner,
            {
              inWhere: true,
              suppressed: true,
              winningBranch: false,
              flags: ctx.flags,
            },
            true,
          );
          if (!innerRes.ok) return innerRes;
          innerRes.value.branches.forEach((branch, bIdx) => {
            if (bIdx > 0) tokens.push({ text: ', ', kind: 'syntax', weight: 'none' });
            tokens.push(...suppressTokens(branch.tokens, 'where-zero'));
          });
          tokens.push({ text: ')', kind: 'syntax', weight: 'none' });
          i = closeIdx + 1;
          continue;
        }

        if (MAX_ARG_PSEUDO_CLASSES.has(nameLower)) {
          ctx.flags.hasMaxArgPseudo = true;
          const note: TokenNote =
            nameLower === 'not' ? 'not-max' : nameLower === 'has' ? 'has-max' : 'is-max';
          tokens.push({
            text: `:${ident.value}(`,
            kind: 'zero',
            weight: 'zero',
            note: ctx.inWhere ? 'where-zero' : note,
            suppressed: ctx.suppressed || ctx.inWhere,
          });
          const allowForgiving = nameLower === 'is' || nameLower === 'has' || nameLower === 'matches';
          const innerRes = parseSelectorListInternal(
            inner,
            {
              inWhere: ctx.inWhere,
              suppressed: ctx.suppressed,
              winningBranch: ctx.winningBranch,
              flags: ctx.flags,
            },
            allowForgiving,
          );
          if (!innerRes.ok) return innerRes;
          const winIdx = innerRes.value.winningIndex;
          const bestSpec = innerRes.value.branches[winIdx].specificity;
          pushSpec(bestSpec);
          innerRes.value.branches.forEach((branch, bIdx) => {
            if (bIdx > 0) tokens.push({ text: ', ', kind: 'syntax', weight: 'none' });
            if (ctx.inWhere) {
              tokens.push(...suppressTokens(branch.tokens, 'where-zero'));
            } else if (bIdx === winIdx && innerRes.value.branches.length > 1) {
              tokens.push(...markWinningTokens(branch.tokens));
            } else if (bIdx !== winIdx) {
              tokens.push(...suppressTokens(branch.tokens));
            } else {
              tokens.push(...branch.tokens);
            }
          });
          tokens.push({ text: ')', kind: 'syntax', weight: 'none' });
          i = closeIdx + 1;
          continue;
        }

        if (NTH_OF_PSEUDO_CLASSES.has(nameLower)) {
          const nthOf = splitNthOf(inner);
          if (nthOf) {
            ctx.flags.hasNthOf = true;
            pushSpec([0, 1, 0]);
            tokens.push({
              text: `:${ident.value}(`,
              kind: 'pseudo-class',
              weight: ctx.inWhere ? 'zero' : 'b',
              note: ctx.inWhere ? 'where-zero' : 'nth-of',
              suppressed: ctx.suppressed || ctx.inWhere,
            });
            tokens.push({
              text: nthOf.prefix,
              kind: 'syntax',
              weight: 'none',
            });
            const innerRes = parseSelectorListInternal(
              nthOf.selectorList,
              {
                inWhere: ctx.inWhere,
                suppressed: ctx.suppressed,
                winningBranch: ctx.winningBranch,
                flags: ctx.flags,
              },
              false,
            );
            if (!innerRes.ok) return innerRes;
            const winIdx = innerRes.value.winningIndex;
            pushSpec(innerRes.value.branches[winIdx].specificity);
            innerRes.value.branches.forEach((branch, bIdx) => {
              if (bIdx > 0) tokens.push({ text: ', ', kind: 'syntax', weight: 'none' });
              if (ctx.inWhere) {
                tokens.push(...suppressTokens(branch.tokens, 'where-zero'));
              } else if (bIdx === winIdx && innerRes.value.branches.length > 1) {
                tokens.push(...markWinningTokens(branch.tokens));
              } else if (bIdx !== winIdx) {
                tokens.push(...suppressTokens(branch.tokens));
              } else {
                tokens.push(...branch.tokens);
              }
            });
            tokens.push({ text: ')', kind: 'syntax', weight: 'none' });
            i = closeIdx + 1;
            continue;
          }
        }

        if (HOST_PSEUDO_CLASSES.has(nameLower)) {
          pushSpec([0, 1, 0]);
          tokens.push({
            text: `:${ident.value}(`,
            kind: 'pseudo-class',
            weight: ctx.inWhere ? 'zero' : 'b',
            note: ctx.inWhere ? 'where-zero' : undefined,
            suppressed: ctx.suppressed || ctx.inWhere,
          });
          const innerRes = parseSelectorListInternal(
            inner,
            {
              inWhere: ctx.inWhere,
              suppressed: ctx.suppressed,
              winningBranch: ctx.winningBranch,
              flags: ctx.flags,
            },
            false,
          );
          if (!innerRes.ok) return innerRes;
          const winIdx = innerRes.value.winningIndex;
          pushSpec(innerRes.value.branches[winIdx].specificity);
          innerRes.value.branches.forEach((branch, bIdx) => {
            if (bIdx > 0) tokens.push({ text: ', ', kind: 'syntax', weight: 'none' });
            tokens.push(
              ...(ctx.inWhere
                ? suppressTokens(branch.tokens, 'where-zero')
                : bIdx === winIdx
                  ? branch.tokens
                  : suppressTokens(branch.tokens)),
            );
          });
          tokens.push({ text: ')', kind: 'syntax', weight: 'none' });
          i = closeIdx + 1;
          continue;
        }

        // Other functional pseudo-classes (:lang, :dir, :nth-child(2n+1), etc.)
        pushSpec([0, 1, 0]);
        tokens.push({
          text: input.slice(i, closeIdx + 1),
          kind: 'pseudo-class',
          weight: ctx.inWhere ? 'zero' : 'b',
          note: ctx.inWhere ? 'where-zero' : undefined,
          suppressed: ctx.suppressed || ctx.inWhere,
          winningBranch: ctx.winningBranch && !ctx.inWhere && !ctx.suppressed,
        });
        i = closeIdx + 1;
        continue;
      }

      // Legacy single-colon pseudo-elements (:before, :after, :first-line, :first-letter)
      if (LEGACY_PSEUDO_ELEMENTS.has(nameLower)) {
        pushSpec([0, 0, 1]);
        tokens.push({
          text: input.slice(i, ident.end),
          kind: 'pseudo-element',
          weight: ctx.inWhere ? 'zero' : 'c',
          note: ctx.inWhere ? 'where-zero' : 'legacy-pe',
          suppressed: ctx.suppressed || ctx.inWhere,
          winningBranch: ctx.winningBranch && !ctx.inWhere && !ctx.suppressed,
        });
      } else {
        pushSpec([0, 1, 0]);
        tokens.push({
          text: input.slice(i, ident.end),
          kind: 'pseudo-class',
          weight: ctx.inWhere ? 'zero' : 'b',
          note: ctx.inWhere ? 'where-zero' : undefined,
          suppressed: ctx.suppressed || ctx.inWhere,
          winningBranch: ctx.winningBranch && !ctx.inWhere && !ctx.suppressed,
        });
      }
      i = ident.end;
      continue;
    }

    // Type selector or namespace prefix (e.g. div, h1, svg|a, custom-el)
    if (isIdentStart(ch) || ch === '\\') {
      const ident = readIdent(input, i);
      if (ident.end === i) return { ok: false, error: 'invalid-selector' };
      if (input[ident.end] === '|' && input[ident.end + 1] !== '|') {
        tokens.push({
          text: input.slice(i, ident.end + 1),
          kind: 'syntax',
          weight: 'none',
        });
        i = ident.end + 1;
        continue;
      }
      const text = input.slice(i, ident.end);
      pushSpec([0, 0, 1]);
      tokens.push({
        text,
        kind: 'type',
        weight: ctx.inWhere ? 'zero' : 'c',
        note: ctx.inWhere ? 'where-zero' : undefined,
        suppressed: ctx.suppressed || ctx.inWhere,
        winningBranch: ctx.winningBranch && !ctx.inWhere && !ctx.suppressed,
      });
      i = ident.end;
      continue;
    }

    // Leading combinator `&` (CSS nesting selector, contributes 0 by itself in isolation)
    if (ch === '&') {
      tokens.push({
        text: '&',
        kind: 'zero',
        weight: 'zero',
        note: 'universal',
        suppressed: ctx.suppressed || ctx.inWhere,
      });
      i += 1;
      continue;
    }

    return { ok: false, error: 'invalid-selector' };
  }

  return {
    ok: true,
    value: {
      raw: input,
      specificity: spec,
      tokens,
    },
  };
}

/**
 * Parses a full CSS selector (including optional comma-separated selector list and trailing `!important`).
 */
export function parseSelector(raw: string): Result<ParsedSelectorResult, SelectorErrorCode> {
  if (raw.length > MAX_SELECTOR_LENGTH) {
    return { ok: false, error: 'too-long' };
  }
  const { selector, important } = extractImportantFlag(raw);
  if (!selector) {
    return { ok: false, error: 'empty' };
  }

  const flags: ParseFlags = {
    hasZeroWeightPseudo: false,
    hasMaxArgPseudo: false,
    hasNthOf: false,
  };

  const listRes = parseSelectorListInternal(
    selector,
    { inWhere: false, suppressed: false, winningBranch: false, flags },
    false,
  );
  if (!listRes.ok) return listRes;

  const { branches, winningIndex } = listRes.value;
  const maxSpec = branches[winningIndex].specificity;

  const combinedTokens: SelectorToken[] = [];
  branches.forEach((branch, idx) => {
    if (idx > 0) combinedTokens.push({ text: ', ', kind: 'syntax', weight: 'none' });
    if (branches.length > 1 && idx !== winningIndex) {
      combinedTokens.push(...suppressTokens(branch.tokens));
    } else if (branches.length > 1 && idx === winningIndex) {
      combinedTokens.push(...markWinningTokens(branch.tokens));
    } else {
      combinedTokens.push(...branch.tokens);
    }
  });

  if (important) {
    combinedTokens.push({ text: ' !important', kind: 'syntax', weight: 'none' });
  }

  return {
    ok: true,
    value: {
      raw,
      normalized: selector,
      important,
      specificity: maxSpec,
      branches,
      winningBranchIndex: winningIndex,
      tokens: combinedTokens,
      hasZeroWeightPseudo: flags.hasZeroWeightPseudo,
      hasMaxArgPseudo: flags.hasMaxArgPseudo,
      hasNthOf: flags.hasNthOf,
    },
  };
}

/**
 * Compares two evaluated cascade candidates. Returns negative if `a` beats `b`.
 */
function compareCascade(a: EvaluatedEntry, b: EvaluatedEntry): number {
  if (a.ok !== b.ok) return a.ok ? -1 : 1;
  if (a.effectiveImportant !== b.effectiveImportant) return a.effectiveImportant ? -1 : 1;
  if (a.inline !== b.inline) return a.inline ? -1 : 1;
  if (!a.inline && !b.inline) {
    const specCmp = compareSpecificity(b.specificity, a.specificity);
    if (specCmp !== 0) return specCmp;
  }
  // Source order tie-breaker: later rule (higher sourceIndex) wins!
  return b.sourceIndex - a.sourceIndex;
}

function cascadeKey(e: EvaluatedEntry): string {
  if (e.inline) return `${e.effectiveImportant ? 1 : 0}|1|0|0|0`;
  return `${e.effectiveImportant ? 1 : 0}|0|${e.specificity[0]}|${e.specificity[1]}|${e.specificity[2]}`;
}

/**
 * Evaluates and ranks up to MAX_SELECTORS entries from highest cascade priority to lowest.
 */
export function compareSelectors(entries: readonly SelectorEntry[]): EvaluatedEntry[] {
  const limited = entries.slice(0, MAX_SELECTORS);
  const evaluated: EvaluatedEntry[] = limited.map((entry, idx) => {
    const parsedRes = parseSelector(entry.raw);
    if (!parsedRes.ok) {
      return {
        id: entry.id,
        raw: entry.raw,
        sourceIndex: idx,
        order: idx + 1,
        effectiveImportant: entry.important,
        inline: entry.inline,
        inlineImportantFromText: false,
        ok: false,
        error: parsedRes.error,
        specificity: ZERO_SPEC,
        numericScore: 0,
        rank: limited.length,
        isWinner: false,
        tieCount: 0,
        tiedBySourceOrder: false,
      };
    }

    const parsed = parsedRes.value;
    const effectiveImportant = entry.important || parsed.important;
    return {
      id: entry.id,
      raw: entry.raw,
      sourceIndex: idx,
      order: idx + 1,
      effectiveImportant,
      inline: entry.inline,
      inlineImportantFromText: parsed.important,
      ok: true,
      specificity: parsed.specificity,
      numericScore: specificityToWeight(parsed.specificity),
      parsed,
      rank: 0,
      isWinner: false,
      tieCount: 1,
      tiedBySourceOrder: false,
    };
  });

  const sorted = [...evaluated].sort(compareCascade);
  const counts = new Map<string, number>();
  for (const item of sorted) {
    if (!item.ok) continue;
    const key = cascadeKey(item);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  let validRank = 0;
  for (const item of sorted) {
    if (!item.ok) {
      item.rank = 0;
      item.isWinner = false;
      continue;
    }
    validRank += 1;
    const count = counts.get(cascadeKey(item)) ?? 1;
    item.rank = validRank;
    item.isWinner = validRank === 1;
    item.tieCount = count;
    item.tiedBySourceOrder = count > 1;
  }

  return sorted;
}

export function buildComparisonReport(
  ranked: readonly EvaluatedEntry[],
  labels: {
    title: string;
    rank: string;
    selector: string;
    specificity: string;
    flags: string;
    sourceOrder: string;
    importantFlag: string;
    inlineFlag: string;
    tieNote: string;
    invalid: string;
  },
): string {
  const lines: string[] = [labels.title, ''];
  for (const item of ranked) {
    if (!item.ok) {
      lines.push(`- [${labels.invalid}] ${item.raw || '(empty)'}`);
      continue;
    }
    const flags: string[] = [];
    if (item.inline) flags.push(labels.inlineFlag);
    if (item.effectiveImportant) flags.push(labels.importantFlag);
    const flagStr = flags.length > 0 ? ` [${flags.join(' + ')}]` : '';
    const tieStr = item.tiedBySourceOrder ? ` (${labels.tieNote}: #${item.order})` : '';
    lines.push(
      `#${item.rank}  ${formatSpecificity(item.specificity, item.inline)}${flagStr}  ${item.raw.trim()}${tieStr}`,
    );
  }
  return lines.join('\n');
}
