import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EMPTY_CITATION_INPUT,
  SAMPLE_CITATION_INPUT,
  formatCitations,
  isValidHttpUrl,
  type CitationInput,
} from '../src/apps/citation-generator/cite.ts';

test('returns null when title is empty or whitespace only', () => {
  assert.equal(formatCitations(EMPTY_CITATION_INPUT), null);
  assert.equal(
    formatCitations({
      ...SAMPLE_CITATION_INPUT,
      title: '   \t\n  ',
    }),
    null,
  );
});

test('verifies exact worked example output across APA, MLA, Chicago, and BibTeX', () => {
  const out = formatCitations(SAMPLE_CITATION_INPUT);
  assert.ok(out);

  assert.equal(
    out.apa,
    'Rostova, E., & Chen, M. (2024). Structured Prompting for Reliable Code Synthesis. Journal of Applied Computing, 18(4), 210-224. https://doi.org/10.1145/3601234.3601299',
  );
  assert.equal(out.inTextApa, '(Rostova & Chen, 2024)');

  assert.equal(
    out.mla,
    'Rostova, Elena, and Marcus Chen. "Structured Prompting for Reliable Code Synthesis." Journal of Applied Computing, vol. 18, no. 4, 2024, pp. 210-224, https://doi.org/10.1145/3601234.3601299.',
  );
  assert.equal(out.inTextMla, '(Rostova and Chen)');

  assert.equal(
    out.chicago,
    'Rostova, Elena, and Marcus Chen. "Structured Prompting for Reliable Code Synthesis." Journal of Applied Computing 18, no. 4 (2024): 210-224. https://doi.org/10.1145/3601234.3601299.',
  );

  assert.equal(
    out.bibtex,
    [
      '@article{rostova2024structured,',
      '  author = {Rostova, Elena and Chen, Marcus},',
      '  title = {Structured Prompting for Reliable Code Synthesis},',
      '  journal = {Journal of Applied Computing},',
      '  year = {2024},',
      '  volume = {18},',
      '  number = {4},',
      '  pages = {210-224},',
      '  doi = {10.1145/3601234.3601299}',
      '}',
    ].join('\n'),
  );
});

test('formats 1 author with middle and hyphenated initials properly', () => {
  const input: CitationInput = {
    ...EMPTY_CITATION_INPUT,
    type: 'book',
    authors: [{ first: 'Jean-Luc Marie', last: 'Picard' }],
    title: 'Starship Command Ethics',
    publisher: 'Federation Press',
    year: '2023',
  };

  const out = formatCitations(input);
  assert.ok(out);
  assert.equal(
    out.apa,
    'Picard, J.-L. M. (2023). Starship Command Ethics. Federation Press.',
  );
  assert.equal(out.inTextApa, '(Picard, 2023)');
  assert.equal(
    out.mla,
    'Picard, Jean-Luc Marie. Starship Command Ethics. Federation Press, 2023.',
  );
  assert.equal(out.inTextMla, '(Picard)');
  assert.equal(
    out.chicago,
    'Picard, Jean-Luc Marie. Starship Command Ethics. Federation Press, 2023.',
  );
  assert.ok(out.bibtex.startsWith('@book{picard2023starship,'));
});

test('formats 3+ authors across APA, MLA, Chicago, and in-text citations', () => {
  const input: CitationInput = {
    ...EMPTY_CITATION_INPUT,
    type: 'journal',
    authors: [
      { first: 'Alice', last: 'Nguyen' },
      { first: 'Bob', last: 'Patel' },
      { first: 'Carol', last: 'Kim' },
    ],
    title: 'Distributed Consensus at Scale',
    container: 'Systems Quarterly',
    year: '2022',
    volume: '9',
    issue: '2',
    pages: '12-30',
  };

  const out = formatCitations(input);
  assert.ok(out);

  assert.equal(
    out.apa,
    'Nguyen, A., Patel, B., & Kim, C. (2022). Distributed Consensus at Scale. Systems Quarterly, 9(2), 12-30.',
  );
  assert.equal(out.inTextApa, '(Nguyen et al., 2022)');

  assert.equal(
    out.mla,
    'Nguyen, Alice, et al. "Distributed Consensus at Scale." Systems Quarterly, vol. 9, no. 2, 2022, pp. 12-30.',
  );
  assert.equal(out.inTextMla, '(Nguyen et al.)');

  assert.equal(
    out.chicago,
    'Nguyen, Alice, Bob Patel, and Carol Kim. "Distributed Consensus at Scale." Systems Quarterly 9, no. 2 (2022): 12-30.',
  );
});

test('formats MLA 9 dates as day, abbreviated month, and year', () => {
  const website: CitationInput = {
    ...EMPTY_CITATION_INPUT,
    type: 'website',
    authors: [{ first: 'Ada', last: 'Lovelace' }],
    title: 'How the Analytical Engine Works?',
    container: 'Computing Archive',
    year: '2024',
    url: 'https://archive.example.org/analytical-engine',
  };
  const mlaWith = (patch: Partial<CitationInput>) => {
    const out = formatCitations({ ...website, ...patch });
    assert.ok(out);
    return out.mla;
  };

  // Valid case: the month-and-day placeholder ("May 14") is written day first.
  assert.equal(
    mlaWith({ monthDay: 'May 14' }),
    'Lovelace, Ada. "How the Analytical Engine Works?" Computing Archive, 14 May 2024, https://archive.example.org/analytical-engine.',
  );

  // Boundary: abbreviated months except May, June and July; day-first input; year only.
  assert.equal(
    mlaWith({ monthDay: 'September 12' }),
    'Lovelace, Ada. "How the Analytical Engine Works?" Computing Archive, 12 Sept. 2024, https://archive.example.org/analytical-engine.',
  );
  assert.equal(
    mlaWith({ monthDay: 'june 30' }),
    'Lovelace, Ada. "How the Analytical Engine Works?" Computing Archive, 30 June 2024, https://archive.example.org/analytical-engine.',
  );
  assert.equal(
    mlaWith({ monthDay: '8 March' }),
    'Lovelace, Ada. "How the Analytical Engine Works?" Computing Archive, 8 Mar. 2024, https://archive.example.org/analytical-engine.',
  );
  assert.equal(
    mlaWith({ monthDay: '' }),
    'Lovelace, Ada. "How the Analytical Engine Works?" Computing Archive, 2024, https://archive.example.org/analytical-engine.',
  );

  // Failure path: text that is not a month and day is kept as typed rather than guessed.
  assert.equal(
    mlaWith({ monthDay: 'Spring' }),
    'Lovelace, Ada. "How the Analytical Engine Works?" Computing Archive, Spring 2024, https://archive.example.org/analytical-engine.',
  );
  assert.equal(
    mlaWith({ monthDay: 'May 14', accessedDate: 'sometime in 2025' }),
    'Lovelace, Ada. "How the Analytical Engine Works?" Computing Archive, 14 May 2024, https://archive.example.org/analytical-engine, Accessed sometime in 2025.',
  );
});

test('formats website sources with month/day, accessed date, and URL', () => {
  const input: CitationInput = {
    ...EMPTY_CITATION_INPUT,
    type: 'website',
    authors: [{ first: 'Ada', last: 'Lovelace' }],
    title: 'How the Analytical Engine Works?',
    container: 'Computing Archive',
    year: '2025',
    monthDay: 'March 8',
    url: 'https://archive.example.org/analytical-engine',
    accessedDate: 'April 1, 2025',
  };

  const out = formatCitations(input);
  assert.ok(out);

  assert.equal(
    out.apa,
    'Lovelace, A. (2025, March 8). How the Analytical Engine Works? Computing Archive. Retrieved April 1, 2025, from https://archive.example.org/analytical-engine',
  );
  assert.equal(
    out.mla,
    'Lovelace, Ada. "How the Analytical Engine Works?" Computing Archive, 8 Mar. 2025, https://archive.example.org/analytical-engine, Accessed 1 Apr. 2025.',
  );
  assert.equal(
    out.chicago,
    'Lovelace, Ada. "How the Analytical Engine Works?" Computing Archive. March 8, 2025. Accessed April 1, 2025. https://archive.example.org/analytical-engine.',
  );
  assert.ok(out.bibtex.startsWith('@misc{lovelace2025how,'));
  assert.ok(out.bibtex.includes('howpublished = {Computing Archive}'));
  assert.ok(out.bibtex.includes('note = {Accessed: April 1, 2025}'));
});

test('handles missing authors and missing year cleanly', () => {
  const input: CitationInput = {
    ...EMPTY_CITATION_INPUT,
    type: 'website',
    authors: [{ first: '  ', last: '' }],
    title: 'The State of Browser Cryptography',
    container: 'Web Security Working Group',
    url: 'https://security.example.com/crypto',
  };

  const out = formatCitations(input);
  assert.ok(out);

  assert.equal(
    out.apa,
    'The State of Browser Cryptography. (n.d.). Web Security Working Group. https://security.example.com/crypto',
  );
  assert.equal(out.inTextApa, '("The State of Browser...", n.d.)');
  assert.equal(
    out.mla,
    '"The State of Browser Cryptography." Web Security Working Group, https://security.example.com/crypto.',
  );
  assert.equal(out.inTextMla, '("The State of Browser...")');
  assert.equal(
    out.chicago,
    '"The State of Browser Cryptography." Web Security Working Group. https://security.example.com/crypto.',
  );
  // Skips stop word "the" and uses "state" for BibTeX key
  assert.ok(out.bibtex.startsWith('@misc{anonndstate,'));
});

test('normalizes full DOI URLs and sanitizes Unicode BibTeX keys', () => {
  const input: CitationInput = {
    ...EMPTY_CITATION_INPUT,
    type: 'journal',
    authors: [{ first: 'Minh', last: 'Nguyễn' }],
    title: 'Vietnamese NLP Benchmarks {v2}',
    container: 'ACL Findings',
    year: '2024',
    doi: 'https://doi.org/10.18653/v1/2024.findings-acl.1',
  };

  const out = formatCitations(input);
  assert.ok(out);
  assert.ok(out.apa.includes('https://doi.org/10.18653/v1/2024.findings-acl.1'));
  assert.ok(out.bibtex.startsWith('@article{nguyen2024vietnamese,'));
  assert.ok(out.bibtex.includes('doi = {10.18653/v1/2024.findings-acl.1}'));
  assert.ok(out.bibtex.includes('title = {Vietnamese NLP Benchmarks \\{v2\\}}'));
});

test('keeps BibTeX keys from losing letters that do not decompose (Ł, Ø, Æ, ß, Þ)', () => {
  const bibKey = (last: string) => {
    const out = formatCitations({
      ...EMPTY_CITATION_INPUT,
      type: 'book',
      authors: [{ first: 'Jan', last }],
      title: 'Elements of Logic',
      publisher: 'Oxford',
      year: '1957',
    });
    assert.ok(out);
    return out.bibtex.split('\n')[0];
  };
  assert.equal(bibKey('Łukasiewicz'), '@book{lukasiewicz1957elements,');
  assert.equal(bibKey('Ørsted'), '@book{orsted1957elements,');
  assert.equal(bibKey('Æsop'), '@book{aesop1957elements,');
  assert.equal(bibKey('Straße'), '@book{strasse1957elements,');
  assert.equal(bibKey('Þórðarson'), '@book{thordarson1957elements,');
  assert.equal(bibKey('Đorđević'), '@book{dordevic1957elements,');
  // Failure path: a surname with no Latin letters falls back to "anon".
  assert.equal(bibKey('王'), '@book{anon1957elements,');
});

test('validates HTTP/HTTPS URLs accurately', () => {
  assert.equal(isValidHttpUrl(''), true);
  assert.equal(isValidHttpUrl('https://example.com/paper'), true);
  assert.equal(isValidHttpUrl('http://localhost:3000/test'), true);
  assert.equal(isValidHttpUrl('ftp://example.com/file'), false);
  assert.equal(isValidHttpUrl('not a url'), false);
});

test('escapes LaTeX specials in BibTeX values and keeps URL characters', () => {
  const out = formatCitations({
    ...EMPTY_CITATION_INPUT,
    type: 'book',
    authors: [{ first: 'J.K.', last: 'Rowling' }],
    title: 'R&D at 50% of $5 #1 with_x ^ ~ \\ {v2}',
    publisher: 'Press & Co',
    year: '2024',
    url: 'https://example.org/a?b=1&c=2',
    doi: 'doi.org/10.1145/3601234',
  });
  assert.ok(out);
  assert.ok(out.apa.startsWith('Rowling, J. K. (2024).'));
  assert.ok(out.apa.includes('https://doi.org/10.1145/3601234'));
  assert.ok(!out.apa.includes('doi.org/doi.org'));
  assert.ok(
    out.bibtex.includes(
      'title = {R\\&D at 50\\% of \\$5 \\#1 with\\_x \\textasciicircum{} \\textasciitilde{} \\textbackslash{} \\{v2\\}}',
    ),
  );
  assert.ok(out.bibtex.includes('publisher = {Press \\& Co}'));
  assert.ok(out.bibtex.includes('url = {https://example.org/a?b=1&c=2}'));
  assert.ok(out.bibtex.includes('doi = {10.1145/3601234}'));
});
