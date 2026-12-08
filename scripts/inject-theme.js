import { readFileSync } from "node:fs";

const script = readFileSync(new URL("./theme-init.js", import.meta.url), "utf8");

export const injectThemeScript = (html) =>
  html.replace(/<body[^>]*>/, (body) => `${body}\n<script>\n${script}</script>`);
