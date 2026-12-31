import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Download, History, Package, RefreshCw } from 'lucide-react'
import type {
  InstalledMod,
  Instance,
  ModInstallPlan,
  ModSource,
  ModVersionInfo,
  ModVersionsInput
} from '@shared/types'
import { cleanError } from '../../lib/errors'
import { formatBytes, formatDate } from '../../lib/format'
import { useLauncher } from '../../state/LauncherContext'
import { Button, Modal, ProgressBar, Spinner } from '../ui'
import { DependenciesModal } from './DependenciesModal'

export function ModVersionsModal({
  instance,
  project,
  installed,
  onClose,
  onInstalled
}: {
  instance: Instance
  project: { id: string; source: ModSource; name: string }
  installed: InstalledMod[]
  onClose: () => void
  onInstalled: () => Promise<void> | void
}): JSX.Element {
  const { settings, notify, t } = useLauncher()
  const [versions, setVersions] = useState<ModVersionInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [installing, setInstalling] = useState<string | null>(null)
  const [progress, setProgress] = useState<{ message: string; percent?: number } | null>(null)
  const [pendingPlan, setPendingPlan] = useState<{
    version: ModVersionInfo
    plan: ModInstallPlan
  } | null>(null)

  const load = useCallback(async (): Promise<void> => {
    setLoading(true)
    setError(null)
    try {
      const input: ModVersionsInput = {
        source: project.source,
        projectId: project.id,
        gameVersion: instance.mcVersion,
        loader: instance.loader,
        releaseChannels: settings?.releaseChannels ?? ['release']
      }
      setVersions(await window.api.mods.versions(input))
    } catch (caught) {
      setVersions([])
      setError(cleanError(caught))
    } finally {
      setLoading(false)
    }
  }, [instance.loader, instance.mcVersion, project.id, project.source, settings?.releaseChannels])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    return window.api.events.onProgress((event) => {
      if (event.scope !== 'mod' || event.instanceId !== instance.id) return
      setProgress({ message: event.message, percent: event.percent })
    })
  }, [instance.id])

  const doInstall = async (version: ModVersionInfo, withDependencies: boolean): Promise<void> => {
    setInstalling(version.id)
    setProgress({ message: t('Подготовка «{name}»…', { name: project.name }) })
    try {
      const entry = await window.api.mods.install({
        instanceId: instance.id,
        source: project.source,
        projectId: project.id,
        name: project.name,
        gameVersion: instance.mcVersion,
        loader: instance.loader,
        versionId: version.id,
        withDependencies
      })
      notify(
        t('«{name}» установлен: {file}', { name: project.name, file: entry.filename }),
        'success'
      )
      await onInstalled()
      onClose()
    } catch (caught) {
      notify(cleanError(caught), 'error')
    } finally {
      setInstalling(null)
      setProgress(null)
    }
  }

  const install = async (version: ModVersionInfo): Promise<void> => {
    setInstalling(version.id)
    setProgress({ message: t('Проверка зависимостей…') })
    try {
      const plan = await window.api.mods.plan({
        instanceId: instance.id,
        source: project.source,
        projectId: project.id,
        name: project.name,
        gameVersion: instance.mcVersion,
        loader: instance.loader,
        versionId: version.id
      })
      if (plan.dependencies.length > 0) {
        setInstalling(null)
        setProgress(null)
        setPendingPlan({ version, plan })
        return
      }
      await doInstall(version, false)
    } catch (caught) {
      notify(cleanError(caught), 'error')
      setInstalling(null)
      setProgress(null)
    }
  }

  const installedVersion = installed.find((entry) => entry.source === project.source)

  return (
    <>
    <Modal
      open
      onClose={onClose}
      closeDisabled={installing !== null}
      width="max-w-3xl"
      title={
        <span className="inline-flex items-center gap-2">
          <History className="h-4 w-4 text-accent" />
          {t('Версии «{name}»', { name: project.name })}
        </span>
      }
      subtitle={t('Показаны только версии, совместимые с Minecraft {version} и {loader}.', {
        version: instance.mcVersion,
        loader: instance.loader
      })}
      footer={
        <Button variant="ghost" onClick={onClose} disabled={installing !== null}>
          {t('Закрыть')}
        </Button>
      }
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] text-slate-500">
            {installedVersion?.version
              ? t('Сейчас установлено: {version}', { version: installedVersion.version })
              : t('Мод ещё не установлен')}
          </p>
          <Button variant="secondary" size="xs" onClick={() => void load()} loading={loading}>
            {!loading ? <RefreshCw className="h-3 w-3" /> : null}
            {t('Обновить')}
          </Button>
        </div>

        {progress ? (
          <div className="rounded-lg border border-white/[0.06] bg-ink-950/60 px-3 py-2">
            <div className="flex items-center justify-between gap-3 text-[11px] text-slate-400">
              <span className="truncate">{progress.message}</span>
              {progress.percent !== undefined ? (
                <span className="shrink-0 font-mono text-slate-500">{progress.percent}%</span>
              ) : null}
            </div>
            <ProgressBar value={progress.percent} className="mt-1.5" />
          </div>
        ) : null}

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-500">
            <Spinner />
            {t('Загрузка версий…')}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-6 text-center text-xs text-amber-200/90">
            <AlertTriangle className="h-4 w-4" />
            <p>{error}</p>
            <Button variant="secondary" size="xs" onClick={() => void load()}>
              {t('Повторить')}
            </Button>
          </div>
        ) : versions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/[0.08] px-6 py-10 text-center text-xs text-slate-500">
            {t('Нет совместимых версий для этой сборки.')}
          </div>
        ) : (
          <div className="space-y-1.5">
            {versions.map((version) => {
              const isCurrent =
                installedVersion?.versionId === version.id ||
                (Boolean(installedVersion?.version) && installedVersion?.version === version.name)
              return (
                <div
                  key={version.id}
                  className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-ink-950/40 px-3 py-2.5"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/[0.04] text-slate-500">
                    <Package className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-xs font-semibold text-slate-100">{version.name}</p>
                      {isCurrent ? (
                        <span className="rounded border border-emerald-400/25 bg-emerald-400/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-emerald-300">
                          {t('Установлена')}
                        </span>
                      ) : null}
                    </div>
                    <p className="truncate font-mono text-[10px] text-slate-500">
                      {version.fileName}
                      {version.fileSize ? ` · ${formatBytes(version.fileSize)}` : ''}
                      {version.publishedAt
                        ? ` · ${formatDate(Date.parse(version.publishedAt))}`
                        : ''}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {version.gameVersions.slice(0, 4).map((gv) => (
                        <span key={gv} className="chip text-[9px]">
                          {gv}
                        </span>
                      ))}
                      {version.loaders.slice(0, 3).map((loader) => (
                        <span key={loader} className="chip text-[9px]">
                          {loader}
                        </span>
                      ))}
                    </div>
                  </div>
                  <Button
                    variant="primary"
                    size="xs"
                    loading={installing === version.id}
                    disabled={installing !== null || !version.downloadable}
                    title={
                      version.downloadable
                        ? undefined
                        : t('Автор запретил стороннее скачивание')
                    }
                    onClick={() => void install(version)}
                  >
                    {installing !== version.id ? <Download className="h-3 w-3" /> : null}
                    {isCurrent ? t('Переустановить') : t('Установить')}
                  </Button>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </Modal>

    {pendingPlan ? (
      <DependenciesModal
        open
        action="install"
        targetName={project.name}
        dependencies={pendingPlan.plan.dependencies}
        onClose={() => setPendingPlan(null)}
        onDecline={() => {
          const pending = pendingPlan
          setPendingPlan(null)
          void doInstall(pending.version, false)
        }}
        onAccept={() => {
          const pending = pendingPlan
          setPendingPlan(null)
          void doInstall(pending.version, true)
        }}
      />
    ) : null}
    </>
  )
}
