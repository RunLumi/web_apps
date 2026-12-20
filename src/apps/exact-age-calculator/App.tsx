import { useMemo, useState } from 'react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  calculateAge,
  DEFAULT_AS_OF_DATE,
  DEFAULT_BIRTH_DATE,
  LEAP_DEMO_BIRTH_DATE,
  todayUtcIso,
  type AgeCalculationResult,
  type AgeErrorCode,
  type ChineseZodiacId,
  type GenerationId,
  type LeapDayPolicy,
  type MilestoneId,
  type PlanetId,
  type WesternZodiacId,
} from './age';

const ERROR_KEYS: Record<AgeErrorCode, string> = {
  invalidBirthDate: 'errorInvalidBirthDate',
  invalidAsOfDate: 'errorInvalidAsOfDate',
  birthDateInFuture: 'errorBirthDateInFuture',
  dateOutOfRange: 'errorDateOutOfRange',
};

const WEEKDAY_KEYS: readonly string[] = [
  'daySun',
  'dayMon',
  'dayTue',
  'dayWed',
  'dayThu',
  'dayFri',
  'daySat',
];

const WESTERN_ZODIAC_KEYS: Record<WesternZodiacId, string> = {
  aries: 'zodiacAries',
  taurus: 'zodiacTaurus',
  gemini: 'zodiacGemini',
  cancer: 'zodiacCancer',
  leo: 'zodiacLeo',
  virgo: 'zodiacVirgo',
  libra: 'zodiacLibra',
  scorpio: 'zodiacScorpio',
  sagittarius: 'zodiacSagittarius',
  capricorn: 'zodiacCapricorn',
  aquarius: 'zodiacAquarius',
  pisces: 'zodiacPisces',
};

const CHINESE_ZODIAC_KEYS: Record<ChineseZodiacId, string> = {
  rat: 'chineseRat',
  ox: 'chineseOx',
  tiger: 'chineseTiger',
  rabbit: 'chineseRabbit',
  dragon: 'chineseDragon',
  snake: 'chineseSnake',
  horse: 'chineseHorse',
  goat: 'chineseGoat',
  monkey: 'chineseMonkey',
  rooster: 'chineseRooster',
  dog: 'chineseDog',
  pig: 'chinesePig',
};

const GENERATION_KEYS: Record<GenerationId, string> = {
  greatest: 'genGreatest',
  silent: 'genSilent',
  boomer: 'genBoomer',
  genX: 'genX',
  millennial: 'genMillennial',
  genZ: 'genZ',
  genAlpha: 'genAlpha',
  genBeta: 'genBeta',
};

const MILESTONE_KEYS: Record<MilestoneId, string> = {
  days10000: 'milestoneDays10000',
  days15000: 'milestoneDays15000',
  days20000: 'milestoneDays20000',
  days25000: 'milestoneDays25000',
  days30000: 'milestoneDays30000',
  billionSeconds: 'milestoneBillionSeconds',
  halfBirthday: 'milestoneHalfBirthday',
};

const PLANET_KEYS: Record<PlanetId, string> = {
  mercury: 'planetMercury',
  venus: 'planetVenus',
  mars: 'planetMars',
  jupiter: 'planetJupiter',
  saturn: 'planetSaturn',
};

function fmtInt(lang: AppProps['lang'], n: number): string {
  return formatNumber(lang, n, { maximumFractionDigits: 0 });
}

function fmtDec(lang: AppProps['lang'], n: number, digits: number): string {
  return formatNumber(lang, n, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function getWeekdayLabel(weekday: number, ui: Record<string, string>): string {
  const key = WEEKDAY_KEYS[weekday];
  return key ? ui[key] : '';
}

function formatStatus(
  daysFromAsOf: number | null,
  lang: AppProps['lang'],
  ui: Record<string, string>,
): string {
  if (daysFromAsOf === null) return ui.unavailable;
  if (daysFromAsOf === 0) return ui.statusToday;
  if (daysFromAsOf > 0) {
    return `${ui.statusUpcomingPrefix} ${fmtInt(lang, daysFromAsOf)} ${ui.daysUnitShort}`;
  }
  return `${ui.statusPassedPrefix} ${fmtInt(lang, Math.abs(daysFromAsOf))} ${ui.daysUnitShort} ${ui.statusPassedSuffix}`;
}

function buildSummary(
  lang: AppProps['lang'],
  ui: Record<string, string>,
  res: AgeCalculationResult,
): string {
  const lines: string[] = [];
  lines.push(ui.summaryTitle);
  lines.push(
    `${ui.bornOnLabel}: ${res.birthIso} (${getWeekdayLabel(res.birthWeekday, ui)})`,
  );
  lines.push(
    `${ui.asOfLabel}: ${res.asOfIso} (${getWeekdayLabel(res.asOfWeekday, ui)})`,
  );
  lines.push(
    `${ui.summaryExactAge}: ${fmtInt(lang, res.exact.years)} ${ui.unitYears}, ${fmtInt(lang, res.exact.months)} ${ui.unitMonths}, ${fmtInt(lang, res.exact.days)} ${ui.unitDays}`,
  );
  lines.push(
    `${ui.summaryTotalLived}: ${fmtInt(lang, res.cumulative.totalDays)} ${ui.unitDays} (${fmtInt(lang, res.cumulative.totalWeeks)} ${ui.unitWeeks} + ${fmtInt(lang, res.cumulative.remainingWeekDays)} ${ui.unitDays}) | ${fmtInt(lang, res.cumulative.totalMonths)} ${ui.unitMonths} | ${fmtInt(lang, res.cumulative.totalSeconds)} ${ui.unitSeconds}`,
  );
  lines.push(
    `${ui.summaryNextBirthday}: ${res.nextBirthday.iso} (${getWeekdayLabel(res.nextBirthday.weekday, ui)}) — ${ui.turningAgeLabel}: ${fmtInt(lang, res.nextBirthday.turningAge)} — ${ui.daysRemainingLabel}: ${fmtInt(lang, res.nextBirthday.daysRemaining)}`,
  );
  lines.push(
    `${ui.summaryZodiac}: ${ui[WESTERN_ZODIAC_KEYS[res.westernZodiac]]} | ${ui[CHINESE_ZODIAC_KEYS[res.chineseZodiac]]}`,
  );
  lines.push(`${ui.summaryGeneration}: ${ui[GENERATION_KEYS[res.generation]]}`);
  lines.push(`${ui.summaryMilestones}:`);
  for (const m of res.milestones) {
    if (!m.iso || m.weekday === null) continue;
    const note = m.timeNote ? ` (${m.timeNote})` : '';
    lines.push(
      `- ${ui[MILESTONE_KEYS[m.id]]}: ${m.iso} (${getWeekdayLabel(m.weekday, ui)})${note}`,
    );
  }
  return lines.join('\n');
}

function YearProgressRing({
  lang,
  pct,
  ariaLabel,
}: {
  lang: AppProps['lang'];
  pct: number;
  ariaLabel: string;
}) {
  const size = 128;
  const stroke = 10;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, pct));
  const offset = circumference * (1 - clamped / 100);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={ariaLabel}
      style={{ display: 'block', flexShrink: 0 }}
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="var(--line, #cbd5e1)"
        strokeWidth={stroke}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="var(--accent, #0f766e)"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text
        x="50%"
        y="50%"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="22"
        fontWeight="700"
        fill="var(--text, #0f172a)"
      >
        {`${fmtDec(lang, clamped, 1)}%`}
      </text>
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [birthDate, setBirthDate] = useState<string>(DEFAULT_BIRTH_DATE);
  const [asOfDate, setAsOfDate] = useState<string>(DEFAULT_AS_OF_DATE);
  const [leapDayPolicy, setLeapDayPolicy] = useState<LeapDayPolicy>('feb-28');

  const result = useMemo(
    () =>
      calculateAge({
        birthDate,
        asOfDate,
        leapDayPolicy,
      }),
    [birthDate, asOfDate, leapDayPolicy],
  );

  const summaryText = useMemo(
    () => (result.ok ? buildSummary(lang, ui, result.value) : ''),
    [lang, ui, result],
  );

  const loadWorkedExample = () => {
    setBirthDate(DEFAULT_BIRTH_DATE);
    setAsOfDate(DEFAULT_AS_OF_DATE);
    setLeapDayPolicy('feb-28');
  };

  const loadLeapDemo = () => {
    setBirthDate(LEAP_DEMO_BIRTH_DATE);
    setAsOfDate('2025-02-28');
    setLeapDayPolicy('feb-28');
  };

  const resetDefaults = () => {
    setBirthDate(DEFAULT_BIRTH_DATE);
    setAsOfDate(DEFAULT_AS_OF_DATE);
    setLeapDayPolicy('feb-28');
  };

  return (
    <div className="stack">
      <div className="split">
        <section className="panel stack">
          <h2>{ui.inputsHeading}</h2>

          <div className="pair">
            <label>
              {ui.birthDateLabel}
              <input
                type="date"
                dir="ltr"
                min="0001-01-01"
                max="9999-12-31"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
              />
            </label>
            <label>
              {ui.asOfDateLabel}
              <input
                type="date"
                dir="ltr"
                min="0001-01-01"
                max="9999-12-31"
                value={asOfDate}
                onChange={(e) => setAsOfDate(e.target.value)}
              />
            </label>
          </div>

          <div className="actions">
            <button
              type="button"
              className="btn"
              onClick={() => setAsOfDate(todayUtcIso())}
            >
              {ui.setToday}
            </button>
            <button type="button" className="btn" onClick={loadLeapDemo}>
              {ui.loadLeapDemo}
            </button>
            <button type="button" className="btn" onClick={loadWorkedExample}>
              {ui.loadExample}
            </button>
            <button type="button" className="btn" onClick={resetDefaults}>
              {ui.resetDefaults}
            </button>
          </div>

          <div className="stack">
            <span className="meta">{ui.leapPolicyLabel}</span>
            <div className="actions" role="group" aria-label={ui.leapPolicyLabel}>
              <button
                type="button"
                aria-pressed={leapDayPolicy === 'feb-28'}
                className={leapDayPolicy === 'feb-28' ? 'btn primary' : 'btn'}
                onClick={() => setLeapDayPolicy('feb-28')}
              >
                {ui.leapPolicyFeb28}
              </button>
              <button
                type="button"
                aria-pressed={leapDayPolicy === 'mar-1'}
                className={leapDayPolicy === 'mar-1' ? 'btn primary' : 'btn'}
                onClick={() => setLeapDayPolicy('mar-1')}
              >
                {ui.leapPolicyMar1}
              </button>
            </div>
            <span className="meta">{ui.leapPolicyHint}</span>
            {result.ok && result.value.isLeapDayBirthday && (
              <p className="meta" style={{ fontWeight: 600 }}>
                {ui.leapBirthdayDetected}
              </p>
            )}
          </div>

          {!result.ok && (
            <div role="alert" className="panel">
              {ui[ERROR_KEYS[result.error]]}
            </div>
          )}
        </section>

        {result.ok && (
          <section className="panel stack">
            <h2>{ui.exactAgeHeading}</h2>
            <div className="pair">
              <div className="stat">
                <strong dir="ltr">{fmtInt(lang, result.value.exact.years)}</strong>
                <span>{ui.unitYears}</span>
              </div>
              <div className="stat">
                <strong dir="ltr">{fmtInt(lang, result.value.exact.months)}</strong>
                <span>{ui.unitMonths}</span>
              </div>
              <div className="stat">
                <strong dir="ltr">{fmtInt(lang, result.value.exact.days)}</strong>
                <span>{ui.unitDays}</span>
              </div>
            </div>

            <div className="stack">
              <div className="row">
                <span className="meta">{ui.bornOnLabel}</span>
                <strong dir="ltr">
                  {`${result.value.birthIso} · ${getWeekdayLabel(result.value.birthWeekday, ui)}`}
                </strong>
              </div>
              <div className="row">
                <span className="meta">{ui.asOfLabel}</span>
                <strong dir="ltr">
                  {`${result.value.asOfIso} · ${getWeekdayLabel(result.value.asOfWeekday, ui)}`}
                </strong>
              </div>
            </div>

            <hr style={{ width: '100%', border: 0, borderTop: '1px solid var(--line, #cbd5e1)' }} />

            <h3>{ui.countdownHeading}</h3>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: '1rem',
              }}
            >
              <YearProgressRing
                lang={lang}
                pct={result.value.nextBirthday.yearProgressPct}
                ariaLabel={ui.yearProgressAriaLabel}
              />
              <div className="stack" style={{ flex: '1 1 180px' }}>
                {result.value.nextBirthday.isBirthdayToday && (
                  <p style={{ margin: 0, fontWeight: 700, color: 'var(--accent, #0f766e)' }}>
                    {ui.birthdayTodayBadge}
                  </p>
                )}
                {result.value.nextBirthday.isBirthdayToday && (
                  <span className="meta">{ui.birthdayTodayNote}</span>
                )}
                <div className="row">
                  <span className="meta">{ui.nextBirthdayDateLabel}</span>
                  <strong dir="ltr">
                    {`${result.value.nextBirthday.iso} (${getWeekdayLabel(result.value.nextBirthday.weekday, ui)})`}
                  </strong>
                </div>
                <div className="row">
                  <span className="meta">{ui.turningAgeLabel}</span>
                  <strong dir="ltr">{fmtInt(lang, result.value.nextBirthday.turningAge)}</strong>
                </div>
                <div className="row">
                  <span className="meta">{ui.daysRemainingLabel}</span>
                  <strong dir="ltr">
                    {`${fmtInt(lang, result.value.nextBirthday.daysRemaining)} ${ui.daysUnitShort}`}
                  </strong>
                </div>
                <div className="row">
                  <span className="meta">{ui.yearProgressLabel}</span>
                  <span dir="ltr" className="meta">
                    {`${fmtInt(lang, result.value.nextBirthday.daysIntoYear)} / ${fmtInt(lang, result.value.nextBirthday.yearLengthDays)} ${ui.yearProgressSuffix}`}
                  </span>
                </div>
                {result.value.nextBirthday.isLeapObserved && (
                  <span className="meta" style={{ fontWeight: 600 }}>
                    {ui.leapObservedBadge}
                  </span>
                )}
              </div>
            </div>
          </section>
        )}
      </div>

      {result.ok && (
        <>
          <section className="panel stack">
            <h2>{ui.cumulativeHeading}</h2>
            <div className="pair">
              <div className="stat">
                <strong dir="ltr">{fmtInt(lang, result.value.cumulative.totalMonths)}</strong>
                <span>{ui.totalMonthsLabel}</span>
              </div>
              <div className="stat">
                <strong dir="ltr">
                  {`${fmtInt(lang, result.value.cumulative.totalWeeks)} + ${fmtInt(lang, result.value.cumulative.remainingWeekDays)} ${ui.daysUnitShort}`}
                </strong>
                <span>{ui.totalWeeksLabel}</span>
              </div>
              <div className="stat">
                <strong dir="ltr">{fmtInt(lang, result.value.cumulative.totalDays)}</strong>
                <span>{ui.totalDaysLabel}</span>
              </div>
              <div className="stat">
                <strong dir="ltr">{fmtInt(lang, result.value.cumulative.totalHours)}</strong>
                <span>{ui.totalHoursLabel}</span>
              </div>
              <div className="stat">
                <strong dir="ltr">{fmtInt(lang, result.value.cumulative.totalMinutes)}</strong>
                <span>{ui.totalMinutesLabel}</span>
              </div>
              <div className="stat">
                <strong dir="ltr">{fmtInt(lang, result.value.cumulative.totalSeconds)}</strong>
                <span>{ui.totalSecondsLabel}</span>
              </div>
            </div>

            <div className="stack">
              <div className="row">
                <h3>{ui.funEstimatesHeading}</h3>
                <span className="meta" style={{ fontWeight: 600 }}>
                  {ui.funEstimatesBadge}
                </span>
              </div>
              <div className="pair">
                <div className="stat">
                  <strong dir="ltr">
                    {`~${fmtInt(lang, result.value.cumulative.estimatedHeartbeats)}`}
                  </strong>
                  <span>{ui.estimatedHeartbeatsLabel}</span>
                  <span className="meta">{ui.estimatedHeartbeatsNote}</span>
                </div>
                <div className="stat">
                  <strong dir="ltr">
                    {`~${fmtInt(lang, result.value.cumulative.estimatedBreaths)}`}
                  </strong>
                  <span>{ui.estimatedBreathsLabel}</span>
                  <span className="meta">{ui.estimatedBreathsNote}</span>
                </div>
              </div>
            </div>
          </section>

          <section className="panel stack">
            <h2>{ui.profileHeading}</h2>
            <div className="pair">
              <div className="stat">
                <strong>{ui[WESTERN_ZODIAC_KEYS[result.value.westernZodiac]]}</strong>
                <span>{ui.westernZodiacLabel}</span>
              </div>
              <div className="stat">
                <strong>{ui[CHINESE_ZODIAC_KEYS[result.value.chineseZodiac]]}</strong>
                <span>{ui.chineseZodiacLabel}</span>
                <span className="meta">{ui.chineseZodiacApproxNote}</span>
                {result.value.nearLunarNewYear && (
                  <span className="meta" style={{ fontWeight: 600 }}>
                    {ui.chineseZodiacNearLnyNote}
                  </span>
                )}
              </div>
              <div className="stat">
                <strong>{ui[GENERATION_KEYS[result.value.generation]]}</strong>
                <span>{ui.generationLabel}</span>
              </div>
            </div>
          </section>

          <section className="panel stack">
            <h2>{ui.milestonesHeading}</h2>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colMilestone}</th>
                    <th>{ui.colDate}</th>
                    <th>{ui.colWeekday}</th>
                    <th>{ui.colStatus}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.value.milestones.map((m) => (
                    <tr key={m.id}>
                      <td>{ui[MILESTONE_KEYS[m.id]]}</td>
                      <td dir="ltr">
                        {m.iso ? (m.timeNote ? `${m.iso} (${m.timeNote})` : m.iso) : ui.unavailable}
                      </td>
                      <td>{m.weekday !== null ? getWeekdayLabel(m.weekday, ui) : ui.unavailable}</td>
                      <td>{formatStatus(m.daysFromAsOf, lang, ui)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="split">
            <section className="panel stack">
              <h2>{ui.forecastHeading}</h2>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colAgeTurning}</th>
                      <th>{ui.colDate}</th>
                      <th>{ui.colWeekday}</th>
                      <th>{ui.colNote}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.value.nextBirthday.forecast.map((entry) => (
                      <tr key={entry.iso}>
                        <td dir="ltr">{fmtInt(lang, entry.ageTurning)}</td>
                        <td dir="ltr">{entry.iso}</td>
                        <td>{getWeekdayLabel(entry.weekday, ui)}</td>
                        <td>{entry.isLeapObserved ? ui.leapObservedBadge : ui.noteExactDate}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="panel stack">
              <h2>{ui.planetaryHeading}</h2>
              <p className="meta">{ui.planetaryNote}</p>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colPlanet}</th>
                      <th>{ui.colOrbitalDays}</th>
                      <th>{ui.colPlanetaryAge}</th>
                      <th>{ui.colNextOrbitalBday}</th>
                      <th>{ui.colDaysUntil}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.value.planetaryAges.map((p) => (
                      <tr key={p.planet}>
                        <td>{ui[PLANET_KEYS[p.planet]]}</td>
                        <td dir="ltr">{fmtDec(lang, p.orbitalDays, 2)}</td>
                        <td dir="ltr">
                          <strong>{fmtDec(lang, p.ageYears, 2)}</strong>
                        </td>
                        <td dir="ltr">{p.nextBirthdayIso ?? ui.unavailable}</td>
                        <td dir="ltr">
                          {p.daysUntilNext !== null
                            ? `${fmtInt(lang, p.daysUntilNext)} ${ui.daysUnitShort}`
                            : ui.unavailable}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <section className="panel stack">
            <div className="row">
              <h2>{ui.summaryHeading}</h2>
              <Copy text={summaryText} common={common}>
                {ui.copySummary}
              </Copy>
            </div>
            <pre className="output" dir="ltr">
              {summaryText}
            </pre>
          </section>
        </>
      )}
    </div>
  );
}
