import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, Boxes, Plus, Sparkles } from 'lucide-react'
import type { Instance } from '@shared/types'
import { useLauncher } from './state/LauncherContext'
import { Sidebar } from './components/Sidebar'
import { TabBar } from './components/TabBar'
import { InstanceView } from './components/InstanceView'
import { CreateInstanceModal } from './components/modals/CreateInstanceModal'
import { AppSettingsModal } from './components/modals/AppSettingsModal'
import { AccountsModal } from './components/modals/AccountsModal'
import { Button, Spinner } from './components/ui'
import { cleanError } from './lib/errors'
import { cn } from './lib/format'

export default function App(): JSX.Element {
  const {
    loading,
    instances,
    statuses,
    settings,
    paths,
    info,
    refreshInstances,
    notify,
    t
  } = useLauncher()

  const [openIds, setOpenIds] = useState<string[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [accountsOpen, setAccountsOpen] = useState(false)
  const initialized = useRef(false)

  useEffect(() => {
    if (loading) return
    const valid = openIds.filter((id) => instances.some((instance) => instance.id === id))
    let nextOpen = valid
    if (!initialized.current && instances.length > 0) {
      initialized.current = true
      const first = instances[0].id
      nextOpen = [first, ...valid.filter((id) => id !== first)]
      setActiveId(first)
    }
    if (nextOpen.length !== openIds.length || nextOpen.some((id, index) => id !== openIds[index])) {
      setOpenIds(nextOpen)
    }
    if (nextOpen.length > 0 && (!activeId || !nextOpen.includes(activeId))) {
      setActiveId(nextOpen[0])
    }
    if (nextOpen.length === 0 && activeId) setActiveId(null)
  }, [instances, loading, openIds, activeId])

  useEffect(() => {
    const handler = (event: KeyboardEvent): void => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'n') {
        event.preventDefault()
        setCreateOpen(true)
      }
      if ((event.ctrlKey || event.metaKey) && event.key === ',') {
        event.preventDefault()
        setSettingsOpen(true)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  const openInstance = useCallback((id: string) => {
    initialized.current = true
    setOpenIds((previous) => (previous.includes(id) ? previous : [...previous, id]))
    setActiveId(id)
  }, [])

  const closeTab = (id: string): void => {
    setOpenIds((previous) => previous.filter((openId) => openId !== id))
    if (activeId === id) {
      const index = openIds.indexOf(id)
      const remaining = openIds.filter((openId) => openId !== id)
      setActiveId(remaining[Math.min(index, remaining.length - 1)] ?? null)
    }
  }

  const handleCreated = async (instance: Instance): Promise<void> => {
    initialized.current = true
    await refreshInstances()
    setCreateOpen(false)
    setOpenIds((previous) => [instance.id, ...previous.filter((id) => id !== instance.id)])
    setActiveId(instance.id)
    notify(t('Сборка «{name}» готова', { name: instance.name }), 'success')
  }

  const handleDeleted = (id: string): void => {
    setOpenIds((previous) => previous.filter((openId) => openId !== id))
    setActiveId((previous) => (previous === id ? null : previous))
    void refreshInstances()
    notify(t('Сборка удалена'), 'success')
  }

  const openFolder = async (id: string): Promise<void> => {
    try {
      await window.api.instances.openFolder(id)
    } catch (error) {
      notify(cleanError(error), 'error')
    }
  }

  if (loading || !settings || !paths || !info) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/10 ring-1 ring-accent/30">
            <Boxes className="h-7 w-7 text-accent" />
          </div>
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Spinner />
            {t('Загрузка ClientCraft…')}
          </div>
        </div>
      </div>
    )
  }

  const activeInstance = instances.find((instance) => instance.id === activeId) ?? null

  return (
    <div className="flex h-full w-full">
      <Sidebar
        instances={instances}
        statuses={statuses}
        activeId={activeId}
        version={info.version}
        onSelect={openInstance}
        onCreate={() => setCreateOpen(true)}
        onSettings={() => setSettingsOpen(true)}
        onAccounts={() => setAccountsOpen(true)}
        onOpenFolder={(id) => void openFolder(id)}
      />

      <main className="flex min-w-0 flex-1 flex-col">
        <TabBar
          instances={instances}
          statuses={statuses}
          activeId={activeId}
          openIds={openIds}
          onSelect={setActiveId}
          onClose={closeTab}
          onCreate={() => setCreateOpen(true)}
          onSettings={() => setSettingsOpen(true)}
        />

        <div className="relative min-h-0 flex-1">
          {openIds.map((id) => {
            const instance = instances.find((candidate) => candidate.id === id)
            if (!instance) return null
            return (
              <div
                key={id}
                className={cn('absolute inset-0', activeId === id ? 'flex' : 'hidden')}
              >
                <InstanceView
                  instance={instance}
                  active={activeId === id}
                  onDeleted={handleDeleted}
                  onOpenFolder={() => void openFolder(instance.id)}
                  onAccounts={() => setAccountsOpen(true)}
                />
              </div>
            )
          })}

          {!activeInstance ? (
            <div className="flex h-full items-center justify-center overflow-y-auto p-8">
              <div className="flex max-w-lg flex-col items-center text-center animate-fade-in">
                <div className="relative mb-5 flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-accent/20 via-emerald-500/5 to-transparent ring-1 ring-accent/20">
                  <Boxes className="h-9 w-9 text-accent" />
                  <Sparkles className="absolute -right-1 -top-1 h-5 w-5 text-accent/60" />
                </div>
                <h2 className="text-2xl font-bold tracking-tight text-slate-100">
                  {instances.length === 0
                    ? t('Соберите свою сборку Minecraft')
                    : t('Сборка не выбрана')}
                </h2>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-500">
                  {instances.length === 0
                    ? t(
                        'Vanilla, Fabric, Forge или NeoForge — выберите версию и загрузчик, а ClientCraft скачает клиент, библиотеки и ресурсы сам. Аккаунт — Microsoft или офлайн-ник.'
                      )
                    : t('Выберите сборку в списке слева или создайте новую.')}
                </p>
                <div className="mt-6 flex items-center gap-2">
                  {instances.length > 0 ? (
                    <Button variant="secondary" onClick={() => openInstance(instances[0].id)}>
                      {t('Открыть «{name}»', { name: instances[0].name })}
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  ) : null}
                  <Button variant="primary" onClick={() => setCreateOpen(true)}>
                    <Plus className="h-4 w-4" />
                    {t('Создать сборку')}
                  </Button>
                </div>
                <div className="mt-8 flex flex-wrap justify-center gap-2">
                  {[
                    t('Microsoft и офлайн-аккаунты'),
                    t('Vanilla · Fabric · Forge · NeoForge'),
                    t('Modrinth и CurseForge'),
                    t('Java в один клик')
                  ].map((feature) => (
                    <span key={feature} className="chip">
                      {feature}
                    </span>
                  ))}
                </div>
                <p className="mt-6 font-mono text-[10px] text-slate-700">
                  {t('Данные: {path}', { path: paths.root })}
                </p>
              </div>
            </div>
          ) : null}
        </div>
      </main>

      <CreateInstanceModal
        open={createOpen}
        instances={instances}
        defaultMemoryMb={settings.defaultMemoryMb}
        onClose={() => setCreateOpen(false)}
        onCreated={(instance) => void handleCreated(instance)}
      />

      <AppSettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />

      <AccountsModal
        open={accountsOpen}
        onClose={() => setAccountsOpen(false)}
        onRequestSettings={() => {
          setAccountsOpen(false)
          setSettingsOpen(true)
        }}
      />
    </div>
  )
}
