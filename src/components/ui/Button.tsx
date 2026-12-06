import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from "react";
import { buttonClasses, type CommonProps } from "./button-classes";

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

type ButtonProps = CommonProps & ButtonHTMLAttributes<HTMLButtonElement>;

export function Button({ variant, size, className, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={buttonClasses({ variant, size, className })} {...props} />;
}
