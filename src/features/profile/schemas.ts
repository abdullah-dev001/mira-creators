import { z } from "zod";

export const profileSchema = z.object({
  full_name: z.string().trim().min(2, "Enter your name").max(120, "That name is too long"),
  phone: z
    .string()
    .trim()
    .max(30, "Use 30 characters or fewer")
    .refine((v) => v === "" || /^\+?[0-9 ()-]{7,30}$/.test(v), "Enter a phone number")
    .transform((v) => (v === "" ? null : v)),
});
export type ProfileInput = z.input<typeof profileSchema>;
export type ProfileValues = z.output<typeof profileSchema>;
