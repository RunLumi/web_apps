import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FORMAT_OPTIONS,
  MAX_ENTRIES,
  MAX_INPUT_CHARS,
  SAMPLE_BIBTEX,
  decodeLatex,
  formatCitationsList,
  generateCitationKey,
  lintBibtex,
  normalizeDoi,
  normalizePages,
  parseBibtex,
  processBibtex,
  protectTitleCase,
  titleSimilarity,
  transliterateAscii,
  type FormatOptions,
} from '../src/apps/bibtex-formatter-cleaner/bibtex.ts';

test('worked example: SAMPLE_BIBTEX produces exact verified metrics', () => {
  const result = processBibtex(SAMPLE_BIBTEX, DEFAULT_FORMAT_OPTIONS, 'apa7');

  assert.equal(result.parsed.issues.length, 0);
  assert.equal(result.parsed.entries.length, 7);
  assert.equal(result.parsed.meta.length, 1);
  assert.equal(result.parsed.meta[0].kind, 'string');
  assert.equal(result.renamedCount, 7);
  assert.equal(result.duplicatesCount, 1);
  assert.equal(result.strippedFieldsCount, 6);
  assert.equal(result.doiNormalizedCount, 2);
  assert.equal(result.pagesNormalizedCount, 3);
  assert.equal(result.titlesProtectedCount, 8);
  assert.equal(result.cleanCount, 5);
  assert.equal(result.warningEntryCount, 2);

  const keyMap = Object.fromEntries(result.keyDiffs.map((d) => [d.oldKey, d.newKey]));
  assert.equal(keyMap.vaswani_2017_messy, 'vaswani2017attentiona');
  assert.equal(keyMap.ref_duplicate_vaswani, 'vaswani2017attentionb');
  assert.equal(keyMap.muller_2022_temp, 'muller2022robust');
  assert.equal(keyMap.knuth_book_old, 'knuth1997art');
  assert.equal(keyMap.chen2024_draft, 'chen2024efficient');
  assert.equal(keyMap.ng_thesis_2003, 'ng2003shaping');
  assert.equal(keyMap.rfc9110_http, 'fielding2022http');

  assert.deepEqual(result.typeCounts, [
    { type: 'article', count: 3 },
    { type: 'book', count: 1 },
    { type: 'inproceedings', count: 1 },
    { type: 'online', count: 1 },
    { type: 'phdthesis', count: 1 },
  ]);

  assert.ok(result.formatted.includes('@string{ieeessp = "IEEE Symposium on Security and Privacy"}'));
  assert.ok(result.formatted.includes('{LLM}'));
  assert.ok(result.formatted.includes('{GPU}'));
  assert.ok(result.formatted.includes('{SQL}'));
  assert.ok(result.formatted.includes('{API}'));
  assert.ok(result.formatted.includes('5998--6008'));
  assert.ok(result.formatted.includes('10.5555/3295222.3295349'));
  assert.ok(!result.formatted.includes('mendeley-groups'));
  assert.ok(!result.formatted.includes('bdsk-url-1'));
});

test('decodeLatex and transliterateAscii handle LaTeX accents and UTF-8', () => {
  assert.equal(decodeLatex('M{\\"u}ller'), 'Müller');
  assert.equal(decodeLatex('Jos\\\'e'), 'José');
  assert.equal(decodeLatex('Se\\~nor'), 'Señor');
  assert.equal(decodeLatex('Gro{\\ss}e'), 'Große');
  assert.equal(decodeLatex('Fran\\c{c}ois'), 'François');
  assert.equal(decodeLatex('Dvo\\v{r}\\\'ak'), 'Dvořák');
  assert.equal(decodeLatex('R\\&D \\% 100'), 'R&D % 100');

  assert.equal(transliterateAscii('M{\\"u}ller'), 'Muller');
  assert.equal(transliterateAscii('Gro{\\ss}e'), 'Grosse');
  assert.equal(transliterateAscii('Nguyễn Đức Thịnh'), 'Nguyen Duc Thinh');
  assert.equal(transliterateAscii('Łukasz'), 'Lukasz');
});

test('parser handles nested braces, quoted accents, # concatenation, @comment, @preamble, and parens', () => {
  const input = `
@preamble{"\\newcommand{\\noop}[1]{}"}
@comment{This file was generated for testing.}
@string{acm = "ACM"}
@string{proc = acm # " Press"}

@inproceedings(testKey,
  author = "Hans M\\"uller and {World Health Organization}",
  title = {A {Nested {Brace}} Study on {LLM}s},
  booktitle = proc # " Annual",
  month = jan,
  year = 2024
)
`;
  const parsed = parseBibtex(input);
  assert.equal(parsed.issues.length, 0);
  assert.equal(parsed.meta.length, 4);
  assert.equal(parsed.entries.length, 1);

  const entry = parsed.entries[0];
  assert.equal(entry.entryType, 'inproceedings');
  assert.equal(entry.key, 'testKey');
  const booktitle = entry.fields.find((f) => f.name === 'booktitle');
  assert.equal(booktitle?.hasConcat, true);
  assert.equal(booktitle?.resolvedValue, 'ACM Press Annual');
  const month = entry.fields.find((f) => f.name === 'month');
  assert.equal(month?.resolvedValue, 'January');
  const title = entry.fields.find((f) => f.name === 'title');
  assert.equal(title?.value, 'A {Nested {Brace}} Study on {LLM}s');
});

test('normalizeDoi and normalizePages normalize cleanly and validate DOIs', () => {
  assert.deepEqual(normalizeDoi('https://doi.org/10.1145/1234.5678'), {
    bare: '10.1145/1234.5678',
    wasUrl: true,
    valid: true,
  });
  assert.deepEqual(normalizeDoi('http://dx.doi.org/10.1109/SP.2022.1'), {
    bare: '10.1109/SP.2022.1',
    wasUrl: true,
    valid: true,
  });
  assert.deepEqual(normalizeDoi('doi: 10.1000/xyz'), {
    bare: '10.1000/xyz',
    wasUrl: true,
    valid: true,
  });
  assert.equal(normalizeDoi('not-a-doi').valid, false);

  assert.deepEqual(normalizePages('12-34'), { value: '12--34', changed: true });
  assert.deepEqual(normalizePages('12–34'), { value: '12--34', changed: true });
  assert.deepEqual(normalizePages('12--34'), { value: '12--34', changed: false });
  assert.deepEqual(normalizePages('e101-e120'), { value: 'e101--e120', changed: true });
});

test('protectTitleCase wraps acronyms without double-wrapping existing braces or LaTeX', () => {
  const res1 = protectTitleCase('Using {LLM} and GPU for SQL API in \\c{c}ase ON IEEE');
  assert.equal(res1.value, 'Using {LLM} and {GPU} for {SQL} {API} in \\c{c}ase ON {IEEE}');
  assert.equal(res1.count, 4);

  const res2 = protectTitleCase('Fast Bayesian Transformer in Python', false);
  assert.equal(res2.count, 0);
  const res3 = protectTitleCase('Fast Bayesian Transformer in Python', true);
  assert.equal(res3.value, 'Fast {Bayesian} {Transformer} in {Python}');
  assert.equal(res3.count, 3);
});

test('key generator templates and PascalCase work with disambiguation', () => {
  const parsed = parseBibtex(`
@article{k1,
  author = {Ashish Vaswani},
  title = {The Attention Is All You Need},
  journal = {Advances in Neural Information Processing Systems},
  year = {2017}
}
@article{k2,
  author = {Ashish Vaswani},
  title = {The Attention Revisited},
  journal = {Advances in Neural Information Processing Systems},
  year = {2017}
}
`);
  const e = parsed.entries[0];
  assert.equal(generateCitationKey(e, 'authYear', 'lower'), 'vaswani2017');
  assert.equal(generateCitationKey(e, 'authYearTitle', 'lower'), 'vaswani2017attention');
  assert.equal(generateCitationKey(e, 'authYearTitle', 'pascal'), 'Vaswani2017Attention');
  assert.equal(generateCitationKey(e, 'auth_year_venue', 'lower'), 'vaswani_2017_anips');
  assert.equal(generateCitationKey(e, 'firstAuthShortYear', 'lower'), 'vaswani17');
  assert.equal(generateCitationKey(e, 'authHyphenYearTitle', 'lower'), 'vaswani-2017-attention');

  const processed = processBibtex(
    `
@article{a1, author={Ada Lovelace}, title={Engine Notes}, journal={Memoirs}, year={1843}}
@article{a2, author={Ada Lovelace}, title={Engine Notes Two}, journal={Memoirs}, year={1843}}
@article{a3, author={Ada Lovelace}, title={Engine Notes Three}, journal={Memoirs}, year={1843}}
`,
    { ...DEFAULT_FORMAT_OPTIONS, keyTemplate: 'authYear' },
  );
  assert.deepEqual(
    processed.keyDiffs.map((k) => k.newKey),
    ['lovelace1843a', 'lovelace1843b', 'lovelace1843c'],
  );
});

test('formatting options: indent, quotes, trailing comma, align, preserve case, sort, deduplicate', () => {
  const opts: FormatOptions = {
    ...DEFAULT_FORMAT_OPTIONS,
    indent: 'tab',
    alignEquals: false,
    fieldCase: 'preserve',
    canonicalOrder: false,
    sortBy: 'yearDesc',
    delimiter: 'quotes',
    trailingComma: true,
    stripUnused: false,
    deduplicate: true,
    preserveStrings: false,
  };
  const r = processBibtex(SAMPLE_BIBTEX, opts);
  assert.equal(r.entriesOut.length, 6); // 1 duplicate dropped
  assert.ok(!r.formatted.includes('@string{'));
  assert.ok(r.formatted.includes('\tTitle = "'));
  assert.ok(r.formatted.includes(',\n}'));
  assert.equal(r.entriesOut[0].key, 'chen2024efficient');
  assert.equal(r.entriesOut[r.entriesOut.length - 1].key, 'knuth1997art');
});

test('linter detects duplicate keys, invalid year, malformed DOI, missing fields, and editor-only @book', () => {
  const parsed = parseBibtex(`
@book{edBook,
  editor = {Jane Doe},
  title = {Handbook of Systems},
  publisher = {MIT Press},
  year = {2021}
}
@article{dupKey,
  author = {Bob Smith},
  title = {Quantum Error Correction Methods},
  year = {202},
  doi = {bad-doi-value}
}
@article{dupKey,
  author = {Bob Smith},
  title = {Quantum Error Correction Methods!},
  journal = {Nature},
  year = {2024}
}
`);
  const issues = lintBibtex(parsed);
  const codes = issues.map((i) => i.code);
  assert.ok(codes.includes('duplicateKey'));
  assert.ok(codes.includes('invalidYear'));
  assert.ok(codes.includes('malformedDoi'));
  assert.ok(codes.includes('missingField'));
  assert.ok(codes.includes('fuzzyDuplicateTitle'));
  assert.equal(
    issues.filter((i) => i.entryKey === 'edBook').length,
    0,
  );
  assert.ok(
    titleSimilarity('Quantum Error Correction Methods', 'Quantum Error Correction Methods!') >= 0.85,
  );
});

test('citation previews format APA 7, IEEE (no double comma), and MLA 9 cleanly', () => {
  const parsed = parseBibtex(SAMPLE_BIBTEX);
  const muller = parsed.entries.find((e) => e.key === 'muller_2022_temp')!;
  const apa = formatCitationsList([muller], 'apa7')[0].text;
  const ieee = formatCitationsList([muller], 'ieee')[0].text;
  const mla = formatCitationsList([muller], 'mla9')[0].text;

  assert.ok(apa.includes('Müller, H., & François, J. L. (2022).'));
  assert.ok(apa.includes('https://doi.org/10.1109/SP46214.2022.9833712'));
  assert.ok(ieee.includes('"Robust SQL and API Security in Cloud Systems," in IEEE Symposium on Security and Privacy'));
  assert.ok(!ieee.includes('",,' ));
  assert.ok(!ieee.includes(',",'));
  assert.ok(mla.includes('Müller, Hans, and Jean-Luc François.'));
  assert.ok(mla.includes('pp. 114–129.'));

  const minimal = parseBibtex(`@misc{m1, author={Ada Lovelace}, title={Draft Notes}}`).entries;
  assert.equal(formatCitationsList(minimal, 'ieee')[0].text, '[1] A. Lovelace, "Draft Notes."');
});

test('parse errors and input bounds are reported gracefully', () => {
  assert.equal(parseBibtex('').entries.length, 0);

  const unclosedBrace = parseBibtex('@article{k1, title = {Missing end');
  assert.ok(unclosedBrace.issues.some((i) => i.code === 'unclosedBrace'));

  const unclosedQuote = parseBibtex('@article{k1, title = "Missing quote}');
  assert.ok(unclosedQuote.issues.some((i) => i.code === 'unclosedQuote'));

  const missingEquals = parseBibtex('@article{k1, title {No Equals}, year = {2020}}');
  assert.ok(missingEquals.issues.some((i) => i.code === 'expectedEquals'));

  const missingKey = parseBibtex('@article{year = {2020}}');
  assert.ok(missingKey.issues.some((i) => i.code === 'missingKey'));

  const tooLarge = parseBibtex('a'.repeat(MAX_INPUT_CHARS + 1));
  assert.equal(tooLarge.issues[0].code, 'inputTooLarge');

  const manyEntries = Array.from(
    { length: MAX_ENTRIES + 2 },
    (_, idx) => `@misc{k${idx}, title={T${idx}}, year={2020}}`,
  ).join('\n');
  const tooMany = parseBibtex(manyEntries);
  assert.equal(tooMany.entries.length, MAX_ENTRIES);
  assert.ok(tooMany.issues.some((i) => i.code === 'tooManyEntries'));
});
