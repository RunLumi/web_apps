import { useId, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCalculator,
  IconCheck,
  IconHome,
  IconInfoCircle,
  IconPlus,
  IconRefresh,
  IconTable,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  AMENITY_KEYS,
  buildAgreementSummary,
  buildBreakdownCsv,
  calculateRentSplit,
  convertAreaValue,
  CURRENCY_CODES,
  CURRENCY_DECIMALS,
  DEFAULT_INPUT,
  emptyAmenities,
  getPresetInput,
  LIMITS,
  PRESET_IDS,
  UTILITY_KEYS,
  type AmenityKey,
  type AreaUnit,
  type CurrencyCode,
  type PresetId,
  type RentSplitInput,
  type RoomInput,
  type SplitData,
  type UtilityKey,
} from './split';

type RoomForm = {
  id: string;
  name: string;
  area: string;
  occupants: string;
  amenities: Record<AmenityKey, boolean>;
  customAdjustmentPct: string;
};

type FormState = {
  totalRent: string;
  commonArea: string;
  useAutoCommonShare: boolean;
  manualCommonPct: string;
  coupleSurchargePct: string;
  areaUnit: AreaUnit;
  currency: CurrencyCode;
  rooms: RoomForm[];
  includeUtilities: boolean;
  utilities: Record<UtilityKey, string>;
};

const ROOM_COLORS = [
  '#2563eb',
  '#7c3aed',
  '#db2777',
  '#ea580c',
  '#0891b2',
  '#4f46e5',
  '#059669',
  '#b45309',
  '#be123c',
  '#0284c7',
  '#6d28d9',
  '#0f766e',
] as const;

const COMMON_COLOR = '#0f766e';
const PRIVATE_COLOR = '#2563eb';
const UTILITY_COLOR = '#d97706';

function toFormState(input: RentSplitInput): FormState {
  return {
    totalRent: String(input.totalRent),
    commonArea: String(input.commonArea),
    useAutoCommonShare: input.useAutoCommonShare,
    manualCommonPct: String(input.manualCommonPct),
    coupleSurchargePct: String(input.coupleSurchargePct),
    areaUnit: input.areaUnit,
    currency: input.currency,
    includeUtilities: input.includeUtilities,
    utilities: {
      electric: String(input.utilities.electric),
      water: String(input.utilities.water),
      gas: String(input.utilities.gas),
      wifi: String(input.utilities.wifi),
      trash: String(input.utilities.trash),
    },
    rooms: input.rooms.map((r) => ({
      id: r.id,
      name: r.name,
      area: String(r.area),
      occupants: String(r.occupants),
      amenities: { ...r.amenities },
      customAdjustmentPct: String(r.customAdjustmentPct),
    })),
  };
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function toInput(form: FormState): RentSplitInput {
  const rooms: RoomInput[] = form.rooms.map((r) => ({
    id: r.id,
    name: r.name.trim() || r.id,
    area: parseField(r.area),
    occupants: parseField(r.occupants),
    amenities: { ...r.amenities },
    customAdjustmentPct: parseField(r.customAdjustmentPct),
  }));

  return {
    totalRent: parseField(form.totalRent),
    commonArea: parseField(form.commonArea),
    useAutoCommonShare: form.useAutoCommonShare,
    manualCommonPct: parseField(form.manualCommonPct),
    coupleSurchargePct: parseField(form.coupleSurchargePct),
    areaUnit: form.areaUnit,
    currency: form.currency,
    rooms,
    includeUtilities: form.includeUtilities,
    utilities: {
      electric: parseField(form.utilities.electric),
      water: parseField(form.utilities.water),
      gas: parseField(form.utilities.gas),
      wifi: parseField(form.utilities.wifi),
      trash: parseField(form.utilities.trash),
    },
  };
}

function formatMoney(lang: AppProps['lang'], amount: number, currency: CurrencyCode): string {
  const decimals = CURRENCY_DECIMALS[currency];
  return formatNumber(lang, amount, {
    style: 'currency',
    currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function formatArea(lang: AppProps['lang'], value: number, unitLabel: string): string {
  const formatted = formatNumber(lang, value, {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 1,
    maximumFractionDigits: 1,
  });
  return `${formatted} ${unitLabel}`;
}

function shortLabel(text: string, maxLen = 12): string {
  return text.length > maxLen ? text.slice(0, maxLen - 1) + '…' : text;
}

function FloorAndCostChart({
  data,
  lang,
  ui,
  unitLabel,
  selectedRoomId,
  onSelectRoom,
}: {
  data: SplitData;
  lang: AppProps['lang'];
  ui: Record<string, string>;
  unitLabel: string;
  selectedRoomId: string | null;
  onSelectRoom: (id: string | null) => void;
}) {
  const svgWidth = 640;
  const padX = 16;
  const innerW = svgWidth - padX * 2;
  const floorY = 30;
  const floorH = 68;
  const barStartY = floorY + floorH + 54;
  const rowH = 36;
  const barLabelW = 112;
  const barValueW = 108;
  const barTrackW = innerW - barLabelW - barValueW;
  const svgHeight = barStartY + data.rooms.length * rowH + 28;

  const totalArea = data.totalHomeArea > 0 ? data.totalHomeArea : 1;
  const blocks: Array<{
    id: string;
    label: string;
    area: number;
    pct: number;
    x: number;
    w: number;
    color: string;
    isCommon: boolean;
    occupants: number;
  }> = [];

  let cursorX = padX;
  if (data.commonArea > 0) {
    const w = (data.commonArea / totalArea) * innerW;
    blocks.push({
      id: '__common__',
      label: ui.commonSpaceBlock,
      area: data.commonArea,
      pct: data.commonArea / totalArea,
      x: cursorX,
      w,
      color: COMMON_COLOR,
      isCommon: true,
      occupants: data.totalOccupants,
    });
    cursorX += w;
  }

  data.rooms.forEach((room, idx) => {
    const w = (room.area / totalArea) * innerW;
    blocks.push({
      id: room.id,
      label: room.name,
      area: room.area,
      pct: room.area / totalArea,
      x: cursorX,
      w,
      color: ROOM_COLORS[idx % ROOM_COLORS.length],
      isCommon: false,
      occupants: room.occupants,
    });
    cursorX += w;
  });

  const maxRoomOutlay = Math.max(
    1,
    ...data.rooms.map((r) => (data.includeUtilities ? r.hybridAllIn : r.hybridTotal)),
  );

  return (
    <div style={{ width: '100%', overflowX: 'auto' }}>
      <svg
        role="img"
        aria-label={ui.chartAriaLabel}
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        style={{ width: '100%', minWidth: '300px', height: 'auto', display: 'block' }}
      >
        <text
          x={padX}
          y={18}
          fontSize="12"
          fontWeight="600"
          fill="currentColor"
          opacity="0.82"
        >
          {ui.chartFloorHeading}
        </text>

        <rect
          x={padX}
          y={floorY}
          width={innerW}
          height={floorH}
          rx={8}
          fill="rgba(128,128,128,0.12)"
          stroke="rgba(128,128,128,0.35)"
          strokeWidth="1"
        />

        {blocks.map((block) => {
          const isSelected = !block.isCommon && selectedRoomId === block.id;
          const dimmed = selectedRoomId !== null && !block.isCommon && !isSelected;
          const gap = 2;
          const rx = block.x + gap / 2;
          const rw = Math.max(4, block.w - gap);
          const showText = rw >= 58;
          const showSub = rw >= 76;

          return (
            <g
              key={block.id}
              style={{ cursor: block.isCommon ? 'default' : 'pointer' }}
              opacity={dimmed ? 0.45 : 1}
              onClick={
                block.isCommon
                  ? undefined
                  : () => onSelectRoom(isSelected ? null : block.id)
              }
            >
              <rect
                x={rx}
                y={floorY + 2}
                width={rw}
                height={floorH - 4}
                rx={6}
                fill={block.color}
                stroke={isSelected ? '#111827' : 'none'}
                strokeWidth={isSelected ? 2.5 : 0}
              />
              {showText && (
                <text
                  x={rx + rw / 2}
                  y={floorY + (showSub ? 28 : 39)}
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight="700"
                  fill="#ffffff"
                >
                  {shortLabel(block.label, Math.max(5, Math.floor(rw / 8)))}
                  {!block.isCommon && block.occupants > 1 ? ` (×${block.occupants})` : ''}
                </text>
              )}
              {showSub && (
                <text
                  x={rx + rw / 2}
                  y={floorY + 46}
                  textAnchor="middle"
                  fontSize="10.5"
                  fill="#f8fafc"
                  opacity="0.92"
                >
                  {formatArea(lang, block.area, unitLabel)} · {formatPercent(lang, block.pct)}
                </text>
              )}
            </g>
          );
        })}

        <text
          x={padX}
          y={barStartY - 18}
          fontSize="12"
          fontWeight="600"
          fill="currentColor"
          opacity="0.82"
        >
          {ui.chartBarHeading}
        </text>

        {data.rooms.map((room, idx) => {
          const y = barStartY + idx * rowH;
          const total = data.includeUtilities ? room.hybridAllIn : room.hybridTotal;
          const commonW = (room.hybridCommon / maxRoomOutlay) * barTrackW;
          const privateW = (room.hybridPrivate / maxRoomOutlay) * barTrackW;
          const utilW = data.includeUtilities
            ? (room.utilitiesShare / maxRoomOutlay) * barTrackW
            : 0;
          const isSelected = selectedRoomId === room.id;
          const dimmed = selectedRoomId !== null && !isSelected;

          return (
            <g
              key={room.id}
              opacity={dimmed ? 0.5 : 1}
              style={{ cursor: 'pointer' }}
              onClick={() => onSelectRoom(isSelected ? null : room.id)}
            >
              {isSelected && (
                <rect
                  x={padX - 4}
                  y={y - 2}
                  width={innerW + 8}
                  height={rowH - 4}
                  rx={6}
                  fill="rgba(37,99,235,0.1)"
                />
              )}
              <text
                x={padX}
                y={y + 18}
                fontSize="12"
                fontWeight={isSelected ? '700' : '600'}
                fill="currentColor"
              >
                {shortLabel(room.name, 14)}
                {room.occupants > 1 ? ` ×${room.occupants}` : ''}
              </text>

              <rect
                x={padX + barLabelW}
                y={y + 6}
                width={barTrackW}
                height={18}
                rx={4}
                fill="rgba(128,128,128,0.16)"
              />
              {commonW > 0 && (
                <rect
                  x={padX + barLabelW}
                  y={y + 6}
                  width={commonW}
                  height={18}
                  rx={commonW === barTrackW ? 4 : 2}
                  fill={COMMON_COLOR}
                />
              )}
              {privateW > 0 && (
                <rect
                  x={padX + barLabelW + commonW}
                  y={y + 6}
                  width={privateW}
                  height={18}
                  fill={PRIVATE_COLOR}
                />
              )}
              {utilW > 0 && (
                <rect
                  x={padX + barLabelW + commonW + privateW}
                  y={y + 6}
                  width={utilW}
                  height={18}
                  rx={2}
                  fill={UTILITY_COLOR}
                />
              )}

              <text
                x={svgWidth - padX}
                y={y + 18}
                textAnchor="end"
                fontSize="12"
                fontWeight="700"
                fill="currentColor"
              >
                {formatMoney(lang, total, data.currency)}
              </text>
            </g>
          );
        })}

        <g transform={`translate(${padX}, ${svgHeight - 16})`}>
          <rect x={0} y={-9} width={10} height={10} rx={2} fill={COMMON_COLOR} />
          <text x={15} y={0} fontSize="11" fill="currentColor" opacity="0.82">
            {ui.legendCommon}
          </text>
          <rect x={140} y={-9} width={10} height={10} rx={2} fill={PRIVATE_COLOR} />
          <text x={155} y={0} fontSize="11" fill="currentColor" opacity="0.82">
            {ui.legendPrivate}
          </text>
          {data.includeUtilities && (
            <>
              <rect x={280} y={-9} width={10} height={10} rx={2} fill={UTILITY_COLOR} />
              <text x={295} y={0} fontSize="11" fill="currentColor" opacity="0.82">
                {ui.legendUtilities}
              </text>
            </>
          )}
        </g>
      </svg>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const uid = useId();
  const [activePreset, setActivePreset] = useState<PresetId | null>('city3bed');
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_INPUT));
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [nextRoomCounter, setNextRoomCounter] = useState<number>(4);

  const calc = calculateRentSplit(toInput(form));
  const unitLabel = ui[`unit_${form.areaUnit}`] ?? form.areaUnit;

  const money = (amount: number, currency: CurrencyCode = form.currency) =>
    formatMoney(lang, amount, currency);

  const applyPreset = (presetId: PresetId) => {
    const preset = getPresetInput(presetId);
    setActivePreset(presetId);
    setForm(toFormState(preset));
    setSelectedRoomId(null);
    setNextRoomCounter(preset.rooms.length + 1);
  };

  const resetDefaults = () => applyPreset('city3bed');

  const toggleUnit = (nextUnit: AreaUnit) => {
    if (nextUnit === form.areaUnit) return;
    setActivePreset(null);
    setForm((prev) => {
      const commonNum = parseField(prev.commonArea);
      const nextCommon = Number.isFinite(commonNum)
        ? String(convertAreaValue(commonNum, prev.areaUnit, nextUnit))
        : prev.commonArea;
      return {
        ...prev,
        areaUnit: nextUnit,
        commonArea: nextCommon,
        rooms: prev.rooms.map((r) => {
          const areaNum = parseField(r.area);
          return {
            ...r,
            area: Number.isFinite(areaNum)
              ? String(convertAreaValue(areaNum, prev.areaUnit, nextUnit))
              : r.area,
          };
        }),
      };
    });
  };

  const updateRoom = (roomId: string, patch: Partial<RoomForm>) => {
    setActivePreset(null);
    setForm((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) => (r.id === roomId ? { ...r, ...patch } : r)),
    }));
  };

  const toggleAmenity = (roomId: string, amenity: AmenityKey) => {
    setActivePreset(null);
    setForm((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) =>
        r.id === roomId
          ? { ...r, amenities: { ...r.amenities, [amenity]: !r.amenities[amenity] } }
          : r,
      ),
    }));
  };

  const addRoom = () => {
    if (form.rooms.length >= LIMITS.maxRooms) return;
    const defaultArea = form.areaUnit === 'sqft' ? '140' : '13';
    const newId = `${uid}-r${nextRoomCounter}`;
    setNextRoomCounter((n) => n + 1);
    setActivePreset(null);
    setForm((prev) => ({
      ...prev,
      rooms: [
        ...prev.rooms,
        {
          id: newId,
          name: `${ui.newRoomPrefix} ${prev.rooms.length + 1}`,
          area: defaultArea,
          occupants: '1',
          amenities: emptyAmenities(),
          customAdjustmentPct: '0',
        },
      ],
    }));
  };

  const removeRoom = (roomId: string) => {
    if (form.rooms.length <= LIMITS.minRooms) return;
    setActivePreset(null);
    if (selectedRoomId === roomId) setSelectedRoomId(null);
    setForm((prev) => ({
      ...prev,
      rooms: prev.rooms.filter((r) => r.id !== roomId),
    }));
  };

  const csvText = calc.ok
    ? buildBreakdownCsv(calc.data, {
        room: ui.colRoom,
        area: ui.colArea,
        occupants: ui.colOcc,
        multiplier: ui.colMultiplier,
        hybridCommon: ui.colHybridCommon,
        hybridPrivate: ui.colHybridPrivate,
        hybridRent: ui.colHybridTotal,
        hybridPerPerson: ui.colHybridPerPerson,
        pureRent: ui.colPureTotal,
        equalRent: ui.colEqualTotal,
        diffVsEqual: ui.colDiffVsEqual,
        utilities: ui.colUtilities,
        allIn: ui.colAllIn,
        totalRow: ui.totalRowLabel,
      })
    : '';

  const summaryText = calc.ok
    ? buildAgreementSummary(
        calc.data,
        {
          heading: ui.agreementHeading,
          rentLine: ui.agreementRentLine,
          commonPoolLine: ui.agreementCommonLine,
          privatePoolLine: ui.agreementPrivateLine,
          utilitiesLine: ui.agreementUtilitiesLine,
          methodLine: ui.agreementMethodLine,
          roomHeader: ui.colRoom,
          perPerson: ui.perPersonLabel,
          rentOnly: ui.rentLabel,
          utilitiesLabel: ui.colUtilities,
          allIn: ui.allInLabel,
          vsEqual: ui.vsEqualLabel,
          totalCheck: ui.agreementTotalCheck,
        },
        (val) => money(val, calc.data.currency),
        unitLabel,
      )
    : '';

  return (
    <div className="stack">
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <strong className="row" style={{ gap: '0.4rem' }}>
            <IconHome size={18} aria-hidden />
            {ui.presetsTitle}
          </strong>
          <button type="button" className="btn" onClick={resetDefaults}>
            <IconRefresh size={16} aria-hidden />
            {ui.resetDefaults}
          </button>
        </div>
        <div className="actions">
          {PRESET_IDS.map((presetId) => {
            const active = activePreset === presetId;
            return (
              <button
                key={presetId}
                type="button"
                className={active ? 'btn primary' : 'btn'}
                aria-pressed={active}
                onClick={() => applyPreset(presetId)}
              >
                {ui[`preset_${presetId}`]}
              </button>
            );
          })}
        </div>
      </div>

      <div className="split">
        <div className="stack">
          <section className="panel stack">
            <h2 className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
              <IconAdjustments size={20} aria-hidden />
              {ui.householdTitle}
            </h2>

            <div className="pair">
              <label>
                {ui.totalRentLabel}
                <input
                  type="number"
                  min={LIMITS.minRent}
                  max={LIMITS.maxRent}
                  step="any"
                  value={form.totalRent}
                  onChange={(e) => {
                    setActivePreset(null);
                    setForm((prev) => ({ ...prev, totalRent: e.target.value }));
                  }}
                />
              </label>
              <label>
                {ui.currencyLabel}
                <select
                  value={form.currency}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      currency: e.target.value as CurrencyCode,
                    }))
                  }
                >
                  {CURRENCY_CODES.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.commonAreaLabel} ({unitLabel})
                <input
                  type="number"
                  min={LIMITS.minCommonArea}
                  max={LIMITS.maxCommonArea}
                  step="any"
                  value={form.commonArea}
                  onChange={(e) => {
                    setActivePreset(null);
                    setForm((prev) => ({ ...prev, commonArea: e.target.value }));
                  }}
                />
              </label>
              <div className="stack" style={{ gap: '0.35rem' }}>
                <span>{ui.unitLabel}</span>
                <div className="actions">
                  <button
                    type="button"
                    className={form.areaUnit === 'sqft' ? 'btn primary' : 'btn'}
                    aria-pressed={form.areaUnit === 'sqft'}
                    onClick={() => toggleUnit('sqft')}
                  >
                    {ui.unit_sqft}
                  </button>
                  <button
                    type="button"
                    className={form.areaUnit === 'sqm' ? 'btn primary' : 'btn'}
                    aria-pressed={form.areaUnit === 'sqm'}
                    onClick={() => toggleUnit('sqm')}
                  >
                    {ui.unit_sqm}
                  </button>
                </div>
              </div>
            </div>

            <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
              <input
                type="checkbox"
                checked={form.useAutoCommonShare}
                onChange={(e) => {
                  setActivePreset(null);
                  setForm((prev) => ({
                    ...prev,
                    useAutoCommonShare: e.target.checked,
                  }));
                }}
              />
              <span>{ui.autoCommonShareLabel}</span>
            </label>

            {!form.useAutoCommonShare && (
              <Range
                label={ui.manualCommonPctLabel}
                value={
                  Number.isFinite(parseField(form.manualCommonPct))
                    ? parseField(form.manualCommonPct)
                    : 45
                }
                min={LIMITS.minManualCommonPct}
                max={LIMITS.maxManualCommonPct}
                step={1}
                unit="%"
                onChange={(val) => {
                  setActivePreset(null);
                  setForm((prev) => ({ ...prev, manualCommonPct: String(val) }));
                }}
              />
            )}

            <Range
              label={ui.coupleSurchargeLabel}
              value={
                Number.isFinite(parseField(form.coupleSurchargePct))
                  ? parseField(form.coupleSurchargePct)
                  : 0
              }
              min={LIMITS.minCoupleSurchargePct}
              max={LIMITS.maxCoupleSurchargePct}
              step={5}
              unit="%"
              onChange={(val) => {
                setActivePreset(null);
                setForm((prev) => ({ ...prev, coupleSurchargePct: String(val) }));
              }}
            />
            <p className="meta">{ui.coupleSurchargeHint}</p>
          </section>

          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2>{ui.bedroomsTitle}</h2>
              <button
                type="button"
                className="btn primary"
                disabled={form.rooms.length >= LIMITS.maxRooms}
                onClick={addRoom}
              >
                <IconPlus size={16} aria-hidden />
                {ui.addRoomBtn}
              </button>
            </div>

            <div className="stack">
              {form.rooms.map((room, idx) => {
                const roomColor = ROOM_COLORS[idx % ROOM_COLORS.length];
                const isSelected = selectedRoomId === room.id;
                return (
                  <div
                    key={room.id}
                    className="panel stack"
                    style={{
                      borderInlineStart: `4px solid ${roomColor}`,
                      background: isSelected ? 'rgba(37, 99, 235, 0.06)' : undefined,
                    }}
                  >
                    <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
                      <strong
                        style={{ color: roomColor, cursor: 'pointer' }}
                        onClick={() => setSelectedRoomId(isSelected ? null : room.id)}
                      >
                        {room.name || `${ui.newRoomPrefix} ${idx + 1}`}
                      </strong>
                      <button
                        type="button"
                        className="btn"
                        disabled={form.rooms.length <= LIMITS.minRooms}
                        aria-label={`${ui.removeRoomBtn} ${room.name}`}
                        onClick={() => removeRoom(room.id)}
                      >
                        <IconTrash size={15} aria-hidden />
                        {ui.removeRoomBtn}
                      </button>
                    </div>

                    <div className="pair">
                      <label>
                        {ui.roomNameLabel}
                        <input
                          type="text"
                          maxLength={40}
                          value={room.name}
                          onChange={(e) => updateRoom(room.id, { name: e.target.value })}
                        />
                      </label>
                      <label>
                        {ui.roomAreaLabel} ({unitLabel})
                        <input
                          type="number"
                          min={LIMITS.minRoomArea}
                          max={LIMITS.maxRoomArea}
                          step="any"
                          value={room.area}
                          onChange={(e) => updateRoom(room.id, { area: e.target.value })}
                        />
                      </label>
                    </div>

                    <div className="pair">
                      <label>
                        {ui.occupantsLabel}
                        <select
                          value={room.occupants}
                          onChange={(e) =>
                            updateRoom(room.id, { occupants: e.target.value })
                          }
                        >
                          <option value="1">{ui.occupant1}</option>
                          <option value="2">{ui.occupant2}</option>
                        </select>
                      </label>
                      <label>
                        {ui.customAdjLabel}
                        <input
                          type="number"
                          min={LIMITS.minCustomAdjustmentPct}
                          max={LIMITS.maxCustomAdjustmentPct}
                          step="any"
                          value={room.customAdjustmentPct}
                          onChange={(e) =>
                            updateRoom(room.id, { customAdjustmentPct: e.target.value })
                          }
                        />
                      </label>
                    </div>

                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                        gap: '0.4rem',
                      }}
                    >
                      {AMENITY_KEYS.map((amenity) => (
                        <label
                          key={amenity}
                          className="row"
                          style={{
                            justifyContent: 'flex-start',
                            gap: '0.4rem',
                            fontSize: '0.88rem',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={room.amenities[amenity]}
                            onChange={() => toggleAmenity(room.id, amenity)}
                          />
                          <span>{ui[`amenity_${amenity}`]}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="panel stack">
            <h2>{ui.utilitiesTitle}</h2>
            <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
              <input
                type="checkbox"
                checked={form.includeUtilities}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    includeUtilities: e.target.checked,
                  }))
                }
              />
              <span>{ui.includeUtilitiesLabel}</span>
            </label>

            {form.includeUtilities && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                  gap: '0.75rem',
                }}
              >
                {UTILITY_KEYS.map((key) => (
                  <label key={key}>
                    {ui[`utility_${key}`]}
                    <input
                      type="number"
                      min={LIMITS.minUtility}
                      max={LIMITS.maxUtility}
                      step="any"
                      value={form.utilities[key]}
                      onChange={(e) => {
                        setActivePreset(null);
                        const val = e.target.value;
                        setForm((prev) => ({
                          ...prev,
                          utilities: { ...prev.utilities, [key]: val },
                        }));
                      }}
                    />
                  </label>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="stack">
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
                <IconCalculator size={20} aria-hidden />
                {ui.summaryTitle}
              </h2>
              <span className="meta">{ui.recommendedBadge}</span>
            </div>

            {calc.ok ? (
              <div className="stack" aria-live="polite">
                <div className="pair">
                  <div className="stack" style={{ gap: '0.15rem' }}>
                    <span className="meta">{ui.allInTotalLabel}</span>
                    <span className="stat" dir="ltr">
                      {money(calc.data.totalAllIn, calc.data.currency)}
                    </span>
                    <span className="meta">
                      {ui.totalOccupantsLabel}:{' '}
                      <strong dir="ltr">{formatNumber(lang, calc.data.totalOccupants)}</strong> ·{' '}
                      {ui.totalAreaLabel}:{' '}
                      <strong dir="ltr">{formatArea(lang, calc.data.totalHomeArea, unitLabel)}</strong>
                    </span>
                  </div>
                  <div className="stack" style={{ gap: '0.35rem' }}>
                    <div className="row">
                      <span>{ui.commonPoolLabel}</span>
                      <strong dir="ltr">
                        {money(calc.data.commonPoolAmount, calc.data.currency)} (
                        {formatPercent(lang, calc.data.effectiveCommonPct / 100)})
                      </strong>
                    </div>
                    <div className="row">
                      <span>{ui.privatePoolLabel}</span>
                      <strong dir="ltr">
                        {money(calc.data.privatePoolAmount, calc.data.currency)} (
                        {formatPercent(lang, (100 - calc.data.effectiveCommonPct) / 100)})
                      </strong>
                    </div>
                    {calc.data.includeUtilities && (
                      <div className="row">
                        <span>{ui.utilitiesPoolLabel}</span>
                        <strong dir="ltr">
                          {money(calc.data.totalUtilities, calc.data.currency)}
                        </strong>
                      </div>
                    )}
                    <div className="row" style={{ color: '#059669' }}>
                      <span className="row" style={{ gap: '0.3rem' }}>
                        <IconCheck size={16} aria-hidden />
                        {ui.exactCheckLabel}
                      </span>
                      <strong dir="ltr">
                        {money(calc.data.sumHybridCheck, calc.data.currency)}
                      </strong>
                    </div>
                  </div>
                </div>

                <h3>{ui.roomBreakdownTitle}</h3>
                <div className="stack">
                  {calc.data.rooms.map((room, idx) => {
                    const roomColor = ROOM_COLORS[idx % ROOM_COLORS.length];
                    const isSelected = selectedRoomId === room.id;
                    const deltaPrefix = room.hybridDiffVsEqual > 0 ? '+' : '';
                    const deltaColor =
                      room.hybridDiffVsEqual > 0
                        ? '#b45309'
                        : room.hybridDiffVsEqual < 0
                          ? '#059669'
                          : 'inherit';
                    return (
                      <div
                        key={room.id}
                        className="panel stack"
                        style={{
                          cursor: 'pointer',
                          borderInlineStart: `4px solid ${roomColor}`,
                          background: isSelected ? 'rgba(37,99,235,0.08)' : undefined,
                          gap: '0.4rem',
                        }}
                        onClick={() => setSelectedRoomId(isSelected ? null : room.id)}
                      >
                        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                          <div>
                            <strong>{room.name}</strong>{' '}
                            <span className="meta">
                              (<span dir="ltr">{formatArea(lang, room.area, unitLabel)}</span> ·{' '}
                              <span dir="ltr">
                                {formatNumber(lang, room.amenityMultiplier, {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })}
                                ×
                              </span>
                              {room.occupants > 1 ? ` · ×${room.occupants}` : ''})
                            </span>
                          </div>
                          <div style={{ textAlign: 'end' }}>
                            <strong dir="ltr" style={{ fontSize: '1.15rem' }}>
                              {money(room.hybridTotal, calc.data.currency)}
                            </strong>
                            {room.occupants > 1 && (
                              <div className="meta" dir="ltr">
                                {money(room.hybridPerPerson, calc.data.currency)} / {ui.perPersonLabel}
                              </div>
                            )}
                          </div>
                        </div>

                        <div
                          className="row meta"
                          style={{ flexWrap: 'wrap', gap: '0.75rem', fontSize: '0.86rem' }}
                        >
                          <span>
                            {ui.commonPartLabel}:{' '}
                            <strong dir="ltr">{money(room.hybridCommon, calc.data.currency)}</strong>
                          </span>
                          <span>
                            {ui.privatePartLabel}:{' '}
                            <strong dir="ltr">{money(room.hybridPrivate, calc.data.currency)}</strong>
                          </span>
                          <span style={{ color: deltaColor }}>
                            {ui.vsEqualLabel}:{' '}
                            <strong dir="ltr">
                              {deltaPrefix}
                              {money(room.hybridDiffVsEqual, calc.data.currency)}
                            </strong>
                          </span>
                          {calc.data.includeUtilities && (
                            <span>
                              {ui.allInLabel}:{' '}
                              <strong dir="ltr">{money(room.hybridAllIn, calc.data.currency)}</strong>
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="actions">
                  <Copy common={common} text={summaryText}>
                    {ui.copyAgreementBtn}
                  </Copy>
                  <Download
                    common={common}
                    text={'\ufeff' + csvText}
                    name="roommate-rent-split.csv"
                    type="text/csv"
                  />
                </div>

                <p className="meta row" style={{ justifyContent: 'flex-start', gap: '0.4rem' }}>
                  <IconInfoCircle size={16} aria-hidden />
                  <span>{ui.formulaNote}</span>
                </p>
                <p className="meta">{ui.disclaimer}</p>
              </div>
            ) : (
              <p role="alert" className="row" style={{ justifyContent: 'flex-start', gap: '0.4rem' }}>
                <IconAlertTriangle size={18} aria-hidden />
                <span>{ui[`err_${calc.error}`] ?? ui.err_invalidNumber}</span>
              </p>
            )}
          </section>

          {calc.ok && (
            <section className="panel stack">
              <h2>{ui.chartTitle}</h2>
              <FloorAndCostChart
                data={calc.data}
                lang={lang}
                ui={ui}
                unitLabel={unitLabel}
                selectedRoomId={selectedRoomId}
                onSelectRoom={setSelectedRoomId}
              />
            </section>
          )}
        </div>
      </div>

      {calc.ok && (
        <section className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
              <IconTable size={20} aria-hidden />
              {ui.comparisonTitle}
            </h2>
            <span className="meta">{ui.exactCheckPassed}</span>
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colRoom}</th>
                  <th>{ui.colArea}</th>
                  <th>{ui.colOcc}</th>
                  <th>{ui.colMultiplier}</th>
                  <th>{ui.method_hybrid}</th>
                  <th>{ui.method_pure}</th>
                  <th>{ui.method_equal}</th>
                  <th>{ui.colDiffVsEqual}</th>
                  {calc.data.includeUtilities && <th>{ui.colUtilities}</th>}
                  {calc.data.includeUtilities && <th>{ui.colAllIn}</th>}
                </tr>
              </thead>
              <tbody>
                {calc.data.rooms.map((room) => {
                  const isSelected = selectedRoomId === room.id;
                  const deltaPrefix = room.hybridDiffVsEqual > 0 ? '+' : '';
                  return (
                    <tr
                      key={room.id}
                      aria-current={isSelected ? 'true' : undefined}
                      style={{
                        cursor: 'pointer',
                        background: isSelected ? 'rgba(37,99,235,0.08)' : undefined,
                        fontWeight: isSelected ? 600 : undefined,
                      }}
                      onClick={() => setSelectedRoomId(isSelected ? null : room.id)}
                    >
                      <td>{room.name}</td>
                      <td dir="ltr">{formatArea(lang, room.area, unitLabel)}</td>
                      <td dir="ltr">{formatNumber(lang, room.occupants)}</td>
                      <td dir="ltr">
                        {formatNumber(lang, room.amenityMultiplier, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                        ×
                      </td>
                      <td dir="ltr">
                        <strong>{money(room.hybridTotal, calc.data.currency)}</strong>
                      </td>
                      <td dir="ltr">{money(room.pureTotal, calc.data.currency)}</td>
                      <td dir="ltr">{money(room.equalTotal, calc.data.currency)}</td>
                      <td dir="ltr">
                        {deltaPrefix}
                        {money(room.hybridDiffVsEqual, calc.data.currency)}
                      </td>
                      {calc.data.includeUtilities && (
                        <td dir="ltr">{money(room.utilitiesShare, calc.data.currency)}</td>
                      )}
                      {calc.data.includeUtilities && (
                        <td dir="ltr">
                          <strong>{money(room.hybridAllIn, calc.data.currency)}</strong>
                        </td>
                      )}
                    </tr>
                  );
                })}
                <tr style={{ fontWeight: 700 }}>
                  <td>{ui.totalRowLabel}</td>
                  <td dir="ltr">{formatArea(lang, calc.data.totalBedroomArea, unitLabel)}</td>
                  <td dir="ltr">{formatNumber(lang, calc.data.totalOccupants)}</td>
                  <td dir="ltr">—</td>
                  <td dir="ltr">{money(calc.data.sumHybridCheck, calc.data.currency)}</td>
                  <td dir="ltr">{money(calc.data.sumPureCheck, calc.data.currency)}</td>
                  <td dir="ltr">{money(calc.data.sumEqualCheck, calc.data.currency)}</td>
                  <td dir="ltr">{money(0, calc.data.currency)}</td>
                  {calc.data.includeUtilities && (
                    <td dir="ltr">{money(calc.data.sumUtilitiesCheck, calc.data.currency)}</td>
                  )}
                  {calc.data.includeUtilities && (
                    <td dir="ltr">{money(calc.data.sumAllInCheck, calc.data.currency)}</td>
                  )}
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
