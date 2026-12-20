export type CapitalizationMode = 'lower' | 'title' | 'upper' | 'random-upper';
export type SeparatorOption = '-' | ' ' | '_' | '.' | '/' | '';
export type GetUint32ArrayFn = (length: number) => Uint32Array;

export type DicewareErrorCode =
  | 'invalid-word-count'
  | 'invalid-batch-count'
  | 'invalid-separator'
  | 'invalid-capitalization'
  | 'invalid-dice-roll'
  | 'rng-unavailable'
  | 'rng-failed';

export type StrengthTier = 'very-weak' | 'weak' | 'fair' | 'strong' | 'very-strong';

export type ScenarioId =
  | 'online-throttled'
  | 'slow-kdf-gpu'
  | 'fast-gpu-farm'
  | 'nation-state';

export type EntropyBreakdown = {
  wordlistSize: number;
  wordCount: number;
  wordBits: number;
  randomUpperBits: number;
  digitBits: number;
  symbolBits: number;
  totalBits: number;
  log10Keyspace: number;
  keyspaceBigInt: bigint;
  keyspacePow10Label: string;
  strengthTier: StrengthTier;
  effLongWordsEquivalent: number;
  effLongWordsCeil: number;
  effLongBitsAtSameWordCount: number;
};

export type CrackTimeScenario = {
  id: ScenarioId;
  guessesPerSecond: number;
  log10Rate: number;
  log10Seconds: number;
};

export type GeneratedWordEntry = {
  index: number;
  rollCode: string;
  rawWord: string;
  formattedWord: string;
  isRandomUpper: boolean;
};

export type GeneratedPassphrase = {
  passphrase: string;
  words: GeneratedWordEntry[];
  appendedDigit: string;
  appendedSymbol: string;
  charLength: number;
};

export type GenerateOptions = {
  wordCount?: number;
  batchCount?: number;
  separator?: SeparatorOption;
  capitalization?: CapitalizationMode;
  includeDigit?: boolean;
  includeSymbol?: boolean;
};

export type GenerateSuccess = {
  ok: true;
  passphrases: GeneratedPassphrase[];
  entropy: EntropyBreakdown;
  scenarios: CrackTimeScenario[];
  rejectedSamples: number;
  totalSamplesDrawn: number;
  minLength: number;
  maxLength: number;
};

export type GenerateFailure = {
  ok: false;
  error: DicewareErrorCode;
};

export type GenerateResult = GenerateSuccess | GenerateFailure;

export type ManualRollEntry = {
  token: string;
  valid: boolean;
  rollCode: string | null;
  index: number | null;
  rawWord: string | null;
  formattedWord: string | null;
};

export type ManualLookupSuccess = {
  ok: true;
  entries: ManualRollEntry[];
  validCount: number;
  invalidTokens: string[];
  passphrase: string;
  charLength: number;
  entropy: EntropyBreakdown;
  scenarios: CrackTimeScenario[];
};

export type ManualLookupFailure = {
  ok: false;
  error: DicewareErrorCode;
};

export type ManualLookupResult = ManualLookupSuccess | ManualLookupFailure;

export type DurationLabels = {
  instant: string;
  seconds: string;
  minutes: string;
  hours: string;
  days: string;
  years: string;
  thousandYears: string;
  millionYears: string;
  billionYears: string;
  trillionYears: string;
  powYears: string;
};

export const WORDLIST_1296: readonly string[] = [
  'acorn', 'adapt', 'adopt', 'adult', 'afar', 'agave', 'agent', 'agile', 'agree', 'aisle', 'alarm', 'alder',
  'alert', 'alias', 'alibi', 'align', 'alive', 'alley', 'alloy', 'aloe', 'aloft', 'along', 'aloof', 'altar',
  'alter', 'amble', 'amend', 'amid', 'amuse', 'angel', 'angry', 'ankle', 'anvil', 'apart', 'apple', 'apron',
  'arbor', 'area', 'arena', 'armor', 'aroma', 'array', 'aside', 'aspen', 'atlas', 'atom', 'audio', 'audit',
  'auger', 'aura', 'auto', 'avoid', 'awake', 'away', 'axis', 'axle', 'baby', 'back', 'bagel', 'bagpipe',
  'bake', 'band', 'banjo', 'bard', 'barge', 'barn', 'baron', 'base', 'basil', 'basin', 'batch', 'bath',
  'beach', 'bead', 'beak', 'bean', 'bear', 'beast', 'beat', 'beet', 'begin', 'beige', 'bell', 'belly',
  'bench', 'bend', 'best', 'beta', 'bias', 'bind', 'birch', 'bison', 'bite', 'blade', 'blank', 'blast',
  'blend', 'bless', 'blink', 'bliss', 'block', 'blond', 'bloom', 'blue', 'blush', 'boast', 'boat', 'body',
  'bolt', 'bond', 'bonus', 'book', 'boost', 'boot', 'booth', 'boss', 'both', 'bowl', 'brace', 'brain',
  'brake', 'bran', 'brass', 'brave', 'break', 'breed', 'bride', 'brief', 'brig', 'brine', 'bring', 'brisk',
  'broad', 'broil', 'brood', 'brook', 'broth', 'brow', 'brush', 'bubble', 'buck', 'budget', 'buff', 'build',
  'bulb', 'bulk', 'bull', 'bump', 'bunk', 'buoy', 'burst', 'bush', 'butter', 'button', 'buzz', 'cable',
  'cacao', 'cadet', 'cafe', 'cake', 'calf', 'call', 'camel', 'camp', 'candy', 'cane', 'canon', 'cape',
  'card', 'cargo', 'carob', 'cart', 'carve', 'case', 'cast', 'catch', 'cause', 'cave', 'cell', 'cello',
  'cent', 'chair', 'chalk', 'chant', 'chaos', 'charm', 'chart', 'chase', 'cheap', 'check', 'chef', 'chess',
  'chick', 'chief', 'child', 'chime', 'chin', 'chirp', 'choir', 'chore', 'chose', 'chuck', 'churn', 'cider',
  'cite', 'city', 'civic', 'claim', 'clam', 'clan', 'clang', 'clasp', 'class', 'claw', 'clean', 'clear',
  'cleft', 'clerk', 'cliff', 'climb', 'cling', 'cloak', 'clock', 'close', 'cloth', 'clout', 'clove', 'club',
  'coach', 'coast', 'cocoa', 'code', 'coin', 'color', 'colt', 'combo', 'come', 'comic', 'comma', 'cone',
  'cook', 'cool', 'cope', 'copy', 'cord', 'core', 'cork', 'cost', 'couch', 'count', 'court', 'cover',
  'cozy', 'crab', 'craft', 'crane', 'crawl', 'cream', 'crepe', 'crest', 'crew', 'crisp', 'crop', 'crow',
  'crowd', 'crumb', 'crust', 'cube', 'cuff', 'curb', 'curl', 'curry', 'cusp', 'cute', 'cycle', 'dare',
  'dark', 'dash', 'data', 'date', 'deal', 'dean', 'debug', 'decaf', 'decor', 'deed', 'deep', 'delay',
  'delta', 'denim', 'dent', 'depth', 'derby', 'desk', 'dice', 'digit', 'dime', 'diner', 'disco', 'dish',
  'disk', 'diver', 'dock', 'dome', 'donut', 'dose', 'dove', 'down', 'drain', 'drake', 'drape', 'draw',
  'dress', 'dried', 'drier', 'drill', 'drink', 'drive', 'drone', 'drop', 'drum', 'dryer', 'duck', 'duct',
  'duet', 'duke', 'dune', 'dwell', 'dwelt', 'eagle', 'earl', 'earn', 'earth', 'easel', 'eater', 'ebony',
  'eddy', 'edge', 'egret', 'eight', 'elbow', 'elect', 'elite', 'empty', 'enact', 'enter', 'entry', 'envoy',
  'epoch', 'equal', 'erase', 'essay', 'ether', 'every', 'evoke', 'exam', 'excel', 'extra', 'fable', 'face',
  'fact', 'fade', 'fairy', 'faith', 'fame', 'fancy', 'farm', 'fate', 'fauna', 'feast', 'feat', 'feel',
  'fence', 'fern', 'fest', 'fetch', 'ficus', 'field', 'fifth', 'fifty', 'file', 'film', 'final', 'find',
  'fine', 'first', 'fish', 'five', 'fixer', 'fizz', 'flag', 'flair', 'flake', 'flame', 'flap', 'flash',
  'flask', 'flax', 'fleck', 'fleet', 'flick', 'flier', 'fling', 'flint', 'flit', 'float', 'flock', 'flora',
  'floss', 'flow', 'flown', 'fluke', 'flume', 'flung', 'flute', 'flux', 'focal', 'focus', 'fold', 'folk',
  'fond', 'food', 'foot', 'fork', 'form', 'forty', 'forum', 'found', 'frame', 'free', 'fried', 'frog',
  'frond', 'frost', 'froth', 'fruit', 'fuel', 'full', 'fund', 'fungi', 'fuse', 'gable', 'gait', 'gala',
  'gamma', 'garden', 'gate', 'gauge', 'gauze', 'gaze', 'gear', 'geese', 'genre', 'geyser', 'gift', 'gild',
  'girl', 'girth', 'give', 'given', 'giver', 'gland', 'glass', 'gleam', 'glean', 'glide', 'globe', 'glory',
  'glove', 'glow', 'gnome', 'goal', 'goat', 'gold', 'golf', 'good', 'goose', 'gourd', 'grab', 'grace',
  'graft', 'grail', 'grand', 'grant', 'graph', 'grasp', 'grass', 'grave', 'gravy', 'graze', 'great', 'greet',
  'grill', 'grin', 'group', 'grout', 'grow', 'grown', 'guava', 'guess', 'guest', 'guild', 'gulf', 'gully',
  'gumbo', 'guppy', 'gusto', 'gusty', 'hail', 'hair', 'hall', 'halo', 'halve', 'handy', 'hang', 'hard',
  'hare', 'hatch', 'haven', 'hawk', 'heal', 'heap', 'heart', 'heat', 'heavy', 'hedge', 'heel', 'helix',
  'hello', 'help', 'hemp', 'herb', 'herd', 'here', 'heron', 'hide', 'hiker', 'hill', 'hilly', 'hinge',
  'hint', 'hire', 'hive', 'hoist', 'hold', 'hole', 'home', 'honey', 'hood', 'hoof', 'hoop', 'hoot',
  'hope', 'horse', 'hose', 'hotel', 'hound', 'house', 'hover', 'huge', 'hull', 'human', 'humor', 'hurdle',
  'icing', 'icon', 'ideal', 'image', 'index', 'inlay', 'inlet', 'input', 'inset', 'inter', 'ionic', 'iota',
  'iron', 'isle', 'issue', 'ivory', 'jack', 'java', 'jazz', 'jeep', 'jelly', 'jest', 'jiffy', 'join',
  'jolly', 'jolt', 'juice', 'juicy', 'jump', 'june', 'just', 'kale', 'karma', 'kebab', 'keel', 'keen',
  'kelp', 'kept', 'khaki', 'kilo', 'kind', 'king', 'kiosk', 'kitty', 'knack', 'knee', 'knit', 'knob',
  'know', 'known', 'label', 'labor', 'ladder', 'ladle', 'lager', 'lake', 'lamb', 'lance', 'land', 'lapel',
  'large', 'lark', 'last', 'latch', 'later', 'lathe', 'latte', 'laugh', 'lava', 'layer', 'lead', 'leafy',
  'lean', 'learn', 'lease', 'leash', 'leave', 'ledge', 'legal', 'lemon', 'lend', 'lens', 'lent', 'level',
  'lever', 'lift', 'light', 'like', 'limbo', 'lime', 'line', 'linen', 'linger', 'link', 'lion', 'live',
  'liver', 'loaf', 'loam', 'lobby', 'local', 'lock', 'loft', 'logic', 'logo', 'lone', 'look', 'loom',
  'loon', 'loose', 'lore', 'love', 'lover', 'loyal', 'lucid', 'luck', 'lunar', 'lunch', 'lush', 'lute',
  'macaw', 'mace', 'macro', 'magic', 'magma', 'mail', 'main', 'maize', 'make', 'maker', 'manor', 'maple',
  'mare', 'mark', 'marl', 'marsh', 'mart', 'mask', 'mason', 'match', 'mate', 'math', 'maybe', 'mayor',
  'mead', 'meal', 'meat', 'meaty', 'medal', 'melon', 'melt', 'mend', 'menu', 'merge', 'merit', 'merry',
  'messy', 'metal', 'metro', 'mica', 'micro', 'might', 'milky', 'mince', 'mind', 'miner', 'minim', 'minor',
  'minus', 'mirth', 'misty', 'miter', 'mixer', 'moat', 'modal', 'model', 'modem', 'moist', 'mold', 'molt',
  'money', 'monk', 'mood', 'moon', 'moose', 'moral', 'moss', 'mossy', 'motel', 'motor', 'mound', 'mouse',
  'mouth', 'mover', 'movie', 'mower', 'muffin', 'mulch', 'munch', 'mural', 'muse', 'must', 'myth', 'name',
  'narrow', 'neat', 'neck', 'need', 'nerve', 'nest', 'newer', 'newly', 'newt', 'next', 'nice', 'ninth',
  'noble', 'node', 'noon', 'north', 'nose', 'note', 'nova', 'novel', 'nylon', 'oaken', 'object', 'ocean',
  'octal', 'offer', 'often', 'okra', 'older', 'olive', 'omen', 'omit', 'onion', 'onset', 'onyx', 'opal',
  'open', 'optic', 'opus', 'orbit', 'orchid', 'organ', 'orient', 'ornate', 'oscar', 'other', 'ought', 'ounce',
  'oval', 'oven', 'over', 'owner', 'oxide', 'pace', 'pack', 'page', 'pail', 'paint', 'palm', 'panda',
  'pansy', 'paper', 'pare', 'park', 'parse', 'party', 'pass', 'pasta', 'paste', 'patch', 'patio', 'pause',
  'peace', 'peach', 'peal', 'pear', 'pearl', 'pedal', 'peek', 'peer', 'penne', 'peony', 'people', 'peppy',
  'perk', 'petal', 'phone', 'photo', 'pick', 'piece', 'pike', 'pile', 'pill', 'pine', 'pinky', 'pipe',
  'pitch', 'pivot', 'pixie', 'pizza', 'plaid', 'plain', 'plait', 'plane', 'plank', 'plate', 'plaza', 'plier',
  'plot', 'plow', 'plume', 'plump', 'pocket', 'poem', 'point', 'poise', 'poke', 'polar', 'pole', 'polo',
  'pond', 'pool', 'poppy', 'porch', 'port', 'pose', 'pour', 'power', 'press', 'price', 'pride', 'primo',
  'print', 'prism', 'prize', 'prop', 'proud', 'prove', 'pull', 'pulse', 'pump', 'pupil', 'puppy', 'purse',
  'push', 'quad', 'quail', 'quark', 'quart', 'queen', 'quest', 'queue', 'quiet', 'quill', 'quite', 'quota',
  'quote', 'radar', 'radii', 'radish', 'radium', 'raft', 'rail', 'rain', 'raise', 'rally', 'ramp', 'ranch',
  'rank', 'rapid', 'rate', 'raven', 'rayon', 'reach', 'react', 'ready', 'real', 'realm', 'reap', 'rebel',
  'reef', 'reel', 'refer', 'regal', 'reign', 'relay', 'relic', 'reply', 'resin', 'rest', 'retry', 'reuse',
  'rhino', 'rhyme', 'rice', 'rich', 'rider', 'rifle', 'right', 'rinse', 'ripen', 'river', 'rivet', 'road',
  'roast', 'robe', 'robot', 'rock', 'rodeo', 'role', 'roll', 'roof', 'room', 'roost', 'root', 'rope',
  'rosy', 'rotor', 'route', 'rove', 'ruby', 'rugby', 'rule', 'rune', 'rural', 'rust', 'rusty', 'saffron',
  'saga', 'sage', 'sail', 'saint', 'sale', 'sally', 'salsa', 'salt', 'salty', 'same', 'sand', 'sane',
  'sash', 'sauce', 'sauna', 'saute', 'savor', 'savory', 'scale', 'scan', 'scene', 'scent', 'scone', 'scope',
  'score', 'scuba', 'seabird', 'seal', 'sear', 'seat', 'seek', 'seem', 'self', 'sell', 'send', 'sepia',
  'serve', 'seven', 'shade', 'shake', 'shale', 'shall', 'shard', 'share', 'shave', 'shawl', 'shear', 'sheen',
  'sheep', 'sheet', 'shelf', 'shift', 'shine', 'shire', 'shirt', 'shoal', 'shop', 'shore', 'shout', 'show',
  'showy', 'shrug', 'shut', 'sight', 'sigma', 'silk', 'silky', 'sill', 'since', 'sing', 'site', 'sixth',
  'size', 'skate', 'skill', 'skirt', 'slab', 'sleep', 'slice', 'slide', 'sling', 'slope', 'smart', 'smell',
  'smile', 'smirk', 'smoke', 'smoky', 'snack', 'snake', 'snow', 'snug', 'soar', 'sofa', 'soft', 'soil',
  'sold', 'solid', 'sonar', 'song', 'sonic', 'soul', 'sound', 'south', 'space', 'spade', 'spark', 'speak',
  'speed', 'spell', 'spice', 'spicy', 'spill', 'spire', 'split', 'spool', 'spoon', 'sport', 'spout', 'spree',
  'sprig', 'squad', 'stack', 'staff', 'stain', 'stair', 'stale', 'stalk', 'stall', 'stand', 'stare', 'state',
  'steak', 'steal', 'steel', 'steep', 'stem', 'step', 'still', 'stock', 'stomp', 'stood', 'stool', 'storm',
  'story', 'stove', 'strap', 'straw', 'stump', 'style', 'suite', 'sunny', 'surge', 'sushi', 'swarm', 'sweet',
  'swift', 'swing', 'swirl', 'syrup', 'tabby', 'table', 'taco', 'tale', 'tally', 'talon', 'tank', 'taper',
  'taste', 'teach', 'team', 'teddy', 'teeth', 'tempo', 'tenor', 'terra', 'thank', 'their', 'there', 'these',
  'theta', 'thing', 'think', 'thorn', 'those', 'throw', 'thumb', 'thyme', 'tidal', 'tiger', 'tiled', 'tilt',
  'titan', 'title', 'toast', 'token', 'tonal', 'tooth', 'topaz', 'topic', 'total', 'totem', 'towel', 'tower',
  'track', 'tract', 'trail', 'train', 'treat', 'trial', 'tribe', 'troop', 'trout', 'truck', 'trunk', 'trust',
  'tulip', 'tunic', 'turn', 'tutor', 'tweet', 'ultra', 'uncle', 'unify', 'union', 'unity', 'until', 'upper',
  'usage', 'usher', 'usual', 'valid', 'value', 'valve', 'vapor', 'vegan', 'veil', 'venue', 'verse', 'video',
  'vigor', 'villa', 'viola', 'visit', 'vista', 'vital', 'vivid', 'voice', 'voter', 'wagon', 'waltz', 'warm',
  'wash', 'watch', 'weave', 'wedge', 'weld', 'well', 'whale', 'wharf', 'wheat', 'where', 'which', 'whirl',
  'whisk', 'whole', 'whose', 'widen', 'width', 'wild', 'wind', 'windy', 'wing', 'wink', 'winner', 'wire',
  'wise', 'wolf', 'woman', 'wood', 'woody', 'wool', 'work', 'world', 'would', 'woven', 'wrist', 'yacht',
  'yard', 'yeah', 'year', 'yield', 'yoga', 'yoke', 'youth', 'zebra', 'zest', 'zesty', 'zone', 'zoom',
];

export const WORDLIST_SIZE = 1296; // 6^4 (4 physical 6-sided dice)
export const DICE_COUNT_PER_WORD = 4;
export const EFF_LONG_WORDLIST_SIZE = 7776; // 6^5 (5 physical 6-sided dice)

export const BITS_PER_WORD = Math.log2(WORDLIST_SIZE); // 10.339850002884624
export const EFF_LONG_BITS_PER_WORD = Math.log2(EFF_LONG_WORDLIST_SIZE); // 12.92481250360578

export const DIGIT_POOL = '0123456789';
export const SPECIAL_SYMBOLS = '!@#$%^&*?-+=_~.:';
export const DIGIT_ENTROPY_BITS = Math.log2(DIGIT_POOL.length); // 3.321928...
export const SYMBOL_ENTROPY_BITS = Math.log2(SPECIAL_SYMBOLS.length); // 4.0

export const DEFAULT_WORD_COUNT = 6;
export const MIN_WORD_COUNT = 3;
export const MAX_WORD_COUNT = 12;

export const DEFAULT_BATCH_COUNT = 4;
export const MIN_BATCH_COUNT = 1;
export const MAX_BATCH_COUNT = 10;

export const DEFAULT_SEPARATOR: SeparatorOption = '-';
export const DEFAULT_CAPITALIZATION: CapitalizationMode = 'lower';

export const SEPARATOR_OPTIONS: readonly SeparatorOption[] = ['-', ' ', '_', '.', '/', ''];
export const CAPITALIZATION_OPTIONS: readonly CapitalizationMode[] = [
  'lower',
  'title',
  'upper',
  'random-upper',
];

export const SAMPLE_MANUAL_ROLLS = '1111 2345 3612 4521 5163 6666';

const UINT32_RANGE = 0x1_0000_0000; // 2^32 = 4294967296
const MAX_REJECTION_ROUNDS = 1000;
const DICE_ROLL_PATTERN = /^[1-6]{4}$/;
const LOG10_2 = Math.log10(2);
const SECONDS_PER_YEAR = 365.25 * 24 * 60 * 60;
const LOG10_SECONDS_PER_YEAR = Math.log10(SECONDS_PER_YEAR);

const VALID_SEPARATORS: ReadonlySet<string> = new Set<string>(SEPARATOR_OPTIONS);
const VALID_CAPITALIZATIONS: ReadonlySet<string> = new Set<string>(CAPITALIZATION_OPTIONS);

const ATTACK_SCENARIOS: readonly { id: ScenarioId; guessesPerSecond: number; log10Rate: number }[] = [
  { id: 'online-throttled', guessesPerSecond: 1e3, log10Rate: 3 },
  { id: 'slow-kdf-gpu', guessesPerSecond: 1e6, log10Rate: 6 },
  { id: 'fast-gpu-farm', guessesPerSecond: 1e9, log10Rate: 9 },
  { id: 'nation-state', guessesPerSecond: 1e12, log10Rate: 12 },
];

export function getDefaultCryptoUint32Array(length: number): Uint32Array {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || typeof cryptoObj.getRandomValues !== 'function') {
    throw new Error('rng-unavailable');
  }
  const out = new Uint32Array(length);
  // Web Crypto limits getRandomValues to 65,536 bytes (16,384 uint32 values) per call.
  const maxChunk = 16384;
  for (let offset = 0; offset < length; offset += maxChunk) {
    const slice = out.subarray(offset, Math.min(offset + maxChunk, length));
    cryptoObj.getRandomValues(slice);
  }
  return out;
}

/**
 * Draw a single unbiased integer uniformly in [0, max) using rejection sampling
 * over the full 32-bit unsigned integer space [0, 2^32).
 */
export function createUint32Sampler(getUint32s: GetUint32ArrayFn = getDefaultCryptoUint32Array) {
  let buffer: Uint32Array = new Uint32Array(0);
  let cursor = 0;
  let rejectedSamples = 0;
  let totalSamplesDrawn = 0;

  function nextUint32(): { ok: true; value: number } | GenerateFailure {
    if (cursor >= buffer.length) {
      let drawn: Uint32Array;
      try {
        drawn = getUint32s(64);
      } catch (err) {
        if (err instanceof Error && err.message === 'rng-unavailable') {
          return { ok: false, error: 'rng-unavailable' };
        }
        return { ok: false, error: 'rng-failed' };
      }
      if (!(drawn instanceof Uint32Array) || drawn.length === 0) {
        return { ok: false, error: 'rng-failed' };
      }
      buffer = drawn;
      cursor = 0;
    }
    const val = buffer[cursor]! >>> 0;
    cursor += 1;
    totalSamplesDrawn += 1;
    return { ok: true, value: val };
  }

  function nextInt(max: number): { ok: true; value: number } | GenerateFailure {
    if (!Number.isInteger(max) || max < 1 || max > UINT32_RANGE) {
      return { ok: false, error: 'rng-failed' };
    }
    if (max === 1) {
      return { ok: true, value: 0 };
    }
    // Largest multiple of `max` <= 2^32 so every index [0, max) has equal probability.
    const limit = UINT32_RANGE - (UINT32_RANGE % max);
    for (let round = 0; round < MAX_REJECTION_ROUNDS; round++) {
      const sample = nextUint32();
      if (!sample.ok) return sample;
      if (sample.value < limit) {
        return { ok: true, value: sample.value % max };
      }
      rejectedSamples += 1;
    }
    return { ok: false, error: 'rng-failed' };
  }

  return {
    nextInt,
    getStats: () => ({ rejectedSamples, totalSamplesDrawn }),
  };
}

/**
 * Converts a wordlist index (0–1295) into its exact 4-digit physical dice roll code ('1111'–'6666').
 */
export function indexToDiceRoll(index: number): string {
  if (!Number.isInteger(index) || index < 0 || index >= WORDLIST_SIZE) {
    return '';
  }
  let rem = index;
  const digits = [0, 0, 0, 0];
  for (let pos = 3; pos >= 0; pos--) {
    digits[pos] = (rem % 6) + 1;
    rem = Math.floor(rem / 6);
  }
  return digits.join('');
}

/**
 * Converts a 4-digit physical dice roll code ('1111'–'6666') into its wordlist index (0–1295).
 */
export function diceRollToIndex(code: string): number {
  const trimmed = code.trim();
  if (!DICE_ROLL_PATTERN.test(trimmed)) {
    return -1;
  }
  let index = 0;
  for (let i = 0; i < 4; i++) {
    const die = trimmed.charCodeAt(i) - 49; // '1' -> 0 .. '6' -> 5
    index = index * 6 + die;
  }
  return index >= 0 && index < WORDLIST_SIZE ? index : -1;
}

export function lookupDiceRoll(
  code: string,
): { ok: true; rollCode: string; index: number; word: string } | { ok: false; error: 'invalid-dice-roll' } {
  const trimmed = code.trim();
  const index = diceRollToIndex(trimmed);
  if (index < 0) {
    return { ok: false, error: 'invalid-dice-roll' };
  }
  const word = WORDLIST_1296[index];
  if (!word) {
    return { ok: false, error: 'invalid-dice-roll' };
  }
  return { ok: true, rollCode: trimmed, index, word };
}

export function formatWord(
  rawWord: string,
  capitalization: CapitalizationMode,
  isRandomUpper: boolean = false,
): string {
  if (capitalization === 'upper') {
    return rawWord.toUpperCase();
  }
  if (capitalization === 'title') {
    return rawWord.length > 0 ? rawWord[0]!.toUpperCase() + rawWord.slice(1) : '';
  }
  if (capitalization === 'random-upper') {
    return isRandomUpper ? rawWord.toUpperCase() : rawWord;
  }
  return rawWord.toLowerCase();
}

export function getStrengthTier(entropyBits: number): StrengthTier {
  if (entropyBits < 40) return 'very-weak';
  if (entropyBits < 55) return 'weak';
  if (entropyBits < 70) return 'fair';
  if (entropyBits < 85) return 'strong';
  return 'very-strong';
}

export function calculateEntropy(
  wordCount: number,
  capitalization: CapitalizationMode = DEFAULT_CAPITALIZATION,
  includeDigit: boolean = false,
  includeSymbol: boolean = false,
): EntropyBreakdown {
  const safeWords = Math.max(0, Math.floor(wordCount));
  const wordBits = safeWords * BITS_PER_WORD;
  const randomUpperBits =
    capitalization === 'random-upper' && safeWords > 1 ? Math.log2(safeWords) : 0;
  const digitBits = includeDigit ? DIGIT_ENTROPY_BITS : 0;
  const symbolBits = includeSymbol ? SYMBOL_ENTROPY_BITS : 0;
  const totalBits = wordBits + randomUpperBits + digitBits + symbolBits;

  const log10Keyspace = totalBits * LOG10_2;

  let keyspaceBigInt = 1n;
  if (safeWords > 0) {
    keyspaceBigInt *= BigInt(WORDLIST_SIZE) ** BigInt(safeWords);
  }
  if (capitalization === 'random-upper' && safeWords > 1) {
    keyspaceBigInt *= BigInt(safeWords);
  }
  if (includeDigit) {
    keyspaceBigInt *= BigInt(DIGIT_POOL.length);
  }
  if (includeSymbol) {
    keyspaceBigInt *= BigInt(SPECIAL_SYMBOLS.length);
  }

  const keyspacePow10Label = safeWords > 0 ? `10^${log10Keyspace.toFixed(1)}` : '10^0.0';
  const effLongWordsEquivalent = totalBits > 0 ? totalBits / EFF_LONG_BITS_PER_WORD : 0;
  const effLongWordsCeil = totalBits > 0 ? Math.ceil(effLongWordsEquivalent) : 0;
  const effLongBitsAtSameWordCount = safeWords * EFF_LONG_BITS_PER_WORD;

  return {
    wordlistSize: WORDLIST_SIZE,
    wordCount: safeWords,
    wordBits,
    randomUpperBits,
    digitBits,
    symbolBits,
    totalBits,
    log10Keyspace,
    keyspaceBigInt,
    keyspacePow10Label,
    strengthTier: getStrengthTier(totalBits),
    effLongWordsEquivalent,
    effLongWordsCeil,
    effLongBitsAtSameWordCount,
  };
}

/**
 * Computes average time-to-crack (keyspace / 2 / rate) in log10(seconds)
 * so huge word counts never overflow IEEE-754 doubles.
 */
export function buildCrackTimeScenarios(log10Keyspace: number): CrackTimeScenario[] {
  return ATTACK_SCENARIOS.map((s) => ({
    id: s.id,
    guessesPerSecond: s.guessesPerSecond,
    log10Rate: s.log10Rate,
    log10Seconds: log10Keyspace - LOG10_2 - s.log10Rate,
  }));
}

function replaceNum(template: string, n: string): string {
  return template.replace('{n}', n);
}

export function formatDurationFromLog10(
  log10Seconds: number,
  labels: DurationLabels,
  formatNum: (value: number, maxDigits?: number) => string,
): string {
  if (!Number.isFinite(log10Seconds) || log10Seconds < 0) {
    return labels.instant;
  }
  if (log10Seconds < Math.log10(60)) {
    return replaceNum(labels.seconds, formatNum(Math.pow(10, log10Seconds), 1));
  }
  if (log10Seconds < Math.log10(3600)) {
    return replaceNum(labels.minutes, formatNum(Math.pow(10, log10Seconds) / 60, 1));
  }
  if (log10Seconds < Math.log10(86400)) {
    return replaceNum(labels.hours, formatNum(Math.pow(10, log10Seconds) / 3600, 1));
  }
  if (log10Seconds < LOG10_SECONDS_PER_YEAR) {
    return replaceNum(labels.days, formatNum(Math.pow(10, log10Seconds) / 86400, 1));
  }

  const log10Years = log10Seconds - LOG10_SECONDS_PER_YEAR;
  if (log10Years < 3) {
    return replaceNum(labels.years, formatNum(Math.pow(10, log10Years), 1));
  }
  if (log10Years < 6) {
    return replaceNum(labels.thousandYears, formatNum(Math.pow(10, log10Years - 3), 1));
  }
  if (log10Years < 9) {
    return replaceNum(labels.millionYears, formatNum(Math.pow(10, log10Years - 6), 1));
  }
  if (log10Years < 12) {
    return replaceNum(labels.billionYears, formatNum(Math.pow(10, log10Years - 9), 1));
  }
  if (log10Years < 15) {
    return replaceNum(labels.trillionYears, formatNum(Math.pow(10, log10Years - 12), 1));
  }
  return replaceNum(labels.powYears, formatNum(Math.floor(log10Years), 0));
}

export function generatePassphrases(
  options: GenerateOptions = {},
  getUint32s: GetUint32ArrayFn = getDefaultCryptoUint32Array,
): GenerateResult {
  const wordCount = options.wordCount ?? DEFAULT_WORD_COUNT;
  const batchCount = options.batchCount ?? DEFAULT_BATCH_COUNT;
  const separator: SeparatorOption = options.separator ?? DEFAULT_SEPARATOR;
  const capitalization: CapitalizationMode = options.capitalization ?? DEFAULT_CAPITALIZATION;
  const includeDigit = options.includeDigit ?? false;
  const includeSymbol = options.includeSymbol ?? false;

  if (!Number.isInteger(wordCount) || wordCount < MIN_WORD_COUNT || wordCount > MAX_WORD_COUNT) {
    return { ok: false, error: 'invalid-word-count' };
  }
  if (
    !Number.isInteger(batchCount) ||
    batchCount < MIN_BATCH_COUNT ||
    batchCount > MAX_BATCH_COUNT
  ) {
    return { ok: false, error: 'invalid-batch-count' };
  }
  if (!VALID_SEPARATORS.has(separator)) {
    return { ok: false, error: 'invalid-separator' };
  }
  if (!VALID_CAPITALIZATIONS.has(capitalization)) {
    return { ok: false, error: 'invalid-capitalization' };
  }

  const sampler = createUint32Sampler(getUint32s);
  const passphrases: GeneratedPassphrase[] = [];
  let minLength = Number.POSITIVE_INFINITY;
  let maxLength = 0;

  for (let b = 0; b < batchCount; b++) {
    let randomUpperIndex = -1;
    if (capitalization === 'random-upper') {
      const idxRes = sampler.nextInt(wordCount);
      if (!idxRes.ok) return idxRes;
      randomUpperIndex = idxRes.value;
    }

    const words: GeneratedWordEntry[] = [];
    for (let w = 0; w < wordCount; w++) {
      const wordRes = sampler.nextInt(WORDLIST_SIZE);
      if (!wordRes.ok) return wordRes;
      const index = wordRes.value;
      const rawWord = WORDLIST_1296[index]!;
      const isRandomUpper = w === randomUpperIndex;
      words.push({
        index,
        rollCode: indexToDiceRoll(index),
        rawWord,
        formattedWord: formatWord(rawWord, capitalization, isRandomUpper),
        isRandomUpper,
      });
    }

    let appendedDigit = '';
    if (includeDigit) {
      const digitRes = sampler.nextInt(DIGIT_POOL.length);
      if (!digitRes.ok) return digitRes;
      appendedDigit = DIGIT_POOL[digitRes.value]!;
    }

    let appendedSymbol = '';
    if (includeSymbol) {
      const symRes = sampler.nextInt(SPECIAL_SYMBOLS.length);
      if (!symRes.ok) return symRes;
      appendedSymbol = SPECIAL_SYMBOLS[symRes.value]!;
    }

    const basePhrase = words.map((entry) => entry.formattedWord).join(separator);
    const suffix = appendedDigit + appendedSymbol;
    const passphrase = basePhrase + suffix;
    const charLength = passphrase.length;

    if (charLength < minLength) minLength = charLength;
    if (charLength > maxLength) maxLength = charLength;

    passphrases.push({
      passphrase,
      words,
      appendedDigit,
      appendedSymbol,
      charLength,
    });
  }

  const entropy = calculateEntropy(wordCount, capitalization, includeDigit, includeSymbol);
  const scenarios = buildCrackTimeScenarios(entropy.log10Keyspace);
  const stats = sampler.getStats();

  return {
    ok: true,
    passphrases,
    entropy,
    scenarios,
    rejectedSamples: stats.rejectedSamples,
    totalSamplesDrawn: stats.totalSamplesDrawn,
    minLength: Number.isFinite(minLength) ? minLength : 0,
    maxLength,
  };
}

export function parseManualDiceInput(
  rawInput: string,
  separator: SeparatorOption = DEFAULT_SEPARATOR,
  capitalization: CapitalizationMode = DEFAULT_CAPITALIZATION,
): ManualLookupResult {
  if (!VALID_SEPARATORS.has(separator)) {
    return { ok: false, error: 'invalid-separator' };
  }
  if (!VALID_CAPITALIZATIONS.has(capitalization)) {
    return { ok: false, error: 'invalid-capitalization' };
  }

  const tokens = rawInput
    .split(/[\s,;|]+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);

  const entries: ManualRollEntry[] = [];
  const invalidTokens: string[] = [];
  const validWords: string[] = [];

  for (const token of tokens) {
    const lookup = lookupDiceRoll(token);
    if (!lookup.ok) {
      entries.push({
        token,
        valid: false,
        rollCode: null,
        index: null,
        rawWord: null,
        formattedWord: null,
      });
      invalidTokens.push(token);
    } else {
      const formattedWord = formatWord(
        lookup.word,
        capitalization === 'random-upper' ? 'lower' : capitalization,
        false,
      );
      entries.push({
        token,
        valid: true,
        rollCode: lookup.rollCode,
        index: lookup.index,
        rawWord: lookup.word,
        formattedWord,
      });
      validWords.push(formattedWord);
    }
  }

  const passphrase = validWords.join(separator);
  // Manual physical lookup does not randomly choose an uppercased word
  const effectiveCap: CapitalizationMode =
    capitalization === 'random-upper' ? 'lower' : capitalization;
  const entropy = calculateEntropy(validWords.length, effectiveCap, false, false);
  const scenarios = buildCrackTimeScenarios(entropy.log10Keyspace);

  return {
    ok: true,
    entries,
    validCount: validWords.length,
    invalidTokens,
    passphrase,
    charLength: passphrase.length,
    entropy,
    scenarios,
  };
}
