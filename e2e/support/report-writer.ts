import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import type { Reporter } from "@playwright/test/reporter";
import { RESULTS_DIR, type StepResult } from "./results";

/**
 * Writes e2e/REPORT.md from the per-step results the flows record (e2e/.results/*.jsonl).
 * "Likely cause" is filled from the step's `cause` hint when the test gave one; review it.
 */
export default class ReportWriter implements Reporter {
  onEnd() {
    if (!existsSync(RESULTS_DIR)) return;
    const rows: StepResult[] = [];
    // only this run's files (<run>-<project>.jsonl); older dev runs stay out of the report
    // E2E_REPORT_RUNS="<desktop run>,<mobile run>" combines runs; default: this run only
    const runs = (process.env.E2E_REPORT_RUNS ?? process.env.E2E_RUN ?? "").split(",").filter(Boolean);
    const files = readdirSync(RESULTS_DIR).filter(
      (f) => f.endsWith(".jsonl") && runs.some((run) => f.startsWith(`${run}-`)),
    );
    for (const f of files.sort()) {
      for (const line of readFileSync(`${RESULTS_DIR}/${f}`, "utf8").split("\n")) {
        if (line.trim()) rows.push(JSON.parse(line) as StepResult);
      }
    }
    if (!rows.length) return;
    // a step re-run later (E2E_RESUME) replaces its earlier result; "resumed" markers are not results
    const latest = new Map<string, StepResult>();
    for (const r of rows) {
      if (r.error === "resumed") continue;
      const key = `${r.project}|${r.flow}|${r.step}`;
      latest.delete(key);
      latest.set(key, r);
    }
    rows.splice(0, rows.length, ...latest.values());
    const count = (s: StepResult["status"], p?: string) =>
      rows.filter((r) => r.status === s && (!p || r.project === p)).length;
    const projects = [...new Set(rows.map((r) => r.project))];
    const out: string[] = [];
    out.push("# E2E report", "");
    out.push(`Run: \`${[...new Set(rows.map((r) => r.run))].join(", ")}\` · ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC`, "");
    out.push("| Viewport | Passed | Failed | Skipped |", "|---|---|---|---|");
    for (const p of projects) {
      out.push(`| ${p} | ${count("passed", p)} | ${count("failed", p)} | ${count("skipped", p)} |`);
    }
    out.push(`| **all** | **${count("passed")}** | **${count("failed")}** | **${count("skipped")}** |`, "");

    const fails = rows.filter((r) => r.status === "failed");
    out.push("## Failures", "");
    if (!fails.length) out.push("None.", "");
    for (const r of fails) {
      out.push(`### ${r.project} · ${r.flow} · ${r.step}`);
      out.push(`- What happened: ${oneLine(r.error)}`);
      out.push(`- Screenshot: \`${r.screenshot ?? "—"}\``);
      out.push(`- Likely cause: ${r.cause ?? "_to review_"}`, "");
    }

    out.push("## All steps", "");
    for (const p of projects) {
      out.push(`### ${p}`, "", "| Flow | Step | Result | Note |", "|---|---|---|---|");
      for (const r of rows.filter((x) => x.project === p)) {
        const icon = r.status === "passed" ? "✅" : r.status === "failed" ? "❌" : "⏭️";
        const note = r.status === "skipped" ? r.error ?? "" : r.status === "failed" ? "see Failures" : "";
        out.push(`| ${r.flow} | ${esc(r.step)} | ${icon} ${r.status} | ${esc(oneLine(note))} |`);
      }
      out.push("");
    }
    writeFileSync("e2e/REPORT.md", out.join("\n"));
  }
}

const oneLine = (s?: string) =>
  (s ?? "")
    // eslint-disable-next-line no-control-regex
    .replace(/\u001b\[[0-9;]*m/g, "")
    .split("\n")
    .filter((l) => l.trim() && !l.includes("node_modules"))
    .slice(0, 4)
    .join(" ⏎ ")
    .slice(0, 400);
const esc = (s: string) => s.replace(/\|/g, "\\|");
