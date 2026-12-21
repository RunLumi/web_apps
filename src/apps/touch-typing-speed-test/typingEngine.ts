export type TestMode = 'time' | 'quote';
export type TimeLimit = 15 | 30 | 60 | 120;
export type ContentPack = 'common' | 'quotes' | 'science' | 'punctuation';
export type WordBankLang = 'en' | 'vi';
export type SpeedTier = 'warmup' | 'steady' | 'pro' | 'blazing' | 'legend';
export type HeatSeverity = 'none' | 'low' | 'medium' | 'high';

export const TIME_LIMITS: readonly TimeLimit[] = [15, 30, 60, 120];
export const CONTENT_PACKS: readonly ContentPack[] = ['common', 'quotes', 'science', 'punctuation'];
export const BANK_LANGS: readonly WordBankLang[] = ['en', 'vi'];

export type SessionConfig = {
  mode: TestMode;
  timeLimitSec: TimeLimit;
  pack: ContentPack;
  bankLang: WordBankLang;
  isDrill?: boolean;
  drillKeys?: readonly string[];
};

export type SecondBucket = {
  correct: number;
  total: number;
  errors: number;
};

export type TypingSession = {
  target: string;
  typed: string;
  startedAtMs: number | null;
  finishedAtMs: number | null;
  mode: TestMode;
  timeLimitSec: TimeLimit;
  pack: ContentPack;
  bankLang: WordBankLang;
  totalKeystrokes: number;
  totalErrors: number;
  keyErrors: Record<string, number>;
  keyHits: Record<string, number>;
  secondBuckets: Record<number, SecondBucket>;
  isComplete: boolean;
  isDrill: boolean;
  drillKeys: string[];
};

export type TypingMetrics = {
  elapsedMs: number;
  remainingMs: number;
  netWpm: number;
  rawWpm: number;
  accuracy: number;
  errorCount: number;
  consistency: number;
  cpm: number;
  correctChars: number;
  incorrectChars: number;
  typedChars: number;
  targetChars: number;
  tier: SpeedTier;
};

export type KeySample = {
  second: number;
  wpm: number;
  rawWpm: number;
  errors: number;
  correctChars: number;
  totalChars: number;
};

export type WeakKeyStat = {
  key: string;
  errors: number;
  attempts: number;
  errorRate: number;
  severity: HeatSeverity;
};

export type QwertyKeyDef = {
  code: string;
  label: string;
  shiftLabel?: string;
  x: number;
  y: number;
  w: number;
  row: number;
};

const COMMON_WORDS_EN: readonly string[] = [
  'the', 'be', 'to', 'of', 'and', 'a', 'in', 'that', 'have', 'it',
  'for', 'not', 'on', 'with', 'he', 'as', 'you', 'do', 'at', 'this',
  'but', 'his', 'by', 'from', 'they', 'we', 'say', 'her', 'she', 'or',
  'an', 'will', 'my', 'one', 'all', 'would', 'there', 'their', 'what', 'so',
  'up', 'out', 'if', 'about', 'who', 'get', 'which', 'go', 'me', 'when',
  'make', 'can', 'like', 'time', 'no', 'just', 'him', 'know', 'take', 'people',
  'into', 'year', 'your', 'good', 'some', 'could', 'them', 'see', 'other', 'than',
  'then', 'now', 'look', 'only', 'come', 'its', 'over', 'think', 'also', 'back',
  'after', 'use', 'two', 'how', 'our', 'work', 'first', 'well', 'way', 'even',
  'new', 'want', 'because', 'any', 'these', 'give', 'day', 'most', 'find', 'here',
  'thing', 'many', 'right', 'keep', 'small', 'home', 'hand', 'place', 'turn', 'still',
  'world', 'while', 'might', 'point', 'sound', 'house', 'clear', 'quick', 'light', 'learn',
  'every', 'move', 'focus', 'rhythm', 'build', 'write', 'paper', 'water', 'table', 'quiet',
  'smart', 'train', 'speed', 'track', 'draft', 'guide', 'frame', 'clean', 'sharp', 'steady',
];

const COMMON_WORDS_VI: readonly string[] = [
  'nguoi', 'thoi', 'gian', 'cong', 'viec', 'cuoc', 'song', 'hanh', 'phuc', 'hoc',
  'tap', 'ngay', 'moi', 'sang', 'som', 'buoi', 'chieu', 'dem', 'khuya', 'nang',
  'gio', 'mua', 'may', 'troi', 'xanh', 'cay', 'co', 'hoa', 'la', 'duong',
  'pho', 'nha', 'cua', 'ban', 'be', 'gia', 'dinh', 'cha', 'me', 'anh',
  'em', 'con', 'cai', 'di', 've', 'lam', 'an', 'uong', 'nghi', 'ngoi',
  'doc', 'sach', 'viet', 'chu', 'nhanh', 'chinh', 'xac', 'nhip', 'dieu', 'tay',
  'ngon', 'phim', 'man', 'hinh', 'am', 'thanh', 'anh', 'sang', 'suy', 'nghi',
  'y', 'tuong', 'ke', 'hoach', 'muc', 'tieu', 'ket', 'qua', 'thanh', 'cong',
  'co', 'gang', 'kien', 'tri', 'tap', 'trung', 'binh', 'tinh', 'tu', 'tin',
  'khoe', 'manh', 'vui', 've', 'am', 'ap', 'tuoi', 'dep', 'trong', 'lanh',
  'khoa', 'hoc', 'ky', 'thuat', 'may', 'tinh', 'mang', 'luoi', 'du', 'lieu',
  'thiet', 'ke', 'sang', 'tao', 'giai', 'phap', 'thuc', 'hanh', 'mo', 'hinh',
  'can', 'bang', 'chuan', 'bi', 'kiem', 'tra', 'hoan', 'thien', 'phat', 'trien',
  'trao', 'doi', 'chia', 'se', 'dong', 'hanh', 'giup', 'do', 'ton', 'trong',
];

const QUOTES_EN: readonly string[] = [
  'Simplicity is about subtracting the obvious and adding the meaningful.',
  'Small daily improvements over time lead to remarkable results when you stay steady.',
  'Speed follows accuracy; when every finger knows its home, rhythm arrives without effort.',
  'The best preparation for good work tomorrow is to do good work today with calm attention.',
  'A quiet desk, a clear mind, and patient repetition turn clumsy habits into smooth craft.',
  'Measure what matters, correct one weak habit at a time, and trust steady practice.',
  'Clarity comes from writing short sentences, choosing honest words, and removing clutter.',
  'Consistent focus for ten minutes beats a distracted hour every single day.',
  'Great typists do not rush between keys; they glide smoothly and let flow carry the line.',
  'Discipline is choosing what you want most over what feels easiest in the passing moment.',
];

const QUOTES_VI: readonly string[] = [
  'Di mot ngay dang hoc mot sang khon, kien tri luyen tap moi ngay se tao nen buoc tien lon.',
  'Toc do luon di sau do chinh xac; khi ngon tay quen vi tri, nhip go se tu nhien va nhe nhang.',
  'Co cong mai sat co ngay nen kim, moi phut tap trung hom nay deu giup ban tot hon ngay mai.',
  'Tam tri binh tinh va ban phim gon gang la nen tang de giu nhip lam viec ben bi.',
  'Hay sua tung loi nho moi luot go, thay vi voi vang chay theo con so tren man hinh.',
  'Mot gio lam viec tap trung hon ca mot buoi chieu bi phan tam boi nhieu thong bao.',
  'Thoi quen tot duoc xay dung tu nhung hanh dong don gian lap lai deu dan moi sang.',
  'Hoc hoi khong co diem dung, va moi lan sai la mot co hoi de dieu chinh cho chuan hon.',
];

const SCIENCE_PROSE_EN: readonly string[] = [
  'Optical fibers carry pulses of laser light across oceans by reflecting signals inside ultra-pure glass cores with minimal loss per kilometer.',
  'Circadian rhythms coordinate sleep, alertness, and metabolism using light receptors in the retina that signal the brain when morning arrives.',
  'Modern processors execute billions of cycles each second by predicting branches ahead of time and caching frequently accessed instructions close to the core.',
  'Ocean currents redistribute thermal energy around the planet, moderating coastal climates and transporting nutrients that support marine ecosystems.',
  'Error-correcting codes add carefully structured parity bits so digital receivers can detect and repair flipped signals without requesting a resend.',
  'Photosynthesis converts sunlight, water, and carbon dioxide into glucose and oxygen inside specialized structures called chloroplasts.',
];

const SCIENCE_PROSE_VI: readonly string[] = [
  'Cap quang truyen tin hieu bang cac xung anh sang ben trong loi thuy tinh sieu tinh khiet, giup du lieu di xa voi do suy hao rat thap.',
  'Nhip sinh hoc dieu hoa giac ngu, su tinh tao va trao doi chat nho cac te bao cam nhan anh sang o vong mac truyen tin ve nao.',
  'Bo xu ly hien dai thuc thi hang ty chu ky moi giay nho du doan re nhanh va luu tru cac lenh thuong dung trong bo nho dem gan loi tinh toan.',
  'Cac dong hai luu van chuyen nhiet luong khap hanh tinh, gop phan dieu hoa khi hau ven bien va nuoi duong he sinh thai dai duong.',
  'Ma sua loi bo sung cac bit kiem tra co cau truc de bo thu so co the phat hien va khoi phuc du lieu bi sai lech do nhieu duong truyen.',
  'Quang hop chuyen doi anh sang mat troi, nuoc va khi cacbonic thanh duong va oxy ben trong cac bao quan goi la luc lap.',
];

const PUNCTUATION_PASSAGES_EN: readonly string[] = [
  'Invoice #4082: subtotal $148.50, discount 12% (-$17.82), final total $130.68 due by 09/30.',
  'Check sensors A-14 & B-27: temp 21.6 C, humidity 48%, status "OK" (updated at 08:45:12).',
  'Question: can we hit 98.5% accuracy at 75 WPM? Yes! Keep wrists level; breathe steadily.',
  'Flight LX-319 departs Gate C12 at 14:25 (boarding 13:50) -- please carry ID & pass.',
  'Ratio 16:9 fits widescreen displays; 4:3 works well for notes, charts, and side panels.',
  'Version 2.4.1 fixed 3 bugs: (1) timeout drift, (2) caret jump, and (3) CSV quote escapes.',
];

const PUNCTUATION_PASSAGES_VI: readonly string[] = [
  'Hoa don #4082: tam tinh 148.500d, giam 12% (-17.820d), thanh toan 130.680d truoc 30/09.',
  'Cam bien A-14 & B-27: nhiet do 26.5 C, do am 62%, trang thai "ON" (cap nhat 08:45:12).',
  'Cau hoi: ban co the dat 98.5% chinh xac o 75 WPM? Co! Giu co tay thang; hit tho deu.',
  'Chuyen bay VN-215 khoi hanh o Cua 12 luc 14:25 (len may bay 13:50) -- vui long giu the.',
  'Ty le 16:9 phu hop man hinh rong; 4:3 tien cho ghi chu, bieu do, va bang so sanh.',
  'Phien ban 2.4.1 sua 3 loi: (1) lech dong ho, (2) nhay con tro, va (3) thoat ky tu CSV.',
];

const PUNCTUATION_SUFFIXES: readonly string[] = [',', '.', ';', ':', '!', '?', '-', ')'];

export const QWERTY_ROWS: readonly (readonly QwertyKeyDef[])[] = [
  [
    { code: '`', label: '`', shiftLabel: '~', x: 0, y: 0, w: 42, row: 0 },
    { code: '1', label: '1', shiftLabel: '!', x: 46, y: 0, w: 42, row: 0 },
    { code: '2', label: '2', shiftLabel: '@', x: 92, y: 0, w: 42, row: 0 },
    { code: '3', label: '3', shiftLabel: '#', x: 138, y: 0, w: 42, row: 0 },
    { code: '4', label: '4', shiftLabel: '$', x: 184, y: 0, w: 42, row: 0 },
    { code: '5', label: '5', shiftLabel: '%', x: 230, y: 0, w: 42, row: 0 },
    { code: '6', label: '6', shiftLabel: '^', x: 276, y: 0, w: 42, row: 0 },
    { code: '7', label: '7', shiftLabel: '&', x: 322, y: 0, w: 42, row: 0 },
    { code: '8', label: '8', shiftLabel: '*', x: 368, y: 0, w: 42, row: 0 },
    { code: '9', label: '9', shiftLabel: '(', x: 414, y: 0, w: 42, row: 0 },
    { code: '0', label: '0', shiftLabel: ')', x: 460, y: 0, w: 42, row: 0 },
    { code: '-', label: '-', shiftLabel: '_', x: 506, y: 0, w: 42, row: 0 },
    { code: '=', label: '=', shiftLabel: '+', x: 552, y: 0, w: 42, row: 0 },
  ],
  [
    { code: 'q', label: 'Q', x: 24, y: 44, w: 42, row: 1 },
    { code: 'w', label: 'W', x: 70, y: 44, w: 42, row: 1 },
    { code: 'e', label: 'E', x: 116, y: 44, w: 42, row: 1 },
    { code: 'r', label: 'R', x: 162, y: 44, w: 42, row: 1 },
    { code: 't', label: 'T', x: 208, y: 44, w: 42, row: 1 },
    { code: 'y', label: 'Y', x: 254, y: 44, w: 42, row: 1 },
    { code: 'u', label: 'U', x: 300, y: 44, w: 42, row: 1 },
    { code: 'i', label: 'I', x: 346, y: 44, w: 42, row: 1 },
    { code: 'o', label: 'O', x: 392, y: 44, w: 42, row: 1 },
    { code: 'p', label: 'P', x: 438, y: 44, w: 42, row: 1 },
    { code: '[', label: '[', shiftLabel: '{', x: 484, y: 44, w: 42, row: 1 },
    { code: ']', label: ']', shiftLabel: '}', x: 530, y: 44, w: 42, row: 1 },
    { code: '\\', label: '\\', shiftLabel: '|', x: 576, y: 44, w: 42, row: 1 },
  ],
  [
    { code: 'a', label: 'A', x: 38, y: 88, w: 42, row: 2 },
    { code: 's', label: 'S', x: 84, y: 88, w: 42, row: 2 },
    { code: 'd', label: 'D', x: 130, y: 88, w: 42, row: 2 },
    { code: 'f', label: 'F', x: 176, y: 88, w: 42, row: 2 },
    { code: 'g', label: 'G', x: 222, y: 88, w: 42, row: 2 },
    { code: 'h', label: 'H', x: 268, y: 88, w: 42, row: 2 },
    { code: 'j', label: 'J', x: 314, y: 88, w: 42, row: 2 },
    { code: 'k', label: 'K', x: 360, y: 88, w: 42, row: 2 },
    { code: 'l', label: 'L', x: 406, y: 88, w: 42, row: 2 },
    { code: ';', label: ';', shiftLabel: ':', x: 452, y: 88, w: 42, row: 2 },
    { code: "'", label: "'", shiftLabel: '"', x: 498, y: 88, w: 42, row: 2 },
  ],
  [
    { code: 'z', label: 'Z', x: 60, y: 132, w: 42, row: 3 },
    { code: 'x', label: 'X', x: 106, y: 132, w: 42, row: 3 },
    { code: 'c', label: 'C', x: 152, y: 132, w: 42, row: 3 },
    { code: 'v', label: 'V', x: 198, y: 132, w: 42, row: 3 },
    { code: 'b', label: 'B', x: 244, y: 132, w: 42, row: 3 },
    { code: 'n', label: 'N', x: 290, y: 132, w: 42, row: 3 },
    { code: 'm', label: 'M', x: 336, y: 132, w: 42, row: 3 },
    { code: ',', label: ',', shiftLabel: '<', x: 382, y: 132, w: 42, row: 3 },
    { code: '.', label: '.', shiftLabel: '>', x: 428, y: 132, w: 42, row: 3 },
    { code: '/', label: '/', shiftLabel: '?', x: 474, y: 132, w: 42, row: 3 },
  ],
  [{ code: ' ', label: 'SPACE', x: 148, y: 176, w: 290, row: 4 }],
];

const SHIFT_TO_BASE: Record<string, string> = {
  '~': '`',
  '!': '1',
  '@': '2',
  '#': '3',
  '$': '4',
  '%': '5',
  '^': '6',
  '&': '7',
  '*': '8',
  '(': '9',
  ')': '0',
  '_': '-',
  '+': '=',
  '{': '[',
  '}': ']',
  '|': '\\',
  ':': ';',
  '"': "'",
  '<': ',',
  '>': '.',
  '?': '/',
};

/**
 * Deterministic Mulberry32 PRNG returning floats in [0, 1).
 */
export function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSeed(input: string | number): number {
  if (typeof input === 'number') {
    return (Math.floor(input) >>> 0) || 1;
  }
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

export function normalizeToQwertyKey(ch: string): string {
  if (ch === ' ') return ' ';
  if (ch in SHIFT_TO_BASE) return SHIFT_TO_BASE[ch];
  return ch.toLowerCase();
}

export function formatKeyCap(key: string): string {
  if (key === ' ') return 'Space';
  return key.toUpperCase();
}

function defaultWordCountForTime(timeLimitSec: TimeLimit): number {
  switch (timeLimitSec) {
    case 15:
      return 60;
    case 30:
      return 115;
    case 60:
      return 210;
    case 120:
      return 390;
  }
}

function pickWordPool(bankLang: WordBankLang): readonly string[] {
  return bankLang === 'vi' ? COMMON_WORDS_VI : COMMON_WORDS_EN;
}

function pickPassages(pack: ContentPack, bankLang: WordBankLang): readonly string[] {
  if (pack === 'quotes') return bankLang === 'vi' ? QUOTES_VI : QUOTES_EN;
  if (pack === 'science') return bankLang === 'vi' ? SCIENCE_PROSE_VI : SCIENCE_PROSE_EN;
  if (pack === 'punctuation') return bankLang === 'vi' ? PUNCTUATION_PASSAGES_VI : PUNCTUATION_PASSAGES_EN;
  return [];
}

/**
 * Generates deterministic prose or word sequences using Mulberry32.
 */
export function generatePassage(options: {
  mode: TestMode;
  pack: ContentPack;
  bankLang: WordBankLang;
  timeLimitSec: TimeLimit;
  seed: number;
  wordCount?: number;
}): string {
  const rng = createMulberry32(options.seed);
  const wordPool = pickWordPool(options.bankLang);
  const passages = pickPassages(options.pack, options.bankLang);

  if (options.mode === 'quote') {
    if (passages.length > 0) {
      const idx = Math.floor(rng() * passages.length);
      return passages[idx];
    }
    const count = Math.max(10, Math.min(60, options.wordCount ?? 24));
    const words: string[] = [];
    let prev = '';
    for (let i = 0; i < count; i++) {
      let w = wordPool[Math.floor(rng() * wordPool.length)];
      if (w === prev && wordPool.length > 1) {
        w = wordPool[(Math.floor(rng() * wordPool.length) + 1) % wordPool.length];
      }
      prev = w;
      words.push(w);
    }
    const sentence = words.join(' ');
    return sentence.charAt(0).toUpperCase() + sentence.slice(1) + '.';
  }

  const targetWords = Math.max(8, Math.min(500, options.wordCount ?? defaultWordCountForTime(options.timeLimitSec)));

  if (passages.length > 0) {
    const chosen: string[] = [];
    let currentWords = 0;
    let lastIdx = -1;
    while (currentWords < targetWords) {
      let idx = Math.floor(rng() * passages.length);
      if (idx === lastIdx && passages.length > 1) {
        idx = (idx + 1) % passages.length;
      }
      lastIdx = idx;
      const piece = passages[idx];
      chosen.push(piece);
      currentWords += piece.split(' ').length;
    }
    return chosen.join(' ');
  }

  const words: string[] = [];
  let prev = '';
  for (let i = 0; i < targetWords; i++) {
    let w = wordPool[Math.floor(rng() * wordPool.length)];
    if (w === prev && wordPool.length > 1) {
      w = wordPool[(Math.floor(rng() * wordPool.length) + 1) % wordPool.length];
    }
    prev = w;
    if (options.pack === 'punctuation') {
      const roll = rng();
      if (roll < 0.14) {
        w = w.charAt(0).toUpperCase() + w.slice(1);
      } else if (roll < 0.24) {
        const num = Math.floor(rng() * 98) + 2;
        w = String(num);
      } else if (roll < 0.36) {
        const suffix = PUNCTUATION_SUFFIXES[Math.floor(rng() * PUNCTUATION_SUFFIXES.length)];
        w = suffix === ')' ? `(${w})` : w + suffix;
      }
    }
    words.push(w);
  }
  return words.join(' ');
}

/**
 * Generates a focused practice drill prioritizing words that contain missed keys.
 */
export function generateWeakKeyDrill(
  weakKeys: readonly string[],
  bankLang: WordBankLang,
  seed: number,
  wordCount = 26,
): string {
  const cleaned: string[] = [];
  const seen = new Set<string>();
  for (const raw of weakKeys) {
    const key = normalizeToQwertyKey(raw);
    if (key && key !== ' ' && !seen.has(key)) {
      seen.add(key);
      cleaned.push(key);
    }
  }
  if (cleaned.length === 0) {
    return generatePassage({
      mode: 'quote',
      pack: 'common',
      bankLang,
      timeLimitSec: 30,
      seed,
      wordCount,
    });
  }

  const rng = createMulberry32(seed);
  const wordPool = pickWordPool(bankLang);
  const matching: string[] = wordPool.filter((w) => {
    const lower = w.toLowerCase();
    for (const k of cleaned) {
      if (lower.includes(k)) return true;
    }
    return false;
  });

  const nonAlphaKeys: string[] = cleaned.filter((k) => !/^[a-z]$/.test(k));
  const out: string[] = [];
  const targetCount = Math.max(8, Math.min(80, wordCount));

  for (let i = 0; i < targetCount; i++) {
    if (nonAlphaKeys.length > 0 && i % 3 === 1) {
      const sym = nonAlphaKeys[Math.floor(rng() * nonAlphaKeys.length)];
      const base = wordPool[Math.floor(rng() * wordPool.length)];
      out.push(/[0-9]/.test(sym) ? `${sym}${Math.floor(rng() * 9)}${sym}` : `${base}${sym}`);
      continue;
    }
    if (matching.length > 0) {
      out.push(matching[Math.floor(rng() * matching.length)]);
    } else {
      const a = cleaned[Math.floor(rng() * cleaned.length)];
      const b = cleaned[Math.floor(rng() * cleaned.length)];
      const c = wordPool[Math.floor(rng() * wordPool.length)].slice(0, 2);
      out.push(`${a}${c}${b}`);
    }
  }

  return out.join(' ');
}

export function createTypingSession(target: string, config: SessionConfig): TypingSession {
  const safeTarget = target.length > 0 ? target : 'hello world';
  return {
    target: safeTarget,
    typed: '',
    startedAtMs: null,
    finishedAtMs: null,
    mode: config.mode,
    timeLimitSec: config.timeLimitSec,
    pack: config.pack,
    bankLang: config.bankLang,
    totalKeystrokes: 0,
    totalErrors: 0,
    keyErrors: {},
    keyHits: {},
    secondBuckets: {},
    isComplete: false,
    isDrill: Boolean(config.isDrill),
    drillKeys: config.drillKeys ? [...config.drillKeys] : [],
  };
}

export function tickSessionTimer(session: TypingSession, nowMs: number): TypingSession {
  if (session.isComplete || session.startedAtMs === null || session.mode !== 'time') {
    return session;
  }
  const limitMs = session.timeLimitSec * 1000;
  if (nowMs - session.startedAtMs >= limitMs) {
    return {
      ...session,
      finishedAtMs: session.startedAtMs + limitMs,
      isComplete: true,
    };
  }
  return session;
}

export function applyCharInput(session: TypingSession, char: string, nowMs: number): TypingSession {
  if (session.isComplete || char.length === 0) return session;

  const ch = char.charAt(0);
  if (ch === '\r' || ch === '\n' || ch === '\t') return session;

  const startedAtMs = session.startedAtMs ?? nowMs;
  if (session.mode === 'time') {
    const limitMs = session.timeLimitSec * 1000;
    if (nowMs - startedAtMs >= limitMs) {
      return {
        ...session,
        startedAtMs,
        finishedAtMs: startedAtMs + limitMs,
        isComplete: true,
      };
    }
  }

  const index = session.typed.length;
  if (index >= session.target.length) {
    return {
      ...session,
      startedAtMs,
      finishedAtMs: nowMs,
      isComplete: true,
    };
  }

  const expected = session.target.charAt(index);
  const isCorrect = ch === expected;
  const key = normalizeToQwertyKey(expected);

  const sec = Math.max(0, Math.floor((nowMs - startedAtMs) / 1000));
  const prevBucket = session.secondBuckets[sec] ?? { correct: 0, total: 0, errors: 0 };
  const nextBucket: SecondBucket = {
    correct: prevBucket.correct + (isCorrect ? 1 : 0),
    total: prevBucket.total + 1,
    errors: prevBucket.errors + (isCorrect ? 0 : 1),
  };

  const nextTyped = session.typed + ch;
  const finished = nextTyped.length >= session.target.length;

  return {
    ...session,
    typed: nextTyped,
    startedAtMs,
    finishedAtMs: finished ? nowMs : null,
    totalKeystrokes: session.totalKeystrokes + 1,
    totalErrors: session.totalErrors + (isCorrect ? 0 : 1),
    keyHits: {
      ...session.keyHits,
      [key]: (session.keyHits[key] ?? 0) + 1,
    },
    keyErrors: isCorrect
      ? session.keyErrors
      : {
          ...session.keyErrors,
          [key]: (session.keyErrors[key] ?? 0) + 1,
        },
    secondBuckets: {
      ...session.secondBuckets,
      [sec]: nextBucket,
    },
    isComplete: finished,
  };
}

export function applyBackspace(session: TypingSession, deleteWord = false): TypingSession {
  if (session.isComplete || session.typed.length === 0) return session;
  if (!deleteWord) {
    return {
      ...session,
      typed: session.typed.slice(0, -1),
    };
  }
  const trimmed = session.typed.replace(/\s+$/, '');
  const lastSpace = trimmed.lastIndexOf(' ');
  const nextTyped = lastSpace === -1 ? '' : trimmed.slice(0, lastSpace + 1);
  return {
    ...session,
    typed: nextTyped,
  };
}

export function computeNetWpm(correctChars: number, elapsedMs: number): number {
  if (elapsedMs <= 0 || correctChars <= 0) return 0;
  return (correctChars / 5) / (elapsedMs / 60000);
}

export function computeRawWpm(totalChars: number, elapsedMs: number): number {
  if (elapsedMs <= 0 || totalChars <= 0) return 0;
  return (totalChars / 5) / (elapsedMs / 60000);
}

export function computeAccuracy(correctKeystrokes: number, totalKeystrokes: number): number {
  if (totalKeystrokes <= 0) return 1;
  const clamped = Math.max(0, Math.min(correctKeystrokes, totalKeystrokes));
  return clamped / totalKeystrokes;
}

/**
 * Computes consistency from per-second WPM buckets using coefficient of variation:
 * consistency = clamp(1 - stdDev / mean, 0, 1).
 */
export function computeConsistency(wpmBuckets: readonly number[]): number {
  const valid: number[] = wpmBuckets.filter((v) => Number.isFinite(v) && v >= 0);
  if (valid.length < 2) return 1;
  const sum = valid.reduce((acc, v) => acc + v, 0);
  const mean = sum / valid.length;
  if (mean <= 0) return 1;
  const sqDiffs: number[] = valid.map((v) => (v - mean) * (v - mean));
  const variance = sqDiffs.reduce((acc, v) => acc + v, 0) / valid.length;
  const stdDev = Math.sqrt(variance);
  const score = 1 - stdDev / mean;
  return Math.max(0, Math.min(1, Number(score.toFixed(4))));
}

export function classifySpeedTier(netWpm: number): SpeedTier {
  if (netWpm >= 110) return 'legend';
  if (netWpm >= 85) return 'blazing';
  if (netWpm >= 60) return 'pro';
  if (netWpm >= 35) return 'steady';
  return 'warmup';
}

export function buildSparklineSeries(session: TypingSession, elapsedMs: number): KeySample[] {
  const totalSeconds = Math.max(0, Math.floor(elapsedMs / 1000));
  const bucketKeys: number[] = Object.keys(session.secondBuckets)
    .map((k) => Number(k))
    .filter((k) => Number.isFinite(k));
  const maxKey = bucketKeys.length > 0 ? Math.max(...bucketKeys) : 0;
  const lastSec = session.startedAtMs === null ? -1 : Math.max(totalSeconds - (elapsedMs % 1000 === 0 && totalSeconds > 0 ? 1 : 0), maxKey);

  if (lastSec < 0) return [];

  const samples: KeySample[] = [];
  for (let sec = 0; sec <= lastSec; sec++) {
    const b = session.secondBuckets[sec];
    const correctChars = b ? b.correct : 0;
    const totalChars = b ? b.total : 0;
    const errors = b ? b.errors : 0;
    samples.push({
      second: sec + 1,
      wpm: (correctChars / 5) * 60,
      rawWpm: (totalChars / 5) * 60,
      errors,
      correctChars,
      totalChars,
    });
  }
  return samples;
}

export function computeMetrics(session: TypingSession, nowMs?: number): TypingMetrics {
  let elapsedMs = 0;
  if (session.startedAtMs !== null) {
    const end = session.finishedAtMs ?? nowMs ?? session.startedAtMs;
    elapsedMs = Math.max(0, end - session.startedAtMs);
    if (session.mode === 'time') {
      elapsedMs = Math.min(elapsedMs, session.timeLimitSec * 1000);
    }
  }

  const remainingMs =
    session.mode === 'time' ? Math.max(0, session.timeLimitSec * 1000 - elapsedMs) : 0;

  let correctChars = 0;
  let incorrectChars = 0;
  const compareLen = Math.min(session.typed.length, session.target.length);
  for (let i = 0; i < compareLen; i++) {
    if (session.typed.charAt(i) === session.target.charAt(i)) {
      correctChars += 1;
    } else {
      incorrectChars += 1;
    }
  }

  const netWpm = computeNetWpm(correctChars, elapsedMs);
  const rawWpm = computeRawWpm(session.typed.length, elapsedMs);
  const correctKeystrokes = Math.max(0, session.totalKeystrokes - session.totalErrors);
  const accuracy = computeAccuracy(correctKeystrokes, session.totalKeystrokes);
  const cpm = elapsedMs > 0 ? correctChars / (elapsedMs / 60000) : 0;

  const series = buildSparklineSeries(session, elapsedMs);
  const activeWpms: number[] = series.map((s) => s.wpm);
  const consistency = computeConsistency(activeWpms);

  return {
    elapsedMs,
    remainingMs,
    netWpm,
    rawWpm,
    accuracy,
    errorCount: session.totalErrors,
    consistency,
    cpm,
    correctChars,
    incorrectChars,
    typedChars: session.typed.length,
    targetChars: session.target.length,
    tier: classifySpeedTier(netWpm),
  };
}

function classifySeverity(errors: number, errorRate: number): HeatSeverity {
  if (errors <= 0) return 'none';
  if (errors >= 4 || errorRate >= 0.35) return 'high';
  if (errors >= 2 || errorRate >= 0.16) return 'medium';
  return 'low';
}

export function buildWeakKeyStats(session: TypingSession): WeakKeyStat[] {
  const keys = new Set<string>([...Object.keys(session.keyHits), ...Object.keys(session.keyErrors)]);
  const stats: WeakKeyStat[] = [];
  for (const key of keys) {
    const errors = session.keyErrors[key] ?? 0;
    if (errors <= 0) continue;
    const attempts = Math.max(errors, session.keyHits[key] ?? 0);
    const errorRate = attempts > 0 ? errors / attempts : 0;
    stats.push({
      key,
      errors,
      attempts,
      errorRate,
      severity: classifySeverity(errors, errorRate),
    });
  }
  stats.sort((a, b) => b.errors - a.errors || b.errorRate - a.errorRate || a.key.localeCompare(b.key));
  return stats;
}

export function buildKeyHeatMap(session: TypingSession): Record<string, WeakKeyStat> {
  const map: Record<string, WeakKeyStat> = {};
  const keys = new Set<string>([...Object.keys(session.keyHits), ...Object.keys(session.keyErrors)]);
  for (const key of keys) {
    const errors = session.keyErrors[key] ?? 0;
    const attempts = Math.max(errors, session.keyHits[key] ?? 0);
    const errorRate = attempts > 0 ? errors / attempts : 0;
    map[key] = {
      key,
      errors,
      attempts,
      errorRate,
      severity: classifySeverity(errors, errorRate),
    };
  }
  return map;
}

export function formatDuration(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatSummaryReport(
  metrics: TypingMetrics,
  weakKeys: readonly WeakKeyStat[],
  labels: {
    header: string;
    netWpm: string;
    rawWpm: string;
    accuracy: string;
    consistency: string;
    errors: string;
    time: string;
    weakKeys: string;
    none: string;
    secondsShort: string;
  },
): string {
  const topWeak = weakKeys
    .slice(0, 5)
    .map((k) => `${formatKeyCap(k.key)} (${k.errors})`)
    .join(', ');

  return [
    labels.header,
    `${labels.netWpm}: ${metrics.netWpm.toFixed(1)}`,
    `${labels.rawWpm}: ${metrics.rawWpm.toFixed(1)}`,
    `${labels.accuracy}: ${Math.round(metrics.accuracy * 100)}%`,
    `${labels.consistency}: ${Math.round(metrics.consistency * 100)}%`,
    `${labels.errors}: ${metrics.errorCount}`,
    `${labels.time}: ${(metrics.elapsedMs / 1000).toFixed(1)}${labels.secondsShort}`,
    `${labels.weakKeys}: ${topWeak || labels.none}`,
  ].join('\n');
}
