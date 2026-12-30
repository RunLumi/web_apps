import { useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { csvLayoutFor, formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  AUDIO_BITRATE_PRESETS_KBPS,
  BINARY_GIB,
  BINARY_MIB,
  BINARY_TIB,
  CARD_PRESETS,
  CARD_SIZE_UNITS,
  DECIMAL_GB,
  DECIMAL_MB,
  DECIMAL_TB,
  DEFAULT_VIDEO_STATE,
  MAX_AUDIO_BITRATE_KBPS,
  MAX_CLIP_COUNT,
  MAX_USABLE_PERCENT,
  MAX_VIDEO_BITRATE_MBPS,
  MIN_USABLE_PERCENT,
  MIN_VIDEO_BITRATE_MBPS,
  TARGET_SIZE_UNITS,
  VIDEO_PRESETS,
  buildComparisonCsv,
  calculateVideo,
  formatCapacity,
  formatDuration,
  transferTime,
  type CardSizeUnit,
  type SizeUnit,
  type TargetSizeUnit,
  type ValidationErrorCode,
  type VideoMode,
  type VideoPresetId,
} from './video';

type FormState = {
  mode: VideoMode;
  hours: string;
  minutes: string;
  seconds: string;
  videoBitrateMbps: string;
  audioBitrateKbps: string;
  clipCount: string;
  targetSizeValue: string;
  targetSizeUnit: TargetSizeUnit;
  storageValue: string;
  storageUnit: CardSizeUnit;
  usablePercent: string;
};

function makeDefaultForm(): FormState {
  return {
    mode: DEFAULT_VIDEO_STATE.mode,
    hours: String(DEFAULT_VIDEO_STATE.hours),
    minutes: String(DEFAULT_VIDEO_STATE.minutes),
    seconds: String(DEFAULT_VIDEO_STATE.seconds),
    videoBitrateMbps: String(DEFAULT_VIDEO_STATE.videoBitrateMbps),
    audioBitrateKbps: String(DEFAULT_VIDEO_STATE.audioBitrateKbps),
    clipCount: String(DEFAULT_VIDEO_STATE.clipCount),
    targetSizeValue: String(DEFAULT_VIDEO_STATE.targetSizeValue),
    targetSizeUnit: DEFAULT_VIDEO_STATE.targetSizeUnit,
    storageValue: String(DEFAULT_VIDEO_STATE.storageValue),
    storageUnit: DEFAULT_VIDEO_STATE.storageUnit,
    usablePercent: String(DEFAULT_VIDEO_STATE.usablePercent),
  };
}

function parseField(raw: string): number {
  const trimmed = raw.trim();
  return trimmed === '' ? Number.NaN : Number(trimmed);
}

function getUnitLabel(unit: SizeUnit, ui: Record<string, string>): string {
  switch (unit) {
    case 'MB':
      return ui.unitMB;
    case 'GB':
      return ui.unitGB;
    case 'TB':
      return ui.unitTB;
    case 'MiB':
      return ui.unitMiB;
    case 'GiB':
      return ui.unitGiB;
    case 'TiB':
      return ui.unitTiB;
  }
}

function getPresetLabels(ui: Record<string, string>): Record<VideoPresetId, string> {
  return {
    'yt-1080p30': ui.presetYt1080p30,
    'stream-1080p60': ui.presetStream1080p60,
    'yt-4k30': ui.presetYt4k30,
    'cam-4k60': ui.presetCam4k60,
    'prores-1080p30': ui.presetProres1080p30,
    'prores-4k30-hq': ui.presetProres4k30Hq,
    'raw-4k30': ui.presetRaw4k30,
  };
}

function getCardPresetLabel(id: string, ui: Record<string, string>): string {
  switch (id) {
    case '64gb':
      return ui.preset64gb;
    case '128gb':
      return ui.preset128gb;
    case '256gb':
      return ui.preset256gb;
    case '512gb':
      return ui.preset512gb;
    case '1tb':
      return ui.preset1tb;
    default:
      return id;
  }
}

function getErrorMessage(code: ValidationErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'invalidDuration':
      return ui.errorInvalidDuration;
    case 'durationZero':
      return ui.errorDurationZero;
    case 'durationTooLong':
      return ui.errorDurationTooLong;
    case 'invalidVideoBitrate':
      return ui.errorInvalidVideoBitrate;
    case 'invalidAudioBitrate':
      return ui.errorInvalidAudioBitrate;
    case 'invalidClipCount':
      return ui.errorInvalidClipCount;
    case 'invalidTargetSize':
      return ui.errorInvalidTargetSize;
    case 'targetSizeTooLarge':
      return ui.errorTargetSizeTooLarge;
    case 'audioExceedsBudget':
      return ui.errorAudioExceedsBudget;
    case 'videoBitrateTooLow':
      return ui.errorVideoBitrateTooLow;
    case 'invalidStorage':
      return ui.errorInvalidStorage;
    case 'storageTooLarge':
      return ui.errorStorageTooLarge;
    case 'invalidUsablePercent':
      return ui.errorInvalidUsablePercent;
    default:
      return ui.errorGeneric;
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => makeDefaultForm());

  const reset = () => {
    setForm(makeDefaultForm());
  };

  const hoursNum = parseField(form.hours);
  const minutesNum = parseField(form.minutes);
  const secondsNum = parseField(form.seconds);
  const videoBitrateNum = parseField(form.videoBitrateMbps);
  const audioBitrateNum = parseField(form.audioBitrateKbps);
  const clipCountNum = parseField(form.clipCount);

  const result =
    form.mode === 'size'
      ? calculateVideo({
          mode: 'size',
          hours: hoursNum,
          minutes: minutesNum,
          seconds: secondsNum,
          videoBitrateMbps: videoBitrateNum,
          audioBitrateKbps: audioBitrateNum,
          clipCount: clipCountNum,
        })
      : form.mode === 'bitrate'
        ? calculateVideo({
            mode: 'bitrate',
            targetSizeValue: parseField(form.targetSizeValue),
            targetSizeUnit: form.targetSizeUnit,
            hours: hoursNum,
            minutes: minutesNum,
            seconds: secondsNum,
            audioBitrateKbps: audioBitrateNum,
            clipCount: clipCountNum,
          })
        : calculateVideo({
            mode: 'duration',
            storageValue: parseField(form.storageValue),
            storageUnit: form.storageUnit,
            usablePercent: parseField(form.usablePercent),
            videoBitrateMbps: videoBitrateNum,
            audioBitrateKbps: audioBitrateNum,
          });

  const fmtInt = (value: number) =>
    formatNumber(lang, Math.round(value), { maximumFractionDigits: 0 });
  const fmtOne = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const fmtTwo = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtThree = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 3, maximumFractionDigits: 3 });

  const formatDecimalSize = (bytes: number) => {
    if (bytes >= DECIMAL_TB) {
      return `${fmtThree(bytes / DECIMAL_TB)} ${ui.unitTB}`;
    }
    if (bytes >= DECIMAL_GB) {
      return `${fmtThree(bytes / DECIMAL_GB)} ${ui.unitGB}`;
    }
    return `${fmtTwo(bytes / DECIMAL_MB)} ${ui.unitMB}`;
  };

  const formatBinarySize = (bytes: number) => {
    if (bytes >= BINARY_TIB) {
      return `${fmtThree(bytes / BINARY_TIB)} ${ui.unitTiB}`;
    }
    if (bytes >= BINARY_GIB) {
      return `${fmtThree(bytes / BINARY_GIB)} ${ui.unitGiB}`;
    }
    return `${fmtTwo(bytes / BINARY_MIB)} ${ui.unitMiB}`;
  };

  const formatTransferTime = (seconds: number) => {
    const time = transferTime(seconds);
    if (time.unit === 's') {
      return `${fmtOne(time.value)} ${ui.unitSec}`;
    }
    if (time.unit === 'min') {
      return `${fmtOne(time.value)} ${ui.unitMin}`;
    }
    return formatDuration(time.value);
  };

  const presetLabels = getPresetLabels(ui);
  const selectedAudioPreset = AUDIO_BITRATE_PRESETS_KBPS.some(
    (kbps) => String(kbps) === form.audioBitrateKbps.trim(),
  )
    ? form.audioBitrateKbps.trim()
    : '';

  let summaryText = '';
  let csvText = '';

  if (result.ok) {
    const est = result.value;
    if (est.mode === 'size') {
      summaryText = [
        ui.summaryTitle,
        `${ui.modeLabel}: ${ui.modeSize}`,
        `${ui.durationLabel}: ${formatDuration(est.durationSeconds)}`,
        `${ui.clipCountLabel}: ${fmtInt(est.clipCount)}`,
        `${ui.videoBitrateLabel}: ${fmtTwo(est.videoBitrateMbps)} ${ui.unitMbps}`,
        `${ui.audioBitrateLabel}: ${fmtInt(est.audioBitrateKbps)} ${ui.unitKbps}`,
        `${ui.totalBitrateLabel}: ${fmtThree(est.totalBitrateMbps)} ${ui.unitMbps}`,
        `${ui.decimalSizeLabel}: ${formatDecimalSize(est.totalBytes)}`,
        `${ui.binarySizeLabel}: ${formatBinarySize(est.totalBytes)}`,
        `${ui.exactBytesLabel}: ${fmtInt(est.totalBytes)}`,
      ].join('\n');
    } else if (est.mode === 'bitrate') {
      summaryText = [
        ui.summaryTitle,
        `${ui.modeLabel}: ${ui.modeBitrate}`,
        `${ui.durationLabel}: ${formatDuration(est.durationSeconds)}`,
        `${ui.clipCountLabel}: ${fmtInt(est.clipCount)}`,
        `${ui.totalBudgetLabel}: ${formatDecimalSize(est.targetTotalBytes)} (${formatBinarySize(est.targetTotalBytes)})`,
        `${ui.primaryBitrateLabel}: ${fmtThree(est.videoBitrateMbps)} ${ui.unitMbps} (${fmtOne(est.videoBitrateKbps)} ${ui.unitKbps})`,
        `${ui.audioBitrateLabel}: ${fmtInt(est.audioBitrateKbps)} ${ui.unitKbps}`,
        `${ui.totalBitrateLabel}: ${fmtThree(est.totalBitrateMbps)} ${ui.unitMbps}`,
      ].join('\n');
    } else {
      summaryText = [
        ui.summaryTitle,
        `${ui.modeLabel}: ${ui.modeDuration}`,
        `${ui.rawCapacityLabel}: ${formatCapacity(lang, parseField(form.storageValue))} ${getUnitLabel(form.storageUnit, ui)}`,
        `${ui.usablePercentLabel}: ${fmtOne(est.usablePercent)}%`,
        `${ui.videoBitrateLabel}: ${fmtTwo(est.videoBitrateMbps)} ${ui.unitMbps}`,
        `${ui.audioBitrateLabel}: ${fmtInt(est.audioBitrateKbps)} ${ui.unitKbps}`,
        `${ui.totalBitrateLabel}: ${fmtThree(est.totalBitrateMbps)} ${ui.unitMbps}`,
        `${ui.primaryDurationLabel}: ${est.formattedMaxDuration}`,
        `${ui.typicalUsableLabel}: ${est.formattedTypicalUsableDuration}`,
      ].join('\n');
    }

    csvText = buildComparisonCsv(
      est.comparison,
      presetLabels,
      {
        preset: ui.csvHeaderPreset,
        videoMbps: ui.csvHeaderVideoMbps,
        totalMbps: ui.csvHeaderTotalMbps,
        mbPerMin: ui.csvHeaderMbPerMin,
        gbPerHour: ui.csvHeaderGbPerHr,
        decimalGB: ui.csvHeaderDecimalGB,
        binaryGiB: ui.csvHeaderBinaryGiB,
        maxDuration: ui.csvHeaderMaxDuration,
      },
      csvLayoutFor(lang),
    );
  }

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.inputsHeading}</h2>

        <div className="stack">
          <span>{ui.modeLabel}</span>
          <div className="actions" role="group" aria-label={ui.modeLabel}>
            <button
              type="button"
              className="btn"
              aria-pressed={form.mode === 'size'}
              onClick={() => setForm((prev) => ({ ...prev, mode: 'size' }))}
            >
              {ui.modeSize}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={form.mode === 'bitrate'}
              onClick={() => setForm((prev) => ({ ...prev, mode: 'bitrate' }))}
            >
              {ui.modeBitrate}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={form.mode === 'duration'}
              onClick={() => setForm((prev) => ({ ...prev, mode: 'duration' }))}
            >
              {ui.modeDuration}
            </button>
          </div>
        </div>

        {(form.mode === 'size' || form.mode === 'bitrate') && (
          <div className="stack">
            <span>{ui.durationHeading}</span>
            <div className="pair">
              <label>
                {ui.hoursLabel}
                <input
                  type="number"
                  min={0}
                  max={10000}
                  step={1}
                  inputMode="numeric"
                  value={form.hours}
                  onChange={(e) => setForm((prev) => ({ ...prev, hours: e.target.value }))}
                />
              </label>
              <label>
                {ui.minutesLabel}
                <input
                  type="number"
                  min={0}
                  max={59999}
                  step={1}
                  inputMode="numeric"
                  value={form.minutes}
                  onChange={(e) => setForm((prev) => ({ ...prev, minutes: e.target.value }))}
                />
              </label>
            </div>
            <label>
              {ui.secondsLabel}
              <input
                type="number"
                min={0}
                max={59999}
                step={1}
                inputMode="numeric"
                value={form.seconds}
                onChange={(e) => setForm((prev) => ({ ...prev, seconds: e.target.value }))}
              />
            </label>
          </div>
        )}

        {form.mode === 'bitrate' && (
          <div className="pair">
            <label>
              {ui.targetSizeLabel}
              <input
                type="number"
                min={0.01}
                max={1000000}
                step="any"
                inputMode="decimal"
                value={form.targetSizeValue}
                onChange={(e) => setForm((prev) => ({ ...prev, targetSizeValue: e.target.value }))}
              />
            </label>
            <label>
              {ui.targetSizeUnitLabel}
              <select
                value={form.targetSizeUnit}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    targetSizeUnit: e.target.value as TargetSizeUnit,
                  }))
                }
              >
                {TARGET_SIZE_UNITS.map((unit) => (
                  <option key={unit} value={unit}>
                    {getUnitLabel(unit, ui)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        {form.mode === 'duration' && (
          <div className="stack">
            <span>{ui.cardPresetsHeading}</span>
            <div className="actions" role="group" aria-label={ui.cardPresetsHeading}>
              {CARD_PRESETS.map((preset) => {
                const isActive =
                  form.storageValue.trim() === String(preset.value) &&
                  form.storageUnit === preset.unit;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className="btn"
                    aria-pressed={isActive}
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        storageValue: String(preset.value),
                        storageUnit: preset.unit,
                      }))
                    }
                  >
                    {getCardPresetLabel(preset.id, ui)}
                  </button>
                );
              })}
            </div>
            <div className="pair">
              <label>
                {ui.storageLabel}
                <input
                  type="number"
                  min={0.01}
                  max={1000000}
                  step="any"
                  inputMode="decimal"
                  value={form.storageValue}
                  onChange={(e) => setForm((prev) => ({ ...prev, storageValue: e.target.value }))}
                />
              </label>
              <label>
                {ui.storageUnitLabel}
                <select
                  value={form.storageUnit}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, storageUnit: e.target.value as CardSizeUnit }))
                  }
                >
                  {CARD_SIZE_UNITS.map((unit) => (
                    <option key={unit} value={unit}>
                      {getUnitLabel(unit, ui)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="stack">
              <label>
                {ui.usablePercentLabel}
                <input
                  type="number"
                  min={MIN_USABLE_PERCENT}
                  max={MAX_USABLE_PERCENT}
                  step={0.5}
                  inputMode="decimal"
                  value={form.usablePercent}
                  onChange={(e) => setForm((prev) => ({ ...prev, usablePercent: e.target.value }))}
                />
              </label>
              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  aria-pressed={form.usablePercent.trim() === '100'}
                  onClick={() => setForm((prev) => ({ ...prev, usablePercent: '100' }))}
                >
                  {ui.usableFullBtn}
                </button>
                <button
                  type="button"
                  className="btn"
                  aria-pressed={form.usablePercent.trim() === '93'}
                  onClick={() => setForm((prev) => ({ ...prev, usablePercent: '93' }))}
                >
                  {ui.usableTypicalBtn}
                </button>
              </div>
            </div>
          </div>
        )}

        {(form.mode === 'size' || form.mode === 'duration') && (
          <div className="stack">
            <span>{ui.presetsHeading}</span>
            <div className="actions" role="group" aria-label={ui.presetsHeading}>
              {VIDEO_PRESETS.map((preset) => {
                const isActive = form.videoBitrateMbps.trim() === String(preset.videoBitrateMbps);
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className="btn"
                    aria-pressed={isActive}
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        videoBitrateMbps: String(preset.videoBitrateMbps),
                      }))
                    }
                  >
                    {`${presetLabels[preset.id]} (${preset.videoBitrateMbps} ${ui.unitMbps})`}
                  </button>
                );
              })}
            </div>
            <label>
              {ui.videoBitrateLabel}
              <input
                type="number"
                min={MIN_VIDEO_BITRATE_MBPS}
                max={MAX_VIDEO_BITRATE_MBPS}
                step="any"
                inputMode="decimal"
                value={form.videoBitrateMbps}
                onChange={(e) => setForm((prev) => ({ ...prev, videoBitrateMbps: e.target.value }))}
              />
            </label>
          </div>
        )}

        <div className="pair">
          <label>
            {ui.audioBitrateLabel}
            <input
              type="number"
              min={0}
              max={MAX_AUDIO_BITRATE_KBPS}
              step="any"
              inputMode="decimal"
              value={form.audioBitrateKbps}
              onChange={(e) => setForm((prev) => ({ ...prev, audioBitrateKbps: e.target.value }))}
            />
          </label>
          <label>
            {ui.audioPresetLabel}
            <select
              value={selectedAudioPreset}
              onChange={(e) => {
                if (e.target.value !== '') {
                  setForm((prev) => ({ ...prev, audioBitrateKbps: e.target.value }));
                }
              }}
            >
              <option value="">{ui.audioPresetLabel}</option>
              {AUDIO_BITRATE_PRESETS_KBPS.map((kbps) => (
                <option key={kbps} value={String(kbps)}>
                  {`${kbps} ${ui.unitKbps}`}
                </option>
              ))}
            </select>
          </label>
        </div>

        {(form.mode === 'size' || form.mode === 'bitrate') && (
          <label>
            {ui.clipCountLabel}
            <input
              type="number"
              min={1}
              max={MAX_CLIP_COUNT}
              step={1}
              inputMode="numeric"
              value={form.clipCount}
              onChange={(e) => setForm((prev) => ({ ...prev, clipCount: e.target.value }))}
            />
          </label>
        )}

        <div className="actions">
          <button type="button" className="btn" onClick={reset}>
            {ui.resetDefaults}
          </button>
        </div>
      </div>

      <div className="panel stack">
        <h2>{ui.resultsHeading}</h2>

        {result.ok ? (
          <div className="stack" aria-live="polite">
            {result.value.mode === 'size' && (
              <>
                <div className="stack">
                  <span>{ui.primarySizeLabel}</span>
                  <span className="stat" dir="ltr">
                    {formatDecimalSize(result.value.totalBytes)}
                  </span>
                  <span className="meta" dir="ltr">
                    {`${formatBinarySize(result.value.totalBytes)} · ${fmtThree(result.value.totalBitrateMbps)} ${ui.unitMbps} (${ui.bitrateNoteLabel})`}
                  </span>
                </div>

                <div className="stack">
                  <div className="row">
                    <span>{ui.decimalSizeLabel}</span>
                    <strong dir="ltr">
                      {`${fmtThree(result.value.decimalGB)} ${ui.unitGB} (${fmtThree(result.value.decimalTB)} ${ui.unitTB})`}
                    </strong>
                  </div>
                  <div className="row">
                    <span>{ui.binarySizeLabel}</span>
                    <strong dir="ltr">
                      {`${fmtThree(result.value.binaryGiB)} ${ui.unitGiB} (${fmtThree(result.value.binaryTiB)} ${ui.unitTiB})`}
                    </strong>
                  </div>
                  {result.value.clipCount > 1 && (
                    <div className="row">
                      <span>{ui.perClipLabel}</span>
                      <strong dir="ltr">
                        {`${formatDecimalSize(result.value.perClipBytes)} (${formatBinarySize(result.value.perClipBytes)})`}
                      </strong>
                    </div>
                  )}
                  <div className="row">
                    <span>{ui.exactBytesLabel}</span>
                    <strong dir="ltr">{`${fmtInt(result.value.totalBytes)} ${ui.unitBytes}`}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.totalBitrateLabel}</span>
                    <strong dir="ltr">
                      {`${fmtThree(result.value.totalBitrateMbps)} ${ui.unitMbps} (${fmtOne(result.value.totalBitrateKbps)} ${ui.unitKbps})`}
                    </strong>
                  </div>
                  <div className="row">
                    <span>{ui.videoShareLabel}</span>
                    <strong dir="ltr">{`${fmtOne(result.value.videoSharePercent)}%`}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.audioShareLabel}</span>
                    <strong dir="ltr">{`${fmtOne(result.value.audioSharePercent)}%`}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.dataRateSecLabel}</span>
                    <strong dir="ltr">{`${fmtThree(result.value.bytesPerSecond / DECIMAL_MB)} ${ui.unitMBPerSec}`}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.dataRateMinLabel}</span>
                    <strong dir="ltr">{`${fmtTwo(result.value.mbPerMinute)} ${ui.unitMBPerMin}`}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.dataRateHrLabel}</span>
                    <strong dir="ltr">{`${fmtThree(result.value.gbPerHour)} ${ui.unitGBPerHr}`}</strong>
                  </div>
                </div>

                <h3>{ui.uploadHeading}</h3>
                <div className="stack">
                  {result.value.uploadEstimates.map((item) => (
                    <div className="row" key={item.speedMbps}>
                      <span dir="ltr">{`${fmtInt(item.speedMbps)} ${ui.unitMbps}`}</span>
                      <strong dir="ltr">{formatTransferTime(item.seconds)}</strong>
                    </div>
                  ))}
                </div>
              </>
            )}

            {result.value.mode === 'bitrate' && (
              <>
                <div className="stack">
                  <span>{ui.primaryBitrateLabel}</span>
                  <span className="stat" dir="ltr">
                    {`${fmtThree(result.value.videoBitrateMbps)} ${ui.unitMbps}`}
                  </span>
                  <span className="meta" dir="ltr">
                    {`${fmtOne(result.value.videoBitrateKbps)} ${ui.unitKbps} · ${ui.totalBitrateLabel}: ${fmtThree(result.value.totalBitrateMbps)} ${ui.unitMbps}`}
                  </span>
                </div>

                <div className="stack">
                  <div className="row">
                    <span>{ui.totalBudgetLabel}</span>
                    <strong dir="ltr">
                      {`${formatDecimalSize(result.value.targetTotalBytes)} (${formatBinarySize(result.value.targetTotalBytes)})`}
                    </strong>
                  </div>
                  {result.value.clipCount > 1 && (
                    <div className="row">
                      <span>{ui.perClipBudgetLabel}</span>
                      <strong dir="ltr">
                        {`${formatDecimalSize(result.value.perClipBudgetBytes)} (${formatBinarySize(result.value.perClipBudgetBytes)})`}
                      </strong>
                    </div>
                  )}
                  <div className="row">
                    <span>{ui.totalBitrateLabel}</span>
                    <strong dir="ltr">
                      {`${fmtThree(result.value.totalBitrateMbps)} ${ui.unitMbps} (${fmtOne(result.value.totalBitrateKbps)} ${ui.unitKbps})`}
                    </strong>
                  </div>
                  <div className="row">
                    <span>{ui.videoShareLabel}</span>
                    <strong dir="ltr">{`${fmtOne(result.value.videoSharePercent)}%`}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.audioShareLabel}</span>
                    <strong dir="ltr">{`${fmtOne(result.value.audioSharePercent)}%`}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.dataRateMinLabel}</span>
                    <strong dir="ltr">{`${fmtTwo(result.value.mbPerMinute)} ${ui.unitMBPerMin}`}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.dataRateHrLabel}</span>
                    <strong dir="ltr">{`${fmtThree(result.value.gbPerHour)} ${ui.unitGBPerHr}`}</strong>
                  </div>
                </div>
              </>
            )}

            {result.value.mode === 'duration' && (
              <>
                <div className="stack">
                  <span>{ui.primaryDurationLabel}</span>
                  <span className="stat" dir="ltr">
                    {result.value.formattedMaxDuration}
                  </span>
                  <span className="meta" dir="ltr">
                    {`${fmtThree(result.value.totalBitrateMbps)} ${ui.unitMbps} · ${formatDecimalSize(result.value.usableStorageBytes)} (${fmtOne(result.value.usablePercent)}%)`}
                  </span>
                </div>

                <div className="stack">
                  <div className="row">
                    <span>{ui.rawCapacityLabel}</span>
                    <strong dir="ltr">
                      {`${formatDecimalSize(result.value.rawStorageBytes)} (${formatBinarySize(result.value.rawStorageBytes)})`}
                    </strong>
                  </div>
                  <div className="row">
                    <span>{ui.capacityUsedLabel}</span>
                    <strong dir="ltr">
                      {`${formatDecimalSize(result.value.usableStorageBytes)} (${formatBinarySize(result.value.usableStorageBytes)})`}
                    </strong>
                  </div>
                  <div className="row">
                    <span>{ui.typicalUsableLabel}</span>
                    <strong dir="ltr">{result.value.formattedTypicalUsableDuration}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.totalBitrateLabel}</span>
                    <strong dir="ltr">
                      {`${fmtThree(result.value.totalBitrateMbps)} ${ui.unitMbps} (${fmtOne(result.value.totalBitrateKbps)} ${ui.unitKbps})`}
                    </strong>
                  </div>
                  <div className="row">
                    <span>{ui.dataRateMinLabel}</span>
                    <strong dir="ltr">{`${fmtTwo(result.value.mbPerMinute)} ${ui.unitMBPerMin}`}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.dataRateHrLabel}</span>
                    <strong dir="ltr">{`${fmtThree(result.value.gbPerHour)} ${ui.unitGBPerHr}`}</strong>
                  </div>
                </div>
              </>
            )}

            <h3>{ui.comparisonHeading}</h3>
            <span className="meta">{ui.comparisonNote}</span>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colPreset}</th>
                    <th>{ui.colVideoMbps}</th>
                    <th>{ui.colTotalMbps}</th>
                    <th>{ui.colGbPerHr}</th>
                    <th>{result.value.mode === 'duration' ? ui.colMaxTime : ui.colDecimalSize}</th>
                    {result.value.mode !== 'duration' && <th>{ui.colBinarySize}</th>}
                  </tr>
                </thead>
                <tbody>
                  {result.value.comparison.map((row) => (
                    <tr key={row.id}>
                      <td>{presetLabels[row.id]}</td>
                      <td dir="ltr">{`${fmtOne(row.videoBitrateMbps)} ${ui.unitMbps}`}</td>
                      <td dir="ltr">{`${fmtThree(row.totalBitrateMbps)} ${ui.unitMbps}`}</td>
                      <td dir="ltr">{`${fmtThree(row.gbPerHour)} ${ui.unitGBPerHr}`}</td>
                      {result.value.mode === 'duration' ? (
                        <td dir="ltr">{row.formattedMaxDuration}</td>
                      ) : (
                        <>
                          <td dir="ltr">{formatDecimalSize(row.totalBytes)}</td>
                          <td dir="ltr">{formatBinarySize(row.totalBytes)}</td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="actions">
              <Copy common={common} text={summaryText}>
                {ui.copySummaryLabel}
              </Copy>
              <Download
                common={common}
                text={csvText}
                name="video-codec-comparison.csv"
                type="text/csv"
              />
            </div>
          </div>
        ) : (
          <p role="alert">{getErrorMessage(result.error, ui)}</p>
        )}
      </div>
    </div>
  );
}
