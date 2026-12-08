import { SearchX } from "lucide-react";
import { Link } from "react-router";
import { buttonClasses } from "@/components/ui/button-classes";
import { EmptyState } from "@/components/ui/EmptyState";

export function Component() {
  return (
    <EmptyState
      icon={SearchX}
      title="This page doesn't exist."
      action={
        <Link to="/app" className={buttonClasses({ variant: "solid" })}>
          Go home
        </Link>
      }
    />
  );
}
