export type Participant = {
  id: string;
  name: string;
};

export type ExclusionRule = {
  id: string;
  fromId: string;
  toId: string;
  bidirectional: boolean;
};

export type DrawMode = 'csprng' | 'seeded';

export type EventDetails = {
  title: string;
  budget: string;
  date: string;
  location: string;
  notes: string;
};

export type Assignment = {
  giverId: string;
  giverName: string;
  receiverId: string;
  receiverName: string;
};

export type DrawErrorCode =
  | 'errTooFewParticipants'
  | 'errTooManyParticipants'
  | 'errEmptyParticipantName'
  | 'errDuplicateParticipantName'
  | 'errNoTwoCycleNeedsThree'
  | 'errParticipantNoValidReceiver'
  | 'errParticipantNoValidGiver'
  | 'errImpossibleConstraints'
  | 'errSearchBudgetExceeded';

export type DrawSuccess = {
  ok: true;
  assignments: Assignment[];
  seedUsed: number | null;
  twoCycleCount: number;
  cycleLengths: number[];
  isSingleCycle: boolean;
};

export type DrawFailure = {
  ok: false;
  errorCode: DrawErrorCode;
  participantName?: string;
};

export type DrawResult = DrawSuccess | DrawFailure;

export type RevealPayload = {
  v: 1;
  g: string;
  r: string;
  t?: string;
  b?: string;
  d?: string;
  l?: string;
  n?: string;
};

export type EncryptedLinkRecord = {
  giverId: string;
  giverName: string;
  receiverId: string;
  receiverName: string;
  fragment: string;
  token: string;
  key: string;
};

export type DecryptErrorCode =
  | 'errInvalidRevealFormat'
  | 'errInvalidRevealKey'
  | 'errInvalidRevealToken'
  | 'errDecryptFailed'
  | 'errInvalidPayload'
  | 'errCryptoUnavailable';

export type DecryptResult =
  | { ok: true; payload: RevealPayload }
  | { ok: false; errorCode: DecryptErrorCode };

export const BOUNDS = {
  minParticipants: 2,
  maxParticipants: 60,
  maxNameLength: 80,
  maxEventFieldLength: 160,
  maxNoteLength: 400,
  maxExclusions: 600,
  maxNodes: 200_000,
} as const;

export const DEFAULT_PARTICIPANTS: Participant[] = [
  { id: 'p-1', name: 'Clara' },
  { id: 'p-2', name: 'Lucas' },
  { id: 'p-3', name: 'Hannah' },
  { id: 'p-4', name: 'Mateo' },
  { id: 'p-5', name: 'Nora' },
  { id: 'p-6', name: 'Owen' },
];

export const DEFAULT_EXCLUSIONS: ExclusionRule[] = [
  { id: 'ex-1', fromId: 'p-1', toId: 'p-2', bidirectional: true },
];

export const DEFAULT_SEED_TEXT = '2026';

export type RngFn = () => number;

/**
 * Normalizes a numeric or text seed into a 32-bit unsigned integer using FNV-1a hashing
 * for text inputs so passphrases like "winter-2026" stay deterministic across platforms.
 */
export function normalizeSeed(raw: string | number): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.trunc(raw) >>> 0;
  }
  const text = String(raw).trim();
  if (/^-?\d+$/.test(text)) {
    const parsed = Number(text);
    if (Number.isSafeInteger(parsed)) {
      return parsed >>> 0;
    }
  }
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Deterministic 32-bit PRNG (Mulberry32). Returns floats in [0, 1).
 */
export function createMulberry32(seed: number): RngFn {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Cryptographically secure PRNG backed by globalThis.crypto.getRandomValues.
 */
export function createCsprng(): RngFn {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || typeof cryptoObj.getRandomValues !== 'function') {
    throw new Error('Web Crypto getRandomValues is unavailable');
  }
  return () => {
    const buf = new Uint32Array(1);
    cryptoObj.getRandomValues(buf);
    return buf[0] / 4294967296;
  };
}

function shuffleInPlace<T>(items: T[], rng: RngFn): T[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

/**
 * Parses raw text separated by newlines, commas, or semicolons into cleaned unique names.
 */
export function parseParticipantLines(raw: string): {
  names: string[];
  duplicates: string[];
  truncatedCount: number;
} {
  const tokens = raw
    .split(/[\r\n,;]+/)
    .map((s) => s.trim().slice(0, BOUNDS.maxNameLength))
    .filter((s) => s.length > 0);

  const seen = new Set<string>();
  const names: string[] = [];
  const duplicates: string[] = [];
  let truncatedCount = 0;

  for (const name of tokens) {
    const key = name.toLowerCase();
    if (seen.has(key)) {
      duplicates.push(name);
      continue;
    }
    if (names.length >= BOUNDS.maxParticipants) {
      truncatedCount += 1;
      continue;
    }
    seen.add(key);
    names.push(name);
  }

  return { names, duplicates, truncatedCount };
}

/**
 * Checks whether a perfect matching exists on the directed bipartite graph
 * defined by `allowed[giver][receiver]` (used to prove mathematical infeasibility
 * in O(V * E) when 2-cycles are allowed).
 */
function hasPerfectBipartiteMatching(allowed: number[][], n: number): boolean {
  const matchR = new Int32Array(n).fill(-1);

  const tryAugment = (u: number, visited: Uint8Array): boolean => {
    const adj = allowed[u];
    for (let k = 0; k < adj.length; k += 1) {
      const v = adj[k];
      if (visited[v]) continue;
      visited[v] = 1;
      if (matchR[v] === -1 || tryAugment(matchR[v], visited)) {
        matchR[v] = u;
        return true;
      }
    }
    return false;
  };

  for (let u = 0; u < n; u += 1) {
    const visited = new Uint8Array(n);
    if (!tryAugment(u, visited)) {
      return false;
    }
  }
  return true;
}

/**
 * Analyzes permutation cycles on an assignment array `assigned[i] = j`.
 */
export function analyzeCycles(assigned: readonly number[]): {
  cycleLengths: number[];
  twoCycleCount: number;
  isSingleCycle: boolean;
} {
  const n = assigned.length;
  const visited = new Uint8Array(n);
  const cycleLengths: number[] = [];

  for (let i = 0; i < n; i += 1) {
    if (visited[i]) continue;
    let cur = i;
    let length = 0;
    while (!visited[cur]) {
      visited[cur] = 1;
      cur = assigned[cur];
      length += 1;
      if (length > n + 1) break;
    }
    if (length > 0) {
      cycleLengths.push(length);
    }
  }

  cycleLengths.sort((a, b) => b - a);
  const twoCycles: number[] = cycleLengths.filter((len) => len === 2);
  return {
    cycleLengths,
    twoCycleCount: twoCycles.length,
    isSingleCycle: cycleLengths.length === 1 && n > 0,
  };
}

/**
 * Returns directed/grouped anonymous cycle chains from assignments without exposing names
 * unless requested by the caller.
 */
export function extractCycleIndexChains(assignments: readonly Assignment[]): number[][] {
  const idToIndex = new Map<string, number>();
  assignments.forEach((a, idx) => idToIndex.set(a.giverId, idx));
  const assigned = assignments.map((a) => idToIndex.get(a.receiverId) ?? -1);
  const n = assigned.length;
  const visited = new Uint8Array(n);
  const chains: number[][] = [];

  for (let i = 0; i < n; i += 1) {
    if (visited[i]) continue;
    const chain: number[] = [];
    let cur = i;
    while (cur >= 0 && cur < n && !visited[cur]) {
      visited[cur] = 1;
      chain.push(cur);
      cur = assigned[cur];
    }
    if (chain.length > 0) {
      chains.push(chain);
    }
  }

  chains.sort((a, b) => b.length - a.length);
  return chains;
}

export type SolveInput = {
  participants: readonly Participant[];
  exclusions: readonly ExclusionRule[];
  allowTwoCycles: boolean;
  mode: DrawMode;
  seed?: string | number;
  rng?: RngFn;
  maxNodes?: number;
};

/**
 * Solves a constraint-safe Secret Santa derangement with optional no-2-cycle enforcement,
 * supporting both CSPRNG and seeded Mulberry32 deterministic draws.
 */
export function solveSecretSanta(input: SolveInput): DrawResult {
  const participants = input.participants.map((p) => ({
    id: p.id,
    name: p.name.trim(),
  }));

  if (participants.length < BOUNDS.minParticipants) {
    return { ok: false, errorCode: 'errTooFewParticipants' };
  }
  if (participants.length > BOUNDS.maxParticipants) {
    return { ok: false, errorCode: 'errTooManyParticipants' };
  }

  const seenNames = new Set<string>();
  const indexById = new Map<string, number>();
  for (let i = 0; i < participants.length; i += 1) {
    const p = participants[i];
    if (!p.name) {
      return { ok: false, errorCode: 'errEmptyParticipantName' };
    }
    const lower = p.name.toLowerCase();
    if (seenNames.has(lower)) {
      return {
        ok: false,
        errorCode: 'errDuplicateParticipantName',
        participantName: p.name,
      };
    }
    seenNames.add(lower);
    indexById.set(p.id, i);
  }

  const n = participants.length;
  if (n === 2 && !input.allowTwoCycles) {
    return { ok: false, errorCode: 'errNoTwoCycleNeedsThree' };
  }

  // Build forbidden matrix
  const forbidden: Uint8Array[] = Array.from({ length: n }, (_, i) => {
    const row = new Uint8Array(n);
    row[i] = 1; // No self-draws
    return row;
  });

  for (const rule of input.exclusions) {
    const fromIdx = indexById.get(rule.fromId);
    const toIdx = indexById.get(rule.toId);
    if (fromIdx === undefined || toIdx === undefined || fromIdx === toIdx) {
      continue;
    }
    forbidden[fromIdx][toIdx] = 1;
    if (rule.bidirectional) {
      forbidden[toIdx][fromIdx] = 1;
    }
  }

  // Build adjacency lists & quick degree checks
  const allowed: number[][] = Array.from({ length: n }, () => []);
  const inDegree = new Int32Array(n);

  for (let u = 0; u < n; u += 1) {
    for (let v = 0; v < n; v += 1) {
      if (forbidden[u][v] === 0) {
        allowed[u].push(v);
        inDegree[v] += 1;
      }
    }
    if (allowed[u].length === 0) {
      return {
        ok: false,
        errorCode: 'errParticipantNoValidReceiver',
        participantName: participants[u].name,
      };
    }
  }

  for (let v = 0; v < n; v += 1) {
    if (inDegree[v] === 0) {
      return {
        ok: false,
        errorCode: 'errParticipantNoValidGiver',
        participantName: participants[v].name,
      };
    }
  }

  // Exact bipartite perfect matching pre-check proves infeasibility immediately
  if (!hasPerfectBipartiteMatching(allowed, n)) {
    return { ok: false, errorCode: 'errImpossibleConstraints' };
  }

  // Initialize RNG
  const seedUsed = input.mode === 'seeded' ? normalizeSeed(input.seed ?? DEFAULT_SEED_TEXT) : null;
  const rng: RngFn =
    input.rng ?? (seedUsed !== null ? createMulberry32(seedUsed) : createCsprng());

  // Shuffle candidate lists per giver and assign a random tie-break priority
  const randomizedAdj: number[][] = allowed.map((list) => shuffleInPlace([...list], rng));
  const tieOrder: number[] = shuffleInPlace(
    Array.from({ length: n }, (_, i) => i),
    rng,
  );
  const tieRank = new Int32Array(n);
  for (let i = 0; i < n; i += 1) {
    tieRank[tieOrder[i]] = i;
  }

  const assigned = new Int32Array(n).fill(-1);
  const usedReceiver = new Uint8Array(n);
  const maxNodes = input.maxNodes ?? BOUNDS.maxNodes;
  const allowTwoCycles = input.allowTwoCycles;
  const counter = { nodes: 0, aborted: false };

  const countValidOptions = (u: number): number => {
    const adj = randomizedAdj[u];
    let count = 0;
    for (let k = 0; k < adj.length; k += 1) {
      const v = adj[k];
      if (usedReceiver[v]) continue;
      if (!allowTwoCycles && assigned[v] === u) continue;
      count += 1;
    }
    return count;
  };

  const forwardCheck = (remaining: number): boolean => {
    if (remaining === 0) return true;
    for (let u = 0; u < n; u += 1) {
      if (assigned[u] !== -1) continue;
      if (countValidOptions(u) === 0) return false;
    }
    return true;
  };

  const backtrack = (remaining: number): boolean => {
    if (remaining === 0) return true;
    if (counter.nodes >= maxNodes) {
      counter.aborted = true;
      return false;
    }
    counter.nodes += 1;

    // MRV: pick unassigned giver with fewest valid receivers (tie-break randomly)
    let chosenGiver = -1;
    let bestCount = n + 1;
    let bestRank = n + 1;

    for (let u = 0; u < n; u += 1) {
      if (assigned[u] !== -1) continue;
      const optCount = countValidOptions(u);
      if (optCount === 0) return false;
      if (optCount < bestCount || (optCount === bestCount && tieRank[u] < bestRank)) {
        chosenGiver = u;
        bestCount = optCount;
        bestRank = tieRank[u];
      }
    }

    if (chosenGiver === -1) return false;

    const candidates = randomizedAdj[chosenGiver];
    for (let k = 0; k < candidates.length; k += 1) {
      const receiver = candidates[k];
      if (usedReceiver[receiver]) continue;
      if (!allowTwoCycles && assigned[receiver] === chosenGiver) continue;

      assigned[chosenGiver] = receiver;
      usedReceiver[receiver] = 1;

      if (forwardCheck(remaining - 1) && backtrack(remaining - 1)) {
        return true;
      }

      assigned[chosenGiver] = -1;
      usedReceiver[receiver] = 0;
      if (counter.aborted) return false;
    }

    return false;
  };

  const solved = backtrack(n);
  if (!solved) {
    return {
      ok: false,
      errorCode: counter.aborted ? 'errSearchBudgetExceeded' : 'errImpossibleConstraints',
    };
  }

  const assignedArr = Array.from(assigned);
  const { cycleLengths, twoCycleCount, isSingleCycle } = analyzeCycles(assignedArr);

  const assignments: Assignment[] = assignedArr.map((receiverIdx, giverIdx) => ({
    giverId: participants[giverIdx].id,
    giverName: participants[giverIdx].name,
    receiverId: participants[receiverIdx].id,
    receiverName: participants[receiverIdx].name,
  }));

  return {
    ok: true,
    assignments,
    seedUsed,
    twoCycleCount,
    cycleLengths,
    isSingleCycle,
  };
}

/**
 * Pure RFC 4648 base64url encoder (no padding) that works in both browsers and Node 24.
 */
const B64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export function bytesToBase64Url(bytes: Uint8Array): string {
  let out = '';
  let i = 0;
  while (i < bytes.length) {
    const b0 = bytes[i];
    const hasB1 = i + 1 < bytes.length;
    const hasB2 = i + 2 < bytes.length;
    const b1 = hasB1 ? bytes[i + 1] : 0;
    const b2 = hasB2 ? bytes[i + 2] : 0;

    out += B64_ALPHABET[b0 >>> 2];
    out += B64_ALPHABET[((b0 & 0x03) << 4) | (b1 >>> 4)];
    if (hasB1) {
      out += B64_ALPHABET[((b1 & 0x0f) << 2) | (b2 >>> 6)];
    }
    if (hasB2) {
      out += B64_ALPHABET[b2 & 0x3f];
    }
    i += 3;
  }
  return out;
}

const B64_LOOKUP = new Int16Array(128).fill(-1);
for (let i = 0; i < B64_ALPHABET.length; i += 1) {
  B64_LOOKUP[B64_ALPHABET.charCodeAt(i)] = i;
}
// Accept standard base64 chars too in case a chat app replaced them
B64_LOOKUP['+'.charCodeAt(0)] = 62;
B64_LOOKUP['/'.charCodeAt(0)] = 63;

export function base64UrlToBytes(input: string): Uint8Array | null {
  const clean = input.trim().replace(/=+$/g, '');
  if (!clean) return new Uint8Array(0);
  if (clean.length % 4 === 1) return null;

  const outLen = Math.floor((clean.length * 3) / 4);
  const out = new Uint8Array(outLen);
  let outIdx = 0;

  for (let i = 0; i < clean.length; i += 4) {
    const c0 = clean.charCodeAt(i);
    const c1 = clean.charCodeAt(i + 1);
    const v0 = c0 < 128 ? B64_LOOKUP[c0] : -1;
    const v1 = c1 < 128 ? B64_LOOKUP[c1] : -1;
    if (v0 < 0 || v1 < 0) return null;

    const hasC2 = i + 2 < clean.length;
    const hasC3 = i + 3 < clean.length;
    const c2 = hasC2 ? clean.charCodeAt(i + 2) : 0;
    const c3 = hasC3 ? clean.charCodeAt(i + 3) : 0;
    const v2 = hasC2 ? (c2 < 128 ? B64_LOOKUP[c2] : -1) : 0;
    const v3 = hasC3 ? (c3 < 128 ? B64_LOOKUP[c3] : -1) : 0;
    if ((hasC2 && v2 < 0) || (hasC3 && v3 < 0)) return null;

    out[outIdx++] = (v0 << 2) | (v1 >>> 4);
    if (hasC2 && outIdx < outLen) {
      out[outIdx++] = ((v1 & 0x0f) << 4) | (v2 >>> 2);
    }
    if (hasC3 && outIdx < outLen) {
      out[outIdx++] = ((v2 & 0x03) << 6) | v3;
    }
  }

  return out;
}

/**
 * Extracts a `#reveal=<token>#<key>` fragment from either a full URL or raw hash string.
 */
export function extractRevealHashFromUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const idx = trimmed.indexOf('#reveal=');
  if (idx !== -1) {
    return trimmed.slice(idx).trim();
  }
  if (trimmed.startsWith('reveal=')) {
    return '#' + trimmed;
  }
  return null;
}

/**
 * Parses `#reveal=<base64url(iv+ciphertext)>#<base64url(key)>` into `{ token, key }`.
 */
export function parseRevealFragment(raw: string): { token: string; key: string } | null {
  const normalized = extractRevealHashFromUrl(raw);
  if (!normalized) return null;
  const match = /^#reveal=([A-Za-z0-9\-_+=]+)#([A-Za-z0-9\-_+=]+)$/.exec(normalized);
  if (!match) return null;
  return { token: match[1], key: match[2] };
}

function getSubtleCrypto(): SubtleCrypto | null {
  const c = globalThis.crypto;
  if (!c || !c.subtle) return null;
  return c.subtle;
}

/**
 * Builds a compact reveal payload omitting empty optional fields.
 */
export function buildRevealPayload(assignment: Assignment, event: EventDetails): RevealPayload {
  const payload: RevealPayload = {
    v: 1,
    g: assignment.giverName,
    r: assignment.receiverName,
  };
  const title = event.title.trim().slice(0, BOUNDS.maxEventFieldLength);
  const budget = event.budget.trim().slice(0, BOUNDS.maxEventFieldLength);
  const date = event.date.trim().slice(0, BOUNDS.maxEventFieldLength);
  const location = event.location.trim().slice(0, BOUNDS.maxEventFieldLength);
  const notes = event.notes.trim().slice(0, BOUNDS.maxNoteLength);

  if (title) payload.t = title;
  if (budget) payload.b = budget;
  if (date) payload.d = date;
  if (location) payload.l = location;
  if (notes) payload.n = notes;
  return payload;
}

/**
 * Encrypts a single participant's reveal payload using AES-256-GCM.
 * Returns fragment `#reveal=<base64url(iv+ciphertext)>#<base64url(key)>`.
 * The raw 256-bit key stays exclusively in the URL fragment after `#`.
 */
export async function encryptRevealPayload(
  payload: RevealPayload,
): Promise<{ fragment: string; token: string; key: string }> {
  const subtle = getSubtleCrypto();
  if (!subtle) {
    throw new Error('Web Crypto SubtleCrypto is unavailable');
  }

  const rawKey = new Uint8Array(32);
  globalThis.crypto.getRandomValues(rawKey);
  const iv = new Uint8Array(12);
  globalThis.crypto.getRandomValues(iv);

  const cryptoKey = await subtle.importKey(
    'raw',
    new Uint8Array(rawKey),
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt'],
  );

  const encoded = new TextEncoder().encode(JSON.stringify(payload));
  const cipherBuffer = await subtle.encrypt(
    { name: 'AES-GCM', iv: new Uint8Array(iv) },
    cryptoKey,
    new Uint8Array(encoded),
  );

  const cipherBytes = new Uint8Array(cipherBuffer);
  const combined = new Uint8Array(iv.length + cipherBytes.length);
  combined.set(iv, 0);
  combined.set(cipherBytes, iv.length);

  const token = bytesToBase64Url(combined);
  const key = bytesToBase64Url(rawKey);
  return {
    fragment: `#reveal=${token}#${key}`,
    token,
    key,
  };
}

/**
 * Encrypts all assignments into independent per-participant AES-256-GCM reveal links.
 */
export async function encryptAssignments(
  assignments: readonly Assignment[],
  event: EventDetails,
): Promise<EncryptedLinkRecord[]> {
  const results: EncryptedLinkRecord[] = [];
  for (const assignment of assignments) {
    const payload = buildRevealPayload(assignment, event);
    const enc = await encryptRevealPayload(payload);
    results.push({
      giverId: assignment.giverId,
      giverName: assignment.giverName,
      receiverId: assignment.receiverId,
      receiverName: assignment.receiverName,
      fragment: enc.fragment,
      token: enc.token,
      key: enc.key,
    });
  }
  return results;
}

/**
 * Decrypts a `#reveal=<token>#<key>` fragment (or full URL containing it) using AES-256-GCM.
 */
export async function decryptRevealLink(rawInput: string): Promise<DecryptResult> {
  const subtle = getSubtleCrypto();
  if (!subtle) {
    return { ok: false, errorCode: 'errCryptoUnavailable' };
  }

  const parsed = parseRevealFragment(rawInput);
  if (!parsed) {
    return { ok: false, errorCode: 'errInvalidRevealFormat' };
  }

  const keyBytes = base64UrlToBytes(parsed.key);
  if (!keyBytes || keyBytes.length !== 32) {
    return { ok: false, errorCode: 'errInvalidRevealKey' };
  }

  const combined = base64UrlToBytes(parsed.token);
  // 12-byte IV + at least 16-byte GCM auth tag + non-empty ciphertext
  if (!combined || combined.length < 29) {
    return { ok: false, errorCode: 'errInvalidRevealToken' };
  }

  const iv = combined.slice(0, 12);
  const ciphertext = combined.slice(12);

  let plaintext: ArrayBuffer;
  try {
    const cryptoKey = await subtle.importKey(
      'raw',
      new Uint8Array(keyBytes),
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt'],
    );
    plaintext = await subtle.decrypt(
      { name: 'AES-GCM', iv: new Uint8Array(iv) },
      cryptoKey,
      new Uint8Array(ciphertext),
    );
  } catch {
    return { ok: false, errorCode: 'errDecryptFailed' };
  }

  let data: unknown;
  try {
    const text = new TextDecoder().decode(new Uint8Array(plaintext));
    data = JSON.parse(text);
  } catch {
    return { ok: false, errorCode: 'errInvalidPayload' };
  }

  if (
    typeof data !== 'object' ||
    data === null ||
    !('v' in data && data.v === 1) ||
    !('g' in data && typeof data.g === 'string' && data.g.trim().length > 0) ||
    !('r' in data && typeof data.r === 'string' && data.r.trim().length > 0)
  ) {
    return { ok: false, errorCode: 'errInvalidPayload' };
  }

  const payload: RevealPayload = {
    v: 1,
    g: data.g,
    r: data.r,
  };
  if ('t' in data && typeof data.t === 'string') payload.t = data.t;
  if ('b' in data && typeof data.b === 'string') payload.b = data.b;
  if ('d' in data && typeof data.d === 'string') payload.d = data.d;
  if ('l' in data && typeof data.l === 'string') payload.l = data.l;
  if ('n' in data && typeof data.n === 'string') payload.n = data.n;

  return { ok: true, payload };
}

/**
 * Escapes a single CSV field and neutralizes spreadsheet formula injection.
 */
export function csvCell(value: string): string {
  const neutralized = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  const escaped = neutralized.replaceAll('"', '""');
  return `"${escaped}"`;
}

export type CsvHeaders = {
  giver: string;
  receiver: string;
  event: string;
  budget: string;
  date: string;
  location: string;
  link: string;
};

/**
 * Builds an organizer backup CSV file.
 */
export function buildCsvExport(
  assignments: readonly Assignment[],
  event: EventDetails,
  headers: CsvHeaders,
  linksByGiverId?: ReadonlyMap<string, string>,
  includeReceivers = true,
): string {
  const cols = includeReceivers
    ? [headers.giver, headers.receiver, headers.event, headers.budget, headers.date, headers.location, headers.link]
    : [headers.giver, headers.event, headers.budget, headers.date, headers.location, headers.link];

  const rows: string[] = [cols.map(csvCell).join(',')];

  for (const a of assignments) {
    const link = linksByGiverId?.get(a.giverId) ?? '';
    const values = includeReceivers
      ? [a.giverName, a.receiverName, event.title, event.budget, event.date, event.location, link]
      : [a.giverName, event.title, event.budget, event.date, event.location, link];
    rows.push(values.map(csvCell).join(','));
  }

  return rows.join('\n');
}

/**
 * Builds an organizer backup JSON file containing event details, settings, pairings, and links.
 */
export function buildJsonExport(params: {
  event: EventDetails;
  mode: DrawMode;
  seedUsed: number | null;
  allowTwoCycles: boolean;
  cycleLengths: readonly number[];
  assignments: readonly Assignment[];
  exclusions: readonly ExclusionRule[];
  linksByGiverId?: ReadonlyMap<string, string>;
}): string {
  const payload = {
    version: 1,
    algorithm: 'AES-256-GCM',
    drawMode: params.mode,
    seedUsed: params.seedUsed,
    allowTwoCycles: params.allowTwoCycles,
    cycleLengths: params.cycleLengths,
    event: params.event,
    exclusions: params.exclusions.map((e) => ({
      fromId: e.fromId,
      toId: e.toId,
      bidirectional: e.bidirectional,
    })),
    assignments: params.assignments.map((a) => ({
      giver: a.giverName,
      receiver: a.receiverName,
      revealLink: params.linksByGiverId?.get(a.giverId) ?? '',
    })),
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Formats a personalized invite message from a localized template string.
 */
export function buildInviteMessage(
  template: string,
  vars: {
    giver: string;
    event: string;
    budget: string;
    date: string;
    location: string;
    link: string;
  },
): string {
  return template
    .replaceAll('{giver}', vars.giver)
    .replaceAll('{event}', vars.event)
    .replaceAll('{budget}', vars.budget)
    .replaceAll('{date}', vars.date)
    .replaceAll('{location}', vars.location)
    .replaceAll('{link}', vars.link);
}
