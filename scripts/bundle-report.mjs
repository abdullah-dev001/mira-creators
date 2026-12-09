// After `npm run build`: prints what each audience downloads (gzip) and FAILS the build if a
// website page loads app code. Chunk → module map comes from the mira-chunk-map plugin
// (vite.config.ts). Run alone with `node scripts/bundle-report.mjs`.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const dist = "dist";
const chunks = JSON.parse(readFileSync("node_modules/.cache/mira-chunks.json", "utf8"));
const byFile = new Map(chunks.map((c) => [c.file, c]));
const gz = new Map();
const gzip = (file) => {
  if (!gz.has(file)) gz.set(file, gzipSync(readFileSync(join(dist, file))).length);
  return gz.get(file);
};
const kb = (n) => `${(n / 1024).toFixed(1)} kB`;

/** Static imports only: what the browser loads before anything lazy. */
function closure(files) {
  const seen = new Set();
  const walk = (f) => {
    if (seen.has(f) || !byFile.has(f)) return;
    seen.add(f);
    byFile.get(f).imports.forEach(walk);
  };
  files.forEach(walk);
  return seen;
}
const chunkOf = (module) => chunks.find((c) => c.modules.includes(module))?.file;
const sum = (files) => [...files].reduce((n, f) => n + gzip(f), 0);

// Website: every prerendered page except the app shell.
function htmlFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return htmlFiles(p);
    return name === "index.html" ? [p] : [];
  });
}
const website = new Set();
for (const page of htmlFiles(dist)) {
  const html = readFileSync(page, "utf8");
  for (const [, src] of html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.js)"/g)) website.add(src);
}
const websiteAll = closure(website);

// App code that must never reach a website page.
const APP_CODE =
  /^src\/(app\/(AppRoot|ThemedLayout|guards|providers|query-client)\.tsx?|components\/layout\/|features\/(?!website\/)|lib\/(supabase|pdf)\b)|node_modules\/(@supabase|@tanstack|@radix-ui|@react-pdf|zustand|workbox-window)\//;
const leaks = [...websiteAll].flatMap((f) =>
  byFile
    .get(f)
    .modules.filter((m) => APP_CODE.test(m))
    .map((m) => `${f}: ${m}`),
);

const shell = closure(
  ["src/app/AppRoot.tsx", "src/app/ThemedLayout.tsx", "src/components/layout/AppShell.tsx"]
    .map(chunkOf)
    .filter(Boolean),
);
const rows = [
  ["Website page (any)", websiteAll],
  ["App shell (all roles)", new Set([...shell].filter((f) => !websiteAll.has(f)))],
];
for (const role of ["admin", "brand", "creator"]) {
  const own = closure([chunkOf(`src/features/${role}/pages.tsx`)].filter(Boolean));
  rows.push([
    `${role} pages`,
    new Set([...own].filter((f) => !websiteAll.has(f) && !shell.has(f))),
  ]);
}

console.log("\nBundle report (JS, gzip, loaded up front; lazy chunks not counted):");
for (const [label, files] of rows)
  console.log(`  ${label.padEnd(24)} ${kb(sum(files)).padStart(10)}  (${files.size} files)`);
const big = chunks.filter((c) => gzip(c.file) > 100 * 1024 && !rows.some(([, s]) => s.has(c.file)));
for (const c of big) console.log(`  lazy: ${c.file.padEnd(40)} ${kb(gzip(c.file))}`);

if (leaks.length) {
  console.error(`\nWebsite pages load app code:\n  ${leaks.join("\n  ")}`);
  process.exit(1);
}
console.log("  Website pages load no app code. ✓\n");
