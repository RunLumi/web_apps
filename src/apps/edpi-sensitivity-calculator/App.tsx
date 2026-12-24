import { useId, useState } from 'react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  calculateEdpi,
  DEFAULT_EDPI_INPUT,
  DPI_PRESETS,
  ERROR_FIELD,
  fitsOnPad,
  GAME_IDS,
  MAX_DPI,
  MAX_SENSITIVITY,
  MAX_YAW,
  STANDARD_PAD_CM,
  type BuiltInGameId,
  type EdpiErrorCode,
  type EdpiField,
  type EdpiInput,
  type GameId,
  type SensitivityRange,
} from './edpi';

type FormState = {
  game: GameId;
  sourceDpi: string;
  sensitivity: string;
  targetDpi: string;
  syncTargetDpi: boolean;
  customYaw: string;
};

function toFormState(input: EdpiInput): FormState {
  return {
    game: input.game,
    sourceDpi: String(input.sourceDpi),
    sensitivity: String(input.sensitivity),
    targetDpi: String(input.targetDpi),
    syncTargetDpi: input.sourceDpi === input.targetDpi,
    customYaw: String(input.customYaw ?? 0.022),
  };
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function getGameLabel(ui: Record<string, string>, game: GameId): string {
  switch (game) {
    case 'valorant':
      return ui.gameValorant;
    case 'cs2':
      return ui.gameCs2;
    case 'apex':
      return ui.gameApex;
    case 'overwatch2':
      return ui.gameOverwatch2;
    case 'r6':
      return ui.gameR6;
    case 'fortnite':
      return ui.gameFortnite;
    case 'cod':
      return ui.gameCod;
    case 'minecraft':
      return ui.gameMinecraft;
    case 'custom':
      return ui.gameCustom;
  }
}

function getBuiltInGameLabel(ui: Record<string, string>, game: BuiltInGameId): string {
  return getGameLabel(ui, game);
}

function getRangeLabel(ui: Record<string, string>, range: SensitivityRange): string {
  switch (range) {
    case 'veryLow':
      return ui.rangeVeryLow;
    case 'low':
      return ui.rangeLow;
    case 'medium':
      return ui.rangeMedium;
    case 'high':
      return ui.rangeHigh;
    case 'veryHigh':
      return ui.rangeVeryHigh;
  }
}

function getErrorMessage(ui: Record<string, string>, error: EdpiErrorCode): string {
  switch (error) {
    case 'invalidGame':
      return ui.errorInvalidGame;
    case 'invalidSourceDpi':
      return ui.errorInvalidSourceDpi;
    case 'invalidTargetDpi':
      return ui.errorInvalidTargetDpi;
    case 'invalidSensitivity':
      return ui.errorInvalidSensitivity;
    case 'invalidCustomYaw':
      return ui.errorInvalidCustomYaw;
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_EDPI_INPUT));

  const calculation = calculateEdpi({
    game: form.game,
    sourceDpi: parseField(form.sourceDpi),
    sensitivity: parseField(form.sensitivity),
    targetDpi: parseField(form.targetDpi),
    customYaw: form.game === 'custom' ? parseField(form.customYaw) : undefined,
  });

  const errorId = useId();
  const invalidField = calculation.ok ? null : ERROR_FIELD[calculation.error];
  const fieldA11y = (field: EdpiField) =>
    invalidField === field ? { 'aria-invalid': true, 'aria-describedby': errorId } : {};

  const handleSourceDpiChange = (value: string) => {
    setForm((prev) => ({
      ...prev,
      sourceDpi: value,
      targetDpi: prev.syncTargetDpi ? value : prev.targetDpi,
    }));
  };

  const handleTargetDpiChange = (value: string) => {
    setForm((prev) => ({
      ...prev,
      targetDpi: value,
      syncTargetDpi: false,
    }));
  };

  const handleSyncToggle = (checked: boolean) => {
    setForm((prev) => ({
      ...prev,
      syncTargetDpi: checked,
      targetDpi: checked ? prev.sourceDpi : prev.targetDpi,
    }));
  };

  const reset = () => {
    setForm(toFormState(DEFAULT_EDPI_INPUT));
  };

  const fmtInt = (value: number) => formatNumber(lang, Math.round(value), { maximumFractionDigits: 0 });
  const fmtTwo = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtFour = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  const fmtEdpi = (value: number) => formatNumber(lang, value, { maximumFractionDigits: 2 });
  const fmtYaw = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 3, maximumFractionDigits: 6 });

  const result = calculation.ok ? calculation.data : null;

  const padFillPercent = result ? Math.min(100, Math.max(2, result.padRatio * 100)) : 0;
  const pad180Percent = result
    ? Math.min(100, Math.max(1, (result.cmPer180 / STANDARD_PAD_CM) * 100))
    : 0;
  const padPercentText = result ? `${fmtInt(result.padRatio * 100)}% ${ui.padPercentLabel}` : '';

  const summaryText = result
    ? [
        ui.summaryTitle,
        `${ui.gameLabel}: ${getGameLabel(ui, result.game)}`,
        ...(result.game === 'custom' ? [`${ui.customYawLabel}: ${fmtYaw(result.sourceYaw)}`] : []),
        `${ui.sourceDpiLabel}: ${fmtInt(result.sourceDpi)} ${ui.unitDpi}`,
        `${ui.sensitivityLabel}: ${fmtFour(result.sensitivity)}`,
        `${ui.edpiLabel}: ${fmtEdpi(result.edpi)}`,
        `${ui.cm360Label}: ${fmtTwo(result.cmPer360)} ${ui.unitCm} (${fmtTwo(result.inPer360)} ${ui.unitIn})`,
        `${ui.counts360Label}: ${fmtInt(result.countsPer360)} ${ui.unitCounts}`,
        `${ui.rangeLabel}: ${getRangeLabel(ui, result.range)}`,
        `${ui.targetDpiLabel}: ${fmtInt(result.targetDpi)} ${ui.unitDpi}`,
        '',
        ...result.conversions.map(
          (row) =>
            `${getBuiltInGameLabel(ui, row.game)}: ${fmtFour(row.convertedSensitivity)} (${ui.edpiLabel} ${fmtEdpi(row.targetEdpi)})`,
        ),
      ].join('\n')
    : '';

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.inputsHeading}</h2>

        <label>
          {ui.gameLabel}
          <select
            value={form.game}
            onChange={(e) => setForm((prev) => ({ ...prev, game: e.target.value as GameId }))}
          >
            {GAME_IDS.map((gameId) => (
              <option key={gameId} value={gameId}>
                {getGameLabel(ui, gameId)}
              </option>
            ))}
          </select>
        </label>

        {form.game === 'custom' && (
          <label>
            {ui.customYawLabel}
            <input
              type="number"
              min={0.00001}
              max={MAX_YAW}
              step="any"
              value={form.customYaw}
              {...fieldA11y('customYaw')}
              onChange={(e) => setForm((prev) => ({ ...prev, customYaw: e.target.value }))}
            />
            <span className="meta">{ui.customYawHint}</span>
          </label>
        )}

        <div className="pair">
          <label>
            {ui.sourceDpiLabel}
            <input
              type="number"
              min={1}
              max={MAX_DPI}
              step="any"
              value={form.sourceDpi}
              {...fieldA11y('sourceDpi')}
              onChange={(e) => handleSourceDpiChange(e.target.value)}
            />
          </label>
          <label>
            {ui.sensitivityLabel}
            <input
              type="number"
              min={0.0001}
              max={MAX_SENSITIVITY}
              step="any"
              value={form.sensitivity}
              {...fieldA11y('sensitivity')}
              onChange={(e) => setForm((prev) => ({ ...prev, sensitivity: e.target.value }))}
            />
          </label>
        </div>

        <div className="stack">
          <span className="meta">{ui.dpiPresetsLabel}</span>
          <div className="actions" role="group" aria-label={ui.dpiPresetsLabel}>
            {DPI_PRESETS.map((preset) => {
              const isActive = parseField(form.sourceDpi) === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  className={isActive ? 'btn primary' : 'btn'}
                  aria-pressed={isActive}
                  onClick={() => handleSourceDpiChange(String(preset))}
                >
                  {String(preset)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="stack">
          <label>
            {ui.targetDpiLabel}
            <input
              type="number"
              min={1}
              max={MAX_DPI}
              step="any"
              value={form.targetDpi}
              {...fieldA11y('targetDpi')}
              onChange={(e) => handleTargetDpiChange(e.target.value)}
            />
          </label>
          <label className="row">
            <span>{ui.syncTargetDpiLabel}</span>
            <input
              type="checkbox"
              checked={form.syncTargetDpi}
              onChange={(e) => handleSyncToggle(e.target.checked)}
            />
          </label>
        </div>

        <div className="actions">
          <button type="button" className="btn" onClick={reset}>
            {ui.resetDefaults}
          </button>
        </div>
      </div>

      <div className="panel stack">
        <h2>{ui.resultsHeading}</h2>

        {result ? (
          <div className="stack" aria-live="polite">
            <div className="pair">
              <div className="stack">
                <span>{ui.edpiLabel}</span>
                <span className="stat" dir="ltr">
                  {fmtEdpi(result.edpi)}
                </span>
                <span className="meta">{`${ui.rangeLabel}: ${getRangeLabel(ui, result.range)}`}</span>
              </div>
              <div className="stack">
                <span>{ui.cm360Label}</span>
                <span className="stat" dir="ltr">
                  {`${fmtTwo(result.cmPer360)} ${ui.unitCm}`}
                </span>
                <span className="meta" dir="ltr">
                  {`${fmtTwo(result.inPer360)} ${ui.unitIn}`}
                </span>
              </div>
            </div>

            <div className="stack">
              <div className="row">
                <span>{ui.in360Label}</span>
                <strong dir="ltr">{`${fmtTwo(result.inPer360)} ${ui.unitIn}`}</strong>
              </div>
              <div className="row">
                <span>{ui.counts360Label}</span>
                <strong dir="ltr">{`${fmtInt(result.countsPer360)} ${ui.unitCounts}`}</strong>
              </div>
              <div className="row">
                <span>{ui.degPerCountLabel}</span>
                <strong dir="ltr">{`${fmtYaw(result.degPerCount)}${ui.unitDeg}`}</strong>
              </div>
              <div className="row">
                <span>{ui.cm180Label}</span>
                <strong dir="ltr">{`${fmtTwo(result.cmPer180)} ${ui.unitCm}`}</strong>
              </div>
              {result.targetDpi !== result.sourceDpi && (
                <div className="row">
                  <span>{ui.targetEdpiLabel}</span>
                  <strong dir="ltr">{fmtEdpi(result.targetEdpi)}</strong>
                </div>
              )}
            </div>

            <div className="stack">
              <div className="row">
                <h3>{ui.padVisualHeading}</h3>
                <strong dir="ltr">{padPercentText}</strong>
              </div>
              <svg
                width="100%"
                height="16"
                viewBox="0 0 100 16"
                preserveAspectRatio="none"
                role="img"
                aria-label={`${ui.padVisualHeading}: ${fmtTwo(result.cmPer360)} ${ui.unitCm} / ${STANDARD_PAD_CM} ${ui.unitCm}`}
              >
                <rect x="0" y="2" width="100" height="12" rx="3" fill="currentColor" opacity="0.14" />
                <rect
                  x="0"
                  y="2"
                  width={padFillPercent}
                  height="12"
                  rx="3"
                  fill="currentColor"
                  opacity="0.85"
                />
                <line
                  x1={pad180Percent}
                  y1="0"
                  x2={pad180Percent}
                  y2="16"
                  stroke="currentColor"
                  strokeWidth="0.9"
                  opacity="0.55"
                />
              </svg>
              <div className="row">
                <span className="meta" dir="ltr">
                  {ui.padStartLabel}
                </span>
                <span className="meta" dir="ltr">
                  {ui.padReferenceLabel}
                </span>
              </div>
              <span className="meta">
                {fitsOnPad(result.cmPer360) ? ui.padFitsNote : ui.padExceedsNote}
              </span>
            </div>

            <div className="stack">
              <h3>{ui.tableHeading}</h3>
              <p className="meta">{ui.tableSubNote}</p>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colGame}</th>
                      <th>{ui.colYaw}</th>
                      <th>{ui.colSensitivity}</th>
                      <th>{ui.colTargetEdpi}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.conversions.map((row) => (
                      <tr key={row.game}>
                        <td>
                          {row.isSource ? (
                            <strong>{`${getBuiltInGameLabel(ui, row.game)} (${ui.sourceBadge})`}</strong>
                          ) : (
                            getBuiltInGameLabel(ui, row.game)
                          )}
                        </td>
                        <td>
                          <code dir="ltr">{fmtYaw(row.yaw)}</code>
                        </td>
                        <td dir="ltr">
                          <strong>{fmtFour(row.convertedSensitivity)}</strong>
                        </td>
                        <td dir="ltr">{fmtEdpi(row.targetEdpi)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="actions">
              <Copy common={common} text={summaryText}>
                {ui.copySummaryLabel}
              </Copy>
            </div>
          </div>
        ) : !calculation.ok ? (
          <p id={errorId} role="alert">
            {getErrorMessage(ui, calculation.error)}
          </p>
        ) : null}
      </div>
    </div>
  );
}
