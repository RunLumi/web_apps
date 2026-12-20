import { useMemo, useState } from 'react';
import {
  IconHash,
  IconInfoCircle,
  IconLink,
  IconAt,
  IconListDetails,
  IconRestore,
  IconScissors,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  analyzeSocialPost,
  DEFAULT_SAMPLE_POST,
  formatThreadAsText,
  INSTAGRAM_MAX_HASHTAGS,
  splitIntoThread,
  THREAD_PLATFORM_LIMITS,
  type PlatformId,
  type PlatformResult,
  type PlatformStatus,
  type ThreadPlatformId,
} from './limits';

type MainView = 'platforms' | 'thread';
type EntityTab = 'urls' | 'hashtags' | 'mentions';

const STATUS_STYLE: Record<PlatformStatus, { bg: string; color: string; bar: string }> = {
  fit: {
    bg: 'rgba(22, 163, 74, 0.14)',
    color: '#15803d',
    bar: '#16a34a',
  },
  near: {
    bg: 'rgba(217, 119, 6, 0.16)',
    color: '#b45309',
    bar: '#d97706',
  },
  over: {
    bg: 'rgba(220, 38, 38, 0.14)',
    color: '#b91c1c',
    bar: '#dc2626',
  },
};

function getPlatformName(ui: Record<string, string>, id: PlatformId): string {
  switch (id) {
    case 'x':
      return ui.platformX;
    case 'bluesky':
      return ui.platformBluesky;
    case 'threads':
      return ui.platformThreads;
    case 'mastodon':
      return ui.platformMastodon;
    case 'linkedin':
      return ui.platformLinkedin;
    case 'instagram':
      return ui.platformInstagram;
    case 'youtubeTitle':
      return ui.platformYoutubeTitle;
    case 'youtubeDescription':
      return ui.platformYoutubeDescription;
    case 'sms':
      return ui.platformSms;
  }
}

function getPlatformNote(ui: Record<string, string>, item: PlatformResult): string {
  switch (item.id) {
    case 'x':
      return ui.platformXNote;
    case 'bluesky':
      return ui.platformBlueskyNote;
    case 'threads':
      return ui.platformThreadsNote;
    case 'mastodon':
      return ui.platformMastodonNote;
    case 'linkedin':
      return ui.platformLinkedinNote;
    case 'instagram':
      return ui.platformInstagramNote;
    case 'youtubeTitle':
      return ui.platformYoutubeNote;
    case 'youtubeDescription':
      return ui.platformYoutubeDescriptionNote;
    case 'sms':
      return `${ui.smsEncodingLabel}: ${item.smsEncoding ?? 'GSM-7'} · ${item.smsPerSegment ?? 153} ${ui.smsSplitNote}`;
  }
}

function getStatusLabel(ui: Record<string, string>, status: PlatformStatus): string {
  switch (status) {
    case 'fit':
      return ui.statusFit;
    case 'near':
      return ui.statusNear;
    case 'over':
      return ui.statusOver;
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const [text, setText] = useState<string>(DEFAULT_SAMPLE_POST);
  const [showRules, setShowRules] = useState<boolean>(false);
  const [view, setView] = useState<MainView>('platforms');
  const [entityTab, setEntityTab] = useState<EntityTab>('urls');
  const [threadPlatform, setThreadPlatform] = useState<ThreadPlatformId>('x');
  const [includeNumbering, setIncludeNumbering] = useState<boolean>(true);

  const analysis = useMemo(() => analyzeSocialPost(text), [text]);
  const threadResult = useMemo(
    () => splitIntoThread(text, threadPlatform, includeNumbering),
    [text, threadPlatform, includeNumbering],
  );

  const threadExportText = useMemo(() => {
    if (!threadResult.ok || threadResult.parts.length === 0) return '';
    return formatThreadAsText(threadResult.parts);
  }, [threadResult]);

  const activeEntities = useMemo<string[]>(() => {
    if (!analysis.ok) return [];
    switch (entityTab) {
      case 'urls':
        return analysis.entities.urls;
      case 'hashtags':
        return analysis.entities.hashtags;
      case 'mentions':
        return analysis.entities.mentions;
    }
  }, [analysis, entityTab]);

  const activeEntitiesText = useMemo(() => activeEntities.join('\n'), [activeEntities]);

  const ruleEntries = useMemo(
    () => [
      { id: 'x', title: ui.ruleXTitle, body: ui.ruleXBody },
      { id: 'bluesky', title: ui.ruleBlueskyTitle, body: ui.ruleBlueskyBody },
      { id: 'threads', title: ui.ruleThreadsTitle, body: ui.ruleThreadsBody },
      { id: 'mastodon', title: ui.ruleMastodonTitle, body: ui.ruleMastodonBody },
      { id: 'linkedin', title: ui.ruleLinkedinTitle, body: ui.ruleLinkedinBody },
      { id: 'instagram', title: ui.ruleInstagramTitle, body: ui.ruleInstagramBody },
      { id: 'youtube', title: ui.ruleYoutubeTitle, body: ui.ruleYoutubeBody },
      { id: 'sms', title: ui.ruleSmsTitle, body: ui.ruleSmsBody },
    ],
    [ui],
  );

  return (
    <div className="stack" style={{ gap: '1.25rem' }}>
      <div className="split" style={{ alignItems: 'start' }}>
        <div className="stack" style={{ minWidth: 0 }}>
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2>{ui.composerHeading}</h2>
            {analysis.ok && analysis.stats.urlCharsSavedOnX > 0 && (
              <span className="meta" dir="ltr" style={{ fontWeight: 600 }}>
                {ui.xSavingsBadge} {formatNumber(lang, analysis.stats.urlCharsSavedOnX)} {ui.charsUnit}
              </span>
            )}
          </div>

          <textarea
            aria-label={ui.composerHeading}
            rows={8}
            placeholder={ui.placeholder}
            value={text}
            onChange={(e) => setText(e.target.value)}
            style={{ width: '100%', boxSizing: 'border-box', resize: 'vertical' }}
          />

          {!analysis.ok && (
            <p role="alert" className="meta" style={{ color: '#b91c1c', margin: 0, fontWeight: 600 }}>
              {ui.errTooLong}
            </p>
          )}

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button type="button" className="btn" onClick={() => setText(DEFAULT_SAMPLE_POST)}>
              <IconRestore size={16} aria-hidden />
              {ui.loadSample}
            </button>
            <button
              type="button"
              className="btn"
              disabled={!text}
              onClick={() => setText('')}
            >
              <IconTrash size={16} aria-hidden />
              {ui.clear}
            </button>
            <Copy common={common} text={text}>
              {ui.copyPost}
            </Copy>
            <Download common={common} text={text} name={ui.downloadPost} />
          </div>
        </div>

        <div className="panel stack" aria-live="polite" style={{ minWidth: 0 }}>
          <div className="pair">
            <div className="stat">
              <span>{ui.statWords}</span>
              <strong>{analysis.ok ? formatNumber(lang, analysis.stats.words) : '—'}</strong>
            </div>
            <div className="stat">
              <span>{ui.statRawChars}</span>
              <strong>{analysis.ok ? formatNumber(lang, analysis.stats.rawChars) : '—'}</strong>
            </div>
          </div>
          <div className="pair">
            <div className="stat">
              <span>{ui.statHashtags}</span>
              <strong>{analysis.ok ? formatNumber(lang, analysis.stats.hashtagCount) : '—'}</strong>
            </div>
            <div className="stat">
              <span>{ui.statUrls}</span>
              <strong>{analysis.ok ? formatNumber(lang, analysis.stats.urlCount) : '—'}</strong>
            </div>
          </div>

          {analysis.ok && (
            <div className="table-scroll">
              <table>
                <tbody>
                  <tr>
                    <td>{ui.platformX}</td>
                    <td dir="ltr">
                      <strong>
                        {formatNumber(lang, analysis.stats.xWeighted)} / {formatNumber(lang, 280)}
                      </strong>
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.platformBluesky}</td>
                    <td dir="ltr">
                      {formatNumber(lang, analysis.stats.graphemes)} {ui.graphemesUnit}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.smsEncodingLabel}</td>
                    <td dir="ltr">
                      {analysis.stats.smsEncoding} · {formatNumber(lang, analysis.stats.smsSegments)}{' '}
                      {analysis.stats.smsSegments === 1 ? ui.smsSegmentSingle : ui.smsSegmentPlural}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.tabMentions}</td>
                    <td>{formatNumber(lang, analysis.stats.mentionCount)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div
        className="row"
        style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}
      >
        <div role="group" aria-label={ui.viewGroupLabel} className="actions" style={{ flexWrap: 'wrap' }}>
          <button
            type="button"
            className={view === 'platforms' ? 'btn primary' : 'btn'}
            aria-pressed={view === 'platforms'}
            onClick={() => setView('platforms')}
          >
            <IconListDetails size={16} aria-hidden />
            {ui.viewPlatforms}
          </button>
          <button
            type="button"
            className={view === 'thread' ? 'btn primary' : 'btn'}
            aria-pressed={view === 'thread'}
            onClick={() => setView('thread')}
          >
            <IconScissors size={16} aria-hidden />
            {ui.viewThread}
          </button>
        </div>

        <label className="check" style={{ cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={showRules}
            onChange={(e) => setShowRules(e.target.checked)}
          />
          <IconInfoCircle size={16} aria-hidden />
          <span>{ui.showRules}</span>
        </label>
      </div>

      {showRules && (
        <div className="panel stack">
          <h2>{ui.rulesHeading}</h2>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: '0.9rem',
            }}
          >
            {ruleEntries.map((entry) => (
              <div
                key={entry.id}
                className="stack"
                style={{
                  gap: '0.3rem',
                  padding: '0.75rem',
                  borderRadius: '0.6rem',
                  border: '1px solid var(--border, rgba(148, 163, 184, 0.3))',
                }}
              >
                <strong style={{ fontSize: '0.92rem' }}>{entry.title}</strong>
                <p className="meta" style={{ margin: 0, lineHeight: 1.5 }}>
                  {entry.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {view === 'platforms' && analysis.ok && (
        <>
          <section className="stack">
            <h2>{ui.platformsHeading}</h2>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                gap: '0.9rem',
              }}
            >
              {analysis.platforms.map((item) => {
                const name = getPlatformName(ui, item.id);
                const note = getPlatformNote(ui, item);
                const style = STATUS_STYLE[item.status];
                const barPercent = Math.min(100, Math.max(0, item.ratio * 100));
                const unitLabel = item.id === 'sms' ? ui.unitsUnit : ui.charsUnit;
                const isOver = item.remaining < 0;

                return (
                  <article
                    key={item.id}
                    className="panel stack"
                    style={{ gap: '0.55rem', minWidth: 0, margin: 0 }}
                  >
                    <div
                      className="row"
                      style={{
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '0.4rem',
                      }}
                    >
                      <strong style={{ fontSize: '0.98rem' }}>{name}</strong>
                      <span
                        style={{
                          padding: '0.15rem 0.55rem',
                          borderRadius: '999px',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          backgroundColor: style.bg,
                          color: style.color,
                        }}
                      >
                        {getStatusLabel(ui, item.status)}
                      </span>
                    </div>

                    <div
                      className="row"
                      style={{
                        justifyContent: 'space-between',
                        alignItems: 'baseline',
                        flexWrap: 'wrap',
                        gap: '0.35rem',
                      }}
                    >
                      <span dir="ltr" style={{ fontSize: '0.92rem', fontWeight: 600 }}>
                        {formatNumber(lang, item.used)} / {formatNumber(lang, item.limit)}{' '}
                        <span className="meta" style={{ fontWeight: 400 }}>
                          ({formatPercent(lang, item.ratio)})
                        </span>
                      </span>
                      <span
                        className="meta"
                        dir="ltr"
                        style={isOver ? { color: '#b91c1c', fontWeight: 600 } : undefined}
                      >
                        {isOver
                          ? `${formatNumber(lang, Math.abs(item.remaining))} ${ui.overSuffix}`
                          : `${formatNumber(lang, item.remaining)} ${ui.remainingSuffix}`}
                      </span>
                    </div>

                    <div
                      role="progressbar"
                      aria-label={name}
                      aria-valuemin={0}
                      aria-valuemax={item.limit}
                      aria-valuenow={item.used}
                      style={{
                        width: '100%',
                        height: '0.5rem',
                        borderRadius: '999px',
                        backgroundColor: 'var(--border, rgba(148, 163, 184, 0.25))',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${barPercent}%`,
                          height: '100%',
                          backgroundColor: style.bar,
                          borderRadius: '999px',
                          transition: 'width 140ms ease, background-color 140ms ease',
                        }}
                      />
                    </div>

                    <p className="meta" style={{ margin: 0, fontSize: '0.8rem', lineHeight: 1.4 }}>
                      {note}
                    </p>

                    {item.id === 'x' && analysis.stats.urlCharsSavedOnX > 0 && (
                      <p className="meta" dir="ltr" style={{ margin: 0, fontSize: '0.78rem', fontWeight: 600 }}>
                        {ui.xSavingsBadge}: {formatNumber(lang, analysis.stats.urlCharsSavedOnX)}{' '}
                        {ui.charsUnit}
                      </p>
                    )}

                    {item.id === 'linkedin' && item.truncated && (
                      <p className="meta" style={{ margin: 0, fontSize: '0.78rem', color: '#b45309', fontWeight: 600 }}>
                        {ui.truncateWarningLinkedin} +{formatNumber(lang, item.truncateOver ?? 0)}{' '}
                        {unitLabel}
                      </p>
                    )}

                    {item.id === 'instagram' && item.truncated && (
                      <p className="meta" style={{ margin: 0, fontSize: '0.78rem', color: '#b45309', fontWeight: 600 }}>
                        {ui.truncateWarningInstagram} +{formatNumber(lang, item.truncateOver ?? 0)}{' '}
                        {unitLabel}
                      </p>
                    )}

                    {item.id === 'instagram' && (
                      <p
                        className="meta"
                        style={{
                          margin: 0,
                          fontSize: '0.78rem',
                          color: item.hashtagOverLimit ? '#b91c1c' : undefined,
                          fontWeight: item.hashtagOverLimit ? 600 : 400,
                        }}
                      >
                        {item.hashtagOverLimit
                          ? `${ui.hashtagWarningInstagram} ${formatNumber(lang, analysis.stats.hashtagCount - INSTAGRAM_MAX_HASHTAGS)}`
                          : `${formatNumber(lang, analysis.stats.hashtagCount)} / ${formatNumber(lang, INSTAGRAM_MAX_HASHTAGS)} ${ui.hashtagCountNote}`}
                      </p>
                    )}

                    {item.id === 'sms' && (
                      <p className="meta" style={{ margin: 0, fontSize: '0.78rem', fontWeight: 600 }}>
                        {formatNumber(lang, item.smsSegments ?? 0)}{' '}
                        {item.smsSegments === 1 ? ui.smsSegmentSingle : ui.smsSegmentPlural} ·{' '}
                        {item.smsEncoding ?? 'GSM-7'}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          </section>

          <section className="panel stack" style={{ minWidth: 0 }}>
            <div
              className="row"
              style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}
            >
              <h2>{ui.entitiesHeading}</h2>
              <Copy common={common} text={activeEntitiesText}>
                {ui.copyList}
              </Copy>
            </div>

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className={entityTab === 'urls' ? 'btn primary' : 'btn'}
                aria-pressed={entityTab === 'urls'}
                onClick={() => setEntityTab('urls')}
              >
                <IconLink size={15} aria-hidden />
                {ui.tabUrls} ({formatNumber(lang, analysis.stats.urlCount)})
              </button>
              <button
                type="button"
                className={entityTab === 'hashtags' ? 'btn primary' : 'btn'}
                aria-pressed={entityTab === 'hashtags'}
                onClick={() => setEntityTab('hashtags')}
              >
                <IconHash size={15} aria-hidden />
                {ui.tabHashtags} ({formatNumber(lang, analysis.stats.hashtagCount)})
              </button>
              <button
                type="button"
                className={entityTab === 'mentions' ? 'btn primary' : 'btn'}
                aria-pressed={entityTab === 'mentions'}
                onClick={() => setEntityTab('mentions')}
              >
                <IconAt size={15} aria-hidden />
                {ui.tabMentions} ({formatNumber(lang, analysis.stats.mentionCount)})
              </button>
            </div>

            {activeEntities.length === 0 ? (
              <p className="meta" style={{ margin: 0 }}>
                {ui.noEntities}
              </p>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                {activeEntities.map((entry, idx) => (
                  <code
                    key={`${entry}-${idx}`}
                    className="output"
                    dir="ltr"
                    style={{
                      padding: '0.25rem 0.5rem',
                      fontSize: '0.84rem',
                      maxWidth: '100%',
                      overflowWrap: 'anywhere',
                      wordBreak: 'break-word',
                    }}
                  >
                    {entry}
                  </code>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {view === 'thread' && (
        <section className="panel stack" style={{ minWidth: 0 }}>
          <div className="stack" style={{ gap: '0.3rem' }}>
            <h2>{ui.threadHeading}</h2>
            <p className="meta" style={{ margin: 0 }}>
              {ui.threadSubtitle}
            </p>
          </div>

          <div
            className="row"
            style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}
          >
            <div role="group" aria-label={ui.threadPlatformLabel} className="actions" style={{ flexWrap: 'wrap' }}>
              {(['x', 'bluesky', 'threads'] as const).map((pid) => (
                <button
                  key={pid}
                  type="button"
                  className={threadPlatform === pid ? 'btn primary' : 'btn'}
                  aria-pressed={threadPlatform === pid}
                  onClick={() => setThreadPlatform(pid)}
                >
                  {getPlatformName(ui, pid)} ({formatNumber(lang, THREAD_PLATFORM_LIMITS[pid])})
                </button>
              ))}
            </div>

            <label className="check" style={{ cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={includeNumbering}
                onChange={(e) => setIncludeNumbering(e.target.checked)}
              />
              <span>{ui.threadNumberingToggle}</span>
            </label>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <Copy common={common} text={threadExportText}>
              {ui.copyThread}
            </Copy>
            <Download common={common} text={threadExportText} name={ui.downloadThread} />
          </div>

          {!threadResult.ok ? (
            <p role="alert" className="meta" style={{ color: '#b91c1c', margin: 0, fontWeight: 600 }}>
              {ui.errTooLong}
            </p>
          ) : threadResult.parts.length === 0 ? (
            <p className="meta" style={{ margin: 0 }}>
              {ui.threadEmpty}
            </p>
          ) : (
            <div className="stack" style={{ gap: '0.75rem' }}>
              <p className="meta" style={{ margin: 0 }}>
                {threadResult.parts.length === 1
                  ? ui.threadSingleNote
                  : `${formatNumber(lang, threadResult.parts.length)} ${ui.threadPartsLabel}`}
              </p>

              {threadResult.parts.map((part) => {
                const style = STATUS_STYLE[part.status];
                const barPercent = Math.min(100, Math.max(0, (part.used / part.limit) * 100));
                return (
                  <div
                    key={part.index}
                    className="stack"
                    style={{
                      gap: '0.5rem',
                      padding: '0.85rem',
                      borderRadius: '0.6rem',
                      border: '1px solid var(--border, rgba(148, 163, 184, 0.35))',
                      minWidth: 0,
                    }}
                  >
                    <div
                      className="row"
                      style={{
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '0.5rem',
                      }}
                    >
                      <strong>
                        {ui.partLabel} {formatNumber(lang, part.index)} / {formatNumber(lang, part.total)}
                      </strong>
                      <div className="actions" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
                        <span className="meta" dir="ltr">
                          {formatNumber(lang, part.used)} / {formatNumber(lang, part.limit)} (
                          {formatPercent(lang, part.used / part.limit)})
                        </span>
                        <Copy common={common} text={part.text}>
                          {ui.copyPart}
                        </Copy>
                      </div>
                    </div>

                    <div
                      role="progressbar"
                      aria-label={`${ui.partLabel} ${part.index}/${part.total}`}
                      aria-valuemin={0}
                      aria-valuemax={part.limit}
                      aria-valuenow={part.used}
                      style={{
                        width: '100%',
                        height: '0.4rem',
                        borderRadius: '999px',
                        backgroundColor: 'var(--border, rgba(148, 163, 184, 0.25))',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${barPercent}%`,
                          height: '100%',
                          backgroundColor: style.bar,
                          borderRadius: '999px',
                        }}
                      />
                    </div>

                    <pre
                      className="output"
                      style={{
                        margin: 0,
                        whiteSpace: 'pre-wrap',
                        overflowWrap: 'anywhere',
                        wordBreak: 'break-word',
                        fontFamily: 'inherit',
                        fontSize: '0.94rem',
                        lineHeight: 1.5,
                      }}
                    >
                      {part.text}
                    </pre>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
