import { useId, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { csvLayoutFor, formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  AUDIO_FORMATS,
  BIT_DEPTHS,
  CHANNEL_OPTIONS,
  DEFAULT_AUDIO_STATE,
  MAX_FILE_COUNT,
  SAMPLE_RATES,
  buildDurationComparisonCsv,
  buildSizeComparisonCsv,
  estimateAudio,
  formatDuration,
  getAllowedBitrates,
  getDefaultBitrate,
  getMaxStorageValue,
  isPcmOrLossless,
  pickSizeUnit,
  pickTransferUnit,
  type AudioFormat,
  type BitDepth,
  type ChannelCount,
  type ComparisonPresetId,
  type EstimatorMode,
  type SampleRate,
  type StorageUnit,
  type ValidationErrorCode,
} from './audio';

type FormState = {
  mode: EstimatorMode;
  hours: string;
  minutes: string;
  seconds: string;
  storageValue: string;
  storageUnit: StorageUnit;
  format: AudioFormat;
  sampleRate: SampleRate;
  bitDepth: BitDepth;
  channels: ChannelCount;
  bitrateKbps: number;
  fileCount: string;
};

function makeDefaultForm(): FormState {
  return {
    mode: DEFAULT_AUDIO_STATE.mode,
    hours: String(DEFAULT_AUDIO_STATE.hours),
    minutes: String(DEFAULT_AUDIO_STATE.minutes),
    seconds: String(DEFAULT_AUDIO_STATE.seconds),
    storageValue: String(DEFAULT_AUDIO_STATE.storageValue),
    storageUnit: DEFAULT_AUDIO_STATE.storageUnit,
    format: DEFAULT_AUDIO_STATE.format,
    sampleRate: DEFAULT_AUDIO_STATE.sampleRate,
    bitDepth: DEFAULT_AUDIO_STATE.bitDepth,
    channels: DEFAULT_AUDIO_STATE.channels,
    bitrateKbps: DEFAULT_AUDIO_STATE.bitrateKbps,
    fileCount: String(DEFAULT_AUDIO_STATE.fileCount),
  };
}

function parseField(raw: string): number {
  const trimmed = raw.trim();
  return trimmed === '' ? Number.NaN : Number(trimmed);
}

function getFormatLabel(format: AudioFormat, ui: Record<string, string>): string {
  switch (format) {
    case 'wav':
      return ui.formatWav;
    case 'flac':
      return ui.formatFlac;
    case 'alac':
      return ui.formatAlac;
    case 'mp3':
      return ui.formatMp3;
    case 'aac':
      return ui.formatAac;
    case 'opus':
      return ui.formatOpus;
    case 'ogg':
      return ui.formatOgg;
  }
}

function getChannelLabel(channels: ChannelCount, ui: Record<string, string>): string {
  switch (channels) {
    case 1:
      return ui.channelMono;
    case 2:
      return ui.channelStereo;
    case 4:
      return ui.channelQuad;
    case 6:
      return ui.channelSurround51;
    case 8:
      return ui.channelSurround71;
  }
}

function getPresetLabels(ui: Record<string, string>): Record<ComparisonPresetId, string> {
  return {
    'wav-cd': ui.presetWavCd,
    'wav-48-24': ui.presetWav4824,
    'flac-cd': ui.presetFlacCd,
    'mp3-320': ui.presetMp3320,
    'mp3-128': ui.presetMp3128,
    'aac-256': ui.presetAac256,
    'opus-128': ui.presetOpus128,
    'opus-64': ui.presetOpus64,
  };
}

function getErrorMessage(code: ValidationErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'invalidDuration':
      return ui.errorInvalidDuration;
    case 'durationZero':
      return ui.errorDurationZero;
    case 'durationTooLong':
      return ui.errorDurationTooLong;
    case 'invalidStorage':
      return ui.errorInvalidStorage;
    case 'storageTooLarge':
      return ui.errorStorageTooLarge;
    case 'invalidFileCount':
      return ui.errorInvalidFileCount;
    case 'invalidSampleRate':
    case 'invalidBitDepth':
    case 'invalidChannels':
    case 'invalidBitrate':
    case 'invalidFormat':
      return ui.errorInvalidAudioSetting;
    default:
      return ui.errorGeneric;
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => makeDefaultForm());
  const errorId = useId();

  const handleFormatChange = (nextFormat: AudioFormat) => {
    setForm((prev) => {
      if (isPcmOrLossless(nextFormat)) {
        return { ...prev, format: nextFormat };
      }
      const allowed = getAllowedBitrates(nextFormat);
      const nextBitrate = allowed.includes(prev.bitrateKbps)
        ? prev.bitrateKbps
        : getDefaultBitrate(nextFormat);
      return { ...prev, format: nextFormat, bitrateKbps: nextBitrate };
    });
  };

  const reset = () => {
    setForm(makeDefaultForm());
  };

  const fileCountNum = parseField(form.fileCount);
  const estimateResult =
    form.mode === 'size'
      ? estimateAudio({
          mode: 'size',
          format: form.format,
          sampleRate: form.sampleRate,
          bitDepth: form.bitDepth,
          channels: form.channels,
          bitrateKbps: form.bitrateKbps,
          hours: parseField(form.hours),
          minutes: parseField(form.minutes),
          seconds: parseField(form.seconds),
          fileCount: fileCountNum,
        })
      : estimateAudio({
          mode: 'duration',
          format: form.format,
          sampleRate: form.sampleRate,
          bitDepth: form.bitDepth,
          channels: form.channels,
          bitrateKbps: form.bitrateKbps,
          storageValue: parseField(form.storageValue),
          storageUnit: form.storageUnit,
          fileCount: fileCountNum,
        });

  const fmtInt = (value: number) => formatNumber(lang, Math.round(value), { maximumFractionDigits: 0 });
  const fmtOne = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const fmtTwo = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtFour = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 4 });

  const formatDecimal = (bytes: number) => {
    const size = pickSizeUnit(bytes, 'decimal');
    return `${fmtTwo(size.value)} ${size.isGiga ? ui.unitGB : ui.unitMB}`;
  };

  const formatBinary = (bytes: number) => {
    const size = pickSizeUnit(bytes, 'binary');
    return `${fmtTwo(size.value)} ${size.isGiga ? ui.unitGiB : ui.unitMiB}`;
  };

  const formatTransferTime = (seconds: number) => {
    const unit = pickTransferUnit(seconds);
    if (unit === 'sec') {
      return `${fmtOne(seconds)} ${ui.unitSec}`;
    }
    if (unit === 'min') {
      return `${fmtOne(seconds / 60)} ${ui.unitMin}`;
    }
    return formatDuration(seconds);
  };

  // Point assistive technology from the rejected field to the visible error message.
  const invalidProps = (...codes: ValidationErrorCode[]) =>
    !estimateResult.ok && codes.includes(estimateResult.error)
      ? { 'aria-invalid': true, 'aria-describedby': errorId }
      : {};
  const durationCodes: ValidationErrorCode[] = ['invalidDuration', 'durationZero', 'durationTooLong'];

  const presetLabels = getPresetLabels(ui);
  const allowedBitrates = getAllowedBitrates(form.format);
  const pcmOrLossless = isPcmOrLossless(form.format);

  let summaryText = '';
  let csvText = '';

  if (estimateResult.ok) {
    const est = estimateResult.value;
    if (est.mode === 'size') {
      summaryText = [
        ui.summaryTitle,
        `${ui.formatLabel}: ${getFormatLabel(est.format, ui)}`,
        `${ui.totalDurationLabel}: ${formatDuration(est.durationSeconds)}`,
        `${ui.fileCountLabel}: ${fmtInt(est.fileCount)}`,
        `${ui.bitrateTotalLabel}: ${fmtOne(est.bitrateKbps)} ${ui.unitKbps}`,
        `${ui.decimalSizeLabel}: ${formatDecimal(est.totalBytes)}`,
        `${ui.binarySizeLabel}: ${formatBinary(est.totalBytes)}`,
        `${ui.exactBytesLabel}: ${fmtInt(est.totalBytes)}`,
      ].join('\n');

      csvText = buildSizeComparisonCsv(
        est.comparison,
        presetLabels,
        {
          format: ui.csvHeaderFormat,
          bitrateKbps: ui.csvHeaderBitrate,
          decimalMB: ui.csvHeaderDecimalMB,
          decimalGB: ui.csvHeaderDecimalGB,
          binaryMiB: ui.csvHeaderBinaryMiB,
          binaryGiB: ui.csvHeaderBinaryGiB,
          vsCdWav: ui.csvHeaderVsCd,
        },
        csvLayoutFor(lang),
      );
    } else {
      summaryText = [
        ui.summaryTitle,
        `${ui.formatLabel}: ${getFormatLabel(est.format, ui)}`,
        `${ui.storageBudgetLabel}: ${form.storageValue} ${form.storageUnit === 'GB' ? ui.unitGB : ui.unitMB}`,
        `${ui.fileCountLabel}: ${fmtInt(est.fileCount)}`,
        `${ui.bitrateTotalLabel}: ${fmtOne(est.bitrateKbps)} ${ui.unitKbps}`,
        `${ui.primaryDurationLabel}: ${est.formattedTotalDuration}`,
        `${ui.perFileLabel}: ${est.formattedPerFileDuration}`,
      ].join('\n');

      csvText = buildDurationComparisonCsv(
        est.comparison,
        presetLabels,
        {
          format: ui.csvHeaderFormat,
          bitrateKbps: ui.csvHeaderBitrate,
          totalDuration: ui.csvHeaderTotalDuration,
          perFileDuration: ui.csvHeaderPerFileDuration,
        },
        csvLayoutFor(lang),
      );
    }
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
              aria-pressed={form.mode === 'duration'}
              onClick={() => setForm((prev) => ({ ...prev, mode: 'duration' }))}
            >
              {ui.modeDuration}
            </button>
          </div>
        </div>

        {form.mode === 'size' ? (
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
                  {...invalidProps(...durationCodes)}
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
                  {...invalidProps(...durationCodes)}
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
                {...invalidProps(...durationCodes)}
                onChange={(e) => setForm((prev) => ({ ...prev, seconds: e.target.value }))}
              />
            </label>
          </div>
        ) : (
          <div className="pair">
            <label>
              {ui.storageLabel}
              <input
                type="number"
                min={0.01}
                max={getMaxStorageValue(form.storageUnit)}
                step="any"
                inputMode="decimal"
                value={form.storageValue}
                {...invalidProps('invalidStorage', 'storageTooLarge')}
                onChange={(e) => setForm((prev) => ({ ...prev, storageValue: e.target.value }))}
              />
            </label>
            <label>
              {ui.storageUnitLabel}
              <select
                value={form.storageUnit}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, storageUnit: e.target.value as StorageUnit }))
                }
              >
                <option value="MB">{ui.unitMB}</option>
                <option value="GB">{ui.unitGB}</option>
              </select>
            </label>
          </div>
        )}

        <label>
          {ui.formatLabel}
          <select
            value={form.format}
            onChange={(e) => handleFormatChange(e.target.value as AudioFormat)}
          >
            {AUDIO_FORMATS.map((fmt) => (
              <option key={fmt} value={fmt}>
                {getFormatLabel(fmt, ui)}
              </option>
            ))}
          </select>
        </label>

        {pcmOrLossless ? (
          <>
            <div className="pair">
              <label>
                {ui.sampleRateLabel}
                <select
                  value={form.sampleRate}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      sampleRate: Number(e.target.value) as SampleRate,
                    }))
                  }
                >
                  {SAMPLE_RATES.map((rate) => (
                    <option key={rate} value={rate}>
                      {`${formatNumber(lang, rate / 1000, { maximumFractionDigits: 2 })} ${ui.unitKHz}`}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                {ui.bitDepthLabel}
                <select
                  value={form.bitDepth}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      bitDepth: Number(e.target.value) as BitDepth,
                    }))
                  }
                >
                  {BIT_DEPTHS.map((depth) => (
                    <option key={depth} value={depth}>
                      {`${depth}-${ui.unitBit}`}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label>
              {ui.channelsLabel}
              <select
                value={form.channels}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    channels: Number(e.target.value) as ChannelCount,
                  }))
                }
              >
                {CHANNEL_OPTIONS.map((ch) => (
                  <option key={ch} value={ch}>
                    {getChannelLabel(ch, ui)}
                  </option>
                ))}
              </select>
            </label>
          </>
        ) : (
          <label>
            {ui.bitrateLabel}
            <select
              value={form.bitrateKbps}
              onChange={(e) => setForm((prev) => ({ ...prev, bitrateKbps: Number(e.target.value) }))}
            >
              {allowedBitrates.map((kbps) => (
                <option key={kbps} value={kbps}>
                  {`${kbps} ${ui.unitKbps}`}
                </option>
              ))}
            </select>
          </label>
        )}

        <label>
          {ui.fileCountLabel}
          <input
            type="number"
            min={1}
            max={MAX_FILE_COUNT}
            step={1}
            inputMode="numeric"
            value={form.fileCount}
            {...invalidProps('invalidFileCount')}
            onChange={(e) => setForm((prev) => ({ ...prev, fileCount: e.target.value }))}
          />
        </label>

        <div className="actions">
          <button type="button" className="btn" onClick={reset}>
            {ui.resetDefaults}
          </button>
        </div>
      </div>

      <div className="panel stack">
        <h2>{ui.resultsHeading}</h2>

        {estimateResult.ok ? (
          <div className="stack" aria-live="polite">
            {estimateResult.value.mode === 'size' ? (
              <>
                <div className="stack">
                  <span>{ui.primarySizeLabel}</span>
                  <span className="stat" dir="ltr">
                    {estimateResult.value.isLosslessEstimate
                      ? `~${formatDecimal(estimateResult.value.totalBytes)}`
                      : formatDecimal(estimateResult.value.totalBytes)}
                  </span>
                  <span className="meta" dir="ltr">
                    {`${formatBinary(estimateResult.value.totalBytes)} · ${fmtOne(estimateResult.value.bitrateKbps)} ${ui.unitKbps}`}
                    {estimateResult.value.isLosslessEstimate ? ` · ${ui.estimateShort}` : ''}
                  </span>
                </div>

                {estimateResult.value.isLosslessEstimate &&
                  estimateResult.value.minTotalBytes !== null &&
                  estimateResult.value.maxTotalBytes !== null && (
                    <div className="stack">
                      <span className="meta">{ui.losslessNote}</span>
                      <div className="row">
                        <span>{ui.losslessRangeLabel}</span>
                        <strong dir="ltr">
                          {`${formatDecimal(estimateResult.value.minTotalBytes)} – ${formatDecimal(estimateResult.value.maxTotalBytes)} (${Math.round(estimateResult.value.ratioMin * 100)}–${Math.round(estimateResult.value.ratioMax * 100)}% ${ui.ratioOfPcm})`}
                        </strong>
                      </div>
                    </div>
                  )}

                <div className="stack">
                  <div className="row">
                    <span>{ui.decimalSizeLabel}</span>
                    <strong dir="ltr">
                      {`${fmtTwo(estimateResult.value.decimalMB)} ${ui.unitMB} (${fmtFour(estimateResult.value.decimalGB)} ${ui.unitGB})`}
                    </strong>
                  </div>
                  <div className="row">
                    <span>{ui.binarySizeLabel}</span>
                    <strong dir="ltr">
                      {`${fmtTwo(estimateResult.value.binaryMiB)} ${ui.unitMiB} (${fmtFour(estimateResult.value.binaryGiB)} ${ui.unitGiB})`}
                    </strong>
                  </div>
                  {estimateResult.value.fileCount > 1 && (
                    <div className="row">
                      <span>{ui.perFileLabel}</span>
                      <strong dir="ltr">
                        {`${formatDecimal(estimateResult.value.perFileBytes)} (${formatBinary(estimateResult.value.perFileBytes)})`}
                      </strong>
                    </div>
                  )}
                  <div className="row">
                    <span>{ui.exactBytesLabel}</span>
                    <strong dir="ltr">{fmtInt(estimateResult.value.totalBytes)}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.bitrateTotalLabel}</span>
                    <strong dir="ltr">{`${fmtOne(estimateResult.value.bitrateKbps)} ${ui.unitKbps}`}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.bitsPerSecLabel}</span>
                    <strong dir="ltr">{`${fmtInt(estimateResult.value.bitsPerSecond)} ${ui.unitBps}`}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.dataRateLabel}</span>
                    <strong dir="ltr">{`${fmtInt(estimateResult.value.bytesPerSecond)} ${ui.unitBytesPerSec}`}</strong>
                  </div>
                  {estimateResult.value.isLosslessEstimate &&
                    estimateResult.value.pcmBitsPerSecond !== null && (
                      <div className="row">
                        <span>{ui.pcmSourceBitrateLabel}</span>
                        <strong dir="ltr">
                          {`${fmtOne(estimateResult.value.pcmBitsPerSecond / 1000)} ${ui.unitKbps}`}
                        </strong>
                      </div>
                    )}
                  <div className="row">
                    <span>{ui.tracksPerGbLabel}</span>
                    <strong dir="ltr">{fmtOne(estimateResult.value.tracksPerGB)}</strong>
                  </div>
                </div>

                <h3>{ui.downloadHeading}</h3>
                <div className="stack">
                  {estimateResult.value.downloadSeconds.map((item) => (
                    <div className="row" key={item.speedMbps}>
                      <span dir="ltr">{`${item.speedMbps} ${ui.unitMbps}`}</span>
                      <strong dir="ltr">{formatTransferTime(item.seconds)}</strong>
                    </div>
                  ))}
                </div>

                <h3>{ui.comparisonHeading}</h3>
                <span className="meta">{ui.comparisonSizeNote}</span>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colFormat}</th>
                        <th>{ui.colBitrate}</th>
                        <th>{ui.colDecimalSize}</th>
                        <th>{ui.colBinarySize}</th>
                        <th>{ui.colVsCd}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {estimateResult.value.comparison.map((row) => (
                        <tr key={row.id}>
                          <td>{presetLabels[row.id]}</td>
                          <td dir="ltr">{`${fmtOne(row.bitrateKbps)} ${ui.unitKbps}`}</td>
                          <td dir="ltr">{formatDecimal(row.totalBytes)}</td>
                          <td dir="ltr">{formatBinary(row.totalBytes)}</td>
                          <td dir="ltr">{`${fmtOne(row.ratioVsCdWav * 100)}%`}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <>
                <div className="stack">
                  <span>{ui.primaryDurationLabel}</span>
                  <span className="stat" dir="ltr">
                    {estimateResult.value.isLosslessEstimate
                      ? `~${estimateResult.value.formattedTotalDuration}`
                      : estimateResult.value.formattedTotalDuration}
                  </span>
                  <span className="meta" dir="ltr">
                    {`${fmtOne(estimateResult.value.bitrateKbps)} ${ui.unitKbps}`}
                    {estimateResult.value.isLosslessEstimate ? ` · ${ui.estimateShort}` : ''}
                  </span>
                </div>

                {estimateResult.value.isLosslessEstimate &&
                  estimateResult.value.formattedMinTotalDuration !== null &&
                  estimateResult.value.formattedMaxTotalDuration !== null && (
                    <div className="stack">
                      <span className="meta">{ui.losslessNote}</span>
                      <div className="row">
                        <span>{ui.losslessRangeLabel}</span>
                        <strong dir="ltr">
                          {`${estimateResult.value.formattedMinTotalDuration} – ${estimateResult.value.formattedMaxTotalDuration}`}
                        </strong>
                      </div>
                    </div>
                  )}

                <div className="stack">
                  <div className="row">
                    <span>{ui.perFileLabel}</span>
                    <strong dir="ltr">{estimateResult.value.formattedPerFileDuration}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.perFileBudgetLabel}</span>
                    <strong dir="ltr">
                      {`${formatDecimal(estimateResult.value.perFileBudgetBytes)} (${formatBinary(estimateResult.value.perFileBudgetBytes)})`}
                    </strong>
                  </div>
                  <div className="row">
                    <span>{ui.bitrateTotalLabel}</span>
                    <strong dir="ltr">{`${fmtOne(estimateResult.value.bitrateKbps)} ${ui.unitKbps}`}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.bitsPerSecLabel}</span>
                    <strong dir="ltr">{`${fmtInt(estimateResult.value.bitsPerSecond)} ${ui.unitBps}`}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.dataRateLabel}</span>
                    <strong dir="ltr">{`${fmtInt(estimateResult.value.bytesPerSecond)} ${ui.unitBytesPerSec}`}</strong>
                  </div>
                </div>

                <h3>{ui.comparisonHeading}</h3>
                <span className="meta">{ui.comparisonDurationNote}</span>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colFormat}</th>
                        <th>{ui.colBitrate}</th>
                        <th>{ui.colTotalDuration}</th>
                        <th>{ui.colPerFileDuration}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {estimateResult.value.comparison.map((row) => (
                        <tr key={row.id}>
                          <td>{presetLabels[row.id]}</td>
                          <td dir="ltr">{`${fmtOne(row.bitrateKbps)} ${ui.unitKbps}`}</td>
                          <td dir="ltr">{row.formattedTotalDuration}</td>
                          <td dir="ltr">{row.formattedPerFileDuration}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            <div className="actions">
              <Copy common={common} text={summaryText}>
                {ui.copySummaryLabel}
              </Copy>
              <Download common={common} text={csvText} name="audio-comparison.csv" type="text/csv" />
            </div>
          </div>
        ) : (
          <p id={errorId} role="alert">
            {getErrorMessage(estimateResult.error, ui)}
          </p>
        )}
      </div>
    </div>
  );
}
