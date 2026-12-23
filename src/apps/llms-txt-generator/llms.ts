export type LlmsLink = {
  title: string;
  url: string;
  description: string;
};

export type LlmsSection = {
  name: string;
  optional?: boolean;
  links: LlmsLink[];
};

export type LlmsDoc = {
  siteName: string;
  summary: string;
  details: string;
  sections: LlmsSection[];
};

export type ValidationIssue = {
  code: 'missing-title' | 'invalid-url' | 'empty-section';
  detail?: string;
};

export type FormatResult = {
  text: string;
  issues: ValidationIssue[];
  sectionCount: number;
  linkCount: number;
};

export const SAMPLE_LLMS_DOC: LlmsDoc = {
  siteName: 'Lumi Web Apps',
  summary: 'Fast, privacy-first browser utilities that run locally with zero file uploads.',
  details:
    'Every tool runs client-side in your browser. Use these entry points to locate documentation, categories, and key developer utilities.',
  sections: [
    {
      name: 'Docs',
      optional: false,
      links: [
        {
          title: 'Web Apps Directory',
          url: 'https://runlumi.app/webapps',
          description: 'Browse all client-side browser tools by category',
        },
        {
          title: 'Developer Utilities',
          url: 'https://runlumi.app/webapps/category/developer',
          description: 'Formatters, validators, encoders, and data converters',
        },
      ],
    },
    {
      name: 'Optional',
      optional: true,
      links: [
        {
          title: 'llms.txt Formatter',
          url: 'https://runlumi.app/webapps/llms-txt-generator',
          description: 'Generate, validate, and clean website llms.txt files',
        },
      ],
    },
  ],
};

function sanitizeInline(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function sanitizeUrl(value: string): string {
  return value.replace(/[\r\n]+/g, '').trim();
}

function isValidHttpUrl(raw: string): boolean {
  if (!raw || /\s/.test(raw)) return false;
  if (!/^https?:\/\//i.test(raw)) return false;
  try {
    const parsed = new URL(raw);
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

function formatBlockquote(summary: string): string {
  const normalized = summary.replace(/\r\n?/g, '\n').trim();
  if (!normalized) return '';
  return normalized
    .split('\n')
    .map((line) => {
      const trimmed = line.trim();
      return trimmed ? `> ${trimmed}` : '>';
    })
    .join('\n');
}

function formatDetails(details: string): string {
  const normalized = details.replace(/\r\n?/g, '\n').trim();
  if (!normalized) return '';
  return normalized
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n');
}

function isOptionalSection(section: LlmsSection): boolean {
  return Boolean(section.optional) || sanitizeInline(section.name).toLowerCase() === 'optional';
}

/**
 * Validates an LlmsDoc structure and formats it into standard llms.txt Markdown.
 * Non-optional sections appear before optional sections while preserving relative order.
 */
export function validateAndFormatLlmsTxt(doc: LlmsDoc): FormatResult {
  const issues: ValidationIssue[] = [];
  const blocks: string[] = [];

  const siteName = sanitizeInline(doc.siteName);
  if (!siteName) {
    issues.push({ code: 'missing-title' });
  } else {
    blocks.push(`# ${siteName}`);
  }

  const summaryBlock = formatBlockquote(doc.summary);
  if (summaryBlock) {
    blocks.push(summaryBlock);
  }

  const detailsBlock = formatDetails(doc.details);
  if (detailsBlock) {
    blocks.push(detailsBlock);
  }

  const regularSections: LlmsSection[] = [];
  const optionalSections: LlmsSection[] = [];

  for (const section of doc.sections) {
    if (isOptionalSection(section)) {
      optionalSections.push(section);
    } else {
      regularSections.push(section);
    }
  }

  const orderedSections = [...regularSections, ...optionalSections];
  let sectionCount = 0;
  let linkCount = 0;

  for (const section of orderedSections) {
    const rawName = sanitizeInline(section.name);
    const sectionName = rawName || (section.optional ? 'Optional' : '');
    const formattedLinks: string[] = [];

    for (const link of section.links) {
      const title = sanitizeInline(link.title);
      const url = sanitizeUrl(link.url);
      const description = sanitizeInline(link.description);

      if (!title && !url && !description) {
        continue;
      }

      if (url && !isValidHttpUrl(url)) {
        issues.push({ code: 'invalid-url', detail: url });
      }

      if (!url) {
        // A title or description without a URL cannot become a link. Report it instead of dropping it silently.
        issues.push({ code: 'invalid-url', detail: title || description });
        continue;
      }

      const label = title || url;
      const line = description ? `- [${label}](${url}): ${description}` : `- [${label}](${url})`;
      formattedLinks.push(line);
      linkCount += 1;
    }

    if (formattedLinks.length === 0) {
      issues.push({ code: 'empty-section', detail: sectionName || undefined });
      if (sectionName) {
        blocks.push(`## ${sectionName}`);
        sectionCount += 1;
      }
      continue;
    }

    const heading = sectionName || 'Links';
    blocks.push(`## ${heading}\n\n${formattedLinks.join('\n')}`);
    sectionCount += 1;
  }

  return {
    text: blocks.join('\n\n'),
    issues,
    sectionCount,
    linkCount,
  };
}

function parseMarkdownLinkLine(line: string): LlmsLink | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith('- ') && !trimmed.startsWith('* ')) return null;
  const rest = trimmed.slice(2).trimStart();
  if (!rest.startsWith('[')) return null;

  const closeBracket = rest.indexOf(']');
  if (closeBracket === -1) return null;
  const title = rest.slice(1, closeBracket).trim();

  if (rest[closeBracket + 1] !== '(') return null;
  const openParen = closeBracket + 1;

  let depth = 1;
  let closeParen = -1;
  for (let i = openParen + 1; i < rest.length; i++) {
    const ch = rest[i];
    if (ch === '(') depth += 1;
    else if (ch === ')') {
      depth -= 1;
      if (depth === 0) {
        closeParen = i;
        break;
      }
    }
  }
  if (closeParen === -1) return null;

  const url = rest.slice(openParen + 1, closeParen).trim();
  const tail = rest.slice(closeParen + 1).trim();

  let description = '';
  if (tail.startsWith(':')) {
    description = tail.slice(1).trim();
  } else if (tail.startsWith('- ') || tail.startsWith('– ') || tail.startsWith('— ')) {
    description = tail.slice(2).trim();
  } else if (tail) {
    description = tail;
  }

  return { title, url, description };
}

/**
 * Parses an existing llms.txt Markdown document back into an editable LlmsDoc.
 */
export function parseLlmsTxt(raw: string): LlmsDoc {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n');
  let siteName = '';
  const summaryLines: string[] = [];
  const detailLines: string[] = [];
  const sections: LlmsSection[] = [];

  let currentSection: LlmsSection | null = null;
  let collectingSummary = false;
  let summaryDone = false;

  for (const line of lines) {
    const h2Match = line.match(/^##\s+(.*)$/);
    if (h2Match) {
      summaryDone = true;
      collectingSummary = false;
      const name = h2Match[1].trim();
      currentSection = {
        name,
        optional: name.toLowerCase() === 'optional',
        links: [],
      };
      sections.push(currentSection);
      continue;
    }

    if (currentSection) {
      const link = parseMarkdownLinkLine(line);
      if (link) {
        currentSection.links.push(link);
      }
      continue;
    }

    if (!siteName) {
      const h1Match = line.match(/^#\s+(.*)$/);
      if (h1Match) {
        siteName = h1Match[1].trim();
        continue;
      }
    }

    const quoteMatch = line.match(/^>\s?(.*)$/);
    if (quoteMatch && !summaryDone) {
      collectingSummary = true;
      summaryLines.push(quoteMatch[1].trimEnd());
      continue;
    }

    if (collectingSummary) {
      summaryDone = true;
      collectingSummary = false;
    }

    if (detailLines.length > 0 || line.trim() !== '') {
      summaryDone = true;
      detailLines.push(line.trimEnd());
    }
  }

  while (detailLines.length > 0 && detailLines[detailLines.length - 1].trim() === '') {
    detailLines.pop();
  }

  return {
    siteName,
    summary: summaryLines.join('\n').trim(),
    details: detailLines.join('\n').trim(),
    sections,
  };
}
