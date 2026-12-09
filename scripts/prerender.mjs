// Renders every page to static HTML after `vite build` so link previews and search engines see content.
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { injectThemeScript, themeScript } from "./inject-theme.js";

const root = fileURLToPath(new URL("..", import.meta.url));
const dist = `${root}dist`;
const { render, pageMeta, prerenderPaths, SITE_URL } = await import(
  `${root}dist-ssr/entry-server.js`
);

const template = await readFile(`${dist}/index.html`, "utf8");
const marker = "<!--app-html-->";
if (!template.includes(marker)) throw new Error(`Marker ${marker} not found in dist/index.html`);

const esc = (v) => v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

function swap(html, pattern, value) {
  if (!pattern.test(html)) throw new Error(`Could not find ${pattern} in index.html`);
  return html.replace(pattern, (_, a = "", b = "") => `${a}${value}${b}`);
}
const metaContent = (attr, name) => new RegExp(`(<meta\\s+${attr}="${name}"\\s+content=")[^"]*(")`);

function withMeta(html, { title, description, url }) {
  const t = esc(title);
  const d = esc(description);
  html = swap(html, /(<title>)[\s\S]*?(<\/title>)/, t);
  html = swap(html, metaContent("name", "description"), d);
  html = swap(html, /(<link rel="canonical" href=")[^"]*(")/, url);
  html = swap(html, metaContent("property", "og:url"), url);
  html = swap(html, metaContent("property", "og:title"), t);
  html = swap(html, metaContent("property", "og:description"), d);
  html = swap(html, metaContent("name", "twitter:title"), t);
  html = swap(html, metaContent("name", "twitter:description"), d);
  return html;
}

for (const path of prerenderPaths) {
  const html = withMeta(template.replace(marker, await render(path)), pageMeta(path));
  const dir = path === "/" ? dist : `${dist}${path}`;
  await mkdir(dir, { recursive: true });
  await writeFile(`${dir}/index.html`, html);
  console.log(`Prerendered ${path}`);
}

// Empty, noindex shell for paths that are not prerendered (see vercel.json). Serving the landing
// HTML there would flash the wrong page; with an empty #root, main.tsx uses createRoot.
// Theme script as its own file: the CSP allows no inline scripts. Precached by the service worker
// (vite.config.ts additionalManifestEntries) so the installed app still paints offline.
const themeFile = "/theme-init.js";
await writeFile(`${dist}${themeFile}`, themeScript);
const shell = injectThemeScript(template, themeFile)
  .replace(marker, "")
  .replace(/\s*<link rel="canonical"[^>]*>/, "")
  .replace(
    /<meta name="theme-color"[^>]*>/,
    '<meta name="theme-color" media="(prefers-color-scheme: light)" content="#FBF6F1" />\n' +
      '    <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#161015" />',
  )
  .replace(
    "</head>",
    // Install metadata lives only here: the website pages are not an installable app.
    [
      '  <meta name="robots" content="noindex" />',
      '<link rel="manifest" href="/manifest.webmanifest" />',
      '<meta name="apple-mobile-web-app-capable" content="yes" />',
      '<meta name="mobile-web-app-capable" content="yes" />',
      '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />',
      '<meta name="apple-mobile-web-app-title" content="Mira" />',
      "</head>",
    ].join("\n    "),
  );
if (!shell.includes('rel="manifest"')) throw new Error("app.html: manifest link missing");
await writeFile(`${dist}/app.html`, shell);
console.log("Wrote app.html");

const urls = prerenderPaths
  .map((p) => `  <url>\n    <loc>${SITE_URL}${p === "/" ? "/" : p}</loc>\n  </url>`)
  .join("\n");
await writeFile(
  `${dist}/sitemap.xml`,
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
);
console.log("Wrote sitemap.xml");

await rm(`${root}dist-ssr`, { recursive: true, force: true });
