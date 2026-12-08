import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { buttonClasses, type CommonProps } from "./button-classes";
import { Spinner } from "./Spinner";

type ButtonLinkProps = CommonProps & AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

/** Renders an <a>. External links (http, mailto) open safely in a new tab when external. */
export function ButtonLink({ variant, size, className, href, ...props }: ButtonLinkProps) {
  const external = /^https?:/.test(href);
  return (
    <a
      href={href}
      className={buttonClasses({ variant, size, className })}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      {...props}
    />
  );
}

type ButtonProps = CommonProps &
  ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean; fullWidth?: boolean };

export function Button({
  variant,
  size,
  className,
  type = "button",
  loading,
  fullWidth,
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClasses({ variant, size, className: cn(fullWidth && "w-full", className) })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <Spinner className="size-4" />}
      {children}
    </button>
  );
}
