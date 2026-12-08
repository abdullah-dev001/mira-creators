import { X } from "lucide-react";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { IconButton } from "./IconButton";
import { ToastContext, type ToastTone } from "./toast-context";

type Toast = { id: number; message: string; tone: ToastTone };

const dots = { success: "bg-success", danger: "bg-danger", default: "bg-accent" };

/** Top of the screen on phones, bottom right from 640px. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const show = useCallback(
    (message: string, tone: ToastTone = "default") => {
      const id = ++nextId.current;
      setToasts((list) => [...list, { id, message, tone }]);
      // Errors stay until closed.
      if (tone !== "danger") setTimeout(() => dismiss(id), 5000);
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 top-4 z-60 flex flex-col gap-2 sm:top-auto sm:right-5 sm:bottom-5 sm:left-auto sm:w-80"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-center gap-3 rounded-lg border border-border bg-surface py-1 pr-1 pl-4 text-sm text-text shadow-pop"
          >
            <span aria-hidden="true" className={cn("size-2 rounded-full", dots[toast.tone])} />
            <p className="flex-1 py-2">{toast.message}</p>
            <IconButton aria-label="Dismiss" onClick={() => dismiss(toast.id)}>
              <X aria-hidden="true" className="size-4" />
            </IconButton>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
