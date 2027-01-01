import { useMemo, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  ANAGRAM_PRESETS,
  BULK_PRESETS,
  checkAnagram,
  checkPalindrome,
  DEFAULT_ANAGRAM_A,
  DEFAULT_ANAGRAM_B,
  DEFAULT_BULK_WORDS,
  DEFAULT_NORMALIZE_OPTIONS,
  DEFAULT_PALINDROME,
  formatGroupsCsv,
  groupAnagrams,
  MAX_BULK_LENGTH,
  MAX_PHRASE_LENGTH,
  PALINDROME_PRESETS,
  splitGraphemes,
  type NormalizeOptions,
  type WordplayErrorCode,
} from './wordplay';

type Mode = 'anagram' | 'palindrome' | 'bulk';

const ANAGRAM_PRESET_LABELS: Record<string, string> = {
  dormitory: 'presetDormitory',
  astronomer: 'presetAstronomer',
  eyes: 'presetEyes',
  cafe: 'presetCafe',
  hello: 'presetHello',
};

const BULK_PRESET_LABELS: Record<string, string> = {
  classic: 'presetBulkClassic',
  unicode: 'presetBulkUnicode',
};

const ERROR_KEYS: Record<WordplayErrorCode, string> = {
  INPUT_TOO_LONG: 'errorInputTooLong',
  TOO_MANY_WORDS: 'errorTooManyWords',
};

function formatSignedDiff(lang: AppProps['lang'], diff: number): string {
  if (diff > 0) {
    return `+${formatNumber(lang, diff)}`;
  }
  if (diff < 0) {
    return `\u2212${formatNumber(lang, Math.abs(diff))}`;
  }
  return formatNumber(lang, 0);
}

function interpolateTemplate(template: string, values: Record<string, string>): string {
  let out = template;
  for (const [key, value] of Object.entries(values)) {
    out = out.replaceAll(`{${key}}`, value);
  }
  return out;
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<Mode>('anagram');
  const [options, setOptions] = useState<NormalizeOptions>(DEFAULT_NORMALIZE_OPTIONS);

  const [phraseA, setPhraseA] = useState<string>(DEFAULT_ANAGRAM_A);
  const [phraseB, setPhraseB] = useState<string>(DEFAULT_ANAGRAM_B);

  const [palindromeInput, setPalindromeInput] = useState<string>(DEFAULT_PALINDROME);

  const [bulkInput, setBulkInput] = useState<string>(DEFAULT_BULK_WORDS);
  const [showSingletons, setShowSingletons] = useState<boolean>(false);

  const updateOption = (key: keyof NormalizeOptions, value: boolean) => {
    setOptions((prev) => ({ ...prev, [key]: value }));
  };

  const formatRatio = (ratio: number): string =>
    formatNumber(lang, ratio, {
      style: 'percent',
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });

  const anagramResponse = useMemo(
    () => (mode === 'anagram' ? checkAnagram(phraseA, phraseB, options) : null),
    [mode, phraseA, phraseB, options],
  );
  const palindromeResponse = useMemo(
    () => (mode === 'palindrome' ? checkPalindrome(palindromeInput, options) : null),
    [mode, palindromeInput, options],
  );
  const bulkResponse = useMemo(
    () => (mode === 'bulk' ? groupAnagrams(bulkInput, options) : null),
    [mode, bulkInput, options],
  );

  const anagramData = anagramResponse?.ok ? anagramResponse.data : null;
  const palindromeData = palindromeResponse?.ok ? palindromeResponse.data : null;
  const bulkData = bulkResponse?.ok ? bulkResponse.data : null;

  const activeError = (() => {
    if (mode === 'anagram' && anagramResponse && !anagramResponse.ok) {
      return ui[ERROR_KEYS[anagramResponse.error]] ?? anagramResponse.error;
    }
    if (mode === 'palindrome' && palindromeResponse && !palindromeResponse.ok) {
      return ui[ERROR_KEYS[palindromeResponse.error]] ?? palindromeResponse.error;
    }
    if (mode === 'bulk' && bulkResponse && !bulkResponse.ok) {
      return ui[ERROR_KEYS[bulkResponse.error]] ?? bulkResponse.error;
    }
    return null;
  })();

  const displayedGroups = bulkData
    ? showSingletons
      ? bulkData.groups
      : bulkData.families
    : [];

  const csvOutput = useMemo(
    () => (bulkData ? formatGroupsCsv(bulkData, showSingletons) : ''),
    [bulkData, showSingletons],
  );

  const summaryText = useMemo(() => {
    if (mode === 'anagram' && anagramData && !anagramData.isEmpty) {
      const status = anagramData.isAnagram
        ? anagramData.isSameText
          ? ui.statusIdenticalText
          : ui.statusExactAnagram
        : ui.statusNotAnagram;
      return [
        `${ui.summaryModeAnagram}: ${status}`,
        `${ui.summaryPhraseA}: ${phraseA}`,
        `${ui.summaryPhraseB}: ${phraseB}`,
        `${ui.summarySignature}: ${anagramData.signatureA} | ${anagramData.signatureB}`,
        `${ui.statMatchOrDiff}: ${formatNumber(lang, anagramData.matchingLetters)} / ${formatNumber(lang, anagramData.totalDiff)}`,
      ].join('\n');
    }
    if (mode === 'palindrome' && palindromeData && !palindromeData.isEmpty) {
      const status = palindromeData.isPalindrome ? ui.statusPalindrome : ui.statusNotPalindrome;
      const lines = [
        `${ui.summaryModePalindrome}: ${status}`,
        `${ui.summaryInput}: ${palindromeInput}`,
        `${ui.summaryNormalized}: ${palindromeData.normalized}`,
        `${ui.summaryReversed}: ${palindromeData.reversed}`,
      ];
      if (palindromeData.firstMismatch) {
        const { leftIndex, rightIndex, leftChar, rightChar } = palindromeData.firstMismatch;
        lines.push(
          `${ui.summaryMismatch}: ${formatNumber(lang, leftIndex + 1)} ${ui.mismatchVs} ${formatNumber(lang, rightIndex + 1)} (${leftChar} ${ui.mismatchVs} ${rightChar})`,
        );
      }
      return lines.join('\n');
    }
    if (mode === 'bulk' && bulkData && bulkData.totalWords > 0) {
      const familyLines = bulkData.families.map(
        (group, index) =>
          `${index + 1}. [${group.signature}] (${group.count}): ${group.words.join(', ')}`,
      );
      return [
        `${ui.summaryModeBulk}`,
        `${ui.statTotalWords}: ${formatNumber(lang, bulkData.totalWords)}`,
        `${ui.summaryFamilies}: ${formatNumber(lang, bulkData.families.length)}`,
        ...familyLines,
      ].join('\n');
    }
    return '';
  }, [mode, anagramData, palindromeData, bulkData, phraseA, phraseB, palindromeInput, lang, ui]);

  const palindromeChars = useMemo(
    () =>
      palindromeData && palindromeData.length <= 160 ? splitGraphemes(palindromeData.normalized) : [],
    [palindromeData],
  );

  return (
    <div className="stack">
      <div className="panel stack">
        <div className="row">
          <h2>{ui.modeHeading}</h2>
          <div className="actions">
            <Copy common={common} text={summaryText}>
              {ui.copySummary}
            </Copy>
          </div>
        </div>
        <div className="actions" role="tablist" aria-label={ui.modeHeading}>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'anagram'}
            className={mode === 'anagram' ? 'btn primary' : 'btn'}
            onClick={() => setMode('anagram')}
          >
            {ui.tabAnagram}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'palindrome'}
            className={mode === 'palindrome' ? 'btn primary' : 'btn'}
            onClick={() => setMode('palindrome')}
          >
            {ui.tabPalindrome}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'bulk'}
            className={mode === 'bulk' ? 'btn primary' : 'btn'}
            onClick={() => setMode('bulk')}
          >
            {ui.tabBulk}
          </button>
        </div>
      </div>

      <div className="split">
        <div className="panel stack">
          {mode === 'anagram' && (
            <>
              <div className="pair">
                <label>
                  {ui.phraseALabel}
                  <input
                    type="text"
                    maxLength={MAX_PHRASE_LENGTH + 50}
                    placeholder={ui.phraseAPlaceholder}
                    value={phraseA}
                    onChange={(e) => setPhraseA(e.target.value)}
                  />
                </label>
                <label>
                  {ui.phraseBLabel}
                  <input
                    type="text"
                    maxLength={MAX_PHRASE_LENGTH + 50}
                    placeholder={ui.phraseBPlaceholder}
                    value={phraseB}
                    onChange={(e) => setPhraseB(e.target.value)}
                  />
                </label>
              </div>
              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setPhraseA(phraseB);
                    setPhraseB(phraseA);
                  }}
                >
                  {ui.swapPhrases}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={!phraseA && !phraseB}
                  onClick={() => {
                    setPhraseA('');
                    setPhraseB('');
                  }}
                >
                  {ui.clear}
                </button>
              </div>
              <div className="stack" style={{ gap: '0.4rem' }}>
                <span className="meta">{ui.presetsHeading}</span>
                <div className="actions">
                  {ANAGRAM_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      className="btn"
                      onClick={() => {
                        setPhraseA(preset.phraseA);
                        setPhraseB(preset.phraseB);
                      }}
                    >
                      {ui[ANAGRAM_PRESET_LABELS[preset.id]]}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {mode === 'palindrome' && (
            <>
              <label>
                {ui.palindromeInputLabel}
                <textarea
                  rows={3}
                  placeholder={ui.palindromePlaceholder}
                  value={palindromeInput}
                  onChange={(e) => setPalindromeInput(e.target.value)}
                />
              </label>
              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  disabled={!palindromeInput}
                  onClick={() => setPalindromeInput('')}
                >
                  {ui.clear}
                </button>
              </div>
              <div className="stack" style={{ gap: '0.4rem' }}>
                <span className="meta">{ui.presetsHeading}</span>
                <div className="actions">
                  {PALINDROME_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className="btn"
                      onClick={() => setPalindromeInput(preset)}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {mode === 'bulk' && (
            <>
              <div className="row">
                <label htmlFor="bulk-word-input">{ui.bulkInputLabel}</label>
                <span className="meta">
                  {formatNumber(lang, bulkInput.length)} / {formatNumber(lang, MAX_BULK_LENGTH)}
                </span>
              </div>
              <textarea
                id="bulk-word-input"
                rows={8}
                placeholder={ui.bulkPlaceholder}
                value={bulkInput}
                onChange={(e) => setBulkInput(e.target.value)}
              />
              <label className="check">
                <input
                  type="checkbox"
                  checked={showSingletons}
                  onChange={(e) => setShowSingletons(e.target.checked)}
                />
                {ui.showSingletons}
              </label>
              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  disabled={!bulkInput}
                  onClick={() => setBulkInput('')}
                >
                  {ui.clear}
                </button>
              </div>
              <div className="stack" style={{ gap: '0.4rem' }}>
                <span className="meta">{ui.presetsHeading}</span>
                <div className="actions">
                  {BULK_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      className="btn"
                      onClick={() => setBulkInput(preset.text)}
                    >
                      {ui[BULK_PRESET_LABELS[preset.id]]}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {activeError && <p role="alert">{activeError}</p>}
        </div>

        <div className="panel stack">
          <h2>{ui.optionsHeading}</h2>
          <label className="check">
            <input
              type="checkbox"
              checked={options.ignoreSpaces}
              onChange={(e) => updateOption('ignoreSpaces', e.target.checked)}
            />
            {ui.ignoreSpaces}
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={options.ignorePunctuation}
              onChange={(e) => updateOption('ignorePunctuation', e.target.checked)}
            />
            {ui.ignorePunctuation}
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={options.caseInsensitive}
              onChange={(e) => updateOption('caseInsensitive', e.target.checked)}
            />
            {ui.caseInsensitive}
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={options.ignoreDiacritics}
              onChange={(e) => updateOption('ignoreDiacritics', e.target.checked)}
            />
            {ui.ignoreDiacritics}
          </label>
        </div>
      </div>

      {mode === 'anagram' && anagramData && (
        <div className="panel stack" aria-live="polite">
          <h2>{ui.statsHeading}</h2>
          <div className="pair">
            <div className="stat">
              <span>{ui.statResult}</span>
              <strong>
                {anagramData.isEmpty
                  ? ui.statusEmpty
                  : anagramData.isAnagram
                    ? anagramData.isSameText
                      ? ui.statusIdenticalText
                      : ui.statusExactAnagram
                    : ui.statusNotAnagram}
              </strong>
            </div>
            <div className="stat">
              <span>{ui.statLength}</span>
              <strong>
                {formatNumber(lang, anagramData.lengthA)} / {formatNumber(lang, anagramData.lengthB)}
              </strong>
            </div>
          </div>
          <div className="pair">
            <div className="stat">
              <span>{ui.statMatchOrDiff}</span>
              <strong>
                {formatNumber(lang, anagramData.matchingLetters)} /{' '}
                {formatNumber(lang, anagramData.totalDiff)}
              </strong>
            </div>
            <div className="stat">
              <span>{ui.statUnique}</span>
              <strong>{formatNumber(lang, anagramData.uniqueLetters)}</strong>
            </div>
          </div>
        </div>
      )}

      {mode === 'anagram' && anagramData && !anagramData.isEmpty && (
        <div className="panel stack">
          <div className="row">
            <h2>{ui.anagramDetailsHeading}</h2>
            <span className="meta">
              {ui.matchRateLabel} {formatRatio(anagramData.matchRatio)}
            </span>
          </div>
          <div className="pair">
            <div className="stack" style={{ gap: '0.25rem' }}>
              <span className="meta">{ui.normalizedALabel}</span>
              <code className="output" dir="ltr" style={{ overflowWrap: 'anywhere' }}>
                {anagramData.normalizedA || '—'}
              </code>
            </div>
            <div className="stack" style={{ gap: '0.25rem' }}>
              <span className="meta">{ui.normalizedBLabel}</span>
              <code className="output" dir="ltr" style={{ overflowWrap: 'anywhere' }}>
                {anagramData.normalizedB || '—'}
              </code>
            </div>
          </div>
          <div className="pair">
            <div className="stack" style={{ gap: '0.25rem' }}>
              <span className="meta">{ui.signatureALabel}</span>
              <code className="output" dir="ltr" style={{ overflowWrap: 'anywhere' }}>
                {anagramData.signatureA || '—'}
              </code>
            </div>
            <div className="stack" style={{ gap: '0.25rem' }}>
              <span className="meta">{ui.signatureBLabel}</span>
              <code className="output" dir="ltr" style={{ overflowWrap: 'anywhere' }}>
                {anagramData.signatureB || '—'}
              </code>
            </div>
          </div>
          <div className="pair">
            <p className="meta">
              {ui.missingFromBLabel}{' '}
              {anagramData.missingFromB.length > 0 ? (
                <code className="output" dir="ltr">
                  {anagramData.missingFromB.map((item) => `${item.char}×${item.count}`).join(', ')}
                </code>
              ) : (
                ui.noneLabel
              )}
            </p>
            <p className="meta">
              {ui.extraInBLabel}{' '}
              {anagramData.extraInB.length > 0 ? (
                <code className="output" dir="ltr">
                  {anagramData.extraInB.map((item) => `${item.char}×${item.count}`).join(', ')}
                </code>
              ) : (
                ui.noneLabel
              )}
            </p>
          </div>

          <h2>{ui.diffTableHeading}</h2>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colLetter}</th>
                  <th>{ui.colCountA}</th>
                  <th>{ui.colCountB}</th>
                  <th>{ui.colDiff}</th>
                </tr>
              </thead>
              <tbody>
                {anagramData.diffTable.map((row) => (
                  <tr
                    key={row.char}
                    style={
                      row.diff !== 0
                        ? { backgroundColor: 'rgba(220, 38, 38, 0.1)' }
                        : undefined
                    }
                  >
                    <td>
                      <code className="output" dir="ltr">
                        {row.char === ' ' ? '\u2423' : row.char}
                      </code>
                    </td>
                    <td>{formatNumber(lang, row.countA)}</td>
                    <td>{formatNumber(lang, row.countB)}</td>
                    <td>
                      {row.diff !== 0 ? (
                        <strong>{formatSignedDiff(lang, row.diff)}</strong>
                      ) : (
                        formatSignedDiff(lang, row.diff)
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'anagram' && anagramData && anagramData.isEmpty && (
        <div className="panel">
          <p className="meta">{ui.emptyPrompt}</p>
        </div>
      )}

      {mode === 'palindrome' && palindromeData && (
        <div className="panel stack" aria-live="polite">
          <h2>{ui.statsHeading}</h2>
          <div className="pair">
            <div className="stat">
              <span>{ui.statResult}</span>
              <strong>
                {palindromeData.isEmpty
                  ? ui.statusEmpty
                  : palindromeData.isPalindrome
                    ? ui.statusPalindrome
                    : ui.statusNotPalindrome}
              </strong>
            </div>
            <div className="stat">
              <span>{ui.statLength}</span>
              <strong>{formatNumber(lang, palindromeData.length)}</strong>
            </div>
          </div>
          <div className="pair">
            <div className="stat">
              <span>{ui.statMatchOrDiff}</span>
              <strong>
                {formatNumber(lang, palindromeData.matchingLetters)} /{' '}
                {formatNumber(lang, palindromeData.mismatchPairs)}
              </strong>
            </div>
            <div className="stat">
              <span>{ui.statUnique}</span>
              <strong>{formatNumber(lang, palindromeData.uniqueLetters)}</strong>
            </div>
          </div>
          {!palindromeData.isEmpty && (
            <div className="actions">
              <span className="meta">
                {palindromeData.isPangram ? ui.badgePangram : ui.badgeNotPangram}
              </span>
              <span className="meta">
                {palindromeData.isIsogram ? ui.badgeIsogram : ui.badgeNotIsogram}
              </span>
            </div>
          )}
        </div>
      )}

      {mode === 'palindrome' && palindromeData && !palindromeData.isEmpty && (
        <div className="panel stack">
          <div className="row">
            <h2>{ui.palindromeDetailsHeading}</h2>
            <span className="meta">
              {ui.pairsLabel} {formatNumber(lang, palindromeData.matchingPairs)} /{' '}
              {formatNumber(lang, palindromeData.totalPairs)} ({formatRatio(palindromeData.matchRatio)})
            </span>
          </div>

          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta">{ui.normalizedLabel}</span>
            {palindromeChars.length > 0 ? (
              <div
                dir="ltr"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '0.25rem',
                }}
              >
                {palindromeChars.map((ch, idx) => {
                  const isMismatch =
                    palindromeData.firstMismatch !== null &&
                    (idx === palindromeData.firstMismatch.leftIndex ||
                      idx === palindromeData.firstMismatch.rightIndex);
                  return (
                    <span
                      key={`${idx}-${ch}`}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        minWidth: '1.75rem',
                        padding: '0.2rem 0.35rem',
                        borderRadius: '0.35rem',
                        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                        fontSize: '0.95rem',
                        border: isMismatch
                          ? '2px solid var(--danger, #dc2626)'
                          : '1px solid var(--border, rgba(128, 128, 128, 0.35))',
                        backgroundColor: isMismatch ? 'rgba(220, 38, 38, 0.14)' : 'transparent',
                        fontWeight: isMismatch ? 700 : 400,
                      }}
                    >
                      {ch === ' ' ? '\u2423' : ch}
                    </span>
                  );
                })}
              </div>
            ) : (
              <pre dir="ltr" style={{ margin: 0, overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>
                {palindromeData.normalized}
              </pre>
            )}
          </div>

          <div className="stack" style={{ gap: '0.25rem' }}>
            <span className="meta">{ui.reversedLabel}</span>
            <code className="output" dir="ltr" style={{ overflowWrap: 'anywhere' }}>
              {palindromeData.reversed}
            </code>
          </div>

          {palindromeData.firstMismatch && (
            <div className="stack" style={{ gap: '0.25rem' }}>
              <h3>{ui.mismatchHeading}</h3>
              <p role="status">
                {interpolateTemplate(ui.mismatchDetail, {
                  leftPos: formatNumber(lang, palindromeData.firstMismatch.leftIndex + 1),
                  rightPos: formatNumber(lang, palindromeData.firstMismatch.rightIndex + 1),
                })}{' '}
                <code className="output" dir="ltr">
                  {palindromeData.firstMismatch.leftChar}
                </code>{' '}
                {ui.mismatchVs}{' '}
                <code className="output" dir="ltr">
                  {palindromeData.firstMismatch.rightChar}
                </code>
              </p>
            </div>
          )}

          {palindromeData.suggestions && (
            <div className="stack" style={{ gap: '0.5rem' }}>
              <h3>{ui.suggestionsHeading}</h3>
              <div className="pair">
                <div className="stack" style={{ gap: '0.2rem' }}>
                  <span className="meta">{ui.suggestionMirrorLabel}</span>
                  <code className="output" dir="ltr" style={{ overflowWrap: 'anywhere' }}>
                    {palindromeData.suggestions.mirror}
                  </code>
                </div>
                <div className="stack" style={{ gap: '0.2rem' }}>
                  <span className="meta">{ui.suggestionAppendLabel}</span>
                  <code className="output" dir="ltr" style={{ overflowWrap: 'anywhere' }}>
                    {palindromeData.suggestions.append}
                  </code>
                </div>
              </div>
              <div className="stack" style={{ gap: '0.2rem' }}>
                <span className="meta">
                  {ui.suggestionDeleteLabel}
                  {palindromeData.suggestions.deleted !== null
                    ? ` (${ui.suggestionDeleteCount} ${formatNumber(lang, palindromeData.suggestions.deletedCount)})`
                    : ''}
                </span>
                {palindromeData.suggestions.deleted !== null ? (
                  <code className="output" dir="ltr" style={{ overflowWrap: 'anywhere' }}>
                    {palindromeData.suggestions.deleted}
                  </code>
                ) : (
                  <span className="meta">{ui.suggestionUnavailable}</span>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {mode === 'palindrome' && palindromeData && palindromeData.isEmpty && (
        <div className="panel">
          <p className="meta">{ui.emptyPrompt}</p>
        </div>
      )}

      {mode === 'bulk' && bulkData && (
        <div className="panel stack" aria-live="polite">
          <h2>{ui.statsHeading}</h2>
          <div className="pair">
            <div className="stat">
              <span>{ui.statFamilies}</span>
              <strong>
                {bulkData.totalWords === 0
                  ? ui.statusEmpty
                  : bulkData.families.length > 0
                    ? formatNumber(lang, bulkData.families.length)
                    : ui.statusNoFamilies}
              </strong>
            </div>
            <div className="stat">
              <span>{ui.statTotalWords}</span>
              <strong>{formatNumber(lang, bulkData.totalWords)}</strong>
            </div>
          </div>
          <div className="pair">
            <div className="stat">
              <span>{ui.statGroupedWords}</span>
              <strong>{formatNumber(lang, bulkData.groupedWordsCount)}</strong>
            </div>
            <div className="stat">
              <span>{ui.statLargestGroup}</span>
              <strong>{formatNumber(lang, bulkData.largestGroupSize)}</strong>
            </div>
          </div>
        </div>
      )}

      {mode === 'bulk' && bulkData && (
        <div className="panel stack">
          <div className="row">
            <div className="stack" style={{ gap: '0.2rem' }}>
              <h2>{ui.bulkResultsHeading}</h2>
              {bulkData.duplicatesRemoved > 0 && (
                <span className="meta">
                  {ui.duplicatesNote} {formatNumber(lang, bulkData.duplicatesRemoved)}
                </span>
              )}
            </div>
            <div className="actions">
              <Copy common={common} text={csvOutput}>
                {ui.copyCsv}
              </Copy>
              <Download
                common={common}
                text={csvOutput}
                name="anagram-groups.csv"
                type="text/csv"
              />
            </div>
          </div>

          {bulkData.totalWords === 0 ? (
            <p className="meta">{ui.emptyBulk}</p>
          ) : displayedGroups.length === 0 ? (
            <p className="meta">{ui.noFamiliesFound}</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colGroup}</th>
                    <th>{ui.colSignature}</th>
                    <th>{ui.colSize}</th>
                    <th>{ui.colWords}</th>
                  </tr>
                </thead>
                <tbody>
                  {displayedGroups.map((group, idx) => (
                    <tr key={group.signature}>
                      <td>{formatNumber(lang, idx + 1)}</td>
                      <td>
                        <code className="output" dir="ltr">
                          {group.signature}
                        </code>
                      </td>
                      <td>{formatNumber(lang, group.count)}</td>
                      <td style={{ overflowWrap: 'anywhere' }}>{group.words.join(', ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
