import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyTransform,
  BACKUP_SCHEMA,
  BACKUP_VERSION,
  buildStarterNotes,
  computeStats,
  computeTotalStats,
  createNote,
  deleteNote,
  duplicateNote,
  filterNotes,
  formatAllNotesAsMarkdown,
  formatNoteAsMarkdown,
  isNoteColor,
  MAX_BACKUP_BYTES,
  MAX_CONTENT_LENGTH,
  MAX_NOTES,
  MAX_TITLE_LENGTH,
  mergeNotes,
  nextOrder,
  parseBackupJson,
  reorderNote,
  serializeBackupJson,
  slugifyFilename,
  sortNotes,
  updateNote,
  type Note,
} from '../src/apps/clipboard-sticky-scratchpad/scratchpad.ts';

const FIXED_ISO = '2026-12-21T08:00:00.000Z';

const EN_STARTER_SEEDS = [
  {
    id: 'starter-meeting',
    title: 'Meeting Takeaways',
    color: 'amber' as const,
    pinned: true,
    content:
      '- Confirm Q2 onboarding copy before Friday\n- Share API latency benchmarks with backend team\n- Schedule 20-min design review on Tuesday\n- Owner: Maya (release notes), Liam (QA sign-off)',
  },
  {
    id: 'starter-code',
    title: 'Code Snippet',
    color: 'sky' as const,
    pinned: true,
    content:
      "const slugify = (text) =>\n  text\n    .toLowerCase()\n    .trim()\n    .replace(/[^a-z0-9]+/g, '-')\n    .replace(/^-+|-+$/g, '');",
  },
  {
    id: 'starter-shopping',
    title: 'Shopping Checklist',
    color: 'sage' as const,
    pinned: false,
    content:
      '- [ ] Whole-bean espresso (250g)\n- [ ] Oat milk (2 cartons)\n- [ ] Sourdough loaf\n- [ ] Cherry tomatoes & basil\n- [ ] Olive oil refill',
  },
  {
    id: 'starter-links',
    title: 'Quick Links',
    color: 'lavender' as const,
    pinned: false,
    content:
      'MDN Web Docs — https://developer.mozilla.org\nTypeScript Handbook — https://www.typescriptlang.org/docs\nAstro Documentation — https://docs.astro.build\nRFC Editor — https://www.rfc-editor.org',
  },
];

const VI_STARTER_SEEDS = [
  {
    id: 'starter-meeting',
    title: 'Tóm tắt cuộc họp',
    color: 'amber' as const,
    pinned: true,
    content:
      '- Chốt nội dung hướng dẫn quý 2 trước thứ Sáu\n- Gửi số liệu độ trễ API cho nhóm backend\n- Đặt lịch duyệt thiết kế 20 phút vào thứ Ba\n- Phụ trách: Minh (ghi chú phát hành), Lan (kiểm thử QA)',
  },
  {
    id: 'starter-code',
    title: 'Đoạn mã nhanh',
    color: 'sky' as const,
    pinned: true,
    content:
      "const slugify = (text) =>\n  text\n    .toLowerCase()\n    .trim()\n    .replace(/[^a-z0-9]+/g, '-')\n    .replace(/^-+|-+$/g, '');",
  },
  {
    id: 'starter-shopping',
    title: 'Danh sách mua sắm',
    color: 'sage' as const,
    pinned: false,
    content:
      '- [ ] Cà phê espresso hạt (250g)\n- [ ] Sữa yến mạch (2 hộp)\n- [ ] Bánh mì men tự nhiên\n- [ ] Cà chua bi và húng quế\n- [ ] Dầu ô liu chai refill',
  },
  {
    id: 'starter-links',
    title: 'Liên kết nhanh',
    color: 'lavender' as const,
    pinned: false,
    content:
      'MDN Web Docs — https://developer.mozilla.org\nTypeScript Handbook — https://www.typescriptlang.org/docs\nAstro Documentation — https://docs.astro.build\nRFC Editor — https://www.rfc-editor.org',
  },
];

test('isNoteColor accepts only the 6 supported colors', () => {
  for (const c of ['paper', 'amber', 'sage', 'sky', 'rose', 'lavender']) {
    assert.equal(isNoteColor(c), true);
  }
  assert.equal(isNoteColor('neon'), false);
  assert.equal(isNoteColor(null), false);
  assert.equal(isNoteColor(42), false);
});

test('worked example: exact EN starter wall stats match documented copy', () => {
  const notes = buildStarterNotes(EN_STARTER_SEEDS, FIXED_ISO);
  assert.equal(notes.length, 4);
  assert.equal(notes.filter((n) => n.pinned).length, 2);

  const meeting = computeStats(notes[0].content);
  assert.deepEqual(
    { words: meeting.words, chars: meeting.chars, lines: meeting.lines },
    { words: 30, chars: 184, lines: 4 },
  );
  const code = computeStats(notes[1].content);
  assert.deepEqual(
    { words: code.words, chars: code.chars, lines: code.lines },
    { words: 12, chars: 126, lines: 6 },
  );
  const shopping = computeStats(notes[2].content);
  assert.deepEqual(
    { words: shopping.words, chars: shopping.chars, lines: shopping.lines },
    { words: 31, chars: 133, lines: 5 },
  );
  const links = computeStats(notes[3].content);
  assert.deepEqual(
    { words: links.words, chars: links.chars, lines: links.lines },
    { words: 17, chars: 189, lines: 4 },
  );

  const total = computeTotalStats(notes);
  assert.equal(total.words, 90);
  assert.equal(total.chars, 632);
  assert.equal(total.charsNoSpaces, 528);
  assert.equal(total.lines, 19);
  assert.equal(total.nonEmptyLines, 19);
  assert.equal(total.readingSeconds, 27);
  assert.equal(total.readingMinutes, 1);
});

test('worked example: exact VI starter wall stats match documented copy', () => {
  const notes = buildStarterNotes(VI_STARTER_SEEDS, FIXED_ISO);
  const total = computeTotalStats(notes);
  assert.equal(total.words, 114);
  assert.equal(total.chars, 647);
  assert.equal(total.charsNoSpaces, 519);
  assert.equal(total.lines, 19);
  assert.equal(total.readingSeconds, 35);
});

test('CRUD helpers enforce bounds and update timestamps cleanly', () => {
  const initial = buildStarterNotes(EN_STARTER_SEEDS, FIXED_ISO);
  assert.equal(nextOrder(initial), 4);

  const added = createNote({
    id: 'n-extra',
    title: 'A'.repeat(MAX_TITLE_LENGTH + 20),
    content: 'B'.repeat(MAX_CONTENT_LENGTH + 100),
    color: 'rose',
    order: nextOrder(initial),
    updatedAt: FIXED_ISO,
  });
  assert.equal(added.title.length, MAX_TITLE_LENGTH);
  assert.equal(added.content.length, MAX_CONTENT_LENGTH);
  assert.equal(added.color, 'rose');

  const updated = updateNote(
    [...initial, added],
    'n-extra',
    { title: 'Renamed', pinned: true, archived: false },
    '2026-12-21T09:00:00.000Z',
  );
  const renamed = updated.find((n) => n.id === 'n-extra');
  assert.ok(renamed);
  assert.equal(renamed.title, 'Renamed');
  assert.equal(renamed.pinned, true);
  assert.equal(renamed.updatedAt, '2026-12-21T09:00:00.000Z');

  const duped = duplicateNote(initial, 'starter-code', 'starter-code-2', '(copy)', FIXED_ISO);
  assert.equal(duped.length, 5);
  assert.equal(duped[2].id, 'starter-code-2');
  assert.equal(duped[2].title, 'Code Snippet (copy)');
  assert.equal(duped[2].pinned, true);

  const removed = deleteNote(duped, 'starter-code-2');
  assert.equal(removed.length, 4);
  assert.equal(removed.some((n) => n.id === 'starter-code-2'), false);
});

test('duplicateNote respects MAX_NOTES ceiling', () => {
  const full: Note[] = Array.from({ length: MAX_NOTES }, (_, i) =>
    createNote({ id: `n-${i}`, title: `Note ${i}`, order: i, updatedAt: FIXED_ISO }),
  );
  const after = duplicateNote(full, 'n-0', 'n-overflow', '(copy)', FIXED_ISO);
  assert.equal(after.length, MAX_NOTES);
});

test('pin-aware sorting and reordering keep pinned notes grouped ahead of unpinned', () => {
  const notes = buildStarterNotes(EN_STARTER_SEEDS, FIXED_ISO);
  // Swap order of pinned notes
  const afterPinnedSwap = reorderNote(notes, 'starter-code', 'left');
  assert.deepEqual(
    sortNotes(afterPinnedSwap).map((n) => n.id),
    ['starter-code', 'starter-meeting', 'starter-shopping', 'starter-links'],
  );

  // Trying to move an unpinned note left past the pinned boundary is a no-op
  const afterBoundaryTry = reorderNote(afterPinnedSwap, 'starter-shopping', 'left');
  assert.deepEqual(
    sortNotes(afterBoundaryTry).map((n) => n.id),
    ['starter-code', 'starter-meeting', 'starter-shopping', 'starter-links'],
  );

  // Moving unpinned note right swaps within unpinned group
  const afterUnpinnedSwap = reorderNote(afterPinnedSwap, 'starter-shopping', 'right');
  assert.deepEqual(
    sortNotes(afterUnpinnedSwap).map((n) => n.id),
    ['starter-code', 'starter-meeting', 'starter-links', 'starter-shopping'],
  );
});

test('filterNotes supports accent-insensitive Vietnamese search, color filter, and archive tab', () => {
  const notes = buildStarterNotes(VI_STARTER_SEEDS, FIXED_ISO);
  const archived = updateNote(notes, 'starter-links', { archived: true }, FIXED_ISO);

  // Search without diacritics matches "Danh sách mua sắm" and "Cà phê"
  const searchCoffee = filterNotes(archived, { query: 'ca phe' });
  assert.deepEqual(searchCoffee.map((n) => n.id), ['starter-shopping']);

  const searchTitle = filterNotes(archived, { query: 'tom tat cuoc hop' });
  assert.deepEqual(searchTitle.map((n) => n.id), ['starter-meeting']);

  // Color filter
  const skyOnly = filterNotes(archived, { color: 'sky' });
  assert.deepEqual(skyOnly.map((n) => n.id), ['starter-code']);

  // Archived tab
  const archivedOnly = filterNotes(archived, { archivedFilter: 'archived' });
  assert.deepEqual(archivedOnly.map((n) => n.id), ['starter-links']);
  const activeOnly = filterNotes(archived, { archivedFilter: 'active' });
  assert.equal(activeOnly.length, 3);
});

test('applyTransform handles all 9 transforms and chained worked example', () => {
  // Worked example chain: trim -> dedupe -> sort
  const raw = '  banana\r\nApple\nbanana\n  cherry  ';
  const chained = applyTransform(
    applyTransform(applyTransform(raw, 'trim'), 'dedupe'),
    'sort',
  );
  assert.equal(chained, 'Apple\nbanana\ncherry');

  // Case transforms (including Unicode & apostrophes)
  assert.equal(applyTransform('Hello World', 'upper'), 'HELLO WORLD');
  assert.equal(applyTransform('Hello World', 'lower'), 'hello world');
  assert.equal(applyTransform("don't stop hello WORLD", 'title'), "Don't Stop Hello World");
  assert.equal(applyTransform('xin chào việt nam', 'title'), 'Xin Chào Việt Nam');

  // List transforms strip existing prefixes and preserve blank lines
  const mixed = '- [x] Alpha\n\n* Beta\n3. Gamma';
  assert.equal(applyTransform(mixed, 'bullet'), '- Alpha\n\n- Beta\n- Gamma');
  assert.equal(applyTransform(mixed, 'checkbox'), '- [ ] Alpha\n\n- [ ] Beta\n- [ ] Gamma');
  assert.equal(applyTransform(mixed, 'number'), '1. Alpha\n\n2. Beta\n3. Gamma');

  // Sort pushes blank lines to the bottom and sorts naturally
  assert.equal(applyTransform('item 10\n\nitem 2\nitem 1', 'sort'), 'item 1\nitem 2\nitem 10\n');
});

test('computeStats handles empty, whitespace-only, and CRLF text accurately', () => {
  assert.deepEqual(computeStats(''), {
    words: 0,
    chars: 0,
    charsNoSpaces: 0,
    lines: 0,
    nonEmptyLines: 0,
    readingSeconds: 0,
    readingMinutes: 0,
  });

  const ws = computeStats('   \n  \t ');
  assert.equal(ws.words, 0);
  assert.equal(ws.lines, 2);
  assert.equal(ws.nonEmptyLines, 0);

  const crlf = computeStats('one two\r\nthree');
  assert.equal(crlf.words, 3);
  assert.equal(crlf.lines, 2);
  assert.equal(crlf.chars, 13);
});

test('Markdown serialization and filename slugifier produce clean output', () => {
  const notes = buildStarterNotes(EN_STARTER_SEEDS, FIXED_ISO);
  const singleMd = formatNoteAsMarkdown(notes[0], { pinnedTag: 'Pinned' });
  assert.ok(singleMd.startsWith('## Meeting Takeaways [Pinned]\n\n'));

  const bundle = formatAllNotesAsMarkdown(notes, {
    heading: 'Clipboard Scratchpad Notes',
    untitled: 'Untitled',
    pinnedTag: 'Pinned',
  });
  assert.ok(bundle.startsWith('# Clipboard Scratchpad Notes\n\n'));
  assert.equal(bundle.split('\n\n---\n\n').length, 4);

  assert.equal(slugifyFilename('Tóm tắt cuộc họp #2!'), 'tom-tat-cuoc-hop-2');
  assert.equal(slugifyFilename('   ', 'fallback'), 'fallback');
});

test('JSON backup round-trips cleanly and handles duplicate IDs', () => {
  const notes = buildStarterNotes(EN_STARTER_SEEDS, FIXED_ISO);
  const json = serializeBackupJson(notes, FIXED_ISO);
  const parsed = parseBackupJson(json);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.exportedAt, FIXED_ISO);
  assert.equal(parsed.notes.length, 4);
  assert.equal(parsed.notes[0].title, 'Meeting Takeaways');

  // Duplicate IDs inside backup payload get disambiguated
  const rawDup = JSON.stringify({
    schema: BACKUP_SCHEMA,
    version: BACKUP_VERSION,
    exportedAt: FIXED_ISO,
    notes: [
      { id: 'dup', title: 'First', content: 'A', color: 'paper', pinned: false, archived: false, order: 0, updatedAt: FIXED_ISO },
      { id: 'dup', title: 'Second', content: 'B', color: 'amber', pinned: false, archived: false, order: 1, updatedAt: FIXED_ISO },
    ],
  });
  const parsedDup = parseBackupJson(rawDup);
  assert.equal(parsedDup.ok, true);
  if (!parsedDup.ok) return;
  assert.deepEqual(
    parsedDup.notes.map((n) => n.id),
    ['dup', 'dup-2'],
  );
});

test('parseBackupJson rejects invalid, malformed, oversized, and out-of-bounds payloads', () => {
  assert.deepEqual(parseBackupJson('x'.repeat(MAX_BACKUP_BYTES + 1)), {
    ok: false,
    code: 'PAYLOAD_TOO_LARGE',
  });
  assert.deepEqual(parseBackupJson('{bad json'), {
    ok: false,
    code: 'INVALID_JSON',
  });
  assert.deepEqual(parseBackupJson('[]'), {
    ok: false,
    code: 'INVALID_SCHEMA',
  });
  assert.deepEqual(parseBackupJson(JSON.stringify({ schema: 'other', version: 1, notes: [] })), {
    ok: false,
    code: 'INVALID_SCHEMA',
  });
  assert.deepEqual(
    parseBackupJson(JSON.stringify({ schema: BACKUP_SCHEMA, version: 2, notes: [] })),
    { ok: false, code: 'INVALID_VERSION' },
  );
  assert.deepEqual(
    parseBackupJson(JSON.stringify({ schema: BACKUP_SCHEMA, version: 1, notes: 'nope' })),
    { ok: false, code: 'INVALID_NOTES' },
  );
  assert.deepEqual(
    parseBackupJson(JSON.stringify({ schema: BACKUP_SCHEMA, version: 1, notes: [] })),
    { ok: false, code: 'EMPTY_BACKUP' },
  );

  const tooMany = Array.from({ length: MAX_NOTES + 1 }, (_, i) => ({
    id: `n-${i}`,
    title: 't',
    content: 'c',
    color: 'paper',
    pinned: false,
    archived: false,
    order: i,
    updatedAt: FIXED_ISO,
  }));
  assert.deepEqual(
    parseBackupJson(JSON.stringify({ schema: BACKUP_SCHEMA, version: 1, notes: tooMany })),
    { ok: false, code: 'TOO_MANY_NOTES' },
  );

  assert.deepEqual(
    parseBackupJson(
      JSON.stringify({
        schema: BACKUP_SCHEMA,
        version: 1,
        notes: [
          {
            id: 'bad-color',
            title: 'Ok',
            content: 'Body',
            color: 'neon',
            pinned: false,
            archived: false,
            order: 0,
            updatedAt: FIXED_ISO,
          },
        ],
      }),
    ),
    { ok: false, code: 'INVALID_NOTE' },
  );

  assert.deepEqual(
    parseBackupJson(
      JSON.stringify({
        schema: BACKUP_SCHEMA,
        version: 1,
        notes: [
          {
            id: 'long-title',
            title: 'A'.repeat(MAX_TITLE_LENGTH + 1),
            content: 'Body',
            color: 'paper',
            pinned: false,
            archived: false,
            order: 0,
            updatedAt: FIXED_ISO,
          },
        ],
      }),
    ),
    { ok: false, code: 'TITLE_TOO_LONG' },
  );

  assert.deepEqual(
    parseBackupJson(
      JSON.stringify({
        schema: BACKUP_SCHEMA,
        version: 1,
        notes: [
          {
            id: 'long-body',
            title: 'Ok',
            content: 'C'.repeat(MAX_CONTENT_LENGTH + 1),
            color: 'paper',
            pinned: false,
            archived: false,
            order: 0,
            updatedAt: FIXED_ISO,
          },
        ],
      }),
    ),
    { ok: false, code: 'CONTENT_TOO_LONG' },
  );
});

test('mergeNotes avoids ID collisions and reports truncation at MAX_NOTES', () => {
  const existing = Array.from({ length: MAX_NOTES - 1 }, (_, i) =>
    createNote({ id: `n-${i}`, title: `Existing ${i}`, order: i, updatedAt: FIXED_ISO }),
  );
  const incoming = [
    createNote({ id: 'n-0', title: 'Imported A', order: 0, updatedAt: FIXED_ISO }),
    createNote({ id: 'n-new', title: 'Imported B', order: 1, updatedAt: FIXED_ISO }),
  ];

  let seq = 0;
  const merged = mergeNotes(existing, incoming, (seed) => `${seed}-${++seq}`);
  assert.equal(merged.added, 1);
  assert.equal(merged.truncated, true);
  assert.equal(merged.notes.length, MAX_NOTES);
  assert.equal(new Set(merged.notes.map((n) => n.id)).size, MAX_NOTES);
});
