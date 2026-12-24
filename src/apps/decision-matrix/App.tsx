import { useEffect, useMemo, useState } from 'react';
import { IconPlus, IconRestore, IconTrash } from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildMatrixCsv,
  MAX_CRITERIA,
  MAX_LABEL,
  MAX_OPTIONS,
  MAX_SCORE,
  MAX_WEIGHT,
  MIN_SCORE,
  MIN_WEIGHT,
  nextMatrixId,
  parseMatrix,
  scoreMatrix,
  serializeMatrix,
  type MatrixState,
} from './matrix';

type FormCriterion = {
  id: string;
  name: string;
  weight: string;
};

type FormOption = {
  id: string;
  name: string;
  scores: string[];
};

type FormMatrix = {
  criteria: FormCriterion[];
  options: FormOption[];
};

function createDefaultMatrix(ui: Record<string, string>): MatrixState {
  return {
    criteria: [
      { id: 'c1', name: ui.sampleCrit1, weight: 8 },
      { id: 'c2', name: ui.sampleCrit2, weight: 9 },
      { id: 'c3', name: ui.sampleCrit3, weight: 7 },
      { id: 'c4', name: ui.sampleCrit4, weight: 6 },
    ],
    options: [
      { id: 'o1', name: ui.sampleOpt1, scores: [7, 8, 9, 10] },
      { id: 'o2', name: ui.sampleOpt2, scores: [4, 10, 6, 5] },
      { id: 'o3', name: ui.sampleOpt3, scores: [9, 6, 7, 7] },
    ],
  };
}

function toFormMatrix(state: MatrixState): FormMatrix {
  return {
    criteria: state.criteria.map((c) => ({
      id: c.id,
      name: c.name,
      weight: String(c.weight),
    })),
    options: state.options.map((o) => ({
      id: o.id,
      name: o.name,
      scores: o.scores.map((s) => String(s)),
    })),
  };
}

function parseNumberField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function validateFormMatrix(
  form: FormMatrix,
  ui: Record<string, string>,
): { state: MatrixState | null; error: string | null } {
  const criteria: MatrixState['criteria'] = [];
  for (const c of form.criteria) {
    if (c.name.trim().length === 0) {
      return { state: null, error: ui.emptyNameError };
    }
    if (c.name.length > MAX_LABEL) {
      return { state: null, error: ui.labelTooLongError };
    }
    const weight = parseNumberField(c.weight);
    if (!Number.isFinite(weight) || weight < MIN_WEIGHT || weight > MAX_WEIGHT) {
      return { state: null, error: ui.weightRangeError };
    }
    criteria.push({ id: c.id, name: c.name.trim(), weight });
  }

  const options: MatrixState['options'] = [];
  for (const o of form.options) {
    if (o.name.trim().length === 0) {
      return { state: null, error: ui.emptyNameError };
    }
    if (o.name.length > MAX_LABEL) {
      return { state: null, error: ui.labelTooLongError };
    }
    const scores: number[] = [];
    for (let i = 0; i < criteria.length; i += 1) {
      const score = parseNumberField(o.scores[i] ?? '');
      if (!Number.isFinite(score) || score < MIN_SCORE || score > MAX_SCORE) {
        return { state: null, error: ui.scoreRangeError };
      }
      scores.push(score);
    }
    options.push({ id: o.id, name: o.name.trim(), scores });
  }

  return { state: { criteria, options }, error: null };
}

export default function App({ lang, ui, common }: AppProps) {
  const defaultMatrix = useMemo(() => createDefaultMatrix(ui), [ui]);
  const [form, setForm] = useState<FormMatrix>(() => toFormMatrix(defaultMatrix));
  const [invalidLink, setInvalidLink] = useState(false);

  useEffect(() => {
    function loadFromHash() {
      if (!location.hash) return;
      const parsed = parseMatrix(location.hash.slice(1));
      if (!parsed) {
        setInvalidLink(true);
        setForm(toFormMatrix(defaultMatrix));
        return;
      }
      setInvalidLink(false);
      setForm(toFormMatrix(parsed));
    }
    loadFromHash();
    window.addEventListener('hashchange', loadFromHash);
    return () => window.removeEventListener('hashchange', loadFromHash);
  }, [defaultMatrix]);

  const { state: validState, error: validationError } = useMemo(
    () => validateFormMatrix(form, ui),
    [form, ui],
  );

  const ranked = useMemo(() => (validState ? scoreMatrix(validState) : []), [validState]);
  const shareHash = useMemo(() => (validState ? serializeMatrix(validState) : ''), [validState]);
  const csv = useMemo(
    () =>
      validState
        ? buildMatrixCsv(validState, ranked, {
            option: ui.optionCol,
            total: ui.scoreCol,
            pct: ui.pctCol,
          })
        : '',
    [validState, ranked, ui.optionCol, ui.scoreCol, ui.pctCol],
  );

  const topRankWinners = ranked.filter((row) => row.rank === 1);
  const isTie = topRankWinners.length > 1;
  const winnerName = topRankWinners.map((row) => row.name).join(' · ');
  const winnerLeader = topRankWinners[0] ?? null;

  const fmtNum = (value: number) =>
    formatNumber(lang, value, { maximumFractionDigits: 2 });
  const fmtPct = (pct: number) =>
    formatNumber(lang, pct / 100, {
      style: 'percent',
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });

  const updateForm = (updater: (prev: FormMatrix) => FormMatrix) => {
    setInvalidLink(false);
    setForm(updater);
  };

  const handleCriterionName = (id: string, name: string) => {
    updateForm((prev) => ({
      ...prev,
      criteria: prev.criteria.map((c) => (c.id === id ? { ...c, name } : c)),
    }));
  };

  const handleCriterionWeight = (id: string, weight: string) => {
    updateForm((prev) => ({
      ...prev,
      criteria: prev.criteria.map((c) => (c.id === id ? { ...c, weight } : c)),
    }));
  };

  const handleAddCriterion = () => {
    updateForm((prev) => {
      if (prev.criteria.length >= MAX_CRITERIA) return prev;
      const id = nextMatrixId(
        'c',
        prev.criteria.map((c) => c.id),
      );
      const label = `${ui.newCriterionDefault} ${prev.criteria.length + 1}`.slice(0, MAX_LABEL);
      return {
        criteria: [...prev.criteria, { id, name: label, weight: '5' }],
        options: prev.options.map((o) => ({
          ...o,
          scores: [...o.scores, '5'],
        })),
      };
    });
  };

  const handleRemoveCriterion = (index: number) => {
    updateForm((prev) => {
      if (prev.criteria.length <= 1) return prev;
      return {
        criteria: prev.criteria.filter((_, i) => i !== index),
        options: prev.options.map((o) => ({
          ...o,
          scores: o.scores.filter((_, i) => i !== index),
        })),
      };
    });
  };

  const handleOptionName = (id: string, name: string) => {
    updateForm((prev) => ({
      ...prev,
      options: prev.options.map((o) => (o.id === id ? { ...o, name } : o)),
    }));
  };

  const handleOptionScore = (optionId: string, criterionIndex: number, value: string) => {
    updateForm((prev) => ({
      ...prev,
      options: prev.options.map((o) => {
        if (o.id !== optionId) return o;
        const scores = [...o.scores];
        scores[criterionIndex] = value;
        return { ...o, scores };
      }),
    }));
  };

  const handleAddOption = () => {
    updateForm((prev) => {
      if (prev.options.length >= MAX_OPTIONS) return prev;
      const id = nextMatrixId(
        'o',
        prev.options.map((o) => o.id),
      );
      const label = `${ui.newOptionDefault} ${prev.options.length + 1}`.slice(0, MAX_LABEL);
      return {
        ...prev,
        options: [
          ...prev.options,
          {
            id,
            name: label,
            scores: prev.criteria.map(() => '5'),
          },
        ],
      };
    });
  };

  const handleRemoveOption = (id: string) => {
    updateForm((prev) => {
      if (prev.options.length <= 1) return prev;
      return {
        ...prev,
        options: prev.options.filter((o) => o.id !== id),
      };
    });
  };

  const handleReset = () => {
    setForm(toFormMatrix(defaultMatrix));
    setInvalidLink(false);
    if (location.hash) {
      history.replaceState(null, '', location.pathname);
    }
  };

  return (
    <div className="stack">
      {invalidLink && <p role="alert">{ui.invalidLink}</p>}
      {validationError && <p role="alert">{validationError}</p>}

      <div className="split">
        <div className="stack">
          <div className="row">
            <h2>{ui.criteriaHeading}</h2>
            <span className="meta">
              {ui.criteriaCountLabel}: {form.criteria.length}/{MAX_CRITERIA}
            </span>
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.criterionNameLabel}</th>
                  <th style={{ width: 100 }}>{ui.weightLabel}</th>
                  <th style={{ width: 60 }}>{ui.actionsCol}</th>
                </tr>
              </thead>
              <tbody>
                {form.criteria.map((criterion, index) => (
                  <tr key={criterion.id}>
                    <td>
                      <input
                        type="text"
                        maxLength={MAX_LABEL}
                        value={criterion.name}
                        placeholder={ui.criterionPlaceholder}
                        aria-label={`${ui.criterionNameLabel} ${index + 1}`}
                        onChange={(e) => handleCriterionName(criterion.id, e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min={MIN_WEIGHT}
                        max={MAX_WEIGHT}
                        step="any"
                        value={criterion.weight}
                        aria-label={`${ui.weightLabel}: ${criterion.name || index + 1}`}
                        onChange={(e) => handleCriterionWeight(criterion.id, e.target.value)}
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn"
                        disabled={form.criteria.length <= 1}
                        aria-label={`${ui.removeCriterion}: ${criterion.name || index + 1}`}
                        onClick={() => handleRemoveCriterion(index)}
                      >
                        <IconTrash size={17} aria-hidden />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="actions">
            <button
              type="button"
              className="btn"
              disabled={form.criteria.length >= MAX_CRITERIA}
              onClick={handleAddCriterion}
            >
              <IconPlus size={18} aria-hidden />
              {ui.addCriterion}
            </button>
          </div>
        </div>

        <div className="panel stack">
          <div className="row">
            <h2>{ui.resultsHeading}</h2>
            {winnerLeader && (
              <span className="meta">
                {ui.maxScoreMeta}: {fmtNum(winnerLeader.maxPossible)}
              </span>
            )}
          </div>

          {winnerLeader && (
            <div>
              <span className="meta">{isTie ? ui.tiedWinnerLabel : ui.winnerLabel}</span>
              <strong className="stat" aria-live="polite" aria-atomic="true">
                {winnerName}
              </strong>
              <span className="meta">
                {fmtNum(winnerLeader.weightedTotal)} / {fmtNum(winnerLeader.maxPossible)} (
                {fmtPct(winnerLeader.pct)})
              </span>
            </div>
          )}

          {ranked.length > 0 && (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.rankCol}</th>
                    <th>{ui.optionCol}</th>
                    <th>{ui.scoreCol}</th>
                    <th>{ui.pctCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {ranked.map((row) => (
                    <tr key={row.id} className={row.rank === 1 ? 'active' : undefined}>
                      <td>#{formatNumber(lang, row.rank)}</td>
                      <td>{row.name}</td>
                      <td>
                        {fmtNum(row.weightedTotal)} / {fmtNum(row.maxPossible)}
                      </td>
                      <td>{fmtPct(row.pct)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="actions">
            <Copy common={common} text={shareHash} link />
            <Download
              common={common}
              text={csv ? '\ufeff' + csv : ''}
              name="decision-matrix.csv"
              type="text/csv"
            />
            <button type="button" className="btn" onClick={handleReset}>
              <IconRestore size={18} aria-hidden />
              {common.reset}
            </button>
          </div>
        </div>
      </div>

      <div className="stack">
        <div className="row">
          <div>
            <h2>{ui.matrixHeading}</h2>
            <p className="meta">{ui.matrixHint}</p>
          </div>
          <button
            type="button"
            className="btn"
            disabled={form.options.length >= MAX_OPTIONS}
            onClick={handleAddOption}
          >
            <IconPlus size={18} aria-hidden />
            {ui.addOption}
          </button>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th style={{ minWidth: 170 }}>{ui.optionCol}</th>
                {form.criteria.map((criterion, index) => (
                  <th key={criterion.id} style={{ minWidth: 96 }}>
                    {criterion.name || `${ui.newCriterionDefault} ${index + 1}`}{' '}
                    <span className="meta">(×{criterion.weight || '0'})</span>
                  </th>
                ))}
                <th style={{ width: 60 }}>{ui.actionsCol}</th>
              </tr>
            </thead>
            <tbody>
              {form.options.map((option, rowIndex) => (
                <tr key={option.id}>
                  <td>
                    <input
                      type="text"
                      maxLength={MAX_LABEL}
                      value={option.name}
                      placeholder={ui.optionPlaceholder}
                      aria-label={`${ui.optionNameLabel} ${rowIndex + 1}`}
                      onChange={(e) => handleOptionName(option.id, e.target.value)}
                    />
                  </td>
                  {form.criteria.map((criterion, criterionIndex) => (
                    <td key={criterion.id}>
                      <input
                        type="number"
                        min={MIN_SCORE}
                        max={MAX_SCORE}
                        step="any"
                        value={option.scores[criterionIndex] ?? ''}
                        aria-label={`${option.name || `${ui.optionCol} ${rowIndex + 1}`} — ${criterion.name || `${ui.newCriterionDefault} ${criterionIndex + 1}`}`}
                        onChange={(e) =>
                          handleOptionScore(option.id, criterionIndex, e.target.value)
                        }
                      />
                    </td>
                  ))}
                  <td>
                    <button
                      type="button"
                      className="btn"
                      disabled={form.options.length <= 1}
                      aria-label={`${ui.removeOption}: ${option.name || rowIndex + 1}`}
                      onClick={() => handleRemoveOption(option.id)}
                    >
                      <IconTrash size={17} aria-hidden />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
