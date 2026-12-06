import type { AnchorHTMLAttributes } from "react";
import { Link } from "react-router";

/** Client-side <Link> for internal pages; plain <a> for hashes, mailto and external URLs. */
export function SmartLink({
  href,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  if (href.startsWith("/") && !href.includes("#")) return <Link to={href} {...props} />;
  return <a href={href} {...props} />;
}
