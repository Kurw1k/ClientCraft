import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Coffee, Cpu, FolderOpen, HardDrive, Save, Trash2 } from 'lucide-react'
import type { Instance } from '@shared/types'
import { cleanError } from '../../lib/errors'
import { cn, formatMemory } from '../../lib/format'
import { useLauncher } from '../../state/LauncherContext'
import { Button, Field, Section } from '../ui'

const MIN_MEMORY = 512
const MAX_MEMORY = 65536

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, Math.round(value)))
}

export function SettingsTab({
  instance,
  onDeleted
}: {
  instance: Instance
  onDeleted: (id: string) => void
}): JSX.Element {
  const { notify, t, runtimes, info, refreshInstances } = useLauncher()

  const [name, setName] = useState(instance.name)
  const [javaPath, setJavaPath] = useState(instance.javaPath ?? '')
  const [memoryMin, setMemoryMin] = useState(instance.memoryMinMb)
  const [memoryMax, setMemoryMax] = useState(instance.memoryMaxMb)
  const [extraJvmArgs, setExtraJvmArgs] = useState(instance.extraJvmArgs ?? '')
  const [notes, setNotes] = useState(instance.notes ?? '')
  const [javaRequired, setJavaRequired] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setName(instance.name)
    setJavaPath(instance.javaPath ?? '')
    setMemoryMin(instance.memoryMinMb)
    setMemoryMax(instance.memoryMaxMb)
    setExtraJvmArgs(instance.extraJvmArgs ?? '')
    setNotes(instance.notes ?? '')
    setError(null)
  }, [instance.id, instance.name, instance.javaPath, instance.memoryMinMb, instance.memoryMaxMb, instance.extraJvmArgs, instance.notes])

  useEffect(() => {
    let alive = true
    window.api.versions
      .javaRequirement(instance.loader, instance.mcVersion)
      .then((major) => {
        if (alive) setJavaRequired(major)
      })
      .catch(() => {
        if (alive) setJavaRequired(null)
      })
    return () => {
      alive = false
    }
  }, [instance.loader, instance.mcVersion])

  const memoryLimitMb = useMemo(() => {
    const limit = info?.memoryLimitMb ?? MAX_MEMORY
    return Math.max(MIN_MEMORY, Math.floor(limit / 512) * 512)
  }, [info?.memoryLimitMb])

  const compatibleRuntime = javaRequired
    ? runtimes.find((runtime) => runtime.major === javaRequired) ??
      runtimes.find((runtime) => runtime.major >= javaRequired)
    : null
  const selectedRuntime = runtimes.find((runtime) => runtime.path === javaPath)

  const save = async (): Promise<void> => {
    const trimmed = name.trim()
    if (!trimmed) {
      setError(t('Введите название сборки'))
      return
    }
    if (memoryMin > memoryMax) {
      setError(t('Минимальный объём памяти не может превышать максимальный'))
      return
    }
    setSaving(true)
    setError(null)
    try {
      await window.api.instances.update(instance.id, {
        name: trimmed,
        javaPath: javaPath || undefined,
        memoryMinMb: clamp(memoryMin, MIN_MEMORY, memoryLimitMb),
        memoryMaxMb: clamp(memoryMax, MIN_MEMORY, memoryLimitMb),
        extraJvmArgs,
        notes
      })
      await refreshInstances()
      notify(t('Настройки сборки сохранены'), 'success')
    } catch (caught) {
      setError(cleanError(caught))
      notify(cleanError(caught), 'error')
    } finally {
      setSaving(false)
    }
  }

  const remove = async (): Promise<void> => {
    const confirmed = window.confirm(
      t('Удалить сборку «{name}» вместе с мирами, модами и настройками?', { name: instance.name })
    )
    if (!confirmed) return
    setDeleting(true)
    try {
      await window.api.instances.remove(instance.id)
      onDeleted(instance.id)
    } catch (caught) {
      notify(cleanError(caught), 'error')
    } finally {
      setDeleting(false)
    }
  }

  const openFolder = async (subfolder?: string): Promise<void> => {
    try {
      await window.api.instances.openFolder(instance.id, subfolder)
    } catch (caught) {
      notify(cleanError(caught), 'error')
    }
  }

  const effectiveLimit = Math.max(
    MIN_MEMORY,
    Math.min(memoryLimitMb, Math.max(instance.memoryMaxMb, memoryMax))
  )

  return (
    <div className="space-y-4 pb-2">
      <Section
        title={t('Основное')}
        description={t('Название и заметки — хранятся в clientcraft.json внутри папки сборки.')}
      >
        <div className="grid gap-4 md:grid-cols-2">
          <Field label={t('Название сборки')}>
            <input
              value={name}
              onChange={(event) => {
                setName(event.target.value)
                setError(null)
              }}
              maxLength={64}
              className="input"
              disabled={saving || deleting}
            />
          </Field>
          <Field label={t('Заметки')} hint={t('Например, список модов или настройки сервера.')}>
            <input
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              maxLength={2000}
              placeholder={t('Необязательно')}
              className="input"
              disabled={saving || deleting}
            />
          </Field>
        </div>
      </Section>

      <Section
        title={t('Java и память')}
        description={t('Параметры запуска применяются при следующем старте игры.')}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-4">
            <Field
              label={t('Среда выполнения Java')}
              hint={
                compatibleRuntime
                  ? undefined
                  : t(
                      'Подходящая Java {major} не найдена — она будет скачана автоматически при запуске (если разрешено в настройках).',
                      { major: javaRequired ?? '?' }
                    )
              }
            >
              <select
                value={javaPath}
                onChange={(event) => setJavaPath(event.target.value)}
                className="input text-xs"
                disabled={saving || deleting}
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

            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-semibold',
                  compatibleRuntime
                    ? 'border-accent/25 bg-accent/10 text-accent'
                    : 'border-amber-400/25 bg-amber-400/10 text-amber-300'
                )}
              >
                <Coffee className="h-3 w-3" />
                {javaRequired
                  ? t('нужна Java {major}', { major: javaRequired })
                  : t('Java не определена')}
              </span>
              {selectedRuntime ? (
                <span className="text-slate-500">
                  {t('выбрана Java {major}', { major: selectedRuntime.major })}
                </span>
              ) : null}
            </div>

            <Field
              label={t('Дополнительные аргументы JVM')}
              hint={t('Например: -Dsun.java2d.opengl=true или -XX:+UseZGC')}
            >
              <input
                value={extraJvmArgs}
                onChange={(event) => setExtraJvmArgs(event.target.value)}
                placeholder="-Dexample=true"
                spellCheck={false}
                className="input font-mono text-xs"
                disabled={saving || deleting}
              />
            </Field>
          </div>

          <div className="space-y-4 rounded-xl border border-white/[0.06] bg-ink-950/30 p-4">
            <div className="flex items-center gap-2">
              <HardDrive className="h-4 w-4 text-accent/80" />
              <p className="label">{t('Память')}</p>
            </div>

            <div>
              <div className="mb-1.5 flex items-baseline justify-between">
                <span className="text-[11px] font-medium text-slate-400">
                  {t('Максимум · -Xmx')}
                </span>
                <span className="font-mono text-xs text-slate-200">{formatMemory(memoryMax)}</span>
              </div>
              <input
                type="range"
                min={MIN_MEMORY}
                max={effectiveLimit}
                step={512}
                value={clamp(memoryMax, MIN_MEMORY, effectiveLimit)}
                onChange={(event) => {
                  const next = Number(event.target.value)
                  setMemoryMax(next)
                  setMemoryMin((previous) => Math.min(previous, next))
                }}
                disabled={saving || deleting}
                className="w-full"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-baseline justify-between">
                <span className="text-[11px] font-medium text-slate-400">
                  {t('Минимум · -Xms')}
                </span>
                <span className="font-mono text-xs text-slate-200">{formatMemory(memoryMin)}</span>
              </div>
              <input
                type="range"
                min={MIN_MEMORY}
                max={Math.max(MIN_MEMORY, memoryMax)}
                step={256}
                value={clamp(memoryMin, MIN_MEMORY, Math.max(MIN_MEMORY, memoryMax))}
                onChange={(event) => setMemoryMin(Number(event.target.value))}
                disabled={saving || deleting}
                className="w-full"
              />
            </div>

            <p className="text-[10px] leading-relaxed text-slate-600">
              {info
                ? t(
                    'Ползунок ограничен {memory}: минимум 1/8 ОЗУ ({total}) всегда остаётся системе.',
                    {
                      memory: formatMemory(memoryLimitMb),
                      total: formatMemory(info.memoryTotalMb)
                    }
                  )
                : null}
            </p>

            <div className="flex items-center gap-2 rounded-lg border border-white/[0.05] bg-ink-950/50 px-3 py-2 font-mono text-[10px] text-slate-500">
              <Cpu className="h-3.5 w-3.5 shrink-0 text-slate-600" />
              -Xms{memoryMin}M -Xmx{memoryMax}M
            </div>
          </div>
        </div>
      </Section>

      <Section
        title={t('Папка сборки')}
        description={t('Мир, скриншоты, настройки игры и моды лежат в папке этой сборки.')}
      >
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => void openFolder()}>
            <FolderOpen className="h-3.5 w-3.5" />
            {t('Открыть папку сборки')}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => void openFolder('mods')}>
            <FolderOpen className="h-3.5 w-3.5" />
            mods/
          </Button>
          <Button variant="secondary" size="sm" onClick={() => void openFolder('saves')}>
            <FolderOpen className="h-3.5 w-3.5" />
            saves/
          </Button>
        </div>
      </Section>

      {error ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-400/20 bg-red-500/[0.07] px-4 py-3 text-xs text-red-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="min-w-0 flex-1 leading-relaxed">{error}</p>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="danger"
          size="sm"
          loading={deleting}
          disabled={saving || deleting}
          onClick={() => void remove()}
        >
          {!deleting ? <Trash2 className="h-3.5 w-3.5" /> : null}
          {t('Удалить сборку')}
        </Button>
        <Button
          variant="primary"
          loading={saving}
          disabled={saving || deleting}
          onClick={() => void save()}
        >
          {!saving ? <Save className="h-4 w-4" /> : null}
          {t('Сохранить')}
        </Button>
      </div>
    </div>
  )
}
