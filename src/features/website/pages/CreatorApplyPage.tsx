import { zodResolver } from "@hookform/resolvers/zod";
import { useCallback, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/Button";
import { Field, FieldError } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { CREATOR_WHATSAPP_URL } from "@/lib/constants";
import { useDocumentMeta } from "@/lib/useDocumentMeta";
import { FormPage, FormSuccess, Honeypot, SubmitError } from "../forms/FormPage";
import {
  creatorApplicationSchema,
  FOLLOWER_RANGES,
  NICHES,
  type CreatorApplicationInput,
  type CreatorApplicationValues,
} from "../forms/shared";
import { useFormSubmit } from "../forms/submit";
import { Turnstile, type TurnstileHandle } from "../forms/Turnstile";
import { STATIC_PAGES } from "../static-pages";

export function Component() {
  const meta = STATIC_PAGES["/creators/apply"];
  useDocumentMeta(meta.title, meta.description);
  const [token, setToken] = useState<string | null>(null);
  const [honeypot, setHoneypot] = useState("");
  const [needsCheck, setNeedsCheck] = useState(false);
  const turnstile = useRef<TurnstileHandle>(null);
  const { state, send } = useFormSubmit("submit-creator-application");

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CreatorApplicationInput, unknown, CreatorApplicationValues>({
    resolver: zodResolver(creatorApplicationSchema),
    defaultValues: { niches: [] },
  });

  const onToken = useCallback((t: string | null) => {
    setToken(t);
    if (t) setNeedsCheck(false);
  }, []);

  async function submit(values: CreatorApplicationValues) {
    if (!token) return setNeedsCheck(true);
    const ok = await send(values, token, honeypot);
    if (!ok) turnstile.current?.reset(); // a token works once
  }

  return (
    <FormPage
      eyebrow="For creators"
      title="Join Mira as a creator."
      lead="Fashion, lawn, beauty and skincare creators across Pakistan. Get paid brand campaigns, clear briefs and your full fee."
      steps={[
        "Tell us about you and your account.",
        "We look at your content and engagement, then message you on WhatsApp.",
        "When a campaign fits you, we send the brief and the fee before you say yes.",
      ]}
      whatsappUrl={CREATOR_WHATSAPP_URL}
    >
      {state.status === "sent" ? (
        <FormSuccess
          title="Thanks, we have your application."
          body="We review every profile and message you on WhatsApp if we have a campaign that fits."
          whatsappUrl={CREATOR_WHATSAPP_URL}
        />
      ) : (
        <form noValidate onSubmit={(e) => handleSubmit(submit)(e)} className="relative space-y-4">
          <h2 className="text-title text-aubergine">About you</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" error={errors.full_name?.message}>
              {(c) => (
                <Input {...c} {...register("full_name")} autoComplete="name" maxLength={120} />
              )}
            </Field>
            <Field label="City" error={errors.city?.message}>
              {(c) => (
                <Input
                  {...c}
                  {...register("city")}
                  autoComplete="address-level2"
                  maxLength={80}
                />
              )}
            </Field>
            <Field label="Instagram" hint="@username" error={errors.instagram_handle?.message}>
              {(c) => (
                <Input
                  {...c}
                  {...register("instagram_handle")}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={120}
                />
              )}
            </Field>
            <Field label="TikTok (optional)" hint="@username" error={errors.tiktok_handle?.message}>
              {(c) => (
                <Input
                  {...c}
                  {...register("tiktok_handle")}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={120}
                />
              )}
            </Field>
          </div>
          <Field label="Followers (your biggest account)" error={errors.followers?.message}>
            {(c) => (
              <Select {...c} {...register("followers")} defaultValue="">
                <option value="" disabled>
                  Choose one
                </option>
                {FOLLOWER_RANGES.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </Select>
            )}
          </Field>
          <fieldset aria-describedby={errors.niches ? "niches-error" : undefined}>
            <legend className="text-[13px] font-semibold text-text">What do you post about?</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {NICHES.map((n) => (
                <label key={n} className="cursor-pointer">
                  <input type="checkbox" value={n} {...register("niches")} className="peer sr-only" />
                  <span className="inline-flex min-h-11 items-center rounded-full border-[1.5px] border-line px-4 text-[14px] font-medium text-aubergine transition-colors peer-checked:border-aubergine peer-checked:bg-aubergine peer-checked:text-cream peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-aubergine">
                    {n}
                  </span>
                </label>
              ))}
            </div>
            <FieldError id="niches-error" className="mt-1.5">
              {errors.niches?.message}
            </FieldError>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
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
            <Field label="Email (optional)" error={errors.email?.message}>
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
          </div>
          <Field
            label="Anything else? (optional)"
            hint="Brands you have worked with, languages, what you love making."
            error={errors.message?.message}
          >
            {(c) => <Textarea {...c} {...register("message")} rows={3} maxLength={1000} />}
          </Field>
          <Honeypot value={honeypot} onChange={setHoneypot} />
          <Turnstile ref={turnstile} action="creator_apply" onToken={onToken} />
          {needsCheck && (
            <p role="alert" className="text-[13px] text-danger">
              Please complete the check above.
            </p>
          )}
          <Button type="submit" size="lg" fullWidth loading={state.status === "sending"}>
            Send application
          </Button>
          <SubmitError
            message={state.status === "error" ? state.message : undefined}
            whatsappUrl={CREATOR_WHATSAPP_URL}
          />
        </form>
      )}
    </FormPage>
  );
}
