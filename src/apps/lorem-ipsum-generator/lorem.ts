export type ThemeId = 'latin' | 'saas' | 'coffee' | 'startup' | 'editorial' | 'vietnamese';
export type Unit = 'paragraphs' | 'sentences' | 'words' | 'list';
export type LengthPreset = 'short' | 'medium' | 'long';
export type OutputFormat = 'plain' | 'html' | 'markdown';

export type LoremOptions = {
  theme: ThemeId;
  unit: Unit;
  amount: number;
  length: LengthPreset;
  format: OutputFormat;
  startWithClassic: boolean;
  includeSubheadings: boolean;
  seed: number;
};

export type LoremStats = {
  words: number;
  characters: number;
  sentences: number;
  readingSeconds: number;
};

export type LoremBlock =
  | { type: 'heading'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; items: string[] };

export type LoremError =
  | 'invalid-amount'
  | 'invalid-seed'
  | 'invalid-theme'
  | 'invalid-unit'
  | 'invalid-length'
  | 'invalid-format';

export type LoremResult =
  | {
      ok: true;
      text: string;
      plainText: string;
      htmlText: string;
      markdownText: string;
      blocks: LoremBlock[];
      stats: LoremStats;
      seed: number;
      extension: 'txt' | 'html' | 'md';
      mimeType: 'text/plain' | 'text/html' | 'text/markdown';
    }
  | {
      ok: false;
      error: LoremError;
    };

export const MAX_SEED = 4294967295;
export const DEFAULT_SEED = 42;
export const READING_WPM = 200;

export const CLASSIC_OPENING_SENTENCE =
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.';

export const CLASSIC_OPENING_LIST_ITEM =
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit.';

export const THEME_IDS: readonly ThemeId[] = [
  'latin',
  'saas',
  'coffee',
  'startup',
  'editorial',
  'vietnamese',
];

export const UNIT_IDS: readonly Unit[] = ['paragraphs', 'sentences', 'words', 'list'];
export const LENGTH_IDS: readonly LengthPreset[] = ['short', 'medium', 'long'];
export const FORMAT_IDS: readonly OutputFormat[] = ['plain', 'html', 'markdown'];

export const UNIT_BOUNDS: Record<Unit, { min: number; max: number; defaultAmount: number }> = {
  paragraphs: { min: 1, max: 50, defaultAmount: 3 },
  sentences: { min: 1, max: 100, defaultAmount: 6 },
  words: { min: 5, max: 1000, defaultAmount: 50 },
  list: { min: 1, max: 50, defaultAmount: 5 },
};

export const DEFAULT_OPTIONS: LoremOptions = {
  theme: 'latin',
  unit: 'paragraphs',
  amount: 3,
  length: 'medium',
  format: 'plain',
  startWithClassic: true,
  includeSubheadings: false,
  seed: DEFAULT_SEED,
};

type ThemeBank = {
  words?: readonly string[];
  headings: readonly string[];
  shortSentences: readonly string[];
  sentences: readonly string[];
  extensions: readonly string[];
  listItems: readonly string[];
};

const LATIN_WORDS: readonly string[] = [
  'lorem', 'ipsum', 'dolor', 'sit', 'amet', 'consectetur', 'adipiscing', 'elit', 'sed', 'do',
  'eiusmod', 'tempor', 'incididunt', 'ut', 'labore', 'et', 'dolore', 'magna', 'aliqua', 'enim',
  'ad', 'minim', 'veniam', 'quis', 'nostrud', 'exercitation', 'ullamco', 'laboris', 'nisi',
  'aliquip', 'ex', 'ea', 'commodo', 'consequat', 'duis', 'aute', 'irure', 'in', 'reprehenderit',
  'voluptate', 'velit', 'esse', 'cillum', 'fugiat', 'nulla', 'pariatur', 'excepteur', 'sint',
  'occaecat', 'cupidatat', 'non', 'proident', 'sunt', 'culpa', 'qui', 'officia', 'deserunt',
  'mollit', 'anim', 'id', 'est', 'laborum', 'vitae', 'dicta', 'explicabo', 'nemo', 'ipsam',
  'quia', 'voluptas', 'aspernatur', 'odit', 'fugit', 'consequuntur', 'magni', 'dolores', 'eos',
  'ratione', 'sequi', 'nesciunt', 'neque', 'porro', 'quisquam', 'dolorem', 'adipisci', 'numquam',
  'eius', 'modi', 'tempora', 'incidunt', 'magnam', 'aliquam', 'quaerat', 'voluptatem',
  'praesentium', 'sapiente', 'delectus', 'reiciendis', 'maiores', 'alias', 'perferendis',
];

const THEME_BANKS: Record<ThemeId, ThemeBank> = {
  latin: {
    words: LATIN_WORDS,
    headings: [
      'De finibus bonorum',
      'Ut enim ad minima',
      'Nemo enim ipsam',
      'Quis autem vel',
      'Neque porro quisquam',
      'Sed ut perspiciatis',
      'At vero eos',
      'Temporibus autem quibusdam',
      'Nam libero tempore',
      'Itaque earum rerum',
      'Similique sunt culpa',
      'Harum quidem rerum',
    ],
    shortSentences: [],
    sentences: [],
    extensions: [],
    listItems: [
      'Consectetur adipiscing elit sed do eiusmod tempor.',
      'Ut enim ad minim veniam quis nostrud exercitation.',
      'Duis aute irure dolor in reprehenderit in voluptate.',
      'Excepteur sint occaecat cupidatat non proident.',
      'Nemo enim ipsam voluptatem quia voluptas sit.',
      'Neque porro quisquam est qui dolorem ipsum.',
      'Quis autem vel eum iure reprehenderit qui.',
      'Sed ut perspiciatis unde omnis iste natus error.',
      'At vero eos et accusamus et iusto odio.',
      'Nam libero tempore cum soluta nobis est eligendi.',
      'Temporibus autem quibusdam et aut officiis debitis.',
      'Itaque earum rerum hic tenetur a sapiente delectus.',
    ],
  },
  saas: {
    headings: [
      'Streamlined team onboarding',
      'Real-time workspace insights',
      'Role-based access controls',
      'Automated weekly summaries',
      'Flexible billing and seats',
      'Unified notification center',
      'Custom workflow triggers',
      'Built for distributed teams',
      'Instant audit history',
      'Reliable cloud sync',
      'Simple integration setup',
      'Faster approval cycles',
    ],
    shortSentences: [
      'Invite teammates with one link.',
      'Every update syncs across devices instantly.',
      'Filters save right to your sidebar.',
      'Permissions adapt as your team grows.',
      'Exports run smoothly in the background.',
      'Drafts remain private until you publish.',
      'Clear status badges prevent missed deadlines.',
      'Billing scales cleanly with active seats.',
      'Keyboard shortcuts keep navigation brisk.',
      'Archived projects stay searchable for years.',
      'Alerts arrive only when action matters.',
      'Templates eliminate repetitive setup tasks.',
    ],
    sentences: [
      'Teams organize daily deliverables inside shared workspaces without losing track of ownership.',
      'Live activity feeds summarize meaningful progress so managers can skip redundant status calls.',
      'Granular role settings let administrators grant view, comment, or edit rights per folder.',
      'Scheduled digests bundle key metrics, open blockers, and upcoming milestones every Monday morning.',
      'Smart search indexes documents, tags, and discussion threads in under a second.',
      'Integrations connect directly to calendars, chat channels, and issue trackers with minimal setup.',
      'Version history captures every revision automatically so teams can restore earlier drafts safely.',
      'Usage dashboards highlight adoption trends across departments while keeping individual data private.',
      'Custom approval rules route invoices and design reviews to the right stakeholder automatically.',
      'Responsive layouts keep tables, charts, and comments readable on phones and wide monitors.',
      'Dedicated sandbox environments let admins test workflow changes before rolling them out.',
      'Built-in reminders nudge owners gently before reviews stall or renewal windows close.',
      'Bulk editing actions help operations teams update labels, assignees, and due dates quickly.',
      'Single sign-on connects with existing identity providers to keep access policies consistent.',
      'Transparent audit logs record permission updates and exports for effortless compliance reviews.',
      'Customer portals share project timelines externally without exposing internal notes.',
    ],
    extensions: [
      'while keeping the interface uncluttered.',
      'so every contributor stays aligned.',
      'even across multiple time zones.',
      'with zero manual spreadsheet work.',
      'before small bottlenecks slow delivery.',
      'from initial kickoff through final launch.',
    ],
    listItems: [
      'Create shared boards with custom stages and tags.',
      'Assign owners, reviewers, and clear target dates.',
      'Automate recurring checklists for weekly releases.',
      'Export clean CSV and PDF reports anytime.',
      'Manage single sign-on and granular team roles.',
      'Track workspace activity in a searchable audit log.',
      'Connect calendar alerts and chat notifications.',
      'Archive finished projects without losing history.',
      'Preview mobile and desktop layouts side by side.',
      'Standardize onboarding with reusable templates.',
    ],
  },
  coffee: {
    headings: [
      'Small-batch morning roasts',
      'Naturally leavened pastry table',
      'Single-origin pour-over bar',
      'Seasonal bakery pairings',
      'Notes from the tasting room',
      'Warm neighborhood ritual',
      'Fresh stone-milled flour',
      'Slow cold-brew extraction',
      'Cardamom and brown butter',
      'From harvest to cup',
      'Weekend baking schedule',
      'House syrups and spices',
    ],
    shortSentences: [
      'Fresh loaves leave the oven at dawn.',
      'The espresso pulls smooth and velvety.',
      'Cardamom aroma drifts past the front door.',
      'Oat milk steams to a glossy microfoam.',
      'Each pour-over highlights bright citrus notes.',
      'Croissant layers shatter gently with every bite.',
      'Beans rest three days after roasting.',
      'Sea salt balances the dark chocolate crumb.',
      'Wooden counters glow in morning sunlight.',
      'Warm brioche pairs effortlessly with filter coffee.',
      'Small lots rotate with the harvest season.',
      'Honey glaze cools over flaky morning buns.',
    ],
    sentences: [
      'Our roaster checks drum temperature by ear and sight to protect delicate floral sweetness.',
      'Country sourdough ferments slowly overnight using heritage rye starter and stone-milled wheat.',
      'Washed highland coffees brew cleanly with crisp notes of bergamot, white peach, and toasted almond.',
      'Bakers laminate cultured butter into cold dough three times before shaping each morning tray.',
      'The cortado settles at a balanced ratio where sweet espresso shines through silky steamed milk.',
      'Seasonal fruit galettes feature tart plums, thyme sugar, and a golden buckwheat crust.',
      'Baristas dial in the grinder twice before opening to keep extraction steady as humidity shifts.',
      'Toasted sesame cookies offer a nutty snap alongside a chilled glass of slow-steeped cold brew.',
      'Paper bags stamped with the roast date line the oak shelf beside ceramic pouring kettles.',
      'Brown butter cinnamon rolls come out warm every hour until the afternoon tray sells out.',
      'Direct relationships with small farms help fund shade-grown canopies and careful drying beds.',
      'A dusting of cocoa crowns the tiramisu slice made with freshly pulled house-blend espresso.',
      'Regulars claim the sunny window bench to linger over flaky kouign-amann and handwritten menus.',
      'Filtered water tuned for light acidity brings out honeyed sweetness in every single-origin cup.',
      'Leftover day-old baguettes turn into crisp almond bostock soaked lightly in orange blossom syrup.',
      'Gentle roasting highlights natural caramel sugars rather than heavy smoke or bitter edges.',
    ],
    extensions: [
      'served warm from the marble counter.',
      'ideal for a slow weekend morning.',
      'finished with a whisper of sea salt.',
      'roasted lightly to keep every note bright.',
      'best enjoyed alongside good conversation.',
      'prepared fresh in small daily batches.',
    ],
    listItems: [
      'Washed Ethiopian pour-over with jasmine and peach.',
      'Country sourdough boule with blistered crisp crust.',
      'Flaky cardamom bun glazed with raw pearl sugar.',
      'House espresso pulled for milk or black drinks.',
      'Brown butter chocolate chip cookie with flaky salt.',
      'Seasonal plum and buckwheat rustic galette.',
      'Slow-steeped cold brew over crystal clear ice.',
      'Toasted almond bostock brushed with citrus syrup.',
      'Honey oat latte finished with light microfoam.',
      'Seeded rye loaf sliced thick for morning toast.',
    ],
  },
  startup: {
    headings: [
      'Architecture built to scale',
      'Shipping with fast feedback',
      'Observability from day one',
      'Pragmatic engineering culture',
      'Developer velocity at core',
      'Closing the product loop',
      'Zero-downtime deployments',
      'Lean experimentation cadence',
      'Resilient API foundations',
      'Listening to early adopters',
      'Clear quarterly bets',
      'Reducing operational drag',
    ],
    shortSentences: [
      'Ship small changes behind feature flags.',
      'Latency stays predictable under peak load.',
      'Telemetry answers questions before alerts fire.',
      'Short pull requests keep reviews sharp.',
      'Clear contracts stabilize every public API.',
      'Rollback scripts run in under thirty seconds.',
      'Customer interviews guide our next sprint.',
      'Automated checks catch regressions early.',
      'Simple systems age better than clever ones.',
      'Documentation ships alongside every release.',
      'Error budgets balance speed with reliability.',
      'Direct ownership shortens incident recovery.',
    ],
    sentences: [
      'Small cross-functional squads pair product designers with backend engineers from discovery through launch.',
      'Incremental rollouts expose new endpoints to internal traffic first before reaching paying accounts.',
      'Structured logs and distributed traces pinpoint slow database queries in minutes instead of hours.',
      'Weekly changelog notes celebrate tangible improvements shipped for builders using the platform daily.',
      'Idempotent webhook handlers prevent duplicate billing events when flaky networks retry delivery.',
      'Design docs stay concise, focusing on trade-offs, failure modes, and concrete success metrics.',
      'Synthetic monitors probe critical signup and checkout paths around the clock from multiple regions.',
      'Queue workers scale horizontally during traffic spikes while preserving strict ordering per tenant.',
      'Tight feedback loops turn support tickets directly into prioritized backlog hypotheses each Friday.',
      'Type-safe schemas shared between client and server remove whole classes of integration surprises.',
      'Blameless postmortems document root causes clearly and leave teams with durable preventive actions.',
      'Edge caching trims repetitive payload reads so dashboards feel snappy on modest mobile connections.',
      'Seed-stage focus means saying no to premature abstractions and investing in core reliability.',
      'Self-serve API keys, interactive sandboxes, and crisp error messages accelerate developer onboarding.',
      'Automated database migrations run safely in expand-and-contract steps without locking live tables.',
      'Metrics dashboards separate vanity growth from durable weekly retention and real customer value.',
    ],
    extensions: [
      'without sacrificing developer happiness.',
      'while keeping cloud spend disciplined.',
      'backed by repeatable automated tests.',
      'even during tenfold traffic surges.',
      'so teams can focus on core product value.',
      'with full visibility across every service.',
    ],
    listItems: [
      'Deploy incrementally behind reversible feature flags.',
      'Track tail latency and error budgets continuously.',
      'Publish versioned APIs with explicit deprecation windows.',
      'Write concise design memos before major refactors.',
      'Automate schema migrations with safe rollback plans.',
      'Interview five active users before scoping new bets.',
      'Instrument onboarding funnels to spot friction early.',
      'Keep local development setup under five minutes.',
      'Review incident timelines in blameless team retros.',
      'Document endpoints with runnable request examples.',
    ],
  },
  editorial: {
    headings: [
      'Typographic rhythm and balance',
      'Grid systems that breathe',
      'Paper grain and tactile craft',
      'Hierarchy through whitespace',
      'Quiet visual restraint',
      'Editorial pacing across spreads',
      'Color calibrated for print',
      'Notes on optical alignment',
      'Crafting enduring identities',
      'Form shaped by reading',
      'Modular layout proportions',
      'Dialogue between image and type',
    ],
    shortSentences: [
      'Generous margins frame every essay gracefully.',
      'Optical spacing beats strict mathematical grids.',
      'Uncoated stock softens deep charcoal inks.',
      'Two typefaces often say enough.',
      'Captions anchor photography with quiet clarity.',
      'Strong contrast directs the reader effortlessly.',
      'Measure determines how comfortably prose reads.',
      'Consistent baselines bind disparate columns together.',
      'Restraint turns simple layouts timeless.',
      'Cropped details reveal unexpected geometric poise.',
      'Folio numerals whisper along the outer edge.',
      'Asymmetry brings calm energy to spreads.',
    ],
    sentences: [
      'Well-set body copy invites long reading by pairing generous leading with a comfortable line length.',
      'A flexible twelve-column grid holds bold exhibition posters and dense essays within one cohesive system.',
      'Uncoated cotton paper absorbs pigment softly, giving monochrome portraits velvety shadow detail.',
      'Display headlines establish voice immediately while compact subheads guide scanning across dense pages.',
      'Color palettes drawn from mineral pigments and linen neutrals age gracefully beyond fleeting trends.',
      'Thoughtful pacing alternates expansive full-bleed plates with quiet spreads rich in negative space.',
      'Optical kerning corrects awkward pairs in large titles where default metrics feel visibly uneven.',
      'Art direction treats photographs and typographic blocks as equal voices in an editorial conversation.',
      'Strict footnote styling keeps academic references legible without interrupting narrative flow.',
      'Print proofs reviewed beneath daylight lamps catch subtle shifts between warm gray and neutral ink.',
      'Swiss modular proportions simplify multi-page annual reports without making layouts feel mechanical.',
      'Hand-drawn dividers and crisp hairline rules organize dense indexes with understated elegance.',
      'Digital reading experiences honor print craft by respecting viewport rhythm and fluid scaling.',
      'Tactile cloth covers debossed with blind foil signal permanence before the first page opens.',
      'Careful rag adjustment prevents distracting gaps or lonely widows at the end of key paragraphs.',
      'Every visual decision answers to clarity, ensuring ornament never competes with the written story.',
    ],
    extensions: [
      'honoring both clarity and tactile warmth.',
      'allowing imagery and prose to breathe evenly.',
      'guided by disciplined typographic proportion.',
      'across print editions and luminous screens.',
      'without resorting to unnecessary visual noise.',
      'shaped around how people actually read.',
    ],
    listItems: [
      'Pair generous line height with comfortable measure.',
      'Align imagery and captions to a shared baseline grid.',
      'Limit the palette to two inks plus neutral paper tone.',
      'Test optical kerning on large display headlines.',
      'Alternate full-bleed photography with quiet text spreads.',
      'Use crisp tabular numerals in indices and tables.',
      'Check print proofs under natural daylight.',
      'Balance asymmetric columns with deliberate whitespace.',
      'Remove widows and awkward line breaks by hand.',
      'Choose uncoated stocks that complement soft shadows.',
    ],
  },
  vietnamese: {
    headings: [
      'Nhịp sống chậm giữa phố thị',
      'Cà phê sáng và trang sách mở',
      'Thiết kế tối giản cho không gian',
      'Ghi chép từ bàn làm việc',
      'Sự tinh tế trong từng chi tiết',
      'Cân bằng giữa công việc và nghỉ ngơi',
      'Sáng tạo bắt đầu từ quan sát',
      'Ánh sáng tự nhiên và sắc màu',
      'Lưu giữ thói quen bền vững',
      'Cuộc trò chuyện cuối chiều',
      'Sắp xếp góc nhỏ gọn gàng',
      'Cảm hứng từ vật liệu mộc',
    ],
    shortSentences: [
      'Nắng sớm len qua khung cửa gỗ.',
      'Một tách trà ấm mở đầu ngày mới.',
      'Bàn làm việc gọn giúp tâm trí thoáng.',
      'Mỗi bản nháp đều dạy ta điều mới.',
      'Khoảng lặng nhỏ nuôi dưỡng sáng tạo.',
      'Âm thanh phố xá dịu lại lúc xế chiều.',
      'Màu sắc nhẹ nhàng giúp mắt thư giãn.',
      'Đọc chậm giúp ý tưởng lắng sâu hơn.',
      'Ghi chú ngắn giữ lại cảm hứng thoáng qua.',
      'Đồ vật bền bỉ luôn có nét đẹp riêng.',
      'Bước chân thong thả mở ra góc nhìn khác.',
      'Sự giản dị khiến không gian trở nên ấm áp.',
    ],
    sentences: [
      'Mỗi buổi sáng yên tĩnh bên tách cà phê phin giúp tâm trí sắp xếp lại những ưu tiên quan trọng.',
      'Một trang thiết kế rõ ràng luôn dành đủ khoảng trắng để mắt người đọc được nghỉ ngơi thoải mái.',
      'Ánh sáng tự nhiên tràn qua rèm vải linen làm nổi bật vân gỗ mộc và những chậu cây xanh nhỏ.',
      'Viết tay vài dòng nhật ký trước khi mở máy tính giúp công việc trong ngày đi đúng trọng tâm hơn.',
      'Những cuốn sách cũ được xếp gọn trên kệ thấp mang lại cảm giác gần gũi cho góc đọc cuối tuần.',
      'Khi loại bỏ bớt chi tiết thừa, thông điệp chính sẽ hiện lên mạch lạc và dễ ghi nhớ hơn nhiều.',
      'Bữa trưa tự chuẩn bị với nguyên liệu theo mùa tạo nên nhịp sinh hoạt nhẹ nhàng và đều đặn.',
      'Sự kết hợp giữa phông chữ dễ đọc và khoảng cách dòng hợp lý giúp bài viết dài bớt mỏi mắt.',
      'Một buổi đi bộ quanh công viên sau giờ làm đủ để xua tan căng thẳng tích tụ suốt cả ngày.',
      'Thói quen thử nghiệm nhỏ mỗi tuần giúp đội ngũ phát hiện hướng cải tiến thực tế và nhanh chóng.',
      'Gốm thủ công với men mờ tạo điểm nhấn ấm cúng mà không cần trang trí quá cầu kỳ trên bàn ăn.',
      'Lắng nghe phản hồi thẳng thắn từ người dùng là cách ngắn nhất để sản phẩm trở nên hữu ích hơn.',
      'Cơn mưa rào đầu mùa gột sạch bụi đường, để lại mùi đất ẩm dịu nhẹ bên hiên nhà.',
      'Các bảng màu lấy cảm hứng từ thiên nhiên thường giữ được vẻ hài hòa lâu dài theo năm tháng.',
      'Sắp xếp lại thư mục tài liệu cuối tháng giúp tiết kiệm đáng kể thời gian tìm kiếm về sau.',
      'Những dự án bền vững đều bắt đầu từ sự kiên nhẫn chăm chút cho từng chi tiết tưởng chừng nhỏ bé.',
    ],
    extensions: [
      'tạo cảm giác thư thái và cân bằng suốt ngày.',
      'giúp mọi trải nghiệm trở nên tự nhiên hơn.',
      'mà vẫn giữ trọn nét ấm áp và gần gũi.',
      'nhờ sự chăm chút kỹ lưỡng ở từng chi tiết.',
      'để ý tưởng có đủ không gian nảy nở.',
      'phù hợp với nhịp sống hiện đại nhưng không vội vã.',
    ],
    listItems: [
      'Dành mười phút đầu ngày để sắp xếp ba việc quan trọng nhất.',
      'Giữ khoảng trắng rộng rãi giúp bố cục thoáng và dễ nhìn.',
      'Chọn bảng màu trung tính kết hợp một sắc độ nhấn nhẹ.',
      'Ghi lại ý tưởng bất chợt vào sổ tay nhỏ mang theo bên mình.',
      'Ưu tiên ánh sáng tự nhiên và vật liệu mộc cho góc làm việc.',
      'Đọc lại bản nháp thành tiếng để sửa các câu còn rườm rà.',
      'Thử nghiệm thay đổi nhỏ trước khi áp dụng cho toàn bộ dự án.',
      'Nghỉ mắt ngắn sau mỗi giờ làm việc tập trung liên tục.',
      'Lắng nghe góp ý chân thành để hoàn thiện trải nghiệm người đọc.',
      'Dọn gọn bàn làm việc mỗi tối để sáng hôm sau thật nhẹ nhàng.',
    ],
  },
};

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function createDeck<T>(items: readonly T[], rng: () => number): () => T {
  let deck = shuffle(items, rng);
  let index = 0;
  return () => {
    if (index >= deck.length) {
      deck = shuffle(items, rng);
      index = 0;
    }
    const item = deck[index];
    index += 1;
    return item;
  };
}

function capitalize(word: string): string {
  if (!word) return word;
  return word[0].toUpperCase() + word.slice(1);
}

function stripTrailingPunctuation(text: string): string {
  return text.replace(/[,.;:!?…]+$/u, '');
}

function buildLatinSentence(rng: () => number, length: LengthPreset): string {
  const wordRange =
    length === 'short' ? [6, 9] : length === 'medium' ? [11, 16] : [18, 25];
  const count = randomInt(rng, wordRange[0], wordRange[1]);
  const words: string[] = [];

  for (let i = 0; i < count; i++) {
    let pick = LATIN_WORDS[Math.floor(rng() * LATIN_WORDS.length)];
    if (i > 0 && pick === words[i - 1]) {
      pick = LATIN_WORDS[(LATIN_WORDS.indexOf(pick) + 1) % LATIN_WORDS.length];
    }
    words.push(pick);
  }

  words[0] = capitalize(words[0]);

  if (count >= 10) {
    const commaPos = randomInt(rng, 4, Math.min(8, count - 4));
    words[commaPos] = words[commaPos] + ',';
  }
  if (count >= 18) {
    const secondCommaPos = randomInt(rng, count - 7, count - 4);
    if (!words[secondCommaPos].endsWith(',')) {
      words[secondCommaPos] = words[secondCommaPos] + ',';
    }
  }

  return words.join(' ') + '.';
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function isValidTheme(value: string): value is ThemeId {
  return (THEME_IDS as readonly string[]).includes(value);
}

export function isValidUnit(value: string): value is Unit {
  return (UNIT_IDS as readonly string[]).includes(value);
}

export function isValidLength(value: string): value is LengthPreset {
  return (LENGTH_IDS as readonly string[]).includes(value);
}

export function isValidFormat(value: string): value is OutputFormat {
  return (FORMAT_IDS as readonly string[]).includes(value);
}

export function parseSeedInput(raw: string): { ok: true; seed: number } | { ok: false } {
  const trimmed = raw.trim();
  if (!/^\d+$/u.test(trimmed)) return { ok: false };
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 0 || parsed > MAX_SEED) {
    return { ok: false };
  }
  return { ok: true, seed: parsed };
}

export function randomSeed(): number {
  const buf = new Uint32Array(1);
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(buf);
    return buf[0];
  }
  return Math.floor(Math.random() * MAX_SEED);
}

export function renderPlainText(blocks: readonly LoremBlock[]): string {
  return blocks
    .map((block) => {
      if (block.type === 'heading') return block.text;
      if (block.type === 'paragraph') return block.text;
      return block.items.map((item) => `- ${item}`).join('\n');
    })
    .join('\n\n');
}

export function renderHtml(blocks: readonly LoremBlock[]): string {
  return blocks
    .map((block) => {
      if (block.type === 'heading') return `<h2>${escapeHtml(block.text)}</h2>`;
      if (block.type === 'paragraph') return `<p>${escapeHtml(block.text)}</p>`;
      const items = block.items.map((item) => `  <li>${escapeHtml(item)}</li>`).join('\n');
      return `<ul>\n${items}\n</ul>`;
    })
    .join('\n\n');
}

export function renderMarkdown(blocks: readonly LoremBlock[]): string {
  return blocks
    .map((block) => {
      if (block.type === 'heading') return `## ${block.text}`;
      if (block.type === 'paragraph') return block.text;
      return block.items.map((item) => `- ${item}`).join('\n');
    })
    .join('\n\n');
}

export function countWords(text: string): number {
  const tokens = text.trim().split(/\s+/u).filter((t) => /[\p{L}\p{N}]/u.test(t));
  return tokens.length;
}

export function computeStats(blocks: readonly LoremBlock[]): LoremStats {
  const plain = renderPlainText(blocks);
  let words = 0;
  let sentences = 0;

  for (const block of blocks) {
    if (block.type === 'heading') {
      words += countWords(block.text);
      sentences += 1;
    } else if (block.type === 'paragraph') {
      words += countWords(block.text);
      const segments = block.text
        .split(/[.!?…]+/u)
        .filter((s) => /[\p{L}\p{N}]/u.test(s));
      sentences += Math.max(1, segments.length);
    } else {
      for (const item of block.items) {
        words += countWords(item);
        const segments = item
          .split(/[.!?…]+/u)
          .filter((s) => /[\p{L}\p{N}]/u.test(s));
        sentences += Math.max(1, segments.length);
      }
    }
  }

  const characters = plain.length;
  const readingSeconds = words > 0 ? Math.max(1, Math.round((words / READING_WPM) * 60)) : 0;

  return {
    words,
    characters,
    sentences,
    readingSeconds,
  };
}

function makeSentenceGenerator(
  theme: ThemeId,
  length: LengthPreset,
  rng: () => number,
): () => string {
  if (theme === 'latin') {
    return () => buildLatinSentence(rng, length);
  }
  const bank = THEME_BANKS[theme];
  const nextShort = createDeck(bank.shortSentences, rng);
  const nextSentence = createDeck(bank.sentences, rng);
  const nextExtension = createDeck(bank.extensions, rng);

  if (length === 'short') {
    return () => nextShort();
  }
  if (length === 'medium') {
    return () => nextSentence();
  }
  return () => {
    const base = stripTrailingPunctuation(nextSentence());
    return `${base}, ${nextExtension()}`;
  };
}

function buildWordsBlock(
  theme: ThemeId,
  amount: number,
  length: LengthPreset,
  startWithClassic: boolean,
  rng: () => number,
): string {
  const tokens: string[] = [];

  if (theme === 'latin') {
    if (startWithClassic) {
      const classicTokens = CLASSIC_OPENING_SENTENCE.split(/\s+/u).filter(Boolean);
      for (const token of classicTokens) {
        if (tokens.length >= amount) break;
        tokens.push(token);
      }
    }
    while (tokens.length < amount) {
      const pick = LATIN_WORDS[Math.floor(rng() * LATIN_WORDS.length)];
      if (tokens.length > 0 && stripTrailingPunctuation(tokens[tokens.length - 1]).toLowerCase() === pick) {
        tokens.push(LATIN_WORDS[(LATIN_WORDS.indexOf(pick) + 1) % LATIN_WORDS.length]);
      } else {
        tokens.push(pick);
      }
    }
  } else {
    const nextSentence = makeSentenceGenerator(theme, length, rng);
    while (tokens.length < amount) {
      const sentenceTokens = nextSentence().split(/\s+/u).filter((t) => /[\p{L}\p{N}]/u.test(t));
      for (const token of sentenceTokens) {
        if (tokens.length >= amount) break;
        tokens.push(token);
      }
    }
  }

  tokens[0] = capitalize(tokens[0]);
  const lastIndex = tokens.length - 1;
  tokens[lastIndex] = stripTrailingPunctuation(tokens[lastIndex]) + '.';
  return tokens.join(' ');
}

function buildListItems(
  theme: ThemeId,
  amount: number,
  length: LengthPreset,
  startWithClassic: boolean,
  rng: () => number,
): string[] {
  const bank = THEME_BANKS[theme];
  const nextItem = createDeck(bank.listItems, rng);
  const nextSentence = makeSentenceGenerator(theme, length, rng);
  const items: string[] = [];

  for (let i = 0; i < amount; i++) {
    if (i === 0 && theme === 'latin' && startWithClassic) {
      items.push(CLASSIC_OPENING_LIST_ITEM);
      continue;
    }
    if (length === 'short') {
      items.push(nextItem());
    } else if (length === 'medium') {
      items.push(theme === 'latin' ? nextItem() : nextSentence());
    } else {
      items.push(nextSentence());
    }
  }

  return items;
}

export function generateLorem(options: LoremOptions): LoremResult {
  if (!isValidTheme(options.theme)) return { ok: false, error: 'invalid-theme' };
  if (!isValidUnit(options.unit)) return { ok: false, error: 'invalid-unit' };
  if (!isValidLength(options.length)) return { ok: false, error: 'invalid-length' };
  if (!isValidFormat(options.format)) return { ok: false, error: 'invalid-format' };

  if (
    !Number.isInteger(options.seed) ||
    !Number.isSafeInteger(options.seed) ||
    options.seed < 0 ||
    options.seed > MAX_SEED
  ) {
    return { ok: false, error: 'invalid-seed' };
  }

  const bounds = UNIT_BOUNDS[options.unit];
  if (
    !Number.isInteger(options.amount) ||
    options.amount < bounds.min ||
    options.amount > bounds.max
  ) {
    return { ok: false, error: 'invalid-amount' };
  }

  const seed = options.seed >>> 0;
  const rng = mulberry32(seed);
  const bank = THEME_BANKS[options.theme];
  const nextHeading = createDeck(bank.headings, rng);
  const nextSentence = makeSentenceGenerator(options.theme, options.length, rng);
  const blocks: LoremBlock[] = [];

  if (options.unit === 'paragraphs') {
    const sentRange =
      options.length === 'short' ? [2, 3] : options.length === 'medium' ? [4, 6] : [7, 9];
    let nextHeadingAt = 0;

    for (let p = 0; p < options.amount; p++) {
      if (options.includeSubheadings && p === nextHeadingAt) {
        blocks.push({ type: 'heading', text: nextHeading() });
        nextHeadingAt = p + randomInt(rng, 2, 3);
      }

      const sentenceCount = randomInt(rng, sentRange[0], sentRange[1]);
      const sentences: string[] = [];
      for (let s = 0; s < sentenceCount; s++) {
        if (p === 0 && s === 0 && options.theme === 'latin' && options.startWithClassic) {
          sentences.push(CLASSIC_OPENING_SENTENCE);
        } else {
          sentences.push(nextSentence());
        }
      }
      blocks.push({ type: 'paragraph', text: sentences.join(' ') });
    }
  } else if (options.unit === 'sentences') {
    if (options.includeSubheadings) {
      blocks.push({ type: 'heading', text: nextHeading() });
    }
    const sentences: string[] = [];
    for (let s = 0; s < options.amount; s++) {
      if (s === 0 && options.theme === 'latin' && options.startWithClassic) {
        sentences.push(CLASSIC_OPENING_SENTENCE);
      } else {
        sentences.push(nextSentence());
      }
    }
    blocks.push({ type: 'paragraph', text: sentences.join(' ') });
  } else if (options.unit === 'words') {
    if (options.includeSubheadings) {
      blocks.push({ type: 'heading', text: nextHeading() });
    }
    blocks.push({
      type: 'paragraph',
      text: buildWordsBlock(
        options.theme,
        options.amount,
        options.length,
        options.startWithClassic,
        rng,
      ),
    });
  } else {
    const items = buildListItems(
      options.theme,
      options.amount,
      options.length,
      options.startWithClassic,
      rng,
    );
    if (options.includeSubheadings && items.length >= 8) {
      let cursor = 0;
      while (cursor < items.length) {
        const groupSize = Math.min(items.length - cursor, randomInt(rng, 4, 5));
        blocks.push({ type: 'heading', text: nextHeading() });
        blocks.push({ type: 'list', items: items.slice(cursor, cursor + groupSize) });
        cursor += groupSize;
      }
    } else {
      if (options.includeSubheadings) {
        blocks.push({ type: 'heading', text: nextHeading() });
      }
      blocks.push({ type: 'list', items });
    }
  }

  const plainText = renderPlainText(blocks);
  const htmlText = renderHtml(blocks);
  const markdownText = renderMarkdown(blocks);
  const stats = computeStats(blocks);

  const text =
    options.format === 'html'
      ? htmlText
      : options.format === 'markdown'
        ? markdownText
        : plainText;
  const extension =
    options.format === 'html' ? 'html' : options.format === 'markdown' ? 'md' : 'txt';
  const mimeType =
    options.format === 'html'
      ? 'text/html'
      : options.format === 'markdown'
        ? 'text/markdown'
        : 'text/plain';

  return {
    ok: true,
    text,
    plainText,
    htmlText,
    markdownText,
    blocks,
    stats,
    seed,
    extension,
    mimeType,
  };
}
