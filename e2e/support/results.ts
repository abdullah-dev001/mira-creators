import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

export const RESULTS_DIR = "e2e/.results";
export const STATE_DIR = "e2e/.results/state";

export type StepResult = {
  run: string;
  project: string;
  flow: string;
  step: string;
  status: "passed" | "failed" | "skipped";
  error?: string;
  screenshot?: string;
  cause?: string;
};

export function record(r: StepResult) {
  mkdirSync(RESULTS_DIR, { recursive: true });
  appendFileSync(`${RESULTS_DIR}/${r.run}-${r.project}.jsonl`, JSON.stringify(r) + "\n");
}

/** Data one flow hands to the next (ids, codes, logins), per run + viewport. */
export type State = Record<string, string | undefined>;

const stateFile = (run: string, project: string) => `${STATE_DIR}/${run}-${project}.json`;

export function loadState(run: string, project: string): State {
  const f = stateFile(run, project);
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as State) : {};
}

export function saveState(run: string, project: string, s: State) {
  mkdirSync(STATE_DIR, { recursive: true });
  writeFileSync(stateFile(run, project), JSON.stringify(s, null, 2));
}
