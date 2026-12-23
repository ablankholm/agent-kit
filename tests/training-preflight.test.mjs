import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const root = new URL("../", import.meta.url);
const plugin = "plugins/training-companion/";
const skill = plugin + "skills/training-companion/";
const read = file => readFileSync(new URL(file, root), "utf8");
const instructions = read(skill + "SKILL.md");

test("Both READMEs help a first-time desktop user before the plugin is available", () => {
  for (const file of ["README.md", plugin + "README.md"]) {
    const doc = read(file);
    const first = doc.split("<details>")[0];
    assert.match(first, /ChatGPT desktop/);
    const prompt = first.match(/```text\n([^`]+?)\n```/)?.[1];
    assert.ok(prompt?.includes("https://github.com/ablankholm/agent-kit/blob/main/" + file));
    assert.match(prompt, /one step at a time/i);
    assert.match(first, /marketplace.*Training Companion|marketplace.*plugin/i);
    assert.match(first, /workspace admin/i);
    assert.doesNotMatch(first, /plugin marketplace add|plugin add|```sh/);
    assert.match(first, /ablankholm agent kit/);
  }
  const guide = read(plugin + "README.md");
  assert.doesNotMatch(guide, /codex plugin|```sh/);
  assert.match(guide, /local admin.*Python.*developer tools/i);
  assert.match(guide, /fresh chat|new chat/);
  assert.match(instructions, /workspace.*marketplace.*plugin/i);
  assert.doesNotMatch(instructions, /If Training Companion is already installed, start a new Codex chat/);
});

function section(name) {
  const text = instructions.split("### " + name + "\n")[1];
  assert.ok(text, "Missing " + name);
  return text.split(/\n#+ /)[0];
}

test("Preflight starts before work, does not collect unrelated data and follows scope changes", () => {
  const start = section("Start here");
  const checks = section("Preflight");
  assert.match(start, /Choose a goal.*Preflight.*Connect a course tab/);
  assert.match(start, /browser becomes necessary.*Preflight/);
  assert.match(checks, /all known requirements.*before.*work/i);
  assert.match(checks, /silent.*checklist/i);
  assert.match(checks, /deferred.*first safe/i);
  assert.match(checks, /no.*search.*installation.*permission/i);
  assert.match(checks, /connector-only.*skip.*browser/i);
  assert.match(checks, /new provider.*lost access.*resume.*affected/i);
  assert.match(checks, /verify.*return.*interrupted.*once/i);
  assert.match(checks, /independent work/i);
  assert.match(checks, /references\/preflight.md/);
});

test("Known needs include host, account, access, parallel controls, media and the stop boundary", () => {
  const checks = section("Preflight");
  for (const signal of [/picker.*handoff/i, /browser.*profile.*window/i,
    /notification.*layout/i, /parallel.*group/i, /provider.*sign-in.*account/i,
    /connector.*scope/i, /media.*download/i, /stopping point.*credit/i,
    /private.*storage/i]) assert.match(checks, signal);
  assert.match(instructions, /approved.*source.*recheck|recheck.*source.*preflight/i);
  assert.match(instructions, /Before the first launch.*preflight/i);
});

test("A standard user can start without developer tools and can recover from denied writes", () => {
  const checks = section("Preflight");
  assert.match(checks, /never.*probe.*Python.*developer tools/i);
  assert.match(instructions, /before the first launch.*resume.*write.*read back/i);
  assert.match(instructions, /new.*run.*record.*existing checkpoint/i);
  assert.match(instructions, /chat.only.*recovery.*agree/i);
  assert.match(instructions, /failed write.*pause.*reconcile/i);
  assert.match(instructions, /only.*disk.*pending cleanup/i);
  assert.match(instructions, /no.*interpreter.*in memory/i);
  assert.match(instructions, /private report.*only if.*verified/i);
  assert.doesNotMatch(instructions, /install (?:an? )?(?:Python|Node|Git|Xcode)|run (?:brew|apt|sudo) /);
});

const help = () => read(skill + "references/preflight.md");
function question(overrides = {}) {
  const block = help().match(/```javascript\n([\s\S]*?)\n```/);
  assert.ok(block);
  const picker = runInNewContext(block[1] + "\ntrainingSetupQuestion");
  const result = picker({
    item: "Example Reader", purpose: "open the document", issue: "missing", ...overrides,
  });
  if (!result) return result;
  const { questions } = JSON.parse(JSON.stringify(result));
  assert.equal(questions.length, 1);
  const [q] = questions;
  assert.match(q.title, /Example Reader/);
  assert.match(q.title, /open the document/);
  assert.match(q.title, /^[^?]+\?$/);
  assert.equal(new Set(q.options).size, q.options.length);
  assert.doesNotMatch(q.options.join(" "), /\bOther\b|Something else|Write your own/i);
  return q;
}

test("An absent browser connection never proves a missing installation", () => {
  const browser = section("Check the browser");
  assert.match(browser, /in-app browser alone.*work profile/i);
  assert.match(browser, /disconnected.*installed/i);
  const unknown = question({issue: "unknown"});
  assert.deepEqual(unknown.options, ["Already installed", "Not installed", "Help me check", "Pause"]);
  assert.equal(question({issue: "connected"}), null);
  assert.equal(question({issue: "disconnected"}), null);
  assert.match(section("Connect the selected profile"), /preflight.md.*before.*download/i);
  assert.match(help(), /Manage.*refresh.*profile/i);
});

test("A missing component offers informed company, lookup, vendor and fallback choices", () => {
  const q = question({source: "Work docs", vendor: "Publisher", fallback: "Use the browser viewer", effect: "The viewer opens documents without editing."});
  assert.match(q.title, /company.*approved/i);
  assert.match(q.title, /Work docs.*read.only/i);
  assert.match(q.title, /permission|polic/i);
  assert.deepEqual(q.options, ["Use my company portal", "Draft an IT request", "Check company policy",
    "Review official steps", "Use the browser viewer"]);
  const limited = question({portal: false});
  assert.deepEqual(limited.options, ["Draft an IT request", "Pause"]);
  assert.doesNotMatch(limited.title, /portal|search|vendor/i);
  const allowed = question({vendor: "Publisher", policy: "allowed"});
  assert.ok(allowed.options.includes("Walk me through installation"));
  assert.doesNotMatch(allowed.title, /Work docs/);
});

test("Policy blocks and access-only issues cannot suggest an installer or an unauthorized workaround", () => {
  for (const policy of ["managed", "conflict", "blocked"]) {
    const q = question({policy, vendor: "Publisher", source: "Work docs"});
    assert.doesNotMatch(q.options.join(" "), /install|official steps/i);
    if (policy !== "managed") assert.ok(!q.options.includes("Check company policy"));
    if (policy === "blocked") assert.doesNotMatch(q.options.join(" "), /portal/i);
  }
  const access = question({issue: "access", vendor: "Publisher"});
  assert.doesNotMatch(access.options.join(" "), /install|official steps/i);
  assert.match(access.title, /access/i);
  assert.equal(question({issue: "declined"}), null);
});

test("Policy lookup and IT drafts stay separate from any external action", () => {
  const guide = help();
  assert.match(guide, /only after.*chooses.*policy/i);
  assert.match(guide, /trusted.*MCP.*read.only/i);
  assert.match(guide, /no matches.*approval/i);
  assert.match(guide, /link.*source.*scope/i);
  assert.match(guide, /explicit authorization.*recipient.*content/i);
  assert.match(guide, /admin password.*stop|stop.*admin password/i);
  assert.match(guide, /verify.*original.*resume/i);
  assert.match(guide, /support\.google\.com\/chrome\/answer\/95346/);
  assert.match(guide, /learn\.chatgpt\.com\/docs\/chrome-extension/);
  assert.match(guide, /Mac.*Windows/);
});

test("An alternative explains what changes before the learner chooses it", () => {
  const manual = question({fallback: "Guide me manually"});
  assert.match(manual.title, /you.*navigate.*click/i);
  assert.ok(manual.options.includes("Guide me manually"));
  const custom = question({fallback: "Use the browser viewer", effect: "The browser viewer cannot save notes."});
  assert.match(custom.title, /cannot save notes/);
  assert.deepEqual(question({fallback: "Use another method"}).options.slice(-1), ["Pause"]);
});
