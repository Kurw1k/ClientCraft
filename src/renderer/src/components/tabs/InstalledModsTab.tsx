import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowUpCircle,
  CheckCircle2,
  FolderOpen,
  History,
  Package,
  RefreshCw,
  Trash2
} from 'lucide-react'
import type {
  InstalledMod,
  Instance,
  ModSource,
  ModUpdateStatus
} from '@shared/types'
import { cleanError } from '../../lib/errors'
import { formatBytes, formatDate } from '../../lib/format'
import { useLauncher } from '../../state/LauncherContext'
import { Button, Spinner, Toggle } from '../ui'
import { ModVersionsModal } from '../modals/ModVersionsModal'

export function InstalledModsTab({
  instance,
  active
}: {
  instance: Instance
  active: boolean
}): JSX.Element {
  const { notify, t } = useLauncher()
  const [mods, setMods] = useState<InstalledMod[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [updates, setUpdates] = useState<Record<string, ModUpdateStatus>>({})
  const [checking, setChecking] = useState(false)
  const [updating, setUpdating] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [versionsFor, setVersionsFor] = useState<InstalledMod | null>(null)

  const load = useCallback(async (): Promise<void> => {
    setLoading(true)
    setError(null)
    try {
      setMods(await window.api.instances.installedMods(instance.id))
    } catch (caught) {
      setError(cleanError(caught))
    } finally {
      setLoading(false)
    }
  }, [instance.id])

  useEffect(() => {
    if (active) void load()
  }, [active, load])

  const checkUpdates = useCallback(async (): Promise<ModUpdateStatus[]> => {
    setChecking(true)
    try {
      const statuses = await window.api.mods.checkUpdates(instance.id)
      const map: Record<string, ModUpdateStatus> = {}
      for (const status of statuses) map[status.filename] = status
      setUpdates(map)
      return statuses
    } catch (caught) {
      notify(cleanError(caught), 'error')
      return []
    } finally {
      setChecking(false)
    }
  }, [instance.id, notify])

  const outdated = useMemo(
    () => mods.filter((mod) => updates[mod.filename]?.updateAvailable),
    [mods, updates]
  )

  const updateOne = async (mod: InstalledMod): Promise<void> => {
    setUpdating(mod.filename)
    try {
      const entry = await window.api.mods.update(instance.id, mod.filename)
      notify(t('Мод обновлён: {file}', { file: entry.filename }), 'success')
      await load()
      setUpdates((previous) => {
        const next = { ...previous }
        delete next[mod.filename]
        return next
      })
    } catch (caught) {
      notify(cleanError(caught), 'error')
    } finally {
      setUpdating(null)
    }
  }

  const updateAll = async (): Promise<void> => {
    for (const mod of outdated) {
      await updateOne(mod)
    }
  }

  const toggle = async (mod: InstalledMod): Promise<void> => {
    setBusy(mod.filename)
    try {
      setMods(await window.api.instances.setModEnabled(instance.id, mod.filename, !mod.enabled))
    } catch (caught) {
      notify(cleanError(caught), 'error')
    } finally {
      setBusy(null)
    }
  }

  const remove = async (mod: InstalledMod): Promise<void> => {
    const label = mod.name ?? mod.filename
    const confirmed = window.confirm(t('Удалить «{name}» из папки модов?', { name: label }))
    if (!confirmed) return
    setBusy(mod.filename)
    try {
      setMods(await window.api.instances.deleteMod(instance.id, mod.filename))
      notify(t('«{name}» удалён', { name: label }), 'success')
    } catch (caught) {
      notify(cleanError(caught), 'error')
    } finally {
      setBusy(null)
    }
  }

  const openFolder = async (): Promise<void> => {
    try {
      await window.api.instances.openFolder(instance.id, 'mods')
    } catch (caught) {
      notify(cleanError(caught), 'error')
    }
  }

  return (
    <div className="space-y-4 pb-2">
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">{t('Установленные моды')}</h3>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {t('{count} файлов в папке mods/', { count: mods.length })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {outdated.length > 0 ? (
            <Button
              variant="primary"
              size="sm"
              loading={updating !== null}
              disabled={updating !== null || busy !== null}
              onClick={() => void updateAll()}
            >
              {updating === null ? <ArrowUpCircle className="h-3.5 w-3.5" /> : null}
              {t('Обновить все · {count}', { count: outdated.length })}
            </Button>
          ) : null}
          <Button
            variant="secondary"
            size="sm"
            loading={checking}
            disabled={checking || updating !== null}
            onClick={() => void checkUpdates()}
          >
            {!checking ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}
            {t('Проверить обновления')}
          </Button>
          <Button variant="ghost" size="sm" loading={loading} onClick={() => void load()}>
            {!loading ? <RefreshCw className="h-3.5 w-3.5" /> : null}
            {t('Обновить')}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => void openFolder()}>
            <FolderOpen className="h-3.5 w-3.5" />
            {t('Папка')}
          </Button>
        </div>
      </div>

      {error ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3 text-xs text-amber-200/90">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="min-w-0 flex-1 leading-relaxed">{error}</p>
        </div>
      ) : null}

      {loading && mods.length === 0 ? (
        <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
          <Spinner />
          {t('Чтение папки модов…')}
        </div>
      ) : mods.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/[0.08] px-6 py-10 text-center text-sm text-slate-500">
          {t('Модов пока нет. Откройте вкладку «Моды» и установите что-нибудь из Modrinth или CurseForge.')}
        </div>
      ) : (
        <div className="space-y-1.5">
          {mods.map((mod) => {
            const status = updates[mod.filename]
            const outdatedMod = Boolean(status?.updateAvailable)
            const isUpdating = updating === mod.filename
            const isBusy = busy === mod.filename || isUpdating
            return (
              <div
                key={mod.filename}
                className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 transition ${
                  outdatedMod
                    ? 'border-amber-400/30 bg-amber-400/[0.04]'
                    : 'border-white/[0.06] bg-ink-850/60'
                } ${mod.enabled ? '' : 'opacity-60'}`}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/[0.04] text-slate-500">
                  <Package className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    <h4 className="truncate text-[13px] font-semibold text-slate-100">
                      {mod.name ?? mod.filename}
                    </h4>
                    {mod.version ? (
                      <span className="rounded border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                        {mod.version}
                      </span>
                    ) : null}
                    <span className="chip text-[9px]">
                      {mod.source === 'modrinth'
                        ? 'Modrinth'
                        : mod.source === 'curseforge'
                          ? 'CurseForge'
                          : t('Вручную')}
                    </span>
                    {!mod.enabled ? (
                      <span className="rounded border border-slate-500/30 bg-slate-500/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-slate-400">
                        {t('Отключён')}
                      </span>
                    ) : null}
                    {outdatedMod ? (
                      <span className="rounded border border-amber-400/30 bg-amber-400/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-amber-300">
                        {t('Доступно обновление')}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-0.5 truncate font-mono text-[10px] text-slate-500">
                    {mod.filename} · {formatBytes(mod.size)} · {formatDate(mod.installedAt)}
                    {outdatedMod && status?.latestVersion
                      ? ` · ${mod.version ?? '—'} → ${status.latestVersion}`
                      : ''}
                    {status?.error ? ` · ${status.error}` : ''}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {outdatedMod ? (
                    <Button
                      variant="primary"
                      size="xs"
                      loading={isUpdating}
                      disabled={isBusy}
                      onClick={() => void updateOne(mod)}
                    >
                      {!isUpdating ? <ArrowUpCircle className="h-3 w-3" /> : null}
                      {t('Обновить')}
                    </Button>
                  ) : null}
                  {mod.projectId && mod.source !== 'manual' ? (
                    <Button
                      variant="secondary"
                      size="xs"
                      disabled={isBusy}
                      title={t('Выбрать другую версию файла')}
                      onClick={() => setVersionsFor(mod)}
                    >
                      <History className="h-3 w-3" />
                    </Button>
                  ) : null}
                  <Toggle
                    checked={mod.enabled}
                    disabled={isBusy}
                    onChange={() => void toggle(mod)}
                    label={mod.enabled ? t('Отключить') : t('Включить')}
                  />
                  <Button
                    variant="ghost"
                    size="xs"
                    disabled={isBusy}
                    title={t('Удалить')}
                    className="text-slate-500 hover:!text-red-300"
                    onClick={() => void remove(mod)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {versionsFor && versionsFor.projectId ? (
        <ModVersionsModal
          instance={instance}
          project={{
            id: versionsFor.projectId,
            source: versionsFor.source as ModSource,
            name: versionsFor.name ?? versionsFor.filename
          }}
          installed={mods.filter(
            (entry) =>
              entry.source === versionsFor.source && entry.projectId === versionsFor.projectId
          )}
          onClose={() => setVersionsFor(null)}
          onInstalled={load}
        />
      ) : null}
    </div>
  )
}
