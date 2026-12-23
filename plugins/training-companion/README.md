# Training Companion

Training Companion reads your training dashboard so you can choose which assignments to finish and how many to work through together. It brings you the questions and documents that need you and gives you a private completion report. If you don’t know what’s due, you can ask it to check.

Use at your own risk. Provided without warranties. You’re responsible for reviewing answers and deciding what to sign.

## Install

If Training Companion is already installed, start a new Codex chat with this message:

> Use Training Companion. Walk me through setup.

To install it, open **Plugins** in the [ChatGPT desktop app](https://chatgpt.com/download/), search for **Training Companion** and select **+** on the listing from **ablankholm agent kit**. Then start a new chat with the message above.

If the listing is missing, check that you’re in the right workspace. Ask your workspace administrator to make **Training Companion** available from [ablankholm/agent-kit](https://github.com/ablankholm/agent-kit).

Tell the agent what you want to get done in your own words. If you already know the courses or where they are, say so in your first message. During a run you can say “pause,” “continue,” or “what’s left?” in your own words.

## Setup reference for agents

For an existing Codex command-line installation, the equivalent commands are:

```sh
codex plugin marketplace add ablankholm/agent-kit
codex plugin add training-companion@ablankholm
```

If the marketplace is already registered, refresh it with `codex plugin marketplace upgrade ablankholm` before adding the plugin.

- **Find assignments.** For a request such as “Which mandatory courses do I still need to complete?”, check the training dashboard first. Offer to search email or work chat if that would help, and use the sources the learner chooses. [Assignment discovery](skills/training-companion/SKILL.md#preflight-for-finding-assignments)
- **Open a live course.** Google Chrome on macOS is the tested setup for EasyLlama and KnowBe4. Walk the learner through connecting their signed-in browser profile and verify control in a disposable tab before opening an assignment. [Browser setup](skills/training-companion/SKILL.md#connect-a-course-tab)
- **Training Prep permissions.** When a new training window opens, the bundled helper uses local desktop controls to place ChatGPT and Chrome side by side. macOS may request Accessibility access. Declining leaves the course available.
- **Resume or report.** Use the learner’s private skill data folder. Match the learner and provider account before reading a saved checkpoint or report. [Run instructions](skills/training-companion/SKILL.md#run-the-plan)
- **ZIP installation.** For a standalone skill, extract the ZIP. Use the folder containing `SKILL.md`, `references/` and `scripts/` together. In a repository archive it is under `plugins/training-companion/skills/training-companion/`. Guide the learner through copying that folder into `.agents/skills/` in their home folder. In Finder use **Go → Go to Folder** with `~/.agents/skills`. In Windows File Explorer use `%USERPROFILE%\.agents\skills`. Create missing folders if permitted. Check that `training-companion/SKILL.md` is directly inside the skills folder. Start a new local Codex chat, use the setup prompt above and confirm the agent loads Training Companion before opening a course.

## For maintainers

Use official provider titles when adding public course notes. Keep generic player fixes and timing statistics. Check files, links, examples and metadata for employer, affiliate, client and tenant details, custom material, signatures and learner records. Show the owner the exact release diff, visible commit messages, PR text and destination, and obtain approval for that version before publishing.
