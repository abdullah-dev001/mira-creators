import type { ReactNode } from "react";
import { Button } from "./Button";
import { EmptyState } from "./EmptyState";
import { Skeleton } from "./Skeleton";
import { Table, Td, Th, Tr } from "./Table";

export type Column<Row> = {
  header: string;
  cell: (row: Row) => ReactNode;
  className?: string;
};

type Props<Row> = {
  label: string;
  rows: Row[];
  columns: Column<Row>[];
  rowKey: (row: Row) => string;
  empty: ReactNode;
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  /** Under the rows, e.g. <LoadMore /> for paginated lists. */
  footer?: ReactNode;
};

/** A table from 640px, stacked cards below, with loading, empty and error states. */
export function ResponsiveList<Row>({
  label,
  rows,
  columns,
  rowKey,
  empty,
  isLoading,
  isError,
  onRetry,
  footer,
}: Props<Row>) {
  if (isLoading) {
    return (
      <div role="status" aria-label={`Loading ${label}`} className="space-y-3 p-5">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-11" />
        ))}
      </div>
    );
  }
  if (isError) {
    return (
      <EmptyState
        title={`Could not load ${label.toLowerCase()}.`}
        action={
          onRetry && (
            <Button variant="outline" size="sm" onClick={onRetry}>
              Try again
            </Button>
          )
        }
      />
    );
  }
  if (rows.length === 0) return empty;

  const [first, ...rest] = columns;
  return (
    <>
      <Table aria-label={label} className="hidden sm:table">
        <thead>
          <Tr>
            {columns.map((c) => (
              <Th key={c.header} className={c.className}>
                {c.header}
              </Th>
            ))}
          </Tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <Tr key={rowKey(row)}>
              {columns.map((c) => (
                <Td key={c.header} className={c.className}>
                  {c.cell(row)}
                </Td>
              ))}
            </Tr>
          ))}
        </tbody>
      </Table>
      <ul aria-label={label} className="sm:hidden">
        {rows.map((row) => (
          <li key={rowKey(row)} className="space-y-2 border-t border-border p-4 text-sm">
            {first.cell(row)}
            <dl className="space-y-1.5">
              {rest.map((c) => (
                <div key={c.header} className="flex items-center justify-between gap-4">
                  <dt className="text-xs font-bold text-muted">{c.header}</dt>
                  <dd className="min-w-0">{c.cell(row)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
      {footer}
    </>
  );
}
