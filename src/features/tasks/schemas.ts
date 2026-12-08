import { z } from "zod";
import { drivePreviewUrl, isDriveUrl } from "@/features/projects/files";

/** Same hosts the database accepts in creator_add_post_link. */
const POST_HOST =
  /^(www\.|m\.|vm\.|vt\.)?(instagram\.com|tiktok\.com|youtube\.com|youtu\.be|facebook\.com|fb\.watch)$/;

export function isPostUrl(value: string) {
  if (value.length > 500 || /\s/.test(value) || !value.startsWith("https://")) return false;
  try {
    return POST_HOST.test(new URL(value).hostname.toLowerCase());
  } catch {
    return false;
  }
}

const note = z.string().trim().max(1000, "Keep the note under 1000 characters.");

export const driveDraftSchema = z.object({
  url: z
    .string()
    .trim()
    .refine(isDriveUrl, "Paste a Google Drive link (https://drive.google.com/…).")
    .refine((v) => drivePreviewUrl(v) !== null, "Use the link of one file, not a folder."),
  note,
});
export type DriveDraftValues = z.infer<typeof driveDraftSchema>;

export const fileNoteSchema = z.object({ note });

export const postLinkSchema = z.object({
  url: z
    .string()
    .trim()
    .refine(isPostUrl, "Paste the https link of your live Instagram, TikTok, YouTube or Facebook post."),
});
export type PostLinkValues = z.infer<typeof postLinkSchema>;
