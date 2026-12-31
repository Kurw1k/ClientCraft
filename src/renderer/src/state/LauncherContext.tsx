import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from 'react'
import type {
  Account,
  AppInfo,
  AppSettings,
  Instance,
  InstanceStatusInfo,
  JavaRuntime,
  LauncherPaths,
  MetricsSnapshot
} from '@shared/types'
import { translate, type Language } from '@shared/i18n'
import { cleanError } from '../lib/errors'
import { getLocale, setLocale } from '../lib/locale'
import { ToastViewport } from '../components/ToastViewport'

export type ToastTone = 'info' | 'success' | 'error'

export interface Toast {
  id: string
  message: string
  tone: ToastTone
}

interface LauncherContextValue {
  loading: boolean
  instances: Instance[]
  statuses: Record<string, InstanceStatusInfo>
  metrics: Record<string, MetricsSnapshot[]>
  settings: AppSettings | null
  /** Текущий язык интерфейса. */
  language: Language
  /** Перевод строки на текущий язык. */
  t: (message: string, params?: Record<string, string | number>) => string
  runtimes: JavaRuntime[]
  accounts: Account[]
  activeAccount: Account | null
  paths: LauncherPaths | null
  info: AppInfo | null
  refreshInstances: () => Promise<void>
  refreshRuntimes: () => Promise<void>
  refreshAccounts: () => Promise<void>
  saveSettings: (patch: Partial<AppSettings>) => Promise<AppSettings | null>
  notify: (message: string, tone?: ToastTone) => void
  toasts: Toast[]
  dismissToast: (id: string) => void
}

const LauncherContext = createContext<LauncherContextValue | null>(null)

export function LauncherProvider({ children }: { children: ReactNode }): JSX.Element {
  const [loading, setLoading] = useState(true)
  const [instances, setInstances] = useState<Instance[]>([])
  const [statuses, setStatuses] = useState<Record<string, InstanceStatusInfo>>({})
  const [metrics, setMetrics] = useState<Record<string, MetricsSnapshot[]>>({})
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const [runtimes, setRuntimes] = useState<JavaRuntime[]>([])
  const [accounts, setAccounts] = useState<Account[]>([])
  const [paths, setPaths] = useState<LauncherPaths | null>(null)
  const [info, setInfo] = useState<AppInfo | null>(null)
  const [toasts, setToasts] = useState<Toast[]>([])

  const language: Language = settings?.language ?? 'en'
  const t = useCallback(
    (message: string, params?: Record<string, string | number>) =>
      translate(language, message, params),
    [language]
  )

  // Синхронно обновляем язык модульных хелперов (format/errors) до рендера детей.
  setLocale(language)

  const dismissToast = useCallback((id: string) => {
    setToasts((previous) => previous.filter((toast) => toast.id !== id))
  }, [])

  const notify = useCallback(
    (message: string, tone: ToastTone = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      setToasts((previous) => [...previous.slice(-4), { id, message, tone }])
      window.setTimeout(() => dismissToast(id), tone === 'error' ? 9000 : 5000)
    },
    [dismissToast]
  )

  const refreshInstances = useCallback(async () => {
    try {
      setInstances(await window.api.instances.list())
    } catch (error) {
      notify(
        translate(getLocale(), 'Не удалось загрузить список сборок: {error}', {
          error: cleanError(error)
        }),
        'error'
      )
    }
  }, [notify])

  const refreshRuntimes = useCallback(async () => {
    try {
      setRuntimes(await window.api.java.detect())
    } catch (error) {
      notify(
        translate(getLocale(), 'Не удалось определить Java: {error}', { error: cleanError(error) }),
        'error'
      )
    }
  }, [notify])

  const refreshAccounts = useCallback(async () => {
    try {
      setAccounts(await window.api.accounts.list())
    } catch (error) {
      notify(
        translate(getLocale(), 'Не удалось загрузить аккаунты: {error}', {
          error: cleanError(error)
        }),
        'error'
      )
    }
  }, [notify])

  const saveSettings = useCallback(
    async (patch: Partial<AppSettings>) => {
      try {
        const next = await window.api.app.saveSettings(patch)
        setSettings(next)
        notify(translate(next.language, 'Настройки сохранены'), 'success')
        return next
      } catch (error) {
        notify(cleanError(error), 'error')
        return null
      }
    },
    [notify]
  )

  useEffect(() => {
    let alive = true

    async function bootstrap(): Promise<void> {
      try {
        const [instanceList, statusList, config, runtimeList, accountList, pathInfo, appInfo] =
          await Promise.all([
            window.api.instances.list(),
            window.api.process.statuses(),
            window.api.app.settings(),
            window.api.java.detect(),
            window.api.accounts.list(),
            window.api.app.paths(),
            window.api.app.info()
          ])
        if (!alive) return
        setInstances(instanceList)
        setStatuses(
          Object.fromEntries(statusList.map((status) => [status.id, status])) as Record<
            string,
            InstanceStatusInfo
          >
        )
        setSettings(config)
        setRuntimes(runtimeList)
        setAccounts(accountList)
        setPaths(pathInfo)
        setInfo(appInfo)
      } catch (error) {
        if (alive) {
          notify(
            translate(getLocale(), 'Ошибка инициализации: {error}', { error: cleanError(error) }),
            'error'
          )
        }
      } finally {
        if (alive) setLoading(false)
      }
    }

    void bootstrap()

    const offStatus = window.api.events.onInstanceStatus((status) => {
      setStatuses((previous) => ({ ...previous, [status.id]: status }))
      if (status.status === 'stopped' || status.status === 'crashed') {
        void refreshInstances()
      }
    })

    const offMetrics = window.api.events.onMetrics((snapshot) => {
      setMetrics((previous) => {
        const list = previous[snapshot.instanceId] ?? []
        return {
          ...previous,
          [snapshot.instanceId]: [...list, snapshot].slice(-120)
        }
      })
    })

    const offInstances = window.api.events.onInstancesChanged(() => {
      void refreshInstances()
    })

    const offAccounts = window.api.events.onAccountsChanged(() => {
      void refreshAccounts()
      void window.api.app
        .settings()
        .then((next) => setSettings(next))
        .catch(() => undefined)
    })

    const offProgress = window.api.events.onProgress((event) => {
      if (event.scope === 'java' && event.percent === 100) {
        void refreshRuntimes()
      }
    })

    return () => {
      alive = false
      offStatus()
      offMetrics()
      offInstances()
      offAccounts()
      offProgress()
    }
  }, [notify, refreshAccounts, refreshRuntimes, refreshInstances])

  const activeAccount = useMemo(
    () => accounts.find((account) => account.id === settings?.activeAccountId) ?? null,
    [accounts, settings?.activeAccountId]
  )

  const value = useMemo<LauncherContextValue>(
    () => ({
      loading,
      instances,
      statuses,
      metrics,
      settings,
      language,
      t,
      runtimes,
      accounts,
      activeAccount,
      paths,
      info,
      refreshInstances,
      refreshRuntimes,
      refreshAccounts,
      saveSettings,
      notify,
      toasts,
      dismissToast
    }),
    [
      loading,
      instances,
      statuses,
      metrics,
      settings,
      language,
      t,
      runtimes,
      accounts,
      activeAccount,
      paths,
      info,
      refreshInstances,
      refreshRuntimes,
      refreshAccounts,
      saveSettings,
      notify,
      toasts,
      dismissToast
    ]
  )

  return (
    <LauncherContext.Provider value={value}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </LauncherContext.Provider>
  )
}

export function useLauncher(): LauncherContextValue {
  const context = useContext(LauncherContext)
  if (!context) throw new Error('useLauncher must be used inside LauncherProvider')
  return context
}
