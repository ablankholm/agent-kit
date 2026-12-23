import { spawnSync } from 'node:child_process'
import { accessSync, appendFileSync, constants, mkdirSync, mkdtempSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs'
import { delimiter, isAbsolute, join, sep } from 'node:path'

const env = process.env

function finish(available, reason, version = '') {
  appendFileSync(env.GITHUB_OUTPUT, `available=${available}\nversion=${version}\nreason=${reason}\n`)
}

function within(path, root) {
  return path === root || path.startsWith(root + sep)
}

function resolved(path) {
  try {
    return realpathSync(path)
  } catch {
    return undefined
  }
}

function setup(version) {
  if (process.platform === 'win32') return finish(false, 'unsupported_platform')
  const workspace = realpathSync(env.GITHUB_WORKSPACE)
  const temp = realpathSync(env.RUNNER_TEMP)
  if (within(temp, workspace) || /[\r\n]/.test(temp)) return finish(false, 'unsafe_runner_temp')

  const roots = ['/bin', '/usr', '/opt/homebrew']
  const cache = env.RUNNER_TOOL_CACHE && resolved(env.RUNNER_TOOL_CACHE)
  if (cache && !within(cache, workspace)) roots.push(cache)

  // Only image bin directories and explicitly runner-managed tool-cache bins qualify.
  const imageBins = ['/usr/local/bin', '/usr/bin', '/bin', '/opt/homebrew/bin']
  const pathEntries = (env.PATH ?? '').split(delimiter).filter(isAbsolute)
  const dirs = [...new Set([...pathEntries, ...imageBins])].filter(dir => {
    const actual = resolved(dir)
    return actual && roots.some(root => within(actual, root)) && !within(actual, workspace) &&
      (imageBins.includes(dir) || (cache && within(actual, cache) && dir.endsWith('/bin')))
  })
  function* tools(name) {
    for (const dir of dirs) {
      const path = resolved(join(dir, name))
      if (!path || within(path, workspace) || !roots.some(root => within(path, root))) continue
      try {
        accessSync(path, constants.X_OK)
        yield path
      } catch {
        continue
      }
    }
  }

  const root = mkdtempSync(join(temp, 'setup-quint-'))
  const bin = join(root, 'bin')
  mkdirSync(bin)
  // Expose only Quint to later steps. Tool probing and npm run with a clean environment.
  const [node] = tools('node')
  const interpreters = join(root, 'interpreters')
  mkdirSync(interpreters)
  if (node) symlinkSync(node, join(interpreters, 'node'))
  const cleanEnv = { HOME: root, PATH: [interpreters, '/usr/bin', '/bin'].join(delimiter), LANG: 'C' }
  const run = (cmd, args, timeout) => spawnSync(cmd, args, {
    cwd: root, env: cleanEnv, encoding: 'utf8', timeout, maxBuffer: 256 * 1024,
    stdio: ['ignore', 'pipe', 'pipe']
  })
  function matches(path) {
    if (!path) return false
    const result = run(path, ['--version'], 10000)
    return result.status === 0 && result.stdout.trim() === version
  }

  let quint = [...tools('quint')].find(matches)
  let reason = 'reused'
  if (!quint) {
    const [npm] = tools('npm')
    if (!npm || !node) return finish(false, 'missing_node_or_npm')
    const prefix = join(root, 'package')
    const result = run(npm, ['install', '--prefix', prefix, '--ignore-scripts',
      '--no-package-lock', '--no-audit', '--no-fund', '--no-save',
      '--registry=https://registry.npmjs.org', '--userconfig', join(root, 'user.npmrc'),
      '--globalconfig', join(root, 'global.npmrc'), '--fetch-retries=1',
      '--fetch-timeout=20000', `@informalsystems/quint@${version}`], 120000)
    if (result.status !== 0) return finish(false, 'install_failed')
    quint = resolved(join(prefix, 'node_modules', '.bin', 'quint'))
    if (!quint || !within(quint, prefix) || !matches(quint)) return finish(false, 'version_check_failed')
    reason = 'installed'
  }
  // A package CLI uses an env shebang. Pin its interpreter without changing Node for other steps.
  const quote = value => "'" + value.replaceAll("'", "'\"'\"'") + "'"
  const wrapper = `#!/bin/sh\nexport PATH=${quote(interpreters)}:"$PATH"\nexec ${quote(quint)} "$@"\n`
  writeFileSync(join(bin, 'quint'), wrapper, { mode: 0o755 })
  appendFileSync(env.GITHUB_PATH, bin + '\n')
  finish(true, reason, version)
}

const enabled = env.INPUT_ENABLED ?? 'true'
const version = env.INPUT_VERSION ?? '0.32.0'
const exactVersion = /^(0|[1-9][0-9]{0,6})\.(0|[1-9][0-9]{0,6})\.(0|[1-9][0-9]{0,6})$/
if (!['true', 'false'].includes(enabled) ||
    ((version || enabled === 'true') && (version !== version.trim() || !exactVersion.test(version)))) {
  finish(false, 'invalid_input')
  process.exitCode = 1
} else if (enabled === 'false') {
  finish(false, 'opted_out')
} else {
  try {
    setup(version)
  } catch {
    finish(false, 'setup_failed')
  }
}
