import {
  A4_HEIGHT_PT,
  A4_WIDTH_PT,
  DEFAULT_DEMO_FILENAME,
  detectNonWinAnsiChars,
  type FormFieldValue,
  type InspectedFormField,
  type PdfFieldType,
} from './formFlatten';

export type PdfErrorCode = 'encrypted' | 'corrupt' | 'unsupportedChars' | 'failed';

export class PdfProcessingError extends Error {
  readonly code: PdfErrorCode;

  constructor(code: PdfErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'PdfProcessingError';
    this.code = code;
  }
}

export type PdfFormInspection = {
  pageCount: number;
  hasXfa: boolean;
  hasMetadata: boolean;
  title?: string;
  author?: string;
  fields: InspectedFormField[];
};

export type FlattenPdfOptions = {
  flattenAll: boolean;
  stripMetadata: boolean;
};

export type FlattenPdfResult = {
  bytes: Uint8Array;
  beforeBytes: number;
  afterBytes: number;
  appliedEditCount: number;
  skippedEditFields: string[];
  flattenedFieldCount: number;
  signatureWarningCount: number;
  hasXfa: boolean;
  remainingFieldCount: number;
};

function classifyPdfError(err: unknown): PdfProcessingError {
  if (err instanceof PdfProcessingError) return err;

  const text =
    err instanceof Error ? `${err.name} ${err.message}`.toLowerCase() : String(err).toLowerCase();

  if (text.includes('encrypt') || text.includes('password')) {
    return new PdfProcessingError('encrypted', 'PDF is encrypted or password-protected.');
  }

  if (text.includes('winansi') || text.includes('cannot encode')) {
    return new PdfProcessingError(
      'unsupportedChars',
      'Standard PDF fonts cannot encode one or more non-Latin characters in a field value.',
    );
  }

  if (
    text.includes('invalid') ||
    text.includes('header') ||
    text.includes('parse') ||
    text.includes('corrupt') ||
    text.includes('no pdf') ||
    text.includes('xref')
  ) {
    return new PdfProcessingError('corrupt', 'PDF file appears corrupt or unreadable.');
  }

  return new PdfProcessingError('failed', 'PDF processing failed.');
}

function detectXfaPresence(
  catalog: unknown,
  context: unknown,
  PDFName: { of: (name: string) => unknown },
): boolean {
  try {
    if (
      !catalog ||
      typeof catalog !== 'object' ||
      !('get' in catalog) ||
      typeof catalog.get !== 'function'
    ) {
      return false;
    }
    if (
      !context ||
      typeof context !== 'object' ||
      !('lookup' in context) ||
      typeof context.lookup !== 'function'
    ) {
      return false;
    }

    const acroFormRef = catalog.get(PDFName.of('AcroForm'));
    if (!acroFormRef) return false;
    const acroForm = context.lookup(acroFormRef);
    if (
      !acroForm ||
      typeof acroForm !== 'object' ||
      !('get' in acroForm) ||
      typeof acroForm.get !== 'function'
    ) {
      return false;
    }

    const xfaEntry = acroForm.get(PDFName.of('XFA'));
    return Boolean(xfaEntry);
  } catch {
    return false;
  }
}

function readWidgetCount(field: unknown): number {
  try {
    if (
      field &&
      typeof field === 'object' &&
      'acroField' in field &&
      field.acroField &&
      typeof field.acroField === 'object' &&
      'getWidgets' in field.acroField &&
      typeof field.acroField.getWidgets === 'function'
    ) {
      const widgets = field.acroField.getWidgets();
      if (Array.isArray(widgets)) return widgets.length;
    }
  } catch {
    // Ignore malformed widget arrays
  }
  return 1;
}

function readSignatureHasValue(
  field: unknown,
  PDFName: { of: (name: string) => unknown },
): boolean {
  try {
    if (
      field &&
      typeof field === 'object' &&
      'acroField' in field &&
      field.acroField &&
      typeof field.acroField === 'object' &&
      'dict' in field.acroField &&
      field.acroField.dict &&
      typeof field.acroField.dict === 'object' &&
      'get' in field.acroField.dict &&
      typeof field.acroField.dict.get === 'function'
    ) {
      return Boolean(field.acroField.dict.get(PDFName.of('V')));
    }
  } catch {
    // Ignore malformed signature dicts
  }
  return false;
}

/**
 * Lazily loads pdf-lib and inspects all AcroForm fields, XFA flags, and metadata presence.
 */
export async function inspectPdfForm(bytes: Uint8Array): Promise<PdfFormInspection> {
  if (bytes.byteLength === 0) {
    throw new PdfProcessingError('corrupt', 'PDF file is empty.');
  }

  try {
    const {
      PDFButton,
      PDFCheckBox,
      PDFDocument,
      PDFDropdown,
      PDFName,
      PDFOptionList,
      PDFRadioGroup,
      PDFSignature,
      PDFTextField,
    } = await import('pdf-lib');

    const doc = await PDFDocument.load(bytes);
    const pageCount = doc.getPageCount();
    const hasXfa = detectXfaPresence(doc.catalog, doc.context, PDFName);

    const rawTitle = doc.getTitle()?.trim();
    const rawAuthor = doc.getAuthor()?.trim();
    const rawSubject = doc.getSubject()?.trim();
    const rawKeywords = doc.getKeywords()?.trim();
    const hasMetadata = Boolean(rawTitle || rawAuthor || rawSubject || rawKeywords);

    const fields: InspectedFormField[] = [];
    let formExists = true;

    try {
      const form = doc.getForm();
      const rawFields = form.getFields();

      for (const field of rawFields) {
        const name = field.getName();
        const readOnly = field.isReadOnly();
        const required = field.isRequired();
        const widgetCount = readWidgetCount(field);

        let type: PdfFieldType = 'unknown';
        let value: FormFieldValue = '';
        let options: string[] | undefined;
        let multiline: boolean | undefined;
        let maxLength: number | undefined;
        let multiSelect: boolean | undefined;

        if (field instanceof PDFTextField) {
          type = 'text';
          value = field.getText() ?? '';
          multiline = field.isMultiline();
          maxLength = field.getMaxLength();
        } else if (field instanceof PDFCheckBox) {
          type = 'checkbox';
          value = field.isChecked();
        } else if (field instanceof PDFDropdown) {
          type = 'dropdown';
          options = field.getOptions();
          multiSelect = field.isMultiselect();
          const selected = field.getSelected();
          value = multiSelect ? [...selected] : (selected[0] ?? '');
        } else if (field instanceof PDFOptionList) {
          type = 'optionList';
          options = field.getOptions();
          multiSelect = field.isMultiselect();
          const selected = field.getSelected();
          value = multiSelect ? [...selected] : (selected[0] ?? '');
        } else if (field instanceof PDFRadioGroup) {
          type = 'radio';
          options = field.getOptions();
          value = field.getSelected() ?? '';
        } else if (field instanceof PDFSignature) {
          type = 'signature';
          value = readSignatureHasValue(field, PDFName) ? 'signed' : '';
        } else if (field instanceof PDFButton) {
          type = 'button';
          value = '';
        }

        fields.push({
          name,
          type,
          readOnly,
          required,
          multiline,
          maxLength,
          multiSelect,
          options,
          value,
          widgetCount,
        });
      }
    } catch {
      formExists = false;
    }

    return {
      pageCount,
      hasXfa,
      hasMetadata,
      title: rawTitle || undefined,
      author: rawAuthor || undefined,
      fields: formExists ? fields : [],
    };
  } catch (err) {
    throw classifyPdfError(err);
  }
}

/**
 * Lazily loads pdf-lib, applies user field edits, optionally flattens all AcroForm fields
 * and clears document metadata, then returns the new PDF bytes and size metrics.
 */
export async function flattenPdfForm(
  bytes: Uint8Array,
  edits: Readonly<Record<string, FormFieldValue>>,
  options: FlattenPdfOptions,
): Promise<FlattenPdfResult> {
  if (bytes.byteLength === 0) {
    throw new PdfProcessingError('corrupt', 'PDF file is empty.');
  }

  try {
    const {
      PDFCheckBox,
      PDFDocument,
      PDFDropdown,
      PDFName,
      PDFOptionList,
      PDFRadioGroup,
      PDFSignature,
      PDFTextField,
    } = await import('pdf-lib');

    const doc = await PDFDocument.load(bytes);
    const hasXfa = detectXfaPresence(doc.catalog, doc.context, PDFName);

    let appliedEditCount = 0;
    const skippedEditFields: string[] = [];
    let flattenedFieldCount = 0;
    let signatureWarningCount = 0;
    let remainingFieldCount = 0;

    let form: ReturnType<typeof doc.getForm> | null = null;
    try {
      form = doc.getForm();
    } catch {
      form = null;
    }

    if (form) {
      const allFields = form.getFields();
      for (const field of allFields) {
        if (field instanceof PDFSignature) {
          signatureWarningCount += 1;
        }
      }

      for (const field of allFields) {
        const name = field.getName();
        if (!Object.prototype.hasOwnProperty.call(edits, name)) continue;
        if (field.isReadOnly()) {
          skippedEditFields.push(name);
          continue;
        }

        const nextValue = edits[name];

        try {
          if (field instanceof PDFTextField && typeof nextValue === 'string') {
            if (nextValue.length > 0 && detectNonWinAnsiChars(nextValue)) {
              throw new PdfProcessingError(
                'unsupportedChars',
                `Field "${name}" contains characters not supported by standard PDF fonts.`,
              );
            }
            const current = field.getText() ?? '';
            if (current !== nextValue) {
              field.setText(nextValue);
              appliedEditCount += 1;
            }
          } else if (field instanceof PDFCheckBox && typeof nextValue === 'boolean') {
            const current = field.isChecked();
            if (current !== nextValue) {
              if (nextValue) field.check();
              else field.uncheck();
              appliedEditCount += 1;
            }
          } else if (field instanceof PDFDropdown) {
            const available = field.getOptions();
            const isMulti = field.isMultiselect();
            if (isMulti && Array.isArray(nextValue)) {
              const valid: string[] = nextValue.filter((opt) => available.includes(opt));
              field.select(valid);
              appliedEditCount += 1;
            } else if (typeof nextValue === 'string') {
              if (!nextValue) {
                field.clear();
                appliedEditCount += 1;
              } else if (available.includes(nextValue)) {
                field.select(nextValue);
                appliedEditCount += 1;
              } else {
                skippedEditFields.push(name);
              }
            }
          } else if (field instanceof PDFOptionList) {
            const available = field.getOptions();
            const isMulti = field.isMultiselect();
            if (isMulti && Array.isArray(nextValue)) {
              const valid: string[] = nextValue.filter((opt) => available.includes(opt));
              field.select(valid);
              appliedEditCount += 1;
            } else if (typeof nextValue === 'string') {
              if (!nextValue) {
                field.clear();
                appliedEditCount += 1;
              } else if (available.includes(nextValue)) {
                field.select(nextValue);
                appliedEditCount += 1;
              } else {
                skippedEditFields.push(name);
              }
            }
          } else if (field instanceof PDFRadioGroup && typeof nextValue === 'string') {
            const available = field.getOptions();
            if (!nextValue) {
              field.clear();
              appliedEditCount += 1;
            } else if (available.includes(nextValue)) {
              field.select(nextValue);
              appliedEditCount += 1;
            } else {
              skippedEditFields.push(name);
            }
          } else {
            skippedEditFields.push(name);
          }
        } catch (fieldErr) {
          if (fieldErr instanceof PdfProcessingError) throw fieldErr;
          const msg = fieldErr instanceof Error ? fieldErr.message.toLowerCase() : '';
          if (msg.includes('winansi') || msg.includes('cannot encode')) {
            throw new PdfProcessingError(
              'unsupportedChars',
              `Field "${name}" contains characters not supported by standard PDF fonts.`,
            );
          }
          skippedEditFields.push(name);
        }
      }

      if (options.flattenAll && allFields.length > 0) {
        flattenedFieldCount = allFields.length;
        form.flatten();
        remainingFieldCount = 0;
      } else {
        remainingFieldCount = allFields.length;
      }
    }

    if (options.stripMetadata) {
      doc.setTitle('');
      doc.setAuthor('');
      doc.setSubject('');
      doc.setKeywords([]);
      doc.setCreator('');
      doc.setProducer('');
    }

    const saved = await doc.save({ useObjectStreams: true });
    return {
      bytes: new Uint8Array(saved),
      beforeBytes: bytes.byteLength,
      afterBytes: saved.byteLength,
      appliedEditCount,
      skippedEditFields,
      flattenedFieldCount,
      signatureWarningCount,
      hasXfa,
      remainingFieldCount,
    };
  } catch (err) {
    throw classifyPdfError(err);
  }
}

/**
 * Generates a realistic 1-page fillable AcroForm PDF ("Project Intake Form")
 * completely locally so visitors can inspect, edit, flatten, and download immediately.
 */
export async function generateDemoFillableFormPdf(): Promise<{
  bytes: Uint8Array;
  filename: string;
}> {
  try {
    const { LineCapStyle, PDFDocument, StandardFonts, rgb } = await import('pdf-lib');

    const doc = await PDFDocument.create();
    doc.setTitle('Lumi Project Intake Form');
    doc.setAuthor('Lumi Web Apps');
    doc.setSubject('Interactive fillable AcroForm demo for testing field inspection and flattening');
    doc.setKeywords(['lumi', 'acroform', 'demo', 'project-intake', 'flatten']);
    doc.setCreator('Lumi PDF Form Flattener');

    const page = doc.addPage([A4_WIDTH_PT, A4_HEIGHT_PT]);
    const form = doc.getForm();
    const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
    const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

    const margin = 44;
    const contentW = A4_WIDTH_PT - margin * 2;
    const colGap = 20;
    const colW = (contentW - colGap) / 2;
    const leftX = margin + 18;
    const rightX = margin + 18 + colW;
    const innerColW = colW - 18;

    const accent = rgb(0.05, 0.45, 0.72);
    const ink = rgb(0.09, 0.13, 0.2);
    const slate = rgb(0.39, 0.45, 0.55);
    const borderLight = rgb(0.78, 0.83, 0.89);
    const fieldBorder = rgb(0.55, 0.64, 0.74);
    const fieldBg = rgb(0.965, 0.98, 0.995);
    const readonlyBg = rgb(0.93, 0.95, 0.97);

    // Outer dashed frame (uses borderDashArray + LineCapStyle.Butt)
    page.drawRectangle({
      x: margin,
      y: margin,
      width: contentW,
      height: A4_HEIGHT_PT - margin * 2,
      borderColor: borderLight,
      borderWidth: 1.2,
      borderDashArray: [6, 4],
      borderLineCap: LineCapStyle.Butt,
    });

    // Top accent strip
    page.drawRectangle({
      x: margin,
      y: A4_HEIGHT_PT - margin - 8,
      width: contentW,
      height: 8,
      color: accent,
    });

    // Header badge & title
    page.drawRectangle({
      x: leftX,
      y: 764,
      width: 118,
      height: 18,
      color: accent,
    });
    page.drawText('INTERACTIVE FORM', {
      x: leftX + 10,
      y: 770,
      size: 8.5,
      font: fontBold,
      color: rgb(1, 1, 1),
    });

    page.drawText('Project Intake Form', {
      x: leftX,
      y: 736,
      size: 22,
      font: fontBold,
      color: ink,
    });

    page.drawText('Fillable AcroForm sample — edit values in the browser, then flatten to lock.', {
      x: leftX,
      y: 720,
      size: 10,
      font: fontRegular,
      color: slate,
    });

    // Divider 1
    page.drawLine({
      start: { x: leftX, y: 708 },
      end: { x: A4_WIDTH_PT - margin - 18, y: 708 },
      thickness: 1,
      color: accent,
      opacity: 0.45,
      dashArray: [5, 3],
      lineCap: LineCapStyle.Butt,
    });

    const drawFieldLabel = (text: string, x: number, y: number, tag?: string) => {
      page.drawText(text, {
        x,
        y,
        size: 9.5,
        font: fontBold,
        color: ink,
      });
      if (tag) {
        page.drawText(tag, {
          x: x + fontBold.widthOfTextAtSize(text, 9.5) + 6,
          y,
          size: 8,
          font: fontRegular,
          color: slate,
        });
      }
    };

    // Row 1: form_id (read-only) & department (dropdown)
    drawFieldLabel('Form ID', leftX, 686, '(Read-Only)');
    const formIdField = form.createTextField('form_id');
    formIdField.setText('INT-2026-042');
    formIdField.enableReadOnly();
    formIdField.addToPage(page, {
      x: leftX,
      y: 652,
      width: innerColW,
      height: 26,
      textColor: slate,
      backgroundColor: readonlyBg,
      borderColor: borderLight,
      borderWidth: 1,
      font: fontBold,
    });

    drawFieldLabel('Department', rightX, 686, '(Dropdown)');
    const departmentField = form.createDropdown('department');
    departmentField.addOptions(['Engineering', 'Design', 'Marketing', 'Operations', 'Finance']);
    departmentField.select('Design');
    departmentField.addToPage(page, {
      x: rightX,
      y: 652,
      width: innerColW,
      height: 26,
      textColor: ink,
      backgroundColor: fieldBg,
      borderColor: fieldBorder,
      borderWidth: 1,
      font: fontRegular,
    });

    // Row 2: project_name (required) & target_quarter (dropdown)
    drawFieldLabel('Project Name *', leftX, 626);
    const projectNameField = form.createTextField('project_name');
    projectNameField.setText('Q4 Website Redesign');
    projectNameField.enableRequired();
    projectNameField.addToPage(page, {
      x: leftX,
      y: 592,
      width: innerColW,
      height: 26,
      textColor: ink,
      backgroundColor: fieldBg,
      borderColor: fieldBorder,
      borderWidth: 1,
      font: fontRegular,
    });

    drawFieldLabel('Target Quarter', rightX, 626, '(Dropdown)');
    const quarterField = form.createDropdown('target_quarter');
    quarterField.addOptions(['Q1 2027', 'Q2 2027', 'Q3 2027', 'Q4 2027']);
    quarterField.select('Q1 2027');
    quarterField.addToPage(page, {
      x: rightX,
      y: 592,
      width: innerColW,
      height: 26,
      textColor: ink,
      backgroundColor: fieldBg,
      borderColor: fieldBorder,
      borderWidth: 1,
      font: fontRegular,
    });

    // Row 3: client_contact (required) & approver_name (blank required)
    drawFieldLabel('Client Contact *', leftX, 566);
    const contactField = form.createTextField('client_contact');
    contactField.setText('Alex Rivera');
    contactField.enableRequired();
    contactField.addToPage(page, {
      x: leftX,
      y: 532,
      width: innerColW,
      height: 26,
      textColor: ink,
      backgroundColor: fieldBg,
      borderColor: fieldBorder,
      borderWidth: 1,
      font: fontRegular,
    });

    drawFieldLabel('Approver Name *', rightX, 566, '(Blank)');
    const approverField = form.createTextField('approver_name');
    approverField.setText('');
    approverField.enableRequired();
    approverField.addToPage(page, {
      x: rightX,
      y: 532,
      width: innerColW,
      height: 26,
      textColor: ink,
      backgroundColor: fieldBg,
      borderColor: fieldBorder,
      borderWidth: 1,
      font: fontRegular,
    });

    // Divider 2
    page.drawLine({
      start: { x: leftX, y: 506 },
      end: { x: A4_WIDTH_PT - margin - 18, y: 506 },
      thickness: 0.85,
      color: borderLight,
      dashArray: [4, 3],
      lineCap: LineCapStyle.Butt,
    });

    // Row 4: Radio group (priority_level)
    drawFieldLabel('Priority Level', leftX, 482, '(Radio Group)');
    const priorityGroup = form.createRadioGroup('priority_level');
    const priorities = ['Standard', 'High', 'Urgent'];
    for (let i = 0; i < priorities.length; i += 1) {
      const opt = priorities[i];
      const rx = leftX + i * 140;
      priorityGroup.addOptionToPage(opt, page, {
        x: rx,
        y: 452,
        width: 16,
        height: 16,
        textColor: accent,
        borderColor: fieldBorder,
        borderWidth: 1.2,
        backgroundColor: fieldBg,
      });
      page.drawText(opt, {
        x: rx + 24,
        y: 456,
        size: 10.5,
        font: fontRegular,
        color: ink,
      });
    }
    priorityGroup.select('High');

    // Row 5: Checkboxes
    drawFieldLabel('Approval Checkboxes', leftX, 420);
    const securityBox = form.createCheckBox('security_review');
    securityBox.check();
    securityBox.addToPage(page, {
      x: leftX,
      y: 388,
      width: 16,
      height: 16,
      textColor: rgb(0.02, 0.52, 0.35),
      borderColor: fieldBorder,
      borderWidth: 1.2,
      backgroundColor: fieldBg,
    });
    page.drawText('Security review required', {
      x: leftX + 24,
      y: 392,
      size: 10.5,
      font: fontRegular,
      color: ink,
    });

    const budgetBox = form.createCheckBox('budget_approved');
    budgetBox.uncheck();
    budgetBox.addToPage(page, {
      x: rightX,
      y: 388,
      width: 16,
      height: 16,
      textColor: rgb(0.02, 0.52, 0.35),
      borderColor: fieldBorder,
      borderWidth: 1.2,
      backgroundColor: fieldBg,
    });
    page.drawText('Budget cap approved', {
      x: rightX + 24,
      y: 392,
      size: 10.5,
      font: fontRegular,
      color: ink,
    });

    // Divider 3
    page.drawLine({
      start: { x: leftX, y: 360 },
      end: { x: A4_WIDTH_PT - margin - 18, y: 360 },
      thickness: 0.85,
      color: borderLight,
      dashArray: [4, 3],
      lineCap: LineCapStyle.Butt,
    });

    // Row 6: Multiline notes
    drawFieldLabel('Kick-Off Notes', leftX, 336, '(Multiline Text)');
    const notesField = form.createTextField('kickoff_notes');
    notesField.setText('Deliver wireframes and prototype prior to kick-off.');
    notesField.enableMultiline();
    notesField.addToPage(page, {
      x: leftX,
      y: 204,
      width: contentW - 36,
      height: 120,
      textColor: ink,
      backgroundColor: fieldBg,
      borderColor: fieldBorder,
      borderWidth: 1,
      font: fontRegular,
    });

    // Advisory info box
    page.drawRectangle({
      x: leftX,
      y: 112,
      width: contentW - 36,
      height: 60,
      color: rgb(0.94, 0.975, 1),
      borderColor: accent,
      borderWidth: 1,
      borderDashArray: [4, 3],
      borderLineCap: LineCapStyle.Butt,
    });
    page.drawText('Local Processing Demo', {
      x: leftX + 14,
      y: 150,
      size: 10,
      font: fontBold,
      color: accent,
    });
    page.drawText(
      'This PDF contains 10 interactive AcroForm fields (5 text, 2 dropdown, 1 radio group, 2 checkbox).',
      {
        x: leftX + 14,
        y: 134,
        size: 9,
        font: fontRegular,
        color: slate,
      },
    );
    page.drawText(
      'Flattening bakes every current value onto the page content stream and locks all widgets permanently.',
      {
        x: leftX + 14,
        y: 120,
        size: 9,
        font: fontRegular,
        color: slate,
      },
    );

    // Footer
    page.drawText('Lumi PDF Form Flattener  |  100% Local Browser Demo  |  Page 1 of 1', {
      x: leftX,
      y: 66,
      size: 9,
      font: fontRegular,
      color: slate,
    });

    const saved = await doc.save();
    return {
      bytes: new Uint8Array(saved),
      filename: DEFAULT_DEMO_FILENAME,
    };
  } catch (err) {
    throw classifyPdfError(err);
  }
}
