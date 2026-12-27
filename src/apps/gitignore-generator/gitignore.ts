export type GitignoreGroupId = 'languages' | 'frameworks' | 'ides' | 'os';

export type GitignoreTemplate = {
  id: string;
  label: string;
  group: GitignoreGroupId;
  keywords: string[];
  patterns: string[];
};

export type GitignorePresetId =
  | 'js-ts-web'
  | 'python-data-api'
  | 'rust-cli'
  | 'fullstack-monorepo';

export type GitignorePreset = {
  id: GitignorePresetId;
  templateIds: string[];
};

export type GitignoreOptions = {
  selectedIds: readonly string[];
  customRules?: string;
  deduplicate?: boolean;
};

export type GitignoreSection = {
  id: string;
  header: string;
  lines: string[];
};

export type GitignoreResult = {
  content: string;
  sections: GitignoreSection[];
  selectedCount: number;
  includedSectionCount: number;
  ruleCount: number;
  lineCount: number;
  duplicateRemovedCount: number;
  error: 'customTooLong' | 'tooManyTemplates' | null;
};

export const MAX_CUSTOM_LENGTH = 4000;
export const MAX_SELECTED_TEMPLATES = 30;
export const DOWNLOAD_FILENAME = '.gitignore';

export const GITIGNORE_GROUPS: readonly GitignoreGroupId[] = [
  'languages',
  'frameworks',
  'ides',
  'os',
];

export const GITIGNORE_TEMPLATES: readonly GitignoreTemplate[] = [
  // Languages & Runtimes (14)
  {
    id: 'node',
    label: 'Node.js',
    group: 'languages',
    keywords: ['javascript', 'js', 'npm', 'yarn', 'pnpm', 'bun', 'nvm', 'node_modules'],
    patterns: [
      'node_modules/',
      'npm-debug.log*',
      'yarn-debug.log*',
      'yarn-error.log*',
      'pnpm-debug.log*',
      'lerna-debug.log*',
      '.npm',
      '.yarn/cache/',
      '.yarn/unplugged/',
      '.yarn/install-state.gz',
      '.pnp.*',
      'coverage/',
      '.nyc_output/',
      'dist/',
      'build/',
      '*.tgz',
      '*.log',
      '.cache/',
      '.eslintcache',
      '.stylelintcache',
      '.node_repl_history',
      'pids/',
      '*.pid',
      '*.seed',
      '*.pid.lock',
    ],
  },
  {
    id: 'typescript',
    label: 'TypeScript',
    group: 'languages',
    keywords: ['ts', 'tsc', 'tsbuildinfo', 'types', 'declarations'],
    patterns: [
      '*.tsbuildinfo',
      'dist/',
      'out/',
      'build/',
      '*.js.map',
      '*.d.ts.map',
      '.tscache/',
    ],
  },
  {
    id: 'python',
    label: 'Python',
    group: 'languages',
    keywords: ['py', 'pip', 'venv', 'poetry', 'uv', 'pytest', 'jupyter', 'conda', 'pycache'],
    patterns: [
      '__pycache__/',
      '*.py[cod]',
      '*$py.class',
      '*.so',
      '.Python',
      'build/',
      'develop-eggs/',
      'dist/',
      'downloads/',
      'eggs/',
      '.eggs/',
      'lib64/',
      'parts/',
      'sdist/',
      'wheels/',
      '*.egg-info/',
      '*.egg',
      '.installed.cfg',
      'MANIFEST',
      '.venv/',
      'venv/',
      'ENV/',
      'env/',
      '.pytest_cache/',
      '.mypy_cache/',
      '.ruff_cache/',
      '.coverage',
      '.coverage.*',
      'htmlcov/',
      '.tox/',
      '.ipynb_checkpoints/',
      '*.log',
    ],
  },
  {
    id: 'go',
    label: 'Go',
    group: 'languages',
    keywords: ['golang', 'gomod', 'go.work', 'binary', 'coverage'],
    patterns: [
      'bin/',
      '*.exe',
      '*.exe~',
      '*.dll',
      '*.so',
      '*.dylib',
      '*.test',
      '*.out',
      'coverage.txt',
      'coverage.html',
      'go.work',
      'go.work.sum',
      'vendor/',
    ],
  },
  {
    id: 'rust',
    label: 'Rust',
    group: 'languages',
    keywords: ['cargo', 'rs', 'rustc', 'target', 'crates'],
    patterns: [
      '/target/',
      'debug/',
      '**/*.rs.bk',
      '*.pdb',
      '*.profraw',
      '*.profdata',
      'Cargo.lock',
    ],
  },
  {
    id: 'java',
    label: 'Java',
    group: 'languages',
    keywords: ['jvm', 'maven', 'gradle', 'jar', 'war', 'class', 'spring'],
    patterns: [
      '*.class',
      '*.log',
      '*.ctxt',
      '.mtj.tmp/',
      '*.jar',
      '*.war',
      '*.nar',
      '*.ear',
      '*.zip',
      '*.tar.gz',
      '*.rar',
      'hs_err_pid*',
      'replay_pid*',
      'target/',
      '.gradle/',
      'build/',
      '!gradle/wrapper/gradle-wrapper.jar',
    ],
  },
  {
    id: 'kotlin',
    label: 'Kotlin',
    group: 'languages',
    keywords: ['kt', 'kts', 'jvm', 'gradle', 'android', 'multiplatform'],
    patterns: [
      '*.class',
      '*.jar',
      '*.war',
      '*.klib',
      '.gradle/',
      'build/',
      'out/',
      '.kotlin/',
      'local.properties',
      'hs_err_pid*',
      '*.log',
    ],
  },
  {
    id: 'dotnet',
    label: 'C# / .NET',
    group: 'languages',
    keywords: ['csharp', 'cs', 'aspnet', 'nuget', 'visualstudio', 'sln', 'csproj', 'bin', 'obj'],
    patterns: [
      'bin/',
      'obj/',
      '[Dd]ebug/',
      '[Rr]elease/',
      'x64/',
      'x86/',
      'bld/',
      '.vs/',
      '*.user',
      '*.userosscache',
      '*.sln.docstates',
      '*.suo',
      '*.nupkg',
      '*.snupkg',
      'project.lock.json',
      'project.fragment.lock.json',
      'artifacts/',
      'TestResults/',
      '*.trx',
      '*.coverage',
      '*.coveragexml',
      '*.log',
    ],
  },
  {
    id: 'cpp',
    label: 'C / C++',
    group: 'languages',
    keywords: ['c', 'cplusplus', 'cmake', 'make', 'gcc', 'clang', 'ninja', 'header'],
    patterns: [
      '*.o',
      '*.obj',
      '*.lo',
      '*.ko',
      '*.gch',
      '*.pch',
      '*.a',
      '*.la',
      '*.lib',
      '*.so',
      '*.so.*',
      '*.dylib',
      '*.dll',
      '*.exe',
      '*.out',
      '*.app',
      '*.pdb',
      '*.ilk',
      '*.dSYM/',
      'build/',
      'cmake-build-*/',
      'CMakeCache.txt',
      'CMakeFiles/',
      'compile_commands.json',
      '*.log',
    ],
  },
  {
    id: 'php',
    label: 'PHP',
    group: 'languages',
    keywords: ['composer', 'laravel', 'symfony', 'wordpress', 'phpunit', 'vendor'],
    patterns: [
      '/vendor/',
      'composer.phar',
      '.phpunit.result.cache',
      '.phpunit.cache/',
      '.php-cs-fixer.cache',
      'phpstan.neon.cache',
      '*.log',
      '*.cache',
      'storage/*.key',
      'public/hot',
      'public/storage',
      'bootstrap/cache/*.php',
    ],
  },
  {
    id: 'ruby',
    label: 'Ruby',
    group: 'languages',
    keywords: ['rb', 'rails', 'bundler', 'gem', 'rake', 'rspec', 'rvm'],
    patterns: [
      '*.gem',
      '*.rbc',
      '/.config',
      '/coverage/',
      '/InstalledFiles',
      '/pkg/',
      '/spec/reports/',
      '/test/tmp/',
      '/test/version_tmp/',
      '/tmp/',
      '.bundle/',
      'vendor/bundle/',
      'log/*.log',
      '*.log',
      '*.sqlite3',
      '*.sqlite3-journal',
      '.byebug_history',
      '.ruby-version',
    ],
  },
  {
    id: 'swift',
    label: 'Swift',
    group: 'languages',
    keywords: ['ios', 'macos', 'spm', 'cocoapods', 'carthage', 'swiftpm'],
    patterns: [
      '.build/',
      '.swiftpm/',
      'Packages/',
      'Package.pins',
      'Package.resolved',
      'Pods/',
      'Carthage/Build/',
      'DerivedData/',
      '*.xcodeproj/xcuserdata/',
      '*.xcworkspace/xcuserdata/',
      '*.ipa',
      '*.dSYM.zip',
      '*.dSYM',
      'fastlane/report.xml',
      'fastlane/Preview.html',
    ],
  },
  {
    id: 'dart',
    label: 'Dart / Flutter',
    group: 'languages',
    keywords: ['flutter', 'pub', 'mobile', 'android', 'ios', 'dart_tool'],
    patterns: [
      '.dart_tool/',
      '.packages',
      'build/',
      '.flutter-plugins',
      '.flutter-plugins-dependencies',
      '.fvm/flutter_sdk',
      '*.g.dart',
      '*.freezed.dart',
      'coverage/',
      'doc/api/',
      '*.log',
      'app.*.symbols',
      'app.*.map.json',
      'android/app/debug',
      'android/app/profile',
      'android/app/release',
    ],
  },
  {
    id: 'elixir',
    label: 'Elixir',
    group: 'languages',
    keywords: ['phoenix', 'mix', 'hex', 'erlang', 'beam', 'ex'],
    patterns: [
      '/_build/',
      '/cover/',
      '/deps/',
      '/doc/',
      '/.fetch',
      'erl_crash.dump',
      '*.ez',
      '*.beam',
      '/config/*.secret.exs',
      '.elixir_ls/',
      '.lexical/',
      '*.tar',
    ],
  },

  // Frameworks & Build (7)
  {
    id: 'nextjs',
    label: 'Next.js',
    group: 'frameworks',
    keywords: ['next', 'react', 'vercel', 'ssr', 'turbopack', '.next'],
    patterns: [
      '.next/',
      'out/',
      '.vercel/',
      '.turbo/',
      'next-env.d.ts',
      'build/',
      'coverage/',
      '*.tsbuildinfo',
      'node_modules/',
      '*.log',
    ],
  },
  {
    id: 'astro',
    label: 'Astro',
    group: 'frameworks',
    keywords: ['ssg', 'mdx', 'island', 'static', '.astro'],
    patterns: [
      '.astro/',
      'dist/',
      'node_modules/',
      '.vercel/',
      '.netlify/',
      '.wrangler/',
      'coverage/',
      '*.log',
    ],
  },
  {
    id: 'vite',
    label: 'Vite',
    group: 'frameworks',
    keywords: ['vue', 'react', 'svelte', 'vitest', 'rollup', 'esbuild', 'frontend'],
    patterns: [
      'dist/',
      'dist-ssr/',
      'node_modules/',
      '.vite/',
      '*.local',
      'coverage/',
      '*.log',
    ],
  },
  {
    id: 'nuxt',
    label: 'Nuxt',
    group: 'frameworks',
    keywords: ['vue', 'nitro', 'ssr', '.nuxt', '.output'],
    patterns: [
      '.nuxt/',
      '.output/',
      '.data/',
      '.nitro/',
      '.cache/',
      'dist/',
      'node_modules/',
      '*.log',
    ],
  },
  {
    id: 'django',
    label: 'Django',
    group: 'frameworks',
    keywords: ['python', 'wsgi', 'asgi', 'sqlite', 'staticfiles', 'media'],
    patterns: [
      '*.log',
      'local_settings.py',
      'db.sqlite3',
      'db.sqlite3-journal',
      '/media/',
      '/staticfiles/',
      'static_root/',
      '__pycache__/',
      '*.py[cod]',
      '.venv/',
      'celerybeat-schedule',
      'celerybeat.pid',
    ],
  },
  {
    id: 'terraform',
    label: 'Terraform',
    group: 'frameworks',
    keywords: ['tf', 'hcl', 'iac', 'opentofu', 'devops', 'cloud', 'aws', 'gcp'],
    patterns: [
      '.terraform/',
      '*.tfstate',
      '*.tfstate.*',
      'crash.log',
      'crash.*.log',
      '*.tfvars',
      '*.tfvars.json',
      'override.tf',
      'override.tf.json',
      '*_override.tf',
      '*_override.tf.json',
      '.terraformrc',
      'terraform.rc',
      '*.tfplan',
    ],
  },
  {
    id: 'docker',
    label: 'Docker',
    group: 'frameworks',
    keywords: ['container', 'compose', 'podman', 'devops', 'dockerfile'],
    patterns: [
      'docker-compose.override.yml',
      'docker-compose.override.yaml',
      'compose.override.yml',
      'compose.override.yaml',
      '.docker/',
      '*.pid',
      '*.log',
      'docker-data/',
    ],
  },

  // IDEs & Editors (5)
  {
    id: 'vscode',
    label: 'VS Code',
    group: 'ides',
    keywords: ['visual studio code', 'code', 'cursor', 'windsurf', 'editor', '.vscode'],
    patterns: [
      '.vscode/*',
      '!.vscode/settings.json',
      '!.vscode/tasks.json',
      '!.vscode/launch.json',
      '!.vscode/extensions.json',
      '*.code-workspace',
      '.history/',
      '.ionide/',
      '*.vsix',
    ],
  },
  {
    id: 'jetbrains',
    label: 'JetBrains',
    group: 'ides',
    keywords: ['intellij', 'webstorm', 'pycharm', 'goland', 'rustrover', 'rider', 'phpstorm', '.idea'],
    patterns: [
      '.idea/',
      '*.iws',
      '*.iml',
      '*.ipr',
      'out/',
      'cmake-build-*/',
      '.idea_modules/',
      'atlassian-ide-plugin.xml',
    ],
  },
  {
    id: 'vim',
    label: 'Vim / Neovim',
    group: 'ides',
    keywords: ['nvim', 'vi', 'swap', 'swp', 'editor', 'netrw'],
    patterns: [
      '[._]*.s[a-v][a-z]',
      '!*.svg',
      '[._]*.sw[a-p]',
      '[._]s[a-rt-v][a-z]',
      '[._]ss[a-gi-z]',
      '[._]sw[a-p]',
      'Session.vim',
      'Sessionx.vim',
      '.netrwhist',
      '*~',
      'tags',
      '[._]*.un~',
    ],
  },
  {
    id: 'emacs',
    label: 'Emacs',
    group: 'ides',
    keywords: ['elisp', 'org', 'doom', 'spacemacs', 'editor'],
    patterns: [
      '*~',
      '\\#*\\#',
      '/.emacs.desktop',
      '/.emacs.desktop.lock',
      '*.elc',
      'auto-save-list',
      'tramp',
      '.\\#*',
      '.org-id-locations',
      '*_archive',
      '*.projectile',
      '.dir-locals.el',
    ],
  },
  {
    id: 'xcode',
    label: 'Xcode',
    group: 'ides',
    keywords: ['apple', 'swift', 'objc', 'ios', 'macos', 'xcuserdata', 'deriveddata'],
    patterns: [
      'xcuserdata/',
      'DerivedData/',
      '*.xcscmblueprint',
      '*.xccheckout',
      '*.moved-aside',
      '*.hmap',
      '*.ipa',
      '*.dSYM.zip',
      '*.dSYM',
      '*.xcuserstate',
    ],
  },

  // OS & Secrets (4)
  {
    id: 'macos',
    label: 'macOS',
    group: 'os',
    keywords: ['osx', 'apple', 'mac', 'finder', 'ds_store'],
    patterns: [
      '.DS_Store',
      '.AppleDouble',
      '.LSOverride',
      'Icon\r',
      '._*',
      '.DocumentRevisions-V100',
      '.fseventsd',
      '.Spotlight-V100',
      '.TemporaryItems',
      '.Trashes',
      '.VolumeIcon.icns',
      '.com.apple.timemachine.donotpresent',
      '.AppleDB',
      '.AppleDesktop',
      '.apdisk',
    ],
  },
  {
    id: 'windows',
    label: 'Windows',
    group: 'os',
    keywords: ['win', 'win32', 'win11', 'thumbs', 'desktop.ini', 'ntfs'],
    patterns: [
      'Thumbs.db',
      'Thumbs.db:encryptable',
      'ehthumbs.db',
      'ehthumbs_vista.db',
      '*.stackdump',
      '[Dd]esktop.ini',
      '$RECYCLE.BIN/',
      '*.cab',
      '*.msi',
      '*.msix',
      '*.msm',
      '*.msp',
      '*.lnk',
    ],
  },
  {
    id: 'linux',
    label: 'Linux',
    group: 'os',
    keywords: ['ubuntu', 'debian', 'fedora', 'unix', 'trash', 'nfs'],
    patterns: [
      '*~',
      '.fuse_hidden*',
      '.directory',
      '.Trash-*',
      '.nfs*',
    ],
  },
  {
    id: 'env',
    label: '.env / Secrets',
    group: 'os',
    keywords: ['dotenv', 'secret', 'credentials', 'token', 'key', 'pem', 'security', 'api'],
    patterns: [
      '.env',
      '.env.*',
      '!.env.example',
      '!.env.sample',
      '!.env.template',
      '!.env.dist',
      '*.pem',
      '*.key',
      '*.p12',
      '*.pfx',
      '*.jks',
      'secrets.json',
      'credentials.json',
      '.secrets/',
    ],
  },
];

export const DEFAULT_SELECTION: readonly string[] = ['node', 'vscode', 'macos', 'env'];

export const GITIGNORE_PRESETS: readonly GitignorePreset[] = [
  {
    id: 'js-ts-web',
    templateIds: ['node', 'typescript', 'vite', 'vscode', 'macos', 'env'],
  },
  {
    id: 'python-data-api',
    templateIds: ['python', 'django', 'docker', 'vscode', 'linux', 'env'],
  },
  {
    id: 'rust-cli',
    templateIds: ['rust', 'vscode', 'macos', 'linux', 'windows'],
  },
  {
    id: 'fullstack-monorepo',
    templateIds: ['node', 'typescript', 'nextjs', 'docker', 'vscode', 'macos', 'windows', 'env'],
  },
];

const TEMPLATE_BY_ID: ReadonlyMap<string, GitignoreTemplate> = new Map(
  GITIGNORE_TEMPLATES.map((template) => [template.id, template]),
);

function normalizeForSearch(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .trim();
}

export function getTemplateById(id: string): GitignoreTemplate | undefined {
  return TEMPLATE_BY_ID.get(id);
}

export function getPresetById(id: GitignorePresetId): GitignorePreset | undefined {
  return GITIGNORE_PRESETS.find((preset) => preset.id === id);
}

export function filterTemplates(
  templates: readonly GitignoreTemplate[],
  query: string,
): GitignoreTemplate[] {
  const normalized = normalizeForSearch(query);
  if (!normalized) return [...templates];
  const terms = normalized.split(/\s+/).filter(Boolean);

  return templates.filter((template) => {
    const haystack = normalizeForSearch(
      [
        template.id,
        template.label,
        template.group,
        template.keywords.join(' '),
        template.patterns.join(' '),
      ].join(' '),
    );
    return terms.every((term) => haystack.includes(term));
  });
}

function isRuleLine(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.length > 0 && !trimmed.startsWith('#');
}

function sanitizeLine(raw: string): string {
  // Remove null bytes and dangerous control characters while preserving trailing \r only for macOS Icon\r
  const stripped = raw.replace(/\0/g, '');
  if (stripped === 'Icon\r') return stripped;
  const line = stripped.trimStart();
  const trimmed = line.trimEnd();
  // Git keeps a trailing space that is escaped with a backslash ("name\ ").
  const backslashes = trimmed.length - trimmed.replace(/\\+$/, '').length;
  return backslashes % 2 === 1 && line[trimmed.length] === ' ' ? `${trimmed} ` : trimmed;
}

function formatSectionHeader(label: string): string {
  return `# === ${label} ===`;
}

/**
 * Generates a formatted `.gitignore` file from selected stack templates and optional custom patterns.
 * Preserves template order and `# === Stack ===` headers while optionally deduplicating overlapping rules.
 */
export function generateGitignore(options: GitignoreOptions): GitignoreResult {
  const deduplicate = options.deduplicate ?? true;
  const customRaw = options.customRules ?? '';

  if (customRaw.length > MAX_CUSTOM_LENGTH) {
    return {
      content: '',
      sections: [],
      selectedCount: 0,
      includedSectionCount: 0,
      ruleCount: 0,
      lineCount: 0,
      duplicateRemovedCount: 0,
      error: 'customTooLong',
    };
  }

  // Deduplicate selected template IDs while preserving caller order and ignoring unknown IDs.
  const uniqueSelectedIds: string[] = [];
  const seenIds = new Set<string>();
  for (const id of options.selectedIds) {
    if (seenIds.has(id)) continue;
    if (!TEMPLATE_BY_ID.has(id)) continue;
    seenIds.add(id);
    uniqueSelectedIds.push(id);
  }

  if (uniqueSelectedIds.length > MAX_SELECTED_TEMPLATES) {
    return {
      content: '',
      sections: [],
      selectedCount: uniqueSelectedIds.length,
      includedSectionCount: 0,
      ruleCount: 0,
      lineCount: 0,
      duplicateRemovedCount: 0,
      error: 'tooManyTemplates',
    };
  }

  const seenRules = new Set<string>();
  const sections: GitignoreSection[] = [];
  let ruleCount = 0;
  let duplicateRemovedCount = 0;

  for (const id of uniqueSelectedIds) {
    const template = TEMPLATE_BY_ID.get(id)!;
    const keptLines: string[] = [];

    for (const rawPattern of template.patterns) {
      const line = sanitizeLine(rawPattern);
      if (!line) continue;

      if (isRuleLine(line)) {
        if (deduplicate && seenRules.has(line)) {
          duplicateRemovedCount += 1;
          continue;
        }
        seenRules.add(line);
        ruleCount += 1;
      }
      keptLines.push(line);
    }

    if (keptLines.length > 0) {
      sections.push({
        id: template.id,
        header: formatSectionHeader(template.label),
        lines: keptLines,
      });
    }
  }

  const customLinesRaw = customRaw.split(/\r?\n/);
  const customKeptLines: string[] = [];
  // The last matching pattern wins, so a repeat after a custom rule of the opposite
  // kind (ignore vs. "!" re-include) changes the result and must be kept.
  const lastCustomIndex = { ignore: -1, include: -1 };
  for (const rawLine of customLinesRaw) {
    const line = sanitizeLine(rawLine);
    if (!line) {
      // Keep one blank line between the user's own groups.
      if (customKeptLines.length > 0 && customKeptLines.at(-1) !== '') customKeptLines.push('');
      continue;
    }

    if (isRuleLine(line)) {
      const negated = line.startsWith('!');
      const overrides =
        lastCustomIndex[negated ? 'ignore' : 'include'] > customKeptLines.lastIndexOf(line);
      if (deduplicate && seenRules.has(line) && !overrides) {
        duplicateRemovedCount += 1;
        continue;
      }
      seenRules.add(line);
      ruleCount += 1;
      lastCustomIndex[negated ? 'include' : 'ignore'] = customKeptLines.length;
    }
    customKeptLines.push(line);
  }

  if (customKeptLines.at(-1) === '') customKeptLines.pop();

  // Comments are kept, so a comment-only custom section is still written.
  if (customKeptLines.length > 0) {
    sections.push({
      id: 'custom',
      header: formatSectionHeader('Custom'),
      lines: customKeptLines,
    });
  }

  if (sections.length === 0) {
    return {
      content: '',
      sections: [],
      selectedCount: uniqueSelectedIds.length,
      includedSectionCount: 0,
      ruleCount: 0,
      lineCount: 0,
      duplicateRemovedCount,
      error: null,
    };
  }

  const content = sections
    .map((section) => [section.header, ...section.lines].join('\n'))
    .join('\n\n')
    .concat('\n');

  const lineCount = content.slice(0, -1).split('\n').length;

  return {
    content,
    sections,
    selectedCount: uniqueSelectedIds.length,
    includedSectionCount: sections.length,
    ruleCount,
    lineCount,
    duplicateRemovedCount,
    error: null,
  };
}

/**
 * Checks whether a single `.gitignore` pattern list ignores a given relative file path
 * for common exact/extension/prefix rules (used for `.env` vs `.env.example` verification).
 */
export function doesEnvRuleKeepExamples(content: string): boolean {
  const lines = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'));

  let ignoresEnv = false;
  let ignoresExample = false;

  for (const line of lines) {
    if (line === '.env') ignoresEnv = true;
    if (line === '!.env') ignoresEnv = false;
    if (line === '.env.*' || line === '.env.example' || line === '.env*') ignoresExample = true;
    if (line === '!.env.example') ignoresExample = false;
  }

  return ignoresEnv && !ignoresExample;
}
