import { execSync } from 'node:child_process';
import { getLocale, type LocaleId } from './i18n/locales.ts';

function readCommitSha(): string {
  try {
    return execSync('git rev-parse --short HEAD', {
      stdio: ['ignore', 'pipe', 'ignore'],
      encoding: 'utf8',
    }).trim();
  } catch {
    return '';
  }
}

const builtDate = new Date();

export const buildInfo = {
  builtAtIso: builtDate.toISOString(),
  year: builtDate.getUTCFullYear(),
  commitSha: readCommitSha(),
} as const;

export function formatBuildTime(lang: LocaleId, iso = buildInfo.builtAtIso): string {
  const date = new Date(iso);
  try {
    return (
      new Intl.DateTimeFormat(getLocale(lang).code, {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        timeZone: 'UTC',
      }).format(date) + ' UTC'
    );
  } catch {
    return iso.slice(0, 16).replace('T', ' ') + ' UTC';
  }
}
