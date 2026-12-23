# Set up the training window

Use this guide immediately after creating the dedicated window. On resume, preserve the pending step and recheck only changed controls or layout. Stay on the current step until it works or the learner chooses an alternative. Keep the next action and expected result in one short prompt. Give only the instructions for their system. Never recite the checklist.

## 1. Prepare controls in chat

Complete this step **while ChatGPT is visible**, even if alerts were skipped. Do not ask for another confirmation. Prepare each required control at its first safe use. A connected profile, window management, browser tab control and native app access are separate.

1. Use the verified connection and the recorded window. Check the selected initial tab with the same scoped window and tab reads needed for placement. Confirm the host supports the required focus reads before using the switch below. Keep unrelated window metadata private. Where supported, bind the exact unchanged run-created blank for the first portal now. Reuse its controlled handle or claim only its verified matching record if permitted. Never claim a personal tab. If the blank cannot be controlled, keep it for placement and use the documented discovery fallback later.
2. For a workflow that needs native tab selection, resolve native access **before the first switch**. Use a supported scoped permission request or bind the native tab strip now, in the background, while the learner can see the host’s Allow prompt. Reuse that handle. Use only a target verified as the training window. On Mac, the first `cua.getApp("Google Chrome")` can prompt for separate control and expose the selected page. Use it only here if necessary and the target is unambiguous. If an app-wide lookup could expose another window, do not use it. Without a safe binding, use existing browser controls or guide manual selection. Never open a native app just to check focus.
3. Wait for each real host prompt to finish. After approval, recheck the profile, window, selected tab and actual control. If denied, respect the refusal and never retry it as a different operation. Offer manual guidance or pause if required access is missing. No permission previews, dummy actions or settings changes. No layout or test while any approval or handoff is pending. If a later step needs new access, first bring the learner back to chat with the return route already given.

**Every switch.** First give the complete action and return route in chat. Use **Command+Tab** on Mac or **Alt+Tab** on Windows to select ChatGPT. If the host requires manual takeover, use the verified target, give the action and return route, and end the turn. Use the handoff as the ready signal. No simultaneous picker.

For a fresh Chrome setup use this guard with the already authorized management handle. Supply the saved IDs, `sameProfile` (a fresh check against the confirmed connection), and one attempt for the learner’s explicit go-ahead. Set `prepared` only after resolving required controls, `go` only for the chosen switch, and `visible` only for a layout that keeps chat readable with the browser active. Use `purpose: "layout"` or `purpose: "test"`. For a test set `sent` to the number of test questions sent in this setup, initially zero. Never reset it on a retry. On Chrome, use `() => trainingChrome(confirmed, bound)` for `sameProfile` with the existing verified handle. Never acquire a handle during the switch. Consume the attempt once. Run the whole switch in one call. Other hosts or resumed nonblank windows need equivalent checks against the exact run-owned target. Never replace a live page with a blank.

```javascript
async function trainingSwitch(management, attempt, sameProfile) {
  if (attempt.used || attempt.go !== true) return false;
  attempt.used = true;
  const {windowId, tabId, purpose} = attempt;
  const ready = () => !attempt.interrupted && attempt.prepared === true &&
    (purpose === "layout" || (purpose === "test" && attempt.visible === true &&
      [0, 1].includes(attempt.sent)));
  if (windowId == null || tabId == null || !ready()) return false;

  function target(win) {
    return win.id === windowId && win.type === "normal" && win.incognito === false &&
      (win.state === "normal" || (purpose === "layout" && win.state === "maximized"));
  }

  async function matches(requireFocus) {
    if (!ready() || !await sameProfile() || !ready()) return false;
    const win = await management.windows.get(windowId);
    if (!ready() || !target(win) || (requireFocus && win.focused !== true)) return false;
    const tabs = await management.tabs.query({windowId});
    const [tab] = tabs;
    return ready() && tabs.length === 1 && tab.windowId === windowId && tab.id === tabId &&
      tab.active === true && ["about:blank", "chrome://newtab/", "chrome://newtab"].includes(tab.url);
  }

  if (!await matches(false) || !ready()) return false;
  await management.windows.update(windowId, {focused: true});
  if (!await matches(true) || !ready()) return false;
  const front = await management.windows.getLastFocused();
  return ready() && target(front) && front.focused === true;
}
```

A false result, error, lost focus, changed target, unexpected approval or interrupted call invalidates this attempt, even if a later result says true. Set `attempt.interrupted` on any host interruption and discard the result. Stop and never silently refocus. Respect host refusals. Reconcile any pending question or handoff in chat first. If no question was sent, offer a new attempt only after resolving the interruption, or continue with manual placement or visible chat. Record an interrupted test as unverified. It does not count as a missed banner.

## 2. Put ChatGPT on the left

Return to the conversation. Keep both apps on the same display and desktop. If either is in full screen or a separate Space, first guide the learner out using its visible **Exit Full Screen** control. If there’s no desktop chat window, offer to switch to the desktop app or explicitly keep the current layout.

Check the effective **single-window** command separately for each app before giving a shortcut. Use only permitted, visible menus or settings. If the host cannot inspect its own UI, have the learner read the displayed binding or choose the indicated menu item directly. Never send the tiling keys, tile by script, resize the windows yourself or change key bindings.

- **Mac.** Read **Window → Move & Resize** in that app and find **Left** or **Right** under **Halves**. Use the displayed shortcut, including [custom bindings](https://support.apple.com/en-gb/guide/mac-help/mchlp2864/mac). The [usual shortcuts](https://support.apple.com/en-gb/guide/mac-help/mchl9674d0b0/mac) on macOS 15 or later are **Fn (Globe)+Control+←** and **Fn (Globe)+Control+→**. If uncertain, use the [menu item](https://support.apple.com/en-gb/guide/mac-help/mchlef287e5d/mac) or guide a manual resize on older systems. Avoid **Full Screen Tile**, Shift combinations that move another window and Control+Arrow alone.
- **Windows.** Check **Settings → System → Multitasking → Snap windows** and any indicated [keyboard remaps](https://learn.microsoft.com/windows/powertoys/keyboard-manager) or [Snap overrides](https://learn.microsoft.com/windows/powertoys/fancyzones). Use the confirmed mapping, or label **Windows+←** and **Windows+→** as [defaults](https://support.microsoft.com/en-us/windows/experience/snap-your-windows) if remaps are unknown. If uncertain, offer dragging to the matching edge until the half-screen preview appears. On Windows 11 the learner can also hover over Maximize and pick an equal half. If Snap Assist appears, dismiss it with Escape unless the correct training window is unmistakable.

If ChatGPT already occupies the left half, skip the keystroke. Otherwise give just the left action now. “With this ChatGPT window active, press **[left shortcut]** once. ChatGPT should fill the left half.” Substitute the actual menu action if needed. Offer **ChatGPT is on the left**, **Help me fix it** or **Keep my layout**. Wait. **Keep my layout** skips the remaining placement steps and preserves the learner’s windows.

## 3. Put the training browser on the right

After confirming the left half, resolve the browser’s own right command without changing focus. If both windows are already in place, skip the switch. Otherwise identify a cue the learner can recognize, such as the single empty tab in the new window with the confirmed profile and no everyday tabs. A blank page alone is insufficient. If two windows look alike, help distinguish them via the browser’s window menu or offer **Keep my layout**. Never ask for keys on an ambiguous window.

**Before switching**, give the actual cue, action and way back together in one picker. “I’ll bring up [cue]. In that window, use [right shortcut] once to put it on the right. If it looks different, nothing happens or chat stays hidden after that, use [return shortcut] to select ChatGPT.” Use the menu path if the shortcut is uncertain. Offer **Bring the training window forward**, **Show me another way** or **Keep my layout**. Wait. Never depend on a banner or a follow-up instruction behind Chrome.

**On their go-ahead**, use `trainingSwitch` for layout. Check the foreground and selected tab together. A title, preview, last window ID or requested focus flag alone proves nothing. If uncertain, do not direct a key press. For **Show me another way**, guide manual placement using the visible window menu or edge drag for their platform.

**Verify the result.** Look for both windows visible together. If needed, ask once in chat, “Can you see this chat on the left and the training window on the right?” Offer **Both visible**, **Help me fix it** or **Keep my layout**. Fix only the missing half. A clear learner confirmation suffices. Record an accepted alternate layout without claiming a split.

## 4. Make room for chat

After both halves are confirmed, even if the windows were already side by side, offer this once using **Learner choices**. Use the host’s final write-in field when present. If the learner chose **Keep my layout** instead of a split, skip this step. Respect an earlier answer or request to leave the panels alone.

```json
{"questions":[{"title":"I recommend hiding ChatGPT’s sidebars so there’s more room to read questions beside the course. How would you like to handle that?","options":["Walk me through it","I’ll do it myself","Skip"]}]}
```

- **Walk me through it.** Guide the learner through one visible panel at a time in ChatGPT, left navigation first, then the right summary or side panel. If the chat list is visible, point out its collapse control near the top left. For an open right panel, point to its hide control. For a pinned summary, suggest **View → Toggle Pinned Summary** only if that menu item is present. Explain how to show it again using the visible controls. Never reopen a hidden panel, close the conversation or change a browser sidebar.
  Give just the current action in a native picker with **It’s hidden**, **I can’t find it** and **Skip**. Wait for the result before the next step. If you cannot see ChatGPT, make the action conditional on the learner seeing the panel. If a control is unclear, help identify it from visible labels or let the learner skip. Never guess a shortcut or repeat a toggle blindly.
- **I’ll do it myself.** Leave the controls to the learner. Continue without instructions or another confirmation.
- **Skip.** Leave everything as it is and continue immediately. Honor a custom request for just one panel. Remember the outcome across interruptions and provider changes.

## 5. Test a ChatGPT banner

Check that both windows will stay visible with the browser active. Use the existing layout confirmation. Respect an earlier skip or confirmed result on the same desktop unless the learner reports a problem. If they chose **Keep my layout**, test only if both windows are known to stay visible. If chat would be hidden, the native question tool is missing or focus cannot be verified safely, leave alerts unverified. Offer **Continue without alerts**, **Help with setup** or **Pause setup**. Explain how to check chat when the browser covers it. Do not switch to test.

Test delivery first. Skip settings questions unless the learner needs help. Substitute the actual return shortcut. Send this picker once.

```json
{"questions":[{"title":"I’ll activate the training window and send one question. Look for a ChatGPT banner. If none appears, answer here in chat. If chat gets covered, use [return shortcut] to come back. Ready?","options":["Send test","Continue without alerts"]}]}
```

On **Send test**, prepare the question and attempt in memory, then use `trainingSwitch` for the test. Confirm ChatGPT is in the background with the intended browser active. Use the verified window’s [current focus](https://developer.chrome.com/docs/extensions/reference/api/windows) and selected tab together where supported. If the host cannot establish this, use the unverified path. Do not start another focus check. No app binding, app inventory or desktop inspection during a test or retest. With a clean switch, immediately send the following single native question through `request_user_input_async` or the host’s equivalent. No additional tools, permission requests, commentary or delay between the switch and question. This is the test. Wait for its answer. Never simulate a notification or assume a delivery deadline. If the learner returned early, keep the pending question open. Count only questions actually sent and preserve the count across replies and reconnects.

```json
{"questions":[{"title":"Training Companion test. Did you see a ChatGPT banner while the browser was active?","options":["Yes, I saw the banner","No banner","Continue without alerts"]}]}
```

Only a learner report of a visible question banner confirms delivery. Neither a permission alert, an in-chat question nor enabled settings count. Never retry automatically. On the first miss, offer the following choice. Reuse a clear preference if given.

```json
{"questions":[{"title":"The banner didn’t appear. I recommend keeping chat visible so you can still see questions and permission requests. What would you like to do?","options":["Keep chat visible","Check why","Test again"]}]}
```

Allow one explicitly requested retest per setup, with a fresh switch and the same safeguards. **Test again** is the go-ahead. After a second miss, end the test sequence and use this picker. Do not restart it after help or on resume.

```json
{"questions":[{"title":"The second banner didn’t appear. You can continue with questions here in chat. How would you like to proceed?","options":["Keep chat visible","Check why","Pause setup"]}]}
```

**Keep chat visible** or **Continue without alerts** settles the fallback for this run. Keep the chosen layout and native questions, with no further tests. If the layout hides chat, explain the return shortcut and when to check back before proceeding. **Check why** uses the guidance below. **Pause setup** preserves the next step. Only now begin discovery, once layout and alerts are settled.

### Check why

Use **Learner choices** for one check at a time. Start with the first unresolved cause. Skip confirmed settings. Include **Keep chat visible** as an exit. Offer a retest only if still available. Never change Focus, notifications or app settings for the learner.

- Confirm [ChatGPT question notifications](https://learn.chatgpt.com/docs/notifications?surface=app) in Settings. Permission requests and turn completion have separate controls. Use the app hosting this chat. Do not redirect a ChatGPT user to Codex settings.
- **Mac.** If the switches were on, first guide the learner to check **while the browser is still active**. “With Chrome in front, open Control Center → Focus. Check which mode is on, then come back to chat.” Substitute the actual browser. Offer **A Focus is on**, **Focus is off** or **Keep chat visible**. [App schedules](https://support.apple.com/en-gb/guide/mac-help/mchl613dc43f/mac) can silence ChatGPT and switching back can turn that Focus off. If active, guide inspection of allowed or silenced apps for that Focus. Never assume it caused the miss.
- **Mac.** If needed, ask the learner to check only for the test in **Notification Centre**. A history entry without a visible banner suggests checking **Desktop** presentation. In [System Settings → Notifications → ChatGPT](https://support.apple.com/en-gb/guide/mac-help/mh40583/mac), check Allow Notifications and on-screen alerts. If mirroring or sharing a display, macOS may pause alerts. Explain the privacy risk of showing them to others. Do not ask for notification history or screenshots.
- **Windows.** Check **Settings → System → Notifications → ChatGPT** and banners. Check [Do not disturb](https://support.microsoft.com/en-us/windows/experience/notifications-and-do-not-disturb-in-windows) and its automatic full-screen rule if applicable.

If still unresolved, say delivery is unverified. Offer visible chat or pause. No repeated troubleshooting or promises about other viewing modes.

## Keep the work visible

The browser should show the work as it happens. Selecting a tab and focusing its window are separate actions. Never leave the setup blank selected while exploring the portal or running players in the background.

1. **Show discovery immediately.** Once setup is resolved, navigate the first controlled tab to the approved launcher or portal. As soon as it loads, select it and verify it before the first exploration click. Follow each provider’s working dashboard, library or preview as you switch tasks. Leave a useful page visible through planning. Never cycle through account details or empty tabs. If still waiting for a portal link, explain what is missing.
2. **Show the first live player.** Switch to it as soon as verified, before launching another. Keep it visible while it progresses. Switch temporarily to another tab for launch, playback, focus, pause, recovery, verification or a learner decision as needed. Restore the first progressing player afterward. If it finishes, stalls, pauses or closes, immediately show the next progressing course. Skip finished or blocked players. Avoid rapid rotation. Follow the player that requires focus to play.
3. **Protect the learner’s place.** Select the exact target before a handoff, then hold that view while the learner signs in, answers, reads or controls the browser. Respect deliberate tab changes. Avoid repeatedly raising Chrome over chat. Reconcile after return. When nothing is running, show a paused player, requested review or final receipt as appropriate. After cleanup, recheck the selection.

### Choose and verify the tab

On Chrome with management, use `management.tabs.query({windowId})` on the verified connection. Keep raw results private. Match a controlled handle’s `id` to exactly one native ID by string equality where supported. Treat `providerTabId` as opaque. If identities differ, use a documented mapping or stop to resolve them. Never guess from a title or order.

Use this helper at discovery changes, player launches, state changes and after temporary switches. Supply only verified run-owned target IDs. Set `portal` during discovery, `players` in launch order for currently progressing courses, `temporary` for a necessary switch and `fallback` for a pause or receipt. Set `hold` when the learner controls the view. Clear temporary targets as soon as their action ends.

```javascript
function trainingView(tabs, windowId, {hold, temporary, players = [], portal, fallback}) {
  if (hold || windowId == null) return null;
  const target = temporary ?? players[0] ?? portal ?? fallback;
  if (target == null) return null;
  const here = tabs.filter(t => t.windowId === windowId);
  const selected = here.filter(t => t.active === true);
  const matches = here.filter(t => t.id != null && String(t.id) === String(target));
  if (selected.length !== 1 || matches.length !== 1) return null;
  const [tab] = matches;
  if (tab.active !== false || !/^https?:\/\//i.test(tab.url)) return null;
  return tab.id;
}
```

- For a returned ID, select that tab using a documented activation control. The Chrome management adapter can reject the active property. Do not probe it. Use the prepared **native tab strip** of the verified training window if permitted. If access is missing or expired, keep chat visible before any new host prompt or guide manual selection. Match the group, tab and current position together, click the unambiguous tab and verify it. Respect access refusals. Never close other tabs to force selection.
- A null result means no click. During a hold, leave the view alone. Otherwise confirm the intended tab is already selected or reconcile loading, missing and ambiguous tabs. Refresh the eligible player list after a closure. Never treat a missing match as success.
- After any change, read the selected tab again. Require the expected active ID in the correct window and verify the actual page. A focus flag, automation preview or successful navigation alone cannot prove selection. If a switch fails, give one precise cue to select the target and confirm it through **Learner choices** or the host’s required takeover. Keep dependent work paused until verified. Never claim the learner can see an unverified page.

## Later requests for attention

Use the same native question channel for real decisions. A required sign-in, permission or takeover uses its own host control. Keep the target visible and do not interrupt a pending handoff. Before a player covers chat, give the return shortcut and tell the learner when to check back for questions or approvals. After a miss, treat alerts as unverified and return to the agreed layout. Honor the test limit.
