// File rules for deliverables. Videos never go to Supabase: they are Google Drive links (D-14).
// The database checks the same rules again (path, type from the stored object, Drive-only links).

export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export const FILE_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
} as const;
export type FileMime = keyof typeof FILE_TYPES;

export const ACCEPT = Object.keys(FILE_TYPES).join(",");

/** The real type from the first bytes; the browser's `file.type` is only a guess from the name. */
export function sniffMime(bytes: Uint8Array): FileMime | null {
  const starts = (...sig: number[]) => sig.every((b, i) => bytes[i] === b);
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (starts(0x25, 0x50, 0x44, 0x46, 0x2d)) return "application/pdf";
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

export async function readMime(file: Blob) {
  return sniffMime(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
}

/** "../My Reel (v2)!!.PNG" → "My Reel (v2).PNG": only safe characters, max 120. */
export function sanitizeFileName(name: string) {
  const base = name.split(/[\\/]/).pop() ?? "";
  const clean = base
    .normalize("NFKD")
    .replace(/[^A-Za-z0-9 ._()-]/g, "")
    .replace(/\.{2,}/g, ".")
    .replace(/^[.\s]+/, "")
    .trim()
    .slice(-120);
  return clean || "file";
}

const DRIVE_URL = /^https:\/\/(drive|docs)\.google\.com\/[A-Za-z0-9/_?=&.%#-]+$/;

/** Only https links on drive.google.com / docs.google.com (same rule as the database). */
export function isDriveUrl(value: string) {
  if (value.length > 500 || !DRIVE_URL.test(value)) return false;
  try {
    const url = new URL(value);
    return url.hostname === "drive.google.com" || url.hostname === "docs.google.com";
  } catch {
    return false;
  }
}

/** Drive preview embed for a file link, or null when the link is not a single Drive file. */
export function drivePreviewUrl(value: string) {
  if (!isDriveUrl(value)) return null;
  const url = new URL(value);
  if (url.hostname !== "drive.google.com") return null;
  const id = url.pathname.match(/^\/file\/d\/([A-Za-z0-9_-]+)/)?.[1] ?? url.searchParams.get("id");
  return id && /^[A-Za-z0-9_-]+$/.test(id)
    ? `https://drive.google.com/file/d/${id}/preview`
    : null;
}

/** Draws the image on a canvas (max 2000 px). The re-encoded file carries no EXIF / GPS / camera data. */
async function drawImage(file: Blob) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return { canvas, ctx };
}

const toBlob = (canvas: HTMLCanvasElement, mime: string) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), mime, 0.86),
  );

/** Same picture, same type, without metadata (anything a brand may see goes through this). */
export async function stripImageMetadata(file: Blob, mime: Exclude<FileMime, "application/pdf">) {
  const { canvas } = await drawImage(file);
  return toBlob(canvas, mime);
}

/** Creator sample for a brand shortlist: metadata removed, "Mira." burned in bottom-right, WebP. */
export async function watermarkSample(file: Blob): Promise<Blob> {
  const { canvas, ctx } = await drawImage(file);
  const size = Math.max(20, Math.round(canvas.width / 9));
  ctx.font = `600 ${size}px "Fraunces Variable", serif`;
  ctx.textAlign = "right";
  ctx.textBaseline = "bottom";
  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  ctx.strokeStyle = "rgba(0, 0, 0, 0.25)";
  ctx.lineWidth = Math.max(1, size / 20);
  const pad = size * 0.45;
  ctx.strokeText("Mira.", canvas.width - pad, canvas.height - pad);
  ctx.fillText("Mira.", canvas.width - pad, canvas.height - pad);
  return toBlob(canvas, "image/webp");
}

/** Draws a diagonal "MIRA PREVIEW" pattern over an image and returns a JPEG. */
export async function watermarkImage(file: Blob): Promise<Blob> {
  const { canvas, ctx } = await drawImage(file);
  const size = Math.max(18, Math.round(canvas.width / 16));
  ctx.font = `700 ${size}px "DM Sans Variable", sans-serif`;
  ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
  ctx.strokeStyle = "rgba(0, 0, 0, 0.25)";
  ctx.lineWidth = Math.max(1, size / 18);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(-Math.PI / 6);
  const diagonal = Math.hypot(canvas.width, canvas.height);
  for (let y = -diagonal / 2; y < diagonal / 2; y += size * 3.5) {
    for (let x = -diagonal / 2; x < diagonal / 2; x += size * 9) {
      ctx.strokeText("MIRA PREVIEW", x, y);
      ctx.fillText("MIRA PREVIEW", x, y);
    }
  }
  return toBlob(canvas, "image/jpeg");
}

/** PDF without author / creator / XMP metadata (pdf-lib loads only when a PDF is uploaded). */
export async function stripPdf(file: Blob): Promise<Blob> {
  const { stripPdfMetadata } = await import("./pdfMeta");
  return stripPdfMetadata(file);
}
