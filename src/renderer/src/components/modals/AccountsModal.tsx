import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  LogIn,
  Trash2,
  UserPlus,
  UserRound
} from 'lucide-react'
import type { Account, DeviceCodeInfo } from '@shared/types'
import { cleanError } from '../../lib/errors'
import { useLauncher } from '../../state/LauncherContext'
import { Button, Field, Modal } from '../ui'

export function AccountsModal({
  open,
  onClose,
  onRequestSettings
}: {
  open: boolean
  onClose: () => void
  onRequestSettings: () => void
}): JSX.Element {
  const { accounts, activeAccount, settings, saveSettings, refreshAccounts, notify, t } =
    useLauncher()
  const [offlineName, setOfflineName] = useState('')
  const [addingOffline, setAddingOffline] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [msBusy, setMsBusy] = useState(false)
  const [deviceCode, setDeviceCode] = useState<DeviceCodeInfo | null>(null)
  const [msError, setMsError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!open) {
      setDeviceCode(null)
      setMsBusy(false)
      setMsError(null)
      setError(null)
      setCopied(false)
    }
  }, [open])

  useEffect(() => {
    return window.api.events.onAuthDeviceCode((info) => {
      setDeviceCode(info)
      setCopied(false)
    })
  }, [])

  useEffect(() => {
    return window.api.events.onAuthError((message) => {
      setMsError(message)
    })
  }, [])

  const selectAccount = async (account: Account): Promise<void> => {
    setBusyId(account.id)
    try {
      await saveSettings({ activeAccountId: account.id })
      notify(t('Активный аккаунт: {name}', { name: account.name }), 'success')
    } finally {
      setBusyId(null)
    }
  }

  const removeAccount = async (account: Account): Promise<void> => {
    const confirmed = window.confirm(t('Удалить аккаунт «{name}»?', { name: account.name }))
    if (!confirmed) return
    setBusyId(account.id)
    try {
      await window.api.accounts.remove(account.id)
      await refreshAccounts()
      notify(t('Аккаунт удалён'), 'success')
    } catch (caught) {
      notify(cleanError(caught), 'error')
    } finally {
      setBusyId(null)
    }
  }

  const addOffline = async (): Promise<void> => {
    setError(null)
    setAddingOffline(true)
    try {
      const account = await window.api.accounts.addOffline(offlineName)
      await refreshAccounts()
      await saveSettings({ activeAccountId: account.id })
      setOfflineName('')
      notify(t('Офлайн-аккаунт «{name}» добавлен', { name: account.name }), 'success')
    } catch (caught) {
      setError(cleanError(caught))
    } finally {
      setAddingOffline(false)
    }
  }

  const loginMicrosoft = async (): Promise<void> => {
    setMsError(null)
    setDeviceCode(null)
    setMsBusy(true)
    try {
      await window.api.accounts.microsoftLogin()
      await refreshAccounts()
      notify(t('Вход через Microsoft выполнен'), 'success')
      setDeviceCode(null)
    } catch (caught) {
      setMsError(cleanError(caught))
      // Ошибка уже показана в блоке Microsoft, общий error не нужен.
      if (cleanError(caught).includes('Client ID')) {
        setMsError(cleanError(caught))
      }
    } finally {
      setMsBusy(false)
    }
  }

  const cancelMicrosoft = async (): Promise<void> => {
    await window.api.accounts.microsoftCancel().catch(() => undefined)
    setMsBusy(false)
    setDeviceCode(null)
  }

  const openLink = async (url: string): Promise<void> => {
    try {
      await window.api.app.openExternal(url)
    } catch (caught) {
      notify(cleanError(caught), 'error')
    }
  }

  const copyCode = async (code: string): Promise<void> => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // clipboard may be unavailable
    }
  }

  const clientIdConfigured = Boolean(settings?.microsoftClientId.trim())

  return (
    <Modal
      open={open}
      onClose={onClose}
      width="max-w-2xl"
      title={
        <span className="inline-flex items-center gap-2">
          <UserRound className="h-4 w-4 text-accent" />
          {t('Аккаунты')}
        </span>
      }
      subtitle={t('Microsoft-аккаунт — для лицензионной игры, офлайн-ник — для локальных сборок.')}
      footer={
        <Button variant="ghost" onClick={onClose}>
          {t('Закрыть')}
        </Button>
      }
    >
      <div className="space-y-5">
        <div>
          <p className="label mb-2">{t('Сохранённые аккаунты')}</p>
          {accounts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/[0.08] px-4 py-6 text-center text-xs text-slate-500">
              {t('Аккаунтов пока нет. Добавьте Microsoft-аккаунт или офлайн-ник ниже.')}
            </div>
          ) : (
            <div className="space-y-1.5">
              {accounts.map((account) => {
                const active = account.id === activeAccount?.id
                return (
                  <div
                    key={account.id}
                    className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 ${
                      active
                        ? 'border-accent/30 bg-accent/[0.05]'
                        : 'border-white/[0.06] bg-ink-950/40'
                    }`}
                  >
                    {account.skinUrl ? (
                      <img
                        src={account.skinUrl}
                        alt=""
                        className="h-9 w-9 shrink-0 rounded-lg border border-white/10 bg-ink-900 object-cover"
                      />
                    ) : (
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/[0.05] text-slate-500">
                        <UserRound className="h-4 w-4" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-xs font-semibold text-slate-100">
                          {account.name}
                        </p>
                        <span className="chip text-[9px]">
                          {account.type === 'microsoft' ? 'Microsoft' : t('Офлайн')}
                        </span>
                        {active ? (
                          <span className="rounded border border-accent/25 bg-accent/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-accent">
                            {t('Активный')}
                          </span>
                        ) : null}
                      </div>
                      <p className="truncate font-mono text-[10px] text-slate-600">
                        {account.uuid}
                      </p>
                    </div>
                    {!active ? (
                      <Button
                        variant="secondary"
                        size="xs"
                        loading={busyId === account.id}
                        disabled={busyId !== null}
                        onClick={() => void selectAccount(account)}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {t('Выбрать')}
                      </Button>
                    ) : null}
                    <Button
                      variant="ghost"
                      size="xs"
                      disabled={busyId !== null}
                      title={t('Удалить аккаунт')}
                      className="text-slate-500 hover:!text-red-300"
                      onClick={() => void removeAccount(account)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-white/[0.06] bg-ink-950/30 p-4">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-400/10 text-sky-300 ring-1 ring-sky-400/20">
              <KeyRound className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold text-slate-100">
                {t('Вход через Microsoft')}
              </h3>
              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                {t(
                  'Используется device-code flow: откроется страница Microsoft, где нужно ввести код. Токены хранятся локально в accounts.json.'
                )}
              </p>
            </div>
          </div>

          {!clientIdConfigured ? (
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-[11px] text-amber-200/90">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <p className="min-w-0 flex-1 leading-relaxed">
                {t('Укажите Azure Application (client) ID в настройках приложения — без него Microsoft-вход недоступен.')}
              </p>
              <button
                type="button"
                onClick={onRequestSettings}
                className="shrink-0 rounded-md border border-amber-300/25 px-2 py-1 text-[11px] font-medium text-amber-200 transition hover:bg-amber-300/10"
              >
                {t('Открыть настройки')}
              </button>
            </div>
          ) : null}

          {deviceCode && msBusy ? (
            <div className="mt-3 rounded-xl border border-sky-400/20 bg-sky-400/[0.05] p-4">
              <p className="text-[11px] text-slate-400">
                {t('Откройте страницу и введите код:')}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <code className="rounded-lg border border-white/10 bg-ink-950/70 px-3 py-1.5 font-mono text-lg font-bold tracking-[0.2em] text-slate-100">
                  {deviceCode.userCode}
                </code>
                <Button variant="secondary" size="xs" onClick={() => void copyCode(deviceCode.userCode)}>
                  <Copy className="h-3 w-3" />
                  {copied ? t('Скопировано') : t('Копировать')}
                </Button>
                <Button
                  variant="primary"
                  size="xs"
                  onClick={() =>
                    void openLink(deviceCode.verificationUriComplete ?? deviceCode.verificationUri)
                  }
                >
                  <ExternalLink className="h-3 w-3" />
                  {t('Открыть страницу Microsoft')}
                </Button>
              </div>
              <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
                {t('Ожидание подтверждения… Код действует {minutes} мин.', {
                  minutes: Math.max(1, Math.round(deviceCode.expiresIn / 60))
                })}
              </p>
              <Button
                variant="ghost"
                size="xs"
                className="mt-2"
                onClick={() => void cancelMicrosoft()}
              >
                {t('Отменить вход')}
              </Button>
            </div>
          ) : null}

          {msError ? (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-red-400/20 bg-red-500/[0.07] px-3 py-2 text-[11px] text-red-200">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <p className="min-w-0 flex-1 leading-relaxed">{msError}</p>
            </div>
          ) : null}

          <div className="mt-3">
            {msBusy ? (
              deviceCode ? (
                <p className="text-[11px] text-slate-500">{t('Ожидание входа в браузере…')}</p>
              ) : (
                <Button variant="secondary" size="sm" loading>
                  {t('Запрос кода…')}
                </Button>
              )
            ) : (
              <Button variant="secondary" size="sm" onClick={() => void loginMicrosoft()}>
                <LogIn className="h-3.5 w-3.5" />
                {t('Войти через Microsoft')}
              </Button>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.06] bg-ink-950/30 p-4">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent ring-1 ring-accent/20">
              <UserPlus className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold text-slate-100">{t('Офлайн-аккаунт')}</h3>
              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                {t('Подходит для одиночной игры и серверов с online-mode=false. 3–16 символов: латиница, цифры, _.')}
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <Field label={t('Ник')} className="min-w-[200px] flex-1">
              <input
                value={offlineName}
                onChange={(event) => {
                  setOfflineName(event.target.value)
                  setError(null)
                }}
                placeholder="Steve"
                maxLength={16}
                spellCheck={false}
                className="input py-1.5 font-mono text-xs"
                disabled={addingOffline}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void addOffline()
                }}
              />
            </Field>
            <Button
              variant="primary"
              size="sm"
              loading={addingOffline}
              disabled={addingOffline || !offlineName.trim()}
              onClick={() => void addOffline()}
            >
              {!addingOffline ? <UserPlus className="h-3.5 w-3.5" /> : null}
              {t('Добавить')}
            </Button>
          </div>
          {error ? (
            <div className="mt-2 flex items-start gap-2 rounded-lg border border-red-400/20 bg-red-500/[0.07] px-3 py-2 text-[11px] text-red-200">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <p className="min-w-0 flex-1 leading-relaxed">{error}</p>
            </div>
          ) : null}
        </div>
      </div>
    </Modal>
  )
}
