import { contextBridge, ipcRenderer } from 'electron'
import type { LauncherApi } from '../shared/api'

function subscribe<T>(channel: string, cb: (payload: T) => void): () => void {
  const listener = (_event: Electron.IpcRendererEvent, payload: T): void => cb(payload)
  ipcRenderer.on(channel, listener)
  return () => {
    ipcRenderer.removeListener(channel, listener)
  }
}

const api: LauncherApi = {
  app: {
    paths: () => ipcRenderer.invoke('app:paths'),
    info: () => ipcRenderer.invoke('app:info'),
    settings: () => ipcRenderer.invoke('app:settings'),
    saveSettings: (patch) => ipcRenderer.invoke('app:save-settings', patch),
    openPath: (target) => ipcRenderer.invoke('app:open-path', target),
    openExternal: (url) => ipcRenderer.invoke('app:open-external', url)
  },
  accounts: {
    list: () => ipcRenderer.invoke('accounts:list'),
    addOffline: (name) => ipcRenderer.invoke('accounts:add-offline', name),
    remove: (id) => ipcRenderer.invoke('accounts:remove', id),
    microsoftLogin: () => ipcRenderer.invoke('accounts:microsoft-login'),
    microsoftCancel: () => ipcRenderer.invoke('accounts:microsoft-cancel')
  },
  instances: {
    list: () => ipcRenderer.invoke('instances:list'),
    create: (input) => ipcRenderer.invoke('instances:create', input),
    update: (id, patch) => ipcRenderer.invoke('instances:update', id, patch),
    remove: (id) => ipcRenderer.invoke('instances:remove', id),
    installedMods: (id) => ipcRenderer.invoke('instances:installed-mods', id),
    deleteMod: (id, filename) => ipcRenderer.invoke('instances:delete-mod', id, filename),
    setModEnabled: (id, filename, enabled) =>
      ipcRenderer.invoke('instances:set-mod-enabled', id, filename, enabled),
    openFolder: (id, subfolder) => ipcRenderer.invoke('instances:open-folder', id, subfolder)
  },
  versions: {
    minecraft: (loader, refresh) => ipcRenderer.invoke('versions:minecraft', loader, refresh),
    loaderBuilds: (loader, mcVersion) =>
      ipcRenderer.invoke('versions:loader-builds', loader, mcVersion),
    javaRequirement: (loader, mcVersion) =>
      ipcRenderer.invoke('versions:java', loader, mcVersion)
  },
  java: {
    detect: () => ipcRenderer.invoke('java:detect'),
    install: (major) => ipcRenderer.invoke('java:install', major)
  },
  process: {
    start: (id) => ipcRenderer.invoke('process:start', id),
    stop: (id) => ipcRenderer.invoke('process:stop', id),
    kill: (id) => ipcRenderer.invoke('process:kill', id),
    statuses: () => ipcRenderer.invoke('process:statuses')
  },
  mods: {
    search: (params) => ipcRenderer.invoke('mods:search', params),
    versions: (input) => ipcRenderer.invoke('mods:versions', input),
    plan: (input) => ipcRenderer.invoke('mods:plan', input),
    planUpdate: (instanceId, filename) => ipcRenderer.invoke('mods:plan-update', instanceId, filename),
    install: (input) => ipcRenderer.invoke('mods:install', input),
    checkUpdates: (instanceId) => ipcRenderer.invoke('mods:check-updates', instanceId),
    update: (instanceId, filename, withDependencies) =>
      ipcRenderer.invoke('mods:update', instanceId, filename, withDependencies)
  },
  events: {
    onGameOutput: (cb) => subscribe('game:output', cb),
    onInstanceStatus: (cb) => subscribe('instance:status', cb),
    onMetrics: (cb) => subscribe('instance:metrics', cb),
    onProgress: (cb) => subscribe('progress', cb),
    onInstancesChanged: (cb) => subscribe('instances:changed', () => cb()),
    onAccountsChanged: (cb) => subscribe('accounts:changed', () => cb()),
    onAuthDeviceCode: (cb) => subscribe('auth:device-code', cb),
    onAuthError: (cb) => subscribe('auth:error', cb)
  }
}

contextBridge.exposeInMainWorld('api', api)
