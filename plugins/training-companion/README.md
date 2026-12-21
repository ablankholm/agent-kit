# Training Companion

Training Companion helps you find assigned workplace training, work through repeat courses at your pace, and keep a private completion report. Your agent walks you through setup and asks before signing an acknowledgment.

Use at your own risk. Provided without warranties. You’re responsible for reviewing answers and deciding what to sign.

## Install

```sh
codex plugin marketplace add ablankholm/agent-kit
codex plugin add training-companion@ablankholm
```

Start a new Codex chat in [ChatGPT for macOS](https://chatgpt.com/download/) or Codex CLI and ask:

> Use Training Companion. Walk me through setup and help me find my outstanding training.

## Setup reference for agents

- **Install or refresh.** For a new installation, use the two commands above. If the marketplace is already registered, refresh it with `codex plugin marketplace upgrade ablankholm`. To install through [ChatGPT for macOS](https://chatgpt.com/download/), open Codex, then **Plugins Directory → ablankholm agent kit → Training Companion**.
- **Find assignments.** For a request such as “Which mandatory courses do I still need to complete?”, start with the learner’s authorized learning system, email or work chat. Connect only the sources needed for the request. [Assignment discovery](skills/training-companion/SKILL.md#preflight-for-finding-assignments)
- **Open a live course.** Google Chrome on macOS is the tested setup for EasyLlama and KnowBe4. Walk the learner through connecting their signed-in browser profile and verify control in a disposable tab before opening an assignment. [Browser setup](skills/training-companion/SKILL.md#connect-a-course-tab)
- **Resume or report.** Keep personal records in the learner’s workspace. When they return, read the saved checkpoint and confirm current progress before continuing. [Run instructions](skills/training-companion/SKILL.md#run-the-plan)
