import { Outlet } from "react-router";
import { Providers } from "./providers";

/** Lazy layout route for /login and /app. */
export function Component() {
  return (
    <Providers>
      <meta name="robots" content="noindex" />
      <Outlet />
    </Providers>
  );
}
