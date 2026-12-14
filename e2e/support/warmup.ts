import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * Global setup: asks the dev server for every source module once, so Vite has compiled them all
 * before the first test. Without it, the first visit to each screen waits on cold compiles and
 * pages sit on "Loading…" long enough to fail assertions.
 */
export default async function warmup() {
  const base = "http://localhost:5173";
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(tsx?|css)$/.test(name) && !/\.test\.tsx?$/.test(name)) files.push(p);
    }
  };
  walk("src");
  const started = Date.now();
  for (let i = 0; i < files.length; i += 8) {
    await Promise.all(files.slice(i, i + 8).map((f) => fetch(`${base}/${f}`).then((r) => r.arrayBuffer()).catch(() => null)));
  }
  console.log(`warm-up: ${files.length} modules in ${Math.round((Date.now() - started) / 1000)}s`);
}
