import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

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
  inOrder(instructions, "### Check the browser", "### Confirm the work profile", "### Open the training window first",
    "### Discover inside the training window", "### Follow the chosen goal",
    "### Course plan", "### Confirm settings", "## Run the plan");
  assert.doesNotMatch(instructions + desktop, /training.prep|require_escalated|pressKey\(/i);
  assert.equal(existsSync(new URL("scripts/training-prep", skill)), false);
});

test("Tested Chrome goes directly to profile confirmation and other setups require an explicit choice", () => {
  const check = section("Check the browser");
  assert.match(check, /Google Chrome on macOS.*Continue without a warning.*Confirm the work profile/);
  assert.match(check, /Different or unverified setup.*separate native picker/);
  assert.match(check, /Help me set up Chrome.*Continue with.*write-in/);
  assert.match(check, /Wait for an explicit choice/);
  assert.match(check, /Skip repeat prompts.*Recheck after a change or lost connection/);
  const connection = section("Connect the selected profile");
  assert.match(connection, /Only when chosen, guide one step at a time.*training profile.*recheck the active setup/);
  assert.match(connection, /Guide me manually.*missing browser control.*learner opens the separate window/i);
});

test("Chrome asks about the named work profile before opening the required window", () => {
  const start = section("Start here");
  inOrder(start, "Confirm the work profile", "one dedicated window", "ChatGPT banner");
  const profile = section("Confirm the work profile");
  assert.match(profile, /without claiming it’s active/);
  assert.match(profile, /‘\[name\]’.*employer’s single sign-on.*find and open your courses/);
  assert.match(profile, /Yes, use \[name\].*Use another profile.*Help me check.*Wait for the answer/);
  assert.match(profile, /already explicitly identified the work profile/);
  assert.match(profile, /skip the yes\/no question.*Which Chrome profile/);
  assert.match(profile, /connected work profile directly.*personal window/);
  assert.match(profile, /profile icon.*ChatGPT extension.*Refresh the connection list/);
  assert.match(profile, /duplicate names.*still ambiguous, pause browser work/);
  assert.match(profile, /unchanged connection during this run/);
  assert.match(section("Discover inside the training window"), /Verify the signed-in learner separately on each portal/);
});

test("Explicit work profiles take precedence and fresh chats can locate the window before opening records", () => {
  const profile = section("Confirm the work profile");
  inOrder(profile, "already explicitly identified the work profile", "go straight to step 5",
    "visible profile indicator", "multiple connections");
  const setup = section("Open the training window first");
  inOrder(setup, "fresh chat", "active-run.json", "live connection", "portal account", "checkpoint");
  assert.match(setup, /stale or missing.*learner/);
  assert.match(section("Run the plan"), /active-run\.json.*opaque connection.*window.*tab IDs.*no titles, URLs or answers/i);
});

test("The Computer Use profile check binds only the chosen, current Chrome connection", async () => {
  // Exercise the shipped example with synthetic metadata and no browser or network access.
  const code = section("Confirm the work profile").match(/```javascript\n([\s\S]+?)\n```/)[1];
  const work = {id: "b", type: "extension", family: "chrome", profileName: "Office",
    metadata: {extensionInstanceId: "instance"}};
  const personal = {...work, id: "a", profileName: "Personal", metadata: {extensionInstanceId: "other"}};
  let profiles = [personal, work];
  const requests = [];
  const cua = {
    listBrowsers: async options => {
      assert.equal(options.emit, false);
      return profiles;
    },
    getBrowser: async ({id}) => {
      requests.push(id);
      return {browserId: id};
    },
  };
  const bind = runInNewContext(code + "\ntrainingChrome", {cua});
  const selected = await bind(work);
  assert.equal(selected.browserId, work.id);
  assert.equal(await bind(work, selected), selected);
  assert.equal(await bind(work, {browserId: personal.id}), null);
  assert.equal(await bind(null), null);
  assert.equal(await bind({...work, type: "iab"}), null);
  assert.equal(await bind({...work, family: "edge"}), null);
  profiles = [work, {...personal, profileName: work.profileName}];
  assert.equal(await bind(work, selected), selected);
  for (const inventory of [
    [], [personal], [work, work], [{...work, id: "c"}], [{...work, type: "iab"}],
    [{...work, family: "edge"}], [{...work, profileName: "Personal"}],
    [{...work, metadata: personal.metadata}], [{...work, metadata: undefined}],
  ]) {
    profiles = inventory;
    assert.equal(await bind(work), null);
  }
  assert.deepEqual(requests, [work.id]);
});

test("A confirmed profile goes straight to window creation without a layout decision", () => {
  const setup = section("Open the training window first");
  // The 1.3.0 picker appeared before creation, so an ordering check alone missed it.
  assert.doesNotMatch(setup, /Guide me manually|Open the training window\*\*|[^\n]*window[^\n]*\?/i);
  assert.match(setup, /required for every managed browser run/);
  assert.match(setup, /Never ask whether to open.*group/);
  inOrder(setup, "without announcing or creating", "For a new window only",
    "without waiting for a reply", "windows.create(");
  assert.match(setup, /If creation is unsupported.*New Window.*prior window IDs/);
  assert.match(setup, /pause browser work until.*verified/);
  assert.match(section("Check the browser"), /If no browser control is available.*Guide me manually/);
  assert.match(section("Choose a goal"), /separate window.*by provider/);
  assert.match(section("Choose a goal"), /already gave a goal, act on it/);
});

test("The plugin starter and both setup examples request the same scoped browser work", () => {
  const [starter] = JSON.parse(read("../../.codex-plugin/plugin.json")).interface.defaultPrompt;
  assert.match(starter, /For browser tasks, open a separate window and group training tabs by provider/);
  for (const text of [instructions, read("../../README.md")]) {
    assert.ok(text.includes(`> ${starter}\n`));
  }
});

test("Discovery is scoped to the confirmed training profile and run-owned tabs", () => {
  const setup = section("Open the training window first");
  inOrder(setup, "confirmed profile", "verified browser handle", "windows.create(", "window ID", "Immediately guide setup", "Keep that window");
  assert.match(section("Check the browser"), /Never print unrelated tabs/);
  assert.match(setup, /Never reuse another profile’s controls/);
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

test("Every proposed reply uses one native menu including dynamic actions and closing offers", () => {
  const choices = section("Learner choices");
  assert.match(section("Start here"), /Learner choices.*every reply/);
  assert.match(choices, /one possible reply.*invent.*mid-run/);
  assert.match(choices, /before sending.*final.*picker/i);
  assert.match(choices, /yes\/no.*next action.*follow-up/i);
  assert.match(choices, /exactly one.*write-in.*automatically/);
  assert.match(choices, /no suggested answers.*open-ended/);
  assert.match(choices, /purely informational.*no menu/i);
  assert.doesNotMatch(instructions, /when you.re ready,? (?:say|type)|you can say|reply (?:with|by typing) [“"]/i);
  assert.match(section("Outstanding items"), /Learner choices/);
  assert.doesNotMatch(instructions, /use no picker|if the host cannot display.*numbered list/i);
  assert.match(section("Confirm settings"), /inside the picker.*only when there is no picker/);
  const stopped = section("Pause and resume");
  inOrder(stopped, "planned stop", "checkpoint", "player position", "native picker", "Stay paused", "Resume");
  assert.match(stopped, /no second menu.*silence/i);
  assert.match(stopped, /already reached.*new stopping point/);
  assert.match(stopped, /return later still calls for the menu/);
  assert.match(section("Run the plan"), /Pause and resume/);
});

test("The visible tab follows discovery, work, temporary focus and completion", async () => {
  const display = section("Choose and verify the tab", desktop);
  const code = display.match(/```javascript\n([\s\S]+?)\n```/)?.[1];
  assert.ok(code, "The desktop guide must ship the tab selection helper");
  const view = runInNewContext(code + "\ntrainingView");
  const tab = (id, active = false) => ({windowId: 8, id, active, url: "https://example.org/"});
  const blank = {...tab(1, true), url: "about:blank"};
  const tabs = [blank, tab(2), tab(3), tab(4), tab(5)];
  const target = (state, all = tabs) => view(all, 8, state);
  // Test the instructions against an active setup blank and background work tabs.
  assert.equal(target({portal: "2"}), 2);
  assert.equal(target({portal: 3}), 3);
  assert.equal(target({players: [4, 5], portal: 3}), 4);
  assert.equal(target({players: [4, 5], temporary: 5}), 5);
  const switched = [tab(4), tab(5, true)];
  assert.equal(target({players: [4, 5]}, switched), 4);
  assert.equal(target({players: [5], fallback: 4}), 5);
  assert.equal(target({players: [], fallback: 4}), 4);
  assert.equal(target({players: [4, 5], hold: true}), null);
  assert.equal(target({players: [4], temporary: 99}), null);
  assert.equal(target({players: [4]}, [tab(4, true)]), null);
  assert.equal(target({portal: 2}, [{...tab(2), windowId: 9}, blank]), null);
  assert.equal(target({portal: 2}, [blank, tab(2, true)]), null);
  assert.equal(target({portal: 2}, [blank, {...tab(2), url:"chrome://newtab/"}]), null);
  assert.equal(target({portal: 2}, [blank, {...tab(2), url:undefined}]), null);
  assert.equal(target({portal: 2}, [blank, tab(2), tab(2)]), null);
  assert.equal(target({portal: "opaque"}), null);
  assert.equal(target({}), null);
});

test("Active selection is verified separately from focus before the first portal action", () => {
  const display = section("Keep the work visible", desktop) + section("Choose and verify the tab", desktop);
  assert.match(section("Start here"), /Keep the work visible/);
  assert.match(section("Discover inside the training window"), /Keep the work visible.*before exploring/);
  assert.match(section("Run the plan"), /first verified player.*Keep the work visible/);
  assert.match(display, /native tab strip.*verify/i);
  assert.match(display, /active.*window.*page/);
  assert.match(display, /handoff.*learner/i);
  assert.match(display, /cleanup.*recheck/i);
  assert.doesNotMatch(instructions + desktop, /tabs\.update\([\s\S]{0,40}active|Number\([^)]*providerTabId/);
  assert.doesNotMatch(instructions, /Test reversible navigation/);
});

const proposal = section("Confirm settings");
const review = section("Guided settings review");
const table = proposal.match(/(?:^ *\|.*\|\n)+/m)?.[0] ?? "";
const rows = table.trim().split("\n").slice(2).map(row => row.trim().split("|").slice(1, -1).map(cell => cell.trim()));

test("One visible settings-only table precedes exactly one approval question", () => {
  assert.match(proposal, /visible chat message immediately before the confirmation menu/);
  assert.deepEqual(rows.map(([key]) => key),
    ["Factual questions", "Personal questions", "Captions", "Playback", "Audio", "Optional feedback"]);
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

test("A trial keeps both modes visible without authorizing later work", () => {
  const preferences = section("Preferences for this run");
  assert.match(section("Start here"), /both question modes.*trials/);
  assert.match(proposal, /all six rows.*introduction-only trial/);
  assert.doesNotMatch(instructions, /omit questions|only applicable preferences|skip.*question rows/i);
  assert.match(proposal, /Only if you continue.*both question rows/);
  assert.match(preferences, /explicit.*saved.*defaults/i);
  assert.match(proposal, /leave unanswered.*submission/i);
  assert.match(proposal, /known attempt limits.*immediate grading.*factual row before approval/);
  assert.match(section("Run the plan"), /newly discovered grading limit.*pause.*native picker/);
  assert.match(read("references/knowbe4.md"), /stall.*within the agreed stopping point/i);
  assert.match(section("After preferences are settled"), /do not collect.*fill.*submit.*beyond/i);
  assert.match(review, /deferred.*fixed/i);
  assert.match(section("Follow the chosen goal"), /status only.*stop before launching/i);
});

test("The actual table and walkthrough distinguish automatic answers from waiting for the learner", () => {
  const [, suggested, other] = rows.find(([key]) => key === "Factual questions");
  for (const text of [suggested, review]) {
    assert.match(text, /course material/i);
    assert.match(text, /web .*if needed/i);
    assert.match(text, /correct/i);
    assert.match(text, /submit/i);
  }
  assert.match(other, /ask me .*each/i);
  const run = section("Run the plan");
  assert.match(run, /course material first.*web search.*public.*private/i);
  assert.match(run, /before submitting.*correction/i);
  assert.match(run, /ask mode.*wait.*each/i);
});

test("Advance answers use provider evidence and the learner's actual responses", () => {
  const prefs = section("Preferences for this run");
  assert.match(prefs, /before.*table.*EasyLlama.*KnowBe4/i);
  assert.match(prefs, /examples.*never.*assume/i);
  const [, suggested, other] = rows.find(([key]) => key === "Personal questions");
  for (const text of [suggested, review]) {
    assert.match(text, /up front/i);
    assert.match(text, /prefill/i);
    assert.match(text, /confidence/i);
    assert.match(text, /how often.*email/i);
  }
  assert.match(other, /ask me .*each/i);
  const after = section("After preferences are settled");
  assert.match(after, /before launching.*separate/i);
  assert.match(after, /never infer/i);
  assert.match(after, /provider, account, course.*topic.*scale/i);
  assert.match(after, /Ask me when it comes up/);
  assert.match(read("references/easyllama.md"), /confidence.*skill.*scale/i);
  assert.match(read("references/knowbe4.md"), /frequency.*sender details.*links.*reporting/);
});

test("Captions are managed at launch and resume, with a fallback for missing narration", () => {
  const [, setting, fallback] = rows.find(([key]) => key === "Captions");
  assert.match(setting, /^On.*narration/i);
  assert.match(fallback, /transcript/i);
  assert.doesNotMatch(setting + fallback + review, /on or off|caption setting|^\- \*\*Captions/im);
  assert.match(review, /skip.*Captions/i);
  const run = section("Run the plan");
  assert.match(run, /launch.*resume.*enable.*verify.*captions/i);
  assert.match(run, /transcript.*authorized audio.*hold.*answer/i);
  assert.match(read("references/easyllama.md"), /restore.*captions/i);
  assert.match(read("references/knowbe4.md"), /captions.*pause.*clock/i);
});

test("The walkthrough covers the editable rows in order, one picker at a time", () => {
  const prompts = [...review.matchAll(/^- \*\*([^*]+?)\.?\*\*[^“\n]*“([^”]+)”/gm)];
  assert.deepEqual(prompts.map(match => match[1]), rows.map(([key]) => key).filter(key => key !== "Captions"));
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
