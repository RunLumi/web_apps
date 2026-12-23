import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import { sanitizeUrl, toHtml, type Block, type Inline, type ListItem } from './markdown';

function renderInlineNodes(inlines: Inline[]): ReactNode[] {
  return inlines.map((node, index) => {
    switch (node.type) {
      case 'text':
        return <Fragment key={index}>{node.value}</Fragment>;
      case 'code':
        return (
          <code key={index} dir="ltr">
            {node.value}
          </code>
        );
      case 'strong':
        return <strong key={index}>{renderInlineNodes(node.children)}</strong>;
      case 'em':
        return <em key={index}>{renderInlineNodes(node.children)}</em>;
      case 'del':
        return <del key={index}>{renderInlineNodes(node.children)}</del>;
      case 'link': {
        const safeUrl = sanitizeUrl(node.url);
        if (!safeUrl) {
          return <Fragment key={index}>{renderInlineNodes(node.children)}</Fragment>;
        }
        const isExternal = /^https?:\/\//i.test(safeUrl);
        return (
          <a
            key={index}
            href={safeUrl}
            title={node.title}
            target={isExternal ? '_blank' : undefined}
            rel={isExternal ? 'noopener noreferrer' : undefined}
          >
            {renderInlineNodes(node.children)}
          </a>
        );
      }
      case 'image': {
        const safeUrl = sanitizeUrl(node.url);
        if (!safeUrl) {
          return <Fragment key={index}>{node.alt}</Fragment>;
        }
        return (
          <img
            key={index}
            src={safeUrl}
            alt={node.alt}
            title={node.title}
            loading="lazy"
            style={{ maxWidth: '100%', height: 'auto' }}
          />
        );
      }
    }
  });
}

function renderListItem(item: ListItem, index: number, headingIds: boolean): ReactNode {
  const checkbox =
    item.checked === undefined ? null : (
      <>
        <input type="checkbox" disabled checked={item.checked} />{' '}
      </>
    );

  const isTight =
    item.children.length === 1 && item.children[0].type === 'paragraph';
  const isParagraphPlusSublist =
    item.children.length >= 2 &&
    item.children[0].type === 'paragraph' &&
    item.children.slice(1).every((block) => block.type === 'list');

  let content: ReactNode;
  if (isTight && item.children[0].type === 'paragraph') {
    content = renderInlineNodes(item.children[0].children);
  } else if (isParagraphPlusSublist && item.children[0].type === 'paragraph') {
    content = (
      <>
        {renderInlineNodes(item.children[0].children)}
        {renderBlockNodes(item.children.slice(1), headingIds)}
      </>
    );
  } else {
    content = renderBlockNodes(item.children, headingIds);
  }

  return (
    <li
      key={index}
      style={item.checked === undefined ? undefined : { listStyle: 'none' }}
    >
      {checkbox}
      {content}
    </li>
  );
}

function renderHeading(
  level: 1 | 2 | 3 | 4 | 5 | 6,
  id: string | undefined,
  children: ReactNode,
  key: number,
): ReactNode {
  // Reserve <h1> for the page title; render preview headings as h2–h6 while exported HTML keeps h1–h6.
  switch (level) {
    case 1:
    case 2:
      return (
        <h2 key={key} id={id}>
          {children}
        </h2>
      );
    case 3:
      return (
        <h3 key={key} id={id}>
          {children}
        </h3>
      );
    case 4:
      return (
        <h4 key={key} id={id}>
          {children}
        </h4>
      );
    case 5:
      return (
        <h5 key={key} id={id}>
          {children}
        </h5>
      );
    case 6:
      return (
        <h6 key={key} id={id}>
          {children}
        </h6>
      );
  }
}

function renderBlockNodes(blocks: Block[], headingIds: boolean): ReactNode[] {
  return blocks.map((block, index) => {
    switch (block.type) {
      case 'heading':
        return renderHeading(
          block.level,
          headingIds && block.slug ? block.slug : undefined,
          renderInlineNodes(block.children),
          index,
        );
      case 'paragraph':
        return <p key={index}>{renderInlineNodes(block.children)}</p>;
      case 'code':
        return (
          <pre key={index} dir="ltr">
            <code className={block.lang ? `language-${block.lang}` : undefined}>
              {block.value}
            </code>
          </pre>
        );
      case 'blockquote':
        return (
          <blockquote key={index}>
            {renderBlockNodes(block.children, headingIds)}
          </blockquote>
        );
      case 'list': {
        const items = block.items.map((item, itemIdx) =>
          renderListItem(item, itemIdx, headingIds),
        );
        if (block.ordered) {
          return (
            <ol key={index} start={block.start !== 1 ? block.start : undefined}>
              {items}
            </ol>
          );
        }
        return <ul key={index}>{items}</ul>;
      }
      case 'table':
        return (
          <div key={index} className="table-scroll">
            <table>
              <thead>
                <tr>
                  {block.headers.map((cell, colIdx) => (
                    <th
                      key={colIdx}
                      style={
                        block.align[colIdx]
                          ? { textAlign: block.align[colIdx] ?? undefined }
                          : undefined
                      }
                    >
                      {renderInlineNodes(cell)}
                    </th>
                  ))}
                </tr>
              </thead>
              {block.rows.length > 0 && (
                <tbody>
                  {block.rows.map((row, rowIdx) => (
                    <tr key={rowIdx}>
                      {row.map((cell, colIdx) => (
                        <td
                          key={colIdx}
                          style={
                            block.align[colIdx]
                              ? { textAlign: block.align[colIdx] ?? undefined }
                              : undefined
                          }
                        >
                          {renderInlineNodes(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              )}
            </table>
          </div>
        );
      case 'hr':
        return <hr key={index} />;
    }
  });
}

export default function App({ lang, ui, common }: AppProps) {
  const [source, setSource] = useState(ui.sample);
  const [headingIds, setHeadingIds] = useState(true);
  const [fullDocument, setFullDocument] = useState(false);
  const [tab, setTab] = useState<'preview' | 'html'>('preview');

  const parsed = useMemo(() => {
    if (!source.trim()) {
      return { result: undefined, error: '' };
    }
    try {
      return {
        result: toHtml(source, { fullDocument, headingIds }),
        error: '',
      };
    } catch (err) {
      return {
        result: undefined,
        error: err instanceof Error ? err.message : 'limit',
      };
    }
  }, [source, fullDocument, headingIds]);

  const htmlBytes = useMemo(() => {
    if (!parsed.result) return 0;
    return new TextEncoder().encode(parsed.result.html).length;
  }, [parsed.result]);

  const htmlText = parsed.result?.html ?? '';

  return (
    <div className="split">
      <div className="stack">
        <div className="row">
          <h2>{ui.inputHeading}</h2>
          <button
            type="button"
            className="btn"
            onClick={() => setSource(source ? '' : ui.sample)}
          >
            {source ? ui.clear : ui.loadExample}
          </button>
        </div>
        <textarea
          aria-label={ui.inputLabel}
          spellCheck={false}
          rows={12}
          placeholder={ui.placeholder}
          value={source}
          onChange={(e) => setSource(e.target.value)}
        />
        <label className="check">
          <input
            type="checkbox"
            checked={headingIds}
            onChange={(e) => setHeadingIds(e.target.checked)}
          />
          {ui.headingIds}
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={fullDocument}
            onChange={(e) => setFullDocument(e.target.checked)}
          />
          {ui.fullDocument}
        </label>
      </div>

      <div className="panel stack">
        <div className="row">
          <h2>{ui.outputHeading}</h2>
          <div className="actions">
            <button
              type="button"
              className={tab === 'preview' ? 'btn primary' : 'btn'}
              aria-pressed={tab === 'preview'}
              onClick={() => setTab('preview')}
            >
              {ui.previewTab}
            </button>
            <button
              type="button"
              className={tab === 'html' ? 'btn primary' : 'btn'}
              aria-pressed={tab === 'html'}
              onClick={() => setTab('html')}
            >
              {ui.htmlTab}
            </button>
          </div>
        </div>

        <div aria-live="polite">
          {parsed.error ? (
            <p role="alert">{ui.errorLimit}</p>
          ) : parsed.result ? (
            <p className="meta">
              {formatNumber(lang, parsed.result.headings)} {ui.headings} ·{' '}
              {formatNumber(lang, parsed.result.words)} {ui.words} ·{' '}
              {formatNumber(lang, htmlBytes)} {ui.bytes}
            </p>
          ) : (
            <p className="meta">{ui.emptyPrompt}</p>
          )}
        </div>

        {parsed.result &&
          (tab === 'preview' ? (
            <div
              className="panel stack"
              style={{
                background: '#ffffff',
                color: '#111827',
                overflowWrap: 'anywhere',
              }}
            >
              {renderBlockNodes(parsed.result.blocks, headingIds)}
            </div>
          ) : (
            <pre dir="ltr">{htmlText}</pre>
          ))}

        <div className="actions">
          <Copy common={common} text={htmlText} />
          <Download
            common={common}
            text={htmlText}
            name="document.html"
            type="text/html"
          />
        </div>
      </div>
    </div>
  );
}
