import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeLineDiff,
  countLines,
  DEFAULT_BEAUTIFY_OPTIONS,
  DEFAULT_MINIFY_OPTIONS,
  formatCss,
  getByteLength,
  SAMPLE_PRESETS,
} from '../src/apps/css-minifier-beautifier/cssFormat.ts';

test('minify strips comments, preserves /*! license comment by default, and drops trailing semicolons', () => {
  const input = `/*! License v1 */\n/* Regular comment */\n.btn {\n  color: #aabbcc;\n  margin: 0px 0px;\n}`;
  const res = formatCss(input, {
    mode: 'minify',
    minify: { ...DEFAULT_MINIFY_OPTIONS, removeComments: true, preserveImportantComments: true },
    beautify: DEFAULT_BEAUTIFY_OPTIONS,
  });

  assert.equal(res.output, '/*! License v1 */.btn{color:#abc;margin:0 0}');
  assert.equal(res.stats.commentCount, 2);
  assert.equal(res.stats.ruleCount, 1);
  assert.equal(res.stats.declarationCount, 2);
  assert.equal(res.issues.length, 0);
});

test('minify removes /*! license comment when preserveImportantComments is false', () => {
  const input = `/*! License v1 */\n.a { color: #112233; }`;
  const res = formatCss(input, {
    mode: 'minify',
    minify: { ...DEFAULT_MINIFY_OPTIONS, removeComments: true, preserveImportantComments: false },
    beautify: DEFAULT_BEAUTIFY_OPTIONS,
  });

  assert.equal(res.output, '.a{color:#123}');
});

test('minify preserves comments when removeComments is false', () => {
  const input = `/* keep */ .a { color: #ff00aa; }`;
  const res = formatCss(input, {
    mode: 'minify',
    minify: { ...DEFAULT_MINIFY_OPTIONS, removeComments: false },
    beautify: DEFAULT_BEAUTIFY_OPTIONS,
  });

  assert.equal(res.output, '/* keep */.a{color:#f0a}');
});

test('minify shortens 6-digit and 8-digit hex in values only (not ID selectors)', () => {
  const input = `#aabbcc {\n  color: #AABBCC;\n  background: #11223344;\n  border-color: #123456;\n}`;
  const res = formatCss(input, {
    mode: 'minify',
    minify: DEFAULT_MINIFY_OPTIONS,
    beautify: DEFAULT_BEAUTIFY_OPTIONS,
  });

  assert.equal(res.output, '#aabbcc{color:#abc;background:#1234;border-color:#123456}');
});

test('minify drops safe zero length units but preserves 0s, 0ms, 0%, 0deg, custom props, and zero units inside calc()', () => {
  const input = `:root {\n  --offset: 0px;\n}\n.box {\n  margin: 0px 0rem 0em 0.0pt;\n  transition-duration: 0s;\n  transition-delay: 0ms;\n  transform: rotate(0deg);\n  background-position: 0% 50%;\n  width: calc(100% - 0px + 2rem);\n}`;
  const res = formatCss(input, {
    mode: 'minify',
    minify: DEFAULT_MINIFY_OPTIONS,
    beautify: DEFAULT_BEAUTIFY_OPTIONS,
  });

  assert.ok(res.output.includes('--offset:0px'), res.output);
  assert.ok(res.output.includes('margin:0 0 0 0'), res.output);
  assert.ok(res.output.includes('transition-duration:0s'), res.output);
  assert.ok(res.output.includes('transition-delay:0ms'), res.output);
  assert.ok(res.output.includes('transform:rotate(0deg)'), res.output);
  assert.ok(res.output.includes('background-position:0% 50%'), res.output);
  assert.ok(res.output.includes('width:calc(100% - 0px + 2rem)'), res.output);
});

test('minify preserves operator spacing inside calc(), min(), max(), clamp(), and nested parens', () => {
  const input = `.layout {\n  width: calc(100% - clamp(1rem, 2.5vw + 0.5rem, 3rem));\n  height: min(100vh - 4rem, 60rem);\n  gap: max(0.5rem, 1vw + 0.25rem);\n  padding: calc(10px + (20px - 5px));\n  margin: calc(-10px + 20px);\n}`;
  const res = formatCss(input, {
    mode: 'minify',
    minify: DEFAULT_MINIFY_OPTIONS,
    beautify: DEFAULT_BEAUTIFY_OPTIONS,
  });

  assert.ok(res.output.includes('width:calc(100% - clamp(1rem,2.5vw + .5rem,3rem))'), res.output);
  assert.ok(res.output.includes('height:min(100vh - 4rem,60rem)'), res.output);
  assert.ok(res.output.includes('gap:max(.5rem,1vw + .25rem)'), res.output);
  assert.ok(res.output.includes('padding:calc(10px + (20px - 5px))'), res.output);
  assert.ok(res.output.includes('margin:calc(-10px + 20px)'), res.output);
});

test('minify shortens leading and trailing zeros safely without corrupting larger decimals', () => {
  const input = `.t { opacity: 0.50; padding: 1.00rem 10.50px -0.25em 2.30rem; }`;
  const res = formatCss(input, {
    mode: 'minify',
    minify: DEFAULT_MINIFY_OPTIONS,
    beautify: DEFAULT_BEAUTIFY_OPTIONS,
  });

  assert.equal(res.output, '.t{opacity:.5;padding:1rem 10.5px -.25em 2.3rem}');
});

test('minify compacts selector combinators while preserving descendant combinator and :pseudo spacing', () => {
  const input = `.card > .title, h2 + p, li ~ li {\n  color: #000000;\n}\n.nav .item { display: block; }\na :hover { color: red; }\na:hover { color: blue; }`;
  const res = formatCss(input, {
    mode: 'minify',
    minify: DEFAULT_MINIFY_OPTIONS,
    beautify: DEFAULT_BEAUTIFY_OPTIONS,
  });

  assert.equal(
    res.output,
    '.card>.title,h2+p,li~li{color:#000}.nav .item{display:block}a :hover{color:red}a:hover{color:blue}',
  );
});

test('minify preserves quoted strings, escaped quotes, comments inside strings, and data URIs', () => {
  const input = `.x::after {\n  content: "Hello \\"CSS\\" /* keep */ 0px #aabbcc";\n  background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg'><circle fill='#aabbcc'/></svg>");\n  background: url(data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3C%2Fsvg%3E);\n}`;
  const res = formatCss(input, {
    mode: 'minify',
    minify: DEFAULT_MINIFY_OPTIONS,
    beautify: DEFAULT_BEAUTIFY_OPTIONS,
  });

  assert.ok(res.output.includes('content:"Hello \\"CSS\\" /* keep */ 0px #aabbcc"'), res.output);
  assert.ok(
    res.output.includes(
      `background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg'><circle fill='#aabbcc'/></svg>")`,
    ),
    res.output,
  );
  assert.ok(
    res.output.includes(
      'background:url(data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3C%2Fsvg%3E)',
    ),
    res.output,
  );
  assert.equal(res.issues.length, 0);
});

test('minify preserves empty whitespace-only custom property toggle value (--on: ;)', () => {
  const input = `:root {\n  --on: ;\n  --off: initial;\n}`;
  const res = formatCss(input, {
    mode: 'minify',
    minify: DEFAULT_MINIFY_OPTIONS,
    beautify: DEFAULT_BEAUTIFY_OPTIONS,
  });

  assert.equal(res.output, ':root{--on: ;--off:initial}');
});

test('minify respects compactFunctions toggle for rgb() and comma spacing', () => {
  const input = `.c { color: rgba(34, 102, 238, 0.5); }`;
  const compact = formatCss(input, {
    mode: 'minify',
    minify: { ...DEFAULT_MINIFY_OPTIONS, compactFunctions: true },
    beautify: DEFAULT_BEAUTIFY_OPTIONS,
  });
  const loose = formatCss(input, {
    mode: 'minify',
    minify: { ...DEFAULT_MINIFY_OPTIONS, compactFunctions: false },
    beautify: DEFAULT_BEAUTIFY_OPTIONS,
  });

  assert.equal(compact.output, '.c{color:rgba(34,102,238,.5)}');
  assert.equal(loose.output, '.c{color:rgba(34, 102, 238, .5)}');
});

test('beautify formats nested @layer, @media, and CSS nesting with chosen indentation and brace spacing', () => {
  const input = `.card{color:#333;&:hover{color:#000}@media(min-width:768px){padding:2rem}}`;
  const twoSpace = formatCss(input, {
    mode: 'beautify',
    minify: DEFAULT_MINIFY_OPTIONS,
    beautify: {
      indent: '2',
      spaceBeforeBrace: true,
      newlineBetweenRules: true,
      blankLineBetweenRules: true,
      sortProperties: false,
    },
  });
  const tabTight = formatCss(input, {
    mode: 'beautify',
    minify: DEFAULT_MINIFY_OPTIONS,
    beautify: {
      indent: 'tab',
      spaceBeforeBrace: false,
      newlineBetweenRules: true,
      blankLineBetweenRules: false,
      sortProperties: false,
    },
  });

  assert.equal(
    twoSpace.output,
    `.card {\n  color: #333;\n\n  &:hover {\n    color: #000;\n  }\n\n  @media (min-width: 768px) {\n    padding: 2rem;\n  }\n}`,
  );
  assert.equal(
    tabTight.output,
    `.card{\n\tcolor: #333;\n\t&:hover{\n\t\tcolor: #000;\n\t}\n\t@media (min-width: 768px){\n\t\tpadding: 2rem;\n\t}\n}`,
  );
});

test('beautify sorts properties alphabetically while keeping --custom props first and vendor prefixes before standard', () => {
  const input = `.glass {\n  z-index: 2;\n  backdrop-filter: blur(8px);\n  -webkit-backdrop-filter: blur(8px);\n  --z-token: 10;\n  --a-token: 1;\n  color: #111;\n  display: flex;\n}`;
  const res = formatCss(input, {
    mode: 'beautify',
    minify: DEFAULT_MINIFY_OPTIONS,
    beautify: { ...DEFAULT_BEAUTIFY_OPTIONS, indent: '2', sortProperties: true },
  });

  assert.equal(
    res.output,
    `.glass {\n  --z-token: 10;\n  --a-token: 1;\n  -webkit-backdrop-filter: blur(8px);\n  backdrop-filter: blur(8px);\n  color: #111;\n  display: flex;\n  z-index: 2;\n}`,
  );
});

test('beautify newlineBetweenRules false keeps top-level rules inline', () => {
  const input = `.a{color:red}.b{color:blue}`;
  const res = formatCss(input, {
    mode: 'beautify',
    minify: DEFAULT_MINIFY_OPTIONS,
    beautify: { ...DEFAULT_BEAUTIFY_OPTIONS, newlineBetweenRules: false, blankLineBetweenRules: true },
  });

  assert.equal(res.output, `.a {\n  color: red;\n} .b {\n  color: blue;\n}`);
});

test('beautify expands selector combinators without breaking attribute selector operators', () => {
  const input = `.toolbar>.btn+.btn[data-role~="nav"]{color:#fff}`;
  const res = formatCss(input, {
    mode: 'beautify',
    minify: DEFAULT_MINIFY_OPTIONS,
    beautify: DEFAULT_BEAUTIFY_OPTIONS,
  });

  assert.equal(res.output, `.toolbar > .btn + .btn[data-role~="nav"] {\n  color: #fff;\n}`);
});

test('syntax checker reports exact line and column for unclosed braces, parens, comments, and strings', () => {
  const bad = `.a {\n  color: rgb(255, 0, 0;\n  content: "oops\n/* unclosed`;
  const res = formatCss(bad, {
    mode: 'minify',
    minify: DEFAULT_MINIFY_OPTIONS,
    beautify: DEFAULT_BEAUTIFY_OPTIONS,
  });

  assert.ok(res.issues.some((x) => x.code === 'unclosedBrace' && x.line === 1 && x.col === 4), JSON.stringify(res.issues));
  assert.ok(res.issues.some((x) => x.code === 'unclosedParen' && x.line === 2 && x.col === 13), JSON.stringify(res.issues));
  assert.ok(res.issues.some((x) => x.code === 'unclosedString' && x.line === 3 && x.col === 12), JSON.stringify(res.issues));
  assert.ok(res.issues.some((x) => x.code === 'unclosedComment' && x.line === 4 && x.col === 1), JSON.stringify(res.issues));
});

test('syntax checker reports unexpected closing brace with exact line and column', () => {
  const res = formatCss(`.a { color: red; }\n}`, {
    mode: 'minify',
    minify: DEFAULT_MINIFY_OPTIONS,
    beautify: DEFAULT_BEAUTIFY_OPTIONS,
  });

  assert.deepEqual(res.issues, [{ code: 'unexpectedClosingBrace', line: 2, col: 1 }]);
});

test('all three built-in sample presets parse with zero syntax issues and valid round-trip stats', () => {
  for (const [id, css] of Object.entries(SAMPLE_PRESETS)) {
    const min = formatCss(css, {
      mode: 'minify',
      minify: DEFAULT_MINIFY_OPTIONS,
      beautify: DEFAULT_BEAUTIFY_OPTIONS,
    });
    const pretty = formatCss(min.output, {
      mode: 'beautify',
      minify: DEFAULT_MINIFY_OPTIONS,
      beautify: DEFAULT_BEAUTIFY_OPTIONS,
    });

    assert.equal(min.issues.length, 0, `Preset ${id} minify had issues: ${JSON.stringify(min.issues)}`);
    assert.equal(pretty.issues.length, 0, `Preset ${id} beautify had issues: ${JSON.stringify(pretty.issues)}`);
    assert.ok(min.stats.outputBytes > 0);
    assert.ok(min.stats.outputBytes <= min.stats.originalBytes, `Preset ${id} expanded when minifying`);
    assert.ok(pretty.stats.outputLines > 1);
  }
});

test('empty input returns zeroed stats and empty output', () => {
  const res = formatCss('   \n  ', {
    mode: 'minify',
    minify: DEFAULT_MINIFY_OPTIONS,
    beautify: DEFAULT_BEAUTIFY_OPTIONS,
  });

  assert.equal(res.output, '');
  assert.equal(res.stats.outputBytes, 0);
  assert.equal(res.stats.outputLines, 0);
  assert.equal(res.stats.ruleCount, 0);
  assert.equal(res.stats.declarationCount, 0);
  assert.equal(res.issues.length, 0);
});

test('computeLineDiff returns added/removed/same rows accurately', () => {
  const diff = computeLineDiff('.a {\n  color: red;\n}', '.a {\n  color: blue;\n}');
  assert.equal(diff.some((r) => r.kind === 'same' && r.text === '.a {'), true);
  assert.equal(diff.some((r) => r.kind === 'removed' && r.text === '  color: red;'), true);
  assert.equal(diff.some((r) => r.kind === 'added' && r.text === '  color: blue;'), true);
});

test('worked example verification matches exact byte counts and AST metrics', () => {
  const exampleCss = `/*! Theme v1 */\n/* Card layout */\n.card > .title {\n  color: #aabbcc;\n  padding: 0px 1.00rem 0.50rem 0px;\n  width: calc(100% - 2rem);\n  background: rgba(15, 23, 42, 0.08);\n}\n@media (min-width: 768px) {\n  .card > .title {\n    margin: 0px;\n  }\n}`;
  const res = formatCss(exampleCss, {
    mode: 'minify',
    minify: DEFAULT_MINIFY_OPTIONS,
    beautify: DEFAULT_BEAUTIFY_OPTIONS,
  });

  assert.equal(
    res.output,
    '/*! Theme v1 */.card>.title{color:#abc;padding:0 1rem .5rem 0;width:calc(100% - 2rem);background:rgba(15,23,42,.08)}@media(min-width:768px){.card>.title{margin:0}}',
  );
  assert.equal(res.stats.originalBytes, getByteLength(exampleCss));
  assert.equal(res.stats.originalBytes, 242);
  assert.equal(res.stats.outputBytes, 163);
  assert.equal(res.stats.byteDelta, -79);
  assert.equal(Math.round(res.stats.savingsFraction * 100), 33);
  assert.equal(countLines(exampleCss), 13);
  assert.equal(res.stats.outputLines, 1);
  assert.equal(res.stats.lineDelta, -12);
  assert.equal(res.stats.ruleCount, 2);
  assert.equal(res.stats.declarationCount, 5);
  assert.equal(res.stats.commentCount, 2);
  assert.equal(res.stats.atRuleCount, 1);
  assert.equal(res.issues.length, 0);
});
