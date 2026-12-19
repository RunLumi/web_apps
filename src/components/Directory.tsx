import { useEffect, useRef, useState } from 'react';
import {
  IconArrowRight,
  IconArrowLeft,
  IconLayoutGrid,
  IconList,
  IconSearch,
  IconX,
  IconBookmark,
  IconApps,
  IconPhoto,
  IconCoffee,
  IconCode,
  IconBriefcase,
  IconChevronDown,
} from '@tabler/icons-react';
import {
  base,
  browse,
  groups,
  local,
  searchCards,
  pageSize,
  url,
  type Card,
  type Group,
  type Lang,
} from '../lib/model';
import { useSaved } from '../lib/preferences';
import { Bookmark, SaveError } from './Save';

type Props = {
  lang: Lang;
  items: Card[];
  page: number;
  pages: number;
  group?: Group;
  categories: Group[];
  count: number;
};
const icons = { files: IconPhoto, daily: IconCoffee, build: IconCode, work: IconBriefcase };
const layoutKey = 'lumi.webapps.list';
export default function Directory({ lang, items, group, page, pages, categories, count }: Props) {
  const tr = local(lang);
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
    fetch(`${base}/catalog-${lang}.json`, { signal: controller.signal })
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
  const all = tr('All apps', 'Tất cả');
  const searchLabel = tr('Search all apps', 'Tìm trong tất cả tiện ích');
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
          placeholder={tr('Search apps or tasks…', 'Tìm tiện ích hoặc công việc…')}
          aria-label={searchLabel}
          onChange={(e) => {
            setQuery(e.target.value);
            setLimit(pageSize);
          }}
        />
        {query ? (
          <button
            className="icon-btn"
            aria-label={tr('Clear search', 'Xóa tìm kiếm')}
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
            {group && !filtering ? groups[group][lang] : all}
            <IconChevronDown size={18} aria-hidden />
          </summary>
          <nav aria-label={tr('Categories', 'Danh mục')}>
            {[undefined, ...categories].map((g) => (
              <a
                key={g || 'all'}
                href={url(lang, browse(g))}
                aria-current={!filtering && group === g ? 'page' : undefined}
              >
                {g ? groups[g][lang] : all}
              </a>
            ))}
          </nav>
        </details>
        <nav className="categories" aria-label={tr('Categories', 'Danh mục')}>
          {[undefined, ...categories].map((g) => {
            const Icon = g ? icons[g] : IconApps;
            return (
              <a
                key={g || 'all'}
                href={url(lang, browse(g))}
                aria-current={!filtering && group === g ? 'page' : undefined}
              >
                <Icon size={18} aria-hidden />
                {g ? groups[g][lang] : all}
              </a>
            );
          })}
        </nav>
        <div className="switch">
          <button
            aria-label={tr('Grid view', 'Dạng lưới')}
            aria-pressed={!list}
            onClick={() => view(false)}
          >
            <IconLayoutGrid size={20} />
          </button>
          <button
            aria-label={tr('List view', 'Dạng danh sách')}
            aria-pressed={list}
            onClick={() => view(true)}
          >
            <IconList size={21} />
          </button>
        </div>
      </div>
      {failed && <SaveError lang={lang} />}
      {filtering && (
        <div className="row result-head" role="status">
          <span className="actions">
            {onlySaved && <IconBookmark size={18} />}
            {onlySaved ? tr('Saved apps', 'Đã lưu') : tr('Search results', 'Kết quả tìm kiếm')}
            {index ? ' (' + results.length + ')' : '…'}
          </span>
          <a href={url(lang)}>{tr('Show all', 'Xem tất cả')}</a>
        </div>
      )}
      {error && filtering && (
        <div className="empty" role="alert">
          {tr('Cannot load the search index.', 'Không thể tải danh mục.')}{' '}
          <button className="btn" onClick={() => setError(false)}>
            {tr('Retry', 'Thử lại')}
          </button>
        </div>
      )}
      {index && !results.length && (
        <div className="empty">
          <h2>
            {onlySaved && !saved.size
              ? tr('No saved apps yet', 'Chưa có tiện ích nào được lưu')
              : tr('No matching apps', 'Không có kết quả phù hợp')}
          </h2>
          <p>
            {onlySaved && !saved.size
              ? tr(
                  'Select a bookmark to keep an app on this browser.',
                  'Chọn biểu tượng đánh dấu để lưu tiện ích trong trình duyệt này.',
                )
              : tr(
                  'Try a shorter phrase or a file type.',
                  'Thử tìm bằng cụm từ ngắn hơn hoặc loại tệp.',
                )}
          </p>
        </div>
      )}
      <ul className={list ? 'cards list' : 'cards'} aria-label={tr('Apps', 'Tiện ích')}>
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
                <span>{groups[t.group][lang]}</span>
                <IconArrowRight size={20} aria-hidden />
              </span>
            </a>
            <Bookmark
              lang={lang}
              name={t.name}
              active={saved.has(t.slug)}
              onClick={() => toggle(t.slug)}
            />
          </li>
        ))}
      </ul>
      {filtering && limit < results.length && (
        <button className="btn more" onClick={() => setLimit(limit + pageSize)}>
          {tr('Show more', 'Xem thêm')}
        </button>
      )}
      {!filtering && pages > 1 && (
        <nav className="pager">
          {page > 1 && (
            <a className="btn" href={url(lang, browse(group, page - 1))} rel="prev">
              <IconArrowLeft size={18} />
              {tr('Back', 'Trước')}
            </a>
          )}
          <span>
            {page} / {pages}
          </span>
          {page < pages && (
            <a className="btn" href={url(lang, browse(group, page + 1))} rel="next">
              {tr('Next', 'Sau')}
              <IconArrowRight size={18} />
            </a>
          )}
        </nav>
      )}
    </>
  );
}
