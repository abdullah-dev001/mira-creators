import { Check, Copy, Eye, EyeOff } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { IconButton } from "@/components/ui/IconButton";
import { useTempPassword, type TempLogin } from "../temp-password-store";

/** Mounted once for the whole logged-in area. Closes only when the admin says so. */
export function TempPasswordDialog() {
  const login = useTempPassword((s) => s.login);
  const clear = useTempPassword((s) => s.clear);
  // Leaving the logged-in area (logout, expiry) forgets the password.
  useEffect(() => clear, [clear]);
  return login ? <Content key={login.password} login={login} onClose={clear} /> : null;
}

function Content({ login, onClose }: { login: TempLogin; onClose: () => void }) {
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [warn, setWarn] = useState(false);
  const close = () => (copied ? onClose() : setWarn(true));

  useEffect(() => {
    if (copied) return;
    const stop = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", stop);
    return () => window.removeEventListener("beforeunload", stop);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(
        `Login: https://miracreators.online/login\nEmail: ${login.email}\nTemporary password: ${login.password}`,
      );
      setCopied(true);
      setCopyFailed(false);
      setWarn(false);
    } catch {
      setCopyFailed(true);
      setShown(true);
    }
  }

  return (
    <Dialog title={login.title} open onOpenChange={(open) => !open && close()} persistent>
      <div className="space-y-4">
        <p className="text-sm text-muted">
          Send these on WhatsApp now. The password is shown only once and is not saved anywhere.
        </p>
        <dl className="space-y-3 rounded-md bg-inset p-4 text-sm">
          <div>
            <dt className="text-xs font-bold text-muted">Email</dt>
            <dd className="break-all">{login.email}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold text-muted">Temporary password</dt>
            <dd className="flex items-center justify-between gap-2">
              <span className="font-mono text-base break-all select-all">
                {shown ? login.password : "•".repeat(login.password.length)}
              </span>
              <IconButton
                aria-label={shown ? "Hide password" : "Show password"}
                aria-pressed={shown}
                onClick={() => setShown((s) => !s)}
              >
                {shown ? (
                  <EyeOff aria-hidden="true" className="size-[18px]" />
                ) : (
                  <Eye aria-hidden="true" className="size-[18px]" />
                )}
              </IconButton>
            </dd>
          </div>
        </dl>
        {copyFailed && (
          <p role="alert" className="text-[13px] text-danger">
            Copying did not work. Select the password and copy it by hand.
          </p>
        )}
        {warn && (
          <div role="alert" className="space-y-2 rounded-md border border-danger p-3">
            <p className="text-sm">
              You have not used Copy. Once closed, this password cannot be shown again.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="danger" size="sm" onClick={onClose}>
                Close anyway
              </Button>
              <Button variant="quiet" size="sm" onClick={() => setWarn(false)}>
                Go back
              </Button>
            </div>
          </div>
        )}
        <div className="grid gap-2 sm:grid-cols-2">
          <Button variant="outline" onClick={copy}>
            {copied ? (
              <Check aria-hidden="true" className="size-4" />
            ) : (
              <Copy aria-hidden="true" className="size-4" />
            )}
            {copied ? "Copied" : "Copy login details"}
          </Button>
          <Button variant="solid" onClick={close}>
            I've copied it
          </Button>
        </div>
        <p aria-live="polite" className="sr-only">
          {copied ? "Login details copied" : ""}
        </p>
      </div>
    </Dialog>
  );
}
