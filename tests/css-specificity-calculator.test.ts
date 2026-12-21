import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_SINGLE_SELECTOR,
  MAX_SELECTORS,
  MAX_SELECTOR_LENGTH,
  PRESETS,
  compareSelectors,
  formatSpecificity,
  parseSelector,
} from '../src/apps/css-specificity-calculator/specificity.ts';

function specOf(selector: string): readonly [number, number, number] {
  const res = parseSelector(selector);
  assert.equal(res.ok, true, `Expected valid selector "${selector}", got error ${res.ok ? '' : res.error}`);
  return res.value.specificity;
}

test('basic W3C specificity tuples', () => {
  assert.deepEqual(specOf('#id'), [1, 0, 0]);
  assert.deepEqual(specOf('.a.b:hover'), [0, 3, 0]);
  assert.deepEqual(specOf('ul li::before'), [0, 0, 3]);
  assert.deepEqual(specOf('*'), [0, 0, 0]);
  assert.deepEqual(specOf('div > p + span ~ a'), [0, 0, 4]);
  assert.deepEqual(specOf('div:before'), [0, 0, 2]);
  assert.deepEqual(specOf('p::first-line'), [0, 0, 2]);
});

test('Selectors Level 4 :where(), :is(), :not(), :has(), :nth-child(... of ...)', () => {
  assert.deepEqual(specOf(':where(#id)'), [0, 0, 0]);
  assert.deepEqual(specOf(':where(#header .nav a:hover)'), [0, 0, 0]);
  assert.deepEqual(specOf(':where(html, body, #app) button'), [0, 0, 1]);
  assert.deepEqual(specOf(':is(#a, .b)'), [1, 0, 0]);
  assert.deepEqual(specOf(':not(.a, div#x)'), [1, 0, 1]);
  assert.deepEqual(specOf(':has(img, #hero > .cta)'), [1, 1, 0]);
  assert.deepEqual(specOf(':nth-child(2n of .card)'), [0, 2, 0]);
  assert.deepEqual(specOf(':nth-child(2n+1 of .foo, #bar)'), [1, 1, 0]);
  assert.deepEqual(specOf(':nth-last-child(odd of li.active, #top)'), [1, 1, 0]);
  assert.deepEqual(specOf(':is(:where(#id), .cls)'), [0, 1, 0]);
  assert.deepEqual(specOf(':where(:is(#id, .cls))'), [0, 0, 0]);
  assert.deepEqual(specOf(DEFAULT_SINGLE_SELECTOR), [1, 3, 1]);
});

test('attributes, quoted strings, escapes, comments, and selector lists', () => {
  assert.deepEqual(specOf('[data-x="#fake"]'), [0, 1, 0]);
  assert.deepEqual(specOf('[title="a:hover #id .cls"]'), [0, 1, 0]);
  assert.deepEqual(specOf("[data-quote='x\\\"#fake']"), [0, 1, 0]);
  assert.deepEqual(specOf('.md\\:flex'), [0, 1, 0]);
  assert.deepEqual(specOf('#foo\\.bar'), [1, 0, 0]);
  assert.deepEqual(specOf('/* #ignored */ div.card'), [0, 1, 1]);
  assert.deepEqual(specOf('svg|a.icon'), [0, 1, 1]);
  assert.deepEqual(specOf('*|*.box'), [0, 1, 0]);
  assert.deepEqual(specOf('h1, .title, #hero'), [1, 0, 0]);
  const listRes = parseSelector('h1, .title, #hero');
  assert.equal(listRes.ok, true);
  assert.equal(listRes.value.branches.length, 3);
  assert.equal(listRes.value.winningBranchIndex, 2);
});

test('token highlighting marks :where() as zero-weight and non-winning :is() branch as suppressed', () => {
  const whereRes = parseSelector(':where(#id)');
  assert.equal(whereRes.ok, true);
  assert.equal(whereRes.value.hasZeroWeightPseudo, true);
  const idToken = whereRes.value.tokens.find((t) => t.text === '#id');
  assert.ok(idToken);
  assert.equal(idToken.weight, 'zero');
  assert.equal(idToken.suppressed, true);
  assert.equal(idToken.note, 'where-zero');

  const isRes = parseSelector(':is(#a, .b)');
  assert.equal(isRes.ok, true);
  assert.equal(isRes.value.hasMaxArgPseudo, true);
  const tokA = isRes.value.tokens.find((t) => t.text === '#a');
  const tokB = isRes.value.tokens.find((t) => t.text === '.b');
  assert.ok(tokA && tokB);
  assert.equal(tokA.winningBranch, true);
  assert.equal(tokA.suppressed, false);
  assert.equal(tokB.suppressed, true);
});

test('trailing !important extraction respects quotes', () => {
  const imp = parseSelector('.btn !important');
  assert.equal(imp.ok, true);
  assert.equal(imp.value.important, true);
  assert.deepEqual(imp.value.specificity, [0, 1, 0]);

  const impSpaced = parseSelector('#app   !  IMPORTANT');
  assert.equal(impSpaced.ok, true);
  assert.equal(impSpaced.value.important, true);
  assert.deepEqual(impSpaced.value.specificity, [1, 0, 0]);

  const attrBang = parseSelector('[data-msg="stop!important"]');
  assert.equal(attrBang.ok, true);
  assert.equal(attrBang.value.important, false);
  assert.deepEqual(attrBang.value.specificity, [0, 1, 0]);
});

test('comparator ordering, inline style, !important, and source-order tie-breaker', () => {
  const ranked = compareSelectors([
    { id: '1', raw: '.a', important: false, inline: false },
    { id: '2', raw: '.b', important: false, inline: false },
    { id: '3', raw: '#id', important: false, inline: false },
    { id: '4', raw: 'span', important: false, inline: true },
    { id: '5', raw: 'p', important: true, inline: false },
    { id: '6', raw: 'em', important: true, inline: true },
  ]);

  assert.deepEqual(
    ranked.map((r) => r.id),
    ['6', '5', '4', '3', '2', '1'],
  );
  assert.equal(ranked[0].isWinner, true);
  assert.equal(ranked[0].rank, 1);
  assert.equal(ranked[4].tiedBySourceOrder, true);
  assert.equal(ranked[5].tiedBySourceOrder, true);
  assert.equal(formatSpecificity(ranked[2].specificity, ranked[2].inline), '(1,0,0,0)');
  assert.equal(formatSpecificity(ranked[3].specificity, ranked[3].inline), '(1,0,0)');
});

test('comparator respects MAX_SELECTORS bound', () => {
  const many = Array.from({ length: MAX_SELECTORS + 5 }, (_, i) => ({
    id: `s-${i}`,
    raw: `.cls-${i}`,
    important: false,
    inline: false,
  }));
  const ranked = compareSelectors(many);
  assert.equal(ranked.length, MAX_SELECTORS);
});

test('presets parse cleanly and verify worked example numbers', () => {
  for (const preset of PRESETS) {
    const ranked = compareSelectors(
      preset.entries.map((e, i) => ({ ...e, id: `${preset.id}-${i}` })),
    );
    for (const item of ranked) {
      assert.equal(item.ok, true, `Preset ${preset.id} item "${item.raw}" failed`);
    }
  }

  // Verify worked example selectors
  assert.deepEqual(specOf('#header .nav > a:is(.active, [aria-current="page"]):hover'), [1, 3, 1]);
  assert.deepEqual(specOf(':where(#header .nav) a'), [0, 0, 1]);
  assert.deepEqual(specOf('main .grid .card:nth-child(2n+1 of .promo, .new)'), [0, 4, 1]);
  assert.deepEqual(specOf('.card:not(.disabled, div#locked)'), [1, 1, 1]);
});

test('invalid selectors and boundary errors return typed error codes', () => {
  const empty = parseSelector('   ');
  assert.equal(empty.ok, false);
  assert.equal(empty.error, 'empty');

  const tooLong = parseSelector('a'.repeat(MAX_SELECTOR_LENGTH + 1));
  assert.equal(tooLong.ok, false);
  assert.equal(tooLong.error, 'too-long');

  const unbalBracket = parseSelector('[data-x="1"');
  assert.equal(unbalBracket.ok, false);
  assert.equal(unbalBracket.error, 'unbalanced-bracket');

  const unbalParen = parseSelector(':is(.a, .b');
  assert.equal(unbalParen.ok, false);
  assert.equal(unbalParen.error, 'unbalanced-paren');

  const unclosedStr = parseSelector('[data-x="abc]');
  assert.equal(unclosedStr.ok, false);
  assert.equal(unclosedStr.error, 'unclosed-string');

  const unclosedComment = parseSelector('div /* hello');
  assert.equal(unclosedComment.ok, false);
  assert.equal(unclosedComment.error, 'unclosed-comment');

  const emptyBranch = parseSelector('div, ');
  assert.equal(emptyBranch.ok, false);
  assert.equal(emptyBranch.error, 'empty-branch');

  const invalidPseudo = parseSelector('div:');
  assert.equal(invalidPseudo.ok, false);
  assert.equal(invalidPseudo.error, 'invalid-pseudo');

  const badId = parseSelector('#');
  assert.equal(badId.ok, false);
  assert.equal(badId.error, 'invalid-selector');
});
