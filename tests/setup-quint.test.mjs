import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('../actions/setup-quint/setup.mjs', import.meta.url))
const version = '0.32.0'
function fixture(t) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'quint-test-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const workspace = join(root, 'repo')
  const cache = join(root, 'cache')
  const image = join(cache, 'tools', 'bin')
  const temp = join(root, 'temp')
  for (const dir of [workspace, image, temp]) mkdirSync(dir, { recursive: true })
  const marker = join(root, 'candidate-ran')
  for (const name of ['quint', 'npm', 'node']) {
    writeFileSync(join(workspace, name), `#!/bin/sh\ntouch "${marker}"\nexit 1\n`, { mode: 0o755 })
  }
  const npmLog = join(root, 'npm-ran')
  const tool = (name, body) => writeFileSync(join(image, name), '#!/bin/sh\n' + body, { mode: 0o755 })
  tool('npm', `touch "${npmLog}"\nexit 1\n`)
  tool('node', 'exit 1\n')
  function run(enabled, requestedVersion) {
    const out = join(root, 'output')
    const path = join(root, 'paths')
    writeFileSync(out, '')
    writeFileSync(path, '')
    const env = { PATH: [workspace, image, '/usr/bin', '/bin'].join(':'), RUNNER_TEMP: temp,
      RUNNER_TOOL_CACHE: cache, GITHUB_WORKSPACE: workspace, GITHUB_OUTPUT: out, GITHUB_PATH: path,
      INPUT_VERSION: requestedVersion, INPUT_ENABLED: enabled }
    const child = spawnSync(process.execPath, [script], { cwd: workspace, env, encoding: 'utf8' })
    assert.equal(existsSync(marker), false)
    const outputs = Object.fromEntries(readFileSync(out, 'utf8').trimEnd().split('\n').map(line => line.split('=')))
    return { outputs, path: readFileSync(path, 'utf8').trim(), status: child.status }
  }
  return { run, tool, npmLog, workspace, image }
}

test('opt out skips all tooling and invalid input is rejected without execution', t => {
  const f = fixture(t)
  assert.deepEqual(f.run('false'), { status: 0, path: '', outputs: { available: 'false', version: '', reason: 'opted_out' } })
  for (const [on, pin] of [['ask', ''], ['true', ''], ['true', 'latest'], ['true', '0.32.0\n'], ['true', '1; echo injected']]) {
    const result = f.run(on, pin)
    assert.equal(result.status, 1)
    assert.equal(result.outputs.reason, 'invalid_input')
    assert.equal(result.path, '')
  }
  assert.equal(existsSync(f.npmLog), false)
})

test('the standalone action and direct invocation enable the same exact version by default', t => {
  const metadata = readFileSync(new URL('../actions/setup-quint/action.yml', import.meta.url), 'utf8')
  assert.deepEqual([...metadata.matchAll(/default: '([^']+)'/g)].map(m => m[1]), ['true', version])
  const f = fixture(t)
  f.tool('quint', "echo " + version)
  assert.deepEqual(f.run().outputs, { available: 'true', version, reason: 'reused' })
  assert.equal(existsSync(f.npmLog), false)
})

test('reuse a matching runner-managed CLI and publish only its shim directory', t => {
  const f = fixture(t)
  f.tool('quint', `echo ${version}\n`)
  const result = f.run('true', version)
  assert.deepEqual(result.outputs, { available: 'true', version, reason: 'reused' })
  assert.equal(result.status, 0)
  const cli = spawnSync(join(result.path, 'quint'), ['--version'], { encoding: 'utf8' })
  assert.equal(cli.stdout.trim(), version)
  assert.equal(existsSync(f.npmLog), false)
})

test('mismatched CLI and failed installer permit advisory fallback', t => {
  const f = fixture(t)
  f.tool('quint', 'echo 0.0.1\n')
  const result = f.run('true', version)
  assert.equal(result.status, 0)
  assert.equal(result.path, '')
  assert.deepEqual(result.outputs, { available: 'false', version: '', reason: 'install_failed' })
  assert.equal(existsSync(f.npmLog), true)
})

test('ignore a tool-cache link that resolves into the candidate workspace', t => {
  const f = fixture(t)
  symlinkSync(join(f.workspace, 'quint'), join(f.image, 'quint'))
  assert.equal(f.run('true', version).outputs.reason, 'install_failed')
})

test('the exact requested package is verified after an offline simulated install', t => {
  const f = fixture(t)
  f.tool('npm', `test "$1" = install && test "$2" = --prefix || exit 1
prefix=$3
for arg do last=$arg; done
test "$last" = '@informalsystems/quint@${version}' || exit 1
mkdir -p "$prefix/node_modules/.bin"
printf '#!/bin/sh\\necho ${version}\\n' > "$prefix/node_modules/.bin/quint"
chmod +x "$prefix/node_modules/.bin/quint"
`)
  const result = f.run('true', version)
  assert.deepEqual(result.outputs, { available: 'true', version, reason: 'installed' })
  assert.equal(result.status, 0)
})
