import { z } from "zod";
import { MAX_ATTACHMENTS, MESSAGE_MAX } from "./format";

/** Composer input; the database checks the same limits again. */
export const sendMessageSchema = z
  .object({
    body: z.string().max(MESSAGE_MAX, "too-long"),
    files: z.array(z.instanceof(File)).max(MAX_ATTACHMENTS, "too-many"),
  })
  .refine((v) => v.body.trim().length > 0 || v.files.length > 0, { message: "empty" });
