import { useMemo, useState } from 'react';
import {
  IconArrowsShuffle,
  IconBookmark,
  IconCheck,
  IconDice5,
  IconEdit,
  IconLock,
  IconLockOpen,
  IconSparkles,
  IconStar,
  IconStarFilled,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  addToShortlist,
  DEFAULT_PHRASE,
  DEFAULT_SEED,
  DEFAULT_TARGET_WORD,
  DEFAULT_THEME,
  formatShortlistCsv,
  formatShortlistTxt,
  generateAcronymCandidates,
  generateBackronym,
  MAX_CUSTOM_WORD_LENGTH,
  MAX_PHRASE_LENGTH,
  MAX_SHORTLIST_SIZE,
  MAX_TARGET_LENGTH,
  MIN_TARGET_LENGTH,
  removeFromShortlist,
  STARTER_PRESETS,
  THEME_IDS,
  tokenizePhrase,
  type AcronymCandidate,
  type AcronymErrorCode,
  type AcronymStyle,
  type ScoreBreakdown,
  type ShortlistItem,
  type SlotOverride,
  type StarterPreset,
  type ThemeId,
} from './acronym';

type ToolMode = 'acronym' | 'backronym';

const THEME_LABEL_KEYS: Record<ThemeId, string> = {
  tech: 'themeTech',
  business: 'themeBusiness',
  creative: 'themeCreative',
  education: 'themeEducation',
  health: 'themeHealth',
};

const STYLE_LABEL_KEYS: Record<AcronymStyle, string> = {
  initials: 'styleInitials',
  skipStopwords: 'styleSkipStopwords',
  vowelAssist: 'styleVowelAssist',
  syllabic: 'styleSyllabic',
  custom: 'styleCustom',
};

const PRESET_LABEL_KEYS: Record<StarterPreset['id'], string> = {
  smart: 'presetSmart',
  flu: 'presetFlu',
  lumi: 'presetLumi',
  ship: 'presetShip',
  focus: 'presetFocus',
};

const ERROR_LABEL_KEYS: Record<AcronymErrorCode, string> = {
  PHRASE_EMPTY: 'errorPhraseEmpty',
  PHRASE_TOO_LONG: 'errorPhraseTooLong',
  TOO_MANY_WORDS: 'errorTooManyWords',
  WORD_EMPTY: 'errorWordEmpty',
  WORD_TOO_SHORT: 'errorWordTooShort',
  WORD_TOO_LONG: 'errorWordTooLong',
  WORD_INVALID_CHARS: 'errorWordInvalidChars',
  CUSTOM_WORD_TOO_LONG: 'errorCustomWordTooLong',
  SHORTLIST_FULL: 'errorShortlistFull',
};

function interpolate(template: string, values: Record<string, string>): string {
  let out = template;
  for (const [key, value] of Object.entries(values)) {
    out = out.replaceAll(`{${key}}`, value);
  }
  return out;
}

function scoreColor(score: number): string {
  if (score >= 85) return '#0f766e';
  if (score >= 70) return '#2563eb';
  if (score >= 55) return '#d97706';
  return '#dc2626';
}

function formatScoreText(lang: AppProps['lang'], score: number): string {
  return `${formatNumber(lang, score)}/100`;
}

function AcronymScoreSvg({
  lang,
  candidates,
  selectedId,
  ariaLabel,
  cadenceLabel,
  styleLabels,
}: {
  lang: AppProps['lang'];
  candidates: readonly AcronymCandidate[];
  selectedId: string | null;
  ariaLabel: string;
  cadenceLabel: string;
  styleLabels: Record<AcronymStyle, string>;
}) {
  const rowHeight = 32;
  const topPad = 14;
  const cadenceHeight = 58;
  const width = 460;
  const height = Math.max(120, topPad + candidates.length * rowHeight + cadenceHeight);
  const labelW = 140;
  const barMaxW = 240;
  const active = candidates.find((c) => c.id === selectedId) ?? candidates[0] ?? null;

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: '100%', height: 'auto', display: 'block', maxWidth: '100%' }}
    >
      {candidates.map((cand, idx) => {
        const y = topPad + idx * rowHeight;
        const isSelected = active !== null && cand.id === active.id;
        const barW = Math.max(6, (cand.scores.overall / 100) * barMaxW);
        const fill = scoreColor(cand.scores.overall);
        return (
          <g key={cand.id}>
            {isSelected && (
              <rect
                x={2}
                y={y - 2}
                width={width - 4}
                height={rowHeight - 4}
                rx={6}
                fill="currentColor"
                fillOpacity={0.07}
              />
            )}
            <text
              x={10}
              y={y + 16}
              fontSize={12}
              fontWeight={isSelected ? 700 : 500}
              fill="currentColor"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {cand.code.slice(0, 8)}
            </text>
            <text
              x={10}
              y={y + 26}
              fontSize={9}
              fill="currentColor"
              fillOpacity={0.62}
            >
              {styleLabels[cand.style].slice(0, 18)}
            </text>
            <rect
              x={labelW}
              y={y + 7}
              width={barMaxW}
              height={14}
              rx={7}
              fill="currentColor"
              fillOpacity={0.12}
            />
            <rect
              x={labelW}
              y={y + 7}
              width={barW}
              height={14}
              rx={7}
              fill={fill}
              fillOpacity={isSelected ? 1 : 0.72}
            />
            <text
              x={labelW + barMaxW + 10}
              y={y + 18}
              fontSize={12}
              fontWeight={700}
              fill="currentColor"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {formatNumber(lang, cand.scores.overall)} ({cand.scores.grade})
            </text>
          </g>
        );
      })}

      {active && (
        <g transform={`translate(10, ${topPad + candidates.length * rowHeight + 12})`}>
          <text x={0} y={10} fontSize={10} fill="currentColor" fillOpacity={0.7}>
            {cadenceLabel} ({active.code})
          </text>
          {active.scores.cvPattern.split('').map((token, i) => {
            const isVowel = token === 'V';
            const cx = i * 32;
            const letter = active.letters[i] ?? '';
            return (
              <g key={`${active.id}-${i}`} transform={`translate(${cx}, 18)`}>
                <rect
                  x={0}
                  y={0}
                  width={26}
                  height={24}
                  rx={5}
                  fill={isVowel ? '#0f766e' : '#334155'}
                  fillOpacity={isVowel ? 0.9 : 0.85}
                />
                <text
                  x={13}
                  y={16}
                  textAnchor="middle"
                  fontSize={11}
                  fontWeight={700}
                  fill="#ffffff"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {letter}
                </text>
              </g>
            );
          })}
        </g>
      )}
    </svg>
  );
}

function BackronymScoreSvg({
  lang,
  word,
  scores,
  ariaLabel,
  cadenceLabel,
  dimensionLabels,
}: {
  lang: AppProps['lang'];
  word: string;
  scores: ScoreBreakdown;
  ariaLabel: string;
  cadenceLabel: string;
  dimensionLabels: {
    pronounceability: string;
    lengthScore: string;
    vowelBalance: string;
    cleanliness: string;
  };
}) {
  const rows: { key: string; label: string; value: number }[] = [
    { key: 'pron', label: dimensionLabels.pronounceability, value: scores.pronounceability },
    { key: 'len', label: dimensionLabels.lengthScore, value: scores.lengthScore },
    { key: 'vow', label: dimensionLabels.vowelBalance, value: scores.vowelBalance },
    { key: 'cln', label: dimensionLabels.cleanliness, value: scores.cleanliness },
  ];

  const width = 460;
  const labelW = 148;
  const barMaxW = 240;
  const rowH = 30;
  const cadenceY = 14 + rows.length * rowH + 14;
  const height = cadenceY + 48;

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: '100%', height: 'auto', display: 'block', maxWidth: '100%' }}
    >
      {rows.map((row, idx) => {
        const y = 14 + idx * rowH;
        const barW = Math.max(6, (row.value / 100) * barMaxW);
        return (
          <g key={row.key}>
            <text x={10} y={y + 16} fontSize={12} fontWeight={500} fill="currentColor">
              {row.label}
            </text>
            <rect
              x={labelW}
              y={y + 5}
              width={barMaxW}
              height={14}
              rx={7}
              fill="currentColor"
              fillOpacity={0.12}
            />
            <rect
              x={labelW}
              y={y + 5}
              width={barW}
              height={14}
              rx={7}
              fill={scoreColor(row.value)}
            />
            <text
              x={labelW + barMaxW + 10}
              y={y + 16}
              fontSize={12}
              fontWeight={700}
              fill="currentColor"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {formatNumber(lang, row.value)}
            </text>
          </g>
        );
      })}

      <g transform={`translate(10, ${cadenceY})`}>
        <text x={0} y={10} fontSize={10} fill="currentColor" fillOpacity={0.7}>
          {cadenceLabel} ({scores.cvPattern})
        </text>
        {word.split('').map((ch, idx) => {
          const isVowel = scores.cvPattern[idx] === 'V';
          return (
            <g key={`${word}-${idx}`} transform={`translate(${idx * 34}, 18)`}>
              <rect
                x={0}
                y={0}
                width={28}
                height={24}
                rx={5}
                fill={isVowel ? '#0f766e' : '#334155'}
              />
              <text
                x={14}
                y={16}
                textAnchor="middle"
                fontSize={11}
                fontWeight={700}
                fill="#ffffff"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {ch}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const isRtl = getLocale(lang).dir === 'rtl';

  const [mode, setMode] = useState<ToolMode>('acronym');
  const [phrase, setPhrase] = useState<string>(DEFAULT_PHRASE);
  const [customToggles, setCustomToggles] = useState<boolean[]>(() =>
    tokenizePhrase(DEFAULT_PHRASE).map(() => true),
  );
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(null);

  const [targetWord, setTargetWord] = useState<string>(DEFAULT_TARGET_WORD);
  const [theme, setTheme] = useState<ThemeId>(DEFAULT_THEME);
  const [seed, setSeed] = useState<number>(DEFAULT_SEED);
  const [slotOverrides, setSlotOverrides] = useState<Record<number, SlotOverride>>({});
  const [activeSlotIndex, setActiveSlotIndex] = useState<number | null>(null);
  const [customSlotDraft, setCustomSlotDraft] = useState<Record<number, string>>({});

  const [shortlist, setShortlist] = useState<ShortlistItem[]>([]);
  const [shortlistError, setShortlistError] = useState<string | null>(null);

  const handlePhraseChange = (next: string) => {
    setPhrase(next);
    const tokens = tokenizePhrase(next);
    setCustomToggles(tokens.map(() => true));
    setSelectedCandidateId(null);
  };

  const handleToggleWord = (index: number) => {
    setCustomToggles((prev) => {
      const next = [...prev];
      if (index >= 0 && index < next.length) {
        next[index] = !next[index];
      }
      return next;
    });
  };

  const handleTargetWordChange = (next: string) => {
    setTargetWord(next);
    setSlotOverrides({});
    setCustomSlotDraft({});
    setActiveSlotIndex(null);
  };

  const handleThemeChange = (nextTheme: ThemeId) => {
    setTheme(nextTheme);
    setSlotOverrides((prev) => {
      const kept: Record<number, SlotOverride> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (v.locked && v.custom) {
          kept[Number(k)] = v;
        }
      }
      return kept;
    });
  };

  const handleApplyPreset = (preset: StarterPreset) => {
    setShortlistError(null);
    if (preset.mode === 'acronym' && preset.phrase) {
      setMode('acronym');
      handlePhraseChange(preset.phrase);
      return;
    }
    if (preset.mode === 'backronym' && preset.targetWord) {
      setMode('backronym');
      setTargetWord(preset.targetWord);
      setTheme(preset.theme ?? DEFAULT_THEME);
      setSeed(preset.seed ?? DEFAULT_SEED);
      setSlotOverrides({});
      setCustomSlotDraft({});
      setActiveSlotIndex(null);
    }
  };

  const acronymResponse = useMemo(
    () => (mode === 'acronym' ? generateAcronymCandidates(phrase, customToggles) : null),
    [mode, phrase, customToggles],
  );

  const backronymResponse = useMemo(
    () => (mode === 'backronym' ? generateBackronym(targetWord, theme, seed, slotOverrides) : null),
    [mode, targetWord, theme, seed, slotOverrides],
  );

  const acronymData = acronymResponse?.ok ? acronymResponse.data : null;
  const backronymData = backronymResponse?.ok ? backronymResponse.data : null;

  const activeCandidate = useMemo(() => {
    if (!acronymData || acronymData.candidates.length === 0) return null;
    if (selectedCandidateId) {
      const matched = acronymData.candidates.find((c) => c.id === selectedCandidateId);
      if (matched) return matched;
    }
    return acronymData.candidates[0];
  }, [acronymData, selectedCandidateId]);

  const activeError = (() => {
    if (mode === 'acronym' && acronymResponse && !acronymResponse.ok) {
      return ui[ERROR_LABEL_KEYS[acronymResponse.error]];
    }
    if (mode === 'backronym' && backronymResponse && !backronymResponse.ok) {
      return ui[ERROR_LABEL_KEYS[backronymResponse.error]];
    }
    return null;
  })();

  const handlePinItem = (item: ShortlistItem) => {
    const res = addToShortlist(shortlist, item);
    if (!res.ok) {
      setShortlistError(ui[ERROR_LABEL_KEYS[res.error]]);
      return;
    }
    setShortlistError(null);
    setShortlist(res.data);
  };

  const handleRemoveShortlist = (id: string) => {
    setShortlistError(null);
    setShortlist((prev) => removeFromShortlist(prev, id));
  };

  const isPinned = (kind: ShortlistItem['kind'], code: string, expansion: string): boolean =>
    shortlist.some(
      (entry) =>
        entry.kind === kind &&
        entry.code === code &&
        entry.expansion.toLowerCase() === expansion.toLowerCase(),
    );

  const handleToggleLock = (index: number, currentWord: string, currentlyLocked: boolean) => {
    setSlotOverrides((prev) => {
      const next = { ...prev };
      if (currentlyLocked) {
        delete next[index];
      } else {
        next[index] = {
          word: currentWord,
          locked: true,
          custom: Boolean(prev[index]?.custom),
        };
      }
      return next;
    });
  };

  const handlePickSlotWord = (index: number, word: string, custom: boolean) => {
    const clean = word.trim();
    if (!clean) return;
    if (clean.length > MAX_CUSTOM_WORD_LENGTH) {
      return;
    }
    setSlotOverrides((prev) => ({
      ...prev,
      [index]: { word: clean, locked: true, custom },
    }));
  };

  const shortlistTxt = useMemo(() => formatShortlistTxt(shortlist), [shortlist]);
  const shortlistCsv = useMemo(() => formatShortlistCsv(shortlist), [shortlist]);

  const styleLabels: Record<AcronymStyle, string> = {
    initials: ui[STYLE_LABEL_KEYS.initials],
    skipStopwords: ui[STYLE_LABEL_KEYS.skipStopwords],
    vowelAssist: ui[STYLE_LABEL_KEYS.vowelAssist],
    syllabic: ui[STYLE_LABEL_KEYS.syllabic],
    custom: ui[STYLE_LABEL_KEYS.custom],
  };

  const activeScores =
    mode === 'acronym' ? activeCandidate?.scores ?? null : backronymData?.scores ?? null;
  const activeCode =
    mode === 'acronym' ? activeCandidate?.code ?? '' : backronymData?.normalizedWord ?? '';

  return (
    <div className="stack">
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2>
            <IconSparkles size={19} aria-hidden style={{ verticalAlign: 'text-bottom' }} />{' '}
            {ui.modeHeading}
          </h2>
          <div className="actions" role="tablist" aria-label={ui.modeHeading}>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'acronym'}
              className={mode === 'acronym' ? 'btn primary' : 'btn'}
              onClick={() => setMode('acronym')}
            >
              {ui.tabAcronym}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'backronym'}
              className={mode === 'backronym' ? 'btn primary' : 'btn'}
              onClick={() => setMode('backronym')}
            >
              {ui.tabBackronym}
            </button>
          </div>
        </div>

        <div className="stack" style={{ gap: '0.4rem' }}>
          <span className="meta">{ui.presetsHeading}</span>
          <div className="actions">
            {STARTER_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="btn"
                onClick={() => handleApplyPreset(preset)}
              >
                {ui[PRESET_LABEL_KEYS[preset.id]]}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="split">
        <div className="panel stack">
          {mode === 'acronym' && (
            <>
              <div className="row">
                <label htmlFor="acronym-phrase-input">{ui.phraseLabel}</label>
                <span className="meta">
                  {formatNumber(lang, phrase.length)} / {formatNumber(lang, MAX_PHRASE_LENGTH)}
                </span>
              </div>
              <textarea
                id="acronym-phrase-input"
                rows={3}
                placeholder={ui.phrasePlaceholder}
                value={phrase}
                onChange={(e) => handlePhraseChange(e.target.value)}
              />

              {acronymData && acronymData.words.length > 0 && (
                <div className="stack" style={{ gap: '0.4rem' }}>
                  <div className="row">
                    <span className="meta">{ui.wordTogglesLabel}</span>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setCustomToggles(acronymData.words.map(() => true))}
                    >
                      {ui.resetToggles}
                    </button>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    {acronymData.words.map((word, idx) => {
                      const checked = customToggles[idx] ?? true;
                      const isStopword = acronymData.stopwordFlags[idx];
                      return (
                        <label
                          key={`${idx}-${word}`}
                          className="check"
                          style={{
                            padding: '0.28rem 0.6rem',
                            borderRadius: '999px',
                            border: '1px solid var(--border, rgba(128, 128, 128, 0.35))',
                            backgroundColor: checked ? 'rgba(15, 118, 110, 0.12)' : 'transparent',
                            opacity: isStopword && !checked ? 0.65 : 1,
                            margin: 0,
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => handleToggleWord(idx)}
                          />
                          <span>
                            {word}
                            {isStopword ? ` (${ui.stopwordTag})` : ''}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  disabled={!phrase}
                  onClick={() => handlePhraseChange('')}
                >
                  <IconX size={16} aria-hidden />
                  {ui.clear}
                </button>
              </div>
            </>
          )}

          {mode === 'backronym' && (
            <>
              <div className="pair">
                <label>
                  {ui.targetWordLabel}
                  <input
                    type="text"
                    maxLength={MAX_TARGET_LENGTH + 4}
                    placeholder={ui.targetWordPlaceholder}
                    value={targetWord}
                    onChange={(e) => handleTargetWordChange(e.target.value)}
                    dir="ltr"
                  />
                  <span className="meta">
                    {interpolate(ui.targetLengthHint, {
                      min: formatNumber(lang, MIN_TARGET_LENGTH),
                      max: formatNumber(lang, MAX_TARGET_LENGTH),
                    })}
                  </span>
                </label>

                <label>
                  {ui.themeLabel}
                  <select
                    value={theme}
                    onChange={(e) => handleThemeChange(e.target.value as ThemeId)}
                  >
                    {THEME_IDS.map((id) => (
                      <option key={id} value={id}>
                        {ui[THEME_LABEL_KEYS[id]]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="actions">
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => setSeed((prev) => prev + 1)}
                >
                  <IconArrowsShuffle size={18} aria-hidden />
                  {ui.shuffleIdeas}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={Object.keys(slotOverrides).length === 0}
                  onClick={() => setSlotOverrides({})}
                >
                  <IconLockOpen size={17} aria-hidden />
                  {ui.unlockAll}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={!targetWord}
                  onClick={() => handleTargetWordChange('')}
                >
                  <IconX size={16} aria-hidden />
                  {ui.clear}
                </button>
              </div>

              <p className="meta">
                <IconDice5 size={15} aria-hidden style={{ verticalAlign: 'text-bottom' }} />{' '}
                {interpolate(ui.seedLabel, { seed: formatNumber(lang, seed) })}
              </p>
            </>
          )}

          {activeError && <p role="alert">{activeError}</p>}
        </div>

        <div className="panel stack" aria-live="polite">
          <div className="row">
            <h2>{ui.scoreHeading}</h2>
            {activeCode && (
              <code className="output" dir="ltr" style={{ fontSize: '1.05rem', fontWeight: 700 }}>
                {activeCode}
              </code>
            )}
          </div>

          {activeScores ? (
            <>
              <div className="pair">
                <div className="stat">
                  <span>{ui.statOverallScore}</span>
                  <strong>
                    {formatScoreText(lang, activeScores.overall)} ({activeScores.grade})
                  </strong>
                </div>
                <div className="stat">
                  <span>{ui.statVowelBalance}</span>
                  <strong>
                    {formatPercent(lang, activeScores.vowelRatio)} ({activeScores.vowels}V /{' '}
                    {activeScores.consonants}C)
                  </strong>
                </div>
              </div>

              <p className="meta">
                {activeScores.matchedCommonWord ? (
                  <>
                    <strong>{ui.collisionMatchLabel}</strong>{' '}
                    <code className="output" dir="ltr">
                      {activeScores.matchedCommonWord}
                    </code>
                  </>
                ) : (
                  ui.collisionClearLabel
                )}
              </p>

              {mode === 'acronym' && acronymData && acronymData.candidates.length > 0 && (
                <AcronymScoreSvg
                  lang={lang}
                  candidates={acronymData.candidates}
                  selectedId={activeCandidate?.id ?? null}
                  ariaLabel={ui.svgAcronymAria}
                  cadenceLabel={ui.cadenceLabel}
                  styleLabels={styleLabels}
                />
              )}

              {mode === 'backronym' && backronymData && (
                <BackronymScoreSvg
                  lang={lang}
                  word={backronymData.normalizedWord}
                  scores={backronymData.scores}
                  ariaLabel={ui.svgBackronymAria}
                  cadenceLabel={ui.cadenceLabel}
                  dimensionLabels={{
                    pronounceability: ui.dimPronounceability,
                    lengthScore: ui.dimLength,
                    vowelBalance: ui.dimVowelBalance,
                    cleanliness: ui.dimCleanliness,
                  }}
                />
              )}
            </>
          ) : (
            <p className="meta">{ui.emptyStatePrompt}</p>
          )}
        </div>
      </div>

      {mode === 'acronym' && acronymData && acronymData.candidates.length > 0 && (
        <div className="panel stack">
          <div className="row">
            <h2>{ui.candidatesHeading}</h2>
            <span className="meta">
              {formatNumber(lang, acronymData.candidates.length)} {ui.candidatesCountLabel}
            </span>
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colStyle}</th>
                  <th>{ui.colAcronym}</th>
                  <th>{ui.colBreakdown}</th>
                  <th>{ui.colScore}</th>
                  <th>{ui.colCollision}</th>
                  <th>{ui.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {acronymData.candidates.map((cand) => {
                  const expansion = cand.sourceWords.join(' ');
                  const pinned = isPinned('acronym', cand.code, expansion);
                  const selected = activeCandidate?.id === cand.id;
                  return (
                    <tr
                      key={cand.id}
                      style={selected ? { backgroundColor: 'rgba(15, 118, 110, 0.08)' } : undefined}
                    >
                      <td>
                        <button
                          type="button"
                          className="btn"
                          onClick={() => setSelectedCandidateId(cand.id)}
                          aria-pressed={selected}
                        >
                          {styleLabels[cand.style]}
                        </button>
                      </td>
                      <td>
                        <code className="output" dir="ltr" style={{ fontWeight: 700 }}>
                          {cand.code}
                        </code>
                      </td>
                      <td style={{ minWidth: '10rem' }}>
                        <span className="meta">
                          {cand.sourceWords
                            .map((w, i) => `[${cand.takenSegments[i]}]${w.slice(cand.takenSegments[i].length)}`)
                            .join(' ')}
                        </span>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <strong>{formatNumber(lang, cand.scores.overall)}</strong>{' '}
                        <span className="meta">({cand.scores.grade})</span>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {cand.scores.matchedCommonWord ? (
                          <code className="output" dir="ltr">
                            {cand.scores.matchedCommonWord}
                          </code>
                        ) : (
                          <span className="meta">{ui.collisionNoneShort}</span>
                        )}
                      </td>
                      <td>
                        <div className="actions" style={{ flexWrap: 'nowrap' }}>
                          <Copy common={common} text={`${cand.code} — ${expansion}`} />
                          <button
                            type="button"
                            className={pinned ? 'btn primary' : 'btn'}
                            aria-label={pinned ? ui.pinnedLabel : ui.pinLabel}
                            onClick={() =>
                              handlePinItem({
                                id: `acronym-${cand.code}-${expansion.toLowerCase()}`,
                                kind: 'acronym',
                                code: cand.code,
                                expansion,
                                overallScore: cand.scores.overall,
                                grade: cand.scores.grade,
                              })
                            }
                          >
                            {pinned ? (
                              <IconStarFilled size={16} aria-hidden />
                            ) : (
                              <IconStar size={16} aria-hidden />
                            )}
                            {pinned ? ui.pinnedLabel : ui.pinLabel}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'backronym' && backronymData && (
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <div className="stack" style={{ gap: '0.2rem' }}>
              <h2>{ui.expansionHeading}</h2>
              <p style={{ fontSize: '1.15rem', fontWeight: 600, margin: 0 }} dir="ltr">
                <code className="output" dir="ltr">
                  {backronymData.normalizedWord}
                </code>{' '}
                — {backronymData.expansion}
              </p>
            </div>
            <div className="actions">
              <Copy
                common={common}
                text={`${backronymData.normalizedWord} — ${backronymData.expansion}`}
              />
              <button
                type="button"
                className={
                  isPinned('backronym', backronymData.normalizedWord, backronymData.expansion)
                    ? 'btn primary'
                    : 'btn'
                }
                onClick={() =>
                  handlePinItem({
                    id: `backronym-${backronymData.normalizedWord}-${backronymData.expansion.toLowerCase()}`,
                    kind: 'backronym',
                    code: backronymData.normalizedWord,
                    expansion: backronymData.expansion,
                    theme: backronymData.theme,
                    overallScore: backronymData.scores.overall,
                    grade: backronymData.scores.grade,
                  })
                }
              >
                {isPinned('backronym', backronymData.normalizedWord, backronymData.expansion) ? (
                  <IconStarFilled size={16} aria-hidden />
                ) : (
                  <IconStar size={16} aria-hidden />
                )}
                {isPinned('backronym', backronymData.normalizedWord, backronymData.expansion)
                  ? ui.pinnedLabel
                  : ui.pinLabel}
              </button>
            </div>
          </div>

          <div className="stack" style={{ gap: '0.35rem' }}>
            <h3>{ui.slotPickerHeading}</h3>
            <p className="meta">{ui.slotPickerHint}</p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
              gap: '0.75rem',
            }}
          >
            {backronymData.slots.map((slot) => {
              const isOpen = activeSlotIndex === slot.index;
              const draft = customSlotDraft[slot.index] ?? '';
              return (
                <div
                  key={`${slot.index}-${slot.letter}`}
                  className="panel stack"
                  style={{
                    gap: '0.5rem',
                    padding: '0.75rem',
                    border: slot.locked
                      ? '2px solid #0f766e'
                      : '1px solid var(--border, rgba(128, 128, 128, 0.3))',
                  }}
                >
                  <div className="row" style={{ gap: '0.4rem' }}>
                    <code
                      className="output"
                      dir="ltr"
                      style={{ fontSize: '1.1rem', fontWeight: 700, padding: '0.15rem 0.5rem' }}
                    >
                      {slot.letter}
                    </code>
                    <div className="actions" style={{ gap: '0.25rem' }}>
                      <button
                        type="button"
                        className="btn"
                        aria-label={slot.locked ? ui.unlockSlot : ui.lockSlot}
                        aria-pressed={slot.locked}
                        onClick={() => handleToggleLock(slot.index, slot.word, slot.locked)}
                      >
                        {slot.locked ? (
                          <IconLock size={15} aria-hidden />
                        ) : (
                          <IconLockOpen size={15} aria-hidden />
                        )}
                      </button>
                      <button
                        type="button"
                        className={isOpen ? 'btn primary' : 'btn'}
                        aria-label={ui.editSlot}
                        aria-expanded={isOpen}
                        onClick={() => setActiveSlotIndex(isOpen ? null : slot.index)}
                      >
                        <IconEdit size={15} aria-hidden />
                      </button>
                    </div>
                  </div>

                  <strong
                    dir="ltr"
                    style={{
                      fontSize: '1rem',
                      overflowWrap: 'anywhere',
                      textAlign: isRtl ? 'right' : 'left',
                    }}
                  >
                    {slot.word}
                  </strong>

                  {isOpen && (
                    <div className="stack" style={{ gap: '0.4rem' }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
                        {slot.alternatives.map((alt) => {
                          const active = alt.toLowerCase() === slot.word.toLowerCase();
                          return (
                            <button
                              key={alt}
                              type="button"
                              className={active ? 'btn primary' : 'btn'}
                              style={{ padding: '0.25rem 0.5rem', fontSize: '0.85rem' }}
                              onClick={() => handlePickSlotWord(slot.index, alt, false)}
                            >
                              {alt}
                            </button>
                          );
                        })}
                      </div>
                      <div className="row" style={{ gap: '0.3rem' }}>
                        <input
                          type="text"
                          maxLength={MAX_CUSTOM_WORD_LENGTH}
                          placeholder={ui.customWordPlaceholder}
                          value={draft}
                          aria-label={interpolate(ui.customWordAria, { letter: slot.letter })}
                          onChange={(e) =>
                            setCustomSlotDraft((prev) => ({
                              ...prev,
                              [slot.index]: e.target.value,
                            }))
                          }
                          dir="ltr"
                        />
                        <button
                          type="button"
                          className="btn primary"
                          disabled={!draft.trim()}
                          onClick={() => {
                            handlePickSlotWord(slot.index, draft, true);
                            setCustomSlotDraft((prev) => ({ ...prev, [slot.index]: '' }));
                          }}
                        >
                          <IconCheck size={15} aria-hidden />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2>
            <IconBookmark size={18} aria-hidden style={{ verticalAlign: 'text-bottom' }} />{' '}
            {ui.shortlistHeading} ({formatNumber(lang, shortlist.length)} /{' '}
            {formatNumber(lang, MAX_SHORTLIST_SIZE)})
          </h2>
          <div className="actions">
            <Copy common={common} text={shortlistTxt}>
              {ui.copyAll}
            </Copy>
            <Download
              common={common}
              text={shortlistTxt}
              name="acronyms-shortlist.txt"
              type="text/plain"
            />
            <Download
              common={common}
              text={shortlistCsv}
              name="acronyms-shortlist.csv"
              type="text/csv"
            />
            <button
              type="button"
              className="btn"
              disabled={shortlist.length === 0}
              onClick={() => {
                setShortlist([]);
                setShortlistError(null);
              }}
            >
              <IconTrash size={16} aria-hidden />
              {ui.clearShortlist}
            </button>
          </div>
        </div>

        {shortlistError && <p role="alert">{shortlistError}</p>}

        {shortlist.length === 0 ? (
          <p className="meta">{ui.shortlistEmpty}</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colKind}</th>
                  <th>{ui.colAcronym}</th>
                  <th>{ui.colExpansion}</th>
                  <th>{ui.colTheme}</th>
                  <th>{ui.colScore}</th>
                  <th>{ui.colRemove}</th>
                </tr>
              </thead>
              <tbody>
                {shortlist.map((item) => (
                  <tr key={item.id}>
                    <td>
                      {item.kind === 'acronym' ? ui.kindAcronym : ui.kindBackronym}
                    </td>
                    <td>
                      <code className="output" dir="ltr" style={{ fontWeight: 700 }}>
                        {item.code}
                      </code>
                    </td>
                    <td dir="ltr">{item.expansion}</td>
                    <td>{item.theme ? ui[THEME_LABEL_KEYS[item.theme]] : '—'}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {formatNumber(lang, item.overallScore)} ({item.grade})
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn"
                        aria-label={ui.removeItem}
                        onClick={() => handleRemoveShortlist(item.id)}
                      >
                        <IconTrash size={15} aria-hidden />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
