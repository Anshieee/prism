import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const cli = fileURLToPath(new URL('../scripts/check-translations.mjs', import.meta.url))

function check(source, target, expectedExit, ...flags) {
  const run = spawnSync(process.execPath, [cli, source, target, '--fail-placeholders', '--keys', ...flags], {
    encoding: 'utf8',
    timeout: 10000,
  })
  assert.equal(run.error, undefined)
  assert.equal(run.signal, null)
  assert.equal(run.status, expectedExit, run.stderr || run.stdout)
  assert.equal(run.stderr, '')
  return run.stdout
}

test('report-only preserves a missing Tamil placeholder until it is restored', t => {
  const dir = mkdtempSync(join(tmpdir(), 'prism report-only-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const source = join(dir, 'source.json')
  const target = join(dir, 'target.json')
  const write = (file, greeting) => writeFileSync(file, JSON.stringify({ greeting }), 'utf8')
  write(source, 'Hello {{- பெயர்}}')
  write(target, 'வணக்கம்')

  const normal = check(source, target, 1)
  assert.deepEqual(JSON.parse(normal), {
    sourceStrings: 1,
    findings: 1,
    review: 1,
    blocking: 1,
    reasons: { 'Review placeholder differences': 1 },
    items: [{ key: 'greeting', reason: 'Review placeholder differences' }],
  })
  assert.equal(check(source, target, 0, '--report-only'), normal)

  write(target, 'வணக்கம் {{-பெயர்}}')
  const restored = check(source, target, 0)
  assert.deepEqual(JSON.parse(restored), {
    sourceStrings: 1,
    findings: 0,
    review: 0,
    blocking: 0,
    reasons: {},
    items: [],
  })
  assert.equal(check(source, target, 0, '--report-only'), restored)
})
