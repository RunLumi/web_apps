export type EmojiCategory =
  | 'Faces'
  | 'Hands'
  | 'Dev & UI'
  | 'Objects'
  | 'Nature'
  | 'Food'
  | 'Travel'
  | 'Symbols';

export const EMOJI_CATEGORIES: readonly EmojiCategory[] = [
  'Faces',
  'Hands',
  'Dev & UI',
  'Objects',
  'Nature',
  'Food',
  'Travel',
  'Symbols',
] as const;

export interface EmojiEntry {
  readonly glyph: string;
  readonly shortcode: string;
  readonly name: string;
  readonly category: EmojiCategory;
  readonly keywords: readonly string[];
}

export type CodepointRole =
  | 'base'
  | 'zwj'
  | 'vs16'
  | 'vs15'
  | 'skin-tone'
  | 'regional-indicator'
  | 'keycap'
  | 'tag';

export interface CodepointDetail {
  readonly codepoint: number;
  readonly hex: string;
  readonly label: string;
  readonly char: string;
  readonly role: CodepointRole;
  readonly utf8Bytes: readonly number[];
  readonly utf8Hex: string;
  readonly utf16Units: readonly number[];
  readonly utf16Hex: string;
}

export interface EmojiInspection {
  readonly glyph: string;
  readonly matchedEntry: EmojiEntry | null;
  readonly codepoints: readonly CodepointDetail[];
  readonly codepointCount: number;
  readonly codepointLabels: string;
  readonly codepointHexList: string;
  readonly utf8Bytes: readonly number[];
  readonly utf8Hex: string;
  readonly byteCount: number;
  readonly utf16Units: readonly number[];
  readonly utf16Hex: string;
  readonly utf16UnitCount: number;
  readonly jsEscape: string;
  readonly jsUtf16Escape: string;
  readonly cssEscape: string;
  readonly htmlHex: string;
  readonly htmlDec: string;
  readonly pythonEscape: string;
  readonly urlEncoded: string;
  readonly twemojiId: string;
  readonly hasZwj: boolean;
  readonly hasVs16: boolean;
  readonly hasVs15: boolean;
  readonly hasSkinTone: boolean;
  readonly hasKeycap: boolean;
  readonly isFlagSequence: boolean;
  readonly isMultiCodepoint: boolean;
}

export type ParseInspectError = 'errEmpty' | 'errInvalidCodepoint' | 'errTooLong';

export interface ParsedInspectInput {
  readonly glyph: string;
  readonly source: 'glyph' | 'codepoint' | 'empty' | 'invalid';
  readonly error: ParseInspectError | null;
}

export const MAX_INSPECT_CODEPOINTS = 32;
export const MAX_INSPECT_INPUT_LENGTH = 256;
export const DEFAULT_EMOJI_GLYPH = '🚀';

/**
 * Curated database of 250+ essential developer, UI, status, arrows, smileys,
 * hands, objects, nature, food, travel, flags, and symbols emojis.
 */
export const EMOJI_DATABASE: readonly EmojiEntry[] = [
  // --- Faces (36) ---
  { glyph: '😀', shortcode: ':grinning:', name: 'Grinning Face', category: 'Faces', keywords: ['smile', 'happy', 'cheerful', 'face'] },
  { glyph: '😃', shortcode: ':smiley:', name: 'Grinning Face with Big Eyes', category: 'Faces', keywords: ['happy', 'joy', 'smile', 'haha'] },
  { glyph: '😄', shortcode: ':smile:', name: 'Grinning Face with Smiling Eyes', category: 'Faces', keywords: ['happy', 'joy', 'laugh', 'pleased'] },
  { glyph: '😁', shortcode: ':grin:', name: 'Beaming Face with Smiling Eyes', category: 'Faces', keywords: ['happy', 'teeth', 'smile', 'kawaii'] },
  { glyph: '😆', shortcode: ':laughing:', name: 'Grinning Squinting Face', category: 'Faces', keywords: ['haha', 'lol', 'satisfied', 'happy'] },
  { glyph: '😅', shortcode: ':sweat_smile:', name: 'Grinning Face with Sweat', category: 'Faces', keywords: ['relief', 'phew', 'hot', 'close'] },
  { glyph: '🤣', shortcode: ':rofl:', name: 'Rolling on the Floor Laughing', category: 'Faces', keywords: ['lol', 'lmao', 'hilarious', 'laugh'] },
  { glyph: '😂', shortcode: ':joy:', name: 'Face with Tears of Joy', category: 'Faces', keywords: ['laugh', 'crying', 'happy', 'lol'] },
  { glyph: '🙂', shortcode: ':slightly_smiling_face:', name: 'Slightly Smiling Face', category: 'Faces', keywords: ['smile', 'ok', 'fine', 'polite'] },
  { glyph: '🙃', shortcode: ':upside_down_face:', name: 'Upside-Down Face', category: 'Faces', keywords: ['silly', 'sarcasm', 'irony', 'flip'] },
  { glyph: '😉', shortcode: ':wink:', name: 'Winking Face', category: 'Faces', keywords: ['flirt', 'joke', 'playful', 'hint'] },
  { glyph: '😊', shortcode: ':blush:', name: 'Smiling Face with Smiling Eyes', category: 'Faces', keywords: ['happy', 'warm', 'shy', 'proud'] },
  { glyph: '😇', shortcode: ':innocent:', name: 'Smiling Face with Halo', category: 'Faces', keywords: ['angel', 'good', 'clean', 'pure'] },
  { glyph: '🥰', shortcode: ':smiling_face_with_three_hearts:', name: 'Smiling Face with Hearts', category: 'Faces', keywords: ['love', 'adore', 'crush', 'warm'] },
  { glyph: '😍', shortcode: ':heart_eyes:', name: 'Smiling Face with Heart-Eyes', category: 'Faces', keywords: ['love', 'crush', 'amazing', 'like'] },
  { glyph: '🤩', shortcode: ':star_struck:', name: 'Star-Struck', category: 'Faces', keywords: ['wow', 'excited', 'eyes', 'star'] },
  { glyph: '😘', shortcode: ':kissing_heart:', name: 'Face Blowing a Kiss', category: 'Faces', keywords: ['love', 'kiss', 'thanks', 'muah'] },
  { glyph: '😋', shortcode: ':yum:', name: 'Face Savoring Food', category: 'Faces', keywords: ['delicious', 'tongue', 'tasty', 'smile'] },
  { glyph: '😜', shortcode: ':stuck_out_tongue_winking_eye:', name: 'Winking Face with Tongue', category: 'Faces', keywords: ['jk', 'joke', 'silly', 'prank'] },
  { glyph: '🤔', shortcode: ':thinking:', name: 'Thinking Face', category: 'Faces', keywords: ['hmm', 'consider', 'wonder', 'question'] },
  { glyph: '🫡', shortcode: ':saluting_face:', name: 'Saluting Face', category: 'Faces', keywords: ['respect', 'yes', 'sir', 'aye'] },
  { glyph: '🤫', shortcode: ':shushing_face:', name: 'Shushing Face', category: 'Faces', keywords: ['quiet', 'secret', 'hush', 'shh'] },
  { glyph: '🤨', shortcode: ':raised_eyebrow:', name: 'Face with Raised Eyebrow', category: 'Faces', keywords: ['skeptical', 'doubt', 'sus', 'hmm'] },
  { glyph: '😐', shortcode: ':neutral_face:', name: 'Neutral Face', category: 'Faces', keywords: ['meh', 'blank', 'poker', 'ok'] },
  { glyph: '😑', shortcode: ':expressionless:', name: 'Expressionless Face', category: 'Faces', keywords: ['blank', 'deadpan', 'sigh', 'bruh'] },
  { glyph: '🙄', shortcode: ':roll_eyes:', name: 'Face with Rolling Eyes', category: 'Faces', keywords: ['annoyed', 'whatever', 'ugh', 'sigh'] },
  { glyph: '😬', shortcode: ':grimacing:', name: 'Grimacing Face', category: 'Faces', keywords: ['awkward', 'oops', 'yikes', 'nervous'] },
  { glyph: '😌', shortcode: ':relieved:', name: 'Relieved Face', category: 'Faces', keywords: ['calm', 'relaxed', 'peace', 'whew'] },
  { glyph: '😴', shortcode: ':sleeping:', name: 'Sleeping Face', category: 'Faces', keywords: ['zzz', 'sleep', 'tired', 'nap'] },
  { glyph: '🥳', shortcode: ':partying_face:', name: 'Partying Face', category: 'Faces', keywords: ['celebrate', 'party', 'congrats', 'release'] },
  { glyph: '😎', shortcode: ':sunglasses:', name: 'Smiling Face with Sunglasses', category: 'Faces', keywords: ['cool', 'chill', 'deal', 'awesome'] },
  { glyph: '🤓', shortcode: ':nerd_face:', name: 'Nerd Face', category: 'Faces', keywords: ['geek', 'glasses', 'smart', 'dev'] },
  { glyph: '🧐', shortcode: ':monocle_face:', name: 'Face with Monocle', category: 'Faces', keywords: ['inspect', 'review', 'audit', 'debug'] },
  { glyph: '😕', shortcode: ':confused:', name: 'Confused Face', category: 'Faces', keywords: ['puzzled', 'unsure', 'huh', 'lost'] },
  { glyph: '😮', shortcode: ':open_mouth:', name: 'Face with Open Mouth', category: 'Faces', keywords: ['wow', 'surprise', 'omg', 'whoa'] },
  { glyph: '🤯', shortcode: ':exploding_head:', name: 'Exploding Head', category: 'Faces', keywords: ['mindblown', 'shock', 'wow', 'boom'] },
  { glyph: '😢', shortcode: ':cry:', name: 'Crying Face', category: 'Faces', keywords: ['sad', 'tear', 'sorry', 'unhappy'] },
  { glyph: '😭', shortcode: ':sob:', name: 'Loudly Crying Face', category: 'Faces', keywords: ['sad', 'cry', 'broken', 'tears'] },
  { glyph: '😤', shortcode: ':triumph:', name: 'Face with Steam From Nose', category: 'Faces', keywords: ['frustrated', 'determined', 'hmph', 'mad'] },
  { glyph: '😡', shortcode: ':rage:', name: 'Enraged Face', category: 'Faces', keywords: ['angry', 'mad', 'pout', 'furious'] },
  { glyph: '🫠', shortcode: ':melting_face:', name: 'Melting Face', category: 'Faces', keywords: ['melt', 'awkward', 'hot', 'overwhelmed'] },
  { glyph: '🤖', shortcode: ':robot:', name: 'Robot', category: 'Faces', keywords: ['bot', 'ai', 'automation', 'ci'] },
  { glyph: '👻', shortcode: ':ghost:', name: 'Ghost', category: 'Faces', keywords: ['spooky', 'halloween', 'boo', 'hidden'] },
  { glyph: '💀', shortcode: ':skull:', name: 'Skull', category: 'Faces', keywords: ['dead', 'danger', 'rip', 'lol'] },

  // --- Hands (28) ---
  { glyph: '👋', shortcode: ':wave:', name: 'Waving Hand', category: 'Hands', keywords: ['hello', 'hi', 'bye', 'welcome'] },
  { glyph: '👋🏻', shortcode: ':wave_light:', name: 'Waving Hand: Light Skin Tone', category: 'Hands', keywords: ['hello', 'hi', 'skin tone', 'light'] },
  { glyph: '🤚', shortcode: ':raised_back_of_hand:', name: 'Raised Back of Hand', category: 'Hands', keywords: ['hand', 'stop', 'wait'] },
  { glyph: '✋', shortcode: ':hand:', name: 'Raised Hand', category: 'Hands', keywords: ['stop', 'highfive', 'halt', 'pause'] },
  { glyph: '🖖', shortcode: ':vulcan_salute:', name: 'Vulcan Salute', category: 'Hands', keywords: ['spock', 'trek', 'prosper', 'greeting'] },
  { glyph: '👌', shortcode: ':ok_hand:', name: 'OK Hand', category: 'Hands', keywords: ['perfect', 'nice', 'good', 'okay'] },
  { glyph: '🤌', shortcode: ':pinched_fingers:', name: 'Pinched Fingers', category: 'Hands', keywords: ['chef', 'kiss', 'italian', 'precise'] },
  { glyph: '🤏', shortcode: ':pinching_hand:', name: 'Pinching Hand', category: 'Hands', keywords: ['small', 'tiny', 'little', 'bit'] },
  { glyph: '✌️', shortcode: ':v:', name: 'Victory Hand', category: 'Hands', keywords: ['peace', 'two', 'win', 'vs16'] },
  { glyph: '🤞', shortcode: ':crossed_fingers:', name: 'Crossed Fingers', category: 'Hands', keywords: ['luck', 'hope', 'wish', 'please'] },
  { glyph: '🫰', shortcode: ':hand_with_index_finger_and_thumb_crossed:', name: 'Hand with Index Finger and Thumb Crossed', category: 'Hands', keywords: ['heart', 'money', 'snap', 'love'] },
  { glyph: '🤟', shortcode: ':love_you_gesture:', name: 'Love-You Gesture', category: 'Hands', keywords: ['ily', 'sign', 'love', 'rock'] },
  { glyph: '🤘', shortcode: ':metal:', name: 'Sign of the Horns', category: 'Hands', keywords: ['rock', 'metal', 'awesome', 'music'] },
  { glyph: '🤙', shortcode: ':call_me_hand:', name: 'Call Me Hand', category: 'Hands', keywords: ['shaka', 'phone', 'chill', 'hang loose'] },
  { glyph: '👈', shortcode: ':point_left:', name: 'Backhand Index Pointing Left', category: 'Hands', keywords: ['left', 'previous', 'back', 'arrow'] },
  { glyph: '👉', shortcode: ':point_right:', name: 'Backhand Index Pointing Right', category: 'Hands', keywords: ['right', 'next', 'forward', 'this'] },
  { glyph: '👆', shortcode: ':point_up_2:', name: 'Backhand Index Pointing Up', category: 'Hands', keywords: ['up', 'above', 'top', 'see'] },
  { glyph: '👇', shortcode: ':point_down:', name: 'Backhand Index Pointing Down', category: 'Hands', keywords: ['down', 'below', 'link', 'details'] },
  { glyph: '☝️', shortcode: ':point_up:', name: 'Index Pointing Up', category: 'Hands', keywords: ['one', 'note', 'tip', 'idea'] },
  { glyph: '👍', shortcode: ':+1:', name: 'Thumbs Up', category: 'Hands', keywords: ['thumbsup', 'approve', 'lgtm', 'yes', 'like'] },
  { glyph: '👍🏽', shortcode: ':+1_medium:', name: 'Thumbs Up: Medium Skin Tone', category: 'Hands', keywords: ['approve', 'skin tone', 'medium', 'lgtm'] },
  { glyph: '👎', shortcode: ':-1:', name: 'Thumbs Down', category: 'Hands', keywords: ['thumbsdown', 'reject', 'no', 'dislike'] },
  { glyph: '✊', shortcode: ':fist:', name: 'Raised Fist', category: 'Hands', keywords: ['power', 'solidarity', 'punch', 'bump'] },
  { glyph: '👊', shortcode: ':facepunch:', name: 'Oncoming Fist', category: 'Hands', keywords: ['fistbump', 'brofist', 'boom', 'hit'] },
  { glyph: '👏', shortcode: ':clap:', name: 'Clapping Hands', category: 'Hands', keywords: ['applause', 'bravo', 'congrats', 'kudos'] },
  { glyph: '🙌', shortcode: ':raised_hands:', name: 'Raising Hands', category: 'Hands', keywords: ['celebrate', 'hooray', 'praise', 'win'] },
  { glyph: '🤝', shortcode: ':handshake:', name: 'Handshake', category: 'Hands', keywords: ['deal', 'agree', 'partner', 'collab'] },
  { glyph: '🙏', shortcode: ':pray:', name: 'Folded Hands', category: 'Hands', keywords: ['thanks', 'please', 'hope', 'grateful'] },
  { glyph: '💪', shortcode: ':muscle:', name: 'Flexed Biceps', category: 'Hands', keywords: ['strong', 'power', 'gym', 'solid'] },

  // --- Dev & UI (44) ---
  { glyph: '🚀', shortcode: ':rocket:', name: 'Rocket', category: 'Dev & UI', keywords: ['launch', 'ship', 'deploy', 'release', 'fast'] },
  { glyph: '✨', shortcode: ':sparkles:', name: 'Sparkles', category: 'Dev & UI', keywords: ['feat', 'feature', 'new', 'magic', 'clean', 'ai'] },
  { glyph: '🐛', shortcode: ':bug:', name: 'Bug', category: 'Dev & UI', keywords: ['fix', 'issue', 'defect', 'error', 'debug'] },
  { glyph: '🚑', shortcode: ':ambulance:', name: 'Ambulance', category: 'Dev & UI', keywords: ['hotfix', 'critical', 'urgent', 'patch'] },
  { glyph: '🔥', shortcode: ':fire:', name: 'Fire', category: 'Dev & UI', keywords: ['remove', 'delete', 'hot', 'lit', 'trending'] },
  { glyph: '♻️', shortcode: ':recycle:', name: 'Recycling Symbol', category: 'Dev & UI', keywords: ['refactor', 'cleanup', 'reuse', 'loop'] },
  { glyph: '⚡️', shortcode: ':zap:', name: 'High Voltage', category: 'Dev & UI', keywords: ['perf', 'performance', 'fast', 'speed', 'bolt'] },
  { glyph: '🎨', shortcode: ':art:', name: 'Artist Palette', category: 'Dev & UI', keywords: ['style', 'ui', 'design', 'css', 'format'] },
  { glyph: '📝', shortcode: ':memo:', name: 'Memo', category: 'Dev & UI', keywords: ['docs', 'documentation', 'note', 'readme', 'write'] },
  { glyph: '✅', shortcode: ':white_check_mark:', name: 'Check Mark Button', category: 'Dev & UI', keywords: ['pass', 'done', 'test', 'ok', 'success', 'green'] },
  { glyph: '✔️', shortcode: ':heavy_check_mark:', name: 'Check Mark', category: 'Dev & UI', keywords: ['check', 'tick', 'verified', 'done'] },
  { glyph: '☑️', shortcode: ':ballot_box_with_check:', name: 'Check Box with Check', category: 'Dev & UI', keywords: ['checkbox', 'todo', 'task', 'selected'] },
  { glyph: '❌', shortcode: ':x:', name: 'Cross Mark', category: 'Dev & UI', keywords: ['fail', 'error', 'close', 'cancel', 'no'] },
  { glyph: '❎', shortcode: ':negative_squared_cross_mark:', name: 'Cross Mark Button', category: 'Dev & UI', keywords: ['close', 'cancel', 'remove', 'no'] },
  { glyph: '⚠️', shortcode: ':warning:', name: 'Warning', category: 'Dev & UI', keywords: ['warn', 'caution', 'alert', 'deprecated'] },
  { glyph: '🚨', shortcode: ':rotating_light:', name: 'Police Car Light', category: 'Dev & UI', keywords: ['alert', 'lint', 'breaking', 'incident', 'siren'] },
  { glyph: '🛑', shortcode: ':stop_sign:', name: 'Stop Sign', category: 'Dev & UI', keywords: ['block', 'halt', 'abort', 'stop'] },
  { glyph: 'ℹ️', shortcode: ':information_source:', name: 'Information', category: 'Dev & UI', keywords: ['info', 'details', 'help', 'notice'] },
  { glyph: '❓', shortcode: ':question:', name: 'Red Question Mark', category: 'Dev & UI', keywords: ['help', 'ask', 'unknown', 'faq'] },
  { glyph: '❗', shortcode: ':exclamation:', name: 'Red Exclamation Mark', category: 'Dev & UI', keywords: ['important', 'urgent', 'alert', 'bang'] },
  { glyph: '💡', shortcode: ':bulb:', name: 'Light Bulb', category: 'Dev & UI', keywords: ['idea', 'tip', 'hint', 'insight'] },
  { glyph: '🔧', shortcode: ':wrench:', name: 'Wrench', category: 'Dev & UI', keywords: ['config', 'settings', 'chore', 'tool', 'fix'] },
  { glyph: '🔨', shortcode: ':hammer:', name: 'Hammer', category: 'Dev & UI', keywords: ['build', 'make', 'script', 'dev'] },
  { glyph: '🛠️', shortcode: ':hammer_and_wrench:', name: 'Hammer and Wrench', category: 'Dev & UI', keywords: ['tools', 'devtools', 'build', 'maintenance'] },
  { glyph: '⚙️', shortcode: ':gear:', name: 'Gear', category: 'Dev & UI', keywords: ['settings', 'config', 'options', 'engine', 'ci'] },
  { glyph: '🔒', shortcode: ':lock:', name: 'Locked', category: 'Dev & UI', keywords: ['security', 'auth', 'private', 'ssl', 'https'] },
  { glyph: '🔓', shortcode: ':unlock:', name: 'Unlocked', category: 'Dev & UI', keywords: ['open', 'public', 'unsecure', 'access'] },
  { glyph: '🔐', shortcode: ':closed_lock_with_key:', name: 'Locked with Key', category: 'Dev & UI', keywords: ['secret', 'env', 'token', 'encrypt', 'oauth'] },
  { glyph: '🔑', shortcode: ':key:', name: 'Key', category: 'Dev & UI', keywords: ['apikey', 'password', 'ssh', 'jwt', 'auth'] },
  { glyph: '🛡️', shortcode: ':shield:', name: 'Shield', category: 'Dev & UI', keywords: ['security', 'protect', 'firewall', 'defense'] },
  { glyph: '📦', shortcode: ':package:', name: 'Package', category: 'Dev & UI', keywords: ['npm', 'bundle', 'dependency', 'build', 'box'] },
  { glyph: '🔖', shortcode: ':bookmark:', name: 'Bookmark', category: 'Dev & UI', keywords: ['tag', 'version', 'release', 'semver'] },
  { glyph: '🏷️', shortcode: ':label:', name: 'Label', category: 'Dev & UI', keywords: ['tag', 'badge', 'category', 'issue'] },
  { glyph: '🚧', shortcode: ':construction:', name: 'Construction', category: 'Dev & UI', keywords: ['wip', 'progress', 'draft', 'beta'] },
  { glyph: '🧪', shortcode: ':test_tube:', name: 'Test Tube', category: 'Dev & UI', keywords: ['test', 'unit', 'spec', 'qa', 'experiment'] },
  { glyph: '🔬', shortcode: ':microscope:', name: 'Microscope', category: 'Dev & UI', keywords: ['analyze', 'profile', 'debug', 'inspect'] },
  { glyph: '📈', shortcode: ':chart_with_upwards_trend:', name: 'Chart Increasing', category: 'Dev & UI', keywords: ['analytics', 'metrics', 'growth', 'stats'] },
  { glyph: '📉', shortcode: ':chart_with_downwards_trend:', name: 'Chart Decreasing', category: 'Dev & UI', keywords: ['drop', 'decline', 'latency', 'size'] },
  { glyph: '📊', shortcode: ':bar_chart:', name: 'Bar Chart', category: 'Dev & UI', keywords: ['report', 'dashboard', 'data', 'stats'] },
  { glyph: '🔍', shortcode: ':mag:', name: 'Magnifying Glass Tilted Left', category: 'Dev & UI', keywords: ['search', 'find', 'seo', 'lookup', 'zoom'] },
  { glyph: '🔎', shortcode: ':mag_right:', name: 'Magnifying Glass Tilted Right', category: 'Dev & UI', keywords: ['inspect', 'zoom', 'query', 'filter'] },
  { glyph: '⬆️', shortcode: ':arrow_up:', name: 'Up Arrow', category: 'Dev & UI', keywords: ['upgrade', 'bump', 'up', 'north'] },
  { glyph: '⬇️', shortcode: ':arrow_down:', name: 'Down Arrow', category: 'Dev & UI', keywords: ['downgrade', 'download', 'down', 'south'] },
  { glyph: '⬅️', shortcode: ':arrow_left:', name: 'Left Arrow', category: 'Dev & UI', keywords: ['back', 'previous', 'left', 'west'] },
  { glyph: '➡️', shortcode: ':arrow_right:', name: 'Right Arrow', category: 'Dev & UI', keywords: ['next', 'forward', 'right', 'east'] },
  { glyph: '↗️', shortcode: ':arrow_upper_right:', name: 'Up-Right Arrow', category: 'Dev & UI', keywords: ['external', 'link', 'open', 'northeast'] },
  { glyph: '🔄', shortcode: ':arrows_counterclockwise:', name: 'Counterclockwise Arrows Button', category: 'Dev & UI', keywords: ['refresh', 'sync', 'reload', 'retry'] },
  { glyph: '🔀', shortcode: ':twisted_rightwards_arrows:', name: 'Shuffle Tracks Button', category: 'Dev & UI', keywords: ['merge', 'branch', 'git', 'shuffle'] },
  { glyph: '➕', shortcode: ':heavy_plus_sign:', name: 'Plus', category: 'Dev & UI', keywords: ['add', 'new', 'create', 'install'] },
  { glyph: '➖', shortcode: ':heavy_minus_sign:', name: 'Minus', category: 'Dev & UI', keywords: ['remove', 'subtract', 'delete', 'uninstall'] },
  { glyph: '👨‍💻', shortcode: ':man_technologist:', name: 'Man Technologist', category: 'Dev & UI', keywords: ['developer', 'coder', 'engineer', 'zwj', 'laptop'] },
  { glyph: '👩‍💻', shortcode: ':woman_technologist:', name: 'Woman Technologist', category: 'Dev & UI', keywords: ['developer', 'coder', 'engineer', 'zwj', 'laptop'] },

  // --- Objects (32) ---
  { glyph: '💻', shortcode: ':computer:', name: 'Laptop', category: 'Objects', keywords: ['macbook', 'dev', 'code', 'pc', 'work'] },
  { glyph: '🖥️', shortcode: ':desktop_computer:', name: 'Desktop Computer', category: 'Objects', keywords: ['monitor', 'screen', 'imac', 'workstation'] },
  { glyph: '⌨️', shortcode: ':keyboard:', name: 'Keyboard', category: 'Objects', keywords: ['typing', 'input', 'shortcut', 'key'] },
  { glyph: '🖱️', shortcode: ':computer_mouse:', name: 'Computer Mouse', category: 'Objects', keywords: ['click', 'pointer', 'cursor', 'device'] },
  { glyph: '📱', shortcode: ':iphone:', name: 'Mobile Phone', category: 'Objects', keywords: ['smartphone', 'ios', 'android', 'app'] },
  { glyph: '💾', shortcode: ':floppy_disk:', name: 'Floppy Disk', category: 'Objects', keywords: ['save', 'storage', 'disk', 'legacy'] },
  { glyph: '💿', shortcode: ':cd:', name: 'Optical Disk', category: 'Objects', keywords: ['disc', 'iso', 'media', 'album'] },
  { glyph: '📁', shortcode: ':file_folder:', name: 'File Folder', category: 'Objects', keywords: ['directory', 'dir', 'folder', 'files'] },
  { glyph: '📂', shortcode: ':open_file_folder:', name: 'Open File Folder', category: 'Objects', keywords: ['browse', 'directory', 'open', 'load'] },
  { glyph: '📄', shortcode: ':page_facing_up:', name: 'Page Facing Up', category: 'Objects', keywords: ['file', 'document', 'doc', 'paper'] },
  { glyph: '📋', shortcode: ':clipboard:', name: 'Clipboard', category: 'Objects', keywords: ['copy', 'paste', 'checklist', 'tasks'] },
  { glyph: '📌', shortcode: ':pushpin:', name: 'Pushpin', category: 'Objects', keywords: ['pin', 'sticky', 'important', 'mark'] },
  { glyph: '📎', shortcode: ':paperclip:', name: 'Paperclip', category: 'Objects', keywords: ['attach', 'attachment', 'link', 'file'] },
  { glyph: '🔗', shortcode: ':link:', name: 'Link', category: 'Objects', keywords: ['url', 'chain', 'href', 'hyperlink'] },
  { glyph: '🗑️', shortcode: ':wastebasket:', name: 'Wastebasket', category: 'Objects', keywords: ['trash', 'delete', 'bin', 'remove'] },
  { glyph: '📅', shortcode: ':date:', name: 'Calendar', category: 'Objects', keywords: ['schedule', 'event', 'date', 'plan'] },
  { glyph: '⏰', shortcode: ':alarm_clock:', name: 'Alarm Clock', category: 'Objects', keywords: ['time', 'timer', 'deadline', 'wake'] },
  { glyph: '⏱️', shortcode: ':stopwatch:', name: 'Stopwatch', category: 'Objects', keywords: ['benchmark', 'latency', 'timer', 'speed'] },
  { glyph: '⌛', shortcode: ':hourglass:', name: 'Hourglass Done', category: 'Objects', keywords: ['wait', 'loading', 'timeout', 'time'] },
  { glyph: '📧', shortcode: ':e-mail:', name: 'E-Mail', category: 'Objects', keywords: ['email', 'mail', 'message', 'inbox'] },
  { glyph: '💬', shortcode: ':speech_balloon:', name: 'Speech Balloon', category: 'Objects', keywords: ['chat', 'comment', 'message', 'reply'] },
  { glyph: '📣', shortcode: ':mega:', name: 'Megaphone', category: 'Objects', keywords: ['announce', 'changelog', 'news', 'broadcast'] },
  { glyph: '🔔', shortcode: ':bell:', name: 'Bell', category: 'Objects', keywords: ['notification', 'alert', 'notify', 'ping'] },
  { glyph: '🔕', shortcode: ':no_bell:', name: 'Bell with Slash', category: 'Objects', keywords: ['mute', 'silent', 'dnd', 'quiet'] },
  { glyph: '📚', shortcode: ':books:', name: 'Books', category: 'Objects', keywords: ['docs', 'library', 'learn', 'read'] },
  { glyph: '📖', shortcode: ':book:', name: 'Open Book', category: 'Objects', keywords: ['guide', 'manual', 'wiki', 'read'] },
  { glyph: '🧰', shortcode: ':toolbox:', name: 'Toolbox', category: 'Objects', keywords: ['utilities', 'toolkit', 'sdk', 'tools'] },
  { glyph: '🧲', shortcode: ':magnet:', name: 'Magnet', category: 'Objects', keywords: ['attract', 'snap', 'lead', 'pull'] },
  { glyph: '🎯', shortcode: ':dart:', name: 'Bullseye', category: 'Objects', keywords: ['target', 'goal', 'focus', 'accurate'] },
  { glyph: '🏆', shortcode: ':trophy:', name: 'Trophy', category: 'Objects', keywords: ['award', 'winner', 'milestone', 'best'] },
  { glyph: '🎉', shortcode: ':tada:', name: 'Party Popper', category: 'Objects', keywords: ['celebrate', 'launch', 'init', 'congrats'] },
  { glyph: '💰', shortcode: ':moneybag:', name: 'Money Bag', category: 'Objects', keywords: ['pricing', 'revenue', 'salary', 'paid'] },

  // --- Nature (28) ---
  { glyph: '🌱', shortcode: ':seedling:', name: 'Seedling', category: 'Nature', keywords: ['grow', 'init', 'new', 'plant', 'green'] },
  { glyph: '🌿', shortcode: ':herb:', name: 'Herb', category: 'Nature', keywords: ['leaf', 'eco', 'natural', 'fresh'] },
  { glyph: '🍀', shortcode: ':four_leaf_clover:', name: 'Four Leaf Clover', category: 'Nature', keywords: ['luck', 'lucky', 'irish', 'green'] },
  { glyph: '🌲', shortcode: ':evergreen_tree:', name: 'Evergreen Tree', category: 'Nature', keywords: ['pine', 'forest', 'nature', 'evergreen'] },
  { glyph: '🌴', shortcode: ':palm_tree:', name: 'Palm Tree', category: 'Nature', keywords: ['tropical', 'beach', 'vacation', 'summer'] },
  { glyph: '🌸', shortcode: ':cherry_blossom:', name: 'Cherry Blossom', category: 'Nature', keywords: ['sakura', 'spring', 'flower', 'pink'] },
  { glyph: '🌻', shortcode: ':sunflower:', name: 'Sunflower', category: 'Nature', keywords: ['flower', 'yellow', 'bright', 'summer'] },
  { glyph: '🌹', shortcode: ':rose:', name: 'Rose', category: 'Nature', keywords: ['flower', 'red', 'love', 'valentine'] },
  { glyph: '🍁', shortcode: ':maple_leaf:', name: 'Maple Leaf', category: 'Nature', keywords: ['autumn', 'fall', 'canada', 'leaf'] },
  { glyph: '☀️', shortcode: ':sunny:', name: 'Sun', category: 'Nature', keywords: ['light', 'mode', 'day', 'bright', 'weather'] },
  { glyph: '🌙', shortcode: ':crescent_moon:', name: 'Crescent Moon', category: 'Nature', keywords: ['dark', 'mode', 'night', 'sleep'] },
  { glyph: '⭐', shortcode: ':star:', name: 'Star', category: 'Nature', keywords: ['favorite', 'rating', 'github', 'bookmark'] },
  { glyph: '🌟', shortcode: ':star2:', name: 'Glowing Star', category: 'Nature', keywords: ['shine', 'highlight', 'special', 'award'] },
  { glyph: '☁️', shortcode: ':cloud:', name: 'Cloud', category: 'Nature', keywords: ['saas', 'aws', 'hosting', 'weather', 'sky'] },
  { glyph: '🌧️', shortcode: ':rain_cloud:', name: 'Cloud with Rain', category: 'Nature', keywords: ['rain', 'weather', 'storm', 'wet'] },
  { glyph: '❄️', shortcode: ':snowflake:', name: 'Snowflake', category: 'Nature', keywords: ['cold', 'winter', 'freeze', 'unique'] },
  { glyph: '🌈', shortcode: ':rainbow:', name: 'Rainbow', category: 'Nature', keywords: ['colors', 'pride', 'sky', 'spectrum'] },
  { glyph: '💧', shortcode: ':droplet:', name: 'Droplet', category: 'Nature', keywords: ['water', 'drop', 'rain', 'blue'] },
  { glyph: '🌊', shortcode: ':ocean:', name: 'Water Wave', category: 'Nature', keywords: ['sea', 'surf', 'wave', 'flow'] },
  { glyph: '🌍', shortcode: ':earth_africa:', name: 'Globe Showing Europe-Africa', category: 'Nature', keywords: ['world', 'global', 'i18n', 'earth'] },
  { glyph: '🌎', shortcode: ':earth_americas:', name: 'Globe Showing Americas', category: 'Nature', keywords: ['world', 'global', 'usa', 'earth'] },
  { glyph: '🌏', shortcode: ':earth_asia:', name: 'Globe Showing Asia-Australia', category: 'Nature', keywords: ['world', 'global', 'apac', 'earth'] },
  { glyph: '🐶', shortcode: ':dog:', name: 'Dog Face', category: 'Nature', keywords: ['pet', 'puppy', 'animal', 'cute'] },
  { glyph: '🐱', shortcode: ':cat:', name: 'Cat Face', category: 'Nature', keywords: ['pet', 'kitty', 'meow', 'animal'] },
  { glyph: '🦊', shortcode: ':fox_face:', name: 'Fox', category: 'Nature', keywords: ['gitlab', 'firefox', 'smart', 'animal'] },
  { glyph: '🐙', shortcode: ':octopus:', name: 'Octopus', category: 'Nature', keywords: ['github', 'octocat', 'sea', 'tentacle'] },
  { glyph: '🦄', shortcode: ':unicorn:', name: 'Unicorn', category: 'Nature', keywords: ['startup', 'magic', 'rare', 'horse'] },
  { glyph: '🐝', shortcode: ':bee:', name: 'Honeybee', category: 'Nature', keywords: ['honey', 'busy', 'insect', 'buzz'] },

  // --- Food (26) ---
  { glyph: '☕', shortcode: ':coffee:', name: 'Hot Beverage', category: 'Food', keywords: ['cafe', 'java', 'espresso', 'break', 'drink'] },
  { glyph: '🍵', shortcode: ':tea:', name: 'Teacup Without Handle', category: 'Food', keywords: ['matcha', 'green tea', 'drink', 'calm'] },
  { glyph: '🧋', shortcode: ':bubble_tea:', name: 'Bubble Tea', category: 'Food', keywords: ['boba', 'milk tea', 'drink', 'sweet'] },
  { glyph: '🍺', shortcode: ':beer:', name: 'Beer Mug', category: 'Food', keywords: ['homebrew', 'cheers', 'pub', 'drink'] },
  { glyph: '🍻', shortcode: ':beers:', name: 'Clinking Beer Mugs', category: 'Food', keywords: ['cheers', 'party', 'celebrate', 'toast'] },
  { glyph: '🍷', shortcode: ':wine_glass:', name: 'Wine Glass', category: 'Food', keywords: ['drink', 'dinner', 'red', 'celebrate'] },
  { glyph: '🥂', shortcode: ':clinking_glasses:', name: 'Clinking Glasses', category: 'Food', keywords: ['champagne', 'toast', 'launch', 'cheers'] },
  { glyph: '🍕', shortcode: ':pizza:', name: 'Pizza', category: 'Food', keywords: ['slice', 'italian', 'lunch', 'party'] },
  { glyph: '🍔', shortcode: ':hamburger:', name: 'Hamburger', category: 'Food', keywords: ['burger', 'menu', 'fast food', 'dinner'] },
  { glyph: '🍟', shortcode: ':fries:', name: 'French Fries', category: 'Food', keywords: ['snack', 'chips', 'potato', 'fast food'] },
  { glyph: '🌮', shortcode: ':taco:', name: 'Taco', category: 'Food', keywords: ['mexican', 'tuesday', 'lunch', 'food'] },
  { glyph: '🍜', shortcode: ':ramen:', name: 'Steaming Bowl', category: 'Food', keywords: ['noodles', 'pho', 'soup', 'bowl'] },
  { glyph: '🍣', shortcode: ':sushi:', name: 'Sushi', category: 'Food', keywords: ['japanese', 'fish', 'rice', 'dinner'] },
  { glyph: '🍱', shortcode: ':bento:', name: 'Bento Box', category: 'Food', keywords: ['grid', 'layout', 'lunch', 'japanese'] },
  { glyph: '🍙', shortcode: ':rice_ball:', name: 'Rice Ball', category: 'Food', keywords: ['onigiri', 'snack', 'japanese', 'food'] },
  { glyph: '🥐', shortcode: ':croissant:', name: 'Croissant', category: 'Food', keywords: ['french', 'breakfast', 'bakery', 'bread'] },
  { glyph: '🥑', shortcode: ':avocado:', name: 'Avocado', category: 'Food', keywords: ['green', 'toast', 'healthy', 'fruit'] },
  { glyph: '🍎', shortcode: ':apple:', name: 'Red Apple', category: 'Food', keywords: ['fruit', 'ios', 'mac', 'healthy'] },
  { glyph: '🍋', shortcode: ':lemon:', name: 'Lemon', category: 'Food', keywords: ['citrus', 'sour', 'yellow', 'fruit'] },
  { glyph: '🍓', shortcode: ':strawberry:', name: 'Strawberry', category: 'Food', keywords: ['berry', 'red', 'sweet', 'fruit'] },
  { glyph: '🍉', shortcode: ':watermelon:', name: 'Watermelon', category: 'Food', keywords: ['summer', 'melon', 'sweet', 'fruit'] },
  { glyph: '🌶️', shortcode: ':hot_pepper:', name: 'Hot Pepper', category: 'Food', keywords: ['spicy', 'chili', 'hot', 'pepper'] },
  { glyph: '🍰', shortcode: ':cake:', name: 'Shortcake', category: 'Food', keywords: ['dessert', 'birthday', 'sweet', 'slice'] },
  { glyph: '🎂', shortcode: ':birthday:', name: 'Birthday Cake', category: 'Food', keywords: ['anniversary', 'celebrate', 'party', 'sweet'] },
  { glyph: '🍩', shortcode: ':doughnut:', name: 'Doughnut', category: 'Food', keywords: ['donut', 'sweet', 'dessert', 'snack'] },
  { glyph: '🍪', shortcode: ':cookie:', name: 'Cookie', category: 'Food', keywords: ['browser', 'gdpr', 'privacy', 'biscuit'] },

  // --- Travel (24) ---
  { glyph: '✈️', shortcode: ':airplane:', name: 'Airplane', category: 'Travel', keywords: ['flight', 'travel', 'mode', 'trip'] },
  { glyph: '🚁', shortcode: ':helicopter:', name: 'Helicopter', category: 'Travel', keywords: ['fly', 'chopper', 'air', 'rescue'] },
  { glyph: '🚂', shortcode: ':steam_locomotive:', name: 'Locomotive', category: 'Travel', keywords: ['train', 'express', 'rail', 'release'] },
  { glyph: '🚄', shortcode: ':bullettrain_side:', name: 'High-Speed Train', category: 'Travel', keywords: ['shinkansen', 'fast', 'rail', 'transit'] },
  { glyph: '🚗', shortcode: ':car:', name: 'Automobile', category: 'Travel', keywords: ['drive', 'road', 'red car', 'vehicle'] },
  { glyph: '🚕', shortcode: ':taxi:', name: 'Taxi', category: 'Travel', keywords: ['cab', 'uber', 'ride', 'yellow'] },
  { glyph: '🚲', shortcode: ':bike:', name: 'Bicycle', category: 'Travel', keywords: ['cycle', 'ride', 'commute', 'eco'] },
  { glyph: '🛵', shortcode: ':motor_scooter:', name: 'Motor Scooter', category: 'Travel', keywords: ['vespa', 'moped', 'delivery', 'street'] },
  { glyph: '🚢', shortcode: ':ship:', name: 'Ship', category: 'Travel', keywords: ['docker', 'container', 'cruise', 'boat'] },
  { glyph: '⛵', shortcode: ':boat:', name: 'Sailboat', category: 'Travel', keywords: ['sail', 'ocean', 'wind', 'sea'] },
  { glyph: '⚓', shortcode: ':anchor:', name: 'Anchor', category: 'Travel', keywords: ['link', 'dock', 'harbor', 'stable'] },
  { glyph: '🏠', shortcode: ':house:', name: 'House', category: 'Travel', keywords: ['home', 'index', 'root', 'localhost'] },
  { glyph: '🏢', shortcode: ':office:', name: 'Office Building', category: 'Travel', keywords: ['work', 'company', 'enterprise', 'hq'] },
  { glyph: '🏗️', shortcode: ':building_construction:', name: 'Building Construction', category: 'Travel', keywords: ['architecture', 'scaffold', 'build', 'wip'] },
  { glyph: '🏭', shortcode: ':factory:', name: 'Factory', category: 'Travel', keywords: ['pattern', 'build', 'industry', 'plant'] },
  { glyph: '🗼', shortcode: ':tokyo_tower:', name: 'Tokyo Tower', category: 'Travel', keywords: ['japan', 'tokyo', 'landmark', 'travel'] },
  { glyph: '🗽', shortcode: ':statue_of_liberty:', name: 'Statue of Liberty', category: 'Travel', keywords: ['nyc', 'usa', 'freedom', 'landmark'] },
  { glyph: '🗺️', shortcode: ':world_map:', name: 'World Map', category: 'Travel', keywords: ['roadmap', 'geo', 'atlas', 'navigation'] },
  { glyph: '🧭', shortcode: ':compass:', name: 'Compass', category: 'Travel', keywords: ['navigate', 'safari', 'explore', 'direction'] },
  { glyph: '📍', shortcode: ':round_pushpin:', name: 'Round Pushpin', category: 'Travel', keywords: ['location', 'gps', 'map', 'marker'] },
  { glyph: '⛽', shortcode: ':fuelpump:', name: 'Fuel Pump', category: 'Travel', keywords: ['gas', 'petrol', 'energy', 'station'] },
  { glyph: '🚦', shortcode: ':vertical_traffic_light:', name: 'Vertical Traffic Light', category: 'Travel', keywords: ['status', 'signal', 'stop', 'go'] },
  { glyph: '⛰️', shortcode: ':mountain:', name: 'Mountain', category: 'Travel', keywords: ['hike', 'peak', 'summit', 'nature'] },
  { glyph: '🏕️', shortcode: ':camping:', name: 'Camping', category: 'Travel', keywords: ['tent', 'outdoor', 'camp', 'adventure'] },

  // --- Symbols (34) ---
  { glyph: '❤️', shortcode: ':heart:', name: 'Red Heart', category: 'Symbols', keywords: ['love', 'like', 'favorite', 'vs16'] },
  { glyph: '🧡', shortcode: ':orange_heart:', name: 'Orange Heart', category: 'Symbols', keywords: ['love', 'orange', 'warm', 'care'] },
  { glyph: '💛', shortcode: ':yellow_heart:', name: 'Yellow Heart', category: 'Symbols', keywords: ['love', 'yellow', 'friendship', 'gold'] },
  { glyph: '💚', shortcode: ':green_heart:', name: 'Green Heart', category: 'Symbols', keywords: ['love', 'green', 'eco', 'healthy'] },
  { glyph: '💙', shortcode: ':blue_heart:', name: 'Blue Heart', category: 'Symbols', keywords: ['love', 'blue', 'trust', 'calm'] },
  { glyph: '💜', shortcode: ':purple_heart:', name: 'Purple Heart', category: 'Symbols', keywords: ['love', 'purple', 'violet', 'support'] },
  { glyph: '🖤', shortcode: ':black_heart:', name: 'Black Heart', category: 'Symbols', keywords: ['dark', 'black', 'love', 'minimal'] },
  { glyph: '🤍', shortcode: ':white_heart:', name: 'White Heart', category: 'Symbols', keywords: ['pure', 'white', 'love', 'clean'] },
  { glyph: '💔', shortcode: ':broken_heart:', name: 'Broken Heart', category: 'Symbols', keywords: ['sad', 'break', 'heartbreak', 'fail'] },
  { glyph: '💯', shortcode: ':100:', name: 'Hundred Points', category: 'Symbols', keywords: ['score', 'perfect', 'full', 'coverage'] },
  { glyph: '🔴', shortcode: ':red_circle:', name: 'Red Circle', category: 'Symbols', keywords: ['dot', 'status', 'offline', 'error', 'live'] },
  { glyph: '🟠', shortcode: ':orange_circle:', name: 'Orange Circle', category: 'Symbols', keywords: ['dot', 'status', 'degraded', 'warn'] },
  { glyph: '🟡', shortcode: ':yellow_circle:', name: 'Yellow Circle', category: 'Symbols', keywords: ['dot', 'status', 'pending', 'slow'] },
  { glyph: '🟢', shortcode: ':green_circle:', name: 'Green Circle', category: 'Symbols', keywords: ['dot', 'status', 'online', 'ok', 'healthy'] },
  { glyph: '🔵', shortcode: ':blue_circle:', name: 'Blue Circle', category: 'Symbols', keywords: ['dot', 'status', 'info', 'blue'] },
  { glyph: '🟣', shortcode: ':purple_circle:', name: 'Purple Circle', category: 'Symbols', keywords: ['dot', 'status', 'beta', 'purple'] },
  { glyph: '⚪', shortcode: ':white_circle:', name: 'White Circle', category: 'Symbols', keywords: ['dot', 'neutral', 'idle', 'empty'] },
  { glyph: '⚫', shortcode: ':black_circle:', name: 'Black Circle', category: 'Symbols', keywords: ['dot', 'solid', 'dark', 'bullet'] },
  { glyph: '©️', shortcode: ':copyright:', name: 'Copyright', category: 'Symbols', keywords: ['license', 'legal', 'symbol', 'copy'] },
  { glyph: '®️', shortcode: ':registered:', name: 'Registered', category: 'Symbols', keywords: ['trademark', 'legal', 'brand', 'symbol'] },
  { glyph: '™️', shortcode: ':tm:', name: 'Trade Mark', category: 'Symbols', keywords: ['trademark', 'brand', 'legal', 'symbol'] },
  { glyph: '♾️', shortcode: ':infinity:', name: 'Infinity', category: 'Symbols', keywords: ['loop', 'endless', 'unlimited', 'forever'] },
  { glyph: '#️⃣', shortcode: ':hash:', name: 'Keycap: #', category: 'Symbols', keywords: ['number', 'hashtag', 'keycap', 'pound'] },
  { glyph: '1️⃣', shortcode: ':one:', name: 'Keycap: 1', category: 'Symbols', keywords: ['first', 'number', 'keycap', 'digit'] },
  { glyph: '🔟', shortcode: ':keycap_ten:', name: 'Keycap: 10', category: 'Symbols', keywords: ['ten', 'number', 'score', 'top'] },
  { glyph: '🇺🇸', shortcode: ':flag_us:', name: 'Flag: United States', category: 'Symbols', keywords: ['usa', 'us', 'america', 'flag', 'en'] },
  { glyph: '🇻🇳', shortcode: ':flag_vn:', name: 'Flag: Vietnam', category: 'Symbols', keywords: ['vietnam', 'vn', 'vi', 'flag'] },
  { glyph: '🇯🇵', shortcode: ':flag_jp:', name: 'Flag: Japan', category: 'Symbols', keywords: ['japan', 'jp', 'ja', 'flag'] },
  { glyph: '🇬🇧', shortcode: ':flag_gb:', name: 'Flag: United Kingdom', category: 'Symbols', keywords: ['uk', 'gb', 'britain', 'flag'] },
  { glyph: '🇩🇪', shortcode: ':flag_de:', name: 'Flag: Germany', category: 'Symbols', keywords: ['germany', 'de', 'deutsch', 'flag'] },
  { glyph: '🇫🇷', shortcode: ':flag_fr:', name: 'Flag: France', category: 'Symbols', keywords: ['france', 'fr', 'french', 'flag'] },
  { glyph: '🇰🇷', shortcode: ':flag_kr:', name: 'Flag: South Korea', category: 'Symbols', keywords: ['korea', 'kr', 'ko', 'flag'] },
  { glyph: '🇨🇦', shortcode: ':flag_ca:', name: 'Flag: Canada', category: 'Symbols', keywords: ['canada', 'ca', 'flag'] },
  { glyph: '🏳️‍🌈', shortcode: ':rainbow_flag:', name: 'Rainbow Flag', category: 'Symbols', keywords: ['pride', 'lgbtq', 'zwj', 'flag'] },
  { glyph: '👨‍👩‍👧‍👦', shortcode: ':family_man_woman_girl_boy:', name: 'Family: Man, Woman, Girl, Boy', category: 'Symbols', keywords: ['family', 'zwj', 'sequence', 'people'] },
];

/** Fast exact glyph lookup map. */
const BY_GLYPH: ReadonlyMap<string, EmojiEntry> = new Map(
  EMOJI_DATABASE.map((entry) => [entry.glyph, entry]),
);

/** Fallback lookup stripping VS-16 (U+FE0F) for terminals/browsers that omit it. */
const BY_GLYPH_NO_VS16: ReadonlyMap<string, EmojiEntry> = new Map(
  EMOJI_DATABASE.map((entry) => [entry.glyph.replaceAll('\uFE0F', ''), entry]),
);

export function findEmojiEntry(glyph: string): EmojiEntry | null {
  const exact = BY_GLYPH.get(glyph);
  if (exact) return exact;
  const normalized = glyph.replaceAll('\uFE0F', '');
  return BY_GLYPH_NO_VS16.get(normalized) ?? null;
}

/** Uppercase hex helper padded to at least `minLen` digits. */
export function toUpperHex(num: number, minLen: number): string {
  return num.toString(16).toUpperCase().padStart(minLen, '0');
}

/** Pure-TS UTF-8 encoding for a single Unicode scalar value (0x0000..0x10FFFF). */
export function codePointToUtf8Bytes(cp: number): number[] {
  if (!Number.isInteger(cp) || cp < 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) {
    throw new RangeError(`Invalid Unicode scalar value: ${cp}`);
  }
  if (cp <= 0x7f) {
    return [cp];
  }
  if (cp <= 0x7ff) {
    return [0xc0 | (cp >> 6), 0x80 | (cp & 0x3f)];
  }
  if (cp <= 0xffff) {
    return [
      0xe0 | (cp >> 12),
      0x80 | ((cp >> 6) & 0x3f),
      0x80 | (cp & 0x3f),
    ];
  }
  return [
    0xf0 | (cp >> 18),
    0x80 | ((cp >> 12) & 0x3f),
    0x80 | ((cp >> 6) & 0x3f),
    0x80 | (cp & 0x3f),
  ];
}

/** Pure-TS UTF-16 code unit encoding (handles surrogate pairs for > 0xFFFF). */
export function codePointToUtf16Units(cp: number): number[] {
  if (!Number.isInteger(cp) || cp < 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) {
    throw new RangeError(`Invalid Unicode scalar value: ${cp}`);
  }
  if (cp <= 0xffff) {
    return [cp];
  }
  const adjusted = cp - 0x10000;
  const high = 0xd800 + (adjusted >> 10);
  const low = 0xdc00 + (adjusted & 0x3ff);
  return [high, low];
}

export function classifyCodepointRole(cp: number): CodepointRole {
  if (cp === 0x200d) return 'zwj';
  if (cp === 0xfe0f) return 'vs16';
  if (cp === 0xfe0e) return 'vs15';
  if (cp >= 0x1f3fb && cp <= 0x1f3ff) return 'skin-tone';
  if (cp >= 0x1f1e6 && cp <= 0x1f1ff) return 'regional-indicator';
  if (cp === 0x20e3) return 'keycap';
  if (cp >= 0xe0020 && cp <= 0xe007f) return 'tag';
  return 'base';
}

/** Extracts Unicode scalar codepoints from any string safely. */
export function stringToCodepoints(str: string): number[] {
  const result: number[] = [];
  for (const ch of str) {
    const cp = ch.codePointAt(0);
    if (cp !== undefined && !(cp >= 0xd800 && cp <= 0xdfff)) {
      result.push(cp);
    }
  }
  return result;
}

/** Splits an input string into grapheme clusters (uses Intl.Segmenter when available). */
export function splitGraphemes(input: string): string[] {
  const cleaned = input.trim();
  if (!cleaned) return [];
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    const out: string[] = [];
    for (const part of segmenter.segment(cleaned)) {
      if (part.segment.trim().length > 0) {
        out.push(part.segment);
      }
    }
    return out;
  }
  return Array.from(cleaned).filter((ch) => ch.trim().length > 0);
}

/**
 * Exact pure-TS Unicode decomposition engine.
 * Works for curated emojis and any arbitrary pasted emoji / grapheme cluster.
 */
export function inspectEmoji(rawGlyph: string): EmojiInspection {
  const codepointsNum = stringToCodepoints(rawGlyph);
  const glyph = codepointsNum.map((cp) => String.fromCodePoint(cp)).join('');

  const codepoints: CodepointDetail[] = codepointsNum.map((cp) => {
    const hex = toUpperHex(cp, 4);
    const utf8Bytes = codePointToUtf8Bytes(cp);
    const utf16Units = codePointToUtf16Units(cp);
    return {
      codepoint: cp,
      hex,
      label: `U+${hex}`,
      char: String.fromCodePoint(cp),
      role: classifyCodepointRole(cp),
      utf8Bytes,
      utf8Hex: utf8Bytes.map((b) => toUpperHex(b, 2)).join(' '),
      utf16Units,
      utf16Hex: utf16Units.map((u) => `0x${toUpperHex(u, 4)}`).join(' '),
    };
  });

  const allUtf8Bytes: number[] = [];
  const allUtf16Units: number[] = [];
  for (const d of codepoints) {
    for (const b of d.utf8Bytes) allUtf8Bytes.push(b);
    for (const u of d.utf16Units) allUtf16Units.push(u);
  }

  const codepointLabels = codepoints.map((d) => d.label).join(' ');
  const codepointHexList = codepoints.map((d) => d.hex).join(' ');
  const utf8Hex = allUtf8Bytes.map((b) => toUpperHex(b, 2)).join(' ');
  const utf16Hex = allUtf16Units.map((u) => `0x${toUpperHex(u, 4)}`).join(' ');
  const jsEscape = codepoints.map((d) => `\\u{${d.hex}}`).join('');
  const jsUtf16Escape = allUtf16Units.map((u) => `\\u${toUpperHex(u, 4)}`).join('');
  const cssEscape = codepoints.map((d) => `\\${toUpperHex(d.codepoint, 6)}`).join('');
  const htmlHex = codepoints.map((d) => `&#x${d.hex};`).join('');
  const htmlDec = codepoints.map((d) => `&#${d.codepoint};`).join('');
  const pythonEscape = codepoints
    .map((d) =>
      d.codepoint > 0xffff
        ? `\\U${toUpperHex(d.codepoint, 8)}`
        : `\\u${toUpperHex(d.codepoint, 4)}`,
    )
    .join('');
  const urlEncoded = allUtf8Bytes.map((b) => `%${toUpperHex(b, 2)}`).join('');
  const twemojiId = codepoints.map((d) => d.hex.toLowerCase()).join('-');

  const regionalCount = codepoints.filter((d) => d.role === 'regional-indicator').length;
  const hasTag = codepoints.some((d) => d.role === 'tag');

  return {
    glyph,
    matchedEntry: findEmojiEntry(glyph),
    codepoints,
    codepointCount: codepoints.length,
    codepointLabels,
    codepointHexList,
    utf8Bytes: allUtf8Bytes,
    utf8Hex,
    byteCount: allUtf8Bytes.length,
    utf16Units: allUtf16Units,
    utf16Hex,
    utf16UnitCount: allUtf16Units.length,
    jsEscape,
    jsUtf16Escape,
    cssEscape,
    htmlHex,
    htmlDec,
    pythonEscape,
    urlEncoded,
    twemojiId,
    hasZwj: codepoints.some((d) => d.role === 'zwj'),
    hasVs16: codepoints.some((d) => d.role === 'vs16'),
    hasVs15: codepoints.some((d) => d.role === 'vs15'),
    hasSkinTone: codepoints.some((d) => d.role === 'skin-tone'),
    hasKeycap: codepoints.some((d) => d.role === 'keycap'),
    isFlagSequence: regionalCount >= 2 || hasTag,
    isMultiCodepoint: codepoints.length > 1,
  };
}

/** Checks if text looks like explicit Unicode codepoint notation. */
const CODEPOINT_PREFIX_RE = /^(?:u\+|0x|\\u\{|\\u|\\U|&#x|&#)/i;
const HEX_TOKEN_RE = /^(?:u\+|0x|\\u\{|\\u|\\U|&#x)?([0-9a-f]{2,8})[};]?$/i;
const DEC_ENTITY_RE = /^&#([0-9]{1,7});?$/;

/**
 * Parses either a pasted emoji / grapheme cluster OR explicit codepoint notation
 * (e.g. `U+1F680`, `1F680`, `0x2764 0xFE0F`, `\u{1F680}`, `&#x1F680;`, `&#128640;`).
 */
export function parseInspectInput(raw: string): ParsedInspectInput {
  if (raw.length > MAX_INSPECT_INPUT_LENGTH) {
    return { glyph: '', source: 'invalid', error: 'errTooLong' };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { glyph: '', source: 'empty', error: 'errEmpty' };
  }

  // Split tokens to detect codepoint list notation
  const normalizedSeparators = trimmed.replaceAll(',', ' ');
  const tokens = normalizedSeparators.split(/\s+/).filter(Boolean);
  const hasExplicitPrefix = CODEPOINT_PREFIX_RE.test(trimmed);
  const allLookLikeHex =
    tokens.length > 0 &&
    tokens.every((t) => {
      if (DEC_ENTITY_RE.test(t)) return true;
      const m = HEX_TOKEN_RE.exec(t);
      if (!m) return false;
      const digits = m[1];
      // Require explicit prefix OR 4+ hex digits (or 2-3 digits with at least one a-f)
      // so plain words like "cafe" or short numbers like "42" are NOT misread unless prefixed.
      if (CODEPOINT_PREFIX_RE.test(t)) return true;
      if (digits.length >= 4 && /\d/.test(digits)) return true;
      if (digits.length >= 4 && /^[0-9a-f]+$/i.test(digits) && tokens.length === 1 && !/^[a-f]+$/i.test(digits)) return true;
      return false;
    });

  // Also allow pure 4-6 hex digit strings containing letters & digits (e.g. "1F680", "2764", "fe0f" with U+)
  const isCodepointNotation = hasExplicitPrefix || (allLookLikeHex && tokens.length <= MAX_INSPECT_CODEPOINTS);

  if (isCodepointNotation) {
    const cps: number[] = [];
    // Support concatenated \u{...} or &#x...; or \uXXXX or \UXXXXXXXX without spaces
    const compactMatches = Array.from(
      trimmed.matchAll(/\\u\{([0-9a-f]+)\}|\\U([0-9a-f]{8})|\\u([0-9a-f]{4})|&#x([0-9a-f]+);|&#([0-9]+);/gi),
    );
    if (compactMatches.length > 0 && compactMatches.map((m) => m[0]).join('').replaceAll(/\s+/g, '') === trimmed.replaceAll(/\s+/g, '')) {
      for (const m of compactMatches) {
        const val = m[5] !== undefined ? Number.parseInt(m[5], 10) : Number.parseInt(m[1] ?? m[2] ?? m[3] ?? m[4] ?? '', 16);
        if (!Number.isInteger(val) || val < 0 || val > 0x10ffff || (val >= 0xd800 && val <= 0xdfff)) {
          return { glyph: '', source: 'invalid', error: 'errInvalidCodepoint' };
        }
        cps.push(val);
      }
    } else {
      for (const tok of tokens) {
        const decMatch = DEC_ENTITY_RE.exec(tok);
        let val = Number.NaN;
        if (decMatch) {
          val = Number.parseInt(decMatch[1], 10);
        } else {
          const hexMatch = HEX_TOKEN_RE.exec(tok);
          if (!hexMatch) {
            return { glyph: '', source: 'invalid', error: 'errInvalidCodepoint' };
          }
          val = Number.parseInt(hexMatch[1], 16);
        }
        if (!Number.isInteger(val) || val < 0 || val > 0x10ffff || (val >= 0xd800 && val <= 0xdfff)) {
          return { glyph: '', source: 'invalid', error: 'errInvalidCodepoint' };
        }
        cps.push(val);
      }
    }

    if (cps.length === 0) {
      return { glyph: '', source: 'invalid', error: 'errInvalidCodepoint' };
    }
    if (cps.length > MAX_INSPECT_CODEPOINTS) {
      return { glyph: '', source: 'invalid', error: 'errTooLong' };
    }
    return {
      glyph: cps.map((cp) => String.fromCodePoint(cp)).join(''),
      source: 'codepoint',
      error: null,
    };
  }

  const cps = stringToCodepoints(trimmed);
  if (cps.length === 0) {
    return { glyph: '', source: 'invalid', error: 'errInvalidCodepoint' };
  }
  if (cps.length > MAX_INSPECT_CODEPOINTS) {
    return { glyph: '', source: 'invalid', error: 'errTooLong' };
  }
  return {
    glyph: cps.map((cp) => String.fromCodePoint(cp)).join(''),
    source: 'glyph',
    error: null,
  };
}

/** Precomputed uppercase hex codepoints per entry for fast search. */
const ENTRY_CODEPOINT_CACHE: ReadonlyMap<string, string> = new Map(
  EMOJI_DATABASE.map((entry) => [
    entry.glyph,
    stringToCodepoints(entry.glyph)
      .map((cp) => toUpperHex(cp, 4))
      .join(' '),
  ]),
);

export function getEntryCodepointLabels(entry: EmojiEntry): string {
  const hexes = ENTRY_CODEPOINT_CACHE.get(entry.glyph) ?? '';
  return hexes
    .split(' ')
    .filter(Boolean)
    .map((h) => `U+${h}`)
    .join(' ');
}

export function searchEmojis(
  query: string,
  category: EmojiCategory | 'all' = 'all',
  entries: readonly EmojiEntry[] = EMOJI_DATABASE,
): EmojiEntry[] {
  const base: EmojiEntry[] =
    category === 'all'
      ? [...entries]
      : entries.filter((e) => e.category === category);

  const trimmed = query.trim();
  if (!trimmed) return base;

  const qLower = trimmed.toLowerCase();
  const qNoColons = qLower.replaceAll(':', '');
  const qHexClean = qLower.replace(/^(?:u\+|0x)/i, '').replaceAll('-', ' ').trim();

  const ranked: Array<{ entry: EmojiEntry; score: number }> = [];

  for (const entry of base) {
    const nameLower = entry.name.toLowerCase();
    const scLower = entry.shortcode.toLowerCase();
    const scBare = scLower.replaceAll(':', '');
    const cpHexLower = (ENTRY_CODEPOINT_CACHE.get(entry.glyph) ?? '').toLowerCase();
    const cpParts = cpHexLower.split(' ');
    const cpDash = cpParts.join('-');

    let score = -1;

    if (entry.glyph === trimmed || entry.glyph.replaceAll('\uFE0F', '') === trimmed.replaceAll('\uFE0F', '')) {
      score = 0;
    } else if (scLower === qLower || scBare === qNoColons) {
      score = 1;
    } else if (qHexClean.length >= 2 && (cpHexLower === qHexClean || cpParts.includes(qHexClean) || cpDash === qHexClean.replaceAll(' ', '-'))) {
      score = 2;
    } else if (nameLower === qLower) {
      score = 3;
    } else if (nameLower.startsWith(qLower) || scBare.startsWith(qNoColons)) {
      score = 4;
    } else if (qHexClean.length >= 2 && (cpParts.some((p) => p.includes(qHexClean)) || cpHexLower.includes(qHexClean))) {
      score = 5;
    } else if (nameLower.includes(qLower) || scBare.includes(qNoColons)) {
      score = 6;
    } else if (entry.keywords.some((kw) => kw.toLowerCase() === qNoColons)) {
      score = 7;
    } else if (entry.keywords.some((kw) => kw.toLowerCase().includes(qNoColons))) {
      score = 8;
    }

    if (score >= 0) {
      ranked.push({ entry, score });
    }
  }

  return ranked
    .sort((a, b) => a.score - b.score)
    .map((item) => item.entry);
}

/** Builds a developer-friendly plain-text / Markdown report of an inspection. */
export function buildInspectionSummary(info: EmojiInspection): string {
  const lines: string[] = [];
  const title = info.matchedEntry
    ? `${info.glyph} ${info.matchedEntry.name} (${info.matchedEntry.shortcode})`
    : `${info.glyph} ${info.codepointLabels}`;
  lines.push(title);
  lines.push(`Codepoints:     ${info.codepointLabels}`);
  lines.push(`UTF-8 bytes:    ${info.utf8Hex} (${info.byteCount} bytes)`);
  lines.push(`UTF-16 units:   ${info.utf16Hex} (${info.utf16UnitCount} units)`);
  lines.push(`JS/TS (ES6):    ${info.jsEscape}`);
  lines.push(`JS/TS (UTF-16): ${info.jsUtf16Escape}`);
  lines.push(`CSS content:    ${info.cssEscape}`);
  lines.push(`HTML (hex):     ${info.htmlHex}`);
  lines.push(`HTML (dec):     ${info.htmlDec}`);
  lines.push(`Python:         ${info.pythonEscape}`);
  lines.push(`URL encoded:    ${info.urlEncoded}`);
  return lines.join('\n');
}
