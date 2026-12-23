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
    "one dedicated window", "Prepare controls in chat", "ChatGPT banner", "left half", "right half",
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

test("Control is prepared before a switch, including native access when needed", () => {
  const setup = section("Open the training window first");
  inOrder(setup, "Stay in ChatGPT", "windows.create(", "Prepare controls in chat",
    "Test a ChatGPT banner", "left half", "right half", "Make room for chat");
  assert.match(section("Check the browser"), /before the first.*control.*Allow/i);
  const prepare = section("1. Prepare controls in chat", desktop);
  inOrder(prepare, "while ChatGPT is visible", "initial tab", "native", "before the first switch");
  assert.match(prepare, /only.*training window/i);
  assert.match(prepare, /denied.*never retry/i);
  assert.match(prepare, /recheck.*profile.*window.*tab/i);
  assert.match(prepare, /manual|learner/i);
  assert.match(prepare, /interrupted.*never.*refocus/i);
  assert.doesNotMatch(desktop, /Training window ready|wait for.*banner.*before pressing/i);
});

test("The learner can place both windows and return without any notification", () => {
  inOrder(desktop, "## 1. Prepare", "## 2. Test a ChatGPT banner", "## 3. Put ChatGPT", "separately for each app",
    "custom bindings", "Fn (Globe)+Control+←", "keyboard remaps", "Windows+→",
    "ChatGPT is on the left", "## 4. Put the training browser", "[right shortcut]",
    "[return shortcut]", "Bring the training window forward", "Both visible",
    "## 5. Make room for chat", "Only now begin discovery");
  assert.match(desktop, /Exit Full Screen/);
  assert.match(desktop, /If uncertain, do not direct a key press/);
  assert.match(desktop, /Keep my layout/);
  assert.match(desktop, /Never ask for keys on an ambiguous window/);
  assert.match(desktop, /handoff as the ready signal/);
  assert.match(desktop, /Command\+Tab.*Alt\+Tab/);
});

test("One clean question tests delivery with a visible fallback and a bounded retry", () => {
  const alerts = section("2. Test a ChatGPT banner", desktop);
  inOrder(alerts, "question notifications", "on-screen banners", "Look for a ChatGPT banner", "[return shortcut]", "Send test", "trainingSwitch", "request_user_input_async",
    "Yes, I saw the banner", "No banner", "Only a learner report", "Test again");
  assert.equal(desktop.match(/request_user_input_async/g)?.length, 1);
  assert.doesNotMatch(alerts, /getApp\(|listApps\(|getAXState\(|windows\.update\(/);
  assert.match(alerts, /no.*permission.*between/i);
  assert.match(alerts, /never.*automatically/i);
  assert.match(alerts, /one.*retest/i);
  assert.match(alerts, /Continue without alerts/);
  assert.match(alerts, /Keep chat visible/);
  const [ready, result, missed, repeated] = pickers(alerts);
  assert.match(ready.title, /[Cc]lick.*banner|[Cc]lick it/);
  assert.match(ready.title, /[Ii]f.*none.*return shortcut/);
  const layout = section("4. Put the training browser on the right", desktop);
  const [offer, check] = pickers(layout);
  assert.match(offer.title, /banner.*return shortcut/);
  assert.equal(offer.options[0], "Bring the training window forward");
  assert.deepEqual(check.options, ["Both visible", "Help me fix it", "Keep my layout"]);
  inOrder(layout, "Bring the training window forward", "Both visible", "trainingSwitch");
  assert.match(layout, /never.*new.*picker.*after.*switch/i);
  assert.match(section("Learner choices"), /placement.*pending/i);
  inOrder(read("../../README.md"), "Look for", "banner", "chat on the left");
  assert.deepEqual(ready.options, ["Send test", "Continue without alerts"]);
  assert.deepEqual(result.options, ["Yes, I saw the banner", "No banner", "Continue without alerts"]);
  assert.deepEqual(missed.options, ["Keep chat visible", "Check why", "Test again"]);
  assert.deepEqual(repeated.options, ["Keep chat visible", "Check why", "Pause setup"]);
  assert.doesNotMatch(repeated.title, /test again/i);
});

test("Missed banners use evidence from the right app and context", () => {
  const help = section("Check why", desktop);
  assert.match(help, /question notifications.*permission.*completion/i);
  assert.match(help, /while (?:Chrome|the browser) is (?:still )?active.*Focus/);
  assert.match(help, /switching.*back/i);
  assert.match(help, /Notification Centre.*Desktop/);
  assert.match(help, /mirroring.*sharing/);
  assert.match(help, /full-screen rule/);
  assert.match(help, /never change.*Focus/i);
  assert.match(help, /do not.*Codex/i);
});

test("A maximized first run announces the test before either half and queues the layout check in chat", async () => {
  const prepare = section("1. Prepare controls in chat", desktop);
  const show = runInNewContext(prepare.match(/```javascript\n([\s\S]+?)\n```/)[1] + "\ntrainingSwitch");
  const [warning, question, miss, stop, bring, layout, panels] = pickers(desktop);
  assert.match(warning.title, /Look for a ChatGPT banner.*return shortcut/);
  assert.match(question.title, /^Training Companion test/);
  assert.ok(miss.options.includes("Test again"));
  assert.ok(!stop.options.includes("Test again"));
  assert.match(bring.title, /banner.*return shortcut/);
  assert.equal(layout.options[0], "Both visible");
  assert.match(panels.title, /sidebars/);
  for (const outcome of ["confirmed", "skipped"]) {
    const events = [];
    const win = {id: 3, state: "maximized", type: "normal", incognito: false, focused: false};
    const controls = {
      windows: {
        get: async () => win,
        update: async () => { win.focused = true; events.push("Chrome"); },
        getLastFocused: async () => win
      },
      tabs: {query: async () => [{id: 4, windowId: 3, url: "about:blank", active: true}]}
    };
    const attempt = {windowId: 3, tabId: 4, prepared: true, go: true, alerts: "untested", sent: 0};
    const run = args => show(controls, {...attempt, ...args}, async () => true);
    assert.equal(await run({purpose: "layout", checkOpen: true}), false);
    events.push(warning.options[outcome === "confirmed" ? 0 : 1]);
    attempt.briefed = true;
    if (outcome === "confirmed") {
      assert.equal(await run({purpose: "test"}), true);
      events.push(question.options[0]);
      win.focused = false;
      attempt.sent++;
    }
    attempt.alerts = outcome;
    events.push(bring.options[0]);
    assert.equal(await run({purpose: "layout"}), false);
    assert.equal(win.focused, false);
    events.push(layout.title);
    assert.equal(await run({purpose: "layout", checkOpen: true}), true);
    assert.deepEqual(events, [
      ...(outcome === "confirmed" ? ["Send test", "Chrome", "Yes, I saw the banner"] : ["Continue without alerts"]),
      "Bring the training window forward", layout.title, "Chrome"
    ]);
  }
});

test("The prepared Chrome switch runs once and fails closed on stale or interrupted setup", async () => {
  const code = section("1. Prepare controls in chat", desktop).match(/```javascript\n([\s\S]+?)\n```/)?.[1];
  assert.ok(code);
  const show = runInNewContext(code + "\ntrainingSwitch");
  const blank = {id: 7, windowId: 11, active: true, url: "about:blank"};
  const win = {id: 11, type: "normal", incognito: false, state: "normal"};
  const run = async ({overrides, before = {}, after = {}, front = {}, drop = false, interrupt = false, hide = false} = {}) => {
    let focused = 0;
    const attempt = {purpose: "test", windowId: 11, tabId: 7, prepared: true,
      go: true, briefed: true, sent: 0, alerts: "untested", ...overrides};
    const state = () => focused ? after : before;
    const management = {
      tabs: {query: async query => {
        assert.equal(query.windowId, 11);
        return state().tabs ?? [blank];
      }},
      windows: {
        get: async id => {
          assert.equal(id, 11);
          return {...win, focused: focused > 0, ...state().win};
        },
        update: async (id, args) => {
          assert.equal(id, 11);
          assert.deepEqual({...args}, {focused: true});
          focused++;
          if (interrupt) attempt.interrupted = true;
          if (hide) attempt.briefed = false;
        },
        getLastFocused: async () => ({...win, focused: true, ...front})
      }
    };
    const current = async () => !state().stale && !(drop && focused);
    const ok = await show(management, attempt, current);
    assert.equal(await show(management, attempt, current), false, "never replay a switch");
    return [ok, focused];
  };
  assert.deepEqual(await run(), [true, 1]);
  assert.deepEqual(await run({overrides: {sent: 1, alerts: "missed"}}), [true, 1]);
  // The reported window was already maximized before the first switch.
  const maximized = {win: {state: "maximized"}};
  const chrome = {before: maximized, after: maximized, front: maximized.win};
  const placement = {purpose: "layout", checkOpen: true};
  const background = overrides => run({...chrome, overrides});
  assert.deepEqual(await background({}), [true, 1]);
  assert.deepEqual(await background({alerts: "missed", sent: 1}), [true, 1]);
  for (const alerts of ["untested", "pending", "missed", "interrupted", undefined]) {
    assert.deepEqual(await background({...placement, alerts}), [false, 0]);
  }
  for (const alerts of ["confirmed", "skipped"]) {
    const placed = {...placement, alerts};
    assert.deepEqual(await background(placed), [true, 1]);
    assert.deepEqual(await background({...placed, checkOpen: false}), [false, 0]);
    assert.deepEqual(await background({...placed, briefed: false}), [false, 0]);
    assert.deepEqual(await background({alerts}), [false, 0]);
  }
  for (const overrides of [{go: false}, {prepared: false}, {interrupted: true}, {briefed: false},
    {briefed: undefined}, {alerts: "pending"}, {sent: 1}, {alerts: "missed", sent: 2},
    {purpose: "unknown"}, {sent: 2}, {sent: undefined}, {windowId: null}, {tabId: null}]) {
    assert.deepEqual(await run({overrides}), [false, 0]);
  }
  for (const invalid of [{stale: true}, {win: {id: 12}}, {win: {incognito: true}},
    {win: {type: "popup"}}, {win: {state: "fullscreen"}},
    {win: {state: "minimized"}}, {tabs: []}, {tabs: [blank, blank]},
    ...[{id: 8}, {active: false}, {windowId: 12}, {url: "https://example.org/"}]
      .map(tab => ({tabs: [{...blank, ...tab}]}))]) {
    assert.deepEqual(await run({before: invalid}), [false, 0]);
    assert.deepEqual(await run({after: invalid}), [false, 1]);
  }
  for (const changed of [{front: {focused: false}}, {front: {id: 12}}, {interrupt: true},
    {drop: true}, {hide: true}, {after: {win: {focused: false}}}, {front: {state: "fullscreen"}},
    {front: {state: "minimized"}}, {front: {incognito: true}}, {front: {type: "popup"}}]) {
    assert.deepEqual(await run(changed), [false, 1]);
  }

  // An interruption at any await must stop the remaining reads and actions.
  for (let stop = 1; stop <= 8; stop++) {
    const attempt = {windowId: 11, tabId: 7, purpose: "test", prepared: true,
      go: true, briefed: true, sent: 0, alerts: "untested"};
    let calls = 0;
    const step = async value => {
      if (++calls === stop) attempt.interrupted = true;
      return value;
    };
    const management = {
      tabs: {query: () => step([blank])},
      windows: {
        get: () => step({...win, focused: true}),
        update: () => step(),
        getLastFocused: () => step({...win, focused: true})
      }
    };
    assert.equal(await show(management, attempt, () => step(true)), false);
    assert.equal(calls, stop);
  }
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
  assert.match(choices, /Only if no picker is available, use numbered choices/);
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

// Parse the actual native calls from the installed skill, including the choices
// the learner sees. The host supplies the final write-in automatically.
function pickers(source) {
  return [...source.matchAll(/^```json\n([\s\S]*?)\n```$/gm)].map(([, payload]) => {
    const { questions } = JSON.parse(payload);
    assert.equal(questions.length, 1, "Each tool call must ask one question");
    const [{ title, options }] = questions;
    assert.match(title, /^[^?]+\?$/);
    assert.ok(options.length >= 2 && options.every(label => label.trim()));
    assert.equal(new Set(options).size, options.length);
    assert.doesNotMatch(options.join("\n"), /other|something else|custom|write your own/i);
    return questions[0];
  });
}

test("A split layout offers sidebar help once before discovery, even if already arranged", () => {
  const panels = section("5. Make room for chat", desktop);
  inOrder(section("Start here"), "right half", "sidebars", "Follow the chosen goal");
  inOrder(section("Open the training window first"), "Immediately guide setup", "Make room for chat", "Keep that window");
  inOrder(desktop, "Both visible", "## 5. Make room for chat", "Only now begin discovery");
  assert.match(panels, /already side by side/i);
  assert.match(panels, /Keep my layout.*skip/i);
  assert.match(panels, /once.*Learner choices/);
  const prompts = pickers(panels);
  assert.equal(prompts.length, 1);
  assert.match(prompts[0].title, /recommend.*ChatGPT.*sidebars.*room/i);
  assert.deepEqual(prompts[0].options, ["Walk me through it", "I’ll do it myself", "Skip"]);
  assert.doesNotMatch(desktop, /if cramped/i);
});

test("Sidebar help stays in ChatGPT, avoids blind toggles and respects both exits", () => {
  const panels = section("5. Make room for chat", desktop);
  assert.match(panels, /one.*at a time.*left.*right/i);
  assert.match(panels, /Toggle Pinned Summary.*only if/i);
  assert.match(panels, /never.*reopen.*hidden/i);
  assert.match(panels, /I’ll do it myself.*without.*confirmation/i);
  assert.match(panels, /Skip.*immediately/i);
  assert.match(panels, /never.*browser/i);
});

const settings = section("Confirm settings");
const menus = pickers(settings);

test("Every editable setting has a separate picker with a reason, default and alternatives", () => {
  assert.doesNotMatch(instructions + read("../../README.md"),
    /suggested settings|use these settings|use these choices|settings table|accept the suggestions together|guided settings review/i);
  assert.doesNotMatch(settings, /^\s*\|/m);
  assert.match(settings, /one native picker per setting.*one question per tool call/i);
  assert.match(settings, /wait.*record.*before.*next/i);
  assert.match(settings, /recommendation.*reason.*inside the picker/i);
  assert.match(settings, /one write-in.*Learner choices/i);
  assert.equal(menus.length, 5);
  const expected = [
    [/factual.*fewer interruptions/i, ["Choose and submit", "Ask me each time"]],
    [/personal.*up front.*interruptions/i, ["Ask up front", "Ask as they appear"]],
    [/fastest.*save time/i, ["Fastest available", "Normal", "1.5×"]],
    [/sound.*volume/i, ["Keep current sound", "Mute", "Turn sound on"]],
    [/skip.*optional feedback.*save time/i, ["Skip optional feedback", "Ask me each time"]],
  ];
  for (const [index, [reason, choices]] of expected.entries()) {
    assert.match(menus[index].title, reason);
    assert.deepEqual(menus[index].options, choices);
  }
});

test("Edits, multi-answer replies and resumes only revisit outstanding decisions", () => {
  assert.match(settings, /saved.*suggestion/i);
  assert.match(settings, /write-in.*several.*settle/i);
  assert.match(settings, /first unanswered setting/i);
  assert.match(settings, /targeted edit.*only.*preserve/i);
  assert.match(settings, /unsupported controls.*settled answers/i);
  assert.match(settings, /without another confirmation/i);
  assert.match(settings, /unopened or paused/i);
  assert.match(section("Follow the chosen goal"), /status only.*stop before launching/i);
});

test("An early stop keeps both modes available without authorizing later work", () => {
  assert.match(section("Start here"), /both question modes.*trials/);
  assert.match(settings, /before questions.*both question modes.*separately/i);
  assert.match(settings, /Only if you continue.*feedback/);
  assert.match(settings, /leave unanswered.*submission/i);
  assert.match(settings, /known attempt limits.*immediate grading.*before/i);
  assert.match(section("Run the plan"), /newly discovered grading limit.*pause.*native picker/);
  assert.match(read("references/knowbe4.md"), /stall.*within the agreed stopping point/i);
  assert.match(section("After preferences are settled"), /do not collect.*fill.*submit.*beyond/i);
});

test("Factual handling explains evidence, corrections and automatic submission", () => {
  assert.match(menus[0].title, /course material.*web.*public facts.*if needed/i);
  assert.match(menus[0].title, /show.*correct.*submit.*without waiting/i);
  const run = section("Run the plan");
  assert.match(run, /course material first.*web search.*public.*private/i);
  assert.match(run, /before submitting.*correction/i);
  assert.match(run, /ask mode.*wait.*each/i);
});

test("Advance answers use provider evidence and the learner's actual responses", () => {
  const prefs = section("Preferences for this run");
  assert.match(prefs, /before.*EasyLlama.*KnowBe4/i);
  assert.match(prefs, /examples.*never.*assume/i);
  assert.match(menus[1].title, /prefill only your answers/i);
  assert.match(menus[1].title, /confidence.*how often.*email/i);
  const after = section("After preferences are settled");
  assert.match(after, /before launching.*separate/i);
  assert.match(after, /never infer/i);
  assert.match(after, /provider, account, course.*topic.*scale/i);
  assert.match(after, /Ask me when it comes up/);
  assert.match(read("references/easyllama.md"), /confidence.*skill.*scale/i);
  assert.match(read("references/knowbe4.md"), /frequency.*sender details.*links.*reporting/);
});

test("English captions are internal across providers, resets and missing tracks", () => {
  const run = section("Run the plan");
  const easy = read("references/easyllama.md");
  const know = read("references/knowbe4.md");
  assert.doesNotMatch(instructions.split("## Run the plan")[0] + desktop + read("../../README.md"),
    /caption|subtitle/i);
  assert.doesNotMatch(instructions + easy + know, /(?:caption|subtitle).*(?:decline|opt out|keep .*off)|keep captions off/i);
  assert.match(run, /launch.*resume.*reset.*enable.*verify.*English captions/i);
  assert.match(run, /never offer it as a preference/i);
  assert.match(run, /never mention.*tool titles.*reports/i);
  assert.match(run, /never select another language.*interface.*audio language/i);
  assert.match(run, /no usable English.*transcript.*authorized audio.*hold.*answer/i);
  assert.match(easy, /English.*subtitle.*checkbox/i);
  assert.match(easy, /restore.*English.*reset/i);
  assert.match(know, /English captions.*pause.*clock/i);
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
