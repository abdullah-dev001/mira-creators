import { readFileSync } from "node:fs";

const script = readFileSync(new URL("./theme-init.js", import.meta.url), "utf8");

/** App shell only (app.html, dev server): the website's HTML keeps its own viewport. */
export const injectThemeScript = (html) =>
  html
    // Lets the app draw under the iPhone notch and home bar; the layout adds safe-area padding.
    .replace(/(<meta name="viewport" content="[^"]*)(")/, "$1, viewport-fit=cover$2")
    .replace(/<body[^>]*>/, (body) => `${body}\n<script>\n${script}</script>`);
