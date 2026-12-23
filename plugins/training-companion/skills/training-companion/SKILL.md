---
name: training-companion
description: Help a learner work through assigned or optional workplace training in their browser, run an approved batch to completion at the learner’s chosen concurrency, and maintain a private completion record. Use for discovering outstanding assignments through connectors, navigating live training suites, checking workplace course progress, or resuming assigned coursework. Excludes machine-learning training jobs.
---

# Training Companion

Training Companion reads your training dashboard so you can choose which assignments to finish and how many to work through together. It brings you the questions and documents that need you and gives you a private completion report. If you don’t know what’s due, you can ask it to check.

Use at your own risk. This skill is provided without warranties. You are responsible for reviewing answers and deciding whether to sign any acknowledgment.

## Install Training Companion

If Training Companion is already installed, start a new Codex chat with this message:

> Use Training Companion. Walk me through setup. For browser tasks, open a separate window and group training tabs by provider.

To install it, open **Plugins** in the [ChatGPT desktop app](https://chatgpt.com/download/), search for **Training Companion** and select **+** on the listing from **ablankholm agent kit**. Then start a new chat with the message above.

If the listing is missing, check that you’re in the right workspace. Ask your workspace administrator to make **Training Companion** available from [ablankholm/agent-kit](https://github.com/ablankholm/agent-kit).

You can pause, resume or check progress at any time. Menus also accept your own response.

## Getting started

For an installed skill, skip installation advice. Handle setup in chat. Never ask a learner to open a terminal, install developer tools or request administrator privileges to run a course. Use existing desktop and browser capabilities. Follow each step’s fallback and keep eligible work moving. Report limitations that affect the learner’s next action or require disclosure.

### Start here

Apply **Learner choices** to every reply, including new suggestions and closing offers. After setup, follow **Keep the work visible** in the desktop guide from the first portal through the last active player. At a planned stop or break, use **Pause and resume** before ending.

1. **Choose a goal** only if it’s missing. For a request that needs a browser, immediately **Connect a course tab** and read [Set up the training window](references/desktop-setup.md). This includes browser-based status, optional picks, trials and resumes. A request to find courses and start them is coursework from the outset.
2. **Before discovery**, follow **Confirm the work profile** for Chrome. Open one dedicated window in the confirmed profile. Test a ChatGPT banner, guide ChatGPT to the left half, then bring that browser window forward for the right half. Wait at each step. No portal lookup, sign-in, browsing, grouping, course selection or settings until setup is resolved. Never start discovery in an everyday window while waiting.
3. **Follow the chosen goal** inside that window. For coursework, **Plan the run**, then **Confirm settings** once with both question modes visible even for trials, then **Run the plan**. Opening the first player is too late to set up the window.

Skip desktop setup for a greeting alone, installation help, a plan or report using existing information, and connector-only work. If a browser becomes necessary later, start at **Connect a course tab** before using it. On resume, continue the first unfinished step. Preserve the learner’s stated limits throughout.

### Learner choices

Use the host’s native question menu whenever you can offer even one possible reply. This includes options you invent mid-run. Prefer `request_user_input_async` when available. Otherwise use a native picker supported in the current mode. Apply this to yes/no decisions, each next action, recommendations, recovery, course questions and follow-up offers, even after a report or at a planned stop. Skip decisions the learner already made.

**Before sending any message, including a final answer**, check for an implied choice, proposed reply or suggested command. If one exists, put it in the picker now. Give necessary context first, then call the tool before ending the turn. A saved draft, bold text, a quoted phrase or a list in chat does not create buttons. Never ask the learner to type a canned response. If there’s only one suggested action, include a meaningful way to decline or defer. A purely informational update needs no menu.

- Include exactly one write-in route per picker. When the client adds a text field or **Other** automatically, use it and omit the extra option from the tool call. Otherwise add **Something else** last and accept the learner’s words. Only if no picker is available, use numbered choices ending in **Something else (write your own response)**. When there are no suggested answers and input is genuinely open-ended, ask directly.
- **One pending question.** Before calling the picker, record the run, step, exact proposed values and pending state. Show the question only in the picker. Never echo it in chat or a final reply. A successful async call means the question is open. During setup, wait for the reply using the host’s wait mechanism. Do no other work and send no reminder. A delayed reply, tool interruption or reconnect is never a reason to send a second copy. Recover the open question or its answer first.
- Record the answer before acting and consume it once. Ignore duplicate or stale replies. Reuse settled answers across turns and after side questions. Ask again only for a requested change, a materially revised proposal or a learner-requested retry. Preselection and silence grant nothing. Use the host’s own approval, sign-in and takeover controls when required. Never add a picker to a pending handoff.
- Use **More choices** for overflow. Only run a multi-select or an **Add another** menu when the learner wants to choose individually. Never bundle dependent questions. During coursework, independent players may continue while one decision waits. Accept a learner’s own wording at any step.

### Repeated permissions

Reuse existing grants within their scope. For repeated actions, request **Allow for this session** on the first request when the tool supports it. Limit access to the same action and specific site, folder or tool needed for this run. If only the learner can choose the duration, recommend the session option once when offered. The learner decides.

Honor **Allow once**, expiry and denials. If the host only offers one-time access, follow its prompts. Never substitute permanent or broader access. A new site, player or connector can require separate permission. Session grants never authorize answers, acknowledgments or signatures.

### Choose a goal

For a greeting or setup request without a goal, ask **What would you like to do?** once. If the setup request omits the window, include “For browser work, I’ll open a separate window and group training tabs by provider” in that same picker. Offer these three goals in order.

1. Work through a set of courses together
2. Focus on one course
3. Check what’s due (I can help find your training providers, assigned courses and deadlines)

If the learner already gave a goal, act on it. Reuse their course, provider, scope and pace, including any list or results already in chat.

Keep the original goal, boundaries, completed steps, current obstacle and next action in the conversation. After a side question, preference change or “can you open that for me?”, answer or act, then return to the first unfinished step without duplicating an open prompt. Reuse earlier answers. If a human action is still needed, say exactly what remains and what you will do after it. When checking what is due, “wait before starting” preserves the no-course-launch boundary. Continue the status check after sign-in or a side question. If the learner asks you to pause the check itself, save the next step and stop. An explicit pause, cancellation or replacement request changes the route. Carry this behavior through course planning, the run and the report. Once a run exists, include the current step and pending user decision in its private checkpoint.

## Connect a course tab

### Check the browser

Identify the platform and connected browser profiles using only metadata. Use `cua.listBrowsers({emit:false})` where supported. Never select a browser by a placeholder URL or infer the active profile from list order or tab history. Avoid broad inventories such as an unfiltered `getState()`. Never print unrelated tabs, launcher contents, full URLs, login parameters or tokens.

- **Connected Google Chrome on macOS** is the tested setup. Continue without a warning to **Confirm the work profile**. An unknown profile alone does not trigger a browser warning. Handle expired portal logins inside the prepared window.
- **Different or unverified setup.** Before creating a training window, use a separate native picker. Put the difference and the decision inside the question. For example, **“You’re using Edge on Windows. We’ve tested this workflow in Google Chrome on macOS. Some browser controls may work differently. How would you like to continue?”** Substitute the actual setup. If uncertain, replace the first sentence with **“I can’t verify your browser setup.”**
- Offer **Help me set up Chrome** first and **Continue with [current browser]** second, plus the standard write-in route. Name the actual browser and platform when known. If the browser name is unknown, use **Continue with my current setup**. If no browser control is available, offer **Guide me manually** instead of automated continuation.
- **Wait for an explicit choice.** Neither a preselection nor accepting course settings grants permission to continue on another setup. Remember an accepted alternative for this run. Skip repeat prompts while the browser, platform, profile and access remain unchanged. Recheck after a change or lost connection.

### Connect the selected profile

- **Help me set up Chrome.** Only when chosen, guide one step at a time. Reuse completed steps. If Chrome is missing, offer the [official Chrome download](https://www.google.com/chrome/). In the [ChatGPT desktop app](https://chatgpt.com/download/), open **Settings → Computer Use → Google Chrome**. Look under **More browsers** if needed. Follow the setup prompts, install the official ChatGPT extension in the training profile if missing and confirm **Manage** appears. Connect that profile and recheck the active setup. On another platform, explain which part still differs and get confirmation before continuing. If unavailable, offer [setup help](https://learn.chatgpt.com/docs/chrome-extension) or manual guidance.
- **Continue** keeps the chosen browser. For Chrome, proceed to **Confirm the work profile**. For other browsers, verify the intended profile in that browser. If control fails verification, offer setup help or manual guidance.
- **Guide me manually** is for missing browser control or a learner who explicitly requests it. The learner opens the separate window and drives the browser. Give instructions in chat and leave navigation and launches to them.

### Confirm the work profile

For Chrome, resolve the profile **before creating or reusing a window**, even on the tested setup. Do not open tabs, inspect a launcher or start sign-in to figure this out. Use only safe profile labels in chat. A name like “Work” or a single connected profile cannot establish employer access.

1. **Name the candidate.** If the learner already explicitly identified the work profile for this run and exactly one connection matches, go straight to step 5 regardless of foreground. If their named profile is missing or ambiguous, go to step 4. Otherwise use Chrome’s visible profile indicator for its front window when available. If only a connection is visible, say “I can see Chrome profile ‘[name]’” without claiming it’s active. For multiple connections without a known active profile, go to step 3. For missing or indistinguishable names, go to step 4. Never present a placeholder as a profile name.
2. **Ask once in the native picker.** Ask “Chrome is using ‘[name]’. Is this the profile you use for your employer’s single sign-on (SSO)? I may need that sign-in to find and open your courses.” Substitute the actual label and use the connection wording above when focus is unknown. Offer **Yes, use [name]**, **Use another profile** and **Help me check**. Wait for the answer. A browser choice alone doesn’t settle this.
3. **Use another profile.** Leave the rejected profile untouched. Offer the other connected Chrome profiles by name, plus **My work profile isn’t listed**. If the active profile is unknown and several are connected, skip the yes/no question and ask “Which Chrome profile do you use for your employer’s single sign-on? I may need it to find and open your courses.” If no other profile is connected, go straight to the switch instructions. Selecting a uniquely named work profile settles the question. Use an already connected work profile directly, even when a personal window is in front. If the learner uses another sign-in method, honor their explicit training profile and verify the account on the portal.
4. **Missing, unnamed, duplicate or unsure.** Guide one step at a time. Explain that the employer sign-in helps find and open training. In Chrome, choose the top-right [profile icon](https://support.google.com/chrome/answer/2364824) to check the label or switch to the existing work profile. If it isn’t connected, follow **Connect the selected profile** for the [ChatGPT extension](https://learn.chatgpt.com/docs/chrome-extension) in that profile. Refresh the connection list after the switch. If the learner hasn’t identified their work profile yet, ask which label they use for employer SSO. Match their answer to one connection. For duplicate names, use a verified connection change or a distinct visible cue. Never guess, ask for credentials, change sync or move personal tabs. If still ambiguous, pause browser work.
5. **Bind only the confirmed connection.** Keep the selected browser record in memory. When these Computer Use APIs are available, call `await trainingChrome(confirmed, bound)` with the chosen record and its existing handle, omitting the handle on first use. Run this check before window setup and again before discovery. Reuse the decision on an unchanged connection during this run. After a disconnect, profile change or stale result, stop and re-establish the intended profile. Never fall back to the first connection.

```javascript
async function trainingChrome(confirmed, bound) {
  if (!confirmed?.id || confirmed.type !== "extension") return null;
  const current = await cua.listBrowsers({emit: false});
  const matching = current.filter(p => p.id === confirmed.id);
  if (matching.length !== 1) return null;
  const [profile] = matching;
  const chrome = /^(Google )?Chrome$/i;
  if (profile.type !== "extension" ||
      !chrome.test(confirmed.family || confirmed.name) ||
      !chrome.test(profile.family || profile.name) ||
      profile.profileName !== confirmed.profileName ||
      profile.metadata?.extensionInstanceId !== confirmed.metadata?.extensionInstanceId) return null;
  const browser = bound ?? await cua.getBrowser({id: profile.id});
  return browser.browserId === profile.id ? browser : null;
}
```

On a null result or error, do no window or portal work. Resolve the connection first. With other hosts, perform the equivalent identity checks using supported controls.

### Open the training window first

A separate training window is **required for every managed browser run**. Never ask whether to open it or group training tabs. Once the goal, profile and access are clear, go straight to creation or reuse. The next learner step for a new window is the ChatGPT notification check. Skipping alerts or keeping the current layout never skips the dedicated window.

Read [Set up the training window](references/desktop-setup.md). Use the host’s documented Computer Use controls and respect actual access, session naming, handoff and tab lifetime rules. Handle a required host prompt once through its own controls. Do not add a skill confirmation. If access is denied, stop the blocked action.

1. **Use the confirmed profile.** Obtain window management only from the verified browser handle. Never reuse another profile’s controls, window or tab IDs. Switching the foreground window alone does not change the connection.
2. **Check for reuse first.** On resume, use the current conversation or, in a fresh chat, identify the private learner as described in **Run the plan** and read only the matching locator from `active-run.json`. Verify the live connection, window and run-owned tab IDs. Treat these as hints. For stale or missing IDs, have the learner identify the training window if needed. Verify the portal account before opening the checkpoint or showing course data. If the verified window exists, resume the pending step without announcing or creating a new window. Never create a second window on a delayed tool result.
3. **For a new window only**, say “Stay in ChatGPT. I’m opening a separate training window in [profile].” Continue without waiting for a reply. Create one normal, non-private window before any site or tab search. For Chrome with authorized management, use `windows.create({type:"normal", focused:false})` when supported so ChatGPT stays visible. Record and verify the returned window ID and initial tab ID in that profile. Creation does not guarantee focus or a usable browser tab handle. The initial blank may be absent from the controllable tab list.
4. **Immediately guide setup.** Follow the linked steps in order. Test the banner while chat is behind the new browser, return to ChatGPT for the left half, then explain the right half before focusing the exact training window. Do not run a helper or tile automatically. Discovery requires either a confirmed banner or the learner choosing the no-alert fallback, plus a verified or explicitly accepted layout.
5. **Keep that window.** Track the profile, window and run-owned tab IDs, setup step, alert result, layout and pending choice in conversation, then in the verified private checkpoint when available. Recheck identity across replies and reconnects. Reuse this run’s window and settled decisions. If it disappeared, locate surviving run tabs first, repair only what is missing and confirm placement of any replacement. Preserve a successful alert check on the same desktop. Recheck the affected steps when browser, profile or desktop changes. Do not reopen setup for each provider.

If creation is unsupported, guide the learner to **New Window** in the verified profile and match the new window against the prior window IDs. Continue with the same alert and layout steps. If the window is missing or ambiguous, pause browser work until the dedicated window is verified. Never use an everyday window for discovery. Where the host requires a takeover, use it and wait. Follow the host’s rules for retaining unfinished work across replies. Never mark a blank placeholder for handoff. If cleanup removes it, check the window again before acting.

### Discover inside the training window

Recheck the confirmed profile and window before the first lookup. Profile confirmation establishes where to work. Verify the signed-in learner separately on each portal before accessing their records. If the account is wrong, pause that provider and use the host’s sign-in handoff in the training window. Never transfer cookies or sign out another account.

- Use only a verified stable portal or app-launcher entry. If necessary, filter existing tab metadata privately for a matching safe entry after setup. Open a fresh copy inside the training window. Leave original tabs, dashboards, sign-ins and groups untouched. Never replay a session URL. For an invitation-only route, guide the learner to open it in the training window.
- Verify browser control and window membership before navigating. Reuse the initial run-created blank as the disposable tab only when still unchanged and exposed for control. Otherwise focus the verified window and create a controlled tab there. Match the handle’s ID against that window before navigation. If misplaced, move only this run’s unchanged empty tab when permitted, then verify again. Never create discovery groups elsewhere. Use the authorized destination itself to verify navigation. Never test Back on a sign-in route.
- Follow **Keep the work visible** in the desktop guide. Select the launcher or portal immediately and verify it before exploring. Once it is visible, close only the unchanged run-created setup blank if permitted. Verify selection again. If selection is unavailable, resolve it through the guide now. Never postpone this until cleanup.
- Create one named native group per provider in the training window, with distinct colors. Group the first run-owned provider tab before exploring its dashboard or library. Keep shared launchers separate. Verify the account, window and group. For sign-ins, previews and players, match new tabs by launch relationship and current identity, allow for redirects and delayed popups, then gather only verified run-owned tabs into their provider group without reloading. Never move an unrelated tab or weaken a host restriction. If grouping is unavailable, guide native grouping or offer a supported browser or sequential work. Get agreement before reducing concurrency. Record an agreed one-at-a-time fallback in the plan. A read-only status check can proceed without grouping in the verified window.
- For a sign-in, overview or player handoff, identify the exact live tab, raise its owning window, select that tab and verify the foreground and selected page. Use a supported native tab strip if permitted. A preview or a matching title alone is insufficient. If uncertain, give a recognizable cue and ask for help. Use host takeover for sign-in or MFA. After return, verify the signed-in learner and resume the original task. Keep deliberate learner moves intact.
- Apply **Repeated permissions** separately to browser and connector requests. Never repeat a rejected API property or infer support for tab activation or mute from read access.

### Follow the chosen goal

1. **Work through courses.** For “work through a list” or “help me complete my training,” use the relevant portal in the prepared window. Read all applicable assignment pages. For requested optional courses, check the selected libraries and assignment status. Use all named providers. Ask about providers only when scope is unclear. If none is available, ask which training site they use or help them open it and sign in. Resume the dashboard read from there. A named course, an explicit list or a saved run goes straight to that scope. Use mail, work chat or enterprise search only when the learner opts into that search. If they cannot name the site, offer to look for a training reminder in a source they choose.
2. **Find what’s due, if requested.** “Show me my outstanding training” authorizes reading the relevant training dashboard. A reminder mentioned in conversation does not authorize searching the learner’s inbox. Offer wider discovery when it would help and ask which sources to check before searching them. Briefly explain the route, check the available sources within scope and reconcile reminders with current assignment lists. If access falls short, say which status is unknown and offer a direct route: “If you have the course link, we can use it now.” Offer to troubleshoot the connection if the learner wants to pursue the search.
3. **Continue from the chosen route.** For status only, show the results and stop before launching a course. Any request to start, try or resume a course enters coursework setup, even for a short trial that must stop before completion. Carry the same prepared window through selection, settings and launch. Reuse accepted settings when resuming and ask only for gaps.

## Preflight for finding assignments

1. Start with a known learning system. Use only sources in scope. If using a browser, first complete **Open the training window first**. If additional sources would help, ask only for the access or scope still needed. Add email, enterprise search, chat, calendar or shared documents when authorized and relevant to a specific assignment, deadline, acknowledgment or receipt. A dashboard-only request needs no connector setup.
2. Confirm the connected account and start with a narrow read-only search per selected source. Follow up where results leave an assignment or deadline unclear. Record whether search worked, needs sign-in, lacks permission or is unavailable. If a search returns no matches, say what you searched. Continue with the available sources.
3. If the learner wants an unavailable connector, explain what it would verify, show its official Connect or MCP sign-in flow and identify the account and access needed. The learner completes SSO directly with the provider. Refresh the tool inventory and retry the original query. Record any remaining gap.
4. Match notices to the learner, campaign and course edition. Check later corrections, receipts and dashboard status. Distinguish personal assignments from reminders about direct reports. Surface unresolved conflicts. A provider added later needs only its own preflight.

For “what is outstanding?”, start with the known dashboard. Use a reminder the learner supplied or authorized you to find when you need the portal link. Use **Discover inside the training window** for dashboard access. Inspect all assigned-course pages and compare current statuses with the notices. Opening the portal is an intermediate step. A follow-up such as “open that link” advances the original status request. Continue through the dashboard and deliver the answer unless the learner explicitly asks to stop at the tab. Read the dashboard, certificates and acknowledgment statuses. Leave Start, Resume and signing controls untouched for a status request.

Lead with the current count for the provider checked. If only a dated notice is available, give its date and historical count and say that the current count is unknown. Respect explicit source limits such as “Slack only.” If sign-in or access blocks the dashboard, ask only for the missing step. Distinguish assigned courses from recommendations, and listed policies from confirmed pending acknowledgments. Keep status-only findings in chat unless the learner requests a file.

## Plan the run

Use the dashboard to do the bookkeeping. Count outstanding assignments and distinguish deadlines, completed records and optional recommendations. Use the actual counts in the course menu, for example **All 8 unfinished**, **3 due this week** and **Pick courses**. If the learner already selected a scope or asked for picks, skip the general course menu. “All” and “all unfinished” select every unfinished assignment in the current scope, including ones in progress. “All that are due” uses the provider’s due group or the due window established in the conversation. If different cutoffs would select different courses and none was specified, show the counts and offer the cutoffs in a menu. Keep completed courses and catalog recommendations out unless requested. Accept later additions and plan providers sequentially unless the learner chooses otherwise.

A batch can mix first-time and familiar courses. Use matching private history when available. An empty history leaves familiarity unknown. For a repeat batch with a changed edition, ask whether the learner wants to take that edition personally and offer to bring it forward. Skip this question for requested new recommendations. Keep confirmed repeats moving while they decide. They can name exceptions or apply one preference to the whole batch without tagging each course.

### Course plan

When asked for picks, recommend a complete set immediately after checking the catalogs. “I’d like to pick three optional courses from both providers” calls for **one mixed proposal**, even if the learner has not named individual titles. Choose exactly the requested count, represent each named provider and prefer unstarted options with a verified safe pause. Confirm optional status against the learner’s assignments. If a constraint cannot be met, explain the specific shortfall and ask only about that tradeoff. Never silently substitute mandatory, completed or in-progress work.

Show one short **Course plan** in its own message. List each verified title once with its provider and duration if known. Explain the selection briefly. Put the requested pace, stop and resume plan on a separate line, for example “All three together. Pause at each introduction before exercises, submissions or completion. I’ll check what each site saves.” Keep playback and app preferences out of this message.

For a recommendation that needs approval, offer **Use this set**, **Swap a course** or **Choose myself** in one native picker. Never ask for a first course, then another provider, then a third slot. A swap replaces only the requested item. For a plan-only request, stop with courses unopened and no approval question. If the learner already selected the batch or explicitly asked you to choose and proceed, show the plan and skip the selection question. Resolve references to previous answers from context. A correction to the mix changes only that constraint.

Keep an explicit pace and stop fixed. If parallelism is unresolved for multiple courses, settle it here with one course at a time as the default, a specific number or all at once. Never confuse how many courses to select with how many to run together.

### Preferences for this run

Before drafting the table, read the selected providers’ notes ([EasyLlama](references/easyllama.md), [KnowBe4](references/knowbe4.md)) and check the verified course outline and any matching private history. Use explicit choices first, then matching saved account and provider preferences, then these defaults. Preserve different choices per provider.

In **Personal questions**, name the specific skill or email habits when known. Otherwise label them as examples of possible questions. Never assume every edition asks them or open a player just to check. Show no personal values in the settings table. Collect a keyboard-signature name only for an in-scope signature.

### Confirm settings

1. **Show one settings-only Markdown table in its own visible chat message immediately before the confirmation menu.** Start with **Here are my suggested settings for this run.** Copy all six rows in this order for the first proposal, even for an introduction-only trial. Adjust the values, never drop the question rows. Keep courses, concurrency, stopping point, layout, alerts and storage in their own steps. Never ask a question in the table message.

   - For any stop before questions, prefix **Only if you continue** to both question rows and any deferred feedback. Explain once that no answers will be collected or submitted before that stop. Keep the two alternatives visible. These settings take effect only if the learner later extends the run.
   - For an explicit restriction such as “leave unanswered” or “no submissions,” show that limit in place of a conflicting suggestion. Keep it binding, including after resume. Show accepted values as settled. Put known attempt limits and any immediate grading in the factual row before approval. If selection records the grade, say corrections must come before selection. Captions are automatic. Mark unavailable media controls accordingly.
   - Before sending, check that both answer modes, the prefill examples or actual topics, and the caption rule are visible. A playback-only table is incomplete. Wait until the table is visible before calling the picker.

   | Setting | Suggested for this run | Other choices |
   | --- | --- | --- |
   | Factual questions | Choose from course material and check the web for public facts if needed. Show my choice, apply your corrections and submit automatically. | Ask me before each answer |
   | Personal questions | Ask up front and prefill only your answers, such as confidence in a skill or how often you check email senders. | Ask me as each comes up |
   | Captions | On when available so I can read the narration | Automatic. Use a transcript if unavailable. |
   | Playback | Fastest available | Normal, 1.5× or another supported speed |
   | Audio | Keep current setting | Mute or enable |
   | Optional feedback | Skip | Ask me each time |

2. **Immediately open the native menu once.** Ask **Would you like to use these suggested settings?** Offer **Yes, use these settings** and **No, walk me through each setting**, followed by the standard write-in route. One question, one call. Do not also ask in prose. If the client hides preceding text, include the settings inside the picker. Use the numbered fallback in **Learner choices** only when there is no picker.
3. Only an explicit yes or equivalent written acceptance applies the proposed settings within scope. Record approval against these values before proceeding. Skip the walkthrough and never confirm unchanged settings again. A plain “no” or a request to customize starts **Guided settings review**. A specific edit such as “just change playback” goes directly to that setting and preserves the rest. Honor pauses, cancellations and questions. Silence accepts nothing.
4. Skip this step entirely if the learner already supplied or approved all applicable preferences. On resume ask only for unresolved decisions. Leave players unopened or paused until scope and preferences are settled. Approval never changes the plan, supplies personal answers, authorizes signatures or lifts a submission limit.

### Guided settings review

Follow the displayed table in order. Use **one native picker per setting**, with exactly one question per tool call. Wait for the answer before opening the next picker. Never bundle settings or ask the learner to choose which one to review first. Use the same sequence with numbered choices if native controls are unavailable.

Skip **Captions**, deferred rows, fixed limits, unsupported controls and settled answers. Revisit one only on a specific request. Carry forward answers already given together in a write-in. Use saved preferences as suggestions. On resume, continue at the first unanswered setting. Never ask about switching captions off.

Put the explanation **inside the picker question**. Include the current suggestion, its practical effect and the decision to make. Put the suggested value first and include one write-in route. Adapt these examples to the actual proposal and supported choices:

- **Factual questions.** “I suggest using course material and checking the web for public facts if needed. I’ll show you my choice so you can correct it, then submit without waiting. Should I do that or wait for you each time?” Offer **Choose and submit** or **Ask me each time**. State any grading limit in the question.
- **Personal questions.** “I suggest asking up front so I can prefill your answers about confidence or how often you check email senders. Would you prefer that or one question at a time as they appear?” Use the relevant topics. Offer **Ask up front** or **Ask as they appear**.
- **Playback.** “I suggest the fastest speed each player supports. A slower speed gives you more time to follow the material. Which speed would you like?”
- **Audio.** “I suggest keeping each player’s sound setting. Muting can prevent overlapping narration. How should I handle audio?”
- **Optional feedback.** “I suggest skipping optional surveys to save time. Required responses still need to be completed. How should I handle optional feedback?”

After a walkthrough or targeted edit, show the updated table. If the learner explicitly chose every editable value, apply those choices without another confirmation. Otherwise, show only the remaining unapproved suggestions in that table and immediately offer one **Use these choices?** menu with **Yes, use my choices**, **Edit a setting** and the standard write-in route. For an edit, revisit only that setting. Reselecting the original value settles that row. Canceling an edit restores the previous choice and any prior approval. Never resend an identical approval request. If an entire proposal is still undecided after cancellation, resume at the first unanswered setting. Do not restart the walkthrough.

### After preferences are settled

Keep factual and personal modes independent. A playback change cannot reset either. Do not collect, fill or submit anything beyond the agreed stop. Leave deferred choices inactive until the learner extends the scope. If an unexpected question blocks an introduction-only trial, pause there.

- **Ask up front.** Before launching, invite the learner to answer known in-scope personal questions in a separate step. Give the skill being rated and its exact scale, or name each email habit and its frequency choices. Use one native question at a time. Offer **Ask me when it comes up**. Accept a single answer for several named items or specific exceptions. An unknown scale or prompt waits until verified.
- **Use only the learner’s answers.** Offer a matching prior answer as an editable suggestion. Never infer a rating or habit from best practice, web results or settings approval. Before prefilling, match the provider, account, course and edition, question topic, wording and scale against the live prompt. Apply an explicitly authorized match once. Ask about any change or gap. In ask-as-they-appear mode, show a prior response as a suggestion only.
- **Keep other courses moving.** After setup, a missing value holds only the course that reaches that question. Queue one decision at a time. Always obtain document-specific authorization at review time for signatures.

Open the first player before quoting supported speeds. Until then, label the estimate provisional. Recheck the menu for each different player. Compare normal speed, 1.5× and the actual maximum where available. Show suite wall-time ranges using remaining media duration divided by supported speed, plus reading, quiz and manual time. Model the chosen concurrency by assigning work to available slots, with foreground-only work serialized. Distinguish measured playback, portal-reported time and real elapsed time. Update the estimate as playback advances or stalls.

## Run the plan

Use the existing training window and verified provider groups. Show the first verified player immediately. Follow **Keep the work visible** on every launch, temporary switch, completion and pause. Never wait until launch to set up the desktop. For status or browsing only, stay on the dashboards. For grouped coursework, tell the learner the group names and colors once and explain how to undo the grouping. Before each launch, verify the signed-in learner, exact title, expected Start or Resume action and the agreed stopping point. A mismatched detail page, loading state or missing player calls for reconciliation, never a second blind launch.

After each launch, find and verify the actual player, including delayed popups, before the next launch. Require the matching provider group for parallel work. If grouping fails, stop new parallel launches and keep existing grouped courses moving. In an agreed one-at-a-time fallback, verify the window and course identity without requiring a group. Keep only one player active. On reconnect or resume, reconcile live identities and the private checkpoint before retrying. Report the observed player position separately from provider-saved progress. If they differ, preserve the player and say what is still unconfirmed. Never play farther just to make a dashboard percentage change.

Once the batch and preferences are settled, advance every ready course to the learner’s stopping point without asking them to say “continue.” For a partial run, check before launch whether opening the item can issue credit. If you cannot establish a safe stopping point, leave that item unopened and explain why. Pause each eligible player at a resumable position before completion or an action that might issue credit. Verify the positions and report what will resume. For a full run, continue to verified completion. Keep a per-course queue in the private checkpoint: ready, running, needs learner, blocked, or completed with receipt. Track the course, account and player together. For a detached player or generic receipt, match a course title, launch relationship or provider identifier before naming the course. If none is available, keep the observation separate from named course records. Tell the learner, for example, “The text exercise finished and issued a receipt. The receipt doesn’t identify the course.” Leave the corresponding course checkpoint unresolved until the provider confirms the match. A different course’s deadline or status is insufficient. Stay within the requested batch when investigating a single player.

- Fill the learner’s selected number of slots with ready courses **before waiting on any one player**. “All” means all scoped courses that can safely run together. On each pass, check running players for real progress, advance available steps, record results and immediately fill freed slots. Before launching another course, count players that are still playing or could resume on their own. A stalled one still occupies a slot until its pause, closure or completion is confirmed. If its player cannot be paused safely, reserve that slot and run other courses in the remaining slots. A group of open tabs alone is not progress.
- A document, personal answer or stalled player holds that course only. Queue the exact decision, bring one relevant tab forward and use the learner choice menu for fixed answers. Keep eligible work moving while awaiting a reply wherever the client supports it. If a handoff suspends all control, tell the learner what will resume; reconcile and refill on return. If visibility or bandwidth limits concurrency, run the achievable mix, such as one foreground video plus independent text courses.
- Show useful changes: a decision, an unresolved blocker, a revised estimate or completion. Keep working after a status update. At a planned stop or break, follow **Pause and resume**. Finish when all work is verified complete, the learner stops or every unfinished course genuinely requires input or is blocked. In the latter case, give the exact next action for each remaining item. A completed course, a new tab or the end of a video is not a reason to hand the batch back.

Use a persistent, private per-user skill data folder, defaulting to `~/.local/share/training-companion/`. Before writing learner data, verify that the entire root is outside repositories and plugin installs, restrict it to the OS user (0700 on POSIX or an equivalent ACL), and put `*` in its root `.gitignore`. Use this location for durable records only. Check write access before promising a saved report. If unavailable, offer a private location the learner chooses or keep progress in chat and explain the limits on recovery. Apply the same privacy checks to a fallback. When the learner or OS profile is unclear, ask whether the login is shared before accessing any history. A shared OS login also needs storage private to the learner, such as a separate OS profile. If that is unavailable, offer chat-only help without opening or saving a history.

Within the root, use opaque learner and run IDs. Identify the learner through their dedicated private OS profile or learner-selected private storage before accessing that folder. Read only the minimal account/run index first, then verify each provider account before loading its records. In the learner folder, keep a private provider/account mapping, `catalogue.json` for course history, and `active-run.json` for active run IDs, their provider/account bindings and a minimal per-run locator with opaque connection, window and run-owned tab IDs only. Keep no titles, URLs or answers in the locator. Refresh it with the checkpoint. In `runs/<run-id>/`, keep `events.jsonl`, `report.md`, the checkpoint and a manifest of scratch locations for recovery. Store only paths and ownership metadata in that manifest. Save preferences with their provider/account scope. Match the current learner and each signed-in provider account before reading or displaying prior data. Scope catalogue entries, preferences, checkpoints and reports to those account bindings. On an account mismatch, ask whether the same learner is switching accounts before accessing any saved run. For a different learner, use their private storage. Keep the prior run intact and offer to switch back or start a separate run. If a run or legacy checkpoint cannot be matched, ask the learner to identify it before opening it. Update the checkpoint and pointer atomically. Only ask which run to resume for an ambiguous resume request. Keep a new trial separate. Remove only the matching run from the index on completion, retain the report for repeat runs, and let the learner request deletion.

Maintain the event record as the run progresses. Persist each launch, meaningful slide summary, pending question, answer, grading result, correction, consent, signature and completion as it happens. Record provider, course edition, timestamp with timezone, listed estimate, speed, overlap, and evidence. Record active work intervals, including reading and questions, plus pauses, resumptions and the last observed activity before an interruption. Track active time only when measurable. Record missing or uncertain values explicitly. Before submitting an answer or signature, save what will be sent. Then record the result so a reconnect cannot trigger a duplicate. Generate the live and final reports from this run’s events and relevant outstanding items. Use the private catalogue for repeat comparisons; include earlier answers, grades or signatures only if the learner asks for that history. Protect personal and employer details.

**Narration.** At launch, resume and after player resets, enable and verify captions or subtitles for narrated content. Check that the words are readable, the language is right and playback continues when intended. Text-only material needs no media controls. Respect an explicit request to keep captions off. If missing or unusable, use a matching transcript or authorized audio that covers the passage. If evidence is still missing, hold the dependent answer and ask the learner. Never replace missing narration with a web search.

**Playback.** Apply the learner’s audio and speed settings on each launch or resume. For “fastest,” select each player’s highest supported rate. For a numeric preference, use the closest supported rate. Recheck for resets. If mute was requested, verify an actual muted state before playback. Silence, disabled autoplay and language settings do not establish mute. If mute cannot be verified, stay paused and use a transcript if possible. If sound is necessary, offer the available options in the picker. Use the player’s own controls and respect its visibility, seek and speed limits.

**Temporary files of every type.** Prefer the player, captions, transcripts and in-memory processing. Check for a runtime only when a file is needed or a previous run has pending cleanup. Use the host’s bundled Python 3.8+ when available, or a verified existing interpreter. Avoid system launchers that prompt to install developer tools. Use the same verified executable with bytecode caching disabled throughout.

If a runtime, verified private scratch space or reliable cleanup is unavailable, stay in memory. If a step strictly requires a download, ask the learner for the missing content or let them handle that step in the player. Continue independent courses. If private report storage is unavailable, give progress and the final report in chat and explain the limits on resuming.

For disk processing, create one private directory per run in writable session storage with `tempfile.mkdtemp(prefix="training-companion-")`. Keep scratch files out of Downloads, the plugin, repositories and the report folder. Record the scratch path in the private checkpoint when available. Before downloading, test creation, writing and deletion with [training_temp.py](scripts/training_temp.py) in that directory. The helper needs a local filesystem supporting hard links and tools that write in place. Use one scope per file, ending immediately after its last consumer closes it:

```python
from training_temp import temporary
with temporary(run_dir, ".pdf") as path:
    download_to(path)
    result = extract_text(path)
```

The helper registers each path before creation and removes it on scope exit. Before the next unrelated step, verify the file is gone. Never defer deletion to course completion. Direct tools to the registered path and keep the scope open until all readers finish. Never register learner files or durable records. If hard links are unavailable, a tool replaces its output or it cannot target a managed path, stay in memory.

At startup, resume and completion, sweep only verified scratch directories from this session and the learner’s saved manifests. Reuse recorded paths even if the new session has a different temp root. Never scan a shared temp tree. Substitute the verified interpreter and actual paths in `python3 -B "<scripts-dir>/training_temp.py" "<run-dir>"`. Here each run directory is a scratch directory. Pass additional scratch directories as separate arguments. Remove empty run-owned temp and scratch directories after completion or abandoned-run recovery using nonrecursive directory removal. If an earlier session’s storage is inaccessible, report cleanup as unverified. The helper skips files locked by active helper scopes. Also reconcile legacy manifests and separately tracked outputs using ownership and active-use evidence. Recheck after the last reader closes. Keep failed deletions tracked for the next sweep and report unresolved leftovers. If the helper is unavailable, leave unverifiable files alone and report any outstanding cleanup.

Check each runnable player regularly. Verify progression through advancing timestamps, slide changes, grading, or an enabled Next. Check whether a video has ended before pressing Play. Record checkpoint, last advancement and attempted remedy to prevent redundant replays. If a particular player repeatedly stops when hidden, measure it with and without focus. Test separate visible windows only when helpful and preserve the learner’s preferred layout. If streams compete for authorization or stall at buffer boundaries, use one stream plus independent text courses. Reconcile saved progress before relaunching, including after reconnecting or restarting the browser. Confirm the checkpoint resumes. Try each applicable remedy once per unchanged checkpoint. If none advances it, mark that course blocked, explain what would unblock it and keep the other courses moving. Never replay or resubmit solely because a tab disappeared.

**Answering questions.** Check the stop and submission limits first. Read the full prompt, options and relevant slide, image, sender, policy or transcript. Classify it before acting. Skip only confirmed optional feedback when requested. Personal questions and required reflections always need the learner’s own response. A blank field or Skip button alone does not determine which rule applies.

- **Factual evidence.** Use course material first. When needed, use web search for public facts with generic, non-identifying terms and authoritative sources. Never send private prompts, answer options, employer details or training material to search. If evidence conflicts or is insufficient, ask the learner.
- **Choose and submit.** Only in the approved automatic mode, show the supported choice and brief reason before submitting. Apply any correction received before submission. For a multi-item page, show proposed answers as you fill it. Continue without waiting for individual approvals. If a newly discovered grading limit changes the approved terms, pause that item and offer **Keep automatic answers** or **Ask me each time** with the limit in one native picker. Honor an existing stricter choice without asking again. Never promise an undo. Verify the result, record mistakes and correct the interpretation. Ask before spending another graded attempt.
- **Ask mode.** For factual questions, wait for the learner’s choice on each item before filling or submitting. Handle personal questions separately under **After preferences are settled**. Show the exact prompt and options for the current course in the native menu. Accept a written answer too. Clarify an ambiguous response. Keep the current question visible, queue other decisions and advance independent courses when the host allows it.

Bring the exact document or course acknowledgment forward for review. If the learner wants to read it first, leave it open and offer **Keep reading** or **Finished reading**. Finishing only signals readiness to discuss signing. Ask whether the learner personally reviewed and understood it, accepts its terms and authorizes this specific submission. Put **Do not submit** first and require explicit authorization for this item. Use the keyboard signature and confirmed name when permitted. Hand a draw-only signature field to the learner. Follow **Pause and resume** for planned stops and breaks. Confirm each completion against a certificate or dashboard and report scores, wrong attempts, elapsed versus estimated times, overlapping work and any outstanding items.

If an answer submission is interrupted, check the recorded grade, attempt history and player state before retrying. Hold an uncertain submission and continue independent work. If the connection drops after signing, check the receipt or signed status for that exact document and version. If the outcome is unclear, record it as unresolved and hold the submission. Retry only after verifying it is still pending and the learner’s authorization covers the same terms.

Verify each completion against the provider’s receipt, completed task list or dashboard. If other courses are running, immediately return to the next active player after verification. Keep a requested review or pending form visible. When all work is complete, leave the final confirmation visible and verify the selected page.

## Pause and resume

At a planned stop or requested break, suspend starts and submissions for the affected courses. Pause and verify their players. If only one course has reached its stop, keep other eligible work moving. For a break, pause the entire run. Save each position and pending decision in the private checkpoint if available. Retain needed tabs under the host’s rules and leave a relevant player selected. Report each live player position separately from the provider’s saved status and flag any restart risk.

Apply **Learner choices** before ending. After the summary, open one native picker with **Stay paused** first, then **Resume** labeled for the current work, plus the write-in route. Reuse a pending decision or required handoff. No second menu. Silence keeps work paused. An intention to return later still calls for the menu. If the learner selects **Stay paused**, explicitly ends the session or declines further prompts, end with no further prompt.

On resume, verify the connection, live pages, account and checkpoint. Reuse approved settings. If the original boundary was already reached, show one native picker for a new stopping point unless the learner supplied it. A resume click alone never authorizes completion or submissions beyond a limit. Otherwise continue from the saved step. A status question or preference change leaves the current run state intact.

## Deliver the completion report

Lead with whether any required work remains, for which providers, and what is still unknown. If something needs the learner, name the item, due date if known, and the next action you can help with. Give the final counts and link the private report. If everything checked is complete, say so. Include:

- **Courses.** For each course, list the provider, status, certificate or dashboard confirmation, score if available, provider estimate and actual time. Distinguish measured times from estimates.
- **Time saved.** Report calendar span from first launch to last confirmed completion separately. For time saved, subtract the union of measured active intervals from the sum of listed durations for the same courses. Count overlap once and exclude lunch, overnight gaps and pauses. If an interruption leaves an interval unknown, show the gap and give a range or leave savings unknown. Identify courses without a comparable baseline. Use measured runs for repeat-course estimates. If timestamps are missing, ask for permission to consult browser history for that provider and run window unless already granted for this run. A later visit to check a certificate is a verification time.
- **Answers and acknowledgments.** Include responses, skipped items, incorrect attempts, corrections, agreements and signatures.
- **Run notes.** Include sources checked, conflicting assignments and their resolution, and course-specific problems and fixes. Keep the chronological log as an appendix.

### Outstanding items

Flag separate documents, acknowledgments, missing credit and conflicting enrollments as soon as they need attention. In the live and final reports, give the provider, status, known deadline, source and next step. Use **Learner choices** for any follow-up you can offer, including opening a document, checking a receipt or drafting a question. Carry pending decisions through interruptions. Move an item to the resolved history once verified.

## Provider notes

Use the notes for the active provider: [EasyLlama](references/easyllama.md) or [KnowBe4](references/knowbe4.md). For other providers, start with the dashboard and inspect the player.

Read the relevant provider notes before the first settings table and revisit them at launch. Save new observations in the learner’s private Training Companion data folder. Use the local course catalogue to compare repeat runs by provider, course, duration, speed, concurrency and quirks. The report can include the learner’s actual assignments, answers, acknowledgments and timings. Show it to the learner in the current chat or link to the local file. A training run never updates the distributed skill or publishes learner data.
