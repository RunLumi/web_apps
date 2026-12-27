import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';
import {
  DEFAULT_SELECTION,
  DOWNLOAD_FILENAME,
  GITIGNORE_GROUPS,
  GITIGNORE_PRESETS,
  GITIGNORE_TEMPLATES,
  MAX_CUSTOM_LENGTH,
  doesEnvRuleKeepExamples,
  filterTemplates,
  generateGitignore,
  getPresetById,
  getTemplateById,
} from '../src/apps/gitignore-generator/gitignore.ts';

describe('gitignore-generator templates & metadata', () => {
  it('provides at least 28 unique, valid templates across all 4 groups', () => {
    assert.ok(GITIGNORE_TEMPLATES.length >= 28, `expected >= 28 templates, got ${GITIGNORE_TEMPLATES.length}`);
    assert.equal(DOWNLOAD_FILENAME, '.gitignore');

    const ids = new Set<string>();
    const groupCounts = new Map<string, number>();

    for (const template of GITIGNORE_TEMPLATES) {
      assert.ok(template.id.length > 0, 'template id must be non-empty');
      assert.ok(template.label.length > 0, 'template label must be non-empty');
      assert.ok(!ids.has(template.id), `duplicate template id: ${template.id}`);
      ids.add(template.id);
      assert.ok(GITIGNORE_GROUPS.includes(template.group), `invalid group: ${template.group}`);
      assert.ok(template.patterns.length > 0, `template ${template.id} must have patterns`);
      assert.ok(template.keywords.length > 0, `template ${template.id} must have keywords`);
      groupCounts.set(template.group, (groupCounts.get(template.group) ?? 0) + 1);
    }

    for (const group of GITIGNORE_GROUPS) {
      assert.ok((groupCounts.get(group) ?? 0) > 0, `group ${group} must have templates`);
    }
  });

  it('includes all required templates and default selection', () => {
    const expectedIds = [
      'node',
      'typescript',
      'python',
      'go',
      'rust',
      'java',
      'kotlin',
      'dotnet',
      'cpp',
      'php',
      'ruby',
      'swift',
      'dart',
      'elixir',
      'nextjs',
      'astro',
      'vite',
      'nuxt',
      'django',
      'terraform',
      'docker',
      'vscode',
      'jetbrains',
      'vim',
      'emacs',
      'xcode',
      'macos',
      'windows',
      'linux',
      'env',
    ];
    for (const id of expectedIds) {
      assert.ok(getTemplateById(id), `missing required template: ${id}`);
    }
    assert.deepEqual(DEFAULT_SELECTION, ['node', 'vscode', 'macos', 'env']);
  });

  it('validates all combo presets point to existing templates', () => {
    assert.equal(GITIGNORE_PRESETS.length, 4);
    for (const preset of GITIGNORE_PRESETS) {
      assert.ok(preset.templateIds.length > 0);
      for (const id of preset.templateIds) {
        assert.ok(getTemplateById(id), `preset ${preset.id} references unknown template ${id}`);
      }
    }
    assert.ok(getPresetById('js-ts-web'));
    assert.ok(getPresetById('python-data-api'));
    assert.ok(getPresetById('rust-cli'));
    assert.ok(getPresetById('fullstack-monorepo'));
  });
});

describe('gitignore-generator generation & worked example', () => {
  it('generates default selection cleanly with headers and .env safety', () => {
    const result = generateGitignore({ selectedIds: DEFAULT_SELECTION });
    assert.equal(result.error, null);
    assert.equal(result.selectedCount, 4);
    assert.equal(result.includedSectionCount, 4);
    assert.equal(result.ruleCount, 63);
    assert.equal(result.duplicateRemovedCount, 0);
    assert.equal(result.lineCount, 70);
    assert.ok(result.content.includes('# === Node.js ==='));
    assert.ok(result.content.includes('# === VS Code ==='));
    assert.ok(result.content.includes('# === macOS ==='));
    assert.ok(result.content.includes('# === .env / Secrets ==='));
    assert.ok(result.content.endsWith('\n'));
    assert.equal(doesEnvRuleKeepExamples(result.content), true);
  });

  it('matches the worked Full-Stack Monorepo example with exact counts', () => {
    const preset = getPresetById('fullstack-monorepo')!;
    const dedup = generateGitignore({ selectedIds: preset.templateIds, deduplicate: true });
    const raw = generateGitignore({ selectedIds: preset.templateIds, deduplicate: false });

    assert.equal(dedup.error, null);
    assert.equal(dedup.selectedCount, 8);
    assert.equal(dedup.ruleCount, 91);
    assert.equal(dedup.duplicateRemovedCount, 10);
    assert.equal(dedup.lineCount, 106);

    assert.equal(raw.error, null);
    assert.equal(raw.selectedCount, 8);
    assert.equal(raw.ruleCount, 101);
    assert.equal(raw.duplicateRemovedCount, 0);
    assert.equal(raw.lineCount, 116);

    assert.equal(raw.ruleCount - dedup.ruleCount, dedup.duplicateRemovedCount);
    assert.equal(doesEnvRuleKeepExamples(dedup.content), true);
  });

  it('deduplicates overlapping rules while keeping section headers and first occurrence', () => {
    const result = generateGitignore({
      selectedIds: ['node', 'typescript', 'vite'],
      deduplicate: true,
    });
    assert.equal(result.error, null);
    assert.ok(result.duplicateRemovedCount > 0);
    assert.ok(result.content.includes('# === Node.js ==='));
    assert.ok(result.content.includes('# === TypeScript ==='));
    assert.ok(result.content.includes('# === Vite ==='));

    const ruleLines = result.content
      .split('\n')
      .filter((line) => line.trim() !== '' && !line.trim().startsWith('#'));
    const uniqueRules = new Set(ruleLines);
    assert.equal(ruleLines.length, uniqueRules.size);
    assert.equal(ruleLines.length, result.ruleCount);
  });

  it('never allows .env template to ignore .env.example', () => {
    const envOnly = generateGitignore({ selectedIds: ['env'] });
    assert.equal(envOnly.error, null);
    assert.ok(envOnly.content.includes('.env'));
    assert.ok(envOnly.content.includes('.env.*'));
    assert.ok(envOnly.content.includes('!.env.example'));
    assert.ok(envOnly.content.includes('!.env.sample'));
    assert.ok(envOnly.content.includes('!.env.template'));
    assert.equal(doesEnvRuleKeepExamples(envOnly.content), true);
  });

  it('appends custom rules safely and deduplicates them against selected templates', () => {
    const result = generateGitignore({
      selectedIds: ['node'],
      customRules: '# Team ignores\nnode_modules/\n*.local.json\n/tmp/uploads/\n',
      deduplicate: true,
    });
    assert.equal(result.error, null);
    assert.ok(result.content.includes('# === Custom ==='));
    assert.ok(result.content.includes('# Team ignores'));
    assert.ok(result.content.includes('*.local.json'));
    assert.ok(result.content.includes('/tmp/uploads/'));
    assert.equal(result.duplicateRemovedCount, 1);

    const nodeModulesMatches = result.content
      .split('\n')
      .filter((line) => line === 'node_modules/').length;
    assert.equal(nodeModulesMatches, 1);
  });

  it('strips null bytes from custom rules safely', () => {
    const result = generateGitignore({
      selectedIds: [],
      customRules: 'secret\0.txt\n',
    });
    assert.equal(result.error, null);
    assert.ok(!result.content.includes('\0'));
    assert.ok(result.content.includes('secret.txt'));
  });

  it('handles empty selection and whitespace-only custom rules cleanly', () => {
    const result = generateGitignore({
      selectedIds: [],
      customRules: '   \n\t\n  ',
    });
    assert.equal(result.error, null);
    assert.equal(result.content, '');
    assert.equal(result.selectedCount, 0);
    assert.equal(result.includedSectionCount, 0);
    assert.equal(result.ruleCount, 0);
    assert.equal(result.lineCount, 0);
    assert.equal(result.duplicateRemovedCount, 0);
  });

  it('ignores unknown template IDs and duplicate IDs in selection', () => {
    const result = generateGitignore({
      selectedIds: ['node', 'non-existent-stack', 'node'],
    });
    assert.equal(result.error, null);
    assert.equal(result.selectedCount, 1);
    assert.equal(result.includedSectionCount, 1);
  });

  it('returns customTooLong error when custom rules exceed MAX_CUSTOM_LENGTH', () => {
    const result = generateGitignore({
      selectedIds: ['node'],
      customRules: 'a'.repeat(MAX_CUSTOM_LENGTH + 1),
    });
    assert.equal(result.error, 'customTooLong');
    assert.equal(result.content, '');
  });
});

describe('gitignore-generator search filtering', () => {
  it('returns all templates when query is empty or whitespace', () => {
    assert.equal(filterTemplates(GITIGNORE_TEMPLATES, '').length, GITIGNORE_TEMPLATES.length);
    assert.equal(filterTemplates(GITIGNORE_TEMPLATES, '   ').length, GITIGNORE_TEMPLATES.length);
  });

  it('filters by label, alias keyword, group, and pattern content', () => {
    const byAlias = filterTemplates(GITIGNORE_TEMPLATES, 'golang');
    assert.ok(byAlias.some((t) => t.id === 'go'));

    const byPattern = filterTemplates(GITIGNORE_TEMPLATES, 'pycache');
    assert.ok(byPattern.some((t) => t.id === 'python'));

    const byEnv = filterTemplates(GITIGNORE_TEMPLATES, 'dotenv');
    assert.ok(byEnv.some((t) => t.id === 'env'));

    const byCase = filterTemplates(GITIGNORE_TEMPLATES, 'VS CODE');
    assert.ok(byCase.some((t) => t.id === 'vscode'));

    const noMatch = filterTemplates(GITIGNORE_TEMPLATES, 'definitely-not-a-stack-xyz');
    assert.equal(noMatch.length, 0);
  });
});

describe('gitignore-generator custom pattern semantics', () => {
  const custom = (customRules: string) =>
    generateGitignore({ selectedIds: [], customRules }).content.split('\n').slice(1, -1);

  it('keeps a backslash-escaped trailing space and drops other trailing spaces', () => {
    assert.deepEqual(custom('name\\ \r\nplain   \r\nboth\\   \n'), ['name\\ ', 'plain', 'both\\ ']);
    // An even number of backslashes is a literal backslash, so the space is not escaped.
    assert.deepEqual(custom('dir\\\\ \n'), ['dir\\\\']);
  });

  it('keeps a repeated custom rule that overrides an earlier custom rule of the opposite kind', () => {
    const result = generateGitignore({ selectedIds: ['env'], customRules: '.env*\n!.env.example' });
    assert.ok(result.content.endsWith('# === Custom ===\n.env*\n!.env.example\n'));
    assert.equal(result.duplicateRemovedCount, 0);

    const reIgnored = generateGitignore({ selectedIds: [], customRules: '*.log\n!a.log\n*.log' });
    assert.equal(reIgnored.ruleCount, 3);

    // With no opposite rule in between, the repeat is still removed.
    const plain = generateGitignore({
      selectedIds: ['env'],
      customRules: '!.env.example\n*.tmp\n*.tmp',
    });
    assert.equal(plain.duplicateRemovedCount, 2);
    assert.equal(plain.content.split('\n').filter((line) => line === '*.tmp').length, 1);
  });
});

describe('gitignore-generator custom blank lines', () => {
  const custom = (customRules: string) => generateGitignore({ selectedIds: [], customRules }).content;

  it('keeps one blank line between custom groups', () => {
    assert.equal(custom('# a\nfoo\n\n\n# b\nbar'), '# === Custom ===\n# a\nfoo\n\n# b\nbar\n');
  });

  it('drops leading and trailing blank lines, including ones left by deduplication', () => {
    assert.equal(custom('\n\nfoo\n\nfoo\n\n'), '# === Custom ===\nfoo\n');
  });

  it('writes nothing for blank lines only', () => {
    assert.equal(custom('\n \n\n'), '');
  });
});

describe('gitignore-generator picker accessibility', () => {
  const app = fs.readFileSync(
    new URL('../src/apps/gitignore-generator/App.tsx', import.meta.url),
    'utf8',
  );

  it('names each button group and keeps the no-match status mounted', () => {
    assert.equal(app.match(/role="group"/g)?.length, 2);
    assert.match(
      app,
      /role="status"\s*style=\{groupedTemplates\.length === 0 \? undefined : emptyLiveRegionStyle\}\s*>\s*\{groupedTemplates\.length === 0 \? ui\.noSearchMatches/,
    );
  });

  it('lets the keyboard reach the scrollable preview', () => {
    assert.match(app, /tabIndex=\{0\}\s*role="region"\s*aria-label=\{ui\.previewLabel\}/);
  });
});
