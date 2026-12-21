export type ThemeId = 'tech' | 'business' | 'creative' | 'education' | 'health';
export type AcronymStyle = 'initials' | 'skipStopwords' | 'syllabic' | 'vowelAssist' | 'custom';
export type Grade = 'S' | 'A' | 'B' | 'C' | 'D';

export type ScoreBreakdown = {
  overall: number;
  pronounceability: number;
  lengthScore: number;
  vowelBalance: number;
  cleanliness: number;
  vowelRatio: number;
  vowels: number;
  consonants: number;
  hasAlternation: boolean;
  cvPattern: string;
  matchedCommonWord: string | null;
  grade: Grade;
};

export type AcronymCandidate = {
  id: string;
  style: AcronymStyle;
  code: string;
  letters: string[];
  sourceWords: string[];
  takenSegments: string[];
  scores: ScoreBreakdown;
};

export type WordSlot = {
  index: number;
  letter: string;
  word: string;
  locked: boolean;
  custom: boolean;
  alternatives: string[];
};

export type BackronymResult = {
  targetWord: string;
  normalizedWord: string;
  theme: ThemeId;
  seed: number;
  slots: WordSlot[];
  expansion: string;
  scores: ScoreBreakdown;
};

export type ShortlistItem = {
  id: string;
  kind: 'acronym' | 'backronym';
  code: string;
  expansion: string;
  theme?: ThemeId;
  overallScore: number;
  grade: Grade;
};

export type AcronymErrorCode =
  | 'PHRASE_EMPTY'
  | 'PHRASE_TOO_LONG'
  | 'TOO_MANY_WORDS'
  | 'WORD_EMPTY'
  | 'WORD_TOO_SHORT'
  | 'WORD_TOO_LONG'
  | 'WORD_INVALID_CHARS'
  | 'CUSTOM_WORD_TOO_LONG'
  | 'SHORTLIST_FULL';

export type Result<T> = { ok: true; data: T } | { ok: false; error: AcronymErrorCode };

export type StarterPreset = {
  id: 'smart' | 'flu' | 'lumi' | 'ship' | 'focus';
  mode: 'acronym' | 'backronym';
  phrase?: string;
  targetWord?: string;
  theme?: ThemeId;
  seed?: number;
};

export const MAX_PHRASE_LENGTH = 240;
export const MAX_PHRASE_WORDS = 24;
export const MIN_TARGET_LENGTH = 2;
export const MAX_TARGET_LENGTH = 10;
export const MAX_CUSTOM_WORD_LENGTH = 24;
export const MAX_SHORTLIST_SIZE = 20;

export const DEFAULT_PHRASE = 'Specific Measurable Achievable Relevant Timebound';
export const DEFAULT_TARGET_WORD = 'LUMI';
export const DEFAULT_THEME: ThemeId = 'tech';
export const DEFAULT_SEED = 1;

export const THEME_IDS: readonly ThemeId[] = [
  'tech',
  'business',
  'creative',
  'education',
  'health',
];

export const STARTER_PRESETS: readonly StarterPreset[] = [
  {
    id: 'smart',
    mode: 'acronym',
    phrase: 'Specific Measurable Achievable Relevant Timebound',
  },
  {
    id: 'flu',
    mode: 'acronym',
    phrase: 'Fast Local Utility',
  },
  {
    id: 'lumi',
    mode: 'backronym',
    targetWord: 'LUMI',
    theme: 'tech',
    seed: 1,
  },
  {
    id: 'ship',
    mode: 'backronym',
    targetWord: 'SHIP',
    theme: 'business',
    seed: 2,
  },
  {
    id: 'focus',
    mode: 'backronym',
    targetWord: 'FOCUS',
    theme: 'health',
    seed: 3,
  },
];

export const STOPWORDS: ReadonlySet<string> = new Set([
  'a',
  'an',
  'the',
  'of',
  'and',
  'or',
  'for',
  'to',
  'in',
  'on',
  'at',
  'by',
  'with',
  'from',
  'as',
  'is',
  'are',
  'be',
  'into',
  'via',
  'per',
  'that',
  'this',
]);

const PLEASANT_BIGRAMS: ReadonlySet<string> = new Set([
  'BL', 'BR', 'CH', 'CL', 'CR', 'CT', 'DR', 'FL', 'FR', 'FT', 'GL', 'GR', 'LD',
  'LM', 'LN', 'LT', 'MP', 'ND', 'NG', 'NK', 'NT', 'PH', 'PL', 'PR', 'PT', 'QU',
  'RD', 'RM', 'RN', 'RT', 'SH', 'SK', 'SL', 'SM', 'SN', 'SP', 'ST', 'SW', 'TH',
  'TR', 'TW', 'WH', 'CK', 'LU', 'MI', 'FA', 'LO', 'HI', 'IP', 'FO', 'CU',
]);

const AWKWARD_INITIAL_BIGRAMS: ReadonlySet<string> = new Set([
  'BK', 'BX', 'CK', 'CT', 'DG', 'DK', 'FP', 'GT', 'GZ', 'JF', 'JK', 'JX', 'KF',
  'KG', 'KP', 'KT', 'KZ', 'LB', 'LD', 'LG', 'LK', 'LP', 'MB', 'MD', 'MG', 'MK',
  'MP', 'ND', 'NG', 'NK', 'NP', 'NT', 'PB', 'PD', 'PG', 'PK', 'PT', 'QB', 'QD',
  'QF', 'QG', 'QH', 'QJ', 'QK', 'QL', 'QM', 'QN', 'QP', 'QR', 'QS', 'QT', 'QV',
  'QW', 'QX', 'QY', 'QZ', 'RB', 'RD', 'RG', 'RK', 'RP', 'RT', 'TB', 'TD', 'TF',
  'TG', 'TK', 'TP', 'VB', 'VD', 'VF', 'VG', 'VK', 'VP', 'XB', 'XC', 'XD', 'XF',
  'XG', 'XJ', 'XK', 'XL', 'XM', 'XN', 'XP', 'XQ', 'XR', 'XS', 'XT', 'XV', 'XW',
  'XZ', 'ZB', 'ZD', 'ZF', 'ZG', 'ZK', 'ZP', 'ZT',
]);

export const COMMON_WORDS: ReadonlySet<string> = new Set([
  'ACE', 'ACT', 'ADD', 'AGE', 'AID', 'AIM', 'AIR', 'ALL', 'AMP', 'APP', 'ARC', 'ART',
  'ASK', 'BAD', 'BAG', 'BAR', 'BASE', 'BEAM', 'BEAT', 'BEST', 'BIND', 'BIT', 'BOLD',
  'BOND', 'BOOK', 'BOOM', 'BOT', 'BOX', 'BRAIN', 'BRAND', 'BRIEF', 'BUILD', 'BURST',
  'BYTE', 'CALC', 'CALM', 'CAP', 'CARD', 'CARE', 'CAST', 'CHAT', 'CHIP', 'CITY',
  'CLEAR', 'CLICK', 'CLIP', 'CLOUD', 'CLUB', 'COACH', 'CODE', 'COLOR', 'CORE', 'CRAFT',
  'CRISP', 'CYCLE', 'DAILY', 'DASH', 'DATA', 'DEEP', 'DESK', 'DIAL', 'DIVE', 'DOC',
  'DOT', 'DREAM', 'DRIVE', 'EARLY', 'EARTH', 'EDGE', 'EDIT', 'EMBER', 'EPIC', 'EQUAL',
  'EVENT', 'EXCEL', 'FACT', 'FAIR', 'FAST', 'FETCH', 'FIELD', 'FIRE', 'FIRST', 'FIT',
  'FIX', 'FLAG', 'FLASH', 'FLEX', 'FLIP', 'FLOAT', 'FLOW', 'FLU', 'FLY', 'FOCUS',
  'FOLD', 'FORM', 'FRAME', 'FRESH', 'FRONT', 'FUEL', 'FUN', 'FUSE', 'GAIN', 'GATE',
  'GEAR', 'GEM', 'GET', 'GIFT', 'GLAD', 'GLEAM', 'GLOW', 'GOAL', 'GOLD', 'GOOD',
  'GRACE', 'GRAPH', 'GREAT', 'GREEN', 'GRID', 'GROW', 'GUIDE', 'HABIT', 'HALO', 'HAPPY',
  'HASH', 'HEART', 'HELP', 'HERO', 'HIGH', 'HIT', 'HIVE', 'HOME', 'HOPE', 'HOST',
  'HUB', 'HUMAN', 'ICE', 'ICON', 'IDEA', 'IMAGE', 'INDEX', 'INFO', 'INK', 'INPUT',
  'ITEM', 'JAM', 'JET', 'JOIN', 'JOLT', 'JOY', 'JUDGE', 'JUMP', 'KEEP', 'KEY',
  'KIND', 'KIT', 'KNOW', 'LAB', 'LABEL', 'LANE', 'LAUNCH', 'LAYER', 'LEAD', 'LEAF',
  'LEAP', 'LEARN', 'LED', 'LENS', 'LEVEL', 'LIFE', 'LIFT', 'LIGHT', 'LIMIT', 'LINE',
  'LINK', 'LIST', 'LIVE', 'LOAD', 'LOCAL', 'LOCK', 'LOG', 'LOGIC', 'LOOP', 'LUCK',
  'LUMI', 'MAGIC', 'MAIL', 'MAIN', 'MAKE', 'MAKER', 'MAP', 'MARK', 'MATCH', 'MAX',
  'MERGE', 'MESH', 'METAL', 'MIND', 'MINT', 'MIX', 'MODE', 'MODEL', 'MOON', 'MOUNT',
  'MOVE', 'MUSIC', 'NAME', 'NEAT', 'NET', 'NEW', 'NEXT', 'NICE', 'NINE', 'NODE',
  'NORTH', 'NOTE', 'NOTES', 'NOW', 'OAK', 'OASIS', 'ONE', 'OPEN', 'OPT', 'ORB',
  'ORDER', 'OWL', 'PACE', 'PACK', 'PAD', 'PAGE', 'PAIR', 'PANEL', 'PAPER', 'PATCH',
  'PATH', 'PAUSE', 'PEACE', 'PEAK', 'PEN', 'PHASE', 'PICK', 'PIN', 'PIPE', 'PIVOT',
  'PIXEL', 'PLAN', 'PLANE', 'PLANT', 'PLAY', 'PLOT', 'PLUS', 'POD', 'POINT', 'POP',
  'PORT', 'POST', 'POWER', 'PRESS', 'PRIME', 'PRINT', 'PRISM', 'PRO', 'PULSE', 'PURE',
  'PUSH', 'QUEST', 'QUICK', 'QUIET', 'QUIZ', 'RACE', 'RADAR', 'RADIO', 'RANGE', 'RANK',
  'RATE', 'RAY', 'REACH', 'READ', 'READY', 'REAL', 'RED', 'RESET', 'REST', 'RIG',
  'RING', 'RISE', 'RIVER', 'ROAD', 'ROCK', 'ROLE', 'ROOM', 'ROOT', 'ROUND', 'ROUTE',
  'RULE', 'RUN', 'SAFE', 'SAVE', 'SCALE', 'SCAN', 'SCENE', 'SCOPE', 'SCORE', 'SEAL',
  'SEED', 'SEEK', 'SELF', 'SEND', 'SENSE', 'SERVE', 'SET', 'SHAPE', 'SHARE', 'SHARP',
  'SHEET', 'SHIFT', 'SHINE', 'SHIP', 'SHOP', 'SHORT', 'SHOW', 'SIDE', 'SIGHT', 'SIGN',
  'SITE', 'SIZE', 'SKILL', 'SKIN', 'SKY', 'SLICE', 'SLIDE', 'SLOT', 'SMART', 'SMILE',
  'SNAP', 'SOAR', 'SOFT', 'SOLAR', 'SOLID', 'SOLO', 'SOLVE', 'SORT', 'SOUL', 'SOUND',
  'SPACE', 'SPAN', 'SPARK', 'SPEED', 'SPIN', 'SPINE', 'SPOT', 'STACK', 'STAGE', 'STAR',
  'START', 'STATE', 'STAY', 'STEAM', 'STEEL', 'STEP', 'STONE', 'STOP', 'STORE', 'STORY',
  'STYLE', 'SUGAR', 'SUIT', 'SUITE', 'SUN', 'SUPER', 'SURE', 'SWAP', 'SWEEP', 'SWIFT',
  'SWIM', 'SYNC', 'TAB', 'TABLE', 'TAG', 'TALE', 'TALK', 'TAP', 'TAPE', 'TASK',
  'TASTE', 'TEACH', 'TEAM', 'TEMPO', 'TEST', 'TEXT', 'THINK', 'TIDE', 'TIME', 'TIMER',
  'TIP', 'TITLE', 'TODAY', 'TOKEN', 'TOOL', 'TOP', 'TOPIC', 'TOUCH', 'TOUR', 'TRACE',
  'TRACK', 'TRADE', 'TRAIL', 'TRAIN', 'TREND', 'TRIM', 'TRUE', 'TRUTH', 'TRY', 'TUNE',
  'TURBO', 'TURN', 'UNION', 'UNIT', 'UNITY', 'UPPER', 'USE', 'USER', 'VALUE', 'VAN',
  'VAULT', 'VERSE', 'VIA', 'VIDEO', 'VIEW', 'VIGOR', 'VISIT', 'VITAL', 'VIVID', 'VOICE',
  'VOID', 'WAIT', 'WALK', 'WARM', 'WARP', 'WATCH', 'WATER', 'WAVE', 'WELL', 'WHEEL',
  'WHOLE', 'WIDE', 'WILD', 'WIN', 'WIRE', 'WISE', 'WISH', 'WORD', 'WORK', 'WORLD',
  'WRAP', 'WRITE', 'YARD', 'YEAR', 'YIELD', 'YOUTH', 'ZEN', 'ZERO', 'ZIP', 'ZONE',
  'ZOOM',
]);

export const WORD_BANKS: Record<ThemeId, Record<string, readonly string[]>> = {
  tech: {
    A: ['Adaptive', 'Agile', 'Automated', 'Asynchronous', 'Atomic', 'Accessible'],
    B: ['Binary', 'Balanced', 'Buffered', 'Built-in', 'Browser', 'Bandwidth'],
    C: ['Cloud', 'Compact', 'Core', 'Compiled', 'Connected', 'Cached'],
    D: ['Distributed', 'Dynamic', 'Digital', 'Direct', 'Deterministic', 'Debugged'],
    E: ['Efficient', 'Elastic', 'Encrypted', 'Edge', 'Event-driven', 'Embedded'],
    F: ['Fast', 'Flexible', 'Federated', 'Fault-tolerant', 'Fluid', 'Functional'],
    G: ['Graph', 'Granular', 'Global', 'Gateway', 'Guided', 'Generative'],
    H: ['Hybrid', 'Hardened', 'High-speed', 'Hosted', 'Hash', 'Heuristic'],
    I: ['Indexed', 'Instant', 'Interactive', 'Isolated', 'Intelligent', 'Integrated'],
    J: ['JSON', 'Joint', 'Just-in-time', 'Journaled', 'Jumpstart', 'Java'],
    K: ['Kernel', 'Keyed', 'Kubernetes', 'Kiosk', 'Kinetic', 'Keystore'],
    L: ['Local', 'Lightweight', 'Low-latency', 'Layered', 'Linked', 'Live'],
    M: ['Modular', 'Micro', 'Managed', 'Mesh', 'Memory-safe', 'Mobile'],
    N: ['Native', 'Neural', 'Networked', 'Node', 'Normalized', 'Non-blocking'],
    O: ['Offline', 'Open', 'Optimized', 'Orchestrated', 'Object', 'Observability'],
    P: ['Parallel', 'Portable', 'Private', 'Pipeline', 'Predictive', 'Protocol'],
    Q: ['Quick', 'Query', 'Queued', 'Quantum', 'Quality', 'Quorum'],
    R: ['Realtime', 'Reliable', 'Reactive', 'Resilient', 'Routed', 'Runtime'],
    S: ['Scalable', 'Secure', 'Smart', 'Streamlined', 'Synced', 'Serverless'],
    T: ['Typed', 'Threaded', 'Telemetry', 'Tokenized', 'Trusted', 'Turbo'],
    U: ['Unified', 'Utility', 'Ultra-fast', 'Universal', 'User-first', 'Upstream'],
    V: ['Vector', 'Verified', 'Versioned', 'Virtual', 'Volatile', 'Validated'],
    W: ['Web', 'Wireless', 'Worker', 'Webhook', 'Workflow', 'Workspace'],
    X: ['XML', 'X-ray', 'Xcode', 'X-axis', 'X-ref', 'X-factor'],
    Y: ['Yielding', 'YAML', 'Yarn', 'Yearly', 'Yottabyte', 'Yield'],
    Z: ['Zero-trust', 'Zip', 'Zoned', 'Zero-config', 'Zeta', 'Zoomed'],
  },
  business: {
    A: ['Actionable', 'Agile', 'Accountable', 'Aligned', 'Advisory', 'Asset'],
    B: ['Brand', 'Balanced', 'Benchmark', 'Bold', 'Bottom-line', 'Budget'],
    C: ['Customer', 'Core', 'Capital', 'Clear', 'Commercial', 'Collaborative'],
    D: ['Data-driven', 'Delivery', 'Disciplined', 'Direct', 'Deal', 'Demand'],
    E: ['Executive', 'Enterprise', 'Effective', 'Equity', 'Earnings', 'Efficient'],
    F: ['Financial', 'Focused', 'Forecast', 'Flexible', 'Founder', 'Frictionless'],
    G: ['Growth', 'Global', 'Governance', 'Goal', 'Guaranteed', 'Guidance'],
    H: ['High-impact', 'Hands-on', 'Holistic', 'Hiring', 'Hub', 'Horizon'],
    I: ['Impact', 'Insight', 'Investment', 'Integrated', 'Initiative', 'Innovative'],
    J: ['Joint', 'Journey', 'Justified', 'Judicious', 'Job-ready', 'Junction'],
    K: ['KPI', 'Key', 'Knowledge', 'Kickoff', 'Kanban', 'Keen'],
    L: ['Lean', 'Leadership', 'Lifecycle', 'Launch', 'Leverage', 'Loyalty'],
    M: ['Market', 'Measurable', 'Margin', 'Milestone', 'Managed', 'Mission'],
    N: ['Net', 'Next-gen', 'Negotiated', 'Network', 'North-star', 'Nimble'],
    O: ['Operational', 'Outcome', 'Optimal', 'Organic', 'Ownership', 'Objective'],
    P: ['Profit', 'Pipeline', 'Partner', 'Proactive', 'Performance', 'Pricing'],
    Q: ['Quarterly', 'Quality', 'Quick-win', 'Qualified', 'Quantified', 'Quota'],
    R: ['Revenue', 'Reliable', 'Retention', 'Roadmap', 'Results', 'Risk-aware'],
    S: ['Strategic', 'Scalable', 'Sustainable', 'Stakeholder', 'Shared', 'Simple'],
    T: ['Target', 'Transparent', 'Team', 'Trusted', 'Turnkey', 'Timely'],
    U: ['Unified', 'Upside', 'User-centric', 'Urgent', 'Unit', 'Utility'],
    V: ['Value', 'Venture', 'Velocity', 'Vision', 'Viable', 'Verified'],
    W: ['Winning', 'Workflow', 'Weekly', 'Wealth', 'Workforce', 'Worldwide'],
    X: ['X-factor', 'X-team', 'X-plan', 'X-rate', 'X-axis', 'X-market'],
    Y: ['Yield', 'Yearly', 'Yes-first', 'Yardstick', 'Youthful', 'Year-round'],
    Z: ['Zero-waste', 'Zealous', 'Zone', 'Zoom-out', 'Zenith', 'Zero-friction'],
  },
  creative: {
    A: ['Artistic', 'Ambient', 'Authentic', 'Atmospheric', 'Analog', 'Animated'],
    B: ['Bold', 'Bright', 'Bespoke', 'Branded', 'Balanced', 'Brushed'],
    C: ['Crafted', 'Color', 'Concept', 'Curated', 'Canvas', 'Cinema'],
    D: ['Dynamic', 'Design', 'Dream', 'Distinct', 'Dappled', 'Draft'],
    E: ['Expressive', 'Elegant', 'Editorial', 'Evocative', 'Electric', 'Ethereal'],
    F: ['Fluid', 'Fresh', 'Form', 'Framed', 'Fearless', 'Focal'],
    G: ['Glow', 'Graphic', 'Golden', 'Gesture', 'Gallery', 'Graceful'],
    H: ['Harmony', 'Handcrafted', 'Hue', 'Honest', 'Highlight', 'Horizon'],
    I: ['Imagined', 'Iconic', 'Inspired', 'Intuitive', 'Immersive', 'Ink'],
    J: ['Joyful', 'Jazz', 'Juxtaposed', 'Journey', 'Jewel', 'Journal'],
    K: ['Kinetic', 'Kaleidoscope', 'Keynote', 'Kindled', 'Kraft', 'Keen'],
    L: ['Luminous', 'Layered', 'Line', 'Lyrical', 'Living', 'Lens'],
    M: ['Minimal', 'Modern', 'Motion', 'Muse', 'Melodic', 'Mosaic'],
    N: ['Narrative', 'Nuanced', 'Noir', 'Novel', 'Natural', 'Neon'],
    O: ['Original', 'Organic', 'Open', 'Orbital', 'Opulent', 'Outlined'],
    P: ['Playful', 'Poetic', 'Palette', 'Prism', 'Pulse', 'Polished'],
    Q: ['Quirky', 'Quiet', 'Quintessential', 'Quartz', 'Quick-sketch', 'Quill'],
    R: ['Radiant', 'Rhythmic', 'Refined', 'Raw', 'Resonant', 'Ripple'],
    S: ['Story', 'Studio', 'Spark', 'Subtle', 'Sculpted', 'Signature'],
    T: ['Tactile', 'Timeless', 'Tone', 'Texture', 'Typographic', 'Twilight'],
    U: ['Unique', 'Unfiltered', 'Urban', 'Uplifting', 'Unified', 'Ultra'],
    V: ['Vivid', 'Visual', 'Velvet', 'Vibrant', 'Voice', 'Verse'],
    W: ['Warm', 'Whimsical', 'Woven', 'Wonder', 'Wild', 'Watercolor'],
    X: ['X-factor', 'Xylophone', 'Xerox', 'Xylograph', 'X-frame', 'Xeric'],
    Y: ['Youthful', 'Yearning', 'Yonder', 'Yellow', 'Yard', 'Yin'],
    Z: ['Zest', 'Zen', 'Zine', 'Zigzag', 'Zephyr', 'Zone'],
  },
  education: {
    A: ['Active', 'Analytical', 'Applied', 'Academic', 'Anchored', 'Adaptive'],
    B: ['Baseline', 'Balanced', 'Bridged', 'Brilliant', 'Bite-sized', 'Broad'],
    C: ['Conceptual', 'Critical', 'Clear', 'Collaborative', 'Creative', 'Curious'],
    D: ['Deep', 'Discovery', 'Directed', 'Diagnostic', 'Debate', 'Drafted'],
    E: ['Engaging', 'Evidence', 'Experiential', 'Explicit', 'Exam', 'Exploratory'],
    F: ['Focused', 'Foundational', 'Formative', 'Fluent', 'Feedback', 'Flexible'],
    G: ['Guided', 'Growth', 'Graded', 'Grounded', 'Group', 'Glossary'],
    H: ['Hands-on', 'Hypothesis', 'Honors', 'Habit', 'Helpful', 'Historic'],
    I: ['Inquiry', 'Iterative', 'Interactive', 'Independent', 'Insightful', 'Indexed'],
    J: ['Journal', 'Joint', 'Journey', 'Judgment', 'Junior', 'Jigsaw'],
    K: ['Knowledge', 'Key', 'Kinetic', 'Know-how', 'Kindled', 'Kept'],
    L: ['Learning', 'Logical', 'Lesson', 'Literacy', 'Lifelong', 'Lab'],
    M: ['Mastery', 'Methodical', 'Mindful', 'Mentor', 'Memory', 'Model'],
    N: ['Notes', 'Nuanced', 'Numeric', 'Narrative', 'Navigator', 'Next-step'],
    O: ['Objective', 'Open', 'Organized', 'Oral', 'Outcome', 'Observed'],
    P: ['Practice', 'Peer', 'Problem-solving', 'Progressive', 'Primary', 'Proof'],
    Q: ['Question', 'Quiz', 'Qualitative', 'Quantitative', 'Quick-recall', 'Quest'],
    R: ['Recall', 'Reflective', 'Research', 'Reading', 'Rubric', 'Review'],
    S: ['Study', 'Structured', 'Scaffolded', 'Spaced', 'Skill', 'Summary'],
    T: ['Thinking', 'Tutor', 'Topic', 'Tested', 'Theoretical', 'Transfer'],
    U: ['Understanding', 'Unified', 'Uncovered', 'Useful', 'Universal', 'Updated'],
    V: ['Visual', 'Verbal', 'Vocabulary', 'Verified', 'Versatile', 'Vital'],
    W: ['Workshop', 'Writing', 'Wisdom', 'Weekly', 'Working', 'Whole-child'],
    X: ['X-axis', 'X-ray', 'X-check', 'X-quiz', 'X-note', 'Xylophone'],
    Y: ['Yearly', 'Yield', 'Yes-check', 'Young-learner', 'Yardstick', 'Youth'],
    Z: ['Zone', 'Zero-gap', 'Zoom-in', 'Zeal', 'Zenith', 'Zippy'],
  },
  health: {
    A: ['Active', 'Aerobic', 'Alert', 'Aligned', 'Adaptive', 'Abundant'],
    B: ['Breath', 'Balanced', 'Brisk', 'Body', 'Biometric', 'Breathe'],
    C: ['Calm', 'Care', 'Core', 'Cardio', 'Centered', 'Consistent'],
    D: ['Daily', 'Deep', 'Digestive', 'Dynamic', 'Detox', 'Discipline'],
    E: ['Energy', 'Endurance', 'Equilibrium', 'Essential', 'Elevated', 'Ease'],
    F: ['Fit', 'Flexible', 'Focused', 'Fuel', 'Fresh', 'Functional'],
    G: ['Gentle', 'Grounded', 'Glow', 'Goal', 'Grateful', 'Guided'],
    H: ['Habit', 'Hydration', 'Holistic', 'Healthy', 'Heart', 'Harmony'],
    I: ['Inner', 'Immune', 'Intentional', 'Invigorating', 'Integral', 'Inspired'],
    J: ['Joyful', 'Joint', 'Juice', 'Journey', 'Just-right', 'Juvenile'],
    K: ['Kind', 'Kinetic', 'Kickstart', 'Kettle', 'Keen', 'Keep-moving'],
    L: ['Light', 'Longevity', 'Listen', 'Lively', 'Low-stress', 'Limber'],
    M: ['Mindful', 'Mobility', 'Movement', 'Morning', 'Metabolic', 'Measured'],
    N: ['Nourish', 'Natural', 'Nutrition', 'Neural', 'Nightly', 'Nimble'],
    O: ['Optimal', 'Outdoor', 'Oxygen', 'Organic', 'Open', 'On-track'],
    P: ['Posture', 'Peaceful', 'Preventive', 'Pulse', 'Paced', 'Protein'],
    Q: ['Quiet', 'Quality', 'Quick-reset', 'Quenched', 'Quiescent', 'Quicken'],
    R: ['Recovery', 'Rest', 'Resilience', 'Routine', 'Renewed', 'Rhythmic'],
    S: ['Sleep', 'Strength', 'Stretch', 'Steady', 'Self-care', 'Sunlight'],
    T: ['Tone', 'Tranquil', 'Training', 'Thrive', 'Timely', 'Tonic'],
    U: ['Uplifting', 'Unwind', 'Upbeat', 'Unified', 'Unhurried', 'Useful'],
    V: ['Vitality', 'Vigorous', 'Vital', 'Vegan', 'Vibrant', 'Vagal'],
    W: ['Wellness', 'Walk', 'Whole', 'Warm-up', 'Water', 'Well-being'],
    X: ['X-factor', 'X-stretch', 'X-flow', 'X-balance', 'Xeric', 'X-zen'],
    Y: ['Yoga', 'Youthful', 'Yielding', 'Yes-day', 'Yearly-check', 'Yummy'],
    Z: ['Zen', 'Zest', 'Zone-two', 'Zero-burnout', 'Zing', 'Zoom-out'],
  },
};

function stripDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/ł/g, 'l')
    .replace(/Ł/g, 'L')
    .replace(/ß/g, 'ss');
}

export function normalizeLetters(input: string): string {
  return stripDiacritics(input)
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
}

export function tokenizePhrase(phrase: string): string[] {
  const cleaned = phrase
    .replace(/[-_/]+/g, ' ')
    .replace(/[^\p{L}\p{N}\s']/gu, ' ')
    .trim();
  if (!cleaned) return [];
  return cleaned
    .split(/\s+/)
    .map((word) => word.replace(/^'+|'+$/g, ''))
    .filter((word) => normalizeLetters(word).length > 0);
}

function isVowelAt(letters: string, index: number): boolean {
  const ch = letters[index];
  if (ch === 'A' || ch === 'E' || ch === 'I' || ch === 'O' || ch === 'U') {
    return true;
  }
  if (ch === 'Y' && index > 0) {
    return true;
  }
  return false;
}

export function computeGrade(overall: number): Grade {
  if (overall >= 88) return 'S';
  if (overall >= 75) return 'A';
  if (overall >= 60) return 'B';
  if (overall >= 45) return 'C';
  return 'D';
}

export function scoreAcronym(rawCode: string): ScoreBreakdown {
  const letters = normalizeLetters(rawCode);
  const len = letters.length;

  if (len === 0) {
    return {
      overall: 0,
      pronounceability: 0,
      lengthScore: 0,
      vowelBalance: 0,
      cleanliness: 0,
      vowelRatio: 0,
      vowels: 0,
      consonants: 0,
      hasAlternation: false,
      cvPattern: '',
      matchedCommonWord: null,
      grade: 'D',
    };
  }

  let cvPattern = '';
  let vowels = 0;
  let consonants = 0;
  for (let i = 0; i < len; i += 1) {
    if (isVowelAt(letters, i)) {
      cvPattern += 'V';
      vowels += 1;
    } else {
      cvPattern += 'C';
      consonants += 1;
    }
  }

  const vowelRatio = vowels / len;

  // Pronounceability heuristic (0-100)
  let pron = 52;
  let transitions = 0;
  let maxConsonantRun = 0;
  let currentConsonantRun = 0;
  let maxVowelRun = 0;
  let currentVowelRun = 0;

  for (let i = 0; i < len; i += 1) {
    if (cvPattern[i] === 'C') {
      currentConsonantRun += 1;
      currentVowelRun = 0;
      if (currentConsonantRun > maxConsonantRun) maxConsonantRun = currentConsonantRun;
    } else {
      currentVowelRun += 1;
      currentConsonantRun = 0;
      if (currentVowelRun > maxVowelRun) maxVowelRun = currentVowelRun;
    }
    if (i > 0 && cvPattern[i] !== cvPattern[i - 1]) {
      transitions += 1;
    }
  }

  if (len > 1) {
    const transitionRatio = transitions / (len - 1);
    pron += Math.round(transitionRatio * 34);
  }

  const hasAlternation = len >= 2 && transitions >= Math.max(1, Math.floor((len - 1) * 0.6));

  for (let i = 0; i < len - 1; i += 1) {
    const bigram = letters.slice(i, i + 2);
    if (PLEASANT_BIGRAMS.has(bigram)) {
      pron += 5;
    }
  }

  if (len >= 2) {
    const startBigram = letters.slice(0, 2);
    if (AWKWARD_INITIAL_BIGRAMS.has(startBigram)) pron -= 18;
    if (startBigram[0] === startBigram[1] && cvPattern[0] === 'C') pron -= 14;
    if (letters[0] === 'Q' && letters[1] !== 'U') pron -= 16;
    if (letters[0] === 'X' && cvPattern[1] === 'C') pron -= 12;
  }

  if (vowels === 0 && len >= 2) pron -= 28;
  if (maxConsonantRun >= 3) pron -= 14 * (maxConsonantRun - 2);
  if (maxVowelRun >= 3) pron -= 10 * (maxVowelRun - 2);
  if (len >= 2 && vowels >= 1 && consonants >= 1) pron += 6;

  const pronounceability = Math.max(0, Math.min(100, Math.round(pron)));

  // Length score (sweet spot: 3-5 chars)
  let lengthScore = 25;
  if (len >= 3 && len <= 5) {
    lengthScore = 100;
  } else if (len === 2 || len === 6) {
    lengthScore = 85;
  } else if (len === 7) {
    lengthScore = 70;
  } else if (len === 8) {
    lengthScore = 55;
  } else if (len === 1 || len === 9 || len === 10) {
    lengthScore = 40;
  }

  // Vowel balance (ideal ratio: 0.25 - 0.55)
  let vowelBalance = 100;
  if (vowels === 0) {
    vowelBalance = 20;
  } else if (consonants === 0) {
    vowelBalance = 35;
  } else if (vowelRatio < 0.25) {
    vowelBalance = Math.round(20 + (vowelRatio / 0.25) * 80);
  } else if (vowelRatio > 0.55) {
    vowelBalance = Math.round(35 + ((1 - vowelRatio) / 0.45) * 65);
  }
  vowelBalance = Math.max(0, Math.min(100, vowelBalance));

  // Cleanliness / orthographic readability
  let clean = 100;
  let rareCount = 0;
  for (let i = 0; i < len; i += 1) {
    const ch = letters[i];
    if (ch === 'Q' || ch === 'X' || ch === 'Z' || ch === 'J') {
      rareCount += 1;
    }
    if (i > 0 && letters[i] === letters[i - 1]) {
      clean -= 10;
    }
  }
  if (rareCount > 1) {
    clean -= (rareCount - 1) * 10;
  }
  const hasNonAlpha = /[^A-Za-z]/.test(rawCode);
  if (hasNonAlpha) {
    clean -= 10;
  }
  const cleanliness = Math.max(0, Math.min(100, Math.round(clean)));

  const overall = Math.max(
    0,
    Math.min(
      100,
      Math.round(pronounceability * 0.4 + lengthScore * 0.25 + vowelBalance * 0.2 + cleanliness * 0.15),
    ),
  );

  const matchedCommonWord = len >= 3 && COMMON_WORDS.has(letters) ? letters : null;

  return {
    overall,
    pronounceability,
    lengthScore,
    vowelBalance,
    cleanliness,
    vowelRatio,
    vowels,
    consonants,
    hasAlternation,
    cvPattern,
    matchedCommonWord,
    grade: computeGrade(overall),
  };
}

function makeSyllableSegment(word: string): string {
  const letters = normalizeLetters(word);
  if (letters.length <= 2) return letters;
  const firstTwo = letters.slice(0, 2);
  if (isVowelAt(letters, 1) || !isVowelAt(letters, 0)) {
    return firstTwo;
  }
  return firstTwo;
}

function buildVowelAssistSegments(words: string[]): string[] {
  const segments = words.map((w) => normalizeLetters(w).slice(0, 1));
  const rawCode = segments.join('');
  if (rawCode.split('').some((ch, idx) => isVowelAt(rawCode, idx))) {
    // Still try a crisp vowel addition on the longest word if vowel ratio is very low
    const vowelCount = rawCode.split('').filter((ch, idx) => isVowelAt(rawCode, idx)).length;
    if (vowelCount / rawCode.length >= 0.22) {
      return segments;
    }
  }

  let bestIndex = -1;
  let bestLen = 0;
  for (let i = 0; i < words.length; i += 1) {
    const clean = normalizeLetters(words[i]);
    if (clean.length >= 2 && isVowelAt(clean, 1) && clean.length > bestLen) {
      bestLen = clean.length;
      bestIndex = i;
    }
  }
  if (bestIndex >= 0) {
    segments[bestIndex] = normalizeLetters(words[bestIndex]).slice(0, 2);
  }
  return segments;
}

export function generateAcronymCandidates(
  phrase: string,
  customSelected?: readonly boolean[],
): Result<{ words: string[]; stopwordFlags: boolean[]; candidates: AcronymCandidate[] }> {
  const trimmed = phrase.trim();
  if (!trimmed) {
    return { ok: false, error: 'PHRASE_EMPTY' };
  }
  if (phrase.length > MAX_PHRASE_LENGTH) {
    return { ok: false, error: 'PHRASE_TOO_LONG' };
  }

  const words = tokenizePhrase(trimmed);
  if (words.length === 0) {
    return { ok: false, error: 'PHRASE_EMPTY' };
  }
  if (words.length > MAX_PHRASE_WORDS) {
    return { ok: false, error: 'TOO_MANY_WORDS' };
  }

  const stopwordFlags = words.map((w) => STOPWORDS.has(stripDiacritics(w).toLowerCase()));
  const contentWords = words.filter((_, idx) => !stopwordFlags[idx]);
  const effectiveContentWords = contentWords.length > 0 ? contentWords : words;

  const candidates: AcronymCandidate[] = [];
  const seenCodes = new Set<string>();

  const pushCandidate = (
    style: AcronymStyle,
    sourceWords: string[],
    takenSegments: string[],
  ) => {
    const code = takenSegments.join('').toUpperCase();
    if (!code || seenCodes.has(code)) return;
    seenCodes.add(code);
    candidates.push({
      id: `${style}-${code}`,
      style,
      code,
      letters: code.split(''),
      sourceWords,
      takenSegments,
      scores: scoreAcronym(code),
    });
  };

  // 1. Initials Only (every word)
  pushCandidate(
    'initials',
    words,
    words.map((w) => normalizeLetters(w).slice(0, 1)),
  );

  // 2. Skip Stopwords
  pushCandidate(
    'skipStopwords',
    effectiveContentWords,
    effectiveContentWords.map((w) => normalizeLetters(w).slice(0, 1)),
  );

  // 3. Vowel-Assisted (adds a natural 2nd-letter vowel to consonant-heavy names)
  const assistSegments = buildVowelAssistSegments(effectiveContentWords);
  pushCandidate('vowelAssist', effectiveContentWords, assistSegments);

  // 4. 2-Letter Syllabic Blend / Portmanteau (capped at 4 words so length stays readable)
  const syllabicSource = effectiveContentWords.slice(0, 4);
  const syllabicSegments = syllabicSource.map((w) => makeSyllableSegment(w));
  pushCandidate('syllabic', syllabicSource, syllabicSegments);

  // 5. Custom per-word toggle candidate
  if (customSelected && customSelected.length === words.length) {
    const pickedWords = words.filter((_, idx) => customSelected[idx]);
    if (pickedWords.length > 0) {
      pushCandidate(
        'custom',
        pickedWords,
        pickedWords.map((w) => normalizeLetters(w).slice(0, 1)),
      );
    }
  }

  return {
    ok: true,
    data: {
      words,
      stopwordFlags,
      candidates,
    },
  };
}

// Seeded PRNG (mulberry32)
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(input: string): number {
  let hash = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
}

export function getAlternativesForLetter(theme: ThemeId, letter: string): string[] {
  const upper = letter.toUpperCase();
  const bank = WORD_BANKS[theme][upper];
  return bank ? [...bank] : [];
}

export type SlotOverride = {
  word: string;
  locked?: boolean;
  custom?: boolean;
};

export function generateBackronym(
  targetWord: string,
  theme: ThemeId,
  seed: number,
  overrides?: Record<number, SlotOverride>,
): Result<BackronymResult> {
  const trimmed = targetWord.trim();
  if (!trimmed) {
    return { ok: false, error: 'WORD_EMPTY' };
  }

  const normalized = stripDiacritics(trimmed).toUpperCase();
  if (!/^[A-Z]+$/.test(normalized)) {
    return { ok: false, error: 'WORD_INVALID_CHARS' };
  }
  if (normalized.length < MIN_TARGET_LENGTH) {
    return { ok: false, error: 'WORD_TOO_SHORT' };
  }
  if (normalized.length > MAX_TARGET_LENGTH) {
    return { ok: false, error: 'WORD_TOO_LONG' };
  }

  const safeSeed = Number.isFinite(seed) ? Math.floor(seed) : 1;
  const rng = mulberry32(hashString(`${normalized}|${theme}|${safeSeed}`));
  const usedWords = new Set<string>();

  const slots: WordSlot[] = [];
  for (let i = 0; i < normalized.length; i += 1) {
    const letter = normalized[i];
    const alternatives = getAlternativesForLetter(theme, letter);
    const override = overrides?.[i];

    if (override && override.locked) {
      const cleanWord = override.word.trim();
      if (cleanWord.length > MAX_CUSTOM_WORD_LENGTH) {
        return { ok: false, error: 'CUSTOM_WORD_TOO_LONG' };
      }
      if (cleanWord.length > 0) {
        usedWords.add(cleanWord.toLowerCase());
        slots.push({
          index: i,
          letter,
          word: cleanWord,
          locked: true,
          custom: Boolean(override.custom),
          alternatives,
        });
        continue;
      }
    }

    const pool = alternatives.filter((w) => !usedWords.has(w.toLowerCase()));
    const pickFrom = pool.length > 0 ? pool : alternatives;
    const picked =
      pickFrom.length > 0
        ? pickFrom[Math.floor(rng() * pickFrom.length)]
        : letter;
    usedWords.add(picked.toLowerCase());

    slots.push({
      index: i,
      letter,
      word: picked,
      locked: false,
      custom: false,
      alternatives,
    });
  }

  return {
    ok: true,
    data: {
      targetWord: trimmed,
      normalizedWord: normalized,
      theme,
      seed: safeSeed,
      slots,
      expansion: slots.map((s) => s.word).join(' '),
      scores: scoreAcronym(normalized),
    },
  };
}

export function addToShortlist(
  list: readonly ShortlistItem[],
  item: ShortlistItem,
): Result<ShortlistItem[]> {
  const exists = list.some(
    (entry) =>
      entry.kind === item.kind &&
      entry.code === item.code &&
      entry.expansion.toLowerCase() === item.expansion.toLowerCase(),
  );
  if (exists) {
    return { ok: true, data: [...list] };
  }
  if (list.length >= MAX_SHORTLIST_SIZE) {
    return { ok: false, error: 'SHORTLIST_FULL' };
  }
  return { ok: true, data: [item, ...list] };
}

export function removeFromShortlist(
  list: readonly ShortlistItem[],
  id: string,
): ShortlistItem[] {
  return list.filter((entry) => entry.id !== id);
}

function csvCell(value: string): string {
  const needsQuotes = /[",\r\n]/.test(value);
  const escaped = value.replaceAll('"', '""');
  return needsQuotes ? `"${escaped}"` : escaped;
}

export function formatShortlistTxt(list: readonly ShortlistItem[]): string {
  return list
    .map((item) => {
      const themeTag = item.theme ? ` [${item.theme}]` : '';
      return `${item.code} — ${item.expansion} (${item.overallScore}/100, ${item.grade})${themeTag}`;
    })
    .join('\n');
}

export function formatShortlistCsv(list: readonly ShortlistItem[]): string {
  const header = 'Kind,Acronym,Expansion,Theme,Score,Grade';
  const rows = list.map((item) =>
    [
      csvCell(item.kind),
      csvCell(item.code),
      csvCell(item.expansion),
      csvCell(item.theme ?? ''),
      String(item.overallScore),
      csvCell(item.grade),
    ].join(','),
  );
  return [header, ...rows].join('\n');
}
