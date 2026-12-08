import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/toast-context";
import { CITIES, useCreateCreator } from "../api";

/** Only the city is needed up front: it sets the code (Lahore → LH-08). Everything else is in the drawer. */
export function NewCreatorDialog({ onCreated }: { onCreated: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [city, setCity] = useState("Lahore");
  const create = useCreateCreator();
  const toast = useToast();
  return (
    <Dialog
      title="Add creator"
      description="The creator code comes from the city and never changes."
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button variant="solid" fullWidth className="sm:w-auto">
          <Plus aria-hidden="true" className="size-4" />
          Add creator
        </Button>
      }
    >
      <form
        noValidate
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate(
            { city: city === "other" ? null : city, status: "active" },
            {
              onSuccess: (c) => {
                toast(`Creator ${c.code} added`, "success");
                setOpen(false);
                onCreated(c.id);
              },
              onError: () => toast("Could not add the creator. Try again.", "danger"),
            },
          );
        }}
      >
        <Field label="City">
          {(c) => (
            <Select {...c} value={city} onChange={(e) => setCity(e.target.value)}>
              {CITIES.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
              <option value="other">Other (code XX)</option>
            </Select>
          )}
        </Field>
        <Button type="submit" variant="solid" fullWidth loading={create.isPending}>
          Add creator
        </Button>
      </form>
    </Dialog>
  );
}
