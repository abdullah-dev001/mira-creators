import { MessageSquare } from "lucide-react";
import { useNavigate } from "react-router";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/toast-context";
import { useOpenThread } from "../api";

type Props = {
  brandId?: string;
  creatorId?: string;
  projectId?: string;
  label?: string;
  fullWidth?: boolean;
};

/** Admin: opens (or creates) the thread with a brand or a creator and goes to it in the Inbox. */
export function MessageButton({ brandId, creatorId, projectId, label = "Message", fullWidth }: Props) {
  const open = useOpenThread();
  const navigate = useNavigate();
  const toast = useToast();
  return (
    <Button
      variant="outline"
      size="sm"
      fullWidth={fullWidth}
      loading={open.isPending}
      onClick={() =>
        open.mutate(
          { brandId, creatorId, projectId },
          {
            onSuccess: (id) => navigate(`/app/admin/inbox/${id}`),
            onError: () => toast("Could not open the conversation.", "danger"),
          },
        )
      }
    >
      <MessageSquare aria-hidden="true" className="size-4" />
      {label}
    </Button>
  );
}
