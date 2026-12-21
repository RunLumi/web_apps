export type ScriptId = 'hiragana' | 'katakana' | 'hangul';

export type KanaSubset = 'basic' | 'dakuten' | 'yoon';

export type HangulSubset =
  | 'consonant_basic'
  | 'consonant_double'
  | 'vowel_basic'
  | 'vowel_compound';

export type EntrySubset = KanaSubset | HangulSubset;

export type KanaColumn = 'a' | 'i' | 'u' | 'e' | 'o';

export type LookalikePairId = 'shi-tsu' | 'so-n' | 'u-wa' | 'ku-ta';

export type StudyMode = 'explore' | 'quiz' | 'builder';

export type QuizInputMode = 'multiple' | 'typing';

export type BuilderTab = 'hangul' | 'matcher';

export interface ScriptEntry {
  readonly id: string;
  readonly script: ScriptId;
  readonly char: string;
  readonly romaji: string;
  readonly altRomaji: readonly string[];
  readonly ipa: string;
  readonly group: string;
  readonly subset: EntrySubset;
  readonly column: KanaColumn | null;
  readonly strokes: number;
  readonly cueKey: string;
  readonly twinChar: string | null;
  readonly lookalikePairId: LookalikePairId | null;
}

export interface LookalikePair {
  readonly id: LookalikePairId;
  readonly script: ScriptId;
  readonly firstChar: string;
  readonly firstRomaji: string;
  readonly secondChar: string;
  readonly secondRomaji: string;
  readonly tipKey: string;
}

export interface KanaGridRow {
  readonly group: string;
  readonly subset: KanaSubset;
  readonly label: string;
  readonly cells: readonly (ScriptEntry | null)[];
}

export interface HangulJamoInfo {
  readonly jamo: string;
  readonly romaji: string;
  readonly finalRomaji: string;
  readonly nameKey: string;
}

export interface HangulComposeData {
  readonly char: string;
  readonly codePoint: number;
  readonly hexCodePoint: string;
  readonly initial: string;
  readonly medial: string;
  readonly final: string;
  readonly initialIndex: number;
  readonly medialIndex: number;
  readonly finalIndex: number;
  readonly romanization: string;
  readonly formula: string;
}

export type HangulComposeResult =
  | { readonly ok: true; readonly data: HangulComposeData }
  | { readonly ok: false; readonly error: HangulErrorCode };

export type HangulErrorCode =
  | 'INVALID_INITIAL'
  | 'INVALID_MEDIAL'
  | 'INVALID_FINAL'
  | 'NOT_HANGUL_SYLLABLE'
  | 'TEXT_TOO_LONG'
  | 'EMPTY_INPUT';

export interface QuizQuestion {
  readonly index: number;
  readonly target: ScriptEntry;
  readonly options: readonly ScriptEntry[];
  readonly correctRomaji: string;
}

export interface QuizSessionConfig {
  readonly script: ScriptId;
  readonly subset: EntrySubset | 'all';
  readonly group: string;
  readonly count: number;
  readonly seed: number;
}

export interface QuizSessionResult {
  readonly ok: true;
  readonly seed: number;
  readonly questions: readonly QuizQuestion[];
}

export interface QuizErrorResult {
  readonly ok: false;
  readonly error: 'EMPTY_POOL' | 'INVALID_COUNT';
}

export type GenerateQuizResult = QuizSessionResult | QuizErrorResult;

export interface MatcherTile {
  readonly id: string;
  readonly pairId: string;
  readonly char: string;
  readonly romaji: string;
  readonly script: 'hiragana' | 'katakana';
}

export interface MatcherRound {
  readonly seed: number;
  readonly left: readonly MatcherTile[];
  readonly right: readonly MatcherTile[];
}

export interface GroupMastery {
  readonly attempts: number;
  readonly correct: number;
}

export type MasteryMap = Readonly<Record<string, GroupMastery>>;

export interface GroupMasterySummary {
  readonly groupId: string;
  readonly attempts: number;
  readonly correct: number;
  readonly accuracy: number;
}

export const HANGUL_SYLLABLE_BASE = 0xac00;
export const HANGUL_SYLLABLE_END = 0xd7a3;
export const HANGUL_INITIAL_COUNT = 19;
export const HANGUL_MEDIAL_COUNT = 21;
export const HANGUL_FINAL_COUNT = 28;

export const DEFAULT_QUIZ_SEED = 44201;
export const DEFAULT_MATCHER_SEED = 44202;
export const MAX_QUIZ_COUNT = 40;
export const MIN_QUIZ_COUNT = 1;
export const MAX_DECOMPOSE_LENGTH = 16;

export const KANA_COLUMNS: readonly KanaColumn[] = ['a', 'i', 'u', 'e', 'o'];

export const HANGUL_INITIALS: readonly string[] = [
  'ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ',
  'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
];

export const HANGUL_MEDIALS: readonly string[] = [
  'ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ', 'ㅙ',
  'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ',
];

export const HANGUL_FINALS: readonly string[] = [
  '', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ',
  'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
];

const INITIAL_ROMANIZATION: readonly string[] = [
  'g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's',
  'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h',
];

const MEDIAL_ROMANIZATION: readonly string[] = [
  'a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae',
  'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i',
];

const FINAL_ROMANIZATION: readonly string[] = [
  '', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l',
  'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't',
];

const KATA_LOOKALIKE_MAP: Readonly<Record<string, LookalikePairId>> = {
  シ: 'shi-tsu',
  ツ: 'shi-tsu',
  ソ: 'so-n',
  ン: 'so-n',
  ウ: 'u-wa',
  ワ: 'u-wa',
  ク: 'ku-ta',
  タ: 'ku-ta',
};

export const LOOKALIKE_PAIRS: readonly LookalikePair[] = [
  {
    id: 'shi-tsu',
    script: 'katakana',
    firstChar: 'シ',
    firstRomaji: 'shi',
    secondChar: 'ツ',
    secondRomaji: 'tsu',
    tipKey: 'tipShiTsu',
  },
  {
    id: 'so-n',
    script: 'katakana',
    firstChar: 'ソ',
    firstRomaji: 'so',
    secondChar: 'ン',
    secondRomaji: 'n',
    tipKey: 'tipSoN',
  },
  {
    id: 'u-wa',
    script: 'katakana',
    firstChar: 'ウ',
    firstRomaji: 'u',
    secondChar: 'ワ',
    secondRomaji: 'wa',
    tipKey: 'tipUWa',
  },
  {
    id: 'ku-ta',
    script: 'katakana',
    firstChar: 'ク',
    firstRomaji: 'ku',
    secondChar: 'タ',
    secondRomaji: 'ta',
    tipKey: 'tipKuTa',
  },
];

type KanaTuple = readonly [
  hira: string,
  kata: string,
  romaji: string,
  ipa: string,
  group: string,
  subset: KanaSubset,
  column: KanaColumn | null,
  hiraStrokes: number,
  kataStrokes: number,
  cueKey: string,
  alt?: readonly string[],
];

const KANA_TUPLES: readonly KanaTuple[] = [
  // Basic 46 gojuon
  ['あ', 'ア', 'a', '/a/', 'a', 'basic', 'a', 3, 2, 'cueVowelA'],
  ['い', 'イ', 'i', '/i/', 'a', 'basic', 'i', 2, 2, 'cueVowelI'],
  ['う', 'ウ', 'u', '/ɯ/', 'a', 'basic', 'u', 2, 3, 'cueVowelU'],
  ['え', 'エ', 'e', '/e/', 'a', 'basic', 'e', 2, 3, 'cueVowelE'],
  ['お', 'オ', 'o', '/o/', 'a', 'basic', 'o', 3, 3, 'cueVowelO'],

  ['か', 'カ', 'ka', '/ka/', 'k', 'basic', 'a', 3, 2, 'cueK'],
  ['き', 'キ', 'ki', '/ki/', 'k', 'basic', 'i', 4, 3, 'cueK'],
  ['く', 'ク', 'ku', '/kɯ/', 'k', 'basic', 'u', 1, 2, 'cueK'],
  ['け', 'ケ', 'ke', '/ke/', 'k', 'basic', 'e', 3, 3, 'cueK'],
  ['こ', 'コ', 'ko', '/ko/', 'k', 'basic', 'o', 2, 2, 'cueK'],

  ['さ', 'サ', 'sa', '/sa/', 's', 'basic', 'a', 3, 3, 'cueS'],
  ['し', 'シ', 'shi', '/ɕi/', 's', 'basic', 'i', 1, 3, 'cueShi', ['si']],
  ['す', 'ス', 'su', '/sɯ/', 's', 'basic', 'u', 2, 2, 'cueS'],
  ['せ', 'セ', 'se', '/se/', 's', 'basic', 'e', 3, 2, 'cueS'],
  ['そ', 'ソ', 'so', '/so/', 's', 'basic', 'o', 1, 2, 'cueS'],

  ['た', 'タ', 'ta', '/ta/', 't', 'basic', 'a', 4, 3, 'cueT'],
  ['ち', 'チ', 'chi', '/tɕi/', 't', 'basic', 'i', 2, 3, 'cueChi', ['ti']],
  ['つ', 'ツ', 'tsu', '/tsɯ/', 't', 'basic', 'u', 1, 3, 'cueTsu', ['tu']],
  ['て', 'テ', 'te', '/te/', 't', 'basic', 'e', 1, 3, 'cueT'],
  ['と', 'ト', 'to', '/to/', 't', 'basic', 'o', 2, 2, 'cueT'],

  ['な', 'ナ', 'na', '/na/', 'n', 'basic', 'a', 4, 2, 'cueNRow'],
  ['に', 'ニ', 'ni', '/ɲi/', 'n', 'basic', 'i', 3, 2, 'cueNRow'],
  ['ぬ', 'ヌ', 'nu', '/nɯ/', 'n', 'basic', 'u', 2, 2, 'cueNRow'],
  ['ね', 'ネ', 'ne', '/ne/', 'n', 'basic', 'e', 2, 4, 'cueNRow'],
  ['の', 'ノ', 'no', '/no/', 'n', 'basic', 'o', 1, 1, 'cueNRow'],

  ['は', 'ハ', 'ha', '/ha/', 'h', 'basic', 'a', 3, 2, 'cueH'],
  ['ひ', 'ヒ', 'hi', '/çi/', 'h', 'basic', 'i', 1, 1, 'cueH'],
  ['ふ', 'フ', 'fu', '/ɸɯ/', 'h', 'basic', 'u', 4, 1, 'cueFu', ['hu']],
  ['へ', 'ヘ', 'he', '/he/', 'h', 'basic', 'e', 1, 1, 'cueH'],
  ['ほ', 'ホ', 'ho', '/ho/', 'h', 'basic', 'o', 4, 4, 'cueH'],

  ['ま', 'マ', 'ma', '/ma/', 'm', 'basic', 'a', 3, 2, 'cueM'],
  ['み', 'ミ', 'mi', '/mi/', 'm', 'basic', 'i', 2, 3, 'cueM'],
  ['む', 'ム', 'mu', '/mɯ/', 'm', 'basic', 'u', 3, 2, 'cueM'],
  ['め', 'メ', 'me', '/me/', 'm', 'basic', 'e', 2, 2, 'cueM'],
  ['も', 'モ', 'mo', '/mo/', 'm', 'basic', 'o', 3, 3, 'cueM'],

  ['や', 'ヤ', 'ya', '/ja/', 'y', 'basic', 'a', 3, 2, 'cueY'],
  ['ゆ', 'ユ', 'yu', '/jɯ/', 'y', 'basic', 'u', 2, 2, 'cueY'],
  ['よ', 'ヨ', 'yo', '/jo/', 'y', 'basic', 'o', 2, 3, 'cueY'],

  ['ら', 'ラ', 'ra', '/ɾa/', 'r', 'basic', 'a', 2, 2, 'cueR'],
  ['り', 'リ', 'ri', '/ɾi/', 'r', 'basic', 'i', 2, 2, 'cueR'],
  ['る', 'ル', 'ru', '/ɾɯ/', 'r', 'basic', 'u', 1, 2, 'cueR'],
  ['れ', 'レ', 're', '/ɾe/', 'r', 'basic', 'e', 2, 1, 'cueR'],
  ['ろ', 'ロ', 'ro', '/ɾo/', 'r', 'basic', 'o', 1, 3, 'cueR'],

  ['わ', 'ワ', 'wa', '/ɰa/', 'w', 'basic', 'a', 2, 2, 'cueW'],
  ['を', 'ヲ', 'wo', '/o/', 'w', 'basic', 'o', 3, 3, 'cueWo', ['o']],

  ['ん', 'ン', 'n', '/ɴ/', 'n_solo', 'basic', 'a', 1, 2, 'cueNSolo', ['nn']],

  // Dakuten & Handakuten (25)
  ['が', 'ガ', 'ga', '/ɡa/', 'g', 'dakuten', 'a', 5, 4, 'cueDakuten'],
  ['ぎ', 'ギ', 'gi', '/ɡi/', 'g', 'dakuten', 'i', 6, 5, 'cueDakuten'],
  ['ぐ', 'グ', 'gu', '/ɡɯ/', 'g', 'dakuten', 'u', 3, 4, 'cueDakuten'],
  ['げ', 'ゲ', 'ge', '/ɡe/', 'g', 'dakuten', 'e', 5, 5, 'cueDakuten'],
  ['ご', 'ゴ', 'go', '/ɡo/', 'g', 'dakuten', 'o', 4, 4, 'cueDakuten'],

  ['ざ', 'ザ', 'za', '/za/', 'z', 'dakuten', 'a', 5, 5, 'cueDakuten'],
  ['じ', 'ジ', 'ji', '/dʑi/', 'z', 'dakuten', 'i', 3, 5, 'cueJi', ['zi']],
  ['ず', 'ズ', 'zu', '/zɯ/', 'z', 'dakuten', 'u', 4, 4, 'cueDakuten'],
  ['ぜ', 'ゼ', 'ze', '/ze/', 'z', 'dakuten', 'e', 5, 4, 'cueDakuten'],
  ['ぞ', 'ゾ', 'zo', '/zo/', 'z', 'dakuten', 'o', 3, 4, 'cueDakuten'],

  ['だ', 'ダ', 'da', '/da/', 'd', 'dakuten', 'a', 6, 5, 'cueDakuten'],
  ['ぢ', 'ヂ', 'di', '/dʑi/', 'd', 'dakuten', 'i', 4, 5, 'cueJi', ['ji', 'dji']],
  ['づ', 'ヅ', 'du', '/zɯ/', 'd', 'dakuten', 'u', 3, 5, 'cueZu', ['zu', 'dzu']],
  ['で', 'デ', 'de', '/de/', 'd', 'dakuten', 'e', 3, 5, 'cueDakuten'],
  ['ど', 'ド', 'do', '/do/', 'd', 'dakuten', 'o', 4, 4, 'cueDakuten'],

  ['ば', 'バ', 'ba', '/ba/', 'b', 'dakuten', 'a', 5, 4, 'cueDakuten'],
  ['び', 'ビ', 'bi', '/bi/', 'b', 'dakuten', 'i', 3, 3, 'cueDakuten'],
  ['ぶ', 'ブ', 'bu', '/bɯ/', 'b', 'dakuten', 'u', 6, 3, 'cueDakuten'],
  ['べ', 'ベ', 'be', '/be/', 'b', 'dakuten', 'e', 3, 3, 'cueDakuten'],
  ['ぼ', 'ボ', 'bo', '/bo/', 'b', 'dakuten', 'o', 6, 6, 'cueDakuten'],

  ['ぱ', 'パ', 'pa', '/pa/', 'p', 'dakuten', 'a', 4, 3, 'cueHandakuten'],
  ['ぴ', 'ピ', 'pi', '/pi/', 'p', 'dakuten', 'i', 2, 2, 'cueHandakuten'],
  ['ぷ', 'プ', 'pu', '/pɯ/', 'p', 'dakuten', 'u', 5, 2, 'cueHandakuten'],
  ['ぺ', 'ペ', 'pe', '/pe/', 'p', 'dakuten', 'e', 2, 2, 'cueHandakuten'],
  ['ぽ', 'ポ', 'po', '/po/', 'p', 'dakuten', 'o', 5, 5, 'cueHandakuten'],

  // Common Yoon Combos (33)
  ['きゃ', 'キャ', 'kya', '/kʲa/', 'ky', 'yoon', 'a', 7, 5, 'cueYoon'],
  ['きゅ', 'キュ', 'kyu', '/kʲɯ/', 'ky', 'yoon', 'u', 6, 5, 'cueYoon'],
  ['きょ', 'キョ', 'kyo', '/kʲo/', 'ky', 'yoon', 'o', 6, 6, 'cueYoon'],

  ['しゃ', 'シャ', 'sha', '/ɕa/', 'sh', 'yoon', 'a', 4, 5, 'cueYoon', ['sya']],
  ['しゅ', 'シュ', 'shu', '/ɕɯ/', 'sh', 'yoon', 'u', 3, 5, 'cueYoon', ['syu']],
  ['しょ', 'ショ', 'sho', '/ɕo/', 'sh', 'yoon', 'o', 3, 6, 'cueYoon', ['syo']],

  ['ちゃ', 'チャ', 'cha', '/tɕa/', 'ch', 'yoon', 'a', 5, 5, 'cueYoon', ['tya']],
  ['ちゅ', 'チュ', 'chu', '/tɕɯ/', 'ch', 'yoon', 'u', 4, 5, 'cueYoon', ['tyu']],
  ['ちょ', 'チョ', 'cho', '/tɕo/', 'ch', 'yoon', 'o', 4, 6, 'cueYoon', ['tyo']],

  ['にゃ', 'ニャ', 'nya', '/ɲa/', 'ny', 'yoon', 'a', 6, 4, 'cueYoon'],
  ['にゅ', 'ニュ', 'nyu', '/ɲɯ/', 'ny', 'yoon', 'u', 5, 4, 'cueYoon'],
  ['にょ', 'ニョ', 'nyo', '/ɲo/', 'ny', 'yoon', 'o', 5, 5, 'cueYoon'],

  ['ひゃ', 'ヒャ', 'hya', '/ça/', 'hy', 'yoon', 'a', 4, 3, 'cueYoon'],
  ['ひゅ', 'ヒュ', 'hyu', '/çɯ/', 'hy', 'yoon', 'u', 3, 3, 'cueYoon'],
  ['ひょ', 'ヒョ', 'hyo', '/ço/', 'hy', 'yoon', 'o', 3, 4, 'cueYoon'],

  ['みゃ', 'ミャ', 'mya', '/mʲa/', 'my', 'yoon', 'a', 5, 5, 'cueYoon'],
  ['みゅ', 'ミュ', 'myu', '/mʲɯ/', 'my', 'yoon', 'u', 4, 5, 'cueYoon'],
  ['みょ', 'ミョ', 'myo', '/mʲo/', 'my', 'yoon', 'o', 4, 6, 'cueYoon'],

  ['りゃ', 'リャ', 'rya', '/ɾʲa/', 'ry', 'yoon', 'a', 5, 4, 'cueYoon'],
  ['りゅ', 'リュ', 'ryu', '/ɾʲɯ/', 'ry', 'yoon', 'u', 4, 4, 'cueYoon'],
  ['りょ', 'リョ', 'ryo', '/ɾʲo/', 'ry', 'yoon', 'o', 4, 5, 'cueYoon'],

  ['ぎゃ', 'ギャ', 'gya', '/ɡʲa/', 'gy', 'yoon', 'a', 9, 7, 'cueYoon'],
  ['ぎゅ', 'ギュ', 'gyu', '/ɡʲɯ/', 'gy', 'yoon', 'u', 8, 7, 'cueYoon'],
  ['ぎょ', 'ギョ', 'gyo', '/ɡʲo/', 'gy', 'yoon', 'o', 8, 8, 'cueYoon'],

  ['じゃ', 'ジャ', 'ja', '/dʑa/', 'j', 'yoon', 'a', 6, 7, 'cueYoon', ['jya', 'zya']],
  ['じゅ', 'ジュ', 'ju', '/dʑɯ/', 'j', 'yoon', 'u', 5, 7, 'cueYoon', ['jyu', 'zyu']],
  ['じょ', 'ジョ', 'jo', '/dʑo/', 'j', 'yoon', 'o', 5, 8, 'cueYoon', ['jyo', 'zyo']],

  ['びゃ', 'ビャ', 'bya', '/bʲa/', 'by', 'yoon', 'a', 6, 5, 'cueYoon'],
  ['びゅ', 'ビュ', 'byu', '/bʲɯ/', 'by', 'yoon', 'u', 5, 5, 'cueYoon'],
  ['びょ', 'ビョ', 'byo', '/bʲo/', 'by', 'yoon', 'o', 5, 6, 'cueYoon'],

  ['ぴゃ', 'ピャ', 'pya', '/pʲa/', 'py', 'yoon', 'a', 5, 4, 'cueYoon'],
  ['ぴゅ', 'ピュ', 'pyu', '/pʲɯ/', 'py', 'yoon', 'u', 4, 4, 'cueYoon'],
  ['ぴょ', 'ピョ', 'pyo', '/pʲo/', 'py', 'yoon', 'o', 4, 5, 'cueYoon'],
];

export const HIRAGANA_ENTRIES: readonly ScriptEntry[] = KANA_TUPLES.map(
  ([hira, kata, romaji, ipa, group, subset, column, hiraStrokes, _kataStrokes, cueKey, alt]) => ({
    id: `hira-${romaji}`,
    script: 'hiragana',
    char: hira,
    romaji,
    altRomaji: alt ?? [],
    ipa,
    group,
    subset,
    column,
    strokes: hiraStrokes,
    cueKey,
    twinChar: kata,
    lookalikePairId: null,
  }),
);

export const KATAKANA_ENTRIES: readonly ScriptEntry[] = KANA_TUPLES.map(
  ([hira, kata, romaji, ipa, group, subset, column, _hiraStrokes, kataStrokes, cueKey, alt]) => ({
    id: `kata-${romaji}`,
    script: 'katakana',
    char: kata,
    romaji,
    altRomaji: alt ?? [],
    ipa,
    group,
    subset,
    column,
    strokes: kataStrokes,
    cueKey,
    twinChar: hira,
    lookalikePairId: KATA_LOOKALIKE_MAP[kata] ?? null,
  }),
);

type HangulTuple = readonly [
  id: string,
  char: string,
  romaji: string,
  ipa: string,
  subset: HangulSubset,
  strokes: number,
  cueKey: string,
  alt?: readonly string[],
];

const HANGUL_TUPLES: readonly HangulTuple[] = [
  // 14 basic consonants
  ['g', 'ㄱ', 'g/k', '/k ~ ɡ/', 'consonant_basic', 1, 'cueHanG', ['g', 'k']],
  ['n', 'ㄴ', 'n', '/n/', 'consonant_basic', 1, 'cueHanN'],
  ['d', 'ㄷ', 'd/t', '/t ~ d/', 'consonant_basic', 2, 'cueHanD', ['d', 't']],
  ['r', 'ㄹ', 'r/l', '/ɾ ~ l/', 'consonant_basic', 3, 'cueHanR', ['r', 'l']],
  ['m', 'ㅁ', 'm', '/m/', 'consonant_basic', 3, 'cueHanM'],
  ['b', 'ㅂ', 'b/p', '/p ~ b/', 'consonant_basic', 4, 'cueHanB', ['b', 'p']],
  ['s', 'ㅅ', 's', '/s ~ ɕ/', 'consonant_basic', 2, 'cueHanS'],
  ['ng', 'ㅇ', 'ng', '/∅ ~ ŋ/', 'consonant_basic', 1, 'cueHanNg', ['o', 'silent']],
  ['j', 'ㅈ', 'j', '/tɕ ~ dʑ/', 'consonant_basic', 3, 'cueHanJ'],
  ['ch', 'ㅊ', 'ch', '/tɕʰ/', 'consonant_basic', 4, 'cueHanCh'],
  ['k', 'ㅋ', 'k', '/kʰ/', 'consonant_basic', 2, 'cueHanK'],
  ['t', 'ㅌ', 't', '/tʰ/', 'consonant_basic', 3, 'cueHanT'],
  ['p', 'ㅍ', 'p', '/pʰ/', 'consonant_basic', 4, 'cueHanP'],
  ['h', 'ㅎ', 'h', '/h/', 'consonant_basic', 3, 'cueHanH'],

  // 5 double consonants
  ['kk', 'ㄲ', 'kk', '/k͈/', 'consonant_double', 2, 'cueHanDouble'],
  ['tt', 'ㄸ', 'tt', '/t͈/', 'consonant_double', 4, 'cueHanDouble'],
  ['pp', 'ㅃ', 'pp', '/p͈/', 'consonant_double', 8, 'cueHanDouble'],
  ['ss', 'ㅆ', 'ss', '/s͈/', 'consonant_double', 4, 'cueHanDouble'],
  ['jj', 'ㅉ', 'jj', '/tɕ͈/', 'consonant_double', 6, 'cueHanDouble'],

  // 10 basic vowels
  ['a', 'ㅏ', 'a', '/a/', 'vowel_basic', 2, 'cueVowelA'],
  ['ya', 'ㅑ', 'ya', '/ja/', 'vowel_basic', 3, 'cueY'],
  ['eo', 'ㅓ', 'eo', '/ʌ/', 'vowel_basic', 2, 'cueHanEo'],
  ['yeo', 'ㅕ', 'yeo', '/jʌ/', 'vowel_basic', 3, 'cueHanEo'],
  ['o', 'ㅗ', 'o', '/o/', 'vowel_basic', 2, 'cueVowelO'],
  ['yo', 'ㅛ', 'yo', '/jo/', 'vowel_basic', 3, 'cueY'],
  ['u', 'ㅜ', 'u', '/u/', 'vowel_basic', 2, 'cueVowelU'],
  ['yu', 'ㅠ', 'yu', '/ju/', 'vowel_basic', 3, 'cueY'],
  ['eu', 'ㅡ', 'eu', '/ɯ/', 'vowel_basic', 1, 'cueHanEu'],
  ['i', 'ㅣ', 'i', '/i/', 'vowel_basic', 1, 'cueVowelI'],

  // 11 compound vowels
  ['ae', 'ㅐ', 'ae', '/ɛ/', 'vowel_compound', 3, 'cueHanCompound'],
  ['yae', 'ㅒ', 'yae', '/jɛ/', 'vowel_compound', 4, 'cueHanCompound'],
  ['e', 'ㅔ', 'e', '/e/', 'vowel_compound', 3, 'cueVowelE'],
  ['ye', 'ㅖ', 'ye', '/je/', 'vowel_compound', 4, 'cueHanCompound'],
  ['wa', 'ㅘ', 'wa', '/wa/', 'vowel_compound', 4, 'cueHanCompound'],
  ['wae', 'ㅙ', 'wae', '/wɛ/', 'vowel_compound', 5, 'cueHanCompound'],
  ['oe', 'ㅚ', 'oe', '/ø ~ we/', 'vowel_compound', 3, 'cueHanCompound'],
  ['wo', 'ㅝ', 'wo', '/wʌ/', 'vowel_compound', 4, 'cueHanCompound'],
  ['we', 'ㅞ', 'we', '/we/', 'vowel_compound', 5, 'cueHanCompound'],
  ['wi', 'ㅟ', 'wi', '/y ~ wi/', 'vowel_compound', 3, 'cueHanCompound'],
  ['ui', 'ㅢ', 'ui', '/ɰi/', 'vowel_compound', 2, 'cueHanCompound'],
];

export const HANGUL_ENTRIES: readonly ScriptEntry[] = HANGUL_TUPLES.map(
  ([id, char, romaji, ipa, subset, strokes, cueKey, alt]) => ({
    id: `han-${id}`,
    script: 'hangul',
    char,
    romaji,
    altRomaji: alt ?? [],
    ipa,
    group: subset,
    subset,
    column: null,
    strokes,
    cueKey,
    twinChar: null,
    lookalikePairId: null,
  }),
);

export const HIRAGANA_BASIC_COUNT = HIRAGANA_ENTRIES.filter((e) => e.subset === 'basic').length;
export const HIRAGANA_DAKUTEN_COUNT = HIRAGANA_ENTRIES.filter((e) => e.subset === 'dakuten').length;
export const HIRAGANA_YOON_COUNT = HIRAGANA_ENTRIES.filter((e) => e.subset === 'yoon').length;
export const KATAKANA_BASIC_COUNT = KATAKANA_ENTRIES.filter((e) => e.subset === 'basic').length;
export const KATAKANA_DAKUTEN_COUNT = KATAKANA_ENTRIES.filter((e) => e.subset === 'dakuten').length;
export const KATAKANA_YOON_COUNT = KATAKANA_ENTRIES.filter((e) => e.subset === 'yoon').length;

export const ALL_KANA_ROWS: readonly { readonly group: string; readonly subset: KanaSubset; readonly label: string }[] = [
  { group: 'a', subset: 'basic', label: 'A' },
  { group: 'k', subset: 'basic', label: 'K' },
  { group: 's', subset: 'basic', label: 'S' },
  { group: 't', subset: 'basic', label: 'T' },
  { group: 'n', subset: 'basic', label: 'N' },
  { group: 'h', subset: 'basic', label: 'H' },
  { group: 'm', subset: 'basic', label: 'M' },
  { group: 'y', subset: 'basic', label: 'Y' },
  { group: 'r', subset: 'basic', label: 'R' },
  { group: 'w', subset: 'basic', label: 'W' },
  { group: 'n_solo', subset: 'basic', label: 'N (ん)' },
  { group: 'g', subset: 'dakuten', label: 'G' },
  { group: 'z', subset: 'dakuten', label: 'Z' },
  { group: 'd', subset: 'dakuten', label: 'D' },
  { group: 'b', subset: 'dakuten', label: 'B' },
  { group: 'p', subset: 'dakuten', label: 'P' },
  { group: 'ky', subset: 'yoon', label: 'KY' },
  { group: 'sh', subset: 'yoon', label: 'SH' },
  { group: 'ch', subset: 'yoon', label: 'CH' },
  { group: 'ny', subset: 'yoon', label: 'NY' },
  { group: 'hy', subset: 'yoon', label: 'HY' },
  { group: 'my', subset: 'yoon', label: 'MY' },
  { group: 'ry', subset: 'yoon', label: 'RY' },
  { group: 'gy', subset: 'yoon', label: 'GY' },
  { group: 'j', subset: 'yoon', label: 'J' },
  { group: 'by', subset: 'yoon', label: 'BY' },
  { group: 'py', subset: 'yoon', label: 'PY' },
];

export const HANGUL_PRESET_WORDS: readonly { readonly id: string; readonly word: string; readonly romanization: string }[] = [
  { id: 'hangul', word: '한글', romanization: 'hangeul' },
  { id: 'gang', word: '강', romanization: 'gang' },
  { id: 'seoul', word: '서울', romanization: 'seoul' },
  { id: 'sarang', word: '사랑', romanization: 'sarang' },
  { id: 'kimchi', word: '김치', romanization: 'gimchi' },
];

export function formatUnicodeHex(codePoint: number): string {
  return `U+${codePoint.toString(16).toUpperCase().padStart(4, '0')}`;
}

export function getCharUnicode(text: string): string {
  const points: string[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp !== undefined) {
      points.push(formatUnicodeHex(cp));
    }
  }
  return points.join(' ');
}

export function getEntriesForScript(script: ScriptId): readonly ScriptEntry[] {
  if (script === 'hiragana') return HIRAGANA_ENTRIES;
  if (script === 'katakana') return KATAKANA_ENTRIES;
  return HANGUL_ENTRIES;
}

export function filterEntries(
  script: ScriptId,
  subset: EntrySubset | 'all',
  group: string = 'all',
): readonly ScriptEntry[] {
  return getEntriesForScript(script).filter((entry) => {
    if (subset !== 'all' && entry.subset !== subset) return false;
    if (group !== 'all' && entry.group !== group) return false;
    return true;
  });
}

export function buildKanaGrid(
  script: 'hiragana' | 'katakana',
  subset: KanaSubset,
): readonly KanaGridRow[] {
  const entries = getEntriesForScript(script).filter((e) => e.subset === subset);
  const rows = ALL_KANA_ROWS.filter((r) => r.subset === subset);
  const activeColumns: readonly KanaColumn[] = subset === 'yoon' ? ['a', 'u', 'o'] : KANA_COLUMNS;

  return rows.map((row) => {
    const rowEntries = entries.filter((e) => e.group === row.group);
    const cells = activeColumns.map((col) => rowEntries.find((e) => e.column === col) ?? null);
    return {
      group: row.group,
      subset: row.subset,
      label: row.label,
      cells,
    };
  });
}

export function getGroupOptions(script: ScriptId, subset: EntrySubset | 'all'): readonly string[] {
  const entries = filterEntries(script, subset, 'all');
  const seen = new Set<string>();
  const groups: string[] = [];
  for (const entry of entries) {
    if (!seen.has(entry.group)) {
      seen.add(entry.group);
      groups.push(entry.group);
    }
  }
  return groups;
}

export function composeHangul(
  initialIndex: number,
  medialIndex: number,
  finalIndex: number = 0,
): HangulComposeResult {
  if (!Number.isInteger(initialIndex) || initialIndex < 0 || initialIndex >= HANGUL_INITIAL_COUNT) {
    return { ok: false, error: 'INVALID_INITIAL' };
  }
  if (!Number.isInteger(medialIndex) || medialIndex < 0 || medialIndex >= HANGUL_MEDIAL_COUNT) {
    return { ok: false, error: 'INVALID_MEDIAL' };
  }
  if (!Number.isInteger(finalIndex) || finalIndex < 0 || finalIndex >= HANGUL_FINAL_COUNT) {
    return { ok: false, error: 'INVALID_FINAL' };
  }

  const codePoint =
    HANGUL_SYLLABLE_BASE +
    (initialIndex * HANGUL_MEDIAL_COUNT + medialIndex) * HANGUL_FINAL_COUNT +
    finalIndex;

  const initial = HANGUL_INITIALS[initialIndex];
  const medial = HANGUL_MEDIALS[medialIndex];
  const final = HANGUL_FINALS[finalIndex];
  const char = String.fromCodePoint(codePoint);
  const hexCodePoint = formatUnicodeHex(codePoint);
  const romanization =
    INITIAL_ROMANIZATION[initialIndex] +
    MEDIAL_ROMANIZATION[medialIndex] +
    FINAL_ROMANIZATION[finalIndex];
  const formula = `0xAC00 + (${initialIndex} × 21 + ${medialIndex}) × 28 + ${finalIndex} = ${hexCodePoint}`;

  return {
    ok: true,
    data: {
      char,
      codePoint,
      hexCodePoint,
      initial,
      medial,
      final,
      initialIndex,
      medialIndex,
      finalIndex,
      romanization,
      formula,
    },
  };
}

export function isHangulSyllable(char: string): boolean {
  const chars = Array.from(char);
  if (chars.length !== 1) return false;
  const cp = chars[0].codePointAt(0);
  return cp !== undefined && cp >= HANGUL_SYLLABLE_BASE && cp <= HANGUL_SYLLABLE_END;
}

export function decomposeHangul(char: string): HangulComposeResult {
  const trimmed = char.trim();
  if (!trimmed) {
    return { ok: false, error: 'EMPTY_INPUT' };
  }
  const chars = Array.from(trimmed);
  if (chars.length !== 1) {
    return { ok: false, error: 'NOT_HANGUL_SYLLABLE' };
  }
  const cp = chars[0].codePointAt(0);
  if (cp === undefined || cp < HANGUL_SYLLABLE_BASE || cp > HANGUL_SYLLABLE_END) {
    return { ok: false, error: 'NOT_HANGUL_SYLLABLE' };
  }

  const offset = cp - HANGUL_SYLLABLE_BASE;
  const finalIndex = offset % HANGUL_FINAL_COUNT;
  const medialIndex = Math.floor(offset / HANGUL_FINAL_COUNT) % HANGUL_MEDIAL_COUNT;
  const initialIndex = Math.floor(offset / (HANGUL_FINAL_COUNT * HANGUL_MEDIAL_COUNT));

  return composeHangul(initialIndex, medialIndex, finalIndex);
}

export interface WordDecomposeResult {
  readonly ok: true;
  readonly syllables: readonly HangulComposeData[];
  readonly skippedCount: number;
}

export function decomposeHangulWord(
  text: string,
): WordDecomposeResult | { readonly ok: false; readonly error: HangulErrorCode } {
  const trimmed = text.trim();
  if (!trimmed) {
    return { ok: false, error: 'EMPTY_INPUT' };
  }
  const chars = Array.from(trimmed);
  if (chars.length > MAX_DECOMPOSE_LENGTH) {
    return { ok: false, error: 'TEXT_TOO_LONG' };
  }

  const syllables: HangulComposeData[] = [];
  let skippedCount = 0;

  for (const ch of chars) {
    const res = decomposeHangul(ch);
    if (res.ok) {
      syllables.push(res.data);
    } else if (ch.trim().length > 0) {
      skippedCount += 1;
    }
  }

  if (syllables.length === 0) {
    return { ok: false, error: 'NOT_HANGUL_SYLLABLE' };
  }

  return { ok: true, syllables, skippedCount };
}

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function generateQuiz(config: QuizSessionConfig): GenerateQuizResult {
  if (!Number.isInteger(config.count) || config.count < MIN_QUIZ_COUNT || config.count > MAX_QUIZ_COUNT) {
    return { ok: false, error: 'INVALID_COUNT' };
  }

  const pool = filterEntries(config.script, config.subset, config.group);
  if (pool.length === 0) {
    return { ok: false, error: 'EMPTY_POOL' };
  }

  const allScriptEntries = getEntriesForScript(config.script);
  const rng = mulberry32(config.seed);
  const orderedPool = shuffleWithRng(pool, rng);
  const questionCount = Math.min(config.count, orderedPool.length);

  const questions: QuizQuestion[] = [];
  for (let i = 0; i < questionCount; i++) {
    const target = orderedPool[i];
    const usedRomaji = new Set<string>([target.romaji]);
    const distractorCandidates = shuffleWithRng(
      allScriptEntries.filter((entry) => entry.id !== target.id && entry.subset === target.subset),
      rng,
    );
    const fallbackCandidates = shuffleWithRng(
      allScriptEntries.filter((entry) => entry.id !== target.id && entry.subset !== target.subset),
      rng,
    );

    const distractors: ScriptEntry[] = [];
    for (const candidate of [...distractorCandidates, ...fallbackCandidates]) {
      if (distractors.length >= 3) break;
      if (usedRomaji.has(candidate.romaji)) continue;
      usedRomaji.add(candidate.romaji);
      distractors.push(candidate);
    }

    const options = shuffleWithRng([target, ...distractors], rng);
    questions.push({
      index: i,
      target,
      options,
      correctRomaji: target.romaji,
    });
  }

  return {
    ok: true,
    seed: config.seed,
    questions,
  };
}

export function checkTypedAnswer(entry: ScriptEntry, rawInput: string): boolean {
  const normalized = rawInput.trim().toLowerCase().replaceAll(/\s+/g, '');
  if (!normalized) return false;

  const accepted = new Set<string>([
    entry.romaji.toLowerCase(),
    ...entry.altRomaji.map((r) => r.toLowerCase()),
  ]);

  if (entry.romaji.includes('/')) {
    for (const part of entry.romaji.split('/')) {
      accepted.add(part.toLowerCase());
    }
  }

  return accepted.has(normalized);
}

export function generateMatcherRound(
  subset: KanaSubset,
  pairCount: number,
  seed: number,
): MatcherRound {
  const pool = HIRAGANA_ENTRIES.filter((entry) => entry.subset === subset && entry.twinChar !== null);
  const rng = mulberry32(seed);
  const picked = shuffleWithRng(pool, rng).slice(0, Math.max(2, Math.min(pairCount, pool.length)));

  const leftTiles: MatcherTile[] = picked.map((entry) => ({
    id: `L-${entry.id}`,
    pairId: entry.romaji,
    char: entry.char,
    romaji: entry.romaji,
    script: 'hiragana',
  }));

  const rightTiles: MatcherTile[] = picked.map((entry) => ({
    id: `R-${entry.id}`,
    pairId: entry.romaji,
    char: entry.twinChar ?? entry.char,
    romaji: entry.romaji,
    script: 'katakana',
  }));

  return {
    seed,
    left: shuffleWithRng(leftTiles, rng),
    right: shuffleWithRng(rightTiles, rng),
  };
}

export function recordMasteryAttempt(
  stats: MasteryMap,
  groupId: string,
  correct: boolean,
): MasteryMap {
  const current = stats[groupId] ?? { attempts: 0, correct: 0 };
  return {
    ...stats,
    [groupId]: {
      attempts: current.attempts + 1,
      correct: current.correct + (correct ? 1 : 0),
    },
  };
}

export function computeOverallMastery(stats: MasteryMap): {
  readonly attempts: number;
  readonly correct: number;
  readonly accuracy: number;
} {
  let attempts = 0;
  let correct = 0;
  for (const key of Object.keys(stats)) {
    attempts += stats[key].attempts;
    correct += stats[key].correct;
  }
  return {
    attempts,
    correct,
    accuracy: attempts > 0 ? correct / attempts : 0,
  };
}

export function computeGroupMastery(
  script: ScriptId,
  stats: MasteryMap,
): readonly GroupMasterySummary[] {
  const groups = getGroupOptions(script, 'all');
  return groups.map((groupId) => {
    const entry = stats[groupId] ?? { attempts: 0, correct: 0 };
    return {
      groupId,
      attempts: entry.attempts,
      correct: entry.correct,
      accuracy: entry.attempts > 0 ? entry.correct / entry.attempts : 0,
    };
  });
}

export function formatLookalikePair(pair: LookalikePair): string {
  return `${pair.firstChar} (${pair.firstRomaji}) / ${pair.secondChar} (${pair.secondRomaji})`;
}

export function formatQuizSummaryText(
  labels: {
    readonly heading: string;
    readonly scriptLabel: string;
    readonly scoreLabel: string;
    readonly accuracyLabel: string;
    readonly streakLabel: string;
    readonly weakLabel: string;
    readonly noneLabel: string;
  },
  scriptName: string,
  correct: number,
  total: number,
  bestStreak: number,
  weakChars: readonly string[],
): string {
  const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
  return [
    labels.heading,
    `${labels.scriptLabel}: ${scriptName}`,
    `${labels.scoreLabel}: ${correct}/${total}`,
    `${labels.accuracyLabel}: ${pct}%`,
    `${labels.streakLabel}: ${bestStreak}`,
    `${labels.weakLabel}: ${weakChars.length > 0 ? weakChars.join(', ') : labels.noneLabel}`,
  ].join('\n');
}
