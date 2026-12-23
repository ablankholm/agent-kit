# Skill releases

Every shipped skill update must bump the owning plugin's version in the same change.
This includes instructions, references, scripts and bundled binaries. Changes confined
to repository tests or documentation outside the plugin need no bump.

Use [Semantic Versioning](https://semver.org/) (`MAJOR.MINOR.PATCH`). For each
affected plugin, choose the highest applicable bump since its last release and
reset lower components to zero.

- **Major** for breaking changes to existing workflows or interfaces.
- **Minor** for backward-compatible features or deprecations.
- **Patch** for compatible fixes or wording changes.

Keep the plugin name and marketplace ID stable. Set the same `version` in every
existing manifest under `plugins/<name>/` (`plugin.json`, `.codex-plugin/plugin.json`
and `.claude-plugin/plugin.json`). Leave the `$schema` URL and catalog entries alone
when bumping a version.

Run `npm run validate`. In an isolated install, record the installed version before
refreshing the marketplace. Verify the host picks up the new version under the
same plugin ID. Codex can apply the update during discovery.
