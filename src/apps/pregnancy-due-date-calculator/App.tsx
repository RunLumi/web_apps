import { useEffect, useState } from 'react';
import {
  IconActivity,
  IconAdjustments,
  IconAlertTriangle,
  IconCalendar,
  IconClock,
  IconDownload,
  IconInfoCircle,
  IconRefresh,
  IconSparkles,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_CYCLE_DAYS,
  DEFAULT_IVF_TRANSFER_DAY,
  DEFAULT_LMP_DATE,
  DEFAULT_REFERENCE_DATE,
  IVF_TRANSFER_DAYS,
  MAX_CYCLE_DAYS,
  MIN_CYCLE_DAYS,
  buildGrowthChart,
  buildTimelineChart,
  calculatePregnancy,
  formatUtcStamp,
  generateMilestonesIcs,
  getLocalIsoDate,
  isValidCycleLength,
  parseIsoDateUtc,
  type CalculationMethod,
  type IvfTransferDay,
  type MilestoneCalendarText,
  type MilestoneId,
  type MilestoneStatus,
  type ProduceSizeId,
  type SeasonId,
  type TermWindowId,
  type TrimesterNumber,
  type ZodiacId,
} from './pregnancy';

function fillTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ''));
}

function methodLabel(method: CalculationMethod, ui: Record<string, string>): string {
  if (method === 'conception') return ui.methodConception;
  if (method === 'ivf') return ui.methodIvf;
  if (method === 'ultrasound') return ui.methodUltrasound;
  return ui.methodLmp;
}

function dateFieldLabel(method: CalculationMethod, ui: Record<string, string>): string {
  if (method === 'conception') return ui.conceptionDateLabel;
  if (method === 'ivf') return ui.ivfDateLabel;
  if (method === 'ultrasound') return ui.ultrasoundDateLabel;
  return ui.lmpDateLabel;
}

function ivfDayLabel(day: IvfTransferDay, ui: Record<string, string>): string {
  if (day === 3) return ui.ivfDay3;
  if (day === 6) return ui.ivfDay6;
  return ui.ivfDay5;
}

function trimesterLabel(trimester: TrimesterNumber, ui: Record<string, string>): string {
  if (trimester === 2) return ui.trimester2;
  if (trimester === 3) return ui.trimester3;
  return ui.trimester1;
}

function termWindowLabel(windowId: TermWindowId, ui: Record<string, string>): string {
  switch (windowId) {
    case 'pre-pregnancy':
      return ui.termPrePregnancy;
    case 'early-gestation':
      return ui.termEarlyGestation;
    case 'pre-viable':
      return ui.termPreViable;
    case 'early-preterm':
      return ui.termEarlyPreterm;
    case 'late-preterm':
      return ui.termLatePreterm;
    case 'early-term':
      return ui.termEarlyTerm;
    case 'full-term':
      return ui.termFullTerm;
    case 'late-term':
      return ui.termLateTerm;
    case 'post-term':
      return ui.termPostTerm;
  }
}

function zodiacLabel(id: ZodiacId, ui: Record<string, string>): string {
  const map: Record<ZodiacId, string> = {
    aries: ui.zodiacAries,
    taurus: ui.zodiacTaurus,
    gemini: ui.zodiacGemini,
    cancer: ui.zodiacCancer,
    leo: ui.zodiacLeo,
    virgo: ui.zodiacVirgo,
    libra: ui.zodiacLibra,
    scorpio: ui.zodiacScorpio,
    sagittarius: ui.zodiacSagittarius,
    capricorn: ui.zodiacCapricorn,
    aquarius: ui.zodiacAquarius,
    pisces: ui.zodiacPisces,
  };
  return map[id];
}

function seasonLabel(id: SeasonId, ui: Record<string, string>): string {
  const map: Record<SeasonId, string> = {
    spring: ui.seasonSpring,
    summer: ui.seasonSummer,
    autumn: ui.seasonAutumn,
    winter: ui.seasonWinter,
  };
  return map[id];
}

function produceLabel(id: ProduceSizeId, ui: Record<string, string>): string {
  const map: Record<ProduceSizeId, string> = {
    poppy: ui.sizePoppy,
    sesame: ui.sizeSesame,
    lentil: ui.sizeLentil,
    blueberry: ui.sizeBlueberry,
    raspberry: ui.sizeRaspberry,
    grape: ui.sizeGrape,
    kumquat: ui.sizeKumquat,
    fig: ui.sizeFig,
    lime: ui.sizeLime,
    peach: ui.sizePeach,
    lemon: ui.sizeLemon,
    apple: ui.sizeApple,
    avocado: ui.sizeAvocado,
    pear: ui.sizePear,
    bellPepper: ui.sizeBellPepper,
    mango: ui.sizeMango,
    banana: ui.sizeBanana,
    carrot: ui.sizeCarrot,
    papaya: ui.sizePapaya,
    grapefruit: ui.sizeGrapefruit,
    corn: ui.sizeCorn,
    rutabaga: ui.sizeRutabaga,
    zucchini: ui.sizeZucchini,
    eggplant: ui.sizeEggplant,
    butternut: ui.sizeButternut,
    cabbage: ui.sizeCabbage,
    coconut: ui.sizeCoconut,
    jicama: ui.sizeJicama,
    cantaloupe: ui.sizeCantaloupe,
    pineapple: ui.sizePineapple,
    honeydew: ui.sizeHoneydew,
    romaine: ui.sizeRomaine,
    leek: ui.sizeLeek,
    watermelon: ui.sizeWatermelon,
  };
  return map[id];
}

function milestoneText(
  id: MilestoneId,
  ui: Record<string, string>,
): { summary: string; description: string } {
  const map: Record<MilestoneId, { summary: string; description: string }> = {
    conception: { summary: ui.msConceptionTitle, description: ui.msConceptionDesc },
    implantation: { summary: ui.msImplantationTitle, description: ui.msImplantationDesc },
    homeTest: { summary: ui.msHomeTestTitle, description: ui.msHomeTestDesc },
    heartbeat: { summary: ui.msHeartbeatTitle, description: ui.msHeartbeatDesc },
    nipt: { summary: ui.msNiptTitle, description: ui.msNiptDesc },
    ntScan: { summary: ui.msNtScanTitle, description: ui.msNtScanDesc },
    trimester2: { summary: ui.msTrimester2Title, description: ui.msTrimester2Desc },
    anatomyScan: { summary: ui.msAnatomyScanTitle, description: ui.msAnatomyScanDesc },
    viability: { summary: ui.msViabilityTitle, description: ui.msViabilityDesc },
    glucoseScreen: { summary: ui.msGlucoseScreenTitle, description: ui.msGlucoseScreenDesc },
    tdap: { summary: ui.msTdapTitle, description: ui.msTdapDesc },
    trimester3: { summary: ui.msTrimester3Title, description: ui.msTrimester3Desc },
    earlyTerm: { summary: ui.msEarlyTermTitle, description: ui.msEarlyTermDesc },
    fullTerm: { summary: ui.msFullTermTitle, description: ui.msFullTermDesc },
    edd: { summary: ui.msEddTitle, description: ui.msEddDesc },
  };
  return map[id];
}

function buildMilestoneTextsMap(ui: Record<string, string>): MilestoneCalendarText {
  return {
    conception: milestoneText('conception', ui),
    implantation: milestoneText('implantation', ui),
    homeTest: milestoneText('homeTest', ui),
    heartbeat: milestoneText('heartbeat', ui),
    nipt: milestoneText('nipt', ui),
    ntScan: milestoneText('ntScan', ui),
    trimester2: milestoneText('trimester2', ui),
    anatomyScan: milestoneText('anatomyScan', ui),
    viability: milestoneText('viability', ui),
    glucoseScreen: milestoneText('glucoseScreen', ui),
    tdap: milestoneText('tdap', ui),
    trimester3: milestoneText('trimester3', ui),
    earlyTerm: milestoneText('earlyTerm', ui),
    fullTerm: milestoneText('fullTerm', ui),
    edd: milestoneText('edd', ui),
  };
}

function statusLabel(status: MilestoneStatus, ui: Record<string, string>): string {
  if (status === 'current') return ui.statusCurrent;
  if (status === 'past') return ui.statusPast;
  return ui.statusUpcoming;
}

function statusColor(status: MilestoneStatus): string {
  if (status === 'current') return 'var(--blue)';
  if (status === 'past') return 'var(--green)';
  return 'var(--slate)';
}

function formatWeight(lang: AppProps['lang'], grams: number, earlyLabel: string): string {
  if (grams <= 0) return earlyLabel;
  if (grams >= 1000) {
    const kg = formatNumber(lang, grams / 1000, { maximumFractionDigits: 2 });
    const lb = formatNumber(lang, grams / 453.59237, { maximumFractionDigits: 2 });
    return `${kg} kg (${lb} lb)`;
  }
  const g = formatNumber(lang, grams, { maximumFractionDigits: 0 });
  const oz = formatNumber(lang, grams / 28.349523, { maximumFractionDigits: 1 });
  return `${g} g (${oz} oz)`;
}

function formatLengthPair(lang: AppProps['lang'], cm: number, inches: number): string {
  const cmStr = formatNumber(lang, cm, { maximumFractionDigits: 1 });
  const inStr = formatNumber(lang, inches, { maximumFractionDigits: 1 });
  return `${cmStr} cm (${inStr} in)`;
}

export default function App({ lang, ui, common }: AppProps) {
  const [method, setMethod] = useState<CalculationMethod>('lmp');
  const [anchorDate, setAnchorDate] = useState<string>(DEFAULT_LMP_DATE);
  const [cycleLengthDays, setCycleLengthDays] = useState<number>(DEFAULT_CYCLE_DAYS);
  const [ivfTransferDay, setIvfTransferDay] = useState<IvfTransferDay>(DEFAULT_IVF_TRANSFER_DAY);

  // SSR-safe reference date: deterministic on initial/SSR render, synced to device today on mount.
  const [referenceDate, setReferenceDate] = useState<string>(DEFAULT_REFERENCE_DATE);
  const [dtStampUtc, setDtStampUtc] = useState<string>('20260415T000000Z');

  useEffect(() => {
    const now = new Date();
    setReferenceDate(getLocalIsoDate(now));
    setDtStampUtc(formatUtcStamp(now));
  }, []);

  const handleUseToday = () => {
    const now = new Date();
    setReferenceDate(getLocalIsoDate(now));
    setDtStampUtc(formatUtcStamp(now));
  };

  const handleMethodChange = (nextMethod: CalculationMethod) => {
    setMethod(nextMethod);
    if (nextMethod === 'lmp') {
      setAnchorDate('2025-12-22');
    } else if (nextMethod === 'conception') {
      setAnchorDate('2026-01-07');
    } else if (nextMethod === 'ivf') {
      setAnchorDate('2026-01-12');
    } else {
      setAnchorDate('2026-09-30');
    }
  };

  const datesValid = parseIsoDateUtc(anchorDate) !== null && parseIsoDateUtc(referenceDate) !== null;
  const cycleValid = method !== 'lmp' || isValidCycleLength(cycleLengthDays);

  let errorMsg = '';
  if (!datesValid) {
    errorMsg = ui.errorInvalidDate;
  } else if (!cycleValid) {
    errorMsg = ui.errorInvalidCycle;
  }

  const result =
    !errorMsg
      ? calculatePregnancy({
          method,
          anchorDate,
          referenceDate,
          cycleLengthDays,
          ivfTransferDay,
        })
      : null;

  const timeline = result ? buildTimelineChart(result.gestationalDays) : null;
  const growthChart = result ? buildGrowthChart(result.weeks) : null;

  const progressPct = result ? formatPercent(lang, result.progressFraction) : '';

  const ageText = result
    ? result.isPrePregnancy
      ? ui.prePregnancyLabel
      : fillTemplate(ui.weeksDaysFormat, { weeks: result.weeks, days: result.days })
    : '';

  const remainingText = result
    ? result.daysRemaining === 0
      ? ui.dueToday
      : result.daysRemaining > 0
        ? fillTemplate(ui.daysCount, { count: result.daysRemaining })
        : fillTemplate(ui.pastDueBy, { count: Math.abs(result.daysRemaining) })
    : '';

  const cycleAdj = cycleLengthDays - 28;
  const cycleAdjText = `${cycleAdj > 0 ? '+' : ''}${cycleAdj}`;

  const summary = result
    ? [
        ui.summaryHeading,
        `${ui.summaryMethod}: ${methodLabel(result.method, ui)}`,
        `${ui.dueDateLabel}: ${result.dueDate}`,
        `${ui.gestationalAgeLabel}: ${ageText}`,
        `${ui.trimesterLabel}: ${trimesterLabel(result.trimester, ui)}`,
        `${ui.termWindowLabel}: ${termWindowLabel(result.termWindow, ui)}`,
        `${ui.percentCompleteLabel}: ${progressPct}`,
        `${ui.daysRemainingLabel}: ${remainingText}`,
        `${ui.metaConception}: ${result.conceptionDate}`,
        `${ui.metaFullTermStart}: ${result.fullTermDate}`,
      ].join('\n')
    : '';

  const handleExportIcs = () => {
    if (!result) return;
    const ics = generateMilestonesIcs({
      milestones: result.milestones,
      calendarName: fillTemplate(ui.icsCalendarName, { edd: result.dueDate }),
      texts: buildMilestoneTextsMap(ui),
      dtStampUtc,
      uidPrefix: `pregnancy-${result.dueDate}`,
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    a.download = `pregnancy-milestones-${result.dueDate}.ics`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  };

  const methods: readonly CalculationMethod[] = ['lmp', 'conception', 'ivf', 'ultrasound'];

  return (
    <div className="split">
      <div className="stack">
        <div className="actions" role="group" aria-label={ui.methodGroupLabel}>
          {methods.map((m) => (
            <button
              key={m}
              type="button"
              className="btn"
              aria-pressed={method === m}
              onClick={() => handleMethodChange(m)}
            >
              {methodLabel(m, ui)}
            </button>
          ))}
        </div>

        <div className="panel stack">
          <div className="row" style={{ gap: 8, justifyContent: 'flex-start' }}>
            <IconAdjustments size={18} aria-hidden />
            <h2>{ui.inputHeading}</h2>
          </div>

          <label>
            {dateFieldLabel(method, ui)}
            <input
              type="date"
              dir="ltr"
              value={anchorDate}
              onChange={(e) => setAnchorDate(e.target.value)}
            />
          </label>

          {method === 'lmp' && (
            <div className="stack">
              <Range
                label={ui.cycleLengthLabel}
                value={cycleLengthDays}
                min={MIN_CYCLE_DAYS}
                max={MAX_CYCLE_DAYS}
                step={1}
                unit={` ${ui.cycleDaysUnit}`}
                onChange={setCycleLengthDays}
              />
              <span className="meta">
                {fillTemplate(ui.cycleAdjustNote, { adj: cycleAdjText })}
              </span>
            </div>
          )}

          {method === 'ivf' && (
            <label>
              {ui.ivfTransferDayLabel}
              <select
                value={String(ivfTransferDay)}
                onChange={(e) => setIvfTransferDay(Number(e.target.value) as IvfTransferDay)}
              >
                {IVF_TRANSFER_DAYS.map((d) => (
                  <option key={d} value={String(d)}>
                    {ivfDayLabel(d, ui)}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label>
            {ui.referenceDateLabel}
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <input
                type="date"
                dir="ltr"
                value={referenceDate}
                onChange={(e) => setReferenceDate(e.target.value)}
                style={{ flex: '1 1 160px' }}
              />
              <button type="button" className="btn" onClick={handleUseToday}>
                <IconRefresh size={16} aria-hidden />
                {ui.useToday}
              </button>
            </div>
            <span className="meta">{ui.referenceHint}</span>
          </label>
        </div>

        <div
          className="panel stack"
          style={{
            background: 'var(--soft)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="row" style={{ gap: 8, justifyContent: 'flex-start' }}>
            <IconInfoCircle size={18} aria-hidden />
            <h3>{ui.disclaimerHeading}</h3>
          </div>
          <p className="meta">{ui.disclaimerText}</p>
        </div>
      </div>

      <div className="panel stack">
        <h2>{ui.resultHeading}</h2>

        {errorMsg ? (
          <div
            className="row"
            role="alert"
            style={{ gap: 8, justifyContent: 'flex-start', color: 'var(--risk)' }}
          >
            <IconAlertTriangle size={18} aria-hidden />
            <span>{errorMsg}</span>
          </div>
        ) : (
          result &&
          timeline &&
          growthChart && (
            <div className="stack" aria-live="polite">
              <div className="pair">
                <div
                  style={{
                    padding: 14,
                    borderRadius: 10,
                    border: '2px solid var(--blue)',
                    background: 'var(--soft)',
                  }}
                >
                  <p className="meta">{ui.dueDateLabel}</p>
                  <span className="stat" dir="ltr">
                    {result.dueDate}
                  </span>
                </div>
                <div
                  style={{
                    padding: 14,
                    borderRadius: 10,
                    border: '1px solid var(--border)',
                    background: 'var(--white)',
                  }}
                >
                  <p className="meta">{ui.gestationalAgeLabel}</p>
                  <span className="stat">{ageText}</span>
                  {result.isPrePregnancy && (
                    <p className="meta">
                      {fillTemplate(ui.daysUntilStart, {
                        days: Math.abs(result.gestationalDays),
                      })}
                    </p>
                  )}
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                  gap: 10,
                }}
              >
                <div
                  style={{
                    padding: 12,
                    borderRadius: 8,
                    border: '1px solid var(--border)',
                    background: 'var(--white)',
                  }}
                >
                  <p className="meta">{ui.percentCompleteLabel}</p>
                  <strong dir="ltr" style={{ fontSize: 20 }}>
                    {progressPct}
                  </strong>
                </div>
                <div
                  style={{
                    padding: 12,
                    borderRadius: 8,
                    border: '1px solid var(--border)',
                    background: 'var(--white)',
                  }}
                >
                  <p className="meta">{ui.daysRemainingLabel}</p>
                  <strong style={{ fontSize: 16 }}>{remainingText}</strong>
                </div>
                <div
                  style={{
                    padding: 12,
                    borderRadius: 8,
                    border: '1px solid var(--border)',
                    background: 'var(--white)',
                  }}
                >
                  <p className="meta">{ui.trimesterLabel}</p>
                  <strong style={{ fontSize: 16 }}>
                    {trimesterLabel(result.trimester, ui)}
                  </strong>
                </div>
                <div
                  style={{
                    padding: 12,
                    borderRadius: 8,
                    border: '1px solid var(--border)',
                    background: 'var(--white)',
                  }}
                >
                  <p className="meta">{ui.termWindowLabel}</p>
                  <strong style={{ fontSize: 15 }}>
                    {termWindowLabel(result.termWindow, ui)}
                  </strong>
                </div>
              </div>

              <div
                className="row"
                style={{
                  flexWrap: 'wrap',
                  gap: 12,
                  padding: 12,
                  borderRadius: 8,
                  border: '1px solid var(--border)',
                  background: 'var(--white)',
                  justifyContent: 'space-between',
                }}
              >
                <span className="meta">
                  {ui.metaConception}:{' '}
                  <code className="output" dir="ltr">
                    {result.conceptionDate}
                  </code>
                </span>
                <span className="meta">
                  {ui.metaEffectiveLmp}:{' '}
                  <code className="output" dir="ltr">
                    {result.effectiveLmpDate}
                  </code>
                </span>
                <span className="meta">
                  {ui.metaFullTermStart}:{' '}
                  <code className="output" dir="ltr">
                    {result.fullTermDate}
                  </code>
                </span>
              </div>

              <div
                className="row"
                style={{ gap: 8, flexWrap: 'wrap', justifyContent: 'flex-start' }}
              >
                <IconSparkles size={16} aria-hidden />
                <span className="meta">
                  <strong>{ui.funLineLabel}:</strong>{' '}
                  {fillTemplate(ui.funLineText, {
                    zodiac: zodiacLabel(result.zodiac, ui),
                    season: seasonLabel(result.season, ui),
                  })}
                </span>
              </div>

              <div className="actions">
                <Copy common={common} text={summary}>
                  {ui.copySummary}
                </Copy>
                <button type="button" className="btn primary" onClick={handleExportIcs}>
                  <IconDownload size={18} aria-hidden />
                  {ui.exportIcs}
                </button>
              </div>

              {/* Visualization 1: 3-Trimester Progress Timeline Bar */}
              <div className="stack">
                <div className="row" style={{ gap: 8, justifyContent: 'flex-start' }}>
                  <IconClock size={18} aria-hidden />
                  <h3>{ui.timelineHeading}</h3>
                </div>
                <div
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    background: 'var(--white)',
                    padding: 10,
                    overflow: 'hidden',
                  }}
                >
                  <svg
                    viewBox={`0 0 ${timeline.width} ${timeline.height}`}
                    role="img"
                    aria-label={ui.timelineAriaLabel}
                    style={{ width: '100%', height: 'auto', display: 'block' }}
                  >
                    {/* Segment backgrounds */}
                    <rect
                      x={timeline.segments[0].x}
                      y={timeline.barY}
                      width={timeline.segments[0].width}
                      height={timeline.barHeight}
                      rx={4}
                      fill="var(--soft)"
                      stroke="var(--border)"
                    />
                    <rect
                      x={timeline.segments[1].x}
                      y={timeline.barY}
                      width={timeline.segments[1].width}
                      height={timeline.barHeight}
                      fill="var(--soft)"
                      stroke="var(--border)"
                    />
                    <rect
                      x={timeline.segments[2].x}
                      y={timeline.barY}
                      width={timeline.segments[2].width}
                      height={timeline.barHeight}
                      fill="var(--soft)"
                      stroke="var(--border)"
                    />
                    <rect
                      x={timeline.segments[3].x}
                      y={timeline.barY}
                      width={timeline.segments[3].width}
                      height={timeline.barHeight}
                      rx={4}
                      fill="var(--soft)"
                      stroke="var(--border)"
                    />

                    {/* Early term and Full term highlight bands */}
                    <rect
                      x={timeline.earlyTermX}
                      y={timeline.barY}
                      width={timeline.earlyTermWidth}
                      height={timeline.barHeight}
                      fill="var(--blue)"
                      opacity={0.22}
                    />
                    <rect
                      x={timeline.fullTermX}
                      y={timeline.barY}
                      width={timeline.fullTermWidth}
                      height={timeline.barHeight}
                      fill="var(--green)"
                      opacity={0.32}
                    />

                    {/* Progress overlay */}
                    {timeline.progressWidth > 0 && (
                      <rect
                        x={timeline.padLeft}
                        y={timeline.barY}
                        width={timeline.progressWidth}
                        height={timeline.barHeight}
                        rx={4}
                        fill="var(--blue)"
                        opacity={0.65}
                      />
                    )}

                    {/* Segment headers */}
                    <text
                      x={timeline.segments[0].x + timeline.segments[0].width / 2}
                      y={timeline.barY + timeline.barHeight + 22}
                      textAnchor="middle"
                      fill="var(--slate)"
                      fontSize={11}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {ui.timelineT1Short}
                    </text>
                    <text
                      x={timeline.segments[1].x + timeline.segments[1].width / 2}
                      y={timeline.barY + timeline.barHeight + 22}
                      textAnchor="middle"
                      fill="var(--slate)"
                      fontSize={11}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {ui.timelineT2Short}
                    </text>
                    <text
                      x={timeline.segments[2].x + timeline.segments[2].width / 2}
                      y={timeline.barY + timeline.barHeight + 22}
                      textAnchor="middle"
                      fill="var(--slate)"
                      fontSize={11}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {ui.timelineT3Short}
                    </text>

                    {/* Week ticks */}
                    {timeline.ticks.map((tick) => (
                      <g key={tick.week}>
                        <line
                          x1={tick.x}
                          x2={tick.x}
                          y1={timeline.barY}
                          y2={timeline.barY + timeline.barHeight + 5}
                          stroke={tick.week === 40 ? 'var(--green)' : 'var(--rule)'}
                          strokeWidth={tick.week === 40 ? 2 : 1}
                        />
                        <text
                          x={tick.x}
                          y={timeline.height - 14}
                          textAnchor="middle"
                          fill={tick.week === 40 ? 'var(--green)' : 'var(--slate)'}
                          fontSize={10}
                          fontWeight={tick.week === 40 ? 700 : 400}
                          style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                          {fillTemplate(ui.timelineWeekTick, { w: tick.week })}
                        </text>
                      </g>
                    ))}

                    {/* Due date vertical dashed line */}
                    <line
                      x1={timeline.dueDateX}
                      x2={timeline.dueDateX}
                      y1={timeline.barY - 14}
                      y2={timeline.barY + timeline.barHeight + 5}
                      stroke="var(--green)"
                      strokeWidth={2}
                      strokeDasharray="3 2"
                    />
                    <circle
                      cx={timeline.dueDateX}
                      cy={timeline.barY - 14}
                      r={4}
                      fill="var(--green)"
                    />

                    {/* Current gestational marker */}
                    <line
                      x1={timeline.markerX}
                      x2={timeline.markerX}
                      y1={timeline.barY - 26}
                      y2={timeline.barY + timeline.barHeight + 4}
                      stroke="var(--ink)"
                      strokeWidth={2}
                    />
                    <circle
                      cx={timeline.markerX}
                      cy={timeline.barY - 26}
                      r={5}
                      fill="var(--blue)"
                      stroke="var(--white)"
                      strokeWidth={1.5}
                    />
                    <text
                      x={Math.max(52, Math.min(timeline.width - 52, timeline.markerX))}
                      y={22}
                      textAnchor="middle"
                      fill="var(--ink)"
                      fontSize={12}
                      fontWeight={700}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {result.isPrePregnancy
                        ? '0w0d'
                        : fillTemplate(ui.timelineMarkerNow, {
                            w: result.weeks,
                            d: result.days,
                          })}
                    </text>
                  </svg>
                </div>
                <div
                  className="row"
                  style={{ gap: 14, flexWrap: 'wrap', justifyContent: 'flex-start' }}
                >
                  <span
                    className="meta"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  >
                    <span
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 3,
                        background: 'var(--blue)',
                        opacity: 0.65,
                        display: 'inline-block',
                      }}
                    />
                    {ui.timelineLegendProgress}
                  </span>
                  <span
                    className="meta"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  >
                    <span
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 3,
                        background: 'var(--blue)',
                        opacity: 0.25,
                        display: 'inline-block',
                      }}
                    />
                    {ui.timelineLegendEarlyTerm}
                  </span>
                  <span
                    className="meta"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  >
                    <span
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 3,
                        background: 'var(--green)',
                        opacity: 0.35,
                        display: 'inline-block',
                      }}
                    />
                    {ui.timelineLegendFullTerm}
                  </span>
                  <span
                    className="meta"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  >
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: '50%',
                        background: 'var(--green)',
                        display: 'inline-block',
                      }}
                    />
                    {ui.timelineLegendDue}
                  </span>
                </div>
              </div>

              {/* Visualization 2: Week-by-Week Fetal Growth Scale Comparison */}
              <div className="stack">
                <div
                  className="row"
                  style={{ gap: 8, flexWrap: 'wrap', justifyContent: 'space-between' }}
                >
                  <div className="row" style={{ gap: 8, justifyContent: 'flex-start' }}>
                    <IconActivity size={18} aria-hidden />
                    <h3>{ui.growthHeading}</h3>
                  </div>
                  <span
                    className="meta"
                    style={{
                      padding: '2px 8px',
                      borderRadius: 999,
                      border: '1px solid var(--border)',
                      background: 'var(--soft)',
                    }}
                  >
                    {ui.growthMedianBadge}
                  </span>
                </div>

                <div
                  className="row"
                  style={{
                    flexWrap: 'wrap',
                    gap: 12,
                    padding: 12,
                    borderRadius: 8,
                    border: '1px solid var(--border)',
                    background: 'var(--soft)',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <strong>
                      {fillTemplate(ui.growthCurrentLabel, { week: result.growth.week })}
                    </strong>
                    <div className="meta">
                      {fillTemplate(ui.growthSizeCompare, {
                        size: produceLabel(result.growth.sizeId, ui),
                      })}
                    </div>
                  </div>
                  <div style={{ textAlign: 'end' }}>
                    <div style={{ fontWeight: 700 }} dir="ltr">
                      {formatLengthPair(lang, result.growth.lengthCm, result.growth.lengthIn)}
                    </div>
                    <div className="meta">
                      {result.growth.measurementKind === 'crl'
                        ? ui.growthKindCrl
                        : ui.growthKindCrownHeel}
                      {' · '}
                      {ui.growthWeightLabel}:{' '}
                      <span dir="ltr">
                        {formatWeight(lang, result.growth.weightGrams, ui.growthWeightEarly)}
                      </span>
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    background: 'var(--white)',
                    padding: 10,
                    overflow: 'hidden',
                  }}
                >
                  <svg
                    viewBox={`0 0 ${growthChart.width} ${growthChart.height}`}
                    role="img"
                    aria-label={ui.growthAriaLabel}
                    style={{ width: '100%', height: 'auto', display: 'block' }}
                  >
                    {/* Horizontal grid lines */}
                    {growthChart.yTicks.map((tick) => (
                      <g key={tick.cm}>
                        <line
                          x1={growthChart.padLeft}
                          x2={growthChart.width - growthChart.padRight}
                          y1={tick.y}
                          y2={tick.y}
                          stroke="var(--rule)"
                          strokeWidth={1}
                        />
                        <text
                          x={growthChart.padLeft - 8}
                          y={tick.y + 4}
                          textAnchor="end"
                          fill="var(--slate)"
                          fontSize={10}
                          style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                          {tick.cm}
                        </text>
                      </g>
                    ))}

                    {/* CRL vs Crown-heel divider */}
                    <line
                      x1={growthChart.crlDividerX}
                      x2={growthChart.crlDividerX}
                      y1={growthChart.padTop}
                      y2={growthChart.baseLineY}
                      stroke="var(--strong)"
                      strokeWidth={1}
                      strokeDasharray="4 3"
                    />
                    <text
                      x={(growthChart.padLeft + growthChart.crlDividerX) / 2}
                      y={growthChart.padTop - 10}
                      textAnchor="middle"
                      fill="var(--slate)"
                      fontSize={10}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {ui.growthAxisCrl}
                    </text>
                    <text
                      x={(growthChart.crlDividerX + growthChart.width - growthChart.padRight) / 2}
                      y={growthChart.padTop - 10}
                      textAnchor="middle"
                      fill="var(--slate)"
                      fontSize={10}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {ui.growthAxisChl}
                    </text>

                    {/* Growth curve area & stroke */}
                    <path d={growthChart.areaD} fill="var(--green)" opacity={0.12} />
                    <path
                      d={growthChart.pathD}
                      fill="none"
                      stroke="var(--green)"
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />

                    {/* X axis week labels */}
                    {growthChart.xTicks.map((tick) => (
                      <text
                        key={tick.week}
                        x={tick.x}
                        y={growthChart.height - 14}
                        textAnchor="middle"
                        fill="var(--slate)"
                        fontSize={10}
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {fillTemplate(ui.timelineWeekTick, { w: tick.week })}
                      </text>
                    ))}

                    {/* Current week crosshair & point */}
                    <line
                      x1={growthChart.activePoint.x}
                      x2={growthChart.activePoint.x}
                      y1={growthChart.padTop}
                      y2={growthChart.baseLineY}
                      stroke="var(--blue)"
                      strokeWidth={1.5}
                      strokeDasharray="3 3"
                    />
                    <circle
                      cx={growthChart.activePoint.x}
                      cy={growthChart.activePoint.y}
                      r={5.5}
                      fill="var(--blue)"
                      stroke="var(--white)"
                      strokeWidth={2}
                    />
                    <text
                      x={Math.max(
                        growthChart.padLeft + 34,
                        Math.min(growthChart.width - growthChart.padRight - 34, growthChart.activePoint.x),
                      )}
                      y={Math.max(growthChart.padTop + 14, growthChart.activePoint.y - 12)}
                      textAnchor="middle"
                      fill="var(--ink)"
                      fontSize={11}
                      fontWeight={700}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {`${formatNumber(lang, growthChart.activePoint.lengthCm, { maximumFractionDigits: 1 })} cm`}
                    </text>
                  </svg>
                </div>
                <p className="meta">{ui.growthCaption}</p>
              </div>

              {/* 15 Key Medical & Milestone Dates Timeline Table */}
              <div className="stack">
                <div className="row" style={{ gap: 8, justifyContent: 'flex-start' }}>
                  <IconCalendar size={18} aria-hidden />
                  <h3>{ui.milestonesHeading}</h3>
                </div>
                <p className="meta">{ui.milestonesHint}</p>

                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">{ui.colMilestone}</th>
                        <th scope="col">{ui.colGestation}</th>
                        <th scope="col">{ui.colDate}</th>
                        <th scope="col">{ui.colStatus}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.milestones.map((item) => {
                        const info = milestoneText(item.id, ui);
                        const dateStr = item.endDate
                          ? `${item.startDate} – ${item.endDate}`
                          : item.startDate;
                        return (
                          <tr
                            key={item.id}
                            style={
                              item.status === 'current'
                                ? { background: 'var(--soft)' }
                                : undefined
                            }
                          >
                            <td>
                              <div style={{ fontWeight: 600 }}>{info.summary}</div>
                              <div className="meta">{info.description}</div>
                            </td>
                            <td dir="ltr" className="meta" style={{ whiteSpace: 'nowrap' }}>
                              {item.weekLabel}
                            </td>
                            <td style={{ whiteSpace: 'nowrap' }}>
                              <code className="output" dir="ltr">
                                {dateStr}
                              </code>
                            </td>
                            <td>
                              <span
                                style={{
                                  fontWeight: 700,
                                  fontSize: 12,
                                  color: statusColor(item.status),
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {statusLabel(item.status, ui)}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
}
