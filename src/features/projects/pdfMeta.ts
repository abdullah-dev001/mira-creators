import { PDFDict, PDFDocument, PDFName, PDFStream } from "pdf-lib";

/** What every PDF that leaves Mira says about itself. */
export const NEUTRAL_PDF_META = "Mira Creators";

const NEUTRAL_DATE = new Date("2000-01-01T00:00:00Z");

/**
 * Same PDF without author / creator / title / producer / XMP metadata (D-14 spirit:
 * nothing in a file a brand downloads may point to the creator). Pages are copied into a
 * fresh document (no old Info, XMP or orphaned objects) and neutral values are set.
 * Encrypted PDFs are refused: they cannot be cleaned.
 */
export async function stripPdfMetadata(input: Blob | ArrayBuffer | Uint8Array): Promise<Blob> {
  const bytes =
    input instanceof Blob ? new Uint8Array(await input.arrayBuffer()) : new Uint8Array(input);
  let src: PDFDocument;
  try {
    src = await PDFDocument.load(bytes, { updateMetadata: false });
  } catch {
    throw new Error("type");
  }
  // XMP streams can hang off pages, images, fonts and forms: drop them all first.
  for (const [, obj] of src.context.enumerateIndirectObjects()) {
    const dict = obj instanceof PDFStream ? obj.dict : obj instanceof PDFDict ? obj : null;
    dict?.delete(PDFName.of("Metadata"));
    dict?.delete(PDFName.of("PieceInfo"));
  }
  // A fresh document holds only what the pages reference: the old Info dictionary,
  // catalog XMP and any orphaned objects are left behind.
  const doc = await PDFDocument.create({ updateMetadata: false });
  const pages = await doc.copyPages(src, src.getPageIndices());
  for (const page of pages) doc.addPage(page);
  doc.setTitle(NEUTRAL_PDF_META);
  doc.setAuthor(NEUTRAL_PDF_META);
  doc.setSubject(NEUTRAL_PDF_META);
  doc.setKeywords([]);
  doc.setCreator(NEUTRAL_PDF_META);
  doc.setProducer(NEUTRAL_PDF_META);
  doc.setCreationDate(NEUTRAL_DATE);
  doc.setModificationDate(NEUTRAL_DATE);
  const out = await doc.save();
  return new Blob([out as Uint8Array<ArrayBuffer>], { type: "application/pdf" });
}
