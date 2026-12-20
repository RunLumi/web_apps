import { useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildCsv,
  convertSensitivity,
  DEFAULT_INPUT,
  DPI_PRESETS,
  GAME_IDS,
  getGame,
  isGameId,
  MAX_DPI,
  MAX_FOV,
  MAX_PAD_WIDTH_CM,
  MAX_SENSITIVITY,
  MIN_DPI,
  MIN_FOV,
  MIN_PAD_WIDTH_CM,
  MIN_SENSITIVITY,
  PAD_PRESETS,
  PLAYSTYLE_PRESETS,
  sensitivityForCm360,
  type ConverterErrorCode,
  type ConverterInput,
  type FitStatus,
  type GameId,
  type PadPresetId,
  type PlaystylePresetId,
} from './sensitivity';

type FormState = {
  sourceGame: GameId;
  targetGame: GameId;
  sourceSensitivity: string;
  sourceDpi: string;
  targetDpi: string;
  syncDpi: boolean;
  padPreset: PadPresetId;
  padWidthCm: string;
  sourceHfov: string;
  targetHfov: string;
};

function toFormState(input: ConverterInput): FormState {
  const srcGame = getGame(input.sourceGame);
  const tgtGame = getGame(input.targetGame);
  const matchedPad = PAD_PRESETS.find((preset) => preset.widthCm === input.padWidthCm);
  return {
    sourceGame: input.sourceGame,
    targetGame: input.targetGame,
    sourceSensitivity: String(input.sourceSensitivity),
    sourceDpi: String(input.sourceDpi),
    targetDpi: String(input.targetDpi),
    syncDpi: input.sourceDpi === input.targetDpi,
    padPreset: matchedPad ? matchedPad.id : 'custom',
    padWidthCm: String(input.padWidthCm),
    sourceHfov: String(input.sourceHfov ?? srcGame?.defaultHfov ?? 103),
    targetHfov: String(input.targetHfov ?? tgtGame?.defaultHfov ?? 106.26),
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
    case 'cod':
      return ui.gameCod;
    case 'r6':
      return ui.gameR6;
    case 'fortnite':
      return ui.gameFortnite;
    case 'quake':
      return ui.gameQuake;
    case 'destiny2':
      return ui.gameDestiny2;
    case 'halo':
      return ui.gameHalo;
    case 'tf2':
      return ui.gameTf2;
    case 'rust':
      return ui.gameRust;
  }
}

function getEngineLabel(ui: Record<string, string>, engineKey: string): string {
  switch (engineKey) {
    case 'riotUe':
      return ui.engineRiotUe;
    case 'source2':
      return ui.engineSource2;
    case 'sourceFork':
      return ui.engineSourceFork;
    case 'owEngine':
      return ui.engineOwEngine;
    case 'iwEngine':
      return ui.engineIwEngine;
    case 'anvilMult':
      return ui.engineAnvilMult;
    case 'uePercent':
      return ui.engineUePercent;
    case 'idTech':
      return ui.engineIdTech;
    case 'tiger':
      return ui.engineTiger;
    case 'slipspace':
      return ui.engineSlipspace;
    case 'source':
      return ui.engineSource;
    case 'unity':
      return ui.engineUnity;
    default:
      return engineKey;
  }
}

function getPadPresetLabel(ui: Record<string, string>, preset: PadPresetId): string {
  switch (preset) {
    case 'small':
      return ui.padSmall;
    case 'medium':
      return ui.padMedium;
    case 'large':
      return ui.padLarge;
    case 'xl':
      return ui.padXl;
    case 'deskmat':
      return ui.padDeskmat;
    case 'custom':
      return ui.padCustom;
  }
}

function getPlaystyleLabel(ui: Record<string, string>, preset: PlaystylePresetId): string {
  switch (preset) {
    case 'tacticalLow':
      return ui.presetTacticalLow;
    case 'balanced':
      return ui.presetBalanced;
    case 'fastArena':
      return ui.presetFastArena;
    case 'highSens':
      return ui.presetHighSens;
  }
}

function getFitMessage(ui: Record<string, string>, status: FitStatus): string {
  switch (status) {
    case 'full360':
      return ui.padFitFull360;
    case 'half180':
      return ui.padFitHalf180;
    case 'tight180':
      return ui.padFitTight180;
  }
}

function getErrorMessage(ui: Record<string, string>, error: ConverterErrorCode): string {
  switch (error) {
    case 'invalidSourceGame':
      return ui.errorInvalidSourceGame;
    case 'invalidTargetGame':
      return ui.errorInvalidTargetGame;
    case 'invalidSensitivity':
      return ui.errorInvalidSensitivity;
    case 'invalidSourceDpi':
      return ui.errorInvalidSourceDpi;
    case 'invalidTargetDpi':
      return ui.errorInvalidTargetDpi;
    case 'invalidPadWidth':
      return ui.errorInvalidPadWidth;
    case 'invalidSourceFov':
      return ui.errorInvalidSourceFov;
    case 'invalidTargetFov':
      return ui.errorInvalidTargetFov;
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_INPUT));

  const conversion = convertSensitivity({
    sourceGame: form.sourceGame,
    targetGame: form.targetGame,
    sourceSensitivity: parseField(form.sourceSensitivity),
    sourceDpi: parseField(form.sourceDpi),
    targetDpi: parseField(form.targetDpi),
    padWidthCm: parseField(form.padWidthCm),
    sourceHfov: parseField(form.sourceHfov),
    targetHfov: parseField(form.targetHfov),
  });

  const data = conversion.ok ? conversion.data : null;

  const fmtInt = (value: number): string =>
    formatNumber(lang, Math.round(value), { maximumFractionDigits: 0 });
  const fmtOne = (value: number): string =>
    formatNumber(lang, value, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const fmtTwo = (value: number): string =>
    formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtSens = (value: number): string =>
    formatNumber(lang, value, { minimumFractionDigits: 4, maximumFractionDigits: 4 });
  const fmtRatio = (value: number): string =>
    formatNumber(lang, value, { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  const fmtYaw = (value: number): string =>
    formatNumber(lang, value, { minimumFractionDigits: 3, maximumFractionDigits: 6 });
  const fmtPct = (ratio: number): string =>
    formatNumber(lang, ratio, {
      style: 'percent',
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });

  const handleSourceGameChange = (nextGame: string) => {
    if (!isGameId(nextGame)) return;
    const game = getGame(nextGame);
    setForm((prev) => ({
      ...prev,
      sourceGame: nextGame,
      sourceHfov: String(game?.defaultHfov ?? 103),
    }));
  };

  const handleTargetGameChange = (nextGame: string) => {
    if (!isGameId(nextGame)) return;
    const game = getGame(nextGame);
    setForm((prev) => ({
      ...prev,
      targetGame: nextGame,
      targetHfov: String(game?.defaultHfov ?? 106.26),
    }));
  };

  const handleSwapGames = () => {
    setForm((prev) => ({
      ...prev,
      sourceGame: prev.targetGame,
      targetGame: prev.sourceGame,
      sourceSensitivity: data ? data.targetSensitivity.toFixed(4) : prev.sourceSensitivity,
      sourceDpi: prev.targetDpi,
      targetDpi: prev.sourceDpi,
      sourceHfov: prev.targetHfov,
      targetHfov: prev.sourceHfov,
    }));
  };

  const handleSourceDpiChange = (value: string) => {
    setForm((prev) => ({
      ...prev,
      sourceDpi: value,
      targetDpi: prev.syncDpi ? value : prev.targetDpi,
    }));
  };

  const handleTargetDpiChange = (value: string) => {
    setForm((prev) => ({
      ...prev,
      targetDpi: value,
      syncDpi: false,
    }));
  };

  const handleSyncToggle = (checked: boolean) => {
    setForm((prev) => ({
      ...prev,
      syncDpi: checked,
      targetDpi: checked ? prev.sourceDpi : prev.targetDpi,
    }));
  };

  const handlePadPreset = (presetId: PadPresetId) => {
    if (presetId === 'custom') {
      setForm((prev) => ({ ...prev, padPreset: 'custom' }));
      return;
    }
    const preset = PAD_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    setForm((prev) => ({
      ...prev,
      padPreset: presetId,
      padWidthCm: String(preset.widthCm),
    }));
  };

  const handlePadWidthChange = (value: string) => {
    const parsed = parseField(value);
    const matched = PAD_PRESETS.find((item) => item.widthCm === parsed);
    setForm((prev) => ({
      ...prev,
      padWidthCm: value,
      padPreset: matched ? matched.id : 'custom',
    }));
  };

  const handlePlaystylePreset = (targetCm360: number) => {
    const dpi = parseField(form.sourceDpi);
    const computed = sensitivityForCm360(form.sourceGame, dpi, targetCm360);
    if (computed === null) return;
    setForm((prev) => ({
      ...prev,
      sourceSensitivity: computed.toFixed(4),
    }));
  };

  const reset = () => {
    setForm(toFormState(DEFAULT_INPUT));
  };

  const summaryText = data
    ? [
        ui.summaryTitle,
        `${ui.sourceGameLabel}: ${getGameLabel(ui, data.sourceGame)} (${fmtSens(data.sourceSensitivity)} @ ${fmtInt(data.sourceDpi)} ${ui.unitDpi}, ${ui.metaSourceEdpi} ${fmtOne(data.sourceEdpi)})`,
        `${ui.targetGameLabel}: ${getGameLabel(ui, data.targetGame)} (${fmtSens(data.targetSensitivity)} @ ${fmtInt(data.targetDpi)} ${ui.unitDpi}, ${ui.metaTargetEdpi} ${fmtOne(data.targetEdpi)})`,
        `${ui.statCm360}: ${fmtTwo(data.cmPer360)} ${ui.unitCm} (${fmtTwo(data.inPer360)} ${ui.unitIn})`,
        `${ui.statFlick180}: ${fmtTwo(data.cmPer180)} ${ui.unitCm} / ${fmtTwo(data.padWidthCm)} ${ui.unitCm} (${fmtPct(data.padRatio180)})`,
        `${ui.fov0Label}: ${fmtSens(data.fovMatch.sensitivity0Pct)} | ${ui.fov100Label}: ${fmtSens(data.fovMatch.sensitivity100Pct)}`,
        '',
        ...data.conversions.map(
          (row) =>
            `${getGameLabel(ui, row.game)}: ${fmtSens(row.convertedSensitivity)} (${ui.colEdpi} ${fmtOne(row.targetEdpi)})`,
        ),
      ].join('\n')
    : '';

  const csvText = data
    ? buildCsv(data, {
        headers: [
          ui.csvColGame,
          ui.csvColEngine,
          ui.csvColYaw,
          ui.csvColSens,
          ui.csvColTargetDpi,
          ui.csvColTargetEdpi,
          ui.csvColCm360,
          ui.csvColIn360,
          ui.csvColCm180,
        ],
        gameName: (id) => getGameLabel(ui, id),
        engineName: (engineKey) => getEngineLabel(ui, engineKey),
      })
    : '';

  const bar360Width = data ? Math.min(100, Math.max(1.5, data.padRatio360 * 100)) : 0;
  const bar180Width = data ? Math.min(100, Math.max(1, data.padRatio180 * 100)) : 0;
  const activeCm = data ? Math.round(data.cmPer360) : null;

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.inputsHeading}</h2>

        <div className="pair">
          <label>
            {ui.sourceGameLabel}
            <select
              value={form.sourceGame}
              onChange={(e) => handleSourceGameChange(e.target.value)}
            >
              {GAME_IDS.map((gameId) => (
                <option key={gameId} value={gameId}>
                  {getGameLabel(ui, gameId)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {ui.targetGameLabel}
            <select
              value={form.targetGame}
              onChange={(e) => handleTargetGameChange(e.target.value)}
            >
              {GAME_IDS.map((gameId) => (
                <option key={gameId} value={gameId}>
                  {getGameLabel(ui, gameId)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="actions">
          <button type="button" className="btn" onClick={handleSwapGames}>
            {ui.swapGamesLabel}
          </button>
          <button type="button" className="btn" onClick={reset}>
            {ui.resetDefaults}
          </button>
        </div>

        <div className="pair">
          <label>
            {ui.sourceSensLabel}
            <input
              type="number"
              min={MIN_SENSITIVITY}
              max={MAX_SENSITIVITY}
              step="any"
              value={form.sourceSensitivity}
              onChange={(e) => setForm((prev) => ({ ...prev, sourceSensitivity: e.target.value }))}
            />
          </label>
          <label>
            {ui.sourceDpiLabel}
            <input
              type="number"
              min={MIN_DPI}
              max={MAX_DPI}
              step="any"
              value={form.sourceDpi}
              onChange={(e) => handleSourceDpiChange(e.target.value)}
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
              min={MIN_DPI}
              max={MAX_DPI}
              step="any"
              value={form.targetDpi}
              onChange={(e) => handleTargetDpiChange(e.target.value)}
            />
          </label>
          <label className="row">
            <span>{ui.syncDpiLabel}</span>
            <input
              type="checkbox"
              checked={form.syncDpi}
              onChange={(e) => handleSyncToggle(e.target.checked)}
            />
          </label>
        </div>

        <div className="stack">
          <span className="meta">{ui.playstyleLabel}</span>
          <div className="actions" role="group" aria-label={ui.playstyleLabel}>
            {PLAYSTYLE_PRESETS.map((preset) => {
              const isActive = activeCm !== null && Math.abs(activeCm - preset.cmPer360) <= 1;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={isActive ? 'btn primary' : 'btn'}
                  aria-pressed={isActive}
                  onClick={() => handlePlaystylePreset(preset.cmPer360)}
                >
                  {getPlaystyleLabel(ui, preset.id)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="stack">
          <h3>{ui.padSectionHeading}</h3>
          <div className="actions" role="group" aria-label={ui.padPresetLabel}>
            {PAD_PRESETS.map((preset) => {
              const isActive = form.padPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={isActive ? 'btn primary' : 'btn'}
                  aria-pressed={isActive}
                  onClick={() => handlePadPreset(preset.id)}
                >
                  {getPadPresetLabel(ui, preset.id)}
                </button>
              );
            })}
            <button
              type="button"
              className={form.padPreset === 'custom' ? 'btn primary' : 'btn'}
              aria-pressed={form.padPreset === 'custom'}
              onClick={() => handlePadPreset('custom')}
            >
              {ui.padCustom}
            </button>
          </div>
          {form.padPreset === 'custom' && (
            <label>
              {ui.padWidthLabel}
              <input
                type="number"
                min={MIN_PAD_WIDTH_CM}
                max={MAX_PAD_WIDTH_CM}
                step="any"
                value={form.padWidthCm}
                onChange={(e) => handlePadWidthChange(e.target.value)}
              />
            </label>
          )}
        </div>

        <details className="stack">
          <summary>{ui.fovDetailsSummary}</summary>
          <div className="pair">
            <label>
              {ui.sourceHfovLabel}
              <input
                type="number"
                min={MIN_FOV}
                max={MAX_FOV}
                step="any"
                value={form.sourceHfov}
                onChange={(e) => setForm((prev) => ({ ...prev, sourceHfov: e.target.value }))}
              />
            </label>
            <label>
              {ui.targetHfovLabel}
              <input
                type="number"
                min={MIN_FOV}
                max={MAX_FOV}
                step="any"
                value={form.targetHfov}
                onChange={(e) => setForm((prev) => ({ ...prev, targetHfov: e.target.value }))}
              />
            </label>
          </div>
        </details>
      </div>

      <div className="panel stack">
        <h2>{ui.resultsHeading}</h2>

        {data ? (
          <div className="stack" aria-live="polite">
            <div className="pair">
              <div className="stack">
                <span>{`${ui.statTargetSens} (${getGameLabel(ui, data.targetGame)})`}</span>
                <span className="stat" dir="ltr">
                  {fmtSens(data.targetSensitivity)}
                </span>
                <span className="meta" dir="ltr">
                  {`${fmtInt(data.targetDpi)} ${ui.unitDpi} · ${ui.metaTargetEdpi} ${fmtOne(data.targetEdpi)}`}
                </span>
              </div>
              <div className="stack">
                <span>{ui.statCm360}</span>
                <span className="stat" dir="ltr">
                  {`${fmtTwo(data.cmPer360)} ${ui.unitCm}`}
                </span>
                <span className="meta" dir="ltr">
                  {`${fmtInt(data.countsPer360)} ${ui.unitCounts} · ${fmtYaw(data.degPerCount)}${ui.unitDeg}`}
                </span>
              </div>
            </div>

            <div className="pair">
              <div className="stack">
                <span>{ui.statIn360}</span>
                <span className="stat" dir="ltr">
                  {`${fmtTwo(data.inPer360)} ${ui.unitIn}`}
                </span>
                <span className="meta" dir="ltr">
                  {`${ui.metaSourceEdpi}: ${fmtOne(data.sourceEdpi)}`}
                </span>
              </div>
              <div className="stack">
                <span>{ui.statFlick180}</span>
                <span className="stat" dir="ltr">
                  {`${fmtTwo(data.cmPer180)} ${ui.unitCm}`}
                </span>
                <span className="meta" dir="ltr">
                  {`${fmtPct(data.padRatio180)} / ${fmtTwo(data.padWidthCm)} ${ui.unitCm}`}
                </span>
              </div>
            </div>

            {data.targetDpi !== data.sourceDpi && (
              <div className="row">
                <span>{ui.metaDpiNote}</span>
                <code className="output" dir="ltr">
                  {`${fmtInt(data.sourceDpi)} → ${fmtInt(data.targetDpi)} ${ui.unitDpi}`}
                </code>
              </div>
            )}

            <div className="stack">
              <div className="row">
                <h3>{ui.padVisualHeading}</h3>
                <strong dir="ltr">{`${fmtTwo(data.padWidthCm)} ${ui.unitCm}`}</strong>
              </div>
              <svg
                width="100%"
                height="24"
                viewBox="0 0 100 24"
                preserveAspectRatio="none"
                role="img"
                aria-label={`${ui.padVisualHeading}: ${fmtTwo(data.cmPer180)} ${ui.unitCm} (180°), ${fmtTwo(data.cmPer360)} ${ui.unitCm} (360°) / ${fmtTwo(data.padWidthCm)} ${ui.unitCm}`}
              >
                <rect x="0" y="4" width="100" height="16" rx="3" fill="currentColor" opacity="0.14" />
                <rect
                  x="0"
                  y="4"
                  width={bar360Width}
                  height="16"
                  rx="3"
                  fill="currentColor"
                  opacity="0.32"
                />
                <rect
                  x="0"
                  y="4"
                  width={bar180Width}
                  height="16"
                  rx="3"
                  fill="currentColor"
                  opacity="0.88"
                />
                {data.padRatio180 <= 1 && (
                  <line
                    x1={bar180Width}
                    y1="1"
                    x2={bar180Width}
                    y2="23"
                    stroke="currentColor"
                    strokeWidth="0.9"
                  />
                )}
              </svg>
              <div className="row">
                <span className="meta" dir="ltr">{ui.padStartLabel}</span>
                <span className="meta" dir="ltr">
                  {`${ui.padLegend180}: ${fmtTwo(data.cmPer180)} ${ui.unitCm} · ${ui.padLegend360}: ${fmtTwo(data.cmPer360)} ${ui.unitCm}`}
                </span>
              </div>
              <span className="meta">{getFitMessage(ui, data.fitStatus)}</span>
            </div>

            <div className="stack">
              <h3>{ui.fovNoteHeading}</h3>
              <p className="meta">{ui.fovNoteDesc}</p>
              <div className="row">
                <span>{ui.fov0Label}</span>
                <code className="output" dir="ltr">
                  {`${fmtSens(data.fovMatch.sensitivity0Pct)} (${ui.fovRatioPrefix}${fmtRatio(data.fovMatch.ratio0Pct)})`}
                </code>
              </div>
              <div className="row">
                <span>{ui.fov100Label}</span>
                <code className="output" dir="ltr">
                  {`${fmtSens(data.fovMatch.sensitivity100Pct)} (${ui.fovRatioPrefix}${fmtRatio(data.fovMatch.ratio100Pct)})`}
                </code>
              </div>
            </div>

            <div className="stack">
              <h3>{ui.tableHeading}</h3>
              <p className="meta">{ui.tableSubNote}</p>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colGame}</th>
                      <th>{ui.colEngine}</th>
                      <th>{ui.colYaw}</th>
                      <th>{ui.colSens}</th>
                      <th>{ui.colEdpi}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.conversions.map((row) => (
                      <tr key={row.game}>
                        <td>
                          <button
                            type="button"
                            className={row.isTarget ? 'btn primary' : 'btn'}
                            aria-pressed={row.isTarget}
                            onClick={() => handleTargetGameChange(row.game)}
                          >
                            {getGameLabel(ui, row.game)}
                            {row.isSource ? ` (${ui.badgeSource})` : ''}
                            {row.isTarget ? ` (${ui.badgeTarget})` : ''}
                          </button>
                        </td>
                        <td className="meta">{getEngineLabel(ui, row.engineKey)}</td>
                        <td dir="ltr">{fmtYaw(row.yaw)}</td>
                        <td dir="ltr">
                          <strong>{fmtSens(row.convertedSensitivity)}</strong>
                        </td>
                        <td dir="ltr">{fmtOne(row.targetEdpi)}</td>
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
              <Download
                common={common}
                text={csvText}
                name={`fps-sensitivity-${data.sourceGame}-to-${data.targetGame}.csv`}
                type="text/csv"
              />
            </div>
          </div>
        ) : !conversion.ok ? (
          <p role="alert">{getErrorMessage(ui, conversion.error)}</p>
        ) : null}
      </div>
    </div>
  );
}
