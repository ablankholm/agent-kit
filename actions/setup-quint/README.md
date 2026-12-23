# Set up Quint

See [Quint setup time and reuse options](../change-risk-review/README.md#quint-setup-time-and-reuse-options) for measured fresh install times and ways to reuse the CLI across runs.

Use this action in the same job as the review, before any candidate-controlled step. Pinning the action accepts its default CLI version. The trusted workflow owner can select a different exact version. Pin the action itself to a reviewed full commit SHA when calling it from another repository. For local action syntax, check out the trusted revision first.

```yaml
- uses: ./actions/setup-quint
  id: quint
  with:
    enabled: 'true'
    version: '0.32.0'
```

By default this action prepares Quint `0.32.0`. Set `enabled: 'false'` to opt out. This returns `available=false`, an empty version and `reason=opted_out` without inspecting or installing tools. Map headless `ask` to `false` in the trusted caller. Override the pin only with an exact stable three-part version. Invalid inputs fail the step with `reason=invalid_input` before any external command runs.

Use an isolated Linux or macOS runner with GitHub Actions Node 24 action support. Supply a trusted Node/npm toolchain supporting the selected Quint release, or preinstall the matching CLI in an image bin directory or runner-managed tool-cache bin directory. CLI 0.32.0 requires Node 18 or later. The action checks image and tool-cache paths, excludes checkout paths, and reuses a match. Otherwise it installs the exact official npm package into a unique runner temp directory using the public npm registry and disables lifecycle scripts. Package resolution requires network access. npm resolves transitive dependencies at install time. A pre-provisioned reviewed image lets the caller pin the full dependency tree. [Quint installation](https://quint.sh/docs/getting-started)

Read `steps.quint.outputs.available` as a string. On success the action reports the verified `version`, `reason=reused` or `reason=installed`, and exposes only a Quint launcher via `GITHUB_PATH` for subsequent steps in the job. Unavailable tooling returns `false`, an empty version and a reason such as `install_failed`. Continue the baseline review. Keep the job, runner environment, tool-cache and later PATH settings under trusted control. Run candidate code only in a separate isolated harness.

The runner records whether it actually used the CLI, the command, bounds and result. Typechecking, simulation and verification answer different questions. For bounded simulation with this version, select `--backend=typescript` to use the bundled simulator. For `verify`, provision and approve the selected verifier backend and its Java runtime separately. A failed property or evaluation belongs in the model results. Include the transition-to-source mapping and any isolated implementation replay. [Quint CLI reference](https://quint.sh/docs/quint)
