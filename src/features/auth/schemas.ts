import { z } from "zod";

const email = z.string().trim().pipe(z.email("Enter a valid email address"));
// 72 is the longest password the server's hashing accepts.
const newPassword = z.string().min(8, "Use at least 8 characters").max(72, "Use 72 or fewer");

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password"),
});

export const signupSchema = z.object({
  role: z.enum(["brand", "creator"], "Choose brand or creator"),
  fullName: z.string().trim().min(2, "Enter your name").max(120, "That name is too long"),
  email,
  password: newPassword,
});

export const changePasswordSchema = z
  .object({ password: newPassword, confirm: z.string() })
  .refine((v) => v.password === v.confirm, {
    path: ["confirm"],
    message: "The passwords don't match",
  });

/** Profile → Change password: the current password is checked first (not on the forced first change). */
export const profilePasswordSchema = z
  .object({
    current: z.string().min(1, "Enter your current password"),
    password: newPassword,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, {
    path: ["confirm"],
    message: "The passwords don't match",
  });

export const forgotPasswordSchema = z.object({ email });

export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;
export type LoginValues = z.infer<typeof loginSchema>;
export type SignupValues = z.infer<typeof signupSchema>;
export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;
export type ProfilePasswordValues = z.infer<typeof profilePasswordSchema>;
