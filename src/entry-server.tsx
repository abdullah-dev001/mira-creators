import { StrictMode } from "react";
import { renderToString } from "react-dom/server";
import { App } from "@/app/App";

/** Used by scripts/prerender.mjs after `vite build` to write static HTML for "/". */
export function render() {
  return renderToString(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
