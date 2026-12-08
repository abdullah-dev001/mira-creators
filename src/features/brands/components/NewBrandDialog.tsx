import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { useToast } from "@/components/ui/toast-context";
import { useCreateBrand } from "../api";
import { BrandForm } from "./BrandForm";

export function NewBrandDialog({ onCreated }: { onCreated: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const create = useCreateBrand();
  const toast = useToast();
  return (
    <Dialog
      title="New brand"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button variant="solid" fullWidth className="sm:w-auto">
          <Plus aria-hidden="true" className="size-4" />
          New brand
        </Button>
      }
    >
      <BrandForm
        submitLabel="Create brand"
        pending={create.isPending}
        onSubmit={(values) =>
          create.mutate(values, {
            onSuccess: (b) => {
              toast("Brand created", "success");
              setOpen(false);
              onCreated(b.id);
            },
            onError: () => toast("Could not create the brand. Try again.", "danger"),
          })
        }
      />
    </Dialog>
  );
}
