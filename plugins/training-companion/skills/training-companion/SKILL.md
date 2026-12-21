---
name: training-companion
description: Help a learner navigate and repeat assigned workplace training in their browser, manage concurrent course players, and maintain a private completion record. Use for discovering outstanding assignments through connectors, navigating live training suites, checking progress, or resuming an interrupted run.
---

# Training companion

Use this skill when you are retaking a training suite and want help navigating your courses. It tracks progress, manages the tabs and playback speed you choose, and brings a course forward when it needs your input. You can take unfamiliar courses manually and pause or resume at any time.

Use at your own risk. This skill is provided without warranties. You are responsible for reviewing answers and deciding whether to sign any acknowledgment.

## Install Training Companion

Run these commands in your terminal:

```sh
codex plugin marketplace add ablankholm/agent-kit
codex plugin add training-companion@ablankholm
```

Then open a new Codex chat and ask:

> Use Training Companion. Walk me through setup and help me find my outstanding training.

## Getting started

For live courses, open Codex in [ChatGPT for macOS](https://chatgpt.com/download/) and connect Google Chrome. This setup has been tested with EasyLlama and KnowBe4. For another browser or provider, use the connection check below.

- **Find assignments or check status.** Use the learner’s connected accounts. Browser setup is optional for this task.
- **Navigate a course.** Connect the signed-in training tab. If the current session lacks browser control, move to ChatGPT for macOS with the provider, preferences and saved progress.
- **Resume or report.** Read the private checkpoint and reconnect the sources needed to confirm what remains.

Installing from a ZIP? Extract it to `~/.agents/skills/training-companion/` for personal use or `.agents/skills/training-companion/` for a single project. The folder should contain `SKILL.md`. In Codex CLI, select it with `/skills` or invoke `$training-companion`.

## Connect a course tab

1. Install or update [ChatGPT for macOS](https://chatgpt.com/download/), sign in to the intended workspace, and open **Settings → Computer Use → Google Chrome**. Follow the app’s setup prompts and install the official ChatGPT extension in the Chrome profile used for training. Return to settings and check that Chrome shows **Manage**. [Browser setup and troubleshooting](https://learn.chatgpt.com/docs/chrome-extension)
2. Open the training portal in that profile and let the learner complete any sign-in or MFA. In Codex in ChatGPT for macOS, select the skill and mention `@Chrome` or the specific portal tab. For example, “Use training-companion to show my assigned courses in @Chrome.” If the tab is missing, check the profile, the browser toggle and workspace availability.
3. Before touching an assignment, open a disposable tab in the connected browser, perform a reversible navigation, verify the destination and close that tab. Verify the intended learner dashboard is visible. For parallel work, also verify grouping, popup discovery and foreground selection as needed.
4. When a trusted training domain prompts for access, recommend **Allow for this site** to reduce repeat prompts. **Allow once** remains an option. Use the labels the client displays. Existing site grants can be reused or managed under **Manage**. A separately hosted player may prompt again. The learner still decides each acknowledgment.

## Preflight for finding assignments

1. Ask which providers, accounts or channels to check, unless already specified. Start with the learning system. Add email, enterprise search, chat, calendar or shared documents when authorized and relevant to a specific assignment, deadline, acknowledgment or receipt. A dashboard-only request needs no connector setup.
2. Check the workspace and run one narrow read-only search per selected source. Record whether search worked, needs sign-in, lacks permission or is unavailable. If a search returns no matches, say what you searched. Continue with the available sources.
3. If the learner wants an unavailable connector, explain what it would verify, show its official Connect or MCP sign-in flow and identify the account and access needed. The learner completes SSO directly with the provider. Refresh the tool inventory and retry the original query. Record any remaining gap.
4. Match notices to the learner, campaign and course edition. Check later corrections, receipts and dashboard status. Distinguish personal assignments from reminders about direct reports. Surface unresolved conflicts. A provider added later needs only its own preflight.

For a status-only request, return the findings, evidence and coverage gaps here, including an empty result. Use a dashboard only if accessible through an authorized method. Continue to course planning when the learner asks to take courses.

## Plan the run

Ask which providers to include. Treat reminders as leads and reconcile duplicates, completion and deadlines on the current dashboard. Accept later additions. Plan providers sequentially by default. For each provider, identify overdue, mandatory and optional courses, resolve unclear scope, and compare with private prior history. Missing local history on the first run means prior completion is unknown. Ask which courses are repeats. On later runs, flag newly observed or meaningfully changed courses and offer to open them in front for manual learning.

Collect preferences once, allowing provider overrides. Ask for a concurrency limit (default one, accept “all”), speed, captions, optional feedback handling, auto-answer with correction or ask every time, and known subjective items such as confidence, actual behavior frequencies and preferred signature name. Offer realistic suggestions and explain the recommended practice separately when relevant. Apply a shared reply to all the items in the question. Keep individual answers private. Leave unfamiliar personal claims pending when the learner has supplied no applicable answer.

Read the live speed menu. Compare normal speed, 1.5× and the actual maximum where available. Show suite wall-time ranges using remaining media duration divided by supported speed, plus reading, quiz and manual time. Model the chosen concurrency by assigning work to available slots, with foreground-only work serialized. Distinguish measured playback, portal-reported time and real elapsed time. Update the estimate as playback advances or stalls.

## Run the plan

Maintain a private append-only event record outside the skill. Persist each launch, meaningful slide summary, pending question, answer, grading result, correction, consent, signature and completion as it happens. Record provider, course edition, timestamp with timezone, listed estimate, speed, overlap, and evidence. Track active time only when measurable. Record missing or uncertain values explicitly. Before submitting an answer or signature, save what will be sent. Then record the result so a reconnect cannot trigger a duplicate. Generate an on-demand summary from the record. Protect personal and employer details.

Keep one labeled, distinctly colored tab group per provider in the learner’s window where supported. Track popup players by tab identity across windows. Reuse the live player and respect intentional moves or tiling. Enable captions or transcript and the chosen speed (closest available) on each new player. Read content from the visible course, including images and transcripts. Clean up every temporary asset or tool acquired for the run immediately after its last use. Keep a private temporary-file manifest for recovery after interruption.

Check each runnable player regularly. Verify progression through advancing timestamps, slide changes, grading, or an enabled Next. Check whether a video has ended before pressing Play. Record checkpoint, last advancement and attempted remedy to prevent redundant replays. If a particular player repeatedly stops when hidden, measure it with and without focus. Test separate visible windows only when helpful and preserve the learner’s preferred layout. If streams compete for authorization or stall at buffer boundaries, use one stream plus independent text courses. Reconcile saved progress before relaunching, including after reconnecting or restarting the browser. Confirm the checkpoint resumes. Never replay or resubmit solely because a tab disappeared.

Assessments can affect employment outcomes. Read the full prompt, options and supporting evidence. Check the image, header, sender, transcript or policy passage on which the distinction turns. For current law or an ambiguous public fact, use authoritative sources and generic non-identifying search terms. In auto-answer mode, submit supported objective answers and verify grading. Record errors and correct the underlying interpretation. In ask mode, queue every question with its full context and accept answers in chat. Bring only the current question’s tab to the front and verify it. Ask one question at a time; keep other runnable courses advancing unless manual takeover suspends browser control.

At an acknowledgment, present its material terms and ask whether the learner understood the course and authorizes this specific acknowledgment. Use the keyboard signature option and confirmed name when authorized and permitted. On “pause,” save checkpoints, pause active media and suspend submissions. On “resume,” reconcile live state and continue. A status question or new preference does not pause the run. Continue until completion or a concrete blocker. Confirm each completion against a certificate or dashboard and report scores, wrong attempts, elapsed versus estimated times, overlapping work and any outstanding items.

If the connection drops after signing, check the receipt or signed status for that exact document and version. If the outcome is unclear, record it as unresolved and hold the submission. Retry only after verifying it is still pending and the learner’s authorization covers the same terms.

After a successful submission, leave the learner looking at the provider’s receipt, completed task list or dashboard. If verification required reopening a signed document or finished quiz, return to that completion view and verify what the foreground tab actually displays before reporting success. Preserve a review page the learner explicitly wants open. While consent or submission is still pending, keep the relevant form available and explain what remains.

## Deliver the completion report

Give the learner the final counts, outstanding actions and a link to their private report. Include:

- **Courses.** For each course, list the provider, status, certificate or dashboard confirmation, score if available, provider estimate and actual time. Distinguish measured times from estimates.
- **Time saved.** Compare the sum of listed durations with elapsed time from the first launch to the last completion, counting overlap once. Identify courses without a listed duration. Use measured runs for repeat-course estimates. If timestamps are missing, use authorized browser history for that provider and time window. A later visit to check a certificate is a verification time.
- **Answers and acknowledgments.** Include responses, skipped items, incorrect attempts, corrections, agreements and signatures.
- **Run notes.** Include sources checked, conflicting assignments and their resolution, and course-specific problems and fixes. Keep the chronological log as an appendix.

### Outstanding items

Flag separate documents, acknowledgments, missing credit and conflicting enrollments as soon as they need attention. In the live and final reports, give the provider, status, known deadline, source and next step. Offer to open a document for review, check a receipt or draft a question. Carry pending decisions through interruptions. Move an item to the resolved history once verified.

## Provider notes

Use the notes for the active provider: [EasyLlama](references/easyllama.md) or [KnowBe4](references/knowbe4.md). For other providers, start with the dashboard and inspect the player.

Keep the learner’s course history private. A shared provider entry may include the official public course title and edition, listed duration, measured times, number of runs, speed, concurrency and repeatable fixes. Match white-label courses to the provider’s public catalogue before naming them. Leave ambiguous matches private.

Before sharing a release, check the files, links, examples and metadata for employer or client details, custom content, enrollment patterns, signatures and run records.
