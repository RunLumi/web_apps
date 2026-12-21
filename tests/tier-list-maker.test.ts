import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  addImageCard,
  addTextCardsBatch,
  addTier,
  clearTier,
  computeBoardStats,
  computeCanvasLayout,
  computeResizedDimensions,
  contrastTextColor,
  createPresetBoard,
  deleteCard,
  deleteTier,
  formatSummaryText,
  getMonogram,
  isAcceptedImageFile,
  isSafeImageDataUrl,
  isValidHexColor,
  MAX_CARDS,
  MAX_JSON_BYTES,
  MAX_TIERS,
  moveCard,
  moveTier,
  normalizeHexColor,
  parseBatchLabels,
  parseBoardJson,
  recolorTier,
  renameTier,
  resetAllCardsToPool,
  SCHEMA_VERSION,
  serializeBoardJson,
  slugifyFilename,
  stepCardOrder,
  stepCardTier,
  updateCard,
} from '../src/apps/tier-list-maker/tierList.ts';

const TINY_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';

describe('tierList starter presets & worked example', () => {
  it('verifies exact worked example numbers for Web Dev Stack 2026', () => {
    const board = createPresetBoard('web-dev-stack');
    const stats = computeBoardStats(board, 'Unranked Pool');
    assert.equal(board.version, SCHEMA_VERSION);
    assert.equal(stats.tierCount, 5);
    assert.equal(stats.nonEmptyTiers, 5);
    assert.equal(stats.totalCards, 16);
    assert.equal(stats.rankedCards, 13);
    assert.equal(stats.poolCards, 3);
    assert.equal(stats.rankedShare, 13 / 16);

    const byLabel = new Map(stats.distribution.map((entry) => [entry.label, entry.count]));
    assert.equal(byLabel.get('S'), 3);
    assert.equal(byLabel.get('A'), 4);
    assert.equal(byLabel.get('B'), 3);
    assert.equal(byLabel.get('C'), 2);
    assert.equal(byLabel.get('D'), 1);
    assert.equal(byLabel.get('Unranked Pool'), 3);

    const layout = computeCanvasLayout(board, 'Unranked Pool');
    assert.equal(layout.logicalWidth, 1200);
    assert.equal(layout.scale, 2);
    assert.equal(layout.pixelWidth, 2400);
    assert.equal(layout.pixelHeight, layout.logicalHeight * 2);
    assert.equal(layout.poolRow, null);
  });

  it('produces valid, unique-ID presets for all starter boards', () => {
    for (const preset of ['web-dev-stack', 'morning-drinks', 'blank-s-d'] as const) {
      const board = createPresetBoard(preset);
      const tierIds = new Set(board.tiers.map((tier) => tier.id));
      const cardIds = new Set(board.cards.map((card) => card.id));
      assert.equal(tierIds.size, board.tiers.length);
      assert.equal(cardIds.size, board.cards.length);
      for (const tier of board.tiers) assert.equal(isValidHexColor(tier.color), true);
      for (const card of board.cards) {
        assert.equal(isValidHexColor(card.color), true);
        if (card.tierId !== null) assert.equal(tierIds.has(card.tierId), true);
      }
      const roundTrip = parseBoardJson(serializeBoardJson(board));
      assert.equal(roundTrip.ok, true);
    }
  });
});

describe('tier management mutations', () => {
  it('adds, renames, recolors, moves, clears, and deletes tiers safely', () => {
    let board = createPresetBoard('web-dev-stack');
    board = addTier(board, 'GOAT', '#0af');
    assert.equal(board.tiers.length, 6);
    const added = board.tiers[5];
    assert.equal(added.label, 'GOAT');
    assert.equal(added.color, '#00AAFF');

    board = renameTier(board, added.id, 'Hall of Fame');
    assert.equal(board.tiers[5].label, 'Hall of Fame');

    board = recolorTier(board, added.id, '#123456');
    assert.equal(board.tiers[5].color, '#123456');
    const unchanged = recolorTier(board, added.id, 'not-a-hex');
    assert.equal(unchanged.tiers[5].color, '#123456');

    board = moveTier(board, added.id, 'up');
    assert.equal(board.tiers[4].id, added.id);
    board = moveTier(board, 'tier-s', 'up'); // boundary no-op
    assert.equal(board.tiers[0].id, 'tier-s');

    const beforeClear = board.cards.filter((card) => card.tierId === 'tier-s').length;
    assert.equal(beforeClear, 3);
    board = clearTier(board, 'tier-s');
    assert.equal(board.cards.filter((card) => card.tierId === 'tier-s').length, 0);
    assert.equal(board.cards.filter((card) => card.tierId === null).length, 6);

    const aCount = board.cards.filter((card) => card.tierId === 'tier-a').length;
    assert.equal(aCount, 4);
    board = deleteTier(board, 'tier-a');
    assert.equal(board.tiers.length, 5);
    assert.equal(board.cards.filter((card) => card.tierId === null).length, 10);
  });

  it('enforces MIN_TIERS = 1 and MAX_TIERS = 12', () => {
    let board = createPresetBoard('blank-s-d');
    for (let i = 0; i < 20; i += 1) {
      board = addTier(board, `Extra ${i}`);
    }
    assert.equal(board.tiers.length, MAX_TIERS);

    while (board.tiers.length > 1) {
      board = deleteTier(board, board.tiers[0].id);
    }
    assert.equal(board.tiers.length, 1);
    const afterAttempt = deleteTier(board, board.tiers[0].id);
    assert.equal(afterAttempt.tiers.length, 1);
  });
});

describe('card management & ordering', () => {
  it('parses batch lines and respects MAX_CARDS', () => {
    assert.deepEqual(parseBatchLabels('  Rust \n\nGo\r\n  Zig  '), ['Rust', 'Go', 'Zig']);
    const blank = createPresetBoard('blank-s-d');
    const added = addTextCardsBatch(blank, 'One\nTwo\nThree', 'tier-s');
    assert.equal(added.addedCount, 3);
    assert.equal(added.skippedCount, 0);
    assert.equal(added.state.cards.length, 3);
    assert.ok(added.state.cards.every((card) => card.tierId === 'tier-s'));

    const bigBatch = Array.from({ length: 130 }, (_, i) => `Item ${i}`).join('\n');
    const capped = addTextCardsBatch(added.state, bigBatch, null);
    assert.equal(capped.state.cards.length, MAX_CARDS);
    assert.equal(capped.addedCount, MAX_CARDS - 3);
    assert.equal(capped.skippedCount, 130 - (MAX_CARDS - 3));
  });

  it('supports image cards, edit, delete, move, step tier, and reorder', () => {
    let board = createPresetBoard('blank-s-d');
    board = addTextCardsBatch(board, 'Alpha\nBeta\nGamma', 'tier-a').state;
    const [alpha, beta, gamma] = board.cards;

    // Add valid image card and ignore unsafe URL
    board = addImageCard(board, 'Logo', TINY_PNG_DATA_URL, 'tier-s');
    assert.equal(board.cards.length, 4);
    const rejected = addImageCard(board, 'Evil', 'javascript:alert(1)', 'tier-s');
    assert.equal(rejected.cards.length, 4);

    // Move Gamma before Alpha in tier-a
    board = moveCard(board, gamma.id, 'tier-a', alpha.id);
    const tierAOrder = board.cards
      .filter((card) => card.tierId === 'tier-a')
      .map((card) => card.label);
    assert.deepEqual(tierAOrder, ['Gamma', 'Alpha', 'Beta']);

    // Step order next / prev
    board = stepCardOrder(board, gamma.id, 'next');
    const afterSwap = board.cards
      .filter((card) => card.tierId === 'tier-a')
      .map((card) => card.label);
    assert.deepEqual(afterSwap, ['Alpha', 'Gamma', 'Beta']);

    // Step tier up from A -> S
    board = stepCardTier(board, beta.id, 'up');
    assert.equal(board.cards.find((card) => card.id === beta.id)?.tierId, 'tier-s');

    // Update & delete
    board = updateCard(board, alpha.id, { label: 'Alpha Prime', color: '#00ff00' });
    const updated = board.cards.find((card) => card.id === alpha.id);
    assert.equal(updated?.label, 'Alpha Prime');
    assert.equal(updated?.color, '#00FF00');

    board = deleteCard(board, alpha.id);
    assert.equal(board.cards.find((card) => card.id === alpha.id), undefined);

    // Reset all cards to pool
    board = resetAllCardsToPool(board);
    assert.ok(board.cards.every((card) => card.tierId === null));
  });
});

describe('pure helpers & canvas layout', () => {
  it('validates colors, contrast text, monograms, filenames, and image resizing', () => {
    assert.equal(isValidHexColor('#abc'), true);
    assert.equal(isValidHexColor('#AABBCC'), true);
    assert.equal(isValidHexColor('#12345'), false);
    assert.equal(normalizeHexColor('#f80'), '#FF8800');
    assert.equal(contrastTextColor('#FFFFFF'), '#111827');
    assert.equal(contrastTextColor('#0F172A'), '#FFFFFF');
    assert.equal(getMonogram('Cold Brew'), 'CB');
    assert.equal(getMonogram('Next.js'), 'NJ');
    assert.equal(getMonogram('Vite'), 'VI');
    assert.equal(getMonogram('   '), '?');
    assert.equal(slugifyFilename('Cà Phê Sữa Đá 2026!'), 'ca-phe-sua-da-2026');
    assert.equal(isAcceptedImageFile('image/webp', 'photo.bin'), true);
    assert.equal(isAcceptedImageFile('', 'shot.JPG'), true);
    assert.equal(isAcceptedImageFile('text/plain', 'notes.txt'), false);
    assert.deepEqual(computeResizedDimensions(1000, 500, 256), { width: 256, height: 128 });
    assert.deepEqual(computeResizedDimensions(120, 80, 256), { width: 120, height: 80 });
    assert.equal(isSafeImageDataUrl(TINY_PNG_DATA_URL), true);
    assert.equal(isSafeImageDataUrl('https://example.com/x.png'), false);
  });

  it('computes export layout dimensions accurately with and without pool', () => {
    const board = createPresetBoard('web-dev-stack');
    board.style = {
      ...board.style,
      exportWidth: 1600,
      exportScale: 2,
      includePoolInExport: true,
      cardSize: 'large',
    };
    const withPool = computeCanvasLayout(board, 'Pool');
    assert.equal(withPool.logicalWidth, 1600);
    assert.equal(withPool.pixelWidth, 3200);
    assert.ok(withPool.poolRow !== null);
    assert.equal(withPool.poolRow.cards.length, 3);

    board.style = { ...board.style, includePoolInExport: false };
    const withoutPool = computeCanvasLayout(board, 'Pool');
    assert.equal(withoutPool.poolRow, null);
    assert.ok(withoutPool.logicalHeight < withPool.logicalHeight);
  });

  it('formats plain-text summary cleanly', () => {
    const board = createPresetBoard('web-dev-stack');
    const summary = formatSummaryText(board, 'Unranked');
    assert.ok(summary.includes('Web Dev Stack 2026'));
    assert.ok(summary.includes('S: TypeScript, Vite, Astro'));
    assert.ok(summary.includes('Unranked: Bun, Svelte, htmx'));
  });
});

describe('JSON schema validation', () => {
  it('round-trips a board with embedded image data URL', () => {
    let board = createPresetBoard('morning-drinks');
    board = addImageCard(board, 'Latte Art', TINY_PNG_DATA_URL, 'tier-s');
    const json = serializeBoardJson(board);
    const parsed = parseBoardJson(json);
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.equal(parsed.state.cards.length, 13);
      assert.equal(parsed.state.cards[12].imageDataUrl, TINY_PNG_DATA_URL);
      assert.equal(parsed.state.style.theme, 'light');
    }
  });

  it('rejects invalid JSON payloads with specific error codes', () => {
    assert.deepEqual(parseBoardJson('   '), { ok: false, error: 'empty' });
    assert.deepEqual(parseBoardJson('x'.repeat(MAX_JSON_BYTES + 10)), {
      ok: false,
      error: 'tooLarge',
    });
    assert.deepEqual(parseBoardJson('{bad'), { ok: false, error: 'invalidJson' });
    assert.deepEqual(parseBoardJson('[]'), { ok: false, error: 'invalidSchema' });
    assert.deepEqual(parseBoardJson(JSON.stringify({ version: 99 })), {
      ok: false,
      error: 'invalidVersion',
    });

    const base = createPresetBoard('blank-s-d');
    assert.deepEqual(
      parseBoardJson(JSON.stringify({ ...base, tiers: [] })),
      { ok: false, error: 'invalidTiers' },
    );
    assert.deepEqual(
      parseBoardJson(
        JSON.stringify({
          ...base,
          tiers: [
            { id: 't1', label: 'S', color: '#FF0000' },
            { id: 't1', label: 'A', color: '#00FF00' },
          ],
        }),
      ),
      { ok: false, error: 'invalidTiers' },
    );
    assert.deepEqual(
      parseBoardJson(
        JSON.stringify({
          ...base,
          tiers: Array.from({ length: 13 }, (_, i) => ({
            id: `t${i}`,
            label: `T${i}`,
            color: '#FF7F7F',
          })),
        }),
      ),
      { ok: false, error: 'tooManyTiers' },
    );
    assert.deepEqual(
      parseBoardJson(
        JSON.stringify({
          ...base,
          cards: [
            {
              id: 'c1',
              label: 'Bad Img',
              color: '#2563EB',
              tierId: null,
              imageDataUrl: 'https://evil.example/a.png',
            },
          ],
        }),
      ),
      { ok: false, error: 'invalidImageUrl' },
    );
    assert.deepEqual(
      parseBoardJson(
        JSON.stringify({
          ...base,
          style: { ...base.style, exportWidth: 9999 },
        }),
      ),
      { ok: false, error: 'invalidStyle' },
    );
    assert.deepEqual(
      parseBoardJson(
        JSON.stringify({
          ...base,
          cards: Array.from({ length: 121 }, (_, i) => ({
            id: `c${i}`,
            label: `Card ${i}`,
            color: '#2563EB',
            tierId: null,
          })),
        }),
      ),
      { ok: false, error: 'tooManyCards' },
    );
  });
});
