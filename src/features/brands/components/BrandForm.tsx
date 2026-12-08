import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { statusLabel } from "@/components/ui/status";
import { BRAND_STATUSES, INDUSTRIES, type Brand } from "../api";
import { brandSchema, type BrandFormInput, type BrandFormValues } from "../schemas";
import { industryLabel } from "../format";

type Props = {
  brand?: Brand;
  submitLabel: string;
  pending?: boolean;
  onSubmit: (values: BrandFormValues) => void;
};

export function BrandForm({ brand, submitLabel, pending, onSubmit }: Props) {
  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<BrandFormInput, unknown, BrandFormValues>({
    resolver: zodResolver(brandSchema),
    defaultValues: {
      name: brand?.name ?? "",
      industry: (brand?.industry as BrandFormInput["industry"]) ?? "",
      city: brand?.city ?? "",
      website: brand?.website ?? "",
      instagram_url: brand?.instagram_url ?? "",
      status: (brand?.status as BrandFormInput["status"]) ?? "active",
    },
  });

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <Field label="Brand name" error={errors.name?.message}>
        {(c) => <Input {...c} {...register("name")} />}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Industry" error={errors.industry?.message}>
          {(c) => (
            <Select {...c} {...register("industry")}>
              <option value="">—</option>
              {INDUSTRIES.map((i) => (
                <option key={i} value={i}>
                  {industryLabel(i)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="City" error={errors.city?.message}>
          {(c) => <Input {...c} {...register("city")} />}
        </Field>
      </div>
      <Field label="Website" error={errors.website?.message}>
        {(c) => <Input {...c} {...register("website")} type="url" placeholder="https://" />}
      </Field>
      <Field label="Instagram" error={errors.instagram_url?.message}>
        {(c) => (
          <Input
            {...c}
            {...register("instagram_url")}
            type="url"
            placeholder="https://instagram.com/…"
          />
        )}
      </Field>
      <Field label="Status" error={errors.status?.message}>
        {(c) => (
          <Select {...c} {...register("status")}>
            {BRAND_STATUSES.map((s) => (
              <option key={s} value={s}>
                {statusLabel(s)}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Button
        type="submit"
        variant="solid"
        fullWidth
        loading={pending}
        disabled={Boolean(brand) && !isDirty}
      >
        {submitLabel}
      </Button>
    </form>
  );
}
