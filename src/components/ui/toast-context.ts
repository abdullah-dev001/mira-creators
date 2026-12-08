import { createContext, useContext } from "react";

export type ToastTone = "success" | "danger" | "default";

export const ToastContext = createContext<((message: string, tone?: ToastTone) => void) | null>(
  null,
);

export function useToast() {
  const toast = useContext(ToastContext);
  if (!toast) throw new Error("useToast needs <ToastProvider>");
  return toast;
}
