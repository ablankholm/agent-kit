# Training Companion

Find outstanding workplace training, navigate repeat courses in your signed-in browser, and keep a private record of completions and acknowledgments. The learner chooses the sources to search, the pace and when to sign.

## Install

Add this repository as a marketplace and install the plugin:

```sh
codex plugin marketplace add ablankholm/agent-kit
codex plugin add training-companion@ablankholm
```

If you already added the marketplace, refresh it with `codex plugin marketplace upgrade ablankholm`. In the ChatGPT desktop app, restart the app if necessary, open the Plugins Directory, choose **ablankholm agent kit**, and select **Training Companion**. Start a new chat and ask “Which mandatory courses do I still need to complete?”

For connector-only discovery, use your authorized learning system, email or work chat. To navigate an existing course tab, follow the [browser setup in the skill](skills/training-companion/SKILL.md#connect-a-course-tab). The tested setup used Chrome on macOS with EasyLlama and KnowBe4. The package contains instructions and provider references. Personal records stay in the learner’s workspace.

Use at your own risk. Provided without warranties. Review submitted answers and explicitly authorize each acknowledgment.
