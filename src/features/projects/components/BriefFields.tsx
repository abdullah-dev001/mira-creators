import { Checkbox } from "@/components/ui/Checkbox";
import { Field, FieldError } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { PLATFORMS, type BriefDraft, type BriefField } from "../briefs";
import { platformLabel } from "../format";

type Props = {
  fields: BriefField[];
  value: BriefDraft;
  errors: Record<string, string>;
  onChange: (value: BriefDraft) => void;
};

/** The service-specific brief inputs. Everything is optional. */
export function BriefFields({ fields, value, errors, onChange }: Props) {
  const set = (name: string, v: string | string[]) => onChange({ ...value, [name]: v });
  return (
    <div className="space-y-4">
      {fields.map((f) => {
        const text = typeof value[f.name] === "string" ? (value[f.name] as string) : "";
        if (f.type === "platforms") {
          const chosen = Array.isArray(value[f.name]) ? (value[f.name] as string[]) : [];
          return (
            <fieldset key={f.name} className="space-y-2">
              <legend className="text-[13px] font-semibold text-text">{f.label}</legend>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {PLATFORMS.map((p) => (
                  <Checkbox
                    key={p}
                    label={platformLabel(p) ?? p}
                    checked={chosen.includes(p)}
                    onChange={(e) =>
                      set(
                        f.name,
                        e.target.checked ? [...chosen, p] : chosen.filter((c) => c !== p),
                      )
                    }
                  />
                ))}
              </div>
              <FieldError>{errors[f.name]}</FieldError>
            </fieldset>
          );
        }
        return (
          <Field key={f.name} label={f.label} hint={f.hint} error={errors[f.name]}>
            {(c) =>
              f.type === "textarea" || (f.type === "list" && f.hint?.includes("line")) ? (
                <Textarea
                  {...c}
                  rows={3}
                  value={text}
                  maxLength={f.type === "list" ? 6000 : 2000}
                  onChange={(e) => set(f.name, e.target.value)}
                />
              ) : (
                <Input
                  {...c}
                  type={f.type === "date" ? "date" : "text"}
                  inputMode={f.type === "number" ? "numeric" : undefined}
                  value={text}
                  maxLength={f.type === "list" ? 2000 : 200}
                  onChange={(e) => set(f.name, e.target.value)}
                />
              )
            }
          </Field>
        );
      })}
    </div>
  );
}
