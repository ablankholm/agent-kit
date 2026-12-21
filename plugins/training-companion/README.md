# Training Companion

Training Companion helps you find assigned workplace training, work through repeat courses at your pace, and keep a private completion report. Your agent walks you through setup and asks before signing an acknowledgment.

Use at your own risk. Provided without warranties. You’re responsible for reviewing answers and deciding what to sign.

## Install

```sh
codex plugin marketplace add ablankholm/agent-kit
codex plugin add training-companion@ablankholm
```

Open a new Codex chat and ask:

> Use Training Companion. Walk me through setup and help me find my outstanding training.

## Setup reference for agents

- **Install or refresh.** For a new installation, use the two commands above. If the marketplace is already registered, refresh it with `codex plugin marketplace upgrade ablankholm`. To install through [ChatGPT for macOS](https://chatgpt.com/download/), open Codex, then **Plugins Directory → ablankholm agent kit → Training Companion**.
- **Find assignments.** For a request such as “Which mandatory courses do I still need to complete?”, start with the learner’s authorized learning system, email or work chat. Connect only the sources needed for the request. [Assignment discovery](skills/training-companion/SKILL.md#preflight-for-finding-assignments)
- **Open a live course.** Google Chrome on macOS is the tested setup for EasyLlama and KnowBe4. Walk the learner through connecting their signed-in browser profile and verify control in a disposable tab before opening an assignment. [Browser setup](skills/training-companion/SKILL.md#connect-a-course-tab)
- **Resume or report.** Use the learner’s private skill data folder. Match the learner and provider account before reading a saved checkpoint or report. [Run instructions](skills/training-companion/SKILL.md#run-the-plan)

- **ZIP installation.** Extract it to `~/.agents/skills/training-companion/` for personal use or `.agents/skills/training-companion/` for a single project. The folder should contain `SKILL.md`. In Codex CLI, select it with `/skills` or invoke `$training-companion`.

## For maintainers

Use official provider titles when adding public course notes. Keep generic player fixes and timing statistics. Check files, links, examples and metadata for employer, affiliate, client and tenant details, custom material, signatures and learner records. Show the owner the exact release diff, visible commit messages, PR text and destination, and obtain approval for that version before publishing.
