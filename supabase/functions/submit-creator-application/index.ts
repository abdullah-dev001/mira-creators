import { serveForm } from "../_shared/form-handler.ts";
import { creatorApplicationSchema } from "../_shared/forms.ts";

serveForm({
  name: "submit-creator-application",
  table: "creator_applications",
  schema: creatorApplicationSchema,
  toRow: (v) => ({
    full_name: v.full_name,
    city: v.city,
    instagram_handle: v.instagram_handle ?? null,
    tiktok_handle: v.tiktok_handle ?? null,
    followers: v.followers,
    niches: v.niches,
    phone: v.phone,
    email: v.email ?? null,
    message: v.message ?? null,
  }),
});
