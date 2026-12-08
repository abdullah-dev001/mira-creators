import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { IconButton } from "@/components/ui/IconButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { STATUS_TONES, type Status } from "@/components/ui/status";
import { cn } from "@/lib/cn";

export type CalendarItem = { id: string; title: string; status: string; when: string | null };

const dot: Record<string, string> = {
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  muted: "bg-muted",
  default: "bg-accent",
};

/** Month grid by scheduled_for from 640px; a day-by-day agenda on phones. */
export function DeliverableCalendar({
  items,
  onOpen,
}: {
  items: CalendarItem[];
  onOpen: (id: string) => void;
}) {
  const firstDated = items.find((i) => i.when)?.when;
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const dated = items
    .filter((i) => i.when)
    .map((i) => ({ ...i, date: parseISO(i.when as string) }))
    .sort((a, b) => a.date.getTime() - b.date.getTime());
  const inMonth = dated.filter((i) => isSameMonth(i.date, month));
  const unscheduled = items.filter((i) => !i.when);
  const days = eachDayOfInterval({
    start: startOfWeek(startOfMonth(month), { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }),
  });

  return (
    <div className="space-y-3">
      <Card variant="surface" className="space-y-3 p-3 sm:p-[18px]">
        <div className="flex items-center justify-between gap-2">
          <IconButton aria-label="Previous month" onClick={() => setMonth((m) => addMonths(m, -1))}>
            <ChevronLeft aria-hidden="true" className="size-5" />
          </IconButton>
          <h3 className="font-sans text-base font-bold tracking-body" aria-live="polite">
            {format(month, "MMMM yyyy")}
          </h3>
          <IconButton aria-label="Next month" onClick={() => setMonth((m) => addMonths(m, 1))}>
            <ChevronRight aria-hidden="true" className="size-5" />
          </IconButton>
        </div>

        {/* Phones: agenda */}
        <div className="sm:hidden">
          {inMonth.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title={
                firstDated ? "Nothing scheduled this month." : "Nothing has a scheduled date yet."
              }
            />
          ) : (
            <ul className="divide-y divide-border">
              {inMonth.map((i) => (
                <li key={i.id}>
                  <button
                    type="button"
                    onClick={() => onOpen(i.id)}
                    className="flex min-h-14 w-full cursor-pointer items-center gap-3 py-2 text-left"
                  >
                    <span className="w-12 shrink-0 text-center">
                      <span className="block text-xs text-muted">{format(i.date, "EEE")}</span>
                      <span className="block text-lg font-bold">{format(i.date, "d")}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{i.title}</span>
                      <span className="text-xs text-muted">{format(i.date, "h:mm a")}</span>
                    </span>
                    <StatusBadge status={i.status as Status} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* 640px+: month grid */}
        <div className="hidden sm:block">
          <div className="grid grid-cols-7 text-center text-xs font-bold text-muted">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-px overflow-hidden rounded-md border border-border bg-border">
            {days.map((day) => {
              const today = dated.filter((i) => isSameDay(i.date, day));
              return (
                <div
                  key={day.toISOString()}
                  className={cn(
                    "min-h-24 space-y-1 bg-surface p-1.5",
                    !isSameMonth(day, month) && "bg-inset text-muted",
                  )}
                >
                  <span
                    className={cn(
                      "block text-xs font-semibold",
                      isSameDay(day, new Date()) && "text-accent",
                    )}
                  >
                    {format(day, "d")}
                  </span>
                  {today.map((i) => (
                    <button
                      key={i.id}
                      type="button"
                      onClick={() => onOpen(i.id)}
                      title={i.title}
                      className="flex w-full cursor-pointer items-center gap-1.5 rounded-sm bg-inset px-1.5 py-1 text-left text-xs hover:bg-chip"
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "size-2 shrink-0 rounded-full",
                          dot[STATUS_TONES[i.status as Status] ?? "default"],
                        )}
                      />
                      <span className="truncate">{i.title}</span>
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      </Card>

      {unscheduled.length > 0 && (
        <Card variant="surface" className="space-y-2">
          <h3 className="font-sans text-sm font-bold tracking-body">Not scheduled</h3>
          <ul className="flex flex-wrap gap-2">
            {unscheduled.map((i) => (
              <li key={i.id}>
                <button
                  type="button"
                  onClick={() => onOpen(i.id)}
                  className="min-h-11 cursor-pointer rounded-full bg-inset px-3 text-sm font-semibold hover:bg-chip sm:min-h-8"
                >
                  {i.title}
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
