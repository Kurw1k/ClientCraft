import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  Check,
  Coffee,
  Download,
  ExternalLink,
  FolderOpen,
  Globe,
  HardDrive,
  KeyRound,
  RefreshCw,
  Save
} from 'lucide-react'
import type { ReleaseChannel } from '@shared/types'
import type { Language } from '@shared/i18n'
import { LANGUAGES } from '@shared/i18n'
import { cleanError } from '../../lib/errors'
import { cn, formatMemory } from '../../lib/format'
import { useLauncher } from '../../state/LauncherContext'
import { Button, Field, Modal, ProgressBar, Section, Toggle } from '../ui'

const JAVA_MAJORS = [8, 17, 21, 25]
const MIN_MEMORY = 512
const MAX_MEMORY = 65536

const CHANNELS: Array<{ id: ReleaseChannel; label: string; hint: string }> = [
  { id: 'release', label: 'Релизы', hint: 'Стабильные версии модов.' },
  { id: 'beta', label: 'Беты', hint: 'Публичные тестовые сборки.' },
  { id: 'alpha', label: 'Альфы', hint: 'Ранние сборки, могут быть нестабильны.' }
]

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, Math.round(value)))
}

export function AppSettingsModal({
  open,
  onClose
}: {
  open: boolean
  onClose: () => void
}): JSX.Element {
  const { settings, saveSettings, runtimes, refreshRuntimes, info, paths, notify, t } =
    useLauncher()

  const [language, setLanguage] = useState<Language>('ru')
  const [clientId, setClientId] = useState('')
  const [curseforgeKey, setCurseforgeKey] = useState('')
  const [releaseChannels, setReleaseChannels] = useState<ReleaseChannel[]>(['release'])
  const [defaultMemory, setDefaultMemory] = useState(4096)
  const [defaultJavaPath, setDefaultJavaPath] = useState('')
  const [autoDownloadJava, setAutoDownloadJava] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [javaBusy, setJavaBusy] = useState<number | null>(null)
  const [javaLog, setJavaLog] = useState<string[]>([])
  const [javaPercent, setJavaPercent] = useState<number | undefined>(undefined)

  const memoryLimitMb = Math.max(
    MIN_MEMORY,
    Math.floor((info?.memoryLimitMb ?? MAX_MEMORY) / 512) * 512
  )

  useEffect(() => {
    if (!open || !settings) return
    setLanguage(settings.language)
    setClientId(settings.microsoftClientId ?? '')
    setCurseforgeKey(settings.curseforgeApiKey ?? '')
    setReleaseChannels(
      settings.releaseChannels?.length ? settings.releaseChannels : ['release']
    )
    setDefaultMemory(settings.defaultMemoryMb)
    setDefaultJavaPath(settings.defaultJavaPath ?? '')
    setAutoDownloadJava(settings.autoDownloadJava)
    setError(null)
    setJavaBusy(null)
    setJavaLog([])
    setJavaPercent(undefined)
  }, [open, settings])

  useEffect(() => {
    if (!open) return
    return window.api.events.onProgress((event) => {
      if (event.scope !== 'java' || event.instanceId) return
      setJavaPercent(event.percent)
      setJavaLog((previous) =>
        previous[previous.length - 1] === event.message
          ? previous
          : [...previous.slice(-149), event.message]
      )
    })
  }, [open])

  if (!settings) return <></>

  const toggleChannel = (channel: ReleaseChannel): void => {
    setReleaseChannels((previous) => {
      if (previous.includes(channel)) {
        if (previous.length === 1) return previous
        return previous.filter((entry) => entry !== channel)
      }
      return [...previous, channel]
    })
  }

  const save = async (): Promise<void> => {
    setSaving(true)
    setError(null)
    try {
      await saveSettings({
        language,
        microsoftClientId: clientId.trim(),
        curseforgeApiKey: curseforgeKey.trim(),
        releaseChannels,
        defaultMemoryMb: clamp(defaultMemory, MIN_MEMORY, memoryLimitMb),
        defaultJavaPath: defaultJavaPath,
        autoDownloadJava
      })
      onClose()
    } catch (caught) {
      setError(cleanError(caught))
    } finally {
      setSaving(false)
    }
  }

  const installJava = async (major: number): Promise<void> => {
    setJavaBusy(major)
    setJavaLog([])
    setJavaPercent(0)
    try {
      await window.api.java.install(major)
      await refreshRuntimes()
      notify(t('Java {major} установлена', { major }), 'success')
    } catch (caught) {
      notify(cleanError(caught), 'error')
    } finally {
      setJavaBusy(null)
    }
  }

  const openDataFolder = async (): Promise<void> => {
    if (!paths) return
    try {
      await window.api.app.openPath(paths.root)
    } catch (caught) {
      notify(cleanError(caught), 'error')
    }
  }

  const openExternal = async (url: string): Promise<void> => {
    try {
      await window.api.app.openExternal(url)
    } catch (caught) {
      notify(cleanError(caught), 'error')
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      closeDisabled={saving}
      width="max-w-3xl"
      title={t('Настройки приложения')}
      subtitle={t('Общие параметры ClientCraft: язык, аккаунт Microsoft, Java, память и источники модов.')}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            {t('Отмена')}
          </Button>
          <Button variant="primary" loading={saving} onClick={() => void save()}>
            {!saving ? <Save className="h-4 w-4" /> : null}
            {t('Сохранить')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Section
          title={
            <span className="inline-flex items-center gap-2">
              <Globe className="h-4 w-4 text-accent/80" />
              {t('Интерфейс')}
            </span>
          }
        >
          <div className="grid gap-4 md:grid-cols-2">
            <Field label={t('Язык интерфейса')} hint={t('По умолчанию определяется по локали системы.')}>
              <select
                value={language}
                onChange={(event) => setLanguage(event.target.value as Language)}
                className="input text-xs"
                disabled={saving}
              >
                {LANGUAGES.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </Section>

        <Section
          title={
            <span className="inline-flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-accent/80" />
              {t('Аккаунт Microsoft')}
            </span>
          }
          description={t(
            'Создайте приложение в Azure Portal (Microsoft Entra ID → App registrations), включите «Allow public client flows» и вставьте Application (client) ID сюда. Redirect URI для device-code flow не требуется.'
          )}
        >
          <div className="flex flex-wrap items-end gap-2">
            <Field
              label="Azure Application (client) ID"
              hint={t('Формат: 00000000-0000-0000-0000-000000000000')}
              className="min-w-[260px] flex-1"
            >
              <input
                value={clientId}
                onChange={(event) => setClientId(event.target.value)}
                placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                spellCheck={false}
                className="input font-mono text-xs"
                disabled={saving}
              />
            </Field>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                void openExternal(
                  'https://portal.azure.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade'
                )
              }
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Azure Portal
            </Button>
          </div>
        </Section>

        <Section
          title={t('Моды и загрузки')}
          description={t('Каналы версий влияют на поиск, список версий и проверку обновлений.')}
        >
          <div className="space-y-4">
            <Field
              label="CurseForge API-ключ"
              hint={t('Получите на console.curseforge.com — нужен для поиска и загрузки с CurseForge.')}
            >
              <input
                value={curseforgeKey}
                onChange={(event) => setCurseforgeKey(event.target.value)}
                placeholder="$2a$10$…"
                type="password"
                spellCheck={false}
                className="input font-mono text-xs"
                disabled={saving}
              />
            </Field>

            <div>
              <p className="label mb-2">{t('Каналы обновлений')}</p>
              <div className="grid gap-2 sm:grid-cols-3">
                {CHANNELS.map((channel) => {
                  const checked = releaseChannels.includes(channel.id)
                  return (
                    <button
                      key={channel.id}
                      type="button"
                      disabled={saving}
                      onClick={() => toggleChannel(channel.id)}
                      className={cn(
                        'flex items-start gap-2.5 rounded-xl border p-3 text-left transition',
                        checked
                          ? 'border-accent/35 bg-accent/[0.06]'
                          : 'border-white/[0.06] bg-ink-950/40 hover:border-white/[0.12]'
                      )}
                    >
                      <span
                        className={cn(
                          'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border',
                          checked
                            ? 'border-accent bg-accent text-ink-950'
                            : 'border-white/20 bg-ink-950'
                        )}
                      >
                        {checked ? <Check className="h-3 w-3" /> : null}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold text-slate-200">
                          {t(channel.label)}
                        </span>
                        <span className="mt-0.5 block text-[10px] leading-relaxed text-slate-500">
                          {t(channel.hint)}
                        </span>
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </Section>

        <Section
          title={
            <span className="inline-flex items-center gap-2">
              <HardDrive className="h-4 w-4 text-accent/80" />
              {t('Память по умолчанию')}
            </span>
          }
          description={t('Используется при создании новой сборки. Для каждой сборки можно задать своё значение.')}
        >
          <div className="flex items-baseline justify-between">
            <span className="text-[11px] font-medium text-slate-400">{t('Максимум · -Xmx')}</span>
            <span className="font-mono text-xs text-slate-200">{formatMemory(defaultMemory)}</span>
          </div>
          <input
            type="range"
            min={MIN_MEMORY}
            max={memoryLimitMb}
            step={512}
            value={clamp(defaultMemory, MIN_MEMORY, memoryLimitMb)}
            onChange={(event) => setDefaultMemory(Number(event.target.value))}
            disabled={saving}
            className="mt-2 w-full"
          />
          <p className="mt-2 text-[10px] leading-relaxed text-slate-600">
            {info
              ? t(
                  'Ползунок ограничен {memory}: минимум 1/8 ОЗУ ({total}) всегда остаётся системе.',
                  { memory: formatMemory(memoryLimitMb), total: formatMemory(info.memoryTotalMb) }
                )
              : null}
          </p>
        </Section>

        <Section
          title={
            <span className="inline-flex items-center gap-2">
              <Coffee className="h-4 w-4 text-accent/80" />
              {t('Java')}
            </span>
          }
          description={t('ClientCraft находит установленные JVM и может скачать Eclipse Temurin JDK в папку runtimes/.')}
        >
          <div className="space-y-3">
            <div className="grid gap-3 md:grid-cols-2">
              <Field label={t('Java по умолчанию')}>
                <select
                  value={defaultJavaPath}
                  onChange={(event) => setDefaultJavaPath(event.target.value)}
                  className="input text-xs"
                  disabled={saving}
                >
                  <option value="">{t('Авто · подобрать по версии Minecraft')}</option>
                  {runtimes.map((runtime) => (
                    <option key={runtime.path} value={runtime.path}>
                      Java {runtime.major} · {runtime.vendor} ·{' '}
                      {runtime.source === 'downloaded' ? 'ClientCraft' : t('система')}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="flex items-end">
                <label className="flex items-center gap-2.5 rounded-lg border border-white/[0.06] bg-ink-950/40 px-3 py-2 text-xs text-slate-300">
                  <Toggle
                    checked={autoDownloadJava}
                    onChange={setAutoDownloadJava}
                    disabled={saving}
                    label={t('Скачивать Java автоматически')}
                  />
                  {t('Скачивать Java автоматически, если нужной версии нет')}
                </label>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="xs" onClick={() => void refreshRuntimes()}>
                <RefreshCw className="h-3 w-3" />
                {t('Пересканировать')}
              </Button>
              {JAVA_MAJORS.map((major) => {
                const installed = runtimes.some((runtime) => runtime.major === major)
                return (
                  <Button
                    key={major}
                    variant={installed ? 'ghost' : 'secondary'}
                    size="xs"
                    loading={javaBusy === major}
                    disabled={javaBusy !== null || installed}
                    onClick={() => void installJava(major)}
                    title={
                      installed
                        ? t('Java {major} уже установлена', { major })
                        : t('Скачать Eclipse Temurin JDK {major}', { major })
                    }
                  >
                    {!installed && javaBusy !== major ? <Download className="h-3 w-3" /> : null}
                    {installed ? t('Java {major} ✓', { major }) : `Java ${major}`}
                  </Button>
                )
              })}
            </div>

            {javaBusy !== null ? (
              <div className="rounded-lg border border-white/[0.06] bg-ink-950/60 px-3 py-2">
                <div className="flex items-center justify-between gap-3 text-[11px] text-slate-400">
                  <span className="truncate">
                    {javaLog[javaLog.length - 1] ?? t('Подготовка Java…')}
                  </span>
                  {javaPercent !== undefined ? (
                    <span className="shrink-0 font-mono text-slate-500">{javaPercent}%</span>
                  ) : null}
                </div>
                <ProgressBar value={javaPercent} className="mt-1.5" />
              </div>
            ) : null}

            {runtimes.length > 0 ? (
              <div className="space-y-1">
                {runtimes.map((runtime) => (
                  <div
                    key={runtime.path}
                    className="flex items-center gap-2 rounded-lg border border-white/[0.05] bg-ink-950/40 px-3 py-2 text-[11px]"
                  >
                    <span className="rounded border border-accent/20 bg-accent/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-accent">
                      Java {runtime.major}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-slate-400">{runtime.path}</span>
                    <span className="shrink-0 text-slate-600">
                      {runtime.vendor} · {runtime.source === 'downloaded' ? 'ClientCraft' : t('система')}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-slate-600">
                {t('Java не найдена — ClientCraft скачает нужную версию автоматически при создании сборки.')}
              </p>
            )}
          </div>
        </Section>

        <Section
          title={t('Данные приложения')}
          description={t('Настройки, аккаунты, версии, библиотеки, ресурсы и сборки хранятся в папке данных.')}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate font-mono text-[11px] text-slate-400">{paths?.root}</p>
              {info ? (
                <p className="mt-0.5 text-[10px] text-slate-600">
                  ClientCraft v{info.version} · Electron {info.electron} · Node {info.node}
                </p>
              ) : null}
            </div>
            <Button variant="secondary" size="sm" onClick={() => void openDataFolder()}>
              <FolderOpen className="h-3.5 w-3.5" />
              {t('Открыть папку данных')}
            </Button>
          </div>
        </Section>

        {error ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-red-400/20 bg-red-500/[0.07] px-4 py-3 text-xs text-red-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="min-w-0 flex-1 leading-relaxed">{error}</p>
          </div>
        ) : null}
      </div>
    </Modal>
  )
}
