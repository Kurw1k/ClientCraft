import { translate, type Language } from './i18n'

export type LoaderType = 'vanilla' | 'fabric' | 'forge' | 'neoforge'

export type InstanceStatus = 'stopped' | 'starting' | 'running' | 'stopping' | 'crashed'
export type ModSource = 'modrinth' | 'curseforge'
export type ModOrigin = ModSource | 'manual'
export type ProgressScope = 'install' | 'java' | 'mod' | 'download'

export interface Account {
  id: string
  type: 'microsoft' | 'offline'
  /** Игровой ник (для Microsoft — имя профиля Minecraft). */
  name: string
  uuid: string
  skinUrl?: string
  createdAt: number
}

export interface DeviceCodeInfo {
  userCode: string
  verificationUri: string
  verificationUriComplete?: string
  expiresIn: number
  message: string
}

export interface Instance {
  id: string
  name: string
  loader: LoaderType
  mcVersion: string
  loaderVersion?: string
  /** Идентификатор версии в папке versions (например, 1.21.1 или fabric-loader-...). */
  versionId: string
  createdAt: number
  updatedAt: number
  lastPlayedAt?: number
  javaPath?: string
  javaMajor?: number
  memoryMinMb: number
  memoryMaxMb: number
  extraJvmArgs?: string
  notes?: string
}

export interface CreateInstanceInput {
  name: string
  loader: LoaderType
  mcVersion: string
  loaderVersion?: string
  memoryMinMb?: number
  memoryMaxMb?: number
  javaPath?: string
}

export type InstanceUpdate = Partial<
  Pick<
    Instance,
    'name' | 'javaPath' | 'memoryMinMb' | 'memoryMaxMb' | 'extraJvmArgs' | 'notes'
  >
>

export interface VersionInfo {
  id: string
  type: 'release' | 'snapshot' | 'old' | 'unknown'
  releaseTime?: string
  label?: string
}

export interface JavaRuntime {
  path: string
  major: number
  version: string
  vendor: string
  source: 'system' | 'downloaded'
  label: string
}

export type ReleaseChannel = 'release' | 'beta' | 'alpha'

export interface AppSettings {
  curseforgeApiKey: string
  defaultMemoryMb: number
  defaultJavaPath: string
  autoDownloadJava: boolean
  /** Язык интерфейса. Первый запуск определяется по локали системы. */
  language: Language
  /** Включённые каналы обновлений для модов. По умолчанию только релизы. */
  releaseChannels: ReleaseChannel[]
  /** Azure Application (client) ID для входа через Microsoft. */
  microsoftClientId: string
  /** Активный аккаунт для запуска игры. */
  activeAccountId: string
}

export interface LauncherPaths {
  root: string
  instances: string
  runtimes: string
  versions: string
  libraries: string
  assets: string
  cache: string
  logs: string
}

export interface AppInfo {
  name: string
  version: string
  platform: string
  arch: string
  root: string
  electron: string
  node: string
  /** Общий объём оперативной памяти устройства, МБ. */
  memoryTotalMb: number
  /** Рекомендуемый объём памяти для новых сборок (25% ОЗУ), МБ. */
  memoryRecommendedMb: number
  /** Максимум для ползунка памяти: 7/8 ОЗУ (1/8 остаётся системе), МБ. */
  memoryLimitMb: number
}

export interface InstanceStatusInfo {
  id: string
  status: InstanceStatus
  pid?: number
  startedAt?: number
  exitCode?: number | null
  error?: string
}

export interface GameOutputEvent {
  instanceId: string
  data: string
  stream: 'stdout' | 'stderr' | 'system'
}

export interface MetricsSnapshot {
  instanceId: string
  pid: number
  cpuPercent: number
  rssMb: number
  allocatedMb: number
  uptimeMs: number
  timestamp: number
}

export interface ProgressEvent {
  scope: ProgressScope
  message: string
  percent?: number
  instanceId?: string
}

export interface ModSearchParams {
  source: ModSource
  query: string
  gameVersion: string
  loader: LoaderType
  releaseChannels: ReleaseChannel[]
}

export interface ModSearchResult {
  id: string
  source: ModSource
  slug: string
  name: string
  summary: string
  author: string
  downloads: number
  iconUrl?: string
  categories: string[]
}

export interface ModInstallInput {
  instanceId: string
  source: ModSource
  projectId: string
  name: string
  gameVersion: string
  loader: LoaderType
  /** Конкретная версия файла; без него ставится самый свежий совместимый. */
  versionId?: string
  /** Устанавливать ли обязательные зависимости (после согласия пользователя). */
  withDependencies?: boolean
}

/** Зависимость мода, которую лаунчер предлагает доустановить. */
export interface ModDependencyPlanItem {
  source: ModSource
  projectId: string
  name: string
  versionId: string
  version: string
  fileName: string
}

/** План установки/обновления: выбранный файл и недостающие обязательные зависимости. */
export interface ModInstallPlan {
  targetName: string
  targetVersion: string
  targetFileName: string
  dependencies: ModDependencyPlanItem[]
}

export interface ModVersionsInput {
  source: ModSource
  projectId: string
  gameVersion: string
  loader: LoaderType
  releaseChannels: ReleaseChannel[]
}

/** Версия файла мода в каталоге Modrinth/CurseForge. */
export interface ModVersionInfo {
  id: string
  /** Человекочитаемый номер версии, например `1.20.1-v4.1`. */
  name: string
  fileName: string
  fileSize?: number
  /** ISO-дата публикации. */
  publishedAt?: string
  gameVersions: string[]
  loaders: string[]
  /** Совместима ли с текущими Minecraft и загрузчиком. */
  compatible: boolean
  /** Автор разрешил стороннее скачивание. */
  downloadable: boolean
}

export interface InstalledMod {
  /** Имя файла на диске (у отключённых заканчивается на .disabled). */
  filename: string
  size: number
  installedAt: number
  enabled: boolean
  source: ModOrigin
  projectId?: string
  versionId?: string
  version?: string
  name?: string
}

/** Метаданные установленного файла, сохраняются в clientcraft.mods.json. */
export interface InstalledModMetadata {
  filename: string
  source: ModOrigin
  projectId?: string
  versionId?: string
  version?: string
  name?: string
  installedAt: number
}

export interface ModUpdateStatus {
  /** Фактическое имя файла на диске. */
  filename: string
  name?: string
  currentVersion?: string
  latestVersion?: string
  updateAvailable: boolean
  error?: string
}

export interface LoaderMeta {
  id: LoaderType
  name: string
  description: string
  accent: string
  supportsMods: boolean
  /** Number of loader builds selectable in the wizard. */
  hasBuilds: boolean
}

export const LOADERS: LoaderMeta[] = [
  {
    id: 'vanilla',
    name: 'Vanilla',
    description: 'Официальная версия Minecraft от Mojang. Максимальная совместимость.',
    accent: '#a3a3a3',
    supportsMods: false,
    hasBuilds: false
  },
  {
    id: 'fabric',
    name: 'Fabric',
    description: 'Лёгкий загрузчик модов с быстрым обновлением под новые версии.',
    accent: '#38bdf8',
    supportsMods: true,
    hasBuilds: true
  },
  {
    id: 'forge',
    name: 'Forge',
    description: 'Классический загрузчик модов с крупнейшей экосистемой.',
    accent: '#c2531a',
    supportsMods: true,
    hasBuilds: true
  },
  {
    id: 'neoforge',
    name: 'NeoForge',
    description: 'Современный форк Forge для Minecraft 1.20.2 и новее.',
    accent: '#f97316',
    supportsMods: true,
    hasBuilds: true
  }
]

export function loaderMeta(loader: LoaderType): LoaderMeta | undefined {
  return LOADERS.find((entry) => entry.id === loader)
}

export function loaderDescription(loader: LoaderType, language: Language): string {
  const meta = loaderMeta(loader)
  return meta ? translate(language, meta.description) : ''
}

export function statusLabel(status: InstanceStatus, language: Language): string {
  return translate(language, STATUS_LABELS[status])
}

export function loaderSupportsMods(loader: LoaderType): boolean {
  return loaderMeta(loader)?.supportsMods ?? false
}

/** Показывать ли вкладки модов для этого загрузчика. */
export function modTabVisible(loader: LoaderType): boolean {
  return loaderSupportsMods(loader)
}

export const LOADER_LABELS: Record<LoaderType, string> = LOADERS.reduce(
  (acc, loader) => {
    acc[loader.id] = loader.name
    return acc
  },
  {} as Record<LoaderType, string>
)

export const STATUS_LABELS: Record<InstanceStatus, string> = {
  stopped: 'Не запущена',
  starting: 'Запускается',
  running: 'Запущена',
  stopping: 'Останавливается',
  crashed: 'Завершилась с ошибкой'
}
