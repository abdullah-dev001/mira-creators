import { TriangleAlert } from "lucide-react";
import { Outlet } from "react-router";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";

export const Component = () => <Outlet />;

/** Catches crashes and failed page downloads. A reload also picks up a new deploy. */
export function ErrorBoundary() {
  return (
    <div role="alert">
      <EmptyState
        icon={TriangleAlert}
        title="Something went wrong on this page."
        action={
          <Button variant="solid" onClick={() => window.location.reload()}>
            Reload
          </Button>
        }
      />
    </div>
  );
}
