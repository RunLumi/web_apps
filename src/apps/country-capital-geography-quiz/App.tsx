import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsExchange,
  IconCheck,
  IconCircleCheck,
  IconEye,
  IconInfoCircle,
  IconMapPin,
  IconPlayerPlay,
  IconRefresh,
  IconSparkles,
  IconStar,
  IconStarFilled,
  IconTable,
  IconWorld,
  IconX,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  buildHint,
  buildOutlinePath,
  buildQuizDeck,
  buildSessionSummaryText,
  calculateAccuracyFraction,
  checkAnswer,
  CONTINENT_BOUNDS,
  COUNTRIES,
  createSeededRng,
  filterCountries,
  formatCoordinates,
  getCapitalName,
  getCountryByCode,
  getCountryName,
  getDatasetStats,
  projectEquirectangular,
  REGION_FILTERS,
  ROUND_LENGTHS,
  searchAtlas,
  WORLD_OUTLINES,
  type AnswerCheckResult,
  type AnswerFormat,
  type AnswerKind,
  type AppTab,
  type ContinentId,
  type CountryEntry,
  type DifficultyFilter,
  type QuizMode,
  type QuizQuestion,
  type RegionFilter,
  type RoundLength,
} from './geography';

const MAP_W = 720;
const MAP_H = 360;
const GRATICULE_LONS: readonly number[] = [-150, -120, -90, -60, -30, 0, 30, 60, 90, 120, 150];
const GRATICULE_LATS: readonly number[] = [-60, -30, 0, 30, 60];

const OUTLINES_PATHS = WORLD_OUTLINES.map((outline) => ({
  id: outline.id,
  continent: outline.continent,
  d: buildOutlinePath(outline, MAP_W, MAP_H),
}));

const REGION_LABEL_KEYS: Record<RegionFilter, string> = {
  all: 'regionAll',
  europe: 'regionEurope',
  asia: 'regionAsia',
  africa: 'regionAfrica',
  americas: 'regionAmericas',
  oceania: 'regionOceania',
};

const CONTINENT_LABEL_KEYS: Record<ContinentId, string> = {
  africa: 'continentAfrica',
  asia: 'continentAsia',
  europe: 'continentEurope',
  'north-america': 'continentNorthAmerica',
  'south-america': 'continentSouthAmerica',
  oceania: 'continentOceania',
};

const TAB_LABEL_KEYS: Record<AppTab, string> = {
  'country-to-capital': 'tabCountryToCapital',
  'capital-to-country': 'tabCapitalToCountry',
  'blind-map': 'tabBlindMap',
  'study-atlas': 'tabStudyAtlas',
};

type AnswerRecord = {
  question: QuizQuestion;
  userAnswer: string;
  correct: boolean;
  exact: boolean;
  skipped: boolean;
};

function langKey(lang: AppProps['lang']): 'en' | 'vi' {
  return lang === 'vi' ? 'vi' : 'en';
}

function formatCoordinateLabel(lat: number, lon: number): string {
  return formatCoordinates(lat, lon);
}

function WorldMapSvg({
  ariaLabel,
  activeCountry,
  hintContinent,
  atlasCountries,
  selectedCode,
  onSelectCountry,
  compact = false,
  lang,
}: {
  ariaLabel: string;
  activeCountry?: CountryEntry;
  hintContinent?: ContinentId;
  atlasCountries?: readonly CountryEntry[];
  selectedCode?: string;
  onSelectCountry?: (country: CountryEntry) => void;
  compact?: boolean;
  lang: AppProps['lang'];
}) {
  const localeLang = langKey(lang);
  const activePt = activeCountry
    ? projectEquirectangular(activeCountry.lon, activeCountry.lat, MAP_W, MAP_H)
    : undefined;

  const hintRect = useMemo(() => {
    if (!hintContinent) return undefined;
    const b = CONTINENT_BOUNDS[hintContinent];
    const topLeft = projectEquirectangular(b.minLon, b.maxLat, MAP_W, MAP_H);
    const bottomRight = projectEquirectangular(b.maxLon, b.minLat, MAP_W, MAP_H);
    return {
      x: topLeft.x,
      y: topLeft.y,
      width: Math.max(24, bottomRight.x - topLeft.x),
      height: Math.max(20, bottomRight.y - topLeft.y),
    };
  }, [hintContinent]);

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox={`0 0 ${MAP_W} ${MAP_H}`}
      style={{
        width: '100%',
        height: 'auto',
        display: 'block',
        borderRadius: compact ? '0.6rem' : '0.85rem',
        border: '1px solid var(--border, rgba(120, 140, 165, 0.28))',
        background: 'var(--bg-subtle, rgba(14, 116, 144, 0.08))',
        direction: 'ltr',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <rect x={0} y={0} width={MAP_W} height={MAP_H} fill="rgba(14, 116, 144, 0.09)" />

      {/* Graticule longitude lines */}
      {GRATICULE_LONS.map((lon) => {
        const pt = projectEquirectangular(lon, 0, MAP_W, MAP_H);
        const isPrime = lon === 0;
        return (
          <line
            key={`lon-${lon}`}
            x1={pt.x}
            y1={0}
            x2={pt.x}
            y2={MAP_H}
            stroke={isPrime ? 'rgba(59, 130, 246, 0.55)' : 'rgba(100, 116, 139, 0.22)'}
            strokeWidth={isPrime ? 1.3 : 0.75}
            strokeDasharray={isPrime ? '5 3' : undefined}
          />
        );
      })}

      {/* Graticule latitude lines */}
      {GRATICULE_LATS.map((lat) => {
        const pt = projectEquirectangular(0, lat, MAP_W, MAP_H);
        const isEquator = lat === 0;
        return (
          <line
            key={`lat-${lat}`}
            x1={0}
            y1={pt.y}
            x2={MAP_W}
            y2={pt.y}
            stroke={isEquator ? 'rgba(234, 88, 12, 0.55)' : 'rgba(100, 116, 139, 0.22)'}
            strokeWidth={isEquator ? 1.4 : 0.75}
            strokeDasharray={isEquator ? '6 3' : undefined}
          />
        );
      })}

      {/* Landmass outlines */}
      {OUTLINES_PATHS.map((outline) => {
        const isHinted = hintContinent && outline.continent === hintContinent;
        return (
          <path
            key={outline.id}
            d={outline.d}
            fill={isHinted ? 'rgba(37, 99, 235, 0.24)' : 'rgba(100, 116, 139, 0.28)'}
            stroke={isHinted ? 'rgba(37, 99, 235, 0.68)' : 'rgba(71, 85, 105, 0.45)'}
            strokeWidth={isHinted ? 1.25 : 0.9}
            strokeLinejoin="round"
          />
        );
      })}

      {/* Continent hint bounding box */}
      {hintRect && (
        <rect
          x={hintRect.x}
          y={hintRect.y}
          width={hintRect.width}
          height={hintRect.height}
          rx={6}
          fill="rgba(37, 99, 235, 0.08)"
          stroke="rgba(37, 99, 235, 0.7)"
          strokeWidth={1.6}
          strokeDasharray="6 4"
        />
      )}

      {/* Subtle degree labels on full map */}
      {!compact && (
        <>
          <text
            x={8}
            y={MAP_H / 2 - 5}
            fontSize={9.5}
            fill="rgba(234, 88, 12, 0.85)"
            style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
          >
            0°
          </text>
          <text
            x={MAP_W / 2 + 5}
            y={12}
            fontSize={9.5}
            fill="rgba(59, 130, 246, 0.85)"
            style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
          >
            0°
          </text>
          <text
            x={8}
            y={projectEquirectangular(0, 60, MAP_W, MAP_H).y - 4}
            fontSize={8.5}
            fill="rgba(71, 85, 105, 0.72)"
            style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
          >
            60°N
          </text>
          <text
            x={8}
            y={projectEquirectangular(0, 30, MAP_W, MAP_H).y - 4}
            fontSize={8.5}
            fill="rgba(71, 85, 105, 0.72)"
            style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
          >
            30°N
          </text>
          <text
            x={8}
            y={projectEquirectangular(0, -30, MAP_W, MAP_H).y - 4}
            fontSize={8.5}
            fill="rgba(71, 85, 105, 0.72)"
            style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
          >
            30°S
          </text>
        </>
      )}

      {/* Interactive atlas markers */}
      {atlasCountries &&
        atlasCountries.map((country) => {
          const pt = projectEquirectangular(country.lon, country.lat, MAP_W, MAP_H);
          const isSelected = country.code === selectedCode;
          const label = `${getCountryName(country, localeLang)} — ${getCapitalName(country, localeLang)}`;
          return (
            <g
              key={country.code}
              role="button"
              tabIndex={0}
              aria-label={label}
              onClick={() => onSelectCountry?.(country)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectCountry?.(country);
                }
              }}
              style={{ cursor: 'pointer' }}
            >
              {isSelected && (
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={14}
                  fill="rgba(220, 38, 38, 0.18)"
                  stroke="rgba(220, 38, 38, 0.7)"
                  strokeWidth={1.5}
                />
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isSelected ? 5.5 : country.core ? 4.2 : 3.2}
                fill={isSelected ? '#dc2626' : country.core ? '#2563eb' : '#0f766e'}
                stroke="#ffffff"
                strokeWidth={1.2}
              />
            </g>
          );
        })}

      {/* Single target pin + crosshair */}
      {activePt && !atlasCountries && (
        <g>
          {!compact && (
            <>
              <line
                x1={0}
                y1={activePt.y}
                x2={MAP_W}
                y2={activePt.y}
                stroke="rgba(220, 38, 38, 0.22)"
                strokeWidth={1}
                strokeDasharray="4 4"
              />
              <line
                x1={activePt.x}
                y1={0}
                x2={activePt.x}
                y2={MAP_H}
                stroke="rgba(220, 38, 38, 0.22)"
                strokeWidth={1}
                strokeDasharray="4 4"
              />
            </>
          )}
          <circle
            cx={activePt.x}
            cy={activePt.y}
            r={compact ? 17 : 22}
            fill="rgba(220, 38, 38, 0.14)"
            stroke="rgba(220, 38, 38, 0.42)"
            strokeWidth={1.2}
          />
          <circle
            cx={activePt.x}
            cy={activePt.y}
            r={compact ? 9 : 11}
            fill="rgba(220, 38, 38, 0.24)"
          />
          <circle
            cx={activePt.x}
            cy={activePt.y}
            r={compact ? 4.8 : 5.6}
            fill="#dc2626"
            stroke="#ffffff"
            strokeWidth={1.8}
          />
        </g>
      )}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const localeLang = langKey(lang);
  const stats = useMemo(() => getDatasetStats(), []);

  const searchInputId = useId();
  const typeInputId = useId();
  const rngSeedRef = useRef(133742);
  const answerInputRef = useRef<HTMLInputElement | null>(null);

  const [tab, setTab] = useState<AppTab>('country-to-capital');
  const [region, setRegion] = useState<RegionFilter>('all');
  const [difficulty, setDifficulty] = useState<DifficultyFilter>('full96');
  const [roundLength, setRoundLength] = useState<RoundLength>(10);
  const [answerFormat, setAnswerFormat] = useState<AnswerFormat>('choice');
  const [blindMapTarget, setBlindMapTarget] = useState<AnswerKind>('country');

  // Quiz session state
  const [reviewMode, setReviewMode] = useState(false);
  const [deck, setDeck] = useState<QuizQuestion[]>(() =>
    buildQuizDeck({
      mode: 'country-to-capital',
      region: 'all',
      difficulty: 'full96',
      roundLength: 10,
      rng: createSeededRng(133742),
    }),
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [roundFinished, setRoundFinished] = useState(false);
  const [selectedChoiceCode, setSelectedChoiceCode] = useState<string | null>(null);
  const [typedValue, setTypedValue] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const [lastCheck, setLastCheck] = useState<AnswerCheckResult | null>(null);
  const [currentAnswerRecord, setCurrentAnswerRecord] = useState<AnswerRecord | null>(null);
  const [showHint, setShowHint] = useState(false);

  // Cumulative session metrics
  const [score, setScore] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [missedCodes, setMissedCodes] = useState<string[]>([]);
  const [roundHistory, setRoundHistory] = useState<AnswerRecord[]>([]);

  // Atlas state
  const [atlasView, setAtlasView] = useState<'table' | 'cards'>('table');
  const [atlasQuery, setAtlasQuery] = useState('');
  const [selectedAtlasCode, setSelectedAtlasCode] = useState<string>('VN');
  const [flashcardIndex, setFlashcardIndex] = useState(0);
  const [flashcardFlipped, setFlashcardFlipped] = useState(false);

  const activeQuizMode: QuizMode = tab === 'study-atlas' ? 'country-to-capital' : tab;
  const currentQuestion: QuizQuestion | undefined = deck[currentIndex];
  const poolPreviewCount = useMemo(
    () => filterCountries(region, difficulty).length,
    [region, difficulty],
  );

  const startDeck = useCallback(
    (opts: {
      mode: QuizMode;
      nextRegion: RegionFilter;
      nextDifficulty: DifficultyFilter;
      nextLength: RoundLength;
      nextBlindTarget: AnswerKind;
      missedOnly?: readonly string[];
    }) => {
      rngSeedRef.current = (rngSeedRef.current + 9973) >>> 0;
      const nextDeck = buildQuizDeck({
        mode: opts.mode,
        region: opts.nextRegion,
        difficulty: opts.nextDifficulty,
        roundLength: opts.missedOnly && opts.missedOnly.length > 0 ? 'all' : opts.nextLength,
        missedCodes: opts.missedOnly,
        blindMapTarget: opts.nextBlindTarget,
        rng: createSeededRng(rngSeedRef.current),
      });
      setDeck(nextDeck);
      setCurrentIndex(0);
      setRoundFinished(false);
      setSelectedChoiceCode(null);
      setTypedValue('');
      setInputError(null);
      setLastCheck(null);
      setCurrentAnswerRecord(null);
      setShowHint(false);
      setRoundHistory([]);
      setReviewMode(Boolean(opts.missedOnly && opts.missedOnly.length > 0));
    },
    [],
  );

  const handleTabChange = (nextTab: AppTab) => {
    setTab(nextTab);
    if (nextTab !== 'study-atlas') {
      startDeck({
        mode: nextTab,
        nextRegion: region,
        nextDifficulty: difficulty,
        nextLength: roundLength,
        nextBlindTarget: blindMapTarget,
      });
    }
  };

  const handleRegionChange = (nextRegion: RegionFilter) => {
    setRegion(nextRegion);
    setFlashcardIndex(0);
    setFlashcardFlipped(false);
    if (tab !== 'study-atlas') {
      startDeck({
        mode: activeQuizMode,
        nextRegion,
        nextDifficulty: difficulty,
        nextLength: roundLength,
        nextBlindTarget: blindMapTarget,
      });
    }
  };

  const handleDifficultyChange = (nextDifficulty: DifficultyFilter) => {
    setDifficulty(nextDifficulty);
    setFlashcardIndex(0);
    setFlashcardFlipped(false);
    if (tab !== 'study-atlas') {
      startDeck({
        mode: activeQuizMode,
        nextRegion: region,
        nextDifficulty,
        nextLength: roundLength,
        nextBlindTarget: blindMapTarget,
      });
    }
  };

  const handleRoundLengthChange = (nextLength: RoundLength) => {
    setRoundLength(nextLength);
    if (tab !== 'study-atlas') {
      startDeck({
        mode: activeQuizMode,
        nextRegion: region,
        nextDifficulty: difficulty,
        nextLength,
        nextBlindTarget: blindMapTarget,
      });
    }
  };

  const handleBlindTargetChange = (nextTarget: AnswerKind) => {
    setBlindMapTarget(nextTarget);
    if (tab === 'blind-map') {
      startDeck({
        mode: 'blind-map',
        nextRegion: region,
        nextDifficulty: difficulty,
        nextLength: roundLength,
        nextBlindTarget: nextTarget,
      });
    }
  };

  const handleNewRound = () => {
    setScore(0);
    setAnsweredCount(0);
    setStreak(0);
    setBestStreak(0);
    startDeck({
      mode: activeQuizMode,
      nextRegion: region,
      nextDifficulty: difficulty,
      nextLength: roundLength,
      nextBlindTarget: blindMapTarget,
    });
  };

  const handleStartReviewMissed = () => {
    if (missedCodes.length === 0) return;
    const modeToUse: QuizMode = tab === 'study-atlas' ? 'country-to-capital' : tab;
    if (tab === 'study-atlas') setTab(modeToUse);
    startDeck({
      mode: modeToUse,
      nextRegion: region,
      nextDifficulty: difficulty,
      nextLength: 'all',
      nextBlindTarget: blindMapTarget,
      missedOnly: missedCodes,
    });
  };

  const recordOutcome = useCallback(
    (question: QuizQuestion, userAnswer: string, correct: boolean, exact: boolean, skipped: boolean) => {
      const rec: AnswerRecord = { question, userAnswer, correct, exact, skipped };
      setCurrentAnswerRecord(rec);
      setRoundHistory((prev) => [...prev, rec]);
      setAnsweredCount((prev) => prev + 1);

      if (correct) {
        setScore((prev) => prev + 1);
        setStreak((prev) => {
          const next = prev + 1;
          setBestStreak((best) => Math.max(best, next));
          return next;
        });
        setMissedCodes((prev) => {
          if (!reviewMode) return prev;
          return prev.filter((code) => code !== question.country.code);
        });
      } else {
        setStreak(0);
        setMissedCodes((prev) =>
          prev.includes(question.country.code) ? prev : [...prev, question.country.code],
        );
      }
    },
    [reviewMode],
  );

  const handleChoiceSelect = useCallback(
    (option: CountryEntry) => {
      if (!currentQuestion || currentAnswerRecord) return;
      const isCorrect = option.code === currentQuestion.country.code;
      setSelectedChoiceCode(option.code);
      setInputError(null);
      const label =
        currentQuestion.answerKind === 'capital'
          ? getCapitalName(option, localeLang)
          : getCountryName(option, localeLang);
      setLastCheck({
        correct: isCorrect,
        exact: isCorrect,
        empty: false,
        matchedText: label,
        distance: isCorrect ? 0 : 1,
        threshold: 0,
      });
      recordOutcome(currentQuestion, label, isCorrect, isCorrect, false);
    },
    [currentQuestion, currentAnswerRecord, localeLang, recordOutcome],
  );

  const handleTypeSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!currentQuestion || currentAnswerRecord) return;
    const result = checkAnswer(typedValue, currentQuestion.country, currentQuestion.answerKind, localeLang);
    if (result.empty) {
      setInputError(ui.errEmptyAnswer);
      return;
    }
    setInputError(null);
    setLastCheck(result);
    recordOutcome(currentQuestion, typedValue.trim(), result.correct, result.exact, false);
  };

  const handleSkipReveal = () => {
    if (!currentQuestion || currentAnswerRecord) return;
    setInputError(null);
    setLastCheck({
      correct: false,
      exact: false,
      empty: false,
      matchedText:
        currentQuestion.answerKind === 'capital'
          ? getCapitalName(currentQuestion.country, localeLang)
          : getCountryName(currentQuestion.country, localeLang),
      distance: 1,
      threshold: 0,
    });
    recordOutcome(currentQuestion, '—', false, false, true);
  };

  const handleAdvance = useCallback(() => {
    if (currentIndex + 1 >= deck.length) {
      setRoundFinished(true);
      return;
    }
    setCurrentIndex((prev) => prev + 1);
    setSelectedChoiceCode(null);
    setTypedValue('');
    setInputError(null);
    setLastCheck(null);
    setCurrentAnswerRecord(null);
    setShowHint(false);
    setTimeout(() => {
      if (answerFormat === 'type') {
        answerInputRef.current?.focus();
      }
    }, 0);
  }, [currentIndex, deck.length, answerFormat]);

  // Keyboard shortcuts for quiz flow (1-4 pick option, Enter advances after answering)
  useEffect(() => {
    if (tab === 'study-atlas' || roundFinished || !currentQuestion) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName ?? '';
      const isEditable = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if (!currentAnswerRecord && answerFormat === 'choice' && !isEditable) {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < currentQuestion.options.length && ['1', '2', '3', '4'].includes(e.key)) {
          e.preventDefault();
          handleChoiceSelect(currentQuestion.options[idx]);
        }
      } else if (currentAnswerRecord && e.key === 'Enter' && !isEditable) {
        e.preventDefault();
        handleAdvance();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [tab, roundFinished, currentQuestion, currentAnswerRecord, answerFormat, handleChoiceSelect, handleAdvance]);

  // Atlas data
  const atlasFiltered = useMemo(
    () => searchAtlas(atlasQuery, region, difficulty),
    [atlasQuery, region, difficulty],
  );

  const selectedAtlasCountry = useMemo(() => {
    const match = atlasFiltered.find((c) => c.code === selectedAtlasCode);
    return match ?? atlasFiltered[0] ?? getCountryByCode(selectedAtlasCode) ?? COUNTRIES[0];
  }, [atlasFiltered, selectedAtlasCode]);

  const activeFlashcard = atlasFiltered[flashcardIndex] ?? atlasFiltered[0];

  const accuracyFraction = calculateAccuracyFraction(score, answeredCount);
  const roundCorrectCount = useMemo(() => {
    const nums: number[] = roundHistory.map((r) => (r.correct ? 1 : 0));
    return nums.reduce((acc, n) => acc + n, 0);
  }, [roundHistory]);
  const roundAccuracy = calculateAccuracyFraction(roundCorrectCount, roundHistory.length);
  const roundMissed: AnswerRecord[] = roundHistory.filter((r) => !r.correct);

  const summaryText = useMemo(() => {
    const missedLabels = roundMissed.map(
      (r) => `${getCountryName(r.question.country, localeLang)} (${getCapitalName(r.question.country, localeLang)})`,
    );
    return buildSessionSummaryText({
      title: ui.summaryTitle,
      modeLabel: ui[TAB_LABEL_KEYS[activeQuizMode]],
      score: roundCorrectCount,
      total: roundHistory.length,
      accuracyText: formatPercent(lang, roundAccuracy),
      bestStreak,
      bestStreakLabel: ui.summaryBestStreakLabel,
      reviewLabel: ui.summaryReviewLabel,
      missedLabels,
    });
  }, [ui, activeQuizMode, roundCorrectCount, roundHistory.length, lang, roundAccuracy, bestStreak, roundMissed, localeLang]);

  const promptText = useMemo(() => {
    if (!currentQuestion) return '';
    if (tab === 'country-to-capital') return ui.promptCountryToCapital;
    if (tab === 'capital-to-country') return ui.promptCapitalToCountry;
    return currentQuestion.answerKind === 'capital'
      ? ui.promptBlindMapCapital
      : ui.promptBlindMapCountry;
  }, [tab, currentQuestion, ui]);

  const hintInfo = useMemo(() => {
    if (!currentQuestion) return undefined;
    return buildHint(currentQuestion.country, currentQuestion.answerKind, localeLang);
  }, [currentQuestion, localeLang]);

  const progressPct = deck.length > 0 ? Math.min(100, ((currentIndex + (currentAnswerRecord ? 1 : 0)) / deck.length) * 100) : 0;

  return (
    <div className="stack" dir={dir} style={{ gap: '1.1rem' }}>
      {/* Mode Navigation Tabs */}
      <div
        role="tablist"
        aria-label={ui.modeTabsAria}
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: '0.5rem',
        }}
      >
        {(['country-to-capital', 'capital-to-country', 'blind-map', 'study-atlas'] as const).map(
          (modeKey) => {
            const active = tab === modeKey;
            const Icon =
              modeKey === 'country-to-capital'
                ? IconArrowsExchange
                : modeKey === 'capital-to-country'
                  ? IconWorld
                  : modeKey === 'blind-map'
                    ? IconMapPin
                    : IconTable;
            return (
              <button
                key={modeKey}
                type="button"
                role="tab"
                aria-selected={active}
                className={active ? 'btn primary' : 'btn'}
                onClick={() => handleTabChange(modeKey)}
                style={{ justifyContent: 'center', gap: '0.45rem', minHeight: '2.65rem' }}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{ui[TAB_LABEL_KEYS[modeKey]]}</span>
              </button>
            );
          },
        )}
      </div>

      {/* Live Session Telemetry */}
      {tab !== 'study-atlas' && (
        <div
          className="panel"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(112px, 1fr))',
            gap: '0.75rem',
            alignItems: 'center',
          }}
        >
          <div className="stat">
            <span className="meta">{ui.statScore}</span>
            <strong style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
              {score} / {answeredCount}
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statAccuracy}</span>
            <strong style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
              {formatPercent(lang, accuracyFraction)}
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statStreak}</span>
            <strong
              style={{
                fontVariantNumeric: 'tabular-nums',
                direction: 'ltr',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
              }}
            >
              {streak >= 3 ? (
                <IconStarFilled size={16} aria-hidden="true" style={{ color: '#f59e0b' }} />
              ) : (
                <IconStar size={16} aria-hidden="true" />
              )}
              {streak}
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statBestStreak}</span>
            <strong style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
              {bestStreak}
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statMissed}</span>
            <div className="row" style={{ gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <strong style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                {missedCodes.length}
              </strong>
              {missedCodes.length > 0 && (
                <button
                  type="button"
                  className="btn"
                  onClick={handleStartReviewMissed}
                  style={{ padding: '0.28rem 0.6rem', fontSize: '0.82rem' }}
                >
                  <IconRefresh size={14} aria-hidden="true" />
                  {ui.reviewMissedBtn}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Controls & Filters Panel */}
      <div className="panel stack" style={{ gap: '0.85rem' }}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <span
            className="row"
            style={{ gap: '0.4rem', alignItems: 'center', fontWeight: 600 }}
          >
            <IconAdjustments size={17} aria-hidden="true" />
            {ui.settingsHeading}
          </span>
          <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {ui.datasetSummaryLabel}: {poolPreviewCount} / {stats.total}
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
            gap: '0.75rem',
          }}
        >
          <label className="stack" style={{ gap: '0.3rem' }}>
            <span className="meta">{ui.regionLabel}</span>
            <select
              value={region}
              onChange={(e) => handleRegionChange(e.target.value as RegionFilter)}
            >
              {REGION_FILTERS.map((r) => (
                <option key={r} value={r}>
                  {ui[REGION_LABEL_KEYS[r]]}
                </option>
              ))}
            </select>
          </label>

          <label className="stack" style={{ gap: '0.3rem' }}>
            <span className="meta">{ui.difficultyLabel}</span>
            <select
              value={difficulty}
              onChange={(e) => handleDifficultyChange(e.target.value as DifficultyFilter)}
            >
              <option value="core40">{ui.difficultyCore40}</option>
              <option value="full96">{ui.difficultyFull96}</option>
            </select>
          </label>

          {tab !== 'study-atlas' && (
            <>
              <label className="stack" style={{ gap: '0.3rem' }}>
                <span className="meta">{ui.roundLengthLabel}</span>
                <select
                  value={String(roundLength)}
                  onChange={(e) => {
                    const val = e.target.value === 'all' ? 'all' : (Number(e.target.value) as 10 | 20);
                    handleRoundLengthChange(val);
                  }}
                >
                  {ROUND_LENGTHS.map((len) => (
                    <option key={String(len)} value={String(len)}>
                      {len === 'all' ? ui.roundAll : len === 10 ? ui.round10 : ui.round20}
                    </option>
                  ))}
                </select>
              </label>

              <label className="stack" style={{ gap: '0.3rem' }}>
                <span className="meta">{ui.answerFormatLabel}</span>
                <select
                  value={answerFormat}
                  onChange={(e) => {
                    const nextFmt = e.target.value as AnswerFormat;
                    setAnswerFormat(nextFmt);
                    setInputError(null);
                  }}
                >
                  <option value="choice">{ui.formatChoice}</option>
                  <option value="type">{ui.formatType}</option>
                </select>
              </label>

              {tab === 'blind-map' && (
                <label className="stack" style={{ gap: '0.3rem' }}>
                  <span className="meta">{ui.blindTargetLabel}</span>
                  <select
                    value={blindMapTarget}
                    onChange={(e) => handleBlindTargetChange(e.target.value as AnswerKind)}
                  >
                    <option value="country">{ui.targetCountry}</option>
                    <option value="capital">{ui.targetCapital}</option>
                  </select>
                </label>
              )}
            </>
          )}
        </div>
      </div>

      {/* QUIZ MODES */}
      {tab !== 'study-atlas' && (
        <>
          {deck.length === 0 ? (
            <div className="panel" role="alert">
              <div className="row" style={{ gap: '0.5rem', alignItems: 'center' }}>
                <IconAlertTriangle size={18} aria-hidden="true" />
                <span>{ui.errNoCountries}</span>
              </div>
            </div>
          ) : roundFinished ? (
            /* ROUND SUMMARY CARD */
            <section className="panel stack" style={{ gap: '1rem' }}>
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div className="stack" style={{ gap: '0.2rem' }}>
                  <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                    <IconCircleCheck size={22} aria-hidden="true" style={{ color: '#16a34a' }} />
                    {ui.resultsHeading}
                  </h2>
                  <p className="meta" style={{ margin: 0 }}>
                    {roundAccuracy === 1
                      ? ui.resultsPerfect
                      : roundAccuracy >= 0.7
                        ? ui.resultsGreat
                        : ui.resultsKeepGoing}
                  </p>
                </div>
                <Copy text={summaryText} common={common}>
                  {ui.copySummaryBtn}
                </Copy>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                  gap: '0.75rem',
                }}
              >
                <div className="stat panel">
                  <span className="meta">{ui.statScore}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                    {roundCorrectCount} / {roundHistory.length}
                  </strong>
                </div>
                <div className="stat panel">
                  <span className="meta">{ui.statAccuracy}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                    {formatPercent(lang, roundAccuracy)}
                  </strong>
                </div>
                <div className="stat panel">
                  <span className="meta">{ui.statBestStreak}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                    {bestStreak}
                  </strong>
                </div>
                <div className="stat panel">
                  <span className="meta">{ui.statMissed}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                    {roundMissed.length}
                  </strong>
                </div>
              </div>

              <div className="stack" style={{ gap: '0.5rem' }}>
                <h3 style={{ margin: 0 }}>{ui.missedListHeading}</h3>
                {roundMissed.length === 0 ? (
                  <p className="meta" style={{ margin: 0 }}>
                    {ui.allClearText}
                  </p>
                ) : (
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>{ui.colCode}</th>
                          <th>{ui.colCountry}</th>
                          <th>{ui.colCapital}</th>
                          <th>{ui.colContinent}</th>
                          <th>{ui.colCoords}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {roundMissed.map((rec) => (
                          <tr key={`${rec.question.id}-miss`}>
                            <td>
                              <code className="output" dir="ltr">
                                {rec.question.country.code}
                              </code>
                            </td>
                            <td>{getCountryName(rec.question.country, localeLang)}</td>
                            <td>{getCapitalName(rec.question.country, localeLang)}</td>
                            <td>{ui[CONTINENT_LABEL_KEYS[rec.question.country.continent]]}</td>
                            <td style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                              {formatCoordinateLabel(
                                rec.question.country.lat,
                                rec.question.country.lon,
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button type="button" className="btn primary" onClick={handleNewRound}>
                  <IconPlayerPlay size={18} aria-hidden="true" />
                  {ui.playAgainBtn}
                </button>
                {missedCodes.length > 0 && (
                  <button type="button" className="btn" onClick={handleStartReviewMissed}>
                    <IconRefresh size={18} aria-hidden="true" />
                    {ui.reviewMissedBtn} ({missedCodes.length})
                  </button>
                )}
              </div>
            </section>
          ) : (
            /* ACTIVE QUESTION CARD */
            currentQuestion && (
              <section className="panel stack" style={{ gap: '1rem' }}>
                {/* Progress Header */}
                <div className="stack" style={{ gap: '0.45rem' }}>
                  <div
                    className="row"
                    style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}
                  >
                    <div className="row" style={{ alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {ui.progressLabel} {currentIndex + 1} / {deck.length}
                      </strong>
                      {reviewMode && (
                        <span
                          className="meta"
                          style={{
                            padding: '0.18rem 0.55rem',
                            borderRadius: '999px',
                            border: '1px solid rgba(234, 88, 12, 0.5)',
                            background: 'rgba(234, 88, 12, 0.12)',
                            fontWeight: 600,
                          }}
                        >
                          {ui.reviewDeckBadge}
                        </span>
                      )}
                    </div>
                    <div className="row" style={{ gap: '0.45rem', flexWrap: 'wrap' }}>
                      {reviewMode && (
                        <button
                          type="button"
                          className="btn"
                          onClick={handleNewRound}
                          style={{ padding: '0.32rem 0.65rem', fontSize: '0.84rem' }}
                        >
                          {ui.exitReviewBtn}
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn"
                        onClick={handleNewRound}
                        style={{ padding: '0.32rem 0.65rem', fontSize: '0.84rem' }}
                      >
                        <IconRefresh size={15} aria-hidden="true" />
                        {ui.newRoundBtn}
                      </button>
                    </div>
                  </div>
                  <div
                    aria-hidden="true"
                    style={{
                      width: '100%',
                      height: '6px',
                      borderRadius: '999px',
                      background: 'rgba(100, 116, 139, 0.2)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${progressPct}%`,
                        height: '100%',
                        borderRadius: '999px',
                        background: 'var(--accent, #2563eb)',
                        transition: 'width 180ms ease',
                      }}
                    />
                  </div>
                </div>

                {/* Question Prompt */}
                <div className="stack" style={{ gap: '0.75rem' }}>
                  <p className="meta" style={{ margin: 0, fontWeight: 600 }}>
                    {promptText}
                  </p>

                  {tab === 'blind-map' ? (
                    <div className="stack" style={{ gap: '0.5rem' }}>
                      <WorldMapSvg
                        ariaLabel={ui.blindMapAria}
                        activeCountry={currentQuestion.country}
                        hintContinent={showHint || currentAnswerRecord ? currentQuestion.country.continent : undefined}
                        lang={lang}
                      />
                      <div
                        className="row"
                        style={{ gap: '1rem', flexWrap: 'wrap', fontSize: '0.82rem' }}
                      >
                        <span className="row" style={{ gap: '0.35rem', alignItems: 'center' }}>
                          <span
                            aria-hidden="true"
                            style={{
                              width: 10,
                              height: 10,
                              borderRadius: '50%',
                              background: '#dc2626',
                              display: 'inline-block',
                            }}
                          />
                          {ui.mapLegendPin}
                        </span>
                        <span className="row" style={{ gap: '0.35rem', alignItems: 'center' }}>
                          <span
                            aria-hidden="true"
                            style={{
                              width: 14,
                              height: 2,
                              background: 'rgba(234, 88, 12, 0.75)',
                              display: 'inline-block',
                            }}
                          />
                          {ui.mapLegendEquator}
                        </span>
                        <span className="row" style={{ gap: '0.35rem', alignItems: 'center' }}>
                          <span
                            aria-hidden="true"
                            style={{
                              width: 14,
                              height: 2,
                              background: 'rgba(59, 130, 246, 0.75)',
                              display: 'inline-block',
                            }}
                          />
                          {ui.mapLegendPrime}
                        </span>
                        {showHint && (
                          <span className="row" style={{ gap: '0.35rem', alignItems: 'center' }}>
                            <span
                              aria-hidden="true"
                              style={{
                                width: 12,
                                height: 10,
                                border: '1.5px dashed rgba(37, 99, 235, 0.8)',
                                background: 'rgba(37, 99, 235, 0.16)',
                                display: 'inline-block',
                              }}
                            />
                            {ui.mapLegendHintBox}: {ui[CONTINENT_LABEL_KEYS[currentQuestion.country.continent]]}
                          </span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div
                      className="row"
                      style={{
                        alignItems: 'center',
                        gap: '0.85rem',
                        padding: '0.9rem 1rem',
                        borderRadius: '0.8rem',
                        border: '1px solid var(--border, rgba(120, 140, 165, 0.28))',
                        background: 'var(--bg-subtle, rgba(100, 116, 139, 0.06))',
                        flexWrap: 'wrap',
                      }}
                    >
                      {tab === 'country-to-capital' ? (
                        <code
                          className="output"
                          dir="ltr"
                          style={{ fontSize: '1rem', fontWeight: 700, padding: '0.35rem 0.65rem' }}
                        >
                          {currentQuestion.country.code}
                        </code>
                      ) : (
                        <IconMapPin size={26} aria-hidden="true" style={{ color: '#dc2626' }} />
                      )}
                      <h2 style={{ margin: 0, fontSize: 'clamp(1.35rem, 3.2vw, 1.9rem)' }}>
                        {tab === 'country-to-capital'
                          ? getCountryName(currentQuestion.country, localeLang)
                          : getCapitalName(currentQuestion.country, localeLang)}
                      </h2>
                    </div>
                  )}
                </div>

                {/* Hint Drawer & Action */}
                <div className="stack" style={{ gap: '0.6rem' }}>
                  <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setShowHint((prev) => !prev)}
                      style={{ padding: '0.35rem 0.7rem', fontSize: '0.86rem' }}
                    >
                      <IconEye size={16} aria-hidden="true" />
                      {showHint ? ui.hintHideBtn : ui.hintBtn}
                    </button>
                    {!currentAnswerRecord && (
                      <button
                        type="button"
                        className="btn"
                        onClick={handleSkipReveal}
                        style={{ padding: '0.35rem 0.7rem', fontSize: '0.86rem' }}
                      >
                        {ui.skipQuestionBtn}
                      </button>
                    )}
                  </div>

                  {showHint && hintInfo && (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))',
                        gap: '0.55rem',
                        padding: '0.7rem 0.85rem',
                        borderRadius: '0.65rem',
                        border: '1px solid rgba(37, 99, 235, 0.35)',
                        background: 'rgba(37, 99, 235, 0.08)',
                      }}
                    >
                      <div className="stat">
                        <span className="meta">{ui.hintFirstLetter}</span>
                        <strong dir="ltr">{hintInfo.firstLetter}</strong>
                      </div>
                      <div className="stat">
                        <span className="meta">{ui.hintLength}</span>
                        <strong style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                          {hintInfo.letterCount}
                        </strong>
                      </div>
                      <div className="stat">
                        <span className="meta">{ui.hintContinent}</span>
                        <strong>{ui[CONTINENT_LABEL_KEYS[hintInfo.continent]]}</strong>
                      </div>
                      <div className="stat">
                        <span className="meta">{ui.hintCurrency}</span>
                        <code className="output" dir="ltr">
                          {hintInfo.currency}
                        </code>
                      </div>
                      <div className="stat">
                        <span className="meta">{ui.hintCoords}</span>
                        <strong style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr', fontSize: '0.88rem' }}>
                          {hintInfo.coordinates}
                        </strong>
                      </div>
                    </div>
                  )}
                </div>

                {/* Answer Input Area */}
                {answerFormat === 'choice' ? (
                  <div className="stack" style={{ gap: '0.55rem' }}>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                        gap: '0.6rem',
                      }}
                    >
                      {currentQuestion.options.map((opt, idx) => {
                        const label =
                          currentQuestion.answerKind === 'capital'
                            ? getCapitalName(opt, localeLang)
                            : getCountryName(opt, localeLang);
                        const isCorrectOpt = opt.code === currentQuestion.country.code;
                        const isPicked = selectedChoiceCode === opt.code;
                        const revealed = Boolean(currentAnswerRecord);

                        let borderColor: string | undefined;
                        let bgColor: string | undefined;
                        if (revealed) {
                          if (isCorrectOpt) {
                            borderColor = '#16a34a';
                            bgColor = 'rgba(22, 163, 74, 0.14)';
                          } else if (isPicked && !isCorrectOpt) {
                            borderColor = '#dc2626';
                            bgColor = 'rgba(220, 38, 38, 0.14)';
                          }
                        }

                        return (
                          <button
                            key={opt.code}
                            type="button"
                            className="btn"
                            disabled={revealed}
                            onClick={() => handleChoiceSelect(opt)}
                            style={{
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              textAlign: 'start',
                              minHeight: '3.1rem',
                              padding: '0.65rem 0.85rem',
                              borderColor,
                              background: bgColor,
                              opacity: revealed && !isCorrectOpt && !isPicked ? 0.65 : 1,
                            }}
                          >
                            <span className="row" style={{ gap: '0.55rem', alignItems: 'center' }}>
                              <code
                                className="output"
                                dir="ltr"
                                style={{ fontSize: '0.78rem', padding: '0.12rem 0.4rem' }}
                              >
                                {idx + 1}
                              </code>
                              <span style={{ fontWeight: isCorrectOpt && revealed ? 700 : 500 }}>
                                {label}
                              </span>
                            </span>
                            {revealed && isCorrectOpt && (
                              <IconCheck size={18} aria-hidden="true" style={{ color: '#16a34a' }} />
                            )}
                            {revealed && isPicked && !isCorrectOpt && (
                              <IconX size={18} aria-hidden="true" style={{ color: '#dc2626' }} />
                            )}
                          </button>
                        );
                      })}
                    </div>
                    <p className="meta" style={{ margin: 0, fontSize: '0.82rem' }}>
                      <IconInfoCircle
                        size={14}
                        aria-hidden="true"
                        style={{ verticalAlign: '-2px', marginInlineEnd: '0.3rem' }}
                      />
                      {ui.choiceShortcutHint}
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleTypeSubmit} className="stack" style={{ gap: '0.55rem' }}>
                    <div className="row" style={{ gap: '0.55rem', flexWrap: 'wrap' }}>
                      <label htmlFor={typeInputId} style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0,0,0,0)' }}>
                        {currentQuestion.answerKind === 'capital'
                          ? ui.typePlaceholderCapital
                          : ui.typePlaceholderCountry}
                      </label>
                      <input
                        id={typeInputId}
                        ref={answerInputRef}
                        type="text"
                        value={typedValue}
                        disabled={Boolean(currentAnswerRecord)}
                        placeholder={
                          currentQuestion.answerKind === 'capital'
                            ? ui.typePlaceholderCapital
                            : ui.typePlaceholderCountry
                        }
                        onChange={(e) => {
                          setTypedValue(e.target.value);
                          if (inputError) setInputError(null);
                        }}
                        autoComplete="off"
                        style={{ flex: '1 1 220px', minHeight: '2.7rem' }}
                      />
                      <button
                        type="submit"
                        className="btn primary"
                        disabled={Boolean(currentAnswerRecord)}
                        style={{ minHeight: '2.7rem' }}
                      >
                        <IconCheck size={18} aria-hidden="true" />
                        {ui.submitAnswerBtn}
                      </button>
                    </div>
                    {inputError && (
                      <div role="alert" className="row" style={{ gap: '0.4rem', alignItems: 'center', color: '#dc2626' }}>
                        <IconAlertTriangle size={16} aria-hidden="true" />
                        <span>{inputError}</span>
                      </div>
                    )}
                    <p className="meta" style={{ margin: 0, fontSize: '0.82rem' }}>
                      <IconInfoCircle
                        size={14}
                        aria-hidden="true"
                        style={{ verticalAlign: '-2px', marginInlineEnd: '0.3rem' }}
                      />
                      {ui.typeShortcutHint}
                    </p>
                  </form>
                )}

                {/* Instant Rich Feedback Banner */}
                {currentAnswerRecord && lastCheck && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="split"
                    style={{
                      gap: '1rem',
                      padding: '0.9rem 1rem',
                      borderRadius: '0.8rem',
                      border: `1px solid ${currentAnswerRecord.correct ? 'rgba(22, 163, 74, 0.5)' : 'rgba(220, 38, 38, 0.5)'}`,
                      background: currentAnswerRecord.correct
                        ? 'rgba(22, 163, 74, 0.1)'
                        : 'rgba(220, 38, 38, 0.08)',
                      alignItems: 'center',
                    }}
                  >
                    <div className="stack" style={{ gap: '0.45rem' }}>
                      <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
                        {currentAnswerRecord.correct ? (
                          <IconSparkles size={20} aria-hidden="true" style={{ color: '#16a34a' }} />
                        ) : (
                          <IconAlertTriangle size={20} aria-hidden="true" style={{ color: '#dc2626' }} />
                        )}
                        <strong>
                          {currentAnswerRecord.correct
                            ? currentAnswerRecord.exact
                              ? ui.feedbackCorrect
                              : ui.feedbackCorrectFuzzy
                            : ui.feedbackWrong}
                        </strong>
                      </div>

                      {!currentAnswerRecord.correct && !currentAnswerRecord.skipped && (
                        <div className="meta">
                          {ui.feedbackYourAnswer}: <strong>{currentAnswerRecord.userAnswer}</strong>
                        </div>
                      )}

                      <div>
                        <span className="meta">{ui.feedbackOfficialPair}: </span>
                        <strong>
                          {getCountryName(currentQuestion.country, localeLang)} —{' '}
                          {getCapitalName(currentQuestion.country, localeLang)}
                        </strong>
                      </div>

                      <div className="meta">
                        {localeLang === 'vi'
                          ? `${currentQuestion.country.nameEn} / ${currentQuestion.country.capitalEn}`
                          : `${currentQuestion.country.nameVi} / ${currentQuestion.country.capitalVi}`}
                      </div>

                      <div className="row" style={{ gap: '0.65rem', flexWrap: 'wrap', fontSize: '0.84rem' }}>
                        <span>{ui[CONTINENT_LABEL_KEYS[currentQuestion.country.continent]]}</span>
                        <span>·</span>
                        <span>{currentQuestion.country.subregion}</span>
                        <span>·</span>
                        <code className="output" dir="ltr">
                          {currentQuestion.country.currency}
                        </code>
                        <span>·</span>
                        <span style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                          {formatCoordinateLabel(
                            currentQuestion.country.lat,
                            currentQuestion.country.lon,
                          )}
                        </span>
                      </div>

                      {currentQuestion.country.altCapitals.length > 0 && (
                        <div className="meta" style={{ fontSize: '0.82rem' }}>
                          {ui.feedbackAlternateLabel}: {currentQuestion.country.altCapitals.join(', ')}
                        </div>
                      )}

                      <div className="actions" style={{ marginTop: '0.25rem' }}>
                        <button type="button" className="btn primary" onClick={handleAdvance}>
                          <IconPlayerPlay size={17} aria-hidden="true" />
                          {currentIndex + 1 >= deck.length ? ui.finishRoundBtn : ui.nextQuestionBtn}
                        </button>
                      </div>
                    </div>

                    {tab !== 'blind-map' && (
                      <div style={{ width: '100%', maxWidth: '280px' }}>
                        <div className="meta" style={{ marginBottom: '0.25rem', fontSize: '0.8rem' }}>
                          {ui.feedbackLocationLabel}
                        </div>
                        <WorldMapSvg
                          ariaLabel={ui.miniMapAria}
                          activeCountry={currentQuestion.country}
                          hintContinent={currentQuestion.country.continent}
                          compact
                          lang={lang}
                        />
                      </div>
                    )}
                  </div>
                )}
              </section>
            )
          )}
        </>
      )}

      {/* STUDY ATLAS MODE */}
      {tab === 'study-atlas' && (
        <section className="stack" style={{ gap: '1rem' }}>
          <div className="panel stack" style={{ gap: '0.85rem' }}>
            <div
              className="row"
              style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem' }}
            >
              <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconWorld size={22} aria-hidden="true" />
                {ui.atlasHeading}
              </h2>
              <div className="row" style={{ gap: '0.45rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={atlasView === 'table' ? 'btn primary' : 'btn'}
                  onClick={() => setAtlasView('table')}
                >
                  <IconTable size={16} aria-hidden="true" />
                  {ui.atlasViewTable}
                </button>
                <button
                  type="button"
                  className={atlasView === 'cards' ? 'btn primary' : 'btn'}
                  onClick={() => {
                    setAtlasView('cards');
                    setFlashcardIndex(0);
                    setFlashcardFlipped(false);
                  }}
                >
                  <IconArrowsExchange size={16} aria-hidden="true" />
                  {ui.atlasViewCards}
                </button>
              </div>
            </div>

            <div className="row" style={{ gap: '0.55rem', flexWrap: 'wrap', alignItems: 'end' }}>
              <label htmlFor={searchInputId} className="stack" style={{ flex: '1 1 240px', gap: '0.3rem' }}>
                <span className="meta">{ui.atlasSearchLabel}</span>
                <input
                  id={searchInputId}
                  type="search"
                  value={atlasQuery}
                  placeholder={ui.atlasSearchPlaceholder}
                  onChange={(e) => {
                    setAtlasQuery(e.target.value);
                    setFlashcardIndex(0);
                    setFlashcardFlipped(false);
                  }}
                />
              </label>
              {atlasQuery && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setAtlasQuery('');
                    setFlashcardIndex(0);
                  }}
                >
                  {ui.atlasClearBtn}
                </button>
              )}
              <span className="meta" style={{ paddingBottom: '0.55rem', fontVariantNumeric: 'tabular-nums' }}>
                {atlasFiltered.length} {ui.atlasCountSuffix}
              </span>
            </div>

            {/* Interactive World Overview Pin Map */}
            <WorldMapSvg
              ariaLabel={ui.atlasMapAria}
              atlasCountries={atlasFiltered}
              selectedCode={selectedAtlasCountry?.code}
              onSelectCountry={(country) => {
                setSelectedAtlasCode(country.code);
                const idx = atlasFiltered.findIndex((c) => c.code === country.code);
                if (idx >= 0) {
                  setFlashcardIndex(idx);
                  setFlashcardFlipped(false);
                }
              }}
              lang={lang}
            />

            {selectedAtlasCountry && atlasFiltered.length > 0 && (
              <div
                className="row"
                style={{
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.65rem',
                  padding: '0.7rem 0.9rem',
                  borderRadius: '0.65rem',
                  border: '1px solid var(--border, rgba(120, 140, 165, 0.25))',
                  background: 'var(--bg-subtle, rgba(100, 116, 139, 0.06))',
                }}
              >
                <div className="row" style={{ gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <span className="meta">{ui.selectedPinHeading}:</span>
                  <code className="output" dir="ltr">
                    {selectedAtlasCountry.code}
                  </code>
                  <strong>
                    {getCountryName(selectedAtlasCountry, localeLang)} —{' '}
                    {getCapitalName(selectedAtlasCountry, localeLang)}
                  </strong>
                  <span className="meta">
                    ({localeLang === 'vi'
                      ? `${selectedAtlasCountry.nameEn} / ${selectedAtlasCountry.capitalEn}`
                      : `${selectedAtlasCountry.nameVi} / ${selectedAtlasCountry.capitalVi}`})
                  </span>
                </div>
                <div className="row" style={{ gap: '0.6rem', alignItems: 'center', fontSize: '0.84rem' }}>
                  <span>{ui[CONTINENT_LABEL_KEYS[selectedAtlasCountry.continent]]}</span>
                  <code className="output" dir="ltr">
                    {selectedAtlasCountry.currency}
                  </code>
                  <span style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                    {formatCoordinateLabel(selectedAtlasCountry.lat, selectedAtlasCountry.lon)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {atlasFiltered.length === 0 ? (
            <div className="panel" role="status">
              {ui.atlasEmpty}
            </div>
          ) : atlasView === 'table' ? (
            <div className="panel table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colCode}</th>
                    <th>{ui.colCountry}</th>
                    <th>{ui.colCapital}</th>
                    <th>{ui.colContinent}</th>
                    <th>{ui.colCurrency}</th>
                    <th>{ui.colCoords}</th>
                    <th>{ui.colTier}</th>
                  </tr>
                </thead>
                <tbody>
                  {atlasFiltered.map((c) => {
                    const isSelected = c.code === selectedAtlasCountry?.code;
                    return (
                      <tr
                        key={c.code}
                        onClick={() => setSelectedAtlasCode(c.code)}
                        style={{
                          cursor: 'pointer',
                          background: isSelected ? 'rgba(37, 99, 235, 0.08)' : undefined,
                        }}
                      >
                        <td>
                          <code className="output" dir="ltr">
                            {c.code}
                          </code>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{getCountryName(c, localeLang)}</div>
                          <div className="meta" style={{ fontSize: '0.78rem' }}>
                            {localeLang === 'vi' ? c.nameEn : c.nameVi}
                          </div>
                        </td>
                        <td>
                          <div>{getCapitalName(c, localeLang)}</div>
                          <div className="meta" style={{ fontSize: '0.78rem' }}>
                            {localeLang === 'vi' ? c.capitalEn : c.capitalVi}
                          </div>
                        </td>
                        <td>{ui[CONTINENT_LABEL_KEYS[c.continent]]}</td>
                        <td>
                          <code className="output" dir="ltr">
                            {c.currency}
                          </code>
                        </td>
                        <td style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                          {formatCoordinateLabel(c.lat, c.lon)}
                        </td>
                        <td>{c.core ? ui.tierCore : ui.tierExtended}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            activeFlashcard && (
              <div className="panel stack" style={{ gap: '1rem', alignItems: 'center' }}>
                <div className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {flashcardIndex + 1} / {atlasFiltered.length} ·{' '}
                  {flashcardFlipped ? ui.cardShowCapital : ui.cardShowCountry}
                </div>

                <button
                  type="button"
                  className="panel"
                  onClick={() => setFlashcardFlipped((prev) => !prev)}
                  style={{
                    width: '100%',
                    maxWidth: '560px',
                    minHeight: '210px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    alignItems: 'center',
                    gap: '0.65rem',
                    cursor: 'pointer',
                    textAlign: 'center',
                    borderColor: flashcardFlipped ? '#16a34a' : 'var(--accent, #2563eb)',
                    background: flashcardFlipped
                      ? 'rgba(22, 163, 74, 0.08)'
                      : 'rgba(37, 99, 235, 0.06)',
                  }}
                >
                  <code className="output" dir="ltr">
                    {activeFlashcard.code}
                  </code>
                  <h2 style={{ margin: 0, fontSize: 'clamp(1.5rem, 4vw, 2.1rem)' }}>
                    {flashcardFlipped
                      ? getCapitalName(activeFlashcard, localeLang)
                      : getCountryName(activeFlashcard, localeLang)}
                  </h2>
                  <div className="meta">
                    {flashcardFlipped
                      ? localeLang === 'vi'
                        ? activeFlashcard.capitalEn
                        : activeFlashcard.capitalVi
                      : localeLang === 'vi'
                        ? activeFlashcard.nameEn
                        : activeFlashcard.nameVi}
                  </div>
                  <div className="row" style={{ gap: '0.6rem', flexWrap: 'wrap', justifyContent: 'center', fontSize: '0.84rem' }}>
                    <span>{ui[CONTINENT_LABEL_KEYS[activeFlashcard.continent]]}</span>
                    <span>·</span>
                    <code className="output" dir="ltr">
                      {activeFlashcard.currency}
                    </code>
                    <span>·</span>
                    <span style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                      {formatCoordinateLabel(activeFlashcard.lat, activeFlashcard.lon)}
                    </span>
                  </div>
                </button>

                <div className="actions" style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      const nextIdx =
                        (flashcardIndex - 1 + atlasFiltered.length) % atlasFiltered.length;
                      setFlashcardIndex(nextIdx);
                      setSelectedAtlasCode(atlasFiltered[nextIdx].code);
                      setFlashcardFlipped(false);
                    }}
                  >
                    {ui.cardPrevBtn}
                  </button>
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => setFlashcardFlipped((prev) => !prev)}
                  >
                    <IconArrowsExchange size={17} aria-hidden="true" />
                    {ui.cardFlipBtn}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      const nextIdx = (flashcardIndex + 1) % atlasFiltered.length;
                      setFlashcardIndex(nextIdx);
                      setSelectedAtlasCode(atlasFiltered[nextIdx].code);
                      setFlashcardFlipped(false);
                    }}
                  >
                    {ui.cardNextBtn}
                  </button>
                </div>
              </div>
            )
          )}
        </section>
      )}
    </div>
  );
}
