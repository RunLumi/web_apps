import { useMemo, useRef, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  parseLlmsTxt,
  SAMPLE_LLMS_DOC,
  validateAndFormatLlmsTxt,
  type LlmsDoc,
  type ValidationIssue,
} from './llms';

type EditableLink = {
  id: number;
  title: string;
  url: string;
  description: string;
};

type EditableSection = {
  id: number;
  name: string;
  optional: boolean;
  links: EditableLink[];
};

type EditableDoc = {
  siteName: string;
  summary: string;
  details: string;
  sections: EditableSection[];
};

const EMPTY_DOC: LlmsDoc = {
  siteName: '',
  summary: '',
  details: '',
  sections: [],
};

function issueText(issue: ValidationIssue, ui: Record<string, string>): string {
  switch (issue.code) {
    case 'missing-title':
      return ui.issueMissingTitle;
    case 'invalid-url':
      return issue.detail ? `${ui.issueInvalidUrl}: ${issue.detail}` : ui.issueInvalidUrl;
    case 'empty-section':
      return issue.detail ? `${ui.issueEmptySection}: ${issue.detail}` : ui.issueEmptySection;
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const nextId = useRef(1);
  const allocId = () => nextId.current++;

  const toEditable = (doc: LlmsDoc): EditableDoc => ({
    siteName: doc.siteName,
    summary: doc.summary,
    details: doc.details,
    sections: doc.sections.map((section) => ({
      id: allocId(),
      name: section.name,
      optional: Boolean(section.optional),
      links: section.links.map((link) => ({
        id: allocId(),
        title: link.title,
        url: link.url,
        description: link.description,
      })),
    })),
  });

  const [doc, setDoc] = useState<EditableDoc>(() => toEditable(SAMPLE_LLMS_DOC));
  const [importOpen, setImportOpen] = useState(false);
  const [importRaw, setImportRaw] = useState('');

  const plainDoc = useMemo<LlmsDoc>(
    () => ({
      siteName: doc.siteName,
      summary: doc.summary,
      details: doc.details,
      sections: doc.sections.map((s) => ({
        name: s.name,
        optional: s.optional,
        links: s.links.map(({ title, url, description }) => ({ title, url, description })),
      })),
    }),
    [doc],
  );

  const result = useMemo(() => validateAndFormatLlmsTxt(plainDoc), [plainDoc]);
  const byteCount = useMemo(() => new TextEncoder().encode(result.text).length, [result.text]);

  const hasContent = Boolean(
    doc.siteName.trim() ||
      doc.summary.trim() ||
      doc.details.trim() ||
      doc.sections.length > 0,
  );

  const addSection = () => {
    setDoc((prev) => ({
      ...prev,
      sections: [
        ...prev.sections,
        {
          id: allocId(),
          name: '',
          optional: false,
          links: [{ id: allocId(), title: '', url: '', description: '' }],
        },
      ],
    }));
  };

  const removeSection = (sectionId: number) => {
    setDoc((prev) => ({
      ...prev,
      sections: prev.sections.filter((s) => s.id !== sectionId),
    }));
  };

  const updateSection = (
    sectionId: number,
    patch: Partial<Pick<EditableSection, 'name' | 'optional'>>,
  ) => {
    setDoc((prev) => ({
      ...prev,
      sections: prev.sections.map((s) => (s.id === sectionId ? { ...s, ...patch } : s)),
    }));
  };

  const addLink = (sectionId: number) => {
    setDoc((prev) => ({
      ...prev,
      sections: prev.sections.map((s) =>
        s.id === sectionId
          ? {
              ...s,
              links: [...s.links, { id: allocId(), title: '', url: '', description: '' }],
            }
          : s,
      ),
    }));
  };

  const removeLink = (sectionId: number, linkId: number) => {
    setDoc((prev) => ({
      ...prev,
      sections: prev.sections.map((s) =>
        s.id === sectionId
          ? { ...s, links: s.links.filter((l) => l.id !== linkId) }
          : s,
      ),
    }));
  };

  const updateLink = (
    sectionId: number,
    linkId: number,
    patch: Partial<Pick<EditableLink, 'title' | 'url' | 'description'>>,
  ) => {
    setDoc((prev) => ({
      ...prev,
      sections: prev.sections.map((s) =>
        s.id === sectionId
          ? {
              ...s,
              links: s.links.map((l) => (l.id === linkId ? { ...l, ...patch } : l)),
            }
          : s,
      ),
    }));
  };

  const handleImport = () => {
    if (!importRaw.trim()) return;
    setDoc(toEditable(parseLlmsTxt(importRaw)));
    setImportRaw('');
    setImportOpen(false);
  };

  return (
    <div className="split">
      <div className="stack">
        <div className="row">
          <h2>{ui.editorHeading}</h2>
          <div className="actions">
            <button
              type="button"
              className="btn"
              onClick={() => setImportOpen((open) => !open)}
            >
              {importOpen ? ui.closeImport : ui.importToggle}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setDoc(toEditable(hasContent ? EMPTY_DOC : SAMPLE_LLMS_DOC))}
            >
              {hasContent ? ui.clear : ui.loadExample}
            </button>
          </div>
        </div>

        {importOpen && (
          <div className="panel stack">
            <label>
              {ui.importLabel}
              <textarea
                rows={5}
                dir="ltr"
                spellCheck={false}
                placeholder={ui.importPlaceholder}
                value={importRaw}
                onChange={(e) => setImportRaw(e.target.value)}
              />
            </label>
            <div className="actions">
              <button
                type="button"
                className="btn primary"
                disabled={!importRaw.trim()}
                onClick={handleImport}
              >
                {ui.importApply}
              </button>
            </div>
          </div>
        )}

        <label>
          {ui.siteName}
          <input
            type="text"
            placeholder={ui.siteNamePlaceholder}
            value={doc.siteName}
            onChange={(e) => setDoc((prev) => ({ ...prev, siteName: e.target.value }))}
          />
        </label>

        <label>
          {ui.summary}
          <textarea
            rows={2}
            placeholder={ui.summaryPlaceholder}
            value={doc.summary}
            onChange={(e) => setDoc((prev) => ({ ...prev, summary: e.target.value }))}
          />
        </label>

        <label>
          {ui.details}
          <textarea
            rows={3}
            placeholder={ui.detailsPlaceholder}
            value={doc.details}
            onChange={(e) => setDoc((prev) => ({ ...prev, details: e.target.value }))}
          />
        </label>

        <div className="row">
          <h3>{ui.sectionsHeading}</h3>
          <button type="button" className="btn" onClick={addSection}>
            {ui.addSection}
          </button>
        </div>

        {doc.sections.map((section) => (
          <div className="panel stack" key={section.id}>
            <div className="row">
              <label>
                {ui.sectionTitle}
                <input
                  type="text"
                  placeholder={ui.sectionTitlePlaceholder}
                  value={section.name}
                  onChange={(e) => updateSection(section.id, { name: e.target.value })}
                />
              </label>
              <button
                type="button"
                className="btn"
                onClick={() => removeSection(section.id)}
              >
                {ui.removeSection}
              </button>
            </div>

            <label className="check">
              <input
                type="checkbox"
                checked={section.optional}
                onChange={(e) => updateSection(section.id, { optional: e.target.checked })}
              />
              {ui.optionalSection}
            </label>

            <div className="stack">
              {section.links.map((link) => (
                <div className="stack" key={link.id}>
                  <div className="pair">
                    <label>
                      {ui.linkTitle}
                      <input
                        type="text"
                        placeholder={ui.linkTitlePlaceholder}
                        value={link.title}
                        onChange={(e) =>
                          updateLink(section.id, link.id, { title: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      {ui.linkUrl}
                      <input
                        type="url"
                        dir="ltr"
                        spellCheck={false}
                        placeholder={ui.linkUrlPlaceholder}
                        value={link.url}
                        onChange={(e) =>
                          updateLink(section.id, link.id, { url: e.target.value })
                        }
                      />
                    </label>
                  </div>
                  <label>
                    {ui.linkDescription}
                    <input
                      type="text"
                      placeholder={ui.linkDescriptionPlaceholder}
                      value={link.description}
                      onChange={(e) =>
                        updateLink(section.id, link.id, { description: e.target.value })
                      }
                    />
                  </label>
                  <div className="actions">
                    <button
                      type="button"
                      className="btn"
                      onClick={() => removeLink(section.id, link.id)}
                    >
                      {ui.removeLink}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="actions">
              <button type="button" className="btn" onClick={() => addLink(section.id)}>
                {ui.addLink}
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="panel stack">
        <h2>{ui.outputHeading}</h2>
        <p className="meta">
          {formatNumber(lang, result.sectionCount)} {ui.sectionsCount} ·{' '}
          {formatNumber(lang, result.linkCount)} {ui.linksCount} ·{' '}
          {formatNumber(lang, byteCount)} {ui.bytesUnit}
        </p>

        {result.issues.length > 0 && (
          <ul role="alert" className="stack">
            {result.issues.map((issue, idx) => (
              <li key={`${issue.code}-${idx}`}>{issueText(issue, ui)}</li>
            ))}
          </ul>
        )}

        {result.text ? (
          <pre dir="ltr">{result.text}</pre>
        ) : (
          <p className="meta">{ui.emptyOutput}</p>
        )}

        <div className="actions">
          <Copy common={common} text={result.text} />
          <Download
            common={common}
            text={result.text}
            name="llms.txt"
            type="text/plain"
          />
        </div>
      </div>
    </div>
  );
}
