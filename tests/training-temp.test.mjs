import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

test("Training Companion removes temporary files promptly and recovers interrupted runs", () => {
  const suite = fileURLToPath(new URL("./training_temp_test.py", import.meta.url));
  const python = process.platform === "win32" ? "python" : "python3";
  execFileSync(python, ["-B", suite], { timeout: 30000 });
});

test("Training Companion directs consumers to immediate cleanup and recovery", () => {
  const skill = new URL("../plugins/training-companion/skills/training-companion/SKILL.md", import.meta.url);
  const instructions = readFileSync(skill, "utf8");
  assert.match(instructions, /with temporary\(run_dir,/);
  assert.match(instructions, /Before the next unrelated step, verify the file is gone/);
  assert.match(instructions, /startup, resume and completion.*training_temp\.py/);
});

test("The recovery command in SKILL.md runs with the documented arguments", () => {
  const root = new URL("../plugins/training-companion/skills/training-companion/", import.meta.url);
  const instructions = readFileSync(new URL("SKILL.md", root), "utf8");
  const command = instructions.match(/\x60([^\x60]+ -B "<scripts-dir>\/training_temp.py" "<run-dir>")\x60/);
  assert.ok(command, "Missing recovery command");
  const interpreter = command[1].split(" ")[0];
  assert.equal(interpreter, "python3");
  const python = process.platform === "win32" ? "python" : interpreter;
  const helper = fileURLToPath(new URL("scripts/training_temp.py", root));
  const scratch = mkdtempSync(join(tmpdir(), "training-companion-"));
  try {
    execFileSync(python, ["-B", helper, scratch], { timeout: 10000 });
  } finally {
    rmdirSync(scratch);
  }
});
