export type BumpType = 'major' | 'minor' | 'patch' | 'none';
export type PrereleaseChannel = '' | 'alpha' | 'beta' | 'rc';

export type SemVer = {
  raw: string;
  hasVPrefix: boolean;
  major: number;
  minor: number;
  patch: number;
  prerelease: string[];
  build: string[];
};

export type ParseSemVerErrorCode = 'empty' | 'too-long' | 'invalid-format';

export type ParseSemVerResult =
  | { ok: true; value: SemVer }
  | { ok: false; error: ParseSemVerErrorCode };

export type ParsedCommit = {
  lineNumber: number;
  rawHeader: string;
  recognized: boolean;
  type: string;
  scope: string;
  bang: boolean;
  breakingFooter: boolean;
  breakingNotes: string[];
  breaking: boolean;
  summary: string;
  bump: BumpType;
};

export type ChangelogSectionKey = 'breaking' | 'features' | 'fixes' | 'performance' | 'other';

export type ChangelogSection = {
  key: ChangelogSectionKey;
  items: ParsedCommit[];
};

export type CalculateOptions = {
  initialDevMode?: boolean;
  prerelease?: PrereleaseChannel;
  includeVPrefix?: boolean;
  perfAsPatch?: boolean;
};

export type CalculateErrorCode =
  | 'empty-version'
  | 'version-too-long'
  | 'invalid-version'
  | 'commits-too-long'
  | 'too-many-lines';

export type CalculateResult =
  | {
      ok: true;
      current: SemVer;
      currentFormatted: string;
      next: SemVer;
      nextFormatted: string;
      rawBump: BumpType;
      effectiveBump: BumpType;
      initialDevApplied: boolean;
      commits: ParsedCommit[];
      recognizedCount: number;
      unrecognizedCount: number;
      breakingCount: number;
      sections: ChangelogSection[];
      changelog: string;
      gitTagCommand: string;
    }
  | { ok: false; error: CalculateErrorCode };

/** Which input an error belongs to, so the form can mark it as invalid. */
export function invalidField(error: CalculateErrorCode): 'version' | 'commits' {
  return error === 'commits-too-long' || error === 'too-many-lines' ? 'commits' : 'version';
}

export type PresetId = 'patch' | 'minor' | 'major' | 'pre1';

export type Preset = {
  version: string;
  commits: string;
  initialDevMode: boolean;
  prerelease: PrereleaseChannel;
  includeVPrefix: boolean;
};

export const MAX_VERSION_LENGTH = 128;
export const MAX_COMMITS_LENGTH = 200_000;
export const MAX_COMMIT_LINES = 2000;

export const DEFAULT_VERSION = '1.4.2';
export const DEFAULT_COMMITS = [
  'feat(auth): add OAuth2 login',
  'fix(api): handle empty query string',
  'docs: update README',
].join('\n');

export const PRESETS: Record<PresetId, Preset> = {
  patch: {
    version: '1.4.2',
    commits: [
      'fix(ui): align copy button baseline',
      'perf(parser): avoid redundant regex compilation',
      'chore(deps): update dev tooling',
    ].join('\n'),
    initialDevMode: true,
    prerelease: '',
    includeVPrefix: false,
  },
  minor: {
    version: DEFAULT_VERSION,
    commits: DEFAULT_COMMITS,
    initialDevMode: true,
    prerelease: '',
    includeVPrefix: false,
  },
  major: {
    version: '1.4.2',
    commits: [
      'feat(api)!: drop legacy v1 auth endpoints',
      '',
      'BREAKING CHANGE: Clients must send Bearer tokens in the Authorization header.',
      'fix(cli): exit non-zero on invalid flag',
      'docs: add v2 migration guide',
    ].join('\n'),
    initialDevMode: true,
    prerelease: '',
    includeVPrefix: false,
  },
  pre1: {
    version: '0.3.1',
    commits: [
      'feat(sdk)!: rename client constructor option',
      '',
      'BREAKING CHANGE: apiToken is now named token.',
      'feat(sdk): add request retry helper',
      'fix(sdk): trim trailing slash from baseUrl',
    ].join('\n'),
    initialDevMode: true,
    prerelease: '',
    includeVPrefix: false,
  },
};

const SEMVER_PATTERN =
  /^(?<v>[vV])?(?<major>0|[1-9]\d*)\.(?<minor>0|[1-9]\d*)\.(?<patch>0|[1-9]\d*)(?:-(?<prerelease>(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+(?<build>[0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

const COMMIT_HEADER_PATTERN =
  /^(?<type>[a-zA-Z][a-zA-Z0-9-]*)(?:\((?<scope>[^()\r\n]+)\))?(?<bang>!)?: (?<summary>\S.*)$/;

const BREAKING_FOOTER_PATTERN = /^BREAKING[ -]CHANGE:\s*(?<note>.*)$/;

const BUMP_RANK: Record<BumpType, number> = {
  none: 0,
  patch: 1,
  minor: 2,
  major: 3,
};

const KNOWN_COMMIT_TYPES = new Set([
  'feat',
  'fix',
  'perf',
  'docs',
  'style',
  'refactor',
  'test',
  'build',
  'ci',
  'chore',
  'revert',
]);

const SECTION_HEADINGS: Record<ChangelogSectionKey, string> = {
  breaking: 'Breaking Changes',
  features: 'Features',
  fixes: 'Bug Fixes',
  performance: 'Performance',
  other: 'Other Changes',
};

export function parseSemVer(input: string): ParseSemVerResult {
  const raw = input.trim();
  if (!raw) return { ok: false, error: 'empty' };
  if (raw.length > MAX_VERSION_LENGTH) return { ok: false, error: 'too-long' };

  const match = SEMVER_PATTERN.exec(raw);
  if (!match || !match.groups) return { ok: false, error: 'invalid-format' };

  const major = Number(match.groups.major);
  const minor = Number(match.groups.minor);
  const patch = Number(match.groups.patch);

  if (!Number.isSafeInteger(major) || !Number.isSafeInteger(minor) || !Number.isSafeInteger(patch)) {
    return { ok: false, error: 'invalid-format' };
  }

  return {
    ok: true,
    value: {
      raw,
      hasVPrefix: Boolean(match.groups.v),
      major,
      minor,
      patch,
      prerelease: match.groups.prerelease ? match.groups.prerelease.split('.') : [],
      build: match.groups.build ? match.groups.build.split('.') : [],
    },
  };
}

export function formatSemVer(version: SemVer, includeVPrefix = version.hasVPrefix): string {
  const prefix = includeVPrefix ? 'v' : '';
  const core = `${version.major}.${version.minor}.${version.patch}`;
  const pre = version.prerelease.length > 0 ? `-${version.prerelease.join('.')}` : '';
  const build = version.build.length > 0 ? `+${version.build.join('.')}` : '';
  return `${prefix}${core}${pre}${build}`;
}

export function classifyCommitBump(
  type: string,
  breaking: boolean,
  perfAsPatch = true,
): BumpType {
  if (breaking) return 'major';
  const normalized = type.toLowerCase();
  if (normalized === 'feat') return 'minor';
  if (normalized === 'fix') return 'patch';
  if (normalized === 'perf') return perfAsPatch ? 'patch' : 'none';
  return 'none';
}

export function parseCommits(input: string, perfAsPatch = true): ParsedCommit[] {
  const normalized = input.replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n');
  const commits: ParsedCommit[] = [];

  let activeCommit: ParsedCommit | null = null;
  let afterBlankLine = false;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    const lineNumber = i + 1;

    if (!line) {
      afterBlankLine = true;
      continue;
    }

    const breakingMatch = BREAKING_FOOTER_PATTERN.exec(line);
    if (breakingMatch && breakingMatch.groups) {
      if (activeCommit) {
        const note = breakingMatch.groups.note.trim();
        activeCommit.breakingFooter = true;
        activeCommit.breaking = true;
        if (note) activeCommit.breakingNotes.push(note);
        activeCommit.bump = classifyCommitBump(activeCommit.type, true, perfAsPatch);
        continue;
      }
      commits.push({
        lineNumber,
        rawHeader: line,
        recognized: false,
        type: '',
        scope: '',
        bang: false,
        breakingFooter: false,
        breakingNotes: [],
        breaking: false,
        summary: line,
        bump: 'none',
      });
      activeCommit = null;
      afterBlankLine = false;
      continue;
    }

    const headerMatch = COMMIT_HEADER_PATTERN.exec(line);
    if (headerMatch && headerMatch.groups) {
      const type = headerMatch.groups.type.toLowerCase();
      if (afterBlankLine && activeCommit && !KNOWN_COMMIT_TYPES.has(type)) {
        // Git trailer / footer line inside the active commit block (e.g. Reviewed-by: Alice).
        continue;
      }
      const scope = (headerMatch.groups.scope ?? '').trim();
      const bang = Boolean(headerMatch.groups.bang);
      const summary = headerMatch.groups.summary.trim();
      const commit: ParsedCommit = {
        lineNumber,
        rawHeader: line,
        recognized: true,
        type,
        scope,
        bang,
        breakingFooter: false,
        breakingNotes: [],
        breaking: bang,
        summary,
        bump: classifyCommitBump(type, bang, perfAsPatch),
      };
      commits.push(commit);
      activeCommit = commit;
      afterBlankLine = false;
      continue;
    }

    if (afterBlankLine && activeCommit) {
      // Continuation line inside body/footer block after a blank line.
      continue;
    }

    commits.push({
      lineNumber,
      rawHeader: line,
      recognized: false,
      type: '',
      scope: '',
      bang: false,
      breakingFooter: false,
      breakingNotes: [],
      breaking: false,
      summary: line,
      bump: 'none',
    });
    activeCommit = null;
    afterBlankLine = false;
  }

  return commits;
}

export function maxBump(commits: readonly ParsedCommit[]): BumpType {
  let highest: BumpType = 'none';
  for (const commit of commits) {
    if (BUMP_RANK[commit.bump] > BUMP_RANK[highest]) {
      highest = commit.bump;
    }
  }
  return highest;
}

export function applyInitialDevRule(
  rawBump: BumpType,
  current: SemVer,
  initialDevMode: boolean,
): { effectiveBump: BumpType; applied: boolean } {
  if (!initialDevMode || current.major !== 0) {
    return { effectiveBump: rawBump, applied: false };
  }
  if (rawBump === 'major') return { effectiveBump: 'minor', applied: true };
  if (rawBump === 'minor') return { effectiveBump: 'patch', applied: true };
  return { effectiveBump: rawBump, applied: false };
}

function isBumpAlreadyInPrerelease(current: SemVer, bump: BumpType): boolean {
  if (bump === 'none' || bump === 'patch') return true;
  if (bump === 'minor') return current.patch === 0;
  return current.minor === 0 && current.patch === 0;
}

function bumpCoreVersion(current: SemVer, bump: BumpType): { major: number; minor: number; patch: number } {
  if (bump === 'major') {
    return { major: current.major + 1, minor: 0, patch: 0 };
  }
  if (bump === 'minor') {
    return { major: current.major, minor: current.minor + 1, patch: 0 };
  }
  if (bump === 'patch') {
    return { major: current.major, minor: current.minor, patch: current.patch + 1 };
  }
  return { major: current.major, minor: current.minor, patch: current.patch };
}

export function computeNextVersion(
  current: SemVer,
  effectiveBump: BumpType,
  prereleaseChannel: PrereleaseChannel = '',
): SemVer {
  // Nothing to release: keep the version as is, build metadata included. A prerelease with a
  // channel selected is the exception, since its counter still advances below.
  if (effectiveBump === 'none' && (!prereleaseChannel || current.prerelease.length === 0)) {
    return { ...current, prerelease: [...current.prerelease], build: [...current.build] };
  }

  if (!prereleaseChannel) {
    // A prerelease that already covers the bump is finalized: 1.5.0-beta.1 -> 1.5.0.
    const finalize = current.prerelease.length > 0 && isBumpAlreadyInPrerelease(current, effectiveBump);
    const core = finalize ? {} : bumpCoreVersion(current, effectiveBump);
    return {
      ...current,
      ...core,
      prerelease: [],
      build: [],
    };
  }

  // Prerelease channel selected (alpha | beta | rc).
  if (current.prerelease.length > 0) {
    if (isBumpAlreadyInPrerelease(current, effectiveBump)) {
      if (current.prerelease[0] === prereleaseChannel) {
        const last = current.prerelease[1];
        const parsed = last !== undefined && /^\d+$/.test(last) ? Number(last) : -1;
        const nextNum = Number.isSafeInteger(parsed) && parsed >= 0 ? parsed + 1 : 0;
        return {
          ...current,
          prerelease: [prereleaseChannel, String(nextNum)],
          build: [],
        };
      }
      return {
        ...current,
        prerelease: [prereleaseChannel, '0'],
        build: [],
      };
    }
    const core = bumpCoreVersion(current, effectiveBump);
    return {
      ...current,
      ...core,
      prerelease: [prereleaseChannel, '0'],
      build: [],
    };
  }

  const core = bumpCoreVersion(current, effectiveBump);
  return {
    ...current,
    ...core,
    prerelease: [prereleaseChannel, '0'],
    build: [],
  };
}

export function groupChangelogSections(commits: readonly ParsedCommit[]): ChangelogSection[] {
  const buckets: Record<ChangelogSectionKey, ParsedCommit[]> = {
    breaking: [],
    features: [],
    fixes: [],
    performance: [],
    other: [],
  };

  for (const commit of commits) {
    if (!commit.recognized) continue;
    if (commit.breaking) {
      buckets.breaking.push(commit);
    } else if (commit.type === 'feat') {
      buckets.features.push(commit);
    } else if (commit.type === 'fix') {
      buckets.fixes.push(commit);
    } else if (commit.type === 'perf') {
      buckets.performance.push(commit);
    } else {
      buckets.other.push(commit);
    }
  }

  const order: ChangelogSectionKey[] = ['breaking', 'features', 'fixes', 'performance', 'other'];
  return order
    .filter((key) => buckets[key].length > 0)
    .map((key) => ({ key, items: buckets[key] }));
}

export function formatChangelog(
  nextFormatted: string,
  sections: readonly ChangelogSection[],
): string {
  if (sections.length === 0) return '';
  const lines: string[] = [`## ${nextFormatted}`];

  for (const section of sections) {
    lines.push('', `### ${SECTION_HEADINGS[section.key]}`);
    for (const item of section.items) {
      if (section.key === 'other') {
        const label = item.scope ? `${item.type}(${item.scope})` : item.type;
        lines.push(`- **${label}**: ${item.summary}`);
      } else {
        const scopePrefix = item.scope ? `**${item.scope}**: ` : '';
        const noteSuffix =
          section.key === 'breaking' && item.breakingNotes.length > 0
            ? ` (${item.breakingNotes.join('; ')})`
            : '';
        lines.push(`- ${scopePrefix}${item.summary}${noteSuffix}`);
      }
    }
  }

  return lines.join('\n');
}

export function calculateSemVerBump(
  versionInput: string,
  commitsInput: string,
  options: CalculateOptions = {},
): CalculateResult {
  const parsedVersion = parseSemVer(versionInput);
  if (!parsedVersion.ok) {
    if (parsedVersion.error === 'empty') return { ok: false, error: 'empty-version' };
    if (parsedVersion.error === 'too-long') return { ok: false, error: 'version-too-long' };
    return { ok: false, error: 'invalid-version' };
  }

  if (commitsInput.length > MAX_COMMITS_LENGTH) {
    return { ok: false, error: 'commits-too-long' };
  }

  // A final line break ends the last line, it does not start another one.
  const lineCount = commitsInput.replace(/(?:\r\n?|\n)$/, '').split(/\r\n?|\n/).length;
  if (lineCount > MAX_COMMIT_LINES) {
    return { ok: false, error: 'too-many-lines' };
  }

  const current = parsedVersion.value;
  const initialDevMode = options.initialDevMode ?? false;
  const prerelease = options.prerelease ?? '';
  const includeVPrefix = options.includeVPrefix ?? current.hasVPrefix;
  const perfAsPatch = options.perfAsPatch ?? true;

  const commits = parseCommits(commitsInput, perfAsPatch);
  const rawBump = maxBump(commits);
  const { effectiveBump, applied: initialDevApplied } = applyInitialDevRule(
    rawBump,
    current,
    initialDevMode,
  );
  const next = computeNextVersion(current, effectiveBump, prerelease);
  const currentFormatted = formatSemVer(current, includeVPrefix);
  const nextFormatted = formatSemVer(next, includeVPrefix);

  const recognizedCount = commits.filter((c) => c.recognized).length;
  const unrecognizedCount = commits.length - recognizedCount;
  const breakingCount = commits.filter((c) => c.breaking).length;

  const sections = groupChangelogSections(commits);
  const hasVersionChange = nextFormatted !== currentFormatted;
  const changelog = hasVersionChange ? formatChangelog(nextFormatted, sections) : '';
  const gitTagCommand = hasVersionChange
    ? `git tag -a ${nextFormatted} -m "Release ${nextFormatted}"`
    : '';

  return {
    ok: true,
    current,
    currentFormatted,
    next,
    nextFormatted,
    rawBump,
    effectiveBump,
    initialDevApplied,
    commits,
    recognizedCount,
    unrecognizedCount,
    breakingCount,
    sections,
    changelog,
    gitTagCommand,
  };
}
