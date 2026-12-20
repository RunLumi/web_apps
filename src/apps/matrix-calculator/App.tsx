import { useState } from 'react';
import { Copy } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_MATRIX_A,
  DEFAULT_MATRIX_B,
  MATRIX_PRESETS,
  addMatrices,
  determinant,
  formatMatrixCsv,
  formatMatrixText,
  formatNumber,
  inverse,
  isTwoMatrixOp,
  matrixToGrid,
  multiplyMatrices,
  parseMatrixGrid,
  parseScalarValue,
  rank,
  resizeGrid,
  rref,
  scalarMultiply,
  subtractMatrices,
  trace,
  transpose,
  type Matrix,
  type MatrixErrorCode,
  type MatrixOp,
  type MatrixPresetId,
  type MatrixSize,
} from './matrix';

const SIZES: readonly MatrixSize[] = [1, 2, 3, 4, 5];

const SINGLE_OPS: readonly MatrixOp[] = [
  'det',
  'inv',
  'transpose',
  'trace',
  'rank',
  'rref',
  'scalar',
];

const TWO_OPS: readonly MatrixOp[] = ['add', 'sub', 'mul'];

function fillTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    vars[key] !== undefined ? String(vars[key]) : '',
  );
}

function makeZeroGrid(rows: number, cols: number): string[][] {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => '0'));
}

function makeIdentityGrid(rows: number, cols: number): string[][] {
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => (r === c ? '1' : '0')),
  );
}

function MatrixBracket({ children, ariaLabel }: { children: React.ReactNode; ariaLabel: string }) {
  return (
    <div className="table-scroll" dir="ltr" aria-label={ariaLabel}>
      <div
        style={{
          display: 'inline-block',
          borderLeft: '2px solid currentColor',
          borderRight: '2px solid currentColor',
          borderRadius: '6px',
          padding: '0.25rem 0.5rem',
          minWidth: 'min-content',
        }}
      >
        {children}
      </div>
    </div>
  );
}

function MatrixGridEditor({
  title,
  matrixName,
  rows,
  cols,
  grid,
  ui,
  onResize,
  onCellChange,
  onZero,
  onIdentity,
}: {
  title: string;
  matrixName: string;
  rows: MatrixSize;
  cols: MatrixSize;
  grid: string[][];
  ui: Record<string, string>;
  onResize: (nextRows: MatrixSize, nextCols: MatrixSize) => void;
  onCellChange: (r: number, c: number, value: string) => void;
  onZero: () => void;
  onIdentity: () => void;
}) {
  return (
    <div className="stack">
      <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
        <h2>{title}</h2>
        <span className="meta" dir="ltr">
          {fillTemplate(ui.sizeFormat, { rows, cols })}
        </span>
      </div>

      <div className="pair">
        <label>
          {ui.rowsLabel}
          <select
            value={rows}
            onChange={(e) => onResize(Number(e.target.value) as MatrixSize, cols)}
          >
            {SIZES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label>
          {ui.colsLabel}
          <select
            value={cols}
            onChange={(e) => onResize(rows, Number(e.target.value) as MatrixSize)}
          >
            {SIZES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="table-scroll" dir="ltr">
        <table style={{ width: 'auto', borderCollapse: 'separate', borderSpacing: '0.3rem' }}>
          <tbody>
            {grid.map((row, r) => (
              <tr key={r}>
                {row.map((cell, c) => (
                  <td key={c} style={{ padding: 0, border: 'none' }}>
                    <input
                      type="text"
                      inputMode="decimal"
                      dir="ltr"
                      value={cell}
                      aria-label={fillTemplate(ui.cellAriaLabel, {
                        name: matrixName,
                        r: r + 1,
                        c: c + 1,
                      })}
                      onChange={(e) => onCellChange(r, c, e.target.value)}
                      style={{
                        width: '4.1rem',
                        minWidth: '3.4rem',
                        textAlign: 'center',
                        padding: '0.35rem 0.25rem',
                      }}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="actions">
        <button type="button" className="btn" onClick={onZero}>
          {ui.clearMatrix}
        </button>
        <button type="button" className="btn" onClick={onIdentity}>
          {ui.identityButton}
        </button>
      </div>
    </div>
  );
}

export default function App({ ui, common }: AppProps) {
  const [op, setOp] = useState<MatrixOp>('inv');
  const [scalarRaw, setScalarRaw] = useState('2');

  const [aRows, setARows] = useState<MatrixSize>(3);
  const [aCols, setACols] = useState<MatrixSize>(3);
  const [gridA, setGridA] = useState<string[][]>(() => matrixToGrid(DEFAULT_MATRIX_A));

  const [bRows, setBRows] = useState<MatrixSize>(3);
  const [bCols, setBCols] = useState<MatrixSize>(3);
  const [gridB, setGridB] = useState<string[][]>(() => matrixToGrid(DEFAULT_MATRIX_B));

  const opLabels: Record<MatrixOp, string> = {
    det: ui.opDet,
    inv: ui.opInv,
    transpose: ui.opTranspose,
    trace: ui.opTrace,
    rank: ui.opRank,
    rref: ui.opRref,
    scalar: ui.opScalar,
    add: ui.opAdd,
    sub: ui.opSub,
    mul: ui.opMul,
  };

  const presetLabels: Record<MatrixPresetId, string> = {
    invertible3: ui.presetInvertible3,
    identity3: ui.presetIdentity3,
    rotation2d: ui.presetRotation2d,
    singular3: ui.presetSingular3,
  };

  const localizeError = (code: MatrixErrorCode): string => {
    switch (code) {
      case 'invalidSize':
        return ui.errorInvalidSize;
      case 'invalidCell':
        return ui.errorInvalidCell;
      case 'invalidScalar':
        return ui.errorInvalidScalar;
      case 'notSquare':
        return fillTemplate(ui.errorNotSquare, {
          name: ui.matrixAName,
          rows: aRows,
          cols: aCols,
        });
      case 'singular':
        return ui.errorSingular;
      case 'dimensionMismatchAdd':
        return fillTemplate(ui.errorDimensionMismatchAdd, {
          aRows,
          aCols,
          bRows,
          bCols,
        });
      case 'dimensionMismatchSub':
        return fillTemplate(ui.errorDimensionMismatchSub, {
          aRows,
          aCols,
          bRows,
          bCols,
        });
      case 'dimensionMismatchMul':
        return fillTemplate(ui.errorDimensionMismatchMul, {
          aRows,
          aCols,
          bRows,
          bCols,
        });
      case 'nonFiniteResult':
        return ui.errorNonFinite;
    }
  };

  const applyPreset = (id: MatrixPresetId) => {
    const preset = MATRIX_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    const rows = preset.matrix.length as MatrixSize;
    const cols = preset.matrix[0].length as MatrixSize;
    setARows(rows);
    setACols(cols);
    setGridA(matrixToGrid(preset.matrix));
  };

  const handleResizeA = (nextRows: MatrixSize, nextCols: MatrixSize) => {
    setARows(nextRows);
    setACols(nextCols);
    setGridA((prev) => resizeGrid(prev, nextRows, nextCols));
  };

  const handleResizeB = (nextRows: MatrixSize, nextCols: MatrixSize) => {
    setBRows(nextRows);
    setBCols(nextCols);
    setGridB((prev) => resizeGrid(prev, nextRows, nextCols));
  };

  const handleCellA = (r: number, c: number, value: string) => {
    setGridA((prev) => prev.map((row, ri) => (ri === r ? row.map((v, ci) => (ci === c ? value : v)) : row)));
  };

  const handleCellB = (r: number, c: number, value: string) => {
    setGridB((prev) => prev.map((row, ri) => (ri === r ? row.map((v, ci) => (ci === c ? value : v)) : row)));
  };

  const handleSwapAB = () => {
    const nextARows = bRows;
    const nextACols = bCols;
    const nextGridA = gridB.map((row) => row.slice());
    setBRows(aRows);
    setBCols(aCols);
    setGridB(gridA.map((row) => row.slice()));
    setARows(nextARows);
    setACols(nextACols);
    setGridA(nextGridA);
  };

  const parsedA = parseMatrixGrid(gridA);
  const parsedB = isTwoMatrixOp(op) ? parseMatrixGrid(gridB) : null;

  let statDetText = '—';
  let statTraceText = '—';
  let statRankText = '—';
  let isASingular: boolean | null = null;

  if (parsedA.ok) {
    const rankRes = rank(parsedA.value);
    if (rankRes.ok) {
      statRankText = String(rankRes.value);
    }
    if (aRows === aCols) {
      const detRes = determinant(parsedA.value);
      if (detRes.ok) {
        statDetText = formatNumber(detRes.value);
        isASingular = detRes.value === 0;
      }
      const traceRes = trace(parsedA.value);
      if (traceRes.ok) {
        statTraceText = formatNumber(traceRes.value);
      }
    } else {
      statDetText = ui.notSquareShort;
      statTraceText = ui.notSquareShort;
    }
  }

  let errorMsg = '';
  let resultTitle = '';
  let scalarResultText = '';
  let matrixResult: Matrix | null = null;
  let pivotCols: number[] | null = null;

  if (!parsedA.ok) {
    errorMsg = localizeError(parsedA.code);
  } else {
    const a = parsedA.value;
    switch (op) {
      case 'det': {
        resultTitle = ui.resultDet;
        const res = determinant(a);
        if (!res.ok) errorMsg = localizeError(res.code);
        else scalarResultText = formatNumber(res.value);
        break;
      }
      case 'trace': {
        resultTitle = ui.resultTrace;
        const res = trace(a);
        if (!res.ok) errorMsg = localizeError(res.code);
        else scalarResultText = formatNumber(res.value);
        break;
      }
      case 'rank': {
        resultTitle = ui.resultRank;
        const res = rank(a);
        if (!res.ok) errorMsg = localizeError(res.code);
        else scalarResultText = String(res.value);
        break;
      }
      case 'inv': {
        resultTitle = ui.resultInv;
        const res = inverse(a);
        if (!res.ok) errorMsg = localizeError(res.code);
        else matrixResult = res.value;
        break;
      }
      case 'transpose': {
        resultTitle = ui.resultTranspose;
        const res = transpose(a);
        if (!res.ok) errorMsg = localizeError(res.code);
        else matrixResult = res.value;
        break;
      }
      case 'rref': {
        resultTitle = ui.resultRref;
        const res = rref(a);
        if (!res.ok) errorMsg = localizeError(res.code);
        else {
          matrixResult = res.value.matrix;
          pivotCols = res.value.pivotCols;
        }
        break;
      }
      case 'scalar': {
        const scalarParsed = parseScalarValue(scalarRaw);
        resultTitle = fillTemplate(ui.resultScalar, {
          k: scalarParsed.ok ? formatNumber(scalarParsed.value) : scalarRaw.trim() || 'k',
        });
        if (!scalarParsed.ok) {
          errorMsg = localizeError(scalarParsed.code);
        } else {
          const res = scalarMultiply(a, scalarParsed.value);
          if (!res.ok) errorMsg = localizeError(res.code);
          else matrixResult = res.value;
        }
        break;
      }
      case 'add': {
        resultTitle = ui.resultAdd;
        if (!parsedB || !parsedB.ok) {
          errorMsg = parsedB ? localizeError(parsedB.code) : ui.errorInvalidCell;
        } else {
          const res = addMatrices(a, parsedB.value);
          if (!res.ok) errorMsg = localizeError(res.code);
          else matrixResult = res.value;
        }
        break;
      }
      case 'sub': {
        resultTitle = ui.resultSub;
        if (!parsedB || !parsedB.ok) {
          errorMsg = parsedB ? localizeError(parsedB.code) : ui.errorInvalidCell;
        } else {
          const res = subtractMatrices(a, parsedB.value);
          if (!res.ok) errorMsg = localizeError(res.code);
          else matrixResult = res.value;
        }
        break;
      }
      case 'mul': {
        resultTitle = ui.resultMul;
        if (!parsedB || !parsedB.ok) {
          errorMsg = parsedB ? localizeError(parsedB.code) : ui.errorInvalidCell;
        } else {
          const res = multiplyMatrices(a, parsedB.value);
          if (!res.ok) errorMsg = localizeError(res.code);
          else matrixResult = res.value;
        }
        break;
      }
    }
  }

  const copyTextValue = errorMsg
    ? ''
    : matrixResult
      ? formatMatrixText(matrixResult)
      : scalarResultText;

  const copyCsvValue = errorMsg || !matrixResult ? '' : formatMatrixCsv(matrixResult);

  const handleUseResultAsA = () => {
    if (!matrixResult) return;
    const rows = matrixResult.length as MatrixSize;
    const cols = matrixResult[0].length as MatrixSize;
    setARows(rows);
    setACols(cols);
    setGridA(matrixToGrid(matrixResult));
  };

  return (
    <div className="split">
      <div className="stack">
        <div className="stack">
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions">
            {MATRIX_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="btn"
                onClick={() => applyPreset(preset.id)}
              >
                {presetLabels[preset.id]}
              </button>
            ))}
          </div>
        </div>

        <div className="stack">
          <span className="meta">{ui.operationsLabel}</span>
          <div className="actions" role="group" aria-label={ui.singleOpsGroup}>
            {SINGLE_OPS.map((item) => (
              <button
                key={item}
                type="button"
                className="btn"
                aria-pressed={op === item}
                onClick={() => setOp(item)}
              >
                {opLabels[item]}
              </button>
            ))}
          </div>
          <div className="actions" role="group" aria-label={ui.twoOpsGroup}>
            {TWO_OPS.map((item) => (
              <button
                key={item}
                type="button"
                className="btn"
                aria-pressed={op === item}
                onClick={() => setOp(item)}
              >
                {opLabels[item]}
              </button>
            ))}
            <button type="button" className="btn" onClick={handleSwapAB}>
              {ui.swapAB}
            </button>
          </div>
        </div>

        {op === 'scalar' && (
          <label>
            {ui.scalarLabel}
            <input
              type="text"
              inputMode="decimal"
              dir="ltr"
              value={scalarRaw}
              placeholder={ui.scalarPlaceholder}
              onChange={(e) => setScalarRaw(e.target.value)}
            />
          </label>
        )}

        <MatrixGridEditor
          title={ui.matrixA}
          matrixName={ui.matrixAName}
          rows={aRows}
          cols={aCols}
          grid={gridA}
          ui={ui}
          onResize={handleResizeA}
          onCellChange={handleCellA}
          onZero={() => setGridA(makeZeroGrid(aRows, aCols))}
          onIdentity={() => setGridA(makeIdentityGrid(aRows, aCols))}
        />

        {isTwoMatrixOp(op) && (
          <MatrixGridEditor
            title={ui.matrixB}
            matrixName={ui.matrixBName}
            rows={bRows}
            cols={bCols}
            grid={gridB}
            ui={ui}
            onResize={handleResizeB}
            onCellChange={handleCellB}
            onZero={() => setGridB(makeZeroGrid(bRows, bCols))}
            onIdentity={() => setGridB(makeIdentityGrid(bRows, bCols))}
          />
        )}
      </div>

      <div className="stack panel">
        <h2>{ui.statsHeading}</h2>
        <div className="pair" style={{ flexWrap: 'wrap' }}>
          <div>
            <p className="meta">{ui.statDet}</p>
            <span className="stat" dir={parsedA.ok && aRows === aCols ? 'ltr' : undefined}>
              {statDetText}
            </span>
          </div>
          <div>
            <p className="meta">{ui.statTrace}</p>
            <span className="stat" dir={parsedA.ok && aRows === aCols ? 'ltr' : undefined}>
              {statTraceText}
            </span>
          </div>
          <div>
            <p className="meta">{ui.statRank}</p>
            <span className="stat" dir="ltr">
              {statRankText}
            </span>
          </div>
        </div>

        {isASingular !== null && (
          <p className="meta">{isASingular ? ui.singularBadge : ui.invertibleBadge}</p>
        )}

        <div className="stack">
          <h3>{resultTitle || ui.resultHeading}</h3>

          {errorMsg ? (
            <p role="alert">{errorMsg}</p>
          ) : (
            <div className="stack" aria-live="polite">
              {matrixResult ? (
                <>
                  <p className="meta">
                    {ui.dimensionsLabel}:{' '}
                    <span dir="ltr">
                      {fillTemplate(ui.sizeFormat, {
                        rows: matrixResult.length,
                        cols: matrixResult[0].length,
                      })}
                    </span>
                  </p>
                  <MatrixBracket ariaLabel={ui.resultMatrixAriaLabel}>
                    <table style={{ width: 'auto', borderCollapse: 'collapse' }}>
                      <tbody>
                        {matrixResult.map((row, r) => (
                          <tr key={r}>
                            {row.map((val, c) => (
                              <td
                                key={c}
                                style={{
                                  border: 'none',
                                  padding: '0.35rem 0.65rem',
                                  textAlign: 'right',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                <code className="output" dir="ltr">
                                  {formatNumber(val)}
                                </code>
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </MatrixBracket>
                  {pivotCols !== null && (
                    <p className="meta">
                      {ui.pivotColsLabel}:{' '}
                      <span dir="ltr">
                        {pivotCols.length > 0
                          ? pivotCols.map((idx) => idx + 1).join(', ')
                          : ui.noneLabel}
                      </span>
                    </p>
                  )}
                </>
              ) : (
                <div>
                  <span className="stat" dir="ltr">
                    {scalarResultText}
                  </span>
                </div>
              )}

              <div className="actions">
                {matrixResult && (
                  <button type="button" className="btn primary" onClick={handleUseResultAsA}>
                    {ui.useResultAsA}
                  </button>
                )}
                <Copy common={common} text={copyTextValue}>
                  {ui.copyText}
                </Copy>
                {matrixResult && (
                  <Copy common={common} text={copyCsvValue}>
                    {ui.copyCsv}
                  </Copy>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
