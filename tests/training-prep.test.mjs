import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const skill = new URL("../plugins/training-companion/skills/training-companion/", import.meta.url);
const instructions = readFileSync(new URL("SKILL.md", skill), "utf8");

// Pin the reviewed builds so a missing file, swapped target or LFS pointer fails validation.
const builds = [
  ["macos/training-prep", "34d762fadcf835af4482c76f5802a197aaeaad09d4302d0339538831c8fab895", process.platform === "darwin"],
  ["windows-x64/training-prep.exe", "acbe7bb11f25bae55b6cdd346973e54192fc7c6735247aa54633397e59d3ae3c", process.platform === "win32" && process.arch === "x64"],
  ["windows-arm64/training-prep.exe", "63a6dbe9732f3ce6a80fcf8a0717e1ac0103f7a74c062e64ac3ee36097b789f3", process.platform === "win32" && process.arch === "arm64"],
];

for (const [target, digest, native] of builds) {
  test(`Training Companion ships and references ${target}`, () => {
    const path = `scripts/training-prep/${target}`;
    assert.ok(instructions.includes(path));
    const binary = fileURLToPath(new URL(path, skill));
    assert.equal(createHash("sha256").update(readFileSync(binary)).digest("hex"), digest);
    if (process.platform !== "win32" && target.startsWith("macos/")) {
      assert.ok(statSync(binary).mode & 0o100, "macOS helper must be executable");
    }
    if (!native) return;

    // One argument fails before permission checks and never touches the desktop.
    const result = spawnSync(binary, ["invalid"], { encoding: "utf8", timeout: 5000 });
    assert.ifError(result.error);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "1");
    assert.equal(result.stderr, "");
  });
}

test("A new training window requires a launch outcome before the sidebar tips", () => {
  const run = instructions.split("## Run the plan")[1];
  const order = [
    "Training Prep is mandatory once per run",
    "As soon as Chrome returns the new window",
    "Running Training Prep.",
    'sandbox_permissions: "require_escalated"',
    "On named exit `1`",
    "record each actual result",
    "collapse the left sidebar",
    "Create one named native group",
  ];
  let previous = -1;
  for (const marker of order) {
    const position = run.indexOf(marker);
    assert.ok(position > previous, `Missing or out of order: ${marker}`);
    previous = position;
  }
  assert.match(run, /On reuse, skip Training Prep and the sidebar tips/);
  assert.match(run, /If denied, record the blocker and do not retry/);
  assert.match(run, /missing, ambiguous or unsafe to pass, launch with \*\*no arguments/);
});

test("Learner choices use native menus with a single write-in route", () => {
  const choices = instructions.split("### Learner choices")[1].split("### Follow the chosen goal")[0];
  assert.match(choices, /request_user_input_async/);
  assert.match(choices, /omit the extra option from the tool call/);
  assert.match(choices, /Something else \(write your own response\)/);
  assert.match(choices, /Check what’s due \(.*providers.*courses.*deadlines\)/);
  assert.doesNotMatch(instructions, /say the learner can reply here|Offer one short reply/);
});

test("Settings confirmation follows a visible table for trials and full runs", () => {
  const setup = instructions.split("### Confirm settings")[1].split("## Connect a course tab")[0];
  assert.match(setup, /visible chat message immediately before the confirmation menu/);
  const table = setup.match(/(?:^ *\|.*\|\n)+/m)?.[0];
  assert.ok(table, "Missing setup table");
  const rows = table.trim().split("\n").map(row => row.trim().split("|").slice(1, -1).map(cell => cell.trim()));
  assert.ok(rows.every(row => row.length === 3 && row.every(Boolean)));
  const settings = new Map(rows);
  assert.equal(settings.get("Stop point"), "Before any graded submission");
  for (const key of ["Courses", "Courses at once", "Playback", "Captions", "Audio", "Optional feedback", "Factual questions", "Personal questions"]) {
    assert.ok(settings.has(key), key);
  }
  assert.match(setup.slice(setup.indexOf(table) + table.length).trimStart(), /^2\. \*\*Immediately open the native menu/);
  assert.match(setup, /Use these settings.*Change settings.*write-in/);
  assert.match(setup, /show the updated table before confirming again/);
});

test("Recurring permissions are scoped to the session and respect the host", () => {
  const grants = instructions.split("### Repeated permissions")[1].split("### Choose a goal")[0];
  assert.match(grants, /Allow for this session.*when the tool supports it/);
  assert.match(grants, /Honor \*\*Allow once\*\*, expiry and denials/);
  assert.match(grants, /never authorize answers, acknowledgments or signatures/);
});
