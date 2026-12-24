export type SourceType = 'website' | 'book' | 'journal';
export type CitationStyle = 'apa' | 'mla' | 'chicago';
export type Author = { first: string; last: string };

export type CitationInput = {
  type: SourceType;
  authors: Author[];
  title: string;
  container: string;
  publisher: string;
  year: string;
  monthDay: string;
  volume: string;
  issue: string;
  pages: string;
  url: string;
  doi: string;
  accessedDate: string;
};

export type CitationOutput = {
  apa: string;
  mla: string;
  chicago: string;
  inTextApa: string;
  inTextMla: string;
  bibtex: string;
};

export const SAMPLE_CITATION_INPUT: CitationInput = {
  type: 'journal',
  authors: [
    { first: 'Elena', last: 'Rostova' },
    { first: 'Marcus', last: 'Chen' },
  ],
  title: 'Structured Prompting for Reliable Code Synthesis',
  container: 'Journal of Applied Computing',
  publisher: '',
  year: '2024',
  monthDay: '',
  volume: '18',
  issue: '4',
  pages: '210-224',
  url: '',
  doi: '10.1145/3601234.3601299',
  accessedDate: '',
};

export const EMPTY_CITATION_INPUT: CitationInput = {
  type: 'website',
  authors: [{ first: '', last: '' }],
  title: '',
  container: '',
  publisher: '',
  year: '',
  monthDay: '',
  volume: '',
  issue: '',
  pages: '',
  url: '',
  doi: '',
  accessedDate: '',
};

function clean(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

function endsTerminal(value: string): boolean {
  return /[.?!]$/.test(value);
}

function ensurePeriod(value: string): string {
  if (!value) return '';
  return endsTerminal(value) ? value : `${value}.`;
}

function quotedTitle(title: string): string {
  return endsTerminal(title) ? `"${title}"` : `"${title}."`;
}

function normalizeDoi(rawDoi: string): string {
  return clean(rawDoi).replace(/^(?:(?:https?:\/\/)?(?:dx\.|www\.)?doi\.org\/|doi:\s*)/i, '');
}

// Letters with no Unicode decomposition: NFD cannot reduce them to a base letter, so they
// are mapped first. Without this, "Łukasiewicz" would lose its first letter in BibTeX keys.
const NON_DECOMPOSING_LETTERS: Record<string, string> = {
  đ: 'd',
  Đ: 'D',
  ð: 'd',
  Ð: 'D',
  ħ: 'h',
  Ħ: 'H',
  ı: 'i',
  ł: 'l',
  Ł: 'L',
  ŋ: 'n',
  Ŋ: 'N',
  ø: 'o',
  Ø: 'O',
  œ: 'oe',
  Œ: 'OE',
  æ: 'ae',
  Æ: 'AE',
  ß: 'ss',
  ẞ: 'SS',
  þ: 'th',
  Þ: 'TH',
  ŧ: 't',
  Ŧ: 'T',
};

function toAsciiSlug(value: string): string {
  return value
    .replace(/[đĐðÐħĦıłŁŋŊøØœŒæÆßẞþÞŧŦ]/g, (letter) => NON_DECOMPOSING_LETTERS[letter] ?? letter)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function formatInitials(first: string): string {
  // Each run of letters (with combining marks) is one name, so "J.K." and "J. K." both give
  // "J. K.", while a hyphen or apostrophe inside a name is kept ("Jean-Luc" gives "J.-L.").
  const names = first.match(/[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*/gu) ?? [];
  return names
    .map((name) =>
      name
        .split('-')
        .map((seg) => {
          const [initial = ''] = seg;
          return `${initial.toUpperCase()}.`;
        })
        .join('-'),
    )
    .join(' ');
}

function surname(author: Author): string {
  return author.last || author.first;
}

function lastFirst(author: Author): string {
  if (author.last && author.first) return `${author.last}, ${author.first}`;
  return author.last || author.first;
}

function firstLast(author: Author): string {
  if (author.first && author.last) return `${author.first} ${author.last}`;
  return author.last || author.first;
}

function apaSingleAuthor(author: Author): string {
  if (author.last && author.first) {
    return `${author.last}, ${formatInitials(author.first)}`;
  }
  return author.last || author.first;
}

function formatApaAuthors(authors: Author[]): string {
  if (authors.length === 0) return '';
  if (authors.length === 1) return apaSingleAuthor(authors[0]);
  if (authors.length === 2) {
    return `${apaSingleAuthor(authors[0])}, & ${apaSingleAuthor(authors[1])}`;
  }
  const head = authors.slice(0, -1).map(apaSingleAuthor).join(', ');
  const tail = apaSingleAuthor(authors[authors.length - 1]);
  return `${head}, & ${tail}`;
}

function formatMlaAuthors(authors: Author[]): string {
  if (authors.length === 0) return '';
  if (authors.length === 1) return lastFirst(authors[0]);
  if (authors.length === 2) {
    return `${lastFirst(authors[0])}, and ${firstLast(authors[1])}`;
  }
  return `${lastFirst(authors[0])}, et al.`;
}

function formatChicagoAuthors(authors: Author[]): string {
  if (authors.length === 0) return '';
  if (authors.length === 1) return lastFirst(authors[0]);
  if (authors.length === 2) {
    return `${lastFirst(authors[0])}, and ${firstLast(authors[1])}`;
  }
  const middle = authors.slice(1, -1).map(firstLast).join(', ');
  const tail = firstLast(authors[authors.length - 1]);
  return `${lastFirst(authors[0])}, ${middle}, and ${tail}`;
}

function shortTitle(title: string): string {
  const words = title.split(' ').filter(Boolean);
  if (words.length <= 4) return title;
  return `${words.slice(0, 4).join(' ')}...`;
}

function formatInTextApa(authors: Author[], year: string, title: string): string {
  const datePart = year || 'n.d.';
  if (authors.length === 0) return `("${shortTitle(title)}", ${datePart})`;
  if (authors.length === 1) return `(${surname(authors[0])}, ${datePart})`;
  if (authors.length === 2) return `(${surname(authors[0])} & ${surname(authors[1])}, ${datePart})`;
  return `(${surname(authors[0])} et al., ${datePart})`;
}

function formatInTextMla(authors: Author[], title: string): string {
  if (authors.length === 0) return `("${shortTitle(title)}")`;
  if (authors.length === 1) return `(${surname(authors[0])})`;
  if (authors.length === 2) return `(${surname(authors[0])} and ${surname(authors[1])})`;
  return `(${surname(authors[0])} et al.)`;
}

function formatApa(
  type: SourceType,
  authors: Author[],
  title: string,
  container: string,
  publisher: string,
  year: string,
  monthDay: string,
  volume: string,
  issue: string,
  pages: string,
  url: string,
  doiUrl: string,
  accessedDate: string,
): string {
  const authorStr = formatApaAuthors(authors);
  const dateStr =
    type === 'website' && year && monthDay
      ? `(${year}, ${monthDay})`
      : year
        ? `(${year})`
        : '(n.d.)';
  const locator = doiUrl || url;

  const head = authorStr
    ? `${ensurePeriod(authorStr)} ${dateStr}. ${ensurePeriod(title)}`
    : `${ensurePeriod(title)} ${dateStr}.`;

  if (type === 'journal') {
    const volIssue =
      volume && issue ? `${volume}(${issue})` : volume ? volume : issue ? `(${issue})` : '';
    const journalParts = [container, volIssue, pages].filter(Boolean).join(', ');
    const segments = [head];
    if (journalParts) segments.push(`${journalParts}.`);
    if (locator) segments.push(locator);
    return segments.join(' ');
  }

  if (type === 'book') {
    const segments = [head];
    if (publisher) segments.push(ensurePeriod(publisher));
    if (locator) segments.push(locator);
    return segments.join(' ');
  }

  // website
  const siteName = container || publisher;
  const includeSite = siteName && siteName.toLowerCase() !== authorStr.toLowerCase();
  const segments = [head];
  if (includeSite) segments.push(ensurePeriod(siteName));
  if (locator) {
    segments.push(accessedDate ? `Retrieved ${accessedDate}, from ${locator}` : locator);
  }
  return segments.join(' ');
}

const MLA_MONTHS: ReadonlyMap<string, string> = new Map([
  ['jan', 'Jan.'],
  ['january', 'Jan.'],
  ['feb', 'Feb.'],
  ['february', 'Feb.'],
  ['mar', 'Mar.'],
  ['march', 'Mar.'],
  ['apr', 'Apr.'],
  ['april', 'Apr.'],
  ['may', 'May'],
  ['jun', 'June'],
  ['june', 'June'],
  ['jul', 'July'],
  ['july', 'July'],
  ['aug', 'Aug.'],
  ['august', 'Aug.'],
  ['sep', 'Sept.'],
  ['sept', 'Sept.'],
  ['september', 'Sept.'],
  ['oct', 'Oct.'],
  ['october', 'Oct.'],
  ['nov', 'Nov.'],
  ['november', 'Nov.'],
  ['dec', 'Dec.'],
  ['december', 'Dec.'],
]);

// MLA 9 writes dates as day, abbreviated month, year: "14 May 2024", "1 Apr. 2025".
// May, June and July are not abbreviated. Text that is not a plain month and day is kept as typed.
function mlaMonth(word: string): string | undefined {
  return MLA_MONTHS.get(word.toLowerCase());
}

function formatMlaMonthDay(value: string): string {
  const text = value.trim();
  const monthFirst = /^([A-Za-z]+)\.?\s+(\d{1,2})$/.exec(text);
  if (monthFirst) {
    const month = mlaMonth(monthFirst[1]);
    if (month) return `${monthFirst[2]} ${month}`;
  }
  const dayFirst = /^(\d{1,2})\s+([A-Za-z]+)\.?$/.exec(text);
  if (dayFirst) {
    const month = mlaMonth(dayFirst[2]);
    if (month) return `${dayFirst[1]} ${month}`;
  }
  return value;
}

function formatMlaFullDate(value: string): string {
  const text = value.trim();
  const monthFirst = /^([A-Za-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})$/.exec(text);
  if (monthFirst) {
    const month = mlaMonth(monthFirst[1]);
    if (month) return `${monthFirst[2]} ${month} ${monthFirst[3]}`;
  }
  const dayFirst = /^(\d{1,2})\s+([A-Za-z]+)\.?,?\s+(\d{4})$/.exec(text);
  if (dayFirst) {
    const month = mlaMonth(dayFirst[2]);
    if (month) return `${dayFirst[1]} ${month} ${dayFirst[3]}`;
  }
  return value;
}

function formatMla(
  type: SourceType,
  authors: Author[],
  title: string,
  container: string,
  publisher: string,
  year: string,
  monthDay: string,
  volume: string,
  issue: string,
  pages: string,
  url: string,
  doiUrl: string,
  accessedDate: string,
): string {
  const authorStr = formatMlaAuthors(authors);
  const titlePart = type === 'book' ? ensurePeriod(title) : quotedTitle(title);
  const head = authorStr ? `${ensurePeriod(authorStr)} ${titlePart}` : titlePart;
  const datePart =
    monthDay && year ? `${formatMlaMonthDay(monthDay)} ${year}` : year || formatMlaMonthDay(monthDay);
  const locator = doiUrl || url;

  const details: string[] = [];
  if (type === 'journal') {
    if (container) details.push(container);
    if (volume) details.push(`vol. ${volume}`);
    if (issue) details.push(`no. ${issue}`);
    if (datePart) details.push(datePart);
    if (pages) details.push(`pp. ${pages}`);
    if (locator) details.push(locator);
  } else if (type === 'book') {
    if (publisher) details.push(publisher);
    if (year) details.push(year);
    if (locator) details.push(locator);
  } else {
    if (container) details.push(container);
    if (publisher && publisher.toLowerCase() !== container.toLowerCase()) {
      details.push(publisher);
    }
    if (datePart) details.push(datePart);
    if (locator) details.push(locator);
    if (accessedDate) details.push(`Accessed ${formatMlaFullDate(accessedDate)}`);
  }

  if (details.length === 0) return head;
  return `${head} ${ensurePeriod(details.join(', '))}`;
}

function formatChicago(
  type: SourceType,
  authors: Author[],
  title: string,
  container: string,
  publisher: string,
  year: string,
  monthDay: string,
  volume: string,
  issue: string,
  pages: string,
  url: string,
  doiUrl: string,
  accessedDate: string,
): string {
  const authorStr = formatChicagoAuthors(authors);
  const titlePart = type === 'book' ? ensurePeriod(title) : quotedTitle(title);
  const head = authorStr ? `${ensurePeriod(authorStr)} ${titlePart}` : titlePart;
  const datePart = monthDay && year ? `${monthDay}, ${year}` : year || monthDay;
  const locator = doiUrl || url;

  if (type === 'journal') {
    const volIssue =
      volume && issue ? `${volume}, no. ${issue}` : volume ? volume : issue ? `no. ${issue}` : '';
    const journalLead = [container, volIssue].filter(Boolean).join(' ');
    const yearParen = year ? `(${year})` : '';
    const journalCore = [journalLead, yearParen].filter(Boolean).join(' ');
    const withPages = journalCore
      ? pages
        ? `${journalCore}: ${pages}.`
        : ensurePeriod(journalCore)
      : pages
        ? `${pages}.`
        : '';
    return [head, withPages, locator ? `${locator}.` : ''].filter(Boolean).join(' ');
  }

  if (type === 'book') {
    const pubYear = [publisher, year].filter(Boolean).join(', ');
    return [head, pubYear ? ensurePeriod(pubYear) : '', locator ? `${locator}.` : '']
      .filter(Boolean)
      .join(' ');
  }

  // website
  const segments = [head];
  if (container) segments.push(ensurePeriod(container));
  if (publisher && publisher.toLowerCase() !== container.toLowerCase()) {
    segments.push(ensurePeriod(publisher));
  }
  if (datePart) segments.push(ensurePeriod(datePart));
  if (accessedDate) segments.push(`Accessed ${ensurePeriod(accessedDate)}`);
  if (locator) segments.push(`${locator}.`);
  return segments.join(' ');
}

const STOP_WORDS = new Set(['a', 'an', 'the', 'of', 'in', 'on', 'for', 'and', 'to', 'at', 'by']);

function buildBibtexKey(authors: Author[], year: string, title: string): string {
  const authorPart = authors.length > 0 ? toAsciiSlug(surname(authors[0])) || 'anon' : 'anon';
  const yearMatch = year.match(/\d{4}/);
  const yearPart = yearMatch ? yearMatch[0] : toAsciiSlug(year) || 'nd';

  const words = title
    .split(/\s+/)
    .map(toAsciiSlug)
    .filter(Boolean);
  const meaningful = words.find((w) => !STOP_WORDS.has(w)) || words[0] || 'ref';

  return `${authorPart}${yearPart}${meaningful}`;
}

// LaTeX specials. Escaping runs in one pass, so the braces written inside "\textbackslash{}"
// are not escaped a second time.
const BIBTEX_ESCAPES: Record<string, string> = {
  '\\': '\\textbackslash{}',
  '{': '\\{',
  '}': '\\}',
  '&': '\\&',
  '%': '\\%',
  '#': '\\#',
  $: '\\$',
  _: '\\_',
  '^': '\\textasciicircum{}',
  '~': '\\textasciitilde{}',
};

function escapeBibtexValue(value: string): string {
  return value.replace(/[\\{}&%#$_^~]/g, (char) => BIBTEX_ESCAPES[char] ?? char);
}

function formatBibtex(
  type: SourceType,
  authors: Author[],
  title: string,
  container: string,
  publisher: string,
  year: string,
  monthDay: string,
  volume: string,
  issue: string,
  pages: string,
  url: string,
  doi: string,
  accessedDate: string,
): string {
  const entryType = type === 'journal' ? 'article' : type === 'book' ? 'book' : 'misc';
  const key = buildBibtexKey(authors, year, title);
  const fields: Array<[string, string]> = [];

  if (authors.length > 0) {
    fields.push(['author', authors.map(lastFirst).join(' and ')]);
  }
  fields.push(['title', title]);

  if (type === 'journal') {
    if (container) fields.push(['journal', container]);
    if (year) fields.push(['year', year]);
    if (volume) fields.push(['volume', volume]);
    if (issue) fields.push(['number', issue]);
    if (pages) fields.push(['pages', pages]);
    if (publisher) fields.push(['publisher', publisher]);
  } else if (type === 'book') {
    if (publisher) fields.push(['publisher', publisher]);
    if (year) fields.push(['year', year]);
    if (container) fields.push(['series', container]);
  } else {
    if (container) fields.push(['howpublished', container]);
    if (publisher && publisher !== container) fields.push(['publisher', publisher]);
    if (year) fields.push(['year', year]);
    if (monthDay) fields.push(['month', monthDay]);
    if (accessedDate) fields.push(['note', `Accessed: ${accessedDate}`]);
  }

  if (doi) fields.push(['doi', doi]);
  if (url) fields.push(['url', url]);

  // URLs and DOIs keep their characters because they are read as links; only braces, which would
  // unbalance the entry, are percent-encoded.
  const lines = fields.map(([name, val]) => {
    const value =
      name === 'url' || name === 'doi'
        ? val.replace(/\{/g, '%7B').replace(/\}/g, '%7D')
        : escapeBibtexValue(val);
    return `  ${name} = {${value}}`;
  });
  return `@${entryType}{${key},\n${lines.join(',\n')}\n}`;
}

export function isValidHttpUrl(value: string): boolean {
  const trimmed = clean(value);
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function formatCitations(input: CitationInput): CitationOutput | null {
  const title = clean(input.title);
  if (!title) return null;

  const authors: Author[] = input.authors
    .map((a) => ({ first: clean(a.first), last: clean(a.last) }))
    .filter((a) => a.first.length > 0 || a.last.length > 0);

  const container = clean(input.container);
  const publisher = clean(input.publisher);
  const year = clean(input.year);
  const monthDay = clean(input.monthDay);
  const volume = clean(input.volume);
  const issue = clean(input.issue);
  const pages = clean(input.pages);
  const url = clean(input.url);
  const doi = normalizeDoi(input.doi);
  const doiUrl = doi ? `https://doi.org/${doi}` : '';
  const accessedDate = clean(input.accessedDate);

  return {
    apa: formatApa(
      input.type,
      authors,
      title,
      container,
      publisher,
      year,
      monthDay,
      volume,
      issue,
      pages,
      url,
      doiUrl,
      accessedDate,
    ),
    mla: formatMla(
      input.type,
      authors,
      title,
      container,
      publisher,
      year,
      monthDay,
      volume,
      issue,
      pages,
      url,
      doiUrl,
      accessedDate,
    ),
    chicago: formatChicago(
      input.type,
      authors,
      title,
      container,
      publisher,
      year,
      monthDay,
      volume,
      issue,
      pages,
      url,
      doiUrl,
      accessedDate,
    ),
    inTextApa: formatInTextApa(authors, year, title),
    inTextMla: formatInTextMla(authors, title),
    bibtex: formatBibtex(
      input.type,
      authors,
      title,
      container,
      publisher,
      year,
      monthDay,
      volume,
      issue,
      pages,
      url,
      doi,
      accessedDate,
    ),
  };
}
