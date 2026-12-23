# Training Companion

Find out what’s due, work through one course or several together, and pause when you need to. You decide what to answer or sign.

## First time here?

Open [ChatGPT desktop](https://chatgpt.com/download/) in your work account. Copy this message into a new chat, including the link.

```text
Help me set up Training Companion one step at a time. Don’t start a course yet.
Check what’s already available in my workspace. If I need approval, help me
draft a request.
https://github.com/ablankholm/agent-kit/blob/main/plugins/training-companion/README.md
```

You don’t need local admin rights, Python or developer tools to use Training Companion. If you’re missing an app, start with your company’s software portal or IT team.

If ChatGPT can search your work documents, it can help you check your company’s policy. You can also ask it to walk you through the software maker’s official steps. Only install software your organization allows.

### Find Training Companion

1. In ChatGPT, check that you’re in the right workspace. Open **Plugins** and search for **Training Companion**. [Where to find plugins](https://help.openai.com/en/articles/20001256-plugins-in-chatgpt)
2. If it’s already installed, go straight to [Start a session](#start-a-session). Otherwise, check that the listing is from **ablankholm agent kit** and choose the install button if available.
**Missing or disabled?** Your workspace admin may need to add or approve the marketplace and separately enable Training Companion for your role. Ask through your usual IT channel. You can share this [repository link](https://github.com/ablankholm/agent-kit) and the request below.

> Could you check whether our ChatGPT workspace allows the ablankholm agent kit marketplace and enable Training Companion for my role if approved? I’d like to use it for workplace training.

Your workspace can manage [browser and site access](https://help.openai.com/en/articles/20001510-manage-browser-and-computer-use-in-your-enterprise-workspace) and [connected apps](https://help.openai.com/en/articles/11509118-admin-controls-security-and-compliance-for-plugins-and-apps) separately. Installing the plugin alone doesn’t grant access.

## Start a session

Once installed, open a fresh chat and choose the Training Companion starter or use this message.

> Use Training Companion. Walk me through setup. For browser tasks, open a separate window and group training tabs by provider.

Tell the agent what you want to get done in your own words. If you already know the courses or where they are, say so in your first message. Choose a suggested response or write your own. You can pause, resume or check progress at any time.

## What to expect

Training Companion checks what your task needs before it starts. If something’s missing, it guides you through that step and checks that it worked. If you can’t save progress privately, you can keep working in chat, but you may lose your place in a new chat.

For browser tasks, Training Companion checks which Chrome profile you use for your employer’s single sign-on. If you’re using a personal profile, it helps you switch before opening a separate training window. Stay in ChatGPT for browser control requests. Review any prompt there before switching windows. If chat gets covered, use **Command+Tab** on Mac or **Alt+Tab** on Windows to select ChatGPT.

Before arranging the windows, Training Companion helps you check question notifications and offers a test. Look for a ChatGPT banner over the browser. Click it to return. If none appears, switch back to ChatGPT and choose **No banner** for help or **Continue without alerts** to move on.

Then you can place chat on the left and training on the right or keep your layout. The layout question will be waiting in chat. Finish placing the window before answering. You can get help hiding ChatGPT’s sidebars, hide them yourself or skip that step.

The separate window follows the dashboard being checked, then shows an active course. When that course finishes, the next running course comes into view.

Ask for a mix of courses and you’ll see the complete plan and stopping point first. Then you’ll see one question at a time. Each explains the recommended choice and why it helps. Pick an option or write your own answer.

You can let Training Companion submit factual answers or have it check with you each time. You can answer personal questions ahead of time or as they come up. If you stop before questions, those choices only apply if you later decide to go further.

## More help

<details>
<summary>Setup notes for an approved alternative installation or an assistant helping you</summary>

Try the workspace directory first. Use a standalone copy only if your organization explicitly permits that route. A disabled marketplace or plugin is a reason to check with the workspace admin.

- **Find assignments.** For a request such as “Which mandatory courses do I still need to complete?”, prepare the training window before checking the dashboard. Offer to search email or work chat if that would help, and use the sources the learner chooses. [Assignment discovery](skills/training-companion/SKILL.md#preflight-for-finding-assignments)
- **Open a live course.** Google Chrome on macOS is the tested setup for EasyLlama and KnowBe4. Walk the learner through connecting their signed-in browser profile and verify control in a disposable tab before opening an assignment. [Browser setup](skills/training-companion/SKILL.md#connect-a-course-tab)
- **Resume or report.** Use the learner’s private skill data folder. Match the learner and provider account before reading a saved checkpoint or report. [Run instructions](skills/training-companion/SKILL.md#run-the-plan)
- **ZIP installation.** For a standalone skill, extract the ZIP. Use the folder containing `SKILL.md`, `references/` and `scripts/` together. In a repository archive it is under `plugins/training-companion/skills/training-companion/`. Guide the learner through copying that folder into `.agents/skills/` in their home folder. In Finder use **Go → Go to Folder** with `~/.agents/skills`. In Windows File Explorer use `%USERPROFILE%\.agents\skills`. Create missing folders if permitted. Check that `training-companion/SKILL.md` is directly inside the skills folder. Start a new local Codex chat, use the setup prompt above and confirm the agent loads Training Companion before opening a course.

</details>

Use at your own risk. Provided without warranties. You’re responsible for reviewing answers and deciding what to sign.

## For maintainers

Use official provider titles when adding public course notes. Keep generic player fixes and timing statistics. Check files, links, examples and metadata for employer, affiliate, client and tenant details, custom material, signatures and learner records. Show the owner the exact release diff, visible commit messages, PR text and destination, and obtain approval for that version before publishing.
