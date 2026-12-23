# agent-kit

A collection of plugins, tools and examples for working with ChatGPT, Codex and Claude Code.

## Get started in ChatGPT

Open [ChatGPT desktop](https://chatgpt.com/download/), choose your usual workspace and paste this message into a new chat.

```text
Help me choose a plugin from this guide and set it up one step at a time.
Check what my workspace allows first. If I need approval, help me draft a request.
https://github.com/ablankholm/agent-kit/blob/main/README.md
```

Looking for [Training Companion](plugins/training-companion/README.md)? Its guide takes you straight to workplace training setup.

On a work account, your workspace admin may need to approve or add the **ablankholm agent kit** marketplace and enable the plugin for your role. If it’s missing or disabled, check the workspace and use your company’s software portal or IT request process. [How workspace access works](https://help.openai.com/en/articles/11509118-admin-controls-security-and-compliance-for-plugins-and-apps)

## Available plugins

| Name | Plugin | Hosts | Purpose |
|---|---|---|---|
| [UI/UX Design Council](plugins/ui-ux-design-council/README.md) | `ui-ux-design-council` | Codex, Claude Code | Compare competing interface designs, review usability, and implement the chosen direction. |
| [Kubectl Guard](plugins/kubectl-guard/README.md) | `kubectl-guard` | Claude Code | Require explicit mutation targets, confirm risky kubectl commands, and check installation health. |
| [Training Companion](plugins/training-companion/README.md) | `training-companion` | [ChatGPT for macOS](https://chatgpt.com/download/) (Codex), Codex CLI | Find assigned training, navigate repeat courses and keep a private completion report. |
| [Change Risk Review](plugins/change-risk-review/README.md) | `change-risk-review` | Codex, Claude Code | Trace how a change could affect users and reconcile conflicting specs, tests and rollout instructions. |

## Configs

| Template | Purpose |
|---|---|
| [AGENTS.md](configs/agents/AGENTS.example.md) | Personal preferences for communication, delegation, tools and verification. |
| [OpenSpec config](configs/openspec/config.example.yaml) | Planning rules and guidance for implementation and archiving. |

Review and merge these examples into your own setup. Follow the [configuration guide](configs/README.md) for scope, compatibility and adoption. Installing a plugin does not install these templates.

## Other installation options

<details>
<summary>Command-line setup for Codex and Claude Code</summary>

Use this route only if your organization permits it and you already use the command line. These commands use Git to add the marketplace. If your workspace provides the plugin, use its directory instead. Each agent lists only supported plugins. After adding the marketplace, follow the plugin’s README.

For Training Companion, run the Codex marketplace command below, then `codex plugin add training-companion@ablankholm`. For an existing marketplace, refresh with `codex plugin marketplace upgrade ablankholm` if needed.

### Codex

```sh
codex plugin marketplace add ablankholm/agent-kit
```

### Claude Code

```sh
claude plugin marketplace add ablankholm/agent-kit
```

Inside Claude Code, the equivalent command is:

```text
/plugin marketplace add ablankholm/agent-kit
```

These commands were checked with Codex 0.166.0 and Claude Code 2.1.236. If your CLI has no `plugin` command, update it or consult the plugin's README for alternatives.

</details>

## License

MIT. See [LICENSE](LICENSE). Referenced third-party skills retain their own licenses and are not redistributed by this repository.
