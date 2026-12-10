import { z } from "zod";
import { ADMIN_REPLY_MAX, POST_MAX, REPLY_MAX, isHttpsUrl } from "./format";

export const postSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Write the announcement.")
    .max(POST_MAX, `Max ${POST_MAX} characters.`),
  link_url: z
    .string()
    .trim()
    .refine((v) => v === "" || isHttpsUrl(v), "Use a full https:// link."),
  pinned: z.boolean(),
  expires_at: z
    .string()
    .refine((v) => v === "" || !Number.isNaN(new Date(v).getTime()), "Pick a valid date."),
  audience: z.enum(["everyone", "creators", "brands"]),
  cities: z.array(z.string().trim().min(1).max(80)).max(30),
  niches: z.array(z.string().trim().min(1).max(80)).max(30),
  notify_again: z.boolean(),
});
export type PostForm = z.infer<typeof postSchema>;

export const replySchema = z.string().trim().min(1, "empty").max(REPLY_MAX, "too-long");
export const adminReplySchema = z.string().trim().min(1, "empty").max(ADMIN_REPLY_MAX, "too-long");
