/** Settings tab for configuring provider runtime options, permissions, and timeouts. */
import { useEffect, useState } from 'react'
import { Button, Input, StateDot, Tag } from '@deepseek-ai/dsh-client-ui-primitives'
import { apiJson, apiPost } from './api.ts'
import { useI18n } from './i18n.tsx'
import type { PluginSettings } from './types.ts'

const DEFAULT_SETTINGS: PluginSettings = {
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
}

export function SettingsTab() {
  const { t } = useI18n()
  const [settings, setSettings] = useState<PluginSettings>(DEFAULT_SETTINGS)
  const [hiddenText, setHiddenText] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saveStatus, setSaveStatus] = useState<'success' | 'error' | null>(null)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let active = true
    void apiJson<{ ok: boolean; settings: Partial<PluginSettings> }>('/settings')
      .then((payload) => {
        if (!active) return
        if (payload.ok && payload.settings) {
          const loaded: PluginSettings = { ...DEFAULT_SETTINGS, ...payload.settings }
          setSettings(loaded)
          setHiddenText(Array.isArray(loaded.hiddenModels) ? loaded.hiddenModels.join(', ') : '')
        }
      })
      .catch((error) => {
        if (!active) return
        setErrorMessage(error instanceof Error ? error.message : t('The Antigravity API is unreachable.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [t])

  const handleSave = async (): Promise<void> => {
    setSaving(true)
    setSaveStatus(null)
    setErrorMessage('')
    try {
      const hiddenArray = hiddenText
        .split(',')
        .map(item => item.trim())
        .filter(item => item !== '')

      const payload = {
        ...settings,
        hiddenModels: hiddenArray,
      }
      const res = await apiPost<{ ok: boolean; settings: PluginSettings }>('/settings', payload)
      if (res.ok && res.settings) {
        setSettings(res.settings)
        setSaveStatus('success')
        setTimeout(() => { setSaveStatus(null) }, 4000)
      }
    } catch (error) {
      setSaveStatus('error')
      setErrorMessage(error instanceof Error ? error.message : t('Failed to save settings.'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <section className="agy-skeleton" aria-busy="true" aria-label="Loading settings">
        <StateDot state="ongoing" />
        <span>{t('Reading accounts and quota…')}</span>
      </section>
    )
  }

  return (
    <div className="agy-settings-form">
      <div className="agy-settings-section">
        <h3>{t('Permission mode')}</h3>
        <p className="agy-hint">{t('Choose how tool executions from agy are handled.')}</p>
        <select
          className="agy-select"
          value={settings.permissionMode}
          onChange={(event) => {
            const val = event.target.value as PluginSettings['permissionMode']
            setSettings(prev => ({ ...prev, permissionMode: val }))
          }}
        >
          <option value="plan">{t('Plan only (read-only)')}</option>
          <option value="accept-edits">{t('Accept edits (file edits only)')}</option>
        </select>
      </div>

      <div className="agy-settings-section">
        <h3>{t('Desktop switch target')}</h3>
        <p className="agy-hint">{t('Target environment to update when switching accounts.')}</p>
        <select
          className="agy-select"
          value={settings.switchTarget}
          onChange={(event) => {
            const val = event.target.value as PluginSettings['switchTarget']
            setSettings(prev => ({ ...prev, switchTarget: val }))
          }}
        >
          <option value="all">{t('All (CLI & Desktop)')}</option>
          <option value="cli">{t('CLI only')}</option>
          <option value="desktop">{t('Desktop only')}</option>
        </select>
      </div>

      <div className="agy-settings-section agy-settings-checks">
        <label className="agy-check-row">
          <input
            type="checkbox"
            className="agy-checkbox"
            checked={settings.relaunchDesktop}
            onChange={(event) => {
              const checked = event.target.checked
              setSettings(prev => ({ ...prev, relaunchDesktop: checked }))
            }}
          />
          <div>
            <span className="agy-check-title">{t('Relaunch Antigravity Desktop')}</span>
            <span className="agy-check-hint">{t('Automatically restart Antigravity Desktop processes after switching accounts.')}</span>
          </div>
        </label>

        <label className="agy-check-row">
          <input
            type="checkbox"
            className="agy-checkbox"
            checked={settings.autoRotate}
            onChange={(event) => {
              const checked = event.target.checked
              setSettings(prev => ({ ...prev, autoRotate: checked }))
            }}
          />
          <div>
            <span className="agy-check-title">{t('Auto-rotate quota')}</span>
            <span className="agy-check-hint">{t('Automatically switch to a healthy account when active account quota is exhausted.')}</span>
          </div>
        </label>

        <label className="agy-check-row">
          <input
            type="checkbox"
            className="agy-checkbox"
            checked={settings.forwardSystemPrompt}
            onChange={(event) => {
              const checked = event.target.checked
              setSettings(prev => ({ ...prev, forwardSystemPrompt: checked }))
            }}
          />
          <div>
            <span className="agy-check-title">{t('Forward system prompt')}</span>
            <span className="agy-check-hint">{t('Forward the DSH system prompt to the Antigravity prompt.')}</span>
          </div>
        </label>
      </div>

      <div className="agy-settings-grid">
        <label className="agy-field">
          <span className="agy-field-label">{t('Idle watchdog timeout (minutes)')}</span>
          <Input
            type="number"
            min={1}
            max={120}
            value={settings.idleTimeoutMinutes}
            onChange={(event) => {
              const num = parseInt(event.currentTarget.value, 10)
              if (!isNaN(num)) setSettings(prev => ({ ...prev, idleTimeoutMinutes: num }))
            }}
          />
        </label>

        <label className="agy-field">
          <span className="agy-field-label">{t('Prompt deadline timeout (minutes)')}</span>
          <Input
            type="number"
            min={1}
            max={240}
            value={settings.timeoutMinutes}
            onChange={(event) => {
              const num = parseInt(event.currentTarget.value, 10)
              if (!isNaN(num)) setSettings(prev => ({ ...prev, timeoutMinutes: num }))
            }}
          />
        </label>

        <label className="agy-field">
          <span className="agy-field-label">{t('Live refresh interval (seconds)')}</span>
          <Input
            type="number"
            min={5}
            max={3600}
            value={settings.liveIntervalSeconds}
            onChange={(event) => {
              const num = parseInt(event.currentTarget.value, 10)
              if (!isNaN(num)) setSettings(prev => ({ ...prev, liveIntervalSeconds: num }))
            }}
          />
          <span className="agy-hint">{t('Seconds between automatic account and quota refreshes (5-3600).')}</span>
        </label>

        <label className="agy-field">
          <span className="agy-field-label">{t('Proxy URL')}</span>
          <Input
            type="text"
            placeholder="http://127.0.0.1:8080"
            value={settings.proxyUrl}
            onChange={(event) => {
              const val = event.currentTarget.value
              setSettings(prev => ({ ...prev, proxyUrl: val }))
            }}
          />
          <span className="agy-hint">{t('HTTP, HTTPS, or SOCKS proxy URL for agy CLI calls.')}</span>
        </label>
      </div>

      <div className="agy-settings-section">
        <label className="agy-field">
          <span className="agy-field-label">{t('Hidden models')}</span>
          <Input
            type="text"
            placeholder="e.g. claude-opus-5-5, gpt-oss-120b"
            value={hiddenText}
            onChange={(event) => { setHiddenText(event.currentTarget.value) }}
          />
          <span className="agy-hint">{t('Comma-separated model IDs to hide from the picker.')}</span>
        </label>
      </div>

      <div className="agy-settings-footer">
        <Button variant="primary" disabled={saving} onClick={() => { void handleSave() }}>
          {saving ? t('Saving…') : t('Save changes')}
        </Button>
        {saveStatus === 'success' && (
          <Tag tone="success">{t('Changes saved successfully.')}</Tag>
        )}
        {saveStatus === 'error' && (
          <Tag tone="danger">{errorMessage || t('Failed to save settings.')}</Tag>
        )}
      </div>
    </div>
  )
}
