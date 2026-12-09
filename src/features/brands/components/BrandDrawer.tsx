import { zodResolver } from "@hookform/resolvers/zod";
import { FileText, Folder, ImageUp, UserPlus, Users } from "lucide-react";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/toast-context";
import { CreateLoginDialog } from "@/features/accounts/components/CreateLoginDialog";
import { ResetPasswordButton } from "@/features/accounts/components/ResetPasswordButton";
import { MessageButton } from "@/features/messages/components/MessageButton";
import { AdminBrandServices } from "@/features/services/components/AdminBrandServices";
import {
  useBrand,
  useBrandMembers,
  useBrandNotes,
  useUpdateBrand,
  useUploadBrandLogo,
  type Brand,
} from "../api";
import { brandNotesSchema, type BrandNotesInput, type BrandNotesValues } from "../schemas";
import { BrandForm } from "./BrandForm";
import { industryLabel } from "../format";
import { BrandLogo } from "./parts";

type Props = { id: string | null; onClose: () => void };

export function BrandDrawer({ id, onClose }: Props) {
  const brand = useBrand(id);
  return (
    <Dialog
      variant="drawer"
      title={brand.data?.name ?? "Brand"}
      open={Boolean(id)}
      onOpenChange={(open) => !open && onClose()}
    >
      {brand.isPending ? (
        <div role="status" aria-label="Loading brand" className="space-y-3">
          <Skeleton className="h-14" />
          <Skeleton className="h-40" />
        </div>
      ) : brand.isError ? (
        <EmptyState
          title="Could not load this brand."
          action={
            <Button variant="outline" size="sm" onClick={() => brand.refetch()}>
              Try again
            </Button>
          }
        />
      ) : (
        <BrandDetail key={brand.data.id} brand={brand.data} />
      )}
    </Dialog>
  );
}

function BrandDetail({ brand }: { brand: Brand }) {
  const [tab, setTab] = useState("profile");
  return (
    <div className="space-y-5">
      <LogoRow brand={brand} />
      <Tabs
        label="Brand sections"
        value={tab}
        onValueChange={setTab}
        tabs={[
          { value: "profile", label: "Profile", content: <ProfileTab brand={brand} /> },
          { value: "members", label: "Members", content: <MembersTab brand={brand} /> },
          { value: "notes", label: "Notes", content: <NotesTab id={brand.id} /> },
          {
            value: "projects",
            label: "Projects",
            content: <EmptyState icon={Folder} title="Projects will show here." />,
          },
          {
            value: "invoices",
            label: "Invoices",
            content: <EmptyState icon={FileText} title="Invoices will show here." />,
          },
          {
            value: "services",
            label: "Services",
            content: <AdminBrandServices brandId={brand.id} />,
          },
        ]}
      />
    </div>
  );
}

function LogoRow({ brand }: { brand: Brand }) {
  const input = useRef<HTMLInputElement>(null);
  const upload = useUploadBrandLogo(brand.id);
  const toast = useToast();
  return (
    <div className="flex items-center gap-4">
      <BrandLogo brand={brand} size="lg" />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <StatusBadge status={brand.status as "active"} />
          <span>
            {industryLabel(brand.industry)}
            {brand.city ? ` · ${brand.city}` : ""}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="quiet"
            size="sm"
            loading={upload.isPending}
            onClick={() => input.current?.click()}
          >
            <ImageUp aria-hidden="true" className="size-4" />
            Upload logo
          </Button>
          <MessageButton brandId={brand.id} />
        </div>
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          tabIndex={-1}
          aria-label="Logo file"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            if (file.size > 2 * 1024 * 1024) {
              toast("Logo must be under 2 MB.", "danger");
              return;
            }
            upload.mutate(file, {
              onSuccess: () => toast("Logo updated", "success"),
              onError: () => toast("Could not upload the logo. Use PNG, JPG or WebP.", "danger"),
            });
          }}
        />
      </div>
    </div>
  );
}

function ProfileTab({ brand }: { brand: Brand }) {
  const update = useUpdateBrand(brand.id);
  const toast = useToast();
  return (
    <BrandForm
      key={brand.updated_at}
      brand={brand}
      submitLabel="Save"
      pending={update.isPending}
      onSubmit={(values) =>
        update.mutate(values, {
          onSuccess: () => toast("Brand saved", "success"),
          onError: () => toast("Could not save the brand. Try again.", "danger"),
        })
      }
    />
  );
}

function MembersTab({ brand }: { brand: Brand }) {
  const members = useBrandMembers(brand.id);
  return (
    <div className="space-y-4">
      <CreateLoginDialog
        target={{ role: "brand", brandId: brand.id, brandName: brand.name }}
        trigger={
          <Button variant="outline" fullWidth>
            <UserPlus aria-hidden="true" className="size-4" />
            Add member
          </Button>
        }
      />
      {members.isPending ? (
        <div role="status" aria-label="Loading members" className="space-y-2">
          <Skeleton className="h-11" />
          <Skeleton className="h-11" />
        </div>
      ) : members.isError ? (
        <EmptyState
          title="Could not load members."
          action={
            <Button variant="outline" size="sm" onClick={() => members.refetch()}>
              Try again
            </Button>
          }
        />
      ) : members.data.length === 0 ? (
        <EmptyState icon={Users} title="No members yet." />
      ) : (
        <ul className="divide-y divide-border rounded-md border border-border">
          {members.data.map((m) => (
            <li key={m.user_id} className="space-y-1 p-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="min-w-0 truncate font-semibold">{m.full_name ?? m.email}</span>
                <StatusBadge status={m.status} />
              </div>
              <p className="truncate text-xs text-muted">
                {m.email} · {m.member_role === "owner" ? "Owner" : "Member"}
                {m.must_change_password ? " · has not changed temp password" : ""}
              </p>
              <ResetPasswordButton userId={m.user_id} who={m.full_name ?? m.email} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function NotesTab({ id }: { id: string }) {
  const notes = useBrandNotes(id);
  if (notes.isPending) return <Skeleton className="h-32" />;
  if (notes.isError) {
    return (
      <EmptyState
        title="Could not load notes."
        action={
          <Button variant="outline" size="sm" onClick={() => notes.refetch()}>
            Try again
          </Button>
        }
      />
    );
  }
  return <NotesForm id={id} initial={notes.data} />;
}

function NotesForm({ id, initial }: { id: string; initial: string }) {
  const update = useUpdateBrand(id);
  const toast = useToast();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<BrandNotesInput, unknown, BrandNotesValues>({
    resolver: zodResolver(brandNotesSchema),
    defaultValues: { notes_internal: initial },
  });
  const onSubmit = handleSubmit((v) =>
    update.mutate(v, {
      onSuccess: () => {
        reset({ notes_internal: v.notes_internal ?? "" });
        toast("Notes saved", "success");
      },
      onError: () => toast("Could not save the notes. Try again.", "danger"),
    }),
  );
  return (
    <form noValidate onSubmit={onSubmit} className="space-y-4">
      <Field
        label="Internal notes"
        hint="Admin only. Brands never see these."
        error={errors.notes_internal?.message}
      >
        {(c) => <Textarea {...c} {...register("notes_internal")} rows={8} maxLength={8000} />}
      </Field>
      <Button
        type="submit"
        variant="solid"
        fullWidth
        loading={update.isPending}
        disabled={!isDirty}
      >
        Save notes
      </Button>
    </form>
  );
}
