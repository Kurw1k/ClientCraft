import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import type { Account, DeviceCodeInfo } from '@shared/types'
import { broadcast } from './events'
import { t } from './i18n'
import { PATHS } from './paths'
import { getSettings, saveSettings } from './store'

export interface StoredAccount extends Account {
  accessToken?: string
  refreshToken?: string
  obtainedAt?: number
  xuid?: string
  clientId?: string
}

export interface LaunchAccount {
  type: 'microsoft' | 'offline'
  name: string
  uuid: string
  accessToken: string
  xuid?: string
  clientId?: string
}

const ACCOUNTS_FILE = path.join(PATHS.root, 'accounts.json')
const MS_DEVICE_CODE_URL = 'https://login.microsoftonline.com/consumers/oauth2/v2.0/devicecode'
const MS_TOKEN_URL = 'https://login.microsoftonline.com/consumers/oauth2/v2.0/token'
const MS_SCOPE = 'XboxLive.signin offline_access'
const XBL_URL = 'https://user.auth.xboxlive.com/user/authenticate'
const XSTS_URL = 'https://xsts.auth.xboxlive.com/xsts/authorize'
const MC_LOGIN_URL = 'https://api.minecraftservices.com/authentication/login_with_xbox'
const MC_PROFILE_URL = 'https://api.minecraftservices.com/minecraft/profile'
const TOKEN_TTL_MS = 20 * 60 * 60 * 1000

interface AccountsFile {
  accounts: StoredAccount[]
}

let cache: StoredAccount[] | null = null

function readAccounts(): StoredAccount[] {
  if (cache) return cache
  try {
    const raw = fs.readFileSync(ACCOUNTS_FILE, 'utf8')
    const parsed = JSON.parse(raw) as AccountsFile
    cache = Array.isArray(parsed.accounts) ? parsed.accounts.filter((entry) => entry && typeof entry.id === 'string') : []
  } catch {
    cache = []
  }
  return cache
}

function writeAccounts(accounts: StoredAccount[]): void {
  cache = accounts
  try {
    fs.mkdirSync(PATHS.root, { recursive: true })
    fs.writeFileSync(ACCOUNTS_FILE, JSON.stringify({ accounts }, null, 2), 'utf8')
  } catch (error) {
    console.warn('[accounts] failed to save:', error)
  }
}

function toPublic(account: StoredAccount): Account {
  return {
    id: account.id,
    type: account.type,
    name: account.name,
    uuid: account.uuid,
    skinUrl: account.skinUrl,
    createdAt: account.createdAt
  }
}

export function listAccounts(): Account[] {
  return readAccounts()
    .map(toPublic)
    .sort((a, b) => a.createdAt - b.createdAt)
}

function offlineUuid(name: string): string {
  const hash = crypto.createHash('md5').update(`OfflinePlayer:${name}`).digest('hex')
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-${hash.slice(12, 16)}-${hash.slice(16, 20)}-${hash.slice(20)}`
}

export function addOfflineAccount(rawName: string): Account {
  const name = rawName.trim()
  if (!name) throw new Error(t('Введите ник'))
  if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) {
    throw new Error(t('Ник должен содержать 3–16 символов: латиница, цифры и подчёркивание'))
  }
  const uuid = offlineUuid(name)
  const accounts = readAccounts()
  const existing = accounts.find((account) => account.type === 'offline' && account.uuid === uuid)
  if (existing) return toPublic(existing)

  const account: StoredAccount = {
    id: `offline-${uuid}`,
    type: 'offline',
    name,
    uuid,
    createdAt: Date.now()
  }
  writeAccounts([...accounts, account])
  // Если активного аккаунта ещё нет — назначаем новый.
  if (!getSettings().activeAccountId) saveSettings({ activeAccountId: account.id })
  broadcast('accounts:changed', null)
  return toPublic(account)
}

export function removeAccount(id: string): Account[] {
  const accounts = readAccounts().filter((account) => account.id !== id)
  writeAccounts(accounts)
  if (getSettings().activeAccountId === id) {
    saveSettings({ activeAccountId: accounts[0]?.id ?? '' })
  }
  broadcast('accounts:changed', null)
  return listAccounts()
}

function requireClientId(): string {
  const clientId = getSettings().microsoftClientId.trim()
  if (!clientId) {
    throw new Error(
      t(
        'MICROSOFT_CLIENT_ID_REQUIRED:Укажите Azure Client ID в настройках приложения — без него вход через Microsoft невозможен.'
      )
    )
  }
  return clientId
}

interface DeviceCodeResponse {
  device_code: string
  user_code: string
  verification_uri: string
  verification_uri_complete?: string
  expires_in: number
  interval: number
  message: string
}

interface TokenResponse {
  access_token?: string
  refresh_token?: string
  expires_in?: number
  error?: string
  error_description?: string
}

async function postForm(
  url: string,
  params: Record<string, string>
): Promise<{ status: number; body: TokenResponse }> {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json'
    },
    body: new URLSearchParams(params).toString(),
    signal: AbortSignal.timeout(30_000)
  })
  let body: TokenResponse = {}
  try {
    body = (await response.json()) as TokenResponse
  } catch {
    body = {}
  }
  return { status: response.status, body }
}

async function postJson<T>(
  url: string,
  payload: unknown,
  headers: Record<string, string> = {}
): Promise<{ status: number; body: T | null }> {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'User-Agent': 'ClientCraft/0.1.0',
      ...headers
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(30_000)
  })
  let body: T | null = null
  try {
    body = (await response.json()) as T
  } catch {
    body = null
  }
  return { status: response.status, body }
}

interface XboxAuthResponse {
  Token: string
  DisplayClaims?: { xui?: Array<{ uhs: string }> }
  XErr?: number
  Message?: string
}

interface MinecraftLoginResponse {
  access_token: string
  expires_in?: number
}

interface MinecraftProfile {
  id: string
  name: string
  skins?: Array<{ url?: string }>
}

async function authenticateWithXbox(msAccessToken: string): Promise<{
  accessToken: string
  xuid?: string
  profile: MinecraftProfile
}> {
  const xbl = await postJson<XboxAuthResponse>(
    XBL_URL,
    {
      Properties: {
        AuthMethod: 'RPS',
        SiteName: 'user.auth.xboxlive.com',
        RpsTicket: `d=${msAccessToken}`
      },
      RelyingParty: 'http://auth.xboxlive.com',
      TokenType: 'JWT'
    },
    { 'x-xbl-contract-version': '1' }
  )
  if (xbl.status < 200 || xbl.status >= 300 || !xbl.body?.Token) {
    throw new Error(t('Не удалось авторизоваться в Xbox Live (код {status})', { status: xbl.status }))
  }
  const uhs = xbl.body.DisplayClaims?.xui?.[0]?.uhs ?? ''

  const xsts = await postJson<XboxAuthResponse>(
    XSTS_URL,
    {
      Properties: {
        SandboxId: 'RETAIL',
        UserTokens: [xbl.body.Token]
      },
      RelyingParty: 'rp://api.minecraftservices.com/',
      TokenType: 'JWT'
    },
    { 'x-xbl-contract-version': '1' }
  )
  if (xsts.status < 200 || xsts.status >= 300 || !xsts.body?.Token) {
    const code = xsts.body?.XErr
    if (code === 2148916233) {
      throw new Error(t('У этого аккаунта Microsoft нет профиля Xbox — создайте его на minecraft.net'))
    }
    if (code === 2148916238) {
      throw new Error(t('Детский аккаунт Microsoft требует добавления в семейную группу'))
    }
    throw new Error(
      t('Не удалось получить токен XSTS (код {code})', { code: code ?? xsts.status })
    )
  }

  const mc = await postJson<MinecraftLoginResponse>(MC_LOGIN_URL, {
    identityToken: `XBL3.0 x=${uhs};${xsts.body.Token}`
  })
  if (mc.status < 200 || mc.status >= 300 || !mc.body?.access_token) {
    throw new Error(
      t('Не удалось войти в Minecraft Services (код {status})', { status: mc.status })
    )
  }

  const profileResponse = await fetch(MC_PROFILE_URL, {
    headers: {
      Authorization: `Bearer ${mc.body.access_token}`,
      Accept: 'application/json',
      'User-Agent': 'ClientCraft/0.1.0'
    },
    signal: AbortSignal.timeout(30_000)
  })
  if (profileResponse.status === 404) {
    throw new Error(
      t('У аккаунта Microsoft нет профиля Minecraft — игра не куплена или профиль не создан')
    )
  }
  if (!profileResponse.ok) {
    throw new Error(
      t('Не удалось получить профиль Minecraft (код {status})', { status: profileResponse.status })
    )
  }
  const profile = (await profileResponse.json()) as MinecraftProfile
  return {
    accessToken: mc.body.access_token,
    xuid: profile.id,
    profile
  }
}

function formatUuid(id: string): string {
  const clean = id.replace(/-/g, '').toLowerCase()
  if (clean.length !== 32) return id
  return `${clean.slice(0, 8)}-${clean.slice(8, 12)}-${clean.slice(12, 16)}-${clean.slice(16, 20)}-${clean.slice(20)}`
}

let pendingLogin: { cancelled: boolean; wake: (() => void) | null } | null = null

function sleep(ms: number, state: { cancelled: boolean; wake: (() => void) | null }): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      state.wake = null
      resolve()
    }, ms)
    state.wake = () => {
      clearTimeout(timer)
      state.wake = null
      resolve()
    }
  })
}

export function cancelMicrosoftLogin(): void {
  if (!pendingLogin) return
  pendingLogin.cancelled = true
  pendingLogin.wake?.()
}

export async function microsoftLogin(): Promise<Account> {
  const clientId = requireClientId()
  cancelMicrosoftLogin()
  const state = { cancelled: false, wake: null as (() => void) | null }
  pendingLogin = state

  try {
    const device = await postForm(MS_DEVICE_CODE_URL, {
      client_id: clientId,
      scope: MS_SCOPE
    })
    const deviceBody = device.body as unknown as DeviceCodeResponse & TokenResponse
    if (device.status < 200 || device.status >= 300 || !deviceBody.device_code) {
      throw new Error(
        t('Не удалось начать вход Microsoft: {error}', {
          error: deviceBody.error_description ?? deviceBody.error ?? device.status
        })
      )
    }

    const info: DeviceCodeInfo = {
      userCode: deviceBody.user_code,
      verificationUri: deviceBody.verification_uri,
      verificationUriComplete: deviceBody.verification_uri_complete,
      expiresIn: deviceBody.expires_in,
      message: deviceBody.message
    }
    broadcast('auth:device-code', info)

    const deadline = Date.now() + deviceBody.expires_in * 1000
    let interval = Math.max(1, deviceBody.interval || 5) * 1000
    let tokens: TokenResponse | null = null

    while (Date.now() < deadline) {
      await sleep(interval, state)
      if (state.cancelled) throw new Error(t('Вход через Microsoft отменён'))
      const poll = await postForm(MS_TOKEN_URL, {
        grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
        client_id: clientId,
        device_code: deviceBody.device_code
      })
      if (poll.status >= 200 && poll.status < 300 && poll.body.access_token) {
        tokens = poll.body
        break
      }
      const error = poll.body.error
      if (error === 'authorization_pending') continue
      if (error === 'slow_down') {
        interval += 5000
        continue
      }
      if (error === 'authorization_declined') throw new Error(t('Вход отклонён в браузере'))
      if (error === 'expired_token') throw new Error(t('Код входа истёк — попробуйте снова'))
      throw new Error(
        t('Ошибка входа Microsoft: {error}', {
          error: poll.body.error_description ?? error ?? poll.status
        })
      )
    }
    if (!tokens?.access_token) throw new Error(t('Время ожидания входа истекло'))
    if (state.cancelled) throw new Error(t('Вход через Microsoft отменён'))

    const auth = await authenticateWithXbox(tokens.access_token)
    const uuid = formatUuid(auth.profile.id)
    const accounts = readAccounts()
    const existing = accounts.find(
      (account) => account.type === 'microsoft' && account.uuid === uuid
    )
    const updated: StoredAccount = {
      ...(existing ?? { id: `ms-${uuid}`, createdAt: Date.now() }),
      type: 'microsoft',
      name: auth.profile.name,
      uuid,
      skinUrl: auth.profile.skins?.[0]?.url,
      accessToken: auth.accessToken,
      refreshToken: tokens.refresh_token ?? existing?.refreshToken,
      obtainedAt: Date.now(),
      xuid: auth.xuid,
      clientId
    }
    const next = existing
      ? accounts.map((account) => (account.id === existing.id ? updated : account))
      : [...accounts, updated]
    writeAccounts(next)
    saveSettings({ activeAccountId: updated.id })
    broadcast('accounts:changed', null)
    return toPublic(updated)
  } catch (error) {
    broadcast('auth:error', (error as Error).message)
    throw error
  } finally {
    if (pendingLogin === state) pendingLogin = null
  }
}

async function refreshMicrosoftAccount(account: StoredAccount): Promise<StoredAccount> {
  if (account.accessToken && account.obtainedAt && Date.now() - account.obtainedAt < TOKEN_TTL_MS) {
    return account
  }
  const clientId = account.clientId || getSettings().microsoftClientId.trim()
  if (!account.refreshToken || !clientId) {
    throw new Error(t('SESSION_EXPIRED:Сессия Microsoft истекла — войдите в аккаунт заново'))
  }

  const token = await postForm(MS_TOKEN_URL, {
    grant_type: 'refresh_token',
    client_id: clientId,
    refresh_token: account.refreshToken,
    scope: MS_SCOPE
  })
  if (token.status < 200 || token.status >= 300 || !token.body.access_token) {
    throw new Error(t('SESSION_EXPIRED:Сессия Microsoft истекла — войдите в аккаунт заново'))
  }

  try {
    const auth = await authenticateWithXbox(token.body.access_token)
    const uuid = formatUuid(auth.profile.id)
    const accounts = readAccounts()
    const updated: StoredAccount = {
      ...account,
      name: auth.profile.name,
      uuid,
      skinUrl: auth.profile.skins?.[0]?.url,
      accessToken: auth.accessToken,
      refreshToken: token.body.refresh_token ?? account.refreshToken,
      obtainedAt: Date.now(),
      xuid: auth.xuid,
      clientId
    }
    writeAccounts(accounts.map((entry) => (entry.id === account.id ? updated : entry)))
    return updated
  } catch (error) {
    throw new Error(
      t('SESSION_EXPIRED:{error}', { error: (error as Error).message })
    )
  }
}

export async function getLaunchAccount(): Promise<LaunchAccount> {
  const activeId = getSettings().activeAccountId
  if (!activeId) {
    throw new Error(t('NO_ACCOUNT:Сначала добавьте аккаунт — нажмите на блок аккаунта в сайдбаре'))
  }
  const accounts = readAccounts()
  let account = accounts.find((entry) => entry.id === activeId)
  if (!account) {
    throw new Error(t('NO_ACCOUNT:Аккаунт не найден — выберите или добавьте аккаунт'))
  }
  if (account.type === 'microsoft') {
    account = await refreshMicrosoftAccount(account)
    if (!account.accessToken) throw new Error(t('SESSION_EXPIRED:Войдите в аккаунт заново'))
    return {
      type: 'microsoft',
      name: account.name,
      uuid: account.uuid,
      accessToken: account.accessToken,
      xuid: account.xuid,
      clientId: account.clientId
    }
  }
  return {
    type: 'offline',
    name: account.name,
    uuid: account.uuid,
    accessToken: '0'
  }
}
