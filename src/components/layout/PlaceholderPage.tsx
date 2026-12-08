import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";

type Props = { title: string; icon?: LucideIcon; message: string };

export function PlaceholderPage({ title, icon, message }: Props) {
  return (
    <>
      {/* From 640px the top bar already shows the title. */}
      <h1 className="mb-4 text-h2 sm:sr-only">{title}</h1>
      <Card variant="surface">
        <EmptyState icon={icon} title={message} />
      </Card>
    </>
  );
}
