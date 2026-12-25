import { useId, useState } from 'react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildWaypoint,
  comparePortalDistance,
  convertPortalCoords,
  DEFAULT_COMPARE_COORDS,
  DEFAULT_OVERWORLD_COORDS,
  formatCoords,
  invalidAxes,
  MAX_XZ,
  MAX_Y,
  MIN_XZ,
  MIN_Y,
  type Coords,
  type Dimension,
  type Direction,
  type ValidationError,
  type Waypoint,
  type YStatus,
} from './portal';

type CoordsForm = {
  x: string;
  y: string;
  z: string;
};

function parseCoord(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function toCoords(form: CoordsForm): Coords {
  return {
    x: parseCoord(form.x),
    y: parseCoord(form.y),
    z: parseCoord(form.z),
  };
}

function toCoordsForm(coords: Coords): CoordsForm {
  return {
    x: String(coords.x),
    y: String(coords.y),
    z: String(coords.z),
  };
}

function errorMessage(error: ValidationError, ui: Record<string, string>): string {
  switch (error) {
    case 'invalidNumber':
      return ui.errorInvalidNumber;
    case 'xzOutOfBounds':
      return ui.errorXzBounds;
    case 'yOutOfBounds':
      return ui.errorYBounds;
    case 'overworldOutOfBounds':
      return ui.errorOverworldBounds;
  }
}

function yStatusContent(
  status: YStatus,
  ui: Record<string, string>,
): { title: string; note: string; isAlert: boolean } {
  switch (status) {
    case 'safe':
      return { title: ui.ySafeTitle, note: ui.ySafeNote, isAlert: false };
    case 'lowBedrock':
      return { title: ui.yLowBedrockTitle, note: ui.yLowBedrockNote, isAlert: false };
    case 'belowNether':
      return { title: ui.yBelowNetherTitle, note: ui.yBelowNetherNote, isAlert: true };
    case 'nearRoof':
      return { title: ui.yNearRoofTitle, note: ui.yNearRoofNote, isAlert: false };
    case 'aboveRoof':
      return { title: ui.yAboveRoofTitle, note: ui.yAboveRoofNote, isAlert: true };
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const [direction, setDirection] = useState<Direction>('overworld-to-nether');
  const [inputForm, setInputForm] = useState<CoordsForm>(() =>
    toCoordsForm(DEFAULT_OVERWORLD_COORDS),
  );
  const [compareDim, setCompareDim] = useState<Dimension>('overworld');
  const [compareForm, setCompareForm] = useState<CoordsForm>(() =>
    toCoordsForm(DEFAULT_COMPARE_COORDS),
  );
  const [waypointName, setWaypointName] = useState('');
  const [waypoints, setWaypoints] = useState<Waypoint[]>([]);
  const [nextId, setNextId] = useState(1);

  const conversion = convertPortalCoords(toCoords(inputForm), direction);

  const baseCompareCoords = conversion.ok
    ? compareDim === 'overworld'
      ? conversion.value.overworld
      : conversion.value.nether
    : toCoords(inputForm);

  const distanceResult = conversion.ok
    ? comparePortalDistance(baseCompareCoords, toCoords(compareForm), compareDim)
    : null;

  const inputErrorId = useId();
  const compareErrorId = useId();
  const badInput = conversion.ok ? [] : invalidAxes(toCoords(inputForm), conversion.error);
  const badCompare =
    distanceResult && !distanceResult.ok ? invalidAxes(toCoords(compareForm), distanceResult.error) : [];
  const errorProps = (bad: boolean, id: string) =>
    bad ? { 'aria-invalid': true, 'aria-describedby': id } : {};
  const inputError = (axis: keyof Coords) => errorProps(badInput.includes(axis), inputErrorId);
  const compareInputError = (axis: keyof Coords) =>
    errorProps(badCompare.includes(axis), compareErrorId);

  const formatDist = (val: number) =>
    formatNumber(lang, val, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const handleDirectionChange = (nextDir: Direction) => {
    setDirection(nextDir);
  };

  const handleSwap = () => {
    if (!conversion.ok) return;
    const nextDir: Direction =
      direction === 'overworld-to-nether' ? 'nether-to-overworld' : 'overworld-to-nether';
    setDirection(nextDir);
    setInputForm(toCoordsForm(conversion.value.output));
  };

  const handleReset = () => {
    setDirection('overworld-to-nether');
    setInputForm(toCoordsForm(DEFAULT_OVERWORLD_COORDS));
    setCompareDim('overworld');
    setCompareForm(toCoordsForm(DEFAULT_COMPARE_COORDS));
  };

  const handleAddWaypoint = () => {
    if (!conversion.ok) return;
    const label = waypointName.trim() || `${ui.defaultWaypointName} #${nextId}`;
    const wp = buildWaypoint(nextId, label, toCoords(inputForm), direction);
    if (!wp.ok) return;
    setWaypoints((prev) => [...prev, wp.value]);
    setNextId((prev) => prev + 1);
    setWaypointName('');
  };

  const handleRemoveWaypoint = (id: number) => {
    setWaypoints((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearWaypoints = () => {
    setWaypoints([]);
  };

  const firstWaypoint = waypoints[0] ?? null;

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <h2>{ui.inputSection}</h2>

          <div className="stack">
            <span>{ui.directionLabel}</span>
            <div className="actions" role="group" aria-label={ui.directionLabel}>
              <button
                type="button"
                className="btn"
                aria-pressed={direction === 'overworld-to-nether'}
                onClick={() => handleDirectionChange('overworld-to-nether')}
              >
                {ui.dirOverworldToNether}
              </button>
              <button
                type="button"
                className="btn"
                aria-pressed={direction === 'nether-to-overworld'}
                onClick={() => handleDirectionChange('nether-to-overworld')}
              >
                {ui.dirNetherToOverworld}
              </button>
            </div>
            <p className="meta">{ui.editionNote}</p>
          </div>

          <div className="pair">
            <label>
              {ui.coordX}
              <input
                type="number"
                min={MIN_XZ}
                max={MAX_XZ}
                step="any"
                value={inputForm.x}
                {...inputError('x')}
                onChange={(e) => setInputForm((prev) => ({ ...prev, x: e.target.value }))}
              />
            </label>
            <label>
              {ui.coordY}
              <input
                type="number"
                min={MIN_Y}
                max={MAX_Y}
                step="any"
                value={inputForm.y}
                {...inputError('y')}
                onChange={(e) => setInputForm((prev) => ({ ...prev, y: e.target.value }))}
              />
            </label>
          </div>

          <label>
            {ui.coordZ}
            <input
              type="number"
              min={MIN_XZ}
              max={MAX_XZ}
              step="any"
              value={inputForm.z}
              {...inputError('z')}
              onChange={(e) => setInputForm((prev) => ({ ...prev, z: e.target.value }))}
            />
          </label>

          <div className="actions">
            <button
              type="button"
              className="btn"
              disabled={!conversion.ok}
              onClick={handleSwap}
            >
              {ui.swapCoords}
            </button>
            <button type="button" className="btn" onClick={handleReset}>
              {ui.resetDefaults}
            </button>
          </div>
        </div>

        <div className="panel stack">
          <h2>{ui.resultSection}</h2>

          {!conversion.ok ? (
            <p id={inputErrorId} role="alert">
              {errorMessage(conversion.error, ui)}
            </p>
          ) : (
            <div className="stack" aria-live="polite">
              <div className="stack">
                <span>
                  {direction === 'overworld-to-nether'
                    ? ui.resultLabelNether
                    : ui.resultLabelOverworld}
                </span>
                <span className="stat" dir="ltr">
                  {formatCoords(conversion.value.output)}
                </span>
              </div>

              <div className="stack">
                <div className="row">
                  <span>{ui.overworldPair}</span>
                  <strong dir="ltr">{formatCoords(conversion.value.overworld)}</strong>
                </div>
                <div className="row">
                  <span>{ui.netherPair}</span>
                  <strong dir="ltr">{formatCoords(conversion.value.nether)}</strong>
                </div>
                <div className="row">
                  <span>{ui.recommendedYLabel}</span>
                  <strong dir="ltr">{`Y = ${conversion.value.recommendedNetherY}`}</strong>
                </div>
              </div>

              <div className="stack">
                <span>{ui.tpCommandLabel}</span>
                <code className="output" dir="ltr">
                  {conversion.value.tpCommand}
                </code>
                <div className="actions">
                  <Copy common={common} text={conversion.value.tpCommand} />
                </div>
              </div>

              {(() => {
                const statusInfo = yStatusContent(conversion.value.yStatus, ui);
                return (
                  <div
                    className="panel stack"
                    role={statusInfo.isAlert ? 'alert' : 'status'}
                  >
                    <strong>{statusInfo.title}</strong>
                    <span className="meta">{statusInfo.note}</span>
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      </div>

      <section className="panel stack">
        <h2>{ui.distanceSection}</h2>
        <p className="meta">{ui.distanceHint}</p>

        <div className="stack">
          <span>{ui.compareDimensionLabel}</span>
          <div className="actions" role="group" aria-label={ui.compareDimensionLabel}>
            <button
              type="button"
              className="btn"
              aria-pressed={compareDim === 'overworld'}
              onClick={() => setCompareDim('overworld')}
            >
              {ui.compareOverworld}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={compareDim === 'nether'}
              onClick={() => setCompareDim('nether')}
            >
              {ui.compareNether}
            </button>
          </div>
        </div>

        <div className="pair">
          <label>
            {ui.compareX}
            <input
              type="number"
              min={MIN_XZ}
              max={MAX_XZ}
              step="any"
              value={compareForm.x}
              {...compareInputError('x')}
              onChange={(e) => setCompareForm((prev) => ({ ...prev, x: e.target.value }))}
            />
          </label>
          <label>
            {ui.compareY}
            <input
              type="number"
              min={MIN_Y}
              max={MAX_Y}
              step="any"
              value={compareForm.y}
              {...compareInputError('y')}
              onChange={(e) => setCompareForm((prev) => ({ ...prev, y: e.target.value }))}
            />
          </label>
        </div>

        <label>
          {ui.compareZ}
          <input
            type="number"
            min={MIN_XZ}
            max={MAX_XZ}
            step="any"
            value={compareForm.z}
            {...compareInputError('z')}
            onChange={(e) => setCompareForm((prev) => ({ ...prev, z: e.target.value }))}
          />
        </label>

        {!conversion.ok ? (
          <p role="alert">{errorMessage(conversion.error, ui)}</p>
        ) : distanceResult && !distanceResult.ok ? (
          <p id={compareErrorId} role="alert">
            {errorMessage(distanceResult.error, ui)}
          </p>
        ) : distanceResult && distanceResult.ok ? (
          <div className="stack" aria-live="polite">
            <div className="panel stack" role={distanceResult.value.conflict ? 'alert' : 'status'}>
              <strong>
                {distanceResult.value.conflict ? ui.conflictBadge : ui.clearBadge}
              </strong>
              <span className="meta">
                {distanceResult.value.conflict
                  ? compareDim === 'overworld'
                    ? ui.conflictDetailOverworld
                    : ui.conflictDetailNether
                  : ui.clearDetail}
              </span>
            </div>

            <div className="stack">
              <div className="row">
                <span>{ui.horizontalDistLabel}</span>
                <strong dir="ltr">
                  {`${formatDist(distanceResult.value.horizontalDistance)} ${ui.blocksUnit}`}
                </strong>
              </div>
              <div className="row">
                <span>{ui.distance3dLabel}</span>
                <strong dir="ltr">
                  {`${formatDist(distanceResult.value.distance3d)} ${ui.blocksUnit}`}
                </strong>
              </div>
              <div className="row">
                <span>{ui.netherDirectLabel}</span>
                <strong dir="ltr">
                  {`${formatDist(distanceResult.value.netherDirectDistance)} ${ui.blocksUnit}`}
                </strong>
              </div>
              <div className="row">
                <span>{ui.netherManhattanLabel}</span>
                <strong dir="ltr">
                  {`${formatDist(distanceResult.value.netherManhattanDistance)} ${ui.blocksUnit}`}
                </strong>
              </div>
              <div className="row">
                <span>{ui.overworldEquivLabel}</span>
                <strong dir="ltr">
                  {`${formatDist(distanceResult.value.overworldEquivalentDistance)} ${ui.blocksUnit}`}
                </strong>
              </div>
              <div className="row">
                <span>{ui.blocksSavedLabel}</span>
                <strong dir="ltr">
                  {`${formatDist(distanceResult.value.blocksSaved)} ${ui.blocksUnit}`}
                </strong>
              </div>
            </div>
          </div>
        ) : null}
      </section>

      <section className="panel stack">
        <h2>{ui.hubSection}</h2>
        <p className="meta">{ui.hubHint}</p>

        <div className="pair">
          <label>
            {ui.waypointNameLabel}
            <input
              type="text"
              maxLength={60}
              placeholder={ui.waypointNamePlaceholder}
              value={waypointName}
              onChange={(e) => setWaypointName(e.target.value)}
            />
          </label>
          <div className="actions">
            <button
              type="button"
              className="btn primary"
              disabled={!conversion.ok}
              onClick={handleAddWaypoint}
            >
              {ui.addWaypoint}
            </button>
            <button
              type="button"
              className="btn"
              disabled={waypoints.length === 0}
              onClick={handleClearWaypoints}
            >
              {ui.clearWaypoints}
            </button>
          </div>
        </div>

        {waypoints.length === 0 ? (
          <p className="meta">{ui.emptyWaypoints}</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colName}</th>
                  <th>{ui.colOverworld}</th>
                  <th>{ui.colNether}</th>
                  <th>{ui.tunnelFromFirstLabel}</th>
                  <th>{ui.colCommand}</th>
                  <th>{ui.colAction}</th>
                </tr>
              </thead>
              <tbody>
                {waypoints.map((wp, idx) => {
                  const hubDist =
                    firstWaypoint && idx > 0
                      ? comparePortalDistance(firstWaypoint.nether, wp.nether, 'nether')
                      : null;
                  const activeCommand =
                    direction === 'overworld-to-nether'
                      ? wp.tpNetherCommand
                      : wp.tpOverworldCommand;

                  return (
                    <tr key={wp.id}>
                      <td>{wp.name}</td>
                      <td dir="ltr">{formatCoords(wp.overworld)}</td>
                      <td dir="ltr">{formatCoords(wp.nether)}</td>
                      <td dir="ltr">
                        {hubDist && hubDist.ok
                          ? `${formatDist(hubDist.value.netherManhattanDistance)} ${ui.blocksUnit}`
                          : '—'}
                      </td>
                      <td>
                        <div className="actions">
                          <code className="output" dir="ltr">
                            {activeCommand}
                          </code>
                          <Copy common={common} text={activeCommand} />
                        </div>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn"
                          aria-label={`${ui.removeWaypoint}: ${wp.name}`}
                          onClick={() => handleRemoveWaypoint(wp.id)}
                        >
                          {ui.removeWaypoint}
                        </button>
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
  );
}
