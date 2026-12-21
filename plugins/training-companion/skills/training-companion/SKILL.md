---
name: training-companion
description: Help a learner navigate and repeat assigned workplace training in their browser, manage concurrent course players, and maintain a private completion record. Use for discovering outstanding assignments through connectors, navigating live training suites, checking workplace course progress, or resuming assigned coursework. Excludes machine-learning training jobs.
---

# Training Companion

Use this skill when you are retaking a training suite and want help navigating your courses. It tracks progress, manages the tabs and playback speed you choose, and brings a course forward when it needs your input. You can take unfamiliar courses manually and pause or resume at any time.

Use at your own risk. This skill is provided without warranties. You are responsible for reviewing answers and deciding whether to sign any acknowledgment.

## Install Training Companion

For a new installation, run these commands in your terminal:

```sh
codex plugin marketplace add ablankholm/agent-kit
codex plugin add training-companion@ablankholm
```

Then open a new Codex chat and ask:

> Use Training Companion. Walk me through setup and help me find my outstanding training.

## Getting started

If the skill is already available, start with the learner’s request. For the tested live-course setup, open Codex in [ChatGPT for macOS](https://chatgpt.com/download/) and connect Google Chrome. This setup has been tested with EasyLlama and KnowBe4. For another browser or provider, use the connection check below.

- **Find assignments or check status.** Use the learner’s connected accounts. Browser setup is optional for this task.
- **Navigate a course.** Connect the signed-in training tab. Use another client or browser if it passes the connection check. Without browser control, offer connector discovery, status or learner-guided tracking. For hands-on navigation, guide the learner to ChatGPT for macOS and carry over their provider, preferences and checkpoint.
- **Resume or report.** Match the learner and provider account before opening a private checkpoint or report.

## Connect a course tab

1. Install or update [ChatGPT for macOS](https://chatgpt.com/download/), sign in to the intended workspace, and open **Settings → Computer Use → Google Chrome**. Follow the app’s setup prompts and install the official ChatGPT extension in the Chrome profile used for training. Return to settings and check that Chrome shows **Manage**. [Browser setup and troubleshooting](https://learn.chatgpt.com/docs/chrome-extension)
2. Open the training portal in that profile and let the learner complete any sign-in or MFA. In Codex in ChatGPT for macOS, select the skill and mention `@Chrome` or the specific portal tab. For example, “Use training-companion to show my assigned courses in @Chrome.” If the tab is missing, check the profile, the browser toggle and workspace availability.
3. Before touching an assignment, open a disposable tab in the connected browser, perform a reversible navigation, verify the destination and close that tab. Verify the intended learner dashboard is visible. For parallel work, also verify grouping, popup discovery and foreground selection as needed.
4. When a trusted training domain prompts for access, recommend **Allow for this site** to reduce repeat prompts. **Allow once** remains an option. Use the labels the client displays. Existing site grants can be reused or managed under **Manage**. A separately hosted player may prompt again. The learner still decides each acknowledgment.

## Preflight for finding assignments

1. Ask which providers, accounts or channels to check, unless already specified. Start with the learning system. Add email, enterprise search, chat, calendar or shared documents when authorized and relevant to a specific assignment, deadline, acknowledgment or receipt. A dashboard-only request needs no connector setup.
2. Confirm the connected account and start with a narrow read-only search per selected source. Follow up where results leave an assignment or deadline unclear. Record whether search worked, needs sign-in, lacks permission or is unavailable. If a search returns no matches, say what you searched. Continue with the available sources.
3. If the learner wants an unavailable connector, explain what it would verify, show its official Connect or MCP sign-in flow and identify the account and access needed. The learner completes SSO directly with the provider. Refresh the tool inventory and retry the original query. Record any remaining gap.
4. Match notices to the learner, campaign and course edition. Check later corrections, receipts and dashboard status. Distinguish personal assignments from reminders about direct reports. Surface unresolved conflicts. A provider added later needs only its own preflight.

For a status-only request, return the findings, evidence and coverage gaps here, including an empty result. Keep status-only findings in chat unless the learner requests a file. Use a dashboard only if accessible through an authorized method. Continue to course planning when the learner asks to take courses.

## Plan the run

Ask which providers to include. Treat reminders as leads and reconcile duplicates, completion and deadlines on the current dashboard. Accept later additions. Plan providers sequentially unless the learner requests parallel providers. Start with outstanding required courses and offer optional courses separately. For each provider, identify overdue, mandatory and optional courses, resolve unclear scope, and compare with private prior history. Missing local history on the first run means prior completion is unknown. Ask which courses are repeats and offer to open any unfamiliar ones in front for manual learning. On later runs, flag newly observed or meaningfully changed courses and offer to open them in front for manual learning.

Collect preferences once, allowing provider overrides. Ask for a concurrency limit (default one, accept “all”), speed, captions or audio, optional feedback handling, auto-answer with correction or ask every time, and known subjective items such as confidence, actual behavior frequencies and preferred signature name. Offer realistic suggestions and explain the recommended practice separately when relevant. Apply a reply across items when its scope is clear. Ask once about any remaining ambiguity. Keep individual answers private. Leave unfamiliar personal claims pending when the learner has supplied no applicable answer.

Open the first player before quoting supported speeds. Until then, label the estimate provisional. Recheck the menu for each different player. Compare normal speed, 1.5× and the actual maximum where available. Show suite wall-time ranges using remaining media duration divided by supported speed, plus reading, quiz and manual time. Model the chosen concurrency by assigning work to available slots, with foreground-only work serialized. Distinguish measured playback, portal-reported time and real elapsed time. Update the estimate as playback advances or stalls.

## Run the plan

Use a persistent, private per-user skill data folder, defaulting to `~/.local/share/training-companion/`. Before writing learner data, verify that the entire root is outside repositories and plugin installs, restrict it to the OS user (0700 on POSIX or an equivalent ACL), and put `*` in its root `.gitignore`. Apply the same checks to a learner-chosen fallback. When the learner or OS profile is unclear, ask whether the login is shared before accessing any history. A shared OS login also needs storage private to the learner, such as a separate OS profile. If that is unavailable, offer chat-only help without opening or saving a history.

Within the root, use opaque learner and run IDs. Identify the learner through their dedicated private OS profile or learner-selected private storage before accessing that folder. Read only the minimal account/run index first, then verify each provider account before loading its records. In the learner folder, keep a private provider/account mapping, `catalogue.json` for course history, and `active-run.json` for the list of active run IDs and their provider/account bindings. In `runs/<run-id>/`, keep `events.jsonl`, `report.md`, the checkpoint, and a temporary-file manifest. Save preferences with their provider/account scope. Match the current learner and each signed-in provider account before reading or displaying prior data. Scope catalogue entries, preferences, checkpoints and reports to those account bindings. On an account mismatch, ask whether the same learner is switching accounts before accessing any saved run. For a different learner, use their private storage. Keep the prior run intact and offer to switch back or start a separate run. If a run or legacy checkpoint cannot be matched, ask the learner to identify it before opening it. Update the checkpoint and pointer atomically. If more than one run is active, ask which one to resume. Remove only the matching run from the index on completion, retain the report for repeat runs, and let the learner request deletion.

Maintain the event record as the run progresses. Persist each launch, meaningful slide summary, pending question, answer, grading result, correction, consent, signature and completion as it happens. Record provider, course edition, timestamp with timezone, listed estimate, speed, overlap, and evidence. Record active work intervals, including reading and questions, plus pauses, resumptions and the last observed activity before an interruption. Track active time only when measurable. Record missing or uncertain values explicitly. Before submitting an answer or signature, save what will be sent. Then record the result so a reconnect cannot trigger a duplicate. Generate an on-demand summary from the record. Protect personal and employer details.

Keep one labeled, distinctly colored tab group per provider in the learner’s window where supported. Track popup players by tab identity across windows. Reuse the live player and respect intentional moves or tiling. Enable captions or transcript and the chosen speed (closest available) on each new player. Use the player’s own controls and respect its visibility, seek and speed limits. Read the slide, image or transcript. If information is audio-only, use authorized audio access or ask the learner before answering. Create temporary assets in the run’s private temp directory and record their paths before acquisition. Delete each after its last use. On startup, resume and completion, sweep that learner’s interrupted runs for leftover run-created assets. Preserve files still in use and anything the learner supplied.

Check each runnable player regularly. Verify progression through advancing timestamps, slide changes, grading, or an enabled Next. Check whether a video has ended before pressing Play. Record checkpoint, last advancement and attempted remedy to prevent redundant replays. If a particular player repeatedly stops when hidden, measure it with and without focus. Test separate visible windows only when helpful and preserve the learner’s preferred layout. If streams compete for authorization or stall at buffer boundaries, use one stream plus independent text courses. Reconcile saved progress before relaunching, including after reconnecting or restarting the browser. Confirm the checkpoint resumes. Try each applicable remedy once per unchanged checkpoint. If none advances it, mark that course blocked, explain what would unblock it and keep the other courses moving. Never replay or resubmit solely because a tab disappeared.

Assessments can affect employment outcomes. Read the full prompt, options and supporting evidence. Check the image, header, sender, transcript or policy passage on which the distinction turns. For current law or an ambiguous public fact, use authoritative sources and generic non-identifying search terms. In auto-answer mode, submit supported objective answers and verify grading. Record errors and correct the underlying interpretation. If a graded attempt has been recorded, ask before spending another attempt. In ask mode, queue every question with its full context and accept answers in chat. Bring only the current question’s tab to the front and verify it. Ask one question at a time; keep other runnable courses advancing unless manual takeover suspends browser control.

Bring the exact document or course acknowledgment forward for review. Ask whether the learner personally reviewed and understood it, accepts its terms and authorizes this specific submission. Use the keyboard signature and confirmed name when permitted. Hand a draw-only signature field to the learner. On “pause,” save checkpoints, pause active media and suspend submissions. On “resume,” reconcile live state and continue. A status question or new preference does not pause the run. Continue until completion or a concrete blocker. Confirm each completion against a certificate or dashboard and report scores, wrong attempts, elapsed versus estimated times, overlapping work and any outstanding items.

If the connection drops after signing, check the receipt or signed status for that exact document and version. If the outcome is unclear, record it as unresolved and hold the submission. Retry only after verifying it is still pending and the learner’s authorization covers the same terms.

After a successful submission, leave the learner looking at the provider’s receipt, completed task list or dashboard. If verification required reopening a signed document or finished quiz, return to that completion view and verify what the foreground tab actually displays before reporting success. Preserve a review page the learner explicitly wants open. While consent or submission is still pending, keep the relevant form available and explain what remains.

## Deliver the completion report

Give the learner the final counts, outstanding actions and a link to their private report. Include:

- **Courses.** For each course, list the provider, status, certificate or dashboard confirmation, score if available, provider estimate and actual time. Distinguish measured times from estimates.
- **Time saved.** Report calendar span from first launch to last confirmed completion separately. For time saved, subtract the union of measured active intervals from the sum of listed durations for the same courses. Count overlap once and exclude lunch, overnight gaps and pauses. If an interruption leaves an interval unknown, show the gap and give a range or leave savings unknown. Identify courses without a comparable baseline. Use measured runs for repeat-course estimates. If timestamps are missing, ask for permission to consult browser history for that provider and run window unless already granted for this run. A later visit to check a certificate is a verification time.
- **Answers and acknowledgments.** Include responses, skipped items, incorrect attempts, corrections, agreements and signatures.
- **Run notes.** Include sources checked, conflicting assignments and their resolution, and course-specific problems and fixes. Keep the chronological log as an appendix.

### Outstanding items

Flag separate documents, acknowledgments, missing credit and conflicting enrollments as soon as they need attention. In the live and final reports, give the provider, status, known deadline, source and next step. Offer to open a document for review, check a receipt or draft a question. Carry pending decisions through interruptions. Move an item to the resolved history once verified.

## Provider notes

Use the notes for the active provider: [EasyLlama](references/easyllama.md) or [KnowBe4](references/knowbe4.md). For other providers, start with the dashboard and inspect the player.

During a run, read the bundled provider notes as a reference. Save new observations in the learner’s private Training Companion data folder. Use the local course catalogue to compare repeat runs by provider, course, duration, speed, concurrency and quirks. The report can include the learner’s actual assignments, answers, acknowledgments and timings. Show it to the learner in the current chat or link to the local file. A training run never updates the distributed skill or publishes learner data.
