// Renders "/" to static HTML after `vite build` so link previews and search engines see content.
import { readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const indexPath = `${root}dist/index.html`;
const ssrEntry = `${root}dist-ssr/entry-server.js`;

const { render } = await import(ssrEntry);
const template = await readFile(indexPath, "utf8");
const marker = "<!--app-html-->";
if (!template.includes(marker)) throw new Error(`Marker ${marker} not found in dist/index.html`);

await writeFile(indexPath, template.replace(marker, render()));
await rm(`${root}dist-ssr`, { recursive: true, force: true });
console.log("Prerendered / → dist/index.html");
