import { useMemo, useRef, useState, type InputHTMLAttributes } from 'react';
import {
  IconCopy,
  IconDownload,
  IconPlus,
  IconRestore,
  IconSparkles,
  IconTrash,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { getLocale, type AppProps } from '../../lib/model';
import {
  buildPackingFilename,
  buildPackingTextSummary,
  CARRIER_PRESETS,
  computePacking,
  createDefaultPacking,
  createSamplePacking,
  DOC_MODES,
  formatAddressLines,
  formatWeight,
  MAX_ITEMS,
  MIN_ITEMS,
  PAPER_SIZES,
  parseQuantityInput,
  parseWeightInput,
  WEIGHT_UNITS,
  type AddressInfo,
  type CarrierPreset,
  type DocMode,
  type PackingError,
  type PackingInput,
  type PackingItemInput,
  type PaperSizeId,
  type WeightUnit,
} from './packing';

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  );
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function modeLabel(mode: DocMode, ui: Record<string, string>): string {
  switch (mode) {
    case 'slip':
      return ui.modeSlip;
    case 'label':
      return ui.modeLabel;
    case 'both':
      return ui.modeBoth;
  }
}

function paperLabel(size: PaperSizeId, ui: Record<string, string>): string {
  return size === 'letter' ? ui.paperLetter : ui.paperA4;
}

function carrierLabel(
  carrier: CarrierPreset,
  customCarrier: string,
  ui: Record<string, string>,
): string {
  switch (carrier) {
    case 'localCourier':
      return ui.carrierLocalCourier;
    case 'custom':
      return customCarrier.trim() || ui.carrierCustom;
    default:
      return carrier;
  }
}

function carrierOptionLabel(carrier: CarrierPreset, ui: Record<string, string>): string {
  switch (carrier) {
    case 'localCourier':
      return ui.carrierLocalCourier;
    case 'custom':
      return ui.carrierCustom;
    default:
      return carrier;
  }
}

function weightUnitLabel(unit: WeightUnit, ui: Record<string, string>): string {
  return unit === 'kg' ? ui.weightUnitKg : ui.weightUnitLb;
}

function mapError(error: PackingError, ui: Record<string, string>): string {
  switch (error.code) {
    case 'invalidMode':
      return ui.errorInvalidMode;
    case 'invalidPaperSize':
      return ui.errorInvalidPaperSize;
    case 'invalidCarrier':
      return ui.errorInvalidCarrier;
    case 'invalidWeightUnit':
      return ui.errorInvalidWeightUnit;
    case 'customCarrierRequired':
      return ui.errorCustomCarrierRequired;
    case 'invalidItemsCount':
      return formatTemplate(ui.errorInvalidItemsCount, {
        min: error.min ?? MIN_ITEMS,
        max: error.max ?? MAX_ITEMS,
      });
    case 'invalidQtyOrdered':
      return formatTemplate(ui.errorInvalidQtyOrdered, {
        row: error.row ?? 1,
        min: error.min ?? 0,
        max: error.max ?? 0,
      });
    case 'invalidQtyShipped':
      return formatTemplate(ui.errorInvalidQtyShipped, {
        row: error.row ?? 1,
        min: error.min ?? 0,
        max: error.max ?? 0,
      });
    case 'shippedExceedsOrdered':
      return formatTemplate(ui.errorShippedExceedsOrdered, { row: error.row ?? 1 });
    case 'invalidUnitWeight':
      return formatTemplate(ui.errorInvalidUnitWeight, {
        row: error.row ?? 1,
        min: error.min ?? 0,
        max: error.max ?? 0,
      });
    case 'fieldTooLong':
      return formatTemplate(ui.errorFieldTooLong, { max: error.max ?? 200 });
    case 'notesTooLong':
      return formatTemplate(ui.errorNotesTooLong, { max: error.max ?? 600 });
  }
}

// Keeps the typed text. A type="number" input reports "" for a half-typed or comma decimal, which
// turned a weight into 0 and then rewrote the field under the user's cursor.
function NumberField({
  value,
  parse,
  onValue,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & {
  value: number;
  parse: (raw: string) => number;
  onValue: (value: number) => void;
}) {
  const [draft, setDraft] = useState(() => (Number.isNaN(value) ? '' : String(value)));
  const stored = Number.isNaN(value) ? '' : String(value);
  return (
    <input
      {...props}
      type="text"
      dir="ltr"
      value={Object.is(parse(draft), value) ? draft : stored}
      aria-invalid={Number.isNaN(value)}
      onChange={(e) => {
        setDraft(e.target.value);
        onValue(parse(e.target.value));
      }}
    />
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const nextIdRef = useRef(1);
  const [data, setData] = useState<PackingInput>(() => createSamplePacking(ui.packageNumberPlaceholder));
  const [generating, setGenerating] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const result = useMemo(() => computePacking(data), [data]);
  const filename = useMemo(
    () => buildPackingFilename(data.mode, data.orderNumber),
    [data.mode, data.orderNumber],
  );
  const displayCarrierName = useMemo(
    () => carrierLabel(data.carrier, data.customCarrier, ui),
    [data.carrier, data.customCarrier, ui],
  );

  const makeItemId = () => {
    const id = `row-${nextIdRef.current}`;
    nextIdRef.current += 1;
    return id;
  };

  const clearFeedback = () => {
    setPdfError(null);
    setSavedNotice(null);
  };

  const updateField = <K extends keyof PackingInput>(key: K, value: PackingInput[K]) => {
    clearFeedback();
    setData((prev) => ({ ...prev, [key]: value }));
  };

  const updateAddress = (
    side: 'shipFrom' | 'shipTo',
    field: keyof AddressInfo,
    value: string,
  ) => {
    clearFeedback();
    setData((prev) => ({
      ...prev,
      [side]: { ...prev[side], [field]: value },
    }));
  };

  const updateItem = (id: string, patch: Partial<Omit<PackingItemInput, 'id'>>) => {
    clearFeedback();
    setData((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const addItem = () => {
    if (data.items.length >= MAX_ITEMS) return;
    clearFeedback();
    setData((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        { id: makeItemId(), sku: '', description: '', qtyOrdered: 1, qtyShipped: 1, unitWeight: 0 },
      ],
    }));
  };

  const duplicateItem = (index: number) => {
    if (data.items.length >= MAX_ITEMS) return;
    clearFeedback();
    setData((prev) => {
      const source = prev.items[index];
      if (!source) return prev;
      const copy: PackingItemInput = { ...source, id: makeItemId() };
      const next = [...prev.items];
      next.splice(index + 1, 0, copy);
      return { ...prev, items: next };
    });
  };

  const removeItem = (index: number) => {
    if (data.items.length <= MIN_ITEMS) return;
    clearFeedback();
    setData((prev) => ({
      ...prev,
      items: prev.items.filter((_, idx) => idx !== index),
    }));
  };

  const handleLoadSample = () => {
    clearFeedback();
    setData(createSamplePacking(ui.packageNumberPlaceholder));
  };

  const handleReset = () => {
    clearFeedback();
    setData(createDefaultPacking(getTodayIso(), ui.packageNumberPlaceholder));
  };

  const textSummary = useMemo(() => {
    if (!result.ok) return '';
    return buildPackingTextSummary(data, result.value, {
      heading: ui.slipHeading,
      orderNo: ui.orderNumberLabel,
      shipDate: ui.shipDateLabel,
      carrier: ui.carrierLabel,
      carrierName: displayCarrierName,
      trackingNo: ui.trackingNumberLabel,
      packageNo: ui.packageNumberLabel,
      shipFrom: ui.shipFromTitle,
      shipTo: ui.shipToTitle,
      items: ui.itemsSectionTitle,
      sku: ui.itemSkuLabel,
      ordered: ui.itemOrderedLabel,
      shipped: ui.itemShippedLabel,
      backordered: ui.itemBackorderedLabel,
      weight: ui.itemLineWeightLabel,
      totalShipped: ui.statShippedUnits,
      totalBackordered: ui.statBackorderedUnits,
      totalWeight: ui.statPackageWeight,
      notes: ui.notesLabel,
      defaultItem: ui.defaultItemName,
    });
  }, [data, result, ui, displayCarrierName]);

  const handleDownloadPdf = async () => {
    if (!result.ok || generating) return;
    clearFeedback();
    setGenerating(true);
    try {
      const { generatePackingPdf } = await import('./pdf');
      const bytes = await generatePackingPdf(data, result.value, {
        slipTitle: ui.slipHeading,
        orderNo: ui.orderNumberLabel,
        shipDate: ui.shipDateLabel,
        carrier: ui.carrierLabel,
        carrierName: displayCarrierName,
        trackingNo: ui.trackingNumberLabel,
        packageNo: ui.packageNumberLabel,
        shipFrom: ui.shipFromTitle,
        shipTo: ui.shipToTitle,
        sku: ui.itemSkuLabel,
        description: ui.itemDescriptionLabel,
        ordered: ui.itemOrderedLabel,
        shipped: ui.itemShippedLabel,
        backordered: ui.itemBackorderedLabel,
        weight: ui.itemLineWeightLabel,
        totalOrdered: ui.slipTotalOrdered,
        totalShipped: ui.slipTotalShipped,
        totalBackordered: ui.slipTotalBackordered,
        totalWeight: ui.slipTotalWeight,
        notes: ui.notesLabel,
        defaultItem: ui.defaultItemName,
        thankYou: ui.slipThankYou,
        labelWeight: ui.labelWeightHeading,
        labelOrderRef: ui.labelOrderRefHeading,
        labelTrackingRef: ui.labelTrackingRefHeading,
        labelNoBarcodeNote: ui.labelNoBarcodeNote,
      });
      const blob = new Blob(
        [bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer],
        { type: 'application/pdf' },
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      setSavedNotice(formatTemplate(ui.savedSuccess, { filename }));
    } catch {
      setPdfError(ui.errorPdfFailed);
    } finally {
      setGenerating(false);
    }
  };

  const renderAddressFields = (side: 'shipFrom' | 'shipTo', title: string) => {
    const addr = data[side];
    return (
      <div className="panel stack">
        <strong>{title}</strong>
        <div className="pair">
          <label>
            {ui.nameLabel}
            <input
              type="text"
              value={addr.name}
              placeholder={ui.namePlaceholder}
              onChange={(e) => updateAddress(side, 'name', e.target.value)}
            />
          </label>
          <label>
            {ui.companyLabel}
            <input
              type="text"
              value={addr.company}
              placeholder={ui.companyPlaceholder}
              onChange={(e) => updateAddress(side, 'company', e.target.value)}
            />
          </label>
        </div>
        <label>
          {ui.streetLabel}
          <input
            type="text"
            value={addr.street}
            placeholder={ui.streetPlaceholder}
            onChange={(e) => updateAddress(side, 'street', e.target.value)}
          />
        </label>
        <div className="pair">
          <label>
            {ui.cityStatePostalLabel}
            <input
              type="text"
              value={addr.cityStatePostal}
              placeholder={ui.cityStatePostalPlaceholder}
              onChange={(e) => updateAddress(side, 'cityStatePostal', e.target.value)}
            />
          </label>
          <label>
            {ui.countryLabel}
            <input
              type="text"
              value={addr.country}
              placeholder={ui.countryPlaceholder}
              onChange={(e) => updateAddress(side, 'country', e.target.value)}
            />
          </label>
        </div>
        <label>
          {ui.phoneLabel}
          <input
            type="tel"
            value={addr.phone}
            placeholder={ui.phonePlaceholder}
            onChange={(e) => updateAddress(side, 'phone', e.target.value)}
          />
        </label>
      </div>
    );
  };

  const fromLines = formatAddressLines(data.shipFrom);
  const toLines = formatAddressLines(data.shipTo);
  const showSlip = data.mode === 'slip' || data.mode === 'both';
  const showLabel = data.mode === 'label' || data.mode === 'both';

  return (
    <div className="split" dir={dir}>
      <div className="stack">
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong>{ui.orderDetailsTitle}</strong>
            <div className="actions" role="group" aria-label={ui.quickActionsLabel}>
              <button type="button" className="btn" onClick={handleLoadSample}>
                <IconSparkles size={16} aria-hidden />
                {ui.loadSampleButton}
              </button>
              <button type="button" className="btn" onClick={handleReset}>
                <IconRestore size={16} aria-hidden />
                {ui.resetButton}
              </button>
            </div>
          </div>

          <div
            className="actions"
            role="tablist"
            aria-label={ui.modeTabsLabel}
            style={{ flexWrap: 'wrap' }}
          >
            {DOC_MODES.map((m) => {
              const active = data.mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={active ? 'btn primary' : 'btn'}
                  onClick={() => updateField('mode', m)}
                >
                  {modeLabel(m, ui)}
                </button>
              );
            })}
          </div>

          <div className="pair">
            <label>
              {ui.orderNumberLabel}
              <input
                type="text"
                dir="ltr"
                value={data.orderNumber}
                placeholder={ui.orderNumberPlaceholder}
                onChange={(e) => updateField('orderNumber', e.target.value)}
              />
            </label>
            <label>
              {ui.shipDateLabel}
              <input
                type="date"
                value={data.shipDate}
                onChange={(e) => updateField('shipDate', e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.carrierLabel}
              <select
                value={data.carrier}
                onChange={(e) => updateField('carrier', e.target.value as CarrierPreset)}
              >
                {CARRIER_PRESETS.map((c) => (
                  <option key={c} value={c}>
                    {carrierOptionLabel(c, ui)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {ui.trackingNumberLabel}
              <input
                type="text"
                dir="ltr"
                value={data.trackingNumber}
                placeholder={ui.trackingNumberPlaceholder}
                onChange={(e) => updateField('trackingNumber', e.target.value)}
              />
            </label>
          </div>

          {data.carrier === 'custom' && (
            <label>
              {ui.customCarrierLabel}
              <input
                type="text"
                value={data.customCarrier}
                placeholder={ui.customCarrierPlaceholder}
                onChange={(e) => updateField('customCarrier', e.target.value)}
              />
            </label>
          )}

          <div className="pair">
            <label>
              {ui.packageNumberLabel}
              <input
                type="text"
                dir="ltr"
                value={data.packageNumber}
                placeholder={ui.packageNumberPlaceholder}
                onChange={(e) => updateField('packageNumber', e.target.value)}
              />
            </label>
            <label>
              {ui.weightUnitLabel}
              <select
                value={data.weightUnit}
                onChange={(e) => updateField('weightUnit', e.target.value as WeightUnit)}
              >
                {WEIGHT_UNITS.map((unit) => (
                  <option key={unit} value={unit}>
                    {weightUnitLabel(unit, ui)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {showSlip && (
            <label>
              {ui.paperSizeLabel}
              <select
                value={data.paperSize}
                onChange={(e) => updateField('paperSize', e.target.value as PaperSizeId)}
              >
                {PAPER_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {paperLabel(size, ui)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {renderAddressFields('shipFrom', ui.shipFromTitle)}
        {renderAddressFields('shipTo', ui.shipToTitle)}

        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong>{ui.itemsSectionTitle}</strong>
            <button
              type="button"
              className="btn"
              onClick={addItem}
              disabled={data.items.length >= MAX_ITEMS}
            >
              <IconPlus size={16} aria-hidden />
              {ui.addItemButton}
            </button>
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th style={{ minWidth: '5.5rem' }}>{ui.itemSkuLabel}</th>
                  <th style={{ minWidth: '10rem' }}>{ui.itemDescriptionLabel}</th>
                  <th style={{ width: '4.5rem' }}>{ui.itemOrderedLabel}</th>
                  <th style={{ width: '4.5rem' }}>{ui.itemShippedLabel}</th>
                  <th style={{ width: '4.2rem', textAlign: 'end' }}>{ui.itemBackorderedLabel}</th>
                  <th style={{ width: '5.2rem' }}>
                    {ui.itemUnitWeightLabel} ({weightUnitLabel(data.weightUnit, ui)})
                  </th>
                  <th style={{ width: '5.2rem', textAlign: 'end' }}>{ui.itemActionsLabel}</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((item, idx) => {
                  const rowNum = idx + 1;
                  const backordered = Math.max(0, item.qtyOrdered - item.qtyShipped);
                  return (
                    <tr key={item.id}>
                      <td>
                        <input
                          type="text"
                          dir="ltr"
                          aria-label={`${ui.itemSkuLabel} ${rowNum}`}
                          value={item.sku}
                          placeholder={ui.itemSkuPlaceholder}
                          onChange={(e) => updateItem(item.id, { sku: e.target.value })}
                          style={{ width: '100%', minWidth: '4.5rem' }}
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          aria-label={`${ui.itemDescriptionLabel} ${rowNum}`}
                          value={item.description}
                          placeholder={ui.itemDescriptionPlaceholder}
                          onChange={(e) => updateItem(item.id, { description: e.target.value })}
                          style={{ width: '100%', minWidth: '8rem' }}
                        />
                      </td>
                      <td>
                        <NumberField
                          inputMode="numeric"
                          aria-label={`${ui.itemOrderedLabel} ${rowNum}`}
                          value={item.qtyOrdered}
                          parse={parseQuantityInput}
                          onValue={(value) => updateItem(item.id, { qtyOrdered: value })}
                          style={{ width: '100%', minWidth: '3.8rem' }}
                        />
                      </td>
                      <td>
                        <NumberField
                          inputMode="numeric"
                          aria-label={`${ui.itemShippedLabel} ${rowNum}`}
                          value={item.qtyShipped}
                          parse={parseQuantityInput}
                          onValue={(value) => updateItem(item.id, { qtyShipped: value })}
                          style={{ width: '100%', minWidth: '3.8rem' }}
                        />
                      </td>
                      <td style={{ textAlign: 'end', whiteSpace: 'nowrap' }}>
                        <code className="output" dir="ltr">
                          {Number.isFinite(backordered) ? backordered : '—'}
                        </code>
                      </td>
                      <td>
                        <NumberField
                          inputMode="decimal"
                          aria-label={`${ui.itemUnitWeightLabel} ${rowNum}`}
                          value={item.unitWeight}
                          parse={parseWeightInput}
                          onValue={(value) => updateItem(item.id, { unitWeight: value })}
                          style={{ width: '100%', minWidth: '4.4rem' }}
                        />
                      </td>
                      <td>
                        <div className="row" style={{ justifyContent: 'flex-end', gap: '0.25rem' }}>
                          <button
                            type="button"
                            className="btn"
                            aria-label={formatTemplate(ui.duplicateItemButton, { row: rowNum })}
                            title={formatTemplate(ui.duplicateItemButton, { row: rowNum })}
                            disabled={data.items.length >= MAX_ITEMS}
                            onClick={() => duplicateItem(idx)}
                            style={{ padding: '0.35rem 0.45rem' }}
                          >
                            <IconCopy size={15} aria-hidden />
                          </button>
                          <button
                            type="button"
                            className="btn"
                            aria-label={formatTemplate(ui.removeItemButton, { row: rowNum })}
                            title={formatTemplate(ui.removeItemButton, { row: rowNum })}
                            disabled={data.items.length <= MIN_ITEMS}
                            onClick={() => removeItem(idx)}
                            style={{ padding: '0.35rem 0.45rem' }}
                          >
                            <IconTrash size={15} aria-hidden />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="panel stack">
          <strong>{ui.notesTitle}</strong>
          <label>
            {ui.notesLabel}
            <textarea
              rows={3}
              value={data.notes}
              placeholder={ui.notesPlaceholder}
              onChange={(e) => updateField('notes', e.target.value)}
            />
          </label>
        </div>
      </div>

      <div className="stack">
        {!result.ok && (
          <div className="panel" role="alert">
            {mapError(result.error, ui)}
          </div>
        )}

        {pdfError && (
          <div className="panel" role="alert">
            {pdfError}
          </div>
        )}

        {result.ok && (
          <>
            <div
              className="pair"
              style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(8.5rem, 1fr))' }}
            >
              <div className="stat">
                <span>{ui.statShippedUnits}</span>
                <strong dir="ltr">{result.value.totalShipped}</strong>
              </div>
              <div className="stat">
                <span>{ui.statBackorderedUnits}</span>
                <strong dir="ltr">{result.value.totalBackordered}</strong>
              </div>
              <div className="stat">
                <span>{ui.statPackageWeight}</span>
                <strong dir="ltr">
                  {formatWeight(result.value.totalWeightKg, 'kg')}
                </strong>
                <span className="meta" dir="ltr">
                  {formatWeight(result.value.totalWeightLb, 'lb')}
                </span>
              </div>
              <div className="stat">
                <span>{ui.statLineItems}</span>
                <strong dir="ltr">{result.value.lineItemCount}</strong>
              </div>
            </div>

            <div className="panel stack">
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <strong>{ui.previewTitle}</strong>
                <span className="meta">
                  {ui.outputFilenameLabel}:{' '}
                  <code className="output" dir="ltr">
                    {filename}
                  </code>
                </span>
              </div>

              {showSlip && (
                <div
                  style={{
                    backgroundColor: '#ffffff',
                    color: '#0f172a',
                    border: '1px solid #cbd5e1',
                    borderRadius: '0.5rem',
                    overflow: 'hidden',
                    fontSize: '0.84rem',
                    lineHeight: 1.4,
                  }}
                >
                  <div
                    style={{
                      backgroundColor: '#29384f',
                      color: '#ffffff',
                      padding: '0.9rem 1.1rem',
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '0.6rem',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '1.1rem', letterSpacing: '0.03em' }}>
                        {ui.slipHeading.toUpperCase()}
                      </div>
                      <div style={{ fontSize: '0.78rem', opacity: 0.9 }}>
                        {ui.carrierLabel}: {displayCarrierName}
                        {data.packageNumber.trim() ? ` · ${data.packageNumber.trim()}` : ''}
                      </div>
                    </div>
                    <div style={{ textAlign: dir === 'rtl' ? 'start' : 'end', fontSize: '0.78rem' }}>
                      <div style={{ fontWeight: 700 }} dir="ltr">
                        {ui.orderNumberLabel}: {data.orderNumber.trim() || '—'}
                      </div>
                      <div dir="ltr">
                        {ui.shipDateLabel}: {data.shipDate.trim() || '—'}
                      </div>
                      {data.trackingNumber.trim() && (
                        <div dir="ltr">
                          {ui.trackingNumberLabel}: {data.trackingNumber.trim()}
                        </div>
                      )}
                    </div>
                  </div>

                  <div style={{ padding: '0.95rem 1.1rem' }} className="stack">
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(11rem, 1fr))',
                        gap: '0.9rem',
                        paddingBottom: '0.65rem',
                        borderBottom: '1px solid #e2e8f0',
                      }}
                    >
                      <div>
                        <div
                          style={{
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            color: '#29384f',
                            marginBottom: '0.2rem',
                          }}
                        >
                          {ui.shipFromTitle}
                        </div>
                        {(fromLines.length > 0 ? fromLines : ['—']).map((line, i) => (
                          <div
                            key={`from-${i}`}
                            style={{
                              fontWeight: i === 0 ? 600 : 400,
                              color: i === 0 ? '#0f172a' : '#475569',
                              fontSize: i === 0 ? '0.84rem' : '0.78rem',
                            }}
                          >
                            {line}
                          </div>
                        ))}
                      </div>

                      <div>
                        <div
                          style={{
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            color: '#29384f',
                            marginBottom: '0.2rem',
                          }}
                        >
                          {ui.shipToTitle}
                        </div>
                        {(toLines.length > 0 ? toLines : ['—']).map((line, i) => (
                          <div
                            key={`to-${i}`}
                            style={{
                              fontWeight: i === 0 ? 600 : 400,
                              color: i === 0 ? '#0f172a' : '#475569',
                              fontSize: i === 0 ? '0.84rem' : '0.78rem',
                            }}
                          >
                            {line}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="table-scroll">
                      <table style={{ width: '100%', borderCollapse: 'collapse', color: '#0f172a' }}>
                        <thead>
                          <tr style={{ backgroundColor: '#f1f5f9', color: '#29384f' }}>
                            <th style={{ padding: '0.4rem 0.45rem', textAlign: 'start', fontSize: '0.72rem' }}>
                              {ui.itemSkuLabel}
                            </th>
                            <th style={{ padding: '0.4rem 0.45rem', textAlign: 'start', fontSize: '0.72rem' }}>
                              {ui.itemDescriptionLabel}
                            </th>
                            <th style={{ padding: '0.4rem 0.45rem', textAlign: 'end', fontSize: '0.72rem' }}>
                              {ui.itemOrderedLabel}
                            </th>
                            <th style={{ padding: '0.4rem 0.45rem', textAlign: 'end', fontSize: '0.72rem' }}>
                              {ui.itemShippedLabel}
                            </th>
                            <th style={{ padding: '0.4rem 0.45rem', textAlign: 'end', fontSize: '0.72rem' }}>
                              {ui.itemBackorderedLabel}
                            </th>
                            <th style={{ padding: '0.4rem 0.45rem', textAlign: 'end', fontSize: '0.72rem' }}>
                              {ui.itemLineWeightLabel}
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {result.value.items.map((item) => (
                            <tr key={item.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                              <td
                                style={{ padding: '0.4rem 0.45rem', color: '#475569', fontSize: '0.78rem' }}
                                dir="ltr"
                              >
                                {item.sku.trim() || '—'}
                              </td>
                              <td style={{ padding: '0.4rem 0.45rem' }}>
                                {item.description.trim() || ui.defaultItemName}
                              </td>
                              <td style={{ padding: '0.4rem 0.45rem', textAlign: 'end' }} dir="ltr">
                                {item.qtyOrdered}
                              </td>
                              <td style={{ padding: '0.4rem 0.45rem', textAlign: 'end', fontWeight: 600 }} dir="ltr">
                                {item.qtyShipped}
                              </td>
                              <td
                                style={{
                                  padding: '0.4rem 0.45rem',
                                  textAlign: 'end',
                                  fontWeight: item.qtyBackordered > 0 ? 700 : 400,
                                  color: item.qtyBackordered > 0 ? '#991b1b' : '#64748b',
                                }}
                                dir="ltr"
                              >
                                {item.qtyBackordered}
                              </td>
                              <td
                                style={{ padding: '0.4rem 0.45rem', textAlign: 'end', whiteSpace: 'nowrap' }}
                                dir="ltr"
                              >
                                {formatWeight(item.lineWeight, data.weightUnit)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <div
                        style={{
                          width: '100%',
                          maxWidth: '17rem',
                          backgroundColor: '#f8fafc',
                          border: '1px solid #e2e8f0',
                          borderRadius: '0.35rem',
                          padding: '0.5rem 0.7rem',
                          fontSize: '0.8rem',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.15rem 0' }}>
                          <span>{ui.slipTotalOrdered}</span>
                          <span dir="ltr">{result.value.totalOrdered}</span>
                        </div>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            padding: '0.15rem 0',
                            fontWeight: 700,
                          }}
                        >
                          <span>{ui.slipTotalShipped}</span>
                          <span dir="ltr">{result.value.totalShipped}</span>
                        </div>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            padding: '0.15rem 0',
                            fontWeight: result.value.hasBackorder ? 700 : 400,
                          }}
                        >
                          <span>{ui.slipTotalBackordered}</span>
                          <span dir="ltr">{result.value.totalBackordered}</span>
                        </div>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            padding: '0.2rem 0 0',
                            marginTop: '0.2rem',
                            borderTop: '1px solid #cbd5e1',
                            fontWeight: 700,
                          }}
                        >
                          <span>{ui.slipTotalWeight}</span>
                          <span dir="ltr">
                            {formatWeight(result.value.totalWeightKg, 'kg')} ({formatWeight(result.value.totalWeightLb, 'lb')})
                          </span>
                        </div>
                      </div>
                    </div>

                    {data.notes.trim() && (
                      <div
                        style={{
                          backgroundColor: '#f8fafc',
                          border: '1px solid #e2e8f0',
                          borderRadius: '0.35rem',
                          padding: '0.5rem 0.7rem',
                          fontSize: '0.78rem',
                          color: '#334155',
                        }}
                      >
                        <strong style={{ color: '#29384f' }}>{ui.notesLabel}:</strong>{' '}
                        {data.notes.trim()}
                      </div>
                    )}

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '0.74rem',
                        color: '#64748b',
                        borderTop: '1px solid #e2e8f0',
                        paddingTop: '0.45rem',
                      }}
                    >
                      <span>{ui.slipThankYou}</span>
                      {data.packageNumber.trim() && (
                        <strong dir="ltr">{data.packageNumber.trim()}</strong>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {showLabel && (
                <div className="stack" style={{ alignItems: 'center' }}>
                  <span className="meta">{ui.labelBadge}</span>
                  <div
                    style={{
                      width: '100%',
                      maxWidth: '20rem',
                      backgroundColor: '#ffffff',
                      color: '#0f172a',
                      border: '2px solid #0f172a',
                      overflow: 'hidden',
                      fontSize: '0.82rem',
                      lineHeight: 1.35,
                    }}
                  >
                    <div
                      style={{
                        backgroundColor: '#0f172a',
                        color: '#ffffff',
                        padding: '0.6rem 0.75rem',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '0.5rem',
                      }}
                    >
                      <span
                        style={{
                          fontWeight: 800,
                          fontSize: '1.1rem',
                          letterSpacing: '0.04em',
                          textTransform: 'uppercase',
                        }}
                      >
                        {displayCarrierName}
                      </span>
                      {data.packageNumber.trim() && (
                        <span style={{ fontWeight: 700, fontSize: '0.85rem' }} dir="ltr">
                          {data.packageNumber.trim()}
                        </span>
                      )}
                    </div>

                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'minmax(0, 1.5fr) minmax(0, 1fr)',
                        borderBottom: '2px solid #0f172a',
                      }}
                    >
                      <div
                        style={{
                          padding: '0.55rem 0.65rem',
                          borderInlineEnd: '1px solid #0f172a',
                          fontSize: '0.72rem',
                        }}
                      >
                        <div
                          style={{
                            fontSize: '0.62rem',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            color: '#475569',
                            marginBottom: '0.15rem',
                          }}
                        >
                          {ui.shipFromTitle}
                        </div>
                        {(fromLines.length > 0 ? fromLines : ['—']).map((line, i) => (
                          <div key={`lfrom-${i}`}>{line}</div>
                        ))}
                      </div>
                      <div style={{ padding: '0.55rem 0.65rem', fontSize: '0.72rem' }}>
                        <div
                          style={{
                            fontSize: '0.62rem',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            color: '#475569',
                          }}
                        >
                          {ui.shipDateLabel}
                        </div>
                        <div style={{ fontWeight: 700, marginBottom: '0.45rem' }} dir="ltr">
                          {data.shipDate.trim() || '—'}
                        </div>
                        <div
                          style={{
                            fontSize: '0.62rem',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            color: '#475569',
                          }}
                        >
                          {ui.labelWeightHeading}
                        </div>
                        <div style={{ fontWeight: 700, fontSize: '0.82rem' }} dir="ltr">
                          {formatWeight(result.value.totalWeightKg, 'kg')}
                        </div>
                        <div style={{ color: '#475569' }} dir="ltr">
                          {formatWeight(result.value.totalWeightLb, 'lb')}
                        </div>
                      </div>
                    </div>

                    <div style={{ padding: '0.85rem 0.75rem', borderBottom: '2px solid #0f172a' }}>
                      <div
                        style={{
                          fontSize: '0.66rem',
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          color: '#475569',
                          marginBottom: '0.25rem',
                        }}
                      >
                        {ui.shipToTitle}
                      </div>
                      {(toLines.length > 0 ? toLines : ['—']).map((line, i) => (
                        <div
                          key={`lto-${i}`}
                          style={{
                            fontWeight: i <= 1 ? 800 : 500,
                            fontSize: i === 0 ? '1.05rem' : '0.88rem',
                          }}
                        >
                          {line}
                        </div>
                      ))}
                    </div>

                    <div style={{ padding: '0.65rem 0.75rem' }}>
                      <div
                        style={{
                          backgroundColor: '#f1f5f9',
                          border: '1px solid #0f172a',
                          padding: '0.5rem 0.65rem',
                        }}
                      >
                        <div
                          style={{
                            fontSize: '0.62rem',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            color: '#475569',
                          }}
                        >
                          {ui.labelOrderRefHeading}
                        </div>
                        <div
                          style={{
                            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                            fontWeight: 800,
                            fontSize: '0.92rem',
                            marginBottom: '0.35rem',
                          }}
                          dir="ltr"
                        >
                          {data.orderNumber.trim() || '—'}
                        </div>
                        <div
                          style={{
                            fontSize: '0.62rem',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            color: '#475569',
                          }}
                        >
                          {ui.labelTrackingRefHeading}
                        </div>
                        <div
                          style={{
                            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                            fontWeight: 800,
                            fontSize: '0.85rem',
                            wordBreak: 'break-all',
                          }}
                          dir="ltr"
                        >
                          {data.trackingNumber.trim() || '—'}
                        </div>
                      </div>
                    </div>

                    <div
                      style={{
                        borderTop: '1px solid #cbd5e1',
                        padding: '0.4rem 0.65rem',
                        fontSize: '0.65rem',
                        color: '#475569',
                      }}
                    >
                      {ui.labelNoBarcodeNote}
                    </div>
                  </div>
                </div>
              )}

              {showLabel && (
                <p className="meta" role="note">
                  {ui.labelNoBarcodeNotice}
                </p>
              )}

              {result.value.hasNonWinAnsiText && (
                <p className="meta" role="note">
                  {ui.winAnsiNotice}
                </p>
              )}

              <div className="actions">
                <button
                  type="button"
                  className="btn primary"
                  disabled={generating}
                  onClick={handleDownloadPdf}
                >
                  <IconDownload size={18} aria-hidden />
                  {generating ? ui.generatingPdf : ui.downloadPdfButton}
                </button>
                <Copy text={textSummary} common={common}>
                  {ui.copySummaryButton}
                </Copy>
              </div>

              {savedNotice && (
                <p className="meta" role="status" aria-live="polite">
                  {savedNotice}
                </p>
              )}

              <p className="meta">{ui.privacyNote}</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
