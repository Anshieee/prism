import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const cli = fileURLToPath(new URL('../scripts/check-translations.mjs', import.meta.url))

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'prism baseline paths-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return [
    ['source.json', { cart: { pay: 'Pay' }, 'cart › pay': 'Review' }],
    ['old.json', { cart: { pay: 'Payer' } }],
    ['new.json', { cart: {}, 'cart › pay': 'Vérifier' }],
  ].map(([name, content]) => {
    const file = join(dir, name)
    writeFileSync(file, JSON.stringify(content), 'utf8')
    return file
  })
}

function compare(source, target, old, expectedExit) {
  const run = spawnSync(process.execPath, [cli, source, target, '--baseline', source, old, '--keys'], {
    encoding: 'utf8',
    timeout: 10000,
  })
  assert.equal(run.error, undefined)
  assert.equal(run.signal, null)
  assert.equal(run.status, expectedExit, run.stderr || run.stdout)
  assert.equal(run.stderr, '')
  return JSON.parse(run.stdout)
}

test('fixing a literal separator key cannot hide a new nested missing key', t => {
  const [source, old, current] = fixture(t)
  const report = compare(source, current, old, 1)
  assert.equal(report.blocking, 1)
  assert.equal(report.baselineBlocking, 1)
  assert.equal(report.newBlocking, 1)
  assert.equal(report.resolvedBlocking, 1)
  const nested = { key: 'cart › pay', reason: 'Missing key' }
  assert.deepEqual(report.items, [nested])
  assert.deepEqual(report.newItems, [nested])
})

test('an unchanged literal separator blocker does not become a new blocker', t => {
  const [source, old] = fixture(t)
  const report = compare(source, old, old, 0)
  assert.equal(report.blocking, 1)
  assert.equal(report.baselineBlocking, 1)
  assert.equal(report.newBlocking, 0)
  assert.equal(report.resolvedBlocking, 0)
  assert.deepEqual(report.items, [{ key: '"cart › pay"', reason: 'Missing key' }])
  assert.deepEqual(report.newItems, [])
})
