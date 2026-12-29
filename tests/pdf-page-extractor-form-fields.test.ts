import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  decodePDFRawStream,
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFRawStream,
  PDFString,
  StandardFonts,
} from 'pdf-lib';
import { extractPdfPages } from '../src/apps/pdf-page-extractor/pdf.ts';

/**
 * Two pages. The form has one parent field, "Customer", with one kid widget on each page.
 * Page 1's kid holds PAGE1VALUE. Page 2's kid is a sibling that holds PAGE2SECRET.
 */
async function buildSharedParentFormPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const { context } = doc;
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page1 = doc.addPage([200, 200]);
  const page2 = doc.addPage([200, 200]);
  page1.drawText('PAGE1KEEP', { x: 20, y: 160, size: 14, font });
  page2.drawText('PAGE2TEXT', { x: 20, y: 160, size: 14, font });

  const parentRef = context.nextRef();
  const firstRef = context.nextRef();
  const secondRef = context.nextRef();

  context.assign(
    parentRef,
    context.obj({ FT: 'Tx', T: PDFString.of('Customer'), Kids: [firstRef, secondRef] }),
  );
  context.assign(
    firstRef,
    context.obj({
      Type: 'Annot',
      Subtype: 'Widget',
      Parent: parentRef,
      T: PDFString.of('First'),
      V: PDFString.of('PAGE1VALUE'),
      Rect: [20, 100, 180, 120],
      F: 4,
      P: page1.ref,
    }),
  );
  context.assign(
    secondRef,
    context.obj({
      Type: 'Annot',
      Subtype: 'Widget',
      Parent: parentRef,
      T: PDFString.of('Second'),
      V: PDFString.of('PAGE2SECRET'),
      Rect: [20, 60, 180, 80],
      F: 4,
      P: page2.ref,
    }),
  );
  page1.node.set(PDFName.of('Annots'), context.obj([firstRef]));
  page2.node.set(PDFName.of('Annots'), context.obj([secondRef]));
  doc.catalog.set(PDFName.of('AcroForm'), context.obj({ Fields: [parentRef] }));

  return doc.save();
}

/**
 * Same parent, but page 2's widget sits in a nested group, and a third kid has a value and no
 * widget at all. Page 1 keeps PAGE1VALUE. PAGE2NESTED and HIDDENVALUE belong to no selected page.
 */
async function buildNestedFormPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const { context } = doc;
  const page1 = doc.addPage([200, 200]);
  const page2 = doc.addPage([200, 200]);

  const rootRef = context.nextRef();
  const firstRef = context.nextRef();
  const groupRef = context.nextRef();
  const nestedRef = context.nextRef();
  const hiddenRef = context.nextRef();

  context.assign(
    rootRef,
    context.obj({ FT: 'Tx', T: PDFString.of('Customer'), Kids: [firstRef, groupRef, hiddenRef] }),
  );
  context.assign(
    firstRef,
    context.obj({
      Type: 'Annot',
      Subtype: 'Widget',
      Parent: rootRef,
      T: PDFString.of('First'),
      V: PDFString.of('PAGE1VALUE'),
      Rect: [20, 100, 180, 120],
      F: 4,
      P: page1.ref,
    }),
  );
  context.assign(
    groupRef,
    context.obj({ T: PDFString.of('Address'), Parent: rootRef, Kids: [nestedRef] }),
  );
  context.assign(
    nestedRef,
    context.obj({
      Type: 'Annot',
      Subtype: 'Widget',
      Parent: groupRef,
      T: PDFString.of('Line'),
      V: PDFString.of('PAGE2NESTED'),
      Rect: [20, 60, 180, 80],
      F: 4,
      P: page2.ref,
    }),
  );
  context.assign(
    hiddenRef,
    context.obj({ T: PDFString.of('Hidden'), Parent: rootRef, V: PDFString.of('HIDDENVALUE') }),
  );
  page1.node.set(PDFName.of('Annots'), context.obj([firstRef]));
  page2.node.set(PDFName.of('Annots'), context.obj([nestedRef]));
  doc.catalog.set(PDFName.of('AcroForm'), context.obj({ Fields: [rootRef] }));

  return doc.save();
}

/**
 * Every object in a PDF as text, with stream contents decoded and hex strings read as text, so
 * a marker is found in a dictionary, in a string, or in a compressed content stream.
 */
async function pdfObjectText(bytes: Uint8Array): Promise<string> {
  const doc = await PDFDocument.load(bytes);
  const text = doc.context
    .enumerateIndirectObjects()
    .map(([, object]) => {
      if (!(object instanceof PDFRawStream)) return object.toString();
      let decoded = '';
      try {
        decoded = Buffer.from(decodePDFRawStream(object).decode()).toString('latin1');
      } catch {
        decoded = '';
      }
      return `${object.toString()}\n${decoded}`;
    })
    .join('\n');
  return text.replace(/<([0-9A-Fa-f]+)>/g, (_, hex: string) =>
    Buffer.from(hex, 'hex').toString('latin1'),
  );
}

describe('extractPdfPages with a form field shared across pages', () => {
  it('leaves out a sibling field value from an unselected page', async () => {
    const output = await extractPdfPages(await buildSharedParentFormPdf(), [1]);
    const text = await pdfObjectText(output);

    assert.equal(text.includes('PAGE2SECRET'), false);
    assert.equal(text.includes('PAGE2TEXT'), false);
  });

  it('keeps the selected page content and its own field value', async () => {
    const output = await extractPdfPages(await buildSharedParentFormPdf(), [1]);
    const text = await pdfObjectText(output);

    assert.equal((await PDFDocument.load(output)).getPageCount(), 1);
    assert.equal(text.includes('PAGE1KEEP'), true);
    assert.equal(text.includes('PAGE1VALUE'), true);
  });

  it('keeps the selected widget linked to its parent, without the unselected kid', async () => {
    const output = await PDFDocument.load(await extractPdfPages(await buildSharedParentFormPdf(), [1]));
    const annots = output.getPage(0).node.Annots();
    assert.equal(annots?.size(), 1);

    const widget = output.context.lookup(annots?.get(0), PDFDict);
    const parent = output.context.lookup(widget?.get(PDFName.of('Parent')), PDFDict);
    const kids = parent?.lookup(PDFName.of('Kids'), PDFArray);
    assert.equal(kids?.size(), 1);
  });

  it('drops a nested group and a widget-less value that only unselected pages reach', async () => {
    const output = await extractPdfPages(await buildNestedFormPdf(), [1]);
    const text = await pdfObjectText(output);

    assert.equal(text.includes('PAGE2NESTED'), false);
    assert.equal(text.includes('HIDDENVALUE'), false);
    assert.equal(text.includes('PAGE1VALUE'), true);
  });

  it('keeps page 2 fields when only page 2 is selected', async () => {
    const output = await extractPdfPages(await buildSharedParentFormPdf(), [2]);
    const text = await pdfObjectText(output);

    assert.equal(text.includes('PAGE2SECRET'), true);
    assert.equal(text.includes('PAGE1VALUE'), false);
    assert.equal(text.includes('PAGE1KEEP'), false);
  });
});
