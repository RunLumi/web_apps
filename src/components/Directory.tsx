import { useEffect, useRef, useState } from 'react';
import {
  IconApps,
  IconArrowLeft,
  IconArrowRight,
  IconArrowsExchange,
  IconBookmark,
  IconBriefcase,
  IconCalculator,
  IconChevronDown,
  IconCode,
  IconCoffee,
  IconFileText,
  IconFileTypePdf,
  IconFolder,
  IconLayoutGrid,
  IconList,
  IconMovie,
  IconPalette,
  IconPhoto,
  IconSearch,
  IconShieldLock,
  IconX,
} from '@tabler/icons-react';
import type { ControlsUi, DirectoryUi } from '../lib/i18n/ui';
import {
  base,
  browse,
  catalogJsonPath,
  pageSize,
  searchCards,
  url,
  type Card,
  type CategoryId,
  type LocaleId,
} from '../lib/model';
import { useSaved } from '../lib/preferences';
import { Bookmark, SaveError } from './Save';

type Props = {
  lang: LocaleId;
  items: Card[];
  page: number;
  pages: number;
  category?: CategoryId;
  categories: CategoryId[];
  count: number;
  ui: DirectoryUi;
  common: ControlsUi;
  categoryLabels: Record<CategoryId, string>;
};

const icons: Record<CategoryId, typeof IconApps> = {
  pdf: IconFileTypePdf,
  images: IconPhoto,
  'audio-video': IconMovie,
  files: IconFolder,
  text: IconFileText,
  developer: IconCode,
  design: IconPalette,
  calculators: IconCalculator,
  converters: IconArrowsExchange,
  productivity: IconBriefcase,
  security: IconShieldLock,
  everyday: IconCoffee,
};

const layoutKey = 'lumi.webapps.list';

export default function Directory({
  lang,
  items,
  category,
  page,
  pages,
  categories,
  count,
  ui,
  common,
  categoryLabels,
}: Props) {
  const [query, setQuery] = useState('');
  const [onlySaved, setOnlySaved] = useState(false);
  const [list, setList] = useState(false);
  const [limit, setLimit] = useState(pageSize);
  const search = useRef<HTMLInputElement>(null);
  const { saved, toggle, failed } = useSaved();
  const [index, setIndex] = useState<Card[] | null>(items.length === count ? items : null);
  const [error, setError] = useState(false);
  const filtering = !!query.trim() || onlySaved;

  useEffect(() => {
    const sync = () => {
      setOnlySaved(location.hash === '#saved');
      setQuery('');
      setLimit(pageSize);
    };
    sync();
    try {
      setList(localStorage.getItem(layoutKey) === '1');
    } catch {
      /* optional */
    }
    function shortcut(e: KeyboardEvent) {
      if (
        e.key === '/' &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        document.activeElement !== search.current &&
        !document.querySelector('dialog[open]')
      ) {
        e.preventDefault();
        search.current?.focus();
      }
    }
    const savedLink = document.querySelector('[data-saved]');
    function showSaved() {
      setQuery('');
      setOnlySaved(true);
      setLimit(pageSize);
    }
    savedLink?.addEventListener('click', showSaved);
    window.addEventListener('hashchange', sync);
    window.addEventListener('keydown', shortcut);
    return () => {
      savedLink?.removeEventListener('click', showSaved);
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('keydown', shortcut);
    };
  }, []);

  useEffect(() => {
    if (!filtering || index || error) return;
    const controller = new AbortController();
    fetch(catalogJsonPath(lang), { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then(setIndex)
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [filtering, index, error, lang]);

  const results = filtering
    ? searchCards(
        onlySaved ? (index ?? []).filter((t) => saved.has(t.slug)) : (index ?? []),
        query,
        lang,
        categoryLabels,
      )
    : items;

  function view(next: boolean) {
    setList(next);
    try {
      if (next) localStorage.setItem(layoutKey, '1');
      else localStorage.removeItem(layoutKey);
    } catch {
      /* optional */
    }
  }

  return (
    <>
      <div className="search" role="search">
        <IconSearch size={23} aria-hidden />
        <input
          type="search"
          value={query}
          ref={search}
          autoComplete="off"
          maxLength={160}
          spellCheck={false}
          placeholder={ui.searchPlaceholder}
          aria-label={ui.searchLabel}
          onChange={(e) => {
            setQuery(e.target.value);
            setLimit(pageSize);
          }}
        />
        {query ? (
          <button
            className="icon-btn"
            aria-label={ui.clearSearch}
            onClick={() => {
              setQuery('');
              search.current?.focus();
            }}
          >
            <IconX size={20} />
          </button>
        ) : (
          <kbd>/</kbd>
        )}
      </div>
      <div className="toolbar">
        <details className="mobile-categories">
          <summary>
            <IconApps size={18} aria-hidden />
            {category && !filtering ? categoryLabels[category] : ui.allAppsShort}
            <IconChevronDown size={18} aria-hidden />
          </summary>
          <nav aria-label={ui.categoriesAria}>
            {[undefined, ...categories].map((c) => (
              <a
                key={c || 'all'}
                href={url(lang, browse(c))}
                aria-current={!filtering && category === c ? 'page' : undefined}
              >
                {c ? categoryLabels[c] : ui.allAppsShort}
              </a>
            ))}
          </nav>
        </details>
        <nav className="categories" aria-label={ui.categoriesAria}>
          {[undefined, ...categories].map((c) => {
            const Icon = c ? icons[c] : IconApps;
            return (
              <a
                key={c || 'all'}
                href={url(lang, browse(c))}
                aria-current={!filtering && category === c ? 'page' : undefined}
              >
                <Icon size={18} aria-hidden />
                {c ? categoryLabels[c] : ui.allAppsShort}
              </a>
            );
          })}
        </nav>
        <div className="switch">
          <button aria-label={ui.gridView} aria-pressed={!list} onClick={() => view(false)}>
            <IconLayoutGrid size={20} />
          </button>
          <button aria-label={ui.listView} aria-pressed={list} onClick={() => view(true)}>
            <IconList size={21} />
          </button>
        </div>
      </div>
      {failed && <SaveError common={common} />}
      {filtering && (
        <div className="row result-head" role="status">
          <span className="actions">
            {onlySaved && <IconBookmark size={18} />}
            {onlySaved ? ui.savedApps : ui.searchResults}
            {index ? ' (' + results.length + ')' : '…'}
          </span>
          <a href={url(lang)}>{ui.showAll}</a>
        </div>
      )}
      {error && filtering && (
        <div className="empty" role="alert">
          {ui.indexError}{' '}
          <button className="btn" onClick={() => setError(false)}>
            {ui.retry}
          </button>
        </div>
      )}
      {index && !results.length && (
        <div className="empty">
          <h2>{onlySaved && !saved.size ? ui.noSavedTitle : ui.noResultsTitle}</h2>
          <p>{onlySaved && !saved.size ? ui.noSavedBody : ui.noResultsBody}</p>
        </div>
      )}
      <ul className={list ? 'cards list' : 'cards'} aria-label={ui.appsAria}>
        {results.slice(0, limit).map((t) => (
          <li key={t.slug} className="card">
            <a href={url(lang, t.slug)}>
              <span className="glyph">
                <img width="30" height="30" src={base + '/icons/' + t.icon + '.svg'} alt="" />
              </span>
              <div>
                <h2>{t.name}</h2>
                <p>{t.summary}</p>
              </div>
              <span className="card-foot">
                <span>{categoryLabels[t.category]}</span>
                <IconArrowRight size={20} className="rtl-flip" aria-hidden />
              </span>
            </a>
            <Bookmark
              common={common}
              name={t.name}
              active={saved.has(t.slug)}
              onClick={() => toggle(t.slug)}
            />
          </li>
        ))}
      </ul>
      {filtering && limit < results.length && (
        <button className="btn more" onClick={() => setLimit(limit + pageSize)}>
          {ui.showMore}
        </button>
      )}
      {!filtering && pages > 1 && (
        <nav className="pager">
          {page > 1 && (
            <a className="btn" href={url(lang, browse(category, page - 1))} rel="prev">
              <IconArrowLeft size={18} className="rtl-flip" />
              {ui.prev}
            </a>
          )}
          <span>
            {page} / {pages}
          </span>
          {page < pages && (
            <a className="btn" href={url(lang, browse(category, page + 1))} rel="next">
              {ui.next}
              <IconArrowRight size={18} className="rtl-flip" />
            </a>
          )}
        </nav>
      )}
    </>
  );
}
