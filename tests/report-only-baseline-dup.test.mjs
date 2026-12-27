import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const cli = fileURLToPath(new URL('../scripts/check-translations.mjs', import.meta.url))

test('duplicate key in baseline still exits 2 in report-only mode', t => {
  const dir = mkdtempSync(join(tmpdir(), 'prism-baseline-dup-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const source = join(dir, 'source.json')
  const target = join(dir, 'target.json')
  const baseline = join(dir, 'baseline.json')

  writeFileSync(source, JSON.stringify({ field: 'alpha' }), 'utf8')
  writeFileSync(target, JSON.stringify({ field: 'alpha' }), 'utf8')
  // Preserve literal backslash-u escape so both spellings decode to "field".
  writeFileSync(baseline, '{"field":"alpha","fi\\u0065ld":"beta"}', 'utf8')

  const run = spawnSync(
    process.execPath,
    [cli, source, target, '--baseline', baseline, '--report-only'],
    { encoding: 'utf8', timeout: 10000 }
  )
  assert.equal(run.error, undefined)
  assert.equal(run.signal, null)
  assert.equal(run.status, 2, run.stderr || run.stdout)
  assert.match(run.stderr, /baseline/i)
})
