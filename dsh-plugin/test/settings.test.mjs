import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { SettingsStore } from '../src/settings.js'

test('coerces a stale skip permission mode to plan', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-agy-settings-'))
  try {
    const path = join(dir, 'settings.json')
    await writeFile(path, JSON.stringify({ permissionMode: 'skip', autoRotate: true }))
    const store = new SettingsStore(dir, () => {})
    assert.equal(store.path, path)
    const loaded = store.load()
    assert.equal(loaded.permissionMode, 'plan')
    assert.equal(loaded.autoRotate, true)
    const saved = store.save({ permissionMode: 'skip' })
    assert.equal(saved.permissionMode, 'plan')
    assert.equal(JSON.parse(await readFile(path, 'utf8')).permissionMode, 'plan')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
