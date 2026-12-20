import {
  formatContactParts,
  parseHexColor,
  sanitizeForWinAnsi,
  type EducationItem,
  type ExperienceItem,
  type FontFamily,
  type ProjectItem,
  type ResumeData,
  type SkillGroup,
  type ValidatedStyle,
} from './resume';

export interface ResumePdfLabels {
  summary: string;
  experience: string;
  education: string;
  skills: string;
  projects: string;
  untitledName: string;
}

export class ResumePdfError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ResumePdfError';
  }
}

function wrapText(
  text: string,
  maxWidth: number,
  measure: (s: string) => number,
): string[] {
  const safe = sanitizeForWinAnsi(text);
  const paragraphs = safe.split(/\r?\n/);
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    const trimmed = paragraph.trim();
    if (!trimmed) continue;
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (measure(candidate) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
        while (measure(current) > maxWidth && current.length > 1) {
          let splitAt = current.length - 1;
          while (splitAt > 1 && measure(current.slice(0, splitAt)) > maxWidth) {
            splitAt -= 1;
          }
          lines.push(current.slice(0, splitAt));
          current = current.slice(splitAt);
        }
      }
    }
    if (current) lines.push(current);
  }

  return lines;
}

function pickStandardFonts(
  family: FontFamily,
  StandardFonts: {
    Helvetica: string;
    HelveticaBold: string;
    HelveticaOblique: string;
    TimesRoman: string;
    TimesRomanBold: string;
    TimesRomanItalic: string;
  },
): { regular: string; bold: string; italic: string } {
  if (family === 'Times-Roman') {
    return {
      regular: StandardFonts.TimesRoman,
      bold: StandardFonts.TimesRomanBold,
      italic: StandardFonts.TimesRomanItalic,
    };
  }
  return {
    regular: StandardFonts.Helvetica,
    bold: StandardFonts.HelveticaBold,
    italic: StandardFonts.HelveticaOblique,
  };
}

export async function generateResumePdf(
  data: ResumeData,
  style: ValidatedStyle,
  labels: ResumePdfLabels,
): Promise<Uint8Array> {
  const parsedColor = parseHexColor(style.accentHex);
  if (!parsedColor) {
    throw new ResumePdfError('Invalid accent color.');
  }

  try {
    const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
    const doc = await PDFDocument.create();

    const fullName = sanitizeForWinAnsi(data.contact.fullName.trim() || labels.untitledName);
    doc.setTitle(`${fullName} - Resume`);
    doc.setAuthor(fullName);
    doc.setSubject(sanitizeForWinAnsi(data.contact.headline.trim() || 'Resume'));
    doc.setCreator('Lumi ATS Resume Builder');

    const fontPair = pickStandardFonts(style.fontFamily, StandardFonts);
    const fontRegular = await doc.embedFont(fontPair.regular as typeof StandardFonts.Helvetica);
    const fontBold = await doc.embedFont(fontPair.bold as typeof StandardFonts.HelveticaBold);
    const fontItalic = await doc.embedFont(fontPair.italic as typeof StandardFonts.HelveticaOblique);

    const accent = rgb(parsedColor.r, parsedColor.g, parsedColor.b);
    const ink = rgb(0.08, 0.1, 0.13);
    const muted = rgb(0.32, 0.36, 0.42);
    const ruleColor = rgb(parsedColor.r * 0.6 + 0.35, parsedColor.g * 0.6 + 0.35, parsedColor.b * 0.6 + 0.35);

    const { width, height } = style.paperDimensionsPt;
    const margin = style.marginPt;
    const contentWidth = width - margin * 2;
    const bottomLimit = margin;

    const baseSize = style.fontSizePt;
    const nameSize = baseSize * 1.95;
    const headlineSize = baseSize * 1.1;
    const contactSize = Math.max(8.2, baseSize - 1.1);
    const sectionSize = Math.max(9.2, baseSize - 0.1);
    const lineH = baseSize * 1.26;
    const bulletIndent = 11;
    const bulletMarker = '-';

    let page = doc.addPage([width, height]);
    let y = height - margin;

    const addPage = () => {
      page = doc.addPage([width, height]);
      y = height - margin;
    };

    const ensureSpace = (needed: number) => {
      if (y - needed < bottomLimit) {
        addPage();
      }
    };

    const drawLine = (
      text: string,
      x: number,
      size: number,
      font: typeof fontRegular,
      color = ink,
    ) => {
      const safe = sanitizeForWinAnsi(text);
      page.drawText(safe, { x, y, size, font, color });
    };

    const drawRightText = (
      text: string,
      size: number,
      font: typeof fontRegular,
      color = muted,
    ) => {
      const safe = sanitizeForWinAnsi(text);
      const textW = font.widthOfTextAtSize(safe, size);
      page.drawText(safe, { x: width - margin - textW, y, size, font, color });
    };

    const drawSectionHeading = (title: string) => {
      ensureSpace(sectionSize + lineH * 2);
      y -= 9;
      const upper = sanitizeForWinAnsi(title.trim().toUpperCase());
      page.drawText(upper, {
        x: margin,
        y,
        size: sectionSize,
        font: fontBold,
        color: accent,
      });
      y -= 4;
      page.drawLine({
        start: { x: margin, y },
        end: { x: width - margin, y },
        thickness: 0.75,
        color: ruleColor,
      });
      y -= baseSize * 1.25;
    };

    const drawBullet = (rawBullet: string) => {
      const cleaned = rawBullet.trim();
      if (!cleaned) return;
      const textWidth = contentWidth - bulletIndent;
      const lines = wrapText(cleaned, textWidth, (s: string) =>
        fontRegular.widthOfTextAtSize(s, baseSize),
      );
      ensureSpace(lineH);
      for (let i = 0; i < lines.length; i += 1) {
        if (i > 0) ensureSpace(lineH);
        if (i === 0) {
          page.drawText(bulletMarker, {
            x: margin + 2,
            y,
            size: baseSize,
            font: fontBold,
            color: accent,
          });
        }
        page.drawText(lines[i], {
          x: margin + bulletIndent,
          y,
          size: baseSize,
          font: fontRegular,
          color: ink,
        });
        y -= lineH;
      }
      y -= 1.2;
    };

    // Single-column ATS header
    y -= nameSize * 0.85;
    drawLine(fullName, margin, nameSize, fontBold, accent);
    y -= nameSize * 0.7;

    if (data.contact.headline.trim()) {
      drawLine(data.contact.headline.trim(), margin, headlineSize, fontRegular, ink);
      y -= headlineSize * 1.25;
    }

    const contactParts = formatContactParts(data.contact);
    if (contactParts.length > 0) {
      const contactLine = contactParts.join('  |  ');
      const contactLines = wrapText(contactLine, contentWidth, (s: string) =>
        fontRegular.widthOfTextAtSize(s, contactSize),
      );
      for (const cl of contactLines) {
        drawLine(cl, margin, contactSize, fontRegular, muted);
        y -= contactSize * 1.3;
      }
    }

    y -= 2;
    page.drawLine({
      start: { x: margin, y },
      end: { x: width - margin, y },
      thickness: 1.0,
      color: accent,
    });
    y -= 4;

    // Summary
    if (data.summary.trim()) {
      drawSectionHeading(labels.summary);
      const summaryLines = wrapText(data.summary.trim(), contentWidth, (s: string) =>
        fontRegular.widthOfTextAtSize(s, baseSize),
      );
      for (const line of summaryLines) {
        ensureSpace(lineH);
        drawLine(line, margin, baseSize, fontRegular, ink);
        y -= lineH;
      }
    }

    // Experience
    const validExp = data.experience.filter(
      (e: ExperienceItem) =>
        e.role.trim() || e.company.trim() || e.bullets.some((b: string) => b.trim().length > 0),
    );
    if (validExp.length > 0) {
      drawSectionHeading(labels.experience);
      for (let i = 0; i < validExp.length; i += 1) {
        const exp = validExp[i];
        if (i > 0) y -= 5.5;
        ensureSpace(lineH * 2.5);

        const roleText = sanitizeForWinAnsi(exp.role.trim());
        const dateText = sanitizeForWinAnsi(exp.dateRange.trim());
        if (dateText) {
          drawRightText(dateText, baseSize - 0.3, fontRegular, muted);
        }
        const dateReserve = dateText ? fontRegular.widthOfTextAtSize(dateText, baseSize - 0.3) + 12 : 0;
        if (roleText) {
          const roleLines = wrapText(roleText, contentWidth - dateReserve, (s: string) =>
            fontBold.widthOfTextAtSize(s, baseSize + 0.3),
          );
          for (let r = 0; r < roleLines.length; r += 1) {
            if (r > 0) ensureSpace(lineH);
            drawLine(roleLines[r], margin, baseSize + 0.3, fontBold, ink);
            y -= lineH;
          }
        } else if (dateText) {
          y -= lineH;
        }

        const companyStr = [exp.company.trim(), exp.location.trim()]
          .filter((s: string) => s.length > 0)
          .join(', ');
        if (companyStr) {
          ensureSpace(lineH);
          drawLine(companyStr, margin, baseSize - 0.2, fontItalic, muted);
          y -= lineH;
        }

        for (const bullet of exp.bullets) {
          drawBullet(bullet);
        }
      }
    }

    // Education
    const validEdu = data.education.filter((e: EducationItem) => e.degree.trim() || e.school.trim());
    if (validEdu.length > 0) {
      drawSectionHeading(labels.education);
      for (let i = 0; i < validEdu.length; i += 1) {
        const edu = validEdu[i];
        if (i > 0) y -= 4.5;
        ensureSpace(lineH * 2);

        const dateText = sanitizeForWinAnsi(edu.dateRange.trim());
        if (dateText) {
          drawRightText(dateText, baseSize - 0.3, fontRegular, muted);
        }
        const dateReserve = dateText ? fontRegular.widthOfTextAtSize(dateText, baseSize - 0.3) + 12 : 0;
        const degreeText = edu.degree.trim();
        if (degreeText) {
          const degLines = wrapText(degreeText, contentWidth - dateReserve, (s: string) =>
            fontBold.widthOfTextAtSize(s, baseSize + 0.1),
          );
          for (const dl of degLines) {
            drawLine(dl, margin, baseSize + 0.1, fontBold, ink);
            y -= lineH;
          }
        } else if (dateText) {
          y -= lineH;
        }

        const schoolStr = [edu.school.trim(), edu.location.trim()]
          .filter((s: string) => s.length > 0)
          .join(', ');
        if (schoolStr) {
          ensureSpace(lineH);
          drawLine(schoolStr, margin, baseSize - 0.2, fontItalic, muted);
          y -= lineH;
        }
        if (edu.details.trim()) {
          const detailLines = wrapText(edu.details.trim(), contentWidth, (s: string) =>
            fontRegular.widthOfTextAtSize(s, baseSize - 0.2),
          );
          for (const dl of detailLines) {
            ensureSpace(lineH);
            drawLine(dl, margin, baseSize - 0.2, fontRegular, ink);
            y -= lineH;
          }
        }
      }
    }

    // Skills
    const validSkills = data.skills.filter((s: SkillGroup) => s.category.trim() || s.items.trim());
    if (validSkills.length > 0) {
      drawSectionHeading(labels.skills);
      for (const sk of validSkills) {
        const cat = sanitizeForWinAnsi(sk.category.trim());
        const items = sanitizeForWinAnsi(sk.items.trim());
        if (cat && items) {
          const prefix = `${cat}: `;
          const prefixW = fontBold.widthOfTextAtSize(prefix, baseSize);
          const firstLineMax = Math.max(40, contentWidth - prefixW);
          const itemWords = items.split(/\s+/);
          let firstLine = '';
          let restIdx = itemWords.length;
          for (let w = 0; w < itemWords.length; w += 1) {
            const candidate = firstLine ? `${firstLine} ${itemWords[w]}` : itemWords[w];
            if (fontRegular.widthOfTextAtSize(candidate, baseSize) <= firstLineMax || !firstLine) {
              firstLine = candidate;
            } else {
              restIdx = w;
              break;
            }
          }
          ensureSpace(lineH);
          page.drawText(prefix, { x: margin, y, size: baseSize, font: fontBold, color: ink });
          page.drawText(firstLine, {
            x: margin + prefixW,
            y,
            size: baseSize,
            font: fontRegular,
            color: ink,
          });
          y -= lineH;
          if (restIdx < itemWords.length) {
            const restText = itemWords.slice(restIdx).join(' ');
            const restLines = wrapText(restText, contentWidth, (s: string) =>
              fontRegular.widthOfTextAtSize(s, baseSize),
            );
            for (const rl of restLines) {
              ensureSpace(lineH);
              drawLine(rl, margin, baseSize, fontRegular, ink);
              y -= lineH;
            }
          }
        } else {
          const singleLines = wrapText(cat || items, contentWidth, (s: string) =>
            fontRegular.widthOfTextAtSize(s, baseSize),
          );
          for (const sl of singleLines) {
            ensureSpace(lineH);
            drawLine(sl, margin, baseSize, fontRegular, ink);
            y -= lineH;
          }
        }
        y -= 1.2;
      }
    }

    // Projects
    const validProjects = data.projects.filter(
      (p: ProjectItem) => p.name.trim() || p.bullets.some((b: string) => b.trim().length > 0),
    );
    if (validProjects.length > 0) {
      drawSectionHeading(labels.projects);
      for (let i = 0; i < validProjects.length; i += 1) {
        const proj = validProjects[i];
        if (i > 0) y -= 5;
        ensureSpace(lineH * 2);

        const dateText = sanitizeForWinAnsi(proj.dateRange.trim());
        if (dateText) {
          drawRightText(dateText, baseSize - 0.3, fontRegular, muted);
        }
        const nameAndLink = [proj.name.trim(), proj.link.trim()]
          .filter((s: string) => s.length > 0)
          .join('  |  ');
        const dateReserve = dateText ? fontRegular.widthOfTextAtSize(dateText, baseSize - 0.3) + 12 : 0;
        if (nameAndLink) {
          const headLines = wrapText(nameAndLink, contentWidth - dateReserve, (s: string) =>
            fontBold.widthOfTextAtSize(s, baseSize + 0.1),
          );
          for (const hl of headLines) {
            drawLine(hl, margin, baseSize + 0.1, fontBold, ink);
            y -= lineH;
          }
        } else if (dateText) {
          y -= lineH;
        }

        for (const bullet of proj.bullets) {
          drawBullet(bullet);
        }
      }
    }

    return await doc.save();
  } catch (err) {
    throw new ResumePdfError(
      err instanceof Error ? err.message : 'Failed to generate resume PDF.',
    );
  }
}
