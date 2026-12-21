export const MAX_CHARS = 250_000;
export const MAX_LINES = 5_000;
export const MAX_FILE_BYTES = 2 * 1024 * 1024;
const MAX_MYERS_EDIT_DISTANCE = 1_200;
const MAX_INTRALINE_CHARS = 1_000;
const MAX_INLINE_EDIT_DISTANCE = 200;

export type DiffOptions = {
  ignoreWhitespace: boolean;
  ignoreLeadingTrailing: boolean;
  ignoreBlankLines: boolean;
  ignoreCase: boolean;
};

export const DEFAULT_DIFF_OPTIONS: DiffOptions = {
  ignoreWhitespace: false,
  ignoreLeadingTrailing: false,
  ignoreBlankLines: false,
  ignoreCase: false,
};

export type ContextMode = 0 | 1 | 3 | 5 | 'all';

export type InlineSpan = {
  kind: 'equal' | 'add' | 'remove';
  text: string;
};

export type SideBySideRow = {
  kind: 'equal' | 'add' | 'remove' | 'modify';
  leftLine: number | null;
  rightLine: number | null;
  leftText: string | null;
  rightText: string | null;
  leftSpans: InlineSpan[] | null;
  rightSpans: InlineSpan[] | null;
  hunkIndex: number;
};

export type UnifiedRow = {
  kind: 'equal' | 'add' | 'remove';
  leftLine: number | null;
  rightLine: number | null;
  text: string;
  spans: InlineSpan[] | null;
  hunkIndex: number;
};

export type DiffHunk = {
  index: number;
  startLeft: number;
  countLeft: number;
  startRight: number;
  countRight: number;
  rowStart: number;
  rowEnd: number;
  unifiedStart: number;
  unifiedEnd: number;
};

export type DiffSummary = {
  leftLines: number;
  rightLines: number;
  added: number;
  removed: number;
  modified: number;
  unchanged: number;
  totalHunks: number;
  similarity: number;
  truncatedFallback: boolean;
  algorithm: 'myers' | 'lcs-fallback';
};

export type DiffErrorCode = 'limit-chars' | 'limit-lines';

export type DiffResult =
  | { ok: false; error: DiffErrorCode }
  | {
      ok: true;
      rows: SideBySideRow[];
      unifiedRows: UnifiedRow[];
      hunks: DiffHunk[];
      summary: DiffSummary;
    };

export type DisplayItem<T> =
  | { kind: 'row'; row: T; rowIndex: number }
  | { kind: 'fold'; count: number; id: string };

export type PresetId = 'json-config' | 'ts-refactor' | 'api-response' | 'prose-edit';

export type DiffPreset = {
  id: PresetId;
  leftName: string;
  rightName: string;
  leftText: string;
  rightText: string;
};

export type MinimapSegment = {
  kind: 'equal' | 'add' | 'remove' | 'modify';
  startFraction: number;
  endFraction: number;
};

type LineEntry = {
  text: string;
  lineNo: number;
  key: string;
};

type RawOp = {
  kind: 'equal' | 'add' | 'remove';
  left: LineEntry | null;
  right: LineEntry | null;
};

type EditTokenOp = {
  kind: 'equal' | 'add' | 'remove';
  leftIdx: number;
  rightIdx: number;
};

export const DIFF_PRESETS: readonly DiffPreset[] = [
  {
    id: 'json-config',
    leftName: 'config.staging.json',
    rightName: 'config.prod.json',
    leftText: `{
  "service": "runlumi-api",
  "version": "2.4.0",
  "server": {
    "host": "127.0.0.1",
    "port": 3000,
    "timeoutMs": 5000
  },
  "cache": {
    "enabled": false,
    "ttlSeconds": 60
  },
  "features": {
    "betaSearch": true,
    "strictRateLimit": false
  },
  "corsOrigins": [
    "http://localhost:4321"
  ]
}`,
    rightText: `{
  "service": "runlumi-api",
  "version": "2.5.1",
  "server": {
    "host": "0.0.0.0",
    "port": 8080,
    "timeoutMs": 12000
  },
  "cache": {
    "enabled": true,
    "ttlSeconds": 300,
    "strategy": "lru"
  },
  "features": {
    "betaSearch": true,
    "strictRateLimit": true
  },
  "corsOrigins": [
    "https://runlumi.app",
    "https://docs.runlumi.app"
  ]
}`,
  },
  {
    id: 'ts-refactor',
    leftName: 'userService.old.ts',
    rightName: 'userService.new.ts',
    leftText: `export function loadUser(id: string, client: any): Promise<any> {
  if (!id) {
    return Promise.reject(new Error('Missing user id'));
  }
  const path = '/api/users/' + id;
  return client.get(path)
    .then((res: any) => {
      if (!res.ok) {
        throw new Error('Request failed');
      }
      return res.data;
    })
    .then((payload: any) => {
      return payload.user;
    });
}`,
    rightText: `export type UserProfile = {
  id: string;
  name: string;
};

export type HttpClient = {
  get(path: string, opts?: { signal?: AbortSignal }): Promise<{ ok: boolean; status: number; data: { user: UserProfile } }>;
};

export async function loadUser(
  id: string,
  client: HttpClient,
  signal?: AbortSignal,
): Promise<UserProfile> {
  const cleanId = id.trim();
  if (!cleanId) {
    throw new Error('Missing user id');
  }
  const path = \`/api/v2/users/\${encodeURIComponent(cleanId)}\`;
  const res = await client.get(path, { signal });
  if (!res.ok) {
    throw new Error(\`Request failed with status \${res.status}\`);
  }
  return res.data.user;
}`,
  },
  {
    id: 'api-response',
    leftName: 'response-v1.json',
    rightName: 'response-v2.json',
    leftText: `{
  "status": "ok",
  "count": 2,
  "page": 1,
  "items": [
    {
      "id": 101,
      "title": "Invoice #2026-01",
      "amount": 125.00,
      "paid": true
    },
    {
      "id": 102,
      "title": "Invoice #2026-02",
      "amount": 89.50,
      "paid": false
    }
  ]
}`,
    rightText: `{
  "status": "ok",
  "total": 42,
  "nextCursor": "cur_01HX8K2",
  "items": [
    {
      "id": "inv_101",
      "title": "Invoice #2026-01",
      "amountCents": 12500,
      "currency": "USD",
      "paidAt": "2026-01-14T09:30:00Z"
    },
    {
      "id": "inv_102",
      "title": "Invoice #2026-02",
      "amountCents": 8950,
      "currency": "USD",
      "paidAt": null
    }
  ]
}`,
  },
  {
    id: 'prose-edit',
    leftName: 'release-draft.md',
    rightName: 'release-final.md',
    leftText: `# Release Notes v3.2

We improved startup speed across desktop browsers and fixed a bug where settings did not save after reloading.

## Highlights
- Faster search indexing for large folders.
- Updated dark theme colors for better contrast.
- Fixed export crash on empty documents.

Please send feedback to support@example.com if you see any issues.`,
    rightText: `# Release Notes v3.2.0

We reduced cold startup time by 38% across desktop browsers and fixed an issue where workspace settings reset after reloading.

## Highlights
- Incremental search indexing for large project folders.
- High-contrast dark theme colors meeting WCAG AA standards.
- Safer export handling when documents contain zero lines.
- Added keyboard shortcuts for jumping between diff hunks.

Share feedback on our issue tracker or email support@example.com.`,
  },
];

export function splitLines(text: string): string[] {
  if (text.length === 0) return [];
  const normalized = text.replace(/\r\n?/g, '\n');
  const trimmed = normalized.endsWith('\n') ? normalized.slice(0, -1) : normalized;
  return trimmed.split('\n');
}

export function normalizeLine(line: string, options: DiffOptions): string {
  let out = line;
  if (options.ignoreWhitespace) {
    out = out.replace(/\s+/g, '');
  } else if (options.ignoreLeadingTrailing) {
    out = out.trim();
  }
  if (options.ignoreCase) {
    out = out.toLowerCase();
  }
  return out;
}

function buildLineEntries(lines: string[], options: DiffOptions): LineEntry[] {
  const entries: LineEntry[] = [];
  for (let i = 0; i < lines.length; i++) {
    const text = lines[i];
    if (options.ignoreBlankLines && text.trim().length === 0) {
      continue;
    }
    entries.push({
      text,
      lineNo: i + 1,
      key: normalizeLine(text, options),
    });
  }
  return entries;
}

/**
 * Memory-compact Myers O(ND) diff on two key arrays.
 * Returns null if edit distance exceeds maxEditDistance.
 */
function myersDiffKeys(
  a: readonly string[],
  b: readonly string[],
  maxEditDistance: number,
): EditTokenOp[] | null {
  const n = a.length;
  const m = b.length;
  if (n === 0 && m === 0) return [];
  if (n === 0) {
    const ops: EditTokenOp[] = [];
    for (let j = 0; j < m; j++) ops.push({ kind: 'add', leftIdx: -1, rightIdx: j });
    return ops;
  }
  if (m === 0) {
    const ops: EditTokenOp[] = [];
    for (let i = 0; i < n; i++) ops.push({ kind: 'remove', leftIdx: i, rightIdx: -1 });
    return ops;
  }

  const limit = Math.min(n + m, maxEditDistance);
  const offset = limit;
  const v = new Int32Array(2 * limit + 1);
  v.fill(-1);
  v[offset + 1] = 0;

  // Store only the active slice [-d..d] at each step d to keep memory tight.
  const trace: Int32Array[] = [];
  let foundD = -1;

  for (let d = 0; d <= limit; d++) {
    const snapshot = new Int32Array(2 * d + 1);
    for (let k = -d; k <= d; k += 2) {
      let x: number;
      if (k === -d || (k !== d && v[offset + k - 1] < v[offset + k + 1])) {
        x = v[offset + k + 1];
      } else {
        x = v[offset + k - 1] + 1;
      }
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) {
        x++;
        y++;
      }
      v[offset + k] = x;
      snapshot[k + d] = x;
      if (x >= n && y >= m) {
        foundD = d;
        break;
      }
    }
    trace.push(snapshot);
    if (foundD !== -1) break;
  }

  if (foundD === -1) return null;

  const ops: EditTokenOp[] = [];
  let x = n;
  let y = m;

  for (let d = foundD; d > 0; d--) {
    const prev = trace[d - 1];
    const prevSpan = d - 1;
    const k = x - y;
    const getPrev = (diag: number): number => {
      if (diag < -prevSpan || diag > prevSpan) return -1;
      return prev[diag + prevSpan];
    };

    let prevK: number;
    if (k === -d || (k !== d && getPrev(k - 1) < getPrev(k + 1))) {
      prevK = k + 1;
    } else {
      prevK = k - 1;
    }
    const prevX = getPrev(prevK);
    const prevY = prevX - prevK;

    while (x > prevX && y > prevY) {
      x--;
      y--;
      ops.push({ kind: 'equal', leftIdx: x, rightIdx: y });
    }

    if (x === prevX) {
      y--;
      ops.push({ kind: 'add', leftIdx: -1, rightIdx: y });
    } else {
      x--;
      ops.push({ kind: 'remove', leftIdx: x, rightIdx: -1 });
    }
  }

  while (x > 0 && y > 0) {
    x--;
    y--;
    ops.push({ kind: 'equal', leftIdx: x, rightIdx: y });
  }

  ops.reverse();
  return ops;
}

/**
 * Fallback anchor-based diff using longest increasing subsequence of unique matching lines.
 * Guarantees O(N log N) completion when Myers exceeds MAX_MYERS_EDIT_DISTANCE.
 */
function fallbackAnchorDiff(a: readonly string[], b: readonly string[]): EditTokenOp[] {
  const n = a.length;
  const m = b.length;
  if (n === 0 && m === 0) return [];

  const aCounts = new Map<string, number>();
  const aPos = new Map<string, number>();
  for (let i = 0; i < n; i++) {
    const key = a[i];
    aCounts.set(key, (aCounts.get(key) ?? 0) + 1);
    aPos.set(key, i);
  }

  const bCounts = new Map<string, number>();
  const bPos = new Map<string, number>();
  for (let j = 0; j < m; j++) {
    const key = b[j];
    bCounts.set(key, (bCounts.get(key) ?? 0) + 1);
    bPos.set(key, j);
  }

  type Pair = { aIdx: number; bIdx: number };
  const anchors: Pair[] = [];
  for (const [key, countA] of aCounts.entries()) {
    if (countA === 1 && bCounts.get(key) === 1) {
      anchors.push({ aIdx: aPos.get(key)!, bIdx: bPos.get(key)! });
    }
  }
  anchors.sort((p, q) => p.aIdx - q.aIdx);

  // LIS on bIdx
  const tails: number[] = [];
  const prevIdx: number[] = new Array<number>(anchors.length).fill(-1);
  for (let i = 0; i < anchors.length; i++) {
    const val = anchors[i].bIdx;
    let lo = 0;
    let hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (anchors[tails[mid]].bIdx < val) lo = mid + 1;
      else hi = mid;
    }
    if (lo > 0) prevIdx[i] = tails[lo - 1];
    tails[lo] = i;
  }

  const chain: Pair[] = [];
  if (tails.length > 0) {
    let idx = tails[tails.length - 1];
    while (idx !== -1) {
      chain.push(anchors[idx]);
      idx = prevIdx[idx];
    }
    chain.reverse();
  }

  const ops: EditTokenOp[] = [];
  let curA = 0;
  let curB = 0;
  for (const anchor of chain) {
    // Expand matching context backwards from anchor if possible
    let leftLen = 0;
    while (
      curA + leftLen < anchor.aIdx &&
      curB + leftLen < anchor.bIdx &&
      a[curA + leftLen] === b[curB + leftLen]
    ) {
      ops.push({ kind: 'equal', leftIdx: curA + leftLen, rightIdx: curB + leftLen });
      leftLen++;
    }
    curA += leftLen;
    curB += leftLen;

    while (curA < anchor.aIdx) {
      ops.push({ kind: 'remove', leftIdx: curA, rightIdx: -1 });
      curA++;
    }
    while (curB < anchor.bIdx) {
      ops.push({ kind: 'add', leftIdx: -1, rightIdx: curB });
      curB++;
    }
    ops.push({ kind: 'equal', leftIdx: anchor.aIdx, rightIdx: anchor.bIdx });
    curA++;
    curB++;
  }

  while (curA < n && curB < m && a[curA] === b[curB]) {
    ops.push({ kind: 'equal', leftIdx: curA, rightIdx: curB });
    curA++;
    curB++;
  }
  while (curA < n) {
    ops.push({ kind: 'remove', leftIdx: curA, rightIdx: -1 });
    curA++;
  }
  while (curB < m) {
    ops.push({ kind: 'add', leftIdx: -1, rightIdx: curB });
    curB++;
  }

  return ops;
}

function tokenizeLine(line: string): string[] {
  const matches = line.match(/\s+|[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]/gu);
  return matches ?? [];
}

function mergeSpans(spans: InlineSpan[]): InlineSpan[] {
  if (spans.length <= 1) return spans;
  const merged: InlineSpan[] = [];
  for (const span of spans) {
    if (!span.text) continue;
    const last = merged[merged.length - 1];
    if (last && last.kind === span.kind) {
      last.text += span.text;
    } else {
      merged.push({ kind: span.kind, text: span.text });
    }
  }
  return merged;
}

export function computeInlineDiff(
  left: string,
  right: string,
  options: DiffOptions = DEFAULT_DIFF_OPTIONS,
): { leftSpans: InlineSpan[]; rightSpans: InlineSpan[] } {
  if (left === right) {
    return {
      leftSpans: left ? [{ kind: 'equal', text: left }] : [],
      rightSpans: right ? [{ kind: 'equal', text: right }] : [],
    };
  }
  if (left.length > MAX_INTRALINE_CHARS || right.length > MAX_INTRALINE_CHARS) {
    return {
      leftSpans: left ? [{ kind: 'remove', text: left }] : [],
      rightSpans: right ? [{ kind: 'add', text: right }] : [],
    };
  }

  const leftTokens = tokenizeLine(left);
  const rightTokens = tokenizeLine(right);
  const normalizeToken = (t: string): string => {
    let out = t;
    if (options.ignoreWhitespace && /^\s+$/.test(out)) return '';
    if (options.ignoreCase) out = out.toLowerCase();
    return out;
  };
  const leftKeys = leftTokens.map(normalizeToken);
  const rightKeys = rightTokens.map(normalizeToken);

  let prefix = 0;
  while (
    prefix < leftKeys.length &&
    prefix < rightKeys.length &&
    leftKeys[prefix] === rightKeys[prefix]
  ) {
    prefix++;
  }

  let suffix = 0;
  while (
    suffix < leftKeys.length - prefix &&
    suffix < rightKeys.length - prefix &&
    leftKeys[leftKeys.length - 1 - suffix] === rightKeys[rightKeys.length - 1 - suffix]
  ) {
    suffix++;
  }

  const midLeftKeys = leftKeys.slice(prefix, leftKeys.length - suffix);
  const midRightKeys = rightKeys.slice(prefix, rightKeys.length - suffix);

  const ops = myersDiffKeys(midLeftKeys, midRightKeys, MAX_INLINE_EDIT_DISTANCE);

  const leftSpans: InlineSpan[] = [];
  const rightSpans: InlineSpan[] = [];

  for (let i = 0; i < prefix; i++) {
    leftSpans.push({ kind: 'equal', text: leftTokens[i] });
    rightSpans.push({ kind: 'equal', text: rightTokens[i] });
  }

  if (ops) {
    for (const op of ops) {
      if (op.kind === 'equal') {
        leftSpans.push({ kind: 'equal', text: leftTokens[prefix + op.leftIdx] });
        rightSpans.push({ kind: 'equal', text: rightTokens[prefix + op.rightIdx] });
      } else if (op.kind === 'remove') {
        leftSpans.push({ kind: 'remove', text: leftTokens[prefix + op.leftIdx] });
      } else {
        rightSpans.push({ kind: 'add', text: rightTokens[prefix + op.rightIdx] });
      }
    }
  } else {
    for (let i = prefix; i < leftTokens.length - suffix; i++) {
      leftSpans.push({ kind: 'remove', text: leftTokens[i] });
    }
    for (let j = prefix; j < rightTokens.length - suffix; j++) {
      rightSpans.push({ kind: 'add', text: rightTokens[j] });
    }
  }

  for (let i = 0; i < suffix; i++) {
    leftSpans.push({ kind: 'equal', text: leftTokens[leftTokens.length - suffix + i] });
    rightSpans.push({ kind: 'equal', text: rightTokens[rightTokens.length - suffix + i] });
  }

  return {
    leftSpans: mergeSpans(leftSpans),
    rightSpans: mergeSpans(rightSpans),
  };
}

export function computeDiff(
  leftText: string,
  rightText: string,
  options: DiffOptions = DEFAULT_DIFF_OPTIONS,
): DiffResult {
  if (leftText.length > MAX_CHARS || rightText.length > MAX_CHARS) {
    return { ok: false, error: 'limit-chars' };
  }

  const leftRawLines = splitLines(leftText);
  const rightRawLines = splitLines(rightText);

  if (leftRawLines.length > MAX_LINES || rightRawLines.length > MAX_LINES) {
    return { ok: false, error: 'limit-lines' };
  }

  const leftEntries = buildLineEntries(leftRawLines, options);
  const rightEntries = buildLineEntries(rightRawLines, options);

  const leftKeys = leftEntries.map((e) => e.key);
  const rightKeys = rightEntries.map((e) => e.key);

  let prefix = 0;
  while (
    prefix < leftKeys.length &&
    prefix < rightKeys.length &&
    leftKeys[prefix] === rightKeys[prefix]
  ) {
    prefix++;
  }

  let suffix = 0;
  while (
    suffix < leftKeys.length - prefix &&
    suffix < rightKeys.length - prefix &&
    leftKeys[leftKeys.length - 1 - suffix] === rightKeys[rightKeys.length - 1 - suffix]
  ) {
    suffix++;
  }

  const midLeftKeys = leftKeys.slice(prefix, leftKeys.length - suffix);
  const midRightKeys = rightKeys.slice(prefix, rightKeys.length - suffix);

  let algorithm: 'myers' | 'lcs-fallback' = 'myers';
  let truncatedFallback = false;
  let midOps = myersDiffKeys(midLeftKeys, midRightKeys, MAX_MYERS_EDIT_DISTANCE);
  if (!midOps) {
    algorithm = 'lcs-fallback';
    truncatedFallback = true;
    midOps = fallbackAnchorDiff(midLeftKeys, midRightKeys);
  }

  const rawOps: RawOp[] = [];
  for (let i = 0; i < prefix; i++) {
    rawOps.push({ kind: 'equal', left: leftEntries[i], right: rightEntries[i] });
  }
  for (const op of midOps) {
    if (op.kind === 'equal') {
      rawOps.push({
        kind: 'equal',
        left: leftEntries[prefix + op.leftIdx],
        right: rightEntries[prefix + op.rightIdx],
      });
    } else if (op.kind === 'remove') {
      rawOps.push({
        kind: 'remove',
        left: leftEntries[prefix + op.leftIdx],
        right: null,
      });
    } else {
      rawOps.push({
        kind: 'add',
        left: null,
        right: rightEntries[prefix + op.rightIdx],
      });
    }
  }
  for (let i = 0; i < suffix; i++) {
    rawOps.push({
      kind: 'equal',
      left: leftEntries[leftEntries.length - suffix + i],
      right: rightEntries[rightEntries.length - suffix + i],
    });
  }

  const rows: SideBySideRow[] = [];
  const unifiedRows: UnifiedRow[] = [];
  const hunks: DiffHunk[] = [];

  let added = 0;
  let removed = 0;
  let modified = 0;
  let unchanged = 0;

  let idx = 0;
  while (idx < rawOps.length) {
    if (rawOps[idx].kind === 'equal') {
      const op = rawOps[idx];
      unchanged++;
      rows.push({
        kind: 'equal',
        leftLine: op.left!.lineNo,
        rightLine: op.right!.lineNo,
        leftText: op.left!.text,
        rightText: op.right!.text,
        leftSpans: null,
        rightSpans: null,
        hunkIndex: -1,
      });
      unifiedRows.push({
        kind: 'equal',
        leftLine: op.left!.lineNo,
        rightLine: op.right!.lineNo,
        text: op.left!.text,
        spans: null,
        hunkIndex: -1,
      });
      idx++;
      continue;
    }

    const hunkIndex = hunks.length;
    const rowStart = rows.length;
    const unifiedStart = unifiedRows.length;

    const removes: LineEntry[] = [];
    const adds: LineEntry[] = [];
    while (idx < rawOps.length && rawOps[idx].kind !== 'equal') {
      if (rawOps[idx].kind === 'remove') {
        removes.push(rawOps[idx].left!);
      } else {
        adds.push(rawOps[idx].right!);
      }
      idx++;
    }

    const pairCount = Math.min(removes.length, adds.length);
    const pairSpans: Array<{ leftSpans: InlineSpan[]; rightSpans: InlineSpan[] }> = [];

    for (let k = 0; k < pairCount; k++) {
      pairSpans.push(computeInlineDiff(removes[k].text, adds[k].text, options));
    }

    for (let k = 0; k < removes.length; k++) {
      unifiedRows.push({
        kind: 'remove',
        leftLine: removes[k].lineNo,
        rightLine: null,
        text: removes[k].text,
        spans: k < pairCount ? pairSpans[k].leftSpans : null,
        hunkIndex,
      });
    }
    for (let k = 0; k < adds.length; k++) {
      unifiedRows.push({
        kind: 'add',
        leftLine: null,
        rightLine: adds[k].lineNo,
        text: adds[k].text,
        spans: k < pairCount ? pairSpans[k].rightSpans : null,
        hunkIndex,
      });
    }

    const maxLen = Math.max(removes.length, adds.length);
    for (let k = 0; k < maxLen; k++) {
      if (k < pairCount) {
        modified++;
        rows.push({
          kind: 'modify',
          leftLine: removes[k].lineNo,
          rightLine: adds[k].lineNo,
          leftText: removes[k].text,
          rightText: adds[k].text,
          leftSpans: pairSpans[k].leftSpans,
          rightSpans: pairSpans[k].rightSpans,
          hunkIndex,
        });
      } else if (k < removes.length) {
        removed++;
        rows.push({
          kind: 'remove',
          leftLine: removes[k].lineNo,
          rightLine: null,
          leftText: removes[k].text,
          rightText: null,
          leftSpans: null,
          rightSpans: null,
          hunkIndex,
        });
      } else {
        added++;
        rows.push({
          kind: 'add',
          leftLine: null,
          rightLine: adds[k].lineNo,
          leftText: null,
          rightText: adds[k].text,
          leftSpans: null,
          rightSpans: null,
          hunkIndex,
        });
      }
    }

    const prevLeft = rows[rowStart - 1]?.leftLine ?? 0;
    const prevRight = rows[rowStart - 1]?.rightLine ?? 0;

    hunks.push({
      index: hunkIndex,
      startLeft: removes.length > 0 ? removes[0].lineNo : prevLeft,
      countLeft: removes.length,
      startRight: adds.length > 0 ? adds[0].lineNo : prevRight,
      countRight: adds.length,
      rowStart,
      rowEnd: rows.length,
      unifiedStart,
      unifiedEnd: unifiedRows.length,
    });
  }

  const totalEffective = leftEntries.length + rightEntries.length;
  const similarity = totalEffective === 0 ? 1 : (2 * unchanged) / totalEffective;

  return {
    ok: true,
    rows,
    unifiedRows,
    hunks,
    summary: {
      leftLines: leftRawLines.length,
      rightLines: rightRawLines.length,
      added,
      removed,
      modified,
      unchanged,
      totalHunks: hunks.length,
      similarity,
      truncatedFallback,
      algorithm,
    },
  };
}

function sanitizePatchName(name: string, fallback: string): string {
  const cleaned = name.replace(/[\r\n\t]+/g, ' ').trim();
  return cleaned || fallback;
}

export function generateUnifiedPatch(
  result: Extract<DiffResult, { ok: true }>,
  leftName: string,
  rightName: string,
  contextLines: ContextMode = 3,
): string {
  if (result.hunks.length === 0) return '';

  const uRows = result.unifiedRows;
  const total = uRows.length;
  const ctx = contextLines === 'all' ? total : contextLines;

  // Determine merged [start, end) ranges in unifiedRows
  const ranges: Array<{ start: number; end: number }> = [];
  for (const hunk of result.hunks) {
    const start = Math.max(0, hunk.unifiedStart - ctx);
    const end = Math.min(total, hunk.unifiedEnd + ctx);
    const prev = ranges[ranges.length - 1];
    if (prev && start <= prev.end) {
      prev.end = Math.max(prev.end, end);
    } else {
      ranges.push({ start, end });
    }
  }

  const safeLeft = sanitizePatchName(leftName, 'original.txt');
  const safeRight = sanitizePatchName(rightName, 'modified.txt');
  const lines: string[] = [`--- a/${safeLeft}`, `+++ b/${safeRight}`];

  for (const range of ranges) {
    let oldCount = 0;
    let newCount = 0;
    let oldStart: number | null = null;
    let newStart: number | null = null;

    for (let i = range.start; i < range.end; i++) {
      const row = uRows[i];
      if (row.kind === 'equal') {
        if (oldStart === null) oldStart = row.leftLine;
        if (newStart === null) newStart = row.rightLine;
        oldCount++;
        newCount++;
      } else if (row.kind === 'remove') {
        if (oldStart === null) oldStart = row.leftLine;
        oldCount++;
      } else {
        if (newStart === null) newStart = row.rightLine;
        newCount++;
      }
    }

    // Standard git diff convention when a side has 0 lines in the hunk
    if (oldStart === null) {
      const prevRow = uRows[range.start - 1];
      oldStart = prevRow?.leftLine ?? 0;
    }
    if (newStart === null) {
      const prevRow = uRows[range.start - 1];
      newStart = prevRow?.rightLine ?? 0;
    }

    lines.push(`@@ -${oldStart},${oldCount} +${newStart},${newCount} @@`);
    for (let i = range.start; i < range.end; i++) {
      const row = uRows[i];
      const prefix = row.kind === 'add' ? '+' : row.kind === 'remove' ? '-' : ' ';
      lines.push(prefix + row.text);
    }
  }

  return lines.join('\n') + '\n';
}

export function buildDisplayItems<T extends { kind: string }>(
  rows: readonly T[],
  contextLines: ContextMode,
  collapseUnchanged: boolean,
): DisplayItem<T>[] {
  if (!collapseUnchanged || contextLines === 'all' || rows.length === 0) {
    return rows.map((row, rowIndex) => ({ kind: 'row', row, rowIndex }));
  }

  const hasChanges = rows.some((row) => row.kind !== 'equal');
  if (!hasChanges) {
    return rows.map((row, rowIndex) => ({ kind: 'row', row, rowIndex }));
  }

  const keep = new Uint8Array(rows.length);
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].kind !== 'equal') {
      const start = Math.max(0, i - contextLines);
      const end = Math.min(rows.length - 1, i + contextLines);
      for (let j = start; j <= end; j++) {
        keep[j] = 1;
      }
    }
  }

  const items: DisplayItem<T>[] = [];
  let i = 0;
  while (i < rows.length) {
    if (keep[i] === 1) {
      items.push({ kind: 'row', row: rows[i], rowIndex: i });
      i++;
    } else {
      const start = i;
      while (i < rows.length && keep[i] === 0) i++;
      items.push({ kind: 'fold', count: i - start, id: `fold-${start}-${i}` });
    }
  }
  return items;
}

export function buildMinimapSegments(
  rows: readonly SideBySideRow[],
): MinimapSegment[] {
  if (rows.length === 0) return [];
  const total = rows.length;
  const segments: MinimapSegment[] = [];

  let i = 0;
  while (i < total) {
    const kind = rows[i].kind;
    const start = i;
    while (i < total && rows[i].kind === kind) i++;
    if (kind !== 'equal') {
      segments.push({
        kind,
        startFraction: start / total,
        endFraction: i / total,
      });
    }
  }
  return segments;
}
