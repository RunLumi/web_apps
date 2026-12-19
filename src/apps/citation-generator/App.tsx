import { useMemo, useRef, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  EMPTY_CITATION_INPUT,
  SAMPLE_CITATION_INPUT,
  formatCitations,
  isValidHttpUrl,
  type Author,
  type CitationInput,
  type CitationStyle,
  type SourceType,
} from './cite';

type OutputTab = CitationStyle | 'bibtex';
type AuthorRow = Author & { id: number };

const MAX_AUTHORS = 5;

const SOURCE_TYPES: SourceType[] = ['website', 'book', 'journal'];
const OUTPUT_TABS: OutputTab[] = ['apa', 'mla', 'chicago', 'bibtex'];

export default function App({ ui, common }: AppProps) {
  const nextAuthorId = useRef(1);
  const allocAuthorId = () => nextAuthorId.current++;

  const toAuthorRows = (authors: Author[]): AuthorRow[] =>
    authors.map((a) => ({ id: allocAuthorId(), first: a.first, last: a.last }));

  const [type, setType] = useState<SourceType>(SAMPLE_CITATION_INPUT.type);
  const [authors, setAuthors] = useState<AuthorRow[]>(() =>
    toAuthorRows(SAMPLE_CITATION_INPUT.authors),
  );
  const [title, setTitle] = useState(SAMPLE_CITATION_INPUT.title);
  const [container, setContainer] = useState(SAMPLE_CITATION_INPUT.container);
  const [publisher, setPublisher] = useState(SAMPLE_CITATION_INPUT.publisher);
  const [year, setYear] = useState(SAMPLE_CITATION_INPUT.year);
  const [monthDay, setMonthDay] = useState(SAMPLE_CITATION_INPUT.monthDay);
  const [volume, setVolume] = useState(SAMPLE_CITATION_INPUT.volume);
  const [issue, setIssue] = useState(SAMPLE_CITATION_INPUT.issue);
  const [pages, setPages] = useState(SAMPLE_CITATION_INPUT.pages);
  const [url, setUrl] = useState(SAMPLE_CITATION_INPUT.url);
  const [doi, setDoi] = useState(SAMPLE_CITATION_INPUT.doi);
  const [accessedDate, setAccessedDate] = useState(SAMPLE_CITATION_INPUT.accessedDate);
  const [activeTab, setActiveTab] = useState<OutputTab>('apa');

  const applyInput = (preset: CitationInput) => {
    setType(preset.type);
    setAuthors(toAuthorRows(preset.authors));
    setTitle(preset.title);
    setContainer(preset.container);
    setPublisher(preset.publisher);
    setYear(preset.year);
    setMonthDay(preset.monthDay);
    setVolume(preset.volume);
    setIssue(preset.issue);
    setPages(preset.pages);
    setUrl(preset.url);
    setDoi(preset.doi);
    setAccessedDate(preset.accessedDate);
  };

  const addAuthor = () => {
    setAuthors((prev) => {
      if (prev.length >= MAX_AUTHORS) return prev;
      return [...prev, { id: allocAuthorId(), first: '', last: '' }];
    });
  };

  const removeAuthor = (id: number) => {
    setAuthors((prev) => prev.filter((row) => row.id !== id));
  };

  const updateAuthor = (id: number, patch: Partial<Author>) => {
    setAuthors((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const citationInput = useMemo<CitationInput>(
    () => ({
      type,
      authors: authors.map(({ first, last }) => ({ first, last })),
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
    }),
    [
      type,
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
    ],
  );

  const result = useMemo(() => formatCitations(citationInput), [citationInput]);
  const urlValid = useMemo(() => isValidHttpUrl(url), [url]);

  const activeText = useMemo(() => {
    if (!result) return '';
    switch (activeTab) {
      case 'apa':
        return result.apa;
      case 'mla':
        return result.mla;
      case 'chicago':
        return result.chicago;
      case 'bibtex':
        return result.bibtex;
    }
  }, [result, activeTab]);

  const inTextSnippet = useMemo(() => {
    if (!result) return '';
    if (activeTab === 'apa') return result.inTextApa;
    if (activeTab === 'mla') return result.inTextMla;
    return '';
  }, [result, activeTab]);

  const allStylesText = useMemo(() => {
    if (!result) return '';
    return [
      `${ui.styleApa}:`,
      result.apa,
      `${ui.inTextLabel}: ${result.inTextApa}`,
      '',
      `${ui.styleMla}:`,
      result.mla,
      `${ui.inTextLabel}: ${result.inTextMla}`,
      '',
      `${ui.styleChicago}:`,
      result.chicago,
      '',
      `${ui.styleBibtex}:`,
      result.bibtex,
    ].join('\n');
  }, [result, ui]);

  const typeLabel = (t: SourceType) => {
    switch (t) {
      case 'website':
        return ui.typeWebsite;
      case 'book':
        return ui.typeBook;
      case 'journal':
        return ui.typeJournal;
    }
  };

  const tabLabel = (tab: OutputTab) => {
    switch (tab) {
      case 'apa':
        return ui.styleApa;
      case 'mla':
        return ui.styleMla;
      case 'chicago':
        return ui.styleChicago;
      case 'bibtex':
        return ui.styleBibtex;
    }
  };

  const containerLabel =
    type === 'journal'
      ? ui.containerJournal
      : type === 'book'
        ? ui.containerBook
        : ui.containerWebsite;

  const containerPlaceholder =
    type === 'journal'
      ? ui.containerPlaceholderJournal
      : type === 'book'
        ? ui.containerPlaceholderBook
        : ui.containerPlaceholderWebsite;

  return (
    <div className="split">
      <div className="stack">
        <div className="row">
          <h2>{ui.formHeading}</h2>
          <div className="actions">
            <button
              type="button"
              className="btn"
              onClick={() => applyInput(SAMPLE_CITATION_INPUT)}
            >
              {ui.loadExample}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => applyInput(EMPTY_CITATION_INPUT)}
            >
              {ui.clear}
            </button>
          </div>
        </div>

        <label>
          {ui.sourceType}
          <select value={type} onChange={(e) => setType(e.target.value as SourceType)}>
            {SOURCE_TYPES.map((optionType) => (
              <option key={optionType} value={optionType}>
                {typeLabel(optionType)}
              </option>
            ))}
          </select>
        </label>

        <div className="panel stack">
          <div className="row">
            <h3>{ui.authorsHeading}</h3>
            <button
              type="button"
              className="btn"
              disabled={authors.length >= MAX_AUTHORS}
              onClick={addAuthor}
            >
              {ui.addAuthor}
            </button>
          </div>

          {authors.length === 0 ? (
            <p className="meta">{ui.noAuthorsNote}</p>
          ) : (
            <div className="stack">
              {authors.map((author) => (
                <div className="pair" key={author.id}>
                  <label>
                    {ui.authorFirst}
                    <input
                      type="text"
                      maxLength={100}
                      placeholder={ui.authorFirstPlaceholder}
                      value={author.first}
                      onChange={(e) => updateAuthor(author.id, { first: e.target.value })}
                    />
                  </label>
                  <div className="row">
                    <label>
                      {ui.authorLast}
                      <input
                        type="text"
                        maxLength={100}
                        placeholder={ui.authorLastPlaceholder}
                        value={author.last}
                        onChange={(e) => updateAuthor(author.id, { last: e.target.value })}
                      />
                    </label>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => removeAuthor(author.id)}
                    >
                      {ui.removeAuthor}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {authors.length >= MAX_AUTHORS && <p className="meta">{ui.authorsLimitNote}</p>}
        </div>

        <label>
          {ui.titleLabel}
          <input
            type="text"
            required
            maxLength={300}
            placeholder={ui.titlePlaceholder}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>

        <div className="pair">
          <label>
            {containerLabel}
            <input
              type="text"
              maxLength={200}
              placeholder={containerPlaceholder}
              value={container}
              onChange={(e) => setContainer(e.target.value)}
            />
          </label>
          <label>
            {ui.publisherLabel}
            <input
              type="text"
              maxLength={200}
              placeholder={ui.publisherPlaceholder}
              value={publisher}
              onChange={(e) => setPublisher(e.target.value)}
            />
          </label>
        </div>

        <div className="pair">
          <label>
            {ui.yearLabel}
            <input
              type="text"
              maxLength={20}
              placeholder={ui.yearPlaceholder}
              value={year}
              onChange={(e) => setYear(e.target.value)}
            />
          </label>
          <label>
            {ui.monthDayLabel}
            <input
              type="text"
              maxLength={40}
              placeholder={ui.monthDayPlaceholder}
              value={monthDay}
              onChange={(e) => setMonthDay(e.target.value)}
            />
          </label>
        </div>

        {type === 'journal' && (
          <div className="pair">
            <label>
              {ui.volumeLabel}
              <input
                type="text"
                maxLength={20}
                placeholder={ui.volumePlaceholder}
                value={volume}
                onChange={(e) => setVolume(e.target.value)}
              />
            </label>
            <label>
              {ui.issueLabel}
              <input
                type="text"
                maxLength={20}
                placeholder={ui.issuePlaceholder}
                value={issue}
                onChange={(e) => setIssue(e.target.value)}
              />
            </label>
            <label>
              {ui.pagesLabel}
              <input
                type="text"
                maxLength={30}
                placeholder={ui.pagesPlaceholder}
                value={pages}
                onChange={(e) => setPages(e.target.value)}
              />
            </label>
          </div>
        )}

        <div className="pair">
          <label>
            {ui.urlLabel}
            <input
              type="url"
              dir="ltr"
              spellCheck={false}
              maxLength={500}
              placeholder={ui.urlPlaceholder}
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </label>
          <label>
            {ui.doiLabel}
            <input
              type="text"
              dir="ltr"
              spellCheck={false}
              maxLength={200}
              placeholder={ui.doiPlaceholder}
              value={doi}
              onChange={(e) => setDoi(e.target.value)}
            />
          </label>
        </div>

        <label>
          {ui.accessedDateLabel}
          <input
            type="text"
            maxLength={50}
            placeholder={ui.accessedDatePlaceholder}
            value={accessedDate}
            onChange={(e) => setAccessedDate(e.target.value)}
          />
        </label>
      </div>

      <div className="panel stack">
        <h2>{ui.outputHeading}</h2>

        <div className="actions">
          {OUTPUT_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              className={activeTab === tab ? 'btn primary' : 'btn'}
              aria-pressed={activeTab === tab}
              onClick={() => setActiveTab(tab)}
            >
              {tabLabel(tab)}
            </button>
          ))}
        </div>

        {!result && (
          <p role="alert" className="meta">
            {ui.errorMissingTitle}
          </p>
        )}

        {!urlValid && (
          <p role="alert" className="meta">
            {ui.errorInvalidUrl}
          </p>
        )}

        {result ? (
          <>
            <div className="stack">
              <span className="meta">{ui.referenceLabel}</span>
              <pre dir="ltr">{activeText}</pre>
            </div>

            {inTextSnippet && (
              <div className="stack">
                <span className="meta">{ui.inTextLabel}</span>
                <code className="output" dir="ltr">
                  {inTextSnippet}
                </code>
              </div>
            )}
          </>
        ) : (
          <p className="meta">{ui.emptyOutput}</p>
        )}

        <div className="actions">
          <Copy common={common} text={activeText} />
          <Download
            common={common}
            text={allStylesText}
            name="citations.txt"
            type="text/plain"
          />
        </div>
      </div>
    </div>
  );
}
