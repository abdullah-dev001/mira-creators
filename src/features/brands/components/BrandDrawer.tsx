import { zodResolver } from "@hookform/resolvers/zod";
import { Folder, ImageUp, UserMinus, UserPlus, Users } from "lucide-react";
import { Link } from "react-router";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { LoadMore } from "@/components/ui/LoadMore";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/toast-context";
import { CreateLoginDialog } from "@/features/accounts/components/CreateLoginDialog";
import { useRemoveBrandMember } from "@/features/accounts/api";
import { AccountStatusButton } from "@/features/accounts/components/AccountStatusButton";
import { ResetPasswordButton } from "@/features/accounts/components/ResetPasswordButton";
import { InvoicesPanel } from "@/features/money/components/InvoicesPanel";
import { useProjects } from "@/features/projects/api";
import { serviceName } from "@/features/projects/format";
import { flatRows } from "@/lib/pagination";
import { MessageButton } from "@/features/messages/components/MessageButton";
import { AdminBrandServices } from "@/features/services/components/AdminBrandServices";
import {
  useBrand,
  useBrandLead,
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
          { value: "projects", label: "Projects", content: <ProjectsTab brandId={brand.id} /> },
          { value: "invoices", label: "Invoices", content: <InvoicesPanel brandId={brand.id} /> },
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

/** The brand's projects (newest activity first), linking to each project page. */
function ProjectsTab({ brandId }: { brandId: string }) {
  const projects = useProjects({ services: "all", brandId, status: "all", stage: "all" });
  const rows = flatRows(projects.data);
  if (projects.isPending) return <Skeleton className="h-24" />;
  if (projects.isError) {
    return (
      <EmptyState
        title="Could not load projects."
        action={
          <Button variant="outline" size="sm" onClick={() => projects.refetch()}>
            Try again
          </Button>
        }
      />
    );
  }
  if (rows.length === 0) return <EmptyState icon={Folder} title="No projects for this brand yet." />;
  return (
    <ul className="divide-y divide-border rounded-md border border-border">
      {rows.map((p) => (
        <li key={p.id}>
          <Link
            to={`/app/admin/projects/${p.id}`}
            className="flex min-h-12 items-center justify-between gap-3 p-3 text-sm hover:bg-inset"
          >
            <span className="min-w-0">
              <span className="block truncate font-semibold">{p.title}</span>
              <span className="block text-xs text-muted">{serviceName(p.service_key)}</span>
            </span>
            <StatusBadge status={p.status} />
          </Link>
        </li>
      ))}
      <li>
        <LoadMore {...projects} />
      </li>
    </ul>
  );
}

function MembersTab({ brand }: { brand: Brand }) {
  const members = useBrandMembers(brand.id);
  const lead = useBrandLead(brand.id);
  const remove = useRemoveBrandMember(brand.id);
  const toast = useToast();
  return (
    <div className="space-y-4">
      <CreateLoginDialog
        // First member: prefilled from the lead this brand was converted from.
        defaults={
          members.data?.length === 0 && lead.data
            ? { full_name: lead.data.name, email: lead.data.email ?? "" }
            : undefined
        }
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
              <div className="flex flex-wrap items-center gap-1">
                <ResetPasswordButton userId={m.user_id} who={m.full_name ?? m.email} />
                <AccountStatusButton
                  userId={m.user_id}
                  who={m.full_name ?? m.email}
                  status={m.status}
                />
                <ConfirmButton
                  title={`Remove ${m.full_name ?? m.email} from ${brand.name}?`}
                  description="They no longer see this brand. If they have no other brand, their login is suspended at once."
                  confirmLabel="Remove"
                  onConfirm={() =>
                    remove.mutateAsync(m.user_id).then(() => toast("Member removed", "success"))
                  }
                  trigger={
                    <Button variant="quiet" size="sm" aria-label={`Remove ${m.full_name ?? m.email}`}>
                      <UserMinus aria-hidden="true" className="size-4" />
                      Remove
                    </Button>
                  }
                />
              </div>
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
