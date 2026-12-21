export type NoteColor = 'paper' | 'amber' | 'sage' | 'sky' | 'rose' | 'lavender';

export const NOTE_COLORS: readonly NoteColor[] = [
  'paper',
  'amber',
  'sage',
  'sky',
  'rose',
  'lavender',
];

export type NoteTransform =
  | 'trim'
  | 'dedupe'
  | 'sort'
  | 'upper'
  | 'lower'
  | 'title'
  | 'bullet'
  | 'checkbox'
  | 'number';

export const NOTE_TRANSFORMS: readonly NoteTransform[] = [
  'trim',
  'dedupe',
  'sort',
  'upper',
  'lower',
  'title',
  'bullet',
  'checkbox',
  'number',
];

export type Note = {
  id: string;
  title: string;
  content: string;
  color: NoteColor;
  pinned: boolean;
  archived: boolean;
  order: number;
  updatedAt: string;
};

export type StarterNoteSeed = {
  id: string;
  title: string;
  content: string;
  color: NoteColor;
  pinned: boolean;
};

export type NoteStats = {
  words: number;
  chars: number;
  charsNoSpaces: number;
  lines: number;
  nonEmptyLines: number;
  readingSeconds: number;
  readingMinutes: number;
};

export type BackupPayload = {
  schema: 'lumi-clipboard-scratchpad';
  version: 1;
  exportedAt: string;
  notes: Note[];
};

export type ValidationErrorCode =
  | 'PAYLOAD_TOO_LARGE'
  | 'INVALID_JSON'
  | 'INVALID_SCHEMA'
  | 'INVALID_VERSION'
  | 'INVALID_NOTES'
  | 'EMPTY_BACKUP'
  | 'TOO_MANY_NOTES'
  | 'INVALID_NOTE'
  | 'TITLE_TOO_LONG'
  | 'CONTENT_TOO_LONG';

export type ParseBackupResult =
  | {
      ok: true;
      notes: Note[];
      exportedAt: string;
    }
  | {
      ok: false;
      code: ValidationErrorCode;
    };

export const BACKUP_SCHEMA = 'lumi-clipboard-scratchpad' as const;
export const BACKUP_VERSION = 1 as const;
export const MAX_NOTES = 100;
export const MAX_TITLE_LENGTH = 120;
export const MAX_CONTENT_LENGTH = 50_000;
export const MAX_BACKUP_BYTES = 2_000_000;
export const READING_WPM = 200;

const NOTE_COLOR_SET: ReadonlySet<string> = new Set(NOTE_COLORS);

export function isNoteColor(value: unknown): value is NoteColor {
  return typeof value === 'string' && NOTE_COLOR_SET.has(value);
}

export function normalizeLineEndings(text: string): string {
  return text.replace(/\r\n?/g, '\n');
}

export function normalizeSearchQuery(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/ł/g, 'l')
    .replace(/ß/g, 'ss')
    .trim();
}

export function buildStarterNotes(
  seeds: readonly StarterNoteSeed[],
  nowIso = new Date().toISOString(),
): Note[] {
  return seeds.slice(0, MAX_NOTES).map((seed, index) => ({
    id: seed.id,
    title: seed.title.slice(0, MAX_TITLE_LENGTH),
    content: seed.content.slice(0, MAX_CONTENT_LENGTH),
    color: seed.color,
    pinned: seed.pinned,
    archived: false,
    order: index,
    updatedAt: nowIso,
  }));
}

export function nextOrder(notes: readonly Note[]): number {
  let max = -1;
  for (const note of notes) {
    if (note.order > max) max = note.order;
  }
  return max + 1;
}

export function createNote(params: {
  id: string;
  title?: string;
  content?: string;
  color?: NoteColor;
  pinned?: boolean;
  order: number;
  updatedAt?: string;
}): Note {
  return {
    id: params.id,
    title: (params.title ?? '').slice(0, MAX_TITLE_LENGTH),
    content: (params.content ?? '').slice(0, MAX_CONTENT_LENGTH),
    color: params.color && isNoteColor(params.color) ? params.color : 'paper',
    pinned: Boolean(params.pinned),
    archived: false,
    order: params.order,
    updatedAt: params.updatedAt ?? new Date().toISOString(),
  };
}

export function sortNotes(notes: readonly Note[]): Note[] {
  return [...notes].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    if (a.order !== b.order) return a.order - b.order;
    return a.id.localeCompare(b.id);
  });
}

export function updateNote(
  notes: readonly Note[],
  targetId: string,
  patch: Partial<Pick<Note, 'title' | 'content' | 'color' | 'pinned' | 'archived'>>,
  nowIso = new Date().toISOString(),
): Note[] {
  return notes.map((note) => {
    if (note.id !== targetId) return note;
    return {
      ...note,
      title: patch.title !== undefined ? patch.title.slice(0, MAX_TITLE_LENGTH) : note.title,
      content:
        patch.content !== undefined ? patch.content.slice(0, MAX_CONTENT_LENGTH) : note.content,
      color: patch.color !== undefined && isNoteColor(patch.color) ? patch.color : note.color,
      pinned: patch.pinned !== undefined ? patch.pinned : note.pinned,
      archived: patch.archived !== undefined ? patch.archived : note.archived,
      updatedAt: nowIso,
    };
  });
}

export function deleteNote(notes: readonly Note[], targetId: string): Note[] {
  const typed: Note[] = [...notes];
  return typed.filter((note) => note.id !== targetId);
}

export function duplicateNote(
  notes: readonly Note[],
  targetId: string,
  newId: string,
  copySuffix: string,
  nowIso = new Date().toISOString(),
): Note[] {
  if (notes.length >= MAX_NOTES) return [...notes];
  const source = notes.find((note) => note.id === targetId);
  if (!source) return [...notes];

  const baseTitle = source.title.trim();
  const suffix = copySuffix.trim() ? ` ${copySuffix.trim()}` : '';
  const combinedTitle = (baseTitle + suffix).slice(0, MAX_TITLE_LENGTH);

  const ordered = sortNotes(notes);
  const insertIdx = ordered.findIndex((n) => n.id === targetId);
  const clone: Note = {
    ...source,
    id: newId,
    title: combinedTitle,
    archived: source.archived,
    updatedAt: nowIso,
  };
  ordered.splice(insertIdx + 1, 0, clone);
  return ordered.map((note, idx) => ({ ...note, order: idx }));
}

export function reorderNote(
  notes: readonly Note[],
  targetId: string,
  direction: 'left' | 'right',
  visibleIds?: readonly string[],
): Note[] {
  const ordered = sortNotes(notes);
  const visibleSet = visibleIds ? new Set(visibleIds) : null;
  const target = ordered.find((n) => n.id === targetId);
  if (!target) return ordered;

  const group: Note[] = ordered.filter(
    (n) =>
      n.pinned === target.pinned &&
      n.archived === target.archived &&
      (!visibleSet || visibleSet.has(n.id)),
  );
  const groupIdx = group.findIndex((n) => n.id === targetId);
  const neighborIdx = direction === 'left' ? groupIdx - 1 : groupIdx + 1;
  if (groupIdx < 0 || neighborIdx < 0 || neighborIdx >= group.length) {
    return ordered;
  }

  const neighbor = group[neighborIdx];
  const idxA = ordered.findIndex((n) => n.id === target.id);
  const idxB = ordered.findIndex((n) => n.id === neighbor.id);
  if (idxA < 0 || idxB < 0) return ordered;

  const swapped = [...ordered];
  const temp = swapped[idxA];
  swapped[idxA] = swapped[idxB];
  swapped[idxB] = temp;

  return swapped.map((note, idx) => ({ ...note, order: idx }));
}

export function filterNotes(
  notes: readonly Note[],
  options: {
    query?: string;
    color?: NoteColor | 'all';
    archivedFilter?: 'active' | 'archived';
  } = {},
): Note[] {
  const ordered = sortNotes(notes);
  const normalizedQuery = normalizeSearchQuery(options.query ?? '');
  const colorFilter = options.color ?? 'all';
  const showArchived = options.archivedFilter === 'archived';

  return ordered.filter((note) => {
    if (note.archived !== showArchived) return false;
    if (colorFilter !== 'all' && note.color !== colorFilter) return false;
    if (!normalizedQuery) return true;
    const haystack = normalizeSearchQuery(`${note.title}\n${note.content}`);
    return haystack.includes(normalizedQuery);
  });
}

const LIST_PREFIX_PATTERN = /^(\s*)(?:[-*•]\s+\[[ xX]\]\s+|[-*•]\s+|\d+[.)]\s+)/;

function stripListPrefix(line: string): string {
  return line.replace(LIST_PREFIX_PATTERN, '$1');
}

function toTitleCase(text: string): string {
  return text
    .toLocaleLowerCase()
    .replace(/(^|[\s([{"“‘/—–-])(\p{L})/gu, (_, lead: string, ch: string) => {
      return lead + ch.toLocaleUpperCase();
    });
}

export function applyTransform(text: string, transform: NoteTransform): string {
  const normalized = normalizeLineEndings(text);

  switch (transform) {
    case 'trim': {
      return normalized
        .split('\n')
        .map((line) => line.trim())
        .join('\n');
    }
    case 'dedupe': {
      const seen = new Set<string>();
      const out: string[] = [];
      for (const line of normalized.split('\n')) {
        const key = line.trim();
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(line);
      }
      return out.join('\n');
    }
    case 'sort': {
      const lines = normalized.split('\n');
      const nonEmpty: string[] = lines.filter((line) => line.trim().length > 0);
      const emptyCount = lines.length - nonEmpty.length;
      nonEmpty.sort((a, b) =>
        a.trim().localeCompare(b.trim(), undefined, {
          sensitivity: 'base',
          numeric: true,
        }),
      );
      if (emptyCount > 0) {
        for (let i = 0; i < emptyCount; i += 1) nonEmpty.push('');
      }
      return nonEmpty.join('\n');
    }
    case 'upper':
      return normalized.toLocaleUpperCase();
    case 'lower':
      return normalized.toLocaleLowerCase();
    case 'title':
      return toTitleCase(normalized);
    case 'bullet': {
      return normalized
        .split('\n')
        .map((line) => {
          if (line.trim().length === 0) return '';
          return `- ${stripListPrefix(line).trim()}`;
        })
        .join('\n');
    }
    case 'checkbox': {
      return normalized
        .split('\n')
        .map((line) => {
          if (line.trim().length === 0) return '';
          return `- [ ] ${stripListPrefix(line).trim()}`;
        })
        .join('\n');
    }
    case 'number': {
      let counter = 0;
      return normalized
        .split('\n')
        .map((line) => {
          if (line.trim().length === 0) return '';
          counter += 1;
          return `${counter}. ${stripListPrefix(line).trim()}`;
        })
        .join('\n');
    }
  }
}

export function computeStats(text: string): NoteStats {
  const normalized = normalizeLineEndings(text);
  const chars = normalized.length;
  const charsNoSpaces = normalized.replace(/\s+/g, '').length;
  const trimmed = normalized.trim();
  const words = trimmed.length === 0 ? 0 : trimmed.split(/\s+/).length;
  const splitLines = normalized.length === 0 ? [] : normalized.split('\n');
  const lines = splitLines.length;
  const nonEmptyLines = splitLines.filter((line) => line.trim().length > 0).length;
  const readingSeconds = words === 0 ? 0 : Math.max(1, Math.ceil((words / READING_WPM) * 60));
  const readingMinutes = words === 0 ? 0 : Math.max(1, Math.ceil(words / READING_WPM));

  return {
    words,
    chars,
    charsNoSpaces,
    lines,
    nonEmptyLines,
    readingSeconds,
    readingMinutes,
  };
}

export function computeTotalStats(notes: readonly Note[]): NoteStats {
  const perNote = notes.map((note) => computeStats(note.content));
  const wordsArr: number[] = perNote.map((s) => s.words);
  const charsArr: number[] = perNote.map((s) => s.chars);
  const charsNoSpacesArr: number[] = perNote.map((s) => s.charsNoSpaces);
  const linesArr: number[] = perNote.map((s) => s.lines);
  const nonEmptyArr: number[] = perNote.map((s) => s.nonEmptyLines);

  const words = wordsArr.reduce((acc, n) => acc + n, 0);
  const chars = charsArr.reduce((acc, n) => acc + n, 0);
  const charsNoSpaces = charsNoSpacesArr.reduce((acc, n) => acc + n, 0);
  const lines = linesArr.reduce((acc, n) => acc + n, 0);
  const nonEmptyLines = nonEmptyArr.reduce((acc, n) => acc + n, 0);
  const readingSeconds = words === 0 ? 0 : Math.max(1, Math.ceil((words / READING_WPM) * 60));
  const readingMinutes = words === 0 ? 0 : Math.max(1, Math.ceil(words / READING_WPM));

  return {
    words,
    chars,
    charsNoSpaces,
    lines,
    nonEmptyLines,
    readingSeconds,
    readingMinutes,
  };
}

export function formatNoteAsMarkdown(
  note: Note,
  options: {
    untitled?: string;
    pinnedTag?: string;
    archivedTag?: string;
  } = {},
): string {
  const title = note.title.trim() || options.untitled || 'Untitled';
  const tags: string[] = [];
  if (note.pinned && options.pinnedTag) tags.push(options.pinnedTag);
  if (note.archived && options.archivedTag) tags.push(options.archivedTag);
  const suffix = tags.length > 0 ? ` [${tags.join(', ')}]` : '';
  const body = normalizeLineEndings(note.content);
  return body.length > 0 ? `## ${title}${suffix}\n\n${body}` : `## ${title}${suffix}`;
}

export function formatAllNotesAsMarkdown(
  notes: readonly Note[],
  options: {
    heading?: string;
    untitled?: string;
    pinnedTag?: string;
    archivedTag?: string;
  } = {},
): string {
  const ordered = sortNotes(notes);
  const sections = ordered.map((note) => formatNoteAsMarkdown(note, options));
  const header = options.heading ? `# ${options.heading}\n\n` : '';
  return header + sections.join('\n\n---\n\n');
}

export function slugifyFilename(title: string, fallback = 'note'): string {
  const cleaned = normalizeSearchQuery(title)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || fallback;
}

export function serializeBackupJson(
  notes: readonly Note[],
  exportedAt = new Date().toISOString(),
): string {
  const payload: BackupPayload = {
    schema: BACKUP_SCHEMA,
    version: BACKUP_VERSION,
    exportedAt,
    notes: sortNotes(notes).map((note, idx) => ({
      id: note.id,
      title: note.title.slice(0, MAX_TITLE_LENGTH),
      content: note.content.slice(0, MAX_CONTENT_LENGTH),
      color: note.color,
      pinned: note.pinned,
      archived: note.archived,
      order: idx,
      updatedAt: note.updatedAt,
    })),
  };
  return JSON.stringify(payload, null, 2);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseBackupJson(raw: string): ParseBackupResult {
  if (raw.length > MAX_BACKUP_BYTES) {
    return { ok: false, code: 'PAYLOAD_TOO_LARGE' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, code: 'INVALID_JSON' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, code: 'INVALID_SCHEMA' };
  }

  if (!('schema' in parsed) || parsed.schema !== BACKUP_SCHEMA) {
    return { ok: false, code: 'INVALID_SCHEMA' };
  }

  if (!('version' in parsed) || parsed.version !== BACKUP_VERSION) {
    return { ok: false, code: 'INVALID_VERSION' };
  }

  if (!('notes' in parsed) || !Array.isArray(parsed.notes)) {
    return { ok: false, code: 'INVALID_NOTES' };
  }

  if (parsed.notes.length === 0) {
    return { ok: false, code: 'EMPTY_BACKUP' };
  }

  if (parsed.notes.length > MAX_NOTES) {
    return { ok: false, code: 'TOO_MANY_NOTES' };
  }

  const exportedAt =
    'exportedAt' in parsed && typeof parsed.exportedAt === 'string' && parsed.exportedAt.length <= 64
      ? parsed.exportedAt
      : new Date().toISOString();

  const usedIds = new Set<string>();
  const validNotes: Note[] = [];

  for (let i = 0; i < parsed.notes.length; i += 1) {
    const item: unknown = parsed.notes[i];
    if (!isPlainObject(item)) {
      return { ok: false, code: 'INVALID_NOTE' };
    }

    const rawId = 'id' in item ? item.id : undefined;
    const rawTitle = 'title' in item ? item.title : undefined;
    const rawContent = 'content' in item ? item.content : undefined;
    const rawColor = 'color' in item ? item.color : undefined;
    const rawPinned = 'pinned' in item ? item.pinned : undefined;
    const rawArchived = 'archived' in item ? item.archived : false;
    const rawOrder = 'order' in item ? item.order : i;
    const rawUpdatedAt = 'updatedAt' in item ? item.updatedAt : exportedAt;

    if (typeof rawId !== 'string' || rawId.trim().length === 0 || rawId.length > 64) {
      return { ok: false, code: 'INVALID_NOTE' };
    }
    if (typeof rawTitle !== 'string') {
      return { ok: false, code: 'INVALID_NOTE' };
    }
    if (rawTitle.length > MAX_TITLE_LENGTH) {
      return { ok: false, code: 'TITLE_TOO_LONG' };
    }
    if (typeof rawContent !== 'string') {
      return { ok: false, code: 'INVALID_NOTE' };
    }
    if (rawContent.length > MAX_CONTENT_LENGTH) {
      return { ok: false, code: 'CONTENT_TOO_LONG' };
    }
    if (!isNoteColor(rawColor)) {
      return { ok: false, code: 'INVALID_NOTE' };
    }
    if (typeof rawPinned !== 'boolean' || typeof rawArchived !== 'boolean') {
      return { ok: false, code: 'INVALID_NOTE' };
    }
    if (typeof rawOrder !== 'number' || !Number.isFinite(rawOrder)) {
      return { ok: false, code: 'INVALID_NOTE' };
    }
    if (typeof rawUpdatedAt !== 'string' || rawUpdatedAt.length > 64) {
      return { ok: false, code: 'INVALID_NOTE' };
    }

    let id = rawId.trim();
    if (usedIds.has(id)) {
      let suffix = 2;
      while (usedIds.has(`${id}-${suffix}`)) suffix += 1;
      id = `${id}-${suffix}`;
    }
    usedIds.add(id);

    validNotes.push({
      id,
      title: rawTitle,
      content: normalizeLineEndings(rawContent),
      color: rawColor,
      pinned: rawPinned,
      archived: rawArchived,
      order: rawOrder,
      updatedAt: rawUpdatedAt,
    });
  }

  const normalized = sortNotes(validNotes).map((note, idx) => ({ ...note, order: idx }));
  return {
    ok: true,
    notes: normalized,
    exportedAt,
  };
}

export function mergeNotes(
  existing: readonly Note[],
  incoming: readonly Note[],
  makeId: (seed: string) => string,
): { notes: Note[]; added: number; truncated: boolean } {
  const usedIds = new Set(existing.map((n) => n.id));
  const combined: Note[] = [...existing];
  let added = 0;
  let truncated = false;

  for (const note of incoming) {
    if (combined.length >= MAX_NOTES) {
      truncated = true;
      break;
    }
    let nextId = note.id;
    if (usedIds.has(nextId)) {
      let attempt = 1;
      nextId = makeId(`${note.id}-imp-${attempt}`);
      while (usedIds.has(nextId)) {
        attempt += 1;
        nextId = makeId(`${note.id}-imp-${attempt}`);
      }
    }
    usedIds.add(nextId);
    combined.push({
      ...note,
      id: nextId,
      order: nextOrder(combined),
    });
    added += 1;
  }

  return {
    notes: sortNotes(combined).map((note, idx) => ({ ...note, order: idx })),
    added,
    truncated,
  };
}
