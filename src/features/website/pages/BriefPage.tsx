import { zodResolver } from "@hookform/resolvers/zod";
import { useCallback, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useSearchParams } from "react-router";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { BRAND_WHATSAPP_URL } from "@/lib/constants";
import { useDocumentMeta } from "@/lib/useDocumentMeta";
import { FormPage, FormSuccess, Honeypot, SubmitError } from "../forms/FormPage";
import {
  BUDGET_RANGES,
  briefSchema,
  SERVICE_OPTIONS,
  TIMELINES,
  type BriefInput,
  type BriefValues,
} from "../forms/shared";
import { useFormSubmit } from "../forms/submit";
import { Turnstile, type TurnstileHandle } from "../forms/Turnstile";
import { STATIC_PAGES } from "../static-pages";

/** /services/<slug> → service_key, so "?service=ugc-videos" preselects the service. */
const SLUG_TO_SERVICE: Record<string, BriefInput["service_key"]> = {
  "influencer-marketing": "influencer",
  "social-media-management": "smm",
  "ugc-videos": "ugc",
  "ai-automation": "ai_automation",
  "shopify-store-setup": "shopify",
  "web-development": "web_dev",
  "app-development": "app_dev",
};

export function Component() {
  const meta = STATIC_PAGES["/brief"];
  useDocumentMeta(meta.title, meta.description);
  const [params] = useSearchParams();
  const [token, setToken] = useState<string | null>(null);
  const [honeypot, setHoneypot] = useState("");
  const [needsCheck, setNeedsCheck] = useState(false);
  const turnstile = useRef<TurnstileHandle>(null);
  const { state, send } = useFormSubmit("submit-lead");

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<BriefInput, unknown, BriefValues>({
    resolver: zodResolver(briefSchema),
    defaultValues: { service_key: SLUG_TO_SERVICE[params.get("service") ?? ""] ?? "" },
  });

  const onToken = useCallback((t: string | null) => {
    setToken(t);
    if (t) setNeedsCheck(false);
  }, []);

  async function submit(values: BriefValues) {
    if (!token) return setNeedsCheck(true);
    const ok = await send(values, token, honeypot);
    if (!ok) turnstile.current?.reset(); // a token works once
  }

  return (
    <FormPage
      eyebrow="For brands"
      title="Send us your brief."
      lead="Tell us about your brand and your next launch. We reply on WhatsApp within one working day with a creator plan and a clear proposal."
      steps={[
        "Fill in the brief. It takes about two minutes.",
        "We message you on WhatsApp to ask anything we need.",
        "You get a creator plan with creator fees and our fee shown separately.",
      ]}
      whatsappUrl={BRAND_WHATSAPP_URL}
    >
      {state.status === "sent" ? (
        <FormSuccess
          title="Thanks, we have your brief."
          body="We'll message you on WhatsApp within one working day. Need us sooner? Send us a message."
          whatsappUrl={BRAND_WHATSAPP_URL}
        />
      ) : (
        <form noValidate onSubmit={(e) => handleSubmit(submit)(e)} className="relative space-y-4">
          <h2 className="text-title text-aubergine">Your brief</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Your name" error={errors.name?.message}>
              {(c) => <Input {...c} {...register("name")} autoComplete="name" maxLength={120} />}
            </Field>
            <Field label="Brand name" error={errors.company?.message}>
              {(c) => (
                <Input {...c} {...register("company")} autoComplete="organization" maxLength={120} />
              )}
            </Field>
            <Field label="Email" error={errors.email?.message}>
              {(c) => (
                <Input
                  {...c}
                  {...register("email")}
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  maxLength={254}
                />
              )}
            </Field>
            <Field label="WhatsApp number" hint="e.g. 0300 1234567" error={errors.phone?.message}>
              {(c) => (
                <Input
                  {...c}
                  {...register("phone")}
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  maxLength={30}
                />
              )}
            </Field>
          </div>
          <Field label="Service" error={errors.service_key?.message}>
            {(c) => (
              <Select {...c} {...register("service_key")}>
                <option value="">Not sure yet</option>
                {SERVICE_OPTIONS.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Budget range" error={errors.budget_range?.message}>
              {(c) => (
                <Select {...c} {...register("budget_range")}>
                  <option value="">Choose one</option>
                  {BUDGET_RANGES.map((b) => (
                    <option key={b}>{b}</option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Launch date" error={errors.launch_date?.message}>
              {(c) => (
                <Select {...c} {...register("launch_date")}>
                  <option value="">Choose one</option>
                  {TIMELINES.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </Select>
              )}
            </Field>
          </div>
          <Field
            label="Message (optional)"
            hint="Product, collection, cities, anything we should know."
            error={errors.message?.message}
          >
            {(c) => <Textarea {...c} {...register("message")} rows={4} maxLength={2000} />}
          </Field>
          <Honeypot value={honeypot} onChange={setHoneypot} />
          <Turnstile ref={turnstile} action="brief" onToken={onToken} />
          {needsCheck && (
            <p role="alert" className="text-[13px] text-danger">
              Please complete the check above.
            </p>
          )}
          <Button type="submit" size="lg" fullWidth loading={state.status === "sending"}>
            Send brief
          </Button>
          <SubmitError
            message={state.status === "error" ? state.message : undefined}
            whatsappUrl={BRAND_WHATSAPP_URL}
          />
        </form>
      )}
    </FormPage>
  );
}
