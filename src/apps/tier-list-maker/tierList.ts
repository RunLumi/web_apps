export const SCHEMA_VERSION = 1;
export const MIN_TIERS = 1;
export const MAX_TIERS = 12;
export const MAX_CARDS = 120;
export const MAX_TIER_LABEL_LENGTH = 24;
export const MAX_CARD_LABEL_LENGTH = 40;
export const MAX_TITLE_LENGTH = 80;
export const MAX_SUBTITLE_LENGTH = 120;
export const MAX_JSON_BYTES = 8 * 1024 * 1024;
export const MAX_IMAGE_FILE_BYTES = 10 * 1024 * 1024;
export const IMAGE_RESIZE_MAX_PX = 256;

export const CLASSIC_TIER_COLORS: readonly string[] = [
  '#FF7F7F',
  '#FFBF7F',
  '#FFDF7F',
  '#FFFF7F',
  '#BFFF7F',
  '#7FFFFF',
  '#7FBFFF',
  '#BF7FFF',
  '#FF7FBF',
  '#94A3B8',
  '#5EEAD4',
  '#FBBF24',
];

export const CARD_COLORS: readonly string[] = [
  '#2563EB',
  '#7C3AED',
  '#DB2777',
  '#DC2626',
  '#EA580C',
  '#D97706',
  '#16A34A',
  '#0D9488',
  '#0891B2',
  '#4F46E5',
  '#475569',
  '#9333EA',
];

export type BoardTheme = 'dark' | 'light';
export type CardSize = 'compact' | 'standard' | 'large';
export type CardShape = 'rounded' | 'square';
export type ExportWidth = 1200 | 1600;
export type ExportScale = 1 | 2;
export type PresetId = 'web-dev-stack' | 'morning-drinks' | 'blank-s-d';

export type TierItem = {
  id: string;
  label: string;
  color: string;
};

export type CardItem = {
  id: string;
  label: string;
  color: string;
  imageDataUrl?: string;
  tierId: string | null;
};

export type BoardStyle = {
  theme: BoardTheme;
  cardSize: CardSize;
  cardShape: CardShape;
  includePoolInExport: boolean;
  exportWidth: ExportWidth;
  exportScale: ExportScale;
};

export type TierBoardState = {
  version: typeof SCHEMA_VERSION;
  title: string;
  subtitle: string;
  tiers: TierItem[];
  cards: CardItem[];
  style: BoardStyle;
};

export type TierDistributionEntry = {
  id: string;
  label: string;
  color: string;
  count: number;
  share: number;
  isPool: boolean;
};

export type BoardStats = {
  totalCards: number;
  rankedCards: number;
  poolCards: number;
  rankedShare: number;
  tierCount: number;
  nonEmptyTiers: number;
  averageTierIndex: number | null;
  distribution: TierDistributionEntry[];
};

export type BoardJsonErrorCode =
  | 'empty'
  | 'tooLarge'
  | 'invalidJson'
  | 'invalidSchema'
  | 'invalidVersion'
  | 'invalidTiers'
  | 'invalidCards'
  | 'invalidStyle'
  | 'tooManyTiers'
  | 'tooManyCards'
  | 'invalidImageUrl';

export type ParseBoardResult =
  | { ok: true; state: TierBoardState }
  | { ok: false; error: BoardJsonErrorCode };

export type LayoutCardRect = {
  card: CardItem;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type LayoutRow = {
  tierId: string | null;
  label: string;
  color: string;
  y: number;
  height: number;
  isPool: boolean;
  cards: LayoutCardRect[];
};

export type BoardCanvasLayout = {
  logicalWidth: number;
  logicalHeight: number;
  pixelWidth: number;
  pixelHeight: number;
  scale: ExportScale;
  padding: number;
  headerHeight: number;
  labelColumnWidth: number;
  cardSizePx: number;
  cardGap: number;
  rows: LayoutRow[];
  poolRow: LayoutRow | null;
};

export const CARD_SIZE_PX: Record<CardSize, number> = {
  compact: 68,
  standard: 88,
  large: 112,
};

export const EXPORT_WIDTH_OPTIONS: readonly ExportWidth[] = [1200, 1600];
export const EXPORT_SCALE_OPTIONS: readonly ExportScale[] = [1, 2];
export const BOARD_THEMES: readonly BoardTheme[] = ['dark', 'light'];
export const CARD_SIZES: readonly CardSize[] = ['compact', 'standard', 'large'];
export const CARD_SHAPES: readonly CardShape[] = ['rounded', 'square'];

export const DEFAULT_BOARD_STYLE: BoardStyle = {
  theme: 'dark',
  cardSize: 'standard',
  cardShape: 'rounded',
  includePoolInExport: false,
  exportWidth: 1200,
  exportScale: 2,
};

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const SAFE_IMAGE_DATA_URL_RE =
  /^data:image\/(?:png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/;
const ACCEPTED_IMAGE_MIME_SET = new Set(['image/png', 'image/jpeg', 'image/webp']);
const ACCEPTED_IMAGE_EXT_RE = /\.(?:png|jpe?g|webp)$/i;

export function isValidHexColor(value: string): boolean {
  return HEX_COLOR_RE.test(value.trim());
}

export function normalizeHexColor(value: string, fallback = '#94A3B8'): string {
  const trimmed = value.trim();
  if (!HEX_COLOR_RE.test(trimmed)) return fallback;
  if (trimmed.length === 4) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return trimmed.toUpperCase();
}

export function contrastTextColor(hex: string): '#111827' | '#FFFFFF' {
  const normalized = normalizeHexColor(hex, '#64748B');
  const r = Number.parseInt(normalized.slice(1, 3), 16) / 255;
  const g = Number.parseInt(normalized.slice(3, 5), 16) / 255;
  const b = Number.parseInt(normalized.slice(5, 7), 16) / 255;
  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  const luminance = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return luminance > 0.42 ? '#111827' : '#FFFFFF';
}

export function isSafeImageDataUrl(value: string): boolean {
  return value.length <= MAX_JSON_BYTES && SAFE_IMAGE_DATA_URL_RE.test(value);
}

export function isAcceptedImageFile(mimeType: string, fileName: string): boolean {
  if (ACCEPTED_IMAGE_MIME_SET.has(mimeType.toLowerCase())) return true;
  return ACCEPTED_IMAGE_EXT_RE.test(fileName);
}

export function computeResizedDimensions(
  width: number,
  height: number,
  maxEdge = IMAGE_RESIZE_MAX_PX,
): { width: number; height: number } {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { width: maxEdge, height: maxEdge };
  }
  const longest = Math.max(width, height);
  if (longest <= maxEdge) {
    return { width: Math.round(width), height: Math.round(height) };
  }
  const ratio = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

export function getMonogram(label: string): string {
  const cleaned = label.trim();
  if (!cleaned) return '?';
  const words = cleaned.split(/[\s\-_/.+]+/).filter(Boolean);
  if (words.length >= 2) {
    const first = Array.from(words[0])[0] ?? '';
    const second = Array.from(words[1])[0] ?? '';
    return (first + second).toUpperCase();
  }
  const chars = Array.from(cleaned);
  return chars.slice(0, 2).join('').toUpperCase();
}

export function createId(prefix: string, existingIds: ReadonlySet<string>): string {
  let index = existingIds.size + 1;
  while (existingIds.has(`${prefix}-${index}`)) {
    index += 1;
  }
  return `${prefix}-${index}`;
}

export function clampText(text: string, maxLength: number): string {
  return text.trim().slice(0, maxLength);
}

export function slugifyFilename(title: string, fallback = 'tier-list'): string {
  const slug = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug || fallback;
}

function defaultTiers(): TierItem[] {
  return [
    { id: 'tier-s', label: 'S', color: CLASSIC_TIER_COLORS[0] },
    { id: 'tier-a', label: 'A', color: CLASSIC_TIER_COLORS[1] },
    { id: 'tier-b', label: 'B', color: CLASSIC_TIER_COLORS[2] },
    { id: 'tier-c', label: 'C', color: CLASSIC_TIER_COLORS[3] },
    { id: 'tier-d', label: 'D', color: CLASSIC_TIER_COLORS[4] },
  ];
}

export function createPresetBoard(preset: PresetId): TierBoardState {
  if (preset === 'web-dev-stack') {
    return {
      version: SCHEMA_VERSION,
      title: 'Web Dev Stack 2026',
      subtitle: 'Developer experience, speed & bundle weight',
      tiers: defaultTiers(),
      cards: [
        { id: 'card-1', label: 'TypeScript', color: '#2563EB', tierId: 'tier-s' },
        { id: 'card-2', label: 'Vite', color: '#7C3AED', tierId: 'tier-s' },
        { id: 'card-3', label: 'Astro', color: '#EA580C', tierId: 'tier-s' },
        { id: 'card-4', label: 'React', color: '#0891B2', tierId: 'tier-a' },
        { id: 'card-5', label: 'Tailwind', color: '#0D9488', tierId: 'tier-a' },
        { id: 'card-6', label: 'Playwright', color: '#16A34A', tierId: 'tier-a' },
        { id: 'card-7', label: 'PostgreSQL', color: '#4F46E5', tierId: 'tier-a' },
        { id: 'card-8', label: 'Node.js', color: '#16A34A', tierId: 'tier-b' },
        { id: 'card-9', label: 'Next.js', color: '#475569', tierId: 'tier-b' },
        { id: 'card-10', label: 'Docker', color: '#2563EB', tierId: 'tier-b' },
        { id: 'card-11', label: 'Webpack', color: '#0891B2', tierId: 'tier-c' },
        { id: 'card-12', label: 'Redux', color: '#9333EA', tierId: 'tier-c' },
        { id: 'card-13', label: 'jQuery', color: '#D97706', tierId: 'tier-d' },
        { id: 'card-14', label: 'Bun', color: '#DB2777', tierId: null },
        { id: 'card-15', label: 'Svelte', color: '#DC2626', tierId: null },
        { id: 'card-16', label: 'htmx', color: '#4F46E5', tierId: null },
      ],
      style: { ...DEFAULT_BOARD_STYLE },
    };
  }

  if (preset === 'morning-drinks') {
    return {
      version: SCHEMA_VERSION,
      title: 'Morning Drinks',
      subtitle: 'Caffeine kick, aroma & daily ritual',
      tiers: defaultTiers(),
      cards: [
        { id: 'card-1', label: 'Espresso', color: '#7C3AED', tierId: 'tier-s' },
        { id: 'card-2', label: 'Matcha Latte', color: '#16A34A', tierId: 'tier-s' },
        { id: 'card-3', label: 'Cà Phê Sữa Đá', color: '#D97706', tierId: 'tier-s' },
        { id: 'card-4', label: 'Pour-Over', color: '#EA580C', tierId: 'tier-a' },
        { id: 'card-5', label: 'Cold Brew', color: '#475569', tierId: 'tier-a' },
        { id: 'card-6', label: 'Flat White', color: '#4F46E5', tierId: 'tier-a' },
        { id: 'card-7', label: 'Oolong Tea', color: '#0D9488', tierId: 'tier-b' },
        { id: 'card-8', label: 'Chai Latte', color: '#DC2626', tierId: 'tier-b' },
        { id: 'card-9', label: 'Americano', color: '#2563EB', tierId: 'tier-c' },
        { id: 'card-10', label: 'Orange Juice', color: '#EA580C', tierId: 'tier-c' },
        { id: 'card-11', label: 'Instant Coffee', color: '#9333EA', tierId: 'tier-d' },
        { id: 'card-12', label: 'Energy Drink', color: '#DB2777', tierId: null },
      ],
      style: { ...DEFAULT_BOARD_STYLE, theme: 'light' },
    };
  }

  return {
    version: SCHEMA_VERSION,
    title: 'Untitled Tier List',
    subtitle: '',
    tiers: defaultTiers(),
    cards: [],
    style: { ...DEFAULT_BOARD_STYLE },
  };
}

export function addTier(
  state: TierBoardState,
  label?: string,
  color?: string,
): TierBoardState {
  if (state.tiers.length >= MAX_TIERS) return state;
  const existingIds = new Set(state.tiers.map((tier) => tier.id));
  const id = createId('tier', existingIds);
  const nextLabel = clampText(label || `T${state.tiers.length + 1}`, MAX_TIER_LABEL_LENGTH) || `T${state.tiers.length + 1}`;
  const nextColor = color
    ? normalizeHexColor(color, CLASSIC_TIER_COLORS[state.tiers.length % CLASSIC_TIER_COLORS.length])
    : CLASSIC_TIER_COLORS[state.tiers.length % CLASSIC_TIER_COLORS.length];
  return {
    ...state,
    tiers: [...state.tiers, { id, label: nextLabel, color: nextColor }],
  };
}

export function renameTier(
  state: TierBoardState,
  tierId: string,
  label: string,
): TierBoardState {
  const nextLabel = label.slice(0, MAX_TIER_LABEL_LENGTH);
  return {
    ...state,
    tiers: state.tiers.map((tier) =>
      tier.id === tierId ? { ...tier, label: nextLabel } : tier,
    ),
  };
}

export function recolorTier(
  state: TierBoardState,
  tierId: string,
  color: string,
): TierBoardState {
  if (!isValidHexColor(color)) return state;
  const normalized = normalizeHexColor(color);
  return {
    ...state,
    tiers: state.tiers.map((tier) =>
      tier.id === tierId ? { ...tier, color: normalized } : tier,
    ),
  };
}

export function deleteTier(state: TierBoardState, tierId: string): TierBoardState {
  if (state.tiers.length <= MIN_TIERS) return state;
  if (!state.tiers.some((tier) => tier.id === tierId)) return state;
  return {
    ...state,
    tiers: state.tiers.filter((tier) => tier.id !== tierId),
    cards: state.cards.map((card) =>
      card.tierId === tierId ? { ...card, tierId: null } : card,
    ),
  };
}

export function moveTier(
  state: TierBoardState,
  tierId: string,
  direction: 'up' | 'down',
): TierBoardState {
  const index = state.tiers.findIndex((tier) => tier.id === tierId);
  if (index === -1) return state;
  const target = direction === 'up' ? index - 1 : index + 1;
  if (target < 0 || target >= state.tiers.length) return state;
  const next = [...state.tiers];
  const [item] = next.splice(index, 1);
  next.splice(target, 0, item);
  return { ...state, tiers: next };
}

export function clearTier(state: TierBoardState, tierId: string): TierBoardState {
  if (!state.tiers.some((tier) => tier.id === tierId)) return state;
  return {
    ...state,
    cards: state.cards.map((card) =>
      card.tierId === tierId ? { ...card, tierId: null } : card,
    ),
  };
}

export function resetAllCardsToPool(state: TierBoardState): TierBoardState {
  return {
    ...state,
    cards: state.cards.map((card) => ({ ...card, tierId: null })),
  };
}

export function parseBatchLabels(rawText: string): string[] {
  return rawText
    .split(/\r?\n/)
    .map((line) => clampText(line, MAX_CARD_LABEL_LENGTH))
    .filter(Boolean);
}

export function addTextCardsBatch(
  state: TierBoardState,
  rawText: string,
  tierId: string | null = null,
): { state: TierBoardState; addedCount: number; skippedCount: number } {
  const labels = parseBatchLabels(rawText);
  if (labels.length === 0) return { state, addedCount: 0, skippedCount: 0 };
  const validTierId =
    tierId !== null && state.tiers.some((tier) => tier.id === tierId) ? tierId : null;
  const available = Math.max(0, MAX_CARDS - state.cards.length);
  const toAdd = labels.slice(0, available);
  const skippedCount = labels.length - toAdd.length;
  if (toAdd.length === 0) return { state, addedCount: 0, skippedCount };

  const existingIds = new Set(state.cards.map((card) => card.id));
  const newCards: CardItem[] = toAdd.map((label, idx) => {
    const id = createId('card', existingIds);
    existingIds.add(id);
    return {
      id,
      label,
      color: CARD_COLORS[(state.cards.length + idx) % CARD_COLORS.length],
      tierId: validTierId,
    };
  });

  return {
    state: { ...state, cards: [...state.cards, ...newCards] },
    addedCount: newCards.length,
    skippedCount,
  };
}

export function addImageCard(
  state: TierBoardState,
  label: string,
  imageDataUrl: string,
  tierId: string | null = null,
): TierBoardState {
  if (state.cards.length >= MAX_CARDS) return state;
  if (!isSafeImageDataUrl(imageDataUrl)) return state;
  const validTierId =
    tierId !== null && state.tiers.some((tier) => tier.id === tierId) ? tierId : null;
  const existingIds = new Set(state.cards.map((card) => card.id));
  const id = createId('card', existingIds);
  const cleanLabel = clampText(label, MAX_CARD_LABEL_LENGTH) || id;
  const card: CardItem = {
    id,
    label: cleanLabel,
    color: CARD_COLORS[state.cards.length % CARD_COLORS.length],
    imageDataUrl,
    tierId: validTierId,
  };
  return { ...state, cards: [...state.cards, card] };
}

export function updateCard(
  state: TierBoardState,
  cardId: string,
  patch: Partial<Pick<CardItem, 'label' | 'color' | 'tierId'>>,
): TierBoardState {
  return {
    ...state,
    cards: state.cards.map((card) => {
      if (card.id !== cardId) return card;
      const nextLabel =
        patch.label !== undefined
          ? patch.label.slice(0, MAX_CARD_LABEL_LENGTH)
          : card.label;
      const nextColor =
        patch.color !== undefined && isValidHexColor(patch.color)
          ? normalizeHexColor(patch.color, card.color)
          : card.color;
      let nextTierId = card.tierId;
      if (patch.tierId !== undefined) {
        nextTierId =
          patch.tierId === null || state.tiers.some((tier) => tier.id === patch.tierId)
            ? patch.tierId
            : card.tierId;
      }
      return {
        ...card,
        label: nextLabel,
        color: nextColor,
        tierId: nextTierId,
      };
    }),
  };
}

export function deleteCard(state: TierBoardState, cardId: string): TierBoardState {
  if (!state.cards.some((card) => card.id === cardId)) return state;
  return {
    ...state,
    cards: state.cards.filter((card) => card.id !== cardId),
  };
}

export function moveCard(
  state: TierBoardState,
  cardId: string,
  targetTierId: string | null,
  beforeCardId?: string | null,
): TierBoardState {
  const card = state.cards.find((item) => item.id === cardId);
  if (!card) return state;
  const resolvedTierId =
    targetTierId === null || state.tiers.some((tier) => tier.id === targetTierId)
      ? targetTierId
      : null;

  const remaining = state.cards.filter((item) => item.id !== cardId);
  const moved: CardItem = { ...card, tierId: resolvedTierId };

  if (beforeCardId && beforeCardId !== cardId) {
    const insertIdx = remaining.findIndex(
      (item) => item.id === beforeCardId && item.tierId === resolvedTierId,
    );
    if (insertIdx !== -1) {
      const next = [...remaining];
      next.splice(insertIdx, 0, moved);
      return { ...state, cards: next };
    }
  }

  return { ...state, cards: [...remaining, moved] };
}

export function stepCardTier(
  state: TierBoardState,
  cardId: string,
  direction: 'up' | 'down',
): TierBoardState {
  const card = state.cards.find((item) => item.id === cardId);
  if (!card) return state;
  const slots: (string | null)[] = [...state.tiers.map((tier) => tier.id), null];
  const currentIdx = slots.indexOf(card.tierId);
  if (currentIdx === -1) return state;
  const nextIdx = direction === 'up' ? currentIdx - 1 : currentIdx + 1;
  if (nextIdx < 0 || nextIdx >= slots.length) return state;
  return moveCard(state, cardId, slots[nextIdx]);
}

export function stepCardOrder(
  state: TierBoardState,
  cardId: string,
  direction: 'prev' | 'next',
): TierBoardState {
  const card = state.cards.find((item) => item.id === cardId);
  if (!card) return state;
  const groupIndices: number[] = [];
  for (let i = 0; i < state.cards.length; i += 1) {
    if (state.cards[i].tierId === card.tierId) {
      groupIndices.push(i);
    }
  }
  const posInGroup = groupIndices.findIndex((idx) => state.cards[idx].id === cardId);
  if (posInGroup === -1) return state;
  const targetPos = direction === 'prev' ? posInGroup - 1 : posInGroup + 1;
  if (targetPos < 0 || targetPos >= groupIndices.length) return state;

  const fromIdx = groupIndices[posInGroup];
  const toIdx = groupIndices[targetPos];
  const next = [...state.cards];
  const tmp = next[fromIdx];
  next[fromIdx] = next[toIdx];
  next[toIdx] = tmp;
  return { ...state, cards: next };
}

export function computeBoardStats(state: TierBoardState, poolLabel = 'Unranked'): BoardStats {
  const totalCards = state.cards.length;
  const counts = new Map<string | null, number>();
  counts.set(null, 0);
  for (const tier of state.tiers) {
    counts.set(tier.id, 0);
  }
  for (const card of state.cards) {
    const key = counts.has(card.tierId) ? card.tierId : null;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const poolCards = counts.get(null) ?? 0;
  const rankedCards = totalCards - poolCards;
  const rankedShare = totalCards > 0 ? rankedCards / totalCards : 0;

  let weightedIndexSum = 0;
  let nonEmptyTiers = 0;
  const distribution: TierDistributionEntry[] = state.tiers.map((tier, idx) => {
    const count = counts.get(tier.id) ?? 0;
    if (count > 0) {
      nonEmptyTiers += 1;
      weightedIndexSum += idx * count;
    }
    return {
      id: tier.id,
      label: tier.label,
      color: tier.color,
      count,
      share: totalCards > 0 ? count / totalCards : 0,
      isPool: false,
    };
  });

  distribution.push({
    id: '__pool__',
    label: poolLabel,
    color: '#64748B',
    count: poolCards,
    share: totalCards > 0 ? poolCards / totalCards : 0,
    isPool: true,
  });

  return {
    totalCards,
    rankedCards,
    poolCards,
    rankedShare,
    tierCount: state.tiers.length,
    nonEmptyTiers,
    averageTierIndex: rankedCards > 0 ? weightedIndexSum / rankedCards : null,
    distribution,
  };
}

export function formatSummaryText(state: TierBoardState, unrankedLabel = 'Unranked'): string {
  const lines: string[] = [];
  if (state.title.trim()) {
    lines.push(state.title.trim());
  }
  if (state.subtitle.trim()) {
    lines.push(state.subtitle.trim());
  }
  if (lines.length > 0) lines.push('');

  for (const tier of state.tiers) {
    const tierCards = state.cards.filter((card) => card.tierId === tier.id);
    const items = tierCards.length > 0 ? tierCards.map((card) => card.label).join(', ') : '—';
    lines.push(`${tier.label || '-'}: ${items}`);
  }

  const poolCards = state.cards.filter(
    (card) => card.tierId === null || !state.tiers.some((tier) => tier.id === card.tierId),
  );
  if (poolCards.length > 0) {
    lines.push(`${unrankedLabel}: ${poolCards.map((card) => card.label).join(', ')}`);
  }

  return lines.join('\n');
}

export function computeCanvasLayout(
  state: TierBoardState,
  poolLabel = 'Unranked',
): BoardCanvasLayout {
  const logicalWidth = state.style.exportWidth;
  const scale = state.style.exportScale;
  const padding = logicalWidth >= 1600 ? 40 : 32;
  const labelColumnWidth = logicalWidth >= 1600 ? 156 : 136;
  const cardSizePx = CARD_SIZE_PX[state.style.cardSize];
  const cardGap = state.style.cardSize === 'compact' ? 8 : 10;
  const rowInnerPad = 12;
  const rowGap = 6;

  const hasTitle = state.title.trim().length > 0;
  const hasSubtitle = state.subtitle.trim().length > 0;
  let headerHeight = 0;
  if (hasTitle && hasSubtitle) headerHeight = 88;
  else if (hasTitle) headerHeight = 58;
  else if (hasSubtitle) headerHeight = 40;

  const boardInnerWidth = logicalWidth - padding * 2;
  const cardsAreaX = padding + labelColumnWidth + rowInnerPad;
  const cardsAreaWidth = Math.max(
    cardSizePx,
    boardInnerWidth - labelColumnWidth - rowInnerPad * 2,
  );
  const colsPerRow = Math.max(
    1,
    Math.floor((cardsAreaWidth + cardGap) / (cardSizePx + cardGap)),
  );

  const buildRow = (
    tierId: string | null,
    label: string,
    color: string,
    cards: CardItem[],
    startY: number,
    isPool: boolean,
  ): LayoutRow => {
    const lineCount = Math.max(1, Math.ceil(cards.length / colsPerRow));
    const minRowHeight = Math.max(cardSizePx + rowInnerPad * 2, 92);
    const computedHeight =
      rowInnerPad * 2 + lineCount * cardSizePx + (lineCount - 1) * cardGap;
    const height = Math.max(minRowHeight, computedHeight);
    const positionedCards: LayoutCardRect[] = cards.map((card, index) => {
      const col = index % colsPerRow;
      const line = Math.floor(index / colsPerRow);
      return {
        card,
        x: cardsAreaX + col * (cardSizePx + cardGap),
        y: startY + rowInnerPad + line * (cardSizePx + cardGap),
        width: cardSizePx,
        height: cardSizePx,
      };
    });
    return {
      tierId,
      label,
      color,
      y: startY,
      height,
      isPool,
      cards: positionedCards,
    };
  };

  let cursorY = padding + headerHeight;
  const rows: LayoutRow[] = [];

  for (const tier of state.tiers) {
    const tierCards = state.cards.filter((card) => card.tierId === tier.id);
    const row = buildRow(tier.id, tier.label, tier.color, tierCards, cursorY, false);
    rows.push(row);
    cursorY += row.height + rowGap;
  }

  let poolRow: LayoutRow | null = null;
  const validTierIds = new Set(state.tiers.map((tier) => tier.id));
  const poolCards = state.cards.filter(
    (card) => card.tierId === null || !validTierIds.has(card.tierId),
  );
  if (state.style.includePoolInExport && poolCards.length > 0) {
    cursorY += 10;
    poolRow = buildRow(null, poolLabel, '#64748B', poolCards, cursorY, true);
    cursorY += poolRow.height + rowGap;
  }

  const logicalHeight = cursorY - rowGap + padding;

  return {
    logicalWidth,
    logicalHeight,
    pixelWidth: Math.round(logicalWidth * scale),
    pixelHeight: Math.round(logicalHeight * scale),
    scale,
    padding,
    headerHeight,
    labelColumnWidth,
    cardSizePx,
    cardGap,
    rows,
    poolRow,
  };
}

export function serializeBoardJson(state: TierBoardState): string {
  return JSON.stringify(state, null, 2);
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseBoardJson(raw: string): ParseBoardResult {
  if (!raw || !raw.trim()) {
    return { ok: false, error: 'empty' };
  }
  const byteLength = new TextEncoder().encode(raw).length;
  if (byteLength > MAX_JSON_BYTES) {
    return { ok: false, error: 'tooLarge' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'invalidJson' };
  }

  if (!isPlainRecord(parsed)) {
    return { ok: false, error: 'invalidSchema' };
  }
  if (parsed.version !== SCHEMA_VERSION) {
    return { ok: false, error: 'invalidVersion' };
  }
  if (typeof parsed.title !== 'string' || typeof parsed.subtitle !== 'string') {
    return { ok: false, error: 'invalidSchema' };
  }
  if (!Array.isArray(parsed.tiers)) {
    return { ok: false, error: 'invalidTiers' };
  }
  if (parsed.tiers.length < MIN_TIERS) {
    return { ok: false, error: 'invalidTiers' };
  }
  if (parsed.tiers.length > MAX_TIERS) {
    return { ok: false, error: 'tooManyTiers' };
  }

  const tierIds = new Set<string>();
  const tiers: TierItem[] = [];
  for (const item of parsed.tiers) {
    if (!isPlainRecord(item)) return { ok: false, error: 'invalidTiers' };
    if (typeof item.id !== 'string' || !item.id.trim() || tierIds.has(item.id)) {
      return { ok: false, error: 'invalidTiers' };
    }
    if (typeof item.label !== 'string') return { ok: false, error: 'invalidTiers' };
    if (typeof item.color !== 'string' || !isValidHexColor(item.color)) {
      return { ok: false, error: 'invalidTiers' };
    }
    tierIds.add(item.id);
    tiers.push({
      id: item.id,
      label: item.label.slice(0, MAX_TIER_LABEL_LENGTH),
      color: normalizeHexColor(item.color),
    });
  }

  if (!Array.isArray(parsed.cards)) {
    return { ok: false, error: 'invalidCards' };
  }
  if (parsed.cards.length > MAX_CARDS) {
    return { ok: false, error: 'tooManyCards' };
  }

  const cardIds = new Set<string>();
  const cards: CardItem[] = [];
  for (const item of parsed.cards) {
    if (!isPlainRecord(item)) return { ok: false, error: 'invalidCards' };
    if (typeof item.id !== 'string' || !item.id.trim() || cardIds.has(item.id)) {
      return { ok: false, error: 'invalidCards' };
    }
    if (typeof item.label !== 'string') return { ok: false, error: 'invalidCards' };
    if (typeof item.color !== 'string' || !isValidHexColor(item.color)) {
      return { ok: false, error: 'invalidCards' };
    }
    if (item.tierId !== null && typeof item.tierId !== 'string') {
      return { ok: false, error: 'invalidCards' };
    }
    if (item.imageDataUrl !== undefined) {
      if (typeof item.imageDataUrl !== 'string' || !isSafeImageDataUrl(item.imageDataUrl)) {
        return { ok: false, error: 'invalidImageUrl' };
      }
    }
    const resolvedTierId =
      typeof item.tierId === 'string' && tierIds.has(item.tierId) ? item.tierId : null;
    cardIds.add(item.id);
    const card: CardItem = {
      id: item.id,
      label: item.label.slice(0, MAX_CARD_LABEL_LENGTH),
      color: normalizeHexColor(item.color),
      tierId: resolvedTierId,
    };
    if (typeof item.imageDataUrl === 'string') {
      card.imageDataUrl = item.imageDataUrl;
    }
    cards.push(card);
  }

  let style: BoardStyle = { ...DEFAULT_BOARD_STYLE };
  if (parsed.style !== undefined) {
    if (!isPlainRecord(parsed.style)) {
      return { ok: false, error: 'invalidStyle' };
    }
    const { theme, cardSize, cardShape, includePoolInExport, exportWidth, exportScale } =
      parsed.style;
    if (
      (theme !== undefined && !BOARD_THEMES.includes(theme as BoardTheme)) ||
      (cardSize !== undefined && !CARD_SIZES.includes(cardSize as CardSize)) ||
      (cardShape !== undefined && !CARD_SHAPES.includes(cardShape as CardShape)) ||
      (includePoolInExport !== undefined && typeof includePoolInExport !== 'boolean') ||
      (exportWidth !== undefined && !EXPORT_WIDTH_OPTIONS.includes(exportWidth as ExportWidth)) ||
      (exportScale !== undefined && !EXPORT_SCALE_OPTIONS.includes(exportScale as ExportScale))
    ) {
      return { ok: false, error: 'invalidStyle' };
    }
    style = {
      theme: (theme as BoardTheme) ?? DEFAULT_BOARD_STYLE.theme,
      cardSize: (cardSize as CardSize) ?? DEFAULT_BOARD_STYLE.cardSize,
      cardShape: (cardShape as CardShape) ?? DEFAULT_BOARD_STYLE.cardShape,
      includePoolInExport:
        typeof includePoolInExport === 'boolean'
          ? includePoolInExport
          : DEFAULT_BOARD_STYLE.includePoolInExport,
      exportWidth: (exportWidth as ExportWidth) ?? DEFAULT_BOARD_STYLE.exportWidth,
      exportScale: (exportScale as ExportScale) ?? DEFAULT_BOARD_STYLE.exportScale,
    };
  }

  return {
    ok: true,
    state: {
      version: SCHEMA_VERSION,
      title: parsed.title.slice(0, MAX_TITLE_LENGTH),
      subtitle: parsed.subtitle.slice(0, MAX_SUBTITLE_LENGTH),
      tiers,
      cards,
      style,
    },
  };
}
