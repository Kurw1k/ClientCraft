import { useEffect, useState } from 'react'
import {
  Boxes,
  FolderOpen,
  Play,
  Puzzle,
  Settings2,
  Skull,
  Square,
  TerminalSquare,
  UserRound
} from 'lucide-react'
import type { Instance } from '@shared/types'
import { modTabVisible } from '@shared/types'
import { useLauncher } from '../state/LauncherContext'
import { cleanError, errorCode } from '../lib/errors'
import { cn } from '../lib/format'
import { Button, LoaderBadge, ProgressBar, StatusBadge, Spinner } from './ui'
import { MetricsPanel } from './MetricsPanel'
import { ConsoleTab } from './tabs/ConsoleTab'
import { InstalledModsTab } from './tabs/InstalledModsTab'
import { ModsTab } from './tabs/ModsTab'
import { SettingsTab } from './tabs/SettingsTab'

type InstanceTab = 'console' | 'mods' | 'installed' | 'settings'

interface InstanceTabEntry {
  id: InstanceTab
  label: string
  icon: JSX.Element
}

export function InstanceView({
  instance,
  active,
  onDeleted,
  onOpenFolder,
  onAccounts
}: {
  instance: Instance
  active: boolean
  onDeleted: (id: string) => void
  onOpenFolder: () => void
  onAccounts: () => void
}): JSX.Element {
  const { statuses, notify, t, activeAccount } = useLauncher()
  const statusInfo = statuses[instance.id]
  const status = statusInfo?.status ?? 'stopped'
  const [tab, setTab] = useState<InstanceTab>('console')
  const [busy, setBusy] = useState(false)
  const [launchProgress, setLaunchProgress] = useState<{ message: string; percent?: number } | null>(
    null
  )

  const withMods = modTabVisible(instance.loader)
  const running = status === 'running' || status === 'starting'
  const stoppable = running || status === 'stopping'

  const tabs: InstanceTabEntry[] = [
    { id: 'console', label: t('Консоль'), icon: <TerminalSquare className="h-4 w-4" /> },
    ...(withMods
      ? [
          {
            id: 'mods' as const,
            label: t('Моды'),
            icon: <Puzzle className="h-4 w-4" />
          },
          {
            id: 'installed' as const,
            label: t('Установленные моды'),
            icon: <Boxes className="h-4 w-4" />
          }
        ]
      : []),
    { id: 'settings', label: t('Настройки'), icon: <Settings2 className="h-4 w-4" /> }
  ]

  // Если загрузчик сменился на Vanilla, скрытая вкладка не должна оставаться активной.
  useEffect(() => {
    if (!withMods && (tab === 'mods' || tab === 'installed')) setTab('console')
  }, [withMods, tab])

  useEffect(() => {
    if (status !== 'starting') setLaunchProgress(null)
  }, [status])

  useEffect(() => {
    return window.api.events.onProgress((event) => {
      if (event.instanceId !== instance.id) return
      if (event.scope !== 'download') return
      setLaunchProgress({ message: event.message, percent: event.percent })
    })
  }, [instance.id])

  const start = async (): Promise<void> => {
    setBusy(true)
    try {
      await window.api.process.start(instance.id)
    } catch (error) {
      if (errorCode(error) === 'NO_ACCOUNT') {
        onAccounts()
      }
      notify(cleanError(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  const stop = async (): Promise<void> => {
    setBusy(true)
    try {
      await window.api.process.stop(instance.id)
    } catch (error) {
      notify(cleanError(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  const kill = async (): Promise<void> => {
    setBusy(true)
    try {
      await window.api.process.kill(instance.id)
    } catch (error) {
      notify(cleanError(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="shrink-0 border-b border-white/[0.06] bg-ink-900/30 px-6 pb-4 pt-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex min-w-0 flex-wrap items-center gap-3">
              <h2 className="truncate text-xl font-bold tracking-tight text-slate-100">
                {instance.name}
              </h2>
              <StatusBadge status={status} />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <LoaderBadge loader={instance.loader} />
              <span className="font-mono text-[11px] text-slate-400">{instance.mcVersion}</span>
              {instance.loaderVersion && instance.loaderVersion !== instance.mcVersion ? (
                <span className="font-mono text-[11px] text-slate-600">
                  {instance.loader} {instance.loaderVersion}
                </span>
              ) : null}
              <span className="text-slate-700">·</span>
              <span className="font-mono text-[11px]">{instance.versionId}</span>
              <button
                type="button"
                onClick={onOpenFolder}
                className="ml-1 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-slate-400 transition hover:bg-white/[0.06] hover:text-slate-200"
              >
                <FolderOpen className="h-3 w-3" />
                {t('Папка сборки')}
              </button>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {!running && status !== 'stopping' ? (
              <Button variant="primary" onClick={() => void start()} loading={busy}>
                {!busy ? <Play className="h-4 w-4" /> : null}
                {t('Играть')}
              </Button>
            ) : null}
            {stoppable ? (
              <Button
                variant="danger"
                onClick={() => void stop()}
                disabled={status === 'stopping' || busy}
              >
                <Square className="h-3.5 w-3.5" />
                {status === 'stopping' ? t('Останавливается…') : t('Остановить')}
              </Button>
            ) : null}
            {stoppable ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void kill()}
                disabled={busy}
                title={t('Аварийно завершить процесс игры (Force Kill)')}
                className="!bg-transparent !text-neutral-500 opacity-50 hover:!bg-red-500/[0.08] hover:!text-red-400 hover:opacity-100"
              >
                <Skull className="h-3.5 w-3.5" />
                {t('Снять процесс')}
              </Button>
            ) : null}
          </div>
        </div>

        {!activeAccount ? (
          <div className="mt-4 flex flex-wrap items-center gap-2.5 rounded-lg border border-amber-400/20 bg-amber-400/[0.07] px-3 py-2 text-xs text-amber-200/90">
            <UserRound className="h-4 w-4 shrink-0" />
            <p className="min-w-0 flex-1 leading-relaxed">
              {t('Аккаунт не выбран. Добавьте Microsoft-аккаунт или офлайн-ник, чтобы запустить игру.')}
            </p>
            <button
              type="button"
              onClick={onAccounts}
              className="shrink-0 rounded-md border border-amber-300/25 px-2 py-1 text-[11px] font-medium text-amber-200 transition hover:bg-amber-300/10"
            >
              {t('Выбрать аккаунт')}
            </button>
          </div>
        ) : null}

        {status === 'starting' ? (
          <div className="mt-4 rounded-lg border border-white/[0.06] bg-ink-950/50 px-3 py-2">
            <div className="flex items-center gap-2 text-[11px] text-slate-400">
              <Spinner className="h-3.5 w-3.5" />
              <span className="min-w-0 flex-1 truncate">
                {launchProgress?.message ?? t('Подготовка к запуску…')}
              </span>
              {launchProgress?.percent !== undefined ? (
                <span className="font-mono text-slate-500">{launchProgress.percent}%</span>
              ) : null}
            </div>
            <ProgressBar value={launchProgress?.percent} className="mt-1.5" />
          </div>
        ) : null}

        {status === 'crashed' && statusInfo?.error ? (
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-400/20 bg-red-500/[0.07] px-3 py-2 text-xs text-red-200/90">
            <p className="min-w-0 flex-1 leading-relaxed">{statusInfo.error}</p>
          </div>
        ) : null}
      </header>

      <div className="shrink-0 px-6 pt-4">
        <MetricsPanel instance={instance} status={status} statusInfo={statusInfo} />
      </div>

      <nav className="mt-4 flex shrink-0 items-center gap-1 overflow-x-auto border-b border-white/[0.06] px-6">
        {tabs.map((entry) => (
          <button
            key={entry.id}
            type="button"
            onClick={() => setTab(entry.id)}
            className={cn(
              'tab-btn relative -mb-px shrink-0 whitespace-nowrap rounded-t-lg rounded-b-none border-b-2',
              tab === entry.id
                ? 'border-accent bg-white/[0.05] text-slate-100'
                : 'border-transparent text-slate-500 hover:text-slate-300'
            )}
          >
            {entry.icon}
            {entry.label}
          </button>
        ))}
      </nav>

      <div className="relative min-h-0 flex-1 px-6 pb-5 pt-3">
        <div className={cn('h-full min-h-0 flex-col', tab === 'console' ? 'flex' : 'hidden')}>
          <ConsoleTab instance={instance} active={active && tab === 'console'} status={status} />
        </div>

        {withMods ? (
          <>
            <div className={cn('h-full overflow-y-auto pr-1', tab === 'mods' ? 'block' : 'hidden')}>
              <ModsTab instance={instance} active={active && tab === 'mods'} />
            </div>

            <div
              className={cn(
                'h-full overflow-y-auto pr-1',
                tab === 'installed' ? 'block' : 'hidden'
              )}
            >
              <InstalledModsTab instance={instance} active={active && tab === 'installed'} />
            </div>
          </>
        ) : null}

        <div className={cn('h-full overflow-y-auto pr-1', tab === 'settings' ? 'block' : 'hidden')}>
          <SettingsTab instance={instance} onDeleted={onDeleted} />
        </div>
      </div>
    </div>
  )
}
