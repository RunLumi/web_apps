import { getLocale, type LocaleDefaults, type LocaleId } from './locales.ts';

export function localeDefaults(lang: LocaleId): LocaleDefaults {
  return getLocale(lang).defaults;
}

/** Field delimiter and decimal separator for CSV downloads. */
export type CsvLayout = {
  delimiter: ',' | ';';
  decimal: '.' | ',';
};

/**
 * CSV layout that spreadsheets in the locale expect. Locales whose CSV delimiter is ';' (Excel in
 * those regions) also use decimal commas, so numbers stay numeric when the file opens.
 */
export function csvLayoutFor(lang: LocaleId): CsvLayout {
  const delimiter = localeDefaults(lang).csvDelimiter;
  return { delimiter, decimal: delimiter === ';' ? ',' : '.' };
}

export function formatNumber(lang: LocaleId, value: number, options?: Intl.NumberFormatOptions): string {
  try {
    return new Intl.NumberFormat(getLocale(lang).code, options).format(value);
  } catch {
    return new Intl.NumberFormat('en', options).format(value);
  }
}

export function formatBytes(lang: LocaleId, bytes: number): string {
  if (bytes >= 1_000_000) {
    return (
      formatNumber(lang, bytes / 1_000_000, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }) + ' MB'
    );
  }
  return (
    formatNumber(lang, bytes / 1_000, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }) + ' kB'
  );
}

export function formatPercent(lang: LocaleId, fraction: number): string {
  try {
    return new Intl.NumberFormat(getLocale(lang).code, {
      style: 'percent',
      maximumFractionDigits: 0,
    }).format(fraction);
  } catch {
    return Math.round(fraction * 100) + '%';
  }
}
