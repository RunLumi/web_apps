import { Fragment, useId, useMemo, useRef, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconBookmark,
  IconCalculator,
  IconChevronDown,
  IconChevronUp,
  IconCopy,
  IconInfoCircle,
  IconPlus,
  IconPrinter,
  IconRefresh,
  IconSparkles,
  IconStar,
  IconTable,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BOUNDS,
  buildTranscriptCsv,
  buildTranscriptSummaryText,
  calculateTargetGpa,
  calculateTranscript,
  COURSE_STATUSES,
  COURSE_TIERS,
  createEmptyCourse,
  createSampleTranscript,
  DEFAULT_PRIOR_BASELINE,
  DEFAULT_REMAINING_CREDITS,
  DEFAULT_TARGET_GPA,
  getScale,
  getTierBonus,
  SCALE_ORDER,
  SCALES,
  type Course,
  type CourseStatus,
  type CourseTier,
  type ExportLabels,
  type PriorBaseline,
  type ScaleId,
  type Semester,
  type SemesterSummary,
  type StandingId,
  type StandingThresholds,
  type ValidationIssue,
} from './gpa';

const SCALE_LABEL_KEYS: Record<ScaleId, string> = {
  'us-4-pm': 'scaleUs4Pm',
  'us-4-flat': 'scaleUs4Flat',
  'scale-433': 'scale433',
  'weighted-5': 'scaleWeighted5',
  'vn-10-to-4': 'scaleVn10To4',
};

const STANDING_LABEL_KEYS: Record<StandingId, string> = {
  summa: 'standingSumma',
  magna: 'standingMagna',
  'cum-laude': 'standingCumLaude',
  good: 'standingGood',
  probation: 'standingProbation',
  na: 'standingNa',
};

const STATUS_LABEL_KEYS: Record<CourseStatus, string> = {
  graded: 'statusGraded',
  pass: 'statusPass',
  'no-pass': 'statusNoPass',
  withdraw: 'statusWithdraw',
};

const TIER_LABEL_KEYS: Record<CourseTier, string> = {
  regular: 'tierRegular',
  honors: 'tierHonors',
  'ap-ib': 'tierApIb',
};

const ISSUE_LABEL_KEYS: Record<ValidationIssue['code'], string> = {
  'credits-range': 'errCreditsRange',
  'replaced-credits-range': 'errReplacedCreditsRange',
  'prior-credits-range': 'errPriorCreditsRange',
  'prior-gpa-range': 'errPriorGpaRange',
  'remaining-credits-range': 'errCreditsRange',
  'target-gpa-range': 'errPriorGpaRange',
  'threshold-order': 'errThresholdOrder',
  'repeat-exceeds-prior': 'errRepeatExceedsPrior',
};

const PRINT_CSS = `
.gpa-root .gpa-kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 0.75rem;
}
.gpa-root .gpa-kpi {
  padding: 0.85rem 1rem;
  border: 1px solid var(--line, #d8dee4);
  border-radius: 12px;
  background: var(--bg, transparent);
}
.gpa-root .gpa-kpi-val {
  font-size: 1.5rem;
  font-weight: 700;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}
.gpa-root .gpa-kpi-sub {
  font-size: 0.82rem;
  opacity: 0.78;
  margin-top: 0.15rem;
}
.gpa-root .gpa-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.2rem 0.6rem;
  border-radius: 999px;
  font-size: 0.78rem;
  font-weight: 600;
  border: 1px solid currentColor;
  white-space: nowrap;
}
.gpa-root .gpa-badge-good { color: #0f766e; background: rgba(15,118,110,0.08); }
.gpa-root .gpa-badge-warn { color: #b45309; background: rgba(180,83,9,0.08); }
.gpa-root .gpa-badge-bad { color: #b91c1c; background: rgba(185,28,28,0.08); }
.gpa-root .gpa-badge-info { color: #1d4ed8; background: rgba(29,78,216,0.08); }
.gpa-root .gpa-course-table input,
.gpa-root .gpa-course-table select {
  width: 100%;
  min-width: 0;
  font-size: 0.88rem;
  padding: 0.35rem 0.45rem;
}
.gpa-root .gpa-course-table th {
  font-size: 0.78rem;
  white-space: nowrap;
}
.gpa-root .gpa-course-table td {
  vertical-align: middle;
}
.gpa-root .gpa-repeat-row td {
  background: rgba(29,78,216,0.04);
  padding: 0.45rem 0.6rem;
}
.gpa-root .gpa-scale-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}
.gpa-root .gpa-pill {
  padding: 0.4rem 0.75rem;
  border-radius: 999px;
  border: 1px solid var(--line, #cbd5e1);
  background: transparent;
  color: inherit;
  cursor: pointer;
  font-size: 0.85rem;
  font-weight: 500;
}
.gpa-root .gpa-pill[aria-pressed="true"] {
  background: var(--accent, #2563eb);
  border-color: var(--accent, #2563eb);
  color: #fff;
}
.gpa-root .gpa-sem-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}
.gpa-root .gpa-sem-title-input {
  font-weight: 700;
  font-size: 1rem;
  max-width: 240px;
  padding: 0.3rem 0.5rem;
}
.gpa-root .gpa-solver-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 0.75rem;
}
.gpa-root .gpa-alert {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  padding: 0.65rem 0.85rem;
  border-radius: 10px;
  border: 1px solid #d97706;
  background: rgba(217,119,6,0.08);
  font-size: 0.88rem;
}
.gpa-root .gpa-print-only { display: none; }
@media print {
  .gpa-root .gpa-no-print { display: none !important; }
  .gpa-root .gpa-print-only { display: block !important; font-size: 0.82rem; opacity: 0.8; margin-top: 1rem; }
  .gpa-root .panel { break-inside: avoid; border-color: #cbd5e1 !important; box-shadow: none !important; }
  .gpa-root input, .gpa-root select { border: none !important; background: transparent !important; padding: 0 !important; appearance: none !important; -webkit-appearance: none !important; }
}
`;

function fmtDec(lang: AppProps['lang'], value: number, digits = 2): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtCredits(lang: AppProps['lang'], value: number): string {
  const isInt = Math.abs(value - Math.round(value)) < 1e-6;
  return formatNumber(lang, value, {
    minimumFractionDigits: isInt ? 0 : 1,
    maximumFractionDigits: 2,
  });
}

function parseNum(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return Number.NaN;
  return Number(trimmed.replace(',', '.'));
}

function standingBadgeClass(standing: StandingId): string {
  if (standing === 'summa' || standing === 'magna' || standing === 'cum-laude') {
    return 'gpa-badge gpa-badge-good';
  }
  if (standing === 'good') return 'gpa-badge gpa-badge-info';
  if (standing === 'probation') return 'gpa-badge gpa-badge-bad';
  return 'gpa-badge';
}

function TrendChart({
  lang,
  ui,
  summaries,
  scaleMax,
  targetLine,
}: {
  lang: AppProps['lang'];
  ui: AppProps['ui'];
  summaries: readonly SemesterSummary[];
  scaleMax: number;
  targetLine: number;
}) {
  const chartPoints: SemesterSummary[] = summaries.filter((s) => s.semesterGpa !== null);

  if (chartPoints.length === 0) {
    return (
      <div className="meta" style={{ padding: '1rem 0' }}>
        {ui.chartEmpty}
      </div>
    );
  }

  const width = 640;
  const height = 230;
  const padLeft = 44;
  const padRight = 22;
  const padTop = 20;
  const padBottom = 42;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const yFor = (val: number): number => {
    const clamped = Math.max(0, Math.min(scaleMax, val));
    return padTop + innerH - (clamped / scaleMax) * innerH;
  };

  const count = chartPoints.length;
  const slotW = innerW / count;
  const barW = Math.min(54, Math.max(18, slotW * 0.48));

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((frac) => Math.round(scaleMax * frac * 100) / 100);

  const lineCoords: string[] = chartPoints
    .map((s, idx) => {
      if (s.cumulativeGpa === null) return '';
      const cx = padLeft + slotW * idx + slotW / 2;
      const cy = yFor(s.cumulativeGpa);
      return `${cx.toFixed(1)},${cy.toFixed(1)}`;
    })
    .filter(Boolean);

  const targetY = yFor(targetLine);
  const showTarget = Number.isFinite(targetLine) && targetLine > 0 && targetLine <= scaleMax;

  return (
    <div className="stack" style={{ gap: '0.5rem' }}>
      <div style={{ width: '100%', overflowX: 'auto' }}>
        <svg
          role="img"
          aria-label={ui.chartAria}
          viewBox={`0 0 ${width} ${height}`}
          style={{ width: '100%', maxWidth: '680px', height: 'auto', display: 'block' }}
        >
          {/* Gridlines & Y-axis labels */}
          {ticks.map((t) => {
            const y = yFor(t);
            return (
              <g key={t}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="currentColor"
                  strokeOpacity={0.12}
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize={11}
                  fill="currentColor"
                  opacity={0.72}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {fmtDec(lang, t, t === 0 ? 1 : 2)}
                </text>
              </g>
            );
          })}

          {/* Bars for Semester GPA */}
          {chartPoints.map((s, idx) => {
            const val = s.semesterGpa ?? 0;
            const cx = padLeft + slotW * idx + slotW / 2;
            const x = cx - barW / 2;
            const y = yFor(val);
            const h = Math.max(2, padTop + innerH - y);
            const shortName = s.name.length > 14 ? s.name.slice(0, 12) + '…' : s.name;
            return (
              <g key={s.semesterId}>
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={h}
                  rx={5}
                  fill="#2563eb"
                  fillOpacity={0.82}
                />
                <text
                  x={cx}
                  y={Math.max(padTop + 10, y - 5)}
                  textAnchor="middle"
                  fontSize={10.5}
                  fontWeight={600}
                  fill="currentColor"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {fmtDec(lang, val, 2)}
                </text>
                <text
                  x={cx}
                  y={height - padBottom + 16}
                  textAnchor="middle"
                  fontSize={11}
                  fill="currentColor"
                  opacity={0.82}
                >
                  {shortName}
                </text>
              </g>
            );
          })}

          {/* Honors Target dashed line */}
          {showTarget && (
            <g>
              <line
                x1={padLeft}
                y1={targetY}
                x2={width - padRight}
                y2={targetY}
                stroke="#d97706"
                strokeWidth={1.6}
                strokeDasharray="6 4"
              />
              <text
                x={width - padRight}
                y={Math.max(padTop + 10, targetY - 4)}
                textAnchor="end"
                fontSize={10}
                fontWeight={600}
                fill="#b45309"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {fmtDec(lang, targetLine, 2)}
              </text>
            </g>
          )}

          {/* Cumulative GPA running line */}
          {lineCoords.length > 1 && (
            <polyline
              fill="none"
              stroke="#0f766e"
              strokeWidth={2.5}
              strokeLinejoin="round"
              strokeLinecap="round"
              points={lineCoords.join(' ')}
            />
          )}

          {chartPoints.map((s, idx) => {
            if (s.cumulativeGpa === null) return null;
            const cx = padLeft + slotW * idx + slotW / 2;
            const cy = yFor(s.cumulativeGpa);
            return (
              <circle
                key={`dot-${s.semesterId}`}
                cx={cx}
                cy={cy}
                r={4.2}
                fill="#0f766e"
                stroke="#ffffff"
                strokeWidth={1.5}
              />
            );
          })}
        </svg>
      </div>

      <div className="row" style={{ flexWrap: 'wrap', gap: '1rem', fontSize: '0.82rem' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span style={{ width: 12, height: 12, borderRadius: 3, background: '#2563eb', display: 'inline-block' }} />
          {ui.chartLegendTerm}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span style={{ width: 14, height: 3, borderRadius: 2, background: '#0f766e', display: 'inline-block' }} />
          {ui.chartLegendCum}
        </span>
        {showTarget && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <span style={{ width: 14, height: 0, borderTop: '2px dashed #d97706', display: 'inline-block' }} />
            {ui.chartLegendTarget} ({fmtDec(lang, targetLine, 2)})
          </span>
        )}
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const idCounter = useRef(100);
  const nextId = (prefix: string) => {
    idCounter.current += 1;
    return `${prefix}-${idCounter.current}`;
  };

  const scaleSelectId = useId();
  const priorCreditsId = useId();
  const priorGpaId = useId();
  const priorEarnedId = useId();
  const solverTargetId = useId();
  const solverRemainingId = useId();

  const [scaleId, setScaleId] = useState<ScaleId>('us-4-pm');
  const [semesters, setSemesters] = useState<Semester[]>(() => createSampleTranscript());
  const [prior, setPrior] = useState<PriorBaseline>(DEFAULT_PRIOR_BASELINE);
  const [thresholds, setThresholds] = useState<StandingThresholds>(
    () => ({ ...SCALES['us-4-pm'].defaultThresholds }),
  );
  const [showThresholds, setShowThresholds] = useState(false);
  const [showScaleRef, setShowScaleRef] = useState(false);
  const [targetGpaStr, setTargetGpaStr] = useState(String(DEFAULT_TARGET_GPA));
  const [remainingCreditsStr, setRemainingCreditsStr] = useState(String(DEFAULT_REMAINING_CREDITS));
  const [priorCreditsStr, setPriorCreditsStr] = useState(String(DEFAULT_PRIOR_BASELINE.credits));
  const [priorGpaStr, setPriorGpaStr] = useState(String(DEFAULT_PRIOR_BASELINE.gpa));
  const [priorEarnedStr, setPriorEarnedStr] = useState(String(DEFAULT_PRIOR_BASELINE.earnedCredits));

  const scale = getScale(scaleId);

  const handleScaleChange = (nextScale: ScaleId) => {
    const def = SCALES[nextScale];
    setScaleId(nextScale);
    setThresholds({ ...def.defaultThresholds });
    // Adjust target default smoothly if outside new max
    const curTarget = parseNum(targetGpaStr);
    if (!Number.isFinite(curTarget) || curTarget > def.maxPoints) {
      setTargetGpaStr(String(Math.min(def.maxPoints, def.defaultThresholds.magna)));
    }
  };

  const result = useMemo(
    () => calculateTranscript(semesters, scaleId, prior, thresholds),
    [semesters, scaleId, prior, thresholds],
  );

  const targetResult = useMemo(
    () =>
      calculateTargetGpa({
        currentGpaCredits: result.totalGpaCredits,
        currentQualityPoints: result.totalQualityPoints,
        targetGpa: parseNum(targetGpaStr),
        remainingCredits: parseNum(remainingCreditsStr),
        scaleId,
      }),
    [result.totalGpaCredits, result.totalQualityPoints, targetGpaStr, remainingCreditsStr, scaleId],
  );

  const latestSemester =
    result.semesters.length > 0 ? result.semesters[result.semesters.length - 1] : null;

  const uniqueIssueCodes: ValidationIssue['code'][] = useMemo(() => {
    const seen = new Set<ValidationIssue['code']>();
    const list: ValidationIssue['code'][] = [];
    for (const issue of result.issues) {
      if (!seen.has(issue.code)) {
        seen.add(issue.code);
        list.push(issue.code);
      }
    }
    return list;
  }, [result.issues]);

  const exportLabels: ExportLabels = useMemo(
    () => ({
      semester: ui.newSemesterPrefix,
      courseCode: ui.colCode,
      courseName: ui.colName,
      credits: ui.colCredits,
      grade: ui.colGrade,
      status: ui.colStatus,
      tier: ui.colTier,
      gradePoints: ui.colPoints,
      qualityPoints: ui.kpiQualityPoints,
      repeat: ui.repeatShort,
      semesterGpa: ui.semesterGpaLabel,
      cumulativeGpa: ui.kpiCumulativeGpa,
      attemptedCredits: ui.kpiAttemptedCredits,
      earnedCredits: ui.kpiEarnedCredits,
      standing: ui.kpiStanding,
      title: ui.exportTitle,
      scale: ui.scaleLabel,
      priorBaseline: ui.priorSectionTitle,
      statusNames: {
        graded: ui.statusGraded,
        pass: ui.statusPass,
        'no-pass': ui.statusNoPass,
        withdraw: ui.statusWithdraw,
      },
      tierNames: {
        regular: ui.tierRegular,
        honors: ui.tierHonors,
        'ap-ib': ui.tierApIb,
      },
      standingName: ui[STANDING_LABEL_KEYS[result.standing]],
      scaleName: ui[SCALE_LABEL_KEYS[scaleId]],
      yes: ui.exportYes,
      no: ui.exportNo,
      na: ui.exportNa,
    }),
    [ui, result.standing, scaleId],
  );

  const csvText = useMemo(
    () => buildTranscriptCsv(semesters, result, exportLabels),
    [semesters, result, exportLabels],
  );

  const summaryText = useMemo(
    () => buildTranscriptSummaryText(semesters, result, prior, exportLabels),
    [semesters, result, prior, exportLabels],
  );

  // Semester / course mutation helpers
  const addSemester = () => {
    if (semesters.length >= BOUNDS.maxSemesters) return;
    const semId = nextId('sem');
    const cId = nextId('c');
    setSemesters((prev) => [
      ...prev,
      {
        id: semId,
        name: `${ui.newSemesterPrefix} ${prev.length + 1}`,
        courses: [createEmptyCourse(cId, scale.grades[1]?.code ?? 'A')],
      },
    ]);
  };

  const removeSemester = (semId: string) => {
    setSemesters((prev) => prev.filter((s) => s.id !== semId));
  };

  const moveSemester = (index: number, delta: -1 | 1) => {
    setSemesters((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const renameSemester = (semId: string, name: string) => {
    setSemesters((prev) => prev.map((s) => (s.id === semId ? { ...s, name } : s)));
  };

  const addCourse = (semId: string) => {
    const cId = nextId('c');
    setSemesters((prev) =>
      prev.map((s) => {
        if (s.id !== semId || s.courses.length >= BOUNDS.maxCoursesPerSemester) return s;
        return {
          ...s,
          courses: [...s.courses, createEmptyCourse(cId, scale.grades[1]?.code ?? 'A')],
        };
      }),
    );
  };

  const duplicateCourse = (semId: string, course: Course) => {
    const cId = nextId('c');
    setSemesters((prev) =>
      prev.map((s) => {
        if (s.id !== semId || s.courses.length >= BOUNDS.maxCoursesPerSemester) return s;
        const idx = s.courses.findIndex((c) => c.id === course.id);
        const clone: Course = { ...course, id: cId };
        const nextCourses = [...s.courses];
        nextCourses.splice(idx + 1, 0, clone);
        return { ...s, courses: nextCourses };
      }),
    );
  };

  const removeCourse = (semId: string, courseId: string) => {
    setSemesters((prev) =>
      prev.map((s) =>
        s.id === semId ? { ...s, courses: s.courses.filter((c) => c.id !== courseId) } : s,
      ),
    );
  };

  const updateCourse = <K extends keyof Course>(
    semId: string,
    courseId: string,
    key: K,
    value: Course[K],
  ) => {
    setSemesters((prev) =>
      prev.map((s) => {
        if (s.id !== semId) return s;
        return {
          ...s,
          courses: s.courses.map((c) => (c.id === courseId ? { ...c, [key]: value } : c)),
        };
      }),
    );
  };

  const updateThreshold = (key: keyof StandingThresholds, raw: string) => {
    const num = parseNum(raw);
    setThresholds((prev) => ({
      ...prev,
      [key]: Number.isFinite(num) ? num : prev[key],
    }));
  };

  const solverStatusStyle = (() => {
    switch (targetResult.feasibility) {
      case 'already-met':
      case 'achievable':
        return { className: 'gpa-badge gpa-badge-good', title: targetResult.feasibility === 'already-met' ? ui.solverAlreadyMetTitle : ui.solverAchievableTitle, body: targetResult.feasibility === 'already-met' ? ui.solverAlreadyMetBody : ui.solverAchievableBody };
      case 'stretch':
        return { className: 'gpa-badge gpa-badge-warn', title: ui.solverStretchTitle, body: ui.solverStretchBody };
      case 'unreachable':
        return { className: 'gpa-badge gpa-badge-bad', title: ui.solverUnreachableTitle, body: ui.solverUnreachableBody };
      default:
        return { className: 'gpa-badge', title: ui.solverInvalidTitle, body: ui.solverInvalidBody };
    }
  })();

  return (
    <div className="gpa-root stack" dir={dir} style={{ gap: '1.15rem' }}>
      <style>{PRINT_CSS}</style>

      {/* Scale Selector & Top Actions */}
      <section className="panel stack gpa-no-print" style={{ gap: '0.75rem' }}>
        <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600 }}>
            <IconCalculator size={19} aria-hidden />
            <span id={scaleSelectId}>{ui.scaleLabel}</span>
          </div>
          <div className="actions" style={{ gap: '0.4rem' }}>
            <button
              type="button"
              className="btn"
              onClick={() => setSemesters(createSampleTranscript())}
            >
              <IconRefresh size={16} aria-hidden />
              {ui.loadSample}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setSemesters([])}
            >
              <IconTrash size={16} aria-hidden />
              {ui.clearAll}
            </button>
          </div>
        </div>

        <div className="gpa-scale-pills" role="group" aria-labelledby={scaleSelectId}>
          {SCALE_ORDER.map((id) => (
            <button
              key={id}
              type="button"
              className="gpa-pill"
              aria-pressed={scaleId === id}
              onClick={() => handleScaleChange(id)}
            >
              {ui[SCALE_LABEL_KEYS[id]]}
            </button>
          ))}
        </div>

        <div>
          <button
            type="button"
            className="btn"
            style={{ fontSize: '0.82rem', padding: '0.3rem 0.65rem' }}
            aria-expanded={showScaleRef}
            onClick={() => setShowScaleRef((v) => !v)}
          >
            <IconTable size={15} aria-hidden />
            {ui.scaleRefToggle}
            {showScaleRef ? <IconChevronUp size={14} aria-hidden /> : <IconChevronDown size={14} aria-hidden />}
          </button>

          {showScaleRef && (
            <div className="table-scroll" style={{ marginTop: '0.6rem' }}>
              <table>
                <thead>
                  <tr>
                    <th>{ui.scaleRefGrade}</th>
                    {scaleId === 'vn-10-to-4' && <th>{ui.scaleRefScore10}</th>}
                    <th>{ui.scaleRefPoints}</th>
                    {scale.supportsTiers && <th>{ui.scaleRefHonors}</th>}
                    {scale.supportsTiers && <th>{ui.scaleRefApIb}</th>}
                  </tr>
                </thead>
                <tbody>
                  {scale.grades.map((g) => (
                    <tr key={g.code}>
                      <td><strong>{g.code}</strong></td>
                      {scaleId === 'vn-10-to-4' && <td>{g.range10}</td>}
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>{fmtDec(lang, g.points, 2)}</td>
                      {scale.supportsTiers && (
                        <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {fmtDec(lang, Math.min(scale.maxPoints, g.points + getTierBonus(scaleId, 'honors', g.points)), 2)}
                        </td>
                      )}
                      {scale.supportsTiers && (
                        <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {fmtDec(lang, Math.min(scale.maxPoints, g.points + getTierBonus(scaleId, 'ap-ib', g.points)), 2)}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Validation Alerts */}
      {uniqueIssueCodes.length > 0 && (
        <div role="alert" className="stack" style={{ gap: '0.45rem' }}>
          {uniqueIssueCodes.map((code) => (
            <div key={code} className="gpa-alert">
              <IconAlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} aria-hidden />
              <span>{ui[ISSUE_LABEL_KEYS[code]]}</span>
            </div>
          ))}
        </div>
      )}

      {/* Live KPIs */}
      <section className="panel stack" style={{ gap: '0.85rem' }}>
        <div className="gpa-kpis">
          <div className="gpa-kpi">
            <div className="meta">{ui.kpiCumulativeGpa}</div>
            <div className="gpa-kpi-val">
              {result.cumulativeGpa !== null ? fmtDec(lang, result.cumulativeGpa, 2) : ui.exportNa}
            </div>
            <div className="gpa-kpi-sub">
              {ui.kpiOutOf} {fmtDec(lang, scale.maxPoints, 2)}
            </div>
          </div>

          <div className="gpa-kpi">
            <div className="meta">{ui.kpiLatestSemesterGpa}</div>
            <div className="gpa-kpi-val">
              {latestSemester && latestSemester.semesterGpa !== null
                ? fmtDec(lang, latestSemester.semesterGpa, 2)
                : ui.exportNa}
            </div>
            <div className="gpa-kpi-sub">
              {latestSemester ? latestSemester.name : ui.exportNa}
            </div>
          </div>

          <div className="gpa-kpi">
            <div className="meta">{ui.kpiEarnedCredits}</div>
            <div className="gpa-kpi-val">{fmtCredits(lang, result.totalEarnedCredits)}</div>
            <div className="gpa-kpi-sub">
              {ui.kpiAttemptedCredits}: {fmtCredits(lang, result.totalAttemptedCredits)}
            </div>
          </div>

          <div className="gpa-kpi">
            <div className="meta">{ui.kpiQualityPoints}</div>
            <div className="gpa-kpi-val">{fmtDec(lang, result.totalQualityPoints, 2)}</div>
            <div className="gpa-kpi-sub">
              {ui.semesterCreditsLabel}: {fmtCredits(lang, result.totalGpaCredits)}
            </div>
          </div>
        </div>

        <div className="row" style={{ flexWrap: 'wrap', alignItems: 'center', gap: '0.6rem' }}>
          <span className="meta">{ui.kpiStanding}:</span>
          <span className={standingBadgeClass(result.standing)}>
            <IconStar size={14} aria-hidden />
            {ui[STANDING_LABEL_KEYS[result.standing]]}
          </span>
          {latestSemester?.isDeansList && (
            <span className="gpa-badge gpa-badge-info">
              <IconSparkles size={14} aria-hidden />
              {ui.deansListBadge}
            </span>
          )}
        </div>
      </section>

      {/* Prior Baseline & Customizable Honors Thresholds */}
      <div className="split gpa-no-print" style={{ gap: '1rem' }}>
        <section className="panel stack" style={{ gap: '0.65rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600 }}>
            <IconBookmark size={18} aria-hidden />
            <span>{ui.priorSectionTitle}</span>
          </div>
          <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={prior.enabled}
              onChange={(e) => setPrior((p) => ({ ...p, enabled: e.target.checked }))}
            />
            <span style={{ fontSize: '0.9rem' }}>{ui.priorToggle}</span>
          </label>

          {prior.enabled && (
            <div className="stack" style={{ gap: '0.6rem' }}>
              <div className="pair" style={{ gap: '0.6rem' }}>
                <label htmlFor={priorCreditsId} className="stack" style={{ gap: '0.2rem', fontSize: '0.86rem' }}>
                  <span>{ui.priorCreditsLabel}</span>
                  <input
                    id={priorCreditsId}
                    type="number"
                    min={BOUNDS.minPriorCredits}
                    max={BOUNDS.maxPriorCredits}
                    step="0.5"
                    value={priorCreditsStr}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setPriorCreditsStr(raw);
                      const v = parseNum(raw);
                      setPrior((p) => ({
                        ...p,
                        credits: v,
                        earnedCredits: p.useCustomEarned ? p.earnedCredits : v,
                      }));
                    }}
                  />
                </label>
                <label htmlFor={priorGpaId} className="stack" style={{ gap: '0.2rem', fontSize: '0.86rem' }}>
                  <span>{ui.priorGpaLabel}</span>
                  <input
                    id={priorGpaId}
                    type="number"
                    min={0}
                    max={scale.maxPoints}
                    step="0.01"
                    value={priorGpaStr}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setPriorGpaStr(raw);
                      setPrior((p) => ({ ...p, gpa: parseNum(raw) }));
                    }}
                  />
                </label>
              </div>

              <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={prior.useCustomEarned}
                  onChange={(e) => setPrior((p) => ({ ...p, useCustomEarned: e.target.checked }))}
                />
                <span style={{ fontSize: '0.85rem' }}>{ui.priorCustomEarnedToggle}</span>
              </label>

              {prior.useCustomEarned && (
                <label htmlFor={priorEarnedId} className="stack" style={{ gap: '0.2rem', fontSize: '0.86rem', maxWidth: '200px' }}>
                  <span>{ui.priorEarnedLabel}</span>
                  <input
                    id={priorEarnedId}
                    type="number"
                    min={0}
                    max={BOUNDS.maxPriorCredits}
                    step="0.5"
                    value={priorEarnedStr}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setPriorEarnedStr(raw);
                      setPrior((p) => ({ ...p, earnedCredits: parseNum(raw) }));
                    }}
                  />
                </label>
              )}
            </div>
          )}
        </section>

        <section className="panel stack" style={{ gap: '0.65rem' }}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600 }}>
              <IconAdjustments size={18} aria-hidden />
              <span>{ui.thresholdsSectionTitle}</span>
            </div>
            <button
              type="button"
              className="btn"
              style={{ fontSize: '0.8rem', padding: '0.28rem 0.6rem' }}
              aria-expanded={showThresholds}
              onClick={() => setShowThresholds((v) => !v)}
            >
              {ui.thresholdsToggle}
              {showThresholds ? <IconChevronUp size={14} aria-hidden /> : <IconChevronDown size={14} aria-hidden />}
            </button>
          </div>

          {!showThresholds ? (
            <div className="meta" style={{ fontSize: '0.86rem', fontVariantNumeric: 'tabular-nums' }}>
              {ui.thresholdSumma}: {fmtDec(lang, thresholds.summa, 2)} ·{' '}
              {ui.thresholdMagna}: {fmtDec(lang, thresholds.magna, 2)} ·{' '}
              {ui.thresholdCumLaude}: {fmtDec(lang, thresholds.cumLaude, 2)} ·{' '}
              {ui.thresholdGoodStanding}: {fmtDec(lang, thresholds.goodStanding, 2)}
            </div>
          ) : (
            <div className="stack" style={{ gap: '0.5rem' }}>
              <div className="gpa-solver-grid">
                {(
                  [
                    ['summa', ui.thresholdSumma],
                    ['magna', ui.thresholdMagna],
                    ['cumLaude', ui.thresholdCumLaude],
                    ['deansList', ui.thresholdDeansList],
                    ['goodStanding', ui.thresholdGoodStanding],
                  ] as [keyof StandingThresholds, string][]
                ).map(([key, label]) => (
                  <label key={key} className="stack" style={{ gap: '0.2rem', fontSize: '0.82rem' }}>
                    <span>{label}</span>
                    <input
                      type="number"
                      min={0}
                      max={scale.maxPoints}
                      step="0.01"
                      value={String(thresholds[key])}
                      onChange={(e) => updateThreshold(key, e.target.value)}
                    />
                  </label>
                ))}
              </div>
              <div>
                <button
                  type="button"
                  className="btn"
                  style={{ fontSize: '0.8rem' }}
                  onClick={() => setThresholds({ ...SCALES[scaleId].defaultThresholds })}
                >
                  {ui.thresholdResetDefaults}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Multi-Semester Organizer */}
      <section className="stack" style={{ gap: '0.9rem' }}>
        <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.18rem' }}>{ui.semestersHeading}</h2>
          <button
            type="button"
            className="btn primary gpa-no-print"
            disabled={semesters.length >= BOUNDS.maxSemesters}
            onClick={addSemester}
          >
            <IconPlus size={17} aria-hidden />
            {ui.addSemester}
          </button>
        </div>

        {semesters.length === 0 && (
          <div className="panel meta" style={{ textAlign: 'center', padding: '1.5rem' }}>
            {ui.noSemestersHint}
          </div>
        )}

        {semesters.map((sem, sIdx) => {
          const summary = result.semesters[sIdx];
          return (
            <div key={sem.id} className="panel stack" style={{ gap: '0.75rem' }}>
              <div className="gpa-sem-header">
                <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                  <input
                    className="gpa-sem-title-input"
                    type="text"
                    aria-label={ui.semesterNameLabel}
                    value={sem.name}
                    onChange={(e) => renameSemester(sem.id, e.target.value)}
                  />
                  {summary?.isDeansList && (
                    <span className="gpa-badge gpa-badge-info">
                      <IconStar size={13} aria-hidden />
                      {ui.deansListBadge}
                    </span>
                  )}
                </div>

                <div className="row" style={{ gap: '0.85rem', flexWrap: 'wrap', alignItems: 'center', fontSize: '0.86rem', fontVariantNumeric: 'tabular-nums' }}>
                  <span>
                    <span className="meta">{ui.semesterGpaLabel}: </span>
                    <strong>
                      {summary && summary.semesterGpa !== null
                        ? fmtDec(lang, summary.semesterGpa, 2)
                        : ui.exportNa}
                    </strong>
                  </span>
                  <span>
                    <span className="meta">{ui.semesterCumGpaLabel}: </span>
                    <strong>
                      {summary && summary.cumulativeGpa !== null
                        ? fmtDec(lang, summary.cumulativeGpa, 2)
                        : ui.exportNa}
                    </strong>
                  </span>
                  <span className="meta">
                    {fmtCredits(lang, summary?.earnedCredits ?? 0)} {ui.semesterEarnedShort} ·{' '}
                    {fmtDec(lang, summary?.qualityPoints ?? 0, 2)} {ui.semesterQpLabel}
                  </span>
                  {summary && summary.replacedCreditsTotal > 0 && (
                    <span className="gpa-badge gpa-badge-warn">
                      {ui.semesterRepeatNote}: {fmtCredits(lang, summary.replacedCreditsTotal)}
                    </span>
                  )}

                  <div className="row gpa-no-print" style={{ gap: '0.25rem' }}>
                    <button
                      type="button"
                      className="btn"
                      style={{ padding: '0.25rem 0.45rem' }}
                      aria-label={ui.moveUp}
                      title={ui.moveUp}
                      disabled={sIdx === 0}
                      onClick={() => moveSemester(sIdx, -1)}
                    >
                      <IconChevronUp size={15} aria-hidden />
                    </button>
                    <button
                      type="button"
                      className="btn"
                      style={{ padding: '0.25rem 0.45rem' }}
                      aria-label={ui.moveDown}
                      title={ui.moveDown}
                      disabled={sIdx === semesters.length - 1}
                      onClick={() => moveSemester(sIdx, 1)}
                    >
                      <IconChevronDown size={15} aria-hidden />
                    </button>
                    <button
                      type="button"
                      className="btn"
                      style={{ padding: '0.25rem 0.45rem' }}
                      aria-label={ui.removeSemester}
                      title={ui.removeSemester}
                      onClick={() => removeSemester(sem.id)}
                    >
                      <IconTrash size={15} aria-hidden />
                    </button>
                  </div>
                </div>
              </div>

              {sem.courses.length === 0 ? (
                <div className="meta" style={{ fontSize: '0.88rem' }}>{ui.noCoursesHint}</div>
              ) : (
                <div className="table-scroll">
                  <table className="gpa-course-table" style={{ width: '100%' }}>
                    <thead>
                      <tr>
                        <th style={{ minWidth: '88px' }}>{ui.colCode}</th>
                        <th style={{ minWidth: '150px' }}>{ui.colName}</th>
                        <th style={{ minWidth: '72px' }}>{ui.colCredits}</th>
                        <th style={{ minWidth: '112px' }}>{ui.colStatus}</th>
                        <th style={{ minWidth: '96px' }}>{ui.colGrade}</th>
                        {scale.supportsTiers && <th style={{ minWidth: '118px' }}>{ui.colTier}</th>}
                        <th style={{ minWidth: '54px', textAlign: 'end' }}>{ui.colPoints}</th>
                        <th style={{ minWidth: '62px', textAlign: 'end' }}>{ui.colQp}</th>
                        <th className="gpa-no-print" style={{ minWidth: '108px' }}>{ui.colActions}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sem.courses.map((course, cIdx) => {
                        const ev = summary?.courseEvaluations[cIdx];
                        const isGraded = course.status === 'graded';
                        return (
                          <Fragment key={course.id}>
                            <tr>
                              <td>
                                <input
                                  type="text"
                                  placeholder={ui.codePlaceholder}
                                  aria-label={ui.colCode}
                                  value={course.code}
                                  onChange={(e) => updateCourse(sem.id, course.id, 'code', e.target.value)}
                                />
                              </td>
                              <td>
                                <input
                                  type="text"
                                  placeholder={ui.namePlaceholder}
                                  aria-label={ui.colName}
                                  value={course.name}
                                  onChange={(e) => updateCourse(sem.id, course.id, 'name', e.target.value)}
                                />
                              </td>
                              <td>
                                <input
                                  type="number"
                                  min={BOUNDS.minCredits}
                                  max={BOUNDS.maxCredits}
                                  step="0.5"
                                  aria-label={ui.colCredits}
                                  value={Number.isFinite(course.credits) ? course.credits : ''}
                                  onChange={(e) => {
                                    const val = parseNum(e.target.value);
                                    updateCourse(sem.id, course.id, 'credits', val);
                                  }}
                                />
                              </td>
                              <td>
                                <select
                                  aria-label={ui.colStatus}
                                  value={course.status}
                                  onChange={(e) =>
                                    updateCourse(sem.id, course.id, 'status', e.target.value as CourseStatus)
                                  }
                                >
                                  {COURSE_STATUSES.map((st) => (
                                    <option key={st} value={st}>
                                      {ui[STATUS_LABEL_KEYS[st]]}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td>
                                <select
                                  aria-label={ui.colGrade}
                                  disabled={!isGraded}
                                  value={course.grade}
                                  onChange={(e) => updateCourse(sem.id, course.id, 'grade', e.target.value)}
                                >
                                  {scale.grades.map((g) => (
                                    <option key={g.code} value={g.code}>
                                      {g.range10 ? `${g.code} (${g.range10})` : `${g.code} (${fmtDec(lang, g.points, 2)})`}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              {scale.supportsTiers && (
                                <td>
                                  <select
                                    aria-label={ui.colTier}
                                    disabled={!isGraded}
                                    value={course.tier}
                                    onChange={(e) =>
                                      updateCourse(sem.id, course.id, 'tier', e.target.value as CourseTier)
                                    }
                                  >
                                    {COURSE_TIERS.map((t) => (
                                      <option key={t} value={t}>
                                        {ui[TIER_LABEL_KEYS[t]]}
                                      </option>
                                    ))}
                                  </select>
                                </td>
                              )}
                              <td style={{ textAlign: 'end', fontVariantNumeric: 'tabular-nums' }}>
                                {ev && ev.countedInGpa ? fmtDec(lang, ev.effectivePoints, 2) : '—'}
                              </td>
                              <td style={{ textAlign: 'end', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                                {ev && ev.countedInGpa ? fmtDec(lang, ev.qualityPoints, 2) : '—'}
                              </td>
                              <td className="gpa-no-print">
                                <div className="row" style={{ gap: '0.2rem', flexWrap: 'nowrap' }}>
                                  <button
                                    type="button"
                                    className="btn"
                                    style={{
                                      padding: '0.25rem 0.42rem',
                                      fontSize: '0.72rem',
                                      borderColor: course.isRepeat ? '#2563eb' : undefined,
                                      color: course.isRepeat ? '#2563eb' : undefined,
                                    }}
                                    disabled={!isGraded}
                                    aria-pressed={course.isRepeat}
                                    title={ui.repeatToggle}
                                    aria-label={ui.repeatToggle}
                                    onClick={() =>
                                      updateCourse(sem.id, course.id, 'isRepeat', !course.isRepeat)
                                    }
                                  >
                                    {ui.repeatShort}
                                  </button>
                                  <button
                                    type="button"
                                    className="btn"
                                    style={{ padding: '0.25rem 0.38rem' }}
                                    title={ui.duplicateCourse}
                                    aria-label={ui.duplicateCourse}
                                    disabled={sem.courses.length >= BOUNDS.maxCoursesPerSemester}
                                    onClick={() => duplicateCourse(sem.id, course)}
                                  >
                                    <IconCopy size={14} aria-hidden />
                                  </button>
                                  <button
                                    type="button"
                                    className="btn"
                                    style={{ padding: '0.25rem 0.38rem' }}
                                    title={ui.removeCourse}
                                    aria-label={ui.removeCourse}
                                    onClick={() => removeCourse(sem.id, course.id)}
                                  >
                                    <IconTrash size={14} aria-hidden />
                                  </button>
                                </div>
                              </td>
                            </tr>

                            {isGraded && course.isRepeat && (
                              <tr key={`${course.id}-repeat`} className="gpa-repeat-row">
                                <td colSpan={scale.supportsTiers ? 9 : 8}>
                                  <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center', fontSize: '0.82rem' }}>
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontWeight: 600 }}>
                                      <IconInfoCircle size={15} aria-hidden />
                                      {ui.repeatToggle}:
                                    </span>
                                    <label className="row" style={{ gap: '0.35rem', alignItems: 'center' }}>
                                      <span>{ui.replacedGradeLabel}</span>
                                      <select
                                        style={{ width: 'auto' }}
                                        value={course.replacedGrade}
                                        onChange={(e) =>
                                          updateCourse(sem.id, course.id, 'replacedGrade', e.target.value)
                                        }
                                      >
                                        {scale.grades.map((g) => (
                                          <option key={g.code} value={g.code}>
                                            {g.code} ({fmtDec(lang, g.points, 2)})
                                          </option>
                                        ))}
                                      </select>
                                    </label>
                                    <label className="row" style={{ gap: '0.35rem', alignItems: 'center' }}>
                                      <span>{ui.replacedCreditsLabel}</span>
                                      <input
                                        type="number"
                                        style={{ width: '68px' }}
                                        min={BOUNDS.minCredits}
                                        max={BOUNDS.maxCredits}
                                        step="0.5"
                                        value={Number.isFinite(course.replacedCredits) ? course.replacedCredits : ''}
                                        onChange={(e) =>
                                          updateCourse(sem.id, course.id, 'replacedCredits', parseNum(e.target.value))
                                        }
                                      />
                                    </label>
                                    {scale.supportsTiers && (
                                      <label className="row" style={{ gap: '0.35rem', alignItems: 'center' }}>
                                        <span>{ui.replacedTierLabel}</span>
                                        <select
                                          style={{ width: 'auto' }}
                                          value={course.replacedTier}
                                          onChange={(e) =>
                                            updateCourse(sem.id, course.id, 'replacedTier', e.target.value as CourseTier)
                                          }
                                        >
                                          {COURSE_TIERS.map((t) => (
                                            <option key={t} value={t}>
                                              {ui[TIER_LABEL_KEYS[t]]}
                                            </option>
                                          ))}
                                        </select>
                                      </label>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="gpa-no-print">
                <button
                  type="button"
                  className="btn"
                  disabled={sem.courses.length >= BOUNDS.maxCoursesPerSemester}
                  onClick={() => addCourse(sem.id)}
                >
                  <IconPlus size={16} aria-hidden />
                  {ui.addCourse}
                </button>
              </div>
            </div>
          );
        })}
      </section>

      {/* Trend Chart + Target GPA What-If Solver */}
      <div className="split" style={{ gap: '1rem' }}>
        <section className="panel stack" style={{ gap: '0.75rem' }}>
          <h3 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.chartTitle}</h3>
          <TrendChart
            lang={lang}
            ui={ui}
            summaries={result.semesters}
            scaleMax={scale.maxPoints}
            targetLine={thresholds.cumLaude}
          />
        </section>

        <section className="panel stack" style={{ gap: '0.85rem' }}>
          <h3 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.solverTitle}</h3>
          <div className="pair" style={{ gap: '0.65rem' }}>
            <label htmlFor={solverTargetId} className="stack" style={{ gap: '0.2rem', fontSize: '0.86rem' }}>
              <span>{ui.solverTargetLabel}</span>
              <input
                id={solverTargetId}
                type="number"
                min={0}
                max={scale.maxPoints}
                step="0.01"
                value={targetGpaStr}
                onChange={(e) => setTargetGpaStr(e.target.value)}
              />
            </label>
            <label htmlFor={solverRemainingId} className="stack" style={{ gap: '0.2rem', fontSize: '0.86rem' }}>
              <span>{ui.solverRemainingLabel}</span>
              <input
                id={solverRemainingId}
                type="number"
                min={BOUNDS.minRemainingCredits}
                max={BOUNDS.maxRemainingCredits}
                step="0.5"
                value={remainingCreditsStr}
                onChange={(e) => setRemainingCreditsStr(e.target.value)}
              />
            </label>
          </div>

          <div className="stack" style={{ gap: '0.45rem' }}>
            <div>
              <span className={solverStatusStyle.className}>{solverStatusStyle.title}</span>
            </div>
            <p className="meta" style={{ margin: 0, fontSize: '0.86rem' }}>
              {solverStatusStyle.body}
            </p>
          </div>

          {targetResult.feasibility !== 'invalid' && (
            <div className="gpa-solver-grid">
              <div className="gpa-kpi">
                <div className="meta" style={{ fontSize: '0.8rem' }}>{ui.solverRequiredLabel}</div>
                <div className="gpa-kpi-val" style={{ fontSize: '1.35rem' }}>
                  {targetResult.requiredGpa !== null ? fmtDec(lang, targetResult.requiredGpa, 2) : ui.exportNa}
                </div>
                {targetResult.closestGradeCode && (
                  <div className="gpa-kpi-sub">
                    {ui.solverClosestGradeLabel}: <strong>{targetResult.closestGradeCode}</strong>
                  </div>
                )}
              </div>

              <div className="gpa-kpi">
                <div className="meta" style={{ fontSize: '0.8rem' }}>{ui.solverMaxPossibleLabel}</div>
                <div className="gpa-kpi-val" style={{ fontSize: '1.35rem' }}>
                  {fmtDec(lang, targetResult.maxPossibleGpa, 2)}
                </div>
                <div className="gpa-kpi-sub">
                  {ui.solverMinPossibleLabel}: {fmtDec(lang, targetResult.minPossibleGpa, 2)}
                </div>
              </div>

              <div className="gpa-kpi">
                <div className="meta" style={{ fontSize: '0.8rem' }}>{ui.solverNeededQpLabel}</div>
                <div className="gpa-kpi-val" style={{ fontSize: '1.35rem' }}>
                  {fmtDec(lang, targetResult.neededQualityPoints, 2)}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Export & Print */}
      <section className="panel stack gpa-no-print" style={{ gap: '0.75rem' }}>
        <h3 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.exportHeading}</h3>
        <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <Copy text={summaryText} common={common}>
            {ui.exportCopySummary}
          </Copy>
          <Download
            common={common}
            text={csvText}
            name={ui.exportCsvFilename}
            type="text/csv"
          />
          <button
            type="button"
            className="btn"
            onClick={() => window.print()}
          >
            <IconPrinter size={18} aria-hidden />
            {ui.exportPrint}
          </button>
        </div>
        <pre className="output" dir="ltr" style={{ maxHeight: '220px', overflow: 'auto', fontSize: '0.8rem', margin: 0 }}>
          {summaryText}
        </pre>
      </section>

      <div className="gpa-print-only">{ui.printNote}</div>
    </div>
  );
}
