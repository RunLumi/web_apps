export const A4_WIDTH_PT = 595.28;
export const A4_HEIGHT_PT = 841.89;
export const MIN_OUTLINE_LEVEL = 0;
export const MAX_OUTLINE_LEVEL = 3;
export const MAX_OUTLINE_ITEMS = 250;
export const MAX_TITLE_LENGTH = 160;
export const LARGE_PDF_THRESHOLD_BYTES = 20 * 1024 * 1024;
export const DEFAULT_DEMO_FILENAME = 'lumi-product-handbook.pdf';
export const DEFAULT_DEMO_PAGE_COUNT = 8;

export const LEVEL_COLORS: readonly string[] = [
  '#0284c7', // Level 0 - Sky 600
  '#0d9488', // Level 1 - Teal 600
  '#6366f1', // Level 2 - Indigo 500
  '#9333ea', // Level 3 - Purple 600
];

export type OutlineItem = {
  id: string;
  title: string;
  page: number;
  level: number;
  open?: boolean;
};

export type OutlineNode = OutlineItem & {
  children: OutlineNode[];
};

export type PlannedOutlineEntry = {
  index: number;
  id: string;
  title: string;
  level: number;
  targetPage: number;
  open: boolean;
  parentIndex: number | null;
  prevIndex: number | null;
  nextIndex: number | null;
  firstChildIndex: number | null;
  lastChildIndex: number | null;
  visibleDescendantCount: number;
  totalDescendantCount: number;
  signedCount: number;
};

export type OutlinePlan = {
  rootFirstIndex: number | null;
  rootLastIndex: number | null;
  rootVisibleCount: number;
  entries: PlannedOutlineEntry[];
};

export type OutlineSummary = {
  total: number;
  rootCount: number;
  maxDepth: number;
  levelCounts: [number, number, number, number];
  outOfRangeCount: number;
  emptyTitleCount: number;
  coveredPageCount: number;
  coverageFraction: number;
};

export type TocLayoutEntry = {
  id: string;
  title: string;
  level: number;
  sourcePage: number;
  displayPage: number;
  isTopLevel: boolean;
};

export type BulkParseResult = {
  items: OutlineItem[];
  skippedLines: number;
  clampedPages: number;
};

export type JsonImportResult =
  | { ok: true; items: OutlineItem[]; docTitle?: string }
  | { ok: false; error: 'invalidJson' | 'invalidShape' | 'empty' };

export type SizeDelta = {
  deltaBytes: number;
  fraction: number;
  direction: 'smaller' | 'larger' | 'same';
};

export type DemoHandbookPage = {
  pageNumber: number;
  kicker: string;
  title: string;
  subtitle: string;
  sections: { heading: string; body: string }[];
};

export const DEMO_HANDBOOK_PAGES: readonly DemoHandbookPage[] = [
  {
    pageNumber: 1,
    kicker: 'LUMI DOCUMENTATION SERIES',
    title: 'Product Operations Handbook',
    subtitle: 'Edition 2026 — A practical 8-page reference ready for native PDF bookmarks and printable table of contents generation.',
    sections: [
      {
        heading: 'Purpose of This Handbook',
        body: 'This sample document demonstrates how nested PDF outlines help readers navigate multi-chapter specifications, onboarding manuals, and client deliverables.',
      },
      {
        heading: 'How to Test Locally',
        body: 'Edit bookmark titles, adjust indentation levels, prepend a formatted Table of Contents cover page, and export a PDF with real ISO 32000 sidebar navigation.',
      },
    ],
  },
  {
    pageNumber: 2,
    kicker: 'CHAPTER 1',
    title: 'Getting Started',
    subtitle: 'Initial workspace configuration and quick setup milestones for new team members.',
    sections: [
      {
        heading: '1.1 Quick Setup',
        body: 'Verify your browser version, confirm local offline storage permissions, and pin frequently used publishing templates for rapid single-click access.',
      },
      {
        heading: '1.1.1 Environment Checklist',
        body: 'Confirm fonts, color profiles, and naming rules match your organization style guide before finalizing external PDF packages.',
      },
    ],
  },
  {
    pageNumber: 3,
    kicker: 'CHAPTER 1',
    title: 'Workspace Layout',
    subtitle: 'Understanding document panels, navigation drawers, and keyboard-first editing controls.',
    sections: [
      {
        heading: '1.2 Workspace Layout',
        body: 'The left pane organizes your source file and export parameters, while the right pane displays the live bookmark hierarchy and printable TOC preview.',
      },
      {
        heading: 'Focus & Reading Order',
        body: 'Keep top-level chapter headings concise (under 40 characters) so sidebar bookmarks fit cleanly inside narrow PDF reader panes without truncation.',
      },
    ],
  },
  {
    pageNumber: 4,
    kicker: 'CHAPTER 2',
    title: 'Core Workflows',
    subtitle: 'Repeatable procedures for asset organization and document assembly.',
    sections: [
      {
        heading: '2.1 Managing Assets',
        body: 'Store source PDFs under versioned filenames (for example handbook-v2.pdf) and maintain exported outline JSON files alongside your repository.',
      },
      {
        heading: 'Naming Conventions',
        body: 'Consistent section numbering (1.1, 1.2, 2.1) accelerates stakeholder reviews and keeps printed table of contents entries scannable.',
      },
    ],
  },
  {
    pageNumber: 5,
    kicker: 'CHAPTER 2',
    title: 'Local Export Pipeline',
    subtitle: 'Processing documents client-side without external servers or upload queues.',
    sections: [
      {
        heading: '2.2 Local Export Pipeline',
        body: 'All parsing, tree validation, outline dictionary serialization, and TOC page rendering run directly inside browser memory with zero network transfer.',
      },
      {
        heading: '2.2.1 Compression Settings',
        body: 'Object streams reduce structural overhead when exporting documents with dozens of nested bookmark dictionaries and linked page destinations.',
      },
    ],
  },
  {
    pageNumber: 6,
    kicker: 'CHAPTER 2',
    title: 'Review Checklist',
    subtitle: 'Final quality assurance steps before distributing bookmarked PDFs to clients.',
    sections: [
      {
        heading: '2.3 Review Checklist',
        body: 'Open the exported file in Chrome, Acrobat, or Apple Preview and click every top-level bookmark to verify exact page landing and title spelling.',
      },
      {
        heading: 'TOC Page Offset Verification',
        body: 'Whenever a printable Table of Contents page is prepended, confirm printed page numbers and clickable bookmark targets both shift forward by +1.',
      },
    ],
  },
  {
    pageNumber: 7,
    kicker: 'CHAPTER 3',
    title: 'Deployment Guide',
    subtitle: 'Archiving, distribution channels, and long-term PDF accessibility standards.',
    sections: [
      {
        heading: 'Release Packaging',
        body: 'Include descriptive document titles and keep outline nesting within 3 to 4 levels so assistive tools and mobile readers present clear structure.',
      },
      {
        heading: 'Cross-Reader Compatibility',
        body: 'Native /Outlines dictionaries following ISO 32000-1 ensure consistent collapsible trees across desktop browsers, macOS Preview, iOS, and Android.',
      },
    ],
  },
  {
    pageNumber: 8,
    kicker: 'APPENDIX',
    title: 'Keyboard Shortcuts',
    subtitle: 'Quick reference table for navigating PDF readers and outline trees efficiently.',
    sections: [
      {
        heading: 'Common Reader Shortcuts',
        body: 'Use Page Up / Page Down to step through sections, Ctrl/Cmd + F to search text, and arrow keys inside the bookmark pane to expand or collapse chapters.',
      },
      {
        heading: 'Bulk Paste Syntax Tip',
        body: 'Paste indented lines such as "  1.1 Quick Setup | 2" or Markdown headings like "## 1.1 Quick Setup | 2" to rebuild an entire handbook outline in seconds.',
      },
    ],
  },
];

export const SAMPLE_OUTLINE_ITEMS: readonly OutlineItem[] = [
  { id: 'bm-1', title: 'Cover & Overview', page: 1, level: 0, open: true },
  { id: 'bm-2', title: 'Chapter 1: Getting Started', page: 2, level: 0, open: true },
  { id: 'bm-3', title: '1.1 Quick Setup', page: 2, level: 1, open: true },
  { id: 'bm-4', title: '1.2 Workspace Layout', page: 3, level: 1, open: true },
  { id: 'bm-5', title: 'Chapter 2: Core Workflows', page: 4, level: 0, open: true },
  { id: 'bm-6', title: '2.1 Managing Assets', page: 4, level: 1, open: true },
  { id: 'bm-7', title: '2.2 Local Export Pipeline', page: 5, level: 1, open: true },
  { id: 'bm-8', title: '2.2.1 Compression Settings', page: 5, level: 2, open: true },
  { id: 'bm-9', title: '2.3 Review Checklist', page: 6, level: 1, open: true },
  { id: 'bm-10', title: 'Chapter 3: Deployment Guide', page: 7, level: 0, open: true },
  { id: 'bm-11', title: 'Appendix: Keyboard Shortcuts', page: 8, level: 0, open: true },
];

export function clampLevel(level: number): number {
  if (!Number.isFinite(level)) return MIN_OUTLINE_LEVEL;
  return Math.max(MIN_OUTLINE_LEVEL, Math.min(MAX_OUTLINE_LEVEL, Math.round(level)));
}

export function clampPage(page: number, pageCount: number): number {
  const safeMax = Math.max(1, Math.floor(Number.isFinite(pageCount) ? pageCount : 1));
  if (!Number.isFinite(page)) return 1;
  return Math.max(1, Math.min(safeMax, Math.round(page)));
}

export function sanitizeTitle(raw: string): string {
  const collapsed = raw.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
  if (collapsed.length <= MAX_TITLE_LENGTH) return collapsed;
  return collapsed.slice(0, MAX_TITLE_LENGTH).trim();
}

/**
 * Checks whether a string contains characters outside basic WinAnsi (Latin-1 / CP1252 printable).
 * Native PDF /Outlines titles support full UTF-16BE Unicode via PDFHexString.fromText,
 * while printable TOC cover pages using StandardFonts.Helvetica require WinAnsi encoding.
 */
export function detectNonWinAnsiChars(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    const isAsciiPrintable = code >= 0x20 && code <= 0x7e;
    const isLatin1Printable = code >= 0xa0 && code <= 0xff;
    const isCp1252Extra =
      code === 0x20ac || // €
      code === 0x201a || // ‚
      code === 0x0192 || // ƒ
      code === 0x201e || // „
      code === 0x2026 || // …
      code === 0x2020 || // †
      code === 0x2021 || // ‡
      code === 0x02c6 || // ˆ
      code === 0x2030 || // ‰
      code === 0x0160 || // Š
      code === 0x2039 || // ‹
      code === 0x0152 || // Œ
      code === 0x017d || // Ž
      code === 0x2018 || // ‘
      code === 0x2019 || // ’
      code === 0x201c || // “
      code === 0x201d || // ”
      code === 0x2022 || // •
      code === 0x2013 || // –
      code === 0x2014 || // —
      code === 0x02dc || // ˜
      code === 0x2122 || // ™
      code === 0x0161 || // š
      code === 0x203a || // ›
      code === 0x0153 || // œ
      code === 0x017e || // ž
      code === 0x0178; // Ÿ
    if (!isAsciiPrintable && !isLatin1Printable && !isCp1252Extra) {
      return true;
    }
  }
  return false;
}

/**
 * Ensures the outline list obeys strict ISO 32000 hierarchy rules:
 * - First item is always level 0.
 * - No item may jump more than +1 level deeper than its immediate predecessor.
 * - Every level is within [0, MAX_OUTLINE_LEVEL].
 */
export function normalizeOutlineLevels(items: readonly OutlineItem[]): OutlineItem[] {
  const result: OutlineItem[] = [];
  let prevLevel = -1;

  for (const item of items) {
    const requested = clampLevel(item.level);
    const maxAllowed = prevLevel < 0 ? 0 : Math.min(MAX_OUTLINE_LEVEL, prevLevel + 1);
    const level = Math.min(requested, maxAllowed);
    result.push({
      id: item.id,
      title: item.title,
      page: item.page,
      level,
      open: item.open ?? true,
    });
    prevLevel = level;
  }

  return result;
}

export function createOutlineItem(
  partial: { id: string; title: string; page: number; level?: number; open?: boolean },
  pageCount: number,
): OutlineItem {
  return {
    id: partial.id,
    title: sanitizeTitle(partial.title),
    page: clampPage(partial.page, pageCount),
    level: clampLevel(partial.level ?? 0),
    open: partial.open ?? true,
  };
}

export function addOutlineItem(
  items: readonly OutlineItem[],
  item: OutlineItem,
  afterId?: string,
): OutlineItem[] {
  if (items.length >= MAX_OUTLINE_ITEMS) return normalizeOutlineLevels(items);
  if (!afterId) return normalizeOutlineLevels([...items, item]);

  const idx = items.findIndex((entry) => entry.id === afterId);
  if (idx < 0) return normalizeOutlineLevels([...items, item]);

  const next = [...items.slice(0, idx + 1), item, ...items.slice(idx + 1)];
  return normalizeOutlineLevels(next);
}

export function updateOutlineItem(
  items: readonly OutlineItem[],
  id: string,
  patch: Partial<Pick<OutlineItem, 'title' | 'page' | 'level' | 'open'>>,
  pageCount: number,
): OutlineItem[] {
  const updated: OutlineItem[] = items.map((item) => {
    if (item.id !== id) return item;
    return {
      ...item,
      title: patch.title !== undefined ? patch.title.slice(0, MAX_TITLE_LENGTH) : item.title,
      page: patch.page !== undefined ? clampPage(patch.page, pageCount) : item.page,
      level: patch.level !== undefined ? clampLevel(patch.level) : item.level,
      open: patch.open !== undefined ? patch.open : (item.open ?? true),
    };
  });
  return normalizeOutlineLevels(updated);
}

export function removeOutlineItem(items: readonly OutlineItem[], id: string): OutlineItem[] {
  const filtered: OutlineItem[] = items.filter((item) => item.id !== id);
  return normalizeOutlineLevels(filtered);
}

export function duplicateOutlineItem(
  items: readonly OutlineItem[],
  id: string,
  newId: string,
): OutlineItem[] {
  if (items.length >= MAX_OUTLINE_ITEMS) return normalizeOutlineLevels(items);
  const idx = items.findIndex((item) => item.id === id);
  if (idx < 0) return normalizeOutlineLevels(items);
  const source = items[idx];
  const copy: OutlineItem = {
    id: newId,
    title: source.title,
    page: source.page,
    level: source.level,
    open: source.open ?? true,
  };
  return normalizeOutlineLevels([...items.slice(0, idx + 1), copy, ...items.slice(idx + 1)]);
}

export function canIndentItem(items: readonly OutlineItem[], id: string): boolean {
  const idx = items.findIndex((item) => item.id === id);
  if (idx <= 0) return false;
  const current = items[idx];
  const prev = items[idx - 1];
  const maxAllowed = Math.min(MAX_OUTLINE_LEVEL, prev.level + 1);
  return current.level < maxAllowed;
}

export function canOutdentItem(items: readonly OutlineItem[], id: string): boolean {
  const item = items.find((entry) => entry.id === id);
  if (!item) return false;
  return item.level > MIN_OUTLINE_LEVEL;
}

export function indentOutlineItem(items: readonly OutlineItem[], id: string): OutlineItem[] {
  const idx = items.findIndex((item) => item.id === id);
  if (idx <= 0) return normalizeOutlineLevels(items);
  const prev = items[idx - 1];
  const current = items[idx];
  const maxAllowed = Math.min(MAX_OUTLINE_LEVEL, prev.level + 1);
  if (current.level >= maxAllowed) return normalizeOutlineLevels(items);

  const next: OutlineItem[] = items.map((entry, i) =>
    i === idx ? { ...entry, level: current.level + 1 } : entry,
  );
  return normalizeOutlineLevels(next);
}

export function outdentOutlineItem(items: readonly OutlineItem[], id: string): OutlineItem[] {
  const idx = items.findIndex((item) => item.id === id);
  if (idx < 0) return normalizeOutlineLevels(items);
  const current = items[idx];
  if (current.level <= MIN_OUTLINE_LEVEL) return normalizeOutlineLevels(items);

  const next: OutlineItem[] = items.map((entry, i) =>
    i === idx ? { ...entry, level: current.level - 1 } : entry,
  );
  return normalizeOutlineLevels(next);
}

export function moveOutlineItem(
  items: readonly OutlineItem[],
  id: string,
  direction: 'up' | 'down',
): OutlineItem[] {
  const idx = items.findIndex((item) => item.id === id);
  if (idx < 0) return normalizeOutlineLevels(items);
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= items.length) return normalizeOutlineLevels(items);

  const next = [...items];
  const moved = next[idx];
  next[idx] = next[targetIdx];
  next[targetIdx] = moved;
  return normalizeOutlineLevels(next);
}

export function applyPageOffset(
  items: readonly OutlineItem[],
  offset: number,
  pageCount: number,
): OutlineItem[] {
  const safeOffset = Number.isFinite(offset) ? Math.round(offset) : 0;
  return items.map((item) => ({
    ...item,
    page: clampPage(item.page + safeOffset, pageCount),
  }));
}

export function buildOutlineTree(items: readonly OutlineItem[]): OutlineNode[] {
  const normalized = normalizeOutlineLevels(items);
  const roots: OutlineNode[] = [];
  const stack: OutlineNode[] = [];

  for (const item of normalized) {
    const node: OutlineNode = { ...item, children: [] };
    while (stack.length > 0 && stack[stack.length - 1].level >= node.level) {
      stack.pop();
    }
    if (stack.length === 0) {
      roots.push(node);
    } else {
      stack[stack.length - 1].children.push(node);
    }
    stack.push(node);
  }

  return roots;
}

/**
 * Computes exact ISO 32000-1 /Outlines dictionary links (Parent, Prev, Next, First, Last, Count)
 * for every bookmark item so PDF readers render valid nested collapsible sidebars.
 */
export function planPdfOutlineDictionary(
  items: readonly OutlineItem[],
  pageCount: number,
  pageOffset = 0,
): OutlinePlan {
  const validItems: OutlineItem[] = normalizeOutlineLevels(items).filter(
    (item) => sanitizeTitle(item.title).length > 0,
  );
  if (validItems.length === 0) {
    return {
      rootFirstIndex: null,
      rootLastIndex: null,
      rootVisibleCount: 0,
      entries: [],
    };
  }

  const totalPages = Math.max(1, Math.floor(pageCount) + Math.max(0, Math.floor(pageOffset)));
  const entries: PlannedOutlineEntry[] = validItems.map((item, index) => ({
    index,
    id: item.id,
    title: sanitizeTitle(item.title),
    level: item.level,
    targetPage: clampPage(item.page + pageOffset, totalPages),
    open: item.open ?? true,
    parentIndex: null,
    prevIndex: null,
    nextIndex: null,
    firstChildIndex: null,
    lastChildIndex: null,
    visibleDescendantCount: 0,
    totalDescendantCount: 0,
    signedCount: 0,
  }));

  const rootIndices: number[] = [];
  const childrenByParent: number[][] = entries.map(() => []);
  const stack: number[] = [];

  for (const entry of entries) {
    while (stack.length > 0 && entries[stack[stack.length - 1]].level >= entry.level) {
      stack.pop();
    }
    if (stack.length === 0) {
      entry.parentIndex = null;
      rootIndices.push(entry.index);
    } else {
      const parentIdx = stack[stack.length - 1];
      entry.parentIndex = parentIdx;
      childrenByParent[parentIdx].push(entry.index);
    }
    stack.push(entry.index);
  }

  // Link sibling Prev / Next and parent First / Last
  const linkSiblings = (siblings: readonly number[]) => {
    for (let i = 0; i < siblings.length; i += 1) {
      const current = entries[siblings[i]];
      current.prevIndex = i > 0 ? siblings[i - 1] : null;
      current.nextIndex = i < siblings.length - 1 ? siblings[i + 1] : null;
    }
  };

  linkSiblings(rootIndices);
  for (let parentIdx = 0; parentIdx < entries.length; parentIdx += 1) {
    const kids = childrenByParent[parentIdx];
    if (kids.length > 0) {
      entries[parentIdx].firstChildIndex = kids[0];
      entries[parentIdx].lastChildIndex = kids[kids.length - 1];
      linkSiblings(kids);
    }
  }

  // Bottom-up count computation (indices are in strict preorder, so reverse is postorder)
  for (let i = entries.length - 1; i >= 0; i -= 1) {
    const entry = entries[i];
    const kids = childrenByParent[i];
    let totalDesc = 0;
    let visibleDesc = 0;

    for (const kidIdx of kids) {
      const kid = entries[kidIdx];
      totalDesc += 1 + kid.totalDescendantCount;
      visibleDesc += 1 + (kid.open ? kid.visibleDescendantCount : 0);
    }

    entry.totalDescendantCount = totalDesc;
    entry.visibleDescendantCount = visibleDesc;
    if (totalDesc === 0) {
      entry.signedCount = 0;
    } else {
      entry.signedCount = entry.open ? visibleDesc : -visibleDesc;
    }
  }

  let rootVisibleCount = 0;
  for (const rIdx of rootIndices) {
    const rootEntry = entries[rIdx];
    rootVisibleCount += 1 + (rootEntry.open ? rootEntry.visibleDescendantCount : 0);
  }

  return {
    rootFirstIndex: rootIndices[0],
    rootLastIndex: rootIndices[rootIndices.length - 1],
    rootVisibleCount,
    entries,
  };
}

export function summarizeOutline(
  items: readonly OutlineItem[],
  pageCount: number,
): OutlineSummary {
  const safePageCount = Math.max(1, Math.floor(Number.isFinite(pageCount) ? pageCount : 1));
  const levelCounts: [number, number, number, number] = [0, 0, 0, 0];
  let maxDepth = 0;
  let outOfRangeCount = 0;
  let emptyTitleCount = 0;
  const pageSet = new Set<number>();

  for (const item of items) {
    const lvl = clampLevel(item.level);
    levelCounts[lvl] += 1;
    if (lvl > maxDepth) maxDepth = lvl;
    if (!Number.isFinite(item.page) || item.page < 1 || item.page > safePageCount) {
      outOfRangeCount += 1;
    } else {
      pageSet.add(Math.round(item.page));
    }
    if (sanitizeTitle(item.title).length === 0) {
      emptyTitleCount += 1;
    }
  }

  const coveredPageCount = pageSet.size;
  return {
    total: items.length,
    rootCount: levelCounts[0],
    maxDepth: items.length > 0 ? maxDepth + 1 : 0,
    levelCounts,
    outOfRangeCount,
    emptyTitleCount,
    coveredPageCount,
    coverageFraction: safePageCount > 0 ? coveredPageCount / safePageCount : 0,
  };
}

function parseSingleBulkLine(
  rawLine: string,
): { title: string; page: number; level: number } | null {
  const withoutCr = rawLine.replace(/\r$/, '');
  if (!withoutCr.trim()) return null;
  if (withoutCr.trimStart().startsWith('//')) return null;

  // Measure leading indentation (tab = 1 level, 2 spaces = 1 level)
  const leadingMatch = /^([ \t]*)(.*)$/.exec(withoutCr);
  const leading = leadingMatch ? leadingMatch[1] : '';
  let content = (leadingMatch ? leadingMatch[2] : withoutCr).trim();

  let level = 0;
  const markdownMatch = /^(#{1,6})\s+(.*)$/.exec(content);
  if (markdownMatch) {
    level = clampLevel(markdownMatch[1].length - 1);
    content = markdownMatch[2].trim();
  } else {
    let spaceUnits = 0;
    for (let i = 0; i < leading.length; i += 1) {
      if (leading[i] === '\t') {
        level += 1;
      } else {
        spaceUnits += 1;
      }
    }
    level = clampLevel(level + Math.floor(spaceUnits / 2));
  }

  // Strip optional leading bullet markers (-, *, •)
  content = content.replace(/^[-*•]\s+/, '').trim();
  if (!content) return null;

  let title = content;
  let page = 1;

  // Format 1: "Title | page"
  const pipeIdx = content.lastIndexOf('|');
  if (pipeIdx > 0) {
    const maybePage = content.slice(pipeIdx + 1).trim();
    const pageNum = Number.parseInt(maybePage.replace(/^p\.?\s*/i, ''), 10);
    if (Number.isFinite(pageNum) && pageNum >= 1 && /^(p\.?\s*)?\d+$/i.test(maybePage)) {
      title = content.slice(0, pipeIdx).trim();
      page = pageNum;
    } else {
      return null;
    }
  } else {
    // Format 2: "Title .... 12" or "Title - 12" or "Title  12"
    const dotOrDashMatch = /^(.*?)(?:\s*\.{2,}\s*|\s+[–—-]\s+)(\d+)$/.exec(content);
    if (dotOrDashMatch && dotOrDashMatch[1].trim().length > 0) {
      title = dotOrDashMatch[1].trim();
      page = Number.parseInt(dotOrDashMatch[2], 10);
    } else {
      const trailingSpaceMatch = /^(.*\S)\s{2,}(\d+)$/.exec(content);
      if (trailingSpaceMatch && trailingSpaceMatch[1].trim().length > 0) {
        title = trailingSpaceMatch[1].trim();
        page = Number.parseInt(trailingSpaceMatch[2], 10);
      }
    }
  }

  const cleanTitle = sanitizeTitle(title);
  if (!cleanTitle) return null;
  return { title: cleanTitle, page, level };
}

export function parseBulkOutline(
  text: string,
  pageCount: number,
  idPrefix = 'bulk',
): BulkParseResult {
  const safePageCount = Math.max(1, Math.floor(Number.isFinite(pageCount) ? pageCount : 1));
  const lines = text.split('\n');
  const rawItems: OutlineItem[] = [];
  let skippedLines = 0;
  let clampedPages = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line.trim() || line.trimStart().startsWith('//')) continue;
    if (rawItems.length >= MAX_OUTLINE_ITEMS) {
      skippedLines += 1;
      continue;
    }
    const parsed = parseSingleBulkLine(line);
    if (!parsed) {
      skippedLines += 1;
      continue;
    }
    const clamped = clampPage(parsed.page, safePageCount);
    if (clamped !== parsed.page) clampedPages += 1;

    rawItems.push({
      id: `${idPrefix}-${rawItems.length + 1}`,
      title: parsed.title,
      page: clamped,
      level: parsed.level,
      open: true,
    });
  }

  return {
    items: normalizeOutlineLevels(rawItems),
    skippedLines,
    clampedPages,
  };
}

export function serializeOutlineToText(items: readonly OutlineItem[]): string {
  const normalized = normalizeOutlineLevels(items);
  return normalized
    .map((item) => `${'  '.repeat(item.level)}${sanitizeTitle(item.title)} | ${item.page}`)
    .join('\n');
}

export function serializeOutlineToMarkdown(items: readonly OutlineItem[]): string {
  const normalized = normalizeOutlineLevels(items);
  return normalized
    .map((item) => `${'#'.repeat(item.level + 1)} ${sanitizeTitle(item.title)} | ${item.page}`)
    .join('\n');
}

export function exportOutlineJson(items: readonly OutlineItem[], docTitle?: string): string {
  const normalized = normalizeOutlineLevels(items);
  const payload = {
    format: 'lumi-pdf-outline-v1',
    title: docTitle ? sanitizeTitle(docTitle) : undefined,
    items: normalized.map((item) => ({
      title: sanitizeTitle(item.title),
      page: item.page,
      level: item.level,
      open: item.open ?? true,
    })),
  };
  return JSON.stringify(payload, null, 2);
}

export function importOutlineJson(
  raw: string,
  pageCount: number,
  idPrefix = 'imp',
): JsonImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'invalidJson' };
  }

  let candidateArray: unknown = null;
  let docTitle: string | undefined;

  if (Array.isArray(parsed)) {
    candidateArray = parsed;
  } else if (parsed && typeof parsed === 'object' && 'items' in parsed && Array.isArray(parsed.items)) {
    candidateArray = parsed.items;
    if ('title' in parsed && typeof parsed.title === 'string') {
      const cleaned = sanitizeTitle(parsed.title);
      if (cleaned) docTitle = cleaned;
    }
  } else {
    return { ok: false, error: 'invalidShape' };
  }

  if (!Array.isArray(candidateArray) || candidateArray.length === 0) {
    return { ok: false, error: 'empty' };
  }

  const imported: OutlineItem[] = [];
  for (let i = 0; i < candidateArray.length && imported.length < MAX_OUTLINE_ITEMS; i += 1) {
    const entry: unknown = candidateArray[i];
    if (!entry || typeof entry !== 'object') return { ok: false, error: 'invalidShape' };
    if (!('title' in entry) || typeof entry.title !== 'string') {
      return { ok: false, error: 'invalidShape' };
    }
    const title = sanitizeTitle(entry.title);
    if (!title) continue;
    const rawPage = 'page' in entry && typeof entry.page === 'number' ? entry.page : 1;
    const rawLevel = 'level' in entry && typeof entry.level === 'number' ? entry.level : 0;
    const rawOpen = 'open' in entry && typeof entry.open === 'boolean' ? entry.open : true;

    imported.push({
      id: `${idPrefix}-${imported.length + 1}`,
      title,
      page: clampPage(rawPage, pageCount),
      level: clampLevel(rawLevel),
      open: rawOpen,
    });
  }

  if (imported.length === 0) {
    return { ok: false, error: 'empty' };
  }

  return {
    ok: true,
    items: normalizeOutlineLevels(imported),
    docTitle,
  };
}

export function buildTocLayout(
  items: readonly OutlineItem[],
  pageCount: number,
  prependTocPage: boolean,
): TocLayoutEntry[] {
  const offset = prependTocPage ? 1 : 0;
  const maxPage = Math.max(1, Math.floor(pageCount)) + offset;
  const normalized: OutlineItem[] = normalizeOutlineLevels(items).filter(
    (item) => sanitizeTitle(item.title).length > 0,
  );
  return normalized.map((item) => {
    const sourcePage = clampPage(item.page, pageCount);
    return {
      id: item.id,
      title: sanitizeTitle(item.title),
      level: item.level,
      sourcePage,
      displayPage: clampPage(sourcePage + offset, maxPage),
      isTopLevel: item.level === 0,
    };
  });
}

export function sanitizeOutputFilename(raw: string): string {
  const trimmed = raw
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, '-')
    .replace(/\s+/g, '-');
  const fallback = 'document-bookmarked.pdf';
  if (!trimmed) return fallback;
  const withExt = trimmed.toLowerCase().endsWith('.pdf') ? trimmed : `${trimmed}.pdf`;
  return withExt.length > 120 ? `${withExt.slice(0, 116)}.pdf` : withExt;
}

export function buildDefaultOutputFilename(originalName: string): string {
  const clean = originalName.trim().replace(/\.pdf$/i, '');
  if (!clean) return 'document-bookmarked.pdf';
  return sanitizeOutputFilename(`${clean}-bookmarked.pdf`);
}

export function isLargePdfFile(bytes: number): boolean {
  return bytes >= LARGE_PDF_THRESHOLD_BYTES;
}

export function computeSizeDelta(beforeBytes: number, afterBytes: number): SizeDelta {
  const deltaBytes = afterBytes - beforeBytes;
  if (beforeBytes <= 0 || deltaBytes === 0) {
    return { deltaBytes: 0, fraction: 0, direction: 'same' };
  }
  return {
    deltaBytes,
    fraction: Math.abs(deltaBytes) / beforeBytes,
    direction: deltaBytes < 0 ? 'smaller' : 'larger',
  };
}
