export type LanguageId = 'ts' | 'python' | 'rust' | 'go' | 'sql' | 'shell';
export type DifficultyId = 'concise' | 'medium' | 'gnarly';
export type ErrorMode = 'relaxed' | 'strict';
export type IndentWidth = 2 | 4;
export type CharClass = 'alnum' | 'symbol' | 'whitespace';
export type CharState = 'pending' | 'correct' | 'incorrect' | 'corrected';
export type SpeedTier = 'warmup' | 'steady' | 'pro' | 'blazing' | 'legend';
export type HeatmapSeverity = 'low' | 'medium' | 'high';

export type CodeSnippet = {
  id: string;
  lang: LanguageId;
  difficulty: DifficultyId;
  title: string;
  code: string;
};

export type WpmBucket = {
  second: number;
  keystrokes: number;
  errors: number;
  wpm: number;
  cumulativeWpm: number;
};

export type TypingState = {
  target: string;
  cursor: number;
  states: CharState[];
  everWrong: boolean[];
  isAutoIndented: boolean[];
  totalTypedEvents: number;
  totalErrors: number;
  autoIndented: number;
  alnumAttempts: number;
  alnumErrors: number;
  symbolAttempts: number;
  symbolErrors: number;
  whitespaceAttempts: number;
  whitespaceErrors: number;
  weakKeyCounts: Record<string, number>;
  weakKeyAttemptCounts: Record<string, number>;
  buckets: WpmBucket[];
  startedAtMs: number | null;
  completedAtMs: number | null;
  isComplete: boolean;
  strictBlocked: boolean;
  lastBlockedChar: string | null;
  lastErrorChar: string | null;
};

export type TypingOptions = {
  errorMode: ErrorMode;
  autoIndent: boolean;
  indentWidth: IndentWidth;
};

export type TypingInputEvent =
  | { type: 'char'; char: string }
  | { type: 'tab' }
  | { type: 'backspace' };

export type WeakKeyStat = {
  char: string;
  errors: number;
  attempts: number;
  errorRate: number;
};

export type TypingMetrics = {
  elapsedMs: number;
  minutes: number;
  totalChars: number;
  typedChars: number;
  manualChars: number;
  autoIndentedChars: number;
  uncorrectedErrors: number;
  correctedErrors: number;
  totalTypedEvents: number;
  totalErrors: number;
  grossWpm: number;
  netWpm: number;
  errorPenaltyWpm: number;
  cpm: number;
  rawAccuracy: number;
  finalAccuracy: number;
  consistency: number | null;
  consistencyCv: number | null;
  alnumAttempts: number;
  alnumErrors: number;
  alnumAccuracy: number;
  symbolAttempts: number;
  symbolErrors: number;
  symbolAccuracy: number;
  whitespaceAttempts: number;
  whitespaceErrors: number;
  whitespaceAccuracy: number;
  weakKeys: WeakKeyStat[];
  progress: number;
  tier: SpeedTier;
};

export type SparklinePoint = {
  second: number;
  wpm: number;
  avgWpm: number;
  errors: number;
};

export type HeatmapBarItem = {
  char: string;
  errors: number;
  attempts: number;
  errorRate: number;
  ratio: number;
  severity: HeatmapSeverity;
};

export type CustomValidationError =
  | 'empty'
  | 'too_short'
  | 'too_long'
  | 'too_many_lines';

export type CustomValidationResult =
  | { ok: true; code: string }
  | { ok: false; error: CustomValidationError };

export type BadgeLabels = {
  title: string;
  netWpm: string;
  grossWpm: string;
  accuracy: string;
  consistency: string;
  cpm: string;
  alnum: string;
  symbols: string;
  time: string;
  secondsUnit: string;
  na: string;
};

export const LANGUAGE_IDS: readonly LanguageId[] = [
  'ts',
  'python',
  'rust',
  'go',
  'sql',
  'shell',
];

export const DIFFICULTY_IDS: readonly DifficultyId[] = [
  'concise',
  'medium',
  'gnarly',
];

export const MIN_CUSTOM_CODE_LENGTH = 10;
export const MAX_CUSTOM_CODE_LENGTH = 4000;
export const MAX_CUSTOM_LINES = 120;

export const CODE_SNIPPETS: readonly CodeSnippet[] = [
  // TypeScript / JavaScript (3)
  {
    id: 'ts-concise-sum',
    lang: 'ts',
    difficulty: 'concise',
    title: 'Active Order Total',
    code: [
      '// Sum totals for paid orders only',
      'const sumPaid = (orders: { paid: boolean; total: number }[]): number =>',
      '  orders.filter((o) => o.paid).reduce((acc, o) => acc + o.total, 0);',
    ].join('\n'),
  },
  {
    id: 'ts-medium-retry',
    lang: 'ts',
    difficulty: 'medium',
    title: 'Generic Retry Helper',
    code: [
      '// Exponential backoff wrapper for async tasks',
      'export async function retry<T>(fn: () => Promise<T>, tries = 3): Promise<T> {',
      '  let lastError: unknown;',
      '  for (let i = 0; i < tries; i++) {',
      '    try {',
      '      return await fn();',
      '    } catch (err) {',
      '      lastError = err;',
      '    }',
      '  }',
      '  throw lastError;',
      '}',
    ].join('\n'),
  },
  {
    id: 'ts-gnarly-parser',
    lang: 'ts',
    difficulty: 'gnarly',
    title: 'Typed Query Filter',
    code: [
      '// Narrow record fields and build query string',
      'type Entry = readonly [string, string | number | boolean | null | undefined];',
      'export const toQuery = (params: Record<string, Entry[1]>): string => {',
      '  const pairs = Object.entries(params)',
      '    .filter((pair): pair is [string, string | number | boolean] => pair[1] !== null && pair[1] !== undefined)',
      '    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);',
      '  return pairs.length > 0 ? `?${pairs.join("&")}` : "";',
      '};',
    ].join('\n'),
  },

  // Python (3)
  {
    id: 'py-concise-counts',
    lang: 'python',
    difficulty: 'concise',
    title: 'Unique Word Index',
    code: [
      '# Build normalized token frequency map',
      'def count_words(lines: list[str]) -> dict[str, int]:',
      '    tokens = [w.lower() for line in lines for w in line.split()]',
      '    return {t: tokens.count(t) for t in sorted(set(tokens))}',
    ].join('\n'),
  },
  {
    id: 'py-medium-chunk',
    lang: 'python',
    difficulty: 'medium',
    title: 'Batch Chunk Generator',
    code: [
      '# Yield fixed-size slices without copying upfront',
      'from collections.abc import Iterator, Sequence',
      'from typing import TypeVar',
      'T = TypeVar("T")',
      'def chunked(items: Sequence[T], size: int) -> Iterator[Sequence[T]]:',
      '    if size <= 0:',
      '        raise ValueError(f"size must be > 0, got {size}")',
      '    for i in range(0, len(items), size):',
      '        yield items[i : i + size]',
    ].join('\n'),
  },
  {
    id: 'py-gnarly-walrus',
    lang: 'python',
    difficulty: 'gnarly',
    title: 'Log Line Extractor',
    code: [
      '# Parse latency lines with walrus assignment',
      'import re',
      'PATTERN = re.compile(r"^(?P<svc>[a-z-]+):\\s+(?P<ms>\\d+(?:\\.\\d+)?)ms$")',
      'def slow_calls(lines: list[str], limit: float = 120.0) -> list[tuple[str, float]]:',
      '    hits: list[tuple[str, float]] = []',
      '    for raw in lines:',
      '        if (m := PATTERN.match(raw.strip())) and (ms := float(m["ms"])) >= limit:',
      '            hits.append((m["svc"], ms))',
      '    return sorted(hits, key=lambda pair: (-pair[1], pair[0]))',
    ].join('\n'),
  },

  // Rust (3)
  {
    id: 'rs-concise-iter',
    lang: 'rust',
    difficulty: 'concise',
    title: 'Even Squares Sum',
    code: [
      '// Sum squares of even numbers in a slice',
      'pub fn sum_even_squares(nums: &[i32]) -> i32 {',
      '    nums.iter().filter(|n| **n % 2 == 0).map(|n| n * n).sum()',
      '}',
    ].join('\n'),
  },
  {
    id: 'rs-medium-result',
    lang: 'rust',
    difficulty: 'medium',
    title: 'Port Parser Result',
    code: [
      '// Parse host:port pairs with explicit errors',
      'pub fn parse_endpoint(input: &str) -> Result<(&str, u16), String> {',
      '    let (host, raw_port) = input',
      '        .split_once(\':\')',
      '        .ok_or_else(|| format!("missing colon in {input}"))?;',
      '    let port = raw_port.parse::<u16>().map_err(|e| e.to_string())?;',
      '    Ok((host, port))',
      '}',
    ].join('\n'),
  },
  {
    id: 'rs-gnarly-lifetimes',
    lang: 'rust',
    difficulty: 'gnarly',
    title: 'Lifetime Token Matcher',
    code: [
      '// Match prefixed key-value pairs with lifetimes',
      'use std::collections::BTreeMap;',
      'pub fn collect_flags<\'a>(args: &[&\'a str], pfx: &str) -> BTreeMap<&\'a str, Option<&\'a str>> {',
      '    args.iter().filter_map(|item| item.strip_prefix(pfx)).map(|tail| {',
      '        match tail.split_once(\'=\') {',
      '            Some((k, v)) if !v.is_empty() => (k, Some(v)),',
      '            Some((k, _)) | None => (tail.trim_end_matches(\'=\'), None),',
      '        }',
      '    }).collect()',
      '}',
    ].join('\n'),
  },

  // Go (3)
  {
    id: 'go-concise-dedupe',
    lang: 'go',
    difficulty: 'concise',
    title: 'Unique Strings Slice',
    code: [
      '// Preserve first occurrence while deduplicating',
      'func unique(items []string) []string {',
      '  seen := make(map[string]struct{}, len(items))',
      '  out := make([]string, 0, len(items))',
      '  for _, s := range items {',
      '    if _, ok := seen[s]; !ok {',
      '      seen[s], out = struct{}{}, append(out, s)',
      '    }',
      '  }',
      '  return out',
      '}',
    ].join('\n'),
  },
  {
    id: 'go-medium-json',
    lang: 'go',
    difficulty: 'medium',
    title: 'Health Status Struct',
    code: [
      '// Encode JSON health payload with error guard',
      'type Status struct {',
      '  OK      bool   `json:"ok"`',
      '  Service string `json:"service"`',
      '}',
      'func writeHealth(w http.ResponseWriter, name string) error {',
      '  w.Header().Set("Content-Type", "application/json")',
      '  return json.NewEncoder(w).Encode(Status{OK: true, Service: name})',
      '}',
    ].join('\n'),
  },
  {
    id: 'go-gnarly-worker',
    lang: 'go',
    difficulty: 'gnarly',
    title: 'Context Worker Select',
    code: [
      '// Forward jobs until channel closes or canceled',
      'func pump(ctx context.Context, jobs <-chan int, out chan<- int) error {',
      '  defer close(out)',
      '  for {',
      '    select {',
      '    case <-ctx.Done():',
      '      return ctx.Err()',
      '    case v, ok := <-jobs:',
      '      if !ok { return nil }',
      '      out <- v * 2',
      '    }',
      '  }',
      '}',
    ].join('\n'),
  },

  // SQL (3)
  {
    id: 'sql-concise-group',
    lang: 'sql',
    difficulty: 'concise',
    title: 'Top Region Revenue',
    code: [
      '-- Aggregate settled orders above threshold',
      'SELECT region, COUNT(*) AS orders, SUM(amount) AS revenue',
      'FROM invoices',
      "WHERE status = 'paid'",
      'GROUP BY region',
      'HAVING SUM(amount) >= 1000',
      'ORDER BY revenue DESC;',
    ].join('\n'),
  },
  {
    id: 'sql-medium-join',
    lang: 'sql',
    difficulty: 'medium',
    title: 'Customer Cohort Join',
    code: [
      '-- Merge profile defaults with order metrics',
      'SELECT c.id, COALESCE(c.tier, \'free\') AS tier,',
      '  COUNT(o.id) AS total_orders,',
      '  CASE WHEN MAX(o.created_at) IS NULL THEN \'inactive\' ELSE \'active\' END AS state',
      'FROM customers c',
      'LEFT JOIN orders o ON o.customer_id = c.id',
      'GROUP BY c.id, c.tier;',
    ].join('\n'),
  },
  {
    id: 'sql-gnarly-window',
    lang: 'sql',
    difficulty: 'gnarly',
    title: 'CTE Rank Window',
    code: [
      '-- Keep latest two events per tenant account',
      'WITH ranked AS (',
      '  SELECT tenant_id, event_type, created_at,',
      '    ROW_NUMBER() OVER (PARTITION BY tenant_id ORDER BY created_at DESC) AS rn',
      '  FROM audit_events',
      "  WHERE event_type IN ('login', 'export', 'revoke')",
      ')',
      'SELECT tenant_id, event_type, created_at',
      'FROM ranked',
      'WHERE rn <= 2;',
    ].join('\n'),
  },

  // Bash / CSS (3)
  {
    id: 'shell-concise-bash',
    lang: 'shell',
    difficulty: 'concise',
    title: 'Bash: Error Log Count',
    code: [
      '# Count HTTP 5xx lines per log file',
      'set -euo pipefail',
      'for file in logs/*.log; do',
      '  hits=$(grep -cE " 5[0-9]{2} " "$file" || true)',
      '  printf "%s: %s\\n" "$file" "$hits"',
      'done',
    ].join('\n'),
  },
  {
    id: 'shell-medium-css',
    lang: 'shell',
    difficulty: 'medium',
    title: 'CSS: Fluid Card Grid',
    code: [
      '/* Responsive grid with fluid card spacing */',
      '.card-grid {',
      '  display: grid;',
      '  grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));',
      '  gap: clamp(0.75rem, 2vw, 1.5rem);',
      '  border: 1px solid var(--border, #e2e8f0);',
      '}',
    ].join('\n'),
  },
  {
    id: 'shell-gnarly-bash',
    lang: 'shell',
    difficulty: 'gnarly',
    title: 'Bash: Release Guard',
    code: [
      '# Enforce semver tag format before deploy',
      'tag="${1:-}"',
      'if [[ ! "$tag" =~ ^v[0-9]+\\.[0-9]+\\.[0-9]+$ ]]; then',
      '  echo "invalid tag: ${tag:-<empty>}" >&2',
      '  exit 1',
      'fi',
      'printf "deploy=%s sha=%s\\n" "$tag" "$(git rev-parse --short HEAD)"',
    ].join('\n'),
  },
];

export function normalizeCode(raw: string): string {
  const unified = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\t/g, '  ');
  const lines = unified.split('\n').map((line) => line.replace(/[ \t]+$/g, ''));
  while (lines.length > 0 && lines[0].trim() === '') {
    lines.shift();
  }
  while (lines.length > 0 && lines[lines.length - 1].trim() === '') {
    lines.pop();
  }
  return lines.join('\n');
}

export function validateCustomSnippet(raw: string): CustomValidationResult {
  const normalized = normalizeCode(raw);
  if (normalized.length === 0) {
    return { ok: false, error: 'empty' };
  }
  if (normalized.length < MIN_CUSTOM_CODE_LENGTH) {
    return { ok: false, error: 'too_short' };
  }
  if (normalized.length > MAX_CUSTOM_CODE_LENGTH) {
    return { ok: false, error: 'too_long' };
  }
  const lineCount = normalized.split('\n').length;
  if (lineCount > MAX_CUSTOM_LINES) {
    return { ok: false, error: 'too_many_lines' };
  }
  return { ok: true, code: normalized };
}

function isCommentOnlyLine(trimmed: string, lang: LanguageId): boolean {
  if (lang === 'ts' || lang === 'rust' || lang === 'go') {
    return trimmed.startsWith('//') || (trimmed.startsWith('/*') && trimmed.endsWith('*/'));
  }
  if (lang === 'python') {
    return trimmed.startsWith('#');
  }
  if (lang === 'sql') {
    return trimmed.startsWith('--') || (trimmed.startsWith('/*') && trimmed.endsWith('*/'));
  }
  return trimmed.startsWith('#') || (trimmed.startsWith('/*') && trimmed.endsWith('*/'));
}

export function stripComments(code: string, lang: LanguageId): string {
  const normalized = normalizeCode(code);
  const kept = normalized
    .split('\n')
    .filter((line) => !isCommentOnlyLine(line.trim(), lang));
  const result = normalizeCode(kept.join('\n'));
  return result.length > 0 ? result : normalized;
}

export function getEffectiveSnippetCode(
  source: CodeSnippet | string,
  lang: LanguageId,
  skipComments: boolean,
): string {
  const raw = typeof source === 'string' ? source : source.code;
  const normalized = normalizeCode(raw);
  if (!skipComments) return normalized;
  return stripComments(normalized, lang);
}

export function classifyChar(ch: string): CharClass {
  if (ch === ' ' || ch === '\n' || ch === '\t') {
    return 'whitespace';
  }
  if (/^[A-Za-z0-9]$/.test(ch)) {
    return 'alnum';
  }
  return 'symbol';
}

export function countSymbolChars(code: string): number {
  let count = 0;
  for (let i = 0; i < code.length; i++) {
    if (classifyChar(code[i]) === 'symbol') {
      count += 1;
    }
  }
  return count;
}

export function getLineIndent(target: string, cursorAfterNewline: number): string {
  let i = cursorAfterNewline;
  let indent = '';
  while (i < target.length && target[i] === ' ') {
    indent += ' ';
    i += 1;
  }
  return indent;
}

export function createTypingState(target: string): TypingState {
  const safeTarget = normalizeCode(target);
  const len = safeTarget.length;
  return {
    target: safeTarget,
    cursor: 0,
    states: Array<CharState>(len).fill('pending'),
    everWrong: Array<boolean>(len).fill(false),
    isAutoIndented: Array<boolean>(len).fill(false),
    totalTypedEvents: 0,
    totalErrors: 0,
    autoIndented: 0,
    alnumAttempts: 0,
    alnumErrors: 0,
    symbolAttempts: 0,
    symbolErrors: 0,
    whitespaceAttempts: 0,
    whitespaceErrors: 0,
    weakKeyCounts: {},
    weakKeyAttemptCounts: {},
    buckets: [],
    startedAtMs: null,
    completedAtMs: null,
    isComplete: len === 0,
    strictBlocked: false,
    lastBlockedChar: null,
    lastErrorChar: null,
  };
}

function updateBucket(
  buckets: WpmBucket[],
  second: number,
  isError: boolean,
  manualCharsAfter: number,
  elapsedMs: number,
): WpmBucket[] {
  const safeSec = Math.max(0, Math.floor(second));
  const next = buckets.slice();
  const idx = next.findIndex((b) => b.second === safeSec);
  const cumulativeWpm =
    elapsedMs > 0 ? ((manualCharsAfter / 5) / (elapsedMs / 60000)) : 0;

  if (idx === -1) {
    const keystrokes = 1;
    const errors = isError ? 1 : 0;
    next.push({
      second: safeSec,
      keystrokes,
      errors,
      wpm: (keystrokes / 5) * 60,
      cumulativeWpm,
    });
    next.sort((a, b) => a.second - b.second);
  } else {
    const current = next[idx];
    const keystrokes = current.keystrokes + 1;
    const errors = current.errors + (isError ? 1 : 0);
    next[idx] = {
      second: safeSec,
      keystrokes,
      errors,
      wpm: (keystrokes / 5) * 60,
      cumulativeWpm,
    };
  }
  return next;
}

function stepSingleChar(
  state: TypingState,
  ch: string,
  options: TypingOptions,
  nowMs: number,
): TypingState {
  if (state.isComplete || state.cursor >= state.target.length) {
    return state;
  }

  const startedAtMs = state.startedAtMs ?? nowMs;
  const elapsedMs = Math.max(1, nowMs - startedAtMs);
  const second = Math.floor((nowMs - startedAtMs) / 1000);
  const pos = state.cursor;
  const expected = state.target[pos];
  const matched = ch === expected;
  const charClass = classifyChar(expected);

  const states = state.states.slice();
  const everWrong = state.everWrong.slice();
  const isAutoIndented = state.isAutoIndented.slice();
  const weakKeyCounts = { ...state.weakKeyCounts };
  const weakKeyAttemptCounts = { ...state.weakKeyAttemptCounts };

  weakKeyAttemptCounts[expected] = (weakKeyAttemptCounts[expected] ?? 0) + 1;

  let alnumAttempts = state.alnumAttempts;
  let alnumErrors = state.alnumErrors;
  let symbolAttempts = state.symbolAttempts;
  let symbolErrors = state.symbolErrors;
  let whitespaceAttempts = state.whitespaceAttempts;
  let whitespaceErrors = state.whitespaceErrors;

  if (charClass === 'alnum') {
    alnumAttempts += 1;
    if (!matched) alnumErrors += 1;
  } else if (charClass === 'symbol') {
    symbolAttempts += 1;
    if (!matched) symbolErrors += 1;
  } else {
    whitespaceAttempts += 1;
    if (!matched) whitespaceErrors += 1;
  }

  const totalTypedEvents = state.totalTypedEvents + 1;
  let totalErrors = state.totalErrors;
  let cursor = state.cursor;
  let autoIndented = state.autoIndented;
  let strictBlocked = false;
  let lastBlockedChar: string | null = null;
  let lastErrorChar: string | null = null;

  if (!matched) {
    totalErrors += 1;
    everWrong[pos] = true;
    states[pos] = 'incorrect';
    weakKeyCounts[expected] = (weakKeyCounts[expected] ?? 0) + 1;
    lastErrorChar = expected;

    if (options.errorMode === 'strict') {
      strictBlocked = true;
      lastBlockedChar = expected;
    } else {
      cursor = pos + 1;
    }
  } else {
    states[pos] = everWrong[pos] ? 'corrected' : 'correct';
    cursor = pos + 1;

    if (expected === '\n' && options.autoIndent && cursor < state.target.length) {
      const indent = getLineIndent(state.target, cursor);
      for (let k = 0; k < indent.length; k++) {
        states[cursor + k] = 'correct';
        isAutoIndented[cursor + k] = true;
      }
      cursor += indent.length;
      autoIndented += indent.length;
    }
  }

  const isComplete = !strictBlocked && cursor >= state.target.length;
  const completedAtMs = isComplete ? nowMs : state.completedAtMs;
  const typedCount = cursor;
  const manualCharsAfter = Math.max(0, typedCount - autoIndented);
  const buckets = updateBucket(
    state.buckets,
    second,
    !matched,
    manualCharsAfter,
    elapsedMs,
  );

  return {
    ...state,
    cursor,
    states,
    everWrong,
    isAutoIndented,
    totalTypedEvents,
    totalErrors,
    autoIndented,
    alnumAttempts,
    alnumErrors,
    symbolAttempts,
    symbolErrors,
    whitespaceAttempts,
    whitespaceErrors,
    weakKeyCounts,
    weakKeyAttemptCounts,
    buckets,
    startedAtMs,
    completedAtMs,
    isComplete,
    strictBlocked,
    lastBlockedChar,
    lastErrorChar,
  };
}

export function applyKeyInput(
  state: TypingState,
  event: TypingInputEvent,
  options: TypingOptions,
  nowMs: number,
): TypingState {
  if (event.type === 'backspace') {
    if (state.isComplete) return state;

    if (state.strictBlocked) {
      const states = state.states.slice();
      states[state.cursor] = 'pending';
      return {
        ...state,
        states,
        strictBlocked: false,
        lastBlockedChar: null,
      };
    }

    if (state.cursor === 0) return state;

    const states = state.states.slice();
    const isAutoIndented = state.isAutoIndented.slice();
    let cursor = state.cursor;
    let autoIndented = state.autoIndented;

    // Backspace over contiguous auto-indented spaces together so editing feels natural
    if (isAutoIndented[cursor - 1]) {
      while (cursor > 0 && isAutoIndented[cursor - 1]) {
        cursor -= 1;
        states[cursor] = 'pending';
        isAutoIndented[cursor] = false;
        autoIndented = Math.max(0, autoIndented - 1);
      }
      if (cursor > 0 && state.target[cursor - 1] === '\n') {
        cursor -= 1;
        states[cursor] = 'pending';
      }
    } else {
      cursor -= 1;
      states[cursor] = 'pending';
    }

    return {
      ...state,
      cursor,
      states,
      isAutoIndented,
      autoIndented,
      strictBlocked: false,
      lastBlockedChar: null,
    };
  }

  if (event.type === 'tab') {
    if (state.isComplete) return state;
    if (state.cursor >= state.target.length) return state;
    if (state.target[state.cursor] !== ' ') {
      return stepSingleChar(state, ' ', options, nowMs);
    }
    let next = state;
    for (let i = 0; i < options.indentWidth; i++) {
      if (next.isComplete || next.strictBlocked) break;
      if (next.cursor >= next.target.length || next.target[next.cursor] !== ' ') {
        break;
      }
      next = stepSingleChar(next, ' ', options, nowMs);
    }
    return next;
  }

  const normalizedChar = event.char === '\r' ? '\n' : event.char;
  if (normalizedChar.length !== 1) return state;
  return stepSingleChar(state, normalizedChar, options, nowMs);
}

export function getSpeedTier(netWpm: number): SpeedTier {
  if (netWpm >= 115) return 'legend';
  if (netWpm >= 85) return 'blazing';
  if (netWpm >= 60) return 'pro';
  if (netWpm >= 35) return 'steady';
  return 'warmup';
}

export function computeConsistency(wpms: readonly number[]): {
  consistency: number | null;
  cv: number | null;
} {
  const valid = wpms.filter((v) => Number.isFinite(v) && v >= 0);
  if (valid.length < 2) {
    return { consistency: null, cv: null };
  }
  const mean = valid.reduce((sum, v) => sum + v, 0) / valid.length;
  if (mean <= 0) {
    return { consistency: null, cv: null };
  }
  const variance =
    valid.reduce((sum, v) => sum + (v - mean) * (v - mean), 0) / valid.length;
  const stdDev = Math.sqrt(variance);
  const cv = stdDev / mean;
  const consistency = Math.max(0, Math.min(1, 1 - cv));
  return { consistency, cv };
}

export function computeTypingMetrics(
  state: TypingState,
  nowMs?: number,
): TypingMetrics {
  const totalChars = state.target.length;
  let typedChars = 0;
  let uncorrectedErrors = 0;
  let correctedErrors = 0;

  for (let i = 0; i < state.states.length; i++) {
    const s = state.states[i];
    if (s !== 'pending') {
      typedChars += 1;
    }
    if (s === 'incorrect') {
      uncorrectedErrors += 1;
    } else if (s === 'corrected') {
      correctedErrors += 1;
    }
  }

  // In strict mode the cursor holds on the blocked position; don't count it twice as progressed
  const progressedChars = state.strictBlocked
    ? Math.max(0, typedChars - 1)
    : typedChars;
  const manualChars = Math.max(0, progressedChars - state.autoIndented);

  let elapsedMs = 0;
  if (state.startedAtMs !== null) {
    if (state.completedAtMs !== null) {
      elapsedMs = Math.max(0, state.completedAtMs - state.startedAtMs);
    } else if (nowMs !== undefined) {
      elapsedMs = Math.max(0, nowMs - state.startedAtMs);
    }
  }

  const minutes = elapsedMs > 0 ? elapsedMs / 60000 : 0;
  const grossWpm = minutes > 0 ? (manualChars / 5) / minutes : 0;
  const errorPenaltyWpm = minutes > 0 ? uncorrectedErrors / minutes : 0;
  const netWpm = minutes > 0 ? Math.max(0, grossWpm - errorPenaltyWpm) : 0;
  const cpm = minutes > 0 ? manualChars / minutes : 0;

  const rawAccuracy =
    state.totalTypedEvents > 0
      ? Math.max(0, (state.totalTypedEvents - state.totalErrors) / state.totalTypedEvents)
      : 1;
  const finalAccuracy =
    manualChars > 0
      ? Math.max(0, (manualChars - uncorrectedErrors) / manualChars)
      : 1;

  const alnumAccuracy =
    state.alnumAttempts > 0
      ? Math.max(0, (state.alnumAttempts - state.alnumErrors) / state.alnumAttempts)
      : 1;
  const symbolAccuracy =
    state.symbolAttempts > 0
      ? Math.max(0, (state.symbolAttempts - state.symbolErrors) / state.symbolAttempts)
      : 1;
  const whitespaceAccuracy =
    state.whitespaceAttempts > 0
      ? Math.max(
          0,
          (state.whitespaceAttempts - state.whitespaceErrors) / state.whitespaceAttempts,
        )
      : 1;

  const { consistency, cv } = computeConsistency(state.buckets.map((b) => b.wpm));

  const weakKeys: WeakKeyStat[] = Object.entries(state.weakKeyCounts)
    .filter(([, errors]) => errors > 0)
    .map(([char, errors]) => {
      const attempts = Math.max(errors, state.weakKeyAttemptCounts[char] ?? errors);
      return {
        char,
        errors,
        attempts,
        errorRate: errors / attempts,
      };
    })
    .sort(
      (a, b) =>
        b.errors - a.errors ||
        b.errorRate - a.errorRate ||
        a.char.localeCompare(b.char),
    );

  const progress =
    totalChars > 0 ? Math.min(1, Math.max(0, state.cursor / totalChars)) : 1;

  return {
    elapsedMs,
    minutes,
    totalChars,
    typedChars: progressedChars,
    manualChars,
    autoIndentedChars: state.autoIndented,
    uncorrectedErrors,
    correctedErrors,
    totalTypedEvents: state.totalTypedEvents,
    totalErrors: state.totalErrors,
    grossWpm,
    netWpm,
    errorPenaltyWpm,
    cpm,
    rawAccuracy,
    finalAccuracy,
    consistency,
    consistencyCv: cv,
    alnumAttempts: state.alnumAttempts,
    alnumErrors: state.alnumErrors,
    alnumAccuracy,
    symbolAttempts: state.symbolAttempts,
    symbolErrors: state.symbolErrors,
    symbolAccuracy,
    whitespaceAttempts: state.whitespaceAttempts,
    whitespaceErrors: state.whitespaceErrors,
    whitespaceAccuracy,
    weakKeys,
    progress,
    tier: getSpeedTier(netWpm),
  };
}

export function buildSparklineSeries(
  state: TypingState,
  elapsedMs: number,
): SparklinePoint[] {
  if (state.buckets.length === 0) return [];
  const lastBucketSec = state.buckets[state.buckets.length - 1].second;
  const elapsedSec = Math.floor(Math.max(0, elapsedMs) / 1000);
  const maxSec = Math.max(lastBucketSec, elapsedSec);
  const bySecond = new Map<number, WpmBucket>();
  for (const b of state.buckets) {
    bySecond.set(b.second, b);
  }
  const points: SparklinePoint[] = [];
  let lastAvg = 0;
  for (let s = 0; s <= maxSec; s++) {
    const b = bySecond.get(s);
    if (b) {
      lastAvg = b.cumulativeWpm;
      points.push({
        second: s,
        wpm: b.wpm,
        avgWpm: b.cumulativeWpm,
        errors: b.errors,
      });
    } else {
      points.push({
        second: s,
        wpm: 0,
        avgWpm: lastAvg,
        errors: 0,
      });
    }
  }
  return points;
}

export function buildCharHeatmapItems(
  weakKeys: readonly WeakKeyStat[],
  maxItems = 8,
): HeatmapBarItem[] {
  const sliced = weakKeys.slice(0, maxItems);
  if (sliced.length === 0) return [];
  const maxErrors = Math.max(1, ...sliced.map((k) => k.errors));
  return sliced.map((item) => {
    let severity: HeatmapSeverity = 'low';
    if (item.errorRate >= 0.4 || item.errors >= 3) {
      severity = 'high';
    } else if (item.errorRate >= 0.2 || item.errors >= 2) {
      severity = 'medium';
    }
    return {
      char: item.char,
      errors: item.errors,
      attempts: item.attempts,
      errorRate: item.errorRate,
      ratio: item.errors / maxErrors,
      severity,
    };
  });
}

export function formatKeyDisplay(
  ch: string,
  newlineLabel: string,
  spaceLabel: string,
): string {
  if (ch === '\n') return newlineLabel;
  if (ch === ' ') return spaceLabel;
  return ch;
}

export function filterSnippets(
  snippets: readonly CodeSnippet[],
  lang: LanguageId | 'all',
  difficulty: DifficultyId | 'all',
): CodeSnippet[] {
  return snippets.filter(
    (s) =>
      (lang === 'all' || s.lang === lang) &&
      (difficulty === 'all' || s.difficulty === difficulty),
  );
}

export function pickNextSnippet(
  pool: readonly CodeSnippet[],
  currentId: string,
): CodeSnippet {
  if (pool.length === 0) return CODE_SNIPPETS[0];
  const idx = pool.findIndex((s) => s.id === currentId);
  if (idx === -1) return pool[0];
  return pool[(idx + 1) % pool.length];
}

export function pickRandomSnippet(
  pool: readonly CodeSnippet[],
  currentId: string,
  seed: number,
): CodeSnippet {
  if (pool.length <= 1) return pool[0] ?? CODE_SNIPPETS[0];
  const candidates = pool.filter((s) => s.id !== currentId);
  const safe = Math.abs(Math.floor(seed)) % candidates.length;
  return candidates[safe];
}

export function formatElapsedSeconds(ms: number): string {
  const safe = Math.max(0, ms);
  const totalSec = safe / 1000;
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec - mins * 60;
  const mm = String(mins).padStart(2, '0');
  const ss = secs.toFixed(1).padStart(4, '0');
  return `${mm}:${ss}`;
}

export function formatBenchmarkBadge(
  metrics: TypingMetrics,
  snippetTitle: string,
  langLabel: string,
  labels: BadgeLabels,
): string {
  const consistencyText =
    metrics.consistency !== null
      ? `${Math.round(metrics.consistency * 100)}%`
      : labels.na;
  return [
    `${labels.title} — ${langLabel} · ${snippetTitle}`,
    `${labels.netWpm}: ${metrics.netWpm.toFixed(1)} | ${labels.grossWpm}: ${metrics.grossWpm.toFixed(1)} | ${labels.cpm}: ${Math.round(metrics.cpm)}`,
    `${labels.accuracy}: ${Math.round(metrics.rawAccuracy * 100)}% (${labels.alnum}: ${Math.round(metrics.alnumAccuracy * 100)}% · ${labels.symbols}: ${Math.round(metrics.symbolAccuracy * 100)}%)`,
    `${labels.consistency}: ${consistencyText} | ${labels.time}: ${(metrics.elapsedMs / 1000).toFixed(1)}${labels.secondsUnit}`,
  ].join('\n');
}
