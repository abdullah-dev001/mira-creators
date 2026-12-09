/**
 * Email sign-in features (forgot password, reset link). OFF until custom SMTP (Resend) is set in
 * Supabase Auth: the built-in mailer reaches only the team and about 2 emails an hour.
 * Turn on with VITE_EMAIL_AUTH_ENABLED=true in Vercel (see docs/LAUNCH.md).
 */
export const EMAIL_AUTH_ENABLED = import.meta.env.VITE_EMAIL_AUTH_ENABLED === "true";
