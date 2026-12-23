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
  ["macos/training-prep", "1139821029d36fabdf08c4555a78522053b3bbaecc8b631fb6246a4d493fe48f", process.platform === "darwin"],
  ["windows-x64/training-prep.exe", "5d1fd3129b134111f7c51a758f0ebfa0fc18a2182837a2c63ffedfab41597308", process.platform === "win32" && process.arch === "x64"],
  ["windows-arm64/training-prep.exe", "2f7f643b8f276094c2f88aae1ee596927c09e7211bd419dc11d948ae704eb4e4", process.platform === "win32" && process.arch === "arm64"],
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
