/**
 * Persistent runtime settings for the Antigravity plugin and model provider.
 * Stored in ~/.config/agy-auth/settings.json (or AppData/agy-auth on Windows).
 */
import { mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

export const DEFAULT_SETTINGS = Object.freeze({
  permissionMode: 'plan',
  autoRotate: false,
  relaunchDesktop: false,
  switchTarget: 'all',
  idleTimeoutMinutes: 5,
  timeoutMinutes: 10,
  hiddenModels: [],
  forwardSystemPrompt: false,
  proxyUrl: '',
  liveIntervalSeconds: 60,
})

const PERMISSION_MODES = new Set(['plan', 'accept-edits'])

/**
 * Determine the settings.json file path.
 * @param {string} [customRegistry] - registry path reported by agy-auth path.
 * @returns {string} settings file path.
 */
export function resolveSettingsPath(customRegistry) {
  if (typeof customRegistry === 'string' && customRegistry !== '') {
    return join(customRegistry, 'settings.json')
  }
  const agyHome = process.env.AGY_AUTH_HOME
  if (typeof agyHome === 'string' && agyHome !== '') {
    return join(agyHome, 'settings.json')
  }
  const appData = process.env.APPDATA
  if (typeof appData === 'string' && appData !== '') {
    return join(appData, 'agy-auth', 'settings.json')
  }
  return join(homedir(), '.config', 'agy-auth', 'settings.json')
}

/**
 * Manage loading and atomic saving of settings.json.
 */
export class SettingsStore {
  /**
   * @param {string} [registryDir] - custom registry folder.
   * @param {(message: string) => void} [log] - diagnostic logger.
   */
  constructor(registryDir, log) {
    this.path = resolveSettingsPath(registryDir)
    this.log = log
    this.cached = null
  }

  /**
   * Load settings from disk, applying defaults.
   * @returns {Record<string, unknown>} settings.
   */
  load() {
    try {
      const text = readFileSync(this.path, 'utf8')
      const parsed = JSON.parse(text)
      if (parsed !== null && typeof parsed === 'object') {
        const loaded = { ...DEFAULT_SETTINGS, ...parsed }
        if (!PERMISSION_MODES.has(loaded.permissionMode)) loaded.permissionMode = DEFAULT_SETTINGS.permissionMode
        this.cached = loaded
        return this.cached
      }
    } catch (error) {
      if (error?.code !== 'ENOENT') {
        this.log?.('settings store: could not read ' + this.path + ': ' + (error instanceof Error ? error.message : String(error)))
      }
    }
    this.cached = { ...DEFAULT_SETTINGS }
    return this.cached
  }

  /**
   * Atomically save settings updates.
   * @param {Record<string, unknown>} updates - changed fields.
   * @returns {Record<string, unknown>} merged settings.
   */
  save(updates) {
    const current = this.load()
    const merged = { ...current }
    if (typeof updates.permissionMode === 'string' && PERMISSION_MODES.has(updates.permissionMode)) {
      merged.permissionMode = updates.permissionMode
    }
    if (typeof updates.autoRotate === 'boolean') merged.autoRotate = updates.autoRotate
    if (typeof updates.relaunchDesktop === 'boolean') merged.relaunchDesktop = updates.relaunchDesktop
    if (typeof updates.switchTarget === 'string' && ['all', 'cli', 'desktop'].includes(updates.switchTarget)) {
      merged.switchTarget = updates.switchTarget
    }
    if (typeof updates.idleTimeoutMinutes === 'number' && Number.isFinite(updates.idleTimeoutMinutes)) {
      merged.idleTimeoutMinutes = Math.max(1, Math.min(120, updates.idleTimeoutMinutes))
    }
    if (typeof updates.timeoutMinutes === 'number' && Number.isFinite(updates.timeoutMinutes)) {
      merged.timeoutMinutes = Math.max(1, Math.min(240, updates.timeoutMinutes))
    }
    if (Array.isArray(updates.hiddenModels)) {
      merged.hiddenModels = updates.hiddenModels.filter(item => typeof item === 'string' && item.trim() !== '')
    }
    if (typeof updates.forwardSystemPrompt === 'boolean') merged.forwardSystemPrompt = updates.forwardSystemPrompt
    if (typeof updates.proxyUrl === 'string') merged.proxyUrl = updates.proxyUrl.trim()
    if (typeof updates.liveIntervalSeconds === 'number' && Number.isFinite(updates.liveIntervalSeconds)) {
      merged.liveIntervalSeconds = Math.max(5, Math.min(3600, updates.liveIntervalSeconds))
    }

    const temp = this.path + '.' + String(process.pid) + '.tmp'
    try {
      mkdirSync(dirname(this.path), { recursive: true, mode: 0o700 })
      writeFileSync(temp, JSON.stringify(merged, null, 2), { encoding: 'utf8', mode: 0o600 })
      renameSync(temp, this.path)
      this.cached = merged
      return merged
    } catch (error) {
      try { unlinkSync(temp) } catch { /* best effort */ }
      throw error
    }
  }
}
