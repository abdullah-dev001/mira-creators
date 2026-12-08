import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { injectThemeScript } from "./scripts/inject-theme.js";

/** Dev server only; production gets the same script in app.html from scripts/prerender.mjs. */
const themeInit: Plugin = {
  name: "mira-theme-init",
  apply: "serve",
  transformIndexHtml: injectThemeScript,
};

export default defineConfig({
  plugins: [react(), tailwindcss(), themeInit],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
});
