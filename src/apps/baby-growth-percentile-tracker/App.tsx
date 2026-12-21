import { useId, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsExchange,
  IconCalculator,
  IconCalendar,
  IconCircleCheck,
  IconDownload,
  IconInfoCircle,
  IconPlus,
  IconRefresh,
  IconShieldLock,
  IconSparkles,
  IconTable,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  addMonthsToIsoDate,
  BOUNDS,
  buildBackupJson,
  buildCsvReport,
  buildPercentileCurves,
  buildTextSummary,
  computeAgeMonthsFromDates,
  computeMetricTrends,
  displayToMetricValue,
  evaluateVisits,
  getMetricBounds,
  getSampleState,
  isValidIsoDate,
  METRIC_IDS,
  metricToDisplayValue,
  parseBackupJson,
  type AgeInputMode,
  type BackupErrorCode,
  type ExportLabels,
  type GrowthVisit,
  type MetricEvaluation,
  type MetricId,
  type PercentileBand,
  type Sex,
  type TrackerState,
  type UnitSystem,
} from './whoGrowth';

type FormState = {
  ageMode: AgeInputMode;
  visitDate: string;
  ageMonths: string;
  weight: string;
  length: string;
  head: string;
  note: string;
};

type StatusBanner = {
  kind: 'success' | 'error';
  message: string;
};

const BAND_STYLES: Record<PercentileBand, { bg: string; fg: string; border: string }> = {
  belowP3: { bg: 'rgba(217, 119, 6, 0.14)', fg: '#b45309', border: 'rgba(217, 119, 6, 0.35)' },
  p3ToP15: { bg: 'rgba(14, 165, 233, 0.14)', fg: '#0369a1', border: 'rgba(14, 165, 233, 0.35)' },
  p15ToP85: { bg: 'rgba(13, 148, 136, 0.14)', fg: '#0f766e', border: 'rgba(13, 148, 136, 0.35)' },
  p85ToP97: { bg: 'rgba(14, 165, 233, 0.14)', fg: '#0369a1', border: 'rgba(14, 165, 233, 0.35)' },
  aboveP97: { bg: 'rgba(217, 119, 6, 0.14)', fg: '#b45309', border: 'rgba(217, 119, 6, 0.35)' },
};

const BAND_LABEL_KEYS: Record<PercentileBand, string> = {
  belowP3: 'bandBelowP3',
  p3ToP15: 'bandP3ToP15',
  p15ToP85: 'bandP15ToP85',
  p85ToP97: 'bandP85ToP97',
  aboveP97: 'bandAboveP97',
};

const METRIC_LABEL_KEYS: Record<MetricId, string> = {
  weight: 'metricWeight',
  length: 'metricLength',
  head: 'metricHead',
};

const METRIC_SHORT_KEYS: Record<MetricId, string> = {
  weight: 'shortWeight',
  length: 'shortLength',
  head: 'shortHead',
};

const BACKUP_ERR_KEYS: Record<BackupErrorCode, string> = {
  invalidJson: 'importErrInvalidJson',
  invalidSchema: 'importErrInvalidSchema',
  invalidSex: 'importErrInvalidSex',
  invalidUnits: 'importErrInvalidUnits',
  emptyVisits: 'importErrEmptyVisits',
  tooManyVisits: 'importErrTooManyVisits',
  invalidVisit: 'importErrInvalidVisit',
};

function fmtDec(lang: AppProps['lang'], value: number, digits: number): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtSigned(lang: AppProps['lang'], value: number, digits: number): string {
  const prefix = value > 0 ? '+' : '';
  return `${prefix}${fmtDec(lang, value, digits)}`;
}

function parseOptionalNumber(raw: string): number | null | 'invalid' {
  const trimmed = raw.trim().replace(',', '.');
  if (!trimmed) return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num)) return 'invalid';
  return num;
}

function createInitialForm(birthDate: string): FormState {
  const defaultDate = birthDate && isValidIsoDate(birthDate) ? addMonthsToIsoDate(birthDate, 12) : '';
  return {
    ageMode: birthDate && isValidIsoDate(birthDate) ? 'dates' : 'months',
    visitDate: defaultDate,
    ageMonths: '12',
    weight: '',
    length: '',
    head: '',
    note: '',
  };
}

function triggerJsonDownload(content: string, filename: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type: 'application/json;charset=utf-8' }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const uid = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const nextIdCounter = useRef<number>(100);

  const [state, setState] = useState<TrackerState>(() => getSampleState('boy', 'metric'));
  const [activeMetric, setActiveMetric] = useState<MetricId>('weight');
  const [selectedVisitId, setSelectedVisitId] = useState<string>('sample-5');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(() => createInitialForm('2025-06-15'));
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [status, setStatus] = useState<StatusBanner | null>(null);

  const evaluations = useMemo(
    () => evaluateVisits(state.sex, state.visits),
    [state.sex, state.visits],
  );
  const trends = useMemo(() => computeMetricTrends(evaluations), [evaluations]);
  const curvePoints = useMemo(
    () => buildPercentileCurves(state.sex, activeMetric, 0.5, state.units),
    [state.sex, activeMetric, state.units],
  );

  const unitLabel = (metric: MetricId): string => {
    if (metric === 'weight') return state.units === 'metric' ? ui.unitKg : ui.unitLb;
    return state.units === 'metric' ? ui.unitCm : ui.unitIn;
  };

  const valueDigits = (metric: MetricId): number => (metric === 'weight' ? 2 : 1);

  const selectedEval = useMemo(() => {
    const match = evaluations.find((e) => e.visit.id === selectedVisitId);
    if (match) return match;
    return evaluations.length > 0 ? evaluations[evaluations.length - 1] ?? null : null;
  }, [evaluations, selectedVisitId]);

  const selectedMetricEval: MetricEvaluation | null = selectedEval
    ? selectedEval[activeMetric]
    : null;

  const computedPreviewAge = useMemo(() => {
    if (form.ageMode !== 'dates') return null;
    if (!state.birthDate || !form.visitDate) return null;
    return computeAgeMonthsFromDates(state.birthDate, form.visitDate);
  }, [form.ageMode, form.visitDate, state.birthDate]);

  const exportLabels: ExportLabels = useMemo(
    () => ({
      title: ui.summaryTitle,
      sexLabel: ui.summarySexLabel,
      sexValue: state.sex === 'boy' ? ui.sexBoy : ui.sexGirl,
      standardLine: ui.summaryStandardLine,
      disclaimer: ui.disclaimerBody,
      colDate: ui.colDate,
      colAge: ui.colAge,
      colWeight: ui.shortWeight,
      colWeightZ: ui.csvColWeightZ,
      colWeightPct: ui.csvColWeightPct,
      colLength: ui.shortLength,
      colLengthZ: ui.csvColLengthZ,
      colLengthPct: ui.csvColLengthPct,
      colHead: ui.shortHead,
      colHeadZ: ui.csvColHeadZ,
      colHeadPct: ui.csvColHeadPct,
      colNote: ui.colNote,
      weightUnit: state.units === 'metric' ? ui.unitKg : ui.unitLb,
      lengthUnit: state.units === 'metric' ? ui.unitCm : ui.unitIn,
      monthsUnit: ui.unitMo,
    }),
    [state.sex, state.units, ui],
  );

  const summaryText = useMemo(
    () => buildTextSummary(state, exportLabels),
    [state, exportLabels],
  );
  const csvText = useMemo(
    () => buildCsvReport(state, exportLabels),
    [state, exportLabels],
  );
  const backupJson = useMemo(() => buildBackupJson(state), [state]);

  const handleLoadSample = (sex: Sex) => {
    const sample = getSampleState(sex, state.units);
    setState(sample);
    setSelectedVisitId('sample-5');
    setEditingId(null);
    setForm(createInitialForm(sample.birthDate));
    setFormErrors([]);
    setStatus({ kind: 'success', message: ui.statusSampleLoaded });
  };

  const handleUnitChange = (nextUnits: UnitSystem) => {
    if (nextUnits === state.units) return;
    // Convert any in-progress typed numbers smoothly so nothing shifts unexpectedly
    const convertField = (raw: string, metric: MetricId): string => {
      const parsed = parseOptionalNumber(raw);
      if (parsed === null || parsed === 'invalid') return raw;
      const metricVal = displayToMetricValue(metric, parsed, state.units);
      const nextVal = metricToDisplayValue(metric, metricVal, nextUnits);
      return nextVal.toFixed(metric === 'weight' ? 2 : 1);
    };
    setForm((prev) => ({
      ...prev,
      weight: convertField(prev.weight, 'weight'),
      length: convertField(prev.length, 'length'),
      head: convertField(prev.head, 'head'),
    }));
    setState((prev) => ({ ...prev, units: nextUnits }));
  };

  const handleEditVisit = (visit: GrowthVisit) => {
    setEditingId(visit.id);
    setSelectedVisitId(visit.id);
    setFormErrors([]);
    setStatus(null);
    const hasDates = Boolean(state.birthDate && isValidIsoDate(state.birthDate) && visit.date);
    setForm({
      ageMode: hasDates ? 'dates' : 'months',
      visitDate: visit.date || addMonthsToIsoDate(state.birthDate, visit.ageMonths),
      ageMonths: String(visit.ageMonths),
      weight:
        visit.weightKg === null
          ? ''
          : metricToDisplayValue('weight', visit.weightKg, state.units).toFixed(2),
      length:
        visit.lengthCm === null
          ? ''
          : metricToDisplayValue('length', visit.lengthCm, state.units).toFixed(1),
      head:
        visit.headCm === null
          ? ''
          : metricToDisplayValue('head', visit.headCm, state.units).toFixed(1),
      note: visit.note,
    });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setFormErrors([]);
    setForm(createInitialForm(state.birthDate));
  };

  const handleDeleteVisit = (visitId: string) => {
    const remaining: GrowthVisit[] = state.visits.filter((v) => v.id !== visitId);
    setState((prev) => ({
      ...prev,
      visits: prev.visits.filter((v) => v.id !== visitId),
    }));
    if (selectedVisitId === visitId) {
      const sorted = remaining.slice().sort((a, b) => a.ageMonths - b.ageMonths);
      const last = sorted[sorted.length - 1];
      setSelectedVisitId(last ? last.id : '');
    }
    if (editingId === visitId) {
      setEditingId(null);
      setForm(createInitialForm(state.birthDate));
    }
    setStatus({ kind: 'success', message: ui.statusVisitDeleted });
  };

  const handleSubmitVisit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errs: string[] = [];

    if (!editingId && state.visits.length >= BOUNDS.maxVisits) {
      errs.push(ui.errMaxVisits);
      setFormErrors(errs);
      return;
    }

    let resolvedAge = Number.NaN;
    let resolvedDate = '';

    if (form.ageMode === 'dates') {
      if (!isValidIsoDate(state.birthDate)) {
        errs.push(ui.errBirthDateInvalid);
      } else if (!isValidIsoDate(form.visitDate)) {
        errs.push(ui.errVisitDateInvalid);
      } else {
        const computed = computeAgeMonthsFromDates(state.birthDate, form.visitDate);
        if (computed === null) {
          errs.push(ui.errVisitDateInvalid);
        } else if (computed < BOUNDS.ageMin || computed > BOUNDS.ageMax) {
          errs.push(ui.errAgeRange);
        } else {
          resolvedAge = computed;
          resolvedDate = form.visitDate;
        }
      }
    } else {
      const parsedAge = parseOptionalNumber(form.ageMonths);
      if (parsedAge === null || parsedAge === 'invalid' || parsedAge < BOUNDS.ageMin || parsedAge > BOUNDS.ageMax) {
        errs.push(ui.errAgeRange);
      } else {
        resolvedAge = Math.round(parsedAge * 100) / 100;
        resolvedDate =
          state.birthDate && isValidIsoDate(state.birthDate)
            ? addMonthsToIsoDate(state.birthDate, resolvedAge)
            : '';
      }
    }

    const parseMetric = (raw: string, metric: MetricId, errMsg: string): number | null => {
      const parsed = parseOptionalNumber(raw);
      if (parsed === null) return null;
      if (parsed === 'invalid' || parsed <= 0) {
        errs.push(errMsg);
        return null;
      }
      const metricVal = displayToMetricValue(metric, parsed, state.units);
      const bounds = getMetricBounds(metric);
      if (metricVal < bounds.min || metricVal > bounds.max) {
        errs.push(errMsg);
        return null;
      }
      return Math.round(metricVal * 1000) / 1000;
    };

    const weightKg = parseMetric(form.weight, 'weight', ui.errWeightRange);
    const lengthCm = parseMetric(form.length, 'length', ui.errLengthRange);
    const headCm = parseMetric(form.head, 'head', ui.errHeadRange);

    if (
      weightKg === null &&
      lengthCm === null &&
      headCm === null &&
      !form.weight.trim() &&
      !form.length.trim() &&
      !form.head.trim()
    ) {
      errs.push(ui.errNeedOneMetric);
    }

    if (errs.length > 0) {
      setFormErrors(errs);
      setStatus(null);
      return;
    }

    const cleanNote = form.note.trim().slice(0, BOUNDS.maxNoteLength);

    if (editingId) {
      setState((prev) => ({
        ...prev,
        visits: prev.visits.map((v) =>
          v.id === editingId
            ? {
                ...v,
                date: resolvedDate,
                ageMonths: resolvedAge,
                weightKg,
                lengthCm,
                headCm,
                note: cleanNote,
              }
            : v,
        ),
      }));
      setSelectedVisitId(editingId);
      setEditingId(null);
      setStatus({ kind: 'success', message: ui.statusVisitUpdated });
    } else {
      nextIdCounter.current += 1;
      const newId = `visit-${nextIdCounter.current}`;
      const newVisit: GrowthVisit = {
        id: newId,
        date: resolvedDate,
        ageMonths: resolvedAge,
        weightKg,
        lengthCm,
        headCm,
        note: cleanNote,
      };
      setState((prev) => ({ ...prev, visits: [...prev.visits, newVisit] }));
      setSelectedVisitId(newId);
      setStatus({ kind: 'success', message: ui.statusVisitAdded });
    }

    setFormErrors([]);
    setForm((prev) => ({
      ...prev,
      weight: '',
      length: '',
      head: '',
      note: '',
    }));
  };

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const result = parseBackupJson(text);
      if (!result.ok) {
        const key = BACKUP_ERR_KEYS[result.error];
        setStatus({ kind: 'error', message: ui[key] ?? ui.importErrInvalidSchema });
        return;
      }
      setState(result.state);
      const last = result.state.visits[result.state.visits.length - 1];
      setSelectedVisitId(last ? last.id : '');
      setEditingId(null);
      setForm(createInitialForm(result.state.birthDate));
      setFormErrors([]);
      setStatus({ kind: 'success', message: ui.importSuccess });
    } catch {
      setStatus({ kind: 'error', message: ui.importErrInvalidJson });
    }
  };

  // --- SVG chart geometry ---
  const svgWidth = 720;
  const svgHeight = 340;
  const padLeft = 56;
  const padRight = 48;
  const padTop = 22;
  const padBottom = 46;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;

  const chartData = useMemo(() => {
    const plotted: { visit: GrowthVisit; ev: MetricEvaluation; yDisplay: number }[] = [];
    for (const item of evaluations) {
      const ev = item[activeMetric];
      if (!ev) continue;
      plotted.push({
        visit: item.visit,
        ev,
        yDisplay: metricToDisplayValue(activeMetric, ev.valueMetric, state.units),
      });
    }

    const yValues: number[] = [];
    for (const p of curvePoints) {
      yValues.push(p.p3, p.p97);
    }
    for (const pt of plotted) {
      yValues.push(pt.yDisplay);
    }

    const rawMin = yValues.reduce((acc, v) => (v < acc ? v : acc), Number.POSITIVE_INFINITY);
    const rawMax = yValues.reduce((acc, v) => (v > acc ? v : acc), Number.NEGATIVE_INFINITY);
    const span = Math.max(1, rawMax - rawMin);
    const yMin = Math.max(0, rawMin - span * 0.08);
    const yMax = rawMax + span * 0.08;

    const xOf = (age: number) => padLeft + ((age - BOUNDS.ageMin) / (BOUNDS.ageMax - BOUNDS.ageMin)) * plotW;
    const yOf = (val: number) => padTop + plotH - ((val - yMin) / Math.max(1e-6, yMax - yMin)) * plotH;

    const linePath = (selector: (pt: (typeof curvePoints)[number]) => number) =>
      curvePoints
        .map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${xOf(pt.ageMonths).toFixed(1)},${yOf(selector(pt)).toFixed(1)}`)
        .join(' ');

    const areaPath = (
      topSelector: (pt: (typeof curvePoints)[number]) => number,
      bottomSelector: (pt: (typeof curvePoints)[number]) => number,
    ) => {
      const forward = curvePoints
        .map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${xOf(pt.ageMonths).toFixed(1)},${yOf(topSelector(pt)).toFixed(1)}`)
        .join(' ');
      const backward = [...curvePoints]
        .reverse()
        .map((pt) => `L${xOf(pt.ageMonths).toFixed(1)},${yOf(bottomSelector(pt)).toFixed(1)}`)
        .join(' ');
      return `${forward} ${backward} Z`;
    };

    const yTickCount = 5;
    const yTicks: number[] = [];
    for (let i = 0; i <= yTickCount; i += 1) {
      yTicks.push(yMin + ((yMax - yMin) * i) / yTickCount);
    }

    const babyPath = plotted
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${xOf(pt.visit.ageMonths).toFixed(1)},${yOf(pt.yDisplay).toFixed(1)}`)
      .join(' ');

    const lastCurve = curvePoints[curvePoints.length - 1];

    return {
      plotted,
      xOf,
      yOf,
      yTicks,
      bandOuter: areaPath((p) => p.p97, (p) => p.p3),
      bandInner: areaPath((p) => p.p85, (p) => p.p15),
      lineP3: linePath((p) => p.p3),
      lineP15: linePath((p) => p.p15),
      lineP50: linePath((p) => p.p50),
      lineP85: linePath((p) => p.p85),
      lineP97: linePath((p) => p.p97),
      babyPath,
      lastCurve,
    };
  }, [activeMetric, curvePoints, evaluations, state.units]);

  const xTicks = [0, 3, 6, 9, 12, 15, 18, 21, 24];

  return (
    <div className="stack" dir={dir}>
      {/* Privacy & Disclaimer bar */}
      <div
        className="panel"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '0.65rem',
          borderInlineStart: '4px solid #0f766e',
          padding: '0.9rem 1.05rem',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontWeight: 600,
            fontSize: '0.92rem',
            color: '#0f766e',
          }}
        >
          <IconShieldLock size={18} aria-hidden />
          <span>{ui.privacyBadge}</span>
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.5rem',
            fontSize: '0.86rem',
            lineHeight: 1.45,
          }}
          className="meta"
        >
          <IconInfoCircle size={17} aria-hidden style={{ flexShrink: 0, marginTop: '0.15rem' }} />
          <span>
            <strong>{ui.disclaimerTitle}:</strong> {ui.disclaimerBody}
          </span>
        </div>
      </div>

      {/* Status notification */}
      {status && (
        <div
          role={status.kind === 'error' ? 'alert' : 'status'}
          className="panel"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.55rem',
            padding: '0.75rem 1rem',
            borderColor: status.kind === 'error' ? '#dc2626' : '#0f766e',
            color: status.kind === 'error' ? '#991b1b' : '#0f766e',
            background:
              status.kind === 'error'
                ? 'rgba(220, 38, 38, 0.08)'
                : 'rgba(13, 148, 136, 0.08)',
            fontSize: '0.9rem',
            fontWeight: 500,
          }}
        >
          {status.kind === 'error' ? (
            <IconAlertTriangle size={18} aria-hidden />
          ) : (
            <IconCircleCheck size={18} aria-hidden />
          )}
          <span>{status.message}</span>
        </div>
      )}

      {/* Profile & Settings */}
      <section className="panel stack" aria-label={ui.controlsHeading}>
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.controlsHeading}</h2>
          <div className="actions" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn"
              onClick={() => handleLoadSample('boy')}
            >
              <IconSparkles size={16} aria-hidden />
              {ui.loadSampleBoy}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => handleLoadSample('girl')}
            >
              <IconRefresh size={16} aria-hidden />
              {ui.loadSampleGirl}
            </button>
          </div>
        </div>

        <div className="pair" style={{ gap: '1rem', alignItems: 'start' }}>
          <div className="stack" style={{ gap: '0.45rem' }}>
            <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>{ui.sexLabel}</span>
            <div className="actions" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className={state.sex === 'boy' ? 'btn primary' : 'btn'}
                aria-pressed={state.sex === 'boy'}
                onClick={() => setState((prev) => ({ ...prev, sex: 'boy' }))}
              >
                {ui.sexBoy}
              </button>
              <button
                type="button"
                className={state.sex === 'girl' ? 'btn primary' : 'btn'}
                aria-pressed={state.sex === 'girl'}
                onClick={() => setState((prev) => ({ ...prev, sex: 'girl' }))}
              >
                {ui.sexGirl}
              </button>
            </div>
          </div>

          <div className="stack" style={{ gap: '0.45rem' }}>
            <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>
              <IconArrowsExchange
                size={15}
                aria-hidden
                style={{ verticalAlign: '-2px', marginInlineEnd: '0.3rem' }}
              />
              {ui.unitsLabel}
            </span>
            <div className="actions" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className={state.units === 'metric' ? 'btn primary' : 'btn'}
                aria-pressed={state.units === 'metric'}
                onClick={() => handleUnitChange('metric')}
              >
                {ui.unitsMetric}
              </button>
              <button
                type="button"
                className={state.units === 'imperial' ? 'btn primary' : 'btn'}
                aria-pressed={state.units === 'imperial'}
                onClick={() => handleUnitChange('imperial')}
              >
                {ui.unitsImperial}
              </button>
            </div>
          </div>
        </div>

        <label style={{ maxWidth: '18rem' }}>
          <span>{ui.birthDateLabel}</span>
          <input
            type="date"
            value={state.birthDate}
            onChange={(e) => setState((prev) => ({ ...prev, birthDate: e.target.value }))}
            style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
          />
          <span className="meta" style={{ fontSize: '0.8rem' }}>
            {ui.birthDateHint}
          </span>
        </label>
      </section>

      {/* Latest Checkup Snapshot Cards (also act as metric switcher) */}
      <section className="stack" aria-label={ui.summaryHeading}>
        <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.summaryHeading}</h2>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '0.85rem',
          }}
        >
          {METRIC_IDS.map((metric) => {
            const trend = trends[metric];
            const isActive = activeMetric === metric;
            const digits = valueDigits(metric);
            const u = unitLabel(metric);
            const badgeStyle = trend ? BAND_STYLES[trend.latestBand] : null;

            return (
              <button
                key={metric}
                type="button"
                className="panel"
                aria-pressed={isActive}
                onClick={() => setActiveMetric(metric)}
                style={{
                  textAlign: 'start',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.45rem',
                  borderColor: isActive ? '#0f766e' : undefined,
                  boxShadow: isActive ? '0 0 0 2px rgba(15, 118, 110, 0.2)' : undefined,
                  background: isActive ? 'rgba(13, 148, 136, 0.04)' : undefined,
                }}
              >
                <div className="row" style={{ gap: '0.5rem', alignItems: 'center', width: '100%' }}>
                  <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                    <IconCalculator
                      size={15}
                      aria-hidden
                      style={{ verticalAlign: '-2px', marginInlineEnd: '0.3rem', color: '#0f766e' }}
                    />
                    {ui[METRIC_LABEL_KEYS[metric]]}
                  </span>
                  {trend && badgeStyle && (
                    <span
                      style={{
                        fontSize: '0.74rem',
                        fontWeight: 600,
                        padding: '0.15rem 0.5rem',
                        borderRadius: '999px',
                        background: badgeStyle.bg,
                        color: badgeStyle.fg,
                        border: `1px solid ${badgeStyle.border}`,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {ui[BAND_LABEL_KEYS[trend.latestBand]]}
                    </span>
                  )}
                </div>

                {trend ? (
                  <>
                    <div
                      className="stat"
                      style={{
                        display: 'flex',
                        alignItems: 'baseline',
                        justifyContent: 'space-between',
                        gap: '0.75rem',
                        width: '100%',
                        flexWrap: 'wrap',
                      }}
                    >
                      <span style={{ display: 'flex', flexDirection: 'column' }}>
                        <span className="meta" style={{ fontSize: '0.72rem' }}>
                          {ui.statPercentile}
                        </span>
                        <strong
                          style={{
                            fontSize: '1.5rem',
                            direction: 'ltr',
                            fontVariantNumeric: 'tabular-nums',
                            color: '#0f766e',
                            lineHeight: 1.15,
                          }}
                        >
                          P{fmtDec(lang, trend.latestPercentile, 1)}
                        </strong>
                      </span>
                      <span
                        style={{
                          fontWeight: 600,
                          fontSize: '1rem',
                          direction: 'ltr',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {fmtDec(lang, metricToDisplayValue(metric, trend.latestValueMetric, state.units), digits)} {u}
                      </span>
                    </div>
                    <div
                      className="meta"
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: '0.5rem',
                        width: '100%',
                        fontSize: '0.82rem',
                        flexWrap: 'wrap',
                      }}
                    >
                      <span style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {ui.statZScore}: {fmtSigned(lang, trend.latestZScore, 2)}
                      </span>
                      <span style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {ui.statAge}: {fmtDec(lang, trend.latestAgeMonths, 1)} {ui.unitMo}
                      </span>
                    </div>
                    {trend.valueDeltaMetric !== null && trend.monthsElapsed !== null && (
                      <div
                        className="meta"
                        style={{
                          fontSize: '0.8rem',
                          direction: 'ltr',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {ui.statDelta}:{' '}
                        {fmtSigned(
                          lang,
                          metricToDisplayValue(metric, trend.valueDeltaMetric, state.units),
                          digits,
                        )}{' '}
                        {u} / {fmtDec(lang, trend.monthsElapsed, 1)} {ui.unitMo}
                      </div>
                    )}
                  </>
                ) : (
                  <p className="meta" style={{ margin: 0, fontSize: '0.88rem' }}>
                    {ui.statNoData}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Interactive WHO Percentile Curve SVG */}
      <section className="panel stack" aria-label={ui.chartHeading}>
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>
              {ui.chartHeading} — {ui[METRIC_LABEL_KEYS[activeMetric]]}
            </h2>
            <p className="meta" style={{ margin: '0.2rem 0 0', fontSize: '0.85rem' }}>
              {ui.chartSubtitle}
            </p>
          </div>
          <div className="actions" style={{ gap: '0.4rem', flexWrap: 'wrap' }}>
            {METRIC_IDS.map((metric) => (
              <button
                key={metric}
                type="button"
                className={activeMetric === metric ? 'btn primary' : 'btn'}
                aria-pressed={activeMetric === metric}
                onClick={() => setActiveMetric(metric)}
              >
                {ui[METRIC_SHORT_KEYS[metric]]}
              </button>
            ))}
          </div>
        </div>

        <div style={{ width: '100%', overflowX: 'auto' }}>
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            role="img"
            aria-label={ui.chartSvgAria}
            style={{
              width: '100%',
              minWidth: '280px',
              height: 'auto',
              display: 'block',
              direction: 'ltr',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {/* Horizontal grid lines & Y axis labels */}
            {chartData.yTicks.map((tick, idx) => {
              const y = chartData.yOf(tick);
              return (
                <g key={idx}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={svgWidth - padRight}
                    y2={y}
                    stroke="currentColor"
                    strokeOpacity={0.1}
                    strokeWidth={1}
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    fontSize={11}
                    fill="currentColor"
                    fillOpacity={0.72}
                    style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                  >
                    {fmtDec(lang, tick, activeMetric === 'weight' ? 1 : 0)}
                  </text>
                </g>
              );
            })}

            {/* Vertical grid lines & X axis labels */}
            {xTicks.map((age) => {
              const x = chartData.xOf(age);
              return (
                <g key={age}>
                  <line
                    x1={x}
                    y1={padTop}
                    x2={x}
                    y2={padTop + plotH}
                    stroke="currentColor"
                    strokeOpacity={0.08}
                    strokeWidth={1}
                  />
                  <text
                    x={x}
                    y={padTop + plotH + 18}
                    textAnchor="middle"
                    fontSize={11}
                    fill="currentColor"
                    fillOpacity={0.72}
                    style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                  >
                    {age}
                  </text>
                </g>
              );
            })}

            {/* Shaded WHO percentile reference bands */}
            <path d={chartData.bandOuter} fill="#0ea5e9" fillOpacity={0.12} />
            <path d={chartData.bandInner} fill="#14b8a6" fillOpacity={0.18} />

            {/* WHO Percentile curves */}
            <path
              d={chartData.lineP3}
              fill="none"
              stroke="#64748b"
              strokeWidth={1.3}
              strokeDasharray="4 4"
            />
            <path
              d={chartData.lineP97}
              fill="none"
              stroke="#64748b"
              strokeWidth={1.3}
              strokeDasharray="4 4"
            />
            <path d={chartData.lineP15} fill="none" stroke="#0d9488" strokeWidth={1.4} />
            <path d={chartData.lineP85} fill="none" stroke="#0d9488" strokeWidth={1.4} />
            <path d={chartData.lineP50} fill="none" stroke="#0f766e" strokeWidth={2.5} />

            {/* Direct right-edge percentile labels */}
            {chartData.lastCurve && (
              <g>
                <text x={svgWidth - padRight + 6} y={chartData.yOf(chartData.lastCurve.p97) + 4} fontSize={10} fill="#475569" fontWeight={600}>
                  P97
                </text>
                <text x={svgWidth - padRight + 6} y={chartData.yOf(chartData.lastCurve.p85) + 4} fontSize={10} fill="#0d9488" fontWeight={600}>
                  P85
                </text>
                <text x={svgWidth - padRight + 6} y={chartData.yOf(chartData.lastCurve.p50) + 4} fontSize={10.5} fill="#0f766e" fontWeight={700}>
                  P50
                </text>
                <text x={svgWidth - padRight + 6} y={chartData.yOf(chartData.lastCurve.p15) + 4} fontSize={10} fill="#0d9488" fontWeight={600}>
                  P15
                </text>
                <text x={svgWidth - padRight + 6} y={chartData.yOf(chartData.lastCurve.p3) + 4} fontSize={10} fill="#475569" fontWeight={600}>
                  P3
                </text>
              </g>
            )}

            {/* Baby trajectory line */}
            {chartData.plotted.length > 1 && (
              <path
                d={chartData.babyPath}
                fill="none"
                stroke="#2563eb"
                strokeWidth={2.4}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}

            {/* Baby plotted points */}
            {chartData.plotted.map(({ visit, yDisplay }) => {
              const cx = chartData.xOf(visit.ageMonths);
              const cy = chartData.yOf(yDisplay);
              const isSelected = selectedEval?.visit.id === visit.id;
              return (
                <g
                  key={visit.id}
                  onClick={() => setSelectedVisitId(visit.id)}
                  style={{ cursor: 'pointer' }}
                >
                  {isSelected && (
                    <circle cx={cx} cy={cy} r={10} fill="#2563eb" fillOpacity={0.22} />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isSelected ? 5.5 : 4.2}
                    fill={isSelected ? '#1d4ed8' : '#2563eb'}
                    stroke="#ffffff"
                    strokeWidth={2}
                  />
                  {/* Generous invisible hit area */}
                  <circle cx={cx} cy={cy} r={14} fill="transparent" />
                </g>
              );
            })}

            {/* Axis titles */}
            <text
              x={padLeft + plotW / 2}
              y={svgHeight - 8}
              textAnchor="middle"
              fontSize={12}
              fill="currentColor"
              fillOpacity={0.8}
            >
              {ui.chartAxisX}
            </text>
            <text
              x={16}
              y={padTop + plotH / 2}
              textAnchor="middle"
              fontSize={11.5}
              fill="currentColor"
              fillOpacity={0.8}
              transform={`rotate(-90 16 ${padTop + plotH / 2})`}
            >
              {unitLabel(activeMetric)}
            </text>
          </svg>
        </div>

        {/* Chart Legend */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.85rem 1.25rem',
            fontSize: '0.82rem',
            alignItems: 'center',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <span style={{ width: '18px', height: '3px', background: '#0f766e', display: 'inline-block' }} />
            {ui.legendP50}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <span style={{ width: '14px', height: '12px', background: 'rgba(20,184,166,0.28)', border: '1px solid #0d9488', display: 'inline-block', borderRadius: '2px' }} />
            {ui.legendInnerBand}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <span style={{ width: '14px', height: '12px', background: 'rgba(14,165,233,0.18)', border: '1px dashed #64748b', display: 'inline-block', borderRadius: '2px' }} />
            {ui.legendOuterBand}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <span style={{ width: '10px', height: '10px', background: '#2563eb', borderRadius: '50%', display: 'inline-block' }} />
            {ui.legendBaby}
          </span>
        </div>

        {/* Selected Visit Detail Strip */}
        <div
          style={{
            borderTop: '1px solid rgba(100,116,139,0.2)',
            paddingTop: '0.85rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5rem',
          }}
        >
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            <strong style={{ fontSize: '0.9rem' }}>{ui.selectedVisitTitle}</strong>
            <span className="meta" style={{ fontSize: '0.8rem' }}>
              {ui.selectedVisitHint}
            </span>
          </div>
          {selectedEval && selectedMetricEval ? (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
                gap: '0.65rem',
              }}
            >
              <div className="stat">
                <span className="meta" style={{ fontSize: '0.78rem' }}>{ui.selectedVisitAge}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {fmtDec(lang, selectedEval.visit.ageMonths, 2)} {ui.unitMo}
                </strong>
              </div>
              <div className="stat">
                <span className="meta" style={{ fontSize: '0.78rem' }}>{ui.selectedVisitValue}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {fmtDec(
                    lang,
                    metricToDisplayValue(activeMetric, selectedMetricEval.valueMetric, state.units),
                    valueDigits(activeMetric),
                  )}{' '}
                  {unitLabel(activeMetric)}
                </strong>
              </div>
              <div className="stat">
                <span className="meta" style={{ fontSize: '0.78rem' }}>{ui.selectedVisitMedian}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {fmtDec(
                    lang,
                    metricToDisplayValue(activeMetric, selectedMetricEval.lms.M, state.units),
                    valueDigits(activeMetric),
                  )}{' '}
                  {unitLabel(activeMetric)}
                </strong>
              </div>
              <div className="stat">
                <span className="meta" style={{ fontSize: '0.78rem' }}>{ui.selectedVisitPct}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', color: '#0f766e' }}>
                  P{fmtDec(lang, selectedMetricEval.percentile, 1)}
                </strong>
              </div>
              <div className="stat">
                <span className="meta" style={{ fontSize: '0.78rem' }}>{ui.selectedVisitZ}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {fmtSigned(lang, selectedMetricEval.zScore, 2)}
                </strong>
              </div>
            </div>
          ) : (
            <p className="meta" style={{ margin: 0, fontSize: '0.86rem' }}>
              {ui.statNoData}
            </p>
          )}
        </div>
      </section>

      {/* Split layout: Add/Edit Visit Form + Checkup Visit Log */}
      <div className="split" style={{ gap: '1rem', alignItems: 'start' }}>
        {/* Add / Edit Visit Form */}
        <form className="panel stack" onSubmit={handleSubmitVisit} noValidate>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.addVisitHeading}</h2>
            {editingId && (
              <span
                style={{
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  padding: '0.15rem 0.55rem',
                  borderRadius: '999px',
                  background: 'rgba(37, 99, 235, 0.12)',
                  color: '#1d4ed8',
                }}
              >
                {ui.editingBadge}
              </span>
            )}
          </div>

          <div className="stack" style={{ gap: '0.4rem' }}>
            <span style={{ fontSize: '0.86rem', fontWeight: 600 }}>
              <IconCalendar
                size={15}
                aria-hidden
                style={{ verticalAlign: '-2px', marginInlineEnd: '0.3rem' }}
              />
              {ui.ageModeLabel}
            </span>
            <div className="actions" style={{ gap: '0.45rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className={form.ageMode === 'dates' ? 'btn primary' : 'btn'}
                aria-pressed={form.ageMode === 'dates'}
                onClick={() => setForm((prev) => ({ ...prev, ageMode: 'dates' }))}
              >
                {ui.ageModeDates}
              </button>
              <button
                type="button"
                className={form.ageMode === 'months' ? 'btn primary' : 'btn'}
                aria-pressed={form.ageMode === 'months'}
                onClick={() => setForm((prev) => ({ ...prev, ageMode: 'months' }))}
              >
                {ui.ageModeMonths}
              </button>
            </div>
          </div>

          {form.ageMode === 'dates' ? (
            <label htmlFor={`${uid}-visit-date`}>
              <span>{ui.visitDateLabel}</span>
              <input
                id={`${uid}-visit-date`}
                type="date"
                value={form.visitDate}
                onChange={(e) => setForm((prev) => ({ ...prev, visitDate: e.target.value }))}
                style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
              />
              {computedPreviewAge !== null && (
                <span
                  className="meta"
                  style={{ fontSize: '0.8rem', direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                >
                  {ui.computedAgeLabel}: {fmtDec(lang, computedPreviewAge, 2)} {ui.unitMo}
                </span>
              )}
            </label>
          ) : (
            <label htmlFor={`${uid}-age-months`}>
              <span>{ui.ageMonthsLabel}</span>
              <input
                id={`${uid}-age-months`}
                type="number"
                inputMode="decimal"
                step="0.1"
                min={BOUNDS.ageMin}
                max={BOUNDS.ageMax}
                value={form.ageMonths}
                onChange={(e) => setForm((prev) => ({ ...prev, ageMonths: e.target.value }))}
                style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
              />
            </label>
          )}

          <div className="pair" style={{ gap: '0.75rem' }}>
            <label htmlFor={`${uid}-weight`}>
              <span>
                {ui.weightInputLabel} ({unitLabel('weight')})
              </span>
              <input
                id={`${uid}-weight`}
                type="number"
                inputMode="decimal"
                step="0.01"
                value={form.weight}
                onChange={(e) => setForm((prev) => ({ ...prev, weight: e.target.value }))}
                style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
              />
            </label>

            <label htmlFor={`${uid}-length`}>
              <span>
                {ui.lengthInputLabel} ({unitLabel('length')})
              </span>
              <input
                id={`${uid}-length`}
                type="number"
                inputMode="decimal"
                step="0.1"
                value={form.length}
                onChange={(e) => setForm((prev) => ({ ...prev, length: e.target.value }))}
                style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
              />
            </label>
          </div>

          <label htmlFor={`${uid}-head`}>
            <span>
              {ui.headInputLabel} ({unitLabel('head')})
            </span>
            <input
              id={`${uid}-head`}
              type="number"
              inputMode="decimal"
              step="0.1"
              value={form.head}
              onChange={(e) => setForm((prev) => ({ ...prev, head: e.target.value }))}
              style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
            />
          </label>

          <label htmlFor={`${uid}-note`}>
            <span>{ui.noteInputLabel}</span>
            <input
              id={`${uid}-note`}
              type="text"
              maxLength={BOUNDS.maxNoteLength}
              placeholder={ui.notePlaceholder}
              value={form.note}
              onChange={(e) => setForm((prev) => ({ ...prev, note: e.target.value }))}
            />
          </label>

          <p className="meta" style={{ margin: 0, fontSize: '0.8rem' }}>
            {ui.optionalHint}
          </p>

          {formErrors.length > 0 && (
            <div
              role="alert"
              style={{
                padding: '0.7rem 0.85rem',
                borderRadius: '0.5rem',
                border: '1px solid rgba(220, 38, 38, 0.45)',
                background: 'rgba(220, 38, 38, 0.08)',
                color: '#991b1b',
                fontSize: '0.86rem',
              }}
            >
              <strong style={{ display: 'block', marginBottom: '0.25rem' }}>
                {ui.errFixTitle}
              </strong>
              <ul style={{ margin: 0, paddingInlineStart: '1.2rem' }}>
                {formErrors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="actions" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
            <button type="submit" className="btn primary">
              <IconPlus size={17} aria-hidden />
              {editingId ? ui.btnUpdateVisit : ui.btnAddVisit}
            </button>
            {editingId && (
              <button type="button" className="btn" onClick={handleCancelEdit}>
                {ui.btnCancelEdit}
              </button>
            )}
          </div>
        </form>

        {/* Checkup Visit Log Table */}
        <section className="panel stack" aria-label={ui.visitsTableHeading}>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>
              <IconTable
                size={17}
                aria-hidden
                style={{ verticalAlign: '-3px', marginInlineEnd: '0.35rem', color: '#0f766e' }}
              />
              {ui.visitsTableHeading}
            </h2>
            <span className="meta" style={{ fontSize: '0.84rem', fontVariantNumeric: 'tabular-nums' }}>
              {evaluations.length} {ui.visitCountLabel}
            </span>
          </div>

          {evaluations.length === 0 ? (
            <p className="meta" style={{ margin: 0 }}>
              {ui.emptyVisits}
            </p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colAge}</th>
                    <th>{ui.colWeight}</th>
                    <th>{ui.colLength}</th>
                    <th>{ui.colHead}</th>
                    <th>{ui.colActions}</th>
                  </tr>
                </thead>
                <tbody>
                  {evaluations.map(({ visit, weight, length, head }) => {
                    const isSelected = selectedEval?.visit.id === visit.id;
                    return (
                      <tr
                        key={visit.id}
                        style={{
                          background: isSelected ? 'rgba(37, 99, 235, 0.08)' : undefined,
                        }}
                      >
                        <td>
                          <div style={{ fontWeight: 600, direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                            {fmtDec(lang, visit.ageMonths, 1)} {ui.unitMo}
                          </div>
                          {visit.date && (
                            <div className="meta" style={{ fontSize: '0.75rem', direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                              {visit.date}
                            </div>
                          )}
                          {visit.note && (
                            <div className="meta" style={{ fontSize: '0.75rem' }}>
                              {visit.note}
                            </div>
                          )}
                        </td>
                        <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                          {weight ? (
                            <>
                              <div>
                                {fmtDec(lang, metricToDisplayValue('weight', weight.valueMetric, state.units), 2)}{' '}
                                {unitLabel('weight')}
                              </div>
                              <div className="meta" style={{ fontSize: '0.76rem', color: '#0f766e', fontWeight: 600 }}>
                                P{fmtDec(lang, weight.percentile, 1)}
                              </div>
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                          {length ? (
                            <>
                              <div>
                                {fmtDec(lang, metricToDisplayValue('length', length.valueMetric, state.units), 1)}{' '}
                                {unitLabel('length')}
                              </div>
                              <div className="meta" style={{ fontSize: '0.76rem', color: '#0f766e', fontWeight: 600 }}>
                                P{fmtDec(lang, length.percentile, 1)}
                              </div>
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                          {head ? (
                            <>
                              <div>
                                {fmtDec(lang, metricToDisplayValue('head', head.valueMetric, state.units), 1)}{' '}
                                {unitLabel('head')}
                              </div>
                              <div className="meta" style={{ fontSize: '0.76rem', color: '#0f766e', fontWeight: 600 }}>
                                P{fmtDec(lang, head.percentile, 1)}
                              </div>
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td>
                          <div className="actions" style={{ gap: '0.35rem', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="btn"
                              aria-label={`${ui.btnInspect} ${fmtDec(lang, visit.ageMonths, 1)} ${ui.unitMo}`}
                              onClick={() => setSelectedVisitId(visit.id)}
                              style={{ padding: '0.28rem 0.5rem', fontSize: '0.78rem' }}
                            >
                              {ui.btnInspect}
                            </button>
                            <button
                              type="button"
                              className="btn"
                              aria-label={`${ui.btnEdit} ${fmtDec(lang, visit.ageMonths, 1)} ${ui.unitMo}`}
                              onClick={() => handleEditVisit(visit)}
                              style={{ padding: '0.28rem 0.5rem', fontSize: '0.78rem' }}
                            >
                              <IconAdjustments size={14} aria-hidden />
                              {ui.btnEdit}
                            </button>
                            <button
                              type="button"
                              className="btn"
                              aria-label={`${ui.btnDelete} ${fmtDec(lang, visit.ageMonths, 1)} ${ui.unitMo}`}
                              onClick={() => handleDeleteVisit(visit.id)}
                              style={{ padding: '0.28rem 0.5rem', fontSize: '0.78rem' }}
                            >
                              <IconTrash size={14} aria-hidden />
                              {ui.btnDelete}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Export & Local JSON Backup */}
      <section className="panel stack" aria-label={ui.exportHeading}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.exportHeading}</h2>
          <p className="meta" style={{ margin: '0.2rem 0 0', fontSize: '0.85rem' }}>
            {ui.exportHint}
          </p>
        </div>

        <div className="actions" style={{ gap: '0.6rem', flexWrap: 'wrap' }}>
          <Copy text={summaryText} common={common}>
            {ui.btnCopySummary}
          </Copy>

          <Download
            common={common}
            text={csvText}
            name="baby-growth-who.csv"
            type="text/csv"
          />

          <button
            type="button"
            className="btn"
            disabled={evaluations.length === 0}
            onClick={() => triggerJsonDownload(backupJson, 'baby-growth-backup.json')}
          >
            <IconDownload size={17} aria-hidden />
            {ui.btnDownloadJson}
          </button>

          <button
            type="button"
            className="btn"
            onClick={() => fileInputRef.current?.click()}
          >
            <IconUpload size={17} aria-hidden />
            {ui.btnImportJson}
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            style={{ display: 'none' }}
          />
        </div>
      </section>
    </div>
  );
}
