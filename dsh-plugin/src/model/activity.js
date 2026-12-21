/** Bounded, credential-free agy tool activity and turn usage for the chat cards. */
import { mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const VERSION = 1
const MAX_ACTIVITIES = 2_000
const MAX_PER_SESSION = 100

/**
 * Persistent record of agy tool steps and turn token usage, keyed by DSH session.
 */
export class ActivityStore {
  /**
   * @param {string} stateFile - model session-binding file; activity.json lives beside it.
   * @param {(message: string) => void} [log] - diagnostic sink.
   */
  constructor(stateFile, log) {
    this.file = join(dirname(stateFile), 'activity.json')
    this.log = log
    this.loaded = false
    this.activities = {}
    this.usages = {}
    this.runs = {}
  }

  /** Load the store once. */
  load() {
    if (this.loaded) return
    this.loaded = true
    try {
      const parsed = JSON.parse(readFileSync(this.file, 'utf8'))
      if (parsed !== null && typeof parsed === 'object') {
        if (parsed.activities !== null && typeof parsed.activities === 'object') {
          this.activities = parsed.activities
        }
        if (parsed.usages !== null && typeof parsed.usages === 'object') {
          this.usages = parsed.usages
        }
        if (parsed.runs !== null && typeof parsed.runs === 'object') {
          this.runs = parsed.runs
          for (const list of Object.values(this.runs)) {
            if (!Array.isArray(list)) continue
            for (const item of list) {
              if (item && item.status === 'running') {
                item.status = 'aborted'
                item.endedAt = item.endedAt ?? item.startedAt ?? Date.now()
              }
            }
          }
        }
      }
    } catch (error) {
      if (error?.code !== 'ENOENT') this.log?.('activity store: could not read ' + this.file)
    }
  }

  /**
   * Record or update one agy tool step.
   * @param {string} sessionId - DSH session id.
   * @param {{ stepIndex?: string, tool: Record<string, unknown>, time?: number }} entry - tool activity.
   */
  record(sessionId, entry) {
    if (sessionId === '' || entry.tool === undefined || typeof entry.tool.name !== 'string') return
    this.load()
    const list = Array.isArray(this.activities[sessionId]) ? this.activities[sessionId] : []
    const stepIndex = entry.stepIndex ?? ''
    const existing = stepIndex === '' ? undefined : list.find(item => item.stepIndex === stepIndex)
    let tool = entry.tool
    try {
      if (JSON.stringify(tool).length > 32_000) {
        tool = {
          name: tool.name,
          ...(typeof tool.error === 'string' ? { error: tool.error.slice(0, 4_000) } : {}),
          ...(typeof tool.output === 'string' ? { output: tool.output.slice(0, 4_000) + '\n…truncated' } : { output: '…truncated' }),
        }
      }
    } catch {
      tool = { name: String(tool.name), output: '…unserializable tool activity' }
    }
    const record = {
      time: entry.time ?? Date.now(),
      stepIndex,
      tool,
    }
    if (existing !== undefined) {
      existing.tool = tool
      existing.time = record.time
    } else {
      list.push(record)
    }
    this.activities[sessionId] = list.slice(-MAX_PER_SESSION)
    this.prune()
    this.save()
  }

  /**
   * Record token usage of one completed turn.
   * @param {string} sessionId - DSH session id.
   * @param {{ time?: number, model?: string, provider?: string, usage: Record<string, number> }} entry - turn usage.
   */
  recordUsage(sessionId, entry) {
    if (sessionId === '' || entry === null || typeof entry !== 'object') return
    this.load()
    const list = Array.isArray(this.usages[sessionId]) ? this.usages[sessionId] : []
    const record = {
      time: entry.time ?? Date.now(),
      model: typeof entry.model === 'string' ? entry.model : '',
      provider: typeof entry.provider === 'string' ? entry.provider : 'antigravity',
      usage: entry.usage ?? {},
    }
    list.push(record)
    this.usages[sessionId] = list.slice(-MAX_PER_SESSION)
    this.save()
  }

  /**
   * Get token usage for one completed turn.
   * @param {string} sessionId - DSH session id.
   * @param {number} since - inclusive start time.
   * @param {number} until - inclusive end time.
   * @returns {{ time: number, model: string, provider: string, usage: Record<string, number> } | null} turn usage.
   */
  getUsage(sessionId, since, until) {
    this.load()
    const list = Array.isArray(this.usages[sessionId]) ? this.usages[sessionId] : []
    const matching = list.filter(item => item.time >= since && item.time <= until)
    if (matching.length > 0) return matching[matching.length - 1]
    const close = list.filter(item => Math.abs(item.time - until) < 30_000 || (item.time >= since - 5_000 && item.time <= until + 5_000))
    if (close.length > 0) return close[close.length - 1]
    return null
  }

  /**
   * Record the start of one Model Run (agy CLI child process).
   * @param {string} sessionId - DSH session id.
   * @param {{ runId: string, pid?: number | null, model?: string, startedAt?: number, conversationId?: string | null }} entry - run metadata.
   */
  startRun(sessionId, entry) {
    if (sessionId === '' || entry === null || typeof entry !== 'object' || typeof entry.runId !== 'string' || entry.runId === '') return
    this.load()
    const now = entry.startedAt ?? Date.now()
    const list = Array.isArray(this.runs[sessionId]) ? this.runs[sessionId] : []
    for (const prev of list) {
      if (prev && prev.status === 'running') {
        prev.status = 'done'
        prev.endedAt = prev.endedAt ?? now
      }
    }
    const record = {
      runId: entry.runId,
      sessionId,
      pid: typeof entry.pid === 'number' && Number.isFinite(entry.pid) ? entry.pid : null,
      model: typeof entry.model === 'string' ? entry.model : '',
      startedAt: now,
      endedAt: null,
      status: 'running',
      exitCode: null,
      conversationId: typeof entry.conversationId === 'string' && entry.conversationId !== '' ? entry.conversationId : null,
    }
    list.push(record)
    this.runs[sessionId] = list.slice(-MAX_PER_SESSION)
    this.save()
  }

  /**
   * Update an existing Model Run with live or terminal metadata.
   * @param {string} sessionId - DSH session id.
   * @param {string} runId - run identifier.
   * @param {{ pid?: number | null, model?: string, endedAt?: number | null, status?: 'running' | 'done' | 'failed' | 'aborted', exitCode?: number | null, conversationId?: string | null }} patch - updated fields.
   */
  updateRun(sessionId, runId, patch) {
    if (sessionId === '' || typeof runId !== 'string' || runId === '' || patch === null || typeof patch !== 'object') return
    this.load()
    const list = Array.isArray(this.runs[sessionId]) ? this.runs[sessionId] : []
    const found = list.find(item => item.runId === runId)
    if (found === undefined) return
    if (typeof patch.pid === 'number' && Number.isFinite(patch.pid)) found.pid = patch.pid
    if (typeof patch.model === 'string' && patch.model !== '') found.model = patch.model
    if (typeof patch.conversationId === 'string' && patch.conversationId !== '') found.conversationId = patch.conversationId
    if (typeof patch.status === 'string') found.status = patch.status
    if (typeof patch.endedAt === 'number' && Number.isFinite(patch.endedAt)) found.endedAt = patch.endedAt
    if (patch.exitCode === null || (typeof patch.exitCode === 'number' && Number.isFinite(patch.exitCode))) found.exitCode = patch.exitCode
    this.save()
  }

  /**
   * Get the Model Run overlapping a turn time range.
   * @param {string} sessionId - DSH session id.
   * @param {number} since - inclusive start time.
   * @param {number} until - inclusive end time.
   * @returns {Record<string, unknown> | null} latest matching Model Run.
   */
  getRun(sessionId, since, until) {
    this.load()
    const list = Array.isArray(this.runs[sessionId]) ? this.runs[sessionId] : []
    if (list.length === 0) return null
    const now = Date.now()
    const matching = list.filter((item) => {
      const start = Number(item.startedAt ?? 0)
      const end = typeof item.endedAt === 'number' ? item.endedAt : now
      return start <= until + 5_000 && end >= since - 5_000
    })
    if (matching.length > 0) return matching[matching.length - 1]
    return null
  }

  /** Keep the store bounded across sessions. */
  prune() {
    const entries = Object.entries(this.activities)
    const total = entries.reduce((sum, [, list]) => sum + (Array.isArray(list) ? list.length : 0), 0)
    if (total <= MAX_ACTIVITIES) return
    entries.sort((left, right) => {
      const leftTime = Array.isArray(left[1]) && left[1].length > 0 ? Number(left[1][left[1].length - 1].time ?? 0) : 0
      const rightTime = Array.isArray(right[1]) && right[1].length > 0 ? Number(right[1][right[1].length - 1].time ?? 0) : 0
      return leftTime - rightTime
    })
    let remaining = total
    for (const [session, list] of entries) {
      if (remaining <= MAX_ACTIVITIES) break
      const count = Array.isArray(list) ? list.length : 0
      if (count > 0) {
        delete this.activities[session]
        delete this.usages[session]
        delete this.runs[session]
        remaining -= count
      }
    }
  }

  /**
   * Read activities overlapping a turn time range.
   * @param {string} sessionId - DSH session id.
   * @param {number} since - inclusive start time.
   * @param {number} until - inclusive end time.
   * @returns {{ time: number, stepIndex: string, tool: Record<string, unknown> }[]} activities.
   */
  list(sessionId, since, until) {
    this.load()
    const list = Array.isArray(this.activities[sessionId]) ? this.activities[sessionId] : []
    return list.filter(item => item.time >= since && item.time <= until).slice(-MAX_PER_SESSION)
  }

  /** Atomically persist the store. */
  save() {
    const temp = this.file + '.' + String(process.pid) + '.tmp'
    try {
      mkdirSync(dirname(this.file), { recursive: true, mode: 0o700 })
      writeFileSync(temp, JSON.stringify({ version: VERSION, activities: this.activities, usages: this.usages, runs: this.runs }), { encoding: 'utf8', mode: 0o600 })
      renameSync(temp, this.file)
    } catch {
      try { unlinkSync(temp) } catch { /* best effort */ }
    }
  }
}
