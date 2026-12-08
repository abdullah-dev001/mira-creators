import { serveForm } from "../_shared/form-handler.ts";
import { briefSchema } from "../_shared/forms.ts";

serveForm({
  name: "submit-lead",
  table: "leads",
  schema: briefSchema,
  toRow: (v, meta) => ({
    source: "website_brief",
    name: v.name,
    company: v.company,
    email: v.email,
    phone: v.phone,
    service_key: v.service_key ?? null,
    budget_range: v.budget_range ?? null,
    launch_date: v.launch_date ?? null,
    message: v.message ?? null,
    page: meta.page ?? null,
    utm: meta.utm && Object.keys(meta.utm).length ? meta.utm : null,
  }),
});
