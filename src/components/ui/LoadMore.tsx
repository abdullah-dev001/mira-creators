import { useEffect, useRef } from "react";
import { Button } from "./Button";

type Props = {
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => unknown;
  className?: string;
};

/**
 * "Load more" under a paginated list. On phones the next page also loads by itself when the
 * button scrolls into view (infinite scroll); on larger screens it waits for the click.
 */
export function LoadMore({ hasNextPage, isFetchingNextPage, fetchNextPage, className }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !hasNextPage || isFetchingNextPage) return;
    if (!window.matchMedia("(max-width: 767px)").matches) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) fetchNextPage();
      },
      { rootMargin: "200px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  if (!hasNextPage) return null;
  return (
    <div ref={ref} className={className ?? "flex justify-center p-3"}>
      <Button
        variant="outline"
        size="sm"
        loading={isFetchingNextPage}
        onClick={() => {
          if (!isFetchingNextPage) fetchNextPage();
        }}
      >
        Load more
      </Button>
    </div>
  );
}
