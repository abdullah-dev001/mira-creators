import { PDFDocument, PDFName } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { NEUTRAL_PDF_META, stripPdfMetadata } from "./pdfMeta";

async function pdfWithCreatorMeta() {
  const doc = await PDFDocument.create();
  doc.addPage([200, 200]).drawText("hello");
  doc.setTitle("Ayesha Khan — draft");
  doc.setAuthor("Ayesha Khan");
  doc.setSubject("@ayesha.styles");
  doc.setKeywords(["ayesha", "lawn"]);
  doc.setCreator("Canva (ayesha@example.com)");
  doc.setProducer("Ayesha's iPhone");
  const xmp = doc.context.stream("<x:xmpmeta>Ayesha Khan</x:xmpmeta>", {
    Type: "Metadata",
    Subtype: "XML",
  });
  doc.catalog.set(PDFName.of("Metadata"), doc.context.register(xmp));
  doc.getPage(0).node.set(PDFName.of("Metadata"), doc.context.register(xmp));
  return doc.save();
}

describe("stripPdfMetadata", () => {
  it("removes every creator trace and sets neutral values", async () => {
    const clean = await stripPdfMetadata(await pdfWithCreatorMeta());
    const bytes = new Uint8Array(await clean.arrayBuffer());
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });
    expect(doc.getTitle()).toBe(NEUTRAL_PDF_META);
    expect(doc.getAuthor()).toBe(NEUTRAL_PDF_META);
    expect(doc.getSubject()).toBe(NEUTRAL_PDF_META);
    expect(doc.getCreator()).toBe(NEUTRAL_PDF_META);
    expect(doc.getProducer()).toBe(NEUTRAL_PDF_META);
    expect(doc.getKeywords() ?? "").toBe("");
    expect(doc.catalog.get(PDFName.of("Metadata"))).toBeUndefined();
    expect(doc.getPage(0).node.get(PDFName.of("Metadata"))).toBeUndefined();
    expect(doc.getPageCount()).toBe(1);
    // No trace anywhere in the raw bytes either (orphaned objects are not written).
    expect(new TextDecoder("latin1").decode(bytes)).not.toMatch(/ayesha/i);
  });

  it("refuses something that is not a PDF", async () => {
    await expect(stripPdfMetadata(new TextEncoder().encode("not a pdf"))).rejects.toThrow("type");
  });
});
