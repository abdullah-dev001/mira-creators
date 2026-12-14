import type { Page } from "@playwright/test";

/** A real image with no face and no EXIF: a screenshot of a plain coloured page. */
export async function makeImage(page: Page, type: "png" | "jpeg" = "jpeg"): Promise<Buffer> {
  const ctx = page.context();
  const p = await ctx.newPage();
  await p.setViewportSize({ width: 640, height: 640 });
  await p.setContent(
    `<body style="margin:0;background:linear-gradient(135deg,#e8d5c4,#6b3a5b);height:100vh;display:grid;place-items:center;font:700 48px sans-serif;color:#fff">E2E sample</body>`,
  );
  const buf = await p.screenshot({ type, ...(type === "jpeg" ? { quality: 80 } : {}) });
  await p.close();
  return buf;
}

/** A JPEG-looking file over 10 MB (JPEG header + padding). */
export function bigJpeg(mb = 12): Buffer {
  const b = Buffer.alloc(mb * 1024 * 1024, 0x20);
  b.set([0xff, 0xd8, 0xff, 0xe0], 0);
  return b;
}

/** An MP4 container header saved under an image name (renamed video). */
export function fakeMp4(): Buffer {
  const b = Buffer.alloc(64 * 1024, 0);
  b.write("\x00\x00\x00\x20ftypisom\x00\x00\x02\x00isomiso2avc1mp41", 0, "binary");
  return b;
}

/** A tiny valid PDF with an identifying author + title in its metadata. */
export function pdfWithMetadata(author: string): Buffer {
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >>",
    `<< /Author (${author}) /Title (${author} invoice) /Creator (${author}) >>`,
  ];
  let body = "%PDF-1.4\n";
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets.push(body.length);
    body += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = body.length;
  body += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) body += `${String(off).padStart(10, "0")} 00000 n \n`;
  body += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info 4 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(body, "binary");
}
