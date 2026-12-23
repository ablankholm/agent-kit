# Set up the training window

Use this guide immediately after creating the dedicated window. Stay on the current step until it works or the learner chooses an alternative. Keep the next action and expected result in one short prompt. Give only the instructions for their system. Never recite the checklist.

## 1. Test a ChatGPT banner

Keep ChatGPT in front for setup. If the new window covered it, return to this chat first using verified host controls or guide the learner back. Explain once, “I opened a separate training window. Let’s check you’ll see my questions even when the browser covers this chat.”

1. Check **question notifications** in [ChatGPT desktop settings](https://learn.chatgpt.com/docs/notifications?surface=app). Permission requests have their own switch. Turn completion alone won’t test questions. Verify visible settings through permitted controls or guide the learner to check them. If already enabled, move on. If off, show just that switch and wait. Only the learner changes preferences or grants permission.
2. Check the OS entry for the **ChatGPT app hosting this chat**. Use **System Settings → Notifications → ChatGPT** on [Mac](https://support.apple.com/en-gb/guide/mac-help/mh40583/mac) or **Settings → System → Notifications → ChatGPT** on [Windows](https://support.microsoft.com/en-us/windows/experience/notifications-and-do-not-disturb-in-windows). Check permission and on-screen banners. If either is missing, guide one fix at a time. Offer **Continue without alerts** throughout. If settings are hidden, let the test establish delivery. Have the learner return to this chat before the test.
3. Prepare the learner in chat. “I’ll bring the new browser window forward and send one test question. Look for a ChatGPT banner. Click it to come back. If nothing appears after a few seconds, use [return shortcut] to come back to ChatGPT.” Use **Command+Tab** on Mac or **Alt+Tab** on Windows and tell them to select ChatGPT. Offer **Send test** or **Continue without alerts**. Wait for their choice.
4. On **Send test**, bring only the recorded training window forward as described below. Verify ChatGPT is in the background. If focus cannot be verified, stop here and offer the fallback below. Never assume they can see another instruction behind the browser.
5. With the browser in front, send **one** real native question in this chat using `request_user_input_async` or the host’s equivalent question notification. Use “Training Companion test. Did you see a ChatGPT banner over the browser?” with **Yes, I saw the banner**, **No banner** and **Continue without alerts**. This question is the test. Wait for its answer. No second notification, permission request, scheduled task, browser alert or shell command. Keep course and account details out of the test.
6. Only a learner report of a visible banner confirms delivery. A tool success, an in-chat picker or an enabled switch proves nothing about receipt. If missed, check the first likely blocker, including [Focus](https://support.apple.com/en-gb/guide/mac-help/mchl613dc43f/mac) or **Do not disturb** and its automatic full-screen rule. Offer **Test again** after a change or **Continue without alerts**. Never loop or promise full-screen delivery based on a windowed test. If requested, retest in the actual viewing mode and return to the desktop before tiling.

If the client cannot send a native question, the browser cannot be put in front or alerts are blocked, say the test is unverified. Offer **Keep chat visible** or setup help. Without verified banners, tell the learner to check chat when the player stops or covers it. Keep dependent actions paused until answered. Never change Focus or silence other apps.

## 2. Put ChatGPT on the left

Return to the conversation. Keep both apps on the same display and desktop. If either is in full screen or a separate Space, first guide the learner out using its visible **Exit Full Screen** control. If there’s no desktop chat window, offer to switch to the desktop app or explicitly keep the current layout.

Check the effective **single-window** command separately for each app before giving a shortcut. Use only permitted, visible menus or settings. If the host cannot inspect its own UI, have the learner read the displayed binding or choose the indicated menu item directly. Never send the tiling keys, tile by script, resize the windows yourself or change key bindings.

- **Mac.** Read **Window → Move & Resize** in that app and find **Left** or **Right** under **Halves**. Use the displayed shortcut, including [custom bindings](https://support.apple.com/en-gb/guide/mac-help/mchlp2864/mac). The [usual shortcuts](https://support.apple.com/en-gb/guide/mac-help/mchl9674d0b0/mac) on macOS 15 or later are **Fn (Globe)+Control+←** and **Fn (Globe)+Control+→**. If uncertain, use the [menu item](https://support.apple.com/en-gb/guide/mac-help/mchlef287e5d/mac) or guide a manual resize on older systems. Avoid **Full Screen Tile**, Shift combinations that move another window and Control+Arrow alone.
- **Windows.** Check **Settings → System → Multitasking → Snap windows** and any indicated [keyboard remaps](https://learn.microsoft.com/windows/powertoys/keyboard-manager) or [Snap overrides](https://learn.microsoft.com/windows/powertoys/fancyzones). Use the confirmed mapping, or label **Windows+←** and **Windows+→** as [defaults](https://support.microsoft.com/en-us/windows/experience/snap-your-windows) if remaps are unknown. If uncertain, offer dragging to the matching edge until the half-screen preview appears. On Windows 11 the learner can also hover over Maximize and pick an equal half. If Snap Assist appears, dismiss it with Escape unless the correct training window is unmistakable.

If ChatGPT already occupies the left half, skip the keystroke. Otherwise give just the left action now. “With this ChatGPT window active, press **[left shortcut]** once. ChatGPT should fill the left half.” Substitute the actual menu action if needed. Offer **ChatGPT is on the left**, **Help me fix it** or **Keep my layout**. Wait. **Keep my layout** skips the remaining placement steps and preserves the learner’s windows.

## 3. Put the training browser on the right

After the left side is confirmed, resolve the browser’s own right command. Recheck the exact window and tab used for the test. A blank page or “New Tab” alone cannot distinguish two windows. If inspecting it requires changing focus, warn first and return to chat before the handoff. If both windows are already in place, verify the pair and skip the switch.

**Before switching**, show the instruction in ChatGPT. “The training window may cover this chat. Wait for ‘Training window ready’ before pressing **[right shortcut]** once. That puts it on the right. If the signal doesn’t appear, return to ChatGPT with **[return shortcut]**.” Offer **Bring the training window forward**, **Show me another way** or **Keep my layout**. Wait. Use the exact menu action if no binding is known. Tell the learner to stop if they see their everyday tabs. Without confirmed banners, explain the visible cue below in place of promising a signal.

**On their go-ahead**, bring the recorded window forward. Use documented Computer Use controls, for example `windows.update(windowId, {focused: true})` where supported. Check current foreground window identity and selected tab against the saved pair. Browser focus alone may not prove system foreground. Never use the most recent window, a generic title, a tool preview or a requested focus flag as proof. If uncertain, do not direct a key press. Help identify that window first. Leave focus there while the learner acts.

- **With verified banners**, only after confirming the foreground, send the layout check below as one native question starting “Training window ready. Press [right shortcut] once.” Tell the learner beforehand to leave the banner alone until the window is in place. The question doubles as the result check. Never send it twice.
- **Without banners**, use a unique, learner-visible cue confirmed during the earlier switch, such as a distinct window name shown by the browser. If the windows look identical, have the learner identify the intended window with you first or use the browser’s own window menu to place it while it is visibly selected. Never ask for keys on an ambiguous window. Offer to keep the current layout if identification fails.
- **If the host requires manual takeover**, use it for the verified target and end the turn with the one action and return instructions. Use the handoff as the ready signal. No simultaneous question. On return, check the result.

**Verify the result.** Look for ChatGPT on the left and this browser on the right, both visible on one display. If that cannot be observed, ask once when the learner returns, “Can you see this chat on the left and the training window on the right?” Offer **Both visible**, **Help me fix it** or **Keep my layout**. A learner’s clear confirmation is sufficient. Fix only the missing half. If the learner explicitly keeps another layout, record that choice without claiming a split. For a split layout, continue to **Make room for chat** before discovery.

## 4. Make room for chat

After both halves are confirmed, even if the windows were already side by side, offer this once using **Learner choices**. Use the host’s final write-in field when present. If the learner chose **Keep my layout** instead of a split, skip this step. Respect an earlier answer or request to leave the panels alone.

```json
{"questions":[{"title":"I recommend hiding ChatGPT’s sidebars so there’s more room to read questions beside the course. How would you like to handle that?","options":["Walk me through it","I’ll do it myself","Skip"]}]}
```

- **Walk me through it.** Guide the learner through one visible panel at a time in ChatGPT, left navigation first, then the right summary or side panel. If the chat list is visible, point out its collapse control near the top left. For an open right panel, point to its hide control. For a pinned summary, suggest **View → Toggle Pinned Summary** only if that menu item is present. Explain how to show it again using the visible controls. Never reopen a hidden panel, close the conversation or change a browser sidebar.
  Give just the current action in a native picker with **It’s hidden**, **I can’t find it** and **Skip**. Wait for the result before the next step. If you cannot see ChatGPT, make the action conditional on the learner seeing the panel. If a control is unclear, help identify it from visible labels or let the learner skip. Never guess a shortcut or repeat a toggle blindly.
- **I’ll do it myself.** Leave the controls to the learner. Continue without instructions or another confirmation.
- **Skip.** Leave everything as it is and continue immediately. Honor a custom request for just one panel. Remember the outcome across interruptions and provider changes.

Only now begin discovery. Immediately follow **Keep the work visible** below.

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

- For a returned ID, select that tab using a documented activation control. The Chrome management adapter can reject the active property. Do not probe it. If permitted, use Computer Use on the **native tab strip** of the verified training window. Match the group, tab and current position together, click the unambiguous tab and verify it. Respect access refusals. Never close other tabs to force selection.
- A null result means no click. During a hold, leave the view alone. Otherwise confirm the intended tab is already selected or reconcile loading, missing and ambiguous tabs. Refresh the eligible player list after a closure. Never treat a missing match as success.
- After any change, read the selected tab again. Require the expected active ID in the correct window and verify the actual page. A focus flag, automation preview or successful navigation alone cannot prove selection. If a switch fails, give one precise cue to select the target and confirm it through **Learner choices** or the host’s required takeover. Keep dependent work paused until verified. Never claim the learner can see an unverified page.

## Later requests for attention

Use the same native question channel for real decisions. A required sign-in, permission or takeover uses its own host control. Keep the target visible and do not interrupt a pending handoff. If a full-screen player hides chat and no banner arrives, return to the last confirmed layout or offer a retest when the learner returns.
