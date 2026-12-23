import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

const skill = new URL("../plugins/training-companion/skills/training-companion/", import.meta.url);
const read = file => readFileSync(new URL(file, skill), "utf8");
const instructions = read("SKILL.md");
const desktop = read("references/desktop-setup.md");

function section(title, source = instructions) {
  const heading = source.split("\n").find(line => line.replace(/^#+ /, "") === title && line.startsWith("#"));
  assert.ok(heading, `Missing heading: ${title}`);
  return source.split(heading + "\n")[1].split(/\n#+ /)[0];
}

function inOrder(source, ...markers) {
  let next = 0;
  for (const marker of markers) {
    const position = source.indexOf(marker, next);
    assert.ok(position >= next, `Missing or out of order: ${marker}`);
    next = position + marker.length;
  }
}

test("Browser work starts with a dedicated window and guided setup, including trials and status checks", () => {
  const start = section("Start here");
  inOrder(start, "Connect a course tab", "references/desktop-setup.md", "Before discovery",
    "one dedicated window", "ChatGPT banner", "left half", "right half",
    "Follow the chosen goal", "Plan the run", "Confirm settings", "Run the plan");
  assert.match(start, /browser-based status.*trials and resumes/);
  assert.match(start, /Skip desktop setup.*greeting.*report.*connector-only/);
  inOrder(instructions, "### Check the browser", "### Open the training window first",
    "### Discover inside the training window", "### Follow the chosen goal",
    "### Course plan", "### Confirm settings", "## Run the plan");
  assert.doesNotMatch(instructions + desktop, /training.prep|require_escalated|pressKey\(/i);
  assert.equal(existsSync(new URL("scripts/training-prep", skill)), false);
});

test("The tested Chrome setup proceeds directly and other setups require an explicit choice", () => {
  const check = section("Check the browser");
  assert.match(check, /Google Chrome on macOS.*Continue without a warning/);
  assert.match(check, /Different or unverified setup.*separate native picker/);
  assert.match(check, /Help me set up Chrome.*Continue with.*write-in/);
  assert.match(check, /Wait for an explicit choice/);
  assert.match(check, /Skip repeat prompts.*Recheck after a change or lost connection/);
  const connection = section("Connect the selected profile");
  assert.match(connection, /Only when chosen, guide one step at a time.*training profile.*recheck the active setup/);
  assert.match(connection, /Guide me manually.*learner drives/);
});

test("Discovery is scoped to the verified active profile and run-owned tabs", () => {
  const setup = section("Open the training window first");
  inOrder(setup, "active profile", "windows.create(", "window ID", "Immediately guide setup", "Keep that window");
  assert.match(setup, /Never print unrelated tabs/);
  assert.match(setup, /Reuse this run’s window/);
  assert.match(setup, /Never mark a blank placeholder/);
  const discovery = section("Discover inside the training window");
  assert.match(discovery, /Leave original tabs.*untouched/);
  assert.match(discovery, /before navigating.*disposable tab/);
  assert.match(discovery, /Group the first run-owned provider tab before exploring/);
  assert.match(discovery, /delayed popups.*without reloading/);
  assert.match(discovery, /verify the foreground and selected page/);
  assert.match(section("Run the plan"), /agreed one-at-a-time fallback.*without requiring a group/);
  assert.doesNotMatch(section("Run the plan"), /windows\.create|create a normal window/i);
});

test("A real question tests banners once while chat is in the background", () => {
  const alerts = section("1. Test a ChatGPT banner", desktop);
  inOrder(alerts, "question notifications", "on-screen banners", "return shortcut", "Send test",
    "ChatGPT is in the background", "request_user_input_async", "Yes, I saw the banner",
    "No banner", "Only a learner report", "Test again");
  assert.equal(desktop.match(/request_user_input_async/g)?.length, 1);
  assert.match(alerts, /Continue without alerts/);
  assert.match(alerts, /full-screen rule/);
  assert.match(alerts, /Keep chat visible/);
});

test("The learner places chat first, receives the browser shortcut before focus, then verifies both", () => {
  inOrder(desktop, "## 1. Test", "## 2. Put ChatGPT", "separately for each app",
    "custom bindings", "Fn (Globe)+Control+←", "keyboard remaps", "Windows+→",
    "ChatGPT is on the left", "## 3. Put the training browser", "[right shortcut]",
    "Bring the training window forward", "windows.update(windowId", "selected tab",
    "Both visible", "Only now begin discovery");
  assert.match(desktop, /Exit Full Screen/);
  assert.match(desktop, /If uncertain, do not direct a key press/);
  assert.match(desktop, /Keep my layout/);
  assert.match(desktop, /only after confirming the foreground.*Training window ready/);
  assert.match(desktop, /Never ask for keys on an ambiguous window/);
  assert.match(desktop, /handoff as the ready signal/);
});

test("A mixed recommendation is one complete course plan with a separate stopping point", () => {
  const plan = section("Course plan");
  assert.match(plan, /one mixed proposal.*exactly the requested count.*each named provider/);
  assert.match(plan, /Confirm optional status/);
  assert.match(plan, /pace, stop and resume plan on a separate line/);
  assert.match(plan, /Use this set.*Swap a course.*Choose myself.*one native picker/);
  assert.match(plan, /skip the selection question/);
  assert.match(plan, /plan-only request, stop with courses unopened/);
  assert.match(instructions, /cannot establish a safe stopping point, leave that item unopened/);
});

test("A pending picker survives a delay or reconnect without another prompt", () => {
  const choices = section("Learner choices");
  assert.match(choices, /request_user_input_async/);
  assert.match(choices, /omit the extra option from the tool call/);
  assert.match(choices, /Something else \(write your own response\)/);
  assert.match(section("Choose a goal"), /Check what’s due \(.*providers.*courses.*deadlines\)/);
  inOrder(choices, "Before calling the picker", "pending state", "only in the picker",
    "wait for the reply", "reconnect", "Record the answer before acting", "Ignore duplicate or stale replies");
  assert.match(choices, /Never add a picker to a pending handoff/);
});

const proposal = section("Confirm settings");
const review = section("Guided settings review");
const table = proposal.match(/(?:^ *\|.*\|\n)+/m)?.[0] ?? "";
const rows = table.trim().split("\n").slice(2).map(row => row.trim().split("|").slice(1, -1).map(cell => cell.trim()));

test("One visible settings-only table precedes exactly one approval question", () => {
  assert.match(proposal, /visible chat message immediately before the confirmation menu/);
  assert.match(proposal, /Omit questions and feedback.*introduction-only trial/);
  assert.deepEqual(rows.map(([key]) => key),
    ["Playback", "Captions", "Audio", "Optional feedback", "Factual questions", "Personal questions"]);
  assert.ok(rows.every(row => row.length === 3 && row.every(Boolean)));
  assert.doesNotMatch(table, /\?|provider|course title|stop point|browser|checkpoint/i);
  assert.match(proposal.slice(proposal.indexOf(table) + table.length).trimStart(), /^2\. \*\*Immediately open the native menu once/);
  assert.equal(instructions.match(/Would you like to use these suggested settings\?/g)?.length, 1);
  assert.match(proposal, /Yes, use these settings.*No, walk me through each setting.*write-in/);
  assert.match(proposal, /explicit yes.*never confirm unchanged settings again/);
  assert.match(proposal, /plain “no”.*starts \*\*Guided settings review/);
  assert.match(proposal, /Silence accepts nothing/);
  assert.match(proposal, /already supplied or approved all applicable preferences/);
});

test("The walkthrough covers the editable rows in order, one picker at a time", () => {
  const prompts = [...review.matchAll(/^- \*\*([^*]+?)\.?\*\*[^“\n]*“([^”]+)”/gm)];
  assert.deepEqual(prompts.map(match => match[1]), rows.map(([key]) => key));
  for (const [, setting, question] of prompts) {
    assert.match(question, /^I suggest .+\. .+\?$/, setting);
  }
  assert.match(review, /one question per tool call.*Wait for the answer/);
  assert.match(review, /inside the picker question/);
  assert.match(review, /first unanswered setting/);
  assert.match(review, /updated table.*Use these choices.*revisit only that setting/);
  assert.match(review, /without another confirmation/);
  assert.match(review, /remaining unapproved suggestions/);
  assert.match(review, /Reselecting the original value settles that row/);
});

test("Provider guidance distinguishes previews, launches, mute and saved progress", () => {
  const easy = read("references/easyllama.md");
  const know = read("references/knowbe4.md");
  assert.match(easy, /preview can open a new tab/);
  assert.match(easy, /do not establish narration mute/);
  assert.match(know, /finish loading.*empty message/);
  assert.match(know, /different title, stop.*exact heading/);
  assert.match(know, /Check for the new player before retrying/);
  assert.match(instructions, /verify an actual muted state before playback/);
  assert.match(instructions, /player position separately from provider-saved progress/);
});

test("Recurring permissions are scoped to the session and respect the host", () => {
  const grants = section("Repeated permissions");
  assert.match(grants, /Allow for this session.*when the tool supports it/);
  assert.match(grants, /Honor \*\*Allow once\*\*, expiry and denials/);
  assert.match(grants, /never authorize answers, acknowledgments or signatures/);
});
