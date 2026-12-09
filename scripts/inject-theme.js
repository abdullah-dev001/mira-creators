import { readFileSync } from "node:fs";

export const themeScript = readFileSync(new URL("./theme-init.js", import.meta.url), "utf8");

/**
 * App shell only (app.html, dev server): the website's HTML keeps its own viewport.
 * `src` set (production): a plain blocking <script src> so the Content-Security-Policy needs no
 * inline scripts; the file is written next to app.html by scripts/prerender.mjs. Dev: inline.
 */
export const injectThemeScript = (html, src) =>
  html
    // Lets the app draw under the iPhone notch and home bar; the layout adds safe-area padding.
    .replace(/(<meta name="viewport" content="[^"]*)(")/, "$1, viewport-fit=cover$2")
    .replace(/<body[^>]*>/, (body) =>
      src
        ? `${body}\n<script src="${src}"></script>`
        : `${body}\n<script>\n${themeScript}</script>`,
    );
