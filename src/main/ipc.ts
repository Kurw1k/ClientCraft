import { app, ipcMain, shell } from 'electron'
import fs from 'node:fs'
import type {
  AppSettings,
  CreateInstanceInput,
  InstanceUpdate,
  ModInstallInput,
  ModSearchParams,
  ModVersionsInput
} from '@shared/types'
import { isPathInside, PATHS } from './paths'
import { t } from './i18n'
import {
  getSettings,
  recommendedMemoryMb,
  saveSettings,
  systemMemoryLimitMb,
  totalMemoryMb
} from './store'
import {
  addOfflineAccount,
  cancelMicrosoftLogin,
  listAccounts,
  microsoftLogin,
  removeAccount
} from './accounts'
import {
  createInstance,
  deleteInstanceFiles,
  deleteModFile,
  ensureInstanceFolder,
  installedMods,
  listInstances,
  setModEnabled,
  updateInstance
} from './instance-manager'
import { requiredJavaMajorForLoader } from './mojang'
import { listLoaderBuilds, listMinecraftVersions } from './versions'
import { detectJava, installJava } from './java'
import {
  forgetInstance,
  getStatuses,
  killInstance,
  startInstance,
  stopAndWait,
  stopInstance
} from './process-manager'
import {
  checkModUpdates,
  installMod,
  listModVersions,
  planModInstall,
  planModUpdate,
  searchMods,
  updateMod
} from './mods'
import { broadcast } from './events'

function notifyInstancesChanged(): void {
  broadcast('instances:changed', null)
}

export function registerIpcHandlers(): void {
  ipcMain.handle('app:paths', () => PATHS)

  ipcMain.handle('app:info', () => ({
    name: 'ClientCraft',
    version: app.getVersion(),
    platform: process.platform,
    arch: process.arch,
    root: PATHS.root,
    electron: process.versions.electron,
    node: process.versions.node,
    memoryTotalMb: totalMemoryMb(),
    memoryRecommendedMb: recommendedMemoryMb(),
    memoryLimitMb: systemMemoryLimitMb()
  }))

  ipcMain.handle('app:settings', () => getSettings())
  ipcMain.handle('app:save-settings', (_event, patch: Partial<AppSettings>) => saveSettings(patch))

  ipcMain.handle('app:open-path', async (_event, target: string) => {
    if (!isPathInside(PATHS.root, target) && !isPathInside(PATHS.cache, target)) {
      throw new Error(t('Недопустимый путь'))
    }
    if (!fs.existsSync(target)) throw new Error(t('Путь не существует'))
    const error = await shell.openPath(target)
    if (error) throw new Error(error)
  })

  ipcMain.handle('app:open-external', async (_event, url: string) => {
    const parsed = new URL(url)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error(t('Разрешены только http(s)-ссылки'))
    }
    await shell.openExternal(url)
  })

  ipcMain.handle('accounts:list', () => listAccounts())
  ipcMain.handle('accounts:add-offline', (_event, name: string) => addOfflineAccount(name))
  ipcMain.handle('accounts:remove', (_event, id: string) => removeAccount(id))
  ipcMain.handle('accounts:microsoft-login', async () => {
    await microsoftLogin()
  })
  ipcMain.handle('accounts:microsoft-cancel', () => cancelMicrosoftLogin())

  ipcMain.handle('instances:list', () => listInstances())

  ipcMain.handle('instances:create', async (_event, input: CreateInstanceInput) => {
    const instance = await createInstance(input, (message, percent) => {
      broadcast('progress', { scope: 'install', message, percent })
    })
    notifyInstancesChanged()
    return instance
  })

  ipcMain.handle('instances:update', async (_event, id: string, patch: InstanceUpdate) => {
    const instance = await updateInstance(id, patch)
    notifyInstancesChanged()
    return instance
  })

  ipcMain.handle('instances:remove', async (_event, id: string) => {
    await stopAndWait(id)
    await deleteInstanceFiles(id)
    forgetInstance(id)
    notifyInstancesChanged()
  })

  ipcMain.handle('instances:installed-mods', (_event, id: string) => installedMods(id))
  ipcMain.handle('instances:delete-mod', (_event, id: string, filename: string) =>
    deleteModFile(id, filename)
  )
  ipcMain.handle(
    'instances:set-mod-enabled',
    (_event, id: string, filename: string, enabled: boolean) =>
      setModEnabled(id, filename, enabled)
  )
  ipcMain.handle('instances:open-folder', async (_event, id: string, subfolder?: string) => {
    const folder = await ensureInstanceFolder(id, subfolder)
    const error = await shell.openPath(folder)
    if (error) throw new Error(error)
  })

  ipcMain.handle('versions:minecraft', (_event, loader, refresh?: boolean) =>
    listMinecraftVersions(loader, Boolean(refresh))
  )
  ipcMain.handle('versions:loader-builds', (_event, loader, mcVersion: string) =>
    listLoaderBuilds(loader, mcVersion)
  )
  ipcMain.handle('versions:java', (_event, loader, mcVersion: string) =>
    requiredJavaMajorForLoader(loader, mcVersion)
  )

  ipcMain.handle('java:detect', () => detectJava(true))
  ipcMain.handle('java:install', async (_event, major: number) => {
    const runtime = await installJava(major, (message, percent) => {
      broadcast('progress', { scope: 'java', message, percent })
    })
    return runtime
  })

  ipcMain.handle('process:start', (_event, id: string) => startInstance(id))
  ipcMain.handle('process:stop', (_event, id: string) => stopInstance(id))
  ipcMain.handle('process:kill', (_event, id: string) => killInstance(id))
  ipcMain.handle('process:statuses', () => getStatuses())

  ipcMain.handle('mods:search', (_event, params: ModSearchParams) => {
    const settings = getSettings()
    return searchMods({ ...params, releaseChannels: settings.releaseChannels })
  })
  ipcMain.handle('mods:versions', (_event, input: ModVersionsInput) => {
    const settings = getSettings()
    return listModVersions({ ...input, releaseChannels: settings.releaseChannels })
  })
  ipcMain.handle('mods:plan', (_event, input: ModInstallInput) => planModInstall(input))
  ipcMain.handle('mods:plan-update', (_event, instanceId: string, filename: string) =>
    planModUpdate(instanceId, filename)
  )
  ipcMain.handle('mods:install', (_event, input: ModInstallInput) => installMod(input))
  ipcMain.handle('mods:check-updates', (_event, instanceId: string) => checkModUpdates(instanceId))
  ipcMain.handle(
    'mods:update',
    (_event, instanceId: string, filename: string, withDependencies?: boolean) =>
      updateMod(instanceId, filename, Boolean(withDependencies))
  )
}
