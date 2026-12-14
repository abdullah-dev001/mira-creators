import { ImagePlus, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Dialog } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { IconButton } from "@/components/ui/IconButton";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Switch } from "@/components/ui/Switch";
import { useToast } from "@/components/ui/toast-context";
import { CITIES, NICHES } from "@/features/creators/api";
import { cn } from "@/lib/cn";
import { useSavePost, type AdminPost } from "../api";
import { POST_MAX, audienceText, saveErrorText } from "../format";
import { postSchema, type PostForm } from "../schemas";
import { PostImage } from "./PostCard";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Leave out to write a new post. */
  post?: AdminPost | null;
};

/** datetime-local value in the browser's time zone. */
const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

const emptyForm = (post?: AdminPost | null): PostForm => ({
  body: post?.body ?? "",
  link_url: post?.link_url ?? "",
  pinned: post?.pinned ?? false,
  expires_at: toLocalInput(post?.expires_at ?? null),
  audience: post?.audience ?? "everyone",
  cities: post?.cities ?? [],
  niches: post?.niches ?? [],
  notify_again: false,
});

export function PostEditor({ open, onOpenChange, post }: Props) {
  return (
    <Dialog
      title={post ? "Edit announcement" : "New announcement"}
      open={open}
      onOpenChange={onOpenChange}
      variant="drawer"
      persistent
    >
      {/* The content unmounts when the dialog closes, so every opening starts a fresh form. */}
      <EditorForm key={post?.id ?? "new"} post={post} onDone={() => onOpenChange(false)} />
    </Dialog>
  );
}

function EditorForm({ post, onDone }: { post?: AdminPost | null; onDone: () => void }) {
  const toast = useToast();
  const save = useSavePost();
  const [id] = useState(() => post?.id ?? crypto.randomUUID());
  const [form, setForm] = useState<PostForm>(() => emptyForm(post));
  const [image, setImage] = useState<File | null | undefined>(undefined);
  const [errors, setErrors] = useState<Partial<Record<keyof PostForm, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [cityInput, setCityInput] = useState("");

  const preview = useMemo(() => (image ? URL.createObjectURL(image) : null), [image]);
  useEffect(() => () => (preview ? URL.revokeObjectURL(preview) : undefined), [preview]);

  const set = <K extends keyof PostForm>(key: K, value: PostForm[K]) =>
    setForm((f) => ({ ...f, [key]: value }));
  const toggle = (key: "cities" | "niches", value: string) =>
    setForm((f) => ({
      ...f,
      [key]: f[key].includes(value) ? f[key].filter((v) => v !== value) : [...f[key], value],
    }));

  const published = post?.status === "published";
  const creators = form.audience !== "brands";
  const cityOptions = Array.from(new Set([...CITIES.map((c) => c.toLowerCase()), ...form.cities]));

  function submit(publish: boolean) {
    const parsed = postSchema.safeParse(form);
    if (!parsed.success) {
      const next: typeof errors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof PostForm;
        next[key] ??= issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    setFormError(null);
    save.mutate(
      { id, form: parsed.data, image, currentImage: post?.image_path ?? null, publish },
      {
        onSuccess: () => {
          toast(publish ? "Published" : published ? "Saved" : "Draft saved", "success");
          onDone();
        },
        onError: (e) => setFormError(saveErrorText(e)),
      },
    );
  }

  const currentImage = image === undefined ? (post?.image_path ?? null) : null;

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        submit(false);
      }}
    >
      <Field label="Text" error={errors.body} hint="Plain text. https links become clickable.">
        {(c) => (
          <>
            <Textarea
              {...c}
              rows={6}
              value={form.body}
              onChange={(e) => set("body", e.target.value)}
              maxLength={POST_MAX + 200}
            />
            <p
              className={cn(
                "mt-1 text-right text-xs",
                form.body.length > POST_MAX ? "text-danger" : "text-muted",
              )}
            >
              {form.body.length.toLocaleString("en-IN")} / {POST_MAX.toLocaleString("en-IN")}
            </p>
          </>
        )}
      </Field>

      <Field label="Link (optional)" error={errors.link_url}>
        {(c) => (
          <Input
            {...c}
            type="url"
            inputMode="url"
            placeholder="https://"
            value={form.link_url}
            onChange={(e) => set("link_url", e.target.value)}
          />
        )}
      </Field>

      <div className="space-y-2">
        <p className="text-sm font-medium">Image (optional)</p>
        {preview || currentImage ? (
          <div className="relative">
            {preview ? (
              <img
                src={preview}
                alt="New image"
                className="max-h-60 w-full rounded-lg object-contain"
              />
            ) : (
              <PostImage path={currentImage!} />
            )}
            <IconButton
              aria-label="Remove image"
              className="absolute top-2 right-2 bg-surface"
              onClick={() => setImage(null)}
            >
              <X aria-hidden="true" className="size-4" />
            </IconButton>
          </div>
        ) : (
          <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-dashed border-border px-3 text-sm text-muted hover:bg-inset">
            <ImagePlus aria-hidden="true" className="size-4" /> Add an image (JPG, PNG, WebP)
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setImage(f);
                e.target.value = "";
              }}
            />
          </label>
        )}
        <p className="text-xs text-muted">Re-saved without location or camera data, max 5 MB.</p>
      </div>

      <Field label="Audience">
        {(c) => (
          <Select
            {...c}
            value={form.audience}
            onChange={(e) => set("audience", e.target.value as PostForm["audience"])}
          >
            <option value="everyone">Everyone (brands + creators)</option>
            <option value="creators">All creators</option>
            <option value="brands">All brands</option>
          </Select>
        )}
      </Field>

      {creators && (
        <fieldset className="space-y-3 rounded-lg border border-border p-3">
          <legend className="px-1 text-sm font-medium">Creators only in… (optional)</legend>
          <ChipGroup
            label="Cities"
            options={cityOptions}
            selected={form.cities}
            onToggle={(v) => toggle("cities", v)}
          />
          <div className="flex gap-2">
            <Input
              aria-label="Add a city"
              placeholder="Other city"
              value={cityInput}
              onChange={(e) => setCityInput(e.target.value)}
              className="min-w-0 flex-1"
            />
            <Button
              variant="outline"
              size="sm"
              disabled={!cityInput.trim()}
              onClick={() => {
                const v = cityInput.trim().toLowerCase();
                if (v && !form.cities.includes(v)) set("cities", [...form.cities, v]);
                setCityInput("");
              }}
            >
              Add
            </Button>
          </div>
          <ChipGroup
            label="Niches"
            options={NICHES}
            selected={form.niches}
            onToggle={(v) => toggle("niches", v)}
          />
          <p className="text-xs text-muted">
            {audienceText(form.audience, form.cities, form.niches)}. No filter = every creator.
          </p>
        </fieldset>
      )}

      <Switch
        label="Pin to the top"
        checked={form.pinned}
        onCheckedChange={(v) => set("pinned", v)}
      />

      <Field label="Hide after (optional)" error={errors.expires_at}>
        {(c) => (
          <Input
            {...c}
            type="datetime-local"
            value={form.expires_at}
            onChange={(e) => set("expires_at", e.target.value)}
          />
        )}
      </Field>

      {published && (
        <Checkbox
          label="Notify again (sends a new notification to everyone in the audience)"
          checked={form.notify_again}
          onChange={(e) => set("notify_again", e.target.checked)}
        />
      )}

      {formError && (
        <p role="alert" className="text-sm text-danger">
          {formError}
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
        {published ? (
          <Button type="submit" variant="solid" loading={save.isPending}>
            Save changes
          </Button>
        ) : (
          <>
            <Button
              type="submit"
              variant="outline"
              loading={save.isPending && !save.variables?.publish}
              disabled={save.isPending}
            >
              Save draft
            </Button>
            <Button
              variant="solid"
              loading={save.isPending && Boolean(save.variables?.publish)}
              disabled={save.isPending}
              onClick={() => submit(true)}
            >
              {post?.status === "unpublished" ? "Save + publish again" : "Publish"}
            </Button>
          </>
        )}
      </div>
    </form>
  );
}

function ChipGroup({
  label,
  options,
  selected,
  onToggle,
}: {
  label: string;
  options: string[];
  selected: string[];
  onToggle: (value: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className="space-y-1.5">
      <p className="text-xs font-medium text-muted">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => {
          const on = selected.includes(o);
          return (
            <button
              key={o}
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(o)}
              className={cn(
                "min-h-9 rounded-full border px-3 text-[13px] capitalize",
                on
                  ? "border-primary bg-primary text-primary-fg"
                  : "border-border text-muted hover:bg-inset",
              )}
            >
              {o}
            </button>
          );
        })}
      </div>
    </div>
  );
}
