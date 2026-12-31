import type {
  Account,
  AppInfo,
  AppSettings,
  CreateInstanceInput,
  DeviceCodeInfo,
  GameOutputEvent,
  InstalledMod,
  Instance,
  InstanceStatusInfo,
  InstanceUpdate,
  JavaRuntime,
  LauncherPaths,
  LoaderType,
  MetricsSnapshot,
  ModInstallInput,
  ModInstallPlan,
  ModSearchParams,
  ModSearchResult,
  ModUpdateStatus,
  ModVersionInfo,
  ModVersionsInput,
  ProgressEvent,
  VersionInfo
} from './types'

export interface LauncherApi {
  app: {
    paths(): Promise<LauncherPaths>
    info(): Promise<AppInfo>
    settings(): Promise<AppSettings>
    saveSettings(patch: Partial<AppSettings>): Promise<AppSettings>
    openPath(target: string): Promise<void>
    openExternal(url: string): Promise<void>
  }
  accounts: {
    list(): Promise<Account[]>
    addOffline(name: string): Promise<Account>
    remove(id: string): Promise<Account[]>
    microsoftLogin(): Promise<void>
    microsoftCancel(): Promise<void>
  }
  instances: {
    list(): Promise<Instance[]>
    create(input: CreateInstanceInput): Promise<Instance>
    update(id: string, patch: InstanceUpdate): Promise<Instance>
    remove(id: string): Promise<void>
    installedMods(id: string): Promise<InstalledMod[]>
    deleteMod(id: string, filename: string): Promise<InstalledMod[]>
    setModEnabled(id: string, filename: string, enabled: boolean): Promise<InstalledMod[]>
    openFolder(id: string, subfolder?: string): Promise<void>
  }
  versions: {
    minecraft(loader: LoaderType, refresh?: boolean): Promise<VersionInfo[]>
    loaderBuilds(loader: LoaderType, mcVersion: string): Promise<string[]>
    javaRequirement(loader: LoaderType, mcVersion: string): Promise<number>
  }
  java: {
    detect(): Promise<JavaRuntime[]>
    install(major: number): Promise<JavaRuntime>
  }
  process: {
    start(id: string): Promise<void>
    stop(id: string): Promise<void>
    kill(id: string): Promise<void>
    statuses(): Promise<InstanceStatusInfo[]>
  }
  mods: {
    search(params: ModSearchParams): Promise<ModSearchResult[]>
    versions(input: ModVersionsInput): Promise<ModVersionInfo[]>
    plan(input: ModInstallInput): Promise<ModInstallPlan>
    planUpdate(instanceId: string, filename: string): Promise<ModInstallPlan>
    install(input: ModInstallInput): Promise<InstalledMod>
    checkUpdates(instanceId: string): Promise<ModUpdateStatus[]>
    update(instanceId: string, filename: string, withDependencies?: boolean): Promise<InstalledMod>
  }
  events: {
    onGameOutput(cb: (event: GameOutputEvent) => void): () => void
    onInstanceStatus(cb: (event: InstanceStatusInfo) => void): () => void
    onMetrics(cb: (event: MetricsSnapshot) => void): () => void
    onProgress(cb: (event: ProgressEvent) => void): () => void
    onInstancesChanged(cb: () => void): () => void
    onAccountsChanged(cb: () => void): () => void
    onAuthDeviceCode(cb: (event: DeviceCodeInfo) => void): () => void
    onAuthError(cb: (message: string) => void): () => void
  }
}

export type Unsubscribe = () => void
